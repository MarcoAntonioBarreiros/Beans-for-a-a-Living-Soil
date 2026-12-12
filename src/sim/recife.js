import { M, P, CAP, SOL, RECIFE as R, INSUMOS as I, CARGAS as CG, RECIFE_AGUA as RA, ECO_VEG as EV } from './params.js';
import { hash } from './rng.js';
import { RAMPA, cosT, sinT } from './texturas.js';
import { G, rasterizar, assentar, pecaRasteira, gira, caixa } from './plantas.js';
import { gera, colocar, EXTRA27 } from './bacterias.js';

// Recife do solo (etapas G3, G3b e G3c; seção 4 de docs/gerador-fase.md): a pele viva das
// superfícies, como um jardim de coral.
//
// G3c: o recife é um jardim misturado. Cada trecho de chão, parede ou teto recebe um CANTEIRO com 3
// a 5 espécies juntas, por estrato, medidos pelo colêmbolo (~30 células): uma árvore (25 a 45
// células: sinêmio, Stemonitis, Cladonia), arbustos em volta (10 a 20: Aspergillus, Trichoderma em
// pirâmide, musgo alto, tufos de actinomiceto, micélio), flores entre eles (5 a 10: taças de
// líquen, esporângios coloridos, Pilobolus, estrelas de musgo, células de levedura) e o rasteiro
// embaixo (tapetes, almofadas e crostas, o chão do jardim). Na parede, o rasteiro sai como uma
// prateleira, com plantas em cima e um pendente embaixo; no teto, as plantas pendem. O microambiente
// só puxa o sorteio (RECIFE.ELENCO). Cada planta é uma colônia desenhada célula a célula como
// material: tronco que afina, galhos e uma copa com a forma da espécie; as partes de outra cor
// (tronco, pé, chapéu, pontas) são espécies de "parte" da mesma família de cor. Os minerais são o
// material deles (agulhas de GESSO, concreções de OXIDO, montinhos de COPROLITO).
//
// Regras do mosaico: cor por colônia (uma família de 4 tons, com contorno de 1 célula mais escuro em
// volta da silhueta), forma por espécie, mancha mínima e no máximo RECIFE.FAMILIAS famílias de cor por
// tela; de uma a ARVORES_TELA árvores por tela, como marcos.
//
// Durante a partida (classe Recife), só o micélio, o Fusarium e o mixomiceto mudam, e só na região
// ativa. Tudo por hash: a mesma semente dá o mesmo recife.

// Espécies. As de "parte" (ESPORODOQUIO, os troncos, pés, chapéus e pontas) não são colônias: são a
// parte de outra cor de uma colônia, com a família de cor dela no limite por tela (CONTA).
export const ESPECIE = Object.freeze({ MUSGO: 1, TRICHODERMA: 2, LIQUEN: 3, MICELIO: 4, MIXOMICETO: 5, SERRATIA: 6,
  LEVEDURA: 7, ACTINO: 8, FUSARIUM: 9, AGULHA: 10, CONCRECAO: 11, MANGANES: 12, COPROLITO: 13, ESPORODOQUIO: 14,
  SINEMIO: 15, SINEMIO_TRONCO: 16, STEMONITIS: 17, STEMONITIS_PE: 18, CLADONIA: 19, CLADONIA_PONTA: 20,
  ASPERGILLUS: 21, ASPERGILLUS_PE: 22, PILOBOLUS: 23, PILOBOLUS_CHAPEU: 24, ESPORANGIO: 25, ESPORANGIO_PE: 26,
  CAPSULA: 27, TRICHO_EIXO: 28, LEVEDURA_PAREDE: 29,
  // J2 (arsenal: colônias de munição, fora do jardim e do limite de famílias por tela).
  SOLUBILIZADORA: 30, PSEUDOMONAS: 31, BACILLUS: 32, DESNITRIFICANTE: 33, RIZOBIO: 34,
  // Lote 24: as duas plantas que não existiam (plântula; alga, só dentro d'água).
  PLANTULA: 35, ALGA: 36,
  // Dose que vira forma (11/12/2026): o Fusarium que o Trichoderma comeu (cordão murcho do Lote 26).
  MURCHO: 37,
  // Lote 29 (aprovado em 11/12/2026; entra no jogo com o Lote 30): as árvores do jardim, desenho novo (cor carimbada).
  ARV_SINEMIO: 38, ARV_STEMONITIS: 39, PHYCOMYCES: 40 });
export const NOME_ESPECIE = ['', 'musgo', 'Trichoderma (verde)', 'líquen vermelho', 'micélio branco',
  'mixomiceto amarelo (rede)', 'colônia vermelha (Serratia)', 'levedura rosada', 'actinomiceto (pó)', 'Fusarium (tapete roxo)',
  'agulhas de gesso', 'concreção de ferro', 'concreção de manganês', 'montinho de coprólito', 'esporodóquio de Fusarium',
  'sinêmio (feixe de conidióforos de Penicillium)', 'tronco do sinêmio', 'Stemonitis (mixomiceto marrom)', 'pé da Stemonitis',
  'Cladonia (líquen ramificado)', 'ponta vermelha da Cladonia', 'Aspergillus', 'conidióforo do Aspergillus', 'Pilobolus',
  'chapéu do Pilobolus', 'esporângios de mixomiceto', 'pé dos esporângios', 'cápsula do musgo', 'eixo do Trichoderma', 'parede da levedura',
  'solubilizadora de fosfato', 'Pseudomonas fluorescente', 'Bacillus', 'desnitrificante', 'rizóbio (faixa do sulco)',
  'plântula', 'alga em fios', 'Fusarium murcho', 'sinêmio (árvore do Lote 29)', 'Stemonitis (árvore do Lote 29)', 'Phycomyces'];
// Família de cor de cada espécie, no limite por tela (0 = não conta: as peças da cor da própria terra).
// Os esporângios e a rede são mixomicetos amarelos: uma família só.
// As do arsenal (J2) têm família própria, mas ficam fora do limite (são munição; RECIFE.FAMILIAS vale
// para o jardim).
export const CONTA = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 0, 0, 9, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15, 5, 5, 1, 2, 7, 16, 17, 18, 19, 20, 21, 22];
// Os que crescem durante a partida.
// C1 (B3): o tom da água para a vida (recife-agua.js e aqui): 0 molhado (chovendo, ou memória da
// chuva ≥ RECIFE_AGUA.UMIDO), 1 normal, 2 a 4 cada vez mais seco. Sem clima, 1.
export function tomDaAgua(w) {
  const c = w.clima;
  if (!c) return 1;
  if (w.rain > 0) return 0;
  // Pelos dias seguidos sem chuva (params.js, RECIFE_AGUA.DIAS); molhado no primeiro dia depois dela.
  const t = c.semChuva(w), D = RA.DIAS, dia = c.dia;
  if (t < dia && c.molhado() >= RA.UMIDO) return 0;
  return t < D[0] * dia ? 1 : t < D[1] * dia ? 2 : t < D[2] * dia ? 3 : 4;
}
export const CRESCE = [0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// Os que soltam esporos quando tocados (o pó dos conídios).
export const ESPOROS = [0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const E = ESPECIE;
// Material das peças minerais (as outras são VIDA).
const MINERAL = { [E.AGULHA]: M.GESSO, [E.CONCRECAO]: M.OXIDO, [E.MANGANES]: M.OXIDO, [E.COPROLITO]: M.COPROLITO };

const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const fam = (...v) => (v.length === 1 ? [v[0], v[0]] : v).map(l => l.map(hex));
// Famílias de cor dos vivos: [contorno, escuro, médio, claro], duas variantes (a colônia sorteia
// uma). Cor forte, mas fosca. Branco, só o micélio: cada espécie tem o seu matiz, para não se
// confundirem no escuro. As partes finas (pés, eixos, troncos claros) têm contorno mais claro que o
// dos outros: um pé de 2 células é todo contorno e, escuro, sumiria contra o ar.
const FAMILIA = {
  [E.MUSGO]: fam(['#132a10', '#2a5418', '#3f7a22', '#62a234'], ['#1b2c0c', '#44621a', '#648a24', '#8db63a']),
  [E.TRICHODERMA]: fam(['#155846', '#1f7058', '#2a9672', '#5cc296'], ['#175430', '#1f6c44', '#299260', '#56ba86']),
  [E.LIQUEN]: fam(['#3a0f08', '#7e2414', '#a8381c', '#cc5a2c'], ['#3e0b10', '#861e22', '#ae2e2c', '#d4523e']),
  [E.MICELIO]: fam(['#6e6a62', '#b8b2a6', '#dcd7cc', '#f2eee6'], ['#74695a', '#c0b6a0', '#e0d7c2', '#f4eee0']),
  [E.MIXOMICETO]: fam(['#5a4006', '#b88a10', '#dcb01c', '#f4d646'], ['#5e3606', '#bc7812', '#e29e1e', '#f4c646']),
  [E.SERRATIA]: fam(['#3c0612', '#8a0e24', '#bc1a32', '#e24452'], ['#40081a', '#94122e', '#c4203e', '#e8586a']),
  // Levedura: células rosadas, cada uma com a sua parede mais escura (dá para ver as células).
  [E.LEVEDURA]: fam(['#5a2430', '#ae586a', '#d07c8a', '#eca8b0'], ['#562232', '#a8526a', '#c8748e', '#e4a0b4']),
  [E.LEVEDURA_PAREDE]: fam(['#3e1420', '#6e2a3c', '#8a3a4e', '#a44e62'], ['#3a1224', '#682840', '#843654', '#9e4a6a']),
  [E.ACTINO]: fam(['#262c38', '#4a5468', '#687690', '#8e9cb4'], ['#2a2e3a', '#505870', '#707a94', '#96a0b8']),
  [E.FUSARIUM]: fam(['#3a1434', '#7a2e6c', '#a44a8a', '#ca7aac'], ['#3e1a3a', '#84386e', '#ac5890', '#d08ab4']),
  [E.ESPORODOQUIO]: fam(['#4a1c06', '#a4480e', '#d86a1a', '#f29a42'], ['#4e2008', '#aa5010', '#dc7420', '#f4a44c']),
  // Sinêmio (coremium de Penicillium): cabeça de conídios azul-esverdeada ou azul, tronco cor de palha.
  [E.SINEMIO]: fam(['#0c3444', '#185a72', '#2884a0', '#58b0c8'], ['#13284e', '#214a78', '#3470a4', '#6898cc']),
  [E.SINEMIO_TRONCO]: fam(['#5a4222', '#7e6034', '#a8844a', '#ccaa6a'], ['#58401e', '#7a5a2e', '#a07a42', '#c8a062']),
  // Stemonitis: esporoteca cor de ferrugem ou chocolate, pé preto brilhante.
  [E.STEMONITIS]: fam(['#2a1208', '#5e2c14', '#88441e', '#b46a30'], ['#26100a', '#522614', '#7a3c1e', '#a45a2e']),
  [E.STEMONITIS_PE]: fam(['#1c1c22', '#121216', '#2c2c34', '#50505a']),
  // Cladonia: podécios verde-acinzentados, pontas (apotécios) vermelhas.
  [E.CLADONIA]: fam(['#28321e', '#56684a', '#7c9068', '#a6b88c'], ['#2e321e', '#646c48', '#8c9466', '#b4ba88']),
  [E.CLADONIA_PONTA]: fam(['#3c0606', '#8e1212', '#c62020', '#ee4c3c']),
  // Aspergillus: cabeça verde-oliva amarelada (A. flavus), conidióforo cor de palha clara.
  [E.ASPERGILLUS]: fam(['#2c2e08', '#5e6614', '#8a9420', '#b8c23c'], ['#322e08', '#6a5e14', '#968820', '#c4b43c']),
  [E.ASPERGILLUS_PE]: fam(['#6e6448', '#8a7e5c', '#a89c76', '#c8bc92']),
  // Pilobolus: vesícula de vidro (azulada ou amarelada; nada emite luz) e chapéu preto.
  [E.PILOBOLUS]: fam(['#2c3c44', '#507078', '#7c9ca6', '#b0ccd4'], ['#3a3a26', '#6c6a46', '#9c986a', '#ccc69a']),
  [E.PILOBOLUS_CHAPEU]: fam(['#040406', '#0e0e12', '#1c1c22', '#3c3c44']),
  // Esporângios de mixomiceto: amarelos (Trichia) ou amarelo-alaranjados (Hemitrichia), em pés marrons;
  // a mesma família da rede (o rosa é da levedura).
  [E.ESPORANGIO]: fam(['#4c3404', '#a47c0e', '#d6aa18', '#f4d040'], ['#4e2a06', '#ae6a12', '#dc921e', '#f6be4a']),
  [E.ESPORANGIO_PE]: fam(['#3a2414', '#4e301c', '#664028', '#7e5236']),
  [E.CAPSULA]: fam(['#5a2a0e', '#6c3010', '#9c4c1a', '#c87232']),
  [E.TRICHO_EIXO]: fam(['#2c6a50', '#4a8a6c', '#76b296', '#a2d2ba']),
  // Arsenal (J2). Solubilizadora: pêssego-âmbar. Pseudomonas: verde vivo (a única que brilha: o verde
  // é o sinal da pioverdina). Bacillus: ocre-creme, borda rugosa. Desnitrificante: azul-anil fosco.
  // Rizóbio: creme-rosado, mucoso (sem chegar ao branco, que é do micélio; o rosa vivo é da levedura).
  [E.SOLUBILIZADORA]: fam(['#4c2410', '#a8582a', '#d88446', '#f4b276'], ['#4a2a0e', '#a66424', '#d6903c', '#f2bc6a']),
  [E.PSEUDOMONAS]: fam(['#0c3818', '#1c7a30', '#36b84c', '#9cf08a']),
  [E.BACILLUS]: fam(['#4a3a1a', '#9a7e46', '#c6a86a', '#e8d29a']),
  [E.DESNITRIFICANTE]: fam(['#12183a', '#28346e', '#3c4c92', '#6272b2']),
  [E.RIZOBIO]: fam(['#5a3a36', '#a87a70', '#c89888', '#dcb2a2']),
};
const CINZA = fam(['#202020', '#505050', '#707070', '#909090'])[0];
// Minerais: concreção de manganês (preta-arroxeada) e ferro (a rampa das concreções do G1b).
const MANGANES = ['#0c080a', '#1a1218', '#2a1e26', '#3e2e38', '#54404c'].map(hex);
const HUMUS = [51, 35, 26];

const forte = (c, out, o) => {
  const l = (c[0] * 77 + c[1] * 150 + c[2] * 29) >> 8, k = R.COR_FORTE;
  out[o] = l + (((c[0] - l) * k) >> 8); out[o + 1] = l + (((c[1] - l) * k) >> 8); out[o + 2] = l + (((c[2] - l) * k) >> 8);
};

// Lote 24 (aprovado pelo Marco em 11/12/2026): a vegetação nova tem a cor do desenho, chapada por
// parte, como na peça; nada de contorno, brilho ou sombra por fórmula. A cor carimbada de cada célula
// fica na camada `vcor` do mundo: (espécie << 24) | rgb. Sem ela (a célula nasceu de outro jeito: um
// pedaço que caiu e pegou, a borda que incha com a água), a cor da parte principal da espécie (PLANA).
// Os efeitos que mudam a cor (seca longa, ácido, fogo) partem desta cor.
const PLANA = [];
for (const [e, c] of [[E.MUSGO, '#3f7a22'], [E.LIQUEN, '#d86a1a'], [E.MICELIO, '#dcd7cc'], [E.SERRATIA, '#bc1a32'], [E.FUSARIUM, '#a44a8a'],
  [E.CLADONIA, '#7c9068'], [E.CLADONIA_PONTA, '#c62020'], [E.ASPERGILLUS, '#2884a0'], [E.ASPERGILLUS_PE, '#a89c76'],
  [E.PILOBOLUS, '#7c9ca6'], [E.PILOBOLUS_CHAPEU, '#34343e'], [E.ESPORANGIO, '#d6aa18'], [E.ESPORANGIO_PE, '#664028'],
  [E.CAPSULA, '#9c4c1a'], [E.PLANTULA, '#4caf50'], [E.ALGA, '#36b26a'], [E.TRICHODERMA, '#2a9672'], [E.TRICHO_EIXO, '#4a8a6c'],
  // Lote 27: as bactérias do arsenal como colônia de placa (cor do desenho); o Fusarium murcho (Lote 26).
  [E.SOLUBILIZADORA, '#a8582a'], [E.PSEUDOMONAS, '#1c7a30'], [E.BACILLUS, '#9a7e46'], [E.DESNITRIFICANTE, '#28346e'], [E.RIZOBIO, '#a87a70'],
  [E.MURCHO, '#5e4e5a'], [E.ESPORODOQUIO, '#d86a1a'],
  // Lote 29: as árvores (a parte principal: o feixe do sinêmio, a esporoteca do Stemonitis, o pé do Phycomyces).
  [E.ARV_SINEMIO, '#7e6034'], [E.ARV_STEMONITIS, '#88441e'], [E.PHYCOMYCES, '#c8b070']]) PLANA[e] = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
// A espécie é da vegetação do Lote 24 (cor carimbada).
export const carimbada = e => PLANA[e] !== undefined;
// O valor da camada vcor para a espécie e e a cor rgb.
export const vcorDe = (e, r, g, b) => ((e << 24) | (r << 16) | (g << 8) | b) >>> 0;

// Cor de uma célula viva, pela vizinhança na própria colônia (mesmo `sol` e mesma família de cor,
// com as partes): contorno (célula da borda da silhueta com corpo atrás dela), luz de cima à
// esquerda logo dentro da borda, sombra embaixo à direita, miolo médio. Fio de uma célula (sem corpo
// atrás) fica claro. A cor vem da espécie da própria célula (a parte), e cada espécie tem o seu
// padrão no miolo. Só depende do estado: serve ao gerador e à partida.
export function tomVida(mat, sol, solk, W, i, out, o = 0, base = null) {
  const s = sol[i], k = solk[i], c = CONTA[k], f = FAMILIA[k]?.[s & 1] ?? CINZA;
  const pl = PLANA[k];
  if (pl) {
    const v = base ? base[i] : 0;
    if (v && (v >>> 24) === k) { out[o] = (v >>> 16) & 255; out[o + 1] = (v >>> 8) & 255; out[o + 2] = v & 255; }
    else { out[o] = pl[0]; out[o + 1] = pl[1]; out[o + 2] = pl[2]; }
    return out;
  }
  const eh = j => mat[j] === M.VIDA && sol[j] === s && CONTA[solk[j]] === c;
  const L = eh(i - 1), Rt = eh(i + 1), U = eh(i - W), D = eh(i + W);
  let t;
  if ((!L && Rt) || (L && !Rt) || (!U && D) || (U && !D)) t = 0;
  else if (!L || !U) t = 3;
  else if (!eh(i - 2) || !eh(i - 2 * W)) t = 3;
  else if (!eh(i + 2) || !eh(i + 2 * W)) t = 1;
  else t = 2;
  const x = i % W, y = (i - x) / W;
  if (t >= 2) {
    const h = hash(s, x, y, 330);
    if (k === E.MUSGO && t === 2 && (x + s) % 3 === 0) t = 1;
    // Actinomiceto: pó (pontilhado claro e escuro no miolo todo). Cabeças de conídios: pó mais fino.
    else if (k === E.ACTINO) t = (h & 3) === 0 ? 3 : (h & 3) === 1 ? 1 : t;
    else if ((k === E.ASPERGILLUS || k === E.SINEMIO) && t === 2) t = (h & 7) === 0 ? 3 : (h & 7) === 1 ? 1 : t;
    else if ((k === E.FUSARIUM || k === E.CLADONIA) && t === 2 && (h & 7) === 0) t = 3;
    else if (k === E.LIQUEN && t === 2 && (h & 7) === 0) t = 1;
    // Stemonitis: a rede do capilício (pontos escuros em diagonal).
    else if (k === E.STEMONITIS && t === 2 && (x + 2 * y + s) % 5 === 0) t = 1;
    // Bacillus: superfície rugosa (pontos escuros); rizóbio: mucoso (reflexos claros).
    else if (k === E.BACILLUS && t === 2 && (h & 3) === 0) t = 1;
    else if (k === E.RIZOBIO && t === 2 && (h & 7) === 0) t = 3;
  }
  forte(f[t], out, o);
  return out;
}
// Cor do miolo da espécie (variante da colônia `sol`): a da colônia em voo (o jato do colóforo).
export function corEspecie(e, sol, out = [0, 0, 0]) {
  if (PLANA[e]) { out[0] = PLANA[e][0]; out[1] = PLANA[e][1]; out[2] = PLANA[e][2]; return out; }
  forte((FAMILIA[e]?.[sol & 1] ?? CINZA)[2], out, 0);
  return out;
}
// Detrito: o pedaço que se solta da colônia é matéria orgânica (morta), escurecida.
export const detrito = (r, g, b) => [(r * 3 + HUMUS[0] * 5) >> 3, (g * 3 + HUMUS[1] * 5) >> 3, (b * 3 + HUMUS[2] * 5) >> 3];
// Recolore a célula viva i e as vivas a até 2 células (depois de a colônia crescer ou perder uma
// célula). `cr`, `cg`, `cb`: camadas de cor; `base`: a camada vcor (a cor carimbada, Lote 24).
const tmp = [0, 0, 0];
export function recolorir(mat, sol, solk, cr, cg, cb, W, H, i, base = null) {
  const x0 = i % W, y0 = (i - x0) / W;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = x0 + dx, y = y0 + dy;
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue;
    const j = y * W + x;
    if (mat[j] !== M.VIDA) continue;
    tomVida(mat, sol, solk, W, j, tmp, 0, base);
    cr[j] = tmp[0]; cg[j] = tmp[1]; cb[j] = tmp[2];
  }
}

// Microambientes (onde o canteiro caiu). O elenco de cada um está em RECIFE.ELENCO, por estrato.
const AMB = Object.freeze({ LUZ_SOLO: 0, LUZ_PALHA: 1, MO: 2, RAIZ: 3, TETO_MO: 4, UMIDO: 5, SECO: 6, GALERIA: 7,
  B: 8, B_GESSO: 9, B_UMIDO: 10, PE: 11, FUNDO: 12 });
export const NOME_AMB = ['superfície (solo, com luz)', 'palhada (com luz)', 'matéria orgânica', 'canal de raiz morta',
  'teto ou parede perto de matéria orgânica', 'parede ou chão úmido', 'parede ou teto seco', 'chão de galeria de minhoca',
  'horizonte B', 'horizonte B perto de gesso', 'horizonte B úmido (lente)', 'pé-de-grade', 'fundo'];
const ELENCO_DE = ['luz', 'palha', 'mo', 'mo', 'mo', 'umido', 'seco', 'galeria', 'b', 'gesso', 'b', 'b', 'fundo'];
// Tipos de planta: a espécie (a família de cor), onde pode ficar (1 = chão, 2 = parede, 4 = teto,
// 8 = vira prateleira na parede) e a meia largura do envelope para a altura A (em células).
const TIPO = {
  sinemio: { e: E.SINEMIO, onde: 5, meia: A => Math.ceil(A * 0.26) + 1 },
  stemonitis: { e: E.STEMONITIS, onde: 5, meia: A => Math.ceil(A * 0.28) + 4 },
  cladonia: { e: E.CLADONIA, onde: 1, meia: A => Math.ceil(A * 0.36) + 2 },
  aspergillus: { e: E.ASPERGILLUS, onde: 7, meia: A => Math.ceil(A * 0.5) + 3 },
  musgo: { e: E.MUSGO, onde: 1, meia: A => Math.ceil(A * 0.3) + 7 },
  actino: { e: E.ACTINO, onde: 7, meia: A => Math.ceil(A * 0.5) + 2 },
  micelio: { e: E.MICELIO, onde: 7, meia: () => 12 },
  tacas: { e: E.LIQUEN, onde: 1, meia: () => 12 },
  esporangios: { e: E.ESPORANGIO, onde: 7, meia: () => 12 },
  pilobolus: { e: E.PILOBOLUS, onde: 1, meia: () => 9 },
  estrela: { e: E.MUSGO, onde: 1, meia: () => 9 },
  levedura: { e: E.LEVEDURA, onde: 7, meia: A => Math.ceil(A * 0.45) + 3 },
  tapete: { e: E.MUSGO, onde: 1 }, almofada: { e: E.MUSGO, onde: 1 },
  liquen: { e: E.LIQUEN, onde: 15 }, fusarium: { e: E.FUSARIUM, onde: 15 },
  serratia: { e: E.SERRATIA, onde: 15 }, po: { e: E.ACTINO, onde: 15 }, rede: { e: E.MIXOMICETO, onde: 7 },
  agulhas: { e: E.AGULHA, onde: 7 }, concrecao: { e: E.CONCRECAO, onde: 7 }, manganes: { e: E.MANGANES, onde: 7 },
  monte: { e: E.COPROLITO, onde: 1 },
};
// Zonas das sementes (índice de RECIFE.CANTEIROS): 0 = superfície com luz; 1 a 5 = ZONA de fase.js.
export const NOME_ZONA_RECIFE = ['superfície com luz', 'camada de superfície', 'horizonte A', 'pé-de-grade', 'horizonte B', 'fundo'];
const REDE_CEU = 1, REDE_ANECICA = 2, REDE_ENDOGICA = 3, REDE_RAIZ = 4, PALHA = 0x30;
const ZONA_SUP = 1, ZONA_PE = 3, ZONA_B = 4, ZONA_FUNDO = 5;
const N4 = [[0, 1], [0, -1], [-1, 0], [1, 0]];
const N8 = [[0, 1], [0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
const popcount = v => { let n = 0; for (; v; v &= v - 1) n++; return n; };
// Direção (1/64 de volta, y para baixo) da normal (nx, ny) da superfície.
const rumo = (nx, ny) => ny > 0 ? 16 : ny < 0 ? 48 : nx > 0 ? 0 : 32;
const APOIO = ['', 'chão', 'parede', '', 'teto'];

// Semeia o recife na fase gerada (g: o Gerador de fase.js, depois da validação v). Escreve material,
// cor, `sol`, `solk`, água e ancoragem das células novas; não toca no caminho com folga nem nos
// abrigos que a validação achou. Devolve o resumo, os canteiros e as colônias que crescem durante a
// partida.
// antigos (só as bancadas): pesos extras {planta: {tipo: peso}, rasteira: {tipo: peso}} para tipos que
// saíram da fase no Lote 24 (sinemio, stemonitis, actino, levedura, rede, po), com o desenho antigo.
// opcoes.eco (Lote 30): os canteiros de jardim com a estrutura de ecossistema (dona, moita, tapete, luz por porte).
export function semearRecife(g, v, antigos = null, opcoes = {}) {
  const { W, H, mat, wat, rgb, anchor, rede, seed } = g, N = W * H;
  const sol = g.sol = new Uint8Array(N), solk = g.solk = new Uint8Array(N);
  const dono = new Int32Array(N), proibido = new Uint8Array(N);
  let n = 0;
  const rnd = canal => hash(seed, n++, 1, canal);
  const faixa = ([a, b]) => a + rnd(301) % (b + 1);
  // Fora do alcance do recife: o caminho com folga (quadrado de FOLGA em cada ponto) e os abrigos.
  const S = v.folga, meia = S >> 1;
  const veda = (x0, y0, w, h) => { for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) proibido[y * W + x] = 1; };
  for (let k = 0; k < v.caminho.length; k += 2) veda(v.caminho[k] - meia - 4, v.caminho[k + 1] - meia - 4, S + 8, S + 8);
  for (const a of v.abrigos) veda(a.x, a.y, a.w, a.h);
  // Topo do sólido em cada coluna (o que está acima disso vê o céu).
  const topo = new Int32Array(W);
  for (let x = 0; x < W; x++) { let y = 0; while (y < H && mat[y * W + x] === M.AR) y++; topo[x] = y; }
  // Sólido que serve de substrato: não é ar, nem borda do mundo, nem peça do próprio recife.
  const firme = j => mat[j] !== M.AR && !dono[j];
  const livre = (x, y) => x >= 2 && y >= 2 && x < W - 2 && y < H - 2;
  const superficie = i => { for (const [dx, dy] of N4) if (firme(i + dx + dy * W)) return true; return false; };
  const umidade = j => CAP[mat[j]] ? Math.floor(wat[j] * 256 / CAP[mat[j]]) : 0;
  const conta = (x0, y0, r, m) => {
    let c = 0;
    for (let y = Math.max(0, y0 - r); y <= Math.min(H - 1, y0 + r); y++) for (let x = Math.max(0, x0 - r); x <= Math.min(W - 1, x0 + r); x++) if (mat[y * W + x] === m) c++;
    return c;
  };
  // Superfícies, por zona.
  const listas = [[], [], [], [], [], []];
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    const i = y * W + x;
    if (mat[i] !== M.AR || proibido[i] || !superficie(i)) continue;
    const z = rede[i] === REDE_CEU ? (y < topo[x] ? 0 : -1) : Math.max(ZONA_SUP, g.zona(x, y));
    if (z >= 0) listas[z].push(i);
  }
  // Microambiente da semente (célula de ar i): o apoio (chão, teto ou parede), a luz, a faixa, a
  // matéria orgânica e a umidade em volta.
  const ambiente = i => {
    const x = i % W, y = (i - x) / W;
    let nx = 0, ny = 0, j = -1;
    for (const [dx, dy] of N4) { const k = i + dx + dy * W; if (firme(k)) { j = k; nx = -dx; ny = -dy; break; } }
    if (j < 0) return null;
    const chao = ny < 0, teto = ny > 0, r = rede[i] & 15;
    let a;
    if (rede[i] === REDE_CEU) a = rede[j] === PALHA ? AMB.LUZ_PALHA : AMB.LUZ_SOLO;
    else {
      const z = g.zona(x, y);
      if (z === ZONA_FUNDO) a = AMB.FUNDO;
      else if (z === ZONA_PE) a = AMB.PE;
      else if (z === ZONA_B) a = conta(x, y, R.GESSO_RAIO, M.GESSO) ? AMB.B_GESSO : umidade(j) >= 200 ? AMB.B_UMIDO : AMB.B;
      else if (r === REDE_RAIZ) a = AMB.RAIZ;
      else if (chao && (r === REDE_ANECICA || r === REDE_ENDOGICA)) a = AMB.GALERIA;
      else if (mat[j] === M.ORGANICA || rede[j] === PALHA) a = AMB.MO;
      else if (conta(x, y, R.MO_RAIO, M.ORGANICA) >= R.MO_MIN) a = chao ? AMB.MO : AMB.TETO_MO;
      else {
        const u = umidade(j) + (chao ? R.UMIDO_CHAO : teto ? -R.UMIDO_CHAO : 0);
        a = u < R.SECO || (z === ZONA_SUP && !chao) ? AMB.SECO : AMB.UMIDO;
      }
    }
    return { a, nx, ny, chao, teto, j };
  };

  // Famílias por tela: máscara de famílias vistas por cantos de janela (grade de FAMILIA_PASSO); e,
  // na mesma grade, quantas árvores cada janela vê.
  const PS = R.FAMILIA_PASSO, WW = P.CAMERA_LARGURA, WH = P.TELA_ALTURA;
  const GA = Math.ceil(W / PS) + 1, GB = Math.ceil(H / PS) + 1, mascara = new Uint32Array(GA * GB), arvores = new Uint8Array(GA * GB);
  const cantos = (x0, y0, x1, y1, f) => {
    const a0 = Math.max(0, Math.ceil((x0 - PS - WW + 1) / PS)), a1 = Math.min(GA - 1, Math.floor(x1 / PS));
    const b0 = Math.max(0, Math.ceil((y0 - PS - WH + 1) / PS)), b1 = Math.min(GB - 1, Math.floor(y1 / PS));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (f(b * GA + a) === false) return false;
    return true;
  };
  const cabe = (fa, x0, y0, x1, y1, lim = R.FAMILIAS) => !fa || cantos(x0, y0, x1, y1, c => (mascara[c] & (1 << fa)) !== 0 || popcount(mascara[c]) < lim);

  // Desenho da colônia: células pegas (ainda ar no material) e, em cada uma, a parte (espécie de cor)
  // ou, nos minerais, a cor.
  let id = 0, cel = [], cores = [];
  const pegavel = (x, y) => livre(x, y) && mat[y * W + x] === M.AR && !dono[y * W + x] && !proibido[y * W + x];
  const pega = (x, y, c = null) => {
    if (!pegavel(x, y)) return false;
    const i = y * W + x;
    dono[i] = id; cel.push(i); cores.push(c);
    return true;
  };
  const nossa = (x, y) => livre(x, y) && dono[y * W + x] === id;
  // Superfície para a crosta: ar pegável encostado em substrato.
  const encosta = i => { for (const [dx, dy] of N4) if (firme(i + dx + dy * W)) return true; return false; };
  // Disco (bola) de raio r: pega o que der; devolve quantas pegou.
  const disco = (cx, cy, r, corDe = null) => {
    let k = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + r) continue;
      if (pega(cx + dx, cy + dy, corDe ? corDe(dx, dy) : null)) k++;
    }
    return k;
  };
  // Linha de 4-vizinhança, a partir de (x, y), na direção (dx, dy).
  const passo = (x, y, dx, dy) => {
    if (dx && dy && !nossa(x + dx, y) && !pega(x + dx, y)) { if (!nossa(x, y + dy) && !pega(x, y + dy)) return false; }
    return nossa(x + dx, y + dy) || pega(x + dx, y + dy);
  };

  // --- Rasteiros e peças minerais (G3, G3b) -------------------------------------------------------
  // Crosta: espalha pela superfície a partir da semente (alcance r com bordas lobadas) e engrossa
  // para fora até `esp` células no meio, afinando para a borda em domo (uma colônia, não um fio).
  const dist = new Int32Array(N).fill(-1), visitados = [];
  const crosta = (s, r, esp, canal) => {
    const fila = [s], aceitas = [], quer = new Map();
    dist[s] = 0; visitados.push(s);
    for (let q = 0; q < fila.length; q++) {
      const c = fila[q], x = c % W, y = (c - x) / W, lim = Math.max(1, (r * (150 + ruido(seed, x, y, 5, canal))) >> 8);
      if (dist[c] > lim) continue;
      aceitas.push(c); quer.set(c, 1 + Math.floor((esp - 1) * (lim * lim - dist[c] * dist[c]) / (lim * lim)));
      for (const [dx, dy] of N8) {
        const k = c + dx + dy * W;
        if (dist[k] >= 0 || !pegavel(x + dx, y + dy) || !encosta(k)) continue;
        dist[k] = dist[c] + 1; visitados.push(k); fila.push(k);
      }
    }
    for (const c of visitados) dist[c] = -1;
    visitados.length = 0;
    let borda = [];
    for (const c of aceitas) if (pega(c % W, (c - c % W) / W)) borda.push(c);
    for (let camada = 2; camada <= esp; camada++) {
      const prox = [];
      for (const c of borda) {
        const t = quer.get(c);
        if (t < camada) continue;
        const x = c % W, y = (c - x) / W;
        for (const [dx, dy] of N4) if (pega(x + dx, y + dy)) { const k = c + dx + dy * W; quer.set(k, t); prox.push(k); }
      }
      borda = prox;
    }
    return aceitas;
  };
  // Tufo ramificado (micélio): base redonda e ramos que saem pela normal, afinando, com ramos de
  // ramo. Guarda as pontas, que crescem durante a partida.
  const tufo = (x0, y0, nx, ny, pontas, A = 0) => {
    const bx = x0 + nx, by = y0 + ny;
    disco(bx, by, 2);
    const ramo = (x, y, dir, L, prof) => {
      let px = (x << 10) + 512, py = (y << 10) + 512, cx = x, cy = y;
      for (let t = 0; t < L; t++) {
        if (t % 2 === 1) dir = (dir + (rnd(311) % 3) - 1) & 63;
        px += cosT(dir); py += sinT(dir);
        const ax = px >> 10, ay = py >> 10;
        if (ax === cx && ay === cy) continue;
        if (!passo(cx, cy, Math.sign(ax - cx), Math.sign(ay - cy))) break;
        cx = ax; cy = ay;
        // Engrossa no primeiro terço (o cordão que sai da base).
        if (t < L / 3) pega(cx + (ny ? 1 : 0), cy + (nx ? 1 : 0));
        if (prof < 1 && t % 5 === 2 && rnd(312) % 3 === 0) ramo(cx, cy, (dir + (rnd(313) & 1 ? 11 : -11)) & 63, L >> 1, prof + 1);
      }
      if (pontas.length < R.MICELIO_PONTAS) pontas.push({ i: cy * W + cx, dir, falhas: 0 });
    };
    const k = faixa(R.TUFO_RAMOS), base = rumo(nx, ny);
    // Como planta (A > 0), os ramos medem até a altura do estrato.
    for (let r = 0; r < k; r++) ramo(bx, by, (base + (rnd(314) % 25) - 12) & 63, A ? Math.max(4, A - 3 - rnd(315) % 3) : faixa(R.TUFO_COMP), 0);
  };
  // Almofada (musgo): domo de largura L e altura A sobre o chão, acompanhando o terreno; com
  // `capsulas`, uma ou duas cápsulas em haste fina. Com A pequeno e L grande, é o tapete baixo.
  // Devolve o alto de cada coluna ([x, y]).
  const almofada = (x0, y0, L, A, capsulas) => {
    const meio = L >> 1, alto = [];
    for (let dx = -meio; dx <= meio; dx++) {
      const x = x0 + dx;
      let y = y0;
      for (let q = 0; q < 4 && livre(x, y) && mat[y * W + x] !== M.AR; q++) y--;
      for (let q = 0; q < 4 && livre(x, y + 1) && mat[(y + 1) * W + x] === M.AR; q++) y++;
      if (!livre(x, y) || !firme((y + 1) * W + x)) continue;
      const f = 1 - (2 * dx / (L + 1)) ** 2, h = Math.max(1, Math.round(A * Math.sqrt(Math.max(0, f))) + (hash(seed, x, y, 315) % 3) - 1);
      let q = 0;
      while (q < h && pega(x, y - q)) q++;
      if (q) alto.push([x, y - q + 1]);
    }
    const caps = capsulas ? rnd(316) % 3 : 0;
    for (let c = 0; c < caps && alto.length > 2; c++) {
      const [x, y] = alto[1 + rnd(317) % (alto.length - 2)], hh = 3 + rnd(318) % 4;
      let q = 1;
      while (q <= hh && pega(x, y - q, E.CAPSULA)) q++;
      if (q > hh) { pega(x + 1, y - hh, E.CAPSULA); pega(x, y - hh - 1, E.CAPSULA); pega(x + 1, y - hh - 1, E.CAPSULA); }
    }
    return alto;
  };
  // Tufo de hastes em estrela (musgo, a flor do musgo): base baixa e, dela, hastes com folhinhas dos
  // dois lados, alternadas (3 de largura), e uma estrela de folhas no alto.
  const estrela = (x0, y0) => {
    const alto = almofada(x0, y0, faixa(R.ESTRELA_L), 1, false);
    for (let k = 1 + rnd(360) % 2; k < alto.length - 1; k += 5 + rnd(361) % 2) {
      const [x, y] = alto[k], A = faixa(R.ESTRELA_H);
      let q = 1;
      for (; q <= A && pega(x, y - q); q++) pega(x + (q & 1 ? -1 : 1), y - q);
      if (q <= A) continue;
      const t = y - A;
      pega(x - 1, t - 1); pega(x, t - 1); pega(x + 1, t - 1); pega(x - 2, t); pega(x + 2, t);
    }
  };
  // Ponto de saída na face de fora da colônia, a partir da célula c da superfície: anda pela normal
  // enquanto for colônia.
  const fora = (c, nx, ny) => {
    let x = c % W, y = (c - x) / W;
    for (let q = 0; q < 12 && nossa(x + nx, y + ny); q++) { x += nx; y += ny; }
    return [x, y];
  };
  // Bolas encostadas por fora da colônia, espaçadas ao longo da superfície `aceitas` (os lobos da
  // roseta, os esporodóquios do Fusarium, os esporos do Trichoderma). `marca`: espécie das células da
  // bola (parte de outra cor da mesma colônia), ou null; bola com marca que não deu 3 células é desfeita.
  const bolhas = (aceitas, nx, ny, k, rr, marca = null) => {
    for (let b = 0; b < k && aceitas.length; b++) {
      const [x, y] = fora(aceitas[((2 * b + 1) * aceitas.length / (2 * k)) | 0], nx, ny), r = faixa(rr), antes = cel.length;
      disco(x + nx * r, y + ny * r, r, marca && (() => marca));
      if (marca && cel.length - antes < 3) {
        for (let q = antes; q < cel.length; q++) dono[cel[q]] = 0;
        cel.length = antes; cores.length = antes;
      }
    }
  };
  // Cacho: bolas que se tocam, a primeira encostada na parede.
  const cacho = (x0, y0, nx, ny, [nMin, nVar], [rMin, rVar], corDe = null) => {
    const bolas = [], k = nMin + rnd(322) % (nVar + 1);
    for (let b = 0; b < k; b++) {
      const r = rMin + rnd(323) % (rVar + 1);
      let cx, cy;
      if (!b) { cx = x0 + nx * r; cy = y0 + ny * r; }
      else if (!bolas.length) break;
      else {
        const p = bolas[rnd(324) % bolas.length], dir = (rumo(nx, ny) + (rnd(325) % 33) - 16) & 63, d = p.r + r - 1;
        cx = p.x + Math.round(cosT(dir) * d / 1024); cy = p.y + Math.round(sinT(dir) * d / 1024);
      }
      if (disco(cx, cy, r, corDe && ((dx, dy) => corDe(dx, dy, r)))) bolas.push({ x: cx, y: cy, r });
    }
  };
  // Rede (mixomiceto): película sobre a superfície e arcos que saem dela e voltam (a rede).
  const rede_ = (s, nx, ny) => {
    const aceitas = crosta(s, faixa(R.REDE_R), 3, 340), arcos = faixa(R.REDE_ARCOS);
    for (let a = 0; a < arcos && aceitas.length > 6; a++) {
      const p = aceitas[rnd(341) % aceitas.length], px = p % W, py = (p - px) / W;
      let q = -1;
      for (let t = 0; t < 12; t++) {
        const c = aceitas[rnd(342) % aceitas.length], d = Math.abs(c % W - px) + Math.abs(((c - c % W) / W) - py);
        if (d >= 6 && d <= 14) { q = c; break; }
      }
      if (q < 0) continue;
      arco(px, py, q % W, (q - q % W) / W, nx, ny, 3 + rnd(343) % 4, pega, nossa);
    }
  };
  // Agulhas de gesso: leque de prismas retos de 2 células, facetados (face clara em cima ou à
  // esquerda, face escura do outro lado, ponta fina e clara, base escura).
  const veio = RAMPA.veio, baseGesso = [110, 66, 22], faceEscura = [150, 96, 34];
  const agulhas = (x0, y0, nx, ny) => {
    const k = faixa(R.AGULHAS), base = rumo(nx, ny);
    for (let a = 0; a < k; a++) {
      const dir = (base + (rnd(326) % 29) - 14) & 63, L = faixa(R.AGULHA_COMP);
      let px = (x0 << 10) + 512, py = (y0 << 10) + 512, cx = x0, cy = y0;
      pega(cx, cy, baseGesso);
      for (let t = 1; t <= L; t++) {
        px += cosT(dir); py += sinT(dir);
        const ax = px >> 10, ay = py >> 10;
        if (ax === cx && ay === cy) continue;
        const c = t >= L - 1 ? veio[3] : ((t >> 2) & 1) ? veio[3] : veio[2];
        const dx = Math.sign(ax - cx), dy = Math.sign(ay - cy);
        if (dx && dy && !nossa(cx + dx, cy) && !pega(cx + dx, cy, veio[2])) break;
        if (!nossa(ax, ay) && !pega(ax, ay, c)) break;
        // A face escura: embaixo, se a agulha deita; à direita, se ela fica em pé.
        if (t < L - 1) {
          const deita = Math.abs(cosT(dir)) > Math.abs(sinT(dir));
          pega(ax + (deita ? 0 : 1), ay + (deita ? 1 : 0), t < 2 ? baseGesso : faceEscura);
        }
        cx = ax; cy = ay;
      }
    }
  };
  // Bolinhas (concreções de ferro e de manganês): bola escura com reflexo em cima à esquerda.
  const corBola = ramp => (dx, dy, rr) => {
    const d = dx * dx + dy * dy;
    return d > (rr - 1) * (rr - 1) + 1 ? ramp[0] : ramp[Math.max(1, Math.min(4, 2 + Math.round(-(dx + dy) / Math.max(1, rr))))];
  };
  // Montinho de coprólito no chão da galeria: pelotas ovais de tamanhos diferentes, largadas uma a
  // uma perto do meio; cada uma para no que encontra embaixo (o chão ou outra pelota). Sai um monte
  // irregular, sem fileiras.
  const monte = (x0, y0) => {
    const k = faixa(R.MONTE_PELOTAS), S = R.MONTE_ESPALHA;
    // Primeira célula livre acima do chão (ou da pilha) na coluna x; null se não há chão perto.
    const apoio = x => {
      let y = y0;
      for (let q = 0; q < 4 && livre(x, y) && mat[y * W + x] !== M.AR; q++) y--;
      for (let q = 0; q < 4 && livre(x, y + 1) && mat[(y + 1) * W + x] === M.AR && !nossa(x, y + 1); q++) y++;
      if (!livre(x, y + 1) || (!firme((y + 1) * W + x) && !nossa(x, y + 1))) return null;
      while (nossa(x, y)) y--;
      return y;
    };
    for (let p = 0; p < k; p++) {
      const rx = 2 + rnd(364) % 2, ry = rx - 1 + (rnd(365) % 3 === 0 ? 1 : 0), cx = x0 + (rnd(366) % (2 * S + 1)) - S;
      const dentro = (dx, dy) => dx * dx * ry * ry + dy * dy * rx * rx <= rx * rx * ry * ry + rx * ry;
      // A pelota desce até a primeira coluna dela encostar no apoio.
      let cy = null;
      for (let dx = -rx; dx <= rx; dx++) {
        const a = apoio(cx + dx);
        if (a === null) continue;
        let fundo = 0;
        while (dentro(dx, fundo + 1)) fundo++;
        if (cy === null || a - fundo < cy) cy = a - fundo;
      }
      if (cy === null) continue;
      for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
        if (!dentro(dx, dy)) continue;
        const borda = !dentro(dx - 1, dy) || !dentro(dx + 1, dy) || !dentro(dx, dy - 1) || !dentro(dx, dy + 1);
        const t = borda ? 1 : Math.max(2, Math.min(6, 4 - Math.round((dx * ry + dy * rx) * 3 / (2 * rx * ry))));
        pega(cx + dx, cy + dy, RAMPA.copro[t]);
      }
    }
  };
  // Prateleira (G3c): o rasteiro sai da parede como uma bancada (grossa junto à parede, afinando, com
  // a ponta virada para cima), presa por uma crosta curta na parede. Devolve o alto da bancada, onde
  // as plantas ficam ([x, y] da primeira célula de ar acima), e o fundo dela ([x, y] logo abaixo).
  const prateleira = (s, x0, y0, nx, canal) => {
    crosta(s, 3, 2, canal);
    const L = faixa(R.PRATELEIRA_L), T0 = faixa(R.PRATELEIRA_ESP), alto = [], baixo = [];
    for (let u = 0; u < L; u++) {
      const t = Math.max(2, Math.round(T0 - (T0 - 2) * u / Math.max(1, L - 1))), sobe = u >= L - 2 ? 1 : 0, x = x0 + nx * u;
      let ok = 0;
      for (let k = 0; k < t; k++) if (pega(x, y0 - sobe + k) || nossa(x, y0 - sobe + k)) ok++;
      if (ok < t) break;
      alto.push([x, y0 - sobe - 1]); baixo.push([x, y0 - sobe + t]);
    }
    return { alto, baixo };
  };

  // --- Plantas (G3c) ------------------------------------------------------------------------------
  // Quadro local de uma planta: a base (bx, by) é a primeira célula de ar junto ao apoio; u cresce
  // para longe do apoio (ux, uy) e v vai para o lado. Eixos da grade: a conta é exata.
  const quadro = (bx, by, ux, uy) => ({ bx, by, ux, uy, vx: -uy, vy: ux });
  const qx = (q, u, v) => q.bx + Math.round(u) * q.ux + Math.round(v) * q.vx;
  const qy = (q, u, v) => q.by + Math.round(u) * q.uy + Math.round(v) * q.vy;
  const pL = (q, u, v, p) => pega(qx(q, u, v), qy(q, u, v), p);
  const lL = (q, u, v) => pegavel(qx(q, u, v), qy(q, u, v));
  // Carimbo de largura w em (u, v): quadrado, de cantos cortados a partir de 4.
  const carimbo = (q, u, v, w, p) => {
    const a = (w - 1) >> 1, b = w >> 1, U = Math.round(u), V = Math.round(v);
    for (let du = -a; du <= b; du++) for (let dv = -a; dv <= b; dv++) {
      if (w >= 4 && (du === -a || du === b) && (dv === -a || dv === b)) continue;
      pL(q, U + du, V + dv, p);
    }
  };
  // Traço grosso por uma curva de Bézier de 2º grau de (u0, v0) a (u2, v2), controle (u1, v1), com
  // a largura indo de w0 a w2 (o tronco que afina).
  const traco = (q, u0, v0, u1, v1, u2, v2, w0, w2, p) => {
    const T = 2 * Math.max(2, Math.ceil(Math.abs(u2 - u0) + Math.abs(v2 - v0)));
    let pu = null, pv = null, pw = null;
    for (let t = 0; t <= T; t++) {
      const a = (T - t) * (T - t), b = 2 * (T - t) * t, c = t * t, D = T * T;
      const u = Math.round((a * u0 + b * u1 + c * u2) / D), vv = Math.round((a * v0 + b * v1 + c * v2) / D);
      const w = Math.round(w0 + (w2 - w0) * t / T);
      if (u === pu && vv === pv && w === pw) continue;
      carimbo(q, u, vv, w, p); pu = u; pv = vv; pw = w;
    }
  };
  // Elipse (semieixos ru ao longo de u e rv para o lado) e bola.
  const elipse = (q, uc, vc, ru, rv, p) => {
    const U = Math.round(uc), V = Math.round(vc);
    for (let du = -ru; du <= ru; du++) for (let dv = -rv; dv <= rv; dv++)
      if (du * du * rv * rv + dv * dv * ru * ru <= ru * ru * rv * rv + ru * rv) pL(q, U + du, V + dv, p);
  };
  const bola = (q, uc, vc, r, p) => elipse(q, uc, vc, r, r, p);
  // Pé: liga a base ao apoio. Nas colunas de largura w em volta de (0, v), desce (−u) pelo ar até
  // encostar no chão (ou no tapete), no máximo 4 células.
  const ancora = (q, v, w, p) => {
    const a = (w - 1) >> 1, b = w >> 1;
    for (let dv = -a; dv <= b; dv++) for (let u = -1; u >= -4 && lL(q, u, v + dv); u--) pL(q, u, v + dv, p);
  };
  // Base baixa que junta as hastes de um tufo (as hastes ficam numa colônia só).
  const base = (q, v0, v1, p) => { for (let v = v0; v <= v1; v++) { pL(q, 0, v, p); pL(q, 1, v, p); } ancora(q, v0, v1 - v0 + 1, p); };

  // Cada planta sorteia a sua arquitetura: uma de 3 ou 4 variantes da espécie e, dentro dela, curva
  // do pé, quantas hastes ou cabeças, ângulos e alturas. Assim duas plantas da mesma espécie não saem
  // iguais (o jardim não é carimbo).
  const qual = n => rnd(400) % n;
  const entre = (a, b) => a + rnd(401) % (b - a + 1);
  const sinal = () => (rnd(402) & 1 ? 1 : -1);
  // Direção (u, v) de um ângulo em 1/64 de volta, 0 = ao longo de u.
  const du = a => cosT(a & 63) / 1024, dv = a => sinT(a & 63) / 1024;
  // Tronco: curva de (0, 0) a (ut, vt), com o meio deslocado `dobra` para o lado, afinando de w0 a
  // w1, com o pé alargado e ancorado. Na árvore em J (j ≠ 0), sai da parede de lado e sobe.
  const tronco = (q, ut, vt, dobra, w0, w1, p, j = 0) => {
    if (j) traco(q, 0, 0, 0, j * 0.8, ut, vt, w0, w1, p);
    else traco(q, 0, 0, ut / 2, vt / 2 + dobra, ut, vt, w0, w1, p);
    carimbo(q, 0, 0, w0 + 2, p);
    ancora(q, 0, w0 + 2, p);
  };
  // Haste fina (2 células) de (u0, v0) a (u1, v1), curvada `dobra` para o lado no meio.
  const haste = (q, u0, v0, u1, v1, dobra, p, w = 2) => traco(q, u0, v0, (u0 + u1) / 2, (v0 + v1) / 2 + dobra, u1, v1, w, w, p);

  // Árvores. `j`: árvore em J, que sai da parede (para o lado v) e sobe; 0 = em pé.
  // Sinêmio (coremium de Penicillium): feixe de hifas que afina, com a cabeça de conídios
  // azul-esverdeados em clava alongada e calombuda (como uma taboa, mais comprida que larga), em
  // vassoura (o feixe se abre em fios com tufos na ponta) ou bifurcado (duas ou três clavas num
  // tronco só).
  const clava = (q, uc, vc, ru, rv) => {
    elipse(q, uc, vc, ru, rv, E.SINEMIO);
    const nb = Math.max(2, Math.round(ru * 0.8));
    for (let k = 0; k < nb; k++) {
      const f = k / (nb - 1) - 0.5, s = k & 1 ? 1 : -1, cu = Math.sqrt(Math.max(0, 1 - 4 * f * f));
      bola(q, uc + f * ru * 1.6, vc + s * rv * cu, 1, E.SINEMIO);
    }
    pL(q, uc + ru + 1, vc, E.SINEMIO);
  };
  const sinemio = (q, A, j = 0) => {
    const f = qual(A >= 20 ? 3 : 2), w0 = A >= 34 ? 6 : A >= 20 ? 5 : 3, dobra = entre(-3, 3), lado = j + entre(-2, 2);
    if (f === 0) {
      const ru = Math.max(3, Math.min(11, Math.round(A * entre(20, 28) / 100))), rv = Math.max(2, Math.min(6, Math.round(A * 0.13)));
      const ut = Math.max(2, A - 2 * ru - 2), uc = ut + ru + 1;
      clava(q, uc, lado, ru, rv);
      for (let k = -2; k <= 2; k++) traco(q, ut - 3, lado, ut, lado + k, uc - (ru >> 1), lado + Math.round(k * rv * 0.32), 2, 2, E.SINEMIO_TRONCO);
      tronco(q, ut, lado, dobra, w0, 3, E.SINEMIO_TRONCO, j);
      return j ? 'sinêmio em J' : 'sinêmio em clava';
    }
    if (f === 1) {
      const ut = Math.round(A * entre(50, 60) / 100), n = A >= 20 ? entre(7, 11) : entre(5, 7), abre = entre(6, 9), L = A - ut - 2, fios = [];
      for (let k = 0; k < n; k++) {
        const a = Math.round((k / (n - 1) - 0.5) * 2 * abre) + entre(-1, 1), l = L * entre(70, 100) / 100;
        fios.push([ut + l * du(a), lado + l * dv(a), a]);
      }
      for (const [u, vv] of fios) bola(q, u, vv, 2, E.SINEMIO);
      for (const [u, vv, a] of fios) traco(q, ut - 1, lado, ut + (u - ut) * 0.4, lado + (vv - lado) * 0.25, u, vv, 2, 2, E.SINEMIO_TRONCO);
      tronco(q, ut, lado, dobra, w0, 4, E.SINEMIO_TRONCO, j);
      return j ? 'sinêmio em J' : 'sinêmio em vassoura';
    }
    const ut = Math.round(A * entre(40, 50) / 100), n = entre(2, 3), ru = Math.max(3, Math.round(A * 0.14)), rv = Math.max(2, Math.round(A * 0.07)) + entre(0, 1);
    const cabecas = [];
    for (let k = 0; k < n; k++) {
      const a = Math.round((k / (n - 1) - 0.5) * entre(14, 20)), l = A - ut - 2 * ru - 1 - (k === 1 && n === 3 ? 0 : entre(0, 4));
      cabecas.push([ut + l * du(a), lado + l * dv(a)]);
    }
    for (const [u, vv] of cabecas) clava(q, u + ru, vv, ru, rv);
    for (const [u, vv] of cabecas) traco(q, ut - 1, lado, (ut + u) / 2, (lado + vv) / 2, u, vv, 4, 3, E.SINEMIO_TRONCO);
    tronco(q, ut, lado, dobra, w0, 4, E.SINEMIO_TRONCO, j);
    return j ? 'sinêmio em J' : 'sinêmio bifurcado';
  };
  // Stemonitis: tufo de esporângios marrons em charuto, em pés pretos que saem de um hipotalo comum;
  // feixe apertado, leque aberto ou acenando (as pontas tombam para o lado).
  const stemonitis = (q, A) => {
    const f = qual(3), k = f === 0 ? entre(4, 7) : entre(3, 5), passoB = f === 0 ? 2 : 2.6, abre = f === 1 ? entre(16, 24) / 100 : entre(4, 9) / 100;
    const pes = [], tomba = sinal();
    for (let j = 0; j < k; j++) {
      const off = j - (k - 1) / 2, v0 = Math.round(off * passoB), Aj = A - Math.round(Math.abs(off) * entre(2, 4)) - rnd(373) % 4;
      const inc = off * abre, s = Math.round(Aj * entre(22, 36) / 100), vs = v0 + inc * s, vt = v0 + inc * (Aj - 2), w = rnd(374) % 3 ? 4 : 3;
      if (f === 2) traco(q, s + 1, vs, Aj - 1, vs + inc * (Aj - s), Aj - 4, vt + tomba * entre(4, 7), w, w, E.STEMONITIS);
      else traco(q, s + 1, vs, (s + Aj) / 2, (vs + vt) / 2, Aj - 2, vt, w, w, E.STEMONITIS);
      pes.push([v0, s, vs]);
    }
    for (const [v0, s, vs] of pes) traco(q, 1, v0, s / 2, (v0 + vs) / 2, s + 1, vs, 2, 2, E.STEMONITIS_PE);
    const m = Math.round((k - 1) * passoB / 2) + 2;
    elipse(q, 0, 0, 1, m, E.STEMONITIS_PE);
    ancora(q, -m, 2 * m + 1, E.STEMONITIS_PE);
    return ['feixe', 'leque', 'acenando'][f];
  };
  // Cladonia: líquen ramificado (podécios que se dividem em dois, às vezes em três), afinando, com
  // pontas vermelhas; ou com taças de borda vermelha nas pontas; ou coral (mais fino e mais dividido).
  const cladonia = (q, A, j = 0) => {
    const f = qual(3), niveis = f === 2 ? 4 : 3, giro = entre(4, 7), w0 = f === 2 ? 4 : A >= 32 ? 5 : 4;
    const ponta = (u, vv) => {
      if (f !== 1) { bola(q, u, vv, f === 2 ? 1 : 2, E.CLADONIA_PONTA); return; }
      // Taça: 4 e 6 de largura, com a borda vermelha (as pontas da boca).
      for (let d = -1; d <= 2; d++) pL(q, u + 1, vv + d - 1, E.CLADONIA);
      for (let d = -2; d <= 3; d++) pL(q, u + 2, vv + d - 1, d < -1 || d > 2 ? E.CLADONIA_PONTA : E.CLADONIA);
      pL(q, u + 3, vv - 3, E.CLADONIA_PONTA); pL(q, u + 3, vv + 2, E.CLADONIA_PONTA);
    };
    const ramo = (u, vv, ang, len, w, prof) => {
      const u2 = u + len * du(ang), v2 = vv + len * dv(ang);
      if (prof === 0) ponta(u2, v2);
      traco(q, u, vv, (u + u2) / 2, (vv + v2) / 2 + entre(-1, 1), u2, v2, w, Math.max(2, w - 1), E.CLADONIA);
      if (prof === 0) return;
      const filhos = rnd(375) % 4 === 0 ? [-giro - 2, 0, giro + 2] : [-giro, giro];
      for (const da of filhos) ramo(u2, v2, (ang >> 1) + da + entre(-1, 1), len * entre(60, 75) / 100, Math.max(2, w - 1), prof - 1);
    };
    ramo(0, 0, j ? Math.sign(j) * 12 : entre(-2, 2), A * (f === 2 ? 0.32 : 0.4), w0, niveis);
    carimbo(q, 0, 0, w0 + 2, E.CLADONIA);
    ancora(q, 0, w0 + 2, E.CLADONIA);
    return j ? 'ramificada em J' : ['ramificada', 'com taças', 'coral'][f];
  };
  // Arbustos. Aspergillus: conidióforos de alturas diferentes, de pé curvo, com cabeças em
  // dente-de-leão (vesícula e cadeias de conídios em raios), em coluna (a cadeia de conídios sobe
  // como uma coluna), ou em buquê (muitos pés finos abertos em leque, cabeças pequenas).
  const raios = (q, u, vv, r, n) => { for (let a = 0; a < 64; a += n) for (let d = r + 1; d <= r + 2; d++) pL(q, u + d * du(a), vv + d * dv(a), E.ASPERGILLUS); };
  const aspergillus = (q, A) => {
    const f = qual(3), cab = [];
    if (f === 2) {
      const k = entre(4, 6), abre = entre(8, 13);
      for (let j = 0; j < k; j++) {
        const a = Math.round((j / (k - 1) - 0.5) * 2 * abre), l = A - 3 - entre(0, Math.round(A * 0.35));
        cab.push([l * du(a), l * dv(a), 2, entre(-2, 2)]);
      }
      for (const [u, vv, r] of cab) { bola(q, u, vv, r, E.ASPERGILLUS); raios(q, u, vv, r, 6); }
    } else {
      const k = entre(1, 3), r0 = A >= 15 ? entre(3, 5) : 3;
      for (let j = 0; j < k; j++) {
        const s = j === 0 ? 0 : (j & 1 ? -1 : 1), r = j === 0 ? r0 : Math.max(2, r0 - 1), alto = f === 1 ? 2 * r + 3 : r + 2;
        cab.push([A - alto - j * entre(1, 4), s * (r0 + r + entre(1, 3)), r, entre(-3, 3)]);
      }
      for (const [u, vv, r] of cab) {
        if (f === 0) { bola(q, u, vv, r, E.ASPERGILLUS); raios(q, u, vv, r, entre(3, 5)); }
        else { bola(q, u, vv, 2, E.ASPERGILLUS); elipse(q, u + r + 1, vv, r + 1, Math.max(2, r - 1), E.ASPERGILLUS); }
      }
    }
    for (const [u, vv, r, dobra] of cab) haste(q, 1, 0, u - (f === 1 ? 2 : r), vv, dobra, E.ASPERGILLUS_PE);
    carimbo(q, 0, 0, 4, E.ASPERGILLUS_PE);
    ancora(q, 0, 4, E.ASPERGILLUS_PE);
    return ['dente-de-leão', 'colunar', 'buquê'][f];
  };
  // Musgo alto: touceira de caulículos com folhinhas alternadas (2 de largura) e roseta no alto,
  // alguns com esporófito (seta avermelhada e cápsula); reta, em leque ou arqueada.
  const musgoAlto = (q, A, j, pontas, mw = 99) => {
    const f = qual(3), k = cabeQuantas(entre(3, 7), mw, 5, 3), abre = f === 1 ? entre(18, 28) / 100 : entre(4, 12) / 100, arco = sinal();
    for (let jj = 0; jj < k; jj++) {
      const off = jj - (k - 1) / 2, v0 = Math.round(off * entre(2, 3)), inc = off * abre, spor = rnd(381) % 3 === 0, L = entre(3, 5);
      const Aj = A - Math.round(Math.abs(off) * 2) - rnd(383) % 4 - (spor ? L + 3 : 0);
      let vv = v0;
      for (let u = 0; u <= Aj; u++) {
        vv = Math.round(v0 + inc * u + (f === 2 ? arco * 5 * (u / Math.max(1, Aj)) ** 2 : 0));
        pL(q, u, vv, E.MUSGO);
        if (u >= 2 && (f !== 1 || u % 3)) pL(q, u, vv + ((u + jj) & 1 ? -1 : 1), E.MUSGO);
      }
      pL(q, Aj + 1, vv - 1, E.MUSGO); pL(q, Aj + 1, vv, E.MUSGO); pL(q, Aj + 1, vv + 1, E.MUSGO); pL(q, Aj, vv - 2, E.MUSGO); pL(q, Aj, vv + 2, E.MUSGO);
      if (spor) {
        for (let u = Aj + 2; u < Aj + 2 + L; u++) pL(q, u, vv, E.CAPSULA);
        elipse(q, Aj + 2 + L, vv + (off < 0 ? -1 : 1), 1, 1, E.CAPSULA);
      }
    }
    const m = Math.round((k - 1) * 1.5) + 1;
    base(q, -m, m, E.MUSGO);
    return ['touceira', 'leque', 'arqueado'][f];
  };
  // Actinomiceto: domo de pó com espinhos (cadeias de esporos de ponta virada), couve-flor (domos
  // de tamanhos diferentes empilhados) ou hastes com espirais na ponta.
  const actinoTufo = (q, A) => {
    const f = qual(3);
    if (f === 1) {
      const n = entre(5, 8);
      elipse(q, 0, 0, 2, Math.round(A * 0.35), E.ACTINO);
      for (let k = 0; k < n; k++) {
        const a = Math.round((k / (n - 1) - 0.5) * 22) + entre(-2, 2), r = entre(2, Math.max(3, Math.round(A * 0.22))), l = A - r - entre(1, Math.round(A * 0.4));
        bola(q, l * du(a), l * dv(a), r, E.ACTINO);
        traco(q, 0, 0, l * du(a) / 2, l * dv(a) / 2, l * du(a), l * dv(a), 3, 3, E.ACTINO);
      }
      return 'couve-flor';
    }
    if (f === 2) {
      const n = entre(3, 5);
      for (let k = 0; k < n; k++) {
        const a = Math.round((k / Math.max(1, n - 1) - 0.5) * 22) + entre(-2, 2), l = A - 3 - entre(0, Math.round(A * 0.3));
        const u = l * du(a), vv = l * dv(a);
        // A espiral: anel de raio 2 com a abertura do lado de fora.
        for (let b = 0; b < 64; b += 4) if (b < 40 || b > 52) pL(q, u + 2 * du(b), vv + 2 * dv(b) * (a >= 0 ? 1 : -1), E.ACTINO);
        haste(q, 0, 0, u - 2, vv, entre(-2, 2), E.ACTINO);
      }
      elipse(q, 0, 0, 2, entre(4, 6), E.ACTINO);
      return 'espirais';
    }
    const rv = Math.max(4, Math.round(A * entre(35, 45) / 100)), ru = Math.max(3, Math.round(A * 0.3)), k = entre(4, 7);
    elipse(q, 0, 0, ru, rv, E.ACTINO);
    for (let jj = 0; jj < k; jj++) {
      const a = Math.round((jj - (k - 1) / 2) * 26 / k) + entre(-1, 1), su = ru * du(a), sv = rv * dv(a);
      const L = Math.max(2, A - ru - 2 - rnd(385) % 3 - Math.abs(a) / 3), eu = su + L * du(a), ev = sv + L * dv(a), g = a >= 0 ? 1 : -1;
      traco(q, su, sv, (su + eu) / 2, (sv + ev) / 2, eu, ev, 3, 2, E.ACTINO);
      pL(q, eu + 1, ev + g, E.ACTINO); pL(q, eu + 1, ev + 2 * g, E.ACTINO); pL(q, eu, ev + 2 * g, E.ACTINO);
    }
    ancora(q, 0, 2 * rv + 1, E.ACTINO);
    return 'espinhos';
  };
  // Levedura: células ovais, cada uma com a sua parede (mais escura), em brotamento: cadeia que se
  // ramifica (pseudo-hifa), cacho de células ou roseta de cadeias curtas; brotos pequenos aqui e ali.
  const celula = (q, uc, vc, ru, rv) => {
    const U = Math.round(uc), V = Math.round(vc), dentro = (a, b) => a * a * rv * rv + b * b * ru * ru <= ru * ru * rv * rv + ru * rv;
    for (let a = -ru; a <= ru; a++) for (let b = -rv; b <= rv; b++) {
      if (!dentro(a, b)) continue;
      const borda = !dentro(a - 1, b) || !dentro(a + 1, b) || !dentro(a, b - 1) || !dentro(a, b + 1);
      pL(q, U + a, V + b, borda ? E.LEVEDURA_PAREDE : E.LEVEDURA);
    }
  };
  // Célula alongada ao longo do ângulo a (semieixos `lon` ao longo, `lar` de lado), a partir de (u, v):
  // devolve a outra ponta dela.
  const celulaEm = (q, u, vv, a, lon, lar) => {
    const uc = u + du(a) * lon, vc = vv + dv(a) * lon, aoLongoU = Math.abs(du(a)) >= Math.abs(dv(a));
    celula(q, uc, vc, aoLongoU ? lon : lar, aoLongoU ? lar : lon);
    if (rnd(404) % 3 === 0) { const s = sinal(); celula(q, uc + du(a + 16 * s) * (lar + 2), vc + dv(a + 16 * s) * (lar + 2), 2, 2); }
    return [u + du(a) * (2 * lon - 1), vv + dv(a) * (2 * lon - 1)];
  };
  const levedura = (q, A) => {
    const f = qual(3);
    if (f === 0) {
      const cadeia = (u, vv, a, n, prof) => {
        for (let c = 0; c < n; c++) {
          const [u2, v2] = celulaEm(q, u, vv, a, entre(4, 5), entre(3, 4));
          if (prof > 0 && c < n - 1 && rnd(405) % 3 === 0) cadeia(u2, v2, a + sinal() * entre(9, 14), n - c - 1, prof - 1);
          u = u2; vv = v2; a += entre(-4, 4);
        }
      };
      cadeia(0, 0, entre(-3, 3), Math.max(1, Math.round(A / 8)), 2);
      return 'cadeia';
    }
    if (f === 1) {
      const cs = [[3, 0, 3]];
      celula(q, 3, 0, 3, 3);
      for (let k = 0; k < Math.round(A * 0.8); k++) {
        const [pu, pv, pr] = cs[rnd(406) % cs.length], a = entre(-14, 14), r = entre(3, 4), d = pr + r;
        const u = pu + d * du(a), vv = pv + d * dv(a);
        if (u + r > A || Math.abs(vv) > A * 0.6) continue;
        celula(q, u, vv, r, r + (rnd(407) & 1)); cs.push([u, vv, r]);
      }
      return 'cacho de células';
    }
    const n = entre(3, 5);
    celula(q, 3, 0, 3, 4);
    for (let k = 0; k < n; k++) {
      let u = 3, vv = 0, a = Math.round((k / (n - 1) - 0.5) * 32);
      for (let c = 0; c < Math.max(1, Math.round(A / 9)); c++) [u, vv] = celulaEm(q, u, vv, a, 4, 3);
    }
    return 'roseta de células';
  };
  // Flores. Taças vermelhas de líquen: taças em pés de 2 células (4, 6 e 8 de largura, com a boca);
  // trombetas (o pé se abre aos poucos até a boca); ou em escadinha (uma taça nasce da borda de outra).
  const cabeQuantas = (k, mw, larg, passo) => Math.max(1, Math.min(k, 1 + Math.floor(Math.max(0, 2 * mw + 1 - larg) / passo)));
  const taca = (q, h, vv) => {
    for (let d = -1; d <= 2; d++) pL(q, h + 1, vv + d, E.LIQUEN);
    for (let d = -2; d <= 3; d++) pL(q, h + 2, vv + d, E.LIQUEN);
    for (let d = -3; d <= 4; d++) if (d < -1 || d > 2) pL(q, h + 3, vv + d, E.LIQUEN);
  };
  const tacas = (q, A, j, pontas, mw = 99) => {
    const f = qual(3), k = cabeQuantas(entre(1, 3), mw, 8, 10), v0 = -Math.round((k - 1) * 5);
    for (let jj = 0; jj < k; jj++) {
      const vv = v0 + jj * 10 + entre(-1, 1), h = A - 3 - (jj === 1 ? 0 : rnd(387) % 3);
      if (f === 1) {
        // Trombeta: largura de 2 a 7 do pé à boca, e a boca aberta.
        traco(q, 0, vv, h * 0.6, vv, h, vv, 2, 7, E.LIQUEN);
        for (const d of [-4, -3, 3, 4]) pL(q, h + 1, vv + d, E.LIQUEN);
        continue;
      }
      const h1 = f === 2 ? Math.max(2, h - 5) : h;
      taca(q, h1, vv);
      for (let u = 0; u <= h1; u++) { pL(q, u, vv, E.LIQUEN); pL(q, u, vv + 1, E.LIQUEN); }
      if (f === 2) {
        const s = sinal(), b = vv + (s > 0 ? 4 : -3);
        for (let u = h1 + 4; u <= h1 + 5; u++) { pL(q, u, b, E.LIQUEN); pL(q, u, b + 1, E.LIQUEN); }
        for (let d = -1; d <= 2; d++) pL(q, h1 + 6, b + d, E.LIQUEN);
        for (let d = -2; d <= 3; d++) if (d < 0 || d > 1) pL(q, h1 + 7, b + d, E.LIQUEN);
      }
    }
    base(q, v0 - 1, -v0 + 2, E.LIQUEN);
    return ['taças', 'trombetas', 'escadinha'][f];
  };
  // Esporângios de mixomiceto (amarelos ou amarelo-alaranjados), em pés marrons de alturas diferentes:
  // bolinhas, peras, cilindros (como a Arcyria) ou acenando (o pé curva e a cabeça pende).
  const esporangios = (q, A, j, pontas, mw = 99) => {
    const f = qual(4), passoE = f === 2 ? 5 : 6, k = cabeQuantas(entre(2, 6), mw, 5, passoE), tomba = sinal();
    for (let jj = 0; jj < k; jj++) {
      const off = jj - (k - 1) / 2, vv = Math.round(off * passoE) + entre(-1, 1), h = A - 2 - entre(0, 3), dobra = entre(-2, 2);
      if (f === 0) { bola(q, h, vv, 2, E.ESPORANGIO); haste(q, 0, vv, h - 2, vv, dobra, E.ESPORANGIO_PE); }
      else if (f === 1) { elipse(q, h - 1, vv, 3, 2, E.ESPORANGIO); haste(q, 0, vv, h - 4, vv, dobra, E.ESPORANGIO_PE); }
      else if (f === 2) { traco(q, h - 5, vv, h - 3, vv, h, vv + entre(-1, 1), 3, 4, E.ESPORANGIO); haste(q, 0, vv, h - 5, vv, dobra, E.ESPORANGIO_PE); }
      else {
        const t = vv + tomba * entre(2, 4);
        bola(q, h - 3, t + tomba * 2, 2, E.ESPORANGIO);
        traco(q, 0, vv, h, vv, h - 2, t, 2, 2, E.ESPORANGIO_PE);
      }
    }
    const m = Math.round((k - 1) * passoE / 2);
    base(q, -m - 1, m + 1, E.ESPORANGIO_PE);
    return ['bolinhas', 'peras', 'cilindros', 'acenando'][f];
  };
  // Pilobolus: pé de vidro, vesícula de vidro inchada e o chapéu preto (o esporângio) em cima; os pés
  // se inclinam juntos (para a luz), com tamanhos diferentes.
  const pilobolus = (q, A, j, pontas, mw = 99) => {
    const k = cabeQuantas(entre(1, 4), mw, 5, 7), inc = entre(-3, 3);
    for (let jj = 0; jj < k; jj++) {
      const ru = A - jj >= 10 ? 3 : 2, s = Math.max(1, A - 2 * ru - 2 - entre(0, 2)), vv = Math.round((jj - (k - 1) / 2) * 7), t = s + 2 * ru, c = vv + inc;
      for (let d = -2; d <= 2; d++) pL(q, t, c + d, E.PILOBOLUS_CHAPEU);
      for (let d = -1; d <= 1; d++) pL(q, t + 1, c + d, E.PILOBOLUS_CHAPEU);
      elipse(q, s + ru, c, ru, 2, E.PILOBOLUS);
      haste(q, 0, vv, s, c, 0, E.PILOBOLUS);
    }
    const m = Math.round((k - 1) * 3.5);
    base(q, -m, m + 1, E.PILOBOLUS);
    return 'Pilobolus';
  };
  // Desenha a planta `tipo` de altura A no quadro q (os rasteiros e as peças minerais têm forma própria).
  const PLANTA = {
    sinemio: (q, A, j) => sinemio(q, A, j), stemonitis: (q, A) => stemonitis(q, A), cladonia: (q, A, j) => cladonia(q, A, j),
    aspergillus, musgo: musgoAlto, actino: actinoTufo, levedura,
    micelio: (q, A, j, pontas) => { tufo(q.bx - q.ux, q.by - q.uy, q.ux, q.uy, pontas, A); return 'tufo'; },
    tacas, esporangios, pilobolus,
    estrela: q => { estrela(q.bx, q.by); return 'estrela'; },
  };
  // Rasteiro t na superfície i. `r`: alcance ao longo da superfície (o vão do canteiro); sem ele,
  // CANTEIRO_R. Os que têm bolhas ganham mais bolhas quanto maior o alcance.
  const rasteiro = (t, i, amb, pontas, r = 0) => {
    const x = i % W, y = (i - x) / W, { nx, ny } = amb, rr = r || faixa(R.CANTEIRO_R), mais = Math.max(1, Math.round(rr / R.CANTEIRO_R[0]));
    switch (t) {
      case 'tapete': almofada(x, y, 2 * rr, faixa(R.TAPETE_H), false); return 'tapete';
      case 'almofada': almofada(x, y, faixa(R.ALMOFADA_L), faixa(R.ALMOFADA_H), true); return 'almofada';
      case 'liquen':
        if (rnd(368) % 3 === 0) { bolhas(crosta(i, faixa(R.CROSTA_R), 2, 345), nx, ny, faixa(R.ROSETA_LOBOS), R.LOBO_R); return 'roseta'; }
        crosta(i, rr, R.TAPETE_ESP, 345); return 'crosta';
      case 'fusarium': bolhas(crosta(i, rr, R.TAPETE_ESP, 355), nx, ny, faixa(R.ESPORODOQUIOS) * mais, R.ESPORODOQUIO_R, E.ESPORODOQUIO); return 'tapete com esporodóquios';
      case 'serratia': crosta(i, rr, R.TAPETE_ESP, 352); return 'crosta';
      case 'po': crosta(i, rr, R.TAPETE_ESP, 348); return 'pó';
      case 'rede': rede_(i, nx, ny); return 'rede';
      case 'micelio': tufo(x, y, nx, ny, pontas); return 'tufo';
      case 'agulhas': agulhas(x, y, nx, ny); return 'agulhas';
      case 'concrecao': case 'manganes': cacho(x, y, nx, ny, R.BOLINHAS, R.BOLINHA_R, corBola(t === 'manganes' ? MANGANES : RAMPA.nodulo)); return 'bolinhas';
      case 'monte': if (amb.chao) monte(x, y); return 'monte';
    }
    return '';
  };

  // --- Colônias -----------------------------------------------------------------------------------
  const colonias = [], crescem = [], porEspecie = new Int32Array(CONTA.length), cobertas = [0, 0, 0, 0, 0, 0];
  const recusas = { desnivel: 0, ocupada: 0, deserto: 0, familias: 0, pequena: 0, solta: 0, sem_lugar: 0, base: 0, sem_tipo: 0, sem_apoio: 0 };
  const corV = [0, 0, 0];
  const abre = () => { id++; cel = []; cores = []; };
  const solta = () => { for (const c of cel) dono[c] = 0; cel = []; cores = []; id--; };
  // Lote 24: sem planta em cima de planta: a colônia se apoia só no substrato (o chão vivo não conta).
  const apoiada = c => { for (const [dx, dy] of N4) { const k = c + dx + dy * W; if (firme(k) && mat[k] !== M.AGUA) return true; } return false; };
  // Fecha a colônia desenhada: fica o maior pedaço ligado (8 vizinhos) que se apoia no substrato ou
  // num rasteiro (nada nasce solto: a copa cujo pé foi cortado é desfeita); confere a mancha mínima e
  // as famílias da tela pela caixa dela; grava material, colônia, espécie (ou parte), ancoragem, água
  // e cor.
  // `nova`: planta do Lote 24 (cores carimbadas {e, c}; sem limite de famílias por tela; mancha mínima
  // MANCHA_MIN_NOVA).
  const fecha = (e, forma, estrato, ct, pontas = [], arsenal = false, nova = false) => {
    const ix = new Map(cel.map((c, k) => [c, k])), grupo = new Int32Array(cel.length).fill(-1);
    let melhor = -1, tam = 0;
    // Lote 24: a planta nova fica com todos os pedaços apoiados (o tufo de esporângios tem uma haste
    // por pé, cada uma presa no chão); a colônia antiga, só com o maior.
    const presos = new Set();
    for (let k0 = 0; k0 < cel.length; k0++) {
      if (grupo[k0] >= 0) continue;
      const fila = [k0];
      let preso = false;
      grupo[k0] = k0;
      for (let q = 0; q < fila.length; q++) {
        const c = cel[fila[q]];
        if (!preso && apoiada(c)) preso = true;
        for (const [dx, dy] of N8) { const k = ix.get(c + dx + dy * W); if (k !== undefined && grupo[k] < 0) { grupo[k] = k0; fila.push(k); } }
      }
      // (Um pixel sozinho, cortado do resto por outra planta, não fica: nada vivo solto.)
      if (preso && fila.length >= 2) presos.add(k0);
      if (preso && fila.length > tam) { tam = fila.length; melhor = k0; }
    }
    if (melhor < 0) { solta(); recusas[cel.length ? 'solta' : 'pequena']++; return null; }
    const fica = k => nova ? presos.has(grupo[k]) : grupo[k] === melhor;
    if (cel.some((_, k) => !fica(k))) {
      const c2 = [], k2 = [];
      for (let k = 0; k < cel.length; k++) if (fica(k)) { c2.push(cel[k]); k2.push(cores[k]); } else dono[cel[k]] = 0;
      cel = c2; cores = k2;
    }
    if (cel.length < (nova ? R.MANCHA_MIN_NOVA : R.MANCHA_MIN)) { solta(); recusas.pequena++; return null; }
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const c of cel) { const cx = c % W, cy = (c - cx) / W; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
    if (!arsenal && !nova && !cabe(CONTA[e], x0, y0, x1, y1)) { solta(); recusas.familias++; return null; }
    const m = MINERAL[e] ?? M.VIDA, s = ((id - 1) % 255) + 1;
    for (let k = 0; k < cel.length; k++) {
      const c = cel[k];
      mat[c] = m; anchor[c] = 1;
      if (m === M.VIDA && nova) { const p = cores[k]; sol[c] = s; solk[c] = p.e; rgb[c * 3] = p.c[0]; rgb[c * 3 + 1] = p.c[1]; rgb[c * 3 + 2] = p.c[2]; }
      else if (m === M.VIDA) { sol[c] = s; solk[c] = cores[k] ?? e; }
      else { const cc = cores[k]; rgb[c * 3] = cc[0]; rgb[c * 3 + 1] = cc[1]; rgb[c * 3 + 2] = cc[2]; }
      if (CAP[m]) wat[c] = (CAP[m] * 150) >> 8;
      if (encosta(c)) cobertas[ct.z]++;
    }
    if (m === M.VIDA && !nova) for (const c of cel) { tomVida(mat, sol, solk, W, c, corV); rgb[c * 3] = corV[0]; rgb[c * 3 + 1] = corV[1]; rgb[c * 3 + 2] = corV[2]; }
    if (CONTA[e] && !arsenal && !nova) cantos(x0, y0, x1, y1, c => { mascara[c] |= 1 << CONTA[e]; });
    porEspecie[e]++;
    const x = cel[0] % W, y = (cel[0] - x) / W;
    const col = { id, sol: s, especie: e, tipo: '', forma, estrato, canteiro: ct.k, ambiente: ct.amb.a, x, y, celulas: cel.length, caixa: [x0, y0, x1, y1] };
    colonias.push(col); ct.membros.push(id); ct.especies.push(e);
    if (CRESCE[e]) {
      // Mixomiceto: rasteja ao longo da superfície (tangente à normal), para um lado sorteado.
      const lado = rnd(328) & 1 ? 1 : -1, { nx, ny } = ct.amb;
      crescem.push({ id, sol: s, especie: e, x, y, celulas: cel.slice(), pontas, tamanho: cel.length, n: cel.length, tx: -ny * lado, ty: nx * lado });
    }
    return col;
  };

  // --- Canteiros ----------------------------------------------------------------------------------
  // Densidade: manchas de jardim e trechos desérticos (o solo tem pontos quentes de vida, como a
  // rizosfera e a detritosfera, e o solo pobre entre eles). Ruído de baixa frequência (DENSO_PASSO),
  // com contraste, mais o viés do microambiente; 0 = deserto, 255 = jardim cheio.
  const denso = (x, y, el) => {
    const r = ruido(seed, x, y, R.DENSO_PASSO, 390);
    // Lote 24: sem viés do microambiente (a mesma chance de jardim em qualquer profundidade).
    return Math.max(0, Math.min(255, R.DENSO_MEIO + (((r - 128) * R.DENSO_CONTRASTE) >> 8)));
  };
  // Comunidade da mancha: cada família de cor tem o seu mapa de abundância (ruído de manchas de
  // ~COMUNIDADE_PASSO células); num lugar, as COMUNIDADE_K famílias mais abundantes ali formam a paleta
  // da mancha (máscara de bits). Perto, os canteiros se parecem; longe, mudam, e cada família tem os
  // seus trechos (quem é raro também chega primeiro em alguma tela).
  // Só as famílias do jardim (as do arsenal do J2, da espécie SOLUBILIZADORA em diante, não entram).
  const NFAM = Math.max(...CONTA.slice(0, E.SOLUBILIZADORA));
  const comunidade = (x, y) => {
    const v = [];
    for (let f = 1; f <= NFAM; f++) v.push([ruido(seed, x, y, R.COMUNIDADE_PASSO, 400 + f), f]);
    v.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    let m = 1;  // as peças da cor da terra (família 0) valem em toda parte
    for (let k = 0; k < R.COMUNIDADE_K; k++) m |= 1 << v[k][1];
    return m;
  };
  // Quantas plantas de cada tipo há perto (na grade de FAMILIA_PASSO, a até REPETE_RAIO em x e 0,6
  // disso em y): o sorteio pesa menos o que já é comum ali (de tela em tela, o elenco muda).
  const nTipo = {}, global = {};
  for (const t in TIPO) { nTipo[t] = new Uint16Array(GA * GB); global[t] = 0; }
  const anota = (col, t, ct) => {
    col.tipo = t; ct.tipos.push(t); global[t]++;
    nTipo[t][Math.floor(col.y / PS) * GA + Math.floor(col.x / PS)]++;
  };
  const comum = (t, x, y) => {
    const rx = R.REPETE_RAIO, ry = Math.round(rx * 0.6), g = nTipo[t];
    const a0 = Math.max(0, Math.floor((x - rx) / PS)), a1 = Math.min(GA - 1, Math.floor((x + rx) / PS));
    const b0 = Math.max(0, Math.floor((y - ry) / PS)), b1 = Math.min(GB - 1, Math.floor((y + ry) / PS));
    let k = 0;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) k += g[b * GA + a];
    return k;
  };
  // Ar livre (sem o caminho e os abrigos) no envelope de uma planta de altura A: o pé (3 colunas no
  // meio, até a metade da altura) quase todo livre, e a faixa da copa (da metade ao alto, v de v0 a
  // v1) livre em boa parte, para as copas vizinhas se cruzarem. Na árvore em J, o retângulo todo.
  const livres = (q, u0, u1, v0, v1) => {
    let ok = 0, tot = 0;
    for (let u = u0; u <= u1; u++) for (let vv = v0; vv <= v1; vv++) { tot++; if (lL(q, u, vv)) ok++; }
    return tot ? ok * 100 / tot : 100;
  };
  const folga = (q, A, v0, v1, j) => {
    if (j) return livres(q, 1, A, v0, v1) >= R.FOLGA_PLANTA;
    const meio = A >> 1;
    return livres(q, 1, meio - 1, -1, 1) >= R.FOLGA_PE && livres(q, meio, A, v0, v1) >= R.FOLGA_COPA;
  };
  // Lugar para o lado s (−1 ou 1) junto à base: células livres nas linhas u = 1 e 2, até `lim`.
  const lado = (q, s, lim) => { let d = 0; while (d < lim && lL(q, 1, s * (d + 1)) && lL(q, 2, s * (d + 1))) d++; return d; };
  const ALTURA = { arvore: R.ARVORE_A, arbusto: R.ARBUSTO_A, flor: R.FLOR_A };
  const perto = (lista, x, y, d) => lista.some(p => Math.abs(p[0] - x) < d && Math.abs(p[1] - y) < d);
  const arvoresEm = [];
  const podeArvore = (x, y) => !perto(arvoresEm, x, y, R.ARVORE_ESPACO) && cantos(x - 30, y - 50, x + 30, y + 50, c => arvores[c] < R.ARVORES_TELA);
  // Planta no quadro q: a maior altura do estrato (a sorteada, descendo ALTURA_PASSO por vez) cujo
  // envelope tem ar livre; as flores ajustam quantas hastes têm ao lugar dos lados. Devolve a colônia
  // ou null.
  const planta = (ct, q, estrato, t, j = 0) => {
    if (!lL(q, 0, 0)) { recusas.base++; return null; }
    const fx = ALTURA[estrato], T = TIPO[t], mw = j ? 99 : Math.min(lado(q, -1, 30), lado(q, 1, 30));
    let A = faixa(fx);
    for (; A >= fx[0]; A -= R.ALTURA_PASSO) {
      const m = estrato === 'flor' ? Math.min(T.meia(A), mw + 1) : T.meia(A);
      if (folga(q, A, j - m, j + m, j)) break;
    }
    if (A < fx[0]) { recusas.sem_lugar++; return null; }
    abre();
    const pontas = [], forma = PLANTA[t](q, A, j, pontas, mw);
    const col = fecha(T.e, forma, estrato, ct, pontas);
    if (!col) return null;
    anota(col, t, ct);
    if (estrato === 'arvore') {
      const [a, b, c, d] = col.caixa;
      cantos(a, b, c, d, k => { arvores[k]++; });
      arvoresEm.push([(a + c) >> 1, (b + d) >> 1]);
    }
    return col;
  };
  // Primeira célula de ar acima do chão (ou do rasteiro) na coluna x, perto da linha y0 (sobe = −1),
  // ou abaixo do teto (sobe = 1); −1 se ali não há apoio (planta em cima de planta, não).
  const apoio = (x, y0, sobe) => {
    let y = y0;
    for (let q = 0; q < 8 && livre(x, y) && !pegavel(x, y); q++) y += sobe;
    if (!pegavel(x, y)) return -1;
    for (let q = 0; q < 8 && pegavel(x, y - sobe); q++) y -= sobe;
    const k = (y - sobe) * W + x;
    return livre(x, y - sobe) && firme(k) && mat[k] !== M.AGUA ? y : -1;
  };
  // Na parede, a célula de ar encostada nela na linha y, a partir de x (−1 se não há parede ali).
  const naParede = (x, y, nx) => {
    let xx = x;
    for (let q = 0; q < 6 && pegavel(xx - nx, y); q++) xx -= nx;
    return pegavel(xx, y) && livre(xx - nx, y) && firme(y * W + xx - nx) ? xx : -1;
  };
  const novo = c => {
    const x = c.i % W, y = (c.i - x) / W, elenco = ELENCO_DE[c.amb.a];
    return { k: -1, i: c.i, x, y, z: c.z, amb: c.amb, elenco, d: denso(x, y, elenco), com: comunidade(x, y), membros: [], especies: [], tipos: [],
      arvore: false, vao: null };
  };
  const poeRasteiro = (ct, tr, i, amb, r = 0) => {
    abre();
    const pontas = [], f = rasteiro(tr, i, amb, pontas, r), col = fecha(TIPO[tr].e, f, 'rasteiro', ct, pontas);
    if (col) anota(col, tr, ct);
    return col;
  };
  // Vão do canteiro deitado: o chão (ou o teto) contínuo dos dois lados do meio, com degraus de até 2
  // células, até `lim` colunas para cada lado, sem entrar no vão de outro canteiro. Bases [x, y] em
  // ordem de x.
  const vaoDono = new Uint8Array(N);
  const vaoDe = (x, y, sobe, lim) => {
    const y0 = apoio(x, y, sobe), meio = y0 >= 0 ? [[x, y0]] : [];
    const lados = [[], []];
    for (const s of [0, 1]) {
      let py = y0 >= 0 ? y0 : y;
      for (let d = 1; d <= lim; d++) {
        const xx = x + (s ? d : -d), yy = apoio(xx, py, sobe);
        // Junto ao meio, pula o pé da árvore do canteiro (até R.PULA_TRONCO colunas).
        if ((yy < 0 || Math.abs(yy - py) > 2) && !lados[s].length && d <= R.PULA_TRONCO) continue;
        if (yy < 0 || Math.abs(yy - py) > 2 || vaoDono[yy * W + xx]) break;
        lados[s].push([xx, yy]); py = yy;
      }
    }
    return [...lados[0].reverse(), ...meio, ...lados[1]];
  };
  // Vão da parede: as linhas em que a parede continua (a célula de ar encostada nela anda no máximo 2
  // colunas de uma linha para a outra), até `lim` linhas para cima e para baixo, sem entrar no vão de
  // outro canteiro. [x, y] em ordem de y.
  const vaoParede = (x, y, nx, lim) => {
    const x0 = naParede(x, y, nx);
    if (x0 < 0) return [];
    const lados = [[], []];
    for (const s of [0, 1]) {
      let px = x0;
      for (let d = 1; d <= lim; d++) {
        const yy = y + (s ? d : -d), xx = naParede(px + 2 * nx, yy, nx);
        if (xx < 0 || Math.abs(xx - px) > 2 || vaoDono[yy * W + xx]) break;
        lados[s].push([xx, yy]); px = xx;
      }
    }
    return [...lados[0].reverse(), [x0, y], ...lados[1]];
  };
  // --- Vegetação do Lote 24 (aprovada pelo Marco em 11/12/2026) -------------------------------------
  // O que cada canteiro planta agora: as plantas do gerador de plantas.js (peças carimbadas, cor do
  // desenho), o Trichoderma do Lote 25 (avulso e moita: a munição) e, como estão, os minerais. Sem regra de
  // profundidade nem de luz: qualquer tipo em qualquer zona e em qualquer apoio (chão, parede, teto),
  // girado com o apoio. Nada flutua: cada pé assenta na superfície (assentar), cada coluna de rasteira
  // também (rasterizar com o sólido); planta com haste só em chão plano na largura dos pés
  // (VEG_PLANO células para cada lado, no mesmo nível; a rasteira aceita VEG_DESNIVEL de desnível);
  // sem planta em cima de planta (o sólido é só o substrato) e sem planta cortada (a de haste só entra
  // inteira em ar livre; a rasteira perde o pixel que bate em outra planta).
  // O substrato: nem água, nem colônia (nada de planta em cima de planta, nem rasteira sobre rasteira).
  const solido = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return true; const j = y * W + x; return firme(j) && mat[j] !== M.AGUA && mat[j] !== M.VIDA; };
  const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const RGB = new Map(), rgbDe = h => { let c = RGB.get(h); if (!c) RGB.set(h, c = hexRgb(h)); return c; };
  // Espécie (regra de jogo) de cada pixel: pela peça e pela cor; na haste, pela planta.
  const HASTE = { liquen: E.CLADONIA, conidios: E.ASPERGILLUS_PE, esporangios: E.ESPORANGIO_PE, chapeu: E.PILOBOLUS, plantula: E.PLANTULA, alga: E.ALGA,
    trichoderma: E.TRICHO_EIXO, moita_trichoderma: E.TRICHO_EIXO, sinemio: E.ARV_SINEMIO, stemonitis: E.ARV_STEMONITIS, phycomyces: E.PHYCOMYCES };
  const RASTEIRA = { musgo: E.MUSGO, fusarium: E.FUSARIUM, serratia: E.SERRATIA, xanthoria: E.LIQUEN, micelio: E.MICELIO };
  const especieDe = (g, cor, c) => {
    if (!c) return g === 'musgo' ? (cor === '#9c4c1a' ? E.CAPSULA : E.MUSGO) : HASTE[g];
    const p = c.peca;
    if (p.startsWith('fungo-conidios')) return cor === '#c8bc92' ? E.ASPERGILLUS_PE : E.ASPERGILLUS;
    if (p.startsWith('fungo-esporangio')) return E.ESPORANGIO;
    if (p.startsWith('fungo-chapeu')) return cor === '#34343e' ? E.PILOBOLUS_CHAPEU : E.PILOBOLUS;
    if (p.startsWith('tricho-cacho')) return E.TRICHODERMA; // o cacho inteiro (a base escura também) é a munição
    if (p.startsWith('musgo-capsula')) return E.CAPSULA;
    if (p.startsWith('musgo-tufo')) return E.MUSGO;
    if (p.startsWith('plantula')) return E.PLANTULA;
    if (p.startsWith('sin-')) return E.ARV_SINEMIO;
    if (p.startsWith('stm-')) return E.ARV_STEMONITIS;
    if (p.startsWith('phy-')) return E.PHYCOMYCES;
    if (p.startsWith('liquen')) return cor === '#ee4c3c' || cor === '#c62020' ? E.CLADONIA_PONTA : E.CLADONIA;
    return RASTEIRA[p.split('-')[1]];
  };
  // Tipos: o gerador (g), a espécie da colônia (e), rasteira ou com haste; `velho`: desenho antigo.
  // Lote 25: a moita (chao) só no chão, em trecho plano de MOITA_PLANO para cada lado, e fora da
  // garantia de cada tipo em toda zona (raro, como na página: ela pede chão plano largo).
  const VEG = {
    liquen: { g: 'liquen', e: E.CLADONIA }, conidios: { g: 'conidios', e: E.ASPERGILLUS }, esporangios: { g: 'esporangios', e: E.ESPORANGIO },
    chapeu: { g: 'chapeu', e: E.PILOBOLUS }, musgo: { g: 'musgo', e: E.MUSGO }, plantula: { g: 'plantula', e: E.PLANTULA },
    rasteira_musgo: { g: 'rasteira_musgo', e: E.MUSGO, rasteira: 'musgo' }, rasteira_fusarium: { g: 'rasteira_fusarium', e: E.FUSARIUM, rasteira: 'fusarium' },
    rasteira_serratia: { g: 'rasteira_serratia', e: E.SERRATIA, rasteira: 'serratia' }, rasteira_xanthoria: { g: 'rasteira_xanthoria', e: E.LIQUEN, rasteira: 'xanthoria' },
    rasteira_micelio: { g: 'rasteira_micelio', e: E.MICELIO, rasteira: 'micelio' },
    trichoderma: { g: 'trichoderma', e: E.TRICHODERMA }, moita_trichoderma: { g: 'moita_trichoderma', e: E.TRICHODERMA, chao: true },
    sinemio: { velho: true }, stemonitis: { velho: true }, actino: { velho: true }, levedura: { velho: true },
    rede: { velho: true, rasteira: true }, po: { velho: true, rasteira: true },
    // Lote 29: as árvores, com porte (broto, jovem, adulta, velha) dado com a semente (só no ecossistema).
    arv_sinemio: { g: 'sinemio', e: E.ARV_SINEMIO }, arv_stemonitis: { g: 'stemonitis', e: E.ARV_STEMONITIS }, arv_phycomyces: { g: 'phycomyces', e: E.PHYCOMYCES },
  };
  for (const t in VEG) if (!nTipo[t]) { nTipo[t] = new Uint16Array(GA * GB); global[t] = 0; }
  const giroDe = amb => amb.chao ? 0 : amb.teto ? 2 : amb.nx > 0 ? 1 : 3;
  // As plantas do Lote 24 postas (para a dobra e a luz): o tipo, a semente, a base, o giro e a forma
  // assentada (os nós de repouso).
  const plantas = [];
  let nPlanta = 0;
  // Põe a planta t com a base em (bx, by) (a célula de ar junto ao apoio); devolve a colônia ou null.
  const vegeta = (ct, t, bx, by, giro, pts, k, a, dada = null) => {
    const V = VEG[t];
    // dada: a semente escolhida (número) ou { s, porte } (as árvores do Lote 29).
    const sd = dada === null ? null : typeof dada === 'object' ? dada : { s: dada };
    for (let tent = 0; tent < (sd === null ? R.VEG_TENTA : 1); tent++) {
      const semente = sd ? sd.s : hash(seed, bx, by, 520 + tent), P0 = sd?.porte ? G[V.g](semente, sd.porte) : G[V.g](semente);
      // A largura dos pés no sentido de pts (o giro 2 e o 3 invertem o lado).
      const [f0, f1] = V.chao ? [R.VEG_PLANO - R.MOITA_PLANO, R.MOITA_PLANO - R.VEG_PLANO] : pes(P0), inv = giro === 2 || giro === 3;
      if (!plano(pts, k, a, V.rasteira ? R.VEG_DESNIVEL : R.VEG_DESNIVEL_HASTE, inv ? -f1 : f0, inv ? -f0 : f1)) { recusas.desnivel++; continue; }
      const P = assentar(P0, bx, by, giro, solido);
      // Nenhum pé solto: o primeiro nó de cada haste-raiz encosta no substrato (pela normal do apoio).
      if (!V.rasteira) {
        const [nx, ny] = gira(0, 1, giro);
        let solto = false;
        for (const h of P.hastes) if (h.pai < 0) {
          const [u, v] = gira(Math.round(h.nos[0].x), Math.round(h.nos[0].y), giro);
          if (!solido(bx + u + nx, by + v + ny) || solido(bx + u, by + v)) solto = true;
        }
        if (solto) { recusas.solta++; continue; }
      }
      const px = [];
      let ok = true;
      rasterizar(P, (x, y, cor, c) => {
        if (!ok) return;
        if (!pegavel(x, y) && !px.some((_, k) => k % 3 === 0 && px[k] === y * W + x)) { if (!V.rasteira) ok = false; return; }
        px.push(y * W + x, cor, c);
      }, bx, by, giro, null, solido);
      // Rasteira: só ficam as colunas (pela normal do apoio) que descem até o substrato pelos próprios
      // pixels; a coluna que pousaria noutra colônia sai inteira.
      if (ok && V.rasteira && px.length) {
        const [nx, ny] = gira(0, 1, giro), meus = new Set();
        for (let k = 0; k < px.length; k += 3) meus.add(px[k]);
        const chega = i => { let x = i % W, y = (i - x) / W; while (meus.has(y * W + x)) { x += nx; y += ny; } return solido(x, y); };
        const fica = [];
        for (let k = 0; k < px.length; k += 3) if (chega(px[k])) fica.push(px[k], px[k + 1], px[k + 2]);
        px.length = 0; px.push(...fica);
      }
      if (!ok || !px.length) { recusas.sem_lugar++; continue; }
      abre();
      const onde = new Map();
      for (let k = 0; k < px.length; k += 3) {
        const i = px[k], x = i % W, y = (i - x) / W, cor = { e: especieDe(V.g, px[k + 1], px[k + 2]), c: rgbDe(px[k + 1]) };
        // O pixel pintado de novo (a peça por cima da haste) fica com a última cor, como na página.
        if (onde.has(i)) cores[onde.get(i)] = cor;
        else if (pega(x, y, cor)) onde.set(i, cel.length - 1);
      }
      const col = fecha(V.e, V.rasteira ? 'rasteira' : t, V.rasteira ? 'rasteiro' : 'planta', ct, [], false, true);
      if (!col) continue;
      anota(col, t, ct);
      if (V.rasteira) { const cr = crescem.find(c => c.id === col.id); if (cr) cr.tipo = V.rasteira; }
      plantas.push({ n: nPlanta++, id: col.id, sol: col.sol, tipo: t, semente, x: bx, y: by, giro, rasteira: !!V.rasteira, P, ref: col.y * W + col.x, zona: ct.z });
      return col;
    }
    return null;
  };
  // A base pts[k] está num trecho plano de d0 a d1 (a largura dos pés, mais VEG_PLANO de margem para
  // cada lado): células contíguas ao longo do apoio e no mesmo nível (até `tol` de desnível); assim
  // nenhum pé fica sobre quina. a = eixo ao longo do apoio (0 = x).
  const plano = (pts, k, a, tol, d0 = 0, d1 = 0) => {
    d0 -= R.VEG_PLANO; d1 += R.VEG_PLANO;
    if (k + d0 < 0 || k + d1 >= pts.length) return false;
    const p = pts[k];
    for (let d = d0; d <= d1; d++) { const q = pts[k + d]; if (q[a] - p[a] !== d || Math.abs(q[1 - a] - p[1 - a]) > tol) return false; }
    return true;
  };
  // A largura dos pés da planta (no quadro dela, antes de girar): as colunas dos pixels das duas linhas
  // de baixo (os pés e as peças que encostam no chão).
  const pes = P => {
    let x0 = 0, x1 = 0;
    rasterizar(P, (x, y) => { if (y >= -1) { if (x < x0) x0 = x; if (x > x1) x1 = x; } });
    return [x0, x1];
  };
  // Sorteio do tipo (classe 'planta' ou 'rasteira'), pelos pesos de VEGETACAO: o que já está no
  // canteiro pesa REPETE vezes menos (mistura), o que já é comum perto, PERTO/(PERTO + quantos), e o
  // que já é comum na fase toda, EQUILIBRIO/(EQUILIBRIO + quantos).
  const sorteiaVeg = (ct, classe) => {
    const lista = antigos?.[classe] ? { ...R.VEGETACAO[classe], ...antigos[classe] } : R.VEGETACAO[classe], op = [];
    let soma = 0;
    for (const t in lista) {
      const p = Math.max(1, Math.round(lista[t] * 64 * (ct.tipos.includes(t) ? 1 : R.REPETE)
        * R.PERTO / (R.PERTO + comum(t, ct.x, ct.y)) * R.EQUILIBRIO / (R.EQUILIBRIO + global[t])));
      op.push([t, p]); soma += p;
    }
    let r = rnd(530) % soma;
    for (const [t, p] of op) { if (r < p) return t; r -= p; }
    return null;
  };
  // Mineral do canteiro (como era: pelo microambiente; chance MINERAIS/100).
  const mineral = ct => {
    const lista = R.MINERAIS[ct.elenco];
    if (!lista) return null;
    let r = rnd(531) % 100;
    for (const t in lista) { if (r < lista[t]) return t; r -= lista[t]; }
    return null;
  };
  // Uma planta (ou rasteira) do tipo t em pts[k]; devolve a colônia ou null.
  const poe = (ct, t, pts, k, a, dada = null) => {
    const V = VEG[t], amb = ct.amb, [px, py] = pts[k];
    if (V.chao && !amb.chao) return null;
    if (V.velho) {
      if (V.rasteira) return poeRasteiro(ct, t, py * W + px, amb, R.CROSTA_R[0]);
      const q = a === 0 ? quadro(px, py, 0, amb.chao ? -1 : 1) : quadro(px, py, amb.nx, 0);
      return planta(ct, q, 'arbusto', t);
    }
    return vegeta(ct, t, px, py, giroDe(amb), pts, k, a, dada);
  };
  // Depois de pôr uma colônia em pts[k], o próximo índice: além da caixa dela ao longo do apoio, mais
  // o vão `gap`.
  const depois = (pts, k, a, col, gap) => {
    const lo = col.caixa[a], hi = col.caixa[a + 2];
    let f = k;
    while (f + 1 < pts.length && pts[f + 1][a] >= lo && pts[f + 1][a] <= hi) f++;
    return f + 1 + gap;
  };
  // --- Lote 30: vegetação com estrutura de ecossistema (ECO_VEG; só com opcoes.eco) ---------------------
  const ecoCant = [], vezesDona = {};
  for (const t of EV.DONAS) vezesDona[t] = 0;
  let nTapete = 0;
  const CAUSAS = [AMB.MO, AMB.TETO_MO, AMB.LUZ_PALHA, AMB.RAIZ, AMB.UMIDO];
  const ecoCanteiro = (ct, pts, a) => {
    // 1. A dona: pesos de EQUILIBRIO, PERTO (dona do canteiro vizinho) e causa.
    let viz = null, dv = EV.VIZINHO;
    for (const c of ecoCant) { const dd = Math.hypot(c.x - ct.x, c.y - ct.y); if (dd < dv) { dv = dd; viz = c.dona; } }
    const causa = CAUSAS.includes(ct.amb.a);
    const pesos = EV.DONAS.map(t => (1 / Math.pow(1 + vezesDona[t], EV.EQUILIBRIO)) * (t === viz ? EV.PERTO : 1) * (causa && EV.DECOMP.includes(t) ? EV.CAUSA_PESO : 1));
    let r = (rnd(700) % 1e6) / 1e6 * pesos.reduce((p, q) => p + q), kd = 0;
    while (kd < pesos.length - 1 && (r -= pesos[kd]) > 0) kd++;
    const dona = EV.DONAS[kd], outros = EV.DONAS.filter(t => t !== dona);
    const comp = outros[rnd(701) % outros.length], resto = outros.filter(t => t !== comp);
    const acento = rnd(702) % 100 < EV.ACENTO ? resto[rnd(703) % resto.length] : null;
    const tapete = EV.TAPETES[nTapete++ % EV.TAPETES.length];
    const eco = { x: ct.x, y: ct.y, dona, comp, acento, tapete, causa, plantas: [] };
    // Sementes de um tipo, da mais alta para a mais baixa (o porte vem só da semente).
    const sementes = (t, n, canal) => {
      const L = [];
      const arv = EV.ARVORES.includes(t);
      for (let q = 0; q < n; q++) {
        const s = hash(seed, ct.x + q * 7919, ct.y, canal), porte = arv ? EV.PORTES[q % EV.PORTES.length] : undefined;
        L.push({ s, porte, h: caixa(porte ? G[VEG[t].g](s, porte) : G[VEG[t].g](s)).h });
      }
      return L.sort((p, q) => q.h - p.h || p.s - q.s);
    };
    const N = Math.max(4, Math.round(pts.length / EV.PASSO));
    const nd = Math.max(3, Math.round(N * EV.FRACAO.dona)), nc = Math.max(1, Math.round(N * EV.FRACAO.comp));
    const S = sementes(dona, EV.SEMENTES + nd, 710);
    // O meio do vão: a base mais perto do ponto do canteiro.
    let kc = 0;
    for (let k = 1; k < pts.length; k++) if (Math.abs(pts[k][0] - ct.x) + Math.abs(pts[k][1] - ct.y) < Math.abs(pts[kc][0] - ct.x) + Math.abs(pts[kc][1] - ct.y)) kc = k;
    const marca = (col, t, papel, h, k) => {
      const p = plantas[plantas.length - 1];
      if (p && p.id === col.id) { p.porte = EV.PORTE_LUZ[papel]; p.papel = papel; }
      eco.plantas.push({ tipo: t, papel, h, k, x: pts[k][0], y: pts[k][1] });
    };
    // 2. A matriarca: a mais alta que cabe, o mais perto do meio (o vão inteiro, do meio para fora).
    const ordem = Array.from(pts.keys()).sort((p, q) => Math.abs(p - kc) - Math.abs(q - kc) || p - q);
    let mat = -1, km = -1;
    for (let q = 0; q < Math.min(S.length, 8) && mat < 0; q++)
      for (const k of ordem) { const col = poe(ct, dona, pts, k, a, S[q]); if (col) { mat = q; km = k; marca(col, dona, 'matriarca', S[q].h, k); break; } }
    if (mat < 0) { ecoCant.push(eco); return; }
    kc = km; eco.meio = km;
    // Médias (mais baixas que a matriarca) e brotos (as mais baixas), lados alternados, o passo crescendo.
    const abaixo = S.slice(mat + 1).filter(p => p.h < S[mat].h);
    const nMed = Math.max(2, Math.min(nd - 3, 2 + rnd(704) % 3)), nb = Math.max(2, nd - 1 - nMed);
    const med = abaixo.slice(0, nMed), bro = abaixo.slice(nMed).slice(-nb);
    const dist = { '-1': 0, '1': 0 };
    let lado = rnd(705) & 1 ? 1 : -1, nDona = 1;
    const anda = (t, sm, papel) => {
      for (let tentaLado = 0; tentaLado < 2; tentaLado++) {
        lado = -lado;
        let k = Math.round(kc + lado * (dist[lado] + 3 + dist[lado] * EV.PASSO_CRESCE));
        for (let q = 0; q < EV.ANDA; q++, k += lado) {
          if (k < 0 || k >= pts.length) break;
          const col = poe(ct, t, pts, k, a, sm);
          if (col) { dist[lado] = Math.abs(k - kc) + Math.max(1, Math.round((col.caixa[a + 2] - col.caixa[a]) / 2)); marca(col, t, papel, sm.h, k); return true; }
        }
      }
      return false;
    };
    for (const sm of med) if (anda(dona, sm, 'media')) nDona++;
    for (const sm of bro) if (anda(dona, sm, 'broto')) nDona++;
    // Companheiras e acento na borda, sem passar da metade da dona.
    const C = sementes(comp, nc + 4, 720).slice(1, 1 + nc);
    let fora = 0;
    for (let q = 0; q < C.length && fora + 1 <= nDona - 1; q++) if (anda(comp, C[q], q ? 'broto' : 'media')) fora++;
    if (acento && fora + 1 <= nDona - 1) { const A2 = sementes(acento, 3, 730); if (anda(acento, A2[1], 'media')) fora++; }
    // 3. O tapete por baixo, contínuo, depois das plantas (a rasteira perde só o pixel que bate nelas).
    for (let k = 0; k < pts.length; k += EV.TAPETE_PASSO) { const col = poe(ct, tapete, pts, k, a); if (col) eco.plantas.push({ tipo: tapete, papel: 'tapete', k, x: pts[k][0], y: pts[k][1] }); }
    vezesDona[dona]++;
    ecoCant.push(eco);
  };
  // Canteiro: o vão (o chão, o teto ou a parede contínuos dos dois lados do meio, largo no jardim,
  // curto no deserto); o mineral, se o microambiente dá; as plantas com haste ao longo do vão, a
  // VEG_VAO de distância (mais o vão do deserto, conforme falta densidade); depois as rasteiras, que
  // cobrem o chão entre os pés. No deserto, uma rasteira só e, às vezes, uma planta solitária.
  const canteiroVeg = ct => {
    const { amb, x, y, d } = ct, deitado = amb.chao || amb.teto, a = deitado ? 0 : 1, deserto = d < R.DENSO_DESERTO;
    let pts;
    if (deitado) {
      const sobe = amb.chao ? -1 : 1;
      pts = vaoDe(x, y, sobe, Math.round(R.CANTEIRO_VAO[0] + R.CANTEIRO_VAO[1] * d / 255));
      for (const [px, py] of pts) for (let k = -1; k <= R.VAO_FAIXA; k++) { const yy = py + sobe * k; if (yy >= 0 && yy < H) vaoDono[yy * W + px] = 1; }
      if (pts.length) ct.vao = [pts[0][0], pts[pts.length - 1][0]];
    } else {
      pts = vaoParede(x, y, amb.nx, Math.round(R.PAREDE_VAO[0] + R.PAREDE_VAO[1] * d / 255));
      for (const [px, py] of pts) for (let k = 0; k <= R.VAO_FAIXA; k++) { const xx = px + amb.nx * k; if (xx >= 0 && xx < W) vaoDono[py * W + xx] = 1; }
      if (pts.length) ct.vao = [pts[0][1], pts[pts.length - 1][1]];
    }
    if (!pts.length) return;
    const mi = mineral(ct);
    if (mi) { const [px, py] = pts[pts.length >> 1]; poeRasteiro(ct, mi, py * W + px, amb); }
    if (deserto) {
      const t = sorteiaVeg(ct, 'rasteira');
      for (let k = pts.length >> 1, q = 0; q < 6 && k < pts.length; q++, k += 3) if (poe(ct, t, pts, k, a)) break;
      if (rnd(532) % 100 < R.SOLITARIA) {
        const t2 = sorteiaVeg(ct, 'planta');
        for (let k = rnd(533) % pts.length, q = 0; q < 6 && k < pts.length; q++, k += 3) if (poe(ct, t2, pts, k, a)) break;
      }
      return;
    }
    if (opcoes.eco) { ecoCanteiro(ct, pts, a); return; }
    const gap = Math.round(R.VAO_DESERTO * (255 - d) / 255);
    // A planta sorteada procura lugar plano nas VEG_PROCURA posições seguintes antes de desistir.
    for (let k = rnd(534) % 4; k < pts.length;) {
      const t = sorteiaVeg(ct, 'planta');
      let col = null, q = 0;
      for (; q <= R.VEG_PROCURA && k + q < pts.length && !col; q++) col = poe(ct, t, pts, k + q, a);
      k = col ? depois(pts, k + q - 1, a, col, R.VEG_VAO[0] + rnd(535) % (R.VEG_VAO[1] + 1) + gap) : k + q;
    }
    for (let k = rnd(536) % 3; k < pts.length;) {
      const col = rnd(537) % 100 < R.VEG_RASTEIRA ? poe(ct, sorteiaVeg(ct, 'rasteira'), pts, k, a) : null;
      k = col ? depois(pts, k, a, col, rnd(538) % (R.VEG_RASTEIRA_VAO + 1)) : k + 3;
    }
  };

  // Candidatos a canteiro, em ordem sorteada: a mesma chance (CANTEIROS por 1000 células de
  // superfície) em qualquer zona, da superfície ao fundo. A superfície com luz vem antes. No deserto,
  // o candidato fica com chance de densidade/256 (no mínimo DESERTO_MIN/256).
  const cands = [], porAmbiente = new Int32Array(NOME_AMB.length), total = [0, 0, 0, 0, 0, 0];
  for (let z = 0; z < 6; z++) {
    const lista = listas[z], q = Math.round(lista.length * R.CANTEIROS / 1000);
    total[z] = lista.length;
    for (let k = 0; k < q; k++) {
      const i = lista[rnd(306) % lista.length], amb = ambiente(i);
      if (amb) cands.push({ i, amb, z, h: rnd(307) });
    }
  }
  cands.sort((p, q) => (p.z > 0) - (q.z > 0) || p.h - q.h || p.i - q.i);
  const meios = [], canteiros = [];
  let jardins = 0, desertos = 0;
  // Lote 25: as moitas de Trichoderma, antes dos canteiros (a moita é larga e pede chão plano de
  // MOITA_PLANO para cada lado, que quase nunca cabe no vão sorteado de um canteiro): pontos de chão em
  // ordem sorteada, até MOITAS moitas, a MOITA_ESPACO uma da outra. O jardim depois cresce em volta.
  const moitas = [];
  for (let z = 0; z < 6; z++) for (const i of listas[z]) if (ambiente(i)?.chao) moitas.push([hash(seed, i, z, 995), i, z]);
  moitas.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  let nMoitas = 0;
  for (const [, i, z] of moitas) {
    if (nMoitas >= R.MOITAS) break;
    const amb = ambiente(i), ct = novo({ i, amb, z, h: 0 });
    if (!pegavel(ct.x, ct.y) || perto(meios, ct.x, ct.y, R.MOITA_ESPACO)) continue;
    const pts = vaoDe(ct.x, ct.y, -1, R.MOITA_PLANO + 2), k = pts.findIndex(p => p[0] === ct.x);
    if (k < 0) continue;
    const col = vegeta(ct, 'moita_trichoderma', pts[k][0], pts[k][1], 0, pts, k, 0);
    if (!col) continue;
    ct.k = canteiros.length; col.canteiro = ct.k; nMoitas++;
    meios.push([ct.x, ct.y]);
    canteiros.push({ id: ct.k, x: ct.x, y: ct.y, apoio: APOIO[1], ambiente: amb.a, densidade: ct.d,
      vao: null, membros: ct.membros, especies: [...new Set(ct.especies)], tipos: [...new Set(ct.tipos)], arvore: false });
  }
  for (const c of cands) {
    const ct = novo(c);
    if (!pegavel(ct.x, ct.y) || vaoDono[c.i] || perto(meios, ct.x, ct.y, R.CANTEIRO_ESPACO)) { recusas.ocupada++; continue; }
    if ((rnd(309) & 255) >= Math.max(R.DESERTO_MIN, ct.d)) { recusas.deserto++; continue; }
    ct.k = canteiros.length;
    canteiroVeg(ct);
    if (!ct.membros.length) continue;
    for (const col of colonias) if (ct.membros.includes(col.id)) col.canteiro = ct.k;
    meios.push([ct.x, ct.y]);
    porAmbiente[ct.amb.a]++;
    if (ct.d >= R.DENSO_JARDIM) jardins++; else if (ct.d < R.DENSO_DESERTO) desertos++;
    canteiros.push({ id: ct.k, x: ct.x, y: ct.y, apoio: APOIO[ct.amb.chao ? 1 : ct.amb.teto ? 4 : 2], ambiente: ct.amb.a, densidade: ct.d,
      vao: ct.vao, membros: ct.membros, especies: [...new Set(ct.especies)], tipos: [...new Set(ct.tipos)], arvore: false });
  }
  // Cada tipo do Lote 24 em toda zona: o que faltou numa zona (o fundo e o pé-de-grade têm pouca
  // superfície) procura lugar nos pontos de superfície dela, em ordem sorteada, até GARANTE tentativas.
  // (VEG_GARANTE_N por zona: a galeria da minhoca, depois, ainda pode cortar uma.)
  const tem = new Map(), galeria = new Uint8Array(W * H);
  if (g.linhaDaMinhoca) {
    const { linha, RP } = g.linhaDaMinhoca(), m = RP + 6;
    for (let k = 0; k < linha.length; k += 2) for (let y = linha[k + 1] - m; y <= linha[k + 1] + m; y++) for (let x = linha[k] - m; x <= linha[k] + m; x++)
      if (x >= 0 && y >= 0 && x < W && y < H) galeria[y * W + x] = 1;
  }
  for (const p of plantas) tem.set(p.tipo + ':' + p.zona, (tem.get(p.tipo + ':' + p.zona) ?? 0) + 1);
  const semGaleria = [];
  for (let z = 0; z < 6; z++) for (const t of [...Object.keys(R.VEGETACAO.planta), ...Object.keys(R.VEGETACAO.rasteira)]) {
    if (VEG[t].velho || VEG[t].chao || !listas[z].length) continue;
    const opcoes = semGaleria[z] ??= listas[z].filter(i => !galeria[i]);
    for (let q = 0; q < R.VEG_GARANTE && opcoes.length && (tem.get(t + ':' + z) ?? 0) < R.VEG_GARANTE_N; q++) {
      const i = opcoes[hash(seed, z, q, 540 + t.length) % opcoes.length], amb = ambiente(i);
      if (!amb) continue;
      const ct = novo({ i, amb, z, h: 0 });
      if (!pegavel(ct.x, ct.y)) continue;
      const deitado = amb.chao || amb.teto, a = deitado ? 0 : 1;
      const pts = deitado ? vaoDe(ct.x, ct.y, amb.chao ? -1 : 1, R.CANTEIRO_VAO[0] + R.CANTEIRO_VAO[1]) : vaoParede(ct.x, ct.y, amb.nx, R.PAREDE_VAO[0] + R.PAREDE_VAO[1]);
      let col = null;
      for (let k = 0; k < pts.length && !col; k++) col = poe(ct, t, pts, k, a);
      if (!col) continue;
      ct.k = canteiros.length; col.canteiro = ct.k; tem.set(t + ':' + z, (tem.get(t + ':' + z) ?? 0) + 1);
      canteiros.push({ id: ct.k, x: ct.x, y: ct.y, apoio: APOIO[amb.chao ? 1 : amb.teto ? 4 : 2], ambiente: amb.a, densidade: ct.d,
        vao: null, membros: ct.membros, especies: [...new Set(ct.especies)], tipos: [...new Set(ct.tipos)], arvore: false });
    }
  }
  let familiasMax = 0, arvoresMax = 0;
  for (const c of mascara) familiasMax = Math.max(familiasMax, popcount(c));
  for (const c of arvores) arvoresMax = Math.max(arvoresMax, c);
  const cobertura = cobertas.map((c, z) => total[z] ? Math.round(1000 * c / total[z]) / 10 : 0);
  // --- Arsenal (J2, Parte A) -----------------------------------------------------------------------
  // As colônias de munição, semeadas à parte depois do jardim (e da raiz viva: o gerador chama isto
  // no fim, com o colo de cada planta), com mínimo garantido de cada uma e fora do limite de famílias.
  // O caminho com folga não as barra: o colêmbolo passa pela vegetação (J1). Os abrigos, sim (P1: sem as
  // raízes carimbadas da G4, o sorteio chegou a pôr munição dentro de um abrigo, onde ele renasce).
  const arsenal = (colos, supDe) => {
    proibido.fill(0);
    for (const a of v.abrigos) veda(a.x, a.y, a.w, a.h);
    const lista = [];
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
      const i = y * W + x;
      if (mat[i] === M.AR && !dono[i] && encosta(i)) lista.push(i);
    }
    // Perto de óxido (a até SOLUB_OXIDO células, em quadrado): soma acumulada das células de óxido.
    const S = new Int32Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) for (let x = 0, linha = 0; x < W; x++) {
      linha += mat[y * W + x] === M.OXIDO ? 1 : 0;
      S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + linha;
    }
    const pertoDeOxido = i => {
      const x = i % W, y = (i - x) / W, r = I.SOLUB_OXIDO;
      const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(W, x + r + 1), y1 = Math.min(H, y + r + 1);
      return S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0] > 0;
    };
    const molhada = i => {
      const x = i % W, y = (i - x) / W;
      for (const [dx, dy] of N8) {
        const j = (y + dy) * W + x + dx;
        if (mat[j] === M.AGUA || (CAP[mat[j]] && wat[j] * 256 >= CAP[mat[j]] * I.DESNIT_UMIDO)) return true;
      }
      return false;
    };
    const zonaDe = i => { const x = i % W, y = (i - x) / W; return rede[i] === REDE_CEU ? 0 : Math.max(1, Math.min(5, g.zona(x, y))); };
    // Lote 27 (aprovado pelo Marco em 11/12/2026): a colônia de placa 'dep' (20 a 40 células), sem crosta,
    // centrada no ponto e girada com o apoio (chão, parede, teto); cada coluna assenta na superfície
    // (colocar). A solubilizadora clareia o mineral em volta (o halo, só cor).
    const halo27 = [0, 2, 4].map(k => parseInt(EXTRA27.halo.slice(1 + k, 3 + k), 16));
    const desenha = (tipo, i, amb) => {
      const x = i % W, y = (i - x) / W, g27 = [0, 3, 2, 1][giroDe(amb)], e = ESPECIE_DE[tipo];
      const col = gera(tipo, hash(seed, x, y, 467), 'dep'), u = -(col.w >> 1), [ux, uy] = [[u, 0], [0, -u], [-u, 0], [0, u]][g27];
      const tons = [];
      colocar(col, x + ux, y + uy, g27, solido, (X, Y, cor) => { pega(X, Y, { e, c: rgbDe(cor) }); },
        { halo: tipo === 'solubilizadora' ? (X, Y, f) => tons.push([X, Y, f]) : null });
      for (const [X, Y, f] of tons) {
        if (X < 0 || Y < 0 || X >= W || Y >= H || mat[Y * W + X] === M.AR || mat[Y * W + X] === M.AGUA || mat[Y * W + X] === M.VIDA) continue;
        const j = Y * W + X;
        for (let c = 0; c < 3; c++) rgb[j * 3 + c] = Math.round(rgb[j * 3 + c] + (halo27[c] - rgb[j * 3 + c]) * f);
      }
      return 'placa (Lote 27)';
    };
    const ESPECIE_DE = { solubilizadora: E.SOLUBILIZADORA, pseudomonas: E.PSEUDOMONAS, bacillus: E.BACILLUS, desnitrificante: E.DESNITRIFICANTE, rizobio: E.RIZOBIO };
    const feitas = { solubilizadora: 0, pseudomonas: 0, bacillus: 0, desnitrificante: 0, rizobio: 0 };
    const poe = (tipo, i) => {
      const x = i % W, y = (i - x) / W;
      if (!pegavel(x, y)) return false;
      const amb = ambiente(i);
      if (!amb) return false;
      const ct = { k: -1, z: zonaDe(i), amb, membros: [], especies: [], tipos: [] };
      abre();
      const forma = desenha(tipo, i, amb);
      const col = fecha(ESPECIE_DE[tipo], forma, 'arsenal', ct, [], true, true);
      if (!col) return false;
      col.tipo = tipo; feitas[tipo]++;
      return true;
    };
    // Rizóbio: a faixa no sulco de cada planta (o chão do solo, logo acima da superfície, junto ao colo).
    for (const cx of colos) {
      let ok = false;
      for (let d = 0; d <= I.RIZOBIO_FAIXA && !ok; d++) for (const s of d ? [-1, 1] : [1]) {
        const x = cx + s * d;
        if (x < 3 || x >= W - 3) continue;
        let y = supDe(x) - 1;
        while (y > 3 && mat[y * W + x] !== M.AR) y--;
        if (poe('rizobio', y * W + x)) { ok = true; break; }
      }
    }
    // As outras, até o mínimo de cada uma (candidatos sorteados entre as superfícies).
    const filtro = {
      solubilizadora: pertoDeOxido,
      pseudomonas: i => zonaDe(i) <= 2,
      bacillus: i => zonaDe(i) >= 1,
      desnitrificante: i => molhada(i),
    };
    for (const tipo of ['solubilizadora', 'pseudomonas', 'bacillus', 'desnitrificante']) {
      const min = I.ARSENAL_MIN[tipo];
      for (let t = 0; t < 4000 && feitas[tipo] < min && lista.length; t++) {
        const i = lista[rnd(470) % lista.length];
        if (filtro[tipo](i)) poe(tipo, i);
      }
      // O sorteio não achou o mínimo (o lugar certo é raro nesta fase): varre a lista inteira, a partir de
      // um ponto sorteado, com passo largo (para não amontoar).
      if (feitas[tipo] < min && lista.length) {
        const n = lista.length, ini = rnd(470) % n, passo = Math.max(1, Math.floor(n / 997));
        for (let q = 0; q < passo && feitas[tipo] < min; q++)
          for (let k = q; k < n && feitas[tipo] < min; k += passo) { const i = lista[(ini + k) % n]; if (filtro[tipo](i)) poe(tipo, i); }
      }
    }
    return feitas;
  };
  return { colonias, crescem, plantas, canteiros, porEspecie: Array.from(porEspecie), porAmbiente: Array.from(porAmbiente), cobertura,
    superficie: total, familiasMax, arvoresMax, jardins, desertos, recusas, candidatos: cands.length, arsenal, eco: opcoes.eco ? ecoCant : null };
}

// Ruído de valor em 2D (0..255), por acesso direto.
const fade = (t, n) => Math.floor(t * t * (3 * n - 2 * t) * 256 / (n * n * n));
function ruido(seed, x, y, passo, canal) {
  const gx = Math.floor(x / passo), gy = Math.floor(y / passo);
  const fx = fade(x - gx * passo, passo), fy = fade(y - gy * passo, passo);
  const a = hash(seed, gx, gy, canal) & 255, b = hash(seed, gx + 1, gy, canal) & 255;
  const c = hash(seed, gx, gy + 1, canal) & 255, d = hash(seed, gx + 1, gy + 1, canal) & 255;
  return ((a * (256 - fx) + b * fx) * (256 - fy) + (c * (256 - fx) + d * fx) * fy) >> 16;
}

// Arco de 1 célula de (x0, y0) a (x1, y1), estufado `h` células para o lado da normal (curva de
// Bézier de 2º grau, em inteiros). Só desenha se der para pegar tudo (o fio não fica solto).
function arco(x0, y0, x1, y1, nx, ny, h, pega, nossa) {
  const mx = ((x0 + x1) >> 1) + nx * h, my = ((y0 + y1) >> 1) + ny * h, pts = [];
  let cx = x0, cy = y0;
  const T = 24;
  for (let t = 1; t <= T; t++) {
    const a = (T - t) * (T - t), b = 2 * (T - t) * t, c = t * t;
    const x = Math.round((a * x0 + b * mx + c * x1) / (T * T)), y = Math.round((a * y0 + b * my + c * y1) / (T * T));
    if (x === cx && y === cy) continue;
    if (x !== cx && y !== cy) pts.push([x, cy]);
    pts.push([x, y]); cx = x; cy = y;
  }
  for (const [x, y] of pts) if (!nossa(x, y) && !pega(x, y)) return false;
  return true;
}

// Durante a partida: o micélio avança pelas pontas e ramifica, o Fusarium avança pela superfície
// como crosta e o mixomiceto rasteja (ganha uma célula na frente e perde uma atrás). Só na região
// ativa, uma vez a cada PERIODO tiques; cada colônia anda com chance PASSO/100. As colônias são
// copiadas da fase (a fase gerada não muda).
//
// J2 (Parte B): o pedaço de Fusarium que cai longe (explosão, respingo da chuva forte) vira colônia
// nova (novaColonia), que cresce até CARGAS.FUSARIO_NOVA células. O Fusarium cresce mais com Fe
// dissolvido perto e no solo encharcado ou compactado, e para com pioverdina, Bacillus ou
// Trichoderma depositados perto (ambienteFusarium).
export class Recife {
  constructor(dados) {
    this.colonias = (dados?.crescem ?? []).map(c => ({ ...c, celulas: c.celulas.slice(), pontas: c.pontas.map(p => ({ ...p })), vivo: true }));
    this.passos = 0; this.novas = 0;
    this.serial = 1 << 20;
  }
  // Pedaço de Fusarium que pousou em i (já é célula viva, espécie FUSARIUM, colônia `sol`): junta-se
  // à colônia encostada que cresce, ou começa uma nova.
  novaColonia(w, i, sol) {
    const W = w.width;
    for (const [dx, dy] of N8) {
      const j = i + dx + dy * W;
      if (j < 0 || j >= w.mat.length || w.mat[j] !== M.VIDA || w.sol[j] !== sol || w.solk[j] !== E.FUSARIUM) continue;
      const c = this.colonias.find(o => o.vivo && o.especie === E.FUSARIUM && o.sol === sol && o.celulas.includes(j));
      if (c) { c.celulas.push(i); c.n++; return c; }
    }
    const x = i % W, y = w.top + Math.floor(i / W);
    const c = { id: this.serial++, sol, especie: E.FUSARIUM, x, y, celulas: [i], pontas: [], tamanho: 1, n: 1, max: CG.FUSARIO_NOVA, tx: 1, ty: 0, vivo: true };
    this.colonias.push(c); this.novas++;
    return c;
  }
  // E1, B2: o pontinho de colônia que caiu do colêmbolo (ou saiu nas fezes) e pegou em i (já é célula
  // viva da espécie e, presa): o Fusarium junta-se à colônia encostada ou começa uma nova; o micélio
  // começa uma colônia nova com uma ponta, até `max` células. As outras ficam paradas, como o recife.
  semear(w, i, e, sol, max) {
    if (e === E.FUSARIUM) return this.novaColonia(w, i, sol);
    if (e !== E.MICELIO) return null;
    const W = w.width, x = i % W, y = w.top + Math.floor(i / W);
    const c = { id: this.serial++, sol, especie: E.MICELIO, x, y, celulas: [i], pontas: [{ i, dir: hash(w.seed, w.tick, i, 356) & 63, falhas: 0 }],
      tamanho: 1, n: 1, max, vivo: true };
    this.colonias.push(c); this.novas++;
    return c;
  }
  // O que está em volta de (x, y) faz o Fusarium crescer mais (devolve as tentativas a mais) ou parar
  // (-1): pioverdina na água ou Bacillus e Trichoderma depositados (w.cargas.marca) a até INIBE_R; Fe
  // dissolvido a até FE_R; solo encharcado ou compactado encostado.
  ambienteFusarium(w, x, y) {
    const r = Math.max(CG.INIBE_R, CG.FE_R), marca = w.cargas?.marca;
    let fe = false;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (!w.inside(x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy), m = w.mat[j], perto = Math.abs(dx) <= CG.INIBE_R && Math.abs(dy) <= CG.INIBE_R;
      if (m === M.AGUA && w.sol[j]) {
        if (w.solk[j] === SOL.PIOVERDINA && perto) return -1;
        if (w.solk[j] === SOL.FERRO && Math.abs(dx) <= CG.FE_R && Math.abs(dy) <= CG.FE_R) fe = true;
      } else if (m === M.VIDA && perto && marca && marca[j] && marca[j] === w.solk[j] && (marca[j] === E.BACILLUS || marca[j] === E.TRICHODERMA)) return -1;
    }
    let umido = false;
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy), m = w.mat[j];
      if (m === M.COMPACTADO || (CAP[m] && w.wat[j] * 256 >= CAP[m] * CG.UMIDO)) { umido = true; break; }
    }
    return (fe ? CG.FE_EXTRA : 0) + (umido ? CG.UMIDO_EXTRA : 0);
  }
  run(w) {
    if (!this.colonias.length || w.tick % R.PERIODO) return;
    // C1 (B3): molhadas crescem AGUA_VEZES passos (o mixomiceto rasteja mais); no seco, param.
    const tom = tomDaAgua(w), vezes = tom === 0 ? RA.AGUA_VEZES : tom >= RA.PARA_DE ? 0 : 1;
    for (const c of this.colonias) {
      // C1 (B3): a rede em esclerócio (recife-agua.js) fica parada até a chuva.
      // Lote 24: o micélio e o Fusarium põem uma peça por passo (várias células): chance PASSO_PECA.
      const chance = c.especie === E.MICELIO || c.especie === E.FUSARIUM ? R.PASSO_PECA : R.PASSO;
      if (!c.vivo || c.duro || !w.inside(c.x, c.y) || hash(w.seed, w.tick, c.id, 350) % 100 >= chance) continue;
      for (let v = 0; v < vezes && c.vivo; v++) {
        if (c.especie === E.MICELIO) this.micelio(w, c);
        else if (c.especie === E.FUSARIUM) this.fusarium(w, c);
        else this.mixomiceto(w, c);
      }
    }
  }
  nossa(w, c, i) { return w.mat[i] === M.VIDA && w.sol[i] === c.sol && w.solk[i] === c.especie; }
  // Ar encostado em substrato (sólido que não é colônia nem borda do mundo).
  superficie(w, x, y) {
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      const m = w.mat[w.index(x + dx, y + dy)];
      if (m !== M.AR && m !== M.VIDA && m !== M.AGUA && m !== M.GAS && m !== M.MUCILAGEM) return true;
    }
    return false;
  }
  livre(w, x, y) { return w.inside(x, y) && x >= 2 && y >= 2 && x < w.width - 2 && y < w.height - 2 && w.mat[w.index(x, y)] === M.AR; }
  nasce(w, c, x, y, vcor = 0) {
    const i = w.index(x, y);
    w.mat[i] = M.VIDA; w.sol[i] = c.sol; w.solk[i] = c.especie; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
    if (vcor) w.vcor[i] = vcor;
    w.vx[i] = w.vy[i] = 0; w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y); this.passos++;
    return i;
  }
  some(w, i) {
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
  }
  // Lote 24: o micélio e o Fusarium crescem pondo uma peça rasteira nova (pecaRasteira) na borda da
  // colônia, já assentada na superfície e girada com o apoio; nunca mancha por fórmula. A célula nova
  // tem a cor do pixel da peça (vcor).
  micelio(w, c) { this.pecaNova(w, c, R.MICELIO_MAX, 351); }
  fusarium(w, c) {
    if (c.n >= (c.max ?? R.FUSARIUM_MAX) || !c.celulas.length) { if (!c.celulas.length) c.vivo = false; return; }
    const k = hash(w.seed, w.tick, c.id, 355) % c.celulas.length, i = c.celulas[k];
    if (!this.nossa(w, c, i)) { c.celulas[k] = c.celulas[c.celulas.length - 1]; c.celulas.pop(); return; }
    const extra = this.ambienteFusarium(w, i % w.width, w.top + Math.floor(i / w.width));
    for (let t = 0; t <= extra && c.n < (c.max ?? R.FUSARIUM_MAX); t++) this.pecaNova(w, c, R.FUSARIUM_MAX, t ? 370 + 2 * t : 355);
  }
  // O substrato onde a peça assenta: sólido que não é colônia, água, gás nem mucilagem.
  substrato(w, x, y) {
    if (!w.inside(x, y)) return true;
    const m = w.mat[w.index(x, y)];
    return m !== M.AR && m !== M.VIDA && m !== M.AGUA && m !== M.GAS && m !== M.MUCILAGEM;
  }
  pecaNova(w, c, max, canal) {
    if (c.n >= (c.max ?? max) || !c.celulas.length) { if (!c.celulas.length) c.vivo = false; return; }
    // Procura a borda: até PECA_PROCURA células da colônia, sorteadas.
    for (let tenta = 0; tenta < R.PECA_PROCURA; tenta++) {
      const k = hash(w.seed, w.tick, c.id, canal + 7 * tenta) % c.celulas.length, i = c.celulas[k];
      if (!this.nossa(w, c, i)) { c.celulas[k] = c.celulas[c.celulas.length - 1]; c.celulas.pop(); if (!c.celulas.length) return; continue; }
      const W = w.width, x = i % W, y = Math.floor(i / W), h = hash(w.seed, w.tick, c.id, canal + 7 * tenta + 1);
      // Um lugar de ar encostado no substrato, ao lado da colônia; o giro vem do apoio (chão, parede, teto).
      for (let q = 0; q < 8; q++) {
        const [dx, dy] = N8[(h + q) & 7], bx = x + dx, by = y + dy;
        if (!this.livre(w, bx, by)) continue;
        const giro = this.substrato(w, bx, by + 1) ? 0 : this.substrato(w, bx - 1, by) ? 1 : this.substrato(w, bx, by - 1) ? 2 : this.substrato(w, bx + 1, by) ? 3 : -1;
        if (giro < 0) continue;
        const tipo = c.tipo ?? (c.especie === E.MICELIO ? 'micelio' : 'fusarium'), P = pecaRasteira(tipo, hash(w.seed, w.tick, c.id, canal + 7 * tenta + 2));
        let n = 0;
        rasterizar(P, (px, py, cor) => {
          if (c.n >= (c.max ?? max) || !this.livre(w, px, py)) return;
          const r = parseInt(cor.slice(1, 3), 16), g = parseInt(cor.slice(3, 5), 16), b = parseInt(cor.slice(5, 7), 16);
          c.celulas.push(this.nasce(w, c, px, py, vcorDe(c.especie, r, g, b))); c.n++; n++;
        }, bx, by, giro, null, (px, py) => this.substrato(w, px, py));
        if (n) return;
      }
    }
  }

  mixomiceto(w, c) {
    // Confere as células (o que foi cavado ou se soltou sai da lista).
    const cel = c.celulas;
    for (let k = cel.length - 1; k >= 0; k--) if (!this.nossa(w, c, cel[k])) { cel[k] = cel[cel.length - 1]; cel.pop(); }
    if (cel.length < R.MANCHA_MIN >> 1) { c.vivo = false; return; }
    const W = w.width, proj = i => (i % W) * c.tx + Math.floor(i / W) * c.ty;
    let frente = cel[0], tras = cel[0];
    for (const i of cel) { const p = proj(i); if (p > proj(frente) || (p === proj(frente) && i < frente)) frente = i; if (p < proj(tras) || (p === proj(tras) && i < tras)) tras = i; }
    const fx = frente % W, fy = Math.floor(frente / W);
    let alvo = -1, melhor = -Infinity;
    for (const [dx, dy] of N8) {
      const x = fx + dx, y = fy + dy;
      if (!this.livre(w, x, y) || !this.superficie(w, x, y)) continue;
      const p = dx * c.tx + dy * c.ty;
      if (p >= 0 && p > melhor) { melhor = p; alvo = w.index(x, y); }
    }
    // Sem caminho à frente: vira para o outro lado.
    if (alvo < 0) { c.tx = -c.tx; c.ty = -c.ty; return; }
    const ax = alvo % W, ay = Math.floor(alvo / W);
    // Passo diagonal: a célula do lado entra antes (a película continua inteira).
    if (ax !== fx && ay !== fy) {
      if (this.livre(w, ax, fy)) cel.push(this.nasce(w, c, ax, fy));
      else if (this.livre(w, fx, ay)) cel.push(this.nasce(w, c, fx, ay));
    }
    cel.push(this.nasce(w, c, ax, ay));
    c.x = ax; c.y = ay;
    // Um arco novo na frente, de vez em quando (a rede se refaz enquanto anda).
    if (hash(w.seed, w.tick, c.id, 357) % R.MIXO_ARCO === 0) {
      let nx = 0, ny = 0;
      for (const [dx, dy] of N4) if (w.inside(ax + dx, ay + dy) && !this.livre(w, ax + dx, ay + dy) && w.mat[w.index(ax + dx, ay + dy)] !== M.VIDA) { nx = -dx; ny = -dy; break; }
      const bx = ax - Math.round(c.tx * 8), by = ay - Math.round(c.ty * 8);
      if ((nx || ny) && w.inside(bx, by) && this.nossa(w, c, w.index(bx, by))) {
        const novos = [];
        arco(ax, ay, bx, by, nx, ny, 3, (x, y) => { if (!this.livre(w, x, y)) return false; novos.push(this.nasce(w, c, x, y)); return true; },
          (x, y) => w.inside(x, y) && this.nossa(w, c, w.index(x, y)));
        cel.push(...novos);
      }
    }
    // Perde atrás o que ganhou na frente (o tamanho fica).
    while (cel.length > c.tamanho) {
      let k = 0;
      for (let q = 1; q < cel.length; q++) { const p = proj(cel[q]), b = proj(cel[k]); if (p < b || (p === b && cel[q] < cel[k])) k = q; }
      this.some(w, cel[k]);
      cel[k] = cel[cel.length - 1]; cel.pop();
    }
  }
}
