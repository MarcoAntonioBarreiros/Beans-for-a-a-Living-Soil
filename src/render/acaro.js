import { M } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { Colembolo } from '../sim/colembolo.js';
import { CHAO, PAREDE, TETO, MORTO, VOO, BOTE, SEGURA, COME, TATEIA, ATORDOADO, FOGE } from '../sim/acaro.js';

// E1 (Parte B) — o ácaro predador (lote 17), pintado célula a célula na camada da vista, como o
// colêmbolo: o idiossoma e o gnatossoma (fechado, ou aberto no bote, segurando e comendo) da arte,
// girados em ângulo reto conforme o apoio (no chão; na parede, o ventre nela; no teto, de cabeça para
// baixo) e espelhados conforme o lado para onde ele vai. Pernas em linhas de 1 px (como as do
// colêmbolo): os pares II a IV andam (passada alternada presa ao odômetro da simulação, o pé procura o
// apoio); o par I, sensorial, vai à frente e para cima como antena e, tateando, bate no chão à frente.
// Morto: de costas, as pernas encolhidas. Só desenho: nada daqui volta para a simulação.
const PERNA = [176, 150, 116], LONGE = [128, 104, 78], AGUA_COR = [77, 143, 153];
// O pivô do corpo fica ALTURA células acima do centro do casco (as pernas aparecem por baixo).
const ALTURA = 3;
const GEO = { caindo: Colembolo.prototype.caindo, bloq: Colembolo.prototype.bloq };
let T = null;

async function json(url) { const r = await fetch(url); if (!r.ok) throw Error('Não encontrei ' + url); return r.json(); }
export async function carregarAcaro(pixels) {
  const base = './assets/sprites/acaro/';
  const [corpo, fechado, aberto, pecas] = await Promise.all([pixels(base + 'acaro-idiossoma.png'),
    pixels(base + 'acaro-gnatossoma-fechado.png'), pixels(base + 'acaro-gnatossoma-aberto.png'), json(base + 'acaro.json')]);
  const id = pecas.pecas.idiossoma, gn = pecas.pecas.gnatossoma, [px, py] = id.pivo;
  // Juntas no referencial do pivô (centro da célula).
  const em = ([x, y]) => [x - px + 0.5, y - py + 0.5];
  T = { corpo, fechado, aberto, piv: id.pivo, gjunta: id.juntas.gnatossoma, gpiv: gn.estados.fechado.pivo,
    quadris: ['perna_II', 'perna_III', 'perna_IV'].map(k => em(id.juntas[k])), sensor: em(id.juntas.perna_I),
    palpo: em([id.juntas.gnatossoma[0] + gn.juntas.palpo[0] - gn.estados.fechado.pivo[0], id.juntas.gnatossoma[1] + gn.juntas.palpo[1] - gn.estados.fechado.pivo[1]]),
    seg: pecas.pernas.segmentos_px, palpos: pecas.palpos.segmentos_px };
}

const estados = new WeakMap();
export function pintarAcaros(view, acaros, w, tick) {
  if (!T || !view.tints || !acaros) return;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  const ox = view.x, oy = view.y;
  const pintar = (X, Y, cor) => {
    const x = Math.floor(X) - ox, y = Math.floor(Y) - oy;
    if (x < 0 || y < 0 || x >= VW || y >= VH) return;
    const p = (y * VW + x) * 4, m = data[p];
    if (m !== M.AR && m !== M.AGUA && m !== M.GAS && m < 200) return;
    const agua = m === M.AGUA;
    data[p] = DRAW.CORPO;
    for (let q = 0; q < 3; q++) tints[p + q] = agua ? (cor[q] * 4 + AGUA_COR[q]) / 5 : cor[q];
    if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
  };
  for (const a of acaros.lista) {
    const cx = a.x >> 8, cy = a.y >> 8;
    if (cx < ox - 30 || cy < oy - 30 || cx > ox + VW + 30 || cy > oy + VH + 30) continue;
    let st = estados.get(a);
    if (!st) { st = { odo: a.odo, anda: 0 }; estados.set(a, st); }
    if (a.odo !== st.odo) { st.anda = 6; st.odo = a.odo; } else if (st.anda > 0) st.anda--;
    um(a, st, w, tick, pintar);
  }
}

function um(a, st, w, tick, pintar) {
  const cx = a.x >> 8, cy = a.y >> 8, morto = a.estado === MORTO;
  // Referencial: F (frente) e D (ventre), unitários e em ângulo reto.
  let F, D;
  if (morto) { F = [a.lado, 0]; D = [0, -1]; }
  else if (a.estado !== VOO && a.apoio === PAREDE) { D = [a.parede, 0]; F = [0, a.vert || -1]; }
  else if (a.estado !== VOO && a.apoio === TETO) { D = [0, -1]; F = [a.lado, 0]; }
  else { D = [0, 1]; F = [a.lado, 0]; }
  // Pivô: ALTURA acima do centro, do lado de fora do apoio; morto, de costas no chão.
  const px = morto ? cx : cx - ALTURA * D[0], py = morto ? cy - 1 : cy - ALTURA * D[1];
  const mapa = (u, v) => [px + 0.5 + u * F[0] + v * D[0], py + 0.5 + u * F[1] + v * D[1]];
  const bloq = (X, Y) => GEO.bloq(w, Math.floor(X), Math.floor(Y));
  const linha = (pts, cor) => {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      let xa = Math.floor(pts[i]), ya = Math.floor(pts[i + 1]);
      const xb = Math.floor(pts[i + 2]), yb = Math.floor(pts[i + 3]);
      const dx = Math.abs(xb - xa), dy = -Math.abs(yb - ya), sx = xa < xb ? 1 : -1, sy = ya < yb ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        if (GEO.bloq(w, xa, ya)) return;
        pintar(xa, ya, cor);
        if (xa === xb && ya === yb) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; xa += sx; }
        if (e2 <= dx) { err += dx; ya += sy; }
      }
    }
  };
  const membros = morto ? encolhidas(mapa) : pernas(a, st, tick, mapa, bloq);
  for (const m of membros) if (m.longe) linha(m.pts, LONGE);
  // Corpo e gnatossoma (pixel a pixel, no referencial).
  const sprite = (img, ou, ov) => {
    const d = img.data;
    for (let sy = 0; sy < img.height; sy++) for (let sx = 0; sx < img.width; sx++) {
      const k = (sy * img.width + sx) * 4;
      if (d[k + 3] < 128) continue;
      const [X, Y] = mapa(sx + ou, sy + ov);
      pintar(X, Y, [d[k], d[k + 1], d[k + 2]]);
    }
  };
  const [ipx, ipy] = T.piv;
  sprite(T.corpo, -ipx, -ipy);
  const aberto = a.estado === BOTE || a.estado === SEGURA || (a.estado === COME && ((tick >> 2) & 1));
  sprite(aberto ? T.aberto : T.fechado, T.gjunta[0] - T.gpiv[0] - ipx, T.gjunta[1] - T.gpiv[1] - ipy);
  for (const m of membros) if (!m.longe) linha(m.pts, PERNA);
}

// Pernas II a IV (perto e longe) e o par I, no referencial (u para a frente, v para o ventre).
function pernas(a, st, tick, mapa, bloq) {
  const out = [], [l1, l2, l3] = T.seg, L1 = l1 + 0.5, L2 = l2 + l3 - 0.5;
  const anda = st.anda > 0, voo = a.estado === VOO, tonto = a.estado === ATORDOADO;
  const passo = 3, fase = a.odo / passo;
  // Pé em repouso de cada par (II, III, IV): à frente, no meio e atrás.
  const pe = [5.5, 1, -4.5];
  for (const longe of [true, false]) for (let k = 0; k < 3; k++) {
    const [hu, hv] = T.quadris[k];
    const u0 = hu + (longe ? 0.8 : 0), v0 = hv + (longe ? -0.6 : 0);
    const grupo = (k === 1) !== longe ? 1 : 0;
    let p = (fase + grupo) % 2; if (p < 0) p += 2;
    let tu = pe[k] + (longe ? 1 : 0), tv;
    if (voo) { tu += k === 0 ? 1.5 : -1.5; tv = 6; }
    else {
      let ergue = 0;
      if (anda) { const off = p < 1 ? passo / 2 - p * passo : -passo / 2 + (p - 1) * passo; tu += off; ergue = p < 1 ? Math.sin(p * Math.PI) * 1.4 : 0; }
      if (tonto) { tu += ((tick * 13 + k * 7) % 5) - 2; ergue = (tick + k) & 1; }
      // O pé desce até o apoio (até 9 células), na direção do ventre.
      tv = 7;
      for (let v = 2; v <= 9; v++) { const [X, Y] = mapa(tu, v); if (bloq(X, Y)) { tv = v - 0.5; break; } }
      tv -= ergue;
    }
    // Dois ossos: o joelho sobe para o dorso, para a frente no par II e para trás nos III e IV.
    let du = tu - u0, dv = tv - v0, d = Math.hypot(du, dv) || 1e-6;
    const L = L1 + L2 - 0.2;
    if (d > L) { tu = u0 + du * L / d; tv = v0 + dv * L / d; du = tu - u0; dv = tv - v0; d = L; }
    const aa = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - aa * aa));
    let qu = -dv / d, qv = du / d;
    const sk = k === 0 ? 1 : -1;
    if (qu * sk - qv * 0.6 < 0) { qu = -qu; qv = -qv; }
    const ku = u0 + du / d * aa + qu * h, kv = v0 + dv / d * aa + qv * h;
    out.push({ longe, pts: [...mapa(u0, v0), ...mapa(ku, kv), ...mapa(tu, tv)] });
  }
  // Par I: antena. Andando, balança com o passo; tateando, bate à frente e embaixo; no bote, reto.
  const [su, sv] = T.sensor;
  for (const longe of [true, false]) {
    let ang = -35;
    if (a.estado === TATEIA) ang = -10 + Math.sin((tick + (longe ? 3 : 0)) * 0.9) * 32;
    else if (a.estado === BOTE || a.estado === SEGURA) ang = -6;
    else if (a.estado === FOGE) ang = -50;
    else if (anda) ang += Math.sin(fase * Math.PI + (longe ? 1 : 0)) * 8;
    else ang += Math.sin(tick / 21 + (longe ? 1.3 : 0)) * 6;
    if (longe) ang -= 7;
    let u = su + (longe ? -0.6 : 0), v = sv + (longe ? -0.5 : 0), an = ang * Math.PI / 180;
    const pts = [...mapa(u, v)];
    for (const l of T.seg) { u += Math.cos(an) * l; v += Math.sin(an) * l; pts.push(...mapa(u, v)); an += 0.18; }
    out.push({ longe, pts });
  }
  // Palpos: curtos, à frente e para baixo, junto às quelíceras.
  const [pu, pv] = T.palpo, [a1, a2] = T.palpos;
  out.push({ longe: false, pts: [...mapa(pu, pv), ...mapa(pu + a1 * 0.8, pv + a1 * 0.6), ...mapa(pu + a1 * 0.8 + a2, pv + a1 * 0.6 + a2 * 0.3)] });
  return out;
}
// Morto, de costas: as pernas encolhidas para cima (para o "ventre", que agora está para cima).
function encolhidas(mapa) {
  const out = [];
  for (const longe of [true, false]) {
    for (const [hu, hv] of [...T.quadris, T.sensor]) {
      const u = hu + (longe ? 0.8 : 0), v = hv;
      out.push({ longe, pts: [...mapa(u, v), ...mapa(u + 1, v + 2.5), ...mapa(u - 0.5, v + 3.5)] });
    }
  }
  return out;
}
