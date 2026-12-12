import { M, LAGO_VIVO, ACARO } from './params.js';
import { hash } from './rng.js';
import { AGUA, MORTO, VIBRA_PASSO } from './colembolo.js';
import { FUN } from './fase-agua.js';

// O nematoide caçador da fase da água (Lote 28, aprovado pelo Marco em 11/12/2026; não é o J2 da
// raiz). Vive só na água do lago: em repouso nada em laço em volta de casa; sente o colêmbolo na água
// pela vibração (a mesma do ácaro), vai até ele e, a ARRANCA células, dá a arrancada. Não morde: gruda
// pelo dente num ponto do casco abaixo d'água (barriga e lados) e pesa (ele boia mais fundo, nada mais
// devagar e, com AFUNDA grudados, afunda) e suga a vida devagar. Não sai da água sozinho; grudado fora
// d'água, seca e cai. Os 5 estados do LEIA: nadando, arrancada, grudado, secando, estourando.
//
// O bicho é um ponto (a ponta do dente, em 1/256 de célula) com um rumo (1/1024 de volta); o corpo de
// 31 células vem atrás dele no desenho (render/cacador.js), que não volta para a simulação.
const K = LAGO_VIVO.CACADOR;
export const NADANDO = 0, ARRANCADA = 1, GRUDADO = 2, SECANDO = 3, ESTOURANDO = 4, MORTO_C = 5;
export const NOME_ESTADO_CACADOR = ['nadando', 'arrancada', 'grudado', 'secando', 'estourando', 'morto'];
const VOLTA = 1024, ONE = 256;
const COS = new Int32Array(VOLTA), SEN = new Int32Array(VOLTA);
for (let a = 0; a < VOLTA; a++) { COS[a] = Math.round(Math.cos(a * 2 * Math.PI / VOLTA) * 4096); SEN[a] = Math.round(Math.sin(a * 2 * Math.PI / VOLTA) * 4096); }
// Os pontos do casco (em células, do centro do colêmbolo): a elipse PONTO_RX × PONTO_RY, da lateral
// direita pela barriga até a esquerda, espaçados de ao menos PONTO_DIST (quadras).
// MAX pontos igualmente espaçados pelo arco, de PONTO_A0 graus (acima da linha do meio, do lado direito)
// a 180 − PONTO_A0 (do lado esquerdo): os de cima só ficam debaixo d'água quando ele já boia fundo.
export const PONTOS = [];
{
  const amostra = [];
  let L = 0, ant = null;
  for (let g = K.PONTO_A0 * 10; g <= (180 - K.PONTO_A0) * 10; g++) {
    const a = g / 10 * Math.PI / 180, p = [K.PONTO_RX * Math.cos(a), K.PONTO_RY * Math.sin(a)];
    if (ant) L += Math.hypot(p[0] - ant[0], p[1] - ant[1]);
    amostra.push([L, p]); ant = p;
  }
  for (let k = 0; k < K.MAX; k++) {
    const t = L * k / (K.MAX - 1), q = amostra.find(s => s[0] >= t - 1e-9) ?? amostra[amostra.length - 1];
    const p = q[1].map(Math.round);
    if (PONTOS.every(o => Math.abs(o[0] - p[0]) + Math.abs(o[1] - p[1]) >= K.PONTO_DIST)) PONTOS.push(p);
  }
}
const angDe = (dx, dy) => ((Math.round(Math.atan2(dy, dx) * VOLTA / (2 * Math.PI)) % VOLTA) + VOLTA) % VOLTA;
const difAng = (a, b) => ((b - a + VOLTA * 1.5) % VOLTA) - VOLTA / 2;

export class Cacadores {
  // lista: [{x, y}] (células); funcao: a camada de funções da fase (o gargalo e o funil ficam fora).
  constructor(w, op = {}) {
    this.funcao = op.funcao ?? null;
    this.colembolo = null;
    this.lista = [];
    this.serial = 0;
    for (const p of op.lista ?? []) this.novo(w, p.x, p.y);
  }
  novo(w, x, y) {
    const id = this.serial++, h = hash(0x28ca, 0, id, 1);
    const c = {
      id, fx: (x << 8) + 128, fy: (y << 8) + 128, casa: [x, y], ang: h & 1023, estado: NADANDO, t: 0,
      laco: K.LACO[0] + ((h >>> 10) % (K.LACO[1] - K.LACO[0] + 1)), sentido: (h >>> 20) & 1 ? 1 : -1,
      ponto: -1, seco: 0, descansa: 0, vy: 0, fase: (h >>> 12) % 1000 / 1000 * 6.283,
      // O caminho da cabeça (da mais nova para a mais velha, em 1/256): o corpo vai por ele, na água.
      rastro: [[(x << 8) + 128, (y << 8) + 128]],
    };
    this.lista.push(c);
    // Nasce já nadando: o laço de NASCE tiques desenha o caminho por onde o corpo vem.
    for (let k = 0; k < K.NASCE; k++) { this.laco(w, c); this.marcar(c); }
    c.t = 0;
    return c;
  }
  // Água boa para o caçador nadar: água (sem ácido), fora do gargalo e do funil.
  agua(w, x, y) {
    if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) return false;
    const i = w.index(x, y);
    if (w.mat[i] !== M.AGUA || w.sol[i]) return false;
    const f = this.funcao ? this.funcao[y * w.width + x] : 0;
    return f !== FUN.GARGALO && f !== FUN.FUNIL;
  }
  aguaQualquer(w, x, y) {
    return x >= 0 && x < w.width && y >= w.top && y < w.top + w.height && w.mat[w.index(x, y)] === M.AGUA;
  }
  // Água a até 2 células (o ponto do casco encostado no fundo continua molhado).
  molhado(w, x, y) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (this.aguaQualquer(w, x + dx, y + dy)) return true;
    return false;
  }
  solido(w, x, y) {
    if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) return true;
    const m = w.mat[w.index(x, y)];
    return m !== M.AR && m !== M.AGUA && m !== M.GAS;
  }
  // Guarda a cabeça no rastro a cada RASTRO_PASSO; até RASTRO pontos.
  marcar(c) {
    const r = c.rastro, u = r[0];
    if (Math.abs(c.fx - u[0]) + Math.abs(c.fy - u[1]) < K.RASTRO_PASSO) return;
    r.unshift([c.fx, c.fy]);
    if (r.length > K.RASTRO) r.length = K.RASTRO;
  }
  // Quantos estão grudados no colêmbolo (o peso; colembolo.js lê).
  grudados() { let n = 0; for (const c of this.lista) if (c.estado === GRUDADO) n++; return n; }
  // O ponto do casco p está debaixo d'água agora?
  pontoNaAgua(w, col, p) { return this.aguaQualquer(w, col.cx + PONTOS[p][0], col.cy + PONTOS[p][1]); }
  // O ponto livre (debaixo d'água) mais perto do caçador; -1 se não há.
  pontoLivre(w, col, c) {
    const usados = new Set(this.lista.filter(o => o !== c && o.ponto >= 0 && o.estado !== SECANDO).map(o => o.ponto));
    if (usados.size >= K.MAX) return -1;
    let melhor = -1, md = Infinity;
    for (let p = 0; p < PONTOS.length; p++) {
      if (usados.has(p) || !this.pontoNaAgua(w, col, p)) continue;
      const dx = col.cx + PONTOS[p][0] - (c.fx >> 8), dy = col.cy + PONTOS[p][1] - (c.fy >> 8), d = dx * dx + dy * dy;
      if (d < md) { md = d; melhor = p; }
    }
    return melhor;
  }
  // O alcance em que o caçador sente o colêmbolo (0: não sente). Só na água; nadando conta como passo.
  alcance(w, col) {
    if (!col || col.modo === MORTO || !col.aguaNoCasco(w, col.cx, col.cy)) return 0;
    const v = col.vibra || (col.modo === AGUA && (col.nado || col.entrada.mx) ? VIBRA_PASSO : 0);
    return v ? ACARO.VIBRA[v] ?? 0 : K.SENTE_PARADO;
  }

  run(w) {
    const col = this.colembolo;
    const alc = this.alcance(w, col);
    for (const c of this.lista) {
      c.t++;
      if (c.estado === MORTO_C) continue;
      if (c.estado === ESTOURANDO) { if (c.t > K.SECANDO) c.estado = MORTO_C; continue; }
      if (c.estado === SECANDO) { this.cair(w, c); if (c.t > K.SECANDO) c.estado = MORTO_C; continue; }
      if (c.estado === GRUDADO) { this.grudado(w, c, col); continue; }
      if (c.descansa > 0) c.descansa--;
      // Caça: o colêmbolo na água, dentro do alcance, com ponto livre.
      let alvo = null;
      if (alc && !c.descansa) {
        const dx = col.cx - (c.fx >> 8), dy = col.cy - (c.fy >> 8);
        if (dx * dx + dy * dy <= alc * alc) {
          const p = this.pontoLivre(w, col, c);
          if (p >= 0) { c.ponto = p; alvo = [col.cx + PONTOS[p][0], col.cy + PONTOS[p][1]]; }
        }
      }
      if (c.estado === ARRANCADA && !alvo) { c.estado = NADANDO; c.t = 0; c.descansa = K.DESCANSA; c.ponto = -1; }
      if (!alvo) { c.ponto = -1; c.melhor = undefined; this.laco(w, c); this.marcar(c); continue; }
      this.cacar(w, c, alvo);
      this.marcar(c);
    }
    this.lista = this.lista.filter(c => c.estado !== MORTO_C || c.t < 2);
  }
  // Um passo de v (1/256) no rumo a; desvia da parede (e do que não é água boa) pelas sondas.
  nadar(w, c, a, v, sonda = 4) {
    for (const d of [0, 48, -48, 96, -96, 160, -160, 256, -256, 384, -384, 512]) {
      const b = (a + d + VOLTA) & 1023;
      const nx = c.fx + ((COS[b] * v) >> 12), ny = c.fy + ((SEN[b] * v) >> 12);
      const sx = (nx >> 8) + ((COS[b] * sonda) >> 12), sy = (ny >> 8) + ((SEN[b] * sonda) >> 12);
      if (!this.agua(w, nx >> 8, ny >> 8) || !this.agua(w, sx, sy)) continue;
      c.fx = nx; c.fy = ny; c.ang = b;
      return d === 0;
    }
    return false;
  }
  // Repouso: o laço em volta de casa (gira sempre para o mesmo lado; longe de casa, volta).
  laco(w, c) {
    if (c.estado !== NADANDO) { c.estado = NADANDO; c.t = 0; }
    const giro = Math.max(1, Math.round(K.NADA_V * VOLTA / (2 * Math.PI * c.laco * ONE)));
    let a = (c.ang + c.sentido * giro + VOLTA) & 1023;
    const dx = c.casa[0] - (c.fx >> 8), dy = c.casa[1] - (c.fy >> 8);
    if (dx * dx + dy * dy > K.LONGE * K.LONGE) {
      const d = difAng(a, angDe(dx, dy));
      a = (a + Math.max(-K.GIRO_CACA, Math.min(K.GIRO_CACA, d)) + VOLTA) & 1023;
    }
    // Fora d'água boa (a água baixou, o gargalo): fica parado (a Parte 5 cuida do seco).
    if (!this.agua(w, c.fx >> 8, c.fy >> 8)) return;
    if (!this.nadar(w, c, a, K.NADA_V)) c.sentido = -c.sentido;
  }
  cacar(w, c, alvo) {
    const x = c.fx / ONE, y = c.fy / ONE, dx = alvo[0] + .5 - x, dy = alvo[1] + .5 - y, d = Math.hypot(dx, dy);
    if (c.estado === NADANDO && d < K.ARRANCA) { c.estado = ARRANCADA; c.t = 0; }
    if (c.estado === ARRANCADA && c.t > K.ARRANCADA_T) { c.estado = NADANDO; c.t = 0; c.descansa = K.DESCANSA; c.ponto = -1; return; }
    const v = c.estado === ARRANCADA ? K.ARRANCADA_V : K.CACA_V;
    // Chegou: gruda pelo dente.
    if (d * ONE <= v + 96) { c.fx = (alvo[0] << 8) + 128; c.fy = (alvo[1] << 8) + 128; c.estado = GRUDADO; c.t = 0; c.seco = 0; return; }
    // Sem chegar mais perto por PRESO tiques (uma parede no caminho): desiste e descansa.
    if (c.melhor === undefined || d < c.melhor - .5) { c.melhor = d; c.preso = 0; }
    else if (++c.preso > K.PRESO) { c.estado = NADANDO; c.t = 0; c.descansa = K.DESCANSA; c.ponto = -1; c.melhor = undefined; return; }
    const quer = angDe(dx, dy);
    if (c.estado === ARRANCADA) c.ang = quer;
    else c.ang = (c.ang + Math.max(-K.GIRO_CACA, Math.min(K.GIRO_CACA, difAng(c.ang, quer))) + VOLTA) & 1023;
    // Na arrancada vai reto: a sonda curta (o colêmbolo está logo ali).
    if (!this.agua(w, c.fx >> 8, c.fy >> 8)) return;
    this.nadar(w, c, c.ang, v, c.estado === ARRANCADA ? 1 : 3);
  }
  // Grudado: anda com o colêmbolo; fora d'água seca e cai em SECA tiques.
  grudado(w, c, col) {
    if (!col || col.modo === MORTO || c.ponto < 0) { this.soltar(c); return; }
    const [px, py] = PONTOS[c.ponto];
    c.fx = ((col.cx + px) << 8) + 128; c.fy = ((col.cy + py) << 8) + 128;
    c.ang = (768 + (Math.abs(px) >= 8 ? -Math.sign(px) * 65 : 0) + VOLTA) & 1023;
    if (this.molhado(w, col.cx + px, col.cy + py)) c.seco = 0;
    else if (++c.seco >= K.SECA) { c.estado = SECANDO; c.t = 0; c.ponto = -1; c.vy = 0; return; }
    col.sugar?.(w, K.SUGA);
  }
  // Solta do casco (vivo): volta a nadar, sem caçar por DESCANSA tiques.
  soltar(c) { c.estado = NADANDO; c.t = 0; c.ponto = -1; c.descansa = K.DESCANSA; c.seco = 0; }
  // Seco, cai (gravidade) até o chão.
  cair(w, c) {
    c.vy = Math.min(c.vy + K.G, 1024);
    let y = c.fy, x = c.fx >> 8;
    const alvo = c.fy + c.vy;
    while (y < alvo) { const ny = Math.min(alvo, y + 128); if (this.solido(w, x, (ny >> 8) + 1)) { c.vy = 0; break; } y = ny; }
    c.fy = y;
  }
  // Estoura (a Parte 2: o tiro de ar mata no raio). Sem sangue aqui (Parte 3).
  estourar(c) { if (c.estado === MORTO_C || c.estado === ESTOURANDO) return; c.estado = ESTOURANDO; c.t = 0; c.ponto = -1; }
}
