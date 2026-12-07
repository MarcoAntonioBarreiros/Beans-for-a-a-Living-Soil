import { M, PROTOZOARIO as K } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { AMEBA, CILIADO, TESTACEA, ATIVO, CISTO } from '../sim/protozoarios.js';

// E1 (alça microbiana): protozoários e faíscas de amônio, pintados célula a célula na camada da vista
// (a cor vai pronta; só a faísca brilha). Só leitura da simulação.
//
// Ameba: o anel de membrana da simulação (sol-gel) vira um polígono preenchido: contorno escuro, a
// frente hialina (clara, sem grânulos) no rumo do pseudópode, o endoplasma granuloso atrás, o núcleo,
// o vacúolo contrátil que pulsa e os vacúolos de comida (um por bocado sendo digerido). Paleta das
// amebas do lote 23 (referência de cor). Ciliado e testácea: os sprites do lote 23 (frente para a
// direita; o ciliado alterna dois quadros, a onda dos cílios; a testácea assenta a abertura no lado do
// sólido). Cistos: os sprites de cisto.
const CONTORNO = [66, 68, 62], HIALINO = [214, 216, 206], HIALINO_CLARO = [232, 234, 228];
const ENDO = [[196, 198, 184], [178, 180, 166], [148, 150, 136]], GRANULO = [124, 128, 118], NUCLEO = [84, 88, 82];
const COMIDA = [118, 108, 78], AGUA = [77, 143, 153];
const FAISCA = [214, 255, 104], FAISCA_RASTRO = [150, 196, 70], FAISCA_BRILHO = 40;
let SP = null;

function imagem(img, px, py) { return { w: img.width, h: img.height, d: img.data, px, py }; }
export async function carregarProtozoarios(pixels) {
  const base = './assets/sprites/protozoarios/';
  const nomes = ['ciliado-1', 'ciliado-2', 'testacea-1-pseudopodes', 'testacea-2-recolhida', 'cisto-ameba', 'cisto-ciliado'];
  const [c1, c2, t1, t2, ca, cc] = await Promise.all(nomes.map(n => pixels(base + n + '.png')));
  // Pivôs do protozoarios.json: o ciliado pelo centro; a testácea e os cistos pelo contato embaixo.
  SP = { ciliado: [imagem(c1, 4, 2), imagem(c2, 4, 2)], testacea: [imagem(t1, 6, 6), imagem(t2, 6, 5)],
    cistoAmeba: imagem(ca, 2, 4), cistoCiliado: imagem(cc, 2, 4) };
}

function mistura(a) {
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return (a ^ (a >>> 16)) >>> 0;
}

export function pintarAlca(view, sim, tick) {
  if (!view.tints) return;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  // Só sobre fluido (ar, água, gás) ou outro desenho: o grão fica na frente.
  const pintar = (x, y, c, brilho = 0) => {
    if (x < 0 || y < 0 || x >= VW || y >= VH) return;
    const p = (y * VW + x) * 4, m = data[p];
    if (m !== M.AR && m !== M.AGUA && m !== M.GAS && m < 200) return;
    const agua = m === M.AGUA;
    // Com o teto de luz do corpo do colêmbolo: a arte clara não estoura no branco na lâmina iluminada
    // (a faísca também: o verde-limão fica verde; o brilho dela vai pela emissão).
    data[p] = DRAW.CORPO;
    for (let q = 0; q < 3; q++) tints[p + q] = agua ? (c[q] * 4 + AGUA[q]) / 5 : c[q];
    if (extra) { extra[p] = brilho; extra[p + 1] = extra[p + 2] = 0; }
  };
  const pz = sim.protozoarios;
  if (pz && SP) for (const p of pz.lista) {
    const cx = p.fx / 256 - view.x, cy = p.fy / 256 - view.y;
    if (cx < -12 || cy < -12 || cx > VW + 12 || cy > VH + 12) continue;
    if (p.tipo === AMEBA) {
      if (p.estado === CISTO) sprite(SP.cistoAmeba, Math.floor(cx), Math.floor(cy) + 2, 0, false, false, pintar);
      else ameba(p, view, tick, pintar);
    } else if (p.tipo === CILIADO) {
      if (p.estado !== ATIVO && p.cisto > 128) { sprite(SP.cistoCiliado, Math.floor(cx), Math.floor(cy) + 2, 0, false, false, pintar); continue; }
      // A onda dos cílios: os dois quadros se alternam (mais rápido nadando).
      const q = SP.ciliado[p.estado === ATIVO ? ((tick + p.id * 3) >> 2) & 1 : 0];
      // Rumo: na horizontal espelha; na vertical gira 90°. De vez em quando vira de lado (devagar).
      const a = p.ang, c = Math.cos(a * Math.PI / 512), s = Math.sin(a * Math.PI / 512);
      const giro = Math.abs(s) > Math.abs(c) * 1.4 ? (s > 0 ? 1 : 3) : 0;
      const vira = ((tick + p.id * 97) / 180 | 0) & 1;
      sprite(q, Math.floor(cx), Math.floor(cy), giro, giro ? false : c < 0, vira === 1, pintar);
    } else if (p.tipo === TESTACEA) {
      const q = SP.testacea[p.estado === ATIVO && p.andando ? 0 : 1];
      // A abertura (embaixo no sprite) vai para o lado do sólido: 0 embaixo, 1 direita, 2 em cima, 3 esquerda.
      const giro = [0, 3, 2, 1][p.apoio];
      sprite(q, p.x - view.x, p.y - view.y, giro, p.dir < 0, false, pintar);
    }
  }
  // Faíscas de amônio: um ponto verde-limão que cintila e apaga, com um rastro curto. Brilho baixo: a
  // emissão acende a vizinhança (luz.js), e com várias faíscas juntas um brilho de fogo vira clarão.
  const al = sim.alca;
  if (al) for (const f of al.faiscas) {
    const x = (f.fx >> 8) - view.x, y = (f.fy >> 8) - view.y, t = f.vida / f.total;
    const bx = ((f.fx - f.vx * 2) >> 8) - view.x, by = ((f.fy - f.vy * 2) >> 8) - view.y;
    if (bx !== x || by !== y) pintar(bx, by, FAISCA_RASTRO, 0);
    pintar(x, y, FAISCA, Math.round(FAISCA_BRILHO * t));
  }
}

// Sprite com pivô em (x, y) da vista. giro: 0 nenhum, 1 = 90° horário (a direita vira para baixo),
// 2 = 180°, 3 = 90° anti-horário. Espelho (horizontal) e virada (vertical) antes do giro.
function sprite(img, x, y, giro, espelho, vira, pintar) {
  const { w, h, d, px, py } = img;
  for (let sy = 0; sy < h; sy++) for (let sx = 0; sx < w; sx++) {
    const k = (sy * w + sx) * 4;
    if (d[k + 3] < 128) continue;
    let u = (espelho ? w - 1 - sx : sx) - (espelho ? w - 1 - px : px), v = (vira ? h - 1 - sy : sy) - (vira ? h - 1 - py : py);
    if (giro === 1) [u, v] = [-v, u];
    else if (giro === 2) { u = -u; v = -v; }
    else if (giro === 3) [u, v] = [v, -u];
    pintar(x + u, y + v, [d[k], d[k + 1], d[k + 2]]);
  }
}

// O anel da ameba, preenchido (par-ímpar pelo centro da célula), com o contorno de 1 px refeito.
let cel = new Uint8Array(0);
function ameba(p, view, tick, pintar) {
  const N = K.NOS, nx = p.nx, ny = p.ny;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, cx = 0, cy = 0;
  for (let k = 0; k < N; k++) { x0 = Math.min(x0, nx[k]); x1 = Math.max(x1, nx[k]); y0 = Math.min(y0, ny[k]); y1 = Math.max(y1, ny[k]); cx += nx[k]; cy += ny[k]; }
  cx /= N; cy /= N;
  x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; x1 = Math.ceil(x1) + 1; y1 = Math.ceil(y1) + 1;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  if (cel.length < bw * bh) cel = new Uint8Array(bw * bh * 2);
  cel.fill(0, 0, bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const tx = x0 + x + 0.5, ty = y0 + y + 0.5;
    let dentro = false;
    for (let k = 0, j = N - 1; k < N; j = k++) {
      if ((ny[k] > ty) !== (ny[j] > ty) && tx < (nx[j] - nx[k]) * (ty - ny[k]) / (ny[j] - ny[k]) + nx[k]) dentro = !dentro;
    }
    if (dentro) cel[y * bw + x] = 1;
  }
  const ux = p.ux, uy = p.uy, R = K.RAIO, ativa = p.estado === ATIVO;
  // Núcleo um pouco atrás do centro; vacúolo contrátil na traseira, enche e esvazia.
  const nux = Math.floor(cx - ux * 0.8 - view.x), nuy = Math.floor(cy - uy * 0.8 - view.y);
  const vcx = Math.floor(cx - ux * (R - 1.2) - uy * 0.8 - view.x), vcy = Math.floor(cy - uy * (R - 1.2) + ux * 0.8 - view.y);
  const pulsa = ativa && ((tick + p.id * 13) % 90) < 50;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const k = y * bw + x;
    if (!cel[k]) continue;
    const vx = x0 + x - view.x, vy = y0 + y - view.y;
    const borda = x === 0 || y === 0 || x === bw - 1 || y === bh - 1 || !cel[k - 1] || !cel[k + 1] || !cel[k - bw] || !cel[k + bw];
    if (borda) { pintar(vx, vy, CONTORNO); continue; }
    const dx = x0 + x + 0.5 - cx, dy = y0 + y + 0.5 - cy, frente = dx * ux + dy * uy;
    let c;
    if (ativa && frente > R * 0.45) c = frente > R * 0.9 ? HIALINO_CLARO : HIALINO;
    else {
      // Grânulos: cada célula do mundo tem o seu tom (o citoplasma flui com o corpo, devagar).
      const h = mistura((x0 + x) * 73856093 ^ (y0 + y) * 19349663 ^ ((tick >> 4) + p.id) * 83492791);
      c = (h & 15) === 0 ? GRANULO : ENDO[(h >>> 4) % 3];
    }
    pintar(vx, vy, c);
  }
  if (cel[(nuy + view.y - y0) * bw + (nux + view.x - x0)]) { pintar(nux, nuy, NUCLEO); if (ativa) pintar(nux + 1, nuy, NUCLEO); }
  if (pulsa && cel[(vcy + view.y - y0) * bw + (vcx + view.x - x0)]) pintar(vcx, vcy, HIALINO_CLARO);
  // Vacúolos de comida: um ponto por bocado, perto do núcleo.
  for (const d of p.digere) {
    const fx = Math.floor(cx + d.ox - view.x), fy = Math.floor(cy + d.oy - view.y);
    const j = (fy + view.y - y0) * bw + (fx + view.x - x0);
    if (j >= 0 && j < bw * bh && cel[j]) pintar(fx, fy, COMIDA);
  }
}
