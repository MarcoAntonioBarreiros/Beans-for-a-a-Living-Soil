import { M, P, CAP, PROTOZOARIO as K } from './params.js';
import { hash } from './rng.js';
import { COS, SEN, VOLTA } from './nematoide.js';

// E1 — protozoários (docs/alca-microbiana-e1.md, A2). Vivem só na água: a ameba nua rasteja pelo
// filme mudando de forma, o ciliado nada rápido na água livre, a testácea (com carapaça) rasteja
// devagar rente ao sólido. Comem as bactérias (camada de biologia) do solo encostado, digerem e soltam
// o N que sobra em faíscas de amônio (alca.excretar). No seco (ou com fome longa) encistam: param,
// arredondam e encolhem; com água de novo, desencistam. Bem alimentados, dividem-se, até um teto por
// região. Tamanho na licença do Marco (ameba de ~7 células, ciliado de 10 × 6, testácea de 9 a 12).
//
// A ameba é a simulação de sol-gel do Marco (artefato "Ameba Sol-Gel"), simplificada: um anel de NOS
// nós (a membrana) com área de repouso constante; um pseudópode por vez cresce (os nós da ponta e
// vizinhos andam para fora: o sol flui para a frente), segura e solta; a traseira (gel) contrai para
// o centro; os nós da frente encostados no sólido aderem (o gel agarra o substrato: tração); tensão
// (alisamento), espaçamento entre nós e a restauração da área fecham o passo. Nó que cairia em sólido
// fica onde estava. O pseudópode aponta para as bactérias (quimiotaxia) ou segue o rumo com desvio.
//
// Determinístico: hash, ordem da lista, tabelas de seno e cosseno e só + − × ÷ e raiz.

export const AMEBA = 0, CILIADO = 1, TESTACEA = 2;
export const NOME_PROTOZOARIO = ['ameba', 'ciliado', 'testácea'];
export const ATIVO = 0, ENCISTANDO = 1, CISTO = 2, DESENCISTANDO = 3;
export const NOME_ESTADO_PROTOZOARIO = ['ativo', 'encistando', 'cisto', 'desencistando'];
const FLUIDO = m => m === M.AR || m === M.AGUA;
const SOLIDO = m => !FLUIDO(m) && m !== M.GAS;
const PASSO_CISTO = Math.ceil(256 / K.CISTO);
const SONDAS = [64, 128, 192, 256, 320, 384, 448];
const PESO_PONTA = [0.2, 0.55, 1, 0.55, 0.2];
const fluidoEm = (w, x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return w.inside(cx, cy) && FLUIDO(w.mat[w.index(cx, cy)]); };

export class Protozoarios {
  // op.lista: [{ tipo, x, y }] (bancada); op.fase: povoa a fase perto das raízes vivas (op.raizes).
  constructor(w, op = {}) {
    this.lista = [];
    this.serial = 0;
    this.alca = null;
    this.contas = { divisoes: 0, cistos: 0, comidas: 0 };
    if (op.lista) for (const p of op.lista) this.novo(w, p.tipo, p.x, p.y);
    else if (op.fase) this.povoar(w, op.raizes);
  }
  novo(w, tipo, x, y, destino = this.lista) {
    const h = hash(w.seed, this.serial, 0, 521);
    const p = { id: this.serial++, tipo, fx: (x << 8) + 128, fy: (y << 8) + 128, x, y,
      estado: ATIVO, cisto: 0, seco: 0, umido: 0, fome: 0, porFome: false, n: 0, digere: [], prox: 0, pausa: 0,
      ang: h & (VOLTA - 1), rumo: h & (VOLTA - 1), alvo: -1, dir: (h >>> 10) & 1 ? 1 : -1, acum: 0, andando: false, apoio: 0 };
    // O anel nasce redondo em volta do centro; o que cairia em sólido encolhe para dentro.
    if (tipo === AMEBA) { this.anel(p); this.ajustar(w, p); }
    destino.push(p);
    return p;
  }
  // Fase: QUANTOS, a maioria perto das pontas vivas, em poros (o que está no seco já nasce cisto).
  povoar(w, raizes) {
    const W = w.width, H = w.height, sup = w.g4?.faixas?.superficie;
    const pontas = [];
    for (const r of raizes?.ramos ?? []) {
      const e = r.eixo, n = e.length >> 1;
      if (n && raizes.viva(r.id)) pontas.push([e[2 * n - 2], e[2 * n - 1]]);
    }
    for (let t = 0, k = 0; k < K.QUANTOS && t < 40000; t++) {
      const h = hash(w.seed, t, 0, 522), perto = pontas.length && k < (K.QUANTOS * 7) / 10;
      let x, y;
      if (perto) {
        const [px, py] = pontas[h % pontas.length];
        x = px + (hash(w.seed, t, 1, 522) % (2 * K.PERTO + 1)) - K.PERTO; y = py + (hash(w.seed, t, 2, 522) % (2 * K.PERTO + 1)) - K.PERTO;
      } else {
        x = 8 + hash(w.seed, t, 1, 522) % (W - 16);
        const topo = (sup?.[x] ?? 0) + 6;
        y = topo + hash(w.seed, t, 2, 522) % Math.max(1, H - topo - 12);
      }
      if (x < 4 || y < 4 || x >= W - 4 || y >= H - 4) continue;
      const i = y * W + x;
      if (!FLUIDO(w.mat[i]) || !this.encostado(w, x, y)) continue;
      const tipo = k % 10 < 5 ? AMEBA : k % 10 < 8 ? CILIADO : TESTACEA;
      const p = this.novo(w, tipo, x, y);
      if (!this.temAgua(w, x, y, 2)) { p.estado = CISTO; p.cisto = 256; if (tipo === AMEBA) this.encolher(p); }
      // O anel que se ajustou numa quina pode deixar o centro no sólido (com o jardim do Lote 24, numa
      // planta): esse lugar não serve.
      if (!FLUIDO(w.mat[w.index(p.x, p.y)])) { this.lista.pop(); continue; }
      k++;
    }
  }

  // ——— Ameba: o anel de membrana ———
  anel(p) {
    const N = K.NOS, cx = p.fx / 256, cy = p.fy / 256;
    p.nx = new Float64Array(N); p.ny = new Float64Array(N); p.ox = new Float64Array(N); p.oy = new Float64Array(N);
    p.preso = new Uint8Array(N);
    for (let k = 0; k < N; k++) {
      const a = Math.floor(k * VOLTA / N);
      p.nx[k] = cx + K.RAIO * COS[a] / 4096; p.ny[k] = cy + K.RAIO * SEN[a] / 4096;
    }
    p.A0 = this.area(p);
    p.pod = null; p.ux = 1; p.uy = 0;
  }
  area(p) {
    const N = K.NOS, x = p.nx, y = p.ny;
    let a = 0;
    for (let k = 0; k < N; k++) { const j = (k + 1) % N; a += x[k] * y[j] - x[j] * y[k]; }
    return Math.abs(a) / 2;
  }
  centroide(p) {
    let cx = 0, cy = 0;
    for (let k = 0; k < K.NOS; k++) { cx += p.nx[k]; cy += p.ny[k]; }
    return [cx / K.NOS, cy / K.NOS];
  }
  centrar(p) {
    const [cx, cy] = this.centroide(p);
    p.fx = Math.floor(cx * 256); p.fy = Math.floor(cy * 256); p.x = p.fx >> 8; p.y = p.fy >> 8;
    return [cx, cy];
  }
  // Nó pode ficar em (x, y): fluido, com água a até 2 células (o filme, na licença do tamanho).
  livre(w, x, y) {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (!w.inside(cx, cy)) return false;
    const m = w.mat[w.index(cx, cy)];
    return m === M.AGUA || (m === M.AR && this.temAgua(w, cx, cy, 2));
  }
  transladar(p, dx, dy) {
    if (p.tipo !== AMEBA) return;
    for (let k = 0; k < K.NOS; k++) { p.nx[k] += dx; p.ny[k] += dy; }
  }
  // Um pseudópode novo: para as bactérias (quimiotaxia) ou no rumo, com desvio; só para onde há lugar.
  pseudopode(w, p, cx, cy) {
    const h = hash(w.seed, w.tick, p.id, 523);
    let a = -1;
    if ((h & 255) < K.QUIMIO) a = this.sentir(w, Math.floor(cx), Math.floor(cy), K.SENTE);
    if (a < 0) a = (p.rumo + ((h >>> 8) % 385) - 192 + VOLTA) & (VOLTA - 1);
    const r = K.RAIO + 2;
    let ok = -1;
    for (let t = 0; t < 8 && ok < 0; t++) {
      for (const s of t ? [1, -1] : [1]) {
        const b = (a + s * t * 64 + VOLTA) & (VOLTA - 1);
        if (this.livre(w, cx + r * COS[b] / 4096, cy + r * SEN[b] / 4096)) { ok = b; break; }
      }
    }
    if (ok < 0) { p.pod = { k: 0, ux: 0, uy: 0, fase: 1, t: 10 }; return; }
    p.rumo = ok;
    const ux = COS[ok] / 4096, uy = SEN[ok] / 4096;
    let k = 0, md = -1e9;
    for (let j = 0; j < K.NOS; j++) { const d = (p.nx[j] - cx) * ux + (p.ny[j] - cy) * uy; if (d > md) { md = d; k = j; } }
    p.pod = { k, ux, uy, fase: 0, t: K.CRESCE };
    p.ux = ux; p.uy = uy;
  }
  ameba(w, p) {
    const N = K.NOS, nx = p.nx, ny = p.ny;
    p.ox.set(nx); p.oy.set(ny);
    let [cx, cy] = this.centrar(p);
    if (!p.pod || (p.pod.fase === 1 && p.pod.t <= 0)) this.pseudopode(w, p, cx, cy);
    const pod = p.pod;
    pod.t--;
    const cresce = pod.fase === 0;
    // Sol para a frente: a ponta e os vizinhos andam no rumo do pseudópode.
    if (cresce) {
      for (let d = -2; d <= 2; d++) {
        const k = (pod.k + d + N) % N, f = PESO_PONTA[d + 2] * K.PONTA / 256;
        nx[k] += pod.ux * f; ny[k] += pod.uy * f;
      }
      if (pod.t <= 0) { pod.fase = 1; pod.t = K.SEGURA; }
    }
    // Gel atrás: a traseira contrai para o centro; a frente encostada no sólido adere.
    const ux = p.ux, uy = p.uy, c = K.CONTRAI / 256;
    for (let k = 0; k < N; k++) {
      const dx = nx[k] - cx, dy = ny[k] - cy, dot = dx * ux + dy * uy;
      if (dot < 0) { const f = c * Math.min(1, -dot / K.RAIO); nx[k] -= dx * f; ny[k] -= dy * f; }
      p.preso[k] = dot > 0 && !(cresce && Math.abs(((k - pod.k + N + N / 2) % N) - N / 2) <= 1) && this.encostado(w, Math.floor(p.ox[k]), Math.floor(p.oy[k])) ? 1 : 0;
    }
    // Tensão (alisamento) e espaçamento entre os nós.
    const L0 = 2 * Math.PI * K.RAIO / N;
    for (let k = 0; k < N; k++) {
      const a = (k + N - 1) % N, b = (k + 1) % N;
      if (cresce && k === pod.k) continue;
      nx[k] += ((nx[a] + nx[b]) / 2 - nx[k]) * 0.18; ny[k] += ((ny[a] + ny[b]) / 2 - ny[k]) * 0.18;
    }
    for (let k = 0; k < N; k++) {
      const b = (k + 1) % N, dx = nx[b] - nx[k], dy = ny[b] - ny[k], d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
      const alvo = d > 1.7 * L0 ? 1.7 * L0 : d < 0.5 * L0 ? 0.5 * L0 : d;
      if (alvo === d) continue;
      const f = (d - alvo) / d / 2;
      nx[k] += dx * f; ny[k] += dy * f; nx[b] -= dx * f; ny[b] -= dy * f;
    }
    // Área de repouso: o corpo não encolhe nem incha (até 2% por tique).
    [cx, cy] = this.centrar(p);
    const A = this.area(p), s = Math.max(0.98, Math.min(1.02, Math.sqrt(p.A0 / Math.max(0.5, A))));
    for (let k = 0; k < N; k++) { nx[k] = cx + (nx[k] - cx) * s; ny[k] = cy + (ny[k] - cy) * s; }
    // Adesão (só uma parte do movimento passa no nó preso) e obstáculos.
    const passa = (256 - K.ADESAO) / 256;
    for (let k = 0; k < N; k++) {
      if (p.preso[k]) { nx[k] = p.ox[k] + (nx[k] - p.ox[k]) * passa; ny[k] = p.oy[k] + (ny[k] - p.oy[k]) * passa; }
      if (!this.livre(w, nx[k], ny[k])) { nx[k] = p.ox[k]; ny[k] = p.oy[k]; }
    }
    this.centrar(p);
  }
  // Encistando: os nós vão para um círculo pequeno em volta do centro.
  encolher(p) {
    const N = K.NOS, cx = p.fx / 256, cy = p.fy / 256, r = K.RAIO - (K.RAIO - 2.2) * p.cisto / 256;
    for (let k = 0; k < N; k++) {
      const dx = p.nx[k] - cx, dy = p.ny[k] - cy, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const a = Math.floor(k * VOLTA / N), tx = d > 0.01 ? cx + dx / d * r : cx + r * COS[a] / 4096, ty = d > 0.01 ? cy + dy / d * r : cy + r * SEN[a] / 4096;
      p.nx[k] += (tx - p.nx[k]) * 0.25; p.ny[k] += (ty - p.ny[k]) * 0.25;
    }
  }
  // Os nós que caíram em sólido voltam em linha reta para o centro, até o primeiro ponto de fluido (ou
  // ficam no centro). Devolve quantos nós estão no fluido. Só a ameba ativa recentra (no cisto, o centro
  // é o do cisto, que cai e para encostado; o anel só o acompanha).
  ajustar(w, p) {
    const [cx, cy] = this.centroide(p), N = K.NOS;
    let ok = 0;
    for (let k = 0; k < N; k++) {
      if (fluidoEm(w, p.nx[k], p.ny[k])) { ok++; continue; }
      for (let t = 1; t <= 8; t++) {
        const x = p.nx[k] + (cx - p.nx[k]) * t / 8, y = p.ny[k] + (cy - p.ny[k]) * t / 8;
        if (fluidoEm(w, x, y)) { p.nx[k] = x; p.ny[k] = y; ok++; break; }
      }
    }
    if (p.estado === ATIVO) this.centrar(p);
    return ok;
  }
  // Desencistando: o anel volta ao raio de repouso (a área restaura no passo da ameba).
  relaxar(p) {
    const N = K.NOS, cx = p.fx / 256, cy = p.fy / 256;
    for (let k = 0; k < N; k++) {
      const a = Math.floor(k * VOLTA / N), tx = cx + K.RAIO * COS[a] / 4096, ty = cy + K.RAIO * SEN[a] / 4096;
      p.nx[k] += (tx - p.nx[k]) * 0.2; p.ny[k] += (ty - p.ny[k]) * 0.2;
    }
  }

  // ——— Ciliado: nada na água livre ———
  ciliado(w, p) {
    if (p.pausa > 0) { p.pausa--; return; }
    if ((w.tick + p.id) % 15 === 0) p.alvo = this.sentir(w, p.x, p.y, K.SENTE);
    const h = hash(w.seed, w.tick, p.id, 524);
    if (h % K.CORRIDA === 0) p.rumo = (p.ang + 256 + (h >>> 8) % 512) & (VOLTA - 1);
    const alvo = p.alvo >= 0 && ((h >>> 20) & 255) < K.QUIMIO ? p.alvo : p.rumo;
    const d = ((alvo - p.ang + VOLTA + VOLTA / 2) & (VOLTA - 1)) - VOLTA / 2;
    p.ang = (p.ang + Math.max(-K.GIRO, Math.min(K.GIRO, d)) + VOLTA) & (VOLTA - 1);
    // O corpo (10 × 6 no desenho) fica todo na água: o centro, a frente (3 adiante) e os lados (2 para
    // cada lado) em água; 5 adiante, só não pode ser sólido (para virar antes de bater).
    const agua = (x, y) => { x = Math.floor(x); y = Math.floor(y); return w.inside(x, y) && w.mat[w.index(x, y)] === M.AGUA; };
    const pode = a => {
      const cx = (p.fx + ((COS[a] * K.NADA) >> 12)) / 256, cy = (p.fy + ((SEN[a] * K.NADA) >> 12)) / 256;
      const ux = COS[a] / 4096, uy = SEN[a] / 4096;
      if (!agua(cx, cy) || !agua(cx + 3 * ux, cy + 3 * uy) || !agua(cx - 2 * uy, cy + 2 * ux) || !agua(cx + 2 * uy, cy - 2 * ux)) return false;
      const qx = Math.floor(cx + 5 * ux), qy = Math.floor(cy + 5 * uy);
      return w.inside(qx, qy) && FLUIDO(w.mat[w.index(qx, qy)]);
    };
    if (!pode(p.ang)) {
      let a = -1;
      for (const t of SONDAS) { for (const s of [1, -1]) { const b = (p.ang + s * t + VOLTA) & (VOLTA - 1); if (pode(b)) { a = b; break; } } if (a >= 0) break; }
      if (a < 0) return;
      p.ang = a; p.rumo = a;
    }
    this.por(p, p.fx + ((COS[p.ang] * K.NADA) >> 12), p.fy + ((SEN[p.ang] * K.NADA) >> 12));
  }

  // ——— Testácea: rasteja devagar rente ao sólido ———
  testacea(w, p) {
    p.apoio = this.apoio(w, p.x, p.y);
    if (p.pausa > 0) { p.pausa--; p.andando = false; return; }
    p.acum += K.LENTA;
    if (p.acum < 256) return;
    p.acum -= 256;
    const d = p.dir, cand = [[d, 0], [d, -1], [d, 1], [0, -1], [0, 1]];
    for (const [dx, dy] of cand) {
      const x = p.x + dx, y = p.y + dy;
      if (!w.inside(x, y) || !FLUIDO(w.mat[w.index(x, y)]) || !this.encostado(w, x, y) || !this.temAgua(w, x, y, 2)) continue;
      this.por(p, (x << 8) + 128, (y << 8) + 128); p.andando = true;
      return;
    }
    p.dir = -p.dir; p.andando = false;
  }

  // ——— Comum ———
  por(p, fx, fy) {
    const dx = (fx - p.fx) / 256, dy = (fy - p.fy) / 256;
    p.fx = fx; p.fy = fy; p.x = fx >> 8; p.y = fy >> 8;
    this.transladar(p, dx, dy);
  }
  temAgua(w, x, y, r) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (w.inside(x + dx, y + dy) && w.mat[w.index(x + dx, y + dy)] === M.AGUA) return true;
    }
    return false;
  }
  encostado(w, x, y) {
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) if (w.inside(x + dx, y + dy) && SOLIDO(w.mat[w.index(x + dx, y + dy)])) return true;
    return false;
  }
  // Lado do sólido em que a testácea se apoia: 0 embaixo, 1 à direita, 2 em cima, 3 à esquerda.
  apoio(w, x, y) {
    const lados = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (let r = 1; r <= 3; r++) for (let k = 0; k < 4; k++) {
      const [dx, dy] = lados[k];
      if (w.inside(x + dx * r, y + dy * r) && SOLIDO(w.mat[w.index(x + dx * r, y + dy * r)])) return k;
    }
    return 0;
  }
  // Rumo (1024 passos) para a célula de solo com mais bactérias numa caixa de raio r (amostras a cada
  // 2 células), ou -1.
  sentir(w, x, y, r) {
    let melhor = -1, bx = 0, by = 0;
    for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) {
      if (!w.inside(x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy), v = w.bio.bioInt[j];
      if (v < K.COME_MIN || !CAP[w.mat[j]]) continue;
      const s = v - 4 * (Math.abs(dx) + Math.abs(dy));
      if (s > melhor) { melhor = s; bx = dx; by = dy; }
    }
    if (melhor < 0 || (!bx && !by)) return -1;
    return Math.round(Math.atan2(by, bx) * VOLTA / (2 * Math.PI) + VOLTA) & (VOLTA - 1);
  }
  // Na água: a ameba e a testácea com água a até 2 células; o ciliado precisa estar na água.
  agua(w, p) {
    if (p.tipo === CILIADO) return this.temAgua(w, p.x, p.y, 1);
    return this.temAgua(w, p.x, p.y, 2);
  }
  // Dentro de sólido (a física mexeu): vai para o fluido mais perto (de preferência com água).
  resgatar(w, p) {
    for (let r = 1; r <= 12; r++) {
      let seco = null;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += (Math.abs(dy) === r ? 1 : 2 * r)) {
        const x = p.x + dx, y = p.y + dy;
        if (!w.inside(x, y) || !FLUIDO(w.mat[w.index(x, y)])) continue;
        if (this.temAgua(w, x, y, 1)) { this.por(p, (x << 8) + 128, (y << 8) + 128); return true; }
        seco ??= [x, y];
      }
      if (seco) { this.por(p, (seco[0] << 8) + 128, (seco[1] << 8) + 128); return true; }
    }
    return false;
  }
  // A água que corre leva (como o nematoide).
  arrastar(w, p, i) {
    const s = P.FLUID_SUBSTEPS * 2;
    let dx = Math.max(-3, Math.min(3, Math.trunc(w.vx[i] * s / 64))), dy = Math.max(-3, Math.min(3, Math.trunc(w.vy[i] * s / 64)));
    while (dx || dy) {
      const sx = Math.sign(dx), sy = Math.sign(dy);
      if (!w.inside(p.x + sx, p.y + sy) || !FLUIDO(w.mat[w.index(p.x + sx, p.y + sy)])) break;
      this.por(p, p.fx + sx * 256, p.fy + sy * 256); dx -= sx; dy -= sy;
    }
  }
  // Cisto sem apoio: afunda (no ar ou na água) até encostar (a ameba, até qualquer nó do anel encostar).
  cair(w, p) {
    if (this.encostado(w, p.x, p.y) || (w.tick & 1)) return;
    if (p.tipo === AMEBA) for (let k = 0; k < K.NOS; k++) if (!fluidoEm(w, p.nx[k], p.ny[k] + 1)) return;
    if (w.inside(p.x, p.y + 1) && FLUIDO(w.mat[w.index(p.x, p.y + 1)])) this.por(p, p.fx, p.fy + 256);
  }
  // Come as bactérias inteiras da célula de solo encostada mais cheia (BOCADO células).
  comer(w, p) {
    if (w.tick < p.prox || !this.alca) return;
    for (let b = 0; b < K.BOCADO; b++) {
      let alvo = -1, mv = K.COME_MIN - 1;
      const olha = (x, y) => {
        if (!w.inside(x, y)) return;
        const j = w.index(x, y), v = w.bio.bioInt[j];
        if (v > mv && CAP[w.mat[j]] && w.mat[j] !== M.RAIZ) { mv = v; alvo = j; }
      };
      if (p.tipo === AMEBA) {
        for (let k = 0; k < K.NOS; k++) { const x = Math.floor(p.nx[k]), y = Math.floor(p.ny[k]); olha(x, y + 1); olha(x - 1, y); olha(x + 1, y); olha(x, y - 1); }
      } else {
        const rx = p.tipo === CILIADO ? 5 : 4, ry = 3;
        for (let dy = -ry; dy <= ry + 1; dy++) for (let dx = -rx; dx <= rx; dx++) olha(p.x + dx, p.y + dy);
      }
      if (alvo < 0) return;
      const n = this.alca.comer(w, alvo);
      const h = hash(w.seed, w.tick, p.id, 525);
      p.digere.push({ t: w.tick + K.DIGERE, n, ox: ((h & 7) - 3.5) / 2, oy: (((h >>> 3) & 7) - 3.5) / 3 });
      p.prox = w.tick + K.COME; p.fome = 0; p.pausa = p.tipo === AMEBA ? 0 : 20;
      this.contas.comidas++;
    }
  }
  digerir(w, p) {
    if (!p.digere.length) return;
    let k = 0;
    for (const d of p.digere) {
      if (d.t > w.tick) { p.digere[k++] = d; continue; }
      const guarda = (d.n * K.GUARDA) >> 8, sai = d.n - guarda;
      p.n += guarda;
      if (sai && this.alca) this.alca.excretar(w, p.fx, p.fy, sai, p.id);
      else p.n += sai;
    }
    p.digere.length = k;
  }
  respirar(w, p) {
    if (!p.n || (w.tick + p.id * 7) % K.RESPIRA || !this.alca) return;
    p.n--; this.alca.excretar(w, p.fx, p.fy, 1, p.id);
  }
  dividir(w, p, nascidos) {
    let perto = 0;
    for (const q of this.lista) if (q.estado === ATIVO && Math.abs(q.x - p.x) <= K.TETO_R && Math.abs(q.y - p.y) <= K.TETO_R) perto++;
    if (perto + nascidos.length >= K.TETO) return;
    const f = this.novo(w, p.tipo, p.x, p.y, nascidos);
    f.n = p.n >> 1; p.n -= f.n;
    f.rumo = f.ang = (p.ang + VOLTA / 2) & (VOLTA - 1); f.dir = -p.dir; f.prox = w.tick + K.COME;
    this.contas.divisoes++;
  }
  // N guardado (com o que está sendo digerido), para o livro do N.
  nitrogenio() {
    let t = 0;
    for (const p of this.lista) { t += p.n; for (const d of p.digere) t += d.n; }
    return t;
  }
  contagem() {
    const c = [0, 0, 0, 0];
    for (const p of this.lista) c[p.estado]++;
    return c;
  }

  run(w) {
    const nascidos = [];
    for (const p of this.lista) {
      if (!w.inside(p.x, p.y)) continue;
      this.passo(w, p, nascidos);
      // O corpo da ameba nunca fica em sólido (o arrasto e a queda movem o anel inteiro).
      if (p.tipo === AMEBA) this.ajustar(w, p);
    }
    for (const p of nascidos) this.lista.push(p);
  }
  passo(w, p, nascidos) {
    this.digerir(w, p);
    let i = w.index(p.x, p.y);
    if (p.tipo === AMEBA) {
      // Sem nenhum nó no fluido (soterrada): vai para o poro mais perto e refaz o anel.
      if (!this.ajustar(w, p)) { if (!this.resgatar(w, p)) return; this.anel(p); }
    } else if (!FLUIDO(w.mat[i]) && !this.resgatar(w, p)) return;
    i = w.index(p.x, p.y);
    if (w.mat[i] === M.AGUA && (w.vx[i] || w.vy[i])) { this.arrastar(w, p, i); if (p.tipo === AMEBA) this.ajustar(w, p); }
    const agua = this.agua(w, p);
    if (p.estado === ATIVO) {
      p.seco = agua ? 0 : p.seco + 1;
      p.fome++;
      if (p.seco > K.SECA || p.fome > K.FOME) { p.estado = ENCISTANDO; p.porFome = p.seco <= K.SECA; p.umido = 0; this.contas.cistos++; }
    } else if (p.estado === CISTO) {
      p.umido = agua ? p.umido + 1 : 0;
      if (p.umido > (p.porFome ? K.DORME : K.UMIDO)) { p.estado = DESENCISTANDO; p.fome = 0; p.seco = 0; }
    }
    if (p.estado === ENCISTANDO) { p.cisto = Math.min(256, p.cisto + PASSO_CISTO); if (p.cisto === 256) p.estado = CISTO; }
    else if (p.estado === DESENCISTANDO) { p.cisto = Math.max(0, p.cisto - PASSO_CISTO); if (!p.cisto) p.estado = ATIVO; }
    if (p.estado !== ATIVO) {
      this.cair(w, p);
      if (p.tipo === AMEBA) { if (p.estado === DESENCISTANDO) this.relaxar(p); else this.encolher(p); }
      return;
    }
    // Ainda sem água (até secar de vez): parado.
    if (!agua) return;
    if (p.tipo === AMEBA) this.ameba(w, p);
    else if (p.tipo === CILIADO) this.ciliado(w, p);
    else this.testacea(w, p);
    this.comer(w, p);
    this.respirar(w, p);
    if (p.n >= K.DIVIDE) this.dividir(w, p, nascidos);
  }
}
