import { PECAS } from './raiz-pecas.js';

// P1 — a forma da raiz do lote 22 (docs/raiz-p1.md): que peça vale em cada ponto de um ramo. A mesma
// regra serve à simulação (a raiz ocupa na grade as células que a silhueta da peça cobre) e ao desenho
// (render/raiz.js pega a cor da peça no mesmo ponto), para o desenho e a grade nunca discordarem.
//
// Um ramo é uma polilinha que cresce pela ponta, com um nó por célula: o nó k fica em s = k (s é o
// comprimento a partir da base). Cada célula da raiz guarda (s, v): o ponto do eixo mais perto e a
// distância com sinal ao eixo (v < 0 é o lado da luz na peça; o ramo espelha v quando aponta para a
// esquerda ou para baixo, para a luz ficar de cima à esquerda no mundo). Na peça, a célula cai na
// coluna col (pela regra abaixo) e na linha e + v.

// Tipos de ramo e a ordem de cada um (0: o eixo, colo + transição + principal; 1: as de 1ª ordem,
// que saem do eixo; 2: as finas, que saem das de 1ª ordem).
export const EIXO = 0, BASAL = 1, ADVENTICIA = 2, LATERAL = 3, FINA = 4;
export const NOME_TIPO = ['principal', 'basal', 'adventícia', 'lateral', 'fina'];
export const ORDEM = [0, 1, 1, 1, 2];
// Peças de cada família: as tiras jovem e madura (mesma geometria), a suberizada (só a principal) e a
// ponta (coifa, meristema e alongamento).
const FAM = {
  principal: { tira: ['raiz-principal-1', 'raiz-principal-2'], sub: 'raiz-principal-suberizada', ponta: 'raiz-principal-ponta' },
  lateral: { tira: ['raiz-lateral-1', 'raiz-lateral-2'], sub: null, ponta: 'raiz-lateral-ponta' },
  fina: { tira: ['raiz-fina-1', 'raiz-fina-2'], sub: null, ponta: 'raiz-fina-ponta' },
};
// A base em broto de cada tipo (a lateral alarga ao sair da mãe) e quantas colunas dela ficam dentro
// da mãe (raiz.json, "entra").
const BASE = [null, 'raiz-base-lateral', 'raiz-base-adventicia', 'raiz-base-lateral', 'raiz-base-fina'];
export const ENTRA = { 'raiz-base-lateral': 3, 'raiz-base-adventicia': 4, 'raiz-base-fina': 2 };
export const FAMILIA = ['principal', 'lateral', 'lateral', 'lateral', 'fina'];
// Contorno de cada parte (raiz.json): normal, suberizada, colo aéreo.
export const CONTORNO = { normal: [66, 50, 36], suberizada: [44, 32, 22], aereo: [36, 44, 30] };
// Colo: as peças do hipocótilo (175 de altura) e a transição para a principal (200 de comprimento).
export const COLO = { aereo: 'raiz-colo-aereo', linha: 'raiz-colo-linha-do-solo', solo: 'raiz-colo-solo', transicao: 'raiz-transicao-colo' };

function forma(tipo, base = BASE[tipo]) {
  const f = FAM[FAMILIA[tipo]], T = PECAS[f.tira[0]];
  let m = T.e;
  for (const n of [base, f.ponta]) if (n) { const P = PECAS[n]; m = Math.max(m, P.e, P.h - 1 - P.e); }
  return { tipo, familia: FAMILIA[tipo], base, Lb: base ? PECAS[base].w : 0, entra: base ? ENTRA[base] : 0,
    tira: f.tira, sub: f.sub, ponta: f.ponta, Lt: PECAS[f.ponta].w, tw: T.w, meia: T.e, margem: m + 2 };
}
export const FORMAS = [EIXO, BASAL, ADVENTICIA, LATERAL, FINA].map(t => forma(t));
// Pedaço de ramo sem a base (o que sobra adiante de uma quebra).
export const SEM_BASE = [EIXO, BASAL, ADVENTICIA, LATERAL, FINA].map(t => forma(t, null));

// Grossura do ramo r no ponto s: a fração da largura da peça que ele já tem (r.K, por nó; o eixo da
// planta engrossa com a idade, os outros ramos nascem com a grossura da peça).
export function kEm(r, s) {
  const K = r.K;
  if (!K) return 1;
  const k = K[s < 0 ? 0 : s >= K.length ? K.length - 1 : Math.floor(s)];
  return k > 0 ? k : 1;
}

// Peça e coluna no ponto s do ramo r (r.forma, r.colo, r.L, r.saiu, r.quebrada). Devolve um objeto
// reaproveitado (não guardar). No eixo que ainda não passou da transição, a ponta vem antes das peças
// do colo (a radícula nova é só a ponta saindo do ponto do colo).
const T = { nome: '', col: 0 };
const mod = (a, n) => ((a % n) + n) % n;
export function pecaEm(r, s) {
  const f = r.forma, c = r.colo;
  if (c && s >= c.sTrans && s >= r.L - f.Lt && r.L < c.sPrinc + f.Lt && !r.saiu && !r.quebrada) {
    T.nome = f.ponta; T.col = s - (r.L - f.Lt); return T;
  }
  if (c && s < c.sPrinc) {
    if (s < c.sLinha) { T.nome = COLO.aereo; T.col = mod(s - c.sLinha, 128); }
    else if (s < c.sLinha + 128) { T.nome = COLO.linha; T.col = s - c.sLinha; }
    else if (s < c.sTrans) { T.nome = COLO.solo; T.col = (s - c.sLinha - 128) % 128; }
    else { T.nome = COLO.transicao; T.col = s - c.sTrans; }
    return T;
  }
  const L = r.L;
  if (!r.saiu && !r.quebrada && s >= L - f.Lt) { T.nome = f.ponta; T.col = s - (L - f.Lt); return T; }
  if (s < f.Lb) { T.nome = f.base; T.col = s; return T; }
  T.nome = f.tira[0]; T.col = (s - (c ? c.sPrinc : f.Lb)) % f.tw;
  return T;
}
// A célula (s, v) do ramo r está dentro da silhueta da peça, na grossura k (a de agora, se omitida)?
// No hipocótilo que ainda sobe (s perto de r.sIni, o topo dele), a silhueta acaba numa cúpula (sem a
// semente; com ela, o topo é o gancho: plantulaEm).
export function dentro(r, s, v, k = kEm(r, s)) {
  const c = r.colo;
  if (c && s < (r.sIni ?? 0)) return false;
  const t = pecaEm(r, s), P = PECAS[t.nome];
  if (t.col < 0 || t.col >= P.w) return false;
  const a = P.t[t.col], row = P.e + Math.round(v / k);
  if (a < 0 || row < a || row > P.b[t.col]) return false;
  if (c && r.sIni > 0 && !c.semente) {
    const m = (P.e - a) * k, d = r.sIni + m - s;
    if (d > 0 && d * d + v * v > m * m) return false;
  }
  return true;
}
// Meia-largura do ramo no ponto s, do lado de v (v < 0: linhas de cima da peça), na grossura de agora.
export function meiaEm(r, s, v = 0) {
  const t = pecaEm(r, s), P = PECAS[t.nome], c = Math.max(0, Math.min(P.w - 1, t.col));
  if (P.t[c] < 0) return 0;
  const k = kEm(r, s);
  return k * (v < 0 ? P.e - P.t[c] : v > 0 ? P.b[c] - P.e : Math.min(P.e - P.t[c], P.b[c] - P.e));
}
// Colo de uma planta com o colo em cx e a linha do solo em ySolo: onde fica s = 0 (topo, acima da
// janela se preciso) e onde começam a peça linha-do-solo, a transição e a principal. O ponto do colo
// (sTrans) fica onde a semente enterrada a K.SEMENTE.PROF põe o fim do gancho em repouso (plantula). O
// hipocótilo vai acima da janela o bastante para a semente pendurada sair dela inteira.
export function planoDoColo(cx, ySolo, K) {
  const S = K.SEMENTE, sn = Math.sin(S.GIRO * RAD), cs = Math.cos(S.GIRO * RAD);
  const abaixo = Math.ceil(S.PERNA + HILO * S.B * cs + Math.sqrt(S.A * S.A * sn * sn + S.B * S.B * cs * cs)) + 4;
  const yLinha = ySolo - K.LINHA, topo = Math.min(0, yLinha) - 2 - abaixo;
  const yG = ySolo + Math.round(S.PROF - S.PERNA - HILO * S.B * cs);
  const sLinha = yLinha - topo, sTrans = Math.max(sLinha + 128, yG - topo), sPrinc = sTrans + K.TRANSICAO;
  return { cx, ySolo, topo, sLinha, sTrans, sPrinc, semente: { ...S } };
}

// ---- A plântula: a semente pendurada no gancho do hipocótilo (P1; docs/decisoes.md, 10/12) ----
// O gancho é um arco de raio GANCHO (no eixo) que sai do topo do hipocótilo (o ponto (cx, yA): yA desce
// até o ponto do colo antes de o hipocótilo crescer) e desce do outro lado numa perna de PERNA células
// até o hilo da semente; a semente pende dali, girada GIRO graus (o hilo para cima e para a esquerda).
// A forma vale para a simulação (as células que a plântula ocupa) e para o desenho (render/raiz.js).
// O hilo fica a HILO × B do centro (no recorte do alto, como na semente do ciclo do lote 22).
const RAD = Math.PI / 180, HILO = 0.8;
// Geometria da plântula com o topo do hipocótilo em yA e meia-largura m (o gancho, na grossura do
// hipocótilo); `arco`: o gancho já existe (a radícula saiu). Devolve o objeto com a caixa (x0..x1, y0..y1).
export function plantula(p, yA, m, arco) {
  const S = p.semente, RH = S.GANCHO, sn = Math.sin(S.GIRO * RAD), cs = Math.cos(S.GIRO * RAD);
  const xh = p.cx + 2 * RH, yh = yA + S.PERNA;
  const xs = xh + HILO * S.B * sn, ys = yh + HILO * S.B * cs;
  const hw = Math.sqrt(S.A * S.A * cs * cs + S.B * S.B * sn * sn), hh = Math.sqrt(S.A * S.A * sn * sn + S.B * S.B * cs * cs);
  return { cx: p.cx, yA, RH, m, arco, xs, ys, sn, cs, A: S.A, B: S.B, perna: S.PERNA, hh,
    x0: Math.floor(Math.min(p.cx - m, xs - hw)) - 1, x1: Math.ceil(Math.max(p.cx + 2 * RH + m, xs + hw)) + 1,
    y0: Math.floor(Math.min(yA - RH - m, ys - hh)) - 1, y1: Math.ceil(ys + hh) + 1 };
}
// A célula (x, y) cai na plântula g? 0: não; 1: no gancho (PL.s ao longo do arco a partir do topo do
// hipocótilo, PL.v a distância com sinal ao eixo: v < 0 do lado de fora); 2: na semente (PL.u ao
// longo dela, PL.v através; o hilo em v = −B). Objeto reaproveitado.
export const PL = { s: 0, v: 0, u: 0 };
export function plantulaEm(g, x, y) {
  if (g.arco) {
    const dx = x - (g.cx + g.RH), dy = y - g.yA;
    if (dy <= 0) {
      const r = Math.hypot(dx, dy);
      if (Math.abs(r - g.RH) <= g.m) { PL.s = g.RH * (Math.PI - Math.atan2(-dy, dx)); PL.v = g.RH - r; return 1; }
    } else if (dy <= g.perna && Math.abs(x - (g.cx + 2 * g.RH)) <= g.m) { PL.s = g.RH * Math.PI + dy; PL.v = g.cx + 2 * g.RH - x; return 1; }
  }
  const du = x + 0.5 - g.xs, dv = y + 0.5 - g.ys, u = du * g.cs - dv * g.sn, v = du * g.sn + dv * g.cs;
  if (dentroSemente(u, v, g.A, g.B)) { PL.u = u; PL.v = v; return 2; }
  return 0;
}
// O ponto (u, v) da semente (semi-eixos A × B, o hilo em cima) está dentro dela? A elipse menos o recorte
// do hilo, nas proporções da semente do ciclo do lote 22 (5,6 × 4,1; o recorte 2 × 1,2 centrado 4,4 acima).
export function dentroSemente(u, v, A, B) {
  if ((u / A) ** 2 + (v / B) ** 2 > 1) return false;
  return (u / (0.357 * A)) ** 2 + ((v + 1.073 * B) / (0.293 * B)) ** 2 > 1;
}
// Cada célula (x, y) do colo e da transição (o trecho reto do eixo, de s = 0 até a principal), com o
// (s, v) dela, dentro da janela W × H.
export function celulasDoColo(p, W, H, cada) {
  const r = { forma: FORMAS[EIXO], colo: p, L: p.sPrinc + FORMAS[EIXO].Lt, saiu: false };
  const P0 = PECAS[COLO.linha], meia = P0.e;
  for (let y = Math.max(0, p.topo); y < Math.min(H, p.topo + p.sPrinc); y++) {
    const s = y - p.topo;
    for (let x = Math.max(0, p.cx - meia - 1); x <= Math.min(W - 1, p.cx + meia + 1); x++) {
      // Eixo para baixo, espelhado (a luz à esquerda): v = x - cx.
      const v = x - p.cx;
      if (dentro(r, s, v)) cada(x, y, s, v);
    }
  }
}
