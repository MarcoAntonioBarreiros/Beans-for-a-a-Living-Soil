import { M, P, CAP, FASE as F } from './params.js';
import { hash } from './rng.js';
import { Octave } from './gen.js';
import { Root } from './root.js';
import { BLOCO, RAMPA, SENO, cosT, sinT, ladrilho } from './blocos.js';
import { paletaDe, paintedOptions } from './pintura.js';
import { validar } from './validacao.js';

// Gerador de fase (etapa G1 de docs/gerador-fase.md). A partir da semente, e só dela:
//   1. as faixas (superfície com palhada, horizonte A, pé-de-grade, horizonte B, fundo);
//   2. a rede de poros, "contada" pela vida do solo: galerias da minhoca anécica (verticais,
//      revestidas de coprólito, abertas para o céu), da endógica antiga (horizontais, sinuosas, em
//      parte entupidas de coprólito), canais de raízes mortas (traçados pelo código de crescimento
//      da raiz, root.js), câmaras de empacotamento ligadas por corredores e fendas nos bolsões de
//      argila expansiva;
//   3. o preenchimento do sólido por textura de bloco (blocos.js);
//   4. a validação (validacao.js), que corrige ou sorteia de novo e registra o que fez.
// Tudo em inteiros e por hash: a mesma semente dá a mesma fase.

// O que abriu cada célula aberta (1 a 15). Nas células sólidas, PAREDE | tipo marca a parede
// moldada por aquela galeria e ENTUPIDO | tipo o trecho que a minhoca entupiu de coprólito.
export const REDE = Object.freeze({ CEU: 1, ANECICA: 2, ENDOGICA: 3, RAIZ: 4, CAMARA: 5, CORREDOR: 6, FENDA: 7, LIGACAO: 8 });
export const PAREDE = 0x10, ENTUPIDO = 0x20, PALHA = 0x30;
export const NOME_REDE = ['', 'céu', 'galeria anécica', 'galeria endógica', 'canal de raiz morta', 'câmara de empacotamento',
  'corredor', 'fenda', 'passagem aberta pelo validador'];
// Faixas.
export const FAIXA = Object.freeze({ CEU: 0, A: 1, PE: 2, B: 3, FUNDO: 4 });
export const NOME_FAIXA = ['céu', 'horizonte A', 'pé-de-grade', 'horizonte B', 'fundo'];
// Bolsões dentro das faixas.
const BOLSAO = { EXPANSIVA: 1, GESSO: 2, ALUMINIO: 3 };

const fade = (t, n) => Math.floor(t * t * (3 * n - 2 * t) * 256 / (n * n * n));
// Ruído de valor em 2D, por acesso direto (0..255).
function ruido(seed, x, y, passo, canal) {
  const gx = Math.floor(x / passo), gy = Math.floor(y / passo);
  const fx = fade(x - gx * passo, passo), fy = fade(y - gy * passo, passo);
  const a = hash(seed, gx, gy, canal) & 255, b = hash(seed, gx + 1, gy, canal) & 255;
  const c = hash(seed, gx, gy + 1, canal) & 255, d = hash(seed, gx + 1, gy + 1, canal) & 255;
  return ((a * (256 - fx) + b * fx) * (256 - fy) + (c * (256 - fx) + d * fx) * fy) >> 16;
}
// Seno com ângulo em 1/64 de volta × 256 (interpolado na tabela), × 1024.
const seno = a => { const k = a >> 8, t = a & 255; return (SENO[k & 63] * (256 - t) + SENO[(k + 1) & 63] * t) >> 8; };

// Mundo grosso só para traçar as raízes mortas com o código da raiz (root.js): uma célula aqui é
// RAIZ_GRADE × RAIZ_GRADE células da fase.
class Grossa {
  constructor(seed, width, height) {
    this.seed = seed; this.width = width; this.height = height;
    this.tick = this.top = this.poreVersion = this.fx = this.fy = 0; this.palette = null;
    const n = width * height;
    for (const k of ['mat', 'wat', 'cr', 'cg', 'cb', 'anchor']) this[k] = new Uint8Array(n);
    this.quiet = new Uint8Array(1);
  }
  index(x, y) { return y * this.width + x; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }
  chunkAt() { return 0; }
  touch() {}
}
// A raiz morta não engrossa: o canal é aberto depois, com o raio de cada ordem.
class RaizMorta extends Root { thicken() {} }

export class Gerador {
  constructor(semente) {
    this.seed = semente | 0;
    const W = this.W = F.W, H = this.H = F.H, N = W * H;
    this.rede = new Uint8Array(N);
    this.bolsao = new Uint8Array(N);
    this.galerias = []; this.camaras = []; this.bolsoes = []; this.raizes = [];
    this.n = 0;
  }
  rnd(canal) { return hash(this.seed, this.n++, 0, canal); }
  faixa(x, y) {
    x = Math.max(0, Math.min(this.W - 1, x));
    return y < this.sup[x] ? FAIXA.CEU : y < this.peTopo[x] ? FAIXA.A : y < this.peBase[x] ? FAIXA.PE : y < this.fundo[x] ? FAIXA.B : FAIXA.FUNDO;
  }
  aberto(i) { const r = this.rede[i]; return r > 0 && r < 16; }
  // Limites das faixas, por coluna: duas oitavas de ruído (larga e fina).
  colunas() {
    const W = this.W, seed = this.seed;
    const onda = (passo, canal, amp) => {
      const a = new Octave(seed, W, passo, 1, canal), b = new Octave(seed, W, Math.max(2, passo >> 2), 1, canal + 1);
      a.row(0); b.row(0);
      const out = new Int16Array(W);
      for (let x = 0; x < W; x++) out[x] = ((((a.at(x) * 3 + b.at(x)) >> 2) - 128) * amp) >> 7;
      return out;
    };
    const s = onda(160, 201, F.SUPERFICIE_ONDA), t = onda(240, 203, F.PE_TOPO_ONDA), b = onda(120, 205, F.PE_BASE_ONDA), f = onda(200, 207, F.FUNDO_ONDA);
    this.sup = new Int16Array(W); this.peTopo = new Int16Array(W); this.peBase = new Int16Array(W); this.fundo = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      this.sup[x] = F.SUPERFICIE + s[x];
      this.peTopo[x] = F.PE_TOPO + t[x];
      this.peBase[x] = this.peTopo[x] + F.PE_ESPESSURA + b[x];
      this.fundo[x] = F.FUNDO_TOPO + f[x];
    }
    // O céu é aberto.
    for (let x = 0; x < W; x++) for (let y = 0; y < this.sup[x]; y++) this.rede[y * W + x] = REDE.CEU;
  }
  // Abre um disco de raio r (tipo `kind`) e marca a parede em volta, até `parede` células.
  // `so`: só abre nas faixas da máscara (bit por faixa); fora dela nem a parede é marcada.
  disco(cx, cy, r, kind, parede = 0, so = 0x1f) {
    const W = this.W, H = this.H, R = r + parede, R2 = R * R + R, r2 = r * r + r;
    for (let dy = -R; dy <= R; dy++) {
      const y = cy + dy;
      if (y < 1 || y >= H - 1) continue;
      for (let dx = -R; dx <= R; dx++) {
        const x = cx + dx;
        if (x < 1 || x >= W - 1) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 > R2 || !((so >> this.faixa(x, y)) & 1)) continue;
        const i = y * W + x, now = this.rede[i];
        if (d2 <= r2) { if (!(now > 0 && now < 16)) this.rede[i] = kind; }
        else if (!now) this.rede[i] = PAREDE | kind;
      }
    }
  }
  // Enche um disco de coprólito (trecho entupido): só onde ainda é sólido.
  entope(cx, cy, r, kind) {
    const W = this.W, r2 = r * r + r;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 1 || y < 1 || x >= W - 1 || y >= this.H - 1 || dx * dx + dy * dy > r2) continue;
      const i = y * W + x;
      if (!this.aberto(i)) this.rede[i] = ENTUPIDO | kind;
    }
  }
  // Minhoca anécica: galerias verticais permanentes, da superfície para baixo, revestidas de
  // coprólito. Uma desce até o fundo; as outras terminam numa câmara no horizonte B.
  anecicas() {
    const { W, H } = this, seed = this.seed, funda = hash(seed, 0, 9, 210) % F.ANEC_N;
    for (let k = 0; k < F.ANEC_N; k++) {
      const x0 = Math.floor((2 * k + 1) * W / (2 * F.ANEC_N)) + (hash(seed, k, 0, 210) % 161) - 80;
      const r = F.ANEC_R + hash(seed, k, 1, 210) % F.ANEC_R_VAR;
      const fundoB = this.peBase[x0] + 120, faixaB = this.fundo[x0] - 80 - fundoB;
      const fim = k === funda ? H - 70 : fundoB + hash(seed, k, 2, 210) % Math.max(1, faixaB);
      // Desvio lento (passo 220) e tremor (passo 40), por ruído ao longo da profundidade.
      const deriva = new Octave(seed, H + 300, 220, 1, 223 + k), tremor = new Octave(seed, H + 300, 40, 1, 220 + k);
      deriva.row(0); tremor.row(0);
      const pontos = [];
      let x = x0;
      for (let y = this.sup[x0] - r; y <= fim; y += 2) {
        const t = Math.max(0, y + 100);
        x = x0 + (((deriva.at(t) - 128) * F.ANEC_SERPENTE) >> 7) + (((tremor.at(t) - 128) * F.ANEC_TREMOR) >> 7);
        this.disco(x, y, r, REDE.ANECICA, F.ANEC_REVESTE);
        if ((y - this.sup[x0]) % 16 === 0) pontos.push(x, y, r);
      }
      // Câmara terminal (onde a minhoca passa a estação seca).
      const rc = Math.floor(r * 14 / 10);
      this.disco(x, fim, rc, REDE.ANECICA, F.ANEC_REVESTE);
      pontos.push(x, fim, rc);
      this.galerias.push({ tipo: REDE.ANECICA, raio: r, pontos, ateOFundo: k === funda });
    }
  }
  // Minhoca endógica antiga: galerias horizontais e sinuosas, que ficam no horizonte (A ou B),
  // com trechos abertos e trechos entupidos de coprólito.
  endogicas() {
    const W = this.W;
    for (let n = 0; n < F.ENDO_A + F.ENDO_B; n++) {
      const faixa = n < F.ENDO_A ? FAIXA.A : FAIXA.B;
      let r = F.ENDO_R + this.rnd(211) % F.ENDO_R_VAR;
      if (faixa === FAIXA.B) r = (r * 3) >> 2;
      const lim = x => faixa === FAIXA.A ? [this.sup[x] + r + 10, this.peTopo[x] - r - 10] : [this.peBase[x] + r + 10, this.fundo[x] - r - 10];
      let x = 80 + this.rnd(211) % (W - 160);
      const [lo0, hi0] = lim(x);
      let y = lo0 + this.rnd(211) % Math.max(1, hi0 - lo0);
      const rumo = this.rnd(211) & 1 ? 0 : 32;
      let dir = (rumo + (this.rnd(211) % 7) - 3) & 63;
      let px = x << 10, py = y << 10;
      const len = F.ENDO_COMP + this.rnd(211) % F.ENDO_COMP_VAR;
      let aberto = true, resta = F.ENDO_TRECHO + this.rnd(211) % F.ENDO_TRECHO_VAR;
      const pontos = [], trechos = [];
      for (let t = 0; t < len; t++) {
        if (t % 6 === 0) dir = (dir + (this.rnd(212) % 3) - 1) & 63;
        // Fica perto da horizontal (rumo ± ENDO_INCLINA) e dentro do horizonte.
        const base = Math.abs(((dir - 0 + 32) & 63) - 32) < 16 ? 0 : 32, desvio = ((dir - base + 32) & 63) - 32;
        if (desvio > F.ENDO_INCLINA) dir = (dir - 1) & 63; else if (desvio < -F.ENDO_INCLINA) dir = (dir + 1) & 63;
        const [lo, hi] = lim(x), sobe = base === 0 ? -1 : 1;
        if (y < lo) dir = (dir - sobe) & 63; else if (y > hi) dir = (dir + sobe) & 63;
        if ((x < 60 && cosT(dir) < 0) || (x > W - 60 && cosT(dir) > 0)) dir = (32 - dir) & 63;
        px += cosT(dir); py += sinT(dir);
        x = px >> 10; y = py >> 10;
        if (t % 3 === 0) {
          if (aberto) this.disco(x, y, r, REDE.ENDOGICA, 2, 1 << faixa);
          else this.entope(x, y, r, REDE.ENDOGICA);
        }
        if (t % 16 === 0) { pontos.push(x, y, r); trechos.push(aberto ? 1 : 0); }
        if (--resta <= 0) {
          aberto = this.rnd(213) % 100 >= F.ENDO_ENTUPIDO;
          resta = F.ENDO_TRECHO + this.rnd(213) % F.ENDO_TRECHO_VAR;
        }
      }
      this.galerias.push({ tipo: REDE.ENDOGICA, raio: r, faixa, pontos, trechos });
    }
  }
  // Bolsões (lumpy ellipses) gravados na camada de bolsões: argila expansiva e gesso no B,
  // Al³⁺ no fundo.
  elipse(cx, cy, rx, ry, faixa, valor, canal) {
    const W = this.W, lim = rx * rx * ry * ry;
    for (let dy = -ry - 8; dy <= ry + 8; dy++) for (let dx = -rx - 8; dx <= rx + 8; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 1 || y < 1 || x >= W - 1 || y >= this.H - 1 || this.faixa(x, y) !== faixa) continue;
      const d = dx * dx * ry * ry + dy * dy * rx * rx, wob = ruido(this.seed, x, y, 24, canal) - 128;
      if (d * 256 <= lim * (256 + ((wob * 3) >> 1))) this.bolsao[y * W + x] = valor;
    }
  }
  bolsoesDeArgila() {
    const W = this.W, n = this.rnd(214) % (F.FENDA_BOLSOES + 1);
    for (let k = 0; k < n; k++) {
      const x = 200 + this.rnd(214) % (W - 400), rx = 110 + this.rnd(214) % 90, ry = 60 + this.rnd(214) % 40;
      const y = this.peBase[x] + ry + 40 + this.rnd(214) % Math.max(1, this.fundo[x] - this.peBase[x] - 2 * ry - 120);
      this.elipse(x, y, rx, ry, FAIXA.B, BOLSAO.EXPANSIVA, 215);
      this.bolsoes.push({ tipo: 'argila expansiva', x, y, rx, ry });
      this.fendas(x, y, rx, ry);
    }
    const g = 1 + this.rnd(216) % 2;
    for (let k = 0; k < g; k++) {
      const x = 150 + this.rnd(216) % (W - 300), rx = 90 + this.rnd(216) % 80, ry = 36 + this.rnd(216) % 30;
      const y = this.fundo[x] - ry - 30 - this.rnd(216) % 140;
      this.elipse(x, y, rx, ry, FAIXA.B, BOLSAO.GESSO, 217);
      this.bolsoes.push({ tipo: 'veios de gesso', x, y, rx, ry });
    }
    for (let k = 0; k < F.AL_BOLSOES; k++) {
      const x = 120 + this.rnd(218) % (W - 240), rx = 80 + this.rnd(218) % 80, ry = 46 + this.rnd(218) % 40;
      const y = this.fundo[x] + ry + 30 + this.rnd(218) % Math.max(1, this.H - this.fundo[x] - 2 * ry - 90);
      this.elipse(x, y, rx, ry, FAIXA.FUNDO, BOLSAO.ALUMINIO, 219);
      this.bolsoes.push({ tipo: 'Al³⁺', x, y, rx, ry });
    }
  }
  // Fendas de contração: rede poligonal (bordas de Voronoi) dentro do bolsão de argila expansiva,
  // mais abertas no alto do bolsão.
  fendas(cx, cy, rx, ry) {
    const W = this.W, S = F.FENDA_CELULA, seed = this.seed;
    const ponto = (gx, gy) => { const h = hash(seed, gx, gy, 221); return [gx * S + (h % S), gy * S + ((h >>> 8) % S)]; };
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      if (x < 1 || x >= W - 1) continue;
      const i = y * W + x;
      if (this.bolsao[i] !== BOLSAO.EXPANSIVA) continue;
      const gx = Math.floor(x / S), gy = Math.floor(y / S);
      let d1 = Infinity, d2 = Infinity;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const [px, py] = ponto(gx + k, gy + j), d = (px - x) * (px - x) + (py - y) * (py - y);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      // Distância à borda ≈ (√d2 − √d1) / 2; largura de 1 célula embaixo e até 3 em cima.
      const borda = (Math.sqrt(d2) - Math.sqrt(d1)) / 2, largura = 0.6 + 1.4 * Math.max(0, cy - y) / ry;
      if (borda < largura && !this.aberto(i)) this.rede[i] = REDE.FENDA;
    }
  }
  // Raízes mortas da safra anterior: o código de crescimento da raiz roda numa grade grossa em que
  // o pé-de-grade é barreira (a raiz só o atravessa pelos bioporos) e o bolsão de Al³⁺ também
  // (o alumínio trava a raiz). Depois o canal é aberto, afinando com a ordem e a profundidade.
  raizesMortas() {
    const { W, H, seed } = this, G = F.RAIZ_GRADE, gw = W / G, gh = H / G;
    const g = new Grossa(seed ^ 0x2a17, gw, gh);
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
      const x = cx * G + (G >> 1), y = cy * G + (G >> 1), i = y * W + x, j = cy * gw + cx, r = this.rede[i];
      const faixa = this.faixa(x, y);
      let m;
      if (r > 0 && r < 16) m = M.AR;
      else if (r === (ENTUPIDO | REDE.ENDOGICA)) m = M.COPROLITO;
      else if (this.bolsao[i] === BOLSAO.ALUMINIO) m = M.PEDRA;
      else m = faixa === FAIXA.A ? M.ORGANICA : faixa === FAIXA.PE ? M.COMPACTADO : M.ARGILA;
      g.mat[j] = m;
      g.wat[j] = (CAP[m] * F.UMIDO_A) >> 8;
    }
    const xs = [];
    for (let k = 0, tent = 0; k < F.RAIZ_MORTA_N && tent < 60; tent++) {
      const x = 80 + this.rnd(225) % (W - 160);
      if (xs.some(o => Math.abs(o - x) < F.RAIZ_ESPACO)) continue;
      xs.push(x); k++;
    }
    const raizes = xs.map(x => new RaizMorta(g, Math.floor(x / G), Math.floor(this.sup[x] / G) + 1));
    // Da grade grossa para a fase: o centro da célula, deslocado por um campo de ruído contínuo
    // (o mesmo para as duas pontas de cada trecho), para o canal não sair em reta de régua.
    const fino = (cx, cy) => {
      const x = cx * G + (G >> 1), y = cy * G + (G >> 1);
      return [x + (((ruido(seed, x, y, 30, 226) - 128) * F.RAIZ_ONDULA) >> 7), y + (((ruido(seed, x, y, 30, 227) - 128) * F.RAIZ_ONDULA) >> 8)];
    };
    for (let t = 0; t < F.RAIZ_TIQUES; t++) { g.tick++; for (const r of raizes) r.run(g); }
    for (const raiz of raizes) {
      // Trecho deitado longo demais (a ponta correndo sobre o pé-de-grade ou o fundo da fase) é
      // podado, com tudo o que nasceu dele: a raiz morta não deixa canal reto atravessando a fase.
      const pontos = [], corrida = new Int16Array(raiz.x.length), podado = new Uint8Array(raiz.x.length);
      for (let id = 0; id < raiz.x.length; id++) {
        const p = raiz.pai[id];
        if (p < 0) continue;
        corrida[id] = raiz.y[id] === raiz.y[p] ? corrida[p] + 1 : 0;
        if (podado[p] || corrida[id] > F.RAIZ_DEITADA) { podado[id] = 1; continue; }
        const o = Math.min(2, raiz.ordem[id]), [x0, y0] = fino(raiz.x[p], raiz.y[p]), [x1, y1] = fino(raiz.x[id], raiz.y[id]);
        const f = Math.max(0, Math.min(256, Math.floor((y1 - F.SUPERFICIE) * 256 / (H - F.SUPERFICIE))));
        const r = (F.RAIZ_R_TOPO[o] * (256 - f) + F.RAIZ_R_FUNDO[o] * f + 128) >> 8;
        // Halo de "terra com raízes velhas" em volta do nó (só a textura muda, e só no horizonte A).
        this.disco(x1, y1, r, REDE.RAIZ, 18);
        const L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), passos = Math.max(2, Math.ceil(L / Math.max(1, r)));
        for (let s = 0; s < passos; s++) this.disco(x0 + Math.trunc((x1 - x0) * s / passos), y0 + Math.trunc((y1 - y0) * s / passos), r, REDE.RAIZ);
        pontos.push(x0, y0, x1, y1, r, o);
      }
      this.raizes.push({ pontos });
    }
  }
  // Câmaras de empacotamento (vazios onde os agregados não se encaixam), por faixa, e os
  // corredores que as ligam umas às outras e às galerias.
  camarasECorredores() {
    const { W, H, seed } = this;
    const faixas = [FAIXA.A, FAIXA.B, FAIXA.FUNDO];
    for (let b = 0; b < 3; b++) {
      const S = F.CAMARA_GRADE[b], faixa = faixas[b];
      for (let gy = 0; gy < H; gy += S) for (let gx = 0; gx < W; gx += S) {
        const h = hash(seed, gx, gy, 230 + b);
        if (h % 100 >= F.CAMARA_CHANCE[b]) continue;
        const cx = gx + (h >>> 8) % S, cy = gy + (h >>> 16) % S;
        const rx = F.CAMARA_RX[b] + hash(seed, gx, gy, 233 + b) % F.CAMARA_RX_VAR[b];
        const ry = Math.min(rx, F.CAMARA_RY[b] + hash(seed, gx, gy, 236 + b) % F.CAMARA_RY_VAR[b]);
        if (cx - rx < 8 || cx + rx >= W - 8 || cy + ry >= H - 8) continue;
        if ([[cx, cy - ry - 6], [cx, cy + ry + 6], [cx - rx - 4, cy], [cx + rx + 4, cy]].some(([x, y]) => this.faixa(x, y) !== faixa)) continue;
        const lim = rx * rx * ry * ry;
        for (let dy = -ry - 6; dy <= ry + 6; dy++) for (let dx = -rx - 6; dx <= rx + 6; dx++) {
          const x = cx + dx, y = cy + dy, i = y * W + x;
          if (this.faixa(x, y) !== faixa || this.aberto(i)) continue;
          const d = dx * dx * ry * ry + dy * dy * rx * rx, wob = ruido(seed, x, y, 9, 239) - 128;
          if (d * 256 <= lim * (256 + wob)) this.rede[i] = REDE.CAMARA;
        }
        this.camaras.push({ x: cx, y: cy, rx, ry, faixa });
      }
    }
    // Pontos das galerias abertas, para os corredores chegarem nelas.
    const alvos = [];
    for (const g of this.galerias)
      for (let k = 0; k < g.pontos.length; k += 3) if (g.tipo === REDE.ANECICA || g.trechos[k / 3]) alvos.push([g.pontos[k], g.pontos[k + 1]]);
    for (const c of this.camaras) alvos.push([c.x, c.y, c]);
    this.corredores = [];
    for (const c of this.camaras) {
      const b = faixas.indexOf(c.faixa), alcance = F.CORREDOR_ALCANCE[b];
      let melhor = null, d1 = alcance * alcance, segundo = null, d2 = alcance * alcance;
      for (const a of alvos) {
        if (a[2] === c || this.faixa(a[0], a[1]) !== c.faixa) continue;
        const d = (a[0] - c.x) ** 2 + (a[1] - c.y) ** 2;
        if (d < d1) { segundo = melhor; d2 = d1; melhor = a; d1 = d; } else if (d < d2) { segundo = a; d2 = d; }
      }
      const r = F.CORREDOR_R[b] + this.rnd(240) % (F.CORREDOR_R_VAR[b] + 1);
      if (melhor) this.corredor(c.x, c.y, melhor[0], melhor[1], r, 1 << c.faixa);
      if (segundo && this.rnd(241) % 100 < 35) this.corredor(c.x, c.y, segundo[0], segundo[1], r, 1 << c.faixa);
    }
  }
  // Corredor sinuoso de (x0, y0) a (x1, y1): linha com desvio lateral por ruído, nulo nas pontas.
  corredor(x0, y0, x1, y1, r, so) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy)));
    const amp = Math.min(26, L >> 3), canal = 242 + (this.n++ & 7), pontos = [];
    for (let s = 0; s <= L; s += 2) {
      const off = Math.trunc((((ruido(this.seed, s, this.n, 24, canal) - 128) * amp) >> 7) * 4 * s * (L - s) / (L * L));
      const x = x0 + Math.trunc((dx * s - dy * off) / L), y = y0 + Math.trunc((dy * s + dx * off) / L);
      this.disco(x, y, r, REDE.CORREDOR, 0, so);
      if (s % 16 === 0) pontos.push(x, y);
    }
    this.corredores.push({ raio: r, pontos });
  }
  // Pedaços de palha deitados sobre a superfície, empilhados (cada um apoia no mais alto que está
  // embaixo dele), sem tampar a boca das galerias anécicas.
  palhada() {
    const { W } = this, topo = Int16Array.from(this.sup), bocas = [];
    for (const g of this.galerias) if (g.tipo === REDE.ANECICA) bocas.push([g.pontos[0], g.raio + 14]);
    const n = Math.floor(F.PALHA_PECAS * W / 100);
    this.palhas = [];
    for (let k = 0; k < n; k++) {
      const L = F.PALHA_MIN + this.rnd(250) % F.PALHA_VAR, e = F.PALHA_ESP + this.rnd(250) % F.PALHA_ESP_VAR;
      const x0 = 2 + this.rnd(250) % (W - L - 4), s = (this.rnd(250) % (2 * F.PALHA_INCLINA + 1)) - F.PALHA_INCLINA;
      if (bocas.some(([bx, br]) => x0 < bx + br && x0 + L > bx - br)) continue;
      let base = Infinity;
      for (let x = x0; x < x0 + L; x++) base = Math.min(base, topo[x] - 1 - Math.trunc(s * (x - x0) / 100));
      if (base - e < this.sup[x0] - F.PALHA_ALTURA) continue;
      for (let x = x0; x < x0 + L; x++) {
        const yb = base + Math.trunc(s * (x - x0) / 100);
        for (let q = 0; q < e; q++) {
          const y = yb - q;
          if (y < 1) continue;
          this.rede[y * W + x] = PALHA;
        }
        topo[x] = Math.min(topo[x], yb - e + 1);
      }
      this.palhas.push({ x: x0, y: base, comprimento: L, espessura: e, inclinacao: s });
    }
  }
  // Preenche a fase: material, cor (da textura do bloco), água e ancoragem.
  preencher() {
    const { W, H, seed, rede } = this, N = W * H;
    const mat = new Uint8Array(N), wat = new Uint8Array(N), rgb = new Uint8Array(N * 3), anchor = new Uint8Array(N), bloco = new Uint8Array(N);
    const T = F.LADRILHO, off = [];
    for (let k = 0; k <= 10; k++) off.push([hash(seed, k, 0, 260) % T, hash(seed, k, 1, 260) % T]);
    const pr = RAMPA.palha, rm = RAMPA.raizmorta;
    const borda = (i, kind) => [i - 1, i + 1, i - W, i + W].some(j => rede[j] === kind);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, r = rede[i];
      if (x === 0 || x === W - 1 || y === H - 1) {
        mat[i] = M.PEDRA; anchor[i] = 1; rgb[i * 3] = 22; rgb[i * 3 + 1] = 18; rgb[i * 3 + 2] = 16; continue;
      }
      if (r > 0 && r < 16) continue;
      let c, m, umido = F.UMIDO_A;
      if (r === PALHA) {
        // Palha: talo claro no meio, escuro nas bordas, fibras ao comprido.
        const fib = hash(seed, x >> 3, y, 251) % 3;
        const up = rede[i - W] !== PALHA, down = rede[i + W] !== PALHA;
        c = pr[up ? 4 + (fib === 0 ? 1 : 0) : down ? 1 : 2 + fib];
        m = M.ORGANICA; umido = F.UMIDO_PALHA;
      } else {
        const faixa = this.faixa(x, y), b = this.bolsao[i];
        let k;
        if (r === (ENTUPIDO | REDE.ENDOGICA) || r === (PAREDE | REDE.ANECICA) || r === (PAREDE | REDE.ENDOGICA)) k = BLOCO.COPROLITOS;
        else if (faixa <= FAIXA.A) {
          const prof = y - this.sup[x], palhada = 26 + ((ruido(seed, x, 0, 40, 252) * 30) >> 8);
          k = r === (PAREDE | REDE.RAIZ) ? BLOCO.RAIZES : prof < palhada ? BLOCO.PALHADA : BLOCO.ORGANICA;
        } else if (faixa === FAIXA.PE) k = BLOCO.COMPACTADA;
        else if (faixa === FAIXA.B) k = b === BOLSAO.EXPANSIVA ? BLOCO.EXPANSIVA : b === BOLSAO.GESSO ? BLOCO.GESSO : BLOCO.FERRO;
        else k = b === BOLSAO.ALUMINIO ? BLOCO.ALUMINIO : BLOCO.MINERAL;
        const t = ladrilho(k), p = ((y + off[k][1]) % T) * T + (x + off[k][0]) % T;
        c = [t.rgb[p * 3], t.rgb[p * 3 + 1], t.rgb[p * 3 + 2]];
        m = t.mat[p];
        // Casca escura da raiz que apodreceu, na parede do canal.
        if (k !== BLOCO.COPROLITOS && borda(i, REDE.RAIZ)) c = rm[1 + hash(seed, x, y, 253) % 3];
        bloco[i] = k;
        if (faixa >= FAIXA.PE) umido = F.UMIDO_B;
      }
      mat[i] = m; anchor[i] = 1;
      rgb[i * 3] = c[0]; rgb[i * 3 + 1] = c[1]; rgb[i * 3 + 2] = c[2];
      if (CAP[m]) wat[i] = Math.min((CAP[m] * umido) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : 255);
    }
    Object.assign(this, { mat, wat, rgb, anchor, bloco });
  }
  // Paleta de cada material (até 64 cores, da própria fase) para as células criadas depois.
  paleta() {
    const seen = new Map(), { mat, rgb } = this;
    for (let i = 0; i < mat.length; i += 7) {
      const m = mat[i];
      if (m === M.AR) continue;
      let list = seen.get(m);
      if (!list) seen.set(m, list = new Map());
      if (list.size < 64) list.set((rgb[i * 3] << 16) | (rgb[i * 3 + 1] << 8) | rgb[i * 3 + 2], 1);
    }
    return paletaDe(seen);
  }
}

// Gera a fase da semente. Se a validação não passar depois das correções, sorteia de novo (com uma
// semente derivada) e registra; devolve tudo o que o mundo, a sobreposição e os testes usam.
export function gerarFase(semente) {
  const registro = [];
  let tentativa = 0, g, v;
  for (;;) {
    const s = tentativa ? hash(semente, tentativa, 0, 299) | 0 : semente | 0;
    g = new Gerador(s);
    g.colunas();
    g.anecicas();
    g.endogicas();
    g.bolsoesDeArgila();
    g.raizesMortas();
    g.camarasECorredores();
    g.palhada();
    g.preencher();
    v = validar(g);
    registro.push(...v.registro.map(t => (tentativa ? `[sorteio ${tentativa}] ` : '') + t));
    if (v.ok || tentativa >= 3) break;
    tentativa++;
    registro.push(`A semente ${s} não passou na validação depois das correções; sorteio de novo.`);
  }
  return {
    semente: semente | 0, sementeUsada: g.seed, sorteios: tentativa, width: g.W, height: g.H,
    mat: g.mat, wat: g.wat, rgb: g.rgb, anchor: g.anchor, rede: g.rede, bloco: g.bloco, palette: g.paleta(),
    faixas: { superficie: g.sup, peTopo: g.peTopo, peBase: g.peBase, fundo: g.fundo },
    galerias: g.galerias, camaras: g.camaras, corredores: g.corredores, raizes: g.raizes, bolsoes: g.bolsoes, palhas: g.palhas,
    validacao: v, registro,
  };
}

// Opções do mundo para a fase: a fase inteira fica na janela quente (6 páginas), a região ativa é a
// de sempre (640 × 384) e anda dentro dela; nada fora da fase é gerado.
export function faseOptions(fase) {
  const scene = { width: fase.width, height: fase.height, mat: fase.mat, wat: fase.wat, rgb: fase.rgb, anchor: fase.anchor, palette: fase.palette };
  return { ...paintedOptions(scene), pageH: P.PAGE_H, pages: fase.height / P.PAGE_H, aw: P.ACTIVE_W, ah: P.ACTIVE_H, maxAw: fase.width, maxAh: fase.height, finite: true };
}
