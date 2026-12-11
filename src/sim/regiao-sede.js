import { M, P, CAP, INSUMOS as I } from './params.js';
import { hash } from './rng.js';
import { TEX, ladrilho } from './texturas.js';
import { FASE as F } from './params.js';
import { cena, pinta, caixa, fechar, colonia, cresce } from './bancada-j2.js';
import { CREME } from './raizviva.js';
import { PECAS } from './raiz-pecas.js';
import { ESPECIE } from './recife.js';
import { J2 } from './nematoide.js';
import { AMEBA, CILIADO, TESTACEA } from './protozoarios.js';

// Fase da água, etapa 1 (docs/fase-agua.md): a região de prova "A sede", montada à mão (?cena=sede).
// A ponta da raiz está com sede; a água está presa num lago, atrás de uma barragem. O caminho curto da
// água passa por um ninho de nematoides secos, que acordam com ela, nadam até a ponta e a ferem; o
// Fusarium ao lado entra pela ferida e apodrece a raiz.
//
// Cena fixa de 1.152 × 640 células (3 × 4 blocos de 384 × 160), com as texturas da fase, mundo com
// fim e a região ativa seguindo a câmera. Sem o Clima (armadilhas do plano: ele drena água funda e a
// raiz bebe menos à noite). Tudo o que a região tem de posição está em SEDE (o "ir" do painel e os
// testes leem daqui).

const W = 1152, H = 640, G = 48;
export const SEDE = Object.freeze({
  W, H, G,
  // A planta, com a pele do lote 22 (FORMA_RAIZ): a pivotante (ordem 0, 55 de largura) do colo até a
  // linha 470; a lateral a salvar (ordem 1, 15 de largura) sai da borda dela bem atrás da ponta, desce pelo
  // teto da bacia e deita no fundo (o eixo na linha 433: a raiz encosta no chão, linha 441).
  colo: 560, pivo: [560, G + 1, 470],
  lateral: [[585, 250], [602, 256], [614, 272], [622, 304], [626, 350], [632, 400], [646, 424], [668, 433], [694, 433]],
  // A bacia da ponta (vão de ar fechado): larga em cima, estreita embaixo (a parede da direita chega
  // perto da ponta, onde está o Fusarium). Fundo na linha 441: a ponta deita no fundo.
  bacia: { x0: 600, x1: 724, y0: 362, y1: 440, estreita: 400, x1b: 704 },
  // O Fusarium: uma mancha no canto do fundo com a parede da direita, que já encosta no fim da raiz
  // (encostado na raiz inteira, não faz nada; entra pela ferida do J2 que estiver a até 2 células
  // dele). Ele só avança pelo ar: debaixo d'água, para; por isso começa encostado (o plano pedia umas
  // 12 células, e daí ele não chegaria à ponta depois da enxurrada). A mancha: as células de ar numa
  // elipse de borda irregular, só as que encostam em algo firme ou nelas mesmas (nada solto).
  fusario: { x: 701, y: 427, rx: 10, ry: 15 }, fusarioMax: 220,
  // Ladrão da bacia: a água acima da linha 404, no canto de cima à esquerda do poço (a poça fica com
  // umas 36 células de fundura e cobre o chão da calha e o ninho).
  ladraoBacia: [600, 612, 392, 404],
  // A calha: canal fechado que sai do pé da barragem, desce pelo poço e entra na bacia pela direita,
  // na altura da poça.
  // O poço fica embaixo da barragem (ela é um torrão preso, sobre o vão): derrubada, cai inteira no
  // poço, e o fundo dele (abaixo da calha) guarda os grãos, que não represam a água de novo.
  calha: { x0: 705, x1: 800, y0: 400, y1: 412 },
  poco: { x0: 801, x1: 826, y0: 251, y1: 440 },
  // O ninho: um alargamento da calha (o teto sobe); os J2 ficam no chão dela, onde a água chega.
  ninho: { x0: 748, x1: 784, y0: 386, y1: 412 },
  // A toca dos ácaros: bolso seco em cima da calha, perto do fim dela, com a boca no teto do canal.
  toca: { x0: 712, x1: 732, y0: 372, y1: 388, boca: [719, 725] },
  // Câmara do pé da barragem (onde o colêmbolo fica para atirar) e a barragem. A barragem é um
  // tampão no pé da parede do lago (a parede é do pé-de-grade, compactada e sem EPS), com a altura que
  // o tiro de ar no pé alcança inteira (P.EXPLO_RADIUS): derrubada, cai inteira no poço.
  camara: { x0: 750, x1: 814, y0: 186, y1: 250 },
  barragem: { x0: 815, x1: 826, y0: 227, y1: 250 },
  // O lago: vão fechado com a água de 206 a 250; teto na linha 149.
  lago: { x0: 827, x1: 1110, y0: 150, y1: 250, agua: 206 },
  // Fontes e ladrões do lago: a goteira (sempre pingando) e a fonte que enche quando o nível baixa da
  // marca; o ladrão do alto (no canto da direita, longe das gotas) tira o que passa da linha 204.
  goteira: [980, 150], fonteMarca: [1040, 150], marca: [1060, 208], ladraoLago: [1096, 1110, 192, 204],
  // Os poços por onde o colêmbolo desce da superfície: à câmara da barragem e à bacia.
  pocoA: [760, 774], pocoB: [640, 652],
  // O colêmbolo começa na entrada (coluna 0, na superfície).
  entrada: [120, G - 5],
  abrigos: [{ x: 112, y: G - 9, w: 16, h: 9 }, { x: 754, y: 241, w: 16, h: 10 }],
});

// Cor da textura da fase na posição (x, y): o ladrilho do material, sem costura.
const cor = (tex, x, y) => {
  const T = F.LADRILHO, t = ladrilho(tex).rgb, p = ((y % T) * T + (x % T)) * 3;
  return [t[p], t[p + 1], t[p + 2]];
};
// Faixas do solo por profundidade (com a borda ondulada, como a fase): o horizonte A de agregado
// (manchas de matéria orgânica), o pé-de-grade compactado e o horizonte B de argila.
const PE = [196, 250], FUNDO = 600, SECA = 16;
const onda = (x, k) => ((hash(7, x >> 4, k, 901) % 9) - 4) + ((hash(7, x >> 6, k, 902) % 7) - 3);
function solo(s, x, y) {
  const pe0 = PE[0] + onda(x, 1), pe1 = PE[1] + onda(x, 2), fundo = FUNDO + onda(x, 3);
  if (y >= fundo) return pinta(s, x, y, M.ARGILA, { cores: [cor(TEX.DENSA, x, y)] });
  if (y >= pe1) return pinta(s, x, y, M.ARGILA, { cores: [cor(TEX.ARGILA, x, y)] });
  if (y >= pe0) return pinta(s, x, y, M.COMPACTADO, { cores: [cor(TEX.COMPACTADO, x, y)] });
  if (humus(x, y)) return pinta(s, x, y, M.ORGANICA, { cores: [cor(TEX.HUMUS, x, y)] });
  return pinta(s, x, y, M.AGREGADO, { cores: [cor(TEX.AGREGADO, x, y)], eps: hash(7, x, y, 904) % 100 < I.EPS_DIRETO ? I.EPS_VALOR : 0 });
}
// Manchas de matéria orgânica: uma em cada três casas de 40 × 40, redonda e de borda irregular.
function humus(x, y) {
  const C = 40, cx = Math.floor(x / C), cy = Math.floor(y / C);
  for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
    if (hash(7, i, j, 903) % 3) continue;
    const mx = i * C + hash(7, i, j, 905) % C, my = j * C + hash(7, i, j, 906) % C, r = 7 + hash(7, i, j, 907) % 9;
    const borda = (hash(7, x >> 1, y >> 1, 908) % 5) - 2;
    if ((x - mx) ** 2 + ((y - my) * 1.4) ** 2 < (r + borda) ** 2) return true;
  }
  return false;
}
const ar = (s, x0, x1, y0, y1) => caixa(s, x0, x1, y0, y1, M.AR);
// Borda irregular de uma cavidade: em cada lado pedido ('t' teto, 'e' esquerda, 'd' direita), a parede
// recua de 0 a amp células, numa ondulação suave (só cava terra: pedra, raiz e o que já é vão ficam).
function borda(s, r, lados, amp, semente) {
  const fundo = (k, t) => {
    // Duas ondas: uma larga (16 células) e uma miúda (4), para não virar serrote nem degrau.
    const onda = (p, q) => { const a = Math.floor(k / p), f = (k % p) / p, h = z => hash(7, z, t, semente + q) % (amp + 1); return h(a) * (1 - f) + h(a + 1) * f; };
    return Math.round(0.75 * onda(16, 0) + 0.25 * onda(4, 50));
  };
  const cava = (x, y) => { const i = y * W + x, m = s.mat[i]; if (m !== M.AR && m !== M.PEDRA && m !== M.RAIZ && m !== M.AGUA) pinta(s, x, y, M.AR); };
  if (lados.includes('t')) for (let x = r.x0; x <= r.x1; x++) for (let d = 1; d <= fundo(x, 1); d++) cava(x, r.y0 - d);
  if (lados.includes('e')) for (let y = r.y0; y <= r.y1; y++) for (let d = 1; d <= fundo(y, 2); d++) cava(r.x0 - d, y);
  if (lados.includes('d')) for (let y = r.y0; y <= r.y1; y++) for (let d = 1; d <= fundo(y, 3); d++) cava(r.x1 + d, y);
}

// A raiz com a pele do lote 22 (as peças de assets/sprites/raiz, as mesmas da P1; a silhueta de cada
// uma em raiz-pecas.js). O ramo é uma curva suave pelos pontos dados, com um nó por célula de
// comprimento (s); cada célula perto dela guarda a peça, a coluna e a linha que caem nela: a coluna
// pelo s (a base em broto no começo, a tira repetida, a ponta no fim) e a linha pela distância com
// sinal ao eixo (v; espelhada quando o ramo, no todo, vai mais para baixo que para a direita, a regra
// da P1, para a luz ficar de cima à esquerda), dividida pela grossura k (a pivotante usa a tira principal, mais fina que a peça).
// A célula é raiz se cai dentro da silhueta da peça. A cor vem da peça (op.pele, os PNG carregados no
// navegador); o contorno de 1 px é feito no conjunto, com a cor de contorno do raiz.json (nenhuma junta
// tem linha escura). Sem op.pele (os testes no node), a mesma forma em creme liso.
export const FORMA_RAIZ = Object.freeze({
  // A pivotante: tira principal madura e a ponta dela, na escala da arte (k = 1: 55 de largura; as
  // paredes das células têm 1 px, e a peça encolhida as perde).
  pivo: { tira: 'raiz-principal-2', ponta: 'raiz-principal-ponta', base: null, k: 1 },
  // A lateral a salvar: a base em broto (sai da pivotante), a tira lateral jovem e a ponta com a coifa.
  lateral: { tira: 'raiz-lateral-1', ponta: 'raiz-lateral-ponta', base: 'raiz-base-lateral', k: 1 },
});
export const CONTORNO_RAIZ = [66, 50, 36];
export const PECAS_SEDE = ['raiz-principal-2', 'raiz-principal-ponta', 'raiz-lateral-1', 'raiz-lateral-ponta', 'raiz-base-lateral'];

// Curva suave (Catmull-Rom) pelos pontos, com um nó por célula de comprimento.
function curva(pontos) {
  const fino = [];
  const q = k => pontos[Math.max(0, Math.min(pontos.length - 1, k))];
  for (let k = 0; k + 1 < pontos.length; k++) {
    const [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)];
    const n = 4 * Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      const f = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
      fino.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]);
    }
  }
  fino.push(pontos[pontos.length - 1]);
  // Reamostra a cada 1 célula de comprimento.
  const px = [fino[0][0]], py = [fino[0][1]];
  let falta = 1;
  for (let k = 1; k < fino.length; k++) {
    let [x0, y0] = fino[k - 1];
    const [x1, y1] = fino[k];
    let d = Math.hypot(x1 - x0, y1 - y0);
    while (d >= falta) {
      x0 += (x1 - x0) * falta / d; y0 += (y1 - y0) * falta / d; d -= falta; falta = 1;
      px.push(x0); py.push(y0);
    }
    falta -= d;
  }
  return { px, py };
}
// Peça e coluna no comprimento s de um ramo de comprimento L.
function pecaEm(f, s, L) {
  const ponta = PECAS[f.ponta], Lb = f.base ? PECAS[f.base].w : 0;
  if (s >= L - ponta.w) return [f.ponta, s - (L - ponta.w)];
  if (s < Lb) return [f.base, s];
  return [f.tira, (s - Lb) % PECAS[f.tira].w];
}
// mae: o ramo de onde este sai; as ENTRA primeiras colunas da base em broto ficam dentro dela e cobrem
// a borda dela (a junta sem linha), como na P1.
const ENTRA = { 'raiz-base-lateral': 3 };
function ramo(s, id, pontos, f, ordem, pai, base, dono, pele, mae = null) {
  const { px, py } = curva(pontos), L = px.length;
  const espelho = ((px[L - 1] - px[0]) - (py[L - 1] - py[0])) < 0;
  const eixo = [];
  for (let k = 0; k < L; k++) {
    const x = Math.round(px[k]), y = Math.round(py[k]);
    if (eixo.length && eixo[eixo.length - 2] === x && eixo[eixo.length - 1] === y) continue;
    eixo.push(x, y);
  }
  // A meia-largura maior que as peças dão (a da base em broto e a da ponta entram).
  let meia = 0;
  for (const n of [f.tira, f.ponta, f.base]) if (n) { const P = PECAS[n]; meia = Math.max(meia, P.e, P.h - 1 - P.e); }
  meia = Math.ceil(meia * f.k) + 1;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let k = 0; k < L; k++) { x0 = Math.min(x0, px[k]); x1 = Math.max(x1, px[k]); y0 = Math.min(y0, py[k]); y1 = Math.max(y1, py[k]); }
  const celulas = [], tira = new Set();
  for (let y = Math.floor(y0 - meia); y <= Math.ceil(y1 + meia); y++) for (let x = Math.floor(x0 - meia); x <= Math.ceil(x1 + meia); x++) {
    const i = y * W + x;
    if (dono.has(i) && !mae) continue;
    // O nó mais perto (o centro da célula).
    const cx = x, cy = y;
    let kk = -1, dm = Infinity;
    for (let k = 0; k < L; k++) { const d = (px[k] - cx) ** 2 + (py[k] - cy) ** 2; if (d < dm) { dm = d; kk = k; } }
    if (dm > (meia + 1) ** 2) continue;
    const a = Math.max(0, kk - 2), b = Math.min(L - 1, kk + 2), tl = Math.hypot(px[b] - px[a], py[b] - py[a]) || 1;
    const tx = (px[b] - px[a]) / tl, ty = (py[b] - py[a]) / tl, dx = cx - px[kk], dy = cy - py[kk];
    const ao = dx * tx + dy * ty;
    if ((kk === 0 && ao < -0.5) || (kk === L - 1 && ao > 0.5)) continue;
    const v = (dx * -ty + dy * tx) * (espelho ? -1 : 1);
    const [nome, col] = pecaEm(f, kk, L), P = PECAS[nome], row = P.e + Math.round(v / f.k);
    if (col < 0 || col >= P.w || P.t[col] < 0 || row < P.t[col] || row > P.b[col]) continue;
    if (dono.has(i)) {
      if (!mae || dono.get(i) !== mae.id || nome !== f.base || col >= ENTRA[nome]) continue;
      tira.add(i);
    }
    dono.set(i, id); celulas.push(i);
    pele.set(i, [nome, col, row]);
  }
  if (mae) mae.celulas = mae.celulas.filter(i => !tira.has(i));
  const raio = Math.round(PECAS[f.tira].e * f.k);
  return { id, ordem, pai, base, raio, eixo, celulas, filhos: [] };
}
// Pinta os ramos: a cor da peça em cada célula; o contorno onde a raiz encosta em outra coisa.
function pintarRaiz(s, ramos, dono, pele, imagens) {
  for (const r of ramos) for (const i of r.celulas) {
    const x = i % W, y = (i - x) / W;
    let borda = false;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (!dono.has(i + dx + dy * W)) borda = true;
    let c;
    if (borda) c = CONTORNO_RAIZ;
    else if (imagens) {
      const [nome, col, row] = pele.get(i), im = imagens[nome], o = (row * im.w + col) * 4;
      c = im.data[o + 3] ? [im.data[o], im.data[o + 1], im.data[o + 2]] : CREME[1];
    } else c = CREME[1];
    pinta(s, x, y, M.RAIZ, { cores: [c], agua: 0 });
  }
}

// op.pele: as peças da raiz carregadas ({nome: {w, h, data}}, PECAS_SEDE), para a cor; sem elas, creme.
export function montarSede(op = {}) {
  const s = cena(W, H), S = SEDE;
  // Céu e solo.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (y < G) pinta(s, x, y, M.AR);
    else solo(s, x, y);
  }
  // O mundo tem fim: pedra escura (a do fundo da fase) nas bordas e embaixo.
  const pedra = { cores: [[22, 18, 16]] };
  caixa(s, 0, W - 1, H - 8, H - 1, M.PEDRA, pedra);
  caixa(s, 0, 1, G, H - 1, M.PEDRA, pedra); caixa(s, W - 2, W - 1, G, H - 1, M.PEDRA, pedra);

  // O lago e a barragem. A barragem: agregado úmido com EPS, 12 de espessura.
  const L = S.lago, B = S.barragem;
  ar(s, L.x0, L.x1, L.y0, L.y1);
  // Teto e parede da direita irregulares, acima da água (a parede da barragem fica reta).
  borda(s, L, 't', 16, 941); borda(s, { ...L, y1: L.agua - 1 }, 'd', 12, 942);
  caixa(s, L.x0, L.x1, L.agua, L.y1, M.AGUA);
  // A câmara do pé da barragem, o poço da calha, a calha, o ninho e a toca.
  const C = S.camara, Q = S.poco, K = S.calha, N = S.ninho, T = S.toca;
  ar(s, C.x0, C.x1, C.y0, C.y1);
  borda(s, C, 'te', 10, 943);
  caixa(s, B.x0, B.x1, B.y0, B.y1, M.AGREGADO, (x, y) => ({ cores: [cor(TEX.AGREGADO, x, y)], eps: I.EPS_VALOR, agua: CAP[M.AGREGADO] }));
  ar(s, Q.x0, Q.x1, Q.y0, Q.y1);
  ar(s, K.x0, K.x1, K.y0, K.y1);
  ar(s, N.x0, N.x1, N.y0, N.y1);
  ar(s, T.x0, T.x1, T.y0, T.y1); ar(s, T.boca[0], T.boca[1], T.y1 + 1, K.y0 - 1);
  // A bacia da ponta.
  const b = S.bacia;
  ar(s, b.x0, b.x1, b.y0, b.estreita - 1);
  ar(s, b.x0, b.x1b, b.estreita, b.y1);
  borda(s, { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 }, 't', 10, 944); borda(s, { ...b, y1: b.y1 - 4 }, 'e', 8, 945);
  // Os poços da superfície (o colêmbolo desce por eles).
  ar(s, S.pocoA[0], S.pocoA[1], G, C.y0 - 1);
  ar(s, S.pocoB[0], S.pocoB[1], G, b.y0 - 1);

  // A raiz: a pivotante do colo até a linha 1 e a lateral que deita no fundo da bacia.
  const dono = new Map(), pele = new Map();
  const pivo = ramo(s, 0, [[S.pivo[0], S.pivo[1]], [S.pivo[0], S.pivo[2]]], FORMA_RAIZ.pivo, 0, -1, 0, dono, pele);
  const lat = ramo(s, 1, S.lateral, FORMA_RAIZ.lateral, 1, 0, S.lateral[0][1] - S.pivo[1], dono, pele, pivo);
  pivo.filhos.push(1);
  pintarRaiz(s, [pivo, lat], dono, pele, op.pele);

  // O Fusarium, na parede da bacia, perto da ponta (cresce, como os da fase).
  const Fu = S.fusario, fus = { id: 1, sol: 5, especie: ESPECIE.FUSARIUM, x: Fu.x, y: Fu.y, celulas: [], pontas: [], tx: 1, ty: 0 };
  for (let y = Fu.y - Fu.ry - 2; y <= Fu.y + Fu.ry + 2; y++) for (let x = Fu.x - Fu.rx - 2; x <= Fu.x + Fu.rx + 2; x++) {
    const i = y * W + x, r = 1 + ((hash(7, x >> 1, y >> 1, 931) % 7) - 3) / 14;
    if (s.mat[i] !== M.AR || ((x - Fu.x) / Fu.rx) ** 2 + ((y - Fu.y) / Fu.ry) ** 2 > r * r) continue;
    colonia(s, x, x, y, y, ESPECIE.FUSARIUM, 5); fus.celulas.push(i);
  }
  fus.n = fus.tamanho = fus.celulas.length;
  const crescem = [{ ...fus, max: S.fusarioMax }];
  // Bactérias no fundo da bacia (os protozoários comem; acordam e se multiplicam com a água).
  // O chão e as paredes da bacia em volta da ponta ficam secos (a ponta só bebe a água que chegar).
  for (let x = b.x0; x <= b.x1b; x++) for (let y = b.y1 + 1; y <= b.y1 + 3; y++)
    pinta(s, x, y, M.AGREGADO, { cores: [cor(TEX.AGREGADO, x, y)], bio: 200, exs: 40, agua: 0 });
  // A terra seca vai SECA células além da bacia: menos, e a umidade da terra em volta chega à ponta
  // pela difusão (a ponta beberia sem a enxurrada).
  for (let y = b.y0 - SECA; y <= b.y1 + SECA; y++) for (let x = b.x0 - SECA; x <= b.x1 + SECA; x++) {
    const m = s.mat[y * W + x];
    if (m !== M.VIDA && m !== M.AR && m !== M.AGUA && m !== M.RAIZ) s.wat[y * W + x] = 0;
  }

  const scene = fechar(s);
  // Os nematoides do ninho: 8 J2 secos, no fundo da cova (enrolados até a água chegar).
  const nematoides = [];
  for (let k = 0; k < 8; k++) nematoides.push({ tipo: J2, x: N.x0 + 4 + k * 4, y: N.y1, ang: 512 });
  // Os ácaros: 3 na toca seca.
  const acaros = [{ x: T.x0 + 4, y: T.y1 }, { x: T.x0 + 10, y: T.y1 }, { x: T.x0 + 16, y: T.y1 }];
  // Os protozoários: 6, no chão da bacia (no seco, viram cisto).
  const tipos = [AMEBA, CILIADO, TESTACEA];
  const protozoarios = Array.from({ length: 6 }, (_, k) => ({ tipo: tipos[k % 3], x: b.x0 + 10 + k * 15, y: b.y1 - 1 }));
  return {
    scene, raizes: [pivo, lat], ponta: 1, crescem, nematoides, acaros, protozoarios,
    colembolo: { x: S.entrada[0], y: S.entrada[1], abrigos: S.abrigos },
    fontes: [
      // A goteira: sempre pingando, uma gota a cada 12 tiques.
      { x: S.goteira[0], y: S.goteira[1] + 1, periodo: 12 },
      // A fonte da marca: só com a marca seca (o lago baixou), uma gota a cada 2 tiques.
      { x: S.fonteMarca[0], y: S.fonteMarca[1] + 1, periodo: 2, marca: S.marca },
    ],
    ladroes: [
      { x0: S.ladraoLago[0], x1: S.ladraoLago[1], y0: S.ladraoLago[2], y1: S.ladraoLago[3] },
      { x0: S.ladraoBacia[0], x1: S.ladraoBacia[1], y0: S.ladraoBacia[2], y1: S.ladraoBacia[3] },
    ],
  };
}

// As opções do mundo: a cena pintada, com a região ativa seguindo a câmera (como na fase) e o fim.
export function sedeOptions(scene, paintedOptions) {
  return { ...paintedOptions(scene), aw: P.ACTIVE_W, ah: P.ACTIVE_H, maxAw: W, maxAh: H, finite: true };
}
