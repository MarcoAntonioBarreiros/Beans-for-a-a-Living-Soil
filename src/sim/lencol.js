import { M, P, CAP, CONDUCT, CLIMA as K } from './params.js';
import { transform } from './water.js';
import { solDaHora } from './clima.js';

// C1 Parte C, C2 e C4: os lençóis (docs/clima-c1.md). Um lençol é água acumulada em cima de uma camada
// que deixa passar pouco, que sobe por linhas: a cada linha, o solo vai ao máximo que guarda e os
// poros, as galerias e as câmaras viram água livre (os lagos). O nível é plano (a água se acomoda por
// baixo, de um lado ao outro da fase; segue a ondulação da camada de baixo). Dois na fase:
//
// - O do fundo (C2). O fundo da fase não é o fim do solo: abaixo dele há um subsolo virtual que guarda
//   água (até LENCOL.SUB por coluna) e drena devagar para o fundo do perfil. A água que sai pelo fundo
//   da fase (o dreno, na região; o fim das colunas, fora dela) entra no subsolo. Numa chuva longa ela
//   chega mais rápido do que ele drena: o subsolo enche e o que passa do cheio encharca a fase de baixo
//   para cima. O dreno do fundo sobe com ele (fica logo acima) e as colunas de fora da região terminam
//   nele.
// - O suspenso (C2 e C4), sobre o pé-de-grade: o pé deixa passar pouco; o que chega em cima dele fica
//   ali e sobe (a água que estava logo acima do lençol, na região, e a que desce pelas colunas de fora
//   dela). Não tem subsolo: tudo o que guarda sobe em linhas. Ele baixa pelo que o pé deixa passar (no
//   direto, os bioporos atravessam o pé; no convencional, o pé fica logo abaixo da camada revolvida e
//   segura mais), e essa água vai para o lençol do fundo.
//
// Quando o que guarda não chega mais, a linha de cima volta: a água livre e o que o solo tem acima da
// capacidade de campo voltam para o que ele guarda (e drenam). Livro-caixa: o que os lençóis guardam é
// água do mundo (World.totalWater, por Clima.emTransito); o que o subsolo drena sai em `drenada`.
//
// Inteiros e na ordem das linhas: a mesma semente e as mesmas ações dão o mesmo resultado.

const solo = m => CAP[m] > 0 && m !== M.RAIZ;
const TETO = new Uint8Array(32), CC = new Uint8Array(32);
for (let m = 0; m < CAP.length; m++) {
  TETO[m] = m === M.ARGILA ? P.MUD_WATER - 1 : CAP[m];
  CC[m] = Math.min((CAP[m] * K.CC) >> 8, TETO[m]);
}

// Uma célula do lençol: quanto falta para encharcar; encharca (o solo vai ao teto, o poro vira água
// livre; devolve a água usada); volta (a água livre e o que passa da capacidade de campo; devolve).
const aberta = (w, i) => w.mat[i] === M.AR || (w.mat[i] === M.AGUA && !w.anchor[i]);
function faltaEm(w, i) {
  const m = w.mat[i];
  if (solo(m)) return Math.max(0, TETO[m] - w.wat[i]);
  if (m === M.AR) return P.W_AGUA;
  if (m === M.AGUA && !w.anchor[i]) return P.W_AGUA - w.wat[i];
  return 0;
}
function encherEm(w, x, y, i) {
  const m = w.mat[i];
  let t = 0;
  if (solo(m)) t = Math.max(0, TETO[m] - w.wat[i]);
  else if (m === M.AR) { t = P.W_AGUA; w.wat[i] = 0; w.vx[i] = 0; w.vy[i] = 0; w.anchor[i] = 0; transform(w, x, y, M.AGUA); }
  else if (m === M.AGUA && !w.anchor[i]) t = P.W_AGUA - w.wat[i];
  if (t > 0) { w.wat[i] += t; w.touch(x, y); }
  return Math.max(0, t);
}
function esvaziarEm(w, x, y, i) {
  const m = w.mat[i];
  if (solo(m)) {
    if (w.wat[i] <= CC[m]) return 0;
    const t = w.wat[i] - CC[m]; w.wat[i] = CC[m]; w.touch(x, y); return t;
  }
  if (m === M.AGUA && !w.anchor[i]) { const t = w.wat[i]; w.wat[i] = 0; w.vx[i] = w.vy[i] = 0; transform(w, x, y, M.AR); return t; }
  return 0;
}

export class Lencol {
  // op.piso: a camada de baixo, por coluna (Int16Array) ou a mesma em todas (número): a primeira linha
  // que o lençol não enche. op.alto: a linha mais alta que ele pode encher, por coluna (a superfície;
  // o do fundo, até o pé). op.x0/x1: as colunas. op.max: a capacidade do subsolo. op.ralo (o do fundo):
  // o dreno da fase, que sobe com ele. op.suspenso: o sobre o pé (sem subsolo); op.passa: quanto o pé
  // deixa passar, /256 por tique por coluna, para op.abaixo (o lençol do fundo; sem ele, sai pelo fundo).
  constructor(w, op) {
    const W = w.width;
    this.x0 = op.x0; this.x1 = op.x1;
    this.piso = typeof op.piso === 'number' ? new Int16Array(W).fill(op.piso) : op.piso;
    this.fim = typeof op.piso === 'number' ? op.piso : -1;
    this.sup = op.sup ?? null;
    let lim = 1 << 14;
    for (let x = this.x0; x <= this.x1; x++) lim = Math.min(lim, this.piso[x] - (op.alto ? op.alto[x] : w.top));
    this.limite = Math.max(0, lim);
    this.n = 0; this.s = 0; this.sN = 0;
    this.max = op.max ?? 0;
    this.ralo = op.ralo ?? null;
    this.base = this.ralo ? [this.ralo.y0, this.ralo.y1] : null;
    this.suspenso = !!op.suspenso;
    this.passa = op.passa ?? 0;
    this.abaixo = op.abaixo ?? null;
    // op.bolso (o suspenso): a câmara ou a galeria que entra um pouco no pé e fecha embaixo (ar até
    // BOLSO linhas abaixo do piso e depois solo) é o fundo do lago: a primeira linha enche o bolso junto
    // (senão a água ficaria boiando sobre o ar). O que não fecha (a galeria que atravessa o pé) fica.
    this.chao = null;
    if (op.bolso) {
      this.chao = Int16Array.from(this.piso);
      for (let x = this.x0; x <= this.x1; x++) {
        let y = this.piso[x], c = 0;
        while (c < K.LENCOL.BOLSO && y < w.top + w.height - 1 && aberta(w, w.index(x, y))) { y++; c++; }
        if (c && c < K.LENCOL.BOLSO && !aberta(w, w.index(x, y)) && w.mat[w.index(x, y)] !== M.GAS) this.chao[x] = y;
      }
    }
    this.contas = { recebeu: 0, profundo: 0, passou: 0, subiu: 0, desceu: 0, recarga: 0, tirada: 0 };
  }
  get colunas() { return this.x1 - this.x0 + 1; }
  // A primeira linha do lençol na coluna x (o piso, se ele não subiu).
  topoEm(x) { return this.piso[x] - this.n; }
  // Onde a água dele acaba embaixo na coluna x: o piso, ou o fundo do bolso (com o lençol de pé).
  chaoEm(x) { return this.n && this.chao ? this.chao[x] : this.piso[x]; }
  // A linha y da coluna x é do lençol?
  dentro(x, y) { return x >= this.x0 && x <= this.x1 && y >= this.piso[x] - this.n && y < this.chaoEm(x); }
  // O nível, em células: positivo = linhas encharcadas acima da camada de baixo; no do fundo, negativo
  // = abaixo do fundo da fase, no subsolo (pelo quanto ele está cheio, de 0 a −PROF).
  nivel() {
    if (this.n || !this.max) return this.n;
    return -Math.round(K.LENCOL.PROF * Math.max(0, this.max - this.s) / this.max);
  }
  receber(n, nN = 0) { if (n > 0) { this.s += n; this.contas.recebeu += n; } this.sN += nN; }

  run(w, clima) {
    const L = K.LENCOL;
    if (this.suspenso) {
      // O suspenso: a água logo acima dele, na região, vem para ele; o pé deixa passar o seu tanto.
      this.drenarRegiao(w);
      const sai = Math.min(this.s, (this.passa * this.colunas) >> 8);
      if (sai) {
        const nN = this.s ? Math.floor(this.sN * sai / this.s) : 0;
        this.s -= sai; this.sN -= nN; this.contas.passou += sai;
        if (this.abaixo) this.abaixo.receber(sai);
        else { w.ledger.drenada += sai; clima.contas.drenada += sai; }
        if (nN) { if (w.nitro) w.nitro.lixiviado += nN; clima.contas.nDrenado += nN; }
      }
    } else {
      // O subsolo drena para o fundo do perfil (mais depressa com a fase encharcada em cima).
      let sai = Math.floor(this.s * L.SAI / 65536) + this.n * L.SAI_LINHA;
      if (this.s > 0 && !sai) sai = 1;
      sai = Math.min(sai, this.s);
      if (sai) { this.s -= sai; w.ledger.drenada += sai; clima.contas.drenada += sai; this.contas.profundo += sai; }
      if (this.sN) { if (w.nitro) w.nitro.lixiviado += this.sN; clima.contas.nDrenado += this.sN; this.sN = 0; }
    }
    if (w.tick % L.PERIODO === 0) this.acomodar(w, L.LINHAS);
  }
  // Na região, as FUNDO linhas logo acima do lençol suspenso: a água livre vem toda; o solo, DRENA/256
  // do que passa da capacidade de campo (como o dreno do fundo), com o nitrato na proporção.
  drenarRegiao(w) {
    const B = w.bio, x0 = Math.max(this.x0, w.ax), x1 = Math.min(this.x1, w.ax + w.aw - 1), ya = w.ay, yb = w.ay + w.ah - 1;
    for (let x = x0; x <= x1; x++) {
      const t0 = this.piso[x] - this.n;
      for (let y = Math.max(ya, t0 - K.FUNDO, this.sup ? this.sup[x] : 0); y <= Math.min(yb, t0 - 1); y++) {
        const i = w.index(x, y), m = w.mat[i];
        let sai = 0;
        if (m === M.AGUA) { if (w.anchor[i]) continue; sai = w.wat[i]; }
        else if (solo(m) && w.wat[i] > CC[m]) sai = Math.max(1, ((w.wat[i] - CC[m]) * K.DRENA) >> 8);
        if (!sai) continue;
        const n = m === M.AGUA ? B.no3[i] : Math.floor(B.no3[i] * sai / w.wat[i]);
        B.no3[i] -= n; this.sN += n;
        w.wat[i] -= sai; w.touch(x, y);
        if (m === M.AGUA && !w.wat[i]) { w.vx[i] = w.vy[i] = 0; transform(w, x, y, M.AR); }
        this.s += sai; this.contas.recebeu += sai;
      }
    }
  }
  // Sobe (o que passa do cheio enche a próxima linha) ou desce (o que guarda baixou da folga) até n
  // linhas.
  acomodar(w, n) {
    for (let k = 0; k < n && this.n < this.limite && this.s > this.max; k++) {
      if (this.s - this.max < this.falta(w, this.n)) break;
      this.s -= this.encher(w, this.n);
      this.n++; this.contas.subiu++;
    }
    const folga = (this.max * K.LENCOL.FOLGA) >> 8;
    for (let k = 0; k < n && this.n > 0 && this.s <= this.max - folga; k++) {
      this.n--; this.contas.desceu++;
      this.s += this.esvaziar(w, this.n);
    }
    this.moverRalo();
  }
  moverRalo() {
    if (!this.ralo) return;
    this.ralo.y0 = Math.min(this.base[0], this.fim - this.n - K.FUNDO);
    this.ralo.y1 = Math.min(this.base[1], this.fim - this.n - 1);
  }
  // A célula da linha k (0 = logo acima do piso) na coluna x, ou −1 (céu).
  celula(w, x, k) {
    const y = this.piso[x] - 1 - k;
    if (this.sup && y < this.sup[x]) return -1;
    return (y - w.top) * w.width + x;
  }
  // Quanto falta para encharcar a linha k.
  falta(w, k) {
    let n = 0;
    for (let x = this.x0; x <= this.x1; x++) {
      const i = this.celula(w, x, k);
      if (i >= 0) n += faltaEm(w, i);
      if (!k && this.chao) for (let y = this.piso[x]; y < this.chao[x]; y++) n += faltaEm(w, w.index(x, y));
    }
    return n;
  }
  // Encharca a linha k: o solo vai ao teto, o poro vira água livre. Devolve a água que usou.
  encher(w, k) {
    let n = 0;
    for (let x = this.x0; x <= this.x1; x++) {
      const i = this.celula(w, x, k);
      if (i >= 0) n += encherEm(w, x, this.piso[x] - 1 - k, i);
      if (!k && this.chao) for (let y = this.piso[x]; y < this.chao[x]; y++) n += encherEm(w, x, y, w.index(x, y));
    }
    return n;
  }
  // A linha k volta: a água livre e o que o solo tem acima da capacidade de campo voltam para o que o
  // lençol guarda; o que estava dissolvido fica na célula. Devolve a água que voltou.
  esvaziar(w, k) {
    let n = 0;
    for (let x = this.x0; x <= this.x1; x++) {
      const i = this.celula(w, x, k);
      if (i >= 0) n += esvaziarEm(w, x, this.piso[x] - 1 - k, i);
      if (!k && this.chao) for (let y = this.piso[x]; y < this.chao[x]; y++) n += esvaziarEm(w, x, y, w.index(x, y));
    }
    return n;
  }
  // Os lagos: os trechos de água livre nas linhas do lençol (colunas com água a até 8 uma da outra),
  // os de mais células primeiro, como [x, y, células] no meio de cada um (o "ir" do painel). Só lê.
  lagos(w, quantos = 12) {
    const out = [];
    if (!this.n) return out;
    let a = -1, b = -1, c = 0;
    const fecha = () => { if (a >= 0) { const xm = (a + b) >> 1; out.push([xm, this.piso[xm] - 1 - (this.n >> 1), c]); } a = -1; c = 0; };
    for (let x = this.x0; x <= this.x1; x++) {
      let tem = 0;
      for (let y = this.piso[x] - this.n, f = this.chaoEm(x); y < f; y++) { const i = w.index(x, y); if (w.mat[i] === M.AGUA && !w.anchor[i]) tem++; }
      if (tem) { if (a >= 0 && x - b > 8) fecha(); if (a < 0) a = x; b = x; c += tem; }
    }
    fecha();
    return out.sort((p, q) => q[2] - p[2] || p[0] - q[0]).slice(0, quantos);
  }
  // Depuração e bancada (ação LENCOL): sobe (d > 0) ou desce (d < 0) d linhas agora. A água que sobe vem
  // de fora (a recarga: o lençol da paisagem, em `adicionada`); a que desce sai pelo fundo do perfil.
  mexer(w, clima, d) {
    for (let k = 0; k < d && this.n < this.limite; k++) {
      const precisa = Math.max(0, this.max - this.s) + this.falta(w, this.n);
      this.s += precisa; w.ledger.adicionada += precisa; this.contas.recarga += precisa;
      this.s -= this.encher(w, this.n);
      this.n++; this.contas.subiu++;
    }
    if (d < 0) {
      for (let k = 0; k < -d && this.n > 0; k++) { this.n--; this.contas.desceu++; this.s += this.esvaziar(w, this.n); }
      // O que ele guarda fica logo abaixo da folga (a linha não volta a subir sozinha).
      const fica = Math.max(0, this.max - ((this.max * K.LENCOL.FOLGA) >> 8) - 1);
      if (this.s > fica) { const t = this.s - fica; this.s = fica; w.ledger.drenada += t; clima.contas.drenada += t; this.contas.tirada += t; }
    }
    this.moverRalo();
  }
}

// C1: a semana antes da partida, de leve (uma coluna média, por tique): a chuva que entra pela
// superfície (até INFILTRA·CONDUCT do agregado), o pé-de-grade que deixa passar `pe` (/256 por tique;
// o resto fica suspenso em cima dele), o subsolo que recebe o que passa e drena, e a memória da chuva
// (a mesma regra do clima: a chuva molha, o sol seca). Devolve, por coluna, a água suspensa e a do
// subsolo, e o molhado (0 a 256).
export function semanaAntes(semente, dia, diaDoRoteiro, pe) {
  const L = K.LENCOL, U = K.UMIDADE, f = K.DIA / dia;
  const infil = K.INFILTRA * CONDUCT[M.AGREGADO];
  let sp = 0, sb = 0, u = 0;
  for (let d = -L.DIAS; d < 0; d++) {
    const r = diaDoRoteiro(semente, d, dia), T = r.tipo ? K.CHUVAS[r.tipo] : null;
    const chuva = T ? (T.taxa * T.agua) >> 2 : 0;
    for (let t = 0; t < dia; t++) {
      const chove = T && t >= r.inicio && t < r.inicio + r.duracao;
      sp += chove ? Math.min(chuva, infil) : 0;
      const desce = Math.min(sp, pe);
      sp -= desce; sb += desce;
      sb -= Math.floor(sb * L.SAI / 65536);
      u = Math.max(0, Math.min(U.MAX, u + Math.round((chove ? U.CHUVA * T.nivel : -solDaHora(t, dia)) * f)));
    }
  }
  return { suspensa: sp >> 8, subsolo: sb >> 8, molhado: Math.floor(u * 256 / U.MAX) };
}
