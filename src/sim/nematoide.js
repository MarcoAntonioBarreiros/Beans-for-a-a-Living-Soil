import { M, P, CAP, HARD, SOL, NEMATOIDE as K, CARGAS as CG, FEZES as KF } from './params.js';
import { hash } from './rng.js';
import { porosDaPonta } from './raizviva.js';
import { VOLTA_PONTO } from './fezes.js';

// G4 — nematoides vivos. Cada um é a cabeça (posição em 1/256 de célula) com um rumo contínuo
// (1024 passos por volta) e o rastro dela: o corpo (NEMATOIDE.COMPRIMENTO células) segue o rastro e é
// desenhado pela corrente, como na janela de teste do lote 20 (render/nematoide.js). Só nadam na
// água (célula de água, ou ar encostado nela: a borda da água); sem água enrolam aos poucos e esperam
// (pedido do Marco: a umidade invisível da parede não conta). Viram aos poucos (nada de saltar de
// rumo) e, diante da parede, para o lado livre mais perto. A água que corre os leva. O J2 desce o
// campo de exsudato até a ponta da raiz viva e se fixa; o macho vaga.
// J2 (Parte B): ácido forte (≥ CARGAS.NEMA_ACIDO) ou chama na cabeça mata o nematoide (sai da lista);
// a explosão perto arremessa (voa enrolado, com gravidade, até bater em algo ou cair na água).

// E1: rabditídeos (BACTERIVORO): o mesmo corpo e o mesmo nado (só na água, enrolam no seco, a água
// que corre leva), mas procuram bactérias (a camada de biologia do solo), comem, soltam amônio em
// faíscas (alca.excretar) e põem juvenis quando bem alimentados. Não ferem a raiz.
export const J2 = 0, MACHO = 1, BACTERIVORO = 2;
export const NOME_TIPO_NEMATOIDE = ['J2', 'macho', 'rabditídeo'];
export const NADANDO = 0, ENROLADO = 1, FIXO = 2, COMENDO = 3;
export const NOME_ESTADO_NEMATOIDE = ['nadando', 'enrolado', 'fixo', 'comendo'];
// Rumos de célula: 0 = direita, 1 = baixo-direita, 2 = baixo, ... (sentido horário na tela, y para baixo).
export const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
// Rumo contínuo: 1024 passos por volta; cosseno e seno em 1/4096.
export const VOLTA = 1024;
export const COS = new Int32Array(VOLTA), SEN = new Int32Array(VOLTA);
for (let a = 0; a < VOLTA; a++) { COS[a] = Math.round(Math.cos(a * 2 * Math.PI / VOLTA) * 4096); SEN[a] = Math.round(Math.sin(a * 2 * Math.PI / VOLTA) * 4096); }
// Rastro da cabeça: RASTRO pontos, um a cada 2 células (o corpo usa os primeiros COMPRIMENTO / 2).
export const RASTRO = 16, ELO = 512;
// E1 (Parte B): o ponto do corpo (a cabeça e os pontos do rastro que o corpo cobre) mais perto de
// (x, y), em células: [x, y, distância²]. O ácaro pega o nematoide por qualquer parte do corpo.
const PONTOS_CORPO = Math.min(RASTRO, (K.COMPRIMENTO >> 1) + 1);
export function pontoDoCorpo(nm, x, y) {
  let bx = nm.x, by = nm.y, bd = (nm.x - x) ** 2 + (nm.y - y) ** 2;
  const r = nm.rastro;
  for (let k = 0; k < PONTOS_CORPO; k++) {
    const j = (nm.rk - k + RASTRO) % RASTRO, px = r[2 * j] >> 8, py = r[2 * j + 1] >> 8, d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) { bd = d; bx = px; by = py; }
  }
  return [bx, by, bd];
}
const FLUIDO = m => m === M.AR || m === M.AGUA;
const SEM = 0xffff;
const SONDAS = [64, 128, 192, 256, 320, 384, 448];
const perto = (v, alvo, k) => { const d = alvo - v; if (!d) return v; const p = (d * k) >> 8; return v + (p || Math.sign(d)); };

export class Nematoides {
  // op.lista (bancada): [{ tipo, x, y, ang? }], no lugar do povoamento da fase (ang: o rumo inicial, em
  // 1/VOLTA de volta; o corpo nasce reto atrás da cabeça, para o lado oposto).
  constructor(w, raizes, op = {}) {
    this.raizes = raizes;
    this.lista = [];
    this.explosoes = []; this.mortos = 0; this.causas = { acido: 0, fogo: 0 };
    this.campos = new Map();
    this.poros = [];
    this.alca = null; this.serial = 0; this.contas = { comidas: 0, juvenis: 0, comidos: 0 };
    // E1 (Parte B): as fezes do rabditídeo (fezes.js; ligadas pela simulação).
    this.fezes = null;
    const W = w.width;
    const novo = (tipo, i) => this.novo(w, tipo, i % W, Math.floor(i / W));
    if (op.lista) {
      for (const p of op.lista) {
        const nm = this.novo(w, p.tipo, p.x, p.y);
        if (p.ang != null) { nm.ang = p.ang & (VOLTA - 1); nm.dir = ((nm.ang + 64) >> 7) & 7; this.esticar(nm); }
      }
      return;
    }
    // Pontas vivas acessíveis (com poro encostado): o exsudato sai delas.
    const pontas = raizes ? raizes.ramos.filter(r => r.ordem > 0 && porosDaPonta(w.mat, W, r, this.poros).length) : [];
    // J2 perto das pontas (a uma distância de PERTO pelos poros), encostados em alguma coisa.
    for (let k = 0; k < K.J2_PERTO && pontas.length; k++) {
      const r = pontas[(k * 7) % pontas.length], c = this.campo(w, r);
      const cand = [];
      for (let j = 0; j < c.dist.length; j++) {
        const d = c.dist[j];
        if (d < K.PERTO[0] || d > K.PERTO[1]) continue;
        const i = (c.y0 + Math.floor(j / c.lw)) * W + c.x0 + j % c.lw;
        if (w.mat[i] === M.AGUA || this.apoio(w, i)) cand.push(i);
      }
      if (cand.length) novo(J2, cand[hash(w.seed, k, 1, 421) % cand.length]);
    }
    // J2 no ar seco da camada de cima (anidrobiose até a chuva) e o resto em poros do solo.
    const fx = w.g4.faixas;
    for (let t = 0, k = 0; k < K.J2_SECO && t < 4000; t++) {
      const x = 8 + hash(w.seed, t, 2, 421) % (W - 16), y = fx.superficie[x] + 4 + hash(w.seed, t, 3, 421) % 50, i = y * W + x;
      if (w.mat[i] === M.AR && this.apoio(w, i) && !this.molhado(w, i)) { novo(J2, i); k++; }
    }
    const resto = (tipo, quantos) => {
      for (let t = 0, k = 0; k < quantos && t < 20000; t++) {
        const x = 8 + hash(w.seed, t, 4 + tipo, 421) % (W - 16), y = fx.superficie[x] + 10 + hash(w.seed, t, 6 + tipo, 421) % (w.height - fx.superficie[x] - 30);
        const i = y * W + x;
        if ((w.mat[i] === M.AR && this.apoio(w, i)) || w.mat[i] === M.AGUA) { novo(tipo, i); k++; }
      }
    };
    resto(J2, K.J2_N - this.lista.length);
    resto(MACHO, K.MACHO_N);
    // E1: os rabditídeos, a maioria em poros perto das pontas vivas (onde as bactérias florescem).
    const vivas = raizes ? raizes.ramos.filter(r => raizes.viva(r.id) && r.eixo.length) : [];
    for (let t = 0, k = 0; k < K.BACT_N && t < 20000; t++) {
      let x, y;
      if (vivas.length && k < (K.BACT_N * 2) / 3) {
        const r = vivas[hash(w.seed, t, 9, 421) % vivas.length], e = r.eixo, n = e.length >> 1;
        x = e[2 * n - 2] + hash(w.seed, t, 10, 421) % (2 * K.BACT_PERTO + 1) - K.BACT_PERTO;
        y = e[2 * n - 1] + hash(w.seed, t, 11, 421) % (2 * K.BACT_PERTO + 1) - K.BACT_PERTO;
      } else {
        x = 8 + hash(w.seed, t, 10, 421) % (W - 16);
        y = fx.superficie[x] + 10 + hash(w.seed, t, 11, 421) % (w.height - fx.superficie[x] - 30);
      }
      if (x < 4 || y < 4 || x >= W - 4 || y >= w.height - 4) continue;
      const i = y * W + x;
      if ((w.mat[i] === M.AR && this.apoio(w, i)) || w.mat[i] === M.AGUA) { novo(BACTERIVORO, i); k++; }
    }
  }
  novo(w, tipo, x, y) {
    const n = this.serial++, h = hash(w.seed, n, 0, 420);
    const nm = { id: n, tipo, x, y, fx: (x << 8) + 128, fy: (y << 8) + 128, ang: h & (VOLTA - 1), dir: 0, giro: 0, lado: (h >>> 10) & 1 ? 1 : -1,
      fase: 0, vigor: K.PARADO, enrola: 256, estado: ENROLADO, alvo: -1, ferida: -1,
      rastro: new Int32Array(2 * RASTRO), rk: 0, n: 0, digere: [], prox: 0, comida: -1 };
    nm.dir = ((nm.ang + 64) >> 7) & 7;
    this.esticar(nm);
    this.lista.push(nm);
    return nm;
  }
  // Ar encostado em alguma coisa (parede ou água): o nematoide não flutua no ar.
  apoio(w, i) {
    const W = w.width;
    for (const j of [i - 1, i + 1, i - W, i + W]) if (w.mat[j] !== M.AR && w.mat[j] !== M.GAS) return true;
    return false;
  }
  // Na água: célula de água, ou ar encostado em água (a borda dela).
  molhado(w, i) {
    const m = w.mat[i];
    if (m === M.AGUA) return true;
    if (m !== M.AR) return false;
    const W = w.width;
    return w.mat[i - 1] === M.AGUA || w.mat[i + 1] === M.AGUA || w.mat[i - W] === M.AGUA || w.mat[i + W] === M.AGUA;
  }
  // Campo de exsudato de uma ponta: distância pelos poros (ar e água) até CHEIRO, numa caixa em
  // volta da ponta. Refeito a cada CAMPO tiques, só quando algum J2 o usa.
  campo(w, r) {
    let c = this.campos.get(r.id);
    if (c && w.tick - c.t < K.CAMPO) return c;
    const W = w.width, H = w.height, e = r.eixo, n = e.length >> 1;
    const ax = e[2 * n - 2], ay = e[2 * n - 1], C = K.CHEIRO;
    const x0 = Math.max(1, ax - C), y0 = Math.max(1, ay - C), x1 = Math.min(W - 2, ax + C), y1 = Math.min(H - 2, ay + C);
    const lw = x1 - x0 + 1, lh = y1 - y0 + 1;
    if (!c || c.lw !== lw || c.lh !== lh) c = { dist: new Uint16Array(lw * lh), fila: new Int32Array(lw * lh), lw, lh };
    c.x0 = x0; c.y0 = y0; c.t = w.tick; c.dist.fill(SEM);
    const { dist, fila } = c;
    let a = 0, b = 0;
    if (this.raizes.viva(r.id)) for (const i of porosDaPonta(w.mat, W, r, this.poros)) {
      const x = i % W - x0, y = Math.floor(i / W) - y0;
      if (x < 0 || y < 0 || x >= lw || y >= lh || dist[y * lw + x] === 0) continue;
      dist[y * lw + x] = 0; fila[b++] = y * lw + x;
    }
    while (a < b) {
      const j = fila[a++], d = dist[j] + 1;
      if (d > C) break;
      const x = j % lw, y = (j - x) / lw;
      if (x > 0) b = this.passo(w, c, j - 1, x0 + x - 1, y0 + y, d, b);
      if (x < lw - 1) b = this.passo(w, c, j + 1, x0 + x + 1, y0 + y, d, b);
      if (y > 0) b = this.passo(w, c, j - lw, x0 + x, y0 + y - 1, d, b);
      if (y < lh - 1) b = this.passo(w, c, j + lw, x0 + x, y0 + y + 1, d, b);
    }
    this.campos.set(r.id, c);
    return c;
  }
  passo(w, c, j, x, y, d, b) {
    if (c.dist[j] !== SEM || !FLUIDO(w.mat[y * w.width + x])) return b;
    c.dist[j] = d; c.fila[b] = j;
    return b + 1;
  }
  lerCampo(c, w, i) {
    const x = i % w.width - c.x0, y = Math.floor(i / w.width) - c.y0;
    return x < 0 || y < 0 || x >= c.lw || y >= c.lh ? SEM : c.dist[y * c.lw + x];
  }
  // O J2 escolhe a ponta viva de menor distância pelos poros (entre as que estão a até CHEIRO).
  procurar(w, nm) {
    nm.alvo = -1;
    if (!this.raizes) return;
    let melhor = SEM;
    for (const r of this.raizes.ramos) {
      if (r.ordem === 0 || !this.raizes.viva(r.id)) continue;
      const e = r.eixo, n = e.length >> 1;
      if (Math.abs(e[2 * n - 2] - nm.x) > K.CHEIRO || Math.abs(e[2 * n - 1] - nm.y) > K.CHEIRO) continue;
      const d = this.lerCampo(this.campo(w, r), w, nm.y * w.width + nm.x);
      if (d < melhor) { melhor = d; nm.alvo = r.id; }
    }
  }
  // Posição da cabeça (em 1/256 de célula); o rastro ganha um ponto a cada 2 células andadas.
  por(nm, fx, fy) {
    nm.fx = fx; nm.fy = fy; nm.x = fx >> 8; nm.y = fy >> 8;
    const r = nm.rastro, k = 2 * nm.rk, dx = fx - r[k], dy = fy - r[k + 1];
    if (dx * dx + dy * dy >= ELO * ELO) { nm.rk = (nm.rk + 1) % RASTRO; r[2 * nm.rk] = fx; r[2 * nm.rk + 1] = fy; }
  }
  // Rastro reto atrás da cabeça, no rumo atual (ao nascer, ao ser levado longe e enrolado de vez).
  esticar(nm) {
    const r = nm.rastro, c = COS[nm.ang], s = SEN[nm.ang];
    nm.rk = 0;
    for (let k = 0; k < RASTRO; k++) {
      const j = (RASTRO - k) % RASTRO, d = k * ELO;
      r[2 * j] = nm.fx - ((c * d) >> 12); r[2 * j + 1] = nm.fy - ((s * d) >> 12);
    }
  }
  enrolar(nm) {
    nm.estado = ENROLADO;
    nm.enrola = perto(nm.enrola, 256, K.ENROLA);
    nm.vigor = perto(nm.vigor, K.PARADO, 24);
    if (nm.enrola === 256) this.esticar(nm);
  }
  // A explosão avisa no mesmo tique (particles.aoExplodir); o arremesso sai no tique dos nematoides.
  explosao(x, y, e, r) { this.explosoes.push(x, y, e, r); }
  // Arremesso: energia que chega até a cabeça (cai com a distância e com o que está no caminho, como
  // no colêmbolo) vira velocidade para fora do centro.
  arremessar(w, nm) {
    const ex = this.explosoes;
    for (let k = 0; k < ex.length; k += 4) {
      const x0 = ex[k], y0 = ex[k + 1], alc = (ex[k + 3] * CG.NEMA_EXPLO) >> 8, dx = nm.x - x0, dy = nm.y - y0, d2 = dx * dx + dy * dy;
      if (d2 > alc * alc) continue;
      const d = Math.sqrt(d2);
      let e = Math.floor(ex[k + 2] * (alc - d) / alc);
      const n = Math.max(Math.abs(dx), Math.abs(dy));
      for (let q = 1; q < n && e > 0; q++) {
        const x = x0 + Math.round(dx * q / n), y = y0 + Math.round(dy * q / n);
        if (w.inside(x, y)) e -= Math.min(255, HARD[w.mat[w.index(x, y)]]) * P.EXPLO_BLOCK;
      }
      if (e <= 0) continue;
      const v = Math.min(CG.NEMA_VMAX, e * CG.NEMA_EMPURRA), l = Math.max(1, d);
      const h = hash(w.seed, w.tick, nm.id, 424);
      const ux = d2 ? dx / l : ((h & 255) - 128) / 128, uy = d2 ? dy / l : -1;
      nm.voo = { vx: Math.trunc(ux * v), vy: Math.trunc(uy * v) - (v >> 2) };
      if (nm.estado === FIXO) this.soltar(nm);
      nm.estado = ENROLADO; nm.enrola = 256;
    }
  }
  // Um tique de voo: gravidade e o caminho célula a célula; para ao bater em sólido ou entrar na água.
  voar(w, nm) {
    const v = nm.voo, W = w.width;
    v.vy = Math.min(CG.NEMA_VMAX, v.vy + CG.NEMA_G);
    let fx = nm.fx + v.vx, fy = nm.fy + v.vy;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(v.vx), Math.abs(v.vy)) / 128));
    let px = nm.fx, py = nm.fy;
    for (let q = 1; q <= n; q++) {
      const qx = nm.fx + Math.trunc(v.vx * q / n), qy = nm.fy + Math.trunc(v.vy * q / n), x = qx >> 8, y = qy >> 8;
      if (x < 1 || y < 1 || x >= W - 1 || y >= w.height - 1 || !FLUIDO(w.mat[y * W + x])) { nm.voo = null; fx = px; fy = py; break; }
      px = qx; py = qy;
      if (w.mat[y * W + x] === M.AGUA) { nm.voo = null; fx = qx; fy = qy; break; }
    }
    this.por(nm, fx, fy);
    this.enrolar(nm);
  }
  // Ácido forte ou chama na cabeça (ou encostados nela): morre. Devolve a causa (ou '').
  morte(w, i) {
    const W = w.width, heat = w.fire?.heat;
    for (const j of [i, i - 1, i + 1, i - W, i + W]) {
      if (j < 0 || j >= w.mat.length) continue;
      if (w.mat[j] === M.AGUA && w.solk[j] === SOL.ACIDO && w.sol[j] >= CG.NEMA_ACIDO) return 'acido';
      if (heat && heat[j] >= CG.NEMA_FOGO) return 'fogo';
    }
    return '';
  }
  run(w) {
    const W = w.width;
    let mortos = 0;
    const nascidos = [];
    for (const nm of this.lista) {
      if (this.explosoes.length) this.arremessar(w, nm);
      const causa = this.morte(w, nm.y * W + nm.x);
      if (causa) {
        nm.morto = true; mortos++; this.causas[causa]++;
        // O N do bacterívoro morto volta como amônio.
        const n = this.guardado(nm);
        if (n && this.alca) this.alca.excretar(w, nm.fx, nm.fy, n, nm.id);
        continue;
      }
      if (nm.tipo === BACTERIVORO) this.digerir(w, nm, nascidos);
      if (nm.voo) { this.voar(w, nm); continue; }
      let i = nm.y * W + nm.x;
      // Dentro de sólido (a minhoca passou, a argila inchou): sai para o poro mais perto.
      if (!FLUIDO(w.mat[i])) { if (!this.resgatar(w, nm)) { this.enrolar(nm); continue; } i = nm.y * W + nm.x; }
      // A água que corre leva o nematoide.
      if (w.mat[i] === M.AGUA && (w.vx[i] || w.vy[i])) { this.arrastar(w, nm, i); i = nm.y * W + nm.x; }
      // Sem apoio nenhum (no meio do ar): cai, enrolado.
      if (w.mat[i] === M.AR && !this.apoio(w, i)) {
        if (FLUIDO(w.mat[i + W])) this.por(nm, nm.fx, nm.fy + 256);
        this.enrolar(nm);
        continue;
      }
      if (!this.molhado(w, i)) { if (nm.estado === FIXO) this.soltar(nm); this.enrolar(nm); continue; }
      // Na água: desenrola e nada.
      nm.enrola = perto(nm.enrola, 0, K.ENROLA);
      if (nm.estado === FIXO) {
        if (this.raizes?.viva(nm.alvo) && w.mat[nm.ferida] === M.RAIZ) { nm.vigor = perto(nm.vigor, K.PARADO, 24); continue; }
        this.soltar(nm);
      }
      nm.estado = NADANDO;
      if (nm.enrola > 128) continue;
      let alvo = -1, giro = K.GIRO;
      if (nm.tipo === J2) {
        if (nm.alvo < 0 || !this.raizes?.viva(nm.alvo) || (w.tick + nm.id) % 180 === 0) this.procurar(w, nm);
        if (nm.alvo >= 0) alvo = this.rumoDoCampo(w, nm, i);
        if (nm.estado === FIXO) continue;
      } else if (nm.tipo === BACTERIVORO) {
        if (this.pastar(w, nm)) continue;
        alvo = this.rumoDaComida(w, nm);
      }
      if (alvo < 0) {
        // À deriva: a curva muda devagar (passeio do giro), como na janela de teste.
        const h = hash(w.seed, w.tick, nm.id, 422);
        if ((h & 15) === 0) nm.giro = Math.max(-K.DERIVA, Math.min(K.DERIVA, nm.giro + ((h >>> 4) & 1 ? 1 : -1)));
        if ((h >>> 5) % 600 === 0) nm.lado = -nm.lado;
        alvo = (nm.ang + nm.giro) & (VOLTA - 1); giro = VOLTA;
      }
      const andou = this.nadar(w, nm, i, alvo, giro);
      nm.vigor = perto(nm.vigor, andou ? 256 : K.PARADO, 24);
      if (andou) nm.fase = (nm.fase + K.ONDA) & (VOLTA - 1);
    }
    this.explosoes.length = 0;
    if (mortos) { this.lista = this.lista.filter(nm => !nm.morto); this.mortos += mortos; }
    for (const nm of nascidos) this.lista.push(nm);
  }
  // ——— E1: o rabditídeo (bacterívoro) ———
  // Célula de solo com bactérias (pelo menos COME_MIN) encostada na cabeça (até 1 célula), a mais cheia.
  comidaPerto(w, nm) {
    let alvo = -1, mv = K.COME_MIN - 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = nm.x + dx, y = nm.y + dy;
      if (!w.inside(x, y)) continue;
      const j = w.index(x, y), v = w.bio.bioInt[j];
      if (v > mv && CAP[w.mat[j]] && w.mat[j] !== M.RAIZ) { mv = v; alvo = j; }
    }
    return alvo;
  }
  // Com bactéria encostada na cabeça: para e come (BOCADO células a cada COME tiques).
  pastar(w, nm) {
    if (this.comidaPerto(w, nm) < 0) { if (nm.estado === COMENDO) nm.estado = NADANDO; return false; }
    nm.estado = COMENDO;
    nm.vigor = perto(nm.vigor, K.PARADO, 24);
    if (w.tick < nm.prox || !this.alca) return true;
    for (let b = 0; b < K.BOCADO; b++) {
      const j = this.comidaPerto(w, nm);
      if (j < 0) break;
      nm.digere.push({ t: w.tick + K.DIGERE, n: this.alca.comer(w, j) });
      nm.intestino = (nm.intestino ?? 0) + KF.BOCADO_NEMA;
      this.contas.comidas++;
    }
    nm.prox = w.tick + K.COME;
    return true;
  }
  // Rumo para a célula com mais bactérias na caixa de SENTE_R (refeito a cada SENTE tiques), ou -1.
  rumoDaComida(w, nm) {
    if (nm.comida < 0 || (w.tick + nm.id) % K.SENTE === 0) {
      nm.comida = -1;
      let melhor = -1;
      const R = K.SENTE_R;
      for (let dy = -R; dy <= R; dy += 3) for (let dx = -R; dx <= R; dx += 3) {
        const x = nm.x + dx, y = nm.y + dy;
        if (!w.inside(x, y)) continue;
        const j = w.index(x, y), v = w.bio.bioInt[j];
        if (v < K.COME_MIN || !CAP[w.mat[j]]) continue;
        const s = v - 3 * (Math.abs(dx) + Math.abs(dy));
        if (s > melhor) { melhor = s; nm.comida = j; }
      }
    }
    if (nm.comida < 0) return -1;
    const W = w.width, dx = nm.comida % W - nm.x, dy = w.top + Math.floor(nm.comida / W) - nm.y;
    if (!dx && !dy) return -1;
    return Math.round(Math.atan2(dy, dx) * VOLTA / (2 * Math.PI) + VOLTA) & (VOLTA - 1);
  }
  // Digestão, respiração e juvenis.
  digerir(w, nm, nascidos) {
    if (nm.digere.length) {
      let k = 0;
      for (const d of nm.digere) {
        if (d.t > w.tick) { nm.digere[k++] = d; continue; }
        const guarda = (d.n * K.GUARDA) >> 8, sai = d.n - guarda;
        nm.n += guarda;
        if (sai && this.alca) this.alca.excretar(w, nm.fx, nm.fy, sai, nm.id); else nm.n += sai;
      }
      nm.digere.length = k;
    }
    if (nm.n && (w.tick + nm.id * 5) % K.RESPIRA === 0 && this.alca) { nm.n--; this.alca.excretar(w, nm.fx, nm.fy, 1, nm.id); }
    if (nm.intestino >= 1024 && w.tick - (nm.ultimaFezes ?? -KF.MIN_NEMA) >= KF.MIN_NEMA) this.defecar(w, nm);
    if (nm.n < K.DIVIDE) return;
    let perto = nascidos.length;
    for (const o of this.lista) if (o.tipo === BACTERIVORO && !o.morto && Math.abs(o.x - nm.x) <= K.TETO_R && Math.abs(o.y - nm.y) <= K.TETO_R) perto++;
    if (perto >= K.TETO) return;
    const lista = this.lista;
    this.lista = nascidos;
    const f = this.novo(w, BACTERIVORO, nm.x, nm.y);
    this.lista = lista;
    f.n = nm.n >> 1; nm.n -= f.n;
    f.ang = (nm.ang + VOLTA / 2) & (VOLTA - 1); f.prox = w.tick + K.COME;
    this.esticar(f);
    this.contas.juvenis++;
  }
  // E1 (Parte B): pelota de fezes perto da cauda (o fim do corpo, no rastro), com até FEZES.N_NEMA do
  // N guardado.
  defecar(w, nm) {
    if (!this.fezes) return;
    const k = (nm.rk - (K.COMPRIMENTO >> 1) + 1 + 2 * RASTRO) % RASTRO, r = nm.rastro;
    const n = Math.min(nm.n, KF.N_NEMA);
    if (this.fezes.soltar(w, r[2 * k] >> 8, r[2 * k + 1] >> 8, VOLTA_PONTO, n, 'nematoide')) {
      nm.n -= n; nm.intestino -= 1024; nm.ultimaFezes = w.tick;
    }
  }
  // E1 (Parte B): o ácaro comeu o nematoide: sai da lista na hora e o N dele vai para o ácaro.
  comido(w, nm) {
    const n = this.guardado(nm), i = this.lista.indexOf(nm);
    if (i >= 0) this.lista.splice(i, 1);
    nm.n = 0; nm.digere = []; nm.morto = true;
    this.contas.comidos++;
    return n;
  }
  guardado(nm) { let t = nm.n ?? 0; for (const d of nm.digere ?? []) t += d.n; return t; }
  // N dos bacterívoros (com o que estão digerindo), para o livro do N.
  nitrogenio() { let t = 0; for (const nm of this.lista) t += this.guardado(nm); return t; }
  pode(w, j) { return FLUIDO(w.mat[j]) && this.molhado(w, j) && (w.mat[j] === M.AGUA || this.apoio(w, j)); }
  // Caminho livre no rumo a, até OLHA células à frente da cabeça (amostras a cada meia célula).
  livre(w, nm, a, i) {
    const W = w.width;
    for (let d = 1; d <= 2 * K.OLHA; d++) {
      const j = ((nm.fy + SEN[a] * d / 32) >> 8) * W + ((nm.fx + COS[a] * d / 32) >> 8);
      if (j !== i && !this.pode(w, j)) return false;
    }
    return true;
  }
  // Vira para o rumo alvo (no máximo giro por tique; diante da parede, para o lado livre mais perto,
  // mais depressa) e anda, se a célula seguinte deixa.
  nadar(w, nm, i, alvo, giro) {
    const W = w.width, v = w.mat[i] === M.AGUA ? K.VELOC : K.VELOC >> 1;
    const passo = a => ((nm.fy + ((SEN[a] * v) >> 12)) >> 8) * W + ((nm.fx + ((COS[a] * v) >> 12)) >> 8);
    const anda = a => { const j = passo(a); return j === i || this.pode(w, j); };
    if (!anda(nm.ang) || !this.livre(w, nm, nm.ang, i)) {
      let a = -1;
      for (const t of SONDAS) {
        for (const s of [nm.lado, -nm.lado]) {
          const b = (nm.ang + s * t + VOLTA) & (VOLTA - 1);
          if (anda(b) && this.livre(w, nm, b, i)) { a = b; nm.lado = s; break; }
        }
        if (a >= 0) break;
      }
      alvo = a >= 0 ? a : (nm.ang + VOLTA / 2) & (VOLTA - 1);
      giro = K.GIRO_PAREDE;
    }
    const d = ((alvo - nm.ang + VOLTA + VOLTA / 2) & (VOLTA - 1)) - VOLTA / 2;
    nm.ang = (nm.ang + Math.max(-giro, Math.min(giro, d)) + VOLTA) & (VOLTA - 1);
    nm.dir = ((nm.ang + 64) >> 7) & 7;
    if (!anda(nm.ang)) return false;
    this.por(nm, nm.fx + ((COS[nm.ang] * v) >> 12), nm.fy + ((SEN[nm.ang] * v) >> 12));
    return true;
  }
  // Rumo que desce o campo de exsudato (o vizinho de menor distância); na ponta (distância ≤ 1) se
  // fixa e fere a raiz.
  rumoDoCampo(w, nm, i) {
    const r = this.raizes.ramos[nm.alvo], c = this.campo(w, r), W = w.width, d0 = this.lerCampo(c, w, i);
    if (d0 === SEM) return -1;
    if (d0 <= 1 && this.fixar(w, nm, r, i)) return -1;
    let melhor = -1, md = d0;
    for (let k = 0; k < 8; k++) {
      const d = this.lerCampo(c, w, i + DX[k] + DY[k] * W);
      if (d < md) { md = d; melhor = k; }
    }
    return melhor < 0 ? -1 : melhor * (VOLTA / 8);
  }
  fixar(w, nm, r, i) {
    const W = w.width, x = i % W, y = Math.floor(i / W), dono = this.raizes.dono;
    let alvo = -1, md = 1e9;
    for (let dy = -r.raio - 3; dy <= r.raio + 3; dy++) for (let dx = -r.raio - 3; dx <= r.raio + 3; dx++) {
      const j = (y + dy) * W + x + dx;
      if (w.mat[j] === M.RAIZ && dono[j] === r.id + 1 && dx * dx + dy * dy < md) { md = dx * dx + dy * dy; alvo = j; }
    }
    if (alvo < 0) return false;
    const ax = alvo % W - x, ay = Math.floor(alvo / W) - y;
    nm.dir = DIR(ax, ay); nm.ang = Math.round(Math.atan2(ay, ax) * VOLTA / (2 * Math.PI) + VOLTA) & (VOLTA - 1);
    nm.estado = FIXO; nm.ferida = alvo;
    this.raizes.feridas.add(alvo);
    return true;
  }
  soltar(nm) { nm.ferida = -1; nm.alvo = -1; }
  // Arrasto pela água: a velocidade do fluido (1/8 de célula por subpasso), pelo caminho livre.
  arrastar(w, nm, i) {
    const W = w.width, s = P.FLUID_SUBSTEPS * K.ARRASTO;
    let dx = Math.trunc(w.vx[i] * s / 64), dy = Math.trunc(w.vy[i] * s / 64);
    dx = Math.max(-K.ARRASTO_MAX, Math.min(K.ARRASTO_MAX, dx)); dy = Math.max(-K.ARRASTO_MAX, Math.min(K.ARRASTO_MAX, dy));
    while (dx || dy) {
      const sx = Math.sign(dx), sy = Math.sign(dy), j = (nm.y + sy) * W + nm.x + sx;
      if (!FLUIDO(w.mat[j])) break;
      this.por(nm, nm.fx + sx * 256, nm.fy + sy * 256); dx -= sx; dy -= sy;
    }
  }
  // Para o poro mais perto (anéis de raio crescente, até RESGATE), de preferência molhado.
  resgatar(w, nm) {
    const W = w.width, H = w.height;
    for (let r = 1; r <= K.RESGATE; r++) {
      let seco = -1;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += (Math.abs(dy) === r ? 1 : 2 * r)) {
        const x = nm.x + dx, y = nm.y + dy;
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const j = y * W + x;
        if (!FLUIDO(w.mat[j])) continue;
        if (this.molhado(w, j) || w.mat[j] === M.AGUA) { this.levar(nm, x, y); return true; }
        if (seco < 0 && this.apoio(w, j)) seco = j;
      }
      if (seco >= 0) { this.levar(nm, seco % W, Math.floor(seco / W)); return true; }
    }
    return false;
  }
  levar(nm, x, y) { nm.fx = (x << 8) + 128; nm.fy = (y << 8) + 128; nm.x = x; nm.y = y; this.esticar(nm); }
  // Para o painel e os testes.
  contagem() {
    const c = [0, 0, 0, 0];
    for (const nm of this.lista) c[nm.estado]++;
    return c;
  }
}
export const DIR = (dx, dy) => {
  const sx = Math.sign(dx), sy = Math.sign(dy);
  for (let k = 0; k < 8; k++) if (DX[k] === sx && DY[k] === sy) return k;
  return 0;
};
