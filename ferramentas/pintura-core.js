// Núcleo da ferramenta "pintura para mundo": só números (RGBA em Uint8ClampedArray), sem DOM,
// para servir à página e a scripts. Determinístico: a mesma imagem dá a mesma cena.

// Reduz a imagem para dw × dh cobrindo o quadro (corta o excesso do centro), por média de área.
export function fitCover(src, sw, sh, dw, dh) {
  const s = Math.max(dw / sw, dh / sh), cw = dw / s, ch = dh / s, ox = (sw - cw) / 2, oy = (sh - ch) / 2;
  // Pesos de cada pixel de origem para cada pixel de destino, num eixo.
  const weights = (n, offset, span, limit) => {
    const out = [];
    for (let d = 0; d < n; d++) {
      const a = offset + d * span / n, b = offset + (d + 1) * span / n, list = [];
      for (let k = Math.floor(a); k < Math.ceil(b); k++) {
        const w = Math.min(b, k + 1) - Math.max(a, k);
        if (w > 0) list.push([Math.min(limit - 1, k), w]);
      }
      const total = list.reduce((t, [, w]) => t + w, 0);
      out.push(list.map(([k, w]) => [k, w / total]));
    }
    return out;
  };
  const wx = weights(dw, ox, cw, sw), wy = weights(dh, oy, ch, sh);
  const mid = new Float32Array(dw * sh * 3);
  for (let y = 0; y < sh; y++) for (let x = 0; x < dw; x++) {
    let r = 0, g = 0, b = 0;
    for (const [k, w] of wx[x]) { const i = (y * sw + k) * 4; r += src[i] * w; g += src[i + 1] * w; b += src[i + 2] * w; }
    const o = (y * dw + x) * 3; mid[o] = r; mid[o + 1] = g; mid[o + 2] = b;
  }
  const out = new Uint8ClampedArray(dw * dh * 4);
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    let r = 0, g = 0, b = 0;
    for (const [k, w] of wy[y]) { const i = (k * dw + x) * 3; r += mid[i] * w; g += mid[i + 1] * w; b += mid[i + 2] * w; }
    const o = (y * dw + x) * 4; out[o] = Math.round(r); out[o + 1] = Math.round(g); out[o + 2] = Math.round(b); out[o + 3] = 255;
  }
  return out;
}

// Corta para a dimensão múltipla de 32 (o motor trabalha em blocos de 32 células).
export function cropTo32(src, w, h) {
  const W = Math.floor(w / 32) * 32, H = Math.floor(h / 32) * 32, out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) out.set(src.subarray((y * w) * 4, (y * w + W) * 4), y * W * 4);
  return { data: out, width: W, height: H };
}

// Quantiza para n cores: corte pela mediana num histograma de 5 bits por canal, depois alguns
// passos de k-médias. Devolve a paleta (lista de [r, g, b]) e o índice de cada pixel.
export function quantize(src, n) {
  const hist = new Map();
  for (let i = 0; i < src.length; i += 4) {
    const key = ((src[i] >> 3) << 10) | ((src[i + 1] >> 3) << 5) | (src[i + 2] >> 3);
    const e = hist.get(key);
    if (e) { e[0] += src[i]; e[1] += src[i + 1]; e[2] += src[i + 2]; e[3]++; }
    else hist.set(key, [src[i], src[i + 1], src[i + 2], 1]);
  }
  const points = [...hist.entries()].sort((a, b) => a[0] - b[0]).map(([, e]) => [e[0] / e[3], e[1] / e[3], e[2] / e[3], e[3]]);
  let boxes = [points];
  while (boxes.length < n) {
    // Divide a caixa de maior extensão (ponderada pela contagem) no seu canal mais largo.
    let best = -1, score = -1, axis = 0;
    boxes.forEach((box, k) => {
      if (box.length < 2) return;
      for (let c = 0; c < 3; c++) {
        let lo = 255, hi = 0, count = 0;
        for (const p of box) { lo = Math.min(lo, p[c]); hi = Math.max(hi, p[c]); count += p[3]; }
        const s = (hi - lo) * Math.sqrt(count);
        if (s > score) { score = s; best = k; axis = c; }
      }
    });
    if (best < 0) break;
    const box = boxes[best].slice().sort((a, b) => a[axis] - b[axis] || a[3] - b[3]);
    const total = box.reduce((t, p) => t + p[3], 0);
    let acc = 0, cut = 1;
    for (; cut < box.length - 1; cut++) { acc += box[cut - 1][3]; if (acc >= total / 2) break; }
    boxes.splice(best, 1, box.slice(0, cut), box.slice(cut));
  }
  let palette = boxes.map(box => {
    let r = 0, g = 0, b = 0, c = 0;
    for (const p of box) { r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; c += p[3]; }
    return [r / c, g / c, b / c];
  });
  const closest = (r, g, b) => {
    let best = 0, score = Infinity;
    palette.forEach((p, k) => { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < score) { score = d; best = k; } });
    return best;
  };
  for (let pass = 0; pass < 6; pass++) {
    const sum = palette.map(() => [0, 0, 0, 0]);
    for (const p of points) { const s = sum[closest(p[0], p[1], p[2])]; s[0] += p[0] * p[3]; s[1] += p[1] * p[3]; s[2] += p[2] * p[3]; s[3] += p[3]; }
    palette = palette.map((p, k) => sum[k][3] ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : p);
  }
  palette = palette.map(p => p.map(Math.round));
  // Do mais escuro ao mais claro, para a lista ficar fácil de ler.
  const lum = p => .3 * p[0] + .59 * p[1] + .11 * p[2];
  palette.sort((a, b) => lum(a) - lum(b));
  const index = new Uint8Array(src.length / 4), memo = new Map();
  for (let i = 0; i < index.length; i++) {
    const key = (src[i * 4] << 16) | (src[i * 4 + 1] << 8) | src[i * 4 + 2];
    let k = memo.get(key);
    if (k === undefined) { k = closest(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]); memo.set(key, k); }
    index[i] = k;
  }
  const count = new Uint32Array(palette.length);
  for (const k of index) count[k]++;
  return { palette, index, count };
}

// Sugestão inicial de material por luminância e matiz; o Marco corrige na ferramenta.
export function suggest([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 510, s = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
  if (l < .13) return 'AR';
  if (b > r + 12 && b >= g - 6 && l > .18) return 'AGUA';
  if (s < .16 && l > .68) return 'QUARTZO';
  if (g > r + 8 && g > b) return 'ORGANICA';
  if (l > .55 && r >= g && g >= b) return 'RAIZ';
  return 'AGREGADO';
}

// Imagens de saída: a pintura com as cores da paleta e o mapa de materiais com as cores da legenda.
export function render(index, palette, width, height) {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < index.length; i++) { const p = palette[index[i]]; out.set([p[0], p[1], p[2], 255], i * 4); }
  return out;
}

// Fundo derivado da própria pintura: desfocado, com menos contraste e escurecido.
export function deriveBackground(src, w, h, { blur = 2, contrast = .7, light = .45 } = {}) {
  let a = Float32Array.from(src), b = new Float32Array(a.length);
  for (let pass = 0; pass < 2; pass++) {
    for (const horizontal of [true, false]) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r = 0, g = 0, bl = 0, n = 0;
        for (let k = -blur; k <= blur; k++) {
          const xx = horizontal ? Math.min(w - 1, Math.max(0, x + k)) : x, yy = horizontal ? y : Math.min(h - 1, Math.max(0, y + k));
          const i = (yy * w + xx) * 4; r += a[i]; g += a[i + 1]; bl += a[i + 2]; n++;
        }
        const o = (y * w + x) * 4; b[o] = r / n; b[o + 1] = g / n; b[o + 2] = bl / n; b[o + 3] = 255;
      }
      [a, b] = [b, a];
    }
  }
  let mean = 0;
  for (let i = 0; i < a.length; i += 4) mean += (a[i] + a[i + 1] + a[i + 2]) / 3;
  mean /= a.length / 4;
  const out = new Uint8ClampedArray(a.length);
  for (let i = 0; i < a.length; i += 4) {
    for (let c = 0; c < 3; c++) out[i + c] = (mean + (a[i + c] - mean) * contrast) * light;
    out[i + 3] = 255;
  }
  return out;
}

// Água que encosta na borda de cima é céu ou névoa da pintura, não um lago suspenso: vira ar.
// keys: chave da legenda por pixel (array de strings). Devolve uma cópia corrigida.
export function topWaterToAir(keys, w, h) {
  const out = keys.slice(), stack = [];
  for (let x = 0; x < w; x++) if (out[x] === 'AGUA') { out[x] = 'AR'; stack.push(x); }
  while (stack.length) {
    const i = stack.pop(), x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, j = ny * w + nx;
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && out[j] === 'AGUA') { out[j] = 'AR'; stack.push(j); }
    }
  }
  return out;
}
