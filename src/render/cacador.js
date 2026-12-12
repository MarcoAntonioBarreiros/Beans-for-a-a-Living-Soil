import { M, LAGO_VIVO } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { NADANDO, ARRANCADA, GRUDADO, SECANDO, ESTOURANDO, MORTO_C, SOLTO } from '../sim/cacador.js';
import { CACADOR as C } from './cacador-dados.js';

// O nematoide caçador do Lote 28 (aprovado pelo Marco em 11/12/2026), pintado célula a célula na
// camada da vista, como no LEIA do lote (scripts/cacador.js): o miolo de 31 × 5 deformado por uma
// corrente de 10 elos, o contorno de 1 px refeito na tela com os dois tons da cutícula alternando a
// cada célula (anéis; o dente e a ponta hialina da cauda sem contorno), o recheio translúcido
// (alfa 0,87 a 0,93 sobre o fundo), a versão seca no secando. A luz é só do intestino: os pixels dele
// vão acesos (emissão) e cada bicho é uma poça de luz pequena (LUZ_COR, LUZ_FORCA, LUZ_RAIO) que
// respira devagar; a luz não tinge o desenho. Só desenho: nada daqui volta para a simulação.
const K = LAGO_VIVO.CACADOR, TAU = Math.PI * 2, F = C.jogo, S = F.S, N = S.length - 1;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// Fundo do recheio translúcido: a água (a cor de base das prévias do Lote 28) ou o escuro do vão.
const FUNDO_AGUA = [52, 98, 108], FUNDO_AR = [42, 32, 26], TINTA = [77, 143, 153];
function textura(seco) {
  const T = Array.from({ length: F.H }, () => new Array(F.L).fill(null));
  for (const [x, y, c, a, e] of (seco ? F.seco : F.px)) T[y][x] = [hex(c), a, e, c];
  return T;
}
const TX = [textura(false), textura(true)];
const CONT = [C.contorno.map(hex), C.contorno_seco.map(hex)];
const SEM_CONTORNO = (c, sx) => c === '#fff4ea' || c === '#fbeee6' || (c === '#a8968e' && sx < 4) || c === '#c8bcb0';

function cadeia(a0, A, x0, y0) {
  const pts = [[x0, y0]], angs = []; let a = a0;
  for (let i = 0; i < N; i++) { if (i > 0) a += A[i - 1] || 0; angs.push(a); const L = S[i + 1] - S[i], p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L]); }
  return { pts, angs };
}
// A corrente pela cabeça (a ponta do dente em hx, hy, apontando para rumo).
function pelaCabeca(A, rumo, hx, hy) {
  let soma = 0; for (let i = 0; i < N - 1; i++) soma += (A[i] || 0) * (N - 1 - i);
  const a0 = rumo - soma / Math.max(1, N), ch = cadeia(a0, A, 0, 0), h = ch.pts[N];
  return cadeia(a0, A, hx - h[0], hy - h[1]);
}
const onda = (amp, fase, k, cresceCauda) => Array.from({ length: N - 1 }, (_, i) => amp * Math.sin(fase - i * k) * (cresceCauda ? 1.6 - i / (N - 1) : 1));

// As células da corrente (o miolo deformado): Map 'x,y' → [x, y, t, sx]; s0..s1 = trecho do corpo.
function celulas(ch, T, cel, s0 = 0, s1 = 1e9) {
  const xs = ch.pts.map(p => p[0]), ys = ch.pts.map(p => p[1]), m = F.H;
  const cs = ch.angs.map(Math.cos), sn = ch.angs.map(Math.sin);
  for (let y = Math.floor(Math.min(...ys) - m); y <= Math.floor(Math.max(...ys) + m); y++)
    for (let x = Math.floor(Math.min(...xs) - m); x <= Math.floor(Math.max(...xs) + m); x++) {
      const cx = x + .5, cy = y + .5; let bd = 1e9, bs = 0, bv = 0, ok = false;
      for (let i = 0; i < N; i++) {
        const L = S[i + 1] - S[i], dx = cx - ch.pts[i][0], dy = cy - ch.pts[i][1];
        const u = dx * cs[i] + dy * sn[i], v = -dx * sn[i] + dy * cs[i];
        if ((i === 0 && u < 0) || (i === N - 1 && u > L)) continue;
        const uc = Math.min(Math.max(u, 0), L), d = Math.hypot(u - uc, v);
        if (d < bd) { bd = d; bs = S[i] + uc; bv = uc === u ? v : Math.sign(v || 1) * d; ok = true; }
      }
      if (!ok) continue;
      const sx = Math.min(F.L - 1, Math.max(0, Math.floor(bs))), sy = Math.floor(F.eixo + .5 + bv);
      if (sy < 0 || sy >= F.H || sx < s0 || sx >= s1) continue;
      const t = T[sy][sx]; if (t) cel.set(x + ',' + y, [x, y, t, sx]);
    }
  return cel;
}
// Nadando e na arrancada, o corpo vai pelo caminho da cabeça (sim: c.rastro), na água por onde ela
// passou, com a onda (deslocamento de lado, em células) correndo da cabeça para a cauda.
function pelaTrilha(c, amp, fase, k) {
  const P = [[c.fx / 256, c.fy / 256], ...c.rastro.map(([x, y]) => [x / 256, y / 256])];
  const acum = [0];
  for (let j = 1; j < P.length; j++) acum.push(acum[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]));
  const ponto = d => {
    let j = 1;
    while (j < P.length - 1 && acum[j] < d) j++;
    const a = P[j - 1], b = P[j] ?? [a[0] - 1, a[1]], L = (acum[j] ?? 1) - acum[j - 1] || 1, u = (d - acum[j - 1]) / L;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / L, (b[1] - a[1]) / L];
  };
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const d = S[N] - S[i], [x, y, ux, uy] = ponto(d), q = (N - i) / N, o = amp * Math.sin(fase - (N - i) * k) * (.25 + .75 * q);
    pts.push([x - uy * o, y + ux * o]);
  }
  const angs = [];
  for (let i = 0; i < N; i++) angs.push(Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]));
  return { pts, angs };
}
// Grudado, o corpo pende do dente; com o fundo ou a parede no caminho (o colêmbolo afundado), ele
// deita para o lado com menos sólido (só desenho: o rumo da simulação é o pendurado).
function rumoLivre(w, rumo, x, y) {
  let melhor = rumo, menos = Infinity;
  for (const d of [0, .3, -.3, .6, -.6, .9, -.9, 1.2, -1.2, 1.5, -1.5]) {
    const ch = pelaCabeca(new Array(N - 1).fill(0), rumo + d, x, y);
    let n = 0;
    for (const [px, py] of ch.pts) {
      const X = Math.floor(px), Y = Math.floor(py);
      if (X < 0 || X >= w.width || Y < w.top || Y >= w.top + w.height) { n++; continue; }
      const m = w.mat[w.index(X, Y)];
      if (m !== M.AR && m !== M.AGUA && m !== M.GAS) n++;
    }
    if (n < menos) { menos = n; melhor = rumo + d; }
  }
  return melhor;
}
// A forma do bicho no estado (t em segundos desde que entrou nele; tg = tempo de jogo).
export function corpoDoCacador(c, tg, w = null) {
  const x = c.fx / 256, y = c.fy / 256, rumo = c.ang * TAU / 1024, t = c.t / 30, fase = c.fase;
  const seco = c.estado === SECANDO ? 1 : 0, cel = new Map();
  if (c.estado === NADANDO) return { cel: celulas(pelaTrilha(c, 1.1, tg * TAU / 1.2 + fase, .8), TX[0], cel), seco };
  if (c.estado === ARRANCADA) return { cel: celulas(pelaTrilha(c, .25, tg * TAU / .3 + fase, .9), TX[0], cel), seco };
  if (c.estado === GRUDADO) return { cel: celulas(pelaCabeca(onda(.18, tg * TAU / 1.6 + fase, .7, true), w ? rumoLivre(w, rumo, x, y) : rumo, x, y), TX[0], cel), seco };
  // Solto, caindo: se debate no lugar (a onda do nadando, pela cabeça).
  if (c.estado === SOLTO) return { cel: celulas(pelaCabeca(onda(.32, tg * TAU / .6 + fase, .8), rumo, x, y), TX[0], cel), seco };
  // Secando: enrola em C (a queda é a da simulação).
  if (c.estado === SECANDO) return { cel: celulas(pelaCabeca(new Array(N - 1).fill(Math.min(.55, .42 + t * .14) * 10 / N), rumo + t * .8, x, y), TX[1], cel), seco };
  // Estourando: os 3 pedaços (0–35%, 35–70%, 70–100%) se afastam e giram.
  const k = Math.min(1, t), L = F.L, cortes = [0, Math.round(L * .35), Math.round(L * .7), L];
  const ch0 = pelaCabeca(onda(.1, fase, .8), rumo, x, y);
  for (let j = 0; j < 3; j++) {
    const desv = [[-1, .6], [0, -.5], [1, .5]][j], ang = (j - 1) * .5 * k;
    const meio = (cortes[j] + cortes[j + 1]) / 2, sm = S.findIndex(v => v >= meio), p = ch0.pts[Math.max(0, sm)], ca = Math.cos(ang), sa = Math.sin(ang);
    const pts = ch0.pts.map(([px, py]) => { const dx = px - p[0], dy = py - p[1]; return [p[0] + dx * ca - dy * sa + desv[0] * 2 * k, p[1] + dx * sa + dy * ca + (desv[1] * 2 + 2 * k) * k]; });
    celulas({ pts, angs: ch0.angs.map(a => a + ang) }, TX[0], cel, cortes[j], cortes[j + 1]);
  }
  return { cel, seco: 0 };
}

// Pinta os caçadores visíveis; devolve as fontes de luz do intestino ([{cx, cy, f}], em células do mundo).
export function pintarCacadores(view, w, lista, tick, tg) {
  const fontes = [];
  if (!view.tints || !lista?.length) return fontes;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  for (const c of lista) {
    if (c.estado === MORTO_C) continue;
    const hx = c.fx / 256 - view.x, hy = c.fy / 256 - view.y;
    if (hx < -40 || hy < -40 || hx > VW + 40 || hy > VH + 40) continue;
    const { cel, seco } = corpoDoCacador(c, tg, w);
    const pul = .85 + .15 * Math.sin(tg * K.RESPIRA_V + c.id);
    let gx = 0, gy = 0, gn = 0;
    for (const [x, y, t, sx] of cel.values()) {
      const vx = x - view.x, vy = y - view.y;
      if (vx < 0 || vy < 0 || vx >= VW || vy >= VH) continue;
      const p = (vy * VW + vx) * 4, m = data[p];
      if (m !== M.AR && m !== M.AGUA && m !== M.GAS && m < 200) continue;
      const agua = m === M.AGUA;
      const borda = !cel.has((x - 1) + ',' + y) || !cel.has((x + 1) + ',' + y) || !cel.has(x + ',' + (y - 1)) || !cel.has(x + ',' + (y + 1));
      let cor, a = 1, acende = false;
      if (borda && !SEM_CONTORNO(t[3], sx)) cor = CONT[seco][sx & 1];
      else { cor = t[0]; a = t[1]; acende = !!t[2] && !seco; }
      data[p] = DRAW.CORPO;
      const fundo = agua ? FUNDO_AGUA : FUNDO_AR;
      for (let q = 0; q < 3; q++) {
        const v = agua ? cor[q] * .88 + TINTA[q] * .12 : cor[q];
        tints[p + q] = Math.round(fundo[q] * (1 - a) + v * a);
      }
      if (extra) { extra[p] = acende ? Math.round(255 * K.LUZ_FORCA * pul) : 0; extra[p + 1] = extra[p + 2] = 0; }
      if (acende) { gx += x + .5; gy += y + .5; gn++; }
    }
    if (gn) fontes.push({ cx: gx / gn, cy: gy / gn, f: K.LUZ_FORCA * pul, id: c.id });
  }
  return fontes;
}
