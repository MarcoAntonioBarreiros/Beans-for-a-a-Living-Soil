import { M, COLEMBOLO as K } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { CHAO, PAREDE, AR, AGUA, MORTO, TETO, VOLTA } from '../sim/colembolo.js';

// O colêmbolo V6 (aprovado pelo Marco em 10/12/2026 no laboratório Deep_Roots_Colembolo_V6b):
// poduromorfo rechonchudo, de rosto, com um par de cerdas no alto de cada gomo, patinhas curtas e
// fúrcula curta que só aparece no salto. Pintado célula a célula na camada da vista, como os
// nematoides. Só desenho: nada daqui volta para a simulação (o casco continua o disco de raio 4).
//
// O corpo é um gabarito (máscara de 26 × 16, cabeça à direita) levado a uma corrente de 7 vértices por
// mapeamento inverso: cada célula da tela procura o trecho mais próximo e busca o gabarito em (s ao
// longo, d perpendicular). A metade da frente segue a direção do modo (chão, parede, teto); a de
// trás segue o rastro do caminho do casco, de modo que o corpo dobra na quina (a cabeça entra
// primeiro) em vez de girar rígido. O sombreamento é feito na tela (a luz vem sempre de cima), o
// contorno de 1 px é refeito em volta de tudo, e o rosto é carimbado reto (o olho não deforma).
// Em passagem baixa ele deita com a barriga no chão, como no repouso, e só então achata o que falta.
// As medidas do E1 continuam no corpo: intestino (energia), brilho, fosco, rugas e murchar
// (hidratação), marcas e piscar (integridade), poeirinha das colônias grudadas, borda prateada do
// plastrão debaixo d'água.
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// Paleta Axolote (a escolhida: a vegetação quase não tem esse tom, e os sinais de estado, prateados
// e azulados, aparecem em cima dela).
const COR = {
  OUT: hex('#5b2d47'), SH: hex('#d889a2'), BASE: hex('#f4b4be'), HI: hex('#fcd3d3'), LIGHT: hex('#fff1ec'),
  SEAM: hex('#c9788f'), TIP: hex('#ff4f7b'), TIP2: hex('#ff8fa6'), EYE: hex('#2b1830'), WHITE: [255, 255, 255],
  BLUSH: hex('#ff7f98'), MOUTH: hex('#7a3350'),
};
const PRATA = [214, 232, 240], AGUA_COR = [77, 143, 153], ONDA = [128, 190, 198], ONDA_CLARA = [196, 232, 236];
const RAD = Math.PI / 180;

// ---------- Gabarito ----------
// Gomos: [x0, x1, topo no meio, linha de baixo]; a cabeça é um círculo unido ao último gomo.
const GW = 4, HX0 = GW * 4, TW = HX0 + 10, TH = 16, AXIS = 8;
const GOMOS = [[0, GW - 1, 5.5, 13], [GW, 2 * GW - 1, 4.6, 13], [2 * GW, 3 * GW - 1, 4.0, 13], [3 * GW, 4 * GW - 1, 3.7, 13]];
const HEAD = { x: HX0 + 3.3, y: 8.1, r: 6.5 };
const TOP = new Int8Array(TW), BOT = new Int8Array(TW), TPL = new Uint8Array(TW * TH);
for (let x = 0; x < TW; x++) {
  let top = 99, bot = -1;
  const g = GOMOS.find(g => x >= g[0] && x <= g[1]);
  if (g) { const cx = (g[0] + g[1] + 1) / 2, k = (x + 0.5 - cx) / (GW / 2); top = Math.round(g[2] + 0.85 * k * k); bot = g[3]; }
  const dx = x + 0.5 - HEAD.x;
  if (x >= HX0 - 4 && Math.abs(dx) < HEAD.r) {
    const h = Math.sqrt(HEAD.r * HEAD.r - dx * dx);
    if (h > 1.6) { top = Math.min(top, Math.round(HEAD.y - h)); bot = Math.max(bot, Math.round(HEAD.y + h) - 1); }
  }
  TOP[x] = top; BOT[x] = bot;
}
TOP[0] += 3; BOT[0] -= 3; TOP[1] += 1; BOT[1] -= 1;
for (let x = 0; x < TW; x++) for (let y = TOP[x]; y <= BOT[x]; y++) TPL[y * TW + x] = 1;
// Corrente: vértices em s (juntas entre os gomos; a cabeça em dois trechos). O centro do casco fica em SC.
const VS = [0, 4, 8, 12, 16, 21, 26], NV = VS.length, SC = 13, MEIO = 3;
// Quadris (da perna de trás para a da frente), bases das antenas (a de perto, a de longe), cerdas
// (comprimento da maior de cada gomo, da cauda à cabeça, e o par [ângulo para trás, fração]).
const QUADRIL = [HX0 * 0.40, HX0 * 0.72, HX0 + 1.4], QUADRIL_D = 12.2 - AXIS, PERNA_MAX = 5.2, PASSADA = 5;
const ANTENA = [[HX0 + 7.6, 3.6 - AXIS], [HX0 + 5.6, 2.6 - AXIS]], ARTICULOS = [2.7, 2.1];
const CERDA_L = [2.3, 3.1, 4.0, 5.0], CERDA_PAR = [[0.78, 0.70], [0.10, 1]];
// Altura da barriga sobre o apoio: de pé (as patinhas aparecem) e deitado; do eixo à barriga.
const BARRIGA = [2.3, 0.5], VENTRE = 6;

export const contatoColembolo = { x: 0, y: 0, face: 1, pontos: [] };
export async function carregarColembolo() { /* o corpo é desenhado por código: não há imagem a carregar */ }

// ---------- Medidas no corpo (E1, B2), no gabarito, antes da deformação ----------
// - energia: o intestino aparece pelo corpo (linhas TRIPA_Y, de TRIPA_X0, atrás, a TRIPA_X1), cheio
//   até a fração energia/VIDA_MAX, cada trecho com a cor do bolo que está ali (o mais antigo atrás);
// - hidratação: hidratado, o fio de luz no dorso e o brilho na testa; abaixo de FOSCO, perde o brilho
//   e a cor puxa para um bege acinzentado; abaixo de MURCHA[0], [1] e [2], o corpo murcha (o dorso
//   desce: MURCHA_KV) e a cutícula enruga (RUGAS: sulcos a mais entre os gomos);
// - integridade: uma marca escura a cada 1/MARCAS.length perdido; pisca vermelho no dano;
// - poeirinha: cada célula de colônia grudada é 1 pixel na cor dela, num lugar fixo do corpo ou
//   das patas e antenas (o lugar sai do id do pontinho).
const TRIPA_Y = [9, 10], TRIPA_X0 = 3, TRIPA_X1 = 15, ESCURO = [122, 51, 80], FOSCO = 0.6, MURCHA = [0.6, 0.35, 0.15];
const MURCHA_KV = [1, 0.9, 0.8, 0.7], RUGAS = [[], [6, 10], [2, 6, 10, 14], [2, 6, 10, 14, 17.5]];
const BACO = [176, 166, 146], PISCA = [235, 72, 56];
const MARCAS = [[[9, 5], [10, 6], [11, 7]], [[5, 6], [4, 7], [3, 8]], [[17, 3], [18, 4], [19, 5]], [[13, 6], [14, 7], [13, 8]], [[7, 11], [6, 12], [5, 11]], [[11, 11], [12, 12], [13, 11]]];
const alb = new Uint8Array(TW * TH * 3), fixo = new Uint8Array(TW * TH);
const mistura = (q, cor, f) => { for (let k = 0; k < 3; k++) alb[3 * q + k] = Math.round(alb[3 * q + k] * (1 - f) + cor[k] * f); };
const tripaCor = c => [c[0] * 0.75 + ESCURO[0] * 0.25, c[1] * 0.75 + ESCURO[1] * 0.25, c[2] * 0.75 + ESCURO[2] * 0.25];
// Lugares da poeirinha: as células do gabarito fora do rosto e os pixels das patas e das antenas.
const LUGARES = [];
for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) if (TPL[y * TW + x] && !(x >= HX0 + 1 && y >= 6)) LUGARES.push([0, x, y]);
for (let k = 0; k < 6; k++) for (let t = 1; t <= 4; t++) LUGARES.push([1, k, t]);
for (let j = 0; j < 2; j++) for (let t = 1; t <= 4; t++) LUGARES.push([1, 6 + j, t]);
let ocupado = new Uint8Array(LUGARES.length);
const poeiraMembros = [];
function poeira(col) {
  poeiraMembros.length = 0;
  const pontos = col.pontos ?? [], N = LUGARES.length;
  if (!pontos.length) return;
  ocupado.fill(0);
  for (const p of pontos) {
    const h = Math.imul(p.id + 1, 2654435761) >>> 0;
    let s = h % N;
    for (let n = 0; n < N && ocupado[s]; n++) s = (s + 1) % N;
    if (ocupado[s]) break;
    ocupado[s] = 1;
    // A cor da colônia; as claras um pouco mais escuras, para aparecer no corpo claro; e um tom de
    // variação (de 86% a 114%).
    const c = p.cor, claro = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 190, v = (claro ? 0.74 : 1) * (0.86 + ((h >>> 16) % 29) / 100);
    const cor = [Math.min(255, Math.round(c[0] * v)), Math.min(255, Math.round(c[1] * v)), Math.min(255, Math.round(c[2] * v))];
    const [tipo, a, b] = LUGARES[s];
    if (tipo === 0) { const q = b * TW + a; mistura(q, cor, 1); fixo[q] = 1; } else poeiraMembros.push({ m: a, t: b, cor });
  }
}
function medidas(col, tick, morto) {
  const MAX = K.VIDA_MAX, h = col.hid / MAX, g = col.integ / MAX;
  for (let q = 0; q < TW * TH; q++) { alb[3 * q] = COR.BASE[0]; alb[3 * q + 1] = COR.BASE[1]; alb[3 * q + 2] = COR.BASE[2]; fixo[q] = 0; }
  const corpo = (x, y) => x >= 0 && y >= 0 && x < TW && y < TH && TPL[y * TW + x];
  const fosco = morto ? 0.45 : h < FOSCO ? Math.min(1, (FOSCO - h) / FOSCO) * 0.55 : 0;
  if (fosco) for (let q = 0; q < TW * TH; q++) if (TPL[q]) mistura(q, BACO, fosco);
  const seco = h < MURCHA[2] ? 3 : h < MURCHA[1] ? 2 : h < MURCHA[0] ? 1 : 0;
  // Energia: o intestino.
  const n = TRIPA_X1 - TRIPA_X0 + 1, cheio = col.energia / MAX, bolo = col.bolo ?? [];
  for (let j = 0; j < n; j++) {
    const meio = (j + 0.5) / n;
    let cor = null;
    if (meio < cheio) {
      let soma = 0;
      for (const b of bolo) { soma += b[3]; if (soma / MAX >= meio) { cor = tripaCor(b); break; } }
      if (!cor && bolo.length) cor = tripaCor(bolo[bolo.length - 1]);
    }
    for (const y of TRIPA_Y) {
      const x = TRIPA_X0 + j;
      if (!corpo(x, y)) continue;
      if (cor) mistura(y * TW + x, cor, y === TRIPA_Y[0] ? 0.45 : 0.6); else mistura(y * TW + x, ESCURO, 0.08);
    }
  }
  // Integridade: marcas e o piscar.
  const marcas = Math.min(MARCAS.length, Math.floor((1 - g) * MARCAS.length + 0.05));
  for (let m = 0; m < marcas; m++) MARCAS[m].forEach(([x, y], k) => { if (corpo(x, y)) mistura(y * TW + x, k < 2 ? COR.MOUTH : COR.SEAM, 0.9); });
  if (!morto && col.ferido > 0 && (tick >> 1) & 1) for (let q = 0; q < TW * TH; q++) if (TPL[q]) mistura(q, PISCA, 0.55);
  poeira(col);
  return { seco, brilho: !morto && h >= FOSCO };
}

// ---------- Pose ----------
// Vértices da corrente (em células do mundo), direção da cabeça (F), lado do ventre (N) e o quanto o
// corpo está achatado (kv) e deitado.
const vx = new Float64Array(NV), vy = new Float64Array(NV);
const pose = { fx: 1, fy: 0, nx: 0, ny: 1, c: 1, kv: 1, deita: 0 };
const estados = new WeakMap();
const novoEstado = () => ({ ang: null, c: 0, rec: 0, trilha: null, deita: 0, kv: 1, cerdas: [0, 1, 2, 3].map(() => ({ a: 0, v: 0 })), px: null, py: 0, t: 0, parou: 0, sx: 0, sy: 0 });
const bloqueado = (col, w, x, y, agua) => col.bloq(w, x, y) || (agua && col.aguaEm(w, x, y));
const limita = (v, a, b) => Math.max(a, Math.min(b, v));
// Distância (passos de 1 célula) de (x, y) na direção (dx, dy) até a primeira célula bloqueada.
function sonda(col, w, x, y, dx, dy, max, agua) {
  for (let t = 0; t <= max; t++) if (bloqueado(col, w, Math.floor(x + dx * t), Math.floor(y + dy * t), agua)) return t;
  return -1;
}
// Ponto do guia a `a` células do centro do casco: para a frente, reto na direção F; para trás, pelo
// rastro do casco (depois dele, reto). Devolve [x, y, tx, ty] (t: tangente, para o lado da cabeça).
const guia = [0, 0, 0, 0];
function noGuia(cx, cy, fx, fy, trilha, a) {
  if (a >= 0 || !trilha) { guia[0] = cx + fx * a; guia[1] = cy + fy * a; guia[2] = fx; guia[3] = fy; return; }
  let falta = -a, x = cx, y = cy, tx = fx, ty = fy;
  for (const p of trilha) {
    const dx = x - p[0], dy = y - p[1], d = Math.hypot(dx, dy);
    if (d < 1e-6) continue;
    tx = dx / d; ty = dy / d;
    if (d >= falta) { guia[0] = x - tx * falta; guia[1] = y - ty * falta; guia[2] = tx; guia[3] = ty; return; }
    falta -= d; x = p[0]; y = p[1];
  }
  guia[0] = x - tx * falta; guia[1] = y - ty * falta; guia[2] = tx; guia[3] = ty;
}
function montar(col, w, st, seco, tick) {
  const cx = col.x / 256, cy = col.y / 256, R = K.RAIO;
  let F, c, apoio = true, agua = false;
  if (col.modo === PAREDE) { const v = col.vert || -1, L = col.lado; F = [0, v]; c = -L * v; }
  // Embaixo do teto: de cabeça para baixo, o ventre para o teto.
  else if (col.modo === TETO) { F = [col.face, 0]; c = -col.face; }
  // Boiando (A2): reto, de lado, a linha d'água no meio do corpo.
  else if (col.modo === AGUA && !col.submerso) { F = [col.face, 0]; c = col.face; apoio = false; }
  else if (col.modo === AR || (col.modo === AGUA && col.submerso)) {
    const a = col.modo === AR ? col.ang * 2 * Math.PI / VOLTA : (col.face > 0 ? 0 : Math.PI);
    F = [Math.cos(a), Math.sin(a)]; c = col.modo === AR ? (col.espelho ? -1 : 1) : (col.face > 0 ? 1 : -1); apoio = false;
  } else { F = [col.face, 0]; c = col.face; agua = col.modo === AGUA; }
  // Ângulo da frente, suavizado no desenho (a cabeça vira para a direção nova em vez de saltar).
  const alvo = Math.atan2(F[1], F[0]);
  if (st.ang === null || !apoio && col.modo === AR) st.ang = alvo;
  else {
    let d = alvo - st.ang; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    st.ang += limita(d, -0.45, 0.45);
  }
  // Virou de costas (o ventre trocou de lado), saiu do apoio ou foi levado para longe: o rastro recomeça.
  if (st.c !== c) { st.c = c; st.ang = alvo; st.trilha = null; }
  const u = st.trilha?.[0], longe = u ? Math.hypot(cx - u[0], cy - u[1]) : 0;
  if (!apoio) st.trilha = null;
  else if (!u || longe > 8) st.trilha = [[cx, cy]];
  else if (longe >= 1) { st.trilha.unshift([cx, cy]); if (st.trilha.length > 48) st.trilha.length = 48; }
  const fx = Math.cos(st.ang), fy = Math.sin(st.ang), nx = -c * fy, ny = c * fx;
  pose.fx = fx; pose.fy = fy; pose.nx = nx; pose.ny = ny; pose.c = c;
  // Repouso (só desenho): parado no chão há REPOUSO tiques, deita e fecha os olhos, contente.
  const quieto = col.modo === CHAO && !col.entrada.mx && !col.entrada.my && !col.entrada.aspira && !(col.ferido > 0);
  if (!quieto || st.px !== cx || st.py !== cy) st.parou = tick;
  pose.repouso = quieto && tick - st.parou > REPOUSO;
  // Espaço entre o apoio e o teto, em volta do corpo: com pouco, deita; com menos ainda, achata.
  let espaco = 99;
  const kvSeco = MURCHA_KV[seco];
  if (apoio) for (const a of [-6, 0, 6, 11]) {
    noGuia(cx, cy, fx, fy, st.trilha, a - st.rec);
    const lx = -c * guia[3], ly = c * guia[2];
    const s = sonda(col, w, guia[0], guia[1], lx, ly, 10, agua), t = sonda(col, w, guia[0], guia[1], -lx, -ly, 16, false);
    if (s >= 0 && t >= 0) espaco = Math.min(espaco, s + t - 1);
  }
  const alto = BARRIGA[0] + 13 * kvSeco + 1, baixo = BARRIGA[1] + 13 * kvSeco;
  const deitaAlvo = !apoio ? 0 : pose.repouso ? 1 : limita((alto - espaco) / 1.5, 0, 1);
  const kvAlvo = apoio && espaco < baixo ? limita((espaco - BARRIGA[1]) / (13 * kvSeco), 0.6, 1) : 1;
  st.deita += limita(deitaAlvo - st.deita, -0.12, 0.12);
  st.kv += limita(kvAlvo - st.kv, -0.06, 0.06);
  const kv = st.kv * kvSeco, deita = st.deita;
  pose.kv = kv; pose.deita = deita;
  if (!apoio) {
    // No ar e debaixo d'água: reto, girando em volta do centro do casco.
    st.rec = 0;
    let oy = cy;
    pose.linha = null;
    if (col.modo === AGUA && !col.submerso) {
      // O eixo do corpo na linha d'água (o topo da primeira célula d'água embaixo do centro), com o
      // balanço da onda (só desenho).
      let ys = null;
      for (let y = col.cy - K.RAIO - 3; y <= col.cy + K.RAIO + 3 && ys === null; y++) if (col.aguaEm(w, col.cx, y)) ys = y;
      if (ys !== null) { pose.linha = ys; oy = ys + Math.sin(tick * 0.11) * 0.45; }
    }
    for (let i = 0; i < NV; i++) { vx[i] = cx + fx * (VS[i] - SC); vy[i] = oy + fy * (VS[i] - SC); }
    return;
  }
  // Encostado: a cabeça não entra no sólido; o corpo recua pelo próprio caminho.
  const ALT = BARRIGA[0] + (BARRIGA[1] - BARRIGA[0]) * deita + VENTRE * kv, nominal = R + 0.5 - ALT;
  let rec = 0;
  const fr = sonda(col, w, cx + nx * nominal, cy + ny * nominal, fx, fy, SC + 2, agua);
  if (fr >= 0 && fr < SC + 1) rec = Math.min(10, SC + 1 - fr);
  if (st.trilha.length < 2) {
    const tr = sonda(col, w, cx + nx * nominal, cy + ny * nominal, -fx, -fy, SC + 2, agua);
    if (tr >= 0 && tr < SC + 1) rec -= Math.min(8, SC + 1 - tr);
  }
  st.rec += limita(rec - st.rec, -2, 2);
  // Cada vértice no guia, à altura ALT sobre o apoio que há embaixo dele (o relevo).
  for (let i = 0; i < NV; i++) {
    noGuia(cx, cy, fx, fy, st.trilha, VS[i] - SC - st.rec);
    const gx = guia[0], gy = guia[1], lx = -c * guia[3], ly = c * guia[2];
    const t = sonda(col, w, gx - lx * 3, gy - ly * 3, lx, ly, 12, agua);
    // (a sonda devolve a célula bloqueada; a superfície do apoio fica meia célula antes do centro dela)
    const b = t >= 0 ? limita(t - 3.5 - ALT, nominal - 3, nominal + 3) : nominal;
    vx[i] = gx + lx * b; vy[i] = gy + ly * b;
  }
  // Arredonda as dobras e devolve a cada trecho o seu comprimento, do meio para as pontas.
  for (let n = 0; n < 2; n++) {
    let ax = vx[0], ay = vy[0];
    for (let i = 1; i < NV - 1; i++) {
      const x = 0.25 * ax + 0.5 * vx[i] + 0.25 * vx[i + 1], y = 0.25 * ay + 0.5 * vy[i] + 0.25 * vy[i + 1];
      ax = vx[i]; ay = vy[i]; vx[i] = x; vy[i] = y;
    }
  }
  const estica = (de, para) => {
    const dx = vx[para] - vx[de], dy = vy[para] - vy[de], d = Math.hypot(dx, dy) || 1e-6, L = Math.abs(VS[para] - VS[de]);
    vx[para] = vx[de] + dx / d * L; vy[para] = vy[de] + dy / d * L;
  };
  for (let k = MEIO; k < NV - 1; k++) estica(k, k + 1);
  for (let k = MEIO; k > 0; k--) estica(k, k - 1);
}
const REPOUSO = 180;

// Ponto do gabarito (s, d: d a partir do eixo, positivo para o ventre) → mundo, pelos vértices da
// corrente. Devolve [x, y, ex, ey] (e: a direção da cabeça naquele trecho).
function ponto(s, d) {
  let k = 0;
  while (k < NV - 2 && s > VS[k + 1]) k++;
  const L = VS[k + 1] - VS[k], u = (s - VS[k]) / L;
  const ex = vx[k + 1] - vx[k], ey = vy[k + 1] - vy[k], n = Math.hypot(ex, ey) || 1, c = pose.c, D = d * pose.kv;
  return [vx[k] + ex * u + (-ey / n) * D * c, vy[k] + ey * u + (ex / n) * D * c, ex / n, ey / n];
}

// ---------- Tela ----------
// Caixa de trabalho: tipo de cada célula (0 nada, 1 corpo, 2 outra parte, 3 contorno, 4 borda do
// plastrão), a cor e, no corpo, a célula do gabarito e a faixa de luz.
// MARGEM: o que passa da corrente (meio corpo, as cerdas, as antenas, a fúrcula e o contorno).
const MARGEM = 13;
let bx0 = 0, by0 = 0, bw = 0, bh = 0;
let tem = new Uint8Array(0), rgb = new Uint8Array(0), tex = new Int16Array(0), luz = new Uint8Array(0);
const LIGHT = 1, HI = 2, BASE = 3, SH = 4;
const segL = new Float64Array(NV - 1), segX = new Float64Array(NV - 1), segY = new Float64Array(NV - 1);
function por(X, Y, cor, tipo = 2) {
  const x = Math.floor(X) - bx0, y = Math.floor(Y) - by0;
  if (x < 0 || y < 0 || x >= bw || y >= bh) return;
  const k = y * bw + x;
  tem[k] = tipo; rgb[3 * k] = cor[0]; rgb[3 * k + 1] = cor[1]; rgb[3 * k + 2] = cor[2];
}
const noCorpo = (X, Y) => { const x = Math.floor(X) - bx0, y = Math.floor(Y) - by0; return x >= 0 && y >= 0 && x < bw && y < bh && tem[y * bw + x] === 1 ? y * bw + x : -1; };
// Linha de 1 ou 2 px de largura; devolve os pixels do fio, em ordem (onde fica a poeirinha).
function linha(xa, ya, xb, yb, cor, grossa) {
  const fio = [], n = Math.max(1, Math.ceil(Math.hypot(xb - xa, yb - ya) * 2));
  for (let i = 0; i <= n; i++) {
    const x = xa + (xb - xa) * i / n, y = ya + (yb - ya) * i / n;
    if (grossa) { por(x - 0.5, y - 0.5, cor); por(x + 0.5, y - 0.5, cor); por(x - 0.5, y + 0.5, cor); por(x + 0.5, y + 0.5, cor); } else por(x, y, cor);
    const X = Math.floor(x), Y = Math.floor(y), u = fio[fio.length - 1];
    if (!u || u[0] !== X || u[1] !== Y) fio.push([X, Y]);
  }
  return fio;
}
// Sulco fino sobre o corpo (não risca o fio de luz do dorso).
function risco(pts, cor) {
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], q = pts[k], n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) * 2));
    for (let s = 0; s <= n; s++) {
      const x = a[0] + (q[0] - a[0]) * s / n, y = a[1] + (q[1] - a[1]) * s / n, i = noCorpo(x, y);
      if (i >= 0 && luz[i] !== LIGHT) { rgb[3 * i] = cor[0]; rgb[3 * i + 1] = cor[1]; rgb[3 * i + 2] = cor[2]; }
    }
  }
}
// Carimbo do rosto: pixels retos na tela, no quarto de volta mais perto da direção da cabeça
// ([dx para a frente, dy para o ventre, cor]).
function carimbo(s, d, pix) {
  const [x, y, ex, ey] = ponto(s, d), c = pose.c;
  const hor = Math.abs(ex) >= Math.abs(ey), ux = hor ? Math.sign(ex) || 1 : 0, uy = hor ? 0 : Math.sign(ey) || 1;
  const wx = hor ? 0 : Math.sign(-c * ey) || 1, wy = hor ? Math.sign(c * ex) || 1 : 0;
  const X = Math.floor(x), Y = Math.floor(y);
  for (const [dx, dy, cor] of pix) por(X + dx * ux + dy * wx + 0.5, Y + dx * uy + dy * wy + 0.5, cor);
}
const E = COR.EYE, B = COR.WHITE;
const OLHO = {
  aberto: [[0, 0, E], [1, 0, B], [0, 1, E], [1, 1, E], [0, 2, E], [1, 2, E]],
  pisca: [[0, 1, E], [1, 1, E], [-1, 1, E]],
  feliz: [[-1, 2, E], [0, 1, E], [1, 1, E], [2, 2, E]],
  susto: [[0, -1, E], [1, -1, B], [0, 0, E], [1, 0, E], [0, 1, E], [1, 1, E], [0, 2, E], [1, 2, E], [-1, 0, E], [-1, 1, E]],
};

// Pinta o colêmbolo na vista. `tick`: o tique da simulação.
// op.pele (Lago vivo, a muda): a pele solta, pálida e translúcida, sem a ondinha da linha d'água.
const PELE = [232, 220, 212];
export function pintarColembolo(view, col, w, tick, op = {}) {
  if (!view.tints || !col) return;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  const ox = view.x, oy = view.y;
  const cx = col.x / 256, cy = col.y / 256;
  if (cx < ox - 40 || cy < oy - 40 || cx > ox + VW + 40 || cy > oy + VH + 40) return;
  let linhaAgua = null;
  const pintar = (X, Y, k) => {
    const x = X - ox, y = Y - oy;
    if (x < 0 || y < 0 || x >= VW || y >= VH) return;
    const p = (y * VW + x) * 4, agua = data[p] === M.AGUA || (linhaAgua !== null && Y >= linhaAgua);
    data[p] = DRAW.CORPO;
    // Boiando, a metade de baixo aparece dentro da água (mais tingida); submerso, um véu leve.
    const f = linhaAgua !== null && Y >= linhaAgua ? 0.42 : 0.2;
    for (let q = 0; q < 3; q++) tints[p + q] = agua ? rgb[3 * k + q] * (1 - f) + AGUA_COR[q] * f : rgb[3 * k + q];
    if (op.pele) for (let q = 0; q < 3; q++) tints[p + q] = (tints[p + q] * .35 + PELE[q] * .65) * .55 + (agua ? AGUA_COR[q] : 34) * .45;
    if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
  };
  let st = estados.get(col);
  if (!st) { st = novoEstado(); estados.set(col, st); }
  const morto = col.modo === MORTO;
  const { seco, brilho } = medidas(col, tick, morto);
  pose.linha = null;
  if (morto) { deitarMorto(col, w); st.ang = null; st.trilha = null; }
  else {
    montar(col, w, st, seco, tick);
    linhaAgua = pose.linha ?? null;
    // Tremor do salto com descarga (o corpo se sacode no ápice).
    const tremor = col.sacode > 0 ? ((tick * 7) % 3) - 1 : 0;
    for (let i = 0; i < NV; i++) { vx[i] += tremor * 0.6; vy[i] -= tremor * 0.4; }
  }
  const c = pose.c, kv = pose.kv, deita = morto ? 1 : pose.deita, apoiado = !morto && (col.modo === CHAO || col.modo === PAREDE || col.modo === TETO);

  // Caixa de trabalho em volta da corrente.
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < NV; i++) { x0 = Math.min(x0, vx[i]); x1 = Math.max(x1, vx[i]); y0 = Math.min(y0, vy[i]); y1 = Math.max(y1, vy[i]); }
  bx0 = Math.floor(x0) - MARGEM; by0 = Math.floor(y0) - MARGEM; bw = Math.ceil(x1) + MARGEM - bx0 + 1; bh = Math.ceil(y1) + MARGEM - by0 + 1;
  if (tem.length < bw * bh) { tem = new Uint8Array(bw * bh); rgb = new Uint8Array(bw * bh * 3); tex = new Int16Array(bw * bh); luz = new Uint8Array(bw * bh); }
  tem.fill(0, 0, bw * bh);

  // Balanço das cerdas: atrasadas em relação ao corpo (mola frouxa; as da cauda atrasam mais).
  const vxc = st.px === null ? 0 : limita(cx - st.px, -3, 3), vyc = st.px === null ? 0 : limita(cy - st.py, -3, 3);
  st.sx += (vxc - st.sx) * 0.35; st.sy += (vyc - st.sy) * 0.35; st.px = cx; st.py = cy; st.t++;
  const along = st.sx * pose.fx + st.sy * pose.fy, sobe = -(st.sx * pose.nx + st.sy * pose.ny);
  st.cerdas.forEach((m, i) => { const alvo = limita(along * 0.34 - sobe * 0.22, -0.9, 0.9) + Math.sin(st.t * 0.07 + i * 1.9) * 0.10; m.v = (m.v + (alvo - m.a) * (0.11 + 0.025 * i)) * 0.80; m.a += m.v; });

  // 1. O lado de lá: patinhas e antena, atrás do corpo.
  const membros = morto ? membrosMorto() : calcularMembros(col, w, apoiado, deita), fios = [];
  // Lote 24 (dobra das plantas, só desenho): os colisores do corpo, das patinhas e das antenas, como na
  // página aprovada (plantas-verlet.js). Ficam para o próximo quadro em `contatoColembolo`.
  contatoColembolo.x = cx; contatoColembolo.y = cy; contatoColembolo.face = pose.fx < 0 ? -1 : 1;
  const cs = contatoColembolo.pontos; cs.length = 0;
  for (const i of [0, 2, 4, 6]) cs.push({ x: vx[i], y: vy[i], r: i === 6 ? 7 : 5.5 });
  for (const m of membros) {
    const p = m.pts;
    if (m.antena) { for (let q = 2; q < p.length; q += 2) cs.push({ x: p[q], y: p[q + 1], r: 1 }); continue; }
    cs.push({ x: p[2], y: p[3], r: 1.5 }, { x: (p[0] + p[2]) / 2, y: (p[1] + p[3]) / 2, r: 1.5 });
  }
  membros.forEach((m, k) => { if (m.longe) fios[k] = desenharMembro(m); });
  // Fúrcula: só aparece no salto (curta, como nos hipogastrurídeos); bate para trás e para baixo e recolhe.
  if (!morto && col.furcula > 0) {
    const solta = Math.min(1, col.furcula / K.FURCULA), [fx, fy, ex, ey] = ponto(GW + 1, 12.5 - AXIS), nx = -c * ey, ny = c * ex;
    const px = fx - ex * (2 + 4 * solta) + nx * (2 + 3 * solta), py = fy - ey * (2 + 4 * solta) + ny * (2 + 3 * solta);
    linha(fx, fy, px, py, COR.SH, true); por(px - ex * 1.5, py - ey * 1.5, COR.HI);
  }

  // 2. O corpo: máscara do gabarito por mapeamento inverso.
  for (let e = 0; e < NV - 1; e++) { const ex = vx[e + 1] - vx[e], ey = vy[e + 1] - vy[e], L = Math.sqrt(ex * ex + ey * ey) || 1e-6; segL[e] = L; segX[e] = ex / L; segY[e] = ey / L; }
  const yA = Math.max(0, Math.floor(y0) - 9 - by0), yB = Math.min(bh - 1, Math.ceil(y1) + 9 - by0), xA = Math.max(0, Math.floor(x0) - 9 - bx0), xB = Math.min(bw - 1, Math.ceil(x1) + 9 - bx0);
  for (let y = yA; y <= yB; y++) for (let x = xA; x <= xB; x++) {
    const px = bx0 + x + 0.5, py = by0 + y + 0.5;
    let bd = 100, bs = 0, bv = 0;
    for (let e = 0; e < NV - 1; e++) {
      const Le = segL[e], ux = segX[e], uy = segY[e], dx = px - vx[e], dy = py - vy[e], u = dx * ux + dy * uy, v = (-dx * uy + dy * ux) * c;
      const lo = e === 0 ? -2 : 0, hi = e === NV - 2 ? Le + 2 : Le;
      if ((e === 0 && u < lo) || (e === NV - 2 && u > hi)) continue;
      // Fora do trecho (na dobra de uma junta), vale a distância ao vértice, não só a perpendicular.
      const uc = u < lo ? lo : u > hi ? hi : u, du = u - uc, d2 = du * du + v * v;
      if (d2 < bd) { bd = d2; bs = VS[e] + uc * (VS[e + 1] - VS[e]) / Le; bv = uc === u ? v : Math.sign(v || 1) * Math.sqrt(d2); }
    }
    if (bd >= 100) continue;
    const sx = Math.floor(bs), sy = Math.floor(AXIS + bv / kv);
    if (sx < 0 || sy < 0 || sx >= TW || sy >= TH || !TPL[sy * TW + sx]) continue;
    const k = y * bw + x;
    tem[k] = 1; tex[k] = sy * TW + sx;
  }
  // Sombreamento na tela (a luz vem sempre de cima, com o corpo em qualquer ângulo): fio claro no
  // dorso, faixa clara logo abaixo, miolo na cor de base e duas linhas de sombra embaixo.
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const k = y * bw + x;
    if (tem[k] !== 1) continue;
    let n = 0; while (n < 4 && y - n - 1 >= 0 && tem[k - (n + 1) * bw] === 1) n++;
    let b = 0; while (b < 3 && y + b + 1 < bh && tem[k + (b + 1) * bw] === 1) b++;
    let f = b <= 1 && n > 1 ? SH : n === 0 ? LIGHT : n <= 2 ? HI : BASE;
    if (f === LIGHT && !brilho) f = HI;
    luz[k] = f;
    const q = tex[k], tom = f === SH ? COR.SH : f === LIGHT ? COR.LIGHT : f === HI ? COR.HI : COR.BASE;
    for (let j = 0; j < 3; j++) rgb[3 * k + j] = fixo[q] ? alb[3 * q + j] : limita(alb[3 * q + j] + tom[j] - COR.BASE[j], 0, 255);
  }
  // Sulcos entre os gomos, a dobra atrás da bochecha e, na seca, as rugas.
  for (const g of GOMOS.slice(1)) { const x = g[0] + 0.5, t0 = TOP[g[0]] + 2.5 - AXIS, t1 = BOT[g[0]] - 2.2 - AXIS; risco([ponto(x, t0), ponto(x - 0.7, (t0 + t1) / 2), ponto(x, t1)], COR.SEAM); }
  { const arco = []; for (let y = 5.5; y <= 11.6; y += 1.5) { const dy = y - HEAD.y; arco.push(ponto(HEAD.x - Math.sqrt(Math.max(0, HEAD.r * HEAD.r - dy * dy)) + 0.4, y - AXIS)); } risco(arco, COR.SEAM); }
  for (const x of RUGAS[seco]) { const X = Math.floor(x), t0 = TOP[X] + 1.5 - AXIS, t1 = BOT[X] - 3 - AXIS; risco([ponto(x, t0), ponto(x + 0.5, (t0 + t1) / 2), ponto(x, t1)], seco > 2 ? COR.MOUTH : COR.SEAM); }
  // 3. Rosto: olho grande e baixo, bochecha corada, boquinha.
  // (col.come: há o que comer ao alcance da boca; ele só come segurando Aspirar)
  const comendo = !morto && col.come && col.entrada.aspira, susto = !morto && col.ferido > 0, contente = comendo || (!morto && pose.repouso);
  const pisca = (tick % 150) < 4 || ((tick + 60) % 400) < 3;
  if (brilho) carimbo(HX0 + 1.6, 4.4 - AXIS, [[0, 0, B], [1, 0, B], [0, 1, B]]);
  carimbo(HX0 + 5.2, 8.2 - AXIS, morto ? OLHO.pisca : susto ? OLHO.susto : contente ? OLHO.feliz : pisca ? OLHO.pisca : OLHO.aberto);
  if (!morto) carimbo(HX0 + 3.0, 11.6 - AXIS, [[0, 0, COR.BLUSH], [1, 0, COR.BLUSH]]);
  const Mo = COR.MOUTH;
  carimbo(HX0 + 7.6, 11.8 - AXIS, comendo && (tick >> 2) & 1 ? [[0, 0, Mo], [0, 1, Mo]] : susto ? [[0, 0, Mo], [1, 0, Mo], [0, 1, Mo], [1, 1, Mo]] : contente ? [[0, 0, Mo], [1, 0, Mo]] : [[0, 0, Mo]]);
  // 4. Cerdas: um par no alto de cada gomo; encurtam para a cauda e deitam para trás quando ele se
  // aperta ou deita.
  if (!morto) for (let k = 0; k < 4; k++) {
    const g = GOMOS[k], gx = (g[0] + g[1] + 1) / 2, [bx, by, ex, ey] = ponto(gx, TOP[Math.floor(gx)] + 0.5 - AXIS), nx = -c * ey, ny = c * ex;
    const Lg = CERDA_L[k] * (1 - 0.3 * deita);
    CERDA_PAR.forEach(([ang, f], i) => {
      const L = Lg * f, a = ang + st.cerdas[k].a * (1 + i * 0.25) + deita * 0.75, dx = -nx * Math.cos(a) - ex * Math.sin(a), dy = -ny * Math.cos(a) - ey * Math.sin(a);
      for (let s = 0.3; s < L; s += 0.45) por(bx + dx * s, by + dy * s, s > L * 0.42 ? COR.TIP : COR.TIP2);
    });
  }
  // 5. O lado de cá: antena e patinhas, por cima do corpo; a poeirinha das patas e antenas.
  membros.forEach((m, k) => { if (!m.longe) fios[k] = desenharMembro(m); });
  for (const { m, t, cor } of poeiraMembros) { const l = fios[m]; if (l?.length) { const p = l[Math.min(t, l.length - 1)]; por(p[0], p[1], cor); } }
  // 6. Contorno de 1 px em volta de tudo; debaixo d'água, a borda prateada do plastrão por fora dele.
  const cheio = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && (tem[y * bw + x] === 1 || tem[y * bw + x] === 2);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    if (tem[y * bw + x]) continue;
    if (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)) por(bx0 + x, by0 + y, COR.OUT, 3);
  }
  if (col.submerso) {
    const borda = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && tem[y * bw + x] === 3;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (tem[y * bw + x]) continue;
      if (borda(x - 1, y) || borda(x + 1, y) || borda(x, y - 1) || borda(x, y + 1)) por(bx0 + x, by0 + y, PRATA, 4);
    }
  }
  // 7. Para a vista. Nada é pintado em célula sólida: o corpo encosta e para, não atravessa.
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const k = y * bw + x;
    if (!tem[k] || col.bloq(w, bx0 + x, by0 + y)) continue;
    pintar(bx0 + x, by0 + y, k);
  }
  // Boiando: a ondinha na linha d'água, por cima do corpo e um pouco para cada lado.
  if (linhaAgua !== null && !op.pele) {
    let xa = 1e9, xb = -1e9;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (tem[y * bw + x] && tem[y * bw + x] !== 3) { xa = Math.min(xa, x); xb = Math.max(xb, x); }
    for (let x = xa - 3; x <= xb + 3; x++) {
      const X = bx0 + x, onda = Math.sin(X * 0.9 - tick * 0.22), Y = linhaAgua + (onda > 0.55 ? -1 : 0);
      if (col.bloq(w, X, Y)) continue;
      const vxp = X - ox, vyp = Y - oy;
      if (vxp < 0 || vyp < 0 || vxp >= VW || vyp >= VH) continue;
      const p = (vyp * VW + vxp) * 4, dentro = x >= xa && x <= xb;
      if (!dentro && data[p] !== M.AGUA) continue;
      data[p] = DRAW.CORPO;
      const cor = onda > -0.2 ? ONDA_CLARA : ONDA;
      for (let q = 0; q < 3; q++) tints[p + q] = cor[q];
      if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
    }
  }
}
function desenharMembro(m) {
  const p = m.pts;
  if (m.antena) {
    const fio = linha(p[0], p[1], p[2], p[3], m.longe ? COR.SH : COR.HI, true);
    for (const q of linha(p[2], p[3], p[4], p[5], m.longe ? COR.SH : COR.HI, false)) fio.push(q);
    const ux = (p[4] - p[2]) / ARTICULOS[1], uy = (p[5] - p[3]) / ARTICULOS[1], ponta = m.longe ? COR.HI : COR.TIP2;
    por(p[4], p[5], ponta); por(p[4] + ux * 0.9, p[5] + uy * 0.9, ponta);
    return fio;
  }
  const cor = m.longe ? COR.SEAM : COR.HI, fio = linha(p[0], p[1], p[2], p[3], cor, true);
  por(p[2] + m.ex * 1.2, p[3] + m.ey * 1.2, cor);
  return fio;
}

// Patinhas (passada presa ao odômetro: o pé apoiado não escorrega no chão) e antenas. Cada membro:
// {longe, pts} (patas: quadril e pé; antenas: base, junta e ponta), na ordem dos lugares da poeirinha
// (as 3 patas de lá, as 3 de cá, a antena de perto, a de longe).
function calcularMembros(col, w, apoiado, deita) {
  const out = [], c = pose.c, agua = col.modo === AGUA;
  const fase = (col.odo / 256) / PASSADA, parado = !col.entrada.mx && !col.entrada.my;
  for (const longe of [true, false]) for (let k = 0; k < 3; k++) {
    const [hx, hy, ex, ey] = ponto(QUADRIL[k] + (longe ? -1.2 : 0.4), QUADRIL_D), nx = -c * ey, ny = c * ex;
    const grupo = (k === 1) !== longe ? 0.5 : 0;
    let p = (fase + grupo) % 1; if (p < 0) p += 1;
    const abre = (k - 1) * 0.9 + (longe ? -0.5 : 0.5);
    let tx, ty;
    if (apoiado) {
      // 60% do ciclo no chão (o pé fica parado no mundo), 40% no ar, avançando.
      let off = 0, ergue = 0;
      if (!parado) {
        if (p < 0.6) off = PASSADA * (0.3 - p);
        else { const q = (p - 0.6) / 0.4; off = PASSADA * (-0.3 + 0.6 * q * q * (3 - 2 * q)); ergue = Math.sin(q * Math.PI) * 1.7 * (1 - 0.5 * deita); }
      }
      const bx = hx + ex * (abre + off) - nx * 2.6, by = hy + ey * (abre + off) - ny * 2.6;
      const t = sonda(col, w, bx, by, nx, ny, 2.6 + PERNA_MAX, agua);
      if (t >= 0) { tx = bx + nx * (t - ergue); ty = by + ny * (t - ergue); }
      else { tx = hx + ex * abre * 0.5 + nx * 2.3; ty = hy + ey * abre * 0.5 + ny * 2.3; }
    } else if (agua) {
      // Na água (A2): remam sempre, num ciclo de remada (puxa para trás com a pata esticada, volta
      // dobrada); o ciclo vem de col.remo, mais depressa nadando. As de lá e as de cá alternadas.
      let q = col.remo / 256 + grupo + k * 0.17; q -= Math.floor(q);
      const puxa = q < 0.55, u = puxa ? q / 0.55 : (q - 0.55) / 0.45;
      const al = puxa ? 1.6 - 3.4 * u : -1.8 + 3.4 * u * u * (3 - 2 * u), fundo = puxa ? 3.6 : 2.4 + Math.sin(u * Math.PI) * -0.6;
      tx = hx + nx * fundo + ex * (abre * 0.5 + al); ty = hy + ny * fundo + ey * (abre * 0.5 + al);
    } else {
      // No ar: as patinhas soltas, um pouco para a frente.
      const bal = Math.sin(fase * 2 * Math.PI + k) * 0.6;
      tx = hx + nx * 3.2 + ex * (abre * 0.9 + 1.0 + bal); ty = hy + ny * 3.2 + ey * (abre * 0.9 + 1.0 + bal);
    }
    const dx = tx - hx, dy = ty - hy, d = Math.hypot(dx, dy) || 1e-6;
    if (d > PERNA_MAX) { tx = hx + dx / d * PERNA_MAX; ty = hy + dy / d * PERNA_MAX; }
    out.push({ longe, pts: [hx, hy, tx, ty], ex, ey });
  }
  // Antenas: dois artículos curtos, saindo da testa para a frente. Andando, sondam (balançam com o
  // passo); paradas, tocam o sólido mais perto; no ar, vão para trás.
  for (let j = 0; j < 2; j++) {
    const [bx, by, ex, ey] = ponto(ANTENA[j][0], ANTENA[j][1]), nx = -c * ey, ny = c * ex;
    let th = -0.62 + (j === 1 ? -0.26 : 0.12);
    if (col.modo === AR) th = -1.5 + (j === 1 ? -0.26 : 0.12);
    else if (!parado) th += Math.sin(((col.odo / 256) / 3 + j * 0.5) * Math.PI) * 0.24;
    else {
      const alvo = toque(col, w, bx, by, ex * Math.cos(th) + nx * Math.sin(th), ey * Math.cos(th) + ny * Math.sin(th));
      if (alvo) th = limita(Math.atan2((alvo[0] - bx) * nx + (alvo[1] - by) * ny, (alvo[0] - bx) * ex + (alvo[1] - by) * ey), -1.2, 0.9) + (j ? -0.3 : 0.1);
      else th += Math.sin(performance.now() / 700 + j * 1.9) * 0.13;
    }
    th += (-0.15 - th) * 0.6 * deita;
    const pts = [bx, by];
    let x = bx, y = by, an = th;
    for (const l of ARTICULOS) { x += (ex * Math.cos(an) + nx * Math.sin(an)) * l; y += (ey * Math.cos(an) + ny * Math.sin(an)) * l; pts.push(x, y); an += 0.35; }
    out.push({ longe: j === 1, pts, antena: true });
  }
  return out;
}
// O sólido mais perto na direção de repouso da antena (até 7 células, num cone de uns 40°).
function toque(col, w, bx, by, fx, fy) {
  let melhor = null, bd = 8 * 8;
  for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
    const d2 = dx * dx + dy * dy;
    if (d2 >= bd || dx * fx + dy * fy < 0.77 * Math.sqrt(d2)) continue;
    if (col.bloq(w, Math.floor(bx + dx), Math.floor(by + dy))) { bd = d2; melhor = [bx + dx, by + dy]; }
  }
  return melhor;
}

// Morto: de barriga para cima no chão, as pontas um pouco erguidas, as patinhas recolhidas para o
// alto, de olhos fechados e a cor apagada (em `medidas`).
function deitarMorto(col, w) {
  const cx = col.cx, cy = col.cy, f = col.face || 1;
  let chao = cy + K.RAIO;
  for (let y = cy - 2; y <= cy + 14; y++) if (col.bloq(w, cx, y + 1) || col.aguaEm(w, cx, y + 1)) { chao = y; break; }
  pose.fx = f; pose.fy = 0; pose.c = -f; pose.nx = 0; pose.ny = -1; pose.kv = 0.9; pose.deita = 1; pose.repouso = false;
  for (let i = 0; i < NV; i++) { const a = VS[i] - SC; vx[i] = cx + 0.5 + f * a; vy[i] = chao + 1 - 5.6 - 1.8 * (a / SC) * (a / SC); }
}
function membrosMorto() {
  const out = [];
  for (const longe of [true, false]) for (let k = 0; k < 3; k++) {
    const [hx, hy, ex, ey] = ponto(QUADRIL[k] + (longe ? -1.2 : 0.4), QUADRIL_D - 1);
    const d = (k - 1) * 0.5 + (longe ? 0.6 : -0.6);
    out.push({ longe, pts: [hx, hy, hx + ex * d, hy - 3], ex: -ex, ey: 0 });
  }
  for (let j = 0; j < 2; j++) {
    const [bx, by, ex] = ponto(ANTENA[j][0], ANTENA[j][1]);
    out.push({ longe: j === 1, antena: true, pts: [bx, by, bx + ex * 2.2, by + 1.6, bx + ex * 3.6, by + 3.0] });
  }
  return out;
}
