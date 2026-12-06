import { REDE, PAREDE, ENTUPIDO } from '../sim/fase.js';

// Sobreposição de depuração do gerador de fase: a rede de poros como foi gerada (a história do
// solo), por cor de origem, mais os limites das faixas, os abrigos e o caminho com folga que a
// validação achou. Só desenho; serve ao jogo (camada sobre a tela e mapa da fase) e às capturas
// em Node (ferramentas/mapa-fase.js).

export const CORES_REDE = {
  [REDE.ANECICA]: [70, 215, 255], [REDE.ENDOGICA]: [255, 150, 40], [REDE.RAIZ]: [120, 235, 90],
  [REDE.CAMARA]: [235, 85, 225], [REDE.CORREDOR]: [255, 150, 200], [REDE.FENDA]: [255, 232, 60], [REDE.LIGACAO]: [255, 45, 45],
};
export const LEGENDA_REDE = [
  [REDE.ANECICA, 'galeria anécica (revestida de coprólito)'], [REDE.ENDOGICA, 'galeria endógica (hachura = entupida)'],
  [REDE.RAIZ, 'canal de raiz morta'], [REDE.CAMARA, 'câmara de empacotamento'], [REDE.CORREDOR, 'corredor'],
  [REDE.FENDA, 'fenda (argila expansiva)'], [REDE.LIGACAO, 'aberto pela validação'],
];
// Prioridade no mapa reduzido (o fino aparece por cima do largo).
const PRIORIDADE = [0, 0, 1, 4, 5, 2, 3, 6, 7];
const POROS = [14, 11, 10], CEU = [34, 40, 48];

// Cor de uma célula da fase com ou sem a rede (devolve em `out`, 3 valores).
function celula(fase, i, x, y, comRede, out) {
  const r = fase.rede[i], aberto = fase.mat[i] === 0;
  let c0 = aberto ? (r === REDE.CEU ? CEU : POROS) : null;
  let cr = c0 ? c0[0] : fase.rgb[i * 3], cg = c0 ? c0[1] : fase.rgb[i * 3 + 1], cb = c0 ? c0[2] : fase.rgb[i * 3 + 2];
  if (comRede) {
    cr = (cr * 115) >> 8; cg = (cg * 115) >> 8; cb = (cb * 115) >> 8;
    const k = r & 15, cor = CORES_REDE[k];
    if (cor) {
      if (r < 16) { cr = (cr + cor[0] * 3) >> 2; cg = (cg + cor[1] * 3) >> 2; cb = (cb + cor[2] * 3) >> 2; }
      else if ((r & 0xf0) === ENTUPIDO && ((x + y) & 3) === 0) { cr = cor[0] >> 1; cg = cor[1] >> 1; cb = cor[2] >> 1; }
      else if ((r & 0xf0) === PAREDE && k === REDE.ANECICA) { cr = (cr * 2 + cor[0]) / 3 | 0; cg = (cg * 2 + cor[1]) / 3 | 0; cb = (cb * 2 + cor[2]) / 3 | 0; }
    }
  }
  out[0] = cr; out[1] = cg; out[2] = cb;
}

// Mapa da fase reduzido k vezes (k = 1: célula por pixel), RGBA. No reduzido, cada pixel mostra o
// tipo de rede mais fino presente no bloco, ou a cor média de quatro amostras.
export function mapa(fase, k = 1, comRede = false) {
  const W = Math.floor(fase.width / k), H = Math.floor(fase.height / k), data = new Uint8ClampedArray(W * H * 4), c = [0, 0, 0];
  for (let my = 0; my < H; my++) for (let mx = 0; mx < W; mx++) {
    let r = 0, g = 0, b = 0, n = 0, melhor = 0, prio = -1;
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
      const x = mx * k + dx, y = my * k + dy, i = y * fase.width + x;
      if (comRede && k > 1) { const t = fase.rede[i]; if (t > 1 && t < 16 && PRIORIDADE[t] > prio) { prio = PRIORIDADE[t]; melhor = t; } }
      if (k === 1 || ((dx === k >> 2 || dx === (3 * k) >> 2) && (dy === k >> 2 || dy === (3 * k) >> 2))) {
        celula(fase, i, x, y, comRede, c); r += c[0]; g += c[1]; b += c[2]; n++;
      }
    }
    const p = (my * W + mx) * 4;
    data[p] = r / n; data[p + 1] = g / n; data[p + 2] = b / n; data[p + 3] = 255;
    if (melhor) { const cor = CORES_REDE[melhor]; data[p] = (data[p] + cor[0] * 3) >> 2; data[p + 1] = (data[p + 1] + cor[1] * 3) >> 2; data[p + 2] = (data[p + 2] + cor[2] * 3) >> 2; }
  }
  return { width: W, height: H, data };
}

// Marcas por cima do mapa (em coordenadas do mapa reduzido k vezes): limites das faixas
// (tracejados), abrigos (retângulos brancos) e o caminho com folga (pontos brancos).
export function marcas(fase, img, k = 1) {
  const { width: W, height: H, data } = img;
  const put = (x, y, r, g, b, a = 255) => {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const p = (y * W + x) * 4;
    data[p] = (data[p] * (255 - a) + r * a) / 255; data[p + 1] = (data[p + 1] * (255 - a) + g * a) / 255; data[p + 2] = (data[p + 2] * (255 - a) + b * a) / 255;
  };
  const f = fase.faixas;
  for (const [lim, cor] of [[f.superficie, [255, 255, 255]], [f.peTopo, [200, 200, 200]], [f.peBase, [200, 200, 200]], [f.fundo, [200, 200, 200]]])
    for (let x = 0; x < fase.width; x += k) if (((x / k) | 0) % 8 < 4) put(x / k, lim[x] / k, ...cor, 150);
  const t = Math.max(1, Math.round(2 / k));
  for (const a of fase.validacao.abrigos) {
    for (let x = a.x; x <= a.x + a.w; x++) for (let q = 0; q < t; q++) { put(x / k, a.y / k + q, 255, 255, 255); put(x / k, (a.y + a.h) / k - q, 255, 255, 255); }
    for (let y = a.y; y <= a.y + a.h; y++) for (let q = 0; q < t; q++) { put(a.x / k + q, y / k, 255, 255, 255); put((a.x + a.w) / k - q, y / k, 255, 255, 255); }
  }
  // Caminho: linha branca tracejada, ligando os pontos.
  const c = fase.validacao.caminho;
  for (let j = 2, n = 0; j < c.length; j += 2) {
    const x0 = c[j - 2] / k, y0 = c[j - 1] / k, x1 = c[j] / k, y1 = c[j + 1] / k, L = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let s = 0; s <= L; s++, n++) if (n % 6 < 4) for (let q = 0; q < t; q++) put(x0 + (x1 - x0) * s / L + q, y0 + (y1 - y0) * s / L, 255, 255, 255, 230);
  }
  return img;
}

// Camada da rede sobre a janela do jogo: RGBA com transparência, uma célula por pixel.
export function redeNaJanela(fase, x0, y0, w, h, out) {
  out.fill(0);
  for (let y = 0; y < h; y++) {
    const fy = y0 + y;
    if (fy < 0 || fy >= fase.height) continue;
    for (let x = 0; x < w; x++) {
      const fx = x0 + x;
      if (fx < 0 || fx >= fase.width) continue;
      const r = fase.rede[fy * fase.width + fx], cor = CORES_REDE[r & 15];
      if (!cor) continue;
      const p = (y * w + x) * 4;
      let a = 0;
      if (r < 16) a = 120;
      else if ((r & 0xf0) === ENTUPIDO) a = ((fx + fy) & 3) === 0 ? 200 : 0;
      else if ((r & 0xf0) === PAREDE && (r & 15) === REDE.ANECICA) a = 70;
      if (!a) continue;
      out[p] = cor[0]; out[p + 1] = cor[1]; out[p + 2] = cor[2]; out[p + 3] = a;
    }
  }
  return out;
}
