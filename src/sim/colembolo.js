import { M, P, CAP, HARD, SOL, COLEMBOLO as K, CARGAS as CG, SUPERFICIE, FEZES as KF, LAGO_VIVO } from './params.js';
import { hash } from './rng.js';
import { KIND, CARGA } from './particles.js';
import { FX } from './desenho.js';
import { recolorir, corEspecie, NOME_ESPECIE, ESPECIE as E } from './recife.js';
import { especieCarga, substrato } from './cargas.js';
import { FOGO } from './fogo.js';
import { atras } from './fezes.js';

// J1 — o colêmbolo jogável (docs/colembolo-j1.md; base em docs/cargas-e-reacoes.md, seções 2, 4 e
// 5.5). É um agente, como a minhoca e os nematoides: não ocupa células. O casco é um disco de raio
// K.RAIO em volta do centro e nunca termina um tique em célula sólida (ar, água e gás não são
// sólidos para ele). Tudo em inteiros: posição e velocidade em 1/256 de célula, ângulo em 1/1024 de
// volta. As entradas do jogador chegam como ações da simulação (ferramenta 'COL'), registradas por
// tique: o mesmo estado e as mesmas entradas dão o mesmo resultado.
//
// Modos: CHAO (andando no chão), PAREDE (agarrado a uma parede áspera; lado = de que lado ela está),
// AR (no salto ou caindo; o corpo gira), AGUA (boiando ou, submerso, subindo pelo plastrão), MORTO e
// TETO (de cabeça para baixo num teto áspero, de qualquer comprimento; lado = o da parede de onde veio,
// ou da última em que encostou).
// Órgãos: colóforo (água, ou uma carga biológica: a colônia que ele aspirou) e plastrão (ar
// comprimido, ou o gás de um bolsão: metano, fosfina ou CO₂), cada um com conteúdo e doses. A
// fúrcula é a mola do salto.
// J2 (Parte B): a carga biológica sai como partículas de colônia (jato, descarga, esvaziar), é
// esfregada célula a célula na superfície encostada ou fica parada como gota-mina; as colônias que
// assentam agem por um tempo (cargas.js). Um tipo por vez em cada órgão: esvaziar para trocar.

export const CHAO = 0, PAREDE = 1, AR = 2, AGUA = 3, MORTO = 4, TETO = 5;
export const NOME_MODO = ['chão', 'parede', 'ar', 'água', 'morto', 'teto'];
export const COLOFORO = 1, PLASTRAO = 2;
// E1 (Parte B): a vibração que ele faz no tique (o ácaro sente; ACARO.VIBRA dá o alcance de cada uma).
export const VIBRA_PASSO = 1, VIBRA_SALTO = 2, VIBRA_POUSO = 3, VIBRA_TIRO = 4;
// Conteúdo dos órgãos.
// Fase da água: C_ACIDO, o colóforo cheio de ácido do lago de ácido (água com soluto ácido, na força
// média do que entrou).
export const VAZIO = 0, C_AGUA = 1, C_AR = 2, C_VIDA = 3, C_METANO = 4, C_FOSFINA = 5, C_CO2 = 6, C_ACIDO = 7;
export const NOME_CARGA = ['vazio', 'água', 'ar', 'colônia', 'metano', 'fosfina', 'CO₂', 'ácido'];
// Gás de uma célula de gás (solk) → conteúdo do plastrão (0: não se guarda).
const GAS_DE = { 0: C_METANO, [SOL.FOSFINA]: C_FOSFINA, [SOL.CO2]: C_CO2 };
// Nome da carga do órgão (para o painel).
export const nomeCarga = (col, o) => {
  if (o === COLOFORO) return col.coloforo.carga === C_VIDA ? NOME_ESPECIE[col.coloforo.especie].replace(/ \(.*\)$/, '')
    : col.coloforo.carga === C_ACIDO ? (col.coloforo.forca >= P.ACID_COST_CA ? 'ácido forte' : 'ácido fraco') : NOME_CARGA[col.coloforo.carga];
  return NOME_CARGA[col.plastrao.carga];
};
export const VOLTA = 1024;
const ONE = 256, HALF = 128;
const KC = LAGO_VIVO.CACADOR, KD = LAGO_VIVO.DEFESA;
const R = K.RAIO;
// Casco: disco de raio R (pares dx, dy).
const DISCO = [];
for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R + R) DISCO.push(dx, dy);
export const CASCO = Object.freeze(DISCO.slice());
// Células do casco na coluna mais de fora (as que encostam numa parede reta).
let CORDA = 0;
for (let k = 0; k < DISCO.length; k += 2) if (DISCO[k] === R) CORDA++;
// Em volta do casco, até 2 células (para aspirar, beber e sentir ácido e umidade).
const ANEL = [];
for (let dy = -R - 2; dy <= R + 2; dy++) for (let dx = -R - 2; dx <= R + 2; dx++) {
  const d2 = dx * dx + dy * dy;
  if (d2 > R * R + R && d2 <= (R + 2) * (R + 2) + R) ANEL.push(dx, dy);
}
// Alcance do colóforo para aspirar colônia: o casco e até ASPIRA_R células em volta, do centro para
// fora (na mesma distância, de baixo para cima e da esquerda para a direita).
const ALCANCE = [];
{
  const A = R + K.ASPIRA_R, o = [];
  for (let dy = -A; dy <= A; dy++) for (let dx = -A; dx <= A; dx++) if (dx * dx + dy * dy <= A * A + A) o.push([dx, dy]);
  o.sort((a, b) => (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]) || b[1] - a[1] || a[0] - b[0]);
  for (const [dx, dy] of o) ALCANCE.push(dx, dy);
}
// Fase da água: alcance do colóforo na margem do ácido (o casco e até ACIDO_R células em volta).
const ALCANCE_ACIDO = [];
{
  const A = R + K.ACIDO_R;
  for (let dy = -A; dy <= A; dy++) for (let dx = -A; dx <= A; dx++) if (dx * dx + dy * dy <= A * A + A) ALCANCE_ACIDO.push(dx, dy);
}
// E1, B2: alcance da boca (o casco e até BOCA_R células em volta), na mesma ordem.
const BOCA = [];
for (let k = 0; k < ALCANCE.length; k += 2) {
  const A = R + K.BOCA_R, dx = ALCANCE[k], dy = ALCANCE[k + 1];
  if (dx * dx + dy * dy <= A * A + A) BOCA.push(dx, dy);
}
// A peça de outra cor de uma colônia (pé, tronco, chapéu, ponta, eixo, parede) conta como a colônia dela.
const DONA = new Uint8Array(64);
for (let e = 0; e < 64; e++) DONA[e] = e;
for (const [p, d] of [[E.ESPORODOQUIO, E.FUSARIUM], [E.SINEMIO_TRONCO, E.SINEMIO], [E.STEMONITIS_PE, E.STEMONITIS], [E.CLADONIA_PONTA, E.CLADONIA],
  [E.ASPERGILLUS_PE, E.ASPERGILLUS], [E.PILOBOLUS_CHAPEU, E.PILOBOLUS], [E.ESPORANGIO_PE, E.ESPORANGIO], [E.CAPSULA, E.MUSGO],
  [E.TRICHO_EIXO, E.TRICHODERMA], [E.LEVEDURA_PAREDE, E.LEVEDURA]]) DONA[p] = d;
export const dona = e => DONA[e];
// O que estava no intestino antes da primeira refeição (hifas e detrito) e quantas porções de cor ele guarda.
export const COMIDA_INICIO = Object.freeze([118, 88, 62]);
const BOLOS = 10;
// Passo no teto (sobTeto): segue o teto, chega à ponta (o teto acaba) ou à parede (à frente).
const SEGUE = 0, PONTA = 1, NA_PAREDE = 2;
// Partícula que ele empurra: as células sólidas soltas (sem âncora) dela, menos as que não são grão.
const NAO_GRAO = new Uint8Array(32);
NAO_GRAO[M.RAIZ] = NAO_GRAO[M.CORPO] = NAO_GRAO[M.MUCILAGEM] = NAO_GRAO[M.VIDA] = 1;
const VIZ4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const sign = v => (v > 0) - (v < 0);
const isqrt = n => Math.floor(Math.sqrt(n));
// Velocidade (vx, vy) limitada à norma v.
function limitar(vx, vy, v) {
  const n2 = vx * vx + vy * vy;
  if (n2 <= v * v) return [vx | 0, vy | 0];
  const n = isqrt(n2);
  return [Math.trunc(vx * v / n), Math.trunc(vy * v / n)];
}

export class Colembolo {
  // op: {x, y} (célula do centro; sem isso, na superfície perto de um bioporo) e {abrigos}.
  constructor(w, op = {}) {
    this.abrigos = op.abrigos ?? w.g4?.abrigos ?? [];
    this.fila = [];
    this.explosoes = [];
    this.entrada = { mx: 0, my: 0, aspira: false, esfrega: false, limpa: false };
    this.x = this.y = 0; this.vx = this.vy = 0;
    this.modo = CHAO; this.lado = 1; this.face = 1; this.vert = -1;
    this.ang = 0; this.giro = 0; this.espelho = false;
    this.passo = 0; this.deriva = 0; this.odo = 0; this.nado = 0; this.remo = 0;
    this.furcula = 0; this.sacode = 0; this.submerso = false; this.descarga = false; this.subiu = false; this.contorno = null; this.chegouTeto = null;
    this.hid = K.VIDA_MAX; this.integ = K.VIDA_MAX;
    this.morto = 0; this.causa = '';
    this.coloforo = { carga: VAZIO, agua: 0, especie: 0, sol: 0, celulas: 0, forca: 0 };
    this.plastrao = { carga: C_AR, ar: K.AR_DOSE * K.AR_DOSES, gas: 0 };
    this.jato = null; this.esfrego = null;
    this.mortes = 0; this.saltos = 0;
    // E1 (Parte B): vibração do tique (VIBRA_*), preso pelo ácaro (tiques), ferido (tiques, para o
    // desenho), intestino (1/1024 de pelota) e as fezes (fezes.js; ligadas pela simulação).
    this.vibra = 0; this.preso = 0; this.ferido = 0; this.intestino = 0; this.ultimaFezes = 0; this.fezes = null;
    // Lago vivo: quantos caçadores estão grudados nele (cacador.js escreve a cada tique; o peso).
    // Defesa: limpando (tiques até a próxima perninha), quantos a derrubar (cacador.js consome), a
    // pele da muda ({x, y, t, serial, face}; fica PELE tiques) e a espera até poder mudar de novo.
    this.peso = 0; this.limpo = 0; this.derrubar = 0; this.pele = null; this.mudas = 0; this.mudaEspera = 0;
    // B2: energia (o que está no intestino) e o bolo alimentar (do mais antigo ao mais novo:
    // [r, g, b, quanto], somando a energia); tiques até a próxima mordida; se a boca come agora
    // (o rótulo "Comer" do botão); células comidas; os pontinhos de colônia grudados no corpo
    // ({e, sol, cor, id}); e o recife (para o pontinho que cai começar colônia; ligado pela simulação).
    // op.energia: a energia do começo (bancada).
    this.energia = op.energia ?? K.ENERGIA_INICIO; this.bolo = this.energia ? [[...COMIDA_INICIO, this.energia]] : [];
    this.dente = 0; this.come = false; this.comidas = 0;
    this.pontos = []; this.pontosSerial = 0; this.recife = null;
    const p = op.x !== undefined ? [op.x, op.y] : this.inicio(w);
    this.colocar(w, p[0], p[1]);
  }

  // ---------- Geometria ----------
  bloq(w, x, y) {
    if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) return true;
    const i = w.index(x, y);
    return SUPERFICIE[w.mat[i]] !== 0 && !this.caindo(w, i);
  }
  // Grão em queda (não é chão): solto, de material que cai, e sem apoio embaixo. Desce a coluna de
  // grãos soltos até QUEDA_SONDA células: chegou a poro, gás, mucilagem ou água (onde o grão afunda),
  // está caindo; chegou a algo firme, está apoiado. O agregado solto cai quando a falta de apoio
  // (bits altos de `flags`) chega ao vão. O grão que pousou numa colônia do recife também não é chão:
  // a vegetação o segura, mas o colêmbolo passa por ela (senão o grão vira um calombo solto no ar,
  // que trava a entrada dos nichos com colônia).
  caindo(w, i) {
    if (w.anchor[i]) return false;
    const W = w.width, fim = w.mat.length;
    for (let n = 0; n <= K.QUEDA_SONDA; n++, i += W) {
      if (i >= fim) return false;
      const m = w.mat[i];
      if (n) {
        if (m === M.AR || m === M.GAS || m === M.MUCILAGEM || m === M.VIDA) return true;
        if (m === M.AGUA) return w.mat[i - W] !== M.ORGANICA;
        if (w.anchor[i]) return false;
      }
      if (m === M.AGREGADO) { if ((w.flags[i] >> 2) >= w.span) return true; if (n) return false; continue; }
      if (m === M.AREIA || m === M.ORGANICA || (m === M.ARGILA && w.wat[i] >= P.MUD_WATER) || (m === M.GESSO && w.sol[i])) continue;
      return false;
    }
    return false;
  }
  ocupa(w, cx, cy) {
    for (let k = 0; k < DISCO.length; k += 2) if (this.bloq(w, cx + DISCO[k], cy + DISCO[k + 1])) return true;
    return false;
  }
  // Classe da superfície que o casco toca ao andar uma célula em (dx, dy): a mais comum entre as
  // células sólidas que o casco deslocado alcança (1 áspera, 2 lisa ou solta, 3 escorrega).
  classe(w, cx, cy, dx, dy) {
    const n = [0, 0, 0, 0];
    for (let k = 0; k < DISCO.length; k += 2) {
      const x = cx + dx + DISCO[k], y = cy + dy + DISCO[k + 1];
      if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) { n[2]++; continue; }
      const i = w.index(x, y), m = w.mat[i];
      let c = SUPERFICIE[m];
      if (!c) continue;
      if (m === M.ARGILA && w.wat[i] >= P.MUD_WATER) c = 3;
      n[c]++;
    }
    if (n[3] && n[3] >= n[1] && n[3] >= n[2]) return 3;
    if (n[1] && n[1] >= n[2]) return 1;
    return n[2] ? 2 : 0;
  }
  aguaEm(w, x, y) {
    return x >= 0 && x < w.width && y >= w.top && y < w.top + w.height && w.mat[w.index(x, y)] === M.AGUA;
  }
  // Células d'água dentro do casco.
  aguaNoCasco(w, cx, cy) {
    let n = 0;
    for (let k = 0; k < DISCO.length; k += 2) n += this.aguaEm(w, cx + DISCO[k], cy + DISCO[k + 1]);
    return n;
  }
  // Água logo abaixo do casco (até 2 linhas): ele boia nela.
  aguaAbaixo(w, cx, cy) {
    for (let dy = R + 1; dy <= R + 2; dy++) for (let dx = -2; dx <= 2; dx++) if (this.aguaEm(w, cx + dx, cy + dy)) return true;
    return false;
  }
  // Apoio embaixo: 1 = sólido, 2 = água, 0 = nada.
  apoio(w, cx, cy) {
    if (this.ocupa(w, cx, cy + 1)) return 1;
    return this.aguaNoCasco(w, cx, cy) || this.aguaAbaixo(w, cx, cy) ? 2 : 0;
  }
  // Água encostada no casco (filme d'água na parede ou no chão).
  molhado(w, cx, cy) {
    for (let k = 0; k < ANEL.length; k += 2) if (this.aguaEm(w, cx + ANEL[k], cy + ANEL[k + 1])) return true;
    return this.aguaNoCasco(w, cx, cy) > 0;
  }

  // ---------- Posição ----------
  get cx() { return this.x >> 8; }
  get cy() { return this.y >> 8; }
  ir(x, y, anda = true) {
    this.x = x * ONE + HALF; this.y = y * ONE + HALF;
    if (anda) { this.odo += ONE; if (this.vibra < VIBRA_PASSO) this.vibra = VIBRA_PASSO; }
    return true;
  }
  colocar(w, x, y) {
    this.ir(x, y, false);
    this.vx = this.vy = 0; this.passo = 0; this.giro = 0;
    const a = this.apoio(w, x, y);
    this.modo = a === 1 ? CHAO : a === 2 ? AGUA : AR;
  }
  // Primeira posição livre e apoiada descendo a coluna x a partir de y0.
  pousar(w, x, y0, ate = w.top + w.height - R - 2) {
    for (let y = y0; y < ate; y++) if (!this.ocupa(w, x, y) && this.ocupa(w, x, y + 1)) return [x, y];
    return null;
  }
  // Início: na superfície, ao lado da boca de um bioporo (galeria anécica que não é a da minhoca viva).
  inicio(w) {
    const g = w.g4, sup = g?.faixas?.superficie;
    if (!g || !sup) return [w.width >> 1, w.top + (w.height >> 1)];
    const bocas = (g.bocas ?? []).filter(b => !b.viva);
    const b = bocas[0] ?? g.bocas?.[0];
    const cand = b ? [b.x + b.r + 36, b.x - b.r - 36, b.x + b.r + 80] : [w.width >> 1];
    for (const x0 of cand) {
      const x = Math.max(R + 2, Math.min(w.width - R - 3, x0));
      const p = this.pousar(w, x, Math.max(w.top + R + 1, sup[x] - 80), sup[x] + 40);
      if (p) return p;
    }
    return [w.width >> 1, Math.max(w.top + R + 1, (sup[w.width >> 1] ?? 40) - 20)];
  }
  // Renasce no abrigo mais perto de onde morreu (as abrigos vêm da validação do gerador).
  renascer(w) {
    const cx = this.cx, cy = this.cy;
    const lista = this.abrigos.slice().sort((a, b) => ((a.x + (a.w >> 1) - cx) ** 2 + (a.y + (a.h >> 1) - cy) ** 2) - ((b.x + (b.w >> 1) - cx) ** 2 + (b.y + (b.h >> 1) - cy) ** 2));
    let p = null;
    for (const a of lista) {
      for (const dx of [0, -6, 6, -12, 12]) {
        p = this.pousar(w, a.x + (a.w >> 1) + dx, a.y + R, a.y + a.h + 6);
        if (p) break;
      }
      if (p) break;
    }
    p ??= this.inicio(w);
    this.reviver(w);
    this.colocar(w, p[0], p[1]);
  }
  // Volta inteiro, com o colóforo vazio e o plastrão cheio de ar (renascer e o "ir" com ele morto).
  reviver(w) {
    this.hid = this.integ = K.VIDA_MAX;
    this.coloforo.carga = VAZIO; this.coloforo.celulas = 0;
    if (this.coloforo.agua) { w.ledger.coloforo -= this.coloforo.agua; w.ledger.absorvida += this.coloforo.agua; this.coloforo.agua = 0; }
    this.plastrao.carga = C_AR; this.plastrao.ar = K.AR_DOSE * K.AR_DOSES; this.plastrao.gas = 0;
    this.jato = null; this.esfrego = null; this.descarga = false; this.morto = 0; this.causa = '';
    this.preso = 0; this.ferido = 0;
    this.energia = K.ENERGIA_INICIO; this.bolo = [[...COMIDA_INICIO, K.ENERGIA_INICIO]]; this.dente = 0; this.come = false;
    this.entrada = { mx: 0, my: 0, aspira: false, esfrega: false };
  }

  // ---------- Depuração: "ir" do painel do mapa e kit de teste ----------
  // Cabe ali e fica de pé: o casco livre, chão firme logo embaixo (grão em queda não conta) e nenhuma
  // célula d'água na metade de cima do casco (água rasa nos pés pode; água funda, não).
  dePe(w, x, y) {
    if (this.bloq(w, x, y) || this.ocupa(w, x, y) || !this.ocupa(w, x, y + 1)) return false;
    for (let k = 0; k < DISCO.length; k += 2) if (DISCO[k + 1] < 0 && this.aguaEm(w, x + DISCO[k], y + DISCO[k + 1])) return false;
    return true;
  }
  // A posição a até `raio` de (tx, ty) (em cada eixo) mais perto dele em linha reta que passa em
  // `pode(x, y)`; na mesma distância, a de baixo e depois a da esquerda. Anel por anel; null se não há.
  maisPerto(tx, ty, raio, pode) {
    let best = null, bd = Infinity;
    for (let d = 0; d <= raio && d * d <= bd; d++) {
      for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx += Math.abs(dy) === d ? 1 : 2 * d || 1) {
        const d2 = dx * dx + dy * dy;
        if (d2 > bd || (d2 === bd && (dy < best[1] - ty || (dy === best[1] - ty && dx >= best[0] - tx)))) continue;
        if (pode(tx + dx, ty + dy)) { best = [tx + dx, ty + dy]; bd = d2; }
      }
    }
    return best;
  }
  // Lugar para o "ir" até (tx, ty): o mais perto do alvo pelos poros. Parte da posição livre (o casco
  // cabe) mais perto do alvo e procura em largura, pelas posições livres, até K.IR_R do alvo em cada
  // eixo, a primeira em que ele fica de pé. Se o poro do alvo não tem onde pisar (ou é pequeno demais
  // para ele, como o das pontas de raiz no solo compacto), a posição de pé mais perto em linha reta,
  // até K.IR_LONGE. null se não há nenhuma.
  lugar(w, tx, ty) {
    const A = K.IR_R, L = 2 * A + 1;
    tx = Math.max(0, Math.min(w.width - 1, tx | 0)); ty = Math.max(w.top, Math.min(w.top + w.height - 1, ty | 0));
    const s = this.maisPerto(tx, ty, A, (x, y) => !this.bloq(w, x, y) && !this.ocupa(w, x, y));
    const visto = new Uint8Array(L * L), fila = new Int32Array(L * L);
    let a = 0, b = 0;
    if (s) { const j = (s[1] - ty + A) * L + s[0] - tx + A; visto[j] = 1; fila[b++] = j; }
    while (a < b) {
      const j = fila[a++], qx = j % L, qy = (j - qx) / L, x = tx + qx - A, y = ty + qy - A;
      if (this.dePe(w, x, y)) return [x, y];
      for (const [dx, dy] of VIZ4) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= L || ny >= L) continue;
        const n = ny * L + nx;
        if (visto[n]) continue;
        visto[n] = 1;
        if (!this.ocupa(w, tx + nx - A, ty + ny - A)) fila[b++] = n;
      }
    }
    return this.maisPerto(tx, ty, K.IR_LONGE, (x, y) => this.dePe(w, x, y));
  }
  // "ir" (ação COL tipo IR): leva o colêmbolo ao lugar livre mais perto de (x, y), parado no chão e
  // virado para o alvo; morto, ele volta inteiro lá. Sem lugar, fica onde está. irResultado: para o painel.
  irPara(w, tx, ty) {
    const p = this.lugar(w, tx, ty);
    this.irResultado = { tique: w.tick, x: tx, y: ty, ok: !!p, px: p?.[0] ?? this.cx, py: p?.[1] ?? this.cy };
    if (!p) return false;
    if (this.modo === MORTO) this.reviver(w);
    this.jato = null; this.esfrego = null; this.descarga = false; this.contorno = null; this.chegouTeto = null;
    this.fila.length = 0; this.explosoes.length = 0; this.deriva = 0;
    this.colocar(w, p[0], p[1]);
    if (tx !== p[0]) this.face = tx > p[0] ? 1 : -1;
    this.orientar();
    return true;
  }
  // Kit de teste (ação COL tipo KIT): enche o órgão na hora. Colóforo: água (carga C_AGUA) ou uma
  // colônia que ele carrega (C_VIDA e a espécie); plastrão: ar (C_AR) ou um gás (C_METANO, C_FOSFINA,
  // C_CO2). O que o órgão tinha de outro tipo some. Água e gás que entram do nada (e os que somem)
  // vão para os livros, como nos pincéis: água em adicionada (removida, o que some); gás em criado
  // (descontado o que some). As células de colônia não têm livro. Morto, nada.
  kit(w, orgao, carga, especie) {
    if (this.modo === MORTO) return false;
    if (orgao === COLOFORO) {
      const c = this.coloforo;
      if (carga === C_VIDA ? !especie || especieCarga(especie) !== especie : carga !== C_AGUA) return false;
      this.jato = null; this.esfrego = null;
      if (carga === C_AGUA) {
        const a = K.DOSE * K.DOSES * P.W_AGUA - c.agua;
        c.celulas = 0; c.agua += a; c.carga = C_AGUA;
        w.ledger.coloforo += a; w.ledger.adicionada += a;
        return true;
      }
      if (c.agua) { w.ledger.coloforo -= c.agua; w.ledger.removida += c.agua; c.agua = 0; }
      if (c.carga !== C_VIDA || c.especie !== especie) { c.especie = especie; c.sol = K.KIT_SOL; }
      c.carga = C_VIDA; c.celulas = K.DOSE_CEL * K.DOSES;
      return true;
    }
    if (orgao !== PLASTRAO || (carga !== C_AR && carga !== C_METANO && carga !== C_FOSFINA && carga !== C_CO2)) return false;
    const p = this.plastrao, g = w.gasLedger;
    if (p.carga !== carga && p.gas) { g.plastrao = (g.plastrao || 0) - p.gas; g.criado -= p.gas; p.gas = 0; }
    p.carga = carga;
    if (carga === C_AR) { p.ar = K.AR_DOSE * K.AR_DOSES; p.gas = 0; return true; }
    const n = K.GAS_DOSE * K.GAS_DOSES - p.gas;
    p.ar = 0; p.gas += n; g.plastrao = (g.plastrao || 0) + n; g.criado += n;
    return true;
  }

  // ---------- Entradas (ações 'COL') ----------
  // ENTRADA: o que está apertado (mx, my: -1, 0 ou 1; aspira; esfrega). SALTO: vx, vy (1/256 por
  // tique) e descarga. DISPARO: orgao (1 colóforo, 2 plastrão), vx, vy. ESVAZIA: orgao. MINA: deixa
  // uma dose da carga biológica parada aos pés. Depuração, na hora (mesmo fora da região ativa ou
  // morto): IR, x e y do alvo; KIT, orgao, carga e especie.
  comando(a, w) {
    if (a.tipo === 'ENTRADA') this.entrada = { mx: sign(a.mx | 0), my: sign(a.my | 0), aspira: !!a.aspira, esfrega: !!a.esfrega, limpa: !!a.limpa };
    else if (a.tipo === 'IR') { if (w) this.irPara(w, a.x | 0, a.y | 0); }
    else if (a.tipo === 'KIT') { if (w) this.kit(w, a.orgao | 0, a.carga | 0, a.especie | 0); }
    else this.fila.push({ ...a });
  }
  executar(w, a) {
    if (a.tipo === 'SALTO') this.saltar(w, a.vx | 0, a.vy | 0, !!a.descarga);
    else if (a.tipo === 'DISPARO') this.disparar(w, a.orgao | 0, a.vx | 0, a.vy | 0);
    else if (a.tipo === 'ESVAZIA') this.esvaziar(w, a.orgao | 0);
    else if (a.tipo === 'MINA') this.mina(w);
    else if (a.tipo === 'MUDA') this.muda(w);
  }
  // Defesa: a muda de emergência. Solta a pele (os grudados vão com ela: cacador.js), esvazia o ar do
  // plastrão e só deixa mudar de novo depois de MUDA_ESPERA tiques.
  muda(w) {
    if (this.modo === MORTO || this.mudaEspera > 0) return;
    this.pele = { x: this.x, y: this.y, t: KD.PELE, serial: ++this.mudas, face: this.face };
    if (this.plastrao.carga === C_AR) this.plastrao.ar = 0;
    this.mudaEspera = KD.MUDA_ESPERA;
  }
  // Defesa: limpar (segurado, fora d'água): a perninha derruba um grudado a cada LIMPA tiques.
  limpar(w) {
    if (!this.entrada.limpa || !this.peso || this.modo === AGUA || this.aguaNoCasco(w, this.cx, this.cy)) { this.limpo = 0; return; }
    if (++this.limpo >= KD.LIMPA) { this.limpo = 0; this.derrubar++; }
  }
  // Explosão (avisada pelas partículas, no mesmo tique).
  explosao(x, y, energia, raio) { if (this.modo !== MORTO) this.explosoes.push(x, y, energia, raio); }
  // E1 (Parte B): o ácaro morde (o bote e cada mordida enquanto ele está preso).
  mordida(w, dano) {
    if (this.modo === MORTO) return;
    this.integ -= dano; this.causa = 'ácaro'; this.ferido = K.PISCA;
  }
  // Lago vivo: o caçador grudado suga a vida devagar (sem piscar: é pouco por tique).
  sugar(w, dano) {
    if (this.modo === MORTO) return;
    this.integ -= dano; this.causa = 'caçador';
  }

  // ---------- Tique ----------
  run(w) {
    const cx = this.cx, cy = this.cy;
    this.vibra = 0;
    if (this.ferido > 0) this.ferido--;
    if (this.mudaEspera > 0) this.mudaEspera--;
    if (this.pele && --this.pele.t <= 0) this.pele = null;
    // Fora da região ativa, fica parado, como o resto do mundo.
    if (!w.inside(cx, cy)) { this.explosoes.length = 0; return; }
    if (this.modo === MORTO) {
      this.fila.length = 0; this.explosoes.length = 0; this.preso = 0;
      if (--this.morto <= 0) this.renascer(w);
      return;
    }
    const integ0 = this.integ, odo0 = this.odo;
    for (const a of this.fila) this.executar(w, a);
    this.fila.length = 0;
    this.ambiente(w);
    // Preso pelo ácaro: não anda nem escala (saltar solta).
    const entrada = this.entrada;
    if (this.preso > 0) { this.preso--; if (this.modo !== AR) this.entrada = { ...entrada, mx: 0, my: 0 }; }
    // O contorno do beiral (ver pendurar) acaba quando ele cai, boia ou morre.
    if (this.modo !== PAREDE && this.modo !== TETO && this.modo !== CHAO) this.contorno = null;
    if (this.modo !== MORTO) {
      if (this.modo === CHAO) this.andar(w);
      else if (this.modo === PAREDE) this.escalar(w);
      else if (this.modo === TETO) this.pendurar(w);
      else if (this.modo === AR) this.voar(w);
      else if (this.modo === AGUA) this.boiar(w);
      this.desencaixar(w);
    }
    this.entrada = entrada;
    if (this.modo !== MORTO) {
      this.limpar(w);
      this.jatoPasso(w);
      this.orgaos(w);
      this.hidratar(w);
      this.nutrir(w);
      this.grudar(w, odo0);
      this.digerir(w);
      // B2: o desenho pisca quando ele perde de uma vez DANO_PISCA ou mais.
      if (integ0 - this.integ >= K.DANO_PISCA) this.ferido = K.PISCA;
      if (this.integ <= 0) this.morrer(w, this.causa || 'ferimentos');
    }
    this.explosoes.length = 0;
    if (this.furcula > 0) this.furcula--;
    if (this.sacode > 0) this.sacode--;
  }

  // ---------- Chão ----------
  // Fator de velocidade (/256): devagar na água, no que escorrega e molhado; B2: e com fome (sem
  // energia) ou ferido (integridade abaixo de FERIDO_LENTO).
  lento(w) {
    const cx = this.cx, cy = this.cy;
    let v = 256;
    if (this.modo === AGUA) v = K.LENTO;
    else {
      const c = this.modo === PAREDE ? this.classe(w, cx, cy, this.lado, 0) : this.modo === TETO ? this.classe(w, cx, cy, 0, -1) : this.classe(w, cx, cy, 0, 1);
      if (c === 3 || this.molhado(w, cx, cy)) v = K.LENTO;
    }
    if (!this.energia) v = (v * K.FOME_LENTO) >> 8;
    if (this.integ < K.FERIDO_LENTO) v = (v * K.FERIDO_V) >> 8;
    return v;
  }
  andar(w) {
    const cx = this.cx, cy = this.cy;
    const a = this.apoio(w, cx, cy);
    if (a === 2) { this.modo = AGUA; return; }
    // A2: a água subiu acima do meio do corpo: ele boia.
    if (this.aguaNoCasco(w, cx, cy) > K.BOIA[1]) { this.modo = AGUA; return; }
    if (!a) { this.cair(0, 0); return; }
    const { mx, my } = this.entrada;
    // Acabou de contornar um beiral e chegou em cima dele: apertando para o lado da ponta (de onde
    // veio), fica parado em vez de voltar para ela e cair, até mudar o que aperta.
    if (this.contorno) {
      if (mx !== this.contorno.mx || my !== this.contorno.my) this.contorno = null;
      else if (mx === -this.contorno.L) { this.passo = 0; return; }
    }
    // Parede encostada e W/S (ou o joystick para cima): agarra.
    if (my) {
      for (const L of [this.face, -this.face]) {
        if (this.ocupa(w, cx + L, cy) && this.classe(w, cx, cy, L, 0) === 1 && (my < 0 || !mx || mx === L)) {
          if (my > 0) break;
          this.modo = PAREDE; this.lado = L; this.vert = -1; this.passo = 0;
          return;
        }
      }
    }
    // A enxurrada que passa por ele no chão também o leva.
    if (this.aguaNoCasco(w, cx, cy)) { this.correnteza(w, false); if (this.modo !== CHAO) return; }
    if (!mx) { this.passo = 0; return; }
    this.face = mx;
    this.passo += (K.ANDA * this.lento(w)) >> 8;
    while (this.passo >= ONE) {
      this.passo -= ONE;
      if (!this.passoChao(w, mx)) { this.passo = 0; break; }
      if (this.modo !== CHAO && this.modo !== AGUA) break;
    }
  }
  // Um passo de uma célula no sentido d. Sobe degrau, desce rampa; na borda, cai; diante de parede
  // áspera, agarra.
  passoChao(w, d) {
    const cx = this.cx, cy = this.cy, nx = cx + d;
    // Grão, pedrinha ou detrito solto menor que o corpo na frente: empurra (não barra nem vira degrau).
    if (this.ocupa(w, nx, cy)) this.empurrar(w, nx, cy, d);
    if (!this.ocupa(w, nx, cy)) {
      const a = this.apoio(w, nx, cy);
      if (a) { this.ir(nx, cy); this.modo = a === 1 ? CHAO : AGUA; this.pisar(w, d); return true; }
      for (let k = 1; k <= K.DEGRAU; k++) {
        if (this.ocupa(w, nx, cy + k)) break;
        const b = this.apoio(w, nx, cy + k);
        if (b) { this.ir(nx, cy + k); this.modo = b === 1 ? CHAO : AGUA; this.pisar(w, d); return true; }
      }
      // Borda: cai, com o passo que trazia.
      this.ir(nx, cy);
      this.cair(d * (K.ANDA >> 1), 0);
      return true;
    }
    for (let k = 1; k <= K.DEGRAU; k++) {
      if (this.ocupa(w, cx, cy - k)) break;
      if (!this.ocupa(w, nx, cy - k)) { this.ir(nx, cy - k); this.pisar(w, d); return true; }
    }
    if (this.classe(w, cx, cy, d, 0) === 1) { this.modo = PAREDE; this.lado = d; this.vert = -1; }
    return false;
  }
  // E1 (Marco, 07/12/2026): partícula solta menor que o corpo (grão, pedrinha, detrito) não barra o
  // caminho nem serve de degrau. É a peça de células sólidas sem âncora ligadas entre si, de até
  // PARTICULA células, que só encosta em sólido por baixo (a que encosta do lado ou em cima é parte da
  // parede). O casco que esbarra nela dá um empurrão: ela sai da grade como partícula da física
  // (particles.js, a mesma das explosões), com PARTICULA_V para a frente e para cima, e a física a
  // leva: anda, quica no que encontra e cai. Nada se cria: as células voltam à grade onde pousam.
  // Verdadeiro se tirou alguma da frente.
  empurrar(w, nx, ny, d) {
    if (!w.parts) return false;
    const pecas = [], vista = new Set();
    for (let k = 0; k < DISCO.length; k += 2) {
      const x = nx + DISCO[k], y = ny + DISCO[k + 1];
      if (!this.bloq(w, x, y)) continue;
      if (vista.has(w.index(x, y))) continue;
      const p = this.particula(w, x, y, vista);
      if (!p) return false;
      pecas.push(p);
    }
    let tirou = false;
    for (const p of pecas) for (const i of p) {
      const x = i % w.width, y = w.top + (i - x) / w.width;
      if (w.parts.lift(w, x, y, d * K.PARTICULA_V[0], K.PARTICULA_V[1]) >= 0) tirou = true;
    }
    return tirou;
  }
  // A peça solta que contém (x0, y0), se for uma partícula (ver empurrar): os índices; senão null.
  particula(w, x0, y0, vista) {
    const solta = (x, y) => {
      if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) return -1;
      const i = w.index(x, y), m = w.mat[i];
      return SUPERFICIE[m] && !w.anchor[i] && !NAO_GRAO[m] && !this.caindo(w, i) ? i : -1;
    };
    const i0 = solta(x0, y0);
    if (i0 < 0) return null;
    const fila = [i0], dela = new Set(fila);
    for (let n = 0; n < fila.length; n++) {
      const i = fila[n], x = i % w.width, y = w.top + (i - x) / w.width;
      for (const [dx, dy] of VIZ4) {
        const j = solta(x + dx, y + dy);
        if (j < 0 || dela.has(j)) continue;
        if (fila.length >= K.PARTICULA) return null;
        dela.add(j); fila.push(j);
      }
    }
    for (const i of fila) {
      const x = i % w.width, y = w.top + (i - x) / w.width;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]]) {
        if (dela.has(i + dx + dy * w.width) && x + dx >= 0 && x + dx < w.width) continue;
        if (this.bloq(w, x + dx, y + dy)) return null;
      }
    }
    for (const i of fila) vista.add(i);
    return fila;
  }
  // Pisada em areia solta: de vez em quando um grão é empurrado para trás.
  pisar(w, d) {
    if (!w.parts || this.modo !== CHAO) return;
    const cx = this.cx, cy = this.cy, h = hash(w.seed, w.tick, this.odo >> 8, 501);
    if (h % K.PISADA) return;
    const x = cx - d * ((h >>> 8) % 3), y = cy + R + 1;
    if (!w.inside(x, y) || w.mat[w.index(x, y)] !== M.AREIA || !w.inside(x, y - 1) || w.mat[w.index(x, y - 1)] !== M.AR) return;
    w.parts.lift(w, x, y, -d * (120 + ((h >>> 12) % 160)), -180 - ((h >>> 20) % 120));
  }

  // ---------- Parede ----------
  escalar(w) {
    const cx = this.cx, cy = this.cy, L = this.lado;
    const ponte = !this.ocupa(w, cx + L, cy) && this.vao(w, cx, cy, L);
    if (!ponte && !this.ocupa(w, cx + L, cy)) {
      // A parede recuou: encosta de novo (até DEGRAU células); senão, solta.
      let ok = false;
      for (let k = 1; k <= K.DEGRAU && !ok; k++) {
        if (this.ocupa(w, cx + L * k, cy)) break;
        if (this.ocupa(w, cx + L * (k + 1), cy)) { this.ir(cx + L * k, cy, false); ok = true; }
      }
      if (!ok) { if (this.apoio(w, cx, cy) === 1) this.descer(); else this.cair(0, 0); return; }
    }
    // Parede que não é áspera (molhou, virou lama): escorrega. (No vão de uma boca, os lábios é que
    // seguram: `vao` já pede os dois ásperos.)
    if (!ponte && this.classe(w, this.cx, this.cy, L, 0) !== 1) { if (this.apoio(w, this.cx, this.cy) === 1) this.descer(); else this.cair(0, 0); return; }
    const { mx, my } = this.entrada;
    // Acabou de contornar um beiral: enquanto ele não mudar o que aperta, o lado de fora também sobe
    // (quem ia para a ponta do beiral não solta a parede ao chegar nela; ver pendurar).
    if (this.contorno && (mx !== this.contorno.mx || my !== this.contorno.my)) this.contorno = null;
    let v = my;
    if (!v && (mx === L || (mx && this.contorno))) v = -1;
    if (!v && mx === -L) {
      // Para o outro lado: no pé da parede, anda; no alto, solta.
      // Solta virando de costas para a parede (o corpo deita de uma vez).
      if (this.apoio(w, this.cx, this.cy) === 1) { this.modo = CHAO; this.face = mx; } else { this.cair(mx * 128, 0); this.face = mx; }
      return;
    }
    if (!v) { this.passo = 0; return; }
    this.vert = v;
    this.passo += (K.SOBE * this.lento(w)) >> 8;
    while (this.passo >= ONE) {
      this.passo -= ONE;
      if (!this.passoParede(w, v)) { this.passo = 0; break; }
      if (this.modo !== PAREDE) break;
    }
  }
  // Da parede para o chão sem virar o corpo do avesso: descendo, segue de cabeça para fora da
  // parede; subindo, para ela.
  descer() { this.face = this.vert < 0 ? this.lado : -this.lado; this.modo = CHAO; }
  passoParede(w, v) {
    const L = this.lado, cx = this.cx, cy = this.cy, ny = cy + v;
    // Na parede, a partícula solta no caminho (em cima ou embaixo) também é empurrada, para fora dela.
    if (this.ocupa(w, cx, ny)) this.empurrar(w, cx, ny, -L);
    if (!this.ocupa(w, cx, ny)) {
      if (this.ocupa(w, cx + L, ny)) return this.ir(cx, ny);
      // Boca de túnel (ou reentrância) na parede: quem não aperta para o lado dela atravessa o vão
      // alinhado à parede; quem aperta entra, se couber (mais abaixo). Descendo, sempre atravessa.
      const quer = v < 0 && this.entrada.mx === L, vao = this.vao(w, cx, ny, L);
      if (vao && !quer) return this.ir(cx, ny);
      for (let k = 1; k <= K.DEGRAU; k++) {
        if (this.ocupa(w, cx + L * k, ny)) break;
        if (this.ocupa(w, cx + L * (k + 1), ny)) return this.ir(cx + L * k, ny);
      }
      // Topo da parede (ou chão da boca): dobra a quina e passa a andar em cima; sem onde pisar,
      // atravessa o vão, se houver; senão, um pulinho. Descendo, a parede some (beiral): cai.
      if (v < 0) {
        for (let k = 1; k <= R + 3; k++) {
          if (this.ocupa(w, cx + L * k, ny)) break;
          if (this.ocupa(w, cx + L * k, ny + 1)) { this.face = L; this.ir(cx + L * k, ny); this.modo = CHAO; return true; }
        }
        if (vao) return this.ir(cx, ny);
        this.face = L;
        this.ir(cx, ny);
        this.cair(L * K.MONTA[0], K.MONTA[1]);
      } else { this.ir(cx, ny); this.cair(0, 0); }
      return true;
    }
    // Chegou ao chão.
    if (v > 0) { this.descer(); return false; }
    // Em cima, a parede inclina para dentro: afasta e sobe.
    for (let k = 1; k <= K.DEGRAU; k++) {
      if (this.ocupa(w, cx - L * k, cy)) break;
      if (!this.ocupa(w, cx - L * k, ny)) return this.ir(cx - L * k, ny);
    }
    // Teto áspero (E1, Marco, 07/12/2026): passa a andar nele de cabeça para baixo, de qualquer
    // comprimento, indo para longe da parede (a regra do J1, que só deixava contornar o beiral curto,
    // caiu). Teto liso barra: fica na parede.
    if (this.classe(w, cx, cy, 0, -1) === 1) {
      this.modo = TETO; this.face = -L; this.passo = 0;
      this.chegouTeto = { mx: this.entrada.mx, my: this.entrada.my };
    }
    return false;
  }

  // Vão na parede do lado L, diante do casco em (cx, cy): uma boca de até PONTE células de altura,
  // medida na coluna logo além do casco, com parede áspera nos dois lábios e o caminho livre entre
  // eles. O corpo (umas 26 células) alcança os dois lábios: ele atravessa sem soltar. Sem estado: vale
  // o que a grade mostra no tique (a boca que desmorona ou molha deixa de segurar).
  vao(w, cx, cy, L) {
    if (this.ocupa(w, cx + L, cy)) return false;
    const xf = cx + L * (R + 1);
    let a = 0, b = 0;
    while (a <= K.PONTE && !this.bloq(w, xf, cy - a - 1)) a++;
    while (a + b <= K.PONTE && !this.bloq(w, xf, cy + b + 1)) b++;
    if (a + b + 1 > K.PONTE) return false;
    // Linhas em que o casco volta a encostar nos lábios (a corda de fora do casco pega a borda).
    const m = (CORDA - 1) >> 1, yu = cy - a - 1 + m, yd = cy + b + 1 - m;
    for (let y = yu; y <= yd; y++) if (this.ocupa(w, cx, y)) return false;
    for (const y of [yu, yd]) if (!this.ocupa(w, cx + L, y) || this.classe(w, cx, y, L, 0) !== 1) return false;
    return true;
  }

  // ---------- No teto ----------
  // Agarrado no teto áspero, de cabeça para baixo (garras e colóforo, como os colêmbolos embaixo das
  // folhas e no teto das galerias). Ao chegar da parede, enquanto aperta o mesmo que apertava nela,
  // segue para longe dela (W ou qualquer lado), e S volta para ela. Depois, A/D (ou o joystick) anda
  // para aquele lado; W segue para onde está virado; S anda para a parede de onde veio (ou a última em
  // que encostou) e desce por ela. Parede à frente: para no canto (com S, desce por ela). Onde o teto
  // acaba (ponta), dobra a quina e sobe pela face de fora, se for áspera. Não pisa em teto liso. Parado,
  // fica agarrado. O teto que some ou deixa de ser áspero (molhou): cai.
  // Contorno: depois da ponta, enquanto ele não mudar o que aperta, o lado da ponta sobe a face de
  // fora (não solta a parede) e, em cima, não o leva de volta à ponta.
  pendurar(w) {
    const cx = this.cx, cy = this.cy, L = this.lado;
    if (!this.ocupa(w, cx, cy - 1) || this.classe(w, cx, cy, 0, -1) !== 1) { this.cair(0, 0); return; }
    const { mx, my } = this.entrada;
    const ch = this.chegouTeto;
    if (ch && (mx !== ch.mx || my !== ch.my)) this.chegouTeto = null;
    const d = this.chegouTeto ? (my > 0 ? L : my < 0 || mx ? -L : 0) : mx || (my < 0 ? this.face : my > 0 ? L : 0);
    if (!d) { this.passo = 0; return; }
    this.face = d;
    this.passo += (K.SOBE * this.lento(w)) >> 8;
    while (this.passo >= ONE) {
      this.passo -= ONE;
      const p = this.sobTeto(w, this.cx, this.cy, d);
      if (!p) { this.passo = 0; break; }
      if (p[2] === NA_PAREDE) {
        // A parede à frente passa a ser a de referência; com S, desce por ela.
        this.lado = d; this.passo = 0;
        if (my > 0) { this.modo = PAREDE; this.vert = 1; this.face = -d; this.chegouTeto = null; }
        break;
      }
      this.ir(p[0], p[1]);
      if (p[2] === PONTA) { this.lado = -d; this.modo = PAREDE; this.vert = -1; this.contorno = { mx, my, L: -d }; this.chegouTeto = null; break; }
    }
  }
  // Teto áspero logo acima do casco em (x, y).
  tetoAspero(w, x, y) { return this.classe(w, x, y, 0, -1) === 1; }
  // Um passo no teto, de (x, y) no sentido d. Devolve [x, y, SEGUE] (o teto continua, degraus de até
  // DEGRAU para cima ou para baixo, áspero), [x, y, PONTA] (o teto acabou à frente: a posição já é na
  // face de fora, uma célula acima, áspera) ou [x, y, NA_PAREDE] (parede à frente); null se não passa
  // (teto liso à frente, ou a ponta com a face de fora lisa).
  sobTeto(w, x, y, d) {
    const nx = x + d;
    if (this.ocupa(w, nx, y)) {
      // O teto desce à frente: passa por baixo; senão é parede.
      for (let k = 1; k <= K.DEGRAU; k++) {
        if (this.ocupa(w, x, y + k)) break;
        if (!this.ocupa(w, nx, y + k)) return this.tetoAspero(w, nx, y + k) ? [nx, y + k, SEGUE] : null;
      }
      return [x, y, NA_PAREDE];
    }
    if (this.ocupa(w, nx, y - 1)) return this.tetoAspero(w, nx, y) ? [nx, y, SEGUE] : null;
    // O teto sobe à frente (degrau) ou acabou.
    for (let k = 1; k <= K.DEGRAU; k++) if (this.ocupa(w, nx, y - k - 1)) return this.tetoAspero(w, nx, y - k) ? [nx, y - k, SEGUE] : null;
    return this.ocupa(w, x, y - 1) && this.classe(w, nx, y - 1, -d, 0) === 1 ? [nx, y - 1, PONTA] : null;
  }

  // ---------- No ar ----------
  // Cai. Saindo da parede, o corpo começa na pose dela (de pé na parede) e endireita no ar (voar);
  // do chão, já está deitado.
  cair(vx, vy) {
    this.orientar();
    this.modo = AR; this.vx = vx; this.vy = vy; this.passo = 0; this.giro = 0;
  }
  // Ângulo e espelho do corpo na pose do modo atual (o desenho gira a partir dela). Na parede: a
  // cabeça para onde ele vai (vert), o ventre na parede; e o lado para onde ele vai olhar ao
  // endireitar (subindo, para a parede; descendo, para fora), sem virar o corpo do avesso.
  orientar() {
    if (this.modo === PAREDE) {
      this.ang = this.vert < 0 ? 3 * VOLTA / 4 : VOLTA / 4; this.espelho = this.vert < 0 ? this.lado < 0 : this.lado > 0;
      this.face = this.vert < 0 ? this.lado : -this.lado;
    } else if (this.modo === TETO) {
      // De cabeça para baixo, olhando para `face`: endireita girando meia volta (fica olhando para o
      // outro lado), sem virar do avesso.
      this.ang = this.face > 0 ? 0 : VOLTA / 2; this.espelho = this.face > 0; this.face = -this.face;
    } else if (this.modo !== AR) { this.ang = this.face > 0 ? 0 : VOLTA / 2; this.espelho = this.face < 0; }
  }
  saltar(w, vx, vy, descarga) {
    if (this.modo === AR || this.modo === MORTO || this.submerso) return;
    [vx, vy] = limitar(vx, vy, K.SALTO_V);
    if (!vx && !vy) return;
    // Orientação na saída (o desenho gira a partir dela).
    if (this.modo !== PAREDE && this.modo !== TETO && vx) this.face = sign(vx);
    this.orientar();
    if (vx) this.face = sign(vx);
    this.modo = AR; this.vx = vx; this.vy = vy; this.passo = 0;
    this.furcula = K.FURCULA; this.descarga = descarga; this.subiu = vy < 0;
    if (this.vibra < VIBRA_SALTO) this.vibra = VIBRA_SALTO;
    this.preso = 0;
    this.gastar(K.SALTO_GASTO);
    // O salto é potente e meio caótico: o corpo gira, no sentido do salto e com um acaso.
    const h = hash(w.seed, w.tick, this.saltos++, 502), f = Math.max(Math.abs(vx), Math.abs(vy));
    this.giro = Math.trunc((this.face * K.GIRO[0] * f) / K.SALTO_V) + (h % (2 * K.GIRO[1] + 1)) - K.GIRO[1];
  }
  voar(w) {
    const vyAntes = this.vy;
    this.vy += K.G;
    this.vx -= (this.vx * K.ARRASTO) >> 8; this.vy -= (this.vy * K.ARRASTO) >> 8;
    this.vx = Math.max(-K.VMAX, Math.min(K.VMAX, this.vx)); this.vy = Math.max(-K.VMAX, Math.min(K.VMAX, this.vy));
    if (this.giro) this.ang = (this.ang + this.giro + VOLTA) & (VOLTA - 1);
    else this.endireitar();
    // Ápice do salto: o corpo se sacode e solta uma dose do colóforo em nuvem.
    if (this.descarga && vyAntes < 0 && this.vy >= 0) { this.descarga = false; this.descarregar(w); }
    this.varrer(w, true);
  }
  // Sem giro (caiu da parede ou da borda), o corpo endireita até ficar deitado, olhando para `face`,
  // até ENDIREITA por tique, pelo lado mais curto. Com o espelho trocado, deita de uma vez.
  endireitar() {
    const alvo = this.face > 0 ? 0 : VOLTA / 2;
    if (this.espelho !== this.face < 0) { this.ang = alvo; this.espelho = this.face < 0; return; }
    let d = (alvo - this.ang) & (VOLTA - 1);
    if (d > VOLTA / 2) d -= VOLTA;
    this.ang = (this.ang + Math.max(-K.ENDIREITA, Math.min(K.ENDIREITA, d)) + VOLTA) & (VOLTA - 1);
  }
  // Anda (vx, vy) em passos de no máximo uma célula, sem atravessar parede fina. `voo`: trata o
  // pouso; sem ele, só para no eixo que bateu.
  varrer(w, voo) {
    let cx = this.cx, cy = this.cy;
    const vx = this.vx, vy = this.vy;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vy)) / ONE));
    for (let s = 1; s <= n; s++) {
      const nx = this.x + Math.trunc(vx * s / n) - Math.trunc(vx * (s - 1) / n);
      const ny = this.y + Math.trunc(vy * s / n) - Math.trunc(vy * (s - 1) / n);
      const ncx = nx >> 8, ncy = ny >> 8;
      if (ncx === cx && ncy === cy) { this.x = nx; this.y = ny; continue; }
      let bx = false, by = false;
      // Fase da água (Etapa A): também no ar (pulando, caindo, descendo) a partícula solta menor que
      // o corpo não segura: leva o empurrão, como no chão.
      if (this.ocupa(w, ncx, ncy)) this.empurrar(w, ncx, ncy, sign(vx) || this.face || 1);
      if (this.ocupa(w, ncx, ncy)) {
        bx = ncx !== cx && this.ocupa(w, ncx, cy);
        by = ncy !== cy && this.ocupa(w, cx, ncy);
        if (!bx && !by) { bx = ncx !== cx; by = ncy !== cy; }
      } else if (ncx !== cx && ncy !== cy && this.ocupa(w, ncx, cy) && this.ocupa(w, cx, ncy)) bx = by = true;
      if (bx || by) {
        if (voo) this.bater(w, cx, cy, bx, by);
        else { if (bx) this.vx = 0; if (by) this.vy = 0; }
        return;
      }
      this.x = nx; this.y = ny; cx = ncx; cy = ncy;
      if (voo && this.vy > 0 && this.aguaNoCasco(w, cx, cy) && this.tocarAgua(w)) return;
    }
  }
  // Bateu: (cx, cy) é a última posição livre. O colóforo gruda no pouso; superfície ruim, quica.
  bater(w, cx, cy, bx, by) {
    this.x = cx * ONE + HALF; this.y = cy * ONE + HALF;
    const vx = this.vx, vy = this.vy, v = Math.abs(vx) + Math.abs(vy);
    if (by && vy > 0) {
      if (this.classe(w, cx, cy, 0, 1) === 3 && v > K.QUICA_V) { this.vy = -((vy * K.QUICA) >> 8); this.vx = (vx * 3) >> 2; return; }
      this.pouso(CHAO, this.lado);
      return;
    }
    if (bx) {
      const L = sign(vx), c = this.classe(w, cx, cy, L, 0);
      if (c === 1) { this.pouso(PAREDE, L); this.vert = -1; return; }
      if (c === 3 && v > K.QUICA_V) { this.vx = -((vx * K.QUICA) >> 8); return; }
      // Lisa: escorrega por ela.
      this.vx = 0; this.vy = (vy * 3) >> 2;
      return;
    }
    // Teto: bate e cai.
    if (by) { this.vy = -((vy * K.QUICA) >> 8); this.vx = (vx * 3) >> 2; }
  }
  pouso(modo, lado) {
    this.modo = modo; this.lado = lado; this.vx = this.vy = 0; this.giro = 0; this.passo = 0;
    if (this.vibra < VIBRA_POUSO) this.vibra = VIBRA_POUSO;
  }
  // Encostou na água em voo: rápido, quica nela; devagar, boia. Verdadeiro se parou o voo.
  tocarAgua(w) {
    if (this.vy > K.AGUA_QUICA_V && !this.aguaEm(w, this.cx, this.cy - R - 1)) {
      this.vy = -((this.vy * K.QUICA) >> 8); this.vx = (this.vx * 3) >> 2;
      return true;
    }
    this.modo = AGUA; this.vx >>= 1; this.vy = Math.min(this.vy, 0) >> 1; this.giro = 0; this.passo = 0;
    return true;
  }

  // ---------- Na água ----------
  boiar(w) {
    const cx = this.cx, cy = this.cy;
    // As patinhas remam sempre na água; mais depressa nadando (o ciclo vai para o desenho).
    this.remo = (this.remo + (this.entrada.mx || this.nado ? K.REMO[1] : K.REMO[0])) & 0xffff;
    this.submerso = this.aguaEm(w, cx, cy - K.SUBMERSO);
    if (this.submerso) {
      // Debaixo d'água o plastrão segura o ar em volta do corpo e ele sobe.
      this.nado = 0;
      // Lago vivo: cada caçador grudado tira empuxo; com AFUNDA ou mais, ele afunda.
      if (this.peso >= KC.AFUNDA) this.vy = Math.min(KC.AFUNDA_V, this.vy + K.EMPUXO);
      else {
        const k = Math.max(0, 256 - this.peso * KC.PESO_EMPUXO);
        this.vy = Math.max(-((K.SOBE_AGUA * k) >> 8), this.vy - ((K.EMPUXO * k) >> 8));
      }
      this.vx = (this.vx * 200) >> 8;
      this.correnteza(w, true);
      this.varrer(w, false);
      return;
    }
    this.vx = this.vy = 0;
    // Semi-mergulhado: a linha d'água passa pelo meio do corpo.
    const n = this.aguaNoCasco(w, cx, cy);
    // Lago vivo: o peso dos caçadores grudados afunda a linha d'água (PESO_BOIA células cada); com
    // AFUNDA ou mais, ele desce.
    const boia0 = K.BOIA[0] + this.peso * KC.PESO_BOIA, boia1 = K.BOIA[1] + this.peso * KC.PESO_BOIA;
    if (this.peso >= KC.AFUNDA && n && !this.ocupa(w, cx, cy + 1)) { this.ir(cx, cy + 1, false); return; }
    if (n > boia1 && !this.ocupa(w, cx, cy - 1)) { this.ir(cx, cy - 1, false); return; }
    if (!n && !this.aguaAbaixo(w, cx, cy)) {
      this.nado = 0;
      if (this.ocupa(w, cx, cy + 1)) this.modo = CHAO; else this.cair(0, 0);
      return;
    }
    // O nível baixou (ou ele está alto demais): desce junto. Com o chão embaixo e pouca água, anda.
    if (n < boia0) {
      if (!this.ocupa(w, cx, cy + 1)) { this.ir(cx, cy + 1, false); return; }
      // Encostou no fundo, mas a água ainda escorre por ele: a lâmina que desce o declive o leva
      // junto, uma célula na diagonal por tique, só ladeira abaixo e só onde ainda há água.
      if (n || this.aguaAbaixo(w, cx, cy)) {
        // O chão de cada lado, logo fora do corpo: ele vai para o lado mais fundo (a V no fundo o para).
        // Vai na velocidade da lâmina (K.LAMINA células por tique), não fica para trás da água.
        let foi = false;
        for (let k = 0; k < K.LAMINA; k++) {
          const x0 = this.cx, y0 = this.cy;
          const chao = x => { for (let y = y0; y <= y0 + R + 8; y++) if (this.bloq(w, x, y)) return y; return y0 + R + 9; };
          const e = chao(x0 - R - 2) + chao(x0 - R - 6), d0 = chao(x0 + R + 2) + chao(x0 + R + 6), d = d0 > e ? 1 : e > d0 ? -1 : 0;
          if (!d || this.ocupa(w, x0 + d, y0)) break;
          this.face = d; this.ir(x0 + d, this.ocupa(w, x0 + d, y0 + 1) ? y0 : y0 + 1, false); foi = true;
        }
        if (foi) return;
      }
      this.modo = CHAO; this.nado = 0;
      return;
    }
    // Boiando: só a correnteza de verdade o leva.
    this.correnteza(w, false);
    if (this.modo !== AGUA) return;
    // Nado: esquerda/direita, mais lento que andar e com um pouco de inércia.
    const { mx } = this.entrada;
    if (mx) this.face = mx;
    const alvo = mx * ((((K.NADA * this.lento(w)) >> 7) * Math.max(0, 256 - this.peso * KC.PESO_NADO)) >> 8);
    if (this.nado < alvo) this.nado = Math.min(alvo, this.nado + (mx ? K.NADA_ACEL : K.NADA_FREIO));
    else if (this.nado > alvo) this.nado = Math.max(alvo, this.nado - (mx ? K.NADA_ACEL : K.NADA_FREIO));
    if (!this.nado) { this.passo = 0; return; }
    this.passo += Math.abs(this.nado);
    while (this.passo >= ONE) {
      this.passo -= ONE;
      if (!this.bracada(w, sign(this.nado))) { this.passo = 0; this.nado = 0; break; }
      if (this.modo !== AGUA) break;
    }
  }
  // Uma célula de nado no sentido d. Na margem, sobe nela andando (até R + DEGRAU, a metade do
  // corpo que está na água mais o degrau de sempre); diante de parede áspera, agarra.
  bracada(w, d) {
    const cx = this.cx, cy = this.cy, nx = cx + d;
    if (this.ocupa(w, nx, cy)) this.empurrar(w, nx, cy, d);
    if (!this.ocupa(w, nx, cy)) { this.ir(nx, cy, false); return true; }
    for (let k = 1; k <= R + K.DEGRAU; k++) {
      if (this.ocupa(w, cx, cy - k)) break;
      if (!this.ocupa(w, nx, cy - k)) {
        this.ir(nx, cy - k, false);
        if (this.ocupa(w, nx, cy - k + 1)) { this.modo = CHAO; this.nado = 0; this.pisar(w, d); }
        return true;
      }
    }
    if (this.classe(w, cx, cy, d, 0) === 1) { this.modo = PAREDE; this.lado = d; this.vert = -1; this.nado = 0; }
    return false;
  }
  // Velocidade média da água no casco e logo abaixo (1/8 de célula por subpasso dos fluidos).
  correnteza(w, submerso) {
    const cx = this.cx, cy = this.cy;
    let sx = 0, sy = 0, n = 0;
    const ler = (x, y) => {
      if (!this.aguaEm(w, x, y)) return;
      const i = w.index(x, y); sx += w.vx[i]; sy += w.vy[i]; n++;
    };
    for (let k = 0; k < DISCO.length; k += 2) ler(cx + DISCO[k], cy + DISCO[k + 1]);
    for (let dx = -2; dx <= 2; dx++) { ler(cx + dx, cy + R + 1); ler(cx + dx, cy + R + 2); }
    // Por tique: v × FLUID_SUBSTEPS / 8 células = v × 32 × FLUID_SUBSTEPS em 1/256 (× CORRENTE/256).
    let ux = n ? Math.trunc(sx * 32 * P.FLUID_SUBSTEPS * K.CORRENTE / (256 * n)) : 0;
    const uy = n ? Math.trunc(sy * 32 * P.FLUID_SUBSTEPS * K.CORRENTE / (256 * n)) : 0;
    if (submerso) { this.vx += ux >> 2; this.vy += uy >> 2; return; }
    // No M2 a água que escorre pela superfície não guarda velocidade (só a que cai ou desce na
    // diagonal): boiando, ele também desce o declive da superfície, para o lado mais baixo.
    const nivel = x => {
      for (let y = cy - R - 2; y <= cy + R + 12; y++) { if (this.aguaEm(w, x, y)) return y; if (this.bloq(w, x, y)) return -1; }
      return -1;
    };
    const [D, porCelula, max] = K.DECLIVE, a = nivel(cx - D), b = nivel(cx + D);
    // Zona morta (A2): em água parada ele não deriva; só a correnteza de verdade o leva.
    if (Math.abs(ux) < K.CORRENTE_MORTA) ux = 0;
    if (a >= 0 && b >= 0 && Math.abs(b - a) >= K.DECLIVE_MORTO) ux += (b - a) * porCelula;
    if (!ux) { this.deriva = 0; return; }
    ux = Math.max(-max, Math.min(max, ux));
    this.deriva += ux;
    while (Math.abs(this.deriva) >= ONE) {
      const d = sign(this.deriva);
      this.deriva -= d * ONE;
      // No chão, levado como num passo (desce o degrau); boiando, de lado.
      if (this.modo === CHAO) { if (!this.passoChao(w, d) || this.modo !== CHAO) { this.deriva = 0; break; } continue; }
      if (this.ocupa(w, this.cx + d, this.cy)) { this.deriva = 0; break; }
      this.ir(this.cx + d, this.cy, false);
    }
  }

  // ---------- Nunca dentro de sólido ----------
  desencaixar(w) {
    const cx = this.cx, cy = this.cy;
    if (!this.ocupa(w, cx, cy)) return;
    let corpo = false;
    for (let k = 0; k < DISCO.length; k += 2) {
      const x = cx + DISCO[k], y = cy + DISCO[k + 1];
      if (x >= 0 && x < w.width && y >= w.top && y < w.top + w.height && w.mat[w.index(x, y)] === M.CORPO) { corpo = true; break; }
    }
    const p = this.livrePerto(w, cx, cy, K.EMPURRA);
    if (corpo) { this.integ -= K.ESMAGA; this.causa = 'esmagado pela minhoca'; }
    if (!p) {
      // Sem saída: esmagado.
      this.integ = 0; this.causa = corpo ? 'esmagado pela minhoca' : 'soterrado';
      const q = this.livrePerto(w, cx, cy, 48);
      if (q) this.ir(q[0], q[1], false);
      this.morrer(w, this.causa, !q);
      return;
    }
    const dx = p[0] - cx, dy = p[1] - cy;
    this.ir(p[0], p[1], false);
    if (corpo) {
      // Empurrado pelo corpo da minhoca: sai para o lado livre.
      this.face = dx ? sign(dx) : this.face;
      this.cair(sign(dx) * 384, Math.min(-128, sign(dy) * 384));
      this.giro = sign(dx || 1) * 30;
    } else if (this.modo === CHAO && !this.ocupa(w, p[0], p[1] + 1)) this.cair(0, 0);
  }
  // Posição livre mais perto (anéis quadrados até r): primeiro reto para cima, depois para os lados,
  // para baixo e só então as diagonais (do lado para onde ele olha primeiro).
  livrePerto(w, cx, cy, r) {
    const f = this.face || 1;
    for (let d = 1; d <= r; d++) {
      for (const [dx, dy] of [[0, -d], [f * d, 0], [-f * d, 0], [0, d]]) if (!this.ocupa(w, cx + dx, cy + dy)) return [cx + dx, cy + dy];
      for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx += (Math.abs(dy) === d ? 1 : 2 * d)) {
        if ((!dx || !dy) || this.ocupa(w, cx + dx, cy + dy)) continue;
        return [cx + dx, cy + dy];
      }
    }
    return null;
  }

  // ---------- Perigos ----------
  ambiente(w) {
    const cx = this.cx, cy = this.cy;
    // Explosões deste tique: a energia que chega, com a mesma queda e o mesmo bloqueio da explosão.
    for (let k = 0; k < this.explosoes.length; k += 4) {
      const x0 = this.explosoes[k], y0 = this.explosoes[k + 1], e0 = this.explosoes[k + 2], raio = this.explosoes[k + 3];
      const alc = (raio * K.EXPLO_ALCANCE) >> 8, dx = cx - x0, dy = cy - y0, d2 = dx * dx + dy * dy;
      if (d2 > alc * alc) continue;
      const d16 = Math.round(Math.sqrt(d2) * 16);
      let e = Math.floor(e0 * (alc * 16 - d16) / (alc * 16));
      let ax = x0, ay = y0, err = Math.abs(dx) - Math.abs(dy);
      const sx = sign(dx), sy = sign(dy), adx = Math.abs(dx), ady = -Math.abs(dy);
      err = adx + ady;
      while ((ax !== cx || ay !== cy) && e > 0) {
        const e2 = 2 * err;
        if (e2 >= ady) { err += ady; ax += sx; }
        if (e2 <= adx) { err += adx; ay += sy; }
        if (ax === cx && ay === cy) break;
        if (w.inside(ax, ay)) e -= Math.min(255, HARD[w.mat[w.index(ax, ay)]]) * P.EXPLO_BLOCK;
      }
      if (e <= 0) continue;
      if (e > K.EXPLO_DANO_MIN) { this.integ -= (e - K.EXPLO_DANO_MIN) * K.EXPLO_DANO; this.causa = 'explosão'; }
      const v = e * K.EXPLO_EMPURRA, len = Math.max(16, d16);
      const h = hash(w.seed, w.tick, k, 503);
      const ux = d2 ? Math.trunc(dx * 16 * v / len) : 0, uy = d2 ? Math.trunc(dy * 16 * v / len) : 0;
      this.orientar();
      this.modo = AR; this.passo = 0;
      [this.vx, this.vy] = limitar(this.vx + ux, this.vy + uy - K.EXPLO_SOBE, K.VMAX);
      this.giro = Math.max(-80, Math.min(80, this.giro + (h % 81) - 40 + sign(ux) * 20));
    }
    // Fogo: morre na hora (o fogo-fátuo, chama fria da fosfina, não mata). Ácido encostado: perde integridade.
    const fogo = w.fire;
    let acido = false;
    for (let k = 0; k < DISCO.length; k += 2) {
      const x = cx + DISCO[k], y = cy + DISCO[k + 1];
      if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) continue;
      const i = w.index(x, y);
      if (fogo && fogo.heat[i] > K.FOGO_MATA && fogo.kind[i] !== FOGO.FATUO) { this.morrer(w, 'fogo'); return; }
      if (w.mat[i] === M.AGUA && w.solk[i] === SOL.ACIDO && w.sol[i] > 0) acido = true;
    }
    // Fase da água: aspirando ácido, o que está no anel em volta do casco é o que o colóforo puxa (não
    // fere); no corpo (o casco), fere.
    const co = this.coloforo, puxa = this.entrada?.aspira && (co.carga === C_ACIDO || co.carga === VAZIO);
    for (let k = 0; k < ANEL.length && !acido && !puxa; k += 2) {
      const x = cx + ANEL[k], y = cy + ANEL[k + 1];
      if (this.aguaEm(w, x, y)) { const i = w.index(x, y); if (w.solk[i] === SOL.ACIDO && w.sol[i] > 0) acido = true; }
    }
    const pt = w.parts;
    if (pt && !acido) for (let k = 0; k < pt.n; k++) {
      if (pt.kind[k] !== KIND.MATERIA || pt.solk[k] !== SOL.ACIDO || !pt.sol[k]) continue;
      if (Math.abs((pt.x[k] >> 8) - cx) <= R + 1 && Math.abs((pt.y[k] >> 8) - cy) <= R + 1) { acido = true; break; }
    }
    if (acido) { this.integ -= K.ACIDO_DANO; this.causa = 'ácido'; }
  }
  morrer(w, causa, logo = false) {
    if (this.modo === MORTO) return;
    this.integ = 0; this.causa = causa; this.mortes++;
    this.modo = MORTO; this.morto = logo ? 1 : K.MORTO; this.vx = this.vy = 0; this.giro = 0; this.jato = null; this.esfrego = null;
    // A água do colóforo (ou a carga biológica) cai onde ele morreu; o gás do plastrão sai.
    if (this.coloforo.agua) this.soltarAgua(w, this.coloforo.agua, 0, 0, 220);
    if (this.coloforo.celulas) this.soltarVida(w, this.coloforo.celulas, 0, 0, 220, 'descarga');
    this.coloforo.carga = VAZIO;
    this.soltarGas(w);
    // B2: os pontinhos grudados caem ali (os que não acham lugar ficam no corpo).
    while (this.pontos.length && this.porPonto(w, this.pontos[0], this.encostadas(w, null, ALCANCE)[0])) this.pontos.shift();
  }

  // ---------- Energia e comer (E1, B2) ----------
  // Gasta 1 a cada GASTO tiques; sem energia, a fome tira integridade (e ele fica lento: lento()).
  nutrir(w) {
    if (w.tick % K.GASTO === 0) this.gastar(1);
    if (!this.energia) { this.integ -= K.FOME_DANO; this.causa = 'fome'; }
  }
  // A energia sai do bolo mais antigo (o que está mais perto do fim do intestino).
  gastar(q) {
    q = Math.min(q, this.energia);
    this.energia -= q;
    while (q > 0 && this.bolo.length) {
      const b = this.bolo[0], t = Math.min(q, b[3]);
      b[3] -= t; q -= t;
      if (!b[3]) this.bolo.shift();
    }
  }
  // Entra no intestino q de energia com a cor `cor`: junta-se ao bolo mais novo, se é da mesma cor;
  // senão, um bolo novo (com mais de BOLOS, os dois mais antigos se misturam).
  engolir(cor, q) {
    this.energia += q;
    const b = this.bolo, u = b[b.length - 1];
    if (u && u[0] === cor[0] && u[1] === cor[1] && u[2] === cor[2]) { u[3] += q; return; }
    b.push([cor[0], cor[1], cor[2], q]);
    if (b.length <= BOLOS) return;
    // Mais de BOLOS: misturam-se os dois vizinhos que somam menos (as faixas grandes ficam).
    let k = 0;
    for (let j = 1; j + 1 < b.length; j++) if (b[j][3] + b[j + 1][3] < b[k][3] + b[k + 1][3]) k = j;
    const p = b[k], s = b[k + 1], t = p[3] + s[3];
    b.splice(k, 2, [((p[0] * p[3] + s[0] * s[3]) / t) | 0, ((p[1] * p[3] + s[1] * s[3]) / t) | 0, ((p[2] * p[3] + s[2] * s[3]) / t) | 0, t]);
  }
  atirou() { this.vibra = VIBRA_TIRO; this.gastar(K.TIRO_GASTO); }
  // Quanto rende uma célula da espécie e: o Fusarium pouco; a munição, o meio.
  rende(e) {
    const d = DONA[e];
    return d === E.FUSARIUM ? K.COME_FUSARIUM : especieCarga(d) ? K.COME_ARSENAL : K.COME;
  }
  // A célula que a boca morde agora: colônia a até BOCA_R células do casco, que caiba no intestino e
  // que o colóforo não leve (a do arsenal, só com o colóforo cheio ou com outra carga); -1 se não há.
  alvoBoca(w) {
    const c = this.coloforo, cheio = c.carga === C_VIDA && c.celulas >= K.DOSE_CEL * K.DOSES, cx = this.cx, cy = this.cy;
    if (this.energia + K.COME_FUSARIUM > K.VIDA_MAX) return -1;
    for (let k = 0; k < BOCA.length; k += 2) {
      const x = cx + BOCA[k], y = cy + BOCA[k + 1];
      if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) continue;
      const i = w.index(x, y);
      if (w.mat[i] !== M.VIDA || this.energia + this.rende(w.solk[i]) > K.VIDA_MAX) continue;
      const a = especieCarga(w.solk[i]);
      if (a && (c.carga === VAZIO || (c.carga === C_VIDA && c.especie === a && !cheio))) continue;
      return i;
    }
    return -1;
  }
  // Segurando Aspirar, encostado em colônia que a boca come: uma mordida a cada MORDE tiques. A célula
  // sai da grade (a colônia some aos poucos), a energia sobe com a cor dela e as fezes enchem.
  comer(w) {
    if (this.dente > 0) this.dente--;
    const i = this.alvoBoca(w);
    this.come = i >= 0;
    if (i < 0 || !this.entrada.aspira || this.dente > 0) return;
    const e = DONA[w.solk[i]];
    this.engolir(corEspecie(e, w.sol[i]), this.rende(e));
    this.tirarVida(w, i);
    this.intestino += K.COME_FEZES; this.dente = K.MORDE; this.comidas++;
  }
  // ---------- Grudar (E1, B2) ----------
  // A cada célula andada (ou voada) com colônia no casco, chance 1/GRUDA de levar uma célula dela no
  // corpo; a cada célula andada apoiado, chance n/SOLTA de cair o mais antigo, que pega onde cai.
  grudar(w, odo0) {
    const passos = (this.odo - odo0) >> 8;
    for (let p = 0; p < passos; p++) {
      const h = hash(w.seed, w.tick, this.pontosSerial + p, 542);
      if (this.pontos.length < K.PONTOS && h % K.GRUDA === 0) this.pegarPonto(w, h >>> 8);
      const apoiado = this.modo === CHAO || this.modo === PAREDE || this.modo === TETO;
      if (apoiado && this.pontos.length && hash(w.seed, w.tick, p, 543) % K.SOLTA < this.pontos.length
        && this.porPonto(w, this.pontos[0], this.encostadas(w)[0])) this.pontos.shift();
    }
  }
  // Uma das células de colônia no casco (a escolhida por h) sai da grade e gruda no corpo.
  pegarPonto(w, h) {
    const cx = this.cx, cy = this.cy, achadas = [];
    for (let k = 0; k < DISCO.length; k += 2) {
      const x = cx + DISCO[k], y = cy + DISCO[k + 1];
      if (x >= 0 && x < w.width && y >= w.top && y < w.top + w.height && w.mat[w.index(x, y)] === M.VIDA) achadas.push(w.index(x, y));
    }
    if (!achadas.length) return;
    const i = achadas[h % achadas.length], e = DONA[w.solk[i]], sol = w.sol[i];
    this.pontos.push({ e, sol, cor: corEspecie(e, sol), id: this.pontosSerial++ });
    this.tirarVida(w, i);
  }
  // O pontinho p cai no lugar livre `alvo` ([prioridade, y, -, x] de encostadas): vira célula viva
  // solta, que a física prende no que ela encosta; o micélio e o Fusarium começam colônia ali.
  porPonto(w, p, alvo) {
    if (!alvo) return false;
    const x = alvo[3], y = alvo[1], i = w.index(x, y);
    w.mat[i] = M.VIDA; w.sol[i] = p.sol; w.solk[i] = p.e; w.wat[i] = 0; w.flags[i] = 0; w.vx[i] = w.vy[i] = 0;
    w.bio?.definir(i, 0, 0); w.bio?.definirEps(i, 0);
    w.anchor[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
    this.recife?.semear(w, i, p.e, p.sol, K.SEMEIA_MICELIO);
    return true;
  }
  // Os pontinhos que sobram saem com a pelota que acabou de sair (x0, y0: o canto dela): em volta
  // dela, em cima primeiro e depois dos lados.
  pontosNasFezes(w, x0, y0) {
    const T = KF.TAM, lugares = [];
    for (let x = x0; x < x0 + T; x++) lugares.push([x, y0 - 1]);
    for (let y = y0 + T - 1; y >= y0; y--) lugares.push([x0 - 1, y], [x0 + T, y]);
    for (const [x, y] of lugares) {
      if (!this.pontos.length) return;
      if (!w.inside(x, y) || w.mat[w.index(x, y)] !== M.AR) continue;
      this.porPonto(w, this.pontos.shift(), [0, y, 0, x]);
    }
  }

  // ---------- Hidratação ----------
  hidratar(w) {
    const cx = this.cx, cy = this.cy;
    let soma = 0, n = 0, agua = false;
    for (let k = 0; k < ANEL.length; k += 2) {
      const x = cx + ANEL[k], y = cy + ANEL[k + 1];
      if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) continue;
      const i = w.index(x, y), m = w.mat[i];
      if (m === M.AGUA) { agua = true; soma += 256; n++; continue; }
      if (!CAP[m]) continue;
      soma += Math.min(256, (w.wat[i] * 256 / CAP[m]) | 0); n++;
    }
    // Umidade do lugar: as paredes em volta (no céu aberto, ar seco).
    const umidade = n ? (soma / n) | 0 : 0;
    if (!agua && umidade < K.SECO) this.hid -= ((K.SECO - umidade) * K.SECA) >> 8 || 1;
    if (this.hid < 0) this.hid = 0;
    if (!this.hid) { this.integ -= K.SECA_DANO; this.causa = 'seca'; }
    // Bebe pelo colóforo: uma célula d'água de vez em quando, até matar a sede.
    if (agua && this.hid <= K.VIDA_MAX - K.HID_AGUA * P.W_AGUA && w.tick % K.BEBE === 0) {
      const i = this.aguaMaisAlta(w, true);
      if (i >= 0) {
        const a = w.wat[i];
        this.tirarAgua(w, i);
        w.ledger.absorvida += a;
        this.hid = Math.min(K.VIDA_MAX, this.hid + a * K.HID_AGUA);
      }
    }
    this.umidade = umidade;
  }
  // ---------- Fezes (E1, Parte B) ----------
  // O intestino enche devagar (e mais depois de comer); cheio, sai uma pelota atrás e embaixo, com
  // FEZES.N_COL de N (que entra no livro: vem do corpo dele). No ar ou na água, espera. B2: a pelota
  // puxa para a cor do bolo mais antigo e leva os pontinhos que sobraram no corpo.
  digerir(w) {
    this.intestino += KF.BASE_COL;
    if (this.intestino < 1024 || w.tick - this.ultimaFezes < KF.MIN || !this.fezes) return;
    if (this.modo !== CHAO && this.modo !== PAREDE && this.modo !== TETO) return;
    if (this.fezes.soltar(w, this.cx, this.cy, atras(R, this.face), w.nitro ? KF.N_COL : 0, 'colembolo', true, this.bolo[0] ?? COMIDA_INICIO)) {
      this.intestino -= 1024; this.ultimaFezes = w.tick;
      const f = this.fezes.lista[this.fezes.lista.length - 1];
      if (this.pontos.length) this.pontosNasFezes(w, f.x, f.y);
    }
  }
  // A célula d'água pura (sem soluto) mais alta no casco ou encostada nele (a poça baixa de cima).
  aguaMaisAlta(w, pura) {
    const cx = this.cx, cy = this.cy;
    let melhor = -1, by = 1e9, bd = 1e9;
    const ver = (dx, dy) => {
      const x = cx + dx, y = cy + dy;
      if (!this.aguaEm(w, x, y)) return;
      const i = w.index(x, y);
      if (pura && w.solk[i]) return;
      if (y < by || (y === by && Math.abs(dx) < bd)) { by = y; bd = Math.abs(dx); melhor = i; }
    };
    for (let k = 0; k < DISCO.length; k += 2) ver(DISCO[k], DISCO[k + 1]);
    for (let k = 0; k < ANEL.length; k += 2) ver(ANEL[k], ANEL[k + 1]);
    return melhor;
  }
  tirarAgua(w, i) {
    w.mat[i] = M.AR; w.wat[i] = 0; w.vx[i] = w.vy[i] = 0; w.anchor[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
    w.bio?.definir(i, 0, 0); w.bio?.definirEps(i, 0);
    w.cr[i] = w.cg[i] = w.cb[i] = 0;
    w.poreVersion++;
    const W = w.width, x = i % W, y = Math.floor(i / W) + w.top;
    w.touch(x, y);
  }

  // ---------- Órgãos ----------
  orgaos(w) {
    // O plastrão enche de ar sozinho fora da água, se não guarda gás.
    const p = this.plastrao;
    if (!this.submerso && (p.carga === C_AR || p.carga === VAZIO) && p.ar < K.AR_DOSE * K.AR_DOSES) { p.ar++; p.carga = C_AR; }
    // Aspirar vale para os dois órgãos: o colóforo puxa a colônia ou a água que encosta; o plastrão,
    // o gás do bolsão (ou do ar) em que o corpo está.
    if (this.entrada.aspira) { this.aspirar(w); this.aspirarGas(w); }
    // B2: a boca (depois do colóforo, que leva primeiro a colônia do arsenal).
    this.comer(w);
    this.esfregar(w);
  }
  aspirar(w) {
    const c = this.coloforo;
    // Carga biológica: a colônia do arsenal (ou o Trichoderma) que encosta, uma espécie por vez.
    if (c.carga === VAZIO || c.carga === C_VIDA) {
      const cap = K.DOSE_CEL * K.DOSES;
      for (let n = 0; n < K.ASPIRA_VIDA && c.celulas < cap; n++) {
        const i = this.colonia(w, c.carga === C_VIDA ? c.especie : 0);
        if (i < 0) break;
        if (c.carga === VAZIO) { c.carga = C_VIDA; c.especie = especieCarga(w.solk[i]); c.sol = w.sol[i]; c.celulas = 0; }
        this.tirarVida(w, i); c.celulas++;
      }
      if (c.carga === C_VIDA) return;
    }
    // Água: puxa a que encosta (até a capacidade).
    const cap = K.DOSE * K.DOSES * P.W_AGUA;
    // Fase da água: o ácido (do lago de ácido) entra se o colóforo está vazio e não há água pura
    // encostada, ou se ele já leva ácido. O colóforo alcança ASPIRA_R células além do casco: da margem,
    // aspira sem encostar (encostar no ácido ainda fere; aspirar, não).
    if (c.carga === C_ACIDO || (c.carga === VAZIO && this.aguaMaisAlta(w, true) < 0)) {
      const entrada = this.acidoPerto(w);
      // Puxa pela margem e o nível do lago baixa por cima: as células que saem são as da superfície
      // do corpo de ácido ligado à margem, as mais perto dela primeiro (o motor não reenche sozinho a
      // beira rasa encostada na parede; sem isto, o colóforo só pega a pontinha que alcança).
      const topo = entrada < 0 ? [] : this.superficieAcida(w, entrada, K.ASPIRA);
      for (let n = 0; n < topo.length && c.agua < cap; n++) {
        const i = topo[n];
        const a = Math.min(w.wat[i], cap - c.agua), s = w.sol[i];
        if (a < w.wat[i]) w.wat[i] -= a;
        else this.tirarAgua(w, i);
        c.forca = Math.round((c.forca * c.agua + s * a) / (c.agua + a));
        c.agua += a; c.carga = C_ACIDO; w.ledger.coloforo += a;
      }
      if (c.carga === C_ACIDO) return;
    }
    if (c.carga !== VAZIO && c.carga !== C_AGUA) return;
    for (let n = 0; n < K.ASPIRA && c.agua < cap; n++) {
      const i = this.aguaMaisAlta(w, true);
      if (i < 0) break;
      const a = Math.min(w.wat[i], cap - c.agua);
      if (a < w.wat[i]) { w.wat[i] -= a; }
      else this.tirarAgua(w, i);
      c.agua += a; c.carga = C_AGUA; w.ledger.coloforo += a;
    }
  }
  // Célula de colônia que dá para carregar (da espécie dada, ou qualquer uma se 0), a até ASPIRA_R
  // células do casco (a mais perto primeiro); -1 se não houver.
  colonia(w, especie) {
    const cx = this.cx, cy = this.cy;
    for (let k = 0; k < ALCANCE.length; k += 2) {
      const x = cx + ALCANCE[k], y = cy + ALCANCE[k + 1];
      if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) continue;
      const i = w.index(x, y);
      if (w.mat[i] !== M.VIDA) continue;
      const e = especieCarga(w.solk[i]);
      if (e && (!especie || e === especie)) return i;
    }
    return -1;
  }
  // As n células mais altas do corpo de ácido ligado a i (a superfície; as mais longe de i primeiro:
  // a margem, onde o colóforo puxa, é a última a secar em cada linha).
  superficieAcida(w, i0, n) {
    const W = w.width, vis = new Set([i0]), fila = [i0], acida = j => w.mat[j] === M.AGUA && w.solk[j] === SOL.ACIDO && w.sol[j] > 0;
    let topo = [];
    for (let q = 0; q < fila.length && q < K.ACIDO_CORPO; q++) {
      const i = fila[q], y = Math.floor(i / W);
      if (!topo.length || y < topo[0].y) topo = [{ i, y }]; else if (y === topo[0].y) topo.push({ i, y });
      for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < w.mat.length && !vis.has(j) && acida(j)) { vis.add(j); fila.push(j); }
    }
    const x0 = i0 % W;
    topo.sort((a, b) => Math.abs(b.i % W - x0) - Math.abs(a.i % W - x0) || a.i - b.i);
    return topo.slice(0, n).map(t => t.i);
  }
  // Célula de água ácida a até ACIDO_R células do casco (a mais alta: a da superfície); -1 se não houver.
  acidoPerto(w) {
    const cx = this.cx, cy = this.cy;
    let melhor = -1, by = 1e9;
    for (let k = 0; k < ALCANCE_ACIDO.length; k += 2) {
      const x = cx + ALCANCE_ACIDO[k], y = cy + ALCANCE_ACIDO[k + 1];
      if (y >= by || !this.aguaEm(w, x, y)) continue;
      const i = w.index(x, y);
      if (w.solk[i] === SOL.ACIDO && w.sol[i] > 0 && w.wat[i] > 0) { melhor = i; by = y; }
    }
    return melhor;
  }
  // A célula de colônia sai da grade (para o colóforo, a boca ou o corpo). Só a colônia vizinha passa
  // a depender do próprio apoio (presa ao que encosta, fica; solta no vazio, vira detrito); o solo
  // pintado em volta continua ancorado. Tirar uma célula de colônia não é golpe no solo (E1,
  // 07/12/2026: andando no teto, o grudar soltava a âncora do beiral, que se desfazia em grãos).
  tirarVida(w, i) {
    const W = w.width, x = i % W, y = w.top + Math.floor(i / W);
    if (w.cargas) w.cargas.marca[i] = 0;
    w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.anchor[i] = 0; w.wat[i] = 0; w.flags[i] = 0;
    w.cr[i] = w.cg[i] = w.cb[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, W, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!w.inside(x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy);
      if (w.anchor[j] && w.mat[j] === M.VIDA) { w.anchor[j] = 0; w.touch(x + dx, y + dy); }
    }
  }
  // Plastrão: o gás do bolsão em que o corpo está (célula de gás no casco ou encostada) ou do ar
  // (densidade acima de GAS_AR_MIN na célula de ar do corpo). Um gás por vez: com ar (ou vazio),
  // o primeiro gás que aparece troca o ar; com gás, só o mesmo gás.
  aspirarGas(w) {
    const p = this.plastrao, cap = K.GAS_DOSE * K.GAS_DOSES, cx = this.cx, cy = this.cy;
    const guarda = t => {
      if (p.carga !== t) { p.carga = t; p.ar = 0; p.gas = 0; }
      p.gas++; w.gasLedger.plastrao = (w.gasLedger.plastrao || 0) + 1;
    };
    for (let n = 0; n < K.ASPIRA_GAS; n++) {
      const g = p.carga >= C_METANO ? p.carga : 0;
      if (g && p.gas >= cap) return;
      let achou = false;
      for (const L of [DISCO, ANEL]) {
        for (let k = 0; k < L.length && !achou; k += 2) {
          const x = cx + L[k], y = cy + L[k + 1];
          if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) continue;
          const i = w.index(x, y);
          if (w.mat[i] !== M.GAS) continue;
          const t = GAS_DE[w.solk[i]];
          if (!t || (g && t !== g)) continue;
          w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.vx[i] = w.vy[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
          w.poreVersion++; w.touch(x, y);
          guarda(t); achou = true;
        }
        if (achou) break;
      }
      if (achou) continue;
      const air = w.parts?.reactions?.air, a = air ? air.cell(w, cx, cy) : -1;
      if (a < 0) return;
      if ((!g || g === C_METANO) && air.f[a] >= K.GAS_AR_MIN) {
        air.f[a] -= P.AIR_PUFF; air.d[a] = Math.max(0, air.d[a] - P.AIR_PUFF); w.gasLedger.escapou--; guarda(C_METANO);
      } else if ((!g || g === C_CO2) && air.k[a] >= K.GAS_AR_MIN) {
        air.k[a] -= P.AIR_PUFF; w.gasLedger.escapou--; guarda(C_CO2);
      } else return;
    }
  }
  doses(o) {
    if (o === COLOFORO) {
      const c = this.coloforo;
      return c.carga === C_VIDA ? Math.ceil(c.celulas / K.DOSE_CEL) : Math.ceil(c.agua / (K.DOSE * P.W_AGUA));
    }
    const p = this.plastrao;
    return p.carga === C_AR ? Math.floor(p.ar / K.AR_DOSE) : p.carga >= C_METANO ? Math.ceil(p.gas / K.GAS_DOSE) : 0;
  }
  maxDoses(o) { return o === COLOFORO ? K.DOSES : this.plastrao.carga >= C_METANO ? K.GAS_DOSES : K.AR_DOSES; }
  // Ponto de saída de um tiro na direção (vx, vy): logo fora do casco, se estiver livre.
  boca(w, vx, vy) {
    const cx = this.cx, cy = this.cy, n = Math.max(1, isqrt(vx * vx + vy * vy));
    const x = cx + Math.round(vx * (R + 1) / n), y = cy + Math.round(vy * (R + 1) / n);
    return w.inside(x, y) && w.mat[w.index(x, y)] === M.AR ? [x, y] : [cx, cy];
  }
  disparar(w, orgao, vx, vy) {
    if (!w.parts || (!vx && !vy)) return;
    if (vx) this.face = sign(vx);
    if (orgao === COLOFORO) {
      const c = this.coloforo;
      if (this.jato) return;
      if (c.carga === C_VIDA && c.celulas && w.cargas) {
        // Jato de microcolônias: uma dose da carga, que assenta e vira colônia.
        [vx, vy] = limitar(vx, vy, K.VIDA_V);
        this.jato = { vx, vy, celulas: Math.min(c.celulas, K.DOSE_CEL), tiques: K.JATO, n: 0, colonia: w.cargas.nova(w, c.especie, c.sol, 'jato') };
        this.atirou();
        return;
      }
      if (c.carga === C_ACIDO && c.agua) {
        // O ácido sai como a cápsula de ácido do lançador (CARGA.ACIDO), com uma dose do colóforo e a
        // força que ele tem (diluído sai diluído).
        const agua = Math.min(c.agua, K.DOSE * P.W_AGUA);
        [vx, vy] = limitar(vx, vy, K.AR_V);
        const [x, y] = this.boca(w, vx, vy);
        if (w.parts.lancarDose(w, x, y, vx, vy, CARGA.ACIDO, agua, c.forca) < 0) return;
        c.agua -= agua; w.ledger.coloforo -= agua;
        if (!c.agua) { c.carga = VAZIO; c.forca = 0; }
        this.atirou();
        return;
      }
      if (c.carga !== C_AGUA || !c.agua) return;
      [vx, vy] = limitar(vx, vy, K.JATO_V);
      const agua = Math.min(c.agua, K.DOSE * P.W_AGUA);
      this.jato = { vx, vy, agua, tiques: K.JATO, n: 0 };
      this.atirou();
    } else if (orgao === PLASTRAO) {
      const p = this.plastrao;
      if (p.carga >= C_METANO && p.gas) { this.dispararGas(w, vx, vy); return; }
      if (p.carga !== C_AR || p.ar < K.AR_DOSE) return;
      p.ar -= K.AR_DOSE;
      [vx, vy] = limitar(vx, vy, K.AR_V);
      const [x, y] = this.boca(w, vx, vy);
      // O mesmo projétil de ar comprimido do lançador do M3 (explosão, clarão, tremor, dureza).
      w.parts.launch(w, x, y, vx, vy, CARGA.AR);
      this.atirou();
    }
  }
  // Uma dose de gás: metano e CO₂ saem em bolha (estoura em nuvem no ar, onde bater); a fosfina
  // acende ao sair e estoura em faíscas na boca (o gás dela queima ali).
  dispararGas(w, vx, vy) {
    const p = this.plastrao, n = Math.min(p.gas, K.GAS_DOSE);
    p.gas -= n; w.gasLedger.plastrao -= n; this.atirou();
    [vx, vy] = limitar(vx, vy, K.GAS_V);
    const [x, y] = this.boca(w, vx, vy);
    if (p.carga === C_FOSFINA) { w.gasLedger.queimado += n; this.faiscas(w, x, y, vx, vy, n * K.FOSFINA_FAISCAS); }
    else if (w.parts.launch(w, x, y, vx, vy, p.carga === C_CO2 ? CARGA.CO2 : CARGA.METANO, n) < 0) w.parts.nuvem(w, x, y, p.carga === C_CO2 ? SOL.CO2 : 0, n);
    if (!p.gas) p.carga = VAZIO;
  }
  // Faíscas da fosfina que acende na boca: as mesmas brasas do lançador, num leque na direção (vx, vy).
  faiscas(w, x, y, vx, vy, n) {
    const len = Math.max(1, isqrt(vx * vx + vy * vy));
    for (let q = 0; q < n; q++) {
      const h = hash(w.seed, w.tick, q, 506), s = P.SPARK_SPEED + (h % P.SPARK_SPEED);
      const jx = ((h >>> 8) % 257) - 128, jy = ((h >>> 17) % 257) - 128;
      const k = w.parts.spawn(x * ONE + HALF, y * ONE + HALF, Math.trunc(vx * s / len) + jx * 2, Math.trunc(vy * s / len) + jy * 2, KIND.FAISCA);
      if (k < 0) return;
      const pt = w.parts;
      pt.life[k] = P.SPARK_LIFE + (h >>> 20) % P.SPARK_LIFE_VAR;
      pt.glow[k] = 255; pt.cr[k] = 255; pt.cg[k] = 214 + ((h >>> 8) & 31); pt.cb[k] = 120 + ((h >>> 14) & 63);
    }
  }
  // O jato sai em K.JATO tiques: gotas de água do colóforo (a matéria vem dele; nada é criado).
  jatoPasso(w) {
    const j = this.jato;
    if (!j) return;
    if (j.colonia) { this.jatoVida(w, j); return; }
    const c = this.coloforo, porTique = Math.ceil(j.agua / (P.W_AGUA * j.tiques));
    const [x, y] = this.boca(w, j.vx, j.vy);
    // Só desenho (desenho.js): o leque largo sai da boca junto, no 1º tique.
    if (!j.n) w.desenho?.leque(w, x, y, j.vx, j.vy, FX.AGUA);
    for (let q = 0; q < porTique && j.agua > 0 && c.agua > 0; q++) {
      const h = hash(w.seed, w.tick, j.n++, 504), s = K.JATO_ESPALHA;
      const a = Math.min(P.W_AGUA, j.agua, c.agua);
      if (!this.gota(w, x, y, j.vx + (h % (2 * s + 1)) - s, j.vy + ((h >>> 11) % (2 * s + 1)) - s, a, h)) { j.agua = 0; break; }
      j.agua -= a; c.agua -= a; w.ledger.coloforo -= a;
    }
    if (--j.tiques <= 0 || j.agua <= 0) this.jato = null;
    if (!c.agua) c.carga = VAZIO;
  }
  // O jato de microcolônias: as células da dose saem em K.JATO tiques, cada uma uma partícula de
  // colônia que leva a colônia nova junto (cargas.js).
  jatoVida(w, j) {
    const c = this.coloforo, porTique = Math.ceil(j.celulas / j.tiques), [x, y] = this.boca(w, j.vx, j.vy);
    for (let q = 0; q < porTique && j.celulas > 0 && c.celulas > 0; q++) {
      const h = hash(w.seed, w.tick, j.n++, 507), s = K.JATO_ESPALHA;
      if (!this.microcolonia(w, x, y, j.vx + (h % (2 * s + 1)) - s, j.vy + ((h >>> 11) % (2 * s + 1)) - s, j.colonia)) { j.celulas = 0; break; }
      j.celulas--; c.celulas--;
    }
    if (--j.tiques <= 0 || j.celulas <= 0) this.jato = null;
    if (!c.celulas) c.carga = VAZIO;
  }
  // Uma partícula de colônia (uma célula da carga) em (x, y), com velocidade (vx, vy), da colônia col.
  microcolonia(w, x, y, vx, vy, col) {
    const k = w.parts.spawn(x * ONE + HALF, y * ONE + HALF, vx, vy);
    if (k < 0) return false;
    const pt = w.parts, c = this.coloforo, cor = corEspecie(c.especie, c.sol);
    pt.mat[k] = M.VIDA; pt.sol[k] = c.sol; pt.solk[k] = c.especie;
    pt.cr[k] = cor[0]; pt.cg[k] = cor[1]; pt.cb[k] = cor[2];
    w.cargas.voa(pt, k, col);
    // Só desenho: onde a dose bater, a explosão de esporos (desenho.js, ESPOROS).
    w.desenho?.marcar(pt.id[k], this.jato);
    return true;
  }
  // Solta n células da carga em volta do corpo (descarga, esvaziar, morrer), como colônia nova.
  soltarVida(w, n, vx0, vy0, v, tipo) {
    const c = this.coloforo;
    if (!w.parts || !w.cargas || c.carga !== C_VIDA) return 0;
    const col = w.cargas.nova(w, c.especie, c.sol, tipo);
    let solto = 0;
    for (let q = 0; solto < n && c.celulas > 0 && q < 8 * K.DOSE_CEL * K.DOSES; q++) {
      const h = hash(w.seed, w.tick, q, 508);
      const dx = (h & 511) - 256, dy = ((h >>> 9) & 511) - 256, len = isqrt(dx * dx + dy * dy);
      if (len < 16 || len > 256) continue;
      const s = (v >> 1) + ((h >>> 18) % Math.max(1, v >> 1)), [x, y] = this.boca(w, dx, dy);
      if (!this.microcolonia(w, x, y, vx0 + Math.trunc(dx * s / len), vy0 + Math.trunc(dy * s / len), col)) break;
      c.celulas--; solto++;
    }
    if (!c.celulas) c.carga = VAZIO;
    return solto;
  }
  // O gás do plastrão sai todo (esvaziar, morrer): metano e CO₂ viram nuvem em volta do corpo; a
  // fosfina acende ao sair (faíscas).
  soltarGas(w) {
    const p = this.plastrao;
    if (p.carga >= C_METANO && p.gas && w.parts) {
      w.gasLedger.plastrao -= p.gas;
      if (p.carga === C_FOSFINA) { w.gasLedger.queimado += p.gas; this.faiscas(w, this.cx, this.cy - R - 1, 0, -256, p.gas * K.FOSFINA_FAISCAS); }
      else w.parts.nuvem(w, this.cx, this.cy, p.carga === C_CO2 ? SOL.CO2 : 0, p.gas);
    }
    p.gas = 0; p.ar = 0; p.carga = VAZIO;
  }
  // ---------- Esfregar e gota-mina (carga biológica) ----------
  // Ar encostado no casco (no anel em volta dele; L = ALCANCE para a mina, um pouco mais longe) junto
  // de uma superfície: a raiz primeiro (é assim que se inocula a raiz), depois qualquer sólido, depois
  // a colônia que ele já está pondo. Devolve as candidatas em ordem (as de baixo primeiro na mesma
  // prioridade).
  encostadas(w, col = null, L = ANEL) {
    const cx = this.cx, cy = this.cy, out = [];
    for (let k = 0; k < L.length; k += 2) {
      const x = cx + L[k], y = cy + L[k + 1];
      if (!w.inside(x, y) || w.mat[w.index(x, y)] !== M.AR) continue;
      let p = 0;
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy), m = w.mat[j];
        if (m === M.RAIZ) p = Math.max(p, 3);
        else if (substrato(m)) p = Math.max(p, 2);
        else if (col && m === M.VIDA && w.cargas?.marca[j] === col.especie && col.celulas.includes(j)) p = Math.max(p, 1);
      }
      if (p) out.push([p, y, -Math.abs(x - cx), x]);
    }
    out.sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2] || a[3] - b[3]);
    return out;
  }
  // Segurando Esfregar com carga biológica e encostado numa superfície: uma célula a cada ESFREGA
  // tiques, no ar encostado nela (devagar e com precisão).
  esfregar(w) {
    const c = this.coloforo;
    if (!this.entrada.esfrega || c.carga !== C_VIDA || !c.celulas || !w.cargas) { this.esfrego = null; return; }
    if (w.tick % K.ESFREGA) return;
    if (!this.esfrego?.viva || this.esfrego.especie !== c.especie) this.esfrego = w.cargas.nova(w, c.especie, c.sol, 'esfrega');
    const alvo = this.encostadas(w, this.esfrego)[0];
    if (!alvo) return;
    w.cargas.por(w, this.esfrego, alvo[3], alvo[1]);
    if (!--c.celulas) c.carga = VAZIO;
  }
  // Gota-mina: uma dose fica parada aos pés (na superfície encostada) e só age depois de CARGAS.MINA tiques.
  mina(w) {
    const c = this.coloforo;
    if (c.carga !== C_VIDA || !c.celulas || !w.cargas || this.modo === AR) return;
    const n = Math.min(c.celulas, K.DOSE_CEL), col = w.cargas.nova(w, c.especie, c.sol, 'mina', CG.MINA);
    for (let q = 0; q < n; q++) {
      const alvo = this.encostadas(w, col, ALCANCE)[0];
      if (!alvo) break;
      w.cargas.por(w, col, alvo[3], alvo[1]);
      c.celulas--;
    }
    if (!c.celulas) c.carga = VAZIO;
  }
  // Uma gota (partícula de água) com `a` unidades de água, em (x, y), com velocidade (vx, vy).
  gota(w, x, y, vx, vy, a, h) {
    const k = w.parts.spawn(x * ONE + HALF, y * ONE + HALF, vx, vy);
    if (k < 0) return false;
    const pt = w.parts;
    pt.mat[k] = M.AGUA; pt.wat[k] = a;
    const pal = w.palette?.[M.AGUA];
    if (pal?.length) { const c = 3 * ((h >>> 20) % (pal.length / 3)); pt.cr[k] = pal[c]; pt.cg[k] = pal[c + 1]; pt.cb[k] = pal[c + 2]; }
    else { pt.cr[k] = 102; pt.cg[k] = 173; pt.cb[k] = 184; }
    // O ácido do colóforo sai ácido (na força que tem).
    if (this.coloforo.carga === C_ACIDO && this.coloforo.forca) { pt.solk[k] = SOL.ACIDO; pt.sol[k] = this.coloforo.forca; pt.cr[k] = 204; pt.cg[k] = 178; pt.cb[k] = 236; }
    // Só desenho: onde o jato bater, o espirro de balde (desenho.js, ESPIRRO).
    if (this.jato && !this.jato.colonia) w.desenho?.marcar(pt.id[k], this.jato);
    return true;
  }
  // Solta `agua` unidades em gotas em volta do corpo (esvaziar, morrer, descarga), com velocidade
  // radial até v e um empurrão (vx0, vy0).
  soltarAgua(w, agua, vx0, vy0, v) {
    if (!w.parts) return 0;
    const cx = this.cx, cy = this.cy;
    let solto = 0;
    for (let n = 0; agua > 0 && n < 4 * K.DOSE * K.DOSES; n++) {
      const h = hash(w.seed, w.tick, n, 505);
      const dx = (h & 511) - 256, dy = ((h >>> 9) & 511) - 256, len = isqrt(dx * dx + dy * dy);
      if (len < 16 || len > 256) continue;
      const s = (v >> 1) + ((h >>> 18) % Math.max(1, v >> 1));
      const a = Math.min(P.W_AGUA, agua);
      const [x, y] = this.boca(w, dx, dy);
      if (!this.gota(w, x, y, vx0 + Math.trunc(dx * s / len), vy0 + Math.trunc(dy * s / len), a, h)) break;
      agua -= a; solto += a;
    }
    this.coloforo.agua -= solto; w.ledger.coloforo -= solto;
    return solto;
  }
  descarregar(w) {
    const c = this.coloforo;
    this.sacode = 8;
    if (c.carga === C_VIDA) { this.soltarVida(w, Math.min(c.celulas, K.DOSE_CEL), this.vx >> 1, this.vy >> 1, K.DESCARGA_V, 'descarga'); return; }
    if ((c.carga !== C_AGUA && c.carga !== C_ACIDO) || !c.agua) return;
    this.soltarAgua(w, Math.min(c.agua, K.DOSE * P.W_AGUA), this.vx >> 1, this.vy >> 1, K.DESCARGA_V);
    if (!c.agua) c.carga = VAZIO;
  }
  esvaziar(w, orgao) {
    if (orgao === COLOFORO) {
      const c = this.coloforo;
      if (c.carga === C_VIDA) { this.soltarVida(w, c.celulas, 0, 160, 200, 'descarga'); return; }
      if (c.agua) this.soltarAgua(w, c.agua, 0, 160, 200);
      if (!c.agua) c.carga = VAZIO;
    } else if (orgao === PLASTRAO) this.soltarGas(w);
  }
}

// Trajetória prevista do salto (só a física do voo, sem o giro): pontos (x, y em células) a cada
// `passo` tiques, até bater em algo ou encostar na água. Usada pela mira; é a mesma conta de `voar`.
export function trajetoria(w, col, vx, vy, max = 90, passo = 2) {
  [vx, vy] = limitar(vx, vy, K.SALTO_V);
  let x = col.x, y = col.y;
  const pts = [];
  for (let t = 1; t <= max; t++) {
    vy += K.G;
    vx -= (vx * K.ARRASTO) >> 8; vy -= (vy * K.ARRASTO) >> 8;
    vx = Math.max(-K.VMAX, Math.min(K.VMAX, vx)); vy = Math.max(-K.VMAX, Math.min(K.VMAX, vy));
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vy)) / ONE));
    for (let s = 1; s <= n; s++) {
      const nx = x + Math.trunc(vx * s / n) - Math.trunc(vx * (s - 1) / n), ny = y + Math.trunc(vy * s / n) - Math.trunc(vy * (s - 1) / n);
      if ((nx >> 8 !== x >> 8 || ny >> 8 !== y >> 8) && (col.ocupa(w, nx >> 8, ny >> 8) || col.aguaNoCasco(w, nx >> 8, ny >> 8))) { pts.push(x >> 8, y >> 8); return pts; }
      x = nx; y = ny;
    }
    if (t % passo === 0) pts.push(x >> 8, y >> 8);
  }
  return pts;
}
