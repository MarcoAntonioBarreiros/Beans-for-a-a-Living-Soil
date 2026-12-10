import { M, RAIZ_P1 as R, RAIZ_VIVA as K, CLIMA } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { hash } from '../sim/rng.js';
import { PECAS } from '../sim/raiz-pecas.js';
import { pecaEm, meiaEm, kEm, EIXO, FINA, FAMILIA, CONTORNO, COLO, plantulaEm, dentroSemente, PL } from '../sim/raiz-forma.js';
import { PRIMORDIO, JOVEM, MADURO, ATIVO, INATIVO, MORTO } from '../sim/cargas.js';

// P1 — a pele da raiz (lote 22; docs/raiz-p1.md, seção 3). A simulação diz onde a raiz está (as células
// de raiz e as pontes, com o (s, v) de cada uma: raiz-forma.js); aqui cada célula pega a cor da peça
// -miolo do lote 22 no mesmo ponto (tira jovem, madura ou suberizada pela idade do trecho; a ponta, a
// base em broto, o colo). A máscara (#FFFFFF córtex, #AAAAAA coifa, #606060 cilindro central) é tingida
// pela cor da célula na grade, que guarda o estado (ferida, podridão, morte): a razão entre ela e
// RAIZ_P1.COR. Os nódulos sésseis (abaixo) e as bainhas deles (acima, dobradas ao longo da raiz) entram
// na mesma camada; os furos de 1 px são tapados e o contorno de 1 px é feito no conjunto, uma vez, com
// a cor da peça dona de cada pixel: nenhuma junta tem linha escura. Por cima: os pelos radiculares
// (linhas de 1 px na zona de pelos; ondulam na água, murcham no seco) e as células de borda soltas em
// volta da coifa. Na vista, a raiz é o código DRAW.PELE (cor pronta, conta como sólido para a luz).

let PE = null, NOD = null, BORDA = null, SEM = null;
const NOMES_NOD = ['1-primordio', '2-jovem', '3-maduro', '4-senescente', '5-velho-oco'];
// Cor do contorno por índice: 1 normal, 2 suberizada, 3 colo aéreo, 4 nódulo, 5 semente.
const CONT = [null, CONTORNO.normal, CONTORNO.suberizada, CONTORNO.aereo, [43, 33, 25], [58, 38, 26]];
// Tinta da zona infectada do nódulo: ativo (leg-hemoglobina), inativo (o ácido parou), morto.
const TINTA = { [ATIVO]: [236, 132, 150], [INATIVO]: [132, 176, 96], [MORTO]: [128, 90, 60] };
const MORTA = [56 / R.COR[0], 38 / R.COR[1], 28 / R.COR[2]];
const PELO_COR = [224, 212, 176], PELO_PONTA = [196, 182, 144], PELO_SECO = [150, 128, 96];

export async function carregarRaiz(pixels) {
  const base = './assets/sprites/raiz/';
  PE = {};
  await Promise.all(Object.keys(PECAS).map(async nome => {
    const [cor, mascara] = await Promise.all([pixels(base + nome + '-miolo.png'), pixels(base + nome + '-miolo-mascara.png')]);
    PE[nome] = { w: cor.width, h: cor.height, cor: cor.data, mascara: mascara.data };
  }));
  const json = await fetch(base + 'nodulo-sessil.json').then(r => r.json());
  NOD = {};
  await Promise.all(NOMES_NOD.map(async nome => {
    const e = json.estados[nome], p = base + 'nodulo-sessil-' + nome;
    const [cor, mascara, bcor, bmascara] = await Promise.all([pixels(p + '-miolo.png'), pixels(p + '-mascara.png'), pixels(p + '-bainha-miolo.png'), pixels(p + '-bainha-mascara.png')]);
    NOD[nome] = { w: cor.width, h: cor.height, px: e.pivo[0], py: e.pivo[1], cor: cor.data, mascara: mascara.data, bcor: bcor.data, bmascara: bmascara.data };
  }));
  BORDA = await pixels(base + 'raiz-celula-de-borda.png');
  SEM = texturaSemente(R.SEMENTE);
}

// A semente carioca do ciclo do lote 22 (motor-ciclo/ciclo_motor.js, `semente`: reniforme, bege com rajas
// marrons, o hilo claro no recorte, contorno escuro), redesenhada na resolução da fase: as rajas viram
// faixas onduladas (ruído suave), o volume vem da luz de cima à esquerda (na semente girada) em 4 tons
// pontilhados, e o hilo é a mancha clara alongada logo abaixo do recorte. Coordenadas da semente: u ao
// longo, v através (o hilo em cima).
const BASE_S = [224, 206, 160], CLARO_S = [238, 224, 186], RAJA = [158, 106, 64], RAJA_ESC = [128, 84, 52], HILO_C = [248, 238, 206], HILO_B = [170, 128, 82], HILO_L = [204, 178, 132];
function suave(sem, x, y, esc) {
  const fx = x / esc, fy = y / esc, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const h = (a, b) => hash(sem, a, b, 652) / 4294967296;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * sx, b = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * sx;
  return a + (b - a) * sy;
}
function texturaSemente(S) {
  const A = S.A, B = S.B, w = 2 * A + 1, h = 2 * B + 1, cor = new Uint8Array(w * h * 4);
  // A luz de cima à esquerda no mundo, levada para as coordenadas da semente (girada S.GIRO graus).
  const g = S.GIRO * Math.PI / 180, cs = Math.cos(g), sn = Math.sin(g), Lx = -0.55, Ly = -0.8;
  const Lu = Lx * cs - Ly * sn, Lv = Lx * sn + Ly * cs;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x - A, v = y - B;
    if (!dentroSemente(u, v, A, B)) continue;
    const nu = u / A, nv = v / B, e = nu * nu + nv * nv, nz = Math.sqrt(Math.max(0, 1 - e));
    // Rajas: faixas onduladas em diagonal (como as do ciclo), com borda irregular.
    const q = (u * 0.45 + v * 0.9) / 46 + 1.4 * suave(7, u + 400, v + 400, 70) + 0.35 * suave(9, u, v, 23);
    const f = q - Math.floor(q), raja = f < 0.27 + 0.06 * (hash(11, x, y, 653) % 100) / 100;
    let c = raja ? (f < 0.06 ? RAJA_ESC : RAJA) : (f > 0.62 && f < 0.78 ? CLARO_S : BASE_S);
    // Hilo: a mancha clara alongada logo abaixo do recorte (a cicatriz, com a fenda no meio), com a borda
    // marrom; fica clara (sem a sombra do volume).
    const hu = u / (0.27 * A), hv = (v + 0.70 * B) / (0.075 * B), dh = hu * hu + hv * hv;
    const hilo = dh <= 1;
    if (hilo) c = dh > 0.62 ? HILO_B : Math.abs(hv) < 0.16 && Math.abs(hu) < 0.8 ? HILO_L : HILO_C;
    // Volume: 4 tons (escuro na borda e embaixo à direita), pontilhados.
    const luz = hilo ? 0.9 : 0.62 + 0.30 * nz - 0.20 * (nu * Lu + nv * Lv) - (e > 0.9 ? 0.10 : 0);
    const bay = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16, tom = Math.max(0, Math.min(3, Math.floor(luz * 4 - 1.6 + bay)));
    const k = [0.72, 0.84, 0.95, 1.04][tom], grao = 1 + ((hash(13, x, y, 654) % 9) - 4) / 120;
    const o = (y * w + x) * 4;
    cor[o] = Math.min(255, c[0] * k * grao); cor[o + 1] = Math.min(255, c[1] * k * grao); cor[o + 2] = Math.min(255, c[2] * k * grao); cor[o + 3] = 255;
  }
  return { w, h, A, B, cor };
}

// A plântula (a semente no gancho; raiz-forma.js, plantulaEm) na camada: o gancho com a pele do colo
// (a de baixo do chão no solo, a verde acima dele) na grossura de agora; a semente com a textura dela.
function plantulaNaCamada(rz, w, ox, oy) {
  const g = rz.pl?.g;
  if (!g || !SEM) return;
  const k = g.m / (PECAS[COLO.solo].e - PECAS[COLO.solo].t[0]);
  for (let y = Math.max(g.y0, oy); y <= Math.min(g.y1, oy + LH - 1); y++) for (let x = Math.max(g.x0, ox); x <= Math.min(g.x1, ox + LW - 1); x++) {
    const qual = plantulaEm(g, x, y);
    if (!qual) continue;
    const kk = (y - oy) * LW + (x - ox);
    if (qual === 2) {
      const tx = Math.max(0, Math.min(SEM.w - 1, Math.floor(PL.u + SEM.A))), ty = Math.max(0, Math.min(SEM.h - 1, Math.floor(PL.v + SEM.B)));
      const o = (ty * SEM.w + tx) * 4;
      if (SEM.cor[o + 3]) ponha(kk, SEM.cor[o], SEM.cor[o + 1], SEM.cor[o + 2], 5);
      continue;
    }
    const ceu = rz.ceu(x, y), nome = ceu ? COLO.aereo : COLO.solo, P = PECAS[nome], T = PE[nome];
    const col = ((Math.floor(PL.s) % P.w) + P.w) % P.w;
    if (P.t[col] < 0) continue;
    const row = Math.max(P.t[col], Math.min(P.b[col], P.e + Math.round(PL.v / k))), q = (row * T.w + col) * 4;
    ponha(kk, T.cor[q], T.cor[q + 1], T.cor[q + 2], ceu ? 3 : 1);
  }
}

// Ponto do eixo no comprimento s (fracionário) e o ângulo da tangente ali.
const P3 = [0, 0, 0];
function eixoEm(r, s) {
  const usa = r.px.length > 1, n = usa ? r.px.length : r.eixo.length >> 1;
  const X = k => usa ? r.px[k] : r.eixo[2 * k] + 0.5, Y = k => usa ? r.py[k] : r.eixo[2 * k + 1] + 0.5;
  if (n < 2) { P3[0] = X(0); P3[1] = Y(0); P3[2] = r.ang; return P3; }
  const k = Math.max(0, Math.min(n - 2, Math.floor(s))), f = Math.max(0, Math.min(1, s - k));
  const a = Math.max(0, k - 2), b = Math.min(n - 1, k + 3);
  P3[0] = X(k) + (X(k + 1) - X(k)) * f; P3[1] = Y(k) + (Y(k + 1) - Y(k)) * f;
  P3[2] = Math.atan2(Y(b) - Y(a), X(b) - X(a));
  return P3;
}
// Ponto no mundo a d células do eixo no comprimento s, para o lado `lado` (1: a normal do eixo, sem o
// espelho), com o ângulo da tangente.
const Q3 = [0, 0, 0];
function ponto(r, s, d) {
  const [x, y, a] = eixoEm(r, s);
  Q3[0] = x - Math.sin(a) * d; Q3[1] = y + Math.cos(a) * d; Q3[2] = a;
  return Q3;
}

// Camada da vista (com 1 célula de margem): cor do miolo e o índice da cor do contorno (0: vazio).
let LW = 0, LH = 0, COR = null, IDX = null, TMP = null;
function camada(VW, VH) {
  if (LW !== VW + 2 || LH !== VH + 2) {
    LW = VW + 2; LH = VH + 2;
    COR = new Uint8Array(LW * LH * 3); IDX = new Uint8Array(LW * LH); TMP = new Uint8Array(LW * LH);
  }
  IDX.fill(0);
}
const ponha = (k, r, g, b, idx) => { COR[3 * k] = r; COR[3 * k + 1] = g; COR[3 * k + 2] = b; IDX[k] = idx; };

// Idade (dias) do trecho s do ramo: desde que a ponta passou por ali.
function idade(rz, r, s) {
  const t = r.T[Math.min(r.T.length - 1, Math.max(0, Math.floor(s)))];
  return t === undefined || r.T.length < 2 ? 99 : (rz.agora - t) / CLIMA.DIA;
}
// Ordem de pontilhado 4 × 4 (transição jovem → madura → suberizada sem faixa reta).
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function pintarRaizes(view, sim) {
  const rz = sim.raizes, w = sim.world;
  if (!PE || !rz || !view.tints) return;
  const VW = view.width, VH = view.height, ox = view.x - 1, oy = view.y - 1, W = w.width;
  camada(VW, VH);
  const tick = w.tick;
  // 1. Nódulos (por baixo da raiz).
  const nodulos = sim.cargas?.nodulos ?? [];
  for (const n of nodulos) nodulo(rz, w, n, ox, oy, false);
  // 2. A raiz: cada célula de raiz (ou ponte) na vista.
  for (let ly = 0; ly < LH; ly++) {
    const y = oy + ly;
    if (y < w.top || y >= w.top + w.height) continue;
    for (let lx = 0; lx < LW; lx++) {
      const x = ox + lx;
      if (x < 0 || x >= W) continue;
      const i = w.index(x, y), d = rz.dono[i];
      if (!d) continue;
      const raiz = w.mat[i] === M.RAIZ;
      if (!raiz && !rz.ponte[i]) continue;
      const r = rz.ramos[d - 1];
      if (!r || r.estado === 2) continue;
      const s = rz.bS[i], v = rz.bV[i], t = pecaEm(r, s);
      let nome = t.nome, idx = 1;
      const f = r.forma;
      // Idade da tira: jovem, madura, suberizada (só a principal).
      if (nome === f.tira[0]) {
        const a = idade(rz, r, s), lim = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const [m0, m1] = R.MADURA, [s0, s1] = R.SUBERIZA;
        if (f.sub && a > s0 + (s1 - s0) * lim) { nome = f.sub; idx = 2; }
        else if (a > m0 + (m1 - m0) * lim) nome = f.tira[1];
      } else if (r.colo && s < r.colo.sLinha) idx = 3;
      const P = PECAS[nome], T = PE[nome];
      const col = Math.max(0, Math.min(P.w - 1, t.col));
      if (P.t[col] < 0) continue;
      // A peça na grossura de agora (o eixo nasce fino e engrossa): a linha é v / k.
      const row = Math.max(P.t[col], Math.min(P.b[col], P.e + Math.round(v / kEm(r, s)))), q = (row * T.w + col) * 4;
      let cr = T.cor[q], cg = T.cor[q + 1], cb = T.cor[q + 2];
      // A máscara tinge com o estado da célula (ou do ramo, na ponte).
      if (T.mascara[q + 3] > 127) {
        let fr, fg, fb;
        if (raiz) { fr = w.cr[i] / R.COR[0]; fg = w.cg[i] / R.COR[1]; fb = w.cb[i] / R.COR[2]; }
        else if (r.estado === 1) { const e = Math.min(1, (tick - r.t0) / K.ESCURECE); fr = 1 + (MORTA[0] - 1) * e; fg = 1 + (MORTA[1] - 1) * e; fb = 1 + (MORTA[2] - 1) * e; }
        else fr = fg = fb = 1;
        cr = Math.min(255, cr * fr); cg = Math.min(255, cg * fg); cb = Math.min(255, cb * fb);
      }
      ponha(ly * LW + lx, cr, cg, cb, idx);
    }
  }
  // 2b. A plântula (a semente no gancho), por cima do hipocótilo.
  plantulaNaCamada(rz, w, ox, oy);
  // 3. As bainhas dos nódulos (por cima da raiz, dobradas ao longo dela).
  for (const n of nodulos) nodulo(rz, w, n, ox, oy, true);
  // 4. Furos de 1 px (peça reta encostada em raiz curva): o vazio com 3 ou 4 vizinhos cheios.
  TMP.set(IDX);
  for (let ly = 1; ly < LH - 1; ly++) for (let lx = 1; lx < LW - 1; lx++) {
    const k = ly * LW + lx;
    if (TMP[k]) continue;
    let c = 0, j = -1;
    for (const o of [1, -1, LW, -LW]) if (TMP[k + o]) { c++; j = k + o; }
    if (c >= 3) ponha(k, COR[3 * j], COR[3 * j + 1], COR[3 * j + 2], IDX[j]);
  }
  // 5. Contorno no conjunto e a camada na vista.
  const data = view.pixels, tints = view.tints, extra = view.extra;
  for (let ly = 1; ly < LH - 1; ly++) for (let lx = 1; lx < LW - 1; lx++) {
    const k = ly * LW + lx, idx = IDX[k];
    if (!idx) continue;
    const p = ((ly - 1) * VW + lx - 1) * 4;
    data[p] = DRAW.PELE;
    if (!IDX[k + 1] || !IDX[k - 1] || !IDX[k + LW] || !IDX[k - LW]) { const c = CONT[idx]; tints[p] = c[0]; tints[p + 1] = c[1]; tints[p + 2] = c[2]; }
    else { tints[p] = COR[3 * k]; tints[p + 1] = COR[3 * k + 1]; tints[p + 2] = COR[3 * k + 2]; }
    if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
  }
  // 6. Pelos e células de borda (fora da raiz).
  for (const r of rz.ramos) if (r.novo && r.estado === 0 && !r.saiu && !r.quebrada) pelos(rz, w, r, view, tick);
}

// Um nódulo séssil (bainha = false) ou a bainha dele (bainha = true) na camada.
function nodulo(rz, w, n, ox, oy, bainha) {
  if (n.estagio < 0) return;
  const r = rz.ramos[n.ramo];
  if (!r || r.estado === 2) return;
  const nome = n.estado === MORTO ? (n.estagio === MADURO ? NOMES_NOD[3] : NOMES_NOD[n.estagio]) : NOMES_NOD[n.estagio];
  const S = NOD[nome];
  if (!S) return;
  const s0 = rz.dono[n.i] === n.ramo + 1 ? rz.bS[n.i] : 0, vg = rz.dono[n.i] === n.ramo + 1 ? rz.bV[n.i] : 1;
  // Lado no mundo (1: a normal do eixo) e a meia-largura da raiz ali.
  const lado = (r.espelho ? -vg : vg) >= 0 ? 1 : -1, meia = meiaEm(r, s0, vg) * (r.escala ? 1 / r.escala : 1);
  if (!bainha) {
    // Rígido, de pé pela normal da raiz no ponto do nódulo.
    const [cx, cy, a] = ponto(r, s0, lado * (meia + 0.5));
    const ux = -Math.sin(a) * lado, uy = Math.cos(a) * lado, rx = -uy, ry = ux, Rr = Math.max(S.w, S.h) + 2;
    const tinta = n.estagio === PRIMORDIO && n.estado === ATIVO ? null : TINTA[n.estado];
    for (let y = Math.floor(cy - Rr); y <= Math.ceil(cy + Rr); y++) for (let x = Math.floor(cx - Rr); x <= Math.ceil(cx + Rr); x++) {
      const lx = x - ox, ly = y - oy;
      if (lx < 0 || ly < 0 || lx >= LW || ly >= LH) continue;
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const sx = Math.floor(S.px + 0.5 + dx * rx + dy * ry), sy = Math.floor(S.py + 0.5 - (dx * ux + dy * uy));
      if (sx < 0 || sy < 0 || sx >= S.w || sy >= S.h) continue;
      const q = (sy * S.w + sx) * 4;
      if (S.cor[q + 3] < 128) continue;
      let c0 = S.cor[q], c1 = S.cor[q + 1], c2 = S.cor[q + 2];
      if (tinta && S.mascara[q + 3] >= 128) {
        const l = (c0 * 77 + c1 * 150 + c2 * 29) >> 8;
        c0 = Math.min(255, (tinta[0] * (l + 48)) >> 8); c1 = Math.min(255, (tinta[1] * (l + 48)) >> 8); c2 = Math.min(255, (tinta[2] * (l + 48)) >> 8);
      }
      ponha(ly * LW + lx, c0, c1, c2, 4);
    }
    return;
  }
  // A bainha, dobrada: cada coluna presa à superfície da raiz no ponto s0 + (coluna − pivô), em pé pela
  // normal (numa raiz curva, os dois pés acompanham a curva).
  const i = n.i, tr = w.mat[i] === M.RAIZ ? [w.cr[i] / R.COR[0], w.cg[i] / R.COR[1], w.cb[i] / R.COR[2]] : [1, 1, 1];
  for (let rr = 0; rr < S.h; rr++) for (let c = 0; c < S.w; c++) {
    const q = (rr * S.w + c) * 4;
    if (S.bcor[q + 3] < 128) continue;
    let c0 = S.bcor[q], c1 = S.bcor[q + 1], c2 = S.bcor[q + 2];
    if (S.bmascara[q + 3] >= 128) { c0 = Math.min(255, c0 * tr[0]); c1 = Math.min(255, c1 * tr[1]); c2 = Math.min(255, c2 * tr[2]); }
    for (const [fu, fv] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const u = c + fu - (S.px + 0.5), h = (S.py + 0.5) - (rr + fv);
      const [x, y] = ponto(r, s0 + u, lado * (meia + 0.5 + h));
      const lx = Math.floor(x) - ox, ly = Math.floor(y) - oy;
      if (lx < 0 || ly < 0 || lx >= LW || ly >= LH) continue;
      ponha(ly * LW + lx, c0, c1, c2, 1);
    }
  }
}

// Pelos radiculares da zona de pelos (PELOS[família] células atrás da ponta) e as células de borda.
function pelos(rz, w, r, view, tick) {
  const f = r.forma, fam = FAMILIA[r.tipo], [z0, z1] = R.PELOS[fam], [c0, c1] = R.PELO[fam];
  const L = r.L, Lt = f.Lt, data = view.pixels, tints = view.tints, VW = view.width, VH = view.height;
  const [tx, ty] = eixoEm(r, L);
  if (tx < view.x - 80 || ty < view.y - 80 || tx > view.x + VW + 80 || ty > view.y + VH + 80) return;
  const vivo = !r.parou || (rz.agora - (r.tParou < 0 ? rz.agora : r.tParou)) < R.PELO_VIDA * CLIMA.DIA;
  const put = (x, y, c) => {
    const vx = x - view.x, vy = y - view.y;
    if (vx < 0 || vy < 0 || vx >= VW || vy >= VH) return false;
    const p = (vy * VW + vx) * 4;
    // Na pele da raiz o pelo acaba; sobre outra partícula (bicho, gota) ele passa por trás.
    if (data[p] === DRAW.PELE) return false;
    if (data[p] >= 200) return true;
    const i = w.index(x, y), m = w.mat[i];
    if (m === M.RAIZ || m === M.PEDRA || m === M.QUARTZO || m === M.CALCARIO) return false;
    data[p] = DRAW.PART; tints[p] = c[0]; tints[p + 1] = c[1]; tints[p + 2] = c[2];
    if (view.extra) view.extra[p] = view.extra[p + 1] = view.extra[p + 2] = 0;
    return true;
  };
  if (vivo) {
    const ini = Math.max(r.colo ? r.colo.sPrinc : f.Lb, 4);
    for (let s = Math.max(ini, Math.floor(L - Lt - z1) & ~1); s < L - Lt - z0; s += 2) {
      const atras = (L - Lt) - s;
      for (const lado of [-1, 1]) {
        const h = hash(r.id, s, lado + 3, 649);
        if (h % 7 < 3) continue;
        const r1 = (h % 997) / 997, r2 = ((h >>> 10) % 991) / 991, r3 = ((h >>> 20) % 983) / 983;
        let Lp = (c0 + r1 * (c1 - c0)) * Math.min(1, (atras - z0) / 30);
        const vg = r.espelho ? -lado : lado, meia = meiaEm(r, s, vg);
        const [x0, y0, a] = ponto(r, s, lado * (meia + 1));
        let dir = a + lado * Math.PI / 2 - lado * (0.25 + 0.45 * r2), curva = (r3 - 0.5) * 0.09;
        // Murcha no seco (curta, caída, escura); ondula na água.
        if (r.seco) { Lp *= 0.5; curva += lado * 0.25; }
        const ix = Math.floor(x0), iy = Math.floor(y0);
        if (!r.seco && ix >= 0 && ix < w.width && iy >= w.top && iy < w.top + w.height && w.mat[w.index(ix, iy)] === M.AGUA)
          dir += 0.18 * Math.sin(tick * 0.08 + r1 * 6.28);
        let px = x0, py = y0;
        for (let k = 0; k < Lp; k++) {
          const c = r.seco ? PELO_SECO : k < Lp - 2 ? PELO_COR : PELO_PONTA;
          if (!put(Math.floor(px), Math.floor(py), c) && k > 1) break;
          px += Math.cos(dir); py += Math.sin(dir); dir += curva;
        }
      }
    }
  }
  // Células de borda: soltam da coifa e se afastam devagar (cada uma vive BORDA_VIDA tiques).
  if (r.parou || !BORDA) return;
  const n = R.BORDA_N[fam];
  for (let k = 0; k < n; k++) {
    const h = hash(r.id, k, 0, 650), vida = R.BORDA_VIDA, t = (tick + h % vida) % vida, geracao = Math.floor((tick + h % vida) / vida);
    const g = hash(r.id, k, geracao, 651), lado = g & 1 ? 1 : -1, s = L - 1 - (g >>> 1) % Math.max(2, Lt >> 2);
    const vg = r.espelho ? -lado : lado, meia = meiaEm(r, Math.min(L, s), vg);
    const [x, y, a] = ponto(r, s, lado * (meia + 1 + t * R.BORDA_ANDA));
    for (let sy = 0; sy < BORDA.height; sy++) for (let sx = 0; sx < BORDA.width; sx++) {
      const q = (sy * BORDA.width + sx) * 4;
      if (BORDA.data[q + 3] < 128) continue;
      put(Math.floor(x) + sx - 1, Math.floor(y) + sy - 1, [BORDA.data[q], BORDA.data[q + 1], BORDA.data[q + 2]]);
    }
  }
}
