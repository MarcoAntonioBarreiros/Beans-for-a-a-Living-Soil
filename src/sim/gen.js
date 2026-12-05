import { P, M, CAP } from './params.js';
import { hash } from './rng.js';

// Interpolação inteira entre amostras de uma malha ancorada no mundo.
function field(seed, x, y, width, height, channel) {
  const dx = x % width, dy = y % height;
  const gx = (x - dx) / width, gy = (y - dy) / height;
  const a = hash(seed, gx, gy, channel) & 255;
  const b = hash(seed, gx + 1, gy, channel) & 255;
  const c = hash(seed, gx, gy + 1, channel) & 255;
  const d = hash(seed, gx + 1, gy + 1, channel) & 255;
  return Math.floor(((a * (width - dx) + b * dx) * (height - dy)
    + (c * (width - dx) + d * dx) * dy) / (width * height));
}

export function generate(seed, width, y0, rows, mat, wat, offset = 0) {
  let total = 0;
  for (let y = y0; y < y0 + rows; y++) {
    const depth = y - P.SURFACE;
    const shift = field(seed, 0, y, P.PATCH_W, P.PATCH_H, 3) >> 3;
    for (let x = 0; x < width; x++, offset++) {
      let m = M.AR, moisture = 0;
      if (x === 0 || x === width - 1) m = M.PEDRA;
      else if (depth >= 0) {
        const patch = field(seed, x, y, P.PATCH_W, P.PATCH_H, 1);
        const pocket = field(seed, x, y, P.POCKET_W, P.POCKET_H, 2);
        if (depth >= P.BAND_DEPTH && depth < P.BAND_DEPTH + P.BAND_H
            && (x + (seed >>> 0)) % P.GAP_PERIOD >= P.GAP_W) m = M.COMPACTADO;
        else if (depth < P.HORIZON_A) {
          if ((x + shift + (seed >>> 0)) % P.PORE_PERIOD > 1) {
            m = patch < 84 ? M.ORGANICA : patch < 146 ? M.AREIA : M.ARGILA;
          }
        } else m = pocket > 202 ? M.AGUA : patch < 56 ? M.PEDRA : patch > 151 ? M.AREIA : M.ARGILA;
        const saturation = Math.max(P.MIN_MOISTURE, P.TOP_MOISTURE - Math.floor(depth / P.MOISTURE_DEPTH))
          + (pocket > 160 ? P.POCKET_BOOST : 0);
        moisture = m === M.AGUA ? P.W_AGUA : (CAP[m] * saturation) >> 8;
      }
      mat[offset] = m;
      wat[offset] = moisture;
      total += moisture;
    }
  }
  return total;
}
