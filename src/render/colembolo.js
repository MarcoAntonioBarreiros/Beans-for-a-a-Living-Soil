import { M } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { CHAO, PAREDE, AR, AGUA, MORTO, TETO, VOLTA } from '../sim/colembolo.js';

// O colêmbolo do J1, pintado célula a célula na camada da vista (como os nematoides): a textura reta
// (colembolo-reto.png, 28 × 9, cabeça à direita) é deformada pela corrente de 7 elos do
// colembolo-elos.json (vértices em s; no máximo 8° por junta). Cada célula da tela pega o elo mais
// próximo e busca a cor em (s ao longo, d perpendicular); o contorno de 1 px é refeito na tela.
// Antenas (4 artículos) e pernas (3 pares, 2 segmentos) são linhas de 1 px, animadas aqui: passada
// em tripé presa ao deslocamento (odômetro da simulação), antenas que sondam à frente ou tocam a
// parede. A fúrcula (lote 12) fica dobrada sob o ventre e estende no salto. Só desenho: nada daqui
// volta para a simulação.
const CONTORNO = [28, 30, 30], PERNA = [176, 176, 170], LONGE = [120, 120, 114], PRATA = [214, 232, 240], AGUA_COR = [77, 143, 153];
const RAD = Math.PI / 180, MAXJ = 8 * RAD, ALTURA = 8;
let T = null;

async function json(url) { const r = await fetch(url); if (!r.ok) throw Error('Não encontrei ' + url); return r.json(); }
export async function carregarColembolo(pixels) {
  const base = './assets/sprites/colembolo/';
  const [reto, dob, est, morto, elos, pecas] = await Promise.all([
    pixels(base + 'colembolo-reto.png'), pixels(base + 'colembolo-furcula-dobrada.png'), pixels(base + 'colembolo-furcula-estendida.png'),
    pixels(base + 'colembolo-morto.png'), json(base + 'colembolo-elos.json'), json(base + 'colembolo.json')]);
  const tr = elos.textura_reta, vs = tr.vertices_s, eixo = tr.eixo_y;
  // Juntas na textura reta: cada elo começa no seu vértice (pivô em x = 0 do elo).
  const elo = nome => elos.elos.findIndex(e => e.nome === nome);
  // A coluna 0 do elo é a do seu vértice arredondado para baixo (os elos se sobrepõem 1 px).
  const em = (nome, p) => [Math.floor(vs[elo(nome)]) + p[0] - elos.elos[elo(nome)].pivo[0] + 0.5, p[1] + 0.5];
  const meta = elos.elos[elo('metatorax')], meso = elos.elos[elo('meso-pro')], cab = elos.elos[elo('cabeca')], abd = elos.elos[elo('abd-iv-vi')];
  T = {
    reto, dob, est, morto, vs, eixo, L: tr.tamanho[0], H: tr.tamanho[1],
    // Quadris (da perna de trás para a da frente) e bases das antenas (a de perto, a de longe).
    quadris: [em('metatorax', meta.pernas.perna_3), em('meso-pro', meso.pernas.perna_2), em('meso-pro', meso.pernas.perna_1)],
    antenas: [em('cabeca', cab.antenas.proxima), em('cabeca', cab.antenas.distante)],
    furcula: em('abd-iv-vi', abd.furcula_base),
    pivoDob: pecas.pecas.furcula.estados.dobrada.pivo, pivoEst: pecas.pecas.furcula.estados.estendida.pivo,
    articulos: pecas.antenas.comprimentos_px, segmentos: pecas.pernas.segmentos_px,
  };
  T.lugares = lugaresPoeira();
}

// E1, B2 — poeirinha (decisão do Marco, 07/12/2026): cada célula de colônia grudada é 1 pixel na cor
// dela (com leve variação de tom), num lugar do corpo todo: as células do miolo da textura (dorso,
// laterais, cabeça, ventre) e os pixels das pernas e das antenas. O lugar sai do id do pontinho
// (ocupado, o seguinte da lista) e fica preso a ele: no corpo, a célula da textura segue a
// deformação, o giro, o espelho e o murchar; nas pernas e antenas, o n-ésimo pixel da linha. Sem halo:
// é pintado como o corpo.
function lugaresPoeira() {
  const L = [], d = T.reto.data, W = T.reto.width;
  const vazio = (X, Y) => X < 0 || Y < 0 || X >= T.L || Y >= T.H || !d[(Y * W + X) * 4 + 3];
  for (let y = 0; y < T.H; y++) for (let x = 0; x < T.L; x++) {
    const k = (y * W + x) * 4;
    if (!d[k + 3]) continue;
    const escuro = d[k] < 60 && d[k + 1] < 60 && d[k + 2] < 60;
    if (escuro && (vazio(x - 1, y) || vazio(x + 1, y) || vazio(x, y - 1) || vazio(x, y + 1))) continue;
    L.push([0, x, y]);
  }
  // Pernas: 6 (as 3 de lá e as 3 de cá, na ordem de calcularMembros); antenas: 2. O pixel 0 é o quadril
  // ou a base (dentro do corpo).
  const perna = Math.round(T.segmentos[0] + T.segmentos[1]), antena = Math.round(T.articulos.reduce((a, b) => a + b, 0));
  for (let k = 0; k < 6; k++) for (let t = 1; t <= perna; t++) L.push([1, k, t]);
  for (let j = 0; j < 2; j++) for (let t = 1; t <= antena; t++) L.push([1, 6 + j, t]);
  return L;
}
let ocupado = new Uint8Array(0);
const poeiraCorpo = [], poeiraMembros = [];
// Reparte os pontinhos pelos lugares (na ordem em que grudaram) e prepara a cor de cada um.
function repartirPoeira(col) {
  poeiraCorpo.length = 0; poeiraMembros.length = 0;
  const pontos = col.pontos ?? [], L = T.lugares, N = L.length;
  if (!pontos.length) return;
  if (ocupado.length < N) ocupado = new Uint8Array(N);
  ocupado.fill(0, 0, N);
  for (const p of pontos) {
    const h = Math.imul(p.id + 1, 2654435761) >>> 0;
    let s = h % N;
    for (let n = 0; n < N && ocupado[s]; n++) s = (s + 1) % N;
    if (ocupado[s]) break;
    ocupado[s] = 1;
    // A cor da colônia; as claras um pouco mais escuras, para aparecer no corpo branco; e um tom de
    // variação (de 86% a 114%).
    const c = p.cor, claro = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 190, v = (claro ? 0.74 : 1) * (0.86 + ((h >>> 16) % 29) / 100);
    const cor = [Math.min(255, Math.round(c[0] * v)), Math.min(255, Math.round(c[1] * v)), Math.min(255, Math.round(c[2] * v))];
    const [tipo, a, b] = L[s];
    (tipo === 0 ? poeiraCorpo : poeiraMembros).push({ a, b, cor });
  }
}
// A linha final da linha y da textura depois de achatar (a que saiu passa para a de baixo).
function linhaFinal(x, y) {
  const S = x < CABECA_X ? tiradasTronco : tiradasCabeca;
  while (S.includes(y) && y < T.H - 1) y++;
  let n = 0;
  for (const r of S) if (r > y) n++;
  return y + n;
}
function pintarPoeiraCorpo() {
  for (const { a: x, b: y, cor } of poeiraCorpo) {
    const q = pix(x, linhaFinal(x, y));
    if (miolo[q]) mistura(q, cor, 1);
  }
}
// Os pixels de poeira das pernas e antenas `quais` (índices de calcularMembros), já desenhadas
// (`px[m]`: os pixels da linha m).
function pintarPoeiraMembros(px, quais, pintar) {
  for (const { a: m, b: t, cor } of poeiraMembros) {
    if (!quais(m) || !px[m]?.length) continue;
    const l = px[m], p = l[Math.min(t, l.length - 1)];
    pintar(p[0], p[1], cor);
  }
}

// Composição na textura reta: fúrcula (dobrada ou estendida, girada em volta do pivô) e o corpo por
// cima. Margem à esquerda e embaixo para a fúrcula estendida. `miolo`: sem o contorno externo.
const OX = 12, CW = 12 + 28 + 2, CH = 16;
const comp = new Uint8Array(CW * CH * 4), miolo = new Uint8Array(CW * CH);
function compor(furcula) {
  comp.fill(0);
  const put = (x, y, img, sx, sy) => {
    if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) return;
    const k = (sy * img.width + sx) * 4;
    if (!img.data[k + 3]) return;
    const X = x + OX, Y = y;
    if (X < 0 || Y < 0 || X >= CW || Y >= CH) return;
    const q = (Y * CW + X) * 4;
    comp[q] = img.data[k]; comp[q + 1] = img.data[k + 1]; comp[q + 2] = img.data[k + 2]; comp[q + 3] = 255;
  };
  const [fx, fy] = T.furcula; // centro da célula da base da fúrcula
  if (furcula <= 0) {
    const [px, py] = T.pivoDob;
    for (let y = 0; y < T.dob.height; y++) for (let x = 0; x < T.dob.width; x++) put(Math.floor(fx - 0.5) - px + x, Math.floor(fy - 0.5) - py + y, T.dob, x, y);
  } else {
    // Estendida: de uma vez para baixo e para trás (bate no chão) e volta ao eixo do corpo no ar.
    const a = (furcula >= 5 ? 55 : furcula >= 3 ? 30 : 8) * RAD, c = Math.cos(a), s = Math.sin(a);
    const [px, py] = T.pivoEst;
    for (let y = -2; y < 14; y++) for (let x = -12; x < 4; x++) {
      // Célula (x, y) relativa à base; gira de volta para a peça (o pivô dela fica sobre a base).
      const ux = c * x - s * y, uy = s * x + c * y;
      put(Math.floor(fx - 0.5) + x, Math.floor(fy - 0.5) + y, T.est, Math.floor(px + 0.5 + ux), Math.floor(py + 0.5 + uy));
    }
  }
  for (let y = 0; y < T.H; y++) for (let x = 0; x < T.L; x++) put(x, y, T.reto, x, y);
  // Miolo: tira o contorno escuro que encosta no vazio (o contorno é refeito depois da deformação).
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const q = y * CW + x;
    miolo[q] = 0;
    if (!comp[4 * q + 3]) continue;
    const escuro = comp[4 * q] < 60 && comp[4 * q + 1] < 60 && comp[4 * q + 2] < 60;
    const vazio = (X, Y) => X < 0 || Y < 0 || X >= CW || Y >= CH || !comp[4 * (Y * CW + X) + 3];
    if (escuro && (vazio(x - 1, y) || vazio(x + 1, y) || vazio(x, y - 1) || vazio(x, y + 1))) continue;
    miolo[q] = 1;
  }
}

// E1, B2 (decisão do Marco, 07/12/2026): as três medidas no próprio corpo, em vez dos tubos. São
// camadas sobre a textura composta do J1 (o desenho aprovado não muda), antes da deformação:
// - energia: o intestino aparece pelo corpo translúcido (linhas TRIPA_Y do tronco, de TRIPA_X0, atrás,
//   a TRIPA_X1, na frente), cheio até a fração energia/VIDA_MAX; cada trecho com a cor do bolo que
//   está ali (o mais antigo atrás, perto da saída); o tubo vazio fica um pouco mais escuro que o corpo;
// - hidratação: hidratado, um brilho molhado no dorso; abaixo de FOSCO, perde o brilho e a cor puxa
//   para um bege acinzentado. "Murchar mais" (decisão do Marco, 07/12/2026): abaixo de MURCHA[0],
//   [1] e [2], o corpo todo achata 1, 2 e 3 linhas (o tronco perde as linhas ACHATA_TRONCO, a
//   cabeça as ACHATA_CABECA, até 2; o ventre e as pernas ficam no lugar e o dorso desce) e a
//   cutícula enruga em listras transversais, mais juntas e mais fortes a cada nível (RUGAS);
// - integridade: uma marca escura na cutícula a cada 1/MARCAS.length perdido; pisca vermelho no dano;
// - a poeirinha de colônia grudada: 1 pixel por célula, pelo corpo todo (ver lugaresPoeira).
const TRIPA_Y = [3, 4], TRIPA_X0 = 2, TRIPA_X1 = 18, ESCURO = [58, 44, 34], FOSCO = 0.6, MURCHA = [0.6, 0.35, 0.15];
// Murchar: linhas que saem, na ordem (tronco: a de baixo do dorso, uma do intestino, o dorso; cabeça:
// as do meio). Rugas por nível de seca: a cada `passo` colunas do tronco, uma listra escura (força
// `f`; sobre o intestino, metade) com uma clara do lado.
const ACHATA_TRONCO = [2, 4, 1], ACHATA_CABECA = [3, 4], CABECA_X = 20;
const RUGAS = [null, { passo: 4, f: 0.38 }, { passo: 3, f: 0.5 }, { passo: 2, f: 0.62 }], RUGA = [86, 78, 68], DOBRA = [238, 232, 220];
let desceCabeca = 0;
const BACO = [176, 166, 146], PISCA = [235, 72, 56], BRILHO = [[10, 1], [11, 1], [12, 1], [13, 1], [14, 1], [22, 1], [23, 1]];
const REFLEXO = [[4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [11, 2], [12, 2], [13, 2], [14, 2], [15, 2], [16, 2], [21, 2], [22, 2], [23, 2], [24, 2]];
// Cada marca: um risco de 3 células (as duas primeiras escuras, a última mais clara).
const MARCAS = [[[13, 1], [14, 2], [15, 3]], [[7, 1], [6, 2], [5, 3]], [[22, 2], [23, 3], [24, 4]], [[10, 5], [11, 4], [12, 3]], [[17, 5], [16, 4], [15, 5]], [[3, 2], [4, 3], [3, 4]]];
const pix = (x, y) => y * CW + x + OX;
const mistura = (q, cor, f) => { for (let k = 0; k < 3; k++) comp[4 * q + k] = Math.round(comp[4 * q + k] * (1 - f) + cor[k] * f); };
const tripaCor = c => [c[0] * 0.55 + ESCURO[0] * 0.45, c[1] * 0.55 + ESCURO[1] * 0.45, c[2] * 0.55 + ESCURO[2] * 0.45];
function medidas(col, tick) {
  const MAX = 10000, h = col.hid / MAX, g = col.integ / MAX, corpo = (x, y) => x < T.L && y < T.H && miolo[pix(x, y)];
  // Hidratação: fosco e murcho.
  if (h < FOSCO) {
    const f = Math.min(1, (FOSCO - h) / FOSCO) * 0.55;
    for (let y = 0; y < T.H; y++) for (let x = 0; x < T.L; x++) if (corpo(x, y)) mistura(pix(x, y), BACO, f);
  }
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
      if (cor) mistura(pix(x, y), cor, 0.92); else mistura(pix(x, y), ESCURO, 0.12);
    }
  }
  // Brilho (hidratado).
  if (h >= FOSCO) {
    for (const [x, y] of BRILHO) if (corpo(x, y)) mistura(pix(x, y), [255, 255, 255], 1);
    for (const [x, y] of REFLEXO) if (corpo(x, y)) mistura(pix(x, y), [196, 226, 246], 0.6);
  }
  // Seca: rugas em listras no tronco (linhas 1 a 5; o colóforo, embaixo, não muda).
  const ruga = RUGAS[seco];
  if (ruga) for (let x = 2; x < CABECA_X - 1; x++) {
    const r = (x - 2) % ruga.passo;
    if (r > 1) continue;
    for (let y = 1; y <= 5; y++) {
      if (!corpo(x, y)) continue;
      const f = TRIPA_Y.includes(y) ? ruga.f * 0.5 : ruga.f;
      if (r === 0) mistura(pix(x, y), RUGA, f); else if (ruga.passo > 2) mistura(pix(x, y), DOBRA, f * 0.5);
    }
  }
  // Integridade: marcas e o piscar.
  const marcas = Math.min(MARCAS.length, Math.floor((1 - g) * MARCAS.length + 0.05));
  for (let m = 0; m < marcas; m++) {
    MARCAS[m].forEach(([x, y], k) => { if (corpo(x, y)) mistura(pix(x, y), k < 2 ? [70, 50, 42] : [120, 94, 80], 0.92); });
  }
  if (col.ferido > 0 && (tick >> 1) & 1) for (let y = 0; y < T.H; y++) for (let x = 0; x < T.L; x++) if (corpo(x, y)) mistura(pix(x, y), PISCA, 0.55);
  // Seca: o corpo achata (por último, levando junto tudo o que foi pintado nele).
  achatar(seco);
  // A poeirinha grudada no corpo (1 pixel por célula de colônia), por cima, já no lugar achatado.
  repartirPoeira(col);
  pintarPoeiraCorpo();
}
// Tira a linha `r` da coluna x da textura composta: o que está acima desce uma linha (o contorno é
// refeito por fora depois da deformação). As linhas saem de cima para baixo, para os índices valerem.
function tirarLinha(x, r) {
  for (let y = r; y > 0; y--) {
    const a = pix(x, y), b = pix(x, y - 1);
    for (let k = 0; k < 4; k++) comp[4 * a + k] = comp[4 * b + k];
    miolo[a] = miolo[b];
  }
  const t = pix(x, 0);
  comp[4 * t + 3] = 0; miolo[t] = 0;
}
let tiradasTronco = [], tiradasCabeca = [];
function achatar(seco) {
  const tronco = ACHATA_TRONCO.slice(0, seco).sort((a, b) => a - b), cabeca = ACHATA_CABECA.slice(0, Math.min(seco, 2)).sort((a, b) => a - b);
  desceCabeca = cabeca.length; tiradasTronco = tronco; tiradasCabeca = cabeca;
  if (!seco) return;
  for (let x = 0; x < T.L; x++) for (const r of x < CABECA_X ? tronco : cabeca) tirarLinha(x, r);
}

// Pose: vértices da corrente (em células do mundo), direção da cabeça (F) e lado do ventre (N).
const NV = 8, vx = new Float64Array(NV), vy = new Float64Array(NV);
const pose = { fx: 1, fy: 0, nx: 0, ny: 1, c: 1 };
const estados = new WeakMap();
const bloqueado = (col, w, x, y, agua) => col.bloq(w, x, y) || (agua && col.aguaEm(w, x, y));
// Distância (passos de 1 célula) de (x, y) na direção (dx, dy) até a primeira célula bloqueada.
function sonda(col, w, x, y, dx, dy, max, agua) {
  for (let t = 0; t <= max; t++) if (bloqueado(col, w, Math.floor(x + dx * t), Math.floor(y + dy * t), agua)) return t;
  return -1;
}
function montar(col, w, st) {
  const cx = col.x / 256, cy = col.y / 256, vs = T.vs, sc = T.L / 2, R = 4;
  let F, c, apoio = true, agua = false;
  if (col.modo === PAREDE) {
    const v = col.vert || -1, L = col.lado;
    F = [0, v]; c = -L * v;
    // Quina de cima: subindo, quando o topo da parede chega perto, o corpo dobra sobre ela aos
    // poucos (a cabeça passa por cima e a cauda sai da parede), e já está deitado quando o casco
    // passa para o chão de cima. `e`: altura do topo acima do centro do casco.
    if (v < 0) {
      const X = Math.floor(cx), Y = Math.floor(cy);
      const parede = y => { for (let k = R - 1; k <= R + 2; k++) if (col.bloq(w, X + L * k, y)) return true; return false; };
      let e = sc + 1;
      for (let t = -R; t <= sc; t++) if (!parede(Y - t)) { e = t; break; }
      const q = Math.max(0, Math.min(1, (sc - e) / (sc + R)));
      if (q > 0) { const a = -Math.PI / 2 + L * q * Math.PI / 2; F = [Math.cos(a), Math.sin(a)]; }
    }
  }
  // Embaixo do beiral: de cabeça para baixo, o ventre para o teto.
  else if (col.modo === TETO) { F = [col.face, 0]; c = -col.face; }
  else if (col.modo === AR || (col.modo === AGUA && col.submerso)) {
    const a = col.modo === AR ? col.ang * 2 * Math.PI / VOLTA : (col.face > 0 ? 0 : Math.PI);
    F = [Math.cos(a), Math.sin(a)]; c = col.modo === AR ? (col.espelho ? -1 : 1) : (col.face > 0 ? 1 : -1); apoio = false;
  } else { F = [col.face, 0]; c = col.face; agua = col.modo === AGUA; }
  // Ângulo da base, suavizado no desenho (a virada para a parede gira o corpo em vez de saltar).
  let alvo = Math.atan2(F[1], F[0]);
  if (st.ang === null || !apoio && col.modo === AR) st.ang = alvo;
  else {
    let d = alvo - st.ang; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    st.ang += Math.max(-0.45, Math.min(0.45, d));
  }
  if (st.c !== c) { st.c = c; st.ang = alvo; }
  const fx = Math.cos(st.ang), fy = Math.sin(st.ang), nx = -c * fy, ny = c * fx;
  pose.fx = fx; pose.fy = fy; pose.nx = nx; pose.ny = ny; pose.c = c;
  // Altura de cada vértice sobre o apoio (no referencial F, N: a ao longo, b para o ventre).
  // O eixo do corpo fica ALTURA células acima do apoio (as pernas aparecem por baixo).
  const b = new Float64Array(NV), a = new Float64Array(NV), nominal = R + 1 - ALTURA;
  for (let i = 0; i < NV; i++) {
    a[i] = vs[i] - sc; b[i] = nominal;
    if (!apoio) { b[i] = 0; continue; }
    const px = cx + fx * a[i] - nx * 3, py = cy + fy * a[i] - ny * 3;
    const t = sonda(col, w, px, py, nx, ny, 12, agua);
    if (t >= 0) b[i] = Math.max(nominal - 3, Math.min(nominal + 3, t - 3 - ALTURA));
  }
  // Ângulo de cada elo pelo relevo, no máximo 8° por junta, do elo do meio para as pontas.
  const ang = new Float64Array(NV - 1), meio = 4;
  const des = k => Math.atan2(b[k + 1] - b[k], a[k + 1] - a[k]);
  ang[meio] = Math.max(-3 * MAXJ, Math.min(3 * MAXJ, des(meio)));
  for (let k = meio + 1; k < NV - 1; k++) ang[k] = Math.max(ang[k - 1] - MAXJ, Math.min(ang[k - 1] + MAXJ, des(k)));
  for (let k = meio - 1; k >= 0; k--) ang[k] = Math.max(ang[k + 1] - MAXJ, Math.min(ang[k + 1] + MAXJ, des(k)));
  // O ponto s = sc (centro do casco) fica na altura média do apoio embaixo dele.
  const bc = (b[meio] + b[meio + 1]) / 2;
  const la = [], lb = [];
  la[meio] = -(sc - vs[meio]) * Math.cos(ang[meio]); lb[meio] = bc - (sc - vs[meio]) * Math.sin(ang[meio]);
  for (let k = meio; k < NV - 1; k++) { la[k + 1] = la[k] + (vs[k + 1] - vs[k]) * Math.cos(ang[k]); lb[k + 1] = lb[k] + (vs[k + 1] - vs[k]) * Math.sin(ang[k]); }
  for (let k = meio - 1; k >= 0; k--) { la[k] = la[k + 1] - (vs[k + 1] - vs[k]) * Math.cos(ang[k]); lb[k] = lb[k + 1] - (vs[k + 1] - vs[k]) * Math.sin(ang[k]); }
  // Encostado: a cabeça (ou a cauda) não entra no sólido; o desenho recua o corpo ao longo de F. O
  // recuo é suavizado no mundo (x, y), não ao longo de F: na quina, quando F gira 90°, o recuo de
  // antes (contra a parede) passa aos poucos para o de agora (contra o chão), em vez de virar um
  // recuo na direção nova e enfiar a cauda no chão.
  let recuo = 0;
  if (apoio) {
    const fr = sonda(col, w, cx + nx * nominal, cy + ny * nominal, fx, fy, sc + 1, agua);
    const tr = sonda(col, w, cx + nx * nominal, cy + ny * nominal, -fx, -fy, sc + 1, agua);
    if (fr >= 0 && fr < sc) recuo = -Math.min(10, sc - fr);
    if (tr >= 0 && tr < sc) recuo += Math.min(10, sc - tr);
  }
  st.rx += Math.max(-2, Math.min(2, fx * recuo - st.rx));
  st.ry += Math.max(-2, Math.min(2, fy * recuo - st.ry));
  for (let i = 0; i < NV; i++) {
    const A = la[i], B = lb[i];
    vx[i] = cx + st.rx + fx * A + nx * B; vy[i] = cy + st.ry + fy * A + ny * B;
  }
}

// Ponto da textura (s, d) → mundo, pelos vértices da corrente.
function ponto(s, d) {
  const vs = T.vs;
  let k = 0;
  while (k < NV - 2 && s > vs[k + 1]) k++;
  const L = vs[k + 1] - vs[k], u = (s - vs[k]) / L;
  const ex = vx[k + 1] - vx[k], ey = vy[k + 1] - vy[k], n = Math.hypot(ex, ey) || 1, c = pose.c;
  return [vx[k] + ex * u + (-ey / n) * d * c, vy[k] + ey * u + (ex / n) * d * c];
}

let cam = new Uint8Array(0), camCor = new Uint8Array(0);
// Pinta o colêmbolo na vista. `tick`: o tique da simulação (para o tremor do salto com descarga).
export function pintarColembolo(view, col, w, tick) {
  if (!T || !view.tints || !col) return;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  const ox = view.x, oy = view.y;
  const cx = col.x / 256, cy = col.y / 256;
  if (cx < ox - 40 || cy < oy - 40 || cx > ox + VW + 40 || cy > oy + VH + 40) return;
  const pintar = (X, Y, cor) => {
    const x = Math.floor(X) - ox, y = Math.floor(Y) - oy;
    if (x < 0 || y < 0 || x >= VW || y >= VH) return;
    const p = (y * VW + x) * 4, agua = data[p] === M.AGUA;
    data[p] = DRAW.CORPO;
    for (let q = 0; q < 3; q++) tints[p + q] = agua ? (cor[q] * 4 + AGUA_COR[q]) / 5 : cor[q];
    if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
  };
  let st = estados.get(col);
  if (!st) { st = { ang: null, c: 0, rx: 0, ry: 0 }; estados.set(col, st); }
  if (col.modo === MORTO) { morto(col, w, pintar); st.ang = null; return; }
  compor(col.furcula);
  medidas(col, tick);
  montar(col, w, st);
  // Tremor do salto com descarga (o corpo se sacode no ápice).
  const tremor = col.sacode > 0 ? ((tick * 7) % 3) - 1 : 0;
  for (let i = 0; i < NV; i++) { vx[i] += tremor * 0.6; vy[i] -= tremor * 0.4; }

  // Caixa na vista.
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < NV; i++) { x0 = Math.min(x0, vx[i]); x1 = Math.max(x1, vx[i]); y0 = Math.min(y0, vy[i]); y1 = Math.max(y1, vy[i]); }
  x0 = Math.floor(x0) - 16; y0 = Math.floor(y0) - 16; x1 = Math.ceil(x1) + 16; y1 = Math.ceil(y1) + 16;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  if (cam.length < bw * bh) { cam = new Uint8Array(bw * bh * 2); camCor = new Uint8Array(bw * bh * 6); }
  cam.fill(0, 0, bw * bh);
  // Lado do ventre: o da pose (c = +1, o ventre à direita de quem vai da cauda para a cabeça).
  const c = pose.c;
  const vs = T.vs;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const px = x0 + x + 0.5, py = y0 + y + 0.5;
    let bd = 1e9, bs = 0, bv = 0;
    for (let e = 0; e < NV - 1; e++) {
      const ax = vx[e], ay = vy[e], ex = vx[e + 1] - ax, ey = vy[e + 1] - ay, Le = Math.hypot(ex, ey) || 1e-6;
      const ux = ex / Le, uy = ey / Le, dx = px - ax, dy = py - ay, u = dx * ux + dy * uy, v = (-dx * uy + dy * ux) * c;
      // As pontas continuam reto (a fúrcula estendida passa da cauda).
      const lo = e === 0 ? -14 : 0, hi = e === NV - 2 ? Le + 2 : Le;
      const uc = Math.min(Math.max(u, lo), hi), dist = Math.hypot(u - uc, v);
      if (dist < bd) { bd = dist; bs = vs[e] + uc * (vs[e + 1] - vs[e]) / Le; bv = uc === u ? v : Math.sign(v || 1) * dist; }
    }
    if (bd > 12) continue;
    const sx = Math.floor(bs) + OX, sy = Math.floor(T.eixo + 0.5 + bv);
    if (sx < 0 || sy < 0 || sx >= CW || sy >= CH) continue;
    const q = sy * CW + sx;
    if (!miolo[q]) continue;
    const k = y * bw + x;
    cam[k] = 1; camCor[3 * k] = comp[4 * q]; camCor[3 * k + 1] = comp[4 * q + 1]; camCor[3 * k + 2] = comp[4 * q + 2];
  }
  // Pernas e antenas do lado de lá (mais escuras), atrás do corpo.
  const membros = calcularMembros(col, w), px = [];
  membros.forEach((m, k) => { if (m.longe) px[k] = linhas(m.pts, LONGE, pintar, col, w); });
  pintarPoeiraMembros(px, k => membros[k].longe, pintar);
  // Corpo e contorno de 1 px por fora do miolo; debaixo d'água, a borda prateada do plastrão.
  const cor = [0, 0, 0];
  const dentro = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && cam[y * bw + x] === 1;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const k = y * bw + x;
    if (cam[k] === 1) { cor[0] = camCor[3 * k]; cor[1] = camCor[3 * k + 1]; cor[2] = camCor[3 * k + 2]; pintar(x0 + x, y0 + y, cor); }
    else if (dentro(x - 1, y) || dentro(x + 1, y) || dentro(x, y - 1) || dentro(x, y + 1)) { cam[k] = 2; pintar(x0 + x, y0 + y, CONTORNO); }
  }
  if (col.submerso) {
    const borda = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && cam[y * bw + x] === 2;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (cam[y * bw + x]) continue;
      if (borda(x - 1, y) || borda(x + 1, y) || borda(x, y - 1) || borda(x, y + 1)) pintar(x0 + x, y0 + y, PRATA);
    }
  }
  membros.forEach((m, k) => { if (!m.longe) px[k] = linhas(m.pts, PERNA, pintar, col, w); });
  pintarPoeiraMembros(px, k => !membros[k].longe, pintar);
}

// Pernas (tripé alternado preso ao odômetro: o pé apoiado não escorrega no chão) e antenas.
function calcularMembros(col, w) {
  const out = [];
  const fx = pose.fx, fy = pose.fy, nx = pose.nx, ny = pose.ny;
  const apoiado = col.modo === CHAO || col.modo === PAREDE || col.modo === TETO || (col.modo === AGUA && !col.submerso);
  const agua = col.modo === AGUA;
  const passo = 4, fase = (col.odo / 256) / passo; // meio ciclo = um passo de `passo` células
  const [s1, s2] = T.segmentos;
  // Perna k (0 trás, 1 meio, 2 frente), lado de cá (perto) e de lá (longe). Tripé: perto 0 e 2 com
  // longe 1; perto 1 com longe 0 e 2.
  for (const longe of [true, false]) for (let k = 0; k < 3; k++) {
    const [hs, hd] = T.quadris[k];
    const [hx, hy] = ponto(hs + (longe ? 0.7 : 0), hd - T.eixo - 0.5 + (longe ? -0.5 : 0));
    const grupo = (k === 1) !== longe ? 1 : 0;
    let p = (fase + grupo) % 2; if (p < 0) p += 2;
    // Pés abertos: o de trás atrás do quadril, o da frente adiante.
    const espalha = [-3, 0.6, 3.6][k] + (longe ? 0.8 : 0);
    let tx, ty;
    if (apoiado) {
      // Pé: no apoio, avançando no balanço (meio ciclo) e parado no mundo no apoio (o outro meio).
      const off = p < 1 ? passo / 2 - p * passo : -passo / 2 + (p - 1) * passo;
      const ergue = p < 1 ? 0 : Math.sin((p - 1) * Math.PI) * 1.6;
      const bx = hx + fx * (espalha + off), by = hy + fy * (espalha + off);
      const t = sonda(col, w, bx, by, nx, ny, 7, agua);
      const d = t >= 0 ? t : 4;
      tx = bx + nx * (d - ergue); ty = by + ny * (d - ergue);
      if (!col.entrada.mx && !col.entrada.my) { tx = bx - fx * off + nx * (d); ty = by - fy * off + ny * (d); }
    } else {
      // No ar: as pernas soltas, um pouco para trás; debaixo d'água remam devagar.
      const bal = Math.sin(fase * Math.PI + k) * 0.8;
      tx = hx + nx * 4 + fx * (espalha * 0.4 - 1 + bal); ty = hy + ny * 4 + fy * (espalha * 0.4 - 1 + bal);
    }
    // Dois segmentos (3 + 3); o joelho sobe para o dorso e para fora: para a frente nas pernas da
    // frente e do meio, para trás na de trás.
    let dx = tx - hx, dy = ty - hy, d = Math.hypot(dx, dy) || 1e-6;
    const L = s1 + s2 - 0.2;
    if (d > L) { tx = hx + dx * L / d; ty = hy + dy * L / d; dx = tx - hx; dy = ty - hy; d = L; }
    const a = (s1 * s1 - s2 * s2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, s1 * s1 - a * a));
    let px = -dy / d, py = dx / d;
    const sk = k === 0 ? -1 : 1, jx = sk * fx - 0.5 * nx, jy = sk * fy - 0.5 * ny;
    if (px * jx + py * jy < 0) { px = -px; py = -py; }
    const kx = hx + dx / d * a + px * h, ky = hy + dy / d * a + py * h;
    out.push({ longe, pts: [hx, hy, kx, ky, tx, ty] });
  }
  // Antenas: andando, sondam à frente (balançam com o passo); paradas, tocam o sólido mais perto.
  const parado = !col.entrada.mx && !col.entrada.my;
  for (let j = 0; j < 2; j++) {
    const [as, ad] = T.antenas[j];
    // A cabeça murcha (desceCabeca linhas): a base da antena desce junto.
    const [bx, by] = ponto(as, ad + desceCabeca - T.eixo - 0.5);
    let base = Math.atan2(fy - ny * 0.45, fx - nx * 0.45);
    if (col.modo === AR) base = Math.atan2(fy - ny * 0.2, fx - nx * 0.2);
    let curva = 6 * RAD;
    if (!parado && col.modo !== AR) base += Math.sin(((col.odo / 256) / 3 + j * 0.5) * Math.PI) * 14 * RAD;
    else if (parado && col.modo !== AR) {
      const alvo = toque(col, w, bx, by, Math.cos(base), Math.sin(base));
      if (alvo) { base = Math.atan2(alvo[1] - by, alvo[0] - bx) + (j ? 5 : -5) * RAD; curva = 2 * RAD; }
      else base += Math.sin(performance.now() / 700 + j) * 5 * RAD;
    }
    // A curva vai para o ventre (sinal c da pose).
    const sg = Math.sign(Math.cos(base) * ny - Math.sin(base) * nx) || 1;
    const pts = [bx, by];
    let x = bx, y = by, an = base;
    for (const l of T.articulos) { x += Math.cos(an) * l; y += Math.sin(an) * l; pts.push(x, y); an += curva * sg; }
    out.push({ longe: j === 1, pts, antena: true });
  }
  return out;
}
// O sólido mais perto na direção de repouso da antena (até 13 células, num cone de uns 40°).
function toque(col, w, bx, by, fx, fy) {
  let melhor = null, bd = 14 * 14;
  for (let dy = -13; dy <= 13; dy++) for (let dx = -13; dx <= 13; dx++) {
    const d2 = dx * dx + dy * dy;
    if (d2 >= bd || dx * fx + dy * fy < 0.77 * Math.sqrt(d2)) continue;
    if (col.bloq(w, Math.floor(bx + dx), Math.floor(by + dy))) { bd = d2; melhor = [bx + dx, by + dy]; }
  }
  return melhor;
}
// Polilinha de 1 px; não entra em célula sólida (a antena e o pé encostam e param). Devolve os pixels
// pintados, em ordem (onde fica a poeirinha).
function linhas(pts, cor, pintar, col, w) {
  const feitos = [];
  for (let i = 0; i + 3 < pts.length; i += 2) {
    let xa = Math.floor(pts[i]), ya = Math.floor(pts[i + 1]);
    const xb = Math.floor(pts[i + 2]), yb = Math.floor(pts[i + 3]);
    const dx = Math.abs(xb - xa), dy = -Math.abs(yb - ya), sx = xa < xb ? 1 : -1, sy = ya < yb ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      if (col.bloq(w, xa, ya)) return feitos;
      const u = feitos[feitos.length - 1];
      if (!u || u[0] !== xa || u[1] !== ya) feitos.push([xa, ya]);
      pintar(xa, ya, cor);
      if (xa === xb && ya === yb) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; xa += sx; }
      if (e2 <= dx) { err += dx; ya += sy; }
    }
  }
  return feitos;
}
// Morto: o sprite fixo (C ventral), apoiado no chão, espelhado conforme o lado para que olhava.
function morto(col, w, pintar) {
  const img = T.morto, cx = col.cx, cy = col.cy, R = 4;
  let chao = cy + R;
  for (let y = cy - 2; y <= cy + 14; y++) if (col.bloq(w, cx, y + 1) || col.aguaEm(w, cx, y + 1)) { chao = y; break; }
  const x0 = cx - (img.width >> 1), y0 = chao - img.height + 1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const sx = col.face > 0 ? x : img.width - 1 - x, k = (y * img.width + sx) * 4;
    if (!img.data[k + 3]) continue;
    pintar(x0 + x, y0 + y, [img.data[k], img.data[k + 1], img.data[k + 2]]);
  }
}
