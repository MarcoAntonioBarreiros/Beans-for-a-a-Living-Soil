import { M, P, CAP, CONDUCT, CLIMA as K, CARGAS as CG, LUZ } from './params.js';
import { hash } from './rng.js';
import { transform } from './water.js';
import { Lencol, semanaAntes } from './lencol.js';

// C1 — o clima, Parte A (docs/clima-c1.md): a água entra e sai.
//
// - Chuva com tipo (garoa, moderada, forte, temporal) e duração, em gotas do M3. Cai do céu: na região
//   ativa, em gotas na linha de cima dela, só onde essa linha é céu; fora da região (e onde a região
//   começa abaixo da superfície), a mesma água por coluna entra pelo topo da coluna (abaixo).
// - A água sai: pelo fundo da fase (as FUNDO linhas acima da pedra), levando o nitrato (lixiviado);
//   pela superfície (evaporação, que segue o sol e quase some sob a palha); pela raiz viva, que bebe na
//   zona dos pelos; e pela enxurrada (a lâmina na superfície que escorre morro abaixo, para fora do
//   corte).
// - Fora da região ativa: a fase inteira está na memória, mas só a região simula. Por isso a borda de
//   baixo da região deixa a água passar para fora (ela não é mais um piso fechado), e as colunas de
//   fora são varridas devagar (uma vez a cada VARREDURA tiques): a água acima da capacidade de campo
//   desce pela coluna e a que chega ao fundo sai. Assim a água da fase tem saída em toda parte, e quem
//   volta a um lugar depois da chuva encontra o solo molhado.
// - Dia e noite: a hora do dia (o desenho escurece o céu à noite) e a evaporação seguem o sol.
//
// Parte C (a água que já está no solo): o fundo da fase não é o fim do solo. A água que sai pelo fundo
// entra no subsolo virtual (lencol.js); quando ele enche, a fase encharca de baixo para cima (o lençol,
// com os lagos do fundo). Fora da região, a água que desce pela coluna fica no solo só até a capacidade
// de campo e passa por cada célula até LENCOL.PASSA por tique: o que não passa (o pé-de-grade segura)
// encharca e enche os poros de baixo para cima (o lençol suspenso) e, se chegar à superfície, escorre.
// A partida começa com a semana de antes (comecar): a matriz úmida, o subsolo e o lençol. Na borda da
// fase a água da superfície sai para os lados, e a lâmina que escorre leva partículas finas (C3).
//
// Livro-caixa da água (water.js, balance): a chuva entra em `adicionada`; saem `drenada` (fundo),
// `evaporada`, `bebida` (raiz) e `escoada` (enxurrada). O nitrato que sai pelo fundo vai para
// w.nitro.lixiviado; o que a enxurrada leva, para w.nitro.escoado.
//
// Tudo por hash e na ordem das varreduras: a mesma semente e as mesmas ações dão o mesmo resultado.

export const CHUVA = Object.freeze({ NENHUMA: 0, GAROA: 1, MODERADA: 2, FORTE: 3, TEMPORAL: 4 });
export const NOME_CHUVA = ['sem chuva', 'garoa', 'moderada', 'forte', 'temporal'];
const solo = m => CAP[m] > 0 && m !== M.RAIZ;
// Capacidade de campo e o máximo que a célula guarda (a argila só até antes de virar lama).
const CC = new Uint8Array(32), TETO = new Uint8Array(32);
for (let m = 0; m < CAP.length; m++) {
  TETO[m] = m === M.ARGILA ? P.MUD_WATER - 1 : CAP[m];
  CC[m] = Math.min((CAP[m] * K.CC) >> 8, TETO[m]);
}
export const capacidadeDeCampo = m => CC[m];

// Sol (0 à noite, 256 ao meio-dia): parábola do nascer (DIA/4) ao pôr do sol (3·DIA/4). Inteiros.
export function solDaHora(h, dia = K.DIA) {
  const a = h - (dia >> 2), d = dia >> 1;
  if (a <= 0 || a >= d) return 0;
  return Math.floor(1024 * a * (d - a) / (d * d));
}
// Para o desenho (luz.js): a luz pela hora. ceu multiplica LUZ.CEU (a luz que desce do céu); cena
// multiplica a cor iluminada da cena inteira (noite escura e azulada, nascer e pôr do sol quentes,
// dia neutro; chovendo, nublado). Contínua ao longo do dia (sem salto no pôr do sol). Só desenho:
// a simulação não lê (o sol dela é solDaHora).
export function luzDaHora(h, dia = K.DIA, chovendo = false) {
  const H = LUZ.HORA, alt = -Math.cos(2 * Math.PI * h / dia);
  const t = Math.min(1, Math.max(0, (alt - H.DIA_DE) / (H.DIA_ATE - H.DIA_DE))), d = t * t * (3 - 2 * t);
  const q = (alt - H.POENTE_MEIO) / H.POENTE, quente = Math.exp(-q * q);
  const tom = (noite, poente, k) => (noite[k] + (1 - noite[k]) * d) * (1 + (poente[k] - 1) * quente);
  const ceu = [0, 1, 2].map(k => tom(H.CEU_NOITE, H.CEU_POENTE, k) * (chovendo ? H.NUBLADO : 1));
  const cena = [0, 1, 2].map(k => tom(H.CENA_NOITE, H.CENA_POENTE, k) * (chovendo ? H.CENA_NUBLADO[k] : 1));
  return { ceu, cena };
}

// B1: o dia d do roteiro de safra (d = 0 é o dia em que a partida começa), sorteado pela semente:
// {tipo (0 = sem chuva), inicio (tique do dia), duracao, veranico (o dia faz parte do veranico do
// bloco)}. Os dias vêm em blocos de ROTEIRO.DIAS: em cada bloco, um veranico e, fora dele, alguns dias
// de chuva (params.js, CLIMA.ROTEIRO). Inteiros e hash: a mesma semente dá o mesmo roteiro.
// O veranico longo dos dias [16p, 16p + 16) (o par de blocos p), ou null: [primeiro dia, fim). Ele
// cabe no par com folga de um dia de cada lado: o dia antes e o dia depois dele chovem (diaDoRoteiro),
// para a seca durar exatamente de LONGO[0] a LONGO[1] dias e dois veranicos longos nunca se juntarem.
export function veranicoLongo(semente, p) {
  const R = K.ROTEIRO, N2 = 2 * R.DIAS;
  if (p < 1 || hash(semente, p, 0, 724) % 256 >= R.LONGO_CHANCE) return null;
  const L = R.LONGO[0] + hash(semente, p, 1, 724) % (R.LONGO[1] - R.LONGO[0] + 1);
  const s = p * N2 + 1 + hash(semente, p, 2, 724) % (N2 - L - 1);
  return [s, s + L];
}
export function diaDoRoteiro(semente, d, dia = K.DIA) {
  const R = K.ROTEIRO, N = R.DIAS, b = Math.floor(d / N), j = d - b * N;
  const h = (id, canal) => hash(semente, b, id, canal);
  // O veranico longo passa por cima do bloco.
  const vl = veranicoLongo(semente, Math.floor(d / (2 * N)));
  if (vl && d >= vl[0] && d < vl[1]) return { tipo: 0, inicio: 0, duracao: 0, veranico: true, longo: true };
  // O dia antes e o dia depois do veranico longo chovem (ver veranicoLongo).
  const borda = !!vl && (d === vl[0] - 1 || d === vl[1]);
  const L = R.VERANICO[0] + h(0, 720) % (R.VERANICO[1] - R.VERANICO[0] + 1);
  const v0 = h(1, 720) % (N - L + 1);
  const veranico = j >= v0 && j < v0 + L;
  const sem = { tipo: 0, inicio: 0, duracao: 0, veranico };
  if (!borda && (veranico || (R.PRIMEIRO && d === 0))) return sem;
  // Os dias de chuva: os k dias fora do veranico (e fora do dia 0) com o menor sorteio.
  const livres = [];
  for (let k = 0; k < N; k++) if (!(k >= v0 && k < v0 + L) && !(R.PRIMEIRO && b === 0 && k === 0)) livres.push(k);
  const k = Math.min(livres.length, R.CHUVOSOS[0] + h(2, 720) % (R.CHUVOSOS[1] - R.CHUVOSOS[0] + 1));
  const ordem = livres.map(x => [h(x, 721), x]).sort((a, c) => a[0] - c[0] || a[1] - c[1]).slice(0, k).map(p => p[1]);
  if (!borda && !ordem.includes(j)) return sem;
  const soma = R.PESOS.reduce((a, c) => a + c, 0);
  let r = h(j, 722) % soma, tipo = 0;
  while (r >= R.PESOS[tipo]) r -= R.PESOS[tipo++];
  const [a, c] = R.HORAS[tipo], inicio = Math.floor(((a * 60 + h(j, 723) % ((c - a) * 60 + 1)) * dia) / 1440);
  // Num dia mais curto (bancada), a chuva dura a mesma parte do dia.
  return { tipo, inicio, duracao: Math.max(P.TICK_HZ, Math.round(K.CHUVAS[tipo].duracao * dia / K.DIA)), veranico: false };
}

export class Clima {
  // op.sup: a linha da superfície do gerador por coluna (fase): acima dela é céu. Sem ela, céu é a
  // linha de cima da cena. op.fundo: [y0, y1], as linhas do dreno (fase: as FUNDO acima da pedra do
  // fundo); op.ralos: retângulos {x0, x1, y0, y1} de dreno (bancada). op.hora: o tique do dia em que a
  // partida começa. op.raizes: true = a raiz viva bebe. op.fundura(x, y): quantas linhas abaixo da
  // superfície a célula está, para a luz (bancada de recortes em fileiras; sem ela, y − sup[x]).
  constructor(w, op = {}) {
    w.clima = this;
    this.dia = op.dia ?? K.DIA;
    // Hora = (tique + desvio) mod dia.
    this.desvio = op.hora ?? K.INICIO;
    this.sup = op.sup ?? null;
    this.fundura = op.fundura ?? null;
    // op.fixa (bancada): o sol não seca a memória da chuva; ela fica onde os botões a põem (a chuva sobe).
    this.fixa = !!op.fixa;
    const H = w.top + w.height;
    this.ralos = op.ralos ?? (op.fundo ? [{ x0: 1, x1: w.width - 2, y0: op.fundo[0], y1: op.fundo[1] }] : []);
    this.fase = !!op.fase;
    this.raizes = null;
    // Chuvas ativas: {tipo, x0, x1, fim (tique; -1 = sem fim), resto}.
    this.chuvas = [];
    this.contas = { chuva: 0, drenada: 0, evaporada: 0, bebida: 0, escoada: 0, fora: 0, escoadaFora: 0, nDrenado: 0, nEscoado: 0,
      transbordou: 0, lateral: 0, erodida: 0, lagos: 0 };
    this.ultimaChuva = null;
    // Fora da região: água em trânsito vinda da borda de baixo da região (e o nitrato dela), a chuva
    // que sobrou do arredondamento, e o tique da última varredura de cada coluna.
    this.pend = new Int32Array(w.width); this.pendN = new Int32Array(w.width); this.pendY = new Int32Array(w.width);
    this.resto = new Int32Array(w.width);
    this.ultima = new Int32Array(w.width).fill(-1);
    this.cursor = 0;
    this.altura = H;
    // Raiz: células da zona dos pelos por ramo (cache) e o quanto cada ramo bebeu.
    this.zonas = new Map();
    this.bebidaPor = new Map();
    this.porX = op.porColuna ? Object.fromEntries(['chuva', 'drenada', 'evaporada', 'bebida', 'escoada', 'nDrenado', 'erodida'].map(k => [k, new Float64Array(w.width)])) : null;
    // B1: o roteiro de safra (op.roteiro: true na fase; a semente do roteiro é a do mundo).
    this.roteiro = !!op.roteiro;
    // B2/B3: a memória da chuva (0 a UMIDADE.MAX; op.umidade: a do começo, /256 do máximo) e quantas
    // chuvas já começaram (a minhoca endógica aparece no máximo uma vez por chuva).
    const U = K.UMIDADE;
    this.umidade = Math.min(U.MAX, Math.floor(U.MAX * (op.umidade ?? U.INICIO) / 256));
    this.chuvasN = 0;
    // B3 (08/12): o tique em que parou de chover (o recife conta os dias seguidos sem chuva). Na fase,
    // os dias sem chuva do roteiro antes da partida, até SECA_INICIO (o recife começa no normal). Na
    // bancada fixa, os dias ficam onde os botões põem (ação SECA).
    this.secoDesde = 0; this.secoFixo = 0;
    if (this.roteiro) {
      let n = 0;
      while (n < 2 * K.ROTEIRO.DIAS && !diaDoRoteiro(w.seed, -1 - n, this.dia).tipo) n++;
      this.secoDesde = -Math.min(n, K.SECA_INICIO) * this.dia;
    }
    // Parte C: o lençol (na fase; na bancada, op.lencol = {sub, fim}) e os poros que a água livre deixou
    // numa varredura (por coluna).
    // op.lencol: {sub (capacidade do subsolo por coluna), fim (a primeira linha que ele não enche; padrão:
    // logo abaixo do dreno), alto (a mais alta que ele enche, por coluna)}; op.suspenso: {piso (a camada
    // de baixo, por coluna), passa (/256 por tique por coluna), x0, x1}.
    const r = this.ralos[0], ol = op.lencol ?? {}, os = op.suspenso;
    this.lencol = r && (op.fase || op.lencol) ? new Lencol(w, { piso: ol.fim ?? r.y1 + 1, x0: r.x0, x1: r.x1, sup: this.sup, alto: ol.alto ?? null,
      max: (ol.sub ?? K.LENCOL.SUB) * (r.x1 - r.x0 + 1), ralo: r }) : null;
    this.suspenso = os ? new Lencol(w, { piso: os.piso, x0: os.x0 ?? 1, x1: os.x1 ?? w.width - 2, sup: this.sup, alto: this.sup,
      suspenso: true, passa: os.passa, abaixo: this.lencol, bolso: true }) : null;
    this.vazias = new Int32Array(w.height + 8);
    this.semana = null;
  }
  // A memória da chuva, de 0 a 256; porUmidade: põe a memória em v/256 (ação UMIDADE, depuração e bancada).
  molhado() { return Math.floor(this.umidade * 256 / K.UMIDADE.MAX); }
  porUmidade(v) { this.umidade = Math.floor(K.UMIDADE.MAX * Math.max(0, Math.min(256, v)) / 256); }
  // B3: há quantos tiques não chove (0 chovendo) e em dias; porDias: põe d dias sem chuva (ação SECA).
  // Na bancada fixa, o número fica parado em secoFixo.
  semChuva(w) { return w.rain > 0 ? 0 : this.fixa ? this.secoFixo : Math.max(0, w.tick - this.secoDesde); }
  diasSemChuva(w) { return this.semChuva(w) / this.dia; }
  porDias(w, d) { this.secoFixo = Math.round(Math.max(0, d) * this.dia); this.secoDesde = w.tick - this.secoFixo; }

  // ---- Hora e sol ----
  hora(w) { return ((w.tick + this.desvio) % this.dia + this.dia) % this.dia; }
  // O dia do roteiro (0 = o da partida). Pôr a hora (ação HORA) leva à próxima vez daquela hora.
  diaDe(w) { return Math.floor((w.tick + this.desvio) / this.dia); }
  // B1: os próximos n dias do roteiro, a partir de hoje (a faixa da previsão; só lê).
  previsao(w, n = K.ROTEIRO.PREVISAO) {
    const d = this.diaDe(w);
    return Array.from({ length: n }, (_, k) => ({ dia: d + k, ...diaDoRoteiro(w.seed, d + k, this.dia) }));
  }
  sol(w) { return solDaHora(this.hora(w), this.dia); }
  // Põe a hora do dia em h (ação HORA, depuração e bancada).
  porHora(w, h) { this.desvio = ((h - w.tick) % this.dia + this.dia) % this.dia; }
  chovendo(x = -1) { return this.chuvas.some(c => x < 0 || (x >= c.x0 && x <= c.x1)); }
  // A chuva que cai na coluna x (o tipo), ou 0.
  chuvaEm(x) { for (const c of this.chuvas) if (x >= c.x0 && x <= c.x1) return c.tipo; return 0; }

  // Ação CLIMA: começa uma chuva do tipo `a.tipo` (0 = para todas) por `a.duracao` tiques (padrão: a do
  // tipo; 0 = sem fim), nas colunas a.x0..a.x1 (padrão: a fase inteira). Uma chuva nova nas mesmas
  // colunas troca a anterior.
  comando(w, a) {
    const x0 = Math.max(1, a.x0 ?? 1), x1 = Math.min(w.width - 2, a.x1 ?? w.width - 2), tipo = a.tipo | 0;
    this.chuvas = this.chuvas.filter(c => c.x1 < x0 || c.x0 > x1);
    if (tipo > 0 && tipo < K.CHUVAS.length) {
      const d = a.duracao ?? K.CHUVAS[tipo].duracao;
      this.chuvas.push({ tipo, x0, x1, fim: d > 0 ? w.tick + d : -1, resto: 0, inicio: w.tick });
      this.chuvasN++;
    }
    this.nivel(w);
  }
  // A ação CHUVA antiga (o controle de gotas da depuração, 0 a RAIN_MAX), na fase: chuva sem fim do
  // tipo mais perto da intensidade pedida.
  manual(w, n) {
    const tipo = n <= 0 ? 0 : n <= 2 ? CHUVA.GAROA : n <= 5 ? CHUVA.MODERADA : n <= 9 ? CHUVA.FORTE : CHUVA.TEMPORAL;
    this.comando(w, { tipo, duracao: 0 });
  }
  // w.rain: o nível que o resto do motor lê (o maior das chuvas ativas).
  nivel(w) {
    let n = 0;
    for (const c of this.chuvas) n = Math.max(n, K.CHUVAS[c.tipo].nivel);
    w.rain = n;
  }

  // ---- Antes dos fluidos: a chuva cai em gotas na região ativa ----
  chover(w) {
    // B1: a chuva do roteiro começa na hora dela (a chuva da depuração por cima continua valendo).
    if (this.roteiro) {
      const r = diaDoRoteiro(w.seed, this.diaDe(w), this.dia);
      if (r.tipo && this.hora(w) === r.inicio) this.comando(w, { tipo: r.tipo, duracao: r.duracao });
    }
    if (this.chuvas.some(c => c.fim >= 0 && w.tick >= c.fim)) {
      for (const c of this.chuvas) if (c.fim >= 0 && w.tick >= c.fim) this.ultimaChuva = { tipo: c.tipo, fim: c.fim };
      this.chuvas = this.chuvas.filter(c => c.fim < 0 || w.tick < c.fim);
      this.nivel(w);
    }
    const y = w.ay;
    this.chuvas.forEach((c, z) => {
      const T = K.CHUVAS[c.tipo], xa = Math.max(c.x0, w.ax + 1), xb = Math.min(c.x1, w.ax + w.aw - 2);
      if (xb < xa) return;
      c.resto += T.taxa * (xb - xa + 1);
      const n = c.resto >> 10;
      c.resto &= 1023;
      for (let k = 0; k < n; k++) {
        const h = hash(w.seed, w.tick, z * 4096 + k, 54), x = xa + h % (xb - xa + 1);
        // Só onde a linha de cima da região é céu (fora disso, a coluna recebe a chuva por baixo).
        if (!this.ceuNaRegiao(w, x)) continue;
        // Algo alto (a pilha de palha, as colônias sobre ela) chega à linha de cima: a gota molha o que
        // guarda água e escorre por dentro até o primeiro vão (até a faixa da superfície).
        let yy = y, i = w.index(x, y), resta = T.agua;
        const ymax = Math.min(w.ay + w.ah - 1, this.sup ? this.sup[x] + K.SUP_FOLGA : w.ay + w.ah - 1);
        while (resta > 0 && yy <= ymax && w.mat[i] !== M.AR) {
          const m = w.mat[i];
          if (solo(m) && w.wat[i] < TETO[m]) { const t = Math.min(resta, TETO[m] - w.wat[i]); w.wat[i] += t; resta -= t; w.touch(x, yy); }
          yy++; i += w.width;
        }
        let cai = T.agua - resta;
        if (resta > 0 && yy <= ymax && w.mat[i] === M.AR) {
          if (w.parts) { if (w.parts.drop(w, x, yy, h, resta, T.v, T.deriva)) cai += resta; }
          else {
            w.mat[i] = M.AGUA; w.wat[i] = resta; w.anchor[i] = 0; w.vx[i] = 0; w.vy[i] = 16;
            const cores = w.palette?.[M.AGUA];
            if (cores?.length) { const q = 3 * ((h >>> 16) % (cores.length / 3)); w.cr[i] = cores[q]; w.cg[i] = cores[q + 1]; w.cb[i] = cores[q + 2]; }
            w.poreVersion++; w.touch(x, yy); cai += resta;
          }
        }
        if (cai) { w.ledger.adicionada += cai; this.contas.chuva += cai; this.marcar('chuva', x, cai); }
      }
    });
  }
  // A linha de cima da região é céu na coluna x (a chuva cai ali em gotas)?
  ceuNaRegiao(w, x) { return !this.sup || w.ay < this.sup[x]; }
  // A célula (x, y) está na faixa da superfície (até SUP_FOLGA linhas abaixo da superfície do gerador)?
  // O fundo de uma galeria aberta para o céu não é superfície: lá não há enxurrada.
  rasa(x, y) { return !this.sup || y <= this.sup[x] + K.SUP_FOLGA; }

  // ---- Depois da água: o que sai, e a fase fora da tela ----
  run(w) {
    const sol = this.sol(w);
    // A memória da chuva: a chuva molha (o tipo mais forte que cai), o sol seca. Num dia mais curto
    // (bancada), na mesma medida por dia.
    const U = K.UMIDADE, f = K.DIA / this.dia;
    if (!this.fixa || w.rain) this.umidade = Math.max(0, Math.min(U.MAX, this.umidade + Math.round((U.CHUVA * w.rain - (w.rain ? 0 : sol)) * f)));
    // Os dias sem chuva: chovendo, zera; na bancada fixa, ficam parados.
    if (w.rain > 0) { this.secoDesde = w.tick; this.secoFixo = 0; }
    this.superficie(w, sol);
    if (this.ralos.length) this.drenar(w);
    if (this.fase) { this.piso(w); this.fora(w, sol); this.lateral(w); }
    this.suspenso?.run(w, this);
    this.lencol?.run(w, this);
    if (this.raizes && w.tick % K.BEBE_PERIODO === 0) this.beber(w, sol);
  }

  // Na região: a primeira célula de cada coluna, de cima, onde a linha de cima da região é céu.
  // Evaporação (sol; sob chuva, céu nublado) e enxurrada (lâmina funda escorre para fora do corte).
  superficie(w, sol) {
    const y1 = w.ay + w.ah;
    for (let x = w.ax + 1; x < w.ax + w.aw - 1; x++) {
      if (!this.ceuNaRegiao(w, x)) continue;
      let y = w.ay, i = w.index(x, y);
      while (y < y1 && (w.mat[i] === M.AR || w.mat[i] === M.GAS)) { y++; i += w.width; }
      if (y >= y1 || !this.rasa(x, y)) continue;
      const chuva = this.chuvaEm(x);
      // Lâmina: a maior coluna contínua de água livre no chão (de LAMINA linhas acima da superfície do
      // gerador até a faixa da superfície; também a que fica entre a palha). A poça que nasce no chão
      // conta inteira, por mais funda que seja (a água junta numa baixada entre a palha e o recife; no
      // corte 2D ela não tem por onde transbordar, no campo escorre morro abaixo). A água empoçada no
      // alto da pilha de palha e as gotas pingando por ela não são lâmina: descem pelo fluido. A
      // enxurrada tira da de cima da lâmina. Coberta (há palha ou colônias acima dela), escorre
      // COBERTO/256 do que escorreria exposta ao céu (a palha segura a enxurrada).
      let d = 0, a = -1, ya = 0, run = 0, r0 = -1, ry = 0;
      const yc = this.sup ? Math.max(y, this.sup[x] - K.LAMINA) : y;
      const livre = (yy, j) => yy < y1 && this.rasa(x, yy) && w.mat[j] === M.AGUA && !w.anchor[j];
      for (let yy = yc, j = w.index(x, yc); yy <= y1; yy++, j += w.width) {
        if (livre(yy, j)) { if (!run) { r0 = j; ry = yy; } run++; continue; }
        if (run > d) { d = run; a = r0; ya = ry; }
        run = 0;
        if (yy >= y1 || !this.rasa(x, yy)) break;
      }
      // A poça que passa do alto da faixa: sobe com ela.
      if (d && ya === yc) while (ya > y && livre(ya - 1, a - w.width)) { ya--; a -= w.width; d++; }
      if (d >= K.ESCOA_MIN) {
        const n = K.ESCOA * (d - K.ESCOA_MIN + 1);
        this.escoar(w, x, ya, a, ya === y ? n : (n * K.COBERTO + (hash(w.seed, w.tick, x, 712) & 255)) >> 8);
        // C3: a lâmina funda leva a partícula fina de baixo dela.
        if (d >= K.LENCOL.EROSAO_MIN && ya + d < y1 && hash(w.seed, w.tick, x, 713) % 256 < K.LENCOL.EROSAO) this.erodir(w, x, ya + d, a + d * w.width);
      }
      if (w.mat[i] !== M.AR) this.evaporar(w, x, y, i, chuva ? (sol * K.NUBLADO) >> 8 : sol, 1);
    }
  }
  // Tira `n` de água da célula i (x, y): da lâmina (água livre) ou do solo. A água livre que acaba vira
  // ar; o que estava dissolvido fica na célula (a alça leva o N para a vizinha de água ou de solo, como
  // na água que some no solo em water.js): conserva.
  tirar(w, x, y, i, n) {
    const t = Math.min(n, w.wat[i]);
    if (!t) return 0;
    w.wat[i] -= t; w.touch(x, y);
    if (w.mat[i] === M.AGUA && !w.wat[i]) { w.vx[i] = w.vy[i] = 0; transform(w, x, y, M.AR); }
    return t;
  }
  // Bancada: as contas por coluna (op.porColuna), para comparar trechos lado a lado.
  marcar(campo, x, n) { if (this.porX && n) this.porX[campo][x] += n; }
  // Soma de uma conta por coluna de x0 a x1.
  somaX(campo, x0, x1) { let t = 0; const v = this.porX?.[campo]; if (v) for (let x = x0; x <= x1; x++) t += v[x]; return t; }
  escoar(w, x, y, i, n) {
    const B = w.bio, total = w.wat[i];
    // O que está dissolvido sai junto, na proporção da água que sai.
    const vai = Math.min(n, total);
    if (!vai) return;
    const nn = Math.floor((B.no3[i] + B.nh4[i]) * vai / total);
    if (nn) {
      const a = Math.min(B.no3[i], nn), b = Math.min(B.nh4[i], nn - a);
      B.no3[i] -= a; B.nh4[i] -= b;
      if (w.nitro) w.nitro.escoado = (w.nitro.escoado ?? 0) + a + b;
      this.contas.nEscoado += a + b;
    }
    const t = this.tirar(w, x, y, i, vai);
    w.ledger.escoada += t; this.contas.escoada += t; this.marcar('escoada', x, t);
  }
  // Evaporação da célula de superfície i: chance EVAP·sol/256² por tique, `vezes` tiques de uma vez.
  evaporar(w, x, y, i, sol, vezes) {
    const m = w.mat[i];
    if (!(m === M.AGUA || CAP[m]) || !w.wat[i]) return;
    const p = Math.max((K.EVAP * sol) >> 8, sol ? 0 : (K.EVAP * K.NOITE) >> 8);
    let n = (p * vezes) >> 8;
    if (hash(w.seed, w.tick, x, 710) % 256 < (p * vezes) % 256) n++;
    if (!n) return;
    const t = this.tirar(w, x, y, i, n);
    w.ledger.evaporada += t; this.contas.evaporada += t; this.marcar('evaporada', x, t);
  }

  // Dreno (fundo da fase; ralos da bancada), na região: a água livre sai inteira e o solo perde
  // DRENA/256 do que passa da capacidade de campo, com o nitrato na proporção.
  drenar(w) {
    const B = w.bio;
    for (const r of this.ralos) {
      const y0 = Math.max(r.y0, w.ay), y1 = Math.min(r.y1, w.ay + w.ah - 1);
      const x0 = Math.max(r.x0, w.ax), x1 = Math.min(r.x1, w.ax + w.aw - 1);
      for (let y = y0; y <= y1; y++) for (let x = x0, i = w.index(x0, y); x <= x1; x++, i++) {
        const m = w.mat[i];
        let sai = 0;
        if (m === M.AGUA) sai = w.wat[i];
        else if (solo(m) && w.wat[i] > CC[m]) sai = Math.max(1, ((w.wat[i] - CC[m]) * K.DRENA) >> 8);
        if (!sai) continue;
        const n = m === M.AGUA ? B.no3[i] + B.nh4[i] : Math.floor(B.no3[i] * sai / w.wat[i]);
        if (n) {
          if (m === M.AGUA) B.no3[i] = B.nh4[i] = 0; else B.no3[i] -= n;
          if (w.nitro) w.nitro.lixiviado += n;
          this.contas.nDrenado += n; this.marcar('nDrenado', x, n);
        }
        const t = this.tirar(w, x, y, i, sai);
        if (this.lencol && r === this.lencol.ralo) this.lencol.receber(t);
        else { w.ledger.drenada += t; this.contas.drenada += t; this.marcar('drenada', x, t); }
      }
    }
  }

  // Borda de baixo da região (fase, acima do dreno): a água passa para a parte de fora, embaixo
  // (fica em trânsito por coluna até a varredura dela).
  piso(w) {
    const y = w.ay + w.ah - 1, B = w.bio;
    if (y >= this.ralos[0]?.y0 || y >= this.altura - 1) return;
    for (let x = w.ax + 1, i = w.index(x, y); x < w.ax + w.aw - 1; x++, i++) {
      const m = w.mat[i];
      let sai = 0;
      if (m === M.AGUA) { if (w.anchor[i]) continue; sai = Math.min(w.wat[i], K.PISO_LIVRE); }
      else if (solo(m) && w.wat[i] > CC[m]) sai = Math.max(1, ((w.wat[i] - CC[m]) * K.PISO_SOLO) >> 8);
      if (!sai) continue;
      // Embaixo encharcado (o lençol subiu até a borda): não passa.
      const j = i + w.width, mb = w.mat[j];
      if (mb === M.AGUA || (solo(mb) && w.wat[j] >= TETO[mb])) continue;
      const n = Math.floor(B.no3[i] * sai / w.wat[i]);
      if (n) { B.no3[i] -= n; this.pendN[x] += n; }
      this.pend[x] += this.tirar(w, x, y, i, sai);
      this.pendY[x] = y + 1;
    }
  }

  // Fora da região: varre algumas colunas por tique (todas em VARREDURA tiques). Em cada uma, de cima
  // para baixo: a chuva entra pelo topo (onde a região não a recebe em gotas), a superfície evapora, a
  // água acima da capacidade de campo desce (o que cabe fica em cada célula), passa pelos poros e
  // pelas pedras, entra pela borda de cima da região quando a região está embaixo, sai pela borda de
  // baixo dela (o que a região deixou passar) e, no fim da coluna, sai pelo fundo (drenada).
  fora(w, sol) {
    const W = w.width, n = Math.ceil(W / K.VARREDURA);
    for (let k = 0; k < n; k++) {
      const x = this.cursor;
      this.cursor = (this.cursor + 1) % W;
      if (x < 1 || x > W - 2) continue;
      const dt = this.ultima[x] < 0 ? K.VARREDURA : w.tick - this.ultima[x];
      this.ultima[x] = w.tick;
      this.coluna(w, x, dt, sol);
    }
  }
  coluna(w, x, dt, sol) {
    const B = w.bio, W = w.width, top = w.top, lc = this.lencol, ps = this.suspenso;
    // A coluna termina no lençol do fundo (as linhas dele são dele) ou no fim da fase.
    const H = lc ? lc.fim - lc.n : this.altura;
    const pt = ps && x >= ps.x0 && x <= ps.x1 ? ps.piso[x] : -1, pn = ps ? ps.n : 0, pc = pt >= 0 ? ps.chaoEm(x) : -1;
    const naRegiao = x >= w.ax && x < w.ax + w.aw;
    const r0 = naRegiao ? w.ay : this.altura, r1 = naRegiao ? w.ay + w.ah : this.altura;
    let carga = 0, cargaN = 0;
    // Superfície fora da região (a primeira célula que não é ar, de cima).
    let y = top;
    for (let i = x; y < r0 && (w.mat[i] === M.AR || w.mat[i] === M.GAS); y++, i += W);
    const supFora = y < r0 && this.rasa(x, y), ms = supFora ? w.mat[(y - top) * W + x] : M.AGREGADO;
    // Até onde a água que não passa pode subir: a superfície; abaixo da região, a borda de baixo dela.
    let alto = y;
    // Chuva: entra pelo topo da coluna onde a região não a recebe em gotas. A superfície só deixa
    // entrar INFILTRA·permeabilidade por tique; o resto escorre (enxurrada).
    const tipo = this.chuvaEm(x);
    if (tipo && !(naRegiao && this.ceuNaRegiao(w, x))) {
      const T = K.CHUVAS[tipo];
      this.resto[x] += T.taxa * T.agua * dt;
      const cai = this.resto[x] >> 10; this.resto[x] &= 1023;
      const entra = Math.min(cai, (K.INFILTRA * (CONDUCT[ms] || CONDUCT[M.AGREGADO]) * dt) >> 8);
      carga = entra;
      w.ledger.adicionada += cai; this.contas.chuva += cai; this.contas.fora += cai;
      if (cai > entra) { w.ledger.escoada += cai - entra; this.contas.escoada += cai - entra; this.contas.escoadaFora += cai - entra; }
    }
    // Evaporação na superfície de fora (dt tiques de uma vez).
    if (supFora) this.evaporar(w, x, y, (y - top) * W + x, tipo ? (sol * K.NUBLADO) >> 8 : sol, dt);
    // A água que a borda de baixo da região deixou passar entra na linha logo abaixo de onde estava a
    // borda (se a região andou, ela segue de lá).
    const py = this.pend[x] ? this.pendY[x] : -1;
    const lado = x <= 1 || x >= W - 2, vazias = this.vazias;
    let nv = 0;
    for (y = top; y < H; y++) {
      if (y === py && (y < r0 || y >= r1)) { carga += this.pend[x]; cargaN += this.pendN[x]; this.pend[x] = this.pendN[x] = 0; }
      if (y === r0) {
        // Borda de cima da região (a região está embaixo): a água que desceu entra na primeira linha.
        if (carga) {
          [carga, cargaN] = this.entrar(w, x, y, carga, cargaN);
          if (carga) [carga, cargaN] = this.devolver(w, x, y - 1, carga, cargaN, alto);
        }
        // Pula a região; o que a borda de baixo dela deixou passar segue para baixo.
        y = r1 - 1; alto = r1;
        if (py >= r0 && py <= r1) { carga += this.pend[x]; cargaN += this.pendN[x]; this.pend[x] = this.pendN[x] = 0; }
        continue;
      }
      // O lençol suspenso: a água que chega nele (ou no pé, se ele não subiu) fica com ele; as linhas
      // dele (e o bolso embaixo, com ele de pé) são dele.
      if (pt >= 0 && y >= pt - pn && y <= pc) {
        if (carga) { ps.receber(carga, cargaN); carga = cargaN = 0; }
        if (y < pc) continue;
      }
      const i = (y - top) * W + x, m = w.mat[i];
      if (m === M.AGUA) {
        // A água livre parada fora da região (os lagos) entra na carga: desce o que a camada de baixo
        // deixar passar e o resto volta para os mesmos poros, de baixo para cima. Na borda da fase, a da
        // superfície sai para o lado (C3).
        if (w.anchor[i] || !w.wat[i]) continue;
        if (lado && this.rasa(x, y)) { const a = this.contas.escoada; this.escoar(w, x, y, i, w.wat[i]); this.contas.lateral += this.contas.escoada - a; continue; }
        carga += w.wat[i]; cargaN += B.no3[i]; B.no3[i] = 0; w.wat[i] = 0; vazias[nv++] = i;
        continue;
      }
      if (!solo(m)) continue;
      // O solo fica só com o que cabe até a capacidade de campo (os microporos), com o nitrato na
      // proporção; o resto segue.
      const cc = CC[m];
      if (carga && w.wat[i] < cc) {
        const t = Math.min(carga, cc - w.wat[i]);
        const nn = cargaN ? Math.min(Math.floor(cargaN * t / carga), 255 - B.no3[i]) : 0;
        w.wat[i] += t; carga -= t; B.no3[i] += nn; cargaN -= nn;
      }
      // O que passa da capacidade de campo desce (parte, pela permeabilidade do material).
      if (w.wat[i] > cc && K.PERCOLA[m]) {
        const sai = Math.max(1, ((w.wat[i] - cc) * K.PERCOLA[m]) >> 8);
        const nn = B.no3[i] ? Math.floor(B.no3[i] * sai / w.wat[i]) : 0;
        w.wat[i] -= sai; carga += sai; B.no3[i] -= nn; cargaN += nn;
      }
      // A célula deixa passar até PASSA por tique; o resto fica em cima dela: encharca a célula e o que
      // está acima, e enche os poros de baixo para cima (o lençol suspenso sobre o pé-de-grade).
      const p = K.LENCOL.PASSA[m], lim = (p * dt) >> 8;
      if (p && carga > lim) {
        const fica = carga - lim, ficaN = cargaN ? Math.floor(cargaN * fica / carga) : 0;
        carga = lim; cargaN -= ficaN;
        // Abaixo do pé, a água que não passa sobe só até ele (o que sobrar fica com o lençol suspenso).
        const sob = pt >= 0 && y > pt, [c, n] = this.encherColuna(w, x, y, sob ? Math.max(pt, alto) : alto, fica, ficaN);
        if (sob && (c || n)) ps.receber(c, n);
        else if (c || n) this.sobrou(w, x, c, n, naRegiao && alto === r1 ? r1 : -1);
      }
    }
    // A borda de baixo da região chegou ao lençol: o que ela deixou passar vai direto para o fim.
    if (this.pend[x] && py >= H && (py < r0 || py >= r1)) { carga += this.pend[x]; cargaN += this.pendN[x]; this.pend[x] = this.pendN[x] = 0; }
    // Fim da coluna: o subsolo (o lençol) ou, sem ele, o fundo.
    if (carga) {
      if (lc) lc.receber(carga);
      else { w.ledger.drenada += carga; this.contas.drenada += carga; }
    }
    if (cargaN) { if (w.nitro) w.nitro.lixiviado += cargaN; this.contas.nDrenado += cargaN; }
    // Os poros que a água livre deixou e ela não voltou a encher viram ar.
    for (let k = 0; k < nv; k++) {
      const i = vazias[k];
      if (!w.wat[i] && w.mat[i] === M.AGUA) { w.vx[i] = w.vy[i] = 0; transform(w, x, top + Math.floor(i / W), M.AR); }
    }
  }
  // A água que não passou, de (x, y) para cima até a linha `alto`: o solo vai ao teto, a água livre
  // completa a célula e o poro (ar) vira água livre; de baixo para cima, com o nitrato na proporção.
  // Devolve [o que sobrou, nitrato que sobrou].
  encherColuna(w, x, y, alto, carga, cargaN) {
    const B = w.bio, W = w.width, top = w.top;
    for (; y >= alto && carga > 0; y--) {
      const i = (y - top) * W + x, m = w.mat[i];
      let t;
      if (solo(m)) t = TETO[m] - w.wat[i];
      else if (m === M.AGUA) { if (w.anchor[i]) continue; t = P.W_AGUA - w.wat[i]; }
      else if (m === M.AR) {
        t = P.W_AGUA; w.wat[i] = 0; w.vx[i] = w.vy[i] = 0; w.anchor[i] = 0;
        transform(w, x, y, M.AGUA); this.contas.lagos++;
      } else continue;
      if (t <= 0) continue;
      t = Math.min(t, carga);
      const nn = cargaN ? Math.min(Math.floor(cargaN * t / carga), 255 - B.no3[i]) : 0;
      w.wat[i] += t; carga -= t; B.no3[i] += nn; cargaN -= nn;
    }
    return [carga, cargaN];
  }
  // O que não coube até o alto: embaixo da região (borda em r1 ≥ 0), espera na borda dela (em
  // trânsito); senão chegou à superfície e escorre para os lados (enxurrada, C3).
  sobrou(w, x, carga, cargaN, r1) {
    if (r1 >= 0) { this.pend[x] += carga; this.pendN[x] += cargaN; this.pendY[x] = r1; return; }
    if (carga) { w.ledger.escoada += carga; this.contas.escoada += carga; this.contas.transbordou += carga; }
    if (cargaN) { if (w.nitro) w.nitro.escoado = (w.nitro.escoado ?? 0) + cargaN; this.contas.nEscoado += cargaN; }
  }
  // Água vinda de cima entrando na primeira linha da região (x, y): no solo, até o teto; no poro (ar),
  // vira água livre (pinga do teto). Devolve [o que sobrou, nitrato que sobrou].
  entrar(w, x, y, carga, cargaN) {
    const i = w.index(x, y), m = w.mat[i], B = w.bio;
    let t = 0;
    if (solo(m)) {
      t = Math.min(carga, TETO[m] - w.wat[i]);
      if (t > 0) w.wat[i] += t;
    } else if (m === M.AR && carga >= K.PISO_LIVRE) {
      t = Math.min(carga, P.W_AGUA);
      w.wat[i] = t; w.vx[i] = 0; w.vy[i] = 8; w.anchor[i] = 0;
      transform(w, x, y, M.AGUA);
    }
    if (t <= 0) return [carga, cargaN];
    const nn = cargaN ? Math.min(Math.floor(cargaN * t / carga), 255 - B.no3[i]) : 0;
    B.no3[i] += nn;
    w.touch(x, y);
    return [carga - t, cargaN - nn];
  }
  // O que não coube volta para cima, fora da região, a partir de (x, y) até `alto` (o solo encharca, os
  // poros enchem); se nem assim couber, a coluna está cheia até a superfície: escorre (enxurrada).
  devolver(w, x, y, carga, cargaN, alto = w.top) {
    [carga, cargaN] = this.encherColuna(w, x, y, alto, carga, cargaN);
    this.sobrou(w, x, carga, cargaN, -1);
    return [0, 0];
  }

  // C3: nas duas colunas da borda da fase, na região, a água livre da superfície sai para os lados
  // (a lavoura continua dos dois lados), LATERAL por tique por célula, com o que está dissolvido.
  lateral(w) {
    const W = w.width, n = K.LENCOL.LATERAL;
    for (const x of [1, W - 2]) {
      if (x < w.ax || x >= w.ax + w.aw) continue;
      for (let y = w.ay, i = w.index(x, y); y < w.ay + w.ah; y++, i += W) {
        if (w.mat[i] !== M.AGUA || w.anchor[i] || !w.wat[i] || !this.rasa(x, y)) continue;
        const antes = this.contas.escoada;
        this.escoar(w, x, y, i, n);
        this.contas.lateral += this.contas.escoada - antes;
      }
    }
  }
  // C3: a lâmina que escorre leva a partícula fina solta embaixo dela (matéria orgânica ou argila, do
  // solo; não a palha): a célula vira água livre, com a água que tinha (ou ar, se estava seca). Só nas
  // EROSAO_PROF primeiras linhas do solo: a enxurrada raspa a casca, não cava (a água que fica no buraco
  // aprofunda a lâmina, e sem esse limite ela comeria a camada inteira).
  erodir(w, x, y, i) {
    const m = w.mat[i];
    if (!(m === M.ORGANICA || m === M.ARGILA)) return;
    if (this.sup && (y < this.sup[x] || y >= this.sup[x] + K.LENCOL.EROSAO_PROF)) return;
    w.vx[i] = w.vy[i] = 0;
    transform(w, x, y, w.wat[i] ? M.AGUA : M.AR);
    this.contas.erodida++; this.marcar('erodida', x, 1);
  }

  // C1/C2: o começo da partida na fase (Simulation chama depois de montar o clima). A semana antes da
  // partida (lencol.js, semanaAntes) dá a umidade da matriz, a água suspensa sobre o pé-de-grade e o
  // subsolo (com o lençol, se ele passou do cheio). O que entra aqui é água do começo (`gerada`).
  comecar(w) {
    const lc = this.lencol, g = w.g4;
    if (!lc || !g?.faixas) return;
    const L = K.LENCOL, F = g.faixas, sup = F.superficie, prof = F.supProf, pe = F.peTopo, W = w.width, top = w.top;
    const s = this.semana = semanaAntes(w.seed, this.dia, diaDoRoteiro, this.suspenso?.passa ?? K.LENCOL.PASSA[M.COMPACTADO]);
    const safra = K.SAFRA[g.safra] ?? 256, fA = L.A_SECO + (((256 - L.A_SECO) * s.molhado) >> 8);
    let gerada = 0;
    // A matriz: abaixo da camada de superfície (que nasce seca), o horizonte A entre A_SECO/256 da
    // capacidade de campo e ela, pela semana; do pé-de-grade para baixo, na capacidade de campo; vezes
    // o ponto da safra (até o teto). Só sobe: o que já está mais molhado (os bolsões) fica.
    for (let x = 1; x < W - 1; x++) for (let y = sup[x] + prof[x], i = (y - top) * W + x; y < lc.fim; y++, i += W) {
      const m = w.mat[i];
      if (!solo(m)) continue;
      const alvo = Math.min((((CC[m] * (y >= pe[x] ? 256 : fA)) >> 8) * safra) >> 8, TETO[m]);
      if (w.wat[i] < alvo) { gerada += alvo - w.wat[i]; w.wat[i] = alvo; }
    }
    // A água suspensa sobre o pé-de-grade e o subsolo; o que passou do cheio encharca de baixo para cima.
    const ps = this.suspenso;
    if (ps) { ps.s = s.suspensa * ps.colunas; gerada += ps.s; ps.acomodar(w, ps.limite); }
    lc.s = s.subsolo * lc.colunas;
    gerada += lc.s;
    lc.acomodar(w, lc.limite);
    w.ledger.gerada += gerada;
  }

  // ---- Raiz que bebe ----
  // Células da zona dos pelos de um ramo (as últimas CARGAS.ZONA do eixo, até 2 além do raio), que
  // não são raiz. Cache por ramo, refeito a cada ZONA_REFAZ tiques.
  zona(w, r) {
    let c = this.zonas.get(r.id);
    if (c && w.tick - c.t < K.ZONA_REFAZ) return c.lista;
    const W = w.width, e = r.eixo, n = e.length >> 1, d = r.raio + 2, visto = new Set(), lista = [];
    for (let k = Math.max(0, n - CG.ZONA); k < n; k++) {
      const cx = e[2 * k], cy = e[2 * k + 1];
      for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 1 || y < w.top || x >= W - 1 || y >= w.top + w.height) continue;
        const j = (y - w.top) * W + x;
        if (visto.has(j) || w.mat[j] === M.RAIZ) continue;
        visto.add(j); lista.push(j);
      }
    }
    this.zonas.set(r.id, c = { t: w.tick, lista });
    return lista;
  }
  beber(w, sol) {
    const rz = this.raizes, W = w.width;
    const chance = sol ? 256 : K.BEBE_NOITE;
    for (const r of rz.ramos) {
      if (!rz.viva(r.id)) continue;
      let n = 0;
      for (const j of this.zona(w, r)) {
        const m = w.mat[j];
        if (!(m === M.AGUA || solo(m)) || !w.wat[j]) continue;
        if (m !== M.AGUA && w.wat[j] * 256 <= CAP[m] * K.MURCHA) continue;
        if (chance < 256 && hash(w.seed, w.tick, j, 711) % 256 >= chance) continue;
        const x = j % W, y = w.top + Math.floor(j / W), t = this.tirar(w, x, y, j, 1);
        n += t; this.marcar('bebida', x, t);
      }
      if (n) {
        w.ledger.bebida += n; this.contas.bebida += n;
        this.bebidaPor.set(r.id, (this.bebidaPor.get(r.id) ?? 0) + n);
      }
    }
  }

  // Água e nitrato em trânsito (saíram pela borda de baixo da região e esperam a varredura da coluna):
  // entram nos livros (World.totalWater, Alca.nitrogenio).
  // O subsolo do lençol também conta (a água dele é do mundo).
  emTransito() { let t = (this.lencol?.s ?? 0) + (this.suspenso?.s ?? 0); for (const v of this.pend) t += v; return t; }
  nEmTransito() { let t = 0; for (const v of this.pendN) t += v; return t; }
}
