import { M, CAP, FASE as F, RAIZ_VIVA as K, RAIZ_P1 as R, CARGAS as CG, CLIMA } from './params.js';
import { hash } from './rng.js';
import { ESPECIE, recolorir, detrito } from './recife.js';
import { EIXO, BASAL, ADVENTICIA, LATERAL, FINA, ORDEM, FORMAS, SEM_BASE, COLO, dentro, meiaEm, pecaEm, planoDoColo, celulasDoColo, plantula, plantulaEm } from './raiz-forma.js';
import { PECAS } from './raiz-pecas.js';

// A raiz viva da safra (G4, refeita na P1: docs/raiz-p1.md). Uma planta por fase, que se desenvolve na
// partida desde a semeadura (ou desde o dia da ?safra=, com a raiz já do tamanho dele): a radícula sai
// do ponto do colo e desce pela transição até virar a principal; o hipocótilo sobe do mesmo ponto e
// rompe a superfície no V1; as basais, as adventícias, as laterais e as finas crescem pela ponta no
// relógio do C1; o eixo engrossa com a idade (o colo vira o tronco). Cada ramo é uma polilinha com um nó por célula; a raiz
// ocupa na grade as células que a silhueta da peça do lote 22 cobre (raiz-forma.js), e o desenho é só
// a pele (render/raiz.js): a cor da célula guarda o estado (ferida, podridão, morte), não a aparência.
// Da G4 ficam a agenda de morte (agora das finas maduras), o escurecimento, o micélio e o canal; do J2,
// as feridas e a podridão do Fusarium; da E1 e do C1, o exsudato, a absorção e a água bebida (alca.js,
// clima.js), pelo eixo (`eixo`) e pela meia-largura (`raio`) de cada ramo.

// Cores da raiz pintada antiga (só a bancada do J2 ainda pinta a raiz deitada com elas; o desenho
// novo a cobre) e da raiz morta.
export const CREME = [[140, 108, 72], [204, 180, 136], [226, 208, 168]];
const MORTA = [56, 38, 28];
const N4 = [1, 0, -1, 0, 0, 1, 0, -1];
// O que a raiz ocupa (a célula vira raiz na grade): a matriz do solo, o ar dos poros pequenos e a água
// sem soluto. O que a para: o mineral duro. O resto (a rede aberta, colônia, gás, corpo, água com
// soluto, o caminho com folga da validação, o colo acima do chão) a raiz cruza por cima, como num
// corte de um mundo de três dimensões: ali ela é desenhada, mas a célula não vira raiz e a passagem
// fica aberta. Essas células são as pontes (`ponte`).
const PODE = new Uint8Array(32);
for (const m of [M.AREIA, M.ARGILA, M.ORGANICA, M.COMPACTADO, M.AGREGADO, M.COPROLITO, M.MUCILAGEM, M.AR, M.AGUA]) PODE[m] = 1;
const DURO = new Uint8Array(32);
for (const m of [M.PEDRA, M.QUARTZO, M.CALCARIO]) DURO[m] = 1;
const RAD = Math.PI / 180;
// Meia-largura da peça do colo (o hipocótilo) e da tira da principal.
const MEIA_C = PECAS['raiz-colo-solo'].e - PECAS['raiz-colo-solo'].t[0], MEIA_P = PECAS['raiz-principal-1'].e - PECAS['raiz-principal-1'].t[0];
const OK = 1, NAO = 0, ESPERA = 2;
// Dentro da janela do mundo (a fase inteira; w.inside é só a região ativa).
const naJanela = (w, x, y) => x >= 0 && x < w.width && y >= w.top && y < w.top + w.height;
const volta = a => Math.atan2(Math.sin(a), Math.cos(a));
// Ruído suave em [-1, 1] ao longo de t (nós sorteados nos inteiros, interpolação de cosseno).
function ruido(semente, id, t) {
  const k = Math.floor(t), f = (1 - Math.cos((t - k) * Math.PI)) / 2;
  const a = hash(semente, id, k, 648) / 2147483648 - 1, b = hash(semente, id, k + 1, 648) / 2147483648 - 1;
  return a + (b - a) * f;
}

// Células que a raiz não toma: o caminho com folga e os abrigos da validação (o colêmbolo sempre tem
// por onde ir).
export function guardaDe(W, H, caminho, folga, abrigos) {
  const guarda = new Uint8Array(W * H), meia = (folga >> 1) + 2, r2 = meia * meia + meia;
  for (let k = 0; k < caminho.length; k += 2) {
    const cx = caminho[k], cy = caminho[k + 1];
    for (let dy = -meia; dy <= meia; dy++) for (let dx = -meia; dx <= meia; dx++) {
      const x = cx + dx, y = cy + dy;
      if (dx * dx + dy * dy <= r2 && x >= 0 && y >= 0 && x < W && y < H) guarda[y * W + x] = 1;
    }
  }
  for (const a of abrigos) for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) if (x >= 0 && y >= 0 && x < W && y < H) guarda[y * W + x] = 1;
  return guarda;
}

// Gerador (fase.js, logo depois da validação): escolhe onde fica o colo (perto do meio, longe da
// galeria da anécica, sem tocar o caminho com folga nem os abrigos, atravessando o mínimo de rede
// aberta) e carimba na grade o colo enterrado e a transição. A parte do colo acima do chão não é
// sólida (é só desenho, render/raiz.js): o tronco no céu fecharia a passagem entre as duas metades da
// fase. Devolve o plano, o retângulo que o recife deixa livre, os pontos do sulco (um de cada lado do
// colo) e a linha do registro. `REDE`: os códigos da rede do gerador.
export function plantarColo(g, REDE, v) {
  const { W, H, seed } = g, guarda = guardaDe(W, H, v.caminho, F.FOLGA, v.abrigos);
  const aberto = i => { const r = g.rede[i]; return r > 0 && r < 16; };
  const anec = g.galerias.filter(a => a.tipo === REDE.ANECICA).map(a => a.pontos[0]);
  const meia = 90, jitter = hash(seed, 0, 0, 640) % 33 - 16;
  // Perto do meio, longe da anécica, tapando pouca rede aberta e pouco mineral duro (o colo e a semente
  // passam por cima deles, desenhados). Conta o colo até a principal e tudo o que a semente varre ao subir
  // do lugar dela até a superfície.
  const duro = i => { const m = g.mat[i]; return m === M.PEDRA || m === M.QUARTZO || m === M.CALCARIO; };
  let melhor = null;
  for (let d = 0; d <= R.COLO_BUSCA; d += 8) for (const lado of d ? [1, -1] : [1]) {
    const cx = (W >> 1) + jitter + lado * d;
    if (cx < meia + 20 || cx > W - meia - 20 || anec.some(a => Math.abs(a - cx) < R.COLO_LONGE)) continue;
    const p = planoDoColo(cx, g.sup[cx], R), s0 = plantula(p, p.topo + p.sTrans, 0, false);
    if (s0.x1 > W - 20) continue;
    const xa = Math.max(0, Math.min(cx - meia, s0.x0)), xb = Math.min(W - 1, Math.max(cx + meia, s0.x1));
    let abertas = 0;
    for (let y = 0; y <= Math.min(H - 1, p.topo + p.sPrinc + 4); y += 2) for (let x = cx - meia; x <= cx + meia; x += 2) if (y > g.sup[x] && aberto(y * W + x)) abertas++;
    for (let y = 0; y <= Math.min(H - 1, s0.y1); y += 2) for (let x = xa; x <= xb; x += 2) {
      if (x >= cx - meia && x <= cx + meia) continue;
      const i = y * W + x;
      if (y > g.sup[x] && (aberto(i) || duro(i))) abertas++;
    }
    const custo = abertas * R.COLO_PESO[0] + d * R.COLO_PESO[1];
    if (!melhor || custo < melhor.custo) melhor = { p, abertas, custo };
  }
  if (!melhor) melhor = { p: planoDoColo(W >> 1, g.sup[W >> 1], R), abertas: 0 };
  const p = melhor.p;
  // Nada é carimbado: a planta nasce na partida (Raizes.plantar). Aqui só a meia-largura do colo na
  // linha do solo (onde o sulco põe o inoculante, dos dois lados) e o retângulo sem lente de calcário.
  let meiaSolo = 0;
  celulasDoColo(p, W, H, (x, y) => { if (y <= p.ySolo + 12 && y > g.sup[x]) meiaSolo = Math.max(meiaSolo, Math.abs(x - p.cx)); });
  const reserva = { x: p.cx - meia - 4, y: 0, w: 2 * meia + 9, h: Math.min(H, p.topo + p.sPrinc + 8) };
  return {
    plano: p, reserva, colos: [p.cx], meiaSolo, sulco: [p.cx - meiaSolo - 4, p.cx + meiaSolo + 4],
    registro: `Raiz (P1): uma planta, colo em x ${p.cx} (linha do solo em y ${p.ySolo}; a principal começa em y ${p.topo + p.sPrinc}); `
      + `o hipocótilo e a radícula saem do ponto do colo (y ${p.topo + p.sTrans})${melhor.abertas > 0 ? `; o colo passa por cima de ${melhor.abertas * 4} células de rede aberta` : ''}. `
      + `A planta nasce e cresce na partida (desde a semeadura, ou desde o dia da ?safra=).`,
  };
}

// As células de poro (ar ou água) encostadas na ponta do ramo (as últimas K.PONTA células do eixo),
// até 2 células além do raio: é por aí que o exsudato sai.
export function porosDaPonta(mat, W, r, saida = []) {
  saida.length = 0;
  const e = r.eixo, n = e.length >> 1, d = r.raio + 2, visto = new Set();
  for (let k = Math.max(0, n - K.PONTA); k < n; k++) {
    const cx = e[2 * k], cy = e[2 * k + 1];
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      const j = (cy + dy) * W + cx + dx, m = mat[j];
      if ((m === M.AR || m === M.AGUA) && !visto.has(j)) { visto.add(j); saida.push(j); }
    }
  }
  return saida;
}

const VIVA = 0, MORRENDO = 1, CANAL = 2;
export const NOME_ESTADO_RAIZ = ['viva', 'morta', 'canal'];

// Partida: a agenda de morte, o escurecimento, o micélio e a abertura do canal (G4). J2 (Parte B):
// Fusarium encostado numa ferida (a até 2 células) infecta o ramo; a podridão avança pelas células dele
// a partir da ferida (PODRE_N a cada PODRE_PASSO tiques, puxando para PODRE_COR) e, com PODRE_FRACAO%
// do ramo podre, o ramo morre (e a família dele, como na morte da agenda).
const N8F = [];
for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx || dy) N8F.push(dx, dy);

export class Raizes {
  // dados: a lista de ramos prontos (bancadas do J2, E1 e C1: ramos retos que não crescem) ou
  // { plano } (P1: a planta que cresce; a fase e a bancada da P1). `entrada`: o lado por onde a endógica
  // entra na fase (1 = pela esquerda, -1 = pela direita, 0 = sem ela). op.semAgenda: nenhum ramo morre
  // sozinho; op.dia: dia da safra em que a partida começa; op.sup, op.fundo (bancada): linha da
  // superfície e do fundo por coluna; op.acel: o relógio da planta acelerado (bancada).
  constructor(w, dados, entrada = 0, op = {}) {
    const N = w.width * w.height;
    this.dono = new Uint16Array(N);
    // (s, v) de cada célula de raiz (e das que a ponta ainda vai cobrir) e a distância ao eixo (×4).
    this.bS = new Uint16Array(N); this.bV = new Int8Array(N); this.bD = new Uint8Array(N);
    this.ponte = new Uint8Array(N);
    // A plântula (a semente no gancho): as células que ela ocupa (corpo = 1; dono 0) e a geometria de agora.
    this.corpo = null; this.pl = null;
    this.feridas = new Set(); this.feridasVistas = new Set();
    this.canais = 0; this.podres = 0;
    this.ocupado = null;
    this.ramos = [];
    // op.acel (bancada da P1): o relógio da planta anda acel tiques por tique (o resto do mundo, não).
    this.base = 0; this.agora = 0; this.acel = op.acel ?? 1;
    if (Array.isArray(dados)) this.prontos(w, dados);
    else this.plantar(w, dados, op);
    // As finas maduras morrem primeiro (G4: as laterais mais velhas); começa pela planta mais longe
    // de onde a endógica entra (ela só chega lá depois do canal aberto).
    const xp = r => (r.eixo[0] ?? 0) * -(entrada || 1);
    const alvo = this.vivo ? r => r.tipo === FINA && r.celulas.length >= R.MORTE_MIN : r => r.ordem === 1 && r.celulas.length >= 120;
    const lat = this.ramos.filter(alvo).sort((a, b) => (this.vivo ? a.nasce - b.nasce : 0) || xp(a) - xp(b) || a.base - b.base || a.id - b.id);
    this.agenda = op.semAgenda ? [] : lat.slice(0, K.MORTE_N).map((r, k) => ({ ramo: r, t: K.MORTE_INICIO + k * K.MORTE_PASSO }));
    // A planta que nasce na partida ainda não tem finas maduras: o resto da agenda escolhe na hora a fina
    // mais velha (de ao menos R.MORTE_IDADE dias); sem nenhuma, espera MORTE_PASSO tiques.
    if (this.vivo && !op.semAgenda) for (let k = this.agenda.length; k < K.MORTE_N; k++) this.agenda.push({ ramo: null, t: K.MORTE_INICIO + k * K.MORTE_PASSO });
  }

  // ---- Os ramos prontos das bancadas antigas (retos, sem crescer) ----
  prontos(w, dados) {
    this.vivo = false;
    for (const d of dados) {
      const r = this.novoRamo(d.raio <= 3 ? FINA : d.raio <= 8 ? LATERAL : EIXO, -1, d.base, 0, 0, 0, w);
      Object.assign(r, { id: d.id, ordem: d.ordem, pai: d.pai, filhos: d.filhos, raio: d.raio, eixo: d.eixo, celulas: d.celulas, novo: false, parou: true });
      r.forma = SEM_BASE[r.tipo];
      r.escala = r.forma.meia / Math.max(1, d.raio);
      const e = d.eixo, n = e.length >> 1;
      r.L = Math.max(0, n - 1);
      if (n > 1) r.espelho = ((e[2 * n - 2] - e[0]) - (e[2 * n - 1] - e[1])) < 0;
      this.ramos[d.id] = r;
      // (s, v) de cada célula: o ponto do eixo mais perto e o lado.
      for (const i of d.celulas) {
        if (w.mat[i] !== M.RAIZ) continue;
        const x = i % w.width, y = w.top + Math.floor(i / w.width);
        let q = 0, md = 1e9;
        for (let k = 0; k < n; k++) { const dd = (e[2 * k] - x) ** 2 + (e[2 * k + 1] - y) ** 2; if (dd < md) { md = dd; q = k; } }
        const a = Math.max(0, q - 1), b = Math.min(n - 1, q + 1), tx = e[2 * b] - e[2 * a], ty = e[2 * b + 1] - e[2 * a + 1];
        const v = (-(x - e[2 * q]) * ty + (y - e[2 * q + 1]) * tx) / (Math.hypot(tx, ty) || 1);
        this.dono[i] = d.id + 1; this.bS[i] = q;
        this.bV[i] = Math.round((r.espelho ? -v : v) * r.escala);
        w.cr[i] = R.COR[0]; w.cg[i] = R.COR[1]; w.cb[i] = R.COR[2];
      }
    }
  }

  // ---- A planta que cresce (P1) ----
  plantar(w, dados, op) {
    this.vivo = true;
    const W = w.width, H = w.height, g4 = w.g4, p = dados.plano;
    this.plano = p;
    this.semente = w.seed;
    this.convencional = g4?.manejo === 'convencional';
    this.rede = g4?.rede ?? null;
    this.sup = op.sup ?? g4?.faixas?.superficie ?? null;
    this.fundo = op.fundo ?? g4?.faixas?.fundo ?? null;
    this.guarda = g4?.caminho ? guardaDe(W, H, g4.caminho, g4.folga ?? F.FOLGA, g4.abrigos ?? []) : op.guarda ?? null;
    // O eixo: o hipocótilo (de s = 0, no alto, até o ponto do colo, sTrans), a transição e a principal.
    // Os nós do hipocótilo já ficam no lugar (reto, para cima), mas só existem de r.sIni para baixo: o
    // topo dele sobe com os dias. A ponta começa no ponto do colo (L = sTrans) e desce, reta pela
    // transição e depois escolhendo o caminho.
    const ax = p.cx + 0.5, e = this.novoRamo(EIXO, -1, 0, ax, p.topo + 0.5, Math.PI / 2, w);
    e.colo = p;
    e.sIni = p.sTrans;
    e.K = [this.grossura(e, 0, 0)];
    e.T[0] = this.tHipo(0);
    for (let s = 1; s <= p.sTrans; s++) { e.px.push(ax); e.py.push(p.topo + s + 0.5); e.T.push(this.tHipo(s)); e.K.push(0); e.eixo.push(p.cx, p.topo + s); }
    e.L = p.sTrans;
    e.P = R.PRINCIPAL; e.nasce = R.PRINCIPAL.t0 * CLIMA.DIA; e.tUlt = e.nasce;
    e.prox = p.sPrinc + this.sorteio(R.LATERAL.PASSO, e.id, 1);
    // As células do colo e da transição na grossura cheia: o eixo as toma conforme nasce e engrossa.
    e.grosso = [];
    celulasDoColo(p, W, H, (x, y, s, v) => { if (!DURO[w.mat[w.index(x, y)]]) e.grosso.push(w.index(x, y), s, v); });
    // As basais (o verticilo na base da transição) e as adventícias (do colo enterrado), com dia marcado.
    e.planos = [];
    R.BASAL.ANGS.forEach((a, k) => e.planos.push({ tipo: BASAL, s: p.sPrinc - 14 + this.sorteio([0, 30], k, 2), abs: Math.PI / 2 - a * RAD,
      lado: a < 0 ? 1 : -1, t: R.BASAL.t0 * CLIMA.DIA }));
    R.ADVENTICIA.t0.forEach((t, k) => {
      const lado = (k + hash(this.semente, 3, 0, 641)) & 1 ? 1 : -1;
      e.planos.push({ tipo: ADVENTICIA, s: p.sLinha + R.LINHA + R.ADVENTICIA.PROF[k], abs: Math.PI / 2 + lado * R.ADVENTICIA.ANG * RAD, lado, t: t * CLIMA.DIA });
    });
    // A semente no gancho (a plântula): ocupa as células dela desde a semeadura.
    if (p.semente) { this.corpo = new Uint8Array(W * H); this.plMarca = new Uint8Array(W * H); this.pl = { g: null, cel: [], fora: false }; }
    // Avança até o dia da partida.
    const dia = op.dia ?? R.DIA_PADRAO;
    this.base = Math.round(dia * CLIMA.DIA);
    for (let t = 0; t < this.base; t = Math.min(this.base, t + R.AVANCO * CLIMA.DIA)) { this.agora = t; this.crescerTudo(w); this.engrossar(w, e); this.plantula(w); }
    this.agora = this.base; this.crescerTudo(w); this.engrossar(w, e); this.plantula(w);
  }
  // Tique em que o topo do hipocótilo passa pelo ponto s. Sobe do ponto do colo a partir do dia t0; com a
  // semente, o arco do gancho chega à superfície no dia emerge e a semente sai do alto da janela no dia
  // fora (dois ritmos: devagar no solo até o V1, depressa depois, quando o gancho abre); sem ela, o topo
  // chega à superfície no dia emerge, sempre no mesmo ritmo.
  tHipo(s) {
    const p = this.plano, H = R.HIPOCOTILO, h = p.sTrans - s, S = p.semente;
    if (!S) return Math.round((H.t0 + h / Math.max(1, (p.sTrans - (p.ySolo - p.topo)) / (H.emerge - H.t0))) * CLIMA.DIA);
    // O V1: a borda de fora do arco (na grossura do hipocótilo no dia emerge) chega à linha do solo.
    const G = R.GROSSURA, u = Math.min(1, (H.emerge - H.t0) / G.CHEIA), k0 = G.K0.hipocotilo;
    const mEm = Math.round((k0 + (1 - k0) * (1 - (1 - u) * (1 - u))) * MEIA_C);
    const yG = p.topo + p.sTrans, hEm = Math.max(1, yG - p.ySolo - S.GANCHO - mEm);
    const g = plantula(p, 0, 0, true), hFora = Math.max(hEm + 1, yG + g.y1);
    const t = h <= hEm ? H.t0 + h / hEm * (H.emerge - H.t0) : H.emerge + (h - hEm) / (hFora - hEm) * (H.fora - H.emerge);
    return Math.round(t * CLIMA.DIA);
  }
  // Grossura (fração da largura da peça) do nó s do eixo nascido no tique t, agora.
  kmax(e, s) {
    const G = R.GROSSURA, c = e.colo;
    return s < c.sPrinc ? 1 : Math.max(G.K0.radicula, 1 - (1 - G.LONGE[1]) * Math.min(1, (s - c.sPrinc) / G.LONGE[0]));
  }
  grossura(e, s, t) {
    const G = R.GROSSURA, c = e.colo, k0 = s < c.sTrans ? G.K0.hipocotilo : G.K0.radicula, kmax = this.kmax(e, s);
    const u = Math.max(0, Math.min(1, (this.agora - t) / (G.CHEIA * CLIMA.DIA)));
    return k0 + (kmax - k0) * (1 - (1 - u) * (1 - u));
  }
  // O eixo cresce para cima (o hipocótilo) e engrossa: atualiza o topo e a grossura de cada nó e toma as
  // células que a silhueta nova cobre (as do solo e as dos ramos que brotaram dele, cuja base fica
  // dentro). Seco, não toma nada (a fresta fica).
  engrossar(w, e) {
    if (!e.colo || e.estado !== VIVA) return;
    const c = e.colo;
    let topo = c.sTrans;
    while (topo > 0 && e.T[topo - 1] <= this.agora) topo--;
    e.sIni = topo;
    // O hipocótilo engrossa por inteiro (a idade dele), não por trecho: é um cilindro com a cúpula em cima.
    const kh = this.grossura(e, 0, R.HIPOCOTILO.t0 * CLIMA.DIA);
    for (let s = topo; s < c.sTrans; s++) e.K[s] = kh;
    for (let s = c.sPrinc; s <= e.L; s++) e.K[s] = this.grossura(e, s, e.T[s]);
    // A transição liga a base do hipocótilo à principal com o afunilamento da peça (antes do
    // hipocótilo, é a radícula, da grossura da ponta).
    const fim = Math.min(e.L, c.sPrinc - 1), baixo = (e.L >= c.sPrinc ? e.K[c.sPrinc] : this.grossura(e, e.L, e.T[e.L])) * MEIA_P;
    const alto = topo < c.sTrans ? e.K[c.sTrans - 1] * MEIA_C : baixo;
    for (let s = c.sTrans; s <= fim; s++) e.K[s] = this.kTrans(e, s, alto, baixo);
    // O raio da ponta (o exsudato, a zona dos pelos e os bichos que procuram a ponta usam o raio).
    e.raio = Math.max(3, Math.round(this.grossura(e, e.L, e.T[e.L]) * MEIA_P));
    if (e.seco) return;
    const g = e.grosso, id1 = e.id + 1, { dono, bS, bV, bD, ponte } = this, mat = w.mat;
    const presas = w.cargas?.nodulos?.length ? new Set(w.cargas.nodulos.map(n => n.i)) : null;
    let j = 0;
    for (let q = 0; q < g.length; q += 3) {
      const i = g[q], s = g[q + 1], v = g[q + 2];
      if (s < topo || s > e.L || !dentro(e, s, v)) { g[j++] = i; g[j++] = s; g[j++] = v; continue; }
      const o = dono[i], m = mat[i];
      if (o === id1 && (m === M.RAIZ || ponte[i])) continue;
      if (m === M.RAIZ || (o && ponte[i])) {
        // A base de um ramo que brotou daqui (ou um ramo que passou perto): o eixo engrossa por cima.
        if (presas?.has(i) || this.feridas.has(i)) continue;
        dono[i] = id1; bS[i] = s; bV[i] = v; bD[i] = Math.min(255, Math.abs(v) * 4);
        if (this.corpo) this.corpo[i] = 0;
        if (m === M.RAIZ) { e.celulas.push(i); w.cr[i] = R.COR[0]; w.cg[i] = R.COR[1]; w.cb[i] = R.COR[2]; } else e.pontes.push(i);
        continue;
      }
      dono[i] = id1; bS[i] = s; bV[i] = v; bD[i] = Math.min(255, Math.abs(v) * 4);
      const x = i % w.width, y = w.top + Math.floor(i / w.width), res = this.ocupar(w, e, i);
      if (res === ESPERA) { g[j++] = i; g[j++] = s; g[j++] = v; }
      // O colo acima do chão é só desenho (a ponte): a planta sobe para o ar.
      else if (res === NAO && !ponte[i] && s < c.sPrinc && this.ceu(x, y) && !DURO[m]) { ponte[i] = 1; e.pontes.push(i); }
    }
    g.length = j;
  }
  // Sorteio inteiro em [a, b] (reproduzível).
  sorteio([a, b], k, sal) { return a + hash(this.semente, k, sal, 642) % (b - a + 1); }
  novoRamo(tipo, pai, base, x, y, ang, w) {
    const id = this.ramos.length, fo = FORMAS[tipo];
    const r = {
      id, tipo, ordem: ORDEM[tipo], pai, base, filhos: [], forma: fo, raio: fo.meia, escala: 1,
      px: [x], py: [y], T: [this.agora], eixo: [Math.floor(x), Math.floor(y)], L: 0,
      ang, alvo: Math.PI / 2, P: null, fase: (hash(this.semente ?? w.seed, id, 0, 643) % 628) / 100,
      nasce: this.agora, tef: 0, tUlt: this.agora, max: 0, espelho: (Math.cos(ang) - Math.sin(ang)) < 0,
      celulas: [], pontes: [], pend: [], saiu: false, parou: false, quebrada: false, espera: 0, tentativas: 0, tParou: -1,
      prox: 0, lado: 1, renova: 0, colo: null, seco: false, fresta: null, novo: true,
      estado: VIVA, t0: -1, fios: [], micelio: 0, cor: null,
    };
    this.ramos.push(r);
    if (pai >= 0) this.ramos[pai]?.filhos.push(id);
    return r;
  }
  // Um filho de `mae` no ponto s, saindo para o lado `lado` (1: o lado da normal do eixo da mãe) no
  // rumo absoluto `ang` (radianos; nulo: SAI graus da mãe).
  brotar(w, mae, s, tipo, lado, ang = null) {
    const k = Math.max(1, Math.min(mae.px.length - 2, s)), a = Math.atan2(mae.py[k + 1] - mae.py[k - 1], mae.px[k + 1] - mae.px[k - 1]);
    const fo = FORMAS[tipo], P = tipo === FINA ? R.FINA : tipo === LATERAL ? R.LATERAL : tipo === BASAL ? R.BASAL : R.ADVENTICIA;
    const nx = -Math.sin(a), ny = Math.cos(a), d = Math.max(0, meiaEm(mae, k, mae.espelho ? -lado : lado) - fo.entra);
    const x = mae.px[k] + lado * nx * d, y = mae.py[k] + lado * ny * d;
    if (!this.dentroDaFase(w, x, y)) return null;
    const rumo = ang ?? a + lado * (P.SAI ?? 70) * RAD;
    const r = this.novoRamo(tipo, mae.id, s, x, y, rumo, w);
    r.P = P;
    const lx = Math.cos(rumo) >= 0 ? 1 : -1;
    r.alvo = Math.PI / 2 - lx * (P.alvo + (P.var ? this.sorteio([-P.var, P.var], r.id, 8) : 0)) * RAD;
    r.max = P.max ? this.sorteio(P.max, r.id, 4) : 0;
    if (tipo !== FINA) { r.prox = fo.Lb + this.sorteio(R.FINA.PASSO, r.id, 5); r.renova = this.agora + R.RENOVA * CLIMA.DIA; }
    r.lado = hash(this.semente, r.id, 6, 644) & 1 ? 1 : -1;
    return r;
  }
  dentroDaFase(w, x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < R.BORDA || ix >= w.width - R.BORDA || iy < 0 || iy >= w.height - 2) return false;
    return !this.fundo || iy < this.fundo[ix] - R.FUNDO;
  }

  // ---- Crescimento ----
  crescerTudo(w) {
    for (let q = 0; q < this.ramos.length; q++) {
      const r = this.ramos[q];
      if (!r.novo || r.estado !== VIVA) continue;
      if (r.tipo === EIXO) this.planosDoEixo(w, r);
      const L0 = r.L;
      if (!r.parou && !r.saiu && this.agora >= r.nasce) this.crescer(w, r);
      if (r.colo && r.L !== L0 && L0 < r.colo.sPrinc) this.engrossar(w, r);
      this.filhos(w, r);
    }
  }
  planosDoEixo(w, e) {
    for (const pl of e.planos) if (!pl.feito && this.agora >= pl.t && pl.s <= e.L - 2 && pl.s >= e.sIni + 2) {
      pl.feito = true;
      this.brotar(w, e, pl.s, pl.tipo, pl.lado, pl.abs);
    }
  }
  // Os filhos que já podem brotar (a ponta da mãe passou ATRAS adiante) e a renovação das finas.
  filhos(w, r) {
    if (r.tipo === FINA || !r.P) return;
    const fil = r.tipo === EIXO ? R.LATERAL : R.FINA, tipo = r.tipo === EIXO ? LATERAL : FINA;
    // A ponta de quem saiu da fase está longe, lá fora: os filhos brotam pelo ramo todo.
    while (r.prox && r.prox + (r.saiu ? r.forma.margem : fil.ATRAS) <= r.L) {
      const s = r.prox;
      r.prox += this.sorteio(fil.PASSO, r.id, 7 + s);
      r.lado = -r.lado;
      if (this.dentroDaFase(w, r.px[s], r.py[s])) this.brotar(w, r, s, tipo, r.lado);
      if (r.prox >= r.px.length) { if (r.saiu || r.parou) r.prox = 0; break; }
    }
    // Renovação: uma fina nova num trecho livre do ramo de 1ª ordem.
    if (r.tipo !== EIXO && r.renova && this.agora >= r.renova && this.agora < R.RENOVA_ATE * CLIMA.DIA) {
      r.renova += R.RENOVA * CLIMA.DIA;
      const a = r.forma.Lb + 30, b = Math.min(r.L, r.px.length - 1) - R.FINA.ATRAS;
      if (b > a) {
        const s = a + hash(this.semente, r.id, Math.floor(this.agora / CLIMA.DIA), 645) % (b - a);
        const perto = r.filhos.some(id => Math.abs(this.ramos[id].base - s) < R.FINA.PASSO[0] >> 1);
        if (!perto && this.dentroDaFase(w, r.px[s], r.py[s])) this.brotar(w, r, s, FINA, hash(this.semente, r.id, s, 646) & 1 ? 1 : -1);
      }
    }
  }
  // Quanto o ramo já deveria ter: v·tau·(1 − e^(−t/tau)), no tempo efetivo (o solo seco e o compactado
  // atrasam), até o máximo.
  alvoL(r) {
    const P = r.P, d = r.tef / CLIMA.DIA;
    let L = P.v * P.tau * (1 - Math.exp(-d / P.tau));
    if (r.max) L = Math.min(L, r.max);
    return Math.floor(L) + (r.colo ? r.colo.sTrans : 0);
  }
  crescer(w, r) {
    const dt = this.agora - r.tUlt;
    r.tUlt = this.agora;
    if (dt <= 0 || this.agora < r.espera) return;
    r.tef += dt * this.ritmo(w, r) / 256;
    const alvo = this.alvoL(r);
    let n = 0;
    while (r.L < alvo && !r.saiu && !r.parou) {
      // A radícula desce reta pela transição (as células dela o engrossar toma).
      if (r.colo && r.L < r.colo.sPrinc) { this.reto(r); continue; }
      if (!this.passo(w, r)) break;
      if (++n % 8 === 0) this.ocuparPend(w, r);
    }
    if (n) this.ocuparPend(w, r);
    if ((r.saiu || r.parou) && r.tParou < 0) r.tParou = this.agora;
  }
  // Ritmo (/256) pela ponta: solo seco cresce devagar; compactado mais devagar ainda; o ramo seco quase para.
  ritmo(w, r) {
    const k = r.px.length - 1, x = Math.floor(r.px[k] + Math.cos(r.ang) * 3), y = Math.floor(r.py[k] + Math.sin(r.ang) * 3);
    if (!naJanela(w, x, y)) return 256;
    let soma = 0, n = 0, duro = false;
    for (let dy = -2; dy <= 2; dy += 2) for (let dx = -2; dx <= 2; dx += 2) {
      if (!naJanela(w, x + dx, y + dy)) continue;
      const i = w.index(x + dx, y + dy), m = w.mat[i];
      if (m === M.COMPACTADO) duro = true;
      if (m === M.AGUA) { soma += 256; n++; } else if (CAP[m] && m !== M.RAIZ) { soma += Math.min(256, (w.wat[i] * 256 / CAP[m]) | 0); n++; }
    }
    let f = 256;
    if (n && soma / n < R.SECO) f = R.LENTO;
    if (r.seco) f = Math.min(f, R.LENTO >> 1);
    if (duro) f = (f * R.DURO) >> 8;
    return f;
  }
  // Um passo de uma célula: a ponta olha à frente em CANDIDATOS rumos (em volta do rumo atual mais a
  // circumnutação) e pesa o que vê (poro, água, umidade, compactado, outra raiz), o quanto o rumo se
  // afasta do alvo do gravitropismo e o quanto vira; o rumo vira no máximo CURVA por célula. Falso se
  // não andou (bloqueado: espera e tenta de novo; depois de DESISTE vezes, para).
  passo(w, r) {
    const k = r.px.length - 1, x0 = r.px[k], y0 = r.py[k], P = r.P;
    r.ang += volta(r.alvo - r.ang) * P.grav * 4;
    const nut = P.nut * RAD * Math.sin(2 * Math.PI * r.L / P.lambda + r.fase) + P.tort * RAD * ruido(this.semente, r.id, r.L / P.onda);
    const meio = r.ang + nut, lad = Math.max(1, Math.round(r.forma.meia * 0.8)), gravi = P.grav * R.GRAVI;
    let melhor = R.BLOQUEIO, escolha = null;
    for (let c = 0; c < R.CANDIDATOS; c++) {
      const kk = c - (R.CANDIDATOS >> 1), a = meio + kk * R.GIRO, ca = Math.cos(a), sa = Math.sin(a);
      // O nó seguinte nunca cai em célula proibida (pedra, rede aberta, o caminho com folga).
      if (this.valor(w, r, x0 + ca * 1.5, y0 + sa * 1.5) <= R.BLOQUEIO) continue;
      let v = -Math.abs(kk) * R.RETO - Math.abs(volta(a - r.alvo)) * gravi + (hash(this.semente, r.id, r.L * 8 + c, 647) % (R.ACASO + 1));
      if (sa < R.SOBE) v -= R.SUBIR;
      for (const d of R.OLHA) for (const o of [-lad, 0, lad]) {
        const vv = this.valor(w, r, x0 + ca * d - sa * o, y0 + sa * d + ca * o);
        v += o ? vv >> 1 : vv;
      }
      if (v > melhor) { melhor = v; escolha = kk; }
    }
    // Tudo fechado à frente: a ponta deflete (vira o quanto precisar, até DEFLETE passos de GIRO, para o
    // lado do alvo primeiro).
    if (escolha === null) {
      const lado = volta(r.alvo - meio) >= 0 ? 1 : -1;
      for (let kk = (R.CANDIDATOS >> 1) + 1; kk <= R.DEFLETE && escolha === null; kk++) for (const l of [lado, -lado]) {
        const a = meio + l * kk * R.GIRO;
        if (this.valor(w, r, x0 + Math.cos(a) * 1.5, y0 + Math.sin(a) * 1.5) > R.BLOQUEIO
          && this.valor(w, r, x0 + Math.cos(a) * 3, y0 + Math.sin(a) * 3) > R.BLOQUEIO) { escolha = l * kk; r.ang = a - nut; break; }
      }
      if (escolha !== null) escolha = 0;
    }
    if (escolha === null) {
      r.espera = this.agora + R.PARADA;
      if (++r.tentativas > R.DESISTE) r.parou = true;
      return false;
    }
    r.tentativas = 0;
    r.ang += Math.max(-R.CURVA, Math.min(R.CURVA, escolha * R.GIRO));
    let rumo = r.ang + nut;
    // Virando devagar não dá para desviar: vai pelo rumo escolhido (que está livre).
    if (this.valor(w, r, x0 + Math.cos(rumo) * 1.5, y0 + Math.sin(rumo) * 1.5) <= R.BLOQUEIO) rumo = meio + escolha * R.GIRO;
    const nx = x0 + Math.cos(rumo), ny = y0 + Math.sin(rumo);
    this.no(w, r, nx, ny);
    if (!this.dentroDaFase(w, nx, ny)) {
      // Saiu da fase: segue reto até passar da borda, para a tira chegar nela (sem ponta).
      for (let q = 0; q < r.forma.margem; q++) {
        const j = r.px.length - 1;
        this.no(w, r, r.px[j] + Math.cos(rumo), r.py[j] + Math.sin(rumo));
      }
      r.saiu = true;
      this.ocuparPend(w, r);
    }
    return true;
  }
  // Grossura do nó s da transição para ir de meia-largura `alto` (em cima) a `baixo` (embaixo) com o
  // afunilamento da peça (na ponta da radícula nova, a meia-largura da principal).
  kTrans(e, s, alto, baixo) {
    const t = pecaEm(e, s), P = PECAS[COLO.transicao];
    const meia = t.nome === COLO.transicao ? P.e - P.t[Math.max(0, Math.min(P.w - 1, t.col))] : MEIA_P;
    const f = Math.max(0, Math.min(1, (MEIA_C - (P.e - P.t[Math.max(0, Math.min(P.w - 1, s - e.colo.sTrans))])) / (MEIA_C - MEIA_P)));
    return (alto + (baixo - alto) * f) / meia;
  }
  reto(r) {
    const c = r.colo, s = r.L + 1, b = this.grossura(r, s, this.agora) * MEIA_P;
    r.px.push(c.cx + 0.5); r.py.push(c.topo + s + 0.5); r.T.push(this.agora); r.L = s; r.K.push(this.kTrans(r, s, b, b));
    r.eixo.push(c.cx, c.topo + s);
  }
  no(w, r, x, y) {
    r.px.push(x); r.py.push(y); r.T.push(this.agora);
    if (r.K) r.K.push(this.grossura(r, r.px.length - 1, this.agora));
    r.eixo.push(Math.floor(x), Math.floor(y));
    r.L = r.px.length - 1;
    this.varrer(w, r, r.L);
  }
  // Valor de uma célula para a ponta (o agente que escolhe o caminho).
  valor(w, r, fx, fy) {
    const x = Math.floor(fx), y = Math.floor(fy);
    if (!naJanela(w, x, y)) return y < 0 ? R.BLOQUEIO : 0;
    if (!this.dentroDaFase(w, fx, fy)) return 0;
    const i = w.index(x, y), m = w.mat[i];
    if (DURO[m] || this.ceu(x, y)) return R.BLOQUEIO;
    // A própria raiz só é livre perto da ponta (o ramo não se cruza).
    if (m === M.RAIZ) return this.dono[i] === r.id + 1 && this.bS[i] + 2 * r.forma.margem >= r.L ? 0 : R.OUTRA;
    if (this.pontePara(w, i, m)) return R.PONTE;
    if (m === M.AR) return R.POROS;
    if (m === M.AGUA) return R.AGUA;
    if (m === M.COMPACTADO) return this.convencional ? R.BLOQUEIO : R.COMPACTADO;
    return CAP[m] ? ((R.UMIDO * Math.min(256, w.wat[i] * 256 / CAP[m])) >> 8) : 0;
  }
  aberto(i) { const v = this.rede?.[i]; return v > 0 && v < 16; }
  // A célula i (material m) é das que a raiz cruza por cima?
  pontePara(w, i, m) { return !PODE[m] || this.guarda?.[i] || (m === M.AR && this.aberto(i)) || (m === M.AGUA && w.solk[i]); }
  ceu(x, y) { return this.sup ? y <= this.sup[x] + 2 : false; }
  // Varre o trecho do nó k-1 ao nó k: cada célula a até `margem` do trecho fica com o (s, v) do ponto
  // mais perto (a mais perto de todas as varreduras do ramo vence). Nada antes da base.
  varrer(w, r, k) {
    const ax = r.px[k - 1], ay = r.py[k - 1], bx = r.px[k], by = r.py[k];
    let c = bx - ax, s = by - ay;
    const l = Math.hypot(c, s) || 1e-6, m = r.forma.margem, id1 = r.id + 1, inicio = k === 1 || (r.colo && k - 1 === r.colo.sPrinc);
    c /= l; s /= l;
    const W = w.width, x0 = Math.max(0, Math.floor(Math.min(ax, bx) - m)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + m));
    const y0 = Math.max(w.top, Math.floor(Math.min(ay, by) - m)), y1 = Math.min(w.top + w.height - 1, Math.ceil(Math.max(ay, by) + m));
    const { dono, bS, bV, bD } = this, mat = w.mat;
    for (let Y = y0; Y <= y1; Y++) {
      const dy = Y + 0.5 - ay;
      for (let X = x0; X <= x1; X++) {
        const dx = X + 0.5 - ax, u = dx * c + dy * s;
        if (inicio && u < 0) continue;
        const v = -dx * s + dy * c, uc = u < 0 ? 0 : u > l ? l : u, du = u - uc, dist = Math.sqrt(du * du + v * v);
        if (dist > m) continue;
        const i = w.index(X, Y), o = dono[i], d4 = Math.min(255, Math.round(dist * 4));
        if (o) { if (mat[i] === M.RAIZ || this.ponte[i] || bD[i] <= d4) continue; }
        else if (mat[i] === M.RAIZ) continue;
        const vv = du === 0 ? v : v < 0 ? -dist : dist;
        dono[i] = id1; bD[i] = d4; bS[i] = Math.min(65535, Math.floor(k - 1 + uc));
        bV[i] = Math.max(-127, Math.min(127, Math.round(r.espelho ? -vv : vv)));
        if (o !== id1) r.pend.push(i);
      }
    }
  }
  // As células pendentes do ramo que a silhueta já cobre viram raiz; as que nunca vão cobrir saem da lista.
  ocuparPend(w, r) {
    const id1 = r.id + 1, fim = r.saiu || r.quebrada || r.parou ? Infinity : r.L - r.forma.Lt - 2, lista = r.pend;
    let j = 0;
    for (let q = 0; q < lista.length; q++) {
      const i = lista[q];
      if (this.dono[i] !== id1 || w.mat[i] === M.RAIZ) continue;
      const s = this.bS[i];
      if (dentro(r, s, this.bV[i])) {
        const res = this.ocupar(w, r, i);
        if (res === ESPERA && s >= r.L - 200) lista[j++] = i;
      } else if (s >= fim) lista[j++] = i;
      else if (r.grosso && dentro(r, s, this.bV[i], this.kmax(r, s))) r.grosso.push(i, s, this.bV[i]);
    }
    lista.length = j;
  }
  // A célula i vira raiz do ramo r (OK), não pode (NAO) ou espera (ESPERA: um bicho está nela).
  ocupar(w, r, i, lista = true) {
    const m = w.mat[i], x = i % w.width, y = w.top + Math.floor(i / w.width);
    if (DURO[m] || this.ceu(x, y) || (m === M.COMPACTADO && this.convencional)) return NAO;
    if (this.pontePara(w, i, m)) {
      if (lista && !this.ponte[i]) { this.ponte[i] = 1; r.pontes.push(i); }
      return NAO;
    }
    if ((m === M.AR || m === M.AGUA) && this.ocupado?.(x, y)) return ESPERA;
    // A água além do que a raiz guarda, a raiz bebe; o N da célula, ela absorve (os livros fecham).
    const a = w.wat[i], fica = Math.min(a, CAP[M.RAIZ]);
    if (a > fica) w.ledger.bebida += a - fica;
    const B = w.bio;
    if (B) {
      const n = B.nh4[i] + B.no3[i] + B.nit[i];
      if (n && w.nitro) w.nitro.absorvido += n;
      B.nh4[i] = B.no3[i] = B.nit[i] = B.exs[i] = 0;
      B.definir(i, 0, 0); B.definirEps(i, 0);
    }
    if (m === M.AR || m === M.AGUA) w.poreVersion++;
    w.mat[i] = M.RAIZ; w.wat[i] = fica; w.anchor[i] = 1; w.flags[i] = 0; w.vx[i] = w.vy[i] = 0; w.sol[i] = w.solk[i] = 0;
    w.cr[i] = R.COR[0]; w.cg[i] = R.COR[1]; w.cb[i] = R.COR[2];
    if (w.cargas) w.cargas.marca[i] = 0;
    w.touch(x, y);
    if (lista) r.celulas.push(i);
    return OK;
  }

  // ---- A plântula: a semente no gancho do hipocótilo ----
  // Põe a plântula onde o topo do hipocótilo está agora (e.sIni) e na grossura dele. Ela ocupa as células
  // que pode (as mesmas que a raiz: PODE, sem céu, sem ponte); por cima do resto passa desenhada. Ao subir,
  // empurra o solo: em cada coluna, a célula que ela toma na frente troca de lugar com a que ela larga
  // atrás (o solo, a água e o N passam para trás dela; os livros não mudam). O que não tem par vira raiz
  // como na ponta (a água além da que cabe, ela bebe) ou, ao largar, ar (a água vai para os vizinhos).
  // Com um bicho na frente, espera. Quando a semente inteira passa do alto da janela, acabou (a P2 segue).
  plantula(w) {
    const pl = this.pl;
    if (!pl || pl.fora) return;
    const e = this.ramos[0], c = e.colo, W = w.width, corpo = this.corpo, marca = this.plMarca;
    const arco = this.agora >= R.PRINCIPAL.t0 * CLIMA.DIA, yA = c.topo + e.sIni;
    const m = Math.max(2, Math.round(this.grossura(e, 0, R.HIPOCOTILO.t0 * CLIMA.DIA) * MEIA_C));
    const g0 = pl.g;
    if (g0 && g0.yA === yA && g0.m === m && g0.arco === arco) return;
    const g = plantula(c, yA, m, arco);
    if (g.y1 < w.top) {
      for (const i of pl.cel) if (corpo[i]) { corpo[i] = 0; if (!this.dono[i] && w.mat[i] === M.RAIZ) this.largar(w, i); }
      pl.cel = []; pl.g = null; pl.fora = true;
      return;
    }
    // As células da forma nova (dentro da janela, fora do céu).
    const novo = [];
    for (let y = Math.max(w.top, g.y0); y <= Math.min(w.top + w.height - 1, g.y1); y++)
      for (let x = Math.max(0, g.x0); x <= Math.min(W - 1, g.x1); x++) {
        if (!plantulaEm(g, x, y) || this.ceu(x, y)) continue;
        const i = w.index(x, y);
        novo.push(i); marca[i] = 1;
      }
    // Um bicho na frente: espera.
    for (const i of novo) {
      if (corpo[i]) continue;
      const mt = w.mat[i];
      if ((mt === M.AR || mt === M.AGUA) && this.ocupado?.(i % W, w.top + Math.floor(i / W))) { for (const j of novo) marca[j] = 0; return; }
    }
    // O que ela larga, por coluna (de cima para baixo).
    const larga = new Map();
    for (const i of pl.cel.sort((a, b) => a - b)) if (!marca[i]) { const x = i % W; if (!larga.has(x)) larga.set(x, []); larga.get(x).push(i); }
    const ponta = new Map();
    for (const i of novo) {
      if (corpo[i]) continue;
      const mt = w.mat[i], x = i % W, y = w.top + Math.floor(i / W);
      if (DURO[mt] || (mt === M.COMPACTADO && this.convencional) || this.pontePara(w, i, mt)) continue;
      const fila = larga.get(x);
      let k = ponta.get(x) ?? 0, l = -1;
      while (fila && k < fila.length) { const j = fila[k++]; if (corpo[j] && !this.dono[j] && w.mat[j] === M.RAIZ) { l = j; break; } }
      ponta.set(x, k);
      if (l >= 0) { this.trocar(w, i, l); corpo[l] = 0; corpo[i] = 1; }
      else if (this.ocupar(w, null, i, false) === OK) corpo[i] = 1;
    }
    // O que sobrou para trás sem par vira ar.
    for (const fila of larga.values()) for (const j of fila) if (corpo[j]) { corpo[j] = 0; if (!this.dono[j] && w.mat[j] === M.RAIZ) this.largar(w, j); }
    pl.cel = [];
    for (const i of novo) { marca[i] = 0; if (corpo[i] && !this.dono[i] && w.mat[i] === M.RAIZ) pl.cel.push(i); }
    pl.g = g;
  }
  // Troca o conteúdo de duas células (a raiz da plântula e o solo que ela empurra), com a água, o soluto,
  // o N e as marcas das cargas.
  trocar(w, i, j) {
    let t = w.mat[i]; w.mat[i] = w.mat[j]; w.mat[j] = t;
    if (w.mat[i] === M.AR || w.mat[j] === M.AR || w.mat[i] === M.AGUA || w.mat[j] === M.AGUA) w.poreVersion++;
    for (const L of [w.wat, w.cr, w.cg, w.cb, w.anchor, w.vx, w.vy, w.flags, w.sol, w.solk]) { t = L[i]; L[i] = L[j]; L[j] = t; }
    w.bio?.swap(i, j);
    const mk = w.cargas?.marca;
    if (mk) { t = mk[i]; mk[i] = mk[j]; mk[j] = t; }
    const W = w.width;
    w.touch(i % W, w.top + Math.floor(i / W)); w.touch(j % W, w.top + Math.floor(j / W));
  }
  // A célula da plântula que ela larga sem par vira ar; a água dela vai para os vizinhos que têm lugar
  // (o resto sai do livro, como no canal).
  largar(w, i) {
    const W = w.width;
    let agua = w.wat[i];
    for (let k = 0; k < 8 && agua; k += 2) {
      const j = i + N4[k] + N4[k + 1] * W, m = w.mat[j], cabe = CAP[m] - w.wat[j];
      if (cabe > 0 && m !== M.AR && m !== M.RAIZ) { const d = Math.min(cabe, agua); w.wat[j] += d; agua -= d; }
    }
    w.ledger.removida += agua;
    w.mat[i] = M.AR; w.wat[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, W, w.height, i);
    w.poreVersion++;
    w.touch(i % W, w.top + Math.floor(i / W));
  }

  // ---- Estados ----
  // Viva (e, no eixo, já germinada: antes disso não há ponta, exsudato nem zona de pelos).
  viva(id) { const r = this.ramos[id]; return r?.estado === VIVA && (!r.colo || r.L > r.colo.sTrans); }
  // Próximo ramo a morrer (ou o que está morrendo), para o painel.
  proximo(tick) {
    for (const a of this.agenda) if (a.ramo && a.ramo.estado !== CANAL) return { ramo: a.ramo, t: a.t, falta: a.t - tick };
    return null;
  }
  // A fina viva mais velha (de ao menos MORTE_IDADE dias e MORTE_MIN células) que a agenda ainda não tem.
  finaVelha() {
    let melhor = null;
    for (const r of this.ramos) {
      if (r.tipo !== FINA || r.estado !== VIVA || !r.novo || r.celulas.length < R.MORTE_MIN || this.agora - r.nasce < R.MORTE_IDADE * CLIMA.DIA) continue;
      if (this.agenda.some(a => a.ramo === r)) continue;
      if (!melhor || r.nasce < melhor.nasce) melhor = r;
    }
    return melhor;
  }
  // Dia da safra agora (com fração).
  dia() { return this.agora / CLIMA.DIA; }
  run(w) {
    this.agora = this.base + w.tick * this.acel;
    if (this.vivo && w.tick % R.RODA === 0) this.crescerTudo(w);
    if (this.vivo && w.tick % R.ENGROSSA === 0) { this.engrossar(w, this.ramos[0]); this.plantula(w); }
    if (this.vivo && w.tick % R.SECA_PASSO === 0) this.secar(w);
    if (w.tick % 3) return;
    for (const a of this.agenda) {
      if (w.tick < a.t) continue;
      if (!a.ramo) { a.ramo = this.finaVelha(); if (!a.ramo) { a.t += K.MORTE_PASSO; continue; } }
      if (a.ramo.estado === VIVA) this.morrer(w, a.ramo);
    }
    if (this.feridas.size) this.marcarFeridas(w);
    if (w.tick % CG.PODRE_PASSO === 0) {
      for (const i of this.feridas) if (this.fusarioPerto(w, i)) this.infectar(w, i);
      for (const r of this.ramos) if (r.podre && r.estado === VIVA) this.apodrecer(w, r);
    }
    for (const r of this.ramos) if (r.estado === MORRENDO) this.decompor(w, r);
  }
  // A ferida nova (o J2 se fixou) marca a lesão nas células do ramo em volta (a cor da célula tinge a pele).
  marcarFeridas(w) {
    const W = w.width, F2 = R.FERIDA_R, [lr, lg, lb] = R.LESAO;
    for (const i of this.feridas) {
      if (this.feridasVistas.has(i)) continue;
      this.feridasVistas.add(i);
      const d = this.dono[i], x = i % W, y = w.top + Math.floor(i / W);
      if (!d) continue;
      for (let dy = -F2; dy <= F2; dy++) for (let dx = -F2; dx <= F2; dx++) {
        if (dx * dx + dy * dy > F2 * F2 + 1 || !naJanela(w, x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy);
        if (w.mat[j] !== M.RAIZ || this.dono[j] !== d) continue;
        w.cr[j] = (w.cr[j] + 2 * lr) / 3 | 0; w.cg[j] = (w.cg[j] + 2 * lg) / 3 | 0; w.cb[j] = (w.cb[j] + 2 * lb) / 3 | 0;
        w.touch(x + dx, y + dy);
      }
    }
  }
  // Fusarium (ou o esporodóquio dele) a até 2 células da célula i.
  fusarioPerto(w, i) {
    const W = w.width, x = i % W, y = w.top + Math.floor(i / W);
    for (let k = 0; k < N8F.length; k += 2) {
      if (!w.inside(x + N8F[k], y + N8F[k + 1])) continue;
      const j = w.index(x + N8F[k], y + N8F[k + 1]);
      if (w.mat[j] === M.VIDA && (w.solk[j] === ESPECIE.FUSARIUM || w.solk[j] === ESPECIE.ESPORODOQUIO)) return true;
    }
    return false;
  }
  // O Fusarium entra pela ferida i: o ramo dela começa a apodrecer (uma vez).
  infectar(w, i) {
    if (w.mat[i] !== M.RAIZ || !this.dono[i]) return false;
    const r = this.ramos[this.dono[i] - 1];
    if (r.estado !== VIVA || r.podre) return false;
    r.podre = { fila: [i], visto: new Set([i]), n: 0, t0: w.tick };
    return true;
  }
  // A podridão avança pelas células do ramo (em largura, a partir da ferida): corre pela tira.
  apodrecer(w, r) {
    const p = r.podre, W = w.width, [cr, cg, cb] = CG.PODRE_COR;
    for (let q = 0; q < CG.PODRE_N && p.fila.length; q++) {
      const i = p.fila.shift();
      if (!this.minha(w, r, i)) continue;
      w.cr[i] = (w.cr[i] + 2 * cr) / 3 | 0; w.cg[i] = (w.cg[i] + 2 * cg) / 3 | 0; w.cb[i] = (w.cb[i] + 2 * cb) / 3 | 0;
      w.touch(i % W, w.top + Math.floor(i / W));
      p.n++;
      for (let k = 0; k < 8; k += 2) {
        const j = i + N4[k] + N4[k + 1] * W;
        if (j >= 0 && j < w.mat.length && !p.visto.has(j) && this.minha(w, r, j)) { p.visto.add(j); p.fila.push(j); }
      }
    }
    if (p.n * 100 >= r.celulas.length * CG.PODRE_FRACAO || !p.fila.length) { this.podres++; this.morrer(w, r); }
  }
  familia(r) { const f = [r]; for (const id of r.filhos) f.push(...this.familia(this.ramos[id])); return f; }
  morrer(w, r) {
    for (const m of this.familia(r)) {
      if (m.estado !== VIVA) continue;
      m.estado = MORRENDO; m.t0 = w.tick; m.pend = [];
      if (m.tParou < 0) m.tParou = this.agora;
      m.cor = new Uint8Array(m.celulas.length * 3);
      m.celulas.forEach((i, k) => { m.cor[k * 3] = w.cr[i]; m.cor[k * 3 + 1] = w.cg[i]; m.cor[k * 3 + 2] = w.cb[i]; });
    }
  }
  minha(w, r, i) { return w.mat[i] === M.RAIZ && this.dono[i] === r.id + 1; }
  decompor(w, r) {
    const idade = w.tick - r.t0, W = w.width;
    // Escurece (a cada 15 tiques, até ficar da cor da raiz morta).
    if (idade <= K.ESCURECE + 15 && idade % 15 === 0) {
      const f = Math.min(256, Math.floor(idade * 256 / K.ESCURECE));
      r.celulas.forEach((i, k) => {
        if (!this.minha(w, r, i)) return;
        w.cr[i] = (r.cor[k * 3] * (256 - f) + MORTA[0] * f) >> 8;
        w.cg[i] = (r.cor[k * 3 + 1] * (256 - f) + MORTA[1] * f) >> 8;
        w.cb[i] = (r.cor[k * 3 + 2] * (256 - f) + MORTA[2] * f) >> 8;
        w.touch(i % W, w.top + Math.floor(i / W));
      });
    }
    // Micélio branco: fios que andam pela raiz morta (a partir da metade do escurecimento).
    if (idade >= K.ESCURECE >> 1 && idade % K.MICELIO_PASSO < 3) this.micelio(w, r);
    if (idade >= K.DECOMPOE) this.abrir(w, r);
  }
  micelio(w, r) {
    const W = w.width, n = r.celulas.length;
    if (r.micelio * 4 >= n) return;
    while (r.fios.length < K.MICELIO_PONTAS) {
      const k = hash(w.seed, w.tick, r.id * 16 + r.fios.length, 410) % n, i = r.celulas[k];
      if (!this.minha(w, r, i)) { if (r.fios.length === 0 && (w.tick & 7) === 0) return; r.fios.push({ i: -1 }); continue; }
      r.fios.push({ i, dir: hash(w.seed, w.tick, i, 411) & 63, falhas: 0 });
      this.nasce(w, r, i);
    }
    for (const f of r.fios) {
      if (f.i < 0) continue;
      const x = f.i % W, y = Math.floor(f.i / W);
      f.dir = (f.dir + (hash(w.seed, w.tick, f.i, 412) % 5) - 2) & 63;
      let feito = false;
      for (const giro of [0, 6, -6, 12, -12]) {
        const d = (f.dir + giro) & 63, a = d * Math.PI / 32, j = (y + Math.round(Math.sin(a))) * W + x + Math.round(Math.cos(a));
        if (j !== f.i && this.minha(w, r, j)) { f.dir = d; f.i = j; this.nasce(w, r, j); feito = true; break; }
      }
      if (!feito && ++f.falhas > 2) f.i = -1;
    }
    r.fios = r.fios.filter(f => f.i >= 0);
  }
  nasce(w, r, i) {
    const W = w.width;
    // A água da célula fica com o fungo (entra no balanço como absorvida).
    w.ledger.absorvida += w.wat[i];
    w.mat[i] = M.VIDA; w.sol[i] = 251 + (r.id & 3); w.solk[i] = ESPECIE.MICELIO; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, W, w.height, i);
    r.micelio++;
    w.poreVersion++; w.touch(i % W, w.top + Math.floor(i / W));
  }
  // Canal: o miolo abre e a borda que encosta no solo vira película de matéria orgânica. A água do
  // miolo vai para a parede, até a capacidade dela; o resto a decomposição consome (removida).
  abrir(w, r) {
    const W = w.width, pelicula = [], miolo = [];
    for (const i of r.celulas) {
      if (!this.minha(w, r, i)) continue;
      let solo = false;
      for (let k = 0; k < 8; k += 2) {
        const j = i + N4[k] + N4[k + 1] * W, m = w.mat[j];
        if (m !== M.AR && m !== M.AGUA && m !== M.VIDA && m !== M.GAS && !(m === M.RAIZ && this.dono[j] === r.id + 1)) { solo = true; break; }
      }
      (solo ? pelicula : miolo).push(i);
    }
    for (const i of pelicula) {
      const c = detrito(w.cr[i], w.cg[i], w.cb[i]);
      w.mat[i] = M.ORGANICA; w.cr[i] = c[0]; w.cg[i] = c[1]; w.cb[i] = c[2]; this.dono[i] = 0;
    }
    for (const i of miolo) {
      let agua = w.wat[i];
      for (let k = 0; k < 8 && agua; k += 2) {
        const j = i + N4[k] + N4[k + 1] * W, m = w.mat[j], cabe = CAP[m] - w.wat[j];
        if (cabe > 0 && m !== M.AR) { const d = Math.min(cabe, agua); w.wat[j] += d; agua -= d; }
      }
      w.ledger.removida += agua;
      w.mat[i] = M.AR; w.wat[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; this.dono[i] = 0;
      w.touch(i % W, w.top + Math.floor(i / W));
    }
    for (const i of miolo) recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, W, w.height, i);
    w.poreVersion++;
    for (const i of r.pontes) if (this.dono[i] === r.id + 1) { this.ponte[i] = 0; this.dono[i] = 0; }
    r.pontes = [];
    r.estado = CANAL; this.canais++;
    for (const i of [...this.feridas]) if (w.mat[i] !== M.RAIZ) this.feridas.delete(i);
  }

  // ---- Seca: a raiz encolhe e abre uma fresta de ar em volta; com água, volta ----
  // A umidade relativa (/256) do solo em volta do ramo (amostras dos dois lados, a 3 células da borda).
  umidade(w, r) {
    const n = r.px.length, passo = Math.max(4, Math.floor(n / 12)), ini = r.colo ? r.colo.sPrinc : 0;
    let soma = 0, q = 0;
    for (let k = ini + 2; k < n - 1; k += passo) {
      const a = Math.atan2(r.py[k + 1] - r.py[k - 1], r.px[k + 1] - r.px[k - 1]), nx = -Math.sin(a), ny = Math.cos(a), d = r.forma.meia + 3;
      for (const l of [-1, 1]) {
        const x = Math.floor(r.px[k] + l * nx * d), y = Math.floor(r.py[k] + l * ny * d);
        if (!naJanela(w, x, y)) continue;
        const i = w.index(x, y), m = w.mat[i];
        if (m === M.AGUA) { soma += 256; q++; } else if (CAP[m] && m !== M.RAIZ) { soma += Math.min(256, (w.wat[i] * 256 / CAP[m]) | 0); q++; }
      }
    }
    return q ? soma / q : -1;
  }
  secar(w) {
    for (const r of this.ramos) {
      if (!r.novo || r.estado !== VIVA || r.L < 8) continue;
      const u = this.umidade(w, r);
      if (u < 0) continue;
      if (!r.seco && u < R.ENCOLHE) this.encolher(w, r);
      else if (r.seco && u > R.INCHA) this.inchar(w, r);
      else if (!r.seco && r.fresta) this.inchar(w, r);
    }
  }
  encolher(w, r) {
    r.seco = true; r.fresta = [];
    const k = Math.max(1, Math.round(r.forma.meia * R.FRESTA)), id1 = r.id + 1, ini = r.colo ? r.colo.sPrinc : 0;
    const presas = new Set(w.cargas?.nodulos?.map(n => n.i) ?? []);
    for (const i of r.celulas) {
      if (w.mat[i] !== M.RAIZ || this.dono[i] !== id1 || presas.has(i) || this.feridas.has(i)) continue;
      const s = this.bS[i], v = this.bV[i];
      if (s < ini || Math.abs(v) <= meiaEm(r, s, v) - k) continue;
      w.ledger.bebida += w.wat[i];
      w.mat[i] = M.AR; w.wat[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
      w.poreVersion++; w.touch(i % w.width, w.top + Math.floor(i / w.width));
      r.fresta.push(i);
    }
  }
  inchar(w, r) {
    r.seco = false;
    const id1 = r.id + 1;
    // Um bicho na fresta: aquela célula espera a próxima vez.
    const resto = (r.fresta ?? []).filter(i => this.dono[i] === id1 && (w.mat[i] === M.AR || w.mat[i] === M.AGUA) && this.ocupar(w, r, i, false) === ESPERA);
    r.fresta = resto.length ? resto : null;
  }

  // ---- A minhoca: quebra as finas, não empurra as grossas ----
  // A célula de raiz i pode ser comida pela minhoca? A fina viva quebra ali (a parte de fora vira um
  // pedaço morto, que decompõe); a grossa segura (falso); a raiz antiga e a morta são comidas.
  quebrar(w, i) {
    const d = this.dono[i];
    if (!d && this.corpo?.[i] && w.mat[i] === M.RAIZ) return false;
    if (!d || w.mat[i] !== M.RAIZ) return true;
    const r = this.ramos[d - 1];
    if (!r.novo || r.estado !== VIVA) return true;
    if (r.tipo !== FINA) return false;
    const s = this.bS[i];
    if (s >= r.L - 1) return true;
    const frag = this.novoRamo(FINA, -1, 0, r.px[s], r.py[s], r.ang, w);
    Object.assign(frag, { forma: SEM_BASE[FINA], espelho: r.espelho, px: r.px.slice(s), py: r.py.slice(s), T: r.T.slice(s),
      eixo: r.eixo.slice(2 * s), saiu: r.saiu, parou: true, nasce: r.nasce, tParou: this.agora });
    frag.L = frag.px.length - 1;
    const resto = [];
    for (const j of r.celulas) {
      if (this.dono[j] === d && this.bS[j] > s) { this.dono[j] = frag.id + 1; this.bS[j] -= s; frag.celulas.push(j); }
      else resto.push(j);
    }
    const pontes = [];
    for (const j of r.pontes) {
      if (this.dono[j] === d && this.bS[j] > s) { this.dono[j] = frag.id + 1; this.bS[j] -= s; frag.pontes.push(j); }
      else pontes.push(j);
    }
    for (const j of r.pend) if (this.dono[j] === d && this.bS[j] > s) this.dono[j] = 0;
    r.celulas = resto; r.pontes = pontes; r.pend = [];
    r.px.length = r.py.length = r.T.length = s + 1; r.eixo.length = 2 * (s + 1);
    r.L = s; r.quebrada = true; r.parou = true; r.tParou = this.agora;
    this.quebradas = (this.quebradas ?? 0) + 1;
    this.morrer(w, frag);
    return true;
  }
}
