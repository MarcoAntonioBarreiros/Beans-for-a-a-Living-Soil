import { FASE } from './params.js';
import { hash } from './rng.js';

// Texturas dos materiais da fase (G1b, docs/gerador-fase-materiais.md): o material de cada célula
// vem da receita de mistura (fase.js); a cor vem da textura do material, amostrada na posição da
// célula (e viaja com ela). Os materiais de matriz e de bolsão têm um ladrilho que se repete sem
// costura; as peças (inclusões, veios, fragmentos) são desenhadas peça a peça, com a luz de cima à
// esquerda. Feitas aqui por código até a trilha de arte pintar as definitivas; não dependem da
// semente da fase. Tudo em inteiros e operações exatas (raiz e divisão do IEEE): o mesmo resultado
// em qualquer navegador.

// Texturas de ladrilho (uma por material, e por variante quando o mesmo material aparece com outra
// cara: argila vermelha, úmida, expansiva, densa e com Al³⁺).
export const TEX = Object.freeze({ AGREGADO: 1, HUMUS: 2, AREIA: 3, COPROLITO: 4, COMPACTADO: 5,
  ARGILA: 6, UMIDA: 7, EXPANSIVA: 8, DENSA: 9, ALUMINIO: 10 });
export const NOME_TEX = ['', 'agregado', 'matéria orgânica', 'areia solta', 'coprólito', 'compactado',
  'argila vermelha (agregado fino)', 'argila úmida', 'argila expansiva', 'argila densa', 'argila com Al³⁺'];

const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const ramp = list => list.map(hex);

// Rampas do escuro ao claro; o índice 0 é a fresta.
export const RAMPA = {
  terra: ramp(['#140c08', '#24160f', '#352217', '#482f1f', '#5c3d28', '#714d33', '#875f40']),
  terra2: ramp(['#170c08', '#28150e', '#3b2016', '#502c1e', '#653927', '#7b4731', '#91573c']),
  humus: ramp(['#0f0905', '#1a110b', '#261a12', '#33231a']),
  humus2: ramp(['#100a06', '#1b120b', '#271a10', '#342316', '#422d1c', '#513823']),
  areia: ramp(['#2e271c', '#51462f', '#74674a', '#958665', '#b1a27f', '#cabd99', '#e0d4b3']),
  areia2: ramp(['#2c241b', '#4d412f', '#6f5f47', '#8f7d60', '#ab997a', '#c5b493', '#dccdaf']),
  umida: ramp(['#1a0a07', '#27100b', '#341710', '#421e14', '#51271a', '#60301f', '#703a25']),
  palha: ramp(['#4a3818', '#6f5626', '#957636', '#b8964a', '#d2b263', '#e6cd86']),
  fibra: ramp(['#2c1a0c', '#6a3e1c', '#865026', '#9e6232']),
  copro: ramp(['#0e0805', '#1a110b', '#281a11', '#372418', '#47301f', '#5a3d28', '#704d33']),
  compacta: ramp(['#1e1916', '#2b241f', '#383029', '#463c33', '#544840', '#63564b', '#72645a']),
  ferro: ramp(['#2a0f0a', '#3e160f', '#541e14', '#6c281a', '#843321', '#9c3f29', '#b34d32']),
  ferro2: ramp(['#2e130b', '#441b10', '#5b2516', '#73301c', '#8c3c23', '#a4492b', '#ba5834']),
  nodulo: ramp(['#160805', '#2a110a', '#43200f', '#5e3018', '#7d4526']),
  gesso: ramp(['#30140a', '#47200f', '#5f2c15', '#78391b', '#914822', '#a9582b', '#c06a36']),
  veio: ramp(['#9a6420', '#c48a32', '#dcaa4a', '#f0c86c']),
  expansiva: ramp(['#1c1b15', '#2a281f', '#38352a', '#474336', '#575242', '#68624f', '#79735d']),
  mineral: ramp(['#33190c', '#4a2512', '#623219', '#7a4021', '#924f2a', '#a95f34', '#bf713f']),
  quartzo: ramp(['#4a453f', '#8c867b', '#aaa498', '#c4beb2', '#dad5ca']),
  aluminio: ramp(['#3d3428', '#544838', '#6b5d49', '#82735c', '#998a71', '#ae9f85', '#c2b399']),
  raizmorta: ramp(['#1c120b', '#24170f', '#2f1f14', '#3a2719']),
};

// Seno de k × 360°/64, × 1024 (o cosseno é SENO[k + 16]); literal, sem trigonometria em execução.
export const SENO = [0, 100, 200, 297, 392, 483, 569, 650, 724, 792, 851, 903, 946, 980, 1004, 1019, 1024, 1019,
  1004, 980, 946, 903, 851, 792, 724, 650, 569, 483, 392, 297, 200, 100, 0, -100, -200, -297, -392, -483, -569,
  -650, -724, -792, -851, -903, -946, -980, -1004, -1019, -1024, -1019, -1004, -980, -946, -903, -851, -792,
  -724, -650, -569, -483, -392, -297, -200, -100];
export const cosT = k => SENO[(k + 16) & 63];
export const sinT = k => SENO[k & 63];

// Como cada textura é feita: estilo (grumos dentro de agregados, grãos soltos, pelotas ou blocos),
// grade dos agregados ou blocos (a1 × b1) e dos grumos ou grãos (s2), rampas (sorteadas por agregado)
// e faixa do tom de base.
const SPEC = {
  [TEX.AGREGADO]: { estilo: 'grumos', a1: 40, b1: 40, s2: 10, ramps: ['terra', 'terra2'], base: [3, 4] },
  [TEX.HUMUS]: { estilo: 'grumos', a1: 16, b1: 16, s2: 6, ramps: ['humus2'], base: [2, 3] },
  [TEX.AREIA]: { estilo: 'graos', a1: 30, b1: 30, s2: 4, ramps: ['areia', 'areia2'], base: [3, 4] },
  [TEX.COPROLITO]: { estilo: 'pelotas', a1: 8, b1: 8, s2: 8, ramps: ['copro'], base: [3, 4] },
  [TEX.COMPACTADO]: { estilo: 'blocos', a1: 30, b1: 8, s2: 10, ramps: ['compacta'], base: [3, 4] },
  [TEX.ARGILA]: { estilo: 'grumos', a1: 20, b1: 20, s2: 6, ramps: ['ferro', 'ferro2'], base: [3, 4] },
  [TEX.UMIDA]: { estilo: 'blocos', a1: 40, b1: 12, s2: 10, ramps: ['umida'], base: [3, 4] },
  [TEX.EXPANSIVA]: { estilo: 'blocos', a1: 24, b1: 40, s2: 12, ramps: ['expansiva'], base: [3, 4] },
  [TEX.DENSA]: { estilo: 'blocos', a1: 24, b1: 24, s2: 8, ramps: ['mineral'], base: [3, 4] },
  [TEX.ALUMINIO]: { estilo: 'blocos', a1: 24, b1: 24, s2: 8, ramps: ['aluminio'], base: [3, 4], mosqueado: true },
};

const wrap = (v, T) => ((v % T) + T) % T;
// Menor diferença num toro de lado T.
const delta = (a, b, T) => { let d = a - b; if (d > T >> 1) d -= T; else if (d < -(T >> 1)) d += T; return d; };

// Pontos de Voronoi num toro de lado T, numa grade sx × sy (um ponto por casa).
function points(seed, T, sx, sy, ch) {
  const nx = T / sx, ny = T / sy, fx = new Int32Array(nx * ny), fy = new Int32Array(nx * ny), at = new Uint32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const h = hash(seed, i, j, ch), k = j * nx + i;
    fx[k] = i * sx + h % sx; fy[k] = j * sy + (h >>> 8) % sy; at[k] = hash(seed, i, j, ch + 1);
  }
  return { T, sx, sy, nx, ny, fx, fy, at };
}
// Ponto mais próximo de (x, y): k, deslocamento (dx, dy) em pixels, distância e distância até a
// fronteira com o vizinho (em pixels). A grade achatada conta como redonda.
const near = { k: 0, dx: 0, dy: 0, d: 0, edge: 0 };
function nearest(c, x, y) {
  const { T, sx, sy, nx, ny, fx, fy } = c, gi = Math.floor(x / sx), gj = Math.floor(y / sy);
  let d1 = Infinity, d2 = Infinity, k1 = 0, a1 = 0, b1 = 0, a2 = 0, b2 = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const k = wrap(gj + dj, ny) * nx + wrap(gi + di, nx);
    const dx = delta(x, fx[k], T) * sy, dy = delta(y, fy[k], T) * sx, d = dx * dx + dy * dy;
    if (d < d1) { d2 = d1; a2 = a1; b2 = b1; d1 = d; k1 = k; a1 = dx; b1 = dy; }
    else if (d < d2) { d2 = d; a2 = dx; b2 = dy; }
  }
  const gap = Math.sqrt((a1 - a2) * (a1 - a2) + (b1 - b2) * (b1 - b2)), norm = Math.sqrt(sx * sy);
  near.k = k1; near.dx = a1 / sy; near.dy = b1 / sx; near.d = Math.sqrt(d1) / norm;
  near.edge = gap > 0 ? (d2 - d1) / (2 * gap) / norm : 99;
  return near;
}

function tile(kind) {
  const T = FASE.LADRILHO, spec = SPEC[kind], rgb = new Uint8Array(T * T * 3);
  const seed = 0x5eed + kind * 7919;
  const big = points(seed, T, spec.a1, spec.b1, 1), small = points(seed, T, spec.s2, spec.s2, 11);
  const ramps = spec.ramps.map(name => RAMPA[name]);
  const put = (x, y, c) => { const p = wrap(y, T) * T + wrap(x, T); rgb[p * 3] = c[0]; rgb[p * 3 + 1] = c[1]; rgb[p * 3 + 2] = c[2]; };
  // Mosqueado (bolsão de Al): ruído de valor no toro, de passo 40.
  const mott = (x, y) => {
    const s = 40, n = T / s, gx = Math.floor(x / s), gy = Math.floor(y / s), tx = (x - gx * s) / s, ty = (y - gy * s) / s;
    const v = (a, b) => hash(seed, wrap(a, n), wrap(b, n), 9) & 255;
    const top = v(gx, gy) * (1 - tx) + v(gx + 1, gy) * tx, bot = v(gx, gy + 1) * (1 - tx) + v(gx + 1, gy + 1) * tx;
    return top * (1 - ty) + bot * ty;
  };
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const g = hash(seed, x, y, 3) % 13, grain = g === 0 ? 1 : g === 1 ? -1 : 0;
    const A = nearest(big, x, y), ka = A.k, dxa = A.dx, dya = A.dy, ea = A.edge, da = A.d, ha = big.at[ka];
    const r = ramps[(ha >>> 4) % ramps.length], top = r.length - 1;
    const base = spec.base[0] + (ha >>> 8) % (spec.base[1] - spec.base[0] + 1);
    // Luz de cima à esquerda sobre o agregado inteiro (o volume grande).
    const litA = -(dxa + dya) / (0.75 * Math.sqrt(spec.a1 * spec.b1));
    const gapA = 1.2 + ((ha >>> 12) % 4) * 0.5;
    let idx;
    if (spec.estilo === 'grumos') {
      // O agregado é redondo (raio RA, que varia) e o espaço entre eles é escuro, com grumos finos
      // apagados: nada de fresta reta de calçamento.
      // Contorno ondulado: o raio muda com a direção (ruído pelo ângulo aproximado do pixel).
      const wob = ((hash(ha, Math.floor((dxa * 3) / (Math.abs(dxa) + Math.abs(dya) + 1)) + 4, Math.sign(dya) + 1, 7) & 7) - 3.5) * 0.6;
      const RA = Math.sqrt(spec.a1 * spec.b1) * (0.4 + ((ha >>> 16) % 19) / 100) + wob;
      const C = nearest(small, x, y), hc = small.at[C.k], R = spec.s2 * (0.56 + (hc % 23) / 100);
      const outside = da > RA || ea < 1;
      const inCrumb = C.d <= R && C.edge >= 0.6;
      const litC = inCrumb ? -(C.dx + C.dy) / (R * 1.41) : 0;
      // Entre os agregados: grumos finos e apagados sobre fundo escuro (o "solo fino").
      if (outside) idx = da < RA + 1.5 ? 0 : inCrumb ? Math.max(1, base - 2 + Math.round(litC)) : 1;
      else if (!inCrumb) idx = base - 2 + (da < RA - 4 ? 1 : 0);
      else idx = base + Math.round(litC * 1.5 + litA * 0.9) - (C.d > R - 1.3 ? 1 : 0) - (da > RA - 2 ? 1 : 0)
        + ((hc >>> 8) % 3 === 0 ? 1 : 0) + grain;
    } else if (spec.estilo === 'graos') {
      // Grãos soltos: cada casa pequena é um grão, com luz de cima à esquerda e sombra entre eles.
      const C = nearest(small, x, y), hc = small.at[C.k], R = spec.s2 * (0.5 + (hc % 21) / 100);
      if (C.d > R || C.edge < 0.45) idx = C.edge < 0.9 ? 0 : 1;
      else {
        const litC = -(C.dx + C.dy) / (R * 1.41);
        idx = base + ((hc >>> 8) % 3) - 1 + Math.round(litC * 1.6) - (C.d > R - 1 ? 1 : 0);
        if (litC > 0.55 && C.d < R - 0.8) idx = top;
      }
    } else if (spec.estilo === 'pelotas') {
      const C = nearest(small, x, y), hc = small.at[C.k], R = spec.s2 * (0.5 + (hc % 19) / 100);
      if (C.d > R || C.edge < 0.5) idx = C.edge < 1 ? 0 : 1;
      else {
        const litC = -(C.dx + C.dy) / (R * 1.41);
        idx = base + Math.round(litC * 1.8) - (C.d > R - 1.2 ? 1 : 0) + grain;
        if (litC > 0.5 && C.d < R - 1.4 && C.d > R * 0.25) idx = top;
      }
    } else {
      // Blocos (argila) e placas (compactado): faces planas, fresta fina, trinca interna fraca.
      const width = 0.7 + ((ha >>> 12) % 3) * 0.35, RB = Math.sqrt(spec.a1 * spec.b1) * 0.74;
      // Cantos cortados (bloco subangular).
      if (ea < width || da > RB) idx = da > RB + 1.5 ? 0 : ea < width ? 0 : 1;
      else {
        idx = base + Math.round(litA * 1.4) - (ea < width + 1.3 ? 1 : 0) + grain;
        if (ea > width + 1.3 && ea < width + 2.3 && (dxa + dya) > 0) idx--;
        const C = nearest(small, x, y);
        if (C.edge < 0.55 && (small.at[C.k] & 3) === 0) idx--;
      }
    }
    if (spec.mosqueado && idx > 0) idx += mott(x, y) > 150 ? 2 : mott(x, y) > 122 ? 1 : 0;
    idx = Math.max(0, Math.min(top, idx));
    put(x, y, r[idx]);
  }
  return { T, rgb };
}

const cache = new Map();
// Ladrilho da textura (gerado uma vez por sessão).
export function ladrilho(kind) {
  let t = cache.get(kind);
  if (!t) cache.set(kind, t = tile(kind));
  return t;
}

// Peças, desenhadas na posição dentro da peça. Devolvem a cor, ou null fora da peça.
// Grão de quartzo: anguloso (losango com cortes sorteados por `cut`), claro, contorno escuro e reflexo.
export function corQuartzo(dx, dy, rr, cut) {
  const ax = Math.abs(dx), ay = Math.abs(dy), qr = RAMPA.quartzo;
  if (ax + ay > rr + 1 - ((cut >>> ((dx + dy + 8) & 15)) & 1) || Math.max(ax, ay) > rr) return null;
  return ax + ay >= rr || Math.max(ax, ay) === rr ? qr[0] : qr[Math.max(1, Math.min(4, 2 + Math.round(-(dx + dy) / Math.max(1, rr - 1))))];
}
// Concreção de ferro: bolinha escura com reflexo em cima à esquerda.
export function corNodulo(dx, dy, rr) {
  const d = dx * dx + dy * dy, nr = RAMPA.nodulo;
  if (d > rr * rr + 1) return null;
  return d > (rr - 1) * (rr - 1) + 1 ? nr[0] : nr[Math.max(1, Math.min(4, 2 + Math.round(-(dx + dy) / rr)))];
}
// Pelota de coprólito: redonda, com brilho.
export function corPelota(dx, dy, rr) {
  const d = dx * dx + dy * dy, cr = RAMPA.copro;
  if (d > rr * rr + rr) return null;
  if (d > (rr - 1) * (rr - 1) + rr) return cr[1];
  return cr[Math.max(2, Math.min(6, 4 + Math.round(-(dx + dy) * 1.5 / rr)))];
}
// Palha: claro em cima, escuro embaixo, fibras ao comprido (q = linha dentro da espessura e).
export function corPalha(q, e, h) {
  const pr = RAMPA.palha, fib = h % 3;
  return q === 0 ? pr[4 + (fib === 0 ? 1 : 0)] : q === e - 1 ? pr[1] : pr[2 + fib];
}
// Fio de raiz morta: marrom (G3b; o branco fica só para o micélio).
export const corFibra = h => RAMPA.fibra[1 + h % 3];
// Casca escura da raiz morta, na parede do canal.
export const corCasca = h => RAMPA.raizmorta[1 + h % 3];
// Cristal de gesso: cor de mel (G3b), com brilho em poucos pontos.
export const corGesso = h => RAMPA.veio[h % 11 === 0 ? 3 : h % 5 === 0 ? 0 : 1 + (h >>> 4) % 2];
