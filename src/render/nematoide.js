import { M, NEMATOIDE as K } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { FIXO, VOLTA, RASTRO, BACTERIVORO } from '../sim/nematoide.js';

// Nematoides vivos (G4), pintados célula a célula na camada da vista, como na janela de teste do
// lote 20 (previa-4-corrente.html): a textura reta (cauda à esquerda, cabeça à direita) é deformada
// pela corrente; cada pixel pega o elo mais próximo e busca a cor em (s ao longo, d perpendicular), e
// o contorno de 1 px é refeito na tela. A corrente segue o rastro da cabeça, a onda corre da cabeça
// para a cauda e, sem água, o corpo se enrola (30° por junta). Metade do tamanho da arte (pedido do
// Marco): cada texel é a média de um bloco de 2 colunas × 1,75 linha da textura de 56 × 7.
const CONTORNO = [62, 60, 54], ESTILETE = [44, 42, 38], AGUA = [77, 143, 153];
const L = K.COMPRIMENTO, NE = L >> 1, ALTO = 4;
let TX = null;

function metade(img) {
  const W = img.width, H = img.height, w = W >> 1, out = { w, h: ALTO, cor: new Uint8Array(w * ALTO * 3), cheio: new Uint8Array(w * ALTO) };
  const f = H / ALTO;
  for (let y = 0; y < ALTO; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0, tot = 0;
    for (let sx = 2 * x; sx < 2 * x + 2; sx++) for (let sy = Math.floor(y * f); sy < Math.min(H, Math.ceil((y + 1) * f)); sy++) {
      const p = Math.min(sy + 1, (y + 1) * f) - Math.max(sy, y * f);
      if (p <= 0) continue;
      const k = (sy * W + sx) * 4, al = img.data[k + 3] / 255 * p;
      r += img.data[k] * al; g += img.data[k + 1] * al; b += img.data[k + 2] * al; a += al; tot += p;
    }
    const j = y * w + x;
    if (a * 2 < tot) continue;
    out.cheio[j] = 1; out.cor[3 * j] = r / a; out.cor[3 * j + 1] = g / a; out.cor[3 * j + 2] = b / a;
  }
  return out;
}
export async function carregarNematoides(pixels) {
  const base = './assets/sprites/nematoide/';
  // Na ordem dos tipos (sim/nematoide.js): J2, macho e o bacterívoro do E1 (lote 23).
  const [j2, macho, rab] = await Promise.all(['j2', 'macho', 'rabditideo'].map(n => pixels(base + 'nematoide-' + n + '-miolo.png')));
  TX = [metade(j2), metade(macho), metade(rab)];
}

// Corrente de NE + 1 pontos, da cabeça (0) à cauda (NE), espaçados de 2 células, em células da vista.
const px = new Float64Array(NE + 1), py = new Float64Array(NE + 1), qx = new Float64Array(NE + 1), qy = new Float64Array(NE + 1), ang = new Float64Array(NE);
function corrente(n, ox, oy) {
  // Rastro: a cabeça e os pontos guardados, do mais novo ao mais velho, reamostrados a cada 2 células.
  const r = n.rastro;
  let ax = n.fx / 256 - ox, ay = n.fy / 256 - oy, k = 0, s = 0;
  px[0] = ax; py[0] = ay;
  let ux = 0, uy = 0;
  for (let t = 0; t < RASTRO && k < NE; t++) {
    const q = 2 * ((n.rk - t + RASTRO) % RASTRO), bx = r[q] / 256 - ox, by = r[q + 1] / 256 - oy;
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    if (d < 1e-6) continue;
    ux = dx / d; uy = dy / d;
    while (k < NE && s + d >= (k + 1) * 2) { const u = (k + 1) * 2 - s; k++; px[k] = ax + ux * u; py[k] = ay + uy * u; }
    s += d; ax = bx; ay = by;
  }
  if (!ux && !uy) { const a = n.ang * 2 * Math.PI / VOLTA; ux = -Math.cos(a); uy = -Math.sin(a); }
  for (; k < NE; k++) { px[k + 1] = px[k] + ux * 2; py[k + 1] = py[k] + uy * 2; }
  // Onda da cabeça para a cauda (a fase cresce com o nado), perpendicular à corrente.
  const amp = K.AMPLITUDE / 16 * n.vigor / 256, fase = n.fase * 2 * Math.PI / VOLTA;
  for (let i = 0; i <= NE; i++) {
    const a = Math.max(0, i - 1), b = Math.min(NE, i + 1);
    let tx = px[a] - px[b], ty = py[a] - py[b];
    const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    const o = amp * Math.sin(fase - 2 * Math.PI * i / NE);
    qx[i] = px[i] - ty * o; qy[i] = py[i] + tx * o;
  }
  // Enrolado: cada junta vai curvando até 30° (como na janela de teste); a corrente é refeita da
  // cabeça para trás, com elos de 2 células, misturando os ângulos pelo quanto já enrolou.
  const c = n.enrola / 256;
  if (c > 0) {
    const e = c * c * (3 - 2 * c), giro = (n.id & 1 ? 1 : -1) * Math.PI / 6;
    let ant = Math.atan2(qy[1] - qy[0], qx[1] - qx[0]);
    const a0 = ant;
    for (let i = 0; i < NE; i++) {
      let a = Math.atan2(qy[i + 1] - qy[i], qx[i + 1] - qx[i]);
      a += Math.round((ant - a) / (2 * Math.PI)) * 2 * Math.PI;
      ang[i] = a; ant = a;
    }
    for (let i = 0; i < NE; i++) {
      const a = ang[i] + (a0 + i * giro - ang[i]) * e;
      qx[i + 1] = qx[i] + Math.cos(a) * 2; qy[i + 1] = qy[i] + Math.sin(a) * 2;
    }
  }
}

// Pinta os nematoides visíveis na camada de células da vista (código de desenho de partícula: a cor
// vai pronta, sem brilho). Na água, a cor puxa um pouco para a da água.
let cam = new Int8Array(0), camCor = new Uint8Array(0);
export function pintarNematoides(view, lista, tick) {
  if (!TX || !view.tints) return;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  for (const n of lista) {
    const hx = n.fx / 256 - view.x, hy = n.fy / 256 - view.y;
    if (hx < -L || hy < -L || hx > VW + L || hy > VH + L) continue;
    corrente(n, view.x, view.y);
    const T = TX[n.tipo];
    // E1: o rabditídeo vive na lâmina d'água aberta ao céu; com o teto de luz do corpo do colêmbolo a
    // arte não estoura no branco (o J2 e o macho ficam como foram aprovados).
    const codigo = n.tipo === BACTERIVORO ? DRAW.CORPO : DRAW.PART;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i <= NE; i++) { x0 = Math.min(x0, qx[i]); x1 = Math.max(x1, qx[i]); y0 = Math.min(y0, qy[i]); y1 = Math.max(y1, qy[i]); }
    x0 = Math.floor(x0) - 3; y0 = Math.floor(y0) - 3; x1 = Math.ceil(x1) + 3; y1 = Math.ceil(y1) + 3;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (cam.length < bw * bh) { cam = new Int8Array(bw * bh * 2); camCor = new Uint8Array(bw * bh * 6); }
    cam.fill(0, 0, bw * bh);
    // Elos da cauda (e = 0) para a cabeça (e = NE - 1), como na textura.
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const cx = x0 + x + 0.5, cy = y0 + y + 0.5;
      let bd = 1e9, bs = 0, bv = 0;
      for (let e = 0; e < NE; e++) {
        const i = NE - e, ax = qx[i], ay = qy[i], vx = qx[i - 1] - ax, vy = qy[i - 1] - ay, Le = Math.hypot(vx, vy) || 1e-6;
        const ux = vx / Le, uy = vy / Le, dx = cx - ax, dy = cy - ay, u = dx * ux + dy * uy, v = -dx * uy + dy * ux;
        if ((e === 0 && u < 0) || (e === NE - 1 && u > Le)) continue;
        const uc = Math.min(Math.max(u, 0), Le), dist = Math.hypot(u - uc, v);
        if (dist < bd) { bd = dist; bs = (e + uc / Le) * 2; bv = uc === u ? v : Math.sign(v || 1) * dist; }
      }
      if (bd > ALTO) continue;
      const sx = Math.min(T.w - 1, Math.max(0, Math.floor(bs))), sy = Math.floor(ALTO / 2 + bv);
      if (sy < 0 || sy >= ALTO || !T.cheio[sy * T.w + sx]) continue;
      const j = sy * T.w + sx, k = y * bw + x;
      cam[k] = 1; camCor[3 * k] = T.cor[3 * j]; camCor[3 * k + 1] = T.cor[3 * j + 1]; camCor[3 * k + 2] = T.cor[3 * j + 2];
    }
    const pintar = (x, y, c) => {
      const vx = x0 + x, vy = y0 + y;
      if (vx < 0 || vy < 0 || vx >= VW || vy >= VH) return;
      const p = (vy * VW + vx) * 4, agua = data[p] === M.AGUA;
      data[p] = codigo;
      for (let q = 0; q < 3; q++) tints[p + q] = agua ? (c[q] * 4 + AGUA[q]) / 5 : c[q];
      if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
    };
    const cor = [0, 0, 0];
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const k = y * bw + x;
      if (!cam[k]) continue;
      const borda = x === 0 || y === 0 || x === bw - 1 || y === bh - 1 || !cam[k - 1] || !cam[k + 1] || !cam[k - bw] || !cam[k + bw];
      if (borda) pintar(x, y, CONTORNO);
      else { cor[0] = camCor[3 * k]; cor[1] = camCor[3 * k + 1]; cor[2] = camCor[3 * k + 2]; pintar(x, y, cor); }
    }
    // Fixo: o estilete sai da boca e volta.
    if (n.estado === FIXO && ((tick / K.ESTILETE) | 0) & 1) {
      const a = n.ang * 2 * Math.PI / VOLTA;
      pintar(Math.floor(qx[0] + Math.cos(a) * 1.5) - x0, Math.floor(qy[0] + Math.sin(a) * 1.5) - y0, ESTILETE);
    }
  }
}
