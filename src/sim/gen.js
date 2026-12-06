import { P, M, CAP } from './params.js';
import { hash } from './rng.js';

// Peso suave (0..256) da posição t numa malha de passo n: 3t² − 2t³, em inteiros.
function fade(t, n) { return Math.floor(t * t * (3 * n - 2 * t) * 256 / (n * n * n)); }
// Raiz quadrada inteira, para números pequenos.
function root(n) { let r = 0; while ((r + 1) * (r + 1) <= n) r++; return r; }

// Uma oitava de ruído de valor ancorada no mundo, com transição suave entre as amostras.
// `row(y)` prepara a linha; `at(x)` devolve 0..255. Só depende de (semente, x, y).
export class Octave {
  constructor(seed, width, stepX, stepY, channel) {
    this.seed = seed; this.stepX = stepX; this.stepY = stepY; this.channel = channel;
    this.line = new Int32Array(Math.floor(width / stepX) + 2);
    this.weight = new Int32Array(stepX);
    for (let t = 0; t < stepX; t++) this.weight[t] = fade(t, stepX);
  }
  row(y) {
    const dy = y % this.stepY, gy = (y - dy) / this.stepY, f = fade(dy, this.stepY);
    for (let gx = 0; gx < this.line.length; gx++) {
      const a = hash(this.seed, gx, gy, this.channel) & 255;
      const b = hash(this.seed, gx, gy + 1, this.channel) & 255;
      this.line[gx] = a * (256 - f) + b * f;
    }
  }
  at(x) {
    const dx = x % this.stepX, gx = (x - dx) / this.stepX, f = this.weight[dx];
    return (this.line[gx] * (256 - f) + this.line[gx + 1] * f) >> 16;
  }
}

// Tudo o que depende só de x: ondulação do limite entre os horizontes e as lajes da camada
// compactada. O topo de cada laje é plano, como num pé-de-grade, porque a raiz não sobe;
// a base ondula, as pontas afinam e as falhas variam de posição e de largura.
class Columns {
  constructor(seed, width) {
    this.seed = seed; this.width = width;
    this.horizon = new Int16Array(width);
    this.bandTop = new Int16Array(width);
    this.bandThick = new Uint8Array(width);
    const wide = new Octave(seed, width, P.HORIZON_STEP, 1, 9);
    const fine = new Octave(seed, width, P.PATCH_H, 1, 10);
    wide.row(0); fine.row(0);
    const shift = (seed >>> 0) % P.GAP_PERIOD;
    const center = k => k * P.GAP_PERIOD + hash(seed, k, 0, 12) % (2 * P.GAP_JITTER + 1) - P.GAP_JITTER;
    const half = k => (P.GAP_W + hash(seed, k, 1, 12) % P.GAP_VAR) >> 1;
    for (let x = 0; x < width; x++) {
      const wave = (wide.at(x) * 3 + fine.at(x)) >> 2;
      this.horizon[x] = P.HORIZON_A + (((wave - 128) * P.HORIZON_WAVE) >> 7);
      const u = x + shift;
      let k = Math.floor(u / P.GAP_PERIOD);
      if (u < center(k) - half(k)) k--;
      const left = center(k) + half(k), right = center(k + 1) - half(k + 1);
      if (u < left || u >= right) continue;
      const edge = Math.min(u - left, right - 1 - u);
      const body = P.BAND_H + hash(seed, k, 3, 12) % 3 - 1 + (((fine.at(x) - 128) * 3) >> 7);
      this.bandTop[x] = P.BAND_DEPTH + hash(seed, k, 2, 12) % P.BAND_STEP - (P.BAND_STEP >> 1);
      // Ponta arredondada: um quarto de círculo com o raio da espessura da laje.
      this.bandThick[x] = edge >= body ? body : Math.max(1, root(body * body - (body - edge) * (body - edge)));
    }
  }
}
let columns = null;

export function generate(seed, width, y0, rows, mat, wat, offset = 0) {
  if (!columns || columns.seed !== seed || columns.width !== width) columns = new Columns(seed, width);
  const patchWide = new Octave(seed, width, P.PATCH_W, P.PATCH_H, 1);
  const patchFine = new Octave(seed, width, P.DETAIL_W, P.DETAIL_H, 5);
  const pocketWide = new Octave(seed, width, P.POCKET_W, P.POCKET_H, 2);
  const pocketFine = new Octave(seed, width, P.PATCH_W, P.PATCH_H, 6);
  // Bioporos: um canal por período, cada um com a sua curva e a sua profundidade.
  const poreShift = ((seed >>> 0) >>> 7) % P.PORE_PERIOD;
  const pores = Math.floor((width - 1 + poreShift) / P.PORE_PERIOD) + 1;
  const poreX = new Int32Array(pores), poreEnd = new Int32Array(pores);
  for (let k = 0; k < pores; k++) poreEnd[k] = P.PORE_MIN + hash(seed, k, 0, 13) % P.PORE_VAR;
  let total = 0;
  for (let y = y0; y < y0 + rows; y++) {
    const depth = y - P.SURFACE;
    patchWide.row(y); patchFine.row(y); pocketWide.row(y); pocketFine.row(y);
    const dy = y % P.PORE_LATTICE, gy = (y - dy) / P.PORE_LATTICE, f = fade(dy, P.PORE_LATTICE);
    for (let k = 0; k < pores; k++) {
      const a = hash(seed, k, gy, 3) & 255, b = hash(seed, k, gy + 1, 3) & 255;
      const bend = ((((a * (256 - f) + b * f) >> 8) - 128) * P.PORE_BEND) >> 7;
      poreX[k] = k * P.PORE_PERIOD - poreShift + (P.PORE_PERIOD >> 1) + bend;
    }
    for (let x = 0; x < width; x++, offset++) {
      let m = M.AR, moisture = 0;
      if (x === 0 || x === width - 1) m = M.PEDRA;
      else if (depth >= 0) {
        const patch = (patchWide.at(x) * 3 + patchFine.at(x)) >> 2;
        const pocket = (pocketWide.at(x) * 3 + pocketFine.at(x)) >> 2;
        const top = columns.bandTop[x], thick = columns.bandThick[x];
        if (thick && depth >= top && depth < top + thick) m = M.COMPACTADO;
        else if (depth < columns.horizon[x]) {
          const k = Math.floor((x + poreShift) / P.PORE_PERIOD), d = x - poreX[k];
          if (d < 0 || d >= P.PORE_WIDTH || depth >= poreEnd[k]) {
            // A matéria orgânica se concentra junto à superfície.
            const organic = P.PATCH_ORGANIC + Math.max(0, P.TOPSOIL - depth) * P.TOPSOIL_GAIN;
            m = patch < organic ? M.ORGANICA : patch < P.PATCH_SAND ? M.AREIA : M.ARGILA;
            if (pocket > P.POCKET_WATER - P.POCKET_RIM) m = M.ARGILA;
            // A parede do bioporo é solo agregado: o canal nasce estável.
            if (m !== M.ARGILA && d >= -P.PORE_LINING && d < P.PORE_WIDTH + P.PORE_LINING
                && depth < poreEnd[k] + P.PORE_LINING) m = M.AGREGADO;
          }
        } else if (pocket > P.POCKET_WATER) m = M.AGUA;
        // A água livre fica retida numa lente de argila; areia solta não nasce encostada nela.
        else if (pocket > P.POCKET_WATER - P.POCKET_RIM) m = M.ARGILA;
        else m = patch < P.PATCH_ROCK ? M.PEDRA : patch > P.LENS_SAND ? M.AREIA : M.ARGILA;
        const boost = Math.max(0, Math.min(P.POCKET_BOOST, (pocket - P.POCKET_WET) * P.POCKET_RAMP));
        const saturation = Math.max(P.MIN_MOISTURE, P.TOP_MOISTURE - Math.floor(depth / P.MOISTURE_DEPTH)) + boost;
        moisture = m === M.AGUA ? P.W_AGUA : (CAP[m] * saturation) >> 8;
        // A argila não nasce como lama: só cede depois de receber água.
        if (m === M.ARGILA && moisture >= P.MUD_WATER) moisture = P.MUD_WATER - 1;
      }
      mat[offset] = m;
      wat[offset] = moisture;
      total += moisture;
    }
  }
  return total;
}
