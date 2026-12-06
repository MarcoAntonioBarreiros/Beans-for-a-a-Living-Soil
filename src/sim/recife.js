import { M, P, CAP, RECIFE as R } from './params.js';
import { hash } from './rng.js';
import { RAMPA, cosT, sinT, corPelota } from './texturas.js';

// Recife do solo (etapa G3, seção 4 de docs/gerador-fase.md): a pele viva das superfícies.
//
// Cada crescimento é desenhado célula a célula como material, por um gerador pequeno da sua forma
// (crosta, roseta, cacho, tufo ramificado, almofada, tapete, hastes em estrela, taças, hastes com
// cabeça, rede, agulhas, bolinhas, monte). Os
// vivos são VIDA, com a espécie em `solk` e a colônia em `sol`; os minerais são o material deles
// (agulhas de GESSO, concreções de OXIDO, montinhos de COPROLITO). O gerador de fase espalha as
// sementes nas superfícies (teto, parede, chão), conforme o microambiente: luz, matéria orgânica,
// umidade, galeria, faixa. Regras do mosaico: cor por colônia (uma família de 4 tons, com contorno de
// 1 célula mais escuro), forma por espécie, mancha mínima e no máximo RECIFE.FAMILIAS famílias de cor
// por tela, com uma dominante por microambiente em cada bairro.
//
// Durante a partida (classe Recife), só o micélio, o Fusarium e o mixomiceto mudam, e só na região
// ativa. Tudo em inteiros e por hash: a mesma semente dá o mesmo recife.

// ESPORODOQUIO não é colônia: é a parte laranja do Fusarium (as almofadas de esporos), com a cor
// dela e a família do Fusarium no limite por tela. A plântula saiu do recife no G3b (fora de escala).
export const ESPECIE = Object.freeze({ MUSGO: 1, TRICHODERMA: 2, LIQUEN: 3, MICELIO: 4, MIXOMICETO: 5, SERRATIA: 6,
  LEVEDURA: 7, ACTINO: 8, FUSARIUM: 9, AGULHA: 10, CONCRECAO: 11, MANGANES: 12, COPROLITO: 13, ESPORODOQUIO: 14 });
export const NOME_ESPECIE = ['', 'musgo', 'Trichoderma (conidióforos verdes)', 'líquen vermelho', 'micélio branco',
  'mixomiceto amarelo', 'colônia vermelha (Serratia)', 'levedura rosada', 'actinomiceto (pó)', 'Fusarium (tapete roxo)',
  'agulhas de gesso', 'concreção de ferro', 'concreção de manganês', 'montinho de coprólito', 'esporodóquio de Fusarium'];
// Família de cor de cada espécie, no limite por tela (0 = não conta: as peças da cor da própria
// terra).
export const CONTA = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 0, 0, 9];
// Os que crescem durante a partida.
export const CRESCE = [0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0];
const E = ESPECIE;

const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const fam = (...v) => v.map(l => l.map(hex));
// Famílias de cor dos vivos: [contorno, escuro, médio, claro], duas variantes (a colônia sorteia
// uma). Cor forte, mas fosca. Branco, só o micélio (G3b): cada espécie tem o seu matiz, para não
// se confundirem no escuro.
const FAMILIA = {
  [E.MUSGO]: fam(['#132a10', '#2a5418', '#3f7a22', '#62a234'], ['#1b2c0c', '#44621a', '#648a24', '#8db63a']),
  // Trichoderma: contorno mais claro que o dos outros (pés de 2 células, todos de contorno; escuro,
  // sumiam contra o ar).
  [E.TRICHODERMA]: fam(['#155846', '#1f7058', '#2a9672', '#5cc296'], ['#175430', '#1f6c44', '#299260', '#56ba86']),
  [E.LIQUEN]: fam(['#3a0f08', '#7e2414', '#a8381c', '#cc5a2c'], ['#3e0b10', '#861e22', '#ae2e2c', '#d4523e']),
  [E.MICELIO]: fam(['#6e6a62', '#b8b2a6', '#dcd7cc', '#f2eee6'], ['#74695a', '#c0b6a0', '#e0d7c2', '#f4eee0']),
  [E.MIXOMICETO]: fam(['#5a4006', '#b88a10', '#dcb01c', '#f4d646'], ['#5e3606', '#bc7812', '#e29e1e', '#f4c646']),
  [E.SERRATIA]: fam(['#3c0612', '#8a0e24', '#bc1a32', '#e24452'], ['#40081a', '#94122e', '#c4203e', '#e8586a']),
  [E.LEVEDURA]: fam(['#5a2430', '#ae586a', '#d07c8a', '#eca8b0'], ['#562232', '#a8526a', '#c8748e', '#e4a0b4']),
  [E.ACTINO]: fam(['#262c38', '#4a5468', '#687690', '#8e9cb4'], ['#2a2e3a', '#505870', '#707a94', '#96a0b8']),
  [E.FUSARIUM]: fam(['#3a1434', '#7a2e6c', '#a44a8a', '#ca7aac'], ['#3e1a3a', '#84386e', '#ac5890', '#d08ab4']),
  [E.ESPORODOQUIO]: fam(['#4a1c06', '#a4480e', '#d86a1a', '#f29a42'], ['#4e2008', '#aa5010', '#dc7420', '#f4a44c']),
};
const CINZA = fam(['#202020', '#505050', '#707070', '#909090'])[0];
// Minerais: concreção de manganês (preta-arroxeada) e ferro (a rampa das concreções do G1b).
const MANGANES = ['#0c080a', '#1a1218', '#2a1e26', '#3e2e38', '#54404c'].map(hex);
const HUMUS = [51, 35, 26];

// Ruído de valor em 2D (0..255), por acesso direto.
const fade = (t, n) => Math.floor(t * t * (3 * n - 2 * t) * 256 / (n * n * n));
function ruido(seed, x, y, passo, canal) {
  const gx = Math.floor(x / passo), gy = Math.floor(y / passo);
  const fx = fade(x - gx * passo, passo), fy = fade(y - gy * passo, passo);
  const a = hash(seed, gx, gy, canal) & 255, b = hash(seed, gx + 1, gy, canal) & 255;
  const c = hash(seed, gx, gy + 1, canal) & 255, d = hash(seed, gx + 1, gy + 1, canal) & 255;
  return ((a * (256 - fx) + b * fx) * (256 - fy) + (c * (256 - fx) + d * fx) * fy) >> 16;
}
const forte = (c, out, o) => {
  const l = (c[0] * 77 + c[1] * 150 + c[2] * 29) >> 8, k = R.COR_FORTE;
  out[o] = l + (((c[0] - l) * k) >> 8); out[o + 1] = l + (((c[1] - l) * k) >> 8); out[o + 2] = l + (((c[2] - l) * k) >> 8);
};

// Cor de uma célula viva, pela vizinhança na própria colônia (mesma espécie e mesmo `sol`):
// contorno (célula da borda com corpo atrás dela), luz de cima à esquerda logo dentro da borda,
// sombra embaixo à direita, miolo médio. Fio de uma célula (sem corpo atrás) fica claro. Cada
// espécie tem o seu padrão no miolo. Só depende do estado: serve ao gerador e à partida.
export function tomVida(mat, sol, solk, W, i, out, o = 0) {
  const s = sol[i], k = solk[i], f = FAMILIA[k]?.[s & 1] ?? CINZA;
  const eh = j => mat[j] === M.VIDA && sol[j] === s && solk[j] === k;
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
    // Actinomiceto: pó (pontilhado claro e escuro no miolo todo).
    else if (k === E.ACTINO) t = (h & 3) === 0 ? 3 : (h & 3) === 1 ? 1 : t;
    else if (k === E.FUSARIUM && t === 2 && (h & 7) === 0) t = 3;
    else if (k === E.LIQUEN && t === 2 && (h & 7) === 0) t = 1;
  }
  forte(f[t], out, o);
  return out;
}
// Detrito: o pedaço que se solta da colônia é matéria orgânica (morta), escurecida.
export const detrito = (r, g, b) => [(r * 3 + HUMUS[0] * 5) >> 3, (g * 3 + HUMUS[1] * 5) >> 3, (b * 3 + HUMUS[2] * 5) >> 3];
// Recolore a célula viva i e as vivas a até 2 células (depois de a colônia crescer ou perder uma
// célula). `cr`, `cg`, `cb`: camadas de cor.
const tmp = [0, 0, 0];
export function recolorir(mat, sol, solk, cr, cg, cb, W, H, i) {
  const x0 = i % W, y0 = (i - x0) / W;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = x0 + dx, y = y0 + dy;
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue;
    const j = y * W + x;
    if (mat[j] !== M.VIDA) continue;
    tomVida(mat, sol, solk, W, j, tmp);
    cr[j] = tmp[0]; cg[j] = tmp[1]; cb[j] = tmp[2];
  }
}

// Microambientes (onde a semente caiu) e o elenco de cada um. Cada microambiente tem uma ou mais
// alternativas [dominante, segundas, raras]. A luz e as paredes úmidas sorteiam a alternativa uma
// vez por fase (musgo ou líquen; Serratia ou levedura): a tela tem a largura de um bairro, então
// quase toda tela veria dois bairros, e dois elencos não cabem em cinco famílias. A variedade
// dessas fica de uma semente para outra. Os minerais (horizonte B e fundo) mudam de bairro em
// bairro. Número negativo: a dominante daquele outro microambiente (−1 − AMB). Um bairro por fase
// é o do Fusarium: lá ele é a dominante das paredes úmidas, no lugar da Serratia ou da levedura;
// outro bairro é o do Trichoderma: lá ele toma o lugar do micélio branco (tetos perto de matéria
// orgânica, canais de raiz e a segunda da matéria orgânica). Ver `elenco`; na divisa, a tela que
// veria os dois fica com o que chegou primeiro.
const AMB = Object.freeze({ LUZ_SOLO: 0, LUZ_PALHA: 1, MO: 2, RAIZ: 3, TETO_MO: 4, UMIDO: 5, SECO: 6, GALERIA: 7,
  B: 8, B_GESSO: 9, B_UMIDO: 10, PE: 11, FUNDO: 12 });
export const NOME_AMB = ['superfície (solo, com luz)', 'palhada (com luz)', 'matéria orgânica', 'canal de raiz morta',
  'teto ou parede perto de matéria orgânica', 'parede ou chão úmido', 'parede ou teto seco', 'chão de galeria de minhoca',
  'horizonte B', 'horizonte B perto de gesso', 'horizonte B úmido (lente)', 'pé-de-grade', 'fundo'];
// Grupo de sorteio de cada microambiente (quem sorteia junto) e se gira de bairro em bairro.
const GRUPO = [0, 0, 2, 3, 4, 5, 6, 7, 8, 9, 5, 11, 12], GIRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1];
const OPCOES = [
  [[E.MUSGO, [], []], [E.LIQUEN, [], []]],
  [[E.MUSGO, [E.MIXOMICETO], []], [E.LIQUEN, [E.MIXOMICETO], []]],
  [[E.MIXOMICETO, [-1 - 4], []]],
  [[E.MICELIO, [], []]],
  [[E.MICELIO, [], []]],
  [[E.SERRATIA, [], []], [E.LEVEDURA, [], []]],
  [[E.ACTINO, [], []]],
  [[E.COPROLITO, [-1 - 5], []]],
  [[E.CONCRECAO, [], []], [E.AGULHA, [], []]],
  [[E.AGULHA, [E.CONCRECAO], []]],
  [[E.SERRATIA, [], []], [E.LEVEDURA, [], []]],
  [[E.ACTINO, [], []]],
  [[E.MANGANES, [], [E.AGULHA]], [E.CONCRECAO, [], [E.AGULHA]]],
];
// Zonas das sementes (índice de RECIFE.SEMENTES): 0 = superfície com luz; 1 a 5 = ZONA de fase.js.
export const NOME_ZONA_RECIFE = ['superfície com luz', 'camada de superfície', 'horizonte A', 'pé-de-grade', 'horizonte B', 'fundo'];
const REDE_CEU = 1, REDE_ANECICA = 2, REDE_ENDOGICA = 3, REDE_RAIZ = 4, PALHA = 0x30;
const ZONA_SUP = 1, ZONA_A = 2, ZONA_PE = 3, ZONA_B = 4, ZONA_FUNDO = 5;
const N4 = [[0, 1], [0, -1], [-1, 0], [1, 0]];
const N8 = [[0, 1], [0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
const popcount = v => { let n = 0; for (; v; v &= v - 1) n++; return n; };
// Direção (1/64 de volta, y para baixo) da normal (nx, ny) da superfície.
const rumo = (nx, ny) => ny > 0 ? 16 : ny < 0 ? 48 : nx > 0 ? 0 : 32;

// Semeia o recife na fase gerada (g: o Gerador de fase.js, depois da validação v). Escreve material,
// cor, `sol`, `solk`, água e ancoragem das células novas; não toca no caminho com folga nem nos
// abrigos que a validação achou. Devolve o resumo e as colônias que crescem durante a partida.
export function semearRecife(g, v) {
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
    return { a, nx, ny, chao, j };
  };
  // Espécie: a dominante do bairro, uma segunda ou uma rara. Devolve [espécie, nível].
  const nb = Math.ceil(W / R.BAIRRO), bairroFusarium = hash(seed, 0, 0, 310) % nb;
  const bairroTricho = nb > 1 ? (bairroFusarium + 1 + hash(seed, 0, 0, 309) % (nb - 1)) % nb : -1;
  const elenco = (a, x) => {
    const b = Math.floor(x / R.BAIRRO), alt = OPCOES[a];
    if ((a === AMB.UMIDO || a === AMB.B_UMIDO) && b === bairroFusarium) return [E.FUSARIUM, [], []];
    if ((a === AMB.TETO_MO || a === AMB.RAIZ) && b === bairroTricho) return [E.TRICHODERMA, [], []];
    return alt[(hash(seed, 0, GRUPO[a], 302) + (GIRA[a] ? b : 0)) % alt.length];
  };
  // Uma segunda da mesma família de cor da dominante entraria junto com ela (não gasta família da
  // tela); hoje nenhum elenco tem.
  const escolhe = (a, x) => {
    const [dom, seg, raras] = elenco(a, x);
    const segundas = seg.map(e => e < 0 ? elenco(-1 - e, x)[0] : e), r = rnd(303) % 100;
    if (r < R.DOMINANTE) return [dom, 0];
    if (r < R.DOMINANTE + R.SEGUNDA && segundas.length) {
      const e = segundas[rnd(304) % segundas.length];
      return [e, CONTA[e] === CONTA[dom] ? 0 : 1];
    }
    if (raras.length) return [raras[rnd(305) % raras.length], 2];
    return [dom, 0];
  };
  // Propostas de semente, por zona, e a ordem: dominantes primeiro, depois segundas e raras; em
  // cada nível, do meio de cada bairro para as bordas. Na divisa de dois bairros diferentes, a
  // colônia que traria a sexta família à tela fica de fora (uma faixa de transição).
  const propostas = [], porAmbiente = new Int32Array(OPCOES.length);
  const total = [0, 0, 0, 0, 0, 0];
  for (let z = 0; z < 6; z++) {
    const lista = listas[z], q = Math.round(lista.length * R.SEMENTES[z] / 1000);
    total[z] = lista.length;
    for (let k = 0; k < q; k++) {
      const i = lista[rnd(306) % lista.length], amb = ambiente(i);
      if (!amb) continue;
      const [e, nivel] = escolhe(amb.a, i % W);
      porAmbiente[amb.a]++;
      propostas.push({ i, e, nivel, amb, z, h: rnd(307) });
    }
  }
  const meio = i => Math.abs(i % W % R.BAIRRO - (R.BAIRRO >> 1));
  propostas.sort((p, q) => p.nivel - q.nivel || meio(p.i) - meio(q.i) || p.h - q.h || p.i - q.i);

  // Famílias por tela: máscara de espécies vistas por cantos de janela (grade de FAMILIA_PASSO).
  const PS = R.FAMILIA_PASSO, WW = P.CAMERA_LARGURA, WH = P.TELA_ALTURA;
  const GA = Math.ceil(W / PS) + 1, GB = Math.ceil(H / PS) + 1, mascara = new Uint16Array(GA * GB);
  const cantos = (x0, y0, x1, y1, f) => {
    const a0 = Math.max(0, Math.ceil((x0 - PS - WW + 1) / PS)), a1 = Math.min(GA - 1, Math.floor(x1 / PS));
    const b0 = Math.max(0, Math.ceil((y0 - PS - WH + 1) / PS)), b1 = Math.min(GB - 1, Math.floor(y1 / PS));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (f(b * GA + a) === false) return false;
    return true;
  };
  const cabe = (e, x, y) => !CONTA[e] || cantos(x - 40, y - 40, x + 40, y + 40, c => (mascara[c] & (1 << CONTA[e])) !== 0 || popcount(mascara[c]) < R.FAMILIAS);

  // Desenho da colônia: células pegas (ainda ar no material) e, nos minerais, a cor de cada uma.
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
  // Linha (com passo em 1/1024 de célula) de 4-vizinhança, a partir de (x, y), na direção dir.
  const passo = (x, y, dx, dy) => {
    if (dx && dy && !nossa(x + dx, y) && !pega(x + dx, y)) { if (!nossa(x, y + dy) && !pega(x, y + dy)) return false; }
    return nossa(x + dx, y + dy) || pega(x + dx, y + dy);
  };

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
  const tufo = (x0, y0, nx, ny, pontas) => {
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
    for (let r = 0; r < k; r++) ramo(bx, by, (base + (rnd(314) % 25) - 12) & 63, faixa(R.TUFO_COMP), 0);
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
      while (q <= hh && pega(x, y - q)) q++;
      if (q > hh) { pega(x + 1, y - hh); pega(x, y - hh - 1); pega(x + 1, y - hh - 1); }
    }
    return alto;
  };
  // Tufo de hastes em estrela (musgo): base baixa e, dela, hastes com folhinhas dos dois lados,
  // alternadas (3 de largura), e uma estrela de folhas no alto.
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
  // Taças (líquen vermelho, a "florzinha"): crosta baixa no chão e, dela, pés curtos de 2 células
  // com uma taça aberta no alto (4, 6 e 6 de largura, com o vão da boca no meio da linha de cima).
  const tacas = (x0, y0) => {
    const alto = almofada(x0, y0, faixa(R.TACA_L), 1, false);
    for (let k = 1 + rnd(362) % 2; k < alto.length - 2; k += 7 + rnd(363) % 3) {
      const [x, y] = alto[k], A = faixa(R.TACA_H);
      let q = 1;
      while (q <= A && pega(x, y - q)) { pega(x + 1, y - q); q++; }
      if (q <= A) continue;
      const t = y - A - 1;
      for (let dx = -1; dx <= 2; dx++) pega(x + dx, t);
      for (let dx = -2; dx <= 3; dx++) pega(x + dx, t - 1);
      for (let dx = -2; dx <= 3; dx++) if (dx < 0 || dx > 1) pega(x + dx, t - 2);
    }
  };
  // Pé reto de 2 células de largura pela normal (nx, ny), a partir de (x, y) (nada de fio de 1 célula);
  // devolve a ponta, ou null se não subiu ao menos 2.
  const haste = (x, y, nx, ny, L) => {
    const lx = ny ? 1 : 0, ly = nx ? 1 : 0;
    let q = 0;
    while (q < L && pega(x + nx, y + ny)) { x += nx; y += ny; pega(x + lx, y + ly); q++; }
    return q >= 2 ? [x, y] : null;
  };
  // Ponto de saída na face de fora da colônia, a partir da célula c da superfície: anda pela normal
  // enquanto for colônia.
  const fora = (c, nx, ny) => {
    let x = c % W, y = (c - x) / W;
    for (let q = 0; q < 12 && nossa(x + nx, y + ny); q++) { x += nx; y += ny; }
    return [x, y];
  };
  // Bolas encostadas por fora da colônia, espaçadas ao longo da superfície `aceitas` (os lobos da
  // roseta, os esporodóquios do Fusarium). `marca`: espécie das células da bola (parte de outra
  // cor da mesma colônia), ou null; bola com marca que não deu 3 células é desfeita.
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
  // Hastes com cabeça (conidióforos do Trichoderma, esporângios do mixomiceto): base na
  // superfície e, dela, hastes retas pela normal, cada uma com uma bola na ponta; as cabeças não se
  // encostam. Sem espaço para nenhuma cabeça (canal estreito), não há colônia: só a película seria
  // um fio.
  const cabecas = (s, nx, ny, alcance, esp, quantas, altura, raio, canal) => {
    const aceitas = crosta(s, faixa(alcance), esp, canal), k = faixa(quantas), feitas = [];
    if (aceitas.length < 4) return;
    for (let b = 0; b < k; b++) {
      const [x, y] = fora(aceitas[((2 * b + 1) * aceitas.length / (2 * k)) | 0], nx, ny), r = faixa(raio);
      if (feitas.some(([fx, fy]) => Math.abs(fx - x) + Math.abs(fy - y) < 2 * r + 3)) continue;
      const ponta = haste(x, y, nx, ny, faixa(altura));
      if (!ponta) continue;
      if (disco(ponta[0] + nx * r, ponta[1] + ny * r, r) >= 5) feitas.push([x, y]);
    }
    if (!feitas.length) { for (const c of cel) dono[c] = 0; cel.length = 0; cores.length = 0; }
  };
  // Cacho: bolas que se tocam, a primeira encostada na parede.
  const cacho = (x0, y0, nx, ny, [nMin, nVar], [rMin, rVar], corDe = null) => {
    const bolas = [], k = nMin + rnd(322) % (nVar + 1);
    for (let b = 0; b < k; b++) {
      const r = rMin + rnd(323) % (rVar + 1);
      let cx, cy;
      if (!b) { cx = x0 + nx * r; cy = y0 + ny * r; }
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
  // esquerda, face escura do outro lado, ponta fina e clara, base escura). Retas e de duas faces:
  // não se confundem com o micélio, que é fio de uma célula, torto e ramificado.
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

  // Põe a colônia de cada proposta, na ordem, e guarda as que crescem.
  const colonias = [], crescem = [], porEspecie = new Int32Array(15), cobertas = [0, 0, 0, 0, 0, 0];
  const recusas = { ocupada: 0, familias: 0, pequena: 0 };
  const corV = [0, 0, 0];
  const tenta = p => {
    const { i, e, amb } = p, x = i % W, y = (i - x) / W;
    if (!pegavel(x, y)) { recusas.ocupada++; return false; }
    let perto = false;
    for (let dy = -2; dy <= 2 && !perto; dy++) for (let dx = -2; dx <= 2; dx++) if (dono[i + dx + dy * W]) { perto = true; break; }
    if (perto) { recusas.ocupada++; return false; }
    if (!cabe(e, x, y)) { recusas.familias++; return false; }
    id++; cel = []; cores = [];
    const { nx, ny } = amb, pontas = [];
    // Variações de forma dentro da espécie (G3b): a mesma cor, formas diferentes, como num recife.
    let anda = true, forma;
    if (e === E.MUSGO) {
      const f = rnd(367) % 3;
      if (!amb.chao) { forma = 'crosta'; crosta(i, faixa(R.CROSTA_R) >> 1, 3, 344); }
      else if (f === 0) { forma = 'almofada'; almofada(x, y, faixa(R.ALMOFADA_L), faixa(R.ALMOFADA_H), true); }
      else if (f === 1) { forma = 'tapete'; almofada(x, y, faixa(R.TAPETE_L), faixa(R.TAPETE_H), false); }
      else { forma = 'estrela'; estrela(x, y); }
    } else if (e === E.TRICHODERMA) { forma = 'conidióforos'; cabecas(i, nx, ny, R.TRICHO_R, R.TRICHO_ESP, R.CONIDIOFOROS, R.CONIDIO_H, R.CONIDIO_CABECA, 349); }
    else if (e === E.LIQUEN) {
      const f = rnd(368) % 3;
      if (f === 1 && amb.chao) { forma = 'taças'; tacas(x, y); }
      else if (f === 2) { forma = 'roseta'; bolhas(crosta(i, faixa(R.CROSTA_R), 2, 345), nx, ny, faixa(R.ROSETA_LOBOS), R.LOBO_R); }
      else { forma = 'crosta'; crosta(i, faixa(R.CROSTA_R), R.LIQUEN_ESP, 345); }
    } else if (e === E.MICELIO) { forma = 'tufo'; tufo(x, y, nx, ny, pontas); }
    else if (e === E.MIXOMICETO) {
      // Esporângios em pirulito (parados) ou a rede, que rasteja.
      if (rnd(369) % 100 < R.ESPORANGIO_CHANCE) { forma = 'esporângios'; anda = false; cabecas(i, nx, ny, R.ESPORANGIO_R, 1, R.ESPORANGIOS, R.ESPORANGIO_H, R.ESPORANGIO_CABECA, 362); }
      else { forma = 'rede'; rede_(i, nx, ny); }
    } else if (e === E.SERRATIA) { forma = 'crosta'; crosta(i, faixa(R.CROSTA_R), R.CROSTA_ESP, 346 + e); }
    else if (e === E.FUSARIUM) { forma = 'tapete com esporodóquios'; bolhas(crosta(i, faixa(R.CROSTA_R), R.CROSTA_ESP, 346 + e), nx, ny, faixa(R.ESPORODOQUIOS), R.ESPORODOQUIO_R, E.ESPORODOQUIO); }
    else if (e === E.LEVEDURA) { forma = 'cacho'; cacho(x, y, nx, ny, R.CACHO_BOLAS, R.CACHO_R); }
    else if (e === E.ACTINO) { forma = 'pó'; crosta(i, faixa(R.CROSTA_R), R.PO_ESP, 348); }
    else if (e === E.AGULHA) { forma = 'agulhas'; agulhas(x, y, nx, ny); }
    else if (e === E.CONCRECAO || e === E.MANGANES) { forma = 'bolinhas'; cacho(x, y, nx, ny, R.BOLINHAS, R.BOLINHA_R, corBola(e === E.MANGANES ? MANGANES : RAMPA.nodulo)); }
    else if (e === E.COPROLITO) { forma = 'monte'; if (amb.chao) monte(x, y); }
    // A colônia cresce de um ponto: fica só o maior pedaço ligado (8 vizinhos); o que o desenho
    // deixou solto (bola cortada pela parede, ponta de ramo) volta a ser ar.
    if (cel.length) {
      const ix = new Map(cel.map((c, k) => [c, k])), grupo = new Int32Array(cel.length).fill(-1);
      let melhor = 0, tam = 0;
      for (let k0 = 0; k0 < cel.length; k0++) {
        if (grupo[k0] >= 0) continue;
        const fila = [k0]; grupo[k0] = k0;
        for (let q = 0; q < fila.length; q++) {
          const c = cel[fila[q]];
          for (const [dx, dy] of N8) { const k = ix.get(c + dx + dy * W); if (k !== undefined && grupo[k] < 0) { grupo[k] = k0; fila.push(k); } }
        }
        if (fila.length > tam) { tam = fila.length; melhor = k0; }
      }
      if (tam < cel.length) {
        const c2 = [], k2 = [];
        for (let k = 0; k < cel.length; k++) if (grupo[k] === melhor) { c2.push(cel[k]); if (cores.length) k2.push(cores[k]); } else dono[cel[k]] = 0;
        cel = c2; if (cores.length) cores = k2;
      }
    }
    if (cel.length < R.MANCHA_MIN) {
      for (const c of cel) dono[c] = 0;
      recusas.pequena++; id--; return false;
    }
    // Grava: material, colônia, espécie, ancoragem, água e cor.
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    const m = e <= E.FUSARIUM ? M.VIDA : e === E.AGULHA ? M.GESSO : e === E.COPROLITO ? M.COPROLITO : M.OXIDO;
    const s = ((id - 1) % 255) + 1;
    for (let k = 0; k < cel.length; k++) {
      const c = cel[k], cx = c % W, cy = (c - cx) / W;
      mat[c] = m; anchor[c] = 1;
      if (m === M.VIDA) { sol[c] = s; solk[c] = cores[k] ?? e; }
      else { const cc = cores[k]; rgb[c * 3] = cc[0]; rgb[c * 3 + 1] = cc[1]; rgb[c * 3 + 2] = cc[2]; }
      if (CAP[m]) wat[c] = (CAP[m] * 150) >> 8;
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
      if (encosta(c)) cobertas[p.z]++;
    }
    if (m === M.VIDA) for (const c of cel) { tomVida(mat, sol, solk, W, c, corV); rgb[c * 3] = corV[0]; rgb[c * 3 + 1] = corV[1]; rgb[c * 3 + 2] = corV[2]; }
    if (CONTA[e]) cantos(x0, y0, x1, y1, c => { mascara[c] |= 1 << CONTA[e]; });
    porEspecie[e]++;
    colonias.push({ id, especie: e, forma, ambiente: amb.a, x, y, celulas: cel.length, caixa: [x0, y0, x1, y1] });
    if (CRESCE[e] && anda) {
      // Mixomiceto: rasteja ao longo da superfície (tangente à normal), para um lado sorteado.
      const lado = rnd(328) & 1 ? 1 : -1;
      crescem.push({ id, sol: s, especie: e, x, y, celulas: cel.slice(), pontas, tamanho: cel.length, n: cel.length, tx: -ny * lado, ty: nx * lado });
    }
    return true;
  };
  // Primeira passada: uma colônia de cada espécie do elenco em cada bairro, a mais perto do meio
  // que couber (assim a espécie de poucas propostas, como o mixomiceto, garante o seu lugar antes
  // de as comuns encherem as famílias da tela). Segunda passada: o resto, na mesma ordem.
  const feito = new Set(), tentada = new Uint8Array(propostas.length);
  propostas.forEach((p, k) => {
    const chave = Math.floor(p.i % W / R.BAIRRO) * 16 + p.e;
    if (feito.has(chave)) return;
    tentada[k] = 1;
    if (tenta(p)) feito.add(chave);
  });
  propostas.forEach((p, k) => { if (!tentada[k]) tenta(p); });

  let familiasMax = 0;
  for (const c of mascara) familiasMax = Math.max(familiasMax, popcount(c));
  const cobertura = cobertas.map((c, z) => total[z] ? Math.round(1000 * c / total[z]) / 10 : 0);
  return { colonias, crescem, porEspecie: Array.from(porEspecie), porAmbiente: Array.from(porAmbiente), cobertura, superficie: total,
    familiasMax, recusas, propostas: propostas.length };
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
export class Recife {
  constructor(dados) {
    this.colonias = (dados?.crescem ?? []).map(c => ({ ...c, celulas: c.celulas.slice(), pontas: c.pontas.map(p => ({ ...p })), vivo: true }));
    this.passos = 0;
  }
  run(w) {
    if (!this.colonias.length || w.tick % R.PERIODO) return;
    for (const c of this.colonias) {
      if (!c.vivo || !w.inside(c.x, c.y) || hash(w.seed, w.tick, c.id, 350) % 100 >= R.PASSO) continue;
      if (c.especie === E.MICELIO) this.micelio(w, c);
      else if (c.especie === E.FUSARIUM) this.fusarium(w, c);
      else this.mixomiceto(w, c);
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
  nasce(w, c, x, y) {
    const i = w.index(x, y);
    w.mat[i] = M.VIDA; w.sol[i] = c.sol; w.solk[i] = c.especie; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i);
    w.poreVersion++; w.touch(x, y); this.passos++;
    return i;
  }
  some(w, i) {
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i);
    w.poreVersion++; w.touch(x, y);
  }
  micelio(w, c) {
    if (c.n >= R.MICELIO_MAX || !c.pontas.length) return;
    const k = hash(w.seed, w.tick, c.id, 351) % c.pontas.length, p = c.pontas[k];
    if (!this.nossa(w, c, p.i)) { c.pontas[k] = c.pontas[c.pontas.length - 1]; c.pontas.pop(); return; }
    p.dir = (p.dir + (hash(w.seed, w.tick, c.id, 352) % 3) - 1) & 63;
    const x = p.i % w.width, y = Math.floor(p.i / w.width), dx = Math.round(cosT(p.dir) / 1024), dy = Math.round(sinT(p.dir) / 1024);
    // Passo diagonal: pega antes a célula do lado, para o fio continuar inteiro.
    if (dx && dy) {
      if (this.livre(w, x + dx, y)) { this.nasce(w, c, x + dx, y); c.n++; }
      else if (this.livre(w, x, y + dy)) { this.nasce(w, c, x, y + dy); c.n++; }
      else { if (++p.falhas >= 3) { c.pontas[k] = c.pontas[c.pontas.length - 1]; c.pontas.pop(); } return; }
    }
    if (!this.livre(w, x + dx, y + dy)) { if (++p.falhas >= 3) { c.pontas[k] = c.pontas[c.pontas.length - 1]; c.pontas.pop(); } return; }
    p.i = this.nasce(w, c, x + dx, y + dy); c.n++; p.falhas = 0;
    if (hash(w.seed, w.tick, c.id, 353) % R.RAMIFICA === 0 && c.pontas.length < R.MICELIO_PONTAS)
      c.pontas.push({ i: p.i, dir: (p.dir + (hash(w.seed, w.tick, c.id, 354) & 1 ? 11 : -11)) & 63, falhas: 0 });
  }
  fusarium(w, c) {
    if (c.n >= R.FUSARIUM_MAX || !c.celulas.length) { if (!c.celulas.length) c.vivo = false; return; }
    const k = hash(w.seed, w.tick, c.id, 355) % c.celulas.length, i = c.celulas[k];
    if (!this.nossa(w, c, i)) { c.celulas[k] = c.celulas[c.celulas.length - 1]; c.celulas.pop(); return; }
    const x = i % w.width, y = Math.floor(i / w.width), h = hash(w.seed, w.tick, c.id, 356);
    // Avança pela superfície (ar encostado no substrato); às vezes engrossa onde já é colônia dos dois lados.
    for (let t = 0; t < 8; t++) {
      const [dx, dy] = N8[(h + t) & 7];
      if (!this.livre(w, x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy);
      let lados = 0;
      for (const [ex, ey] of N4) if (this.nossa(w, c, j + ex + ey * w.width)) lados++;
      if (lados === 0 || (!this.superficie(w, x + dx, y + dy) && lados < 2)) continue;
      c.celulas.push(this.nasce(w, c, x + dx, y + dy)); c.n++;
      return;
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
