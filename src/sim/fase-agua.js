import { M, P, CAP, FASE as F, FASE_AGUA as A, RAIZ_P1, SOL, LAGO_VIVO } from './params.js';
import { hash } from './rng.js';
import { Gerador, REDE, PAREDE, FAIXA, ruido } from './fase.js';
import { validar } from './validacao.js';
import { semearRecife, ESPECIE, corEspecie, NOME_ESPECIE, carimbada, vcorDe } from './recife.js';
import { rasterizar, G } from './plantas.js';
import { gera, colocar, EXTRA27 } from './bacterias.js';
import { fusarioDaFase } from './fusario.js';
import { J2 } from './nematoide.js';
import { planoDoColo, LATERAL } from './raiz-forma.js';
import { Raizes } from './raizviva.js';
import { World } from './world.js';
import { paintedOptions } from './pintura.js';
import { TEX, ladrilho } from './texturas.js';

// Fase da água (docs/tarefa.md, Etapa A): ?cena=agua. O terreno vem do gerador da fase normal
// (Gerador de fase.js, com outro tamanho e outras faixas), não de caixas:
//   1. as faixas (superfície ondulada com palhada, horizontes ondulados, sem pé-de-grade);
//   2. o esqueleto dos 12 blocos: câmaras de contorno ondulado (elipse com ruído) com o centro
//      sorteado dentro do bloco e galerias sinuosas (corredor) entre elas e até a superfície; as peças
//      de uma cadeia (lago, barragem, queda, ninho, bacia) puxadas para o canto que dividem;
//   3. a rede secundária do gerador (galerias endógicas, raízes mortas, câmaras de empacotamento), só
//      fora das zonas de função;
//   4. o sólido (preencher: as texturas e misturas da fase normal) e os revestimentos de argila;
//   5. a raiz da P1, crescida no terreno até o dia A.RAIZ_DIA; a lateral cuja ponta cai no bloco
//      "Raiz com sede" decide onde abrir a bacia, a calha e o fim do desvio;
//   6. as peças (água, ácido, tampões, colônias, bichos), a validação e a vegetação.
// Tudo por hash da semente: a mesma semente dá a mesma fase.

// Os 12 blocos, por nome (coluna, linha).
export const BLOCOS = Object.freeze([
  { id: 'entrada', c: 0, l: 0, nome: 'Entrada', linha: 'comece aqui: desça pela galeria' },
  { id: 'planta', c: 1, l: 0, nome: 'Planta', linha: 'a raiz desce daqui até a ponta com sede' },
  { id: 'lago', c: 2, l: 0, nome: 'Lago', linha: 'a água presa: só sai pela barragem ou pelo desvio' },
  { id: 'trichoderma', c: 0, l: 1, nome: 'Trichoderma', linha: 'come o Fusarium: aspire e leve até ele' },
  { id: 'calcario', c: 1, l: 1, nome: 'Calcário', linha: 'tampa o desvio: ácido ou bactéria o abrem' },
  { id: 'barragem', c: 2, l: 1, nome: 'Barragem', linha: 'um tiro de ar a abre por baixo (galeria seca) ou por cima (da água): a água desce pela queda' },
  { id: 'acaros', c: 0, l: 2, nome: 'Ácaros', linha: 'caçam o colêmbolo: há um caminho que desvia' },
  { id: 'raiz', c: 1, l: 2, nome: 'Raiz com sede', linha: 'leve água até a ponta desta lateral' },
  { id: 'nematoides', c: 2, l: 2, nome: 'Nematoides', linha: 'secos e enrolados: acordam com a água' },
  { id: 'solubilizadora', c: 0, l: 3, nome: 'Bactéria que faz ácido', linha: 'solte-a na água do funil: abre o calcário devagar' },
  { id: 'fusarium', c: 1, l: 3, nome: 'Fusarium', linha: 'entra pela ferida e apodrece a raiz' },
  { id: 'acido', c: 2, l: 3, nome: 'Lago de ácido', linha: 'aspire na margem e atire no calcário' },
]);
export const blocoDe = (x, y) => Math.min(2, Math.max(0, Math.floor(x / A.COL))) + 3 * Math.min(3, Math.max(0, Math.floor(y / A.LIN)));

// Marcas das zonas de função (camada `funcao`): onde a rede secundária não abre e o recife não cresce.
export const FUN = Object.freeze({ LAGO: 1, GARGALO: 2, BARRAGEM: 3, FUNIL: 4, TAMPAO: 5, QUEDA: 6, NINHO: 7, CALHA: 8, BACIA: 9, DESVIO: 10,
  TRANSBORDO: 11, ACIDO: 12, TOCA: 13, MAE: 14, LINGUA: 15, MARGEM: 16 });

class GeradorAgua extends Gerador {
  // Sem minhoca nesta fase: a galeria da anécica não existe (o recife do Lote 24 a consulta).
  linhaDaMinhoca() { return { linha: [], RP: 0 }; }
  constructor(semente) {
    super(semente, 'direto', { W: A.W, H: A.H, faixas: A.FAIXAS });
    this.corredores = [];
    this.funcao = new Uint8Array(this.W * this.H);
    this.reveste = new Uint8Array(this.W * this.H);
    this.nos = {};
  }
  // Desvio sorteado em [-amp, amp] (canal k).
  j(k, amp) { return (hash(this.seed, k, 0, 900) % (2 * amp + 1)) - amp; }
  // Câmara de contorno ondulado (elipse com ruído, como as câmaras de empacotamento do gerador).
  // fun: marca de função para as células abertas (0: nenhuma).
  bolha(cx, cy, rx, ry, kind = REDE.CAMARA, fun = 0, canal = 901, onda = A.ONDA) {
    const { W, H, seed } = this, lim = rx * rx * ry * ry, m = Math.ceil(Math.max(rx, ry) * (256 + onda) / 256) + 2;
    for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2 || y < this.sup[x] + 3) continue;
      const d = dx * dx * ry * ry + dy * dy * rx * rx, wob = ((ruido(seed, x, y, A.ONDA_PASSO, canal) - 128) * onda) >> 7;
      if (d * 256 > lim * (256 + wob)) continue;
      const i = y * W + x;
      if (!this.aberto(i)) this.rede[i] = kind;
      if (fun) this.funcao[i] = fun;
    }
  }
  // Galeria sinuosa pelos pontos (pares x, y): corredores do gerador entre pontos seguidos.
  galeria(pts, r, fun = 0) {
    const ini = this.corredores.length;
    this.marca = fun;
    for (let k = 0; k + 3 < pts.length; k += 2) this.corredor(pts[k], pts[k + 1], pts[k + 2], pts[k + 3], r, 0x1f);
    this.marca = 0;
    return this.corredores.slice(ini);
  }
  // O disco do gerador; dentro de uma galeria de função, marca a função nele (e uma célula em volta).
  disco(cx, cy, r, kind, parede = 0, so = 0x1f) {
    super.disco(cx, cy, r, kind, parede, so);
    if (this.marca) this.marcaDisco(cx, cy, r + 1, this.marca);
  }
  marcaDisco(cx, cy, r, fun) {
    const { W, H } = this, r2 = r * r + r;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < W && y < H && dx * dx + dy * dy <= r2) this.funcao[y * W + x] ||= fun;
    }
  }
  liga() { return A.LIGA_R + this.rnd(905) % (A.LIGA_R_VAR + 1); }
  no(nome, bloco, x, y, rx, ry, fun = 0) {
    const c = BLOCOS.findIndex(b => b.id === bloco);
    this.nos[nome] = { nome, bloco: c, x, y, rx, ry };
    this.bolha(x, y, rx, ry, REDE.CAMARA, fun, 910 + Object.keys(this.nos).length);
    return this.nos[nome];
  }
}

// O esqueleto (sem as peças que dependem da ponta da raiz).
function esqueleto(g) {
  const L = A.LIN, C = A.COL, j = (k, a) => g.j(k, a);
  // --- Linha 0 ---
  // Entrada: a câmara-abrigo e a boca da galeria na superfície, à esquerda dela, descendo inclinada.
  const ex = 250 + j(1, 50), ey = 150 + j(2, 14);
  const E = g.no('entrada', 'entrada', ex, ey, 48, 24);
  const bx = Math.max(40, ex - 120 + j(3, 20));
  g.boca = { x: bx, y: g.sup[bx] };
  g.galeria([bx, g.sup[bx] - 6, bx + 30, g.sup[bx] + 36, ex - 34, ey - 6], g.liga());
  // Planta: o colo um pouco à direita do meio da coluna 1 (a lateral da bacia fica perto do ninho);
  // câmaras dos dois lados do eixo.
  const cx = C + 300 + j(4, 10);
  g.colo = cx;
  const P1 = g.no('planta', 'planta', C + 110 + j(5, 30), 165 + j(6, 14), 44, 24);
  const P2 = g.no('planta2', 'planta', C + 410 + j(7, 14), 120 + j(8, 10), 34, 20);
  // Lago: a câmara na lente de argila, puxada para baixo e para a esquerda (o canto da cadeia).
  const lx = 2 * C + 175 + j(9, 20), ly = 146 + j(10, 6);
  g.lago = { x: lx, y: ly, rx: A.LAGO_RX, ry: A.LAGO_RY };
  g.bolha(lx, ly, A.LAGO_RX, A.LAGO_RY, REDE.CAMARA, FUN.LAGO, 920, 60);
  g.nos.lago = { nome: 'lago', bloco: 2, x: lx, y: ly, rx: A.LAGO_RX, ry: A.LAGO_RY };
  // O braço oeste do lago (entra na coluna 1) e, embaixo dele, o funil cujo chão é o tampão de calcário.
  const fx = C + 440 + j(11, 8), fyb = L + 6 + j(12, 3);
  g.bolha(fx + 30, ly + 8, 62, 30, REDE.CAMARA, FUN.LAGO, 921, 50);
  g.braco = { x: fx + 30, y: ly + 8, rx: 62, ry: 30 };
  // O funil: elipse em pé, ondulada, do fundo do braço até o tampão (o tampão é o chão dela).
  const fcy = (ly + 24 + fyb + 8) >> 1;
  g.bolha(fx + 4, fcy, 17, ((fyb + 8 - ly - 24) >> 1) + 2, REDE.CAMARA, FUN.FUNIL, 922, 55);
  g.funil = { x: fx, y0: fyb + 1, y1: fyb + A.TAMPAO };
  // Embaixo do tampão, a câmara onde o colêmbolo fica para atirar nele.
  g.sobTampao = { x: fx - 4, y: fyb + A.TAMPAO + 18 };
  g.bolha(g.sobTampao.x, g.sobTampao.y, 22, 13, REDE.CAMARA, FUN.DESVIO, 951, 40);
  // --- Linha 1 ---
  const T = g.no('trichoderma', 'trichoderma', 230 + j(13, 50), L + 110 + j(14, 20), 62, 32, FUN.MAE);
  const Cc = g.no('calcario', 'calcario', C + 120 + j(15, 30), L + 120 + j(16, 20), 44, 26);
  const B = g.no('barragem', 'barragem', 2 * C + 330 + j(17, 30), L + 100 + j(18, 18), 46, 26);
  // --- Linha 2 ---
  const Ac = g.no('acaros', 'acaros', 200 + j(19, 40), 2 * L + 110 + j(20, 18), 52, 24, FUN.TOCA);
  const A2 = g.no('acaros2', 'acaros', 410 + j(21, 20), 2 * L + 70 + j(22, 16), 40, 22);
  const N2 = g.no('nematoides2', 'nematoides', 2 * C + 330 + j(23, 40), 2 * L + 90 + j(24, 20), 44, 24);
  // --- Linha 3 ---
  const S = g.no('solubilizadora', 'solubilizadora', 240 + j(25, 50), 3 * L + 110 + j(26, 16), 62, 30, FUN.MAE);
  const Fu = g.no('fusarium', 'fusarium', C + 200 + j(27, 40), 3 * L + 130 + j(28, 14), 58, 28, FUN.MAE);
  const ax = 2 * C + 230 + j(29, 30), ay = 3 * L + 120 + j(30, 12);
  g.acido = { x: ax, y: ay, rx: 86, ry: 38 };
  g.bolha(ax, ay, 86, 38, REDE.CAMARA, FUN.ACIDO, 930, 60);
  g.nos.acido = { nome: 'acido', bloco: 11, x: ax, y: ay, rx: 86, ry: 38 };
  // A margem: um patamar a oeste, com o chão na altura do ácido (o lago enche até a meia altura da
  // câmara, onde a parede é quase vertical: o ácido não recua quando o colóforo puxa).
  g.margem = { x: ax - 86 - 4, y: ay - 6, rx: 22, ry: 9 };
  g.bolha(g.margem.x, g.margem.y, 22, 9, REDE.CAMARA, FUN.MARGEM, 931, 30);

  // --- Barragem, gargalo e queda (da boca de baixo do lago ao ninho, em zigue-zague inclinado) ---
  // O gargalo desce inclinado do fundo do lago até a barragem, no alto do bloco dela, perto do canto que
  // ela divide com o bloco dos nematoides (o caminho da água até a ponta fica curto).
  const nx = 2 * C + 44 + j(31, 6), fundoLago = ly + A.LAGO_RY;
  const p0 = L + 58 + j(35, 6), p1 = p0 + A.BARRAGEM;
  g.barragem = { x: nx, y0: p0, y1: p1 };
  // (o último trecho, na barragem, desce reto umas 20 linhas: a largura dela é a do gargalo)
  // Sai do fundo do lago (a oeste do meio, onde ele ainda é fundo): o lago esvazia quase todo.
  g.galeria([lx - 16, fundoLago - 3, lx - 60, fundoLago, nx + 30, (fundoLago + p0) >> 1, nx, p0 - 16, nx, p1], A.GARGALO >> 1, FUN.GARGALO);
  // O pé da queda, no alto do bloco dos nematoides: o fim dela (até o ninho) depende da ponta da raiz.
  g.quedaPe = { x: 2 * C + 40 + j(32, 6), y: 2 * L - 34 + j(33, 4) };
  g.galeria([nx, p1 + 2, nx + 56, p1 + 46, nx + 50, p1 + 80, g.quedaPe.x, g.quedaPe.y], 10, FUN.QUEDA);
  // Reserva para o ninho e a calha (a raiz não cresce aí: o fim da queda e o ninho vêm depois dela).
  g.reserva = { x0: 2 * C - 6, y0: 2 * L - 50, x1: 2 * C + 70, y1: 2 * L + 140 };
  // A galeria de tiro: sai da queda logo abaixo da barragem, sobe uma corcova (a enxurrada não entra) e
  // segue para a câmara da barragem.
  g.galeria([nx + 8, p1 + 16, nx + 50, p1 - 4, nx + 110, p1 + 4, B.x - B.rx + 8, B.y - 6], g.liga());

  // --- A malha do colêmbolo ---
  const lig = (a, b, meio = null) => {
    const pts = [a.x, a.y];
    if (meio) pts.push(...meio);
    pts.push(b.x, b.y);
    g.galeria(pts, g.liga());
  };
  lig(E, P1);
  lig(P1, P2, [cx, 112 + j(34, 8)]);
  // Ao lago, por cima da água: passa pelo alto do braço do funil e entra na caverna do lago, acima do
  // nível (o colêmbolo chega à margem sem dar a volta pelo fundo da fase).
  g.galeria([P2.x + P2.rx - 6, P2.y - 4, fx + 20, ly - 40, fx + 40, ly - 34, lx - A.LAGO_RX + 36, ly - A.LAGO_RY + 16], g.liga());
  // Do lago à câmara da barragem, pelo leste (sai do alto da câmara, acima da água).
  g.galeria([lx + A.LAGO_RX - 24, ly - A.LAGO_RY + 12, lx + A.LAGO_RX + 36, ly + 20, B.x + 24, B.y - B.ry + 6], g.liga());
  lig(E, T, [E.x - 60, L + 20]);
  lig(P1, Cc, [P1.x + 30, L + 30]);
  lig(T, Cc, [(T.x + Cc.x) >> 1, L + 150]);
  // Do calcário à câmara debaixo do tampão (sobe até ela: a água que desce não volta por aqui).
  // (chega à câmara por baixo e de lado, longe do funil: nada de galeria rente ao tampão; a corcova
  // fica acima do chão da câmara, que escoa pelo desvio)
  g.galeria([Cc.x + Cc.rx - 6, Cc.y - 6, (Cc.x + fx) >> 1, g.sobTampao.y - 4, g.sobTampao.x - 44, g.sobTampao.y + 8, g.sobTampao.x - 16, g.sobTampao.y + 5], g.liga());
  lig(T, Ac, [T.x - 70, 2 * L + 20]);
  lig(Ac, S, [Ac.x + 50, 3 * L + 40]);
  lig(T, A2, [T.x + 120, 2 * L + 10]);
  lig(A2, S, [A2.x - 20, 3 * L + 50]);
  lig(B, N2, [B.x + 50, 2 * L + 10]);
  lig(S, Fu, [(S.x + Fu.x) >> 1, 3 * L + 150]);
  // As duas chegadas ao lago de ácido terminam na margem (de cima do lago, o colêmbolo cairia nele).
  const mg = g.margem;
  g.galeria([Fu.x + Fu.rx - 8, Fu.y - 8, mg.x - 40, mg.y - 20, mg.x - 10, mg.y - 2], g.liga());
  g.galeria([N2.x, N2.y + N2.ry - 4, N2.x - 90, 3 * L + 30, mg.x + 6, mg.y - 30, mg.x, mg.y - 4], g.liga());
  return { E, P1, P2, T, Cc, B, Ac, A2, N2, S, Fu };
}

// A rede secundária só fora das zonas de função (e das câmaras e galerias do esqueleto, mais uma margem).
function redeSecundaria(g) {
  const { W, H } = g, N = W * H, antes = g.rede.slice();
  // Máscara dilatada: tudo o que o esqueleto abriu (e as zonas de função), mais FUNCAO_MARGEM.
  const m = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (g.funcao[i] || (antes[i] > 1 && antes[i] < 16)) m[i] = 1;
  const d = dilata(m, W, H, A.FUNCAO_MARGEM);
  const galerias0 = g.galerias.length;
  g.endogicas();
  g.raizesMortas();
  g.camarasECorredores();
  // Desfaz o que a rede secundária abriu perto do esqueleto.
  for (let i = 0; i < N; i++) if (d[i] && g.rede[i] !== antes[i]) g.rede[i] = antes[i];
  return galerias0;
}
// Dilatação quadrada de raio r (máximo nas linhas, depois nas colunas).
export function dilata(m, W, H, r) {
  const a = new Uint8Array(m.length), b = new Uint8Array(m.length);
  for (let y = 0; y < H; y++) {
    let ult = -1e9;
    for (let x = 0; x < W; x++) { if (m[y * W + x]) ult = x; if (x - ult <= r) a[y * W + x] = 1; }
    ult = 1e9;
    for (let x = W - 1; x >= 0; x--) { if (m[y * W + x]) ult = x; if (ult - x <= r) a[y * W + x] = 1; }
  }
  for (let x = 0; x < W; x++) {
    let ult = -1e9;
    for (let y = 0; y < H; y++) { if (a[y * W + x]) ult = y; if (y - ult <= r) b[y * W + x] = 1; }
    ult = 1e9;
    for (let y = H - 1; y >= 0; y--) { if (a[y * W + x]) ult = y; if (ult - y <= r) b[y * W + x] = 1; }
  }
  return b;
}

// O mundo provisório para crescer a raiz no terreno gerado (só a grade e o g4 que a raiz lê).
export function mundoDoGerador(g, extra = {}) {
  const scene = { width: g.W, height: g.H, mat: g.mat, wat: g.wat, rgb: g.rgb, anchor: g.anchor, palette: g.paleta(),
    sol: g.sol ?? new Uint8Array(g.W * g.H), solk: g.solk ?? new Uint8Array(g.W * g.H), eps: new Uint8Array(g.W * g.H) };
  const w = new World(g.seed, { ...paintedOptions(scene), aw: 64, ah: 64, maxAw: g.W, maxAh: g.H, finite: true });
  w.g4 = { faixas: { superficie: g.sup, peTopo: g.peTopo, peBase: g.peBase, fundo: g.fundo, supProf: g.supProf }, rede: g.rede, manejo: 'direto', ...extra };
  return w;
}

// --- Depois da raiz ---------------------------------------------------------------------------------

// A lateral da bacia: um ramo LATERAL vivo (ordem 1) cuja ponta cai no bloco "Raiz com sede"; das que
// servem, a de ponta mais perto do ninho (mais à direita).
function escolherLateral(raizes) {
  let melhor = null;
  for (const r of raizes.ramos) {
    if (!r || r.tipo !== LATERAL || r.ordem < 1) continue;
    const e = r.eixo, n = e.length >> 1;
    if (n < A.PONTA_N + 10) continue;
    const x = e[2 * n - 2], y = e[2 * n - 1];
    if (blocoDe(x, y) !== 7) continue;
    if (!melhor || x > melhor.x) melhor = { ramo: r, x, y, n };
  }
  return melhor;
}
// Converte em aberta (ar) a célula sólida i, marcando a rede e a função; a raiz: a lateral da bacia
// (e os filhos dela) fica; a de outro ramo vira ponte (a raiz passa por cima da galeria, como a P1 já
// faz com a rede aberta: raizviva.js, pontePara).
function abrirCelula(g, raizes, manter, i, kind, fun) {
  const m = g.mat[i];
  if (m === M.RAIZ) {
    const d = raizes.dono[i];
    if (d && manter.has(d - 1)) return;
    const r = d ? raizes.ramos[d - 1] : null;
    if (r) { const k = r.celulas.indexOf(i); if (k >= 0) r.celulas.splice(k, 1); r.pontes.push(i); }
    raizes.ponte[i] = 1;
  }
  g.mat[i] = M.AR; g.wat[i] = 0; g.anchor[i] = 0; g.tex[i] = 0;
  g.rgb[i * 3] = g.rgb[i * 3 + 1] = g.rgb[i * 3 + 2] = 0;
  if (!(g.rede[i] > 0 && g.rede[i] < 16)) g.rede[i] = kind;
  if (fun && !g.funcao[i]) g.funcao[i] = fun;
}
// Cor da textura k na célula i (como no preencher).
function corTex(g, i, k) {
  const T = F.LADRILHO, t = ladrilho(k).rgb, x = i % g.W, y = (i - x) / g.W;
  const ox = hash(g.seed, k, 0, 260) % T, oy = hash(g.seed, k, 1, 260) % T, p = (((y + oy) % T) * T + (x + ox) % T) * 3;
  g.rgb[i * 3] = t[p]; g.rgb[i * 3 + 1] = t[p + 1]; g.rgb[i * 3 + 2] = t[p + 2];
}
function solido(g, i, m, k, agua) {
  g.mat[i] = m; g.anchor[i] = 1; g.tex[i] = k; g.wat[i] = agua;
  if (g.sol) { g.sol[i] = 0; g.solk[i] = 0; }
  corTex(g, i, k);
}
// Distância pelos poros (busca em largura, 4 vizinhos) de (x0, y0) a cada célula aberta, até `max`.
// Caminho com 8 vizinhos (reto 10, diagonal 14; o resultado em células), por fila de baldes.
export function distancias(mat, W, H, x0, y0, max = 2000, passa = m => m === M.AR || m === M.AGUA) {
  const N = W * H, d = new Int32Array(N).fill(-1), i0 = y0 * W + x0;
  if (!passa(mat[i0])) return d;
  const baldes = [[i0]];
  d[i0] = 0;
  const viz = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
  for (let c = 0; c < baldes.length && c <= max * 10; c++) {
    const b = baldes[c];
    if (!b) continue;
    for (const i of b) {
      if (d[i] !== c) continue;
      const x = i % W, y = (i - x) / W;
      for (const [dx, dy, k] of viz) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx, nd = c + k;
        if (!passa(mat[j]) || (d[j] >= 0 && d[j] <= nd)) continue;
        if (k === 14 && (!passa(mat[y * W + xx]) || !passa(mat[yy * W + x]))) continue;
        d[j] = nd; (baldes[nd] ??= []).push(j);
      }
    }
  }
  for (let i = 0; i < N; i++) if (d[i] > 0) d[i] = Math.round(d[i] / 10);
  return d;
}

function depoisDaRaiz(g, nos, raizes, w, registro) {
  const { W, H } = g, N = W * H, C = A.COL, L = A.LIN;
  // A raiz entra na grade do gerador.
  for (let i = 0; i < N; i++) if (w.mat[i] === M.RAIZ) {
    g.mat[i] = M.RAIZ; g.anchor[i] = 1; g.tex[i] = 0; g.wat[i] = w.wat[i];
    g.rgb[i * 3] = w.cr[i]; g.rgb[i * 3 + 1] = w.cg[i]; g.rgb[i * 3 + 2] = w.cb[i];
  }
  const lat = escolherLateral(raizes);
  if (!lat) { registro.push('Nenhuma lateral (ordem 1) com a ponta no bloco "Raiz com sede".'); return null; }
  const r = lat.ramo, e = r.eixo, n = lat.n, manter = new Set(raizes.familia(r).map(m => m.id));
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let k = n - A.PONTA_N; k < n; k++) { const x = e[2 * k], y = e[2 * k + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const raio = Math.max(2, Math.round(r.raio ?? 4));
  // O nível do transbordo da bacia: a água fica com FUNDURA acima das últimas PONTA_N células.
  const nivel = y0 - raio - A.FUNDURA;
  // A bacia: elipse ondulada em volta das últimas PONTA_N células, com folga maior a oeste (a leste fica o
  // ninho) e em cima (o nível fica FUNDURA acima delas; o colêmbolo passa por cima da água).
  const bac = { x: ((x0 + x1) >> 1) - 2, y: ((y0 + y1) >> 1) - 6, rx: ((x1 - x0) >> 1) + 24, ry: ((y1 - y0) >> 1) + 28, nivel };
  // O ninho: no bloco dos nematoides, com o chão 4 linhas acima do nível do transbordo da bacia (a água
  // do desvio enche a bacia e sai pelo transbordo sem chegar a ele).
  const nin = { x: Math.max(2 * C + 20, bac.x + bac.rx + 20), y: nivel - 4 - 11, rx: 20, ry: 11 };
  if (nin.y - nin.ry < 2 * L - 10) { registro.push(`O ninho não cabe no bloco dos nematoides (nível da bacia ${nivel}).`); return null; }
  const antes = g.rede.slice();
  g.bolha(bac.x, bac.y, bac.rx, bac.ry, REDE.CAMARA, FUN.BACIA, 960, 28);
  g.bolha(nin.x, nin.y, nin.rx, nin.ry, REDE.CAMARA, FUN.NINHO, 961, 30);
  // O fim da queda: do pé dela ao alto do ninho.
  g.galeria([g.quedaPe.x, g.quedaPe.y, nin.x + 30, (g.quedaPe.y + nin.y) >> 1, nin.x + 8, nin.y - 4], 10, FUN.QUEDA);
  // A calha: do chão do ninho, a oeste, descendo de leve até a parede leste da bacia, logo acima do nível.
  // Meia-largura da bacia na linha y (onde as galerias encostam nela).
  const meia = y => Math.floor(bac.rx * Math.sqrt(Math.max(0, 1 - ((y - bac.y) / bac.ry) ** 2)));
  g.galeria([nin.x - nin.rx + 6, nin.y + 3, bac.x + meia(nivel - 6) - 6, nivel - 6], 8, FUN.CALHA);
  // O transbordo: sai da parede oeste da bacia no nível, desce e passa por baixo dela até o lago de ácido.
  const ac = g.acido;
  // (sai para oeste e só desce longe da parede: a curva da galeria não pode encostar na bacia)
  g.galeria([bac.x - meia(nivel - 7) + 6, nivel - 7, bac.x - bac.rx - 40, nivel + 4, bac.x - bac.rx - 46, bac.y + bac.ry + 34,
    bac.x, bac.y + bac.ry + 64, 2 * C + 40, bac.y + bac.ry + 96, ac.x - 40, ac.y - ac.ry - 26, ac.x - 30, ac.y - ac.ry + 4], 7, FUN.TRANSBORDO);
  // O desvio, embaixo do tampão: da câmara de tiro até o alto da bacia, entrando por cima da ponta.
  const st = g.sobTampao;
  // Entra pela metade oeste do teto (a mais de A.DESVIO_NINHO do ninho, que fica a leste da bacia).
  const xe = bac.x - (bac.rx >> 1), ye = Math.round(bac.y - bac.ry * Math.sqrt(0.75)) + 10;
  g.galeria([st.x, st.y + 8, st.x - 40, (st.y + ye) >> 1, xe - 14, ye - 34, xe, ye], 8, FUN.DESVIO);
  // Da bacia ao bloco dos ácaros (pela parede de cima a oeste, com corcova: a água não vai para a coluna 0).
  const A2 = nos.A2;
  g.galeria([bac.x - (meia(bac.y - bac.ry + 14) >> 1), bac.y - bac.ry + 14, bac.x - bac.rx - 30, nivel - 50, A2.x + A2.rx - 6, A2.y - 4], g.liga());
  // O que abriu agora vira ar (a raiz de outro ramo vira ponte).
  for (let i = 0; i < N; i++) if (g.aberto(i) && !(antes[i] > 0 && antes[i] < 16)) abrirCelula(g, raizes, manter, i, g.rede[i], g.funcao[i]);
  g.bacia = bac; g.ninho = nin; g.lateral = { id: r.id, ordem: r.ordem, x: lat.x, y: lat.y, n, raio, eixo: e.slice(Math.max(0, 2 * (n - A.PONTA_N))) };
  return lat;
}

// Revestimentos: argila úmida em volta das zonas de função molhadas (o lago, o funil, o gargalo, a
// queda, o ninho, a calha, a bacia, o desvio, o transbordo, o lago de ácido). Fecha, nessa faixa, os
// poros da rede secundária (o que não é do esqueleto). Espessura REVESTE, com borda ondulada.
const MOLHADA = new Uint8Array(32);
for (const f of [FUN.LAGO, FUN.GARGALO, FUN.FUNIL, FUN.QUEDA, FUN.NINHO, FUN.CALHA, FUN.BACIA, FUN.DESVIO, FUN.TRANSBORDO, FUN.ACIDO, FUN.MARGEM]) MOLHADA[f] = 1;
function revestir(g, esq) {
  const { W, H } = g, N = W * H, m = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (MOLHADA[g.funcao[i]] && g.aberto(i)) m[i] = 1;
  const d1 = dilata(m, W, H, A.REVESTE - 3), d2 = dilata(m, W, H, A.REVESTE);
  let n = 0;
  for (let i = 0; i < N; i++) {
    if (m[i] || !d2[i]) continue;
    const x = i % W, y = (i - x) / W;
    if (!d1[i] && ruido(g.seed, x, y, 7, 970) < 110) continue;
    const mt = g.mat[i];
    if (mt === M.RAIZ || mt === M.PEDRA) continue;
    // Poro aberto: só se não for do esqueleto (galeria da malha) nem de função.
    if (mt === M.AR && (esq[i] > 0 && esq[i] < 16 || g.funcao[i] || (g.rede[i] > 0 && g.rede[i] < 16 && y < g.sup[x] + 2))) continue;
    if (mt === M.AR) g.rede[i] = 0;
    solido(g, i, M.ARGILA, TEX.UMIDA, P.MUD_WATER - 2);
    g.reveste[i] = 1; n++;
  }
  return n;
}

// Linhas de uma região (células com a marca de função `funs`, abertas), de baixo para cima, até `n`
// células: o que um líquido parado ocupa. Devolve as células e a linha do nível.
// A2: o fundo do lago, do braço e do gargalo desce sempre até uma saída (o alto da barragem; no braço,
// o tampão, no fundo do funil). Inundação por prioridade a partir das saídas, pela água aberta (4
// vizinhos): a "cota" de cada célula é a linha × FUNDO_K, e andar de lado custa 1; a célula mais
// baixa que a cota que a alcança é cova (a carga pararia nela) e vira o sólido de baixo dela. Assim
// as covas se enchem e o plano ganha uma linha a cada FUNDO_K colunas, descendo para a saída.
// Devolve quantas células viraram terra.
function fundoQueDesce(g) {
  const { W, H } = g, K = A.FUNDO_K, N = W * H;
  const dentro = i => g.mat[i] === M.AR && (g.funcao[i] === FUN.LAGO || g.funcao[i] === FUN.GARGALO || g.funcao[i] === FUN.FUNIL);
  const cota = new Float64Array(N).fill(-Infinity), feito = new Uint8Array(N);
  // Fila de prioridade (heap) pela cota mais baixa: cota = -(linha × K) + passos de lado (alto = pior).
  const heap = [];
  const push = (i, c) => { heap.push([c, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  // As saídas: a célula aberta mais funda do gargalo em cima da barragem e a mais funda do funil.
  // (a mais funda acima do fundo do funil: embaixo do tampão a função ainda pode marcar células)
  const saida = (fun, x0, x1, yMax = H) => { let best = -1; for (let i = 0; i < N; i++) { const x = i % W; if (x < x0 || x > x1 || (i / W | 0) > yMax || g.funcao[i] !== fun || g.mat[i] !== M.AR) continue; if (best < 0 || i > best) best = i; } return best; };
  const b = g.barragem;
  for (const i of [saida(FUN.GARGALO, b.x - 12, b.x + 12), saida(FUN.FUNIL, g.funil.x - 16, g.funil.x + 16, g.funil.y0)]) if (i >= 0) { cota[i] = -((i / W) | 0) * K; push(i, cota[i]); }
  while (heap.length) {
    const [c, i] = pop();
    if (feito[i]) continue;
    feito[i] = 1;
    const x = i % W;
    for (const [j, lado] of [[i - W, 0], [i + W, 0], [x > 0 ? i - 1 : -1, 1], [x < W - 1 ? i + 1 : -1, 1]]) {
      if (j < 0 || j >= N || feito[j] || !dentro(j)) continue;
      const cj = Math.max(-((j / W) | 0) * K, c + lado);
      if (cj > cota[j] && cota[j] !== -Infinity) continue;
      if (cota[j] === -Infinity || cj < cota[j]) { cota[j] = cj; push(j, cj); }
    }
  }
  // Cova: a cota que chega é mais alta que a célula (linha × K). Enche de baixo para cima, copiando
  // o sólido de baixo (textura, cor, âncora).
  let n = 0;
  for (let y = H - 2; y >= 0; y--) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!dentro(i) || !feito[i] || cota[i] <= -y * K) continue;
    const s = i + W;
    g.mat[i] = g.mat[s]; g.anchor[i] = g.anchor[s]; g.wat[i] = 0;
    g.rgb[3 * i] = g.rgb[3 * s]; g.rgb[3 * i + 1] = g.rgb[3 * s + 1]; g.rgb[3 * i + 2] = g.rgb[3 * s + 2];
    if (g.sol) { g.sol[i] = g.sol[s]; g.solk[i] = g.solk[s]; }
    g.funcao[i] = 0;
    n++;
  }
  return n;
}
function encher(g, funs, n) {
  const { W, H } = g, porLinha = new Map();
  for (let i = 0; i < W * H; i++) if (funs.includes(g.funcao[i]) && g.mat[i] === M.AR) {
    const y = (i / W) | 0;
    if (!porLinha.has(y)) porLinha.set(y, []);
    porLinha.get(y).push(i);
  }
  const ys = [...porLinha.keys()].sort((a, b) => b - a), cel = [];
  let nivel = H;
  for (const y of ys) { if (cel.length >= n) break; cel.push(...porLinha.get(y)); nivel = y; }
  return { cel, nivel };
}
// Chão de uma câmara: células de ar da região com sólido logo abaixo (até `alto` linhas acima dele).
function chao(g, dentro, alto = 1) {
  const { W, H } = g, out = [];
  for (let i = W; i < W * (H - 1); i++) {
    if (g.mat[i] !== M.AR || !dentro(i)) continue;
    for (let k = 1; k <= alto; k++) {
      const j = i + k * W;
      if (j < W * H && g.mat[j] !== M.AR) { out.push([i, k]); break; }
      if (g.mat[j] !== M.AR) break;
    }
  }
  return out;
}
// Colônia de uma espécie nas células dadas (material VIDA, colônia `sol`, espécie `e`, com a cor dela).
function colonia(g, cel, e, sol) {
  const c = [0, 0, 0];
  for (const i of cel) {
    g.mat[i] = M.VIDA; g.anchor[i] = 1; g.sol[i] = sol; g.solk[i] = e; g.tex[i] = 0; g.wat[i] = (CAP[M.VIDA] * 150) >> 8;
    corEspecie(e, sol, c);
    const h = hash(g.seed, i, 0, 980) % 24 - 12;
    g.rgb[i * 3] = Math.max(0, Math.min(255, c[0] + h)); g.rgb[i * 3 + 1] = Math.max(0, Math.min(255, c[1] + h)); g.rgb[i * 3 + 2] = Math.max(0, Math.min(255, c[2] + h));
  }
  return cel.length;
}
const dentroNo = no => (i, W) => { const x = i % W, y = (i - x) / W; return ((x - no.x) / (no.rx + 8)) ** 2 + ((y - no.y) / (no.ry + 8)) ** 2 <= 1; };

// Lote 25: a colônia-mãe do Trichoderma são moitas (G.moita_trichoderma) no chão da câmara. Decisão do
// Marco de 11/12/2026: a câmara é uma caverna (não há chão plano de ±32 no bloco), então a moita segue
// o chão: cada pé (cada pinheirinho) assenta sozinho no chão embaixo dele, até a altura da câmara acima
// ou abaixo da base, e os ramos vão junto. A moita só entra inteira em ar livre (nada dentro do sólido,
// da água ou de outra planta) e com todos os pés no substrato. Uma moita por vez, do meio da câmara
// para fora, até o cacho somar A.MAE_MIN células (ou A.MOITAS_APERTO moitas). Devolve as células de cacho
// (ESPECIE.TRICHODERMA) e as plantas postas (para a dobra e a luz).
function moitasMae(g, no, sol, alvo, n0) {
  const { W, H } = g, plantas = [];
  const livre = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g.mat[y * W + x] === M.AR;
  const sub = (x, y) => x < 0 || y < 0 || x >= W || y >= H || (g.mat[y * W + x] !== M.AR && g.mat[y * W + x] !== M.AGUA && g.mat[y * W + x] !== M.VIDA);
  const dentro = dentroNo(no);
  // Bases: o chão da câmara (ar com substrato logo abaixo), do meio para fora.
  const bases = chao(g, i => dentro(i, W), 1).map(([i]) => i).sort((a, b) => Math.abs(a % W - no.x) - Math.abs(b % W - no.x) || a - b);
  let cacho = 0;
  // Duas passadas. A primeira quer moitas com pelo menos metade dos pés, a 40 células uma da outra. Se o
  // cacho não fecha (câmara apertada), a segunda põe mais moitas no bloco: menores (a partir de
  // A.MOITA_PES pés) e mais perto (A.MOITA_PERTO), sem uma entrar na outra.
  for (const [minimo, perto, max] of [[null, 40, A.MOITAS], [A.MOITA_PES, A.MOITA_PERTO, A.MOITAS_APERTO]])
  for (let k = 0; k < bases.length && cacho < alvo && plantas.length < max; k++) {
    const bx = bases[k] % W, by = (bases[k] - bx) / W;
    if (plantas.some(p => Math.abs(p.x - bx) < perto && Math.abs(p.y - by) < 30)) continue;
    const semente = hash(g.seed, bx, by, 990), P0 = G.moita_trichoderma(semente);
    // A moita é uma fileira de pés (cada haste-raiz com os ramos dela). Cada pé desce ou sobe até o
    // chão da câmara embaixo dele (o mais perto da base, até a altura da câmara): a moita acompanha a
    // linha do chão. O pé que não couber (bate na parede, sai da câmara) fica de fora; a moita, não.
    const grupo = [], pes = [];
    P0.hastes.forEach((h, j) => { grupo[j] = h.pai < 0 ? (pes.push(j), j) : grupo[h.pai]; });
    const px = new Map(), fica = new Set();
    for (const r of pes) {
      const x = bx + Math.round(P0.hastes[r].nos[0].x);
      let dy = null;
      for (let d = 0; d <= 2 * no.ry && dy === null; d++)
        for (const s of d ? [d, -d] : [0]) if (livre(x, by + s) && sub(x, by + s + 1) && dentro((by + s) * W + x, W)) { dy = s; break; }
      if (dy === null) continue;
      // Este pé sozinho, já no chão dele.
      const so = P0.hastes.map((h, j) => grupo[j] === r);
      const Pp = { hastes: P0.hastes.map((h, j) => ({ ...h, nos: h.nos.map(p => ({ x: p.x, y: p.y + (so[j] ? dy : 0) })) })), carimbos: [] };
      const meus = new Map();
      let ok = true;
      rasterizar({ hastes: Pp.hastes.map((h, j) => (so[j] ? h : { ...h, cor: null })), carimbos: P0.carimbos.filter(c => so[c.h]) }, (x, y, cor, c) => {
        if (!ok) return;
        const i = y * W + x;
        if ((!livre(x, y) && !px.has(i)) || !dentro(i, W)) { ok = false; return; }
        meus.set(i, [cor, c]);
      }, bx, by, 0);
      if (!ok) continue;
      for (const [i, v] of meus) px.set(i, v);
      fica.add(r);
      P0.hastes.forEach((h, j) => { if (so[j]) for (const p of h.nos) p.y += dy; });
    }
    if (fica.size < (minimo ?? Math.ceil(pes.length / 2))) continue; // pés de menos: não é moita
    // A planta guardada só com os pés que ficaram (os índices das hastes renumerados).
    const novo = [], P = { tipo: P0.tipo, hastes: [], carimbos: [] };
    P0.hastes.forEach((h, j) => { if (fica.has(grupo[j])) { novo[j] = P.hastes.length; P.hastes.push({ ...h, pai: h.pai < 0 ? -1 : novo[h.pai] }); } });
    for (const c of P0.carimbos) if (novo[c.h] !== undefined) P.carimbos.push({ ...c, h: novo[c.h] });
    for (const [i, [cor, cb]] of px) {
      const e = cb && cb.peca.startsWith('tricho-cacho') ? ESPECIE.TRICHODERMA : ESPECIE.TRICHO_EIXO;
      g.mat[i] = M.VIDA; g.anchor[i] = 1; g.sol[i] = sol; g.solk[i] = e; g.tex[i] = 0; g.wat[i] = (CAP[M.VIDA] * 150) >> 8;
      g.rgb[i * 3] = parseInt(cor.slice(1, 3), 16); g.rgb[i * 3 + 1] = parseInt(cor.slice(3, 5), 16); g.rgb[i * 3 + 2] = parseInt(cor.slice(5, 7), 16);
      if (e === ESPECIE.TRICHODERMA) cacho++;
    }
    plantas.push({ n: n0 + plantas.length, id: -1, sol, tipo: 'moita_trichoderma', semente, x: bx, y: by, giro: 0, rasteira: false, P, ref: by * W + bx, zona: 0, mae: true });
  }
  return { cacho, plantas };
}

// Lote 27 (aprovado pelo Marco em 11/12/2026): a colônia-mãe de uma bactéria é a colônia de placa 'mae'
// (240 células ou mais), no chão da câmara, do meio para fora, até somar `alvo` células (no máximo
// A.MAES colônias, a A.MAE_PERTO uma da outra). Cada coluna assenta no chão (colocar, até 8 células); o
// pixel que cairia fora da câmara ou fora do ar (a vegetação do recife já está lá) fica de fora; a colônia
// com menos da metade dos pixels, também. A base fica sobre o substrato (não em cima de planta).
function maesBacteria(g, no, e, nome, sol, alvo) {
  const { W, H } = g, dentro = dentroNo(no), feitas = [];
  const livre = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g.mat[y * W + x] === M.AR && dentro(y * W + x, W);
  const solido = (x, y) => x < 0 || y < 0 || x >= W || y >= H || (g.mat[y * W + x] !== M.AR && g.mat[y * W + x] !== M.AGUA && g.mat[y * W + x] !== M.VIDA);
  const bases = chao(g, i => dentro(i, W), 1).map(([i]) => i).filter(i => solido(i % W, (i - i % W) / W + 1)).sort((a, b) => Math.abs(a % W - no.x) - Math.abs(b % W - no.x) || a - b);
  const halo = (EXTRA27.halo.match(/\w\w/g) ?? []).map(h => parseInt(h, 16));
  let n = 0;
  for (let k = 0; k < bases.length && n < alvo && feitas.length < A.MAES; k++) {
    const bx = bases[k] % W, by = (bases[k] - bx) / W;
    if (feitas.some(([x, y]) => Math.abs(x - bx) < A.MAE_PERTO && Math.abs(y - by) < 30)) continue;
    const col = gera(nome, hash(g.seed, bx, by, 991), 'mae'), px = new Map(), tons = [];
    colocar(col, bx - (col.w >> 1), by, 0, solido, (x, y, cor) => { if (livre(x, y)) px.set(y * W + x, cor); },
      { halo: e === ESPECIE.SOLUBILIZADORA ? (x, y, f) => tons.push([x, y, f]) : null });
    if (px.size * 2 < col.px.length) continue;
    for (const [i, cor] of px) {
      g.mat[i] = M.VIDA; g.anchor[i] = 1; g.sol[i] = sol; g.solk[i] = e; g.tex[i] = 0; g.wat[i] = (CAP[M.VIDA] * 150) >> 8;
      g.rgb[i * 3] = parseInt(cor.slice(1, 3), 16); g.rgb[i * 3 + 1] = parseInt(cor.slice(3, 5), 16); g.rgb[i * 3 + 2] = parseInt(cor.slice(5, 7), 16);
    }
    // O halo claro no mineral em volta (a cor do solo; a simulação não muda).
    for (const [x, y, f] of tons) {
      if (x < 0 || y < 0 || x >= W || y >= H || !solido(x, y)) continue;
      const i = y * W + x;
      for (let c = 0; c < 3; c++) g.rgb[i * 3 + c] = Math.round(g.rgb[i * 3 + c] + (halo[c] - g.rgb[i * 3 + c]) * f);
    }
    n += px.size; feitas.push([bx, by]);
  }
  return n;
}

export function gerarFaseAgua(semente, op = {}) {
  const registro = [];
  let tentativa = 0, fase = null;
  for (; tentativa <= 4 && !fase; tentativa++) {
    const s = tentativa ? hash(semente, tentativa, 0, 299) | 0 : semente | 0;
    fase = tentar(s, semente | 0, op, registro, tentativa);
    if (!fase) registro.push(`A semente ${s} não fechou as garantias; sorteio de novo.`);
  }
  if (!fase) return { falhou: true, registro };
  fase.sorteios = tentativa - 1;
  return fase;
}

function tentar(s, semente, op, registro, tentativa) {
  const g = new GeradorAgua(s), C = A.COL, L = A.LIN;
  const pre = t => (tentativa ? `[sorteio ${tentativa}] ` : '') + t;
  g.colunas();
  const nos = esqueleto(g);
  const esq = g.rede.slice();
  redeSecundaria(g);
  // A boca da Entrada entra na lista das galerias abertas para o céu (a palhada não a tampa).
  g.galerias.push({ tipo: REDE.ANECICA, raio: 14, pontos: [g.boca.x, g.boca.y, 14], boca: [g.boca.x, g.boca.y], entrada: true });
  g.palhada();
  g.preencher();
  const { W, H } = g, N = W * H;
  // 5. A raiz da P1, no terreno gerado: não entra no esqueleto (com folga) nem na reserva do ninho.
  const ab = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (g.funcao[i] || (esq[i] > 1 && esq[i] < 16)) ab[i] = 1;
  const guarda = dilata(ab, W, H, 6), rs = g.reserva;
  for (let y = rs.y0; y < rs.y1; y++) for (let x = rs.x0; x < rs.x1; x++) guarda[y * W + x] = 1;
  const w = mundoDoGerador(g);
  const plano = planoDoColo(g.colo, g.sup[g.colo], RAIZ_P1);
  const dia = op.dia ?? A.RAIZ_DIA, t0 = performance.now();
  const raizes = new Raizes(w, { plano }, 0, { dia, semAgenda: true, guarda });
  registro.push(pre(`Raiz da P1 crescida no terreno até o dia ${dia} (${Math.round(performance.now() - t0)} ms): ${raizes.ramos.length} ramos.`));
  const lat = depoisDaRaiz(g, nos, raizes, w, registro);
  if (!lat) return null;
  registro.push(pre(`Lateral da bacia: ramo ${lat.ramo.id} (ordem ${lat.ramo.ordem}), ponta em (${lat.x}, ${lat.y}); bacia com transbordo na linha ${g.bacia.nivel}.`));
  // 6. Revestimentos, tampões e validação (antes dos líquidos).
  const rev = revestir(g, esq);
  // Barragem: o gargalo entre y0 e y1 vira agregado com EPS.
  const eps = new Uint8Array(N), bar = g.barragem;
  let nBar = 0, largura = 99;
  for (let y = bar.y0; y < bar.y1; y++) {
    let lin = 0;
    for (let x = bar.x - 20; x <= bar.x + 20; x++) {
      const i = y * W + x;
      if (g.funcao[i] === FUN.GARGALO && g.mat[i] === M.AR) { solido(g, i, M.AGREGADO, TEX.AGREGADO, (CAP[M.AGREGADO] * 120) >> 8); eps[i] = 200; g.funcao[i] = FUN.BARRAGEM; nBar++; lin++; }
    }
    if (lin) largura = Math.min(largura, lin);
  }
  // Tampão de calcário: o chão do funil (de parede a parede), TAMPAO linhas acima da câmara de tiro.
  const fu = g.funil, st = g.sobTampao;
  let topoSob = H;
  for (let x = st.x - 6; x <= st.x + 6; x++) for (let y = st.y - 20; y < st.y; y++) if (g.mat[y * W + x] === M.AR && g.funcao[y * W + x] === FUN.DESVIO) { topoSob = Math.min(topoSob, y); break; }
  const t1 = topoSob, t0p = t1 - A.TAMPAO;
  let nTam = 0;
  for (let y = t0p; y < t1; y++) for (let x = fu.x - 26; x <= fu.x + 26; x++) {
    const i = y * W + x;
    const abertoFunil = g.mat[i] === M.AR && (g.funcao[i] === FUN.FUNIL || g.funcao[i] === FUN.LAGO || g.funcao[i] === FUN.DESVIO);
    const parede = g.mat[i] !== M.AR && g.mat[i] !== M.RAIZ && Math.abs(x - fu.x) <= 18;
    if (abertoFunil || parede) {
      const cal = [[214, 208, 192], [198, 192, 178], [226, 222, 208], [188, 184, 170]][hash(g.seed, x, y, 481) & 3];
      g.mat[i] = M.CALCARIO; g.anchor[i] = 1; g.tex[i] = 0; g.wat[i] = 0; g.rgb[i * 3] = cal[0]; g.rgb[i * 3 + 1] = cal[1]; g.rgb[i * 3 + 2] = cal[2];
      g.funcao[i] = FUN.TAMPAO; nTam++;
    }
  }
  // Espessura garantida: toda célula (menos raiz) a até TAMPAO da água do funil, da linha de cima do
  // tampão para baixo, vira calcário (a borda do tampão não fica fina onde há poro do lado seco).
  {
    const agua = [];
    for (let y = t0p - 3; y < t0p; y++) for (let x = fu.x - 40; x <= fu.x + 40; x++) {
      const i = y * W + x;
      if (g.mat[i] === M.AR && (g.funcao[i] === FUN.FUNIL || g.funcao[i] === FUN.LAGO)) agua.push(x, y);
    }
    const T2 = (A.TAMPAO + 0.5) ** 2;
    for (let y = t0p; y <= t1 + A.TAMPAO; y++) for (let x = fu.x - 48; x <= fu.x + 48; x++) {
      const i = y * W + x;
      if (g.mat[i] === M.RAIZ || g.mat[i] === M.CALCARIO) continue;
      let perto = false;
      for (let k = 0; k < agua.length && !perto; k += 2) perto = (agua[k] - x) ** 2 + (agua[k + 1] - y) ** 2 <= T2;
      if (!perto) continue;
      const cal = [[214, 208, 192], [198, 192, 178], [226, 222, 208], [188, 184, 170]][hash(g.seed, x, y, 481) & 3];
      g.mat[i] = M.CALCARIO; g.anchor[i] = 1; g.tex[i] = 0; g.wat[i] = 0; g.rgb[i * 3] = cal[0]; g.rgb[i * 3 + 1] = cal[1]; g.rgb[i * 3 + 2] = cal[2];
      if (g.rede[i] > 1) g.rede[i] = 0;
      g.funcao[i] = FUN.TAMPAO; nTam++;
    }
  }
  // A janela de tiro: embaixo do tampão, o que separa o calcário da câmara (até 5 linhas de solo) vira
  // vão da câmara, para o fundo do tampão ser o teto dela (e não um furo estreito na argila).
  for (let x = fu.x - 40; x <= fu.x + 40; x++) {
    let fundo = -1;
    for (let y = t0p; y <= t1 + A.TAMPAO; y++) if (g.mat[y * W + x] === M.CALCARIO) fundo = y;
    if (fundo < 0) continue;
    let ya = -1;
    for (let y = fundo + 1; y <= fundo + 6; y++) { const i = y * W + x; if (g.mat[i] === M.AR && g.funcao[i] === FUN.DESVIO) { ya = y; break; } }
    if (ya < 0) continue;
    for (let y = fundo + 1; y < ya; y++) {
      const i = y * W + x;
      if (g.mat[i] === M.RAIZ || g.mat[i] === M.AR) continue;
      g.mat[i] = M.AR; g.anchor[i] = 0; g.wat[i] = 0; g.tex[i] = 0; g.rgb[i * 3] = g.rgb[i * 3 + 1] = g.rgb[i * 3 + 2] = 0;
      g.funcao[i] = FUN.DESVIO; if (!g.rede[i]) g.rede[i] = REDE.CAMARA;
    }
  }
  // A espessura medida: a menor distância entre a água do funil e um poro seco (abaixo do topo do tampão).
  let espTampao = 99;
  {
    const agua = [];
    for (let y = t0p - 3; y < t0p; y++) for (let x = fu.x - 40; x <= fu.x + 40; x++) { const i = y * W + x; if (g.mat[i] === M.AR && (g.funcao[i] === FUN.FUNIL || g.funcao[i] === FUN.LAGO)) agua.push(x, y); }
    for (let y = t0p; y <= t1 + 14; y++) for (let x = fu.x - 50; x <= fu.x + 50; x++) {
      if (g.mat[y * W + x] !== M.AR) continue;
      for (let k = 0; k < agua.length; k += 2) espTampao = Math.min(espTampao, Math.hypot(agua[k] - x, agua[k + 1] - y) - 1);
    }
    espTampao = Math.floor(espTampao);
  }
  g.tampao = { x: fu.x, y0: t0p, y1: t1, espessura: espTampao };
  // O que sobrou do gargalo abaixo da barragem é queda (seco).
  for (let y = bar.y1; y < bar.y1 + 24; y++) for (let x = bar.x - 24; x <= bar.x + 24; x++) if (g.funcao[y * W + x] === FUN.GARGALO) g.funcao[y * W + x] = FUN.QUEDA;
  const v = validar(g);
  if (v.correcoes) registro.push(pre(`A validação abriu ${v.correcoes} passagem(ns) (reta): fase recusada.`));
  if (!v.ok || v.correcoes) { registro.push(...v.registro.map(pre)); return null; }
  // 7. Vegetação: o recife da fase normal, fora das faces de função (lagos, calha, bacia, ninho...) e
  // dos abrigos; depois, só duas munições (Trichoderma no bloco dele) e o Fusarium só no bloco dele.
  // As faces de função vedadas em ladrilhos de 8 × 8 (as zonas molhadas e os tampões, com 6 de margem).
  const veda = [...v.abrigos], fz = new Uint8Array(N);
  // Lote 30: com o ecossistema, as câmaras-mãe também ficam de fora (o jardim novo ocupa mais o chão e as
  // colônias-mãe encolhiam: a solubilizadora caía de 384 para 243 células na semente 1).
  const eco = op.veg !== 'antigo';
  for (let i = 0; i < N; i++) if (g.funcao[i] && ((eco && g.funcao[i] === FUN.MAE) || (g.funcao[i] !== FUN.MAE && g.funcao[i] !== FUN.TOCA))) fz[i] = 1;
  const fzd = dilata(fz, W, H, 6);
  for (let ty = 0; ty < H; ty += 8) for (let tx = 0; tx < W; tx += 8) {
    let tem = false;
    for (let y = ty; y < Math.min(H, ty + 8) && !tem; y++) for (let x = tx; x < Math.min(W, tx + 8); x++) if (fzd[y * W + x]) { tem = true; break; }
    if (tem) veda.push({ x: tx, y: ty, w: 8, h: 8 });
  }
  // Lote 30 (agua-a2.1): a vegetação com estrutura de ecossistema; op.veg = 'antigo' volta à do Lote 24.
  const recife = semearRecife(g, { ...v, abrigos: veda }, null, { eco });
  const fora = (c, e, bloco) => c.especie === e && blocoDe(c.caixa[0], c.caixa[1]) !== bloco;
  let tirados = 0;
  const tirar = c => {
    for (let i = 0; i < N; i++) if (g.mat[i] === M.VIDA && g.sol[i] === c.sol && (g.solk[i] === c.especie || (c.especie === ESPECIE.FUSARIUM && g.solk[i] === ESPECIE.ESPORODOQUIO)
      || (c.especie === ESPECIE.TRICHODERMA && g.solk[i] === ESPECIE.TRICHO_EIXO))) {
      g.mat[i] = M.AR; g.sol[i] = g.solk[i] = 0; g.anchor[i] = 0; g.wat[i] = 0; g.rgb[i * 3] = g.rgb[i * 3 + 1] = g.rgb[i * 3 + 2] = 0; tirados++;
    }
  };
  const ruins = recife.colonias.filter(c => fora(c, ESPECIE.TRICHODERMA, 3) || fora(c, ESPECIE.TRICHO_EIXO, 3) || fora(c, ESPECIE.FUSARIUM, 10) || fora(c, ESPECIE.ESPORODOQUIO, 10) || (c.especie >= ESPECIE.SOLUBILIZADORA && c.especie <= ESPECIE.RIZOBIO));
  // (Lote 30: só as espécies do arsenal do J2 saem. Antes saía tudo de SOLUBILIZADORA em diante, e com isso a
  // plântula do Lote 24 (35) e as árvores do Lote 29 (38 a 40) também sumiam da fase da água.)
  for (const c of ruins) tirar(c);
  const ids = new Set(ruins.map(c => c.id));
  recife.colonias = recife.colonias.filter(c => !ids.has(c.id));
  recife.crescem = recife.crescem.filter(c => !ids.has(c.id));
  // 8. As peças vivas: as colônias-mãe (chão das câmaras), a língua do Fusarium e os bichos.
  const solMae = 250;
  const mae = (no, e, alto) => colonia(g, chao(g, i => dentroNo(no)(i, W), alto).map(([i]) => i), e, solMae);
  const moitas = moitasMae(g, nos.T, solMae, A.MAE_MIN, recife.plantas ? recife.plantas.length : 0), nTri = moitas.cacho;
  if (recife.plantas) recife.plantas.push(...moitas.plantas);
  const nSol = maesBacteria(g, nos.S, ESPECIE.SOLUBILIZADORA, 'solubilizadora', solMae, A.MAE_MIN);
  // Lote 26: o Fusarium não é mais crosta nem língua posta; a língua (as células rente à lateral) é o
  // ponto de chegada do crescimento pela galeria (depois da água; fusario.js).
  const lingua = linguaDoFusarium(g, nos.Fu, solMae);
  // A2: o fundo do lago desce até a barragem (a carga de profundidade escorrega até ela).
  const cova = fundoQueDesce(g);
  if (cova) registro.push(pre(`Fundo do lago: ${cova} células de cova viraram terra (o fundo desce até a barragem).`));
  // Líquidos: o lago (com o braço e o funil) e o lago de ácido.
  const lago = encher(g, [FUN.LAGO, FUN.FUNIL, FUN.GARGALO], A.LAGO_AGUA);
  for (const i of lago.cel) { g.mat[i] = M.AGUA; g.wat[i] = P.W_AGUA; g.anchor[i] = 0; g.rgb[i * 3] = 40; g.rgb[i * 3 + 1] = 90; g.rgb[i * 3 + 2] = 160; }
  // O ácido enche a câmara até 3 linhas abaixo do chão da margem (parado na margem, o colêmbolo não encosta).
  let pisoMargem = 0;
  for (let i = 0; i < N; i++) if (g.funcao[i] === FUN.MARGEM && g.mat[i] === M.AR) pisoMargem = Math.max(pisoMargem, (i / W) | 0);
  let nAcido = 0;
  for (let i = 0; i < N; i++) if (g.funcao[i] === FUN.ACIDO && g.mat[i] === M.AR && ((i / W) | 0) > pisoMargem + 2) nAcido++;
  const acido = encher(g, [FUN.ACIDO], nAcido);
  for (const i of acido.cel) { g.mat[i] = M.AGUA; g.wat[i] = P.W_AGUA; g.anchor[i] = 0; g.sol[i] = P.ACID_DOSE; g.solk[i] = SOL.ACIDO; g.rgb[i * 3] = 204; g.rgb[i * 3 + 1] = 178; g.rgb[i * 3 + 2] = 236; }
  // O solo seco (a umidade logo acima do seco do colêmbolo), menos os revestimentos.
  for (let i = 0; i < N; i++) {
    const m = g.mat[i];
    if (!CAP[m] || g.reveste[i] || m === M.RAIZ || m === M.VIDA || m === M.AGUA || g.funcao[i] === FUN.BARRAGEM) continue;
    g.wat[i] = Math.min((CAP[m] * A.SOLO_UMIDO) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : 255);
  }
  // O solo encostado no lago e no lago de ácido já está encharcado (a água parada molhou a margem há
  // tempo): sem isto o lago perde ~9% bebido pelo solo nos primeiros segundos.
  const liq = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (g.mat[i] === M.AGUA) liq[i] = 1;
  const margem = dilata(liq, W, H, A.MARGEM_MOLHADA);
  // E as paredes do caminho da enxurrada (queda, calha e bacia), A.PAREDE_MOLHADA células: o solo
  // seco beberia a enxurrada antes de ela chegar à ponta (a régua: "o solo da fase bebe água").
  const cam = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (g.mat[i] === M.AR && (g.funcao[i] === FUN.QUEDA || g.funcao[i] === FUN.CALHA || g.funcao[i] === FUN.BACIA)) cam[i] = 1;
  const parede = dilata(cam, W, H, A.PAREDE_MOLHADA);
  for (let i = 0; i < N; i++) if (parede[i]) margem[i] = 1;
  for (let i = 0; i < N; i++) {
    const m = g.mat[i];
    if (margem[i] && CAP[m] && m !== M.RAIZ && m !== M.VIDA) g.wat[i] = m === M.ARGILA ? P.MUD_WATER - 1 : CAP[m];
  }
  // Bichos.
  const nin = g.ninho, bac = g.bacia;
  const pisoNinho = chao(g, i => g.funcao[i] === FUN.NINHO && i % W >= 2 * C + 6, 1).map(([i]) => i).sort((a, b) => a % W - b % W);
  const j2 = [];
  // Os J2 no chão do ninho, do lado da bacia (a oeste), um a cada 3 colunas.
  for (let k = 0, ult = -99; k < pisoNinho.length && j2.length < A.J2_N; k++) {
    const i = pisoNinho[k], x = i % W;
    if (x - ult < 3) continue;
    ult = x; j2.push({ tipo: J2, x, y: ((i / W) | 0) - 1 });
  }
  const pisoBacia = chao(g, i => g.funcao[i] === FUN.BACIA, 1).map(([i]) => i).sort((a, b) => a % W - b % W);
  const cistos = [];
  for (let k = 0; k < A.CISTOS && pisoBacia.length; k++) { const i = pisoBacia[Math.floor((k + 0.5) * pisoBacia.length / A.CISTOS)]; cistos.push({ tipo: k % 3, x: i % W, y: ((i / W) | 0) - 1 }); }
  const pisoToca = chao(g, i => dentroNo(nos.Ac)(i, W), 1).map(([i]) => i).sort((a, b) => a % W - b % W);
  const acaros = [];
  for (let k = 0; k < A.ACAROS_N && pisoToca.length; k++) { const i = pisoToca[Math.floor((k + 0.5) * pisoToca.length / A.ACAROS_N)]; acaros.push({ x: i % W, y: ((i / W) | 0) - 3 }); }
  // O solo do chão da bacia, com bactérias (acordam com a água).
  const bacterias = [];
  for (const [i] of pisoBacia.map(i => [i])) for (let k = 1; k <= 3; k++) { const j = i + k * W; if (CAP[g.mat[j]] && g.mat[j] !== M.RAIZ) bacterias.push(j); }
  // Medidas: caminhos pelos poros (barragem → ponta; ninho → ponta) e distância do desvio ao ninho.
  const ponta = g.lateral, livre = m => m === M.AR || m === M.AGUA || m === M.AGREGADO;
  const dB = distancias(g.mat, W, H, bar.x, bar.y1 + 2, 3000, livre);
  const perto = (d, x, y) => { let b = -1; for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const v2 = d[(y + dy) * W + x + dx]; if (v2 >= 0 && (b < 0 || v2 < b)) b = v2; } return b; };
  const barragemPonta = perto(dB, ponta.x, ponta.y);
  let ninhoPonta = 0;
  for (const p of j2) ninhoPonta = Math.max(ninhoPonta, perto(distancias(g.mat, W, H, p.x, p.y, 400), ponta.x, ponta.y));
  let desvioNinho = 1e9;
  for (let i = 0; i < N; i++) if (g.funcao[i] === FUN.DESVIO) { const x = i % W, y = (i - x) / W; desvioNinho = Math.min(desvioNinho, Math.hypot(x - nin.x, y - nin.y) - nin.rx); }
  // Lote 26: o Fusarium cresce da câmara-mãe pela galeria até a língua (fusario.js); só os dados do
  // crescimento (a partida põe as células com o relógio).
  const canal = f => f === FUN.GARGALO || f === FUN.FUNIL || f === FUN.CALHA || f === FUN.TRANSBORDO || f === FUN.DESVIO || f === FUN.QUEDA || f === FUN.LAGO || f === FUN.ACIDO;
  const eixoLat = [];
  for (let k = 0; k < ponta.eixo.length; k += 2) eixoLat.push(ponta.eixo[k + 1] * W + ponta.eixo[k]);
  const fusario = fusarioDaFase(g, nos.Fu, lingua.celulas, eixoLat, canal, solMae);
  if (fusario) fusario.lateral = ponta.id;
  const nFus = fusario ? fusario.noCamara : 0;
  // Garantias.
  const falta = [];
  if (!fusario) falta.push('o Fusarium não chega à lateral pela galeria');
  if (lago.cel.length < 6000) falta.push(`lago com ${lago.cel.length} células`);
  if (acido.cel.length < A.ACIDO_MIN) falta.push(`ácido com ${acido.cel.length}`);
  if (nTri < A.MAE_MIN) falta.push(`Trichoderma com ${nTri}`);
  if (desvioNinho < A.DESVIO_NINHO) falta.push(`desvio a ${Math.round(desvioNinho)} do ninho`);
  if (g.tampao.espessura < A.TAMPAO) falta.push(`tampão com ${g.tampao.espessura} no ponto mais fino`);
  if (nSol < A.MAE_MIN) falta.push(`solubilizadora com ${nSol}`);
  if (nFus < 60) falta.push(`Fusarium com ${nFus}`);
  if (j2.length < A.J2_N) falta.push(`${j2.length} J2`);
  if (barragemPonta < 0 || barragemPonta > 450) falta.push(`barragem → ponta: ${barragemPonta}`);
  if (ninhoPonta < 0 || ninhoPonta > 150) falta.push(`ninho → ponta: ${ninhoPonta}`);
  if (largura < 10 || largura > 14) falta.push(`barragem com ${largura} no ponto mais fino`);
  if (falta.length) registro.push(pre('Garantias que não fecharam: ' + falta.join('; ') + '.'));
  if (falta.length && !op.semGarantia) return null;
  registro.push(...v.registro.map(pre));
  registro.push(pre(`Lago: ${lago.cel.length} células de água (nível na linha ${lago.nivel}); barragem de ${nBar} células (${largura} no ponto mais fino, ${A.BARRAGEM} de altura); `
    + `tampão de calcário com ${nTam} células (${g.tampao.espessura} no ponto mais fino); lago de ácido: ${acido.cel.length} células (força ${P.ACID_DOSE}).`));
  registro.push(pre(`Colônias-mãe: Trichoderma ${nTri}, solubilizadora ${nSol}, Fusarium ${nFus} (+ língua de ${lingua.n}, a ${lingua.d} células da ponta). `
    + `Caminhos: barragem → ponta ${barragemPonta}; ninho → ponta ${ninhoPonta} (o J2 mais longe); desvio → ninho ${Math.round(desvioNinho)} (mínimo). Revestimento: ${rev} células de argila.`));
  registro.push(pre(`Recife: ${recife.colonias.length} colônias; ${ruins.length} tiradas (munição fora do bloco dela; ${tirados} células).`));
  const pecas = {
    entrada: g.boca, planta: { x: g.colo, y: g.sup[g.colo] }, lago: { x: g.lago.x, y: g.lago.y },
    trichoderma: { x: nos.T.x, y: nos.T.y }, calcario: { x: g.tampao.x, y: g.tampao.y0 }, barragem: { x: bar.x, y: bar.y0 },
    acaros: { x: nos.Ac.x, y: nos.Ac.y }, raiz: { x: ponta.x, y: ponta.y }, nematoides: { x: nin.x, y: nin.y },
    solubilizadora: { x: nos.S.x, y: nos.S.y }, fusarium: { x: nos.Fu.x, y: nos.Fu.y }, acido: { x: g.acido.x, y: g.acido.y },
  };
  // Onde o "ir" do mapa deixa o colêmbolo: num vão perto da peça (a peça às vezes é sólida ou líquida).
  const alvos = {
    ...pecas, planta: { x: nos.P1.x, y: nos.P1.y }, lago: { x: g.lago.x, y: lago.nivel - 10 }, calcario: { x: g.sobTampao.x, y: g.sobTampao.y }, barragem: { x: bar.x, y: bar.y1 + 16 },
    raiz: { x: ponta.x, y: ponta.y - 14 }, acido: { x: g.margem.x, y: g.margem.y },
  };
  // Lote 24 (vegetação aprovada, vinda da main): a planta que as zonas de função, a raiz ou as
  // galerias abertas depois cortaram sai da lista da dobra e da luz (as células que sobraram ficam
  // como recife parado); a cor carimbada vai para o mundo, como na fase normal.
  if (recife.plantas) recife.plantas = recife.plantas.filter(p => {
    let inteira = true;
    rasterizar(p.P, (x, y) => { const i = y * W + x; if (g.mat[i] !== M.VIDA || g.sol[i] !== p.sol) inteira = false; }, p.x, p.y, p.giro);
    return inteira;
  });
  const vcor = new Uint32Array(W * H);
  for (let i = 0; i < W * H; i++) if (g.mat[i] === M.VIDA && carimbada(g.solk[i])) vcor[i] = vcorDe(g.solk[i], g.rgb[i * 3], g.rgb[i * 3 + 1], g.rgb[i * 3 + 2]);
  // Lago vivo: os nematoides caçadores (o grupo no braço oeste, alguns no corpo do lago).
  const cacadores = cacadoresDaFase(g, lago.nivel);
  if (cacadores.grupo) alvos.cacadores = { x: cacadores.grupo.x, y: lago.nivel - 10 };
  registro.push(pre(`Caçadores: ${cacadores.noBraco} no braço oeste, ${cacadores.lista.length - cacadores.noBraco} no corpo do lago (o gargalo e o funil sem nenhum).`));
  return {
    agua: true, semente, sementeUsada: g.seed, width: W, height: H, manejo: 'direto', vcor,
    mat: g.mat, wat: g.wat, rgb: g.rgb, anchor: g.anchor, rede: g.rede, textura: g.tex, sol: g.sol, solk: g.solk, eps, funcao: g.funcao, palette: g.paleta(),
    faixas: { superficie: g.sup, peTopo: g.peTopo, peBase: g.peBase, fundo: g.fundo, supProf: g.supProf },
    galerias: g.galerias, camaras: g.camaras, corredores: g.corredores, raizes: g.raizes, bolsoes: g.bolsoes, palhas: g.palhas,
    recife, validacao: v, registro, dia, plano, raizesProntas: raizes, lateral: ponta, pecas, alvos, margem: g.margem,
    lago: { ...g.lago, nivel: lago.nivel, n: lago.cel.length }, acido: { ...g.acido, nivel: acido.nivel, n: acido.cel.length },
    barragem: { ...bar, largura, n: nBar }, tampao: { ...g.tampao, n: nTam }, funil: g.funil, sobTampao: g.sobTampao, bacia: bac, ninho: nin,
    nos, j2, cistos, acaros, bacterias, lingua, fusario, boca: g.boca, cacadores: cacadores.lista, braco: g.braco,
    medidas: { barragemPonta, ninhoPonta, desvioNinho: Math.round(desvioNinho), lago: lago.cel.length, acido: acido.cel.length, trichoderma: nTri, solubilizadora: nSol, fusarium: nFus },
  };
}

// Lago vivo: onde nascem os nematoides caçadores. Só na água do lago (o braço e o corpo; nunca no
// gargalo nem no funil, que ficam sem caçadores), a pelo menos FUNDO células da superfície e com
// FOLGA de água em volta. O grupo (GRUPO[0] a GRUPO[1], pela semente) fica no braço oeste, a primeira
// água a que o colêmbolo chega; o corpo do lago ganha CORPO[0] a CORPO[1]. Sorteio pelo hash da
// semente (não usa o gerador: os sorteios da fase ficam os mesmos).
function cacadoresDaFase(g, nivel) {
  const KC = LAGO_VIVO.CACADOR, { W, H } = g, L = g.lago, B = g.braco;
  const noLago = (x, y) => ((x - L.x) / L.rx) ** 2 + ((y - L.y) / L.ry) ** 2 <= 1;
  const noBraco = (x, y) => !noLago(x, y) && ((x - B.x) / B.rx) ** 2 + ((y - B.y) / B.ry) ** 2 <= 1.1;
  const boa = (x, y) => {
    if (y - nivel < KC.FUNDO) return false;
    for (let dy = -KC.FOLGA; dy <= KC.FOLGA; dy++) for (let dx = -KC.FOLGA; dx <= KC.FOLGA; dx++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H) return false;
      const i = Y * W + X;
      if (g.mat[i] !== M.AGUA || g.sol[i] || g.funcao[i] !== FUN.LAGO) return false;
    }
    return true;
  };
  const braco = [], corpo = [];
  for (let y = nivel; y < H; y++) for (let x = 0; x < W; x++) {
    if (g.mat[y * W + x] !== M.AGUA || g.funcao[y * W + x] !== FUN.LAGO || !boa(x, y)) continue;
    if (noLago(x, y)) corpo.push([x, y]); else if (noBraco(x, y)) braco.push([x, y]);
  }
  const lista = [];
  const sortear = (cand, n, longe, ch) => {
    for (let k = 0, tent = 0; k < n && tent < 400 && cand.length; tent++) {
      const p = cand[hash(g.seed, tent, 0x28, ch) % cand.length];
      if (lista.some(q => Math.abs(q.x - p[0]) + Math.abs(q.y - p[1]) < longe)) continue;
      lista.push({ x: p[0], y: p[1] }); k++;
    }
  };
  let grupo = null;
  if (braco.length) {
    let sx = 0, sy = 0;
    for (const [x, y] of braco) { sx += x; sy += y; }
    sx /= braco.length; sy /= braco.length;
    let md = Infinity;
    for (const [x, y] of braco) { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d < md) { md = d; grupo = { x, y }; } }
    const n = KC.GRUPO[0] + hash(g.seed, 0, 0x28, 1) % (KC.GRUPO[1] - KC.GRUPO[0] + 1);
    sortear(braco.filter(([x, y]) => (x - grupo.x) ** 2 + (y - grupo.y) ** 2 <= KC.GRUPO_R ** 2), n, 4, 2);
  }
  const nb = lista.length;
  sortear(corpo, KC.CORPO[0] + hash(g.seed, 0, 0x28, 3) % (KC.CORPO[1] - KC.CORPO[0] + 1), 20, 4);
  return { lista, grupo, noBraco: nb };
}

// A língua do Fusarium: um veio de colônia que sobe da câmara-mãe pela parede (no solo) até a bacia e
// corre rente à lateral, terminando a LINGUA células da ponta (raizviva.js: o Fusarium infecta a até 2
// células da ferida; a ferida do J2 fica nas últimas RAIZ_VIVA.PONTA células do eixo).
function linguaDoFusarium(g, no, sol) {
  const { W } = g, lt = g.lateral, e = lt.eixo, n = e.length >> 1, cel = new Set();
  // Ponto de chegada: rente à lateral, a A.LINGUA células da ponta pelo eixo.
  const k1 = Math.max(1, n - 1 - A.LINGUA), k0 = Math.max(1, k1 - 26);
  const lado = (k) => { const a = Math.max(0, k - 2), b = Math.min(n - 1, k + 2), tx = e[2 * b] - e[2 * a], ty = e[2 * b + 1] - e[2 * a + 1], l = Math.hypot(tx, ty) || 1; let nx = -ty / l, ny = tx / l; if (ny < 0) { nx = -nx; ny = -ny; } return [nx, ny]; };
  const poe = (x, y) => { const i = y * W + x; if (g.mat[i] !== M.RAIZ && g.mat[i] !== M.CALCARIO) cel.add(i); };
  // Rente à pele dos dois lados (o J2 fere do lado por onde chega: de cima, pela água da bacia).
  for (let k = k0; k <= k1; k++) {
    const [nx, ny] = lado(k);
    for (const d of [lt.raio + 1, lt.raio + 2, -(lt.raio + 1), -(lt.raio + 2)]) poe(Math.round(e[2 * k] + nx * d), Math.round(e[2 * k + 1] + ny * d));
  }
  const lista = [...cel];
  const ex = e[2 * n - 2], ey = e[2 * n - 1];
  let d = 1e9;
  for (const i of lista) { const x = i % W, y = (i - x) / W; d = Math.min(d, Math.hypot(x - ex, y - ey)); }
  return { n: lista.length, d: Math.round(d), celulas: lista };
}

// As opções do World da fase da água (como faseOptions, sem safra e sem clima).
export function faseAguaOptions(fase) {
  const scene = { width: fase.width, height: fase.height, mat: fase.mat, wat: fase.wat, rgb: fase.rgb, anchor: fase.anchor, palette: fase.palette,
    sol: fase.sol, solk: fase.solk, vcor: fase.vcor, eps: fase.eps };
  const g4 = { agua: true, fase, faixas: fase.faixas, galerias: fase.galerias, raizes: fase.raizes, bolsoes: fase.bolsoes, rede: fase.rede,
    raizesVivas: null, anoxicas: null, caminho: fase.validacao?.caminho ?? null, folga: fase.validacao?.folga ?? F.FOLGA,
    bocas: [{ x: fase.boca.x, y: fase.boca.y, r: 14, viva: true }], abrigos: fase.validacao?.abrigos ?? [], safra: null, manejo: 'direto', dia: fase.dia };
  return { ...paintedOptions(scene), aw: P.ACTIVE_W, ah: P.ACTIVE_H, maxAw: fase.width, maxAh: fase.height, finite: true, recifeDados: fase.recife, g4 };
}
