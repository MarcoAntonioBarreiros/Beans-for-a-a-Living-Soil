import { M, P, CAP, SOL, FASE as F, INSUMOS as I, CLIMA, RAIZ_VIVA } from './params.js';
import { hash } from './rng.js';
import { Octave } from './gen.js';
import { Root } from './root.js';
import { TEX, SENO, cosT, sinT, ladrilho, corQuartzo, corNodulo, corPelota, corPalha, corFibra, corCasca, corGesso } from './texturas.js';
import { paletaDe, paintedOptions } from './pintura.js';
import { validar } from './validacao.js';
import { semearRecife, NOME_ESPECIE, NOME_ZONA_RECIFE, CONTA, carimbada, vcorDe } from './recife.js';
import { rasterizar, gira } from './plantas.js';
import { plantarColo } from './raizviva.js';

// Gerador de fase (etapa G1 de docs/gerador-fase.md). A partir da semente, e só dela:
//   1. as faixas (superfície com palhada, horizonte A, pé-de-grade, horizonte B, fundo);
//   2. a rede de poros, "contada" pela vida do solo: galerias da minhoca anécica (verticais,
//      revestidas de coprólito, abertas para o céu), da endógica antiga (horizontais, sinuosas, em
//      parte entupidas de coprólito), canais de raízes mortas (traçados pelo código de crescimento
//      da raiz, root.js), câmaras de empacotamento ligadas por corredores e fendas nos bolsões de
//      argila expansiva;
//   3. o preenchimento do sólido por mistura de materiais (G1b, docs/gerador-fase-materiais.md): a
//      matriz de cada faixa e, por cima, bolsões, lentes, veios, inclusões e fragmentos, pela
//      receita da faixa; a cor vem da textura do material (texturas.js);
//   4. a validação (validacao.js), que corrige ou sorteia de novo e registra o que fez;
//   5. o recife do solo (G3, recife.js): os crescimentos de superfície, semeados por microambiente,
//      fora do caminho com folga e dos abrigos que a validação achou.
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
// Bolsões dentro das faixas (argila expansiva no B, Al³⁺ no fundo).
const BOLSAO = { EXPANSIVA: 1, ALUMINIO: 3 };
// Zonas das receitas de mistura: as faixas, com o topo do horizonte A separado (camada de superfície).
export const ZONA = Object.freeze({ CEU: 0, SUP: 1, A: 2, PE: 3, B: 4, FUNDO: 5 });
export const NOME_ZONA = ['céu', 'superfície', 'horizonte A', 'pé-de-grade', 'horizonte B', 'fundo'];

const fade = (t, n) => Math.floor(t * t * (3 * n - 2 * t) * 256 / (n * n * n));
// Ruído de valor em 2D, por acesso direto (0..255).
export function ruido(seed, x, y, passo, canal) {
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
  // `manejo`: 'direto' (padrão) ou 'convencional' (J2: pouca palha; os agregados sem EPS, em faseOptions).
  // op (fase da água, fase-agua.js): W e H (o tamanho) e faixas (as linhas e ondas das faixas, as
  // mesmas chaves de FASE: SUPERFICIE, PE_TOPO, PE_ESPESSURA, FUNDO_TOPO...). Sem op, a fase normal.
  constructor(semente, manejo = 'direto', op = {}) {
    this.seed = semente | 0;
    this.manejo = manejo === 'convencional' ? 'convencional' : 'direto';
    this.F = op.faixas ? { ...F, ...op.faixas } : F;
    const W = this.W = op.W ?? F.W, H = this.H = op.H ?? F.H, N = W * H;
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
  // Zona da receita (a camada de superfície é o topo do horizonte A, até supProf linhas).
  zona(x, y) {
    const f = this.faixa(x, y);
    if (f !== FAIXA.A) return f === FAIXA.CEU ? ZONA.CEU : f + 1;
    return y - this.sup[x] < this.supProf[x] ? ZONA.SUP : ZONA.A;
  }
  aberto(i) { const r = this.rede[i]; return r > 0 && r < 16; }
  // Limites das faixas, por coluna: duas oitavas de ruído (larga e fina).
  colunas() {
    const W = this.W, seed = this.seed, F = this.F;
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
    // Espessura da camada de superfície (topo do horizonte A).
    this.supProf = new Int16Array(W);
    for (let x = 0; x < W; x++) this.supProf[x] = F.SUP_PROF + ((ruido(seed, x, 0, 40, 252) * F.SUP_PROF_VAR) >> 8);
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
      let x = x0, boca = -1;
      for (let y = this.sup[x0] - r; y <= fim; y += 2) {
        const t = Math.max(0, y + 100);
        x = x0 + (((deriva.at(t) - 128) * F.ANEC_SERPENTE) >> 7) + (((tremor.at(t) - 128) * F.ANEC_TREMOR) >> 7);
        if (boca < 0) boca = x;
        this.disco(x, y, r, REDE.ANECICA, F.ANEC_REVESTE);
        if ((y - this.sup[x0]) % 16 === 0) pontos.push(x, y, r);
      }
      // Câmara terminal (onde a minhoca passa a estação seca).
      const rc = Math.floor(r * 14 / 10);
      this.disco(x, fim, rc, REDE.ANECICA, F.ANEC_REVESTE);
      pontos.push(x, fim, rc);
      // A que desce até o fundo é a da anécica viva: o G4 a alarga depois do recife (galeriaDaMinhoca).
      if (k === funda) this.funda = { k, x0, r };
      // boca: onde a galeria abre na superfície (o J1 põe o colêmbolo ao lado de uma).
      this.galerias.push({ tipo: REDE.ANECICA, raio: r, pontos, ateOFundo: k === funda, boca: [boca, this.sup[x0]] });
    }
  }
  // G4: a galeria da anécica viva, alargada para o corpo em escala real (raio ANEC_R_MINHOCA) e
  // aberta pelo fundo da fase (o resto do corpo fica abaixo dela). Entra depois do recife, para o
  // resto da fase ficar igual à aprovada. As colônias que cresciam na parede da galeria vão junto
  // com a parede: andam para fora, na horizontal, o quanto a galeria alargou (as que crescem na
  // partida também, em `recife.crescem`); o resto da faixa nova vira galeria, e a parede nova é
  // revestida de coprólito, como a do gerador. Guarda a linha do centro, ponto a ponto (o caminho
  // do corpo da anécica).
  // O traçado da galeria da anécica viva (pares x, y a cada 2 linhas) e os raios: o recife o consulta
  // antes (Lote 24: a garantia de cada tipo em toda zona não semeia onde a galeria vai passar).
  linhaDaMinhoca() {
    const { H, seed } = this, f = this.funda;
    const R = Math.max(f.r, F.ANEC_R_MINHOCA), RP = R + F.ANEC_REVESTE;
    const deriva = new Octave(seed, H + 300, 220, 1, 223 + f.k), tremor = new Octave(seed, H + 300, 40, 1, 220 + f.k);
    deriva.row(0); tremor.row(0);
    const linha = [];
    for (let cy = this.sup[f.x0] - R; cy <= H + R; cy += 2) {
      const t = Math.max(0, cy + 100);
      linha.push(f.x0 + (((deriva.at(t) - 128) * F.ANEC_SERPENTE) >> 7) + (((tremor.at(t) - 128) * F.ANEC_TREMOR) >> 7), cy);
    }
    return { linha, R, RP };
  }
  galeriaDaMinhoca(recife) {
    const { W, H, seed } = this, N = W * H, f = this.funda, gal = this.galerias[f.k];
    const { linha, R, RP } = this.linhaDaMinhoca(), r2 = R * R + R, p2 = RP * RP + RP;
    const centro = new Int32Array(H + R + 4).fill(-1);
    this.trilha = linha.slice(); this.trilhaRaio = R;
    for (let k = 0; k < linha.length; k += 2) {
      const cx = linha[k], cy = linha[k + 1];
      if (cy >= 0) { centro[cy] = cx; if (cy + 1 < centro.length) centro[cy + 1] = cx; }
    }
    // Faixa nova (aberta) e parede nova.
    const zona = new Uint8Array(N);
    for (let k = 0; k < linha.length; k += 2) {
      const cx = linha[k], cy = linha[k + 1];
      for (let dy = -RP; dy <= RP; dy++) {
        const y = cy + dy;
        if (y < 1 || y >= H - 1) continue;
        for (let dx = -RP; dx <= RP; dx++) {
          const x = cx + dx, d2 = dx * dx + dy * dy;
          if (x < 1 || x >= W - 1 || d2 > p2) continue;
          const i = y * W + x;
          zona[i] = d2 <= r2 ? 2 : Math.max(zona[i], 1);
        }
      }
    }
    // Colônias da parede velha: andam junto com a parede. Em cada linha, a parede velha (fim do
    // aberto da rede) e a nova (fim da faixa) estão a distâncias diferentes do centro, porque a
    // galeria serpenteia; cada colônia anda o que a parede andou na linha onde ela se apoia.
    const parede = (y, lado, nova) => {
      const cx = centro[y];
      let x = cx;
      for (let n = 0; n < RP + 30; n++) {
        const j = y * W + x + lado;
        if (x + lado < 1 || x + lado >= W - 1 || (nova ? zona[j] !== 2 : !(this.rede[j] > 0 && this.rede[j] < 16))) break;
        x += lado;
      }
      return x;
    };
    const muda = new Map(), vida = [], visto0 = new Uint8Array(N), comp = [];
    for (let i0 = 0; i0 < N; i0++) {
      if (zona[i0] !== 2 || this.mat[i0] !== M.VIDA || visto0[i0]) continue;
      comp.length = 0; comp.push(i0); visto0[i0] = 1;
      let apoio = -1;
      for (let a = 0; a < comp.length; a++) {
        const i = comp[a];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const j = i + dx + dy * W, m = this.mat[j];
          if (!dx && !dy) continue;
          if (m === M.VIDA) { if (!visto0[j] && zona[j] === 2 && this.sol[j] === this.sol[i] && CONTA[this.solk[j]] === CONTA[this.solk[i]]) { visto0[j] = 1; comp.push(j); } }
          else if (!dx !== !dy && apoio < 0 && m !== M.AR && m !== M.AGUA && m !== M.GAS) apoio = i;
        }
      }
      const ia = apoio >= 0 ? apoio : i0, xa = ia % W, ya = (ia - xa) / W, cx = centro[ya];
      if (cx < 0 || ya <= this.sup[xa] + 4 || xa === cx || Math.abs(xa - cx) > RP) continue;
      const lado = xa > cx ? 1 : -1, d = parede(ya, lado, true) - parede(ya, lado, false);
      if (lado * d <= 0) continue;
      for (const i of comp) {
        const j = i + d;
        if (j % W < 1 || j % W >= W - 1) continue;
        muda.set(i, j);
        vida.push([j, this.sol[i], this.solk[i], this.rgb[i * 3], this.rgb[i * 3 + 1], this.rgb[i * 3 + 2]]);
      }
    }
    const T = F.LADRILHO, k = TEX.COPROLITO, ox = hash(seed, k, 0, 260) % T, oy = hash(seed, k, 1, 260) % T, lad = ladrilho(k).rgb;
    let abertas = 0;
    for (let i = 0; i < N; i++) {
      if (!zona[i]) continue;
      const aberta = this.rede[i] > 0 && this.rede[i] < 16;
      if (zona[i] === 2) {
        if (this.mat[i] !== M.AR) abertas++;
        this.mat[i] = M.AR; this.wat[i] = 0; this.anchor[i] = 0; this.sol[i] = this.solk[i] = 0; this.tex[i] = 0;
        this.rgb[i * 3] = this.rgb[i * 3 + 1] = this.rgb[i * 3 + 2] = 0;
        if (!aberta) this.rede[i] = REDE.ANECICA;
      } else if (!aberta && this.mat[i] !== M.AR && this.mat[i] !== M.PEDRA && this.mat[i] !== M.VIDA && this.mat[i] !== M.COPROLITO) {
        const x = i % W, y = (i - x) / W, z = this.zona(x, y), um = z === ZONA.SUP ? F.UMIDO_SUP : z === ZONA.A ? F.UMIDO_A : F.UMIDO_B;
        const p = (((y + oy) % T) * T + (x + ox) % T) * 3;
        this.mat[i] = M.COPROLITO; this.tex[i] = k; this.anchor[i] = 1; this.sol[i] = this.solk[i] = 0;
        this.rgb[i * 3] = lad[p]; this.rgb[i * 3 + 1] = lad[p + 1]; this.rgb[i * 3 + 2] = lad[p + 2];
        this.wat[i] = Math.min((CAP[M.COPROLITO] * um) >> 8, 255);
        this.rede[i] = PAREDE | REDE.ANECICA;
      }
    }
    for (const [j, sol, solk, r, g, b] of vida) {
      this.mat[j] = M.VIDA; this.sol[j] = sol; this.solk[j] = solk; this.anchor[j] = 1; this.wat[j] = 0;
      this.rgb[j * 3] = r; this.rgb[j * 3 + 1] = g; this.rgb[j * 3 + 2] = b;
    }
    // Pedaço de colônia que ficou sem a outra parte ou sem apoio (cortado pela galeria): sai.
    const visto = new Uint8Array(N), fila = [];
    this.movida = new Map();
    let soltas = 0;
    for (let q = 0; q < linha.length; q += 2) {
      const cx = linha[q], cy = linha[q + 1];
      for (let y = Math.max(1, cy - 1); y <= Math.min(H - 2, cy + 1); y++) for (let x = Math.max(1, cx - RP - 10); x <= Math.min(W - 2, cx + RP + 10); x++) {
        const i0 = y * W + x;
        if (visto[i0] || this.mat[i0] !== M.VIDA) continue;
        fila.length = 0; fila.push(i0); visto[i0] = 1;
        let apoio = false;
        for (let a = 0; a < fila.length; a++) {
          const i = fila[a];
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const j = i + dx + dy * W, m = this.mat[j];
            if (!dx && !dy) continue;
            if (m === M.VIDA) {
              if (!visto[j] && this.sol[j] === this.sol[i] && CONTA[this.solk[j]] === CONTA[this.solk[i]]) { visto[j] = 1; fila.push(j); }
            } else if (!dx !== !dy && m !== M.AR && m !== M.AGUA && m !== M.GAS) apoio = true;
          }
        }
        if (fila.length >= 2 && apoio) continue;
        // A galeria serpenteia e o passo foi na horizontal: a colônia pode ter ficado a uma ou duas
        // células da parede nova. Anda mais um pouco, para fora (ou para dentro), até encostar.
        if (fila.length >= 2 && this.encostar(fila, centro, W)) continue;
        for (const i of fila) { this.mat[i] = M.AR; this.sol[i] = this.solk[i] = 0; this.anchor[i] = 0; this.rgb[i * 3] = this.rgb[i * 3 + 1] = this.rgb[i * 3 + 2] = 0; }
        soltas += fila.length;
      }
    }
    // As colônias que crescem na partida acompanham as células delas.
    const vai = i => { const j = muda.get(i) ?? i; return this.movida.get(j) ?? j; };
    for (const c of recife.crescem) {
      c.celulas = c.celulas.map(i => muda.has(i) || zona[i] !== 2 ? vai(i) : -1).filter(i => i >= 0 && this.mat[i] === M.VIDA);
      c.pontas = c.pontas.map(p => ({ ...p, i: muda.has(p.i) || zona[p.i] !== 2 ? vai(p.i) : -1 })).filter(p => p.i >= 0 && this.mat[p.i] === M.VIDA);
      const j = vai(c.y * W + c.x);
      c.x = j % W;
    }
    // Lote 24: a planta (para a dobra e a luz) anda com as células dela.
    // A que a galeria engoliu (ou cortou sem apoio) sai da lista.
    if (recife.plantas) recife.plantas = recife.plantas.filter(p => {
      if (!muda.has(p.ref) && zona[p.ref] === 2) return false;
      const j = vai(p.ref), dx = (j % W) - (p.ref % W), dy = Math.floor(j / W) - Math.floor(p.ref / W);
      p.x += dx; p.y += dy; p.ref = j;
      if (this.mat[j] !== M.VIDA || this.sol[j] !== p.sol) return false;
      const [nx, ny] = gira(0, 1, p.giro), chao = (x, y) => { const m = this.mat[y * W + x]; return m !== M.AR && m !== M.AGUA && m !== M.GAS && m !== M.VIDA && m !== M.MUCILAGEM; };
      if (p.rasteira) {
        // Rasteira: a coluna (pela normal) que a galeria deixou sem chão sai.
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        rasterizar(p.P, (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }, p.x, p.y, p.giro);
        const minha = i => this.mat[i] === M.VIDA && this.sol[i] === p.sol, fora = [];
        for (let y = Math.max(1, y0 - 4); y <= Math.min(H - 2, y1 + 4); y++) for (let x = Math.max(1, x0 - 4); x <= Math.min(W - 2, x1 + 4); x++) {
          if (!minha(y * W + x)) continue;
          let a = x, b = y;
          while (minha(b * W + a)) { a += nx; b += ny; }
          if (!chao(a, b)) fora.push(y * W + x);
        }
        for (const i of fora) { this.mat[i] = M.AR; this.sol[i] = this.solk[i] = 0; this.anchor[i] = 0; this.rgb[i * 3] = this.rgb[i * 3 + 1] = this.rgb[i * 3 + 2] = 0; }
        return minha(j);
      }
      // Planta com haste que a galeria deixou com um pé fora do substrato (a parede andou, ou ficou
      // outra colônia entre o pé e ela): sai inteira, nada flutua.
      let solta = p.P.hastes.some(h => {
        if (h.pai >= 0) return false;
        const [u, v] = gira(Math.round(h.nos[0].x), Math.round(h.nos[0].y), p.giro);
        return !chao(p.x + u + nx, p.y + v + ny);
      });
      // Ou cortada: alguma célula da forma já não é dela.
      if (!solta) rasterizar(p.P, (x, y) => { const i = y * W + x; if (this.mat[i] !== M.VIDA || this.sol[i] !== p.sol) { solta = true; } }, p.x, p.y, p.giro);
      if (!solta) return true;
      rasterizar(p.P, (x, y) => {
        const i = y * W + x;
        if (this.mat[i] === M.VIDA && this.sol[i] === p.sol) { this.mat[i] = M.AR; this.sol[i] = this.solk[i] = 0; this.anchor[i] = 0; this.rgb[i * 3] = this.rgb[i * 3 + 1] = this.rgb[i * 3 + 2] = 0; }
      }, p.x, p.y, p.giro);
      return false;
    });
    const pontos = [];
    for (let q = 0; q < linha.length; q += 2) if ((linha[q + 1] - this.sup[f.x0]) % 16 === 0) pontos.push(linha[q], linha[q + 1], R);
    pontos.push(linha[linha.length - 2], H + R, R);
    gal.raio = R; gal.pontos = pontos; this.movida = null;
    return `Galeria da anécica viva (G4): alargada de raio ${f.r} para ${R} e aberta pelo fundo, depois do recife; `
      + `${abertas} células abertas; ${vida.length} células de colônia levadas junto com a parede (${soltas} soltas saíram).`;
  }
  // Leva o pedaço de colônia `fila` até 6 células para fora da galeria (ou 3 para dentro) até ele
  // encostar no substrato pelo lado; devolve se conseguiu.
  encostar(fila, centro, W) {
    const i0 = fila[0], x0 = i0 % W, cx = centro[(i0 - x0) / W], lado = x0 >= cx ? 1 : -1, dono = new Set(fila);
    for (const e of [1, 2, 3, 4, 5, 6, -1, -2, -3]) {
      const d = lado * e;
      let cabe = true, apoio = false;
      for (const i of fila) {
        const j = i + d;
        if (!dono.has(j) && this.mat[j] !== M.AR) { cabe = false; break; }
        for (const k of [j - 1, j + 1, j - W, j + W]) {
          if (dono.has(k - d)) continue;
          const m = this.mat[k];
          if (m !== M.AR && m !== M.AGUA && m !== M.GAS && m !== M.VIDA) apoio = true;
        }
      }
      if (!cabe || !apoio) continue;
      const dados = fila.map(i => [this.sol[i], this.solk[i], this.rgb[i * 3], this.rgb[i * 3 + 1], this.rgb[i * 3 + 2]]);
      for (const i of fila) { this.mat[i] = M.AR; this.sol[i] = this.solk[i] = 0; this.anchor[i] = 0; this.rgb[i * 3] = this.rgb[i * 3 + 1] = this.rgb[i * 3 + 2] = 0; }
      fila.forEach((i, n) => {
        const j = i + d, [so, sk, r, g, b] = dados[n];
        this.mat[j] = M.VIDA; this.sol[j] = so; this.solk[j] = sk; this.anchor[j] = 1; this.wat[j] = 0;
        this.rgb[j * 3] = r; this.rgb[j * 3 + 1] = g; this.rgb[j * 3 + 2] = b;
        this.movida?.set(i, j);
      });
      return true;
    }
    return false;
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
  // Bolsões (lumpy ellipses) gravados na camada de bolsões: argila expansiva no B, Al³⁺ no fundo.
  // (Os veios de gesso vêm da receita do B, na mistura.)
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
        // Parede do canal (marca na rede; os fios de raiz morta saem dela, na mistura).
        this.disco(x1, y1, r, REDE.RAIZ, 2);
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
      // Plantio convencional (J2): o revolvimento deixa pouca palha (1 em PALHA_CONVENCIONAL pedaços;
      // pelo hash, para o resto da fase sortear igual).
      if (this.manejo === 'convencional' && hash(this.seed, k, 0, 249) % I.PALHA_CONVENCIONAL) continue;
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
  // Preenche a fase: a matriz de cada faixa, a mistura por cima (misturar), a cor (da textura do
  // material de cada célula), a água e a ancoragem.
  preencher() {
    const { W, H, seed, rede } = this, N = W * H;
    const mat = this.mat = new Uint8Array(N), wat = this.wat = new Uint8Array(N), rgb = this.rgb = new Uint8Array(N * 3);
    const anchor = this.anchor = new Uint8Array(N), tex = this.tex = new Uint8Array(N);
    // Umidade de cada célula (fração de CAP, ×256) e zona da matriz ainda livre para a mistura (0 = não).
    const um = this.um = new Uint8Array(N), livre = this.livre = new Uint8Array(N), area = new Int32Array(6);
    const borda = (i, kind) => rede[i - 1] === kind || rede[i + 1] === kind || rede[i - W] === kind || rede[i + W] === kind;
    const manchas = (F.SUP_ORGANICA * 256 / 100) | 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, r = rede[i];
      if (x === 0 || x === W - 1 || y === H - 1) {
        mat[i] = M.PEDRA; anchor[i] = 1; this.cor(i, [22, 18, 16]); continue;
      }
      if (r > 0 && r < 16) continue;
      anchor[i] = 1;
      if (r === PALHA) {
        // Palhada sobre a superfície: talo claro no meio, escuro nas bordas, fibras ao comprido.
        const up = rede[i - W] !== PALHA, down = rede[i + W] !== PALHA;
        mat[i] = M.ORGANICA; um[i] = F.UMIDO_PALHA;
        this.cor(i, corPalha(up ? 0 : down ? 2 : 1, 3, hash(seed, x >> 3, y, 251)));
        continue;
      }
      const z = this.zona(x, y);
      um[i] = z === ZONA.SUP ? F.UMIDO_SUP : z === ZONA.A ? F.UMIDO_A : F.UMIDO_B;
      // Parede das galerias e trecho entupido: coprólito.
      if (r === (ENTUPIDO | REDE.ENDOGICA) || r === (PAREDE | REDE.ANECICA) || r === (PAREDE | REDE.ENDOGICA)) {
        mat[i] = M.COPROLITO; tex[i] = TEX.COPROLITO; continue;
      }
      // Casca da raiz que apodreceu, na parede do canal: matéria orgânica.
      if (borda(i, REDE.RAIZ)) { mat[i] = M.ORGANICA; this.cor(i, corCasca(hash(seed, x, y, 253))); continue; }
      livre[i] = z; area[z]++;
      if (z === ZONA.SUP) {
        // Superfície: agregado com manchas de matéria orgânica.
        const org = ruido(seed, x, y, F.SUP_MANCHA, 254) < manchas;
        mat[i] = org ? M.ORGANICA : M.AGREGADO; tex[i] = org ? TEX.HUMUS : TEX.AGREGADO;
      } else if (z === ZONA.A) {
        // C4: no convencional, o pé-de-grade logo abaixo da camada revolvida (só na matriz).
        const pe = this.manejo === 'convencional' && y - this.sup[x] < this.supProf[x] + F.PE_CONV;
        mat[i] = pe ? M.COMPACTADO : M.AGREGADO; tex[i] = pe ? TEX.COMPACTADO : TEX.AGREGADO;
      }
      else if (z === ZONA.PE) { mat[i] = M.COMPACTADO; tex[i] = TEX.COMPACTADO; }
      else if (z === ZONA.B) { mat[i] = M.ARGILA; tex[i] = this.bolsao[i] === BOLSAO.EXPANSIVA ? TEX.EXPANSIVA : TEX.ARGILA; }
      else { mat[i] = M.ARGILA; tex[i] = this.bolsao[i] === BOLSAO.ALUMINIO ? TEX.ALUMINIO : TEX.DENSA; }
    }
    this.misturar(area);
    // Cor das células de textura (amostrada na posição, com um deslocamento por textura) e água.
    const T = F.LADRILHO, off = [];
    for (let k = 0; k <= 10; k++) off.push([hash(seed, k, 0, 260) % T, hash(seed, k, 1, 260) % T]);
    for (let i = 0; i < N; i++) {
      const k = tex[i], m = mat[i];
      if (k) {
        const t = ladrilho(k).rgb, x = i % W, y = (i - x) / W, p = (((y + off[k][1]) % T) * T + (x + off[k][0]) % T) * 3;
        rgb[i * 3] = t[p]; rgb[i * 3 + 1] = t[p + 1]; rgb[i * 3 + 2] = t[p + 2];
      }
      if (CAP[m]) wat[i] = Math.min((CAP[m] * um[i]) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : 255);
    }
    this.um = this.livre = null;
  }
  cor(i, c) { this.rgb[i * 3] = c[0]; this.rgb[i * 3 + 1] = c[1]; this.rgb[i * 3 + 2] = c[2]; }
  // Põe o material m na célula i se ela ainda é matriz livre da zona z: com a textura t, ou com a
  // cor c (peça desenhada); umido < 0 mantém a umidade da zona.
  pinta(i, z, m, t, c, umido = -1) {
    if (this.livre[i] !== z) return false;
    this.mat[i] = m; this.tex[i] = t; this.livre[i] = 0;
    if (c) this.cor(i, c);
    if (umido >= 0) this.um[i] = umido;
    return true;
  }
  // Mistura de materiais, pela receita de cada faixa (params.js, FASE.RECEITA). Cada peça só ocupa
  // matriz livre da zona dela; a ordem decide quem fica por cima (bolsões e lentes, depois veios e
  // fragmentos, por fim as inclusões).
  misturar(area) {
    const R = F.RECEITA, Z = ZONA, seed = this.seed, W = this.W;
    this.mistura = {};
    // Sorteia as peças de uma receita [densidade, mínimo, variação] na zona z: o centro cai em
    // matriz livre da zona.
    const sortear = (nome, z, [dens, min, vari], canal, poe) => {
      const n = Math.round(area[z] * dens / 100000);
      let feitas = 0;
      for (let k = 0; k < n; k++) for (let tent = 0; tent < 40; tent++) {
        const x = 2 + this.rnd(canal) % (W - 4), y = 1 + this.rnd(canal) % (this.H - 2);
        if (this.livre[y * W + x] !== z) continue;
        poe(x, y, min + this.rnd(canal) % (vari + 1));
        feitas++;
        break;
      }
      this.mistura[nome] = (this.mistura[nome] ?? 0) + feitas;
    };
    const areia = (z, canal) => (x, y, r) => this.mancha(x, y, r, r, z, M.AREIA, TEX.AREIA, F.UMIDO_AREIA, canal);
    // Superfície: bolsões de areia solta e fragmentos de palha.
    sortear('bolsões de areia (superfície)', Z.SUP, R.SUP_AREIA, 270, areia(Z.SUP, 271));
    sortear('fragmentos de palha', Z.SUP, R.SUP_PALHA, 272, (x, y, L) => this.fragmento(x, y, L));
    // Horizonte A: bolsões de matéria orgânica e de areia, fios de raiz morta, quartzo e coprólito.
    sortear('bolsões de matéria orgânica', Z.A, R.A_ORGANICA, 273, (x, y, r) => this.mancha(x, y, r, r, Z.A, M.ORGANICA, TEX.HUMUS, -1, 274));
    sortear('bolsões de areia (horizonte A)', Z.A, R.A_AREIA, 275, areia(Z.A, 276));
    sortear('fios de raiz morta', Z.A, R.A_RAIZ, 277, (x, y, L) => this.veio(x, y, (8 + this.rnd(278) % 17) & 63, L, 0, Z.A, M.ORGANICA, corFibra, 2, 278));
    let fios = 0;
    for (const raiz of this.raizes) for (let k = 0; k < raiz.pontos.length; k += 6) {
      if (this.rnd(279) % 100 >= F.RAIZ_FIOS) continue;
      const lado = this.rnd(279) & 1 ? 1 : -1, r = raiz.pontos[k + 4];
      const x = raiz.pontos[k + 2] + lado * (r + 2), y = raiz.pontos[k + 3];
      if (x < 2 || x >= W - 2 || y < 1 || y >= this.H - 1) continue;
      const z = this.livre[y * W + x];
      if (!z) continue;
      this.veio(x, y, (16 - lado * (4 + this.rnd(279) % 10)) & 63, 10 + this.rnd(279) % 30, 1, z, M.ORGANICA, corFibra, 2, 280);
      fios++;
    }
    this.mistura['fios de raiz morta saindo dos canais'] = fios;
    const quartzo = z => (x, y, r) => { const cut = this.rnd(281); this.inclusao(x, y, r, z, M.QUARTZO, (dx, dy) => corQuartzo(dx, dy, r, cut)); };
    sortear('grãos de quartzo (horizonte A)', Z.A, R.A_QUARTZO, 282, quartzo(Z.A));
    sortear('coprólitos', Z.A, R.A_COPROLITO, 283, (x, y, r) => this.inclusao(x, y, r, Z.A, M.COPROLITO, (dx, dy) => corPelota(dx, dy, r)));
    // Pé-de-grade: poucos grãos de quartzo.
    sortear('grãos de quartzo (pé-de-grade)', Z.PE, R.PE_QUARTZO, 284, quartzo(Z.PE));
    // Horizonte B: lentes de argila úmida, veios de gesso e concreções de ferro.
    sortear('lentes de argila úmida', Z.B, R.B_LENTE, 285, (x, y, rx) => this.mancha(x, y, rx, Math.max(3, Math.round(rx / 5)), Z.B, M.ARGILA, TEX.UMIDA, 255, 286));
    sortear('veios de gesso', Z.B, R.B_GESSO, 287, (x, y, L) => this.veio(x, y, this.rnd(288) & 63, L, 0, Z.B, M.GESSO, corGesso, 1, 288));
    sortear('concreções de ferro', Z.B, R.B_CONCRECAO, 289, (x, y, r) => this.inclusao(x, y, r, Z.B, M.OXIDO, (dx, dy) => corNodulo(dx, dy, r)));
    // Fundo: inclusões minerais (quartzo e concreções).
    sortear('grãos de quartzo (fundo)', Z.FUNDO, R.FUNDO_QUARTZO, 290, quartzo(Z.FUNDO));
    sortear('concreções (fundo)', Z.FUNDO, R.FUNDO_NODULO, 291, (x, y, r) => this.inclusao(x, y, r, Z.FUNDO, M.OXIDO, (dx, dy) => corNodulo(dx, dy, r)));
  }
  // Bolsão (rx = ry) ou lente (ry menor): mancha de contorno ondulado.
  mancha(cx, cy, rx, ry, z, m, t, umido, canal) {
    const { W, H, seed } = this, lim = rx * rx * ry * ry, passo = Math.max(3, Math.min(rx, ry));
    for (let dy = -ry - 2; dy <= ry + 2; dy++) for (let dx = -rx - 2; dx <= rx + 2; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
      const d = dx * dx * ry * ry + dy * dy * rx * rx, wob = ruido(seed, x, y, passo, canal) - 128;
      if (d * 256 <= lim * (256 + wob)) this.pinta(y * W + x, z, m, t, null, umido);
    }
  }
  // Veio: linha fina que anda (desvia até ±desvio por passo de 1/64 de volta) e às vezes se divide.
  veio(x0, y0, dir, len, prof, z, m, corDe, desvio, canal) {
    const { W, H, seed } = this;
    let px = x0 << 10, py = y0 << 10;
    for (let t = 0; t < len; t++) {
      const x = px >> 10, y = py >> 10;
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return;
      this.pinta(y * W + x, z, m, 0, corDe(hash(seed, x, y, canal)));
      // Veio de gesso: 2 células de largura no tronco, 1 nos ramos.
      if (m === M.GESSO && prof === 0) this.pinta(y * W + x + 1, z, m, 0, corGesso(hash(seed, x + 1, y, canal)));
      dir = (dir + (this.rnd(canal) % (2 * desvio + 1)) - desvio) & 63;
      px += cosT(dir); py += sinT(dir);
      if (prof < 2 && t % 14 === 7 && this.rnd(canal) % 3 === 0)
        this.veio(x, y, (dir + (this.rnd(canal) & 1 ? 10 : -10)) & 63, len >> 1, prof + 1, z, m, corDe, desvio, canal);
    }
  }
  // Fragmento de palha: pedaço comprido, quase deitado, de 2 a 3 células de espessura.
  fragmento(x0, y0, L) {
    const { W, H, seed } = this, e = 2 + this.rnd(292) % 2, s = (this.rnd(292) % 31) - 15;
    for (let t = 0; t < L; t++) {
      const x = x0 + t, yb = y0 + Math.trunc(t * s / 100);
      if (x >= W - 1) return;
      for (let q = 0; q < e; q++) {
        const y = yb + q;
        if (y > 0 && y < H - 1) this.pinta(y * W + x, ZONA.SUP, M.ORGANICA, 0, corPalha(q, e, hash(seed, x >> 3, q, 251)), F.UMIDO_PALHA);
      }
    }
  }
  // Inclusão: peça pequena desenhada (corDe(dx, dy) devolve a cor, ou null fora da peça).
  inclusao(cx, cy, r, z, m, corDe) {
    const { W, H } = this;
    for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const x = cx + dx, y = cy + dy, c = corDe(dx, dy);
      if (c && x > 0 && y > 0 && x < W - 1 && y < H - 1) this.pinta(y * W + x, z, m, 0, c);
    }
  }
  // --- J2, Parte A: insumos e bolsões anóxicos (depois da raiz viva; só trocam a matriz do solo) ---
  // Matriz do solo que um insumo pode ocupar: agregado, areia, argila, compactado e matéria orgânica
  // que não é palha, fora da rede aberta.
  matriz(i) {
    const m = this.mat[i];
    if (this.aberto(i) || this.rede[i] === PALHA) return false;
    return m === M.AGREGADO || m === M.AREIA || m === M.ARGILA || m === M.COMPACTADO || m === M.ORGANICA;
  }
  // Põe na célula i o material m, com a cor c, estoque sol/solk e água; ancorado.
  insumo(i, m, c, sol = 0, solk = 0, agua = 0) {
    this.mat[i] = m; this.anchor[i] = 1; this.wat[i] = agua; this.sol[i] = sol; this.solk[i] = solk; this.tex[i] = 0;
    this.cor(i, c);
  }
  insumos(colos, meia = 0, livre = null) {
    const { W, H, seed } = this, reg = {};
    // P1: a coluna do colo (onde a planta nasce e engrossa) fica sem lente de calcário.
    const cruza = (x0, y0, x1, y1) => livre && x1 >= livre.x && x0 < livre.x + livre.w && y1 >= livre.y && y0 < livre.y + livre.h;
    const cal = [[214, 208, 192], [198, 192, 178], [226, 222, 208], [188, 184, 170]];
    const sfo = [[150, 140, 132], [196, 184, 176], [182, 170, 164], [222, 212, 200]];
    // Calagem: lentes de calcário na camada de superfície.
    let lentes = 0;
    const nCal = Math.round(I.CALCARIO_N * W / 1000);
    for (let k = 0; k < nCal; k++) for (let t = 0; t < 30; t++) {
      const x = 20 + this.rnd(480) % (W - 40), L = I.CALCARIO_L + this.rnd(480) % (I.CALCARIO_L_VAR + 1);
      const y = this.sup[x] + I.CALCARIO_PROF[0] + this.rnd(480) % (I.CALCARIO_PROF[1] + 1), A = Math.max(2, L >> 2);
      if (!this.matriz(y * W + x) || cruza(x - L, y - A, x + L, y + A)) continue;
      for (let dy = -A; dy <= A; dy++) for (let dx = -L; dx <= L; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 1 || yy < 1 || xx >= W - 1 || yy >= H - 1 || dx * dx * A * A + dy * dy * L * L > L * L * A * A) continue;
        const i = yy * W + xx;
        if (!this.matriz(i) || this.zona(xx, yy) > ZONA.A) continue;
        const h = hash(seed, xx, yy, 481);
        this.insumo(i, M.CALCARIO, dy < 0 && dy * dy * L * L + dx * dx * A * A > (A - 1) * (A - 1) * L * L ? cal[2] : cal[h % 2 ? 0 : h % 3 ? 1 : 3]);
      }
      lentes++;
      break;
    }
    reg.calcario = lentes;
    // Sulco de plantio: grânulos de superfosfato dos dois lados do colo de cada planta.
    let granulos = 0;
    for (const cx of colos) for (const lado of [-1, 1]) for (let k = 0; k < I.SUPERFOSFATO_N; k++) {
      const x = cx + lado * (meia + I.SUPERFOSFATO_DX + this.rnd(482) % (I.SUPERFOSFATO_DX_VAR + 1));
      const y = this.sup[Math.max(0, Math.min(W - 1, x))] + I.SUPERFOSFATO_DY + this.rnd(482) % (I.SUPERFOSFATO_DY_VAR + 1);
      const r = I.SUPERFOSFATO_R + (this.rnd(482) & 1);
      let n = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const d = dx * dx + dy * dy, xx = x + dx, yy = y + dy;
        if (d > r * r + 1 || xx < 1 || yy < 1 || xx >= W - 1 || yy >= H - 1) continue;
        const i = yy * W + xx;
        if (!this.matriz(i)) continue;
        this.insumo(i, M.SUPERFOSFATO, d > (r - 1) * (r - 1) + 1 ? sfo[0] : dx + dy < 0 ? sfo[3] : sfo[1 + (hash(seed, xx, yy, 483) & 1)], P.P_STOCK);
        n++;
      }
      if (n) granulos++;
    }
    reg.superfosfato = granulos;
    // Bolsões anóxicos nas partes baixas: miolo de gás, anel de matéria orgânica encharcada (que
    // continua soltando gás) e selo de argila encharcada; só onde tudo isso cabe na matriz do solo.
    const anoxicas = [], bolsoes = [];
    const humus = ladrilho(TEX.HUMUS).rgb, umida = ladrilho(TEX.UMIDA).rgb, T = F.LADRILHO;
    const amostra = (lad, x, y) => { const p = ((y % T) * T + (x % T)) * 3; return [lad[p], lad[p + 1], lad[p + 2]]; };
    for (let t = 0; t < 400 && bolsoes.length < I.ANOX_N; t++) {
      const cx = 40 + this.rnd(484) % (W - 80), cy = this.peBase[cx] + 20 + this.rnd(484) % Math.max(1, H - 40 - this.peBase[cx] - 20);
      const rx = I.ANOX_RX + this.rnd(484) % (I.ANOX_RX_VAR + 1), ry = I.ANOX_RY + this.rnd(484) % (I.ANOX_RY_VAR + 1);
      if (cy + ry + 2 >= H - 2 || bolsoes.some(b => Math.abs(b.x - cx) < 120 && Math.abs(b.y - cy) < 80)) continue;
      // Tudo dentro da elipse (mais uma célula de folga) tem de ser matriz do solo.
      let cabe = true;
      for (let dy = -ry - 1; dy <= ry + 1 && cabe; dy++) for (let dx = -rx - 1; dx <= rx + 1; dx++) {
        if (dx * dx * (ry + 1) * (ry + 1) + dy * dy * (rx + 1) * (rx + 1) > (rx + 1) * (rx + 1) * (ry + 1) * (ry + 1)) continue;
        if (!this.matriz((cy + dy) * W + cx + dx)) { cabe = false; break; }
      }
      if (!cabe) continue;
      const comP = bolsoes.length % I.ANOX_COM_P === 0, camada = (dx, dy, e) => {
        const a = rx - e, b = ry - e;
        return a > 0 && b > 0 && dx * dx * b * b + dy * dy * a * a <= a * a * b * b;
      };
      let gas = 0, fosfina = 0;
      for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
        if (!camada(dx, dy, 0)) continue;
        const x = cx + dx, y = cy + dy, i = y * W + x, h = hash(seed, x, y, 485);
        if (camada(dx, dy, I.ANOX_SELO + I.ANOX_ANEL)) {
          let k = (h & 7) < I.ANOX_CO2_GER ? SOL.CO2 : 0;
          if (!k && comP && ((h >>> 3) & 7) < I.ANOX_FOSFINA_GER) { k = SOL.FOSFINA; fosfina++; }
          this.insumo(i, M.GAS, [176, 206, 210], 0, k);
          this.anchor[i] = 0; gas++;
        } else if (camada(dx, dy, I.ANOX_SELO)) {
          this.insumo(i, M.ORGANICA, amostra(humus, x, y).map(v => (v * 200) >> 8), 0, 0, CAP[M.ORGANICA]);
          this.tex[i] = 0; anoxicas.push(i);
        } else {
          this.insumo(i, M.ARGILA, amostra(umida, x, y), 0, 0, P.MUD_WATER - 1);
        }
      }
      // Concreções com P preso na borda do miolo (o P que faz a fosfina).
      if (comP) for (let k = 0; k < I.ANOX_OXIDO; k++) {
        const a = (k * 64 / I.ANOX_OXIDO + this.rnd(486) % 8) & 63, e = I.ANOX_SELO + I.ANOX_ANEL - 1;
        const ox = cx + Math.round(cosT(a) * (rx - e) / 1024), oy = cy + Math.round(sinT(a) * (ry - e) / 1024);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const c = corNodulo(dx, dy, 1), i = (oy + dy) * W + ox + dx;
          if (c && this.mat[i] === M.ORGANICA) this.insumo(i, M.OXIDO, c, P.FE_STOCK, P.P_FIXA_MAX >> 1);
        }
      }
      bolsoes.push({ x: cx, y: cy, rx, ry, gas, fosfina, comP });
    }
    // As concreções nascem com ferro e com o P de adubações antigas preso (Fe e P do ciclo do P).
    let oxidos = 0;
    for (let i = 0; i < W * H; i++) if (this.mat[i] === M.OXIDO) {
      if (!this.sol[i]) this.sol[i] = P.FE_STOCK;
      if (!this.solk[i]) this.solk[i] = P.P_LEGADO;
      oxidos++;
    }
    reg.anoxicos = bolsoes; reg.oxidos = oxidos;
    reg.anoxicas = anoxicas.filter(i => this.mat[i] === M.ORGANICA);
    return reg;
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
// As três covas da G4 (antes da P1 a fase tinha três plantas, uma em cada): as bancadas cortam a fase
// entre as duas primeiras, como antes, para os recortes aprovados não mudarem de lugar. Não há planta
// nelas (a planta da P1 é uma só, em `colos`).
function covasG4(g, REDE) {
  const { W, seed } = g, K = RAIZ_VIVA, anec = g.galerias.filter(a => a.tipo === REDE.ANECICA).map(a => a.pontos[0]);
  const xs = [], vao = Math.floor((W - 2 * K.BORDA) / (K.PLANTAS + 1));
  for (let t = 0; xs.length < K.PLANTAS && t < 200; t++) {
    const x = K.BORDA + hash(seed, t, 0, 400) % (W - 2 * K.BORDA);
    if (anec.some(a => Math.abs(a - x) < K.ANEC_LONGE) || xs.some(o => Math.abs(o - x) < vao)) continue;
    xs.push(x);
  }
  return xs.sort((a, b) => a - b);
}

export function gerarFase(semente, opcoes = {}) {
  const registro = [];
  let tentativa = 0, g, v;
  for (;;) {
    const s = tentativa ? hash(semente, tentativa, 0, 299) | 0 : semente | 0;
    g = new Gerador(s, opcoes.manejo);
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
  // O recife primeiro, como antes da P1 (os jardins aprovados não mudam). O colo da planta (P1) não
  // carimba nada: só escolhe o lugar; a planta nasce na partida e passa por cima do recife (ponte).
  const recife = semearRecife(g, v, opcoes.antigos ?? null);
  const colo = plantarColo(g, REDE, v);
  const especies = recife.porEspecie.map((n, e) => n ? `${n} ${NOME_ESPECIE[e]}` : '').filter(Boolean).join('; ');
  registro.push(`Recife: ${recife.colonias.length} colônias (${especies}); ${recife.crescem.length} crescem durante a partida; `
    + `${recife.canteiros.length} canteiros (${recife.jardins} de jardim, ${recife.desertos} de deserto), `
    + `${recife.plantas.length} peças do Lote 24 (${recife.plantas.filter(p => !p.rasteira).length} com haste); `
    + `no máximo ${recife.familiasMax} famílias de cor por tela (fora a vegetação do Lote 24). Superfície coberta: `
    + recife.cobertura.map((c, z) => `${NOME_ZONA_RECIFE[z]} ${c}%`).join(', ') + '.');
  // G4, depois do recife (os jardins aprovados não mudam): a galeria da anécica viva, alargada.
  registro.push(g.galeriaDaMinhoca(recife));
  registro.push(colo.registro);
  // J2, Parte A: o arsenal do recife (colônias de munição, com a faixa de rizóbio no sulco, dos dois
  // lados do colo) e os insumos (calagem, superfosfato no sulco, estoques do óxido, bolsões anóxicos).
  const arsenal = recife.arsenal(colo.sulco, x => g.sup[x]);
  delete recife.arsenal;
  // Lote 24: a galeria pode deixar uma célula de planta sozinha (o resto da peça foi engolido): sai.
  for (let y = 1; y < g.H - 1; y++) for (let x = 1; x < g.W - 1; x++) {
    const i = y * g.W + x;
    if (g.mat[i] !== M.VIDA || !carimbada(g.solk[i])) continue;
    let par = false;
    for (let dy = -1; dy <= 1 && !par; dy++) for (let dx = -1; dx <= 1; dx++) {
      const j = i + dx + dy * g.W;
      if ((dx || dy) && g.mat[j] === M.VIDA && g.sol[j] === g.sol[i] && CONTA[g.solk[j]] === CONTA[g.solk[i]]) { par = true; break; }
    }
    if (!par) { g.mat[i] = M.AR; g.sol[i] = g.solk[i] = 0; g.anchor[i] = 0; g.rgb[i * 3] = g.rgb[i * 3 + 1] = g.rgb[i * 3 + 2] = 0; }
  }
  // Lote 24: a cor carimbada da vegetação ((espécie << 24) | rgb), para o mundo (recife.js, tomVida).
  const vcor = new Uint32Array(g.W * g.H);
  for (let i = 0; i < vcor.length; i++) if (g.mat[i] === M.VIDA && carimbada(g.solk[i])) vcor[i] = vcorDe(g.solk[i], g.rgb[i * 3], g.rgb[i * 3 + 1], g.rgb[i * 3 + 2]);
  recife.arsenalFeito = arsenal;
  const ins = g.insumos(colo.colos, colo.meiaSolo, colo.reserva);
  registro.push(`Manejo: plantio ${g.manejo}${g.manejo === 'convencional' ? ' (pouca palha, agregados sem EPS, pé-de-grade logo abaixo da camada revolvida)' : ' (palhada inteira, agregados com EPS)'}. `
    + `Arsenal do recife: ${Object.entries(arsenal).map(([k, n]) => `${n} ${k}`).join(', ')}. `
    + `Insumos: ${ins.calcario} lentes de calcário, ${ins.superfosfato} grânulos de superfosfato no sulco; ${ins.oxidos} células de óxido com Fe e P. `
    + `Bolsões anóxicos: ${ins.anoxicos.length} (${ins.anoxicos.map(b => `em (${b.x}, ${b.y}), ${b.gas} de gás${b.fosfina ? `, ${b.fosfina} de fosfina` : ''}`).join('; ')}).`);
  return {
    semente: semente | 0, sementeUsada: g.seed, sorteios: tentativa, width: g.W, height: g.H, manejo: g.manejo,
    anoxicos: ins.anoxicos, anoxicas: ins.anoxicas, colos: colo.colos, covas: covasG4(g, REDE),
    mat: g.mat, wat: g.wat, rgb: g.rgb, anchor: g.anchor, rede: g.rede, textura: g.tex, palette: g.paleta(), mistura: g.mistura,
    sol: g.sol, solk: g.solk, vcor, recife,
    faixas: { superficie: g.sup, peTopo: g.peTopo, peBase: g.peBase, fundo: g.fundo, supProf: g.supProf },
    galerias: g.galerias, camaras: g.camaras, corredores: g.corredores, raizes: g.raizes, bolsoes: g.bolsoes, palhas: g.palhas,
    trilha: g.trilha, trilhaRaio: g.trilhaRaio, raizesVivas: { plano: colo.plano }, validacao: v, registro,
  };
}

// Opções do mundo para a fase: a fase inteira fica na janela quente (uma página da altura da fase);
// a região ativa começa com 640 × 384, anda dentro dela e muda de tamanho com a janela (REGIAO);
// nada fora da fase é gerado.
// O recife (sol: colônia; solk: espécie) entra no mundo junto com o resto, e as colônias que crescem
// vão para a simulação (recifeDados; a Simulation faz a sua cópia).
// J2: no plantio direto, a maior parte dos agregados tem EPS maduro (não desmancha com a chuva).
export function epsDaFase(fase) {
  const eps = new Uint8Array(fase.width * fase.height);
  if (fase.manejo !== 'convencional') for (let i = 0; i < eps.length; i++)
    if (fase.mat[i] === M.AGREGADO && hash(fase.semente, i, 0, 487) % 100 < I.EPS_DIRETO) eps[i] = I.EPS_VALOR;
  return eps;
}

// C1: op.safra (V0 a R9) muda a umidade inicial pelo ponto da safra (CLIMA.SAFRA).
export function umidadeDaSafra(fase, safra) {
  const f = CLIMA.SAFRA[safra];
  if (!f || f === 256) return fase.wat;
  const wat = fase.wat.slice();
  for (let i = 0; i < wat.length; i++) {
    const m = fase.mat[i];
    if (!CAP[m] || m === M.RAIZ || wat[i] >= CAP[m]) continue;
    wat[i] = Math.min((wat[i] * f) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : CAP[m]);
  }
  return wat;
}
export function faseOptions(fase, op = {}) {
  const eps = epsDaFase(fase);
  const scene = { width: fase.width, height: fase.height, mat: fase.mat, wat: umidadeDaSafra(fase, op.safra), rgb: fase.rgb, anchor: fase.anchor, palette: fase.palette,
    sol: fase.sol, solk: fase.solk, vcor: fase.vcor, eps };
  // G4: o que os sistemas vivos (minhocas, nematoides, raízes, argila) precisam saber da fase.
  const g4 = { faixas: fase.faixas, galerias: fase.galerias, trilha: fase.trilha, trilhaRaio: fase.trilhaRaio, raizes: fase.raizes, bolsoes: fase.bolsoes,
    rede: fase.rede, raizesVivas: fase.raizesVivas, anoxicas: fase.anoxicas,
    // P1: a raiz que cresce não toma o caminho com folga nem os abrigos da validação.
    caminho: fase.validacao?.caminho ?? null, folga: fase.validacao?.folga ?? F.FOLGA,
    // J1: onde o colêmbolo começa (ao lado da boca de um bioporo: as galerias anécicas, que abrem na
    // superfície) e onde renasce (os abrigos que a validação garante alcançáveis).
    bocas: fase.galerias.filter(g => g.tipo === REDE.ANECICA).map(g => ({ x: g.boca[0], y: g.boca[1], r: g.raio, viva: g.ateOFundo })),
    abrigos: fase.validacao?.abrigos ?? [],
    // C1: o ponto da safra (a memória da chuva começa por ele) e o manejo (Parte C: onde fica o pé).
    safra: op.safra ?? null, manejo: fase.manejo,
    // P1: o dia da planta no começo da partida (os testes do G4 abrem com a raiz já crescida), sem mexer
    // na umidade; sem ele, o dia vem da ?safra= (ou a semeadura).
    dia: op.dia ?? null };
  return { ...paintedOptions(scene), aw: P.ACTIVE_W, ah: P.ACTIVE_H, maxAw: fase.width, maxAh: fase.height, finite: true, recifeDados: fase.recife, g4 };
}
