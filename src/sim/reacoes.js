import { M, P, CAP, SOL, QUEIMA, CARGAS as CG, ESPIRRO as ES } from './params.js';
import { hash } from './rng.js';
import { release } from './materials.js';
import { ESPECIE, recolorir } from './recife.js';
import { Fire, FOGO } from './fogo.js';
import { Pressure } from './pressao.js';
import { KIND } from './particles.js';

// Reações (M4). Tabela de dados: cada entrada diz quem (B, a célula que se transforma) em contato
// com quem (A, o vizinho que causa), a taxa (chance 1/taxa por tique e par), o que sai e a energia
// liberada (partículas, emissão, impulso). O motor (Reactions) só percorre a tabela: nenhuma
// reação é escrita como caso especial em outro lugar. As de contato entre células rodam a cada
// tique nos blocos acordados; as de impacto, quando uma partícula bate (particles.js chama impact).
//
// Solutos (camadas sol e solk do mundo): na água, `solk` diz o que está dissolvido (SOL) e `sol`
// quanto; no óxido de ferro e no superfosfato, `sol` é o estoque que ainda falta dissolver; no gás,
// a pressão (bolsão comprimido). Os solutos só são trocados de célula, nunca criados: ferro e
// fósforo se conservam. O ácido é consumido pelas reações (é reagente).
// J2: o óxido guarda também o P que prendeu (camada solk do óxido); a pioverdina captura o ferro
// dissolvido e o complexo sai da água (w.solutos.feCapturado).

const N4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const at = (w, x, y) => w.inside(x, y) ? w.index(x, y) : -1;

// --- Quem é quem -----------------------------------------------------------------------------
const isWater = (w, j) => w.mat[j] === M.AGUA;
const acid = (w, j) => isWater(w, j) && w.solk[j] === SOL.ACIDO && w.sol[j] > 0;
// Água que chega rápido: solta e em movimento.
const rushing = (w, j) => isWater(w, j) && !w.anchor[j] && (w.vx[j] !== 0 || w.vy[j] !== 0);
// Agregado seco e sem EPS (a cola biológica segura o torrão).
const dryClod = (w, j) => w.mat[j] === M.AGREGADO && !w.bio.eps(j) && w.wat[j] * 256 < CAP[M.AGREGADO] * P.SLAKE_DRY;
// Superfície descoberta: solo mineral exposto (a palhada, matéria orgânica, cobre).
const bare = (w, j) => (w.mat[j] === M.AREIA || w.mat[j] === M.AGREGADO || (w.mat[j] === M.ARGILA && w.wat[j] < P.MUD_WATER));
const solvent = (w, j) => isWater(w, j) && (w.solk[j] === 0 || w.solk[j] === SOL.FOSFATO) && w.sol[j] < 255;
const pressed = (w, j) => w.mat[j] === M.GAS && w.sol[j] > 0;
// Gás que queima (metano e fosfina; o CO₂, o N₂O e o ar preso não) e matéria orgânica seca.
const flammable = (w, j) => w.mat[j] === M.GAS && QUEIMA[w.solk[j]] === 1;
// Água com P dissolvido, e o óxido que ainda tem onde prender P.
const plume = (w, j) => isWater(w, j) && w.solk[j] === SOL.FOSFATO && w.sol[j] > 0;
// O P que o ácido solta não volta para o óxido (decisão do Marco, 07/12/2026). O ácido é o orgânico
// da solubilizadora: ocupa os sítios do óxido e prende o Fe. Por isso só prende P o óxido intacto
// (com todo o Fe, FE_STOCK; o primeiro ataque do ácido sempre tira Fe, então óxido atacado = óxido
// que perdeu Fe) e sem ácido encostado.
const acidOn = (w, i) => {
  const x = i % w.width, y = w.top + Math.floor(i / w.width);
  for (const [dx, dy] of N4) { const k = at(w, x + dx, y + dy); if (k >= 0 && acid(w, k)) return true; }
  return false;
};
const fixes = (w, j) => w.mat[j] === M.OXIDO && w.solk[j] < P.P_FIXA_MAX && w.sol[j] >= P.FE_STOCK && !acidOn(w, j);
const dryOrganic = (w, j) => w.mat[j] === M.ORGANICA && w.wat[j] * 256 < CAP[M.ORGANICA] * P.FOGO_SECO;
const N8 = [[0, 1], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
// J2 (Parte B): colônia que o ácido forte desbota (a solubilizadora, que o produz, resiste).
const desbota = (w, j) => w.mat[j] === M.VIDA && w.solk[j] !== ESPECIE.SOLUBILIZADORA;

export const REACOES = [
  { nome: 'desagregacao', rotulo: 'Água que chega rápido + agregado seco sem EPS → grãos soltos e ar',
    mats: [M.AGREGADO], b: dryClod, a: rushing, taxa: P.REA_SLAKE, impacto: 'gota', energia: 'grãos lançados; bolhas do ar preso',
    reagir: (R, w, i, j) => R.slake(w, i, j) },
  { nome: 'esfarelamento', rotulo: 'Água que chega rápido + coprólito → grãos soltos (o coprólito é firme, mas desmancha com água)',
    mats: [M.COPROLITO], b: (w, j) => w.mat[j] === M.COPROLITO, a: rushing, taxa: P.REA_COPRO, energia: 'nenhuma: os grãos caem na água',
    reagir: (R, w, i) => R.crumble(w, i) },
  { nome: 'selamento', rotulo: 'Gota que cai + superfície descoberta → crosta (menos infiltração)',
    mats: [], b: bare, a: null, taxa: P.REA_SEAL, impacto: 'gota-de-cima', energia: 'respingo (partículas do M3)',
    reagir: (R, w, i) => R.seal(w, i) },
  { nome: 'efervescencia', teste: true, rotulo: 'Ácido + calcário → CO₂ (gás pesado, que apaga o fogo)',
    mats: [M.CALCARIO], b: (w, j) => w.mat[j] === M.CALCARIO, a: (w, j) => acid(w, j) && w.sol[j] >= P.ACID_COST_CA, taxa: P.REA_ACID_CA, energia: 'bolhas; brilho no ponto de contato',
    reagir: (R, w, i, j) => R.fizz(w, i, j) },
  { nome: 'ferro', rotulo: 'Ácido + óxido de ferro → ferro dissolvido (tinge a água); o óxido com P solta o P junto',
    mats: [M.OXIDO], b: (w, j) => w.mat[j] === M.OXIDO && (w.sol[j] > 0 || w.solk[j] > 0), a: acid, taxa: P.REA_ACID_FE, energia: 'nenhuma: a água muda de cor (e a pluma de P volta)',
    reagir: (R, w, i, j) => R.rust(w, i, j) },
  { nome: 'fixacao', rotulo: 'Água com P + óxido de ferro intacto → o P fica preso no óxido (a pluma apaga); o óxido que o ácido atacou não prende mais',
    mats: [M.OXIDO], b: fixes, a: plume, taxa: P.REA_FIXA, energia: 'nenhuma: a pluma perde o brilho',
    reagir: (R, w, i, j) => R.fix(w, i, j) },
  { nome: 'desbota', rotulo: 'Ácido forte + colônia → a colônia morre e desbota (vira matéria orgânica pálida); a solubilizadora resiste',
    mats: [M.VIDA], b: desbota, a: (w, j) => acid(w, j) && w.sol[j] >= CG.DESBOTA_MIN, taxa: CG.DESBOTA, energia: 'nenhuma: a cor some',
    reagir: (R, w, i, j) => R.desbotar(w, i, j) },
  { nome: 'fosfato', rotulo: 'Água + superfosfato → P dissolvido (pluma)',
    mats: [M.SUPERFOSFATO], b: (w, j) => w.mat[j] === M.SUPERFOSFATO && w.sol[j] > 0, a: solvent, taxa: P.REA_P, energia: 'pluma com brilho fraco',
    reagir: (R, w, i, j) => R.dissolve(w, i, j) },
  { nome: 'jato', rotulo: 'Gás sob pressão + abertura → jato; bolsão grande → explosão',
    mats: [M.GAS], b: pressed, a: (w, j) => w.mat[j] === M.AR, taxa: 1, energia: 'gás lançado em jato; impulso radial se grande',
    // Ar de um compartimento fechado não é saída: o gás comprime o ar junto e a pressão fica.
    reagir: (R, w, i, j) => { if (!R.pressure.filled(w, i)) R.vent(w, i, j); } },
  // Cadeia (sem vizinho fixo: quem dispara é a faísca, a chama ou a explosão; veja ignite e blast).
  { nome: 'combustao', rotulo: 'Faísca ou chama + gás inflamável → chama que corre pelo bolsão',
    mats: [], b: flammable, a: null, taxa: 1, energia: 'faíscas e luz; consome o gás',
    reagir: (R, w, i) => R.ignite(w, i) },
  { nome: 'detonacao', rotulo: 'Chama ou explosão + bolsão sob pressão → estoura (e estoura os vizinhos)',
    mats: [], b: pressed, a: null, taxa: 1, energia: 'explosão proporcional ao bolsão',
    reagir: (R, w, i) => R.detonate(w, i) },
  { nome: 'queima', rotulo: 'Chama + matéria orgânica seca → brasas que sobem, grudam e pingam',
    mats: [], b: dryOrganic, a: null, taxa: 1, energia: 'brasas; a água da matéria evapora',
    reagir: (R, w, i) => R.burn(w, i) },
];

export class Reactions {
  constructor(w, parts) {
    this.parts = parts;
    // Entradas de contato indexadas pelo material de B (`mats` na tabela, a única fonte).
    this.byMat = new Map();
    for (const e of REACOES) if (e.a) for (const m of e.mats) {
      if (!this.byMat.has(m)) this.byMat.set(m, []);
      this.byMat.get(m).push(e);
    }
    this.glowing = [];
    // Cadeia: o que vai pegar fogo ou estourar daqui a alguns tiques ([tique, célula, o quê]).
    this.pending = [];
    this.queued = new Uint8Array(w.mat.length);
    // Bolsão inflamável já aceso (a frente de chama corre por ele; não detona de novo).
    this.lit = new Uint8Array(w.mat.length);
    this.airPending = [];
    this.counts = Object.fromEntries(REACOES.map(e => [e.nome, 0]));
    this.counts.pioverdina = 0; this.counts.fatuo = 0;
    if (parts) parts.reactions = this;
    // Fogo: calor nas células de ar e brasa na palha (fogo.js).
    this.fire = w.fire = new Fire(w, this);
    // Pressão do gás preso (pressao.js): cresce com a produção, empurra e racha o que está em cima.
    this.pressure = new Pressure(this);
  }
  // Marca uma célula como emissiva por alguns tiques (o brilho fica no lugar da reação).
  glow(w, i, value = 255) {
    if (!w.glow[i]) this.glowing.push(i);
    w.glow[i] = Math.max(w.glow[i], value);
  }
  run(w) {
    this.chain(w);
    this.fire.run(w);
    const size = w.chunk, width = w.width;
    for (let y = w.ay; y < w.ay + w.ah; y++) {
      for (let cx = w.ax; cx < w.ax + w.aw; cx += size) {
        if (!w.awake(w.chunkAt(cx, y))) continue;
        let i = w.index(cx, y);
        for (let x = cx; x < cx + size; x++, i++) {
          const m = w.mat[i];
          if (m === M.AGUA) { if (w.sol[i]) this.spread(w, x, y, i); continue; }
          if (m === M.GAS && w.sol[i]) this.pressure.press(w, x, y, i);
          const list = this.byMat.get(m);
          if (!list) continue;
          for (const e of list) {
            if (!e.b(w, i)) continue;
            const h = hash(w.seed, w.tick, (y - w.top) * width + x, 90);
            let j = -1;
            for (let n = 0; n < 4 && j < 0; n++) {
              const [dx, dy] = N4[(n + h) & 3], k = at(w, x + dx, y + dy);
              if (k >= 0 && e.a(w, k)) j = k;
            }
            if (j < 0) continue;
            // A causa está presente: o bloco fica acordado até a reação acontecer.
            w.quiet[w.chunkAt(x, y)] = 0;
            if ((h >>> 8) % e.taxa) break;
            e.reagir(this, w, i, j);
            this.counts[e.nome]++;
            break;
          }
        }
      }
    }
    // O brilho das reações se apaga em GLOW_TICKS tiques.
    const step = Math.max(1, Math.ceil(255 / P.GLOW_TICKS));
    let n = 0;
    for (const i of this.glowing) { w.glow[i] = Math.max(0, w.glow[i] - step); if (w.glow[i]) this.glowing[n++] = i; }
    this.glowing.length = n;
  }
  // Difusão do soluto na água: metade da diferença (1/2^SOL_SPREAD) passa para um vizinho d'água
  // sorteado, se ele tiver o mesmo soluto ou nenhum. Só troca: conserva.
  spread(w, x, y, i) {
    const h = hash(w.seed, w.tick, (y - w.top) * w.width + x, 91);
    const [dx, dy] = N4[h & 3], j = at(w, x + dx, y + dy);
    if (j < 0 || w.mat[j] !== M.AGUA) return;
    // Pioverdina encosta em ferro dissolvido: captura a mesma quantidade das duas; o complexo sai da
    // água (fica no livro-caixa, para a Pseudomonas na Parte B). O brilho verde apaga junto.
    const a = w.solk[i], b = w.solk[j];
    if ((a === SOL.PIOVERDINA && b === SOL.FERRO) || (a === SOL.FERRO && b === SOL.PIOVERDINA)) {
      const t = Math.min(w.sol[i], w.sol[j]);
      w.sol[i] -= t; w.sol[j] -= t;
      if (!w.sol[i]) w.solk[i] = 0;
      if (!w.sol[j]) w.solk[j] = 0;
      w.solutos.feCapturado += t; this.counts.pioverdina++;
      w.quiet[w.chunkAt(x, y)] = 0;
      return;
    }
    // Ácido e água com o que ele tirou do óxido (ferro ou P) se misturam trocando de lugar: o ácido de
    // trás chega ao óxido e a poça inteira se tinge, em vez de a primeira camada isolar o resto. Só
    // troca: conserva.
    if ((w.solk[i] === SOL.FERRO || w.solk[i] === SOL.FOSFATO) && w.solk[j] === SOL.ACIDO && (h >>> 4) % P.SOL_MIX === 0) {
      const s = w.sol[i], k = w.solk[i]; w.sol[i] = w.sol[j]; w.solk[i] = SOL.ACIDO; w.sol[j] = s; w.solk[j] = k;
      w.quiet[w.chunkAt(x, y)] = 0;
      return;
    }
    if (w.solk[j] && w.solk[j] !== w.solk[i]) return;
    const d = (w.sol[i] - w.sol[j]) >> P.SOL_SPREAD;
    if (d <= 0) return;
    w.sol[i] -= d; w.sol[j] += d; w.solk[j] = w.solk[i];
    if (!w.sol[i]) w.solk[i] = 0;
    w.quiet[w.chunkAt(x, y)] = 0;
  }
  // Impacto de partícula (chamado por particles.js antes da física). Devolve 0: a física segue.
  impact(w, parts, k, hx, hy, blockX, blockY, speed) {
    const j = at(w, hx, hy);
    if (j < 0 || parts.mat[k] !== M.AGUA) return 0;
    const h = hash(w.seed, w.tick, parts.id[k], 92);
    for (const e of REACOES) {
      if (!e.impacto || !e.b(w, j)) continue;
      if (e.impacto === 'gota-de-cima' && !(blockY && parts.vy[k] > 0 && speed >= P.SEAL_V)) continue;
      if (e.impacto === 'gota' && speed < P.PART_SPLASH_V) continue;
      if ((h >>> 4) % e.taxa) continue;
      // A gota vem de onde a partícula estava (o vizinho que causa).
      e.reagir(this, w, j, -1);
      this.counts[e.nome]++;
      return 0;
    }
    return 0;
  }
  // --- Cadeia ---------------------------------------------------------------------------------
  // Agenda uma célula para pegar fogo (0) ou estourar (1) daqui a `delay` tiques.
  schedule(w, i, delay, what = 0) {
    if (this.queued[i]) return;
    this.queued[i] = 1;
    this.pending.push([w.tick + Math.max(1, delay), i, what]);
    w.quiet[w.chunkAt(i % w.width, w.top + Math.floor(i / w.width))] = 0;
  }
  chain(w) {
    if (this.airPending.length) {
      const due = [], keep = [];
      for (const it of this.airPending) (it[0] <= w.tick ? due : keep).push(it);
      this.airPending = keep;
      this.boom = [0, 0, 0];
      for (const [, g] of due) this.igniteAir(w, g);
      // A nuvem que queimou neste tique, somada: se foi muita, a tela treme (sem clarão).
      const [sum, bx, by] = this.boom, energy = Math.round(sum * P.GAS_AR_E / 4096);
      if (energy >= P.GAS_ESTOURO_TREME) {
        const f = this.parts.flashes;
        f.push({ x: Math.round(bx / sum), y: Math.round(by / sum), energia: Math.min(P.GAS_TREME_MAX, energy), tique: w.tick, tremor: true });
        if (f.length > 16) f.shift();
      }
    }
    if (!this.pending.length) return;
    const due = [], keep = [];
    for (const it of this.pending) (it[0] <= w.tick ? due : keep).push(it);
    this.pending = keep;
    for (const [, i, what] of due) {
      this.queued[i] = 0;
      // 1: ruptura (choque frio: o bolsão descomprime); 2: detonação (choque quente); 0: fogo.
      if (what === 1) this.rupture(w, i);
      else if (what === 2) this.detonate(w, i);
      else this.fireAt(w, i);
    }
  }
  // A chama chega à célula: o que ali queima, queima.
  fireAt(w, i) {
    if (flammable(w, i)) this.ignite(w, i);
    else if (dryOrganic(w, i)) this.burn(w, i);
  }
  // Gás inflamável acende: a célula vira chama (consome o gás, solta faíscas) e passa o fogo aos
  // vizinhos. Se o bolsão está sob pressão, detona inteiro.
  ignite(w, i) {
    if (!flammable(w, i)) return;
    // Gás confinado que acende estoura (com ou sem pressão; a pressão só aumenta a força).
    if (!this.lit[i]) { this.detonate(w, i); return; }
    this.fire.burnGas(w, i);
  }
  // Matéria orgânica seca pega fogo: vira brasa (fogo.js), se não houver água encostada.
  burn(w, i) {
    if (!dryOrganic(w, i)) return;
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    for (const [dx, dy] of N4) { const k = at(w, x + dx, y + dy); if (k >= 0 && isWater(w, k)) return; }
    this.fire.kindle(w, i);
  }
  // Ferramenta Fogo (cena de teste): acende o que queima sob o pincel — gás no solo, gás solto no
  // ar, palha seca — e deixa algumas brasas onde tocou, para se ver onde o fogo foi posto.
  light(w, x, y) {
    const k = at(w, x, y);
    if (k < 0) return;
    const m = w.mat[k], h = hash(w.seed, w.tick, k, 106);
    if (m === M.GAS || m === M.ORGANICA) this.schedule(w, k, 1);
    else if (m === M.AR) {
      this.scheduleAir(w, this.airAt(w, x, y), 1);
      this.fire.put(w, k, 200 + h % 56, FOGO.PALHA);
    }
  }
  // Gás inflamável solto no ar (célula de ar g, grade grossa do air.js): queima de uma vez, solta
  // faíscas espalhadas pela célula e passa a chama às células de ar vizinhas.
  airAt(w, x, y) { const air = this.air; return air ? air.cell(w, x, y) : -1; }
  scheduleAir(w, g, delay) {
    const air = this.air;
    // Ralo demais não acende; com CO₂ demais na mesma célula de ar, também não (abafado).
    if (!air || g < 0 || air.f[g] < P.AIR_FOGO_MIN || air.k[g] >= P.AIR_APAGA) return;
    if (this.airPending.some(it => it[1] === g)) return;
    this.airPending.push([w.tick + Math.max(1, delay), g]);
  }
  igniteAir(w, g) {
    const air = this.air;
    if (!air || g < 0 || air.f[g] < P.AIR_FOGO_MIN) return;
    const amount = air.f[g];
    air.d[g] = Math.max(0, air.d[g] - amount); air.f[g] = 0;
    w.gasLedger.queimadoAr = (w.gasLedger.queimadoAr || 0) + amount;
    this.counts.combustao++;
    const c = air.c, gx = g % air.gw, gy = Math.floor(g / air.gw), h = hash(w.seed, w.tick, g, 103);
    // Expansão da nuvem que queima: sopra o ar para fora (as chamas vão junto) e, se havia muito
    // gás, quebra e arremessa o solo encostado.
    const cx = w.ax + gx * c + (c >> 1), cy = w.ay + gy * c + (c >> 1);
    this.blow(w, cx, cy, c * 3, Math.round(amount * P.GAS_AR_SOPRO / 4096));
    const e = Math.round(amount * P.GAS_AR_E / 4096);
    if (e > 8) this.parts.shatter(w, cx, cy, e, P.GAS_AR_R, 0, true);
    if (this.boom) { this.boom[0] += amount; this.boom[1] += cx * amount; this.boom[2] += cy * amount; }
    // Chamas azuis espalhadas pela célula de ar, mais quentes quanto mais gás havia.
    const n = Math.max(1, Math.round(amount * P.AIR_FOGO_FAISCAS / 4096));
    for (let k = 0; k < n; k++) {
      const r = hash(w.seed, h, k, 104), x = w.ax + gx * c + r % c, y = w.ay + gy * c + (r >>> 8) % c;
      if (w.inside(x, y)) this.fire.put(w, w.index(x, y), 170 + (r >>> 16) % 86, FOGO.GAS);
    }
    for (const [dx, dy] of N4) {
      const nx = gx + dx, ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= air.gw || ny >= air.gh) continue;
      this.scheduleAir(w, ny * air.gw + nx, P.AIR_FOGO_PASSO + ((h >>> (4 + dx + 2 * dy + 3)) & 1));
    }
  }
  // Gás que queima sai da conta (vira chama, não ar nem gás).
  consume(w, i, x, y) {
    w.mat[i] = M.AR; w.anchor[i] = 0; w.wat[i] = 0; w.vx[i] = w.vy[i] = 0;
    w.cr[i] = w.cg[i] = w.cb[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
    this.lit[i] = 0;
    w.gasLedger.queimado++;
    w.poreVersion++; w.touch(x, y);
  }
  // Chama: faíscas que sobem da célula (a chama do gás, curta; a brasa da matéria orgânica, longa).
  flame(w, x, y, count, h, ember) {
    const parts = this.parts;
    for (let n = 0; n < count; n++) {
      const g = hash(w.seed, h, n, 99);
      const p = parts.spawn(x * 256 + 128, y * 256 + 128, (g % 601) - 300, -150 - ((g >>> 10) % (ember ? 500 : 350)), 2);
      if (p < 0) return;
      parts.life[p] = (ember ? P.SPARK_LIFE : P.SPARK_LIFE >> 1) + (g >>> 20) % P.SPARK_LIFE_VAR;
      parts.glow[p] = 255; parts.cr[p] = 255; parts.cg[p] = ember ? 170 : 214; parts.cb[p] = ember ? 70 : 120;
      // Chama de gás (azul no desenho, snapshot.js); a brasa da palha é a faísca de sempre.
      if (!ember) parts.carga[p] = 1;
    }
  }
  // Bolsão sob pressão estoura. Inflamável: detona (o gás todo queima numa explosão do tamanho do
  // bolsão). Inerte: descomprime de uma vez (jato; grande, explosão), pela célula atingida.
  detonate(w, i) {
    if (!pressed(w, i) && !flammable(w, i)) return;
    const width = w.width, seen = new Set([i]), list = [i];
    let sx = 0, sy = 0, burns = false;
    for (let q = 0; q < list.length && list.length < 6000; q++) {
      const c = list[q], x = c % width, y = w.top + Math.floor(c / width);
      sx += x; sy += y; burns ||= flammable(w, c);
      for (const [dx, dy] of N4) {
        const k = at(w, x + dx, y + dy);
        if (k >= 0 && !seen.has(k) && w.mat[k] === M.GAS) { seen.add(k); list.push(k); }
      }
    }
    this.counts.detonacao++;
    if (!burns) { this.vent(w, i, i); return; }
    // Inflamável: não é a explosão do ar comprimido. A chama corre pelo bolsão a partir de onde
    // acendeu (fogo.js: cada célula queima para longe de quem a acendeu, mais rápido e quebrando
    // parede mais dura quanto maior a pressão) e o choque quente acende os bolsões vizinhos, com
    // atraso pela distância (cadeia).
    // O estouro: a queima multiplica o volume do gás de uma vez; o bolsão inteiro empurra o solo
    // em volta (mais que o ar comprimido, e mais quanto maior e mais pressionado o bolsão) e sopra o
    // ar para fora, levando as chamas. Sem poeira nem clarão: quem brilha é o fogo.
    const n = list.length, cx = Math.round(sx / n), cy = Math.round(sy / n);
    let total = 0;
    for (const c of list) { this.lit[c] = 1; total += w.sol[c]; }
    const mean = total / n, push = Math.max(P.GAS_PRESSURE >> 1, mean);
    // Bolsão pequeno (bolha, punhado de gás) estoura pouco: a base cresce com o tamanho até 64 células.
    const base = P.GAS_ESTOURO_BASE * Math.min(n, 64) / 64;
    const energy = Math.round(Math.min(P.GAS_ESTOURO_MAX, base + n * P.GAS_ESTOURO_CEL / 16) * push / P.GAS_PRESSURE);
    const reach = Math.min(P.GAS_ESTOURO_RAIO_MAX, P.DETON_RAIO + Math.round(Math.sqrt(n) * P.GAS_ESTOURO_RAIO / 16));
    const radius = Math.min(P.EXPLO_RADIUS, P.DETON_RAIO + Math.round(Math.sqrt(n)));
    this.blast(w, cx, cy, radius, true);
    this.parts.shatter(w, cx, cy, energy, reach, 0, true);
    if (w.palette) release(w, cx, cy, reach + 3);
    this.blow(w, cx, cy, reach, energy * P.GAS_ESTOURO_AR);
    // Tremor de tela, sem o clarão branco do ar comprimido (quem ilumina é o fogo).
    if (energy >= P.GAS_ESTOURO_TREME) {
      const f = this.parts.flashes;
      f.push({ x: cx, y: cy, energia: Math.min(P.GAS_TREME_MAX, energy), tique: w.tick, tremor: true });
      if (f.length > 16) f.shift();
    }
    this.fire.burnGas(w, i);
  }
  // Sopro radial no ar simulado (as chamas e o gás solto vão junto).
  blow(w, x0, y0, reach, strength) {
    const air = this.air;
    if (!air) return;
    const c = air.c, r = Math.ceil(reach / c);
    const g0 = air.cell(w, x0, y0);
    if (g0 < 0) return;
    const gx0 = g0 % air.gw, gy0 = Math.floor(g0 / air.gw);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const gx = gx0 + dx, gy = gy0 + dy, d2 = dx * dx + dy * dy;
      if (!d2 || d2 > r * r || gx < 0 || gy < 0 || gx >= air.gw || gy >= air.gh) continue;
      const g = gy * air.gw + gx, d = Math.sqrt(d2), f = strength * (r + 1 - d) / ((r + 1) * d);
      air.u[g] += Math.round(dx * f); air.v[g] += Math.round(dy * f);
    }
    air.active = true;
  }
  // Choque frio (explosão de ar comprimido, outro bolsão que estourou): o bolsão sob pressão
  // racha e descomprime (jato; grande, explosão), sem acender nada.
  rupture(w, i) {
    if (!pressed(w, i)) return;
    this.counts.detonacao++;
    this.vent(w, i, i);
  }
  // Uma explosão alcança o que está em volta, com atraso pela distância. Toda explosão racha os
  // bolsões sob pressão (fria: descomprimem; quente: detonam). Só a quente (gás que detonou) acende:
  // o gás inflamável dentro do raio queima na hora, o de fora e o solto no ar pegam fogo, e a matéria
  // orgânica seca também. O ar comprimido e o bolsão que só descomprime não acendem nada.
  blast(w, x0, y0, radius, hot = false) {
    const reach = Math.ceil(radius * P.CADEIA_ALCANCE / 8);
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > reach * reach) continue;
      const x = x0 + dx, y = y0 + dy, k = at(w, x, y);
      if (k < 0) continue;
      const m = w.mat[k];
      if (!hot && !(m === M.GAS && pressed(w, k))) continue;
      // Gás inflamável solto no ar: uma vez por célula de ar (no canto dela).
      if (m === M.AR && this.air && (x - w.ax) % this.air.c === 0 && (y - w.ay) % this.air.c === 0)
        this.scheduleAir(w, this.airAt(w, x, y), 1 + Math.floor(Math.sqrt(d2) / P.CADEIA_VEL));
      if (m !== M.GAS && m !== M.ORGANICA) continue;
      const d = Math.sqrt(d2), late = 1 + Math.floor(d / P.CADEIA_VEL);
      if (m === M.GAS) {
        if (pressed(w, k)) { if (!this.lit[k]) this.schedule(w, k, late, hot ? 2 : 1); }
        else if (flammable(w, k)) {
          this.schedule(w, k, late);
        }
      } else if (dryOrganic(w, k) && hash(w.seed, w.tick, k, 102) % P.FOGO_ORG === 0) this.schedule(w, k, late + P.FOGO_ORG_PASSO);
    }
  }
  // Ácido da cápsula do lançador.
  acid(parts, p) {
    parts.solk[p] = SOL.ACIDO; parts.sol[p] = P.ACID_DOSE;
    parts.cr[p] = 204; parts.cg[p] = 178; parts.cb[p] = 236;
  }

  // --- Produtos -------------------------------------------------------------------------------
  // Desagregação: o torrão seco estoura em grãos soltos, lançados para longe da água, e o ar preso
  // sai em bolhas (matéria nova vinda dos poros: entra no livro-caixa do gás).
  slake(w, i, j) {
    const x0 = i % w.width, y0 = w.top + Math.floor(i / w.width);
    let ox = 0, oy = -1;
    if (j >= 0) { ox = x0 - j % w.width; oy = y0 - (w.top + Math.floor(j / w.width)); }
    const r = P.SLAKE_RADIUS, parts = this.parts;
    let n = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = x0 + dx, y = y0 + dy, k = at(w, x, y);
      if (k < 0 || !dryClod(w, k)) continue;
      const h = hash(w.seed, w.tick, (y - w.top) * w.width + x, 93);
      const v = P.SLAKE_KICK;
      const p = parts.lift(w, x, y, ox * v + dx * 120 + (h % 401) - 200, oy * v + dy * 120 - 260 - ((h >>> 9) % 300));
      if (p < 0) continue;
      if (++n % P.SLAKE_AIR === 0) this.bubble(w, x, y, h);
    }
  }
  // Bolha de gás (ar preso ou CO₂) que sai como partícula subindo.
  bubble(w, x, y, h) {
    const parts = this.parts;
    const p = parts.spawn(x * 256 + 128, y * 256 + 128, ((h >>> 3) % 201) - 100, -300);
    if (p < 0) return;
    parts.mat[p] = M.GAS;
    const g = w.palette?.[M.GAS];
    if (g?.length) { const c = 3 * ((h >>> 12) % (g.length / 3)); parts.cr[p] = g[c]; parts.cg[p] = g[c + 1]; parts.cb[p] = g[c + 2]; }
    parts.solk[p] = SOL.INERTE;
    w.gasLedger.criado++;
  }
  // Esfarelamento do coprólito: a célula vira grão solto (areia, com a mesma cor), que cai.
  crumble(w, i) {
    w.mat[i] = M.AREIA; w.anchor[i] = 0; w.flags[i] = 0; w.poreVersion++;
    w.touch(i % w.width, w.top + Math.floor(i / w.width));
  }
  // Selamento: a superfície vira crosta fina (compactada, mais escura), que quase não infiltra.
  seal(w, i) {
    w.mat[i] = M.COMPACTADO; w.anchor[i] = 1; w.flags[i] = 0;
    w.cr[i] = (w.cr[i] * 170) >> 8; w.cg[i] = (w.cg[i] * 165) >> 8; w.cb[i] = (w.cb[i] * 160) >> 8;
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    w.touch(x, y);
  }
  // Efervescência: o calcário vira bolha de CO₂ e consome ácido; brilho no ponto de contato.
  fizz(w, i, j) {
    w.sol[j] = Math.max(0, w.sol[j] - P.ACID_COST_CA);
    if (!w.sol[j]) w.solk[j] = 0;
    this.efervescer(w, i);
    this.glow(w, j, 140);
  }
  // A gota de ácido grudada (no teto ou escorrendo na parede) também ataca o calcário em que encosta:
  // a mesma efervescência, com o ácido saindo da gota (partícula k), no ritmo REA_ACID_CA.
  fizzGota(w, i, parts, k) {
    parts.sol[k] = Math.max(0, parts.sol[k] - P.ACID_COST_CA);
    if (!parts.sol[k]) parts.solk[k] = 0;
    this.counts.efervescencia++;
    this.efervescer(w, i);
    // A gota está no ar: a bolha de CO₂ sai para o ar da cavidade (ar simulado) e a gota entra no
    // buraco que abriu (continua grudada, comendo, enquanto tiver força).
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    if (this.air) {
      w.mat[i] = M.AR; w.solk[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
      this.air.deposit(w, x, y, SOL.CO2);
      w.gasLedger.escapou++;
      parts.x[k] = x * 256 + 128; parts.y[k] = y * 256 + 128;
    }
  }
  efervescer(w, i) {
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    w.mat[i] = M.GAS; w.anchor[i] = 0; w.wat[i] = 0; w.vx[i] = w.vy[i] = 0; w.sol[i] = 0; w.solk[i] = SOL.CO2; w.flags[i] = 0;
    const g = w.palette?.[M.GAS], h = hash(w.seed, w.tick, i, 94);
    if (g?.length) { const c = 3 * (h % (g.length / 3)); w.cr[i] = g[c]; w.cg[i] = g[c + 1]; w.cb[i] = g[c + 2]; }
    w.gasLedger.criado++;
    this.glow(w, i, 200);
    this.bolhasVisiveis(w, x, y, h);
    // Sem saída para o ar (cavidade fechada), o CO₂ novo faz pressão.
    this.pressure.produced(w, i, P.GAS_PROD);
    w.poreVersion++; w.touch(x, y);
    // A água em volta (mesmo a pintada) se solta, para a bolha subir e o ácido descer.
    release(w, x, y, 2, true);
  }
  // Efervescência visível (escala de lançador, 11/12/2026): ES.BOLHAS bolhas de poeira (sem massa,
  // sem conta no livro do gás) na cor do gás, subindo de (x, y). Só desenho.
  bolhasVisiveis(w, x, y, h0) {
    const parts = this.parts, g = w.palette?.[M.GAS];
    if (!parts) return;
    for (let q = 0; q < ES.BOLHAS; q++) {
      const h = hash(h0, q, x, 95), v = ES.BOLHA_V;
      const p = parts.spawn(x * 256 + 128, y * 256 + 128, (h % (v + 1)) - (v >> 1), -v - ((h >>> 10) % (2 * v)), KIND.POEIRA);
      if (p < 0) return;
      parts.carga[p] = 1; parts.life[p] = ES.POEIRA_VIDA + ((h >>> 20) % ES.POEIRA_VIDA);
      if (g?.length) { const c = 3 * ((h >>> 14) % (g.length / 3)); parts.cr[p] = g[c]; parts.cg[p] = g[c + 1]; parts.cb[p] = g[c + 2]; }
      else { parts.cr[p] = 220; parts.cg[p] = 230; parts.cb[p] = 235; }
    }
  }
  // Ferro: o ácido da gota passa a carregar o ferro que tira do óxido (o ácido se gasta). O óxido
  // com P preso solta também o P: o primeiro ataque tira Fe (o óxido fica marcado como atacado e não
  // prende mais P); depois sai um dos dois, sorteado (o que restar sai depois); o óxido só se acaba
  // quando não tem mais nenhum.
  rust(w, i, j) {
    const daP = w.solk[i] > 0 && w.sol[i] < P.FE_STOCK && (!w.sol[i] || (hash(w.seed, w.tick, i, 96) & 1));
    if (daP) {
      const t = Math.min(w.solk[i], P.P_LIBERA);
      w.solk[j] = SOL.FOSFATO; w.sol[j] = t; w.solk[i] -= t;
    } else {
      const t = Math.min(w.sol[j], w.sol[i], P.FE_STEP);
      w.solk[j] = SOL.FERRO; w.sol[j] = t; w.sol[i] -= t;
    }
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    if (!w.sol[i] && !w.solk[i]) this.empty(w, i, x, y);
    w.touch(x, y); release(w, x, y, 2, true);
  }
  // Desbota: a célula viva i vira matéria orgânica pálida (presa onde estava) e gasta ácido de j.
  desbotar(w, i, j) {
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    if (w.cargas) w.cargas.marca[i] = 0;
    w.mat[i] = M.ORGANICA; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
    w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    w.cr[i] = (w.cr[i] + 3 * 176) >> 2; w.cg[i] = (w.cg[i] + 3 * 166) >> 2; w.cb[i] = (w.cb[i] + 3 * 146) >> 2;
    w.sol[j] = Math.max(0, w.sol[j] - CG.DESBOTA_GASTO);
    if (!w.sol[j]) w.solk[j] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
  }
  // Fixação: a água com P perde P para o óxido encostado (o óxido guarda até P_FIXA_MAX).
  fix(w, i, j) {
    const t = Math.min(P.P_FIXA, w.sol[j], P.P_FIXA_MAX - w.solk[i]);
    if (t <= 0) return;
    w.sol[j] -= t; w.solk[i] += t;
    if (!w.sol[j]) w.solk[j] = 0;
    w.touch(i % w.width, w.top + Math.floor(i / w.width));
  }
  // Superfosfato: o grânulo passa P para a água em volta, até se acabar, célula a célula.
  dissolve(w, i, j) {
    const t = Math.min(P.P_STEP, w.sol[i], 255 - w.sol[j]);
    w.solk[j] = SOL.FOSFATO; w.sol[j] += t; w.sol[i] -= t;
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    if (!w.sol[i]) this.empty(w, i, x, y);
    w.touch(x, y);
  }
  empty(w, i, x, y) {
    w.mat[i] = M.AR; w.anchor[i] = 0; w.wat[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
    w.poreVersion++; release(w, x, y, 1, true);
  }
  // Gás sob pressão encontra uma abertura: o bolsão inteiro descomprime. Pequeno: sai em jato pela
  // abertura (as células do bolsão viram partículas de gás com velocidade para fora). Grande:
  // explosão física na abertura e o resto em jato.
  vent(w, i, j) {
    // Bolsão aceso: a frente de chama está correndo por ele; não sai em jato frio.
    if (this.lit[i]) return;
    const width = w.width, seen = new Set([i]), list = [i];
    let sx = 0, sy = 0;
    for (let q = 0; q < list.length && list.length < 6000; q++) {
      const c = list[q], x = c % width, y = w.top + Math.floor(c / width);
      sx += x; sy += y;
      for (const [dx, dy] of N4) {
        const k = at(w, x + dx, y + dy);
        if (k >= 0 && !seen.has(k) && pressed(w, k)) { seen.add(k); list.push(k); }
      }
    }
    const n = list.length, ox = j % width, oy = w.top + Math.floor(j / width);
    const cx = Math.round(sx / n), cy = Math.round(sy / n);
    let total = 0;
    for (const c of list) total += w.sol[c];
    const mean = Math.round(total / n);
    // Pressão baixa: só despressuriza; o gás sai pela abertura no ritmo normal (fluid.js, escape).
    if (mean < P.GAS_VAZA) { for (const c of list) w.sol[c] = 0; return; }
    let dx = ox - cx, dy = oy - cy;
    const len = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy)));
    if (!dx && !dy) dy = -1;
    for (const c of list) w.sol[c] = 0;
    // Explosão fria só quando um bolsão grande e de alta pressão se abre de uma vez; a pressão que
    // subiu devagar (pressao.js) abre caminho antes e sai em jato. O jato é mais forte quanto maior
    // a pressão.
    if (n >= P.GAS_BLAST_MIN && mean >= P.GAS_BLAST_P) this.parts.explode(w, ox, oy, P.GAS_BLAST_ENERGY);
    const v = Math.round(P.GAS_JET_V * Math.max(P.GAS_JET_MIN, mean) / P.GAS_PRESSURE);
    // Em jato só as GAS_JATO_MAX células mais perto da abertura (a busca sai dela); o resto do
    // bolsão fica despressurizado e sai depois, pelo escape normal.
    for (let q = 0; q < list.length && q < P.GAS_JATO_MAX; q++) {
      const c = list[q];
      if (w.mat[c] !== M.GAS) continue;
      const x = c % width, y = w.top + Math.floor(c / width), h = hash(w.seed, w.tick, c, 95);
      this.parts.lift(w, x, y, Math.trunc(dx * v / len) + (h % 301) - 150, Math.trunc(dy * v / len) + ((h >>> 9) % 301) - 150);
    }
    this.glow(w, j, 120);
  }
}
