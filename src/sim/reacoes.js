import { M, P, CAP, SOL } from './params.js';
import { hash } from './rng.js';
import { release } from './materials.js';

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

export const REACOES = [
  { nome: 'desagregacao', rotulo: 'Água que chega rápido + agregado seco sem EPS → grãos soltos e ar',
    mats: [M.AGREGADO], b: dryClod, a: rushing, taxa: P.REA_SLAKE, impacto: 'gota', energia: 'grãos lançados; bolhas do ar preso',
    reagir: (R, w, i, j) => R.slake(w, i, j) },
  { nome: 'selamento', rotulo: 'Gota que cai + superfície descoberta → crosta (menos infiltração)',
    mats: [], b: bare, a: null, taxa: P.REA_SEAL, impacto: 'gota-de-cima', energia: 'respingo (partículas do M3)',
    reagir: (R, w, i) => R.seal(w, i) },
  { nome: 'efervescencia', teste: true, rotulo: 'Ácido + calcário → CO₂ (reação de teste)',
    mats: [M.CALCARIO], b: (w, j) => w.mat[j] === M.CALCARIO, a: (w, j) => acid(w, j) && w.sol[j] >= P.ACID_COST_CA, taxa: P.REA_ACID_CA, energia: 'bolhas; brilho no ponto de contato',
    reagir: (R, w, i, j) => R.fizz(w, i, j) },
  { nome: 'ferro', rotulo: 'Ácido + óxido de ferro → ferro dissolvido (tinge a água)',
    mats: [M.OXIDO], b: (w, j) => w.mat[j] === M.OXIDO && w.sol[j] > 0, a: acid, taxa: P.REA_ACID_FE, energia: 'nenhuma: a água muda de cor',
    reagir: (R, w, i, j) => R.rust(w, i, j) },
  { nome: 'fosfato', rotulo: 'Água + superfosfato → P dissolvido (pluma)',
    mats: [M.SUPERFOSFATO], b: (w, j) => w.mat[j] === M.SUPERFOSFATO && w.sol[j] > 0, a: solvent, taxa: P.REA_P, energia: 'pluma com brilho fraco',
    reagir: (R, w, i, j) => R.dissolve(w, i, j) },
  { nome: 'jato', rotulo: 'Gás sob pressão + abertura → jato; bolsão grande → explosão',
    mats: [M.GAS], b: pressed, a: (w, j) => w.mat[j] === M.AR, taxa: 1, energia: 'gás lançado em jato; impulso radial se grande',
    reagir: (R, w, i, j) => R.vent(w, i, j) },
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
    this.counts = Object.fromEntries(REACOES.map(e => [e.nome, 0]));
    if (parts) parts.reactions = this;
  }
  // Marca uma célula como emissiva por alguns tiques (o brilho fica no lugar da reação).
  glow(w, i, value = 255) {
    if (!w.glow[i]) this.glowing.push(i);
    w.glow[i] = Math.max(w.glow[i], value);
  }
  run(w) {
    const size = w.chunk, width = w.width;
    for (let y = w.ay; y < w.ay + w.ah; y++) {
      for (let cx = w.ax; cx < w.ax + w.aw; cx += size) {
        if (!w.awake(w.chunkAt(cx, y))) continue;
        let i = w.index(cx, y);
        for (let x = cx; x < cx + size; x++, i++) {
          const m = w.mat[i];
          if (m === M.AGUA) { if (w.sol[i]) this.spread(w, x, y, i); continue; }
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
    // Ácido e água com ferro se misturam trocando de lugar: o ácido de trás chega ao óxido e a poça
    // inteira se tinge, em vez de a primeira camada tingida isolar o resto. Só troca: conserva.
    if (w.solk[i] === SOL.FERRO && w.solk[j] === SOL.ACIDO && (h >>> 4) % P.SOL_MIX === 0) {
      const s = w.sol[i]; w.sol[i] = w.sol[j]; w.solk[i] = SOL.ACIDO; w.sol[j] = s; w.solk[j] = SOL.FERRO;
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
    w.gasLedger.criado++;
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
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    w.mat[i] = M.GAS; w.anchor[i] = 0; w.wat[i] = 0; w.vx[i] = w.vy[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
    const g = w.palette?.[M.GAS], h = hash(w.seed, w.tick, i, 94);
    if (g?.length) { const c = 3 * (h % (g.length / 3)); w.cr[i] = g[c]; w.cg[i] = g[c + 1]; w.cb[i] = g[c + 2]; }
    w.gasLedger.criado++;
    this.glow(w, i, 200); this.glow(w, j, 140);
    w.poreVersion++; w.touch(x, y);
    // A água em volta (mesmo a pintada) se solta, para a bolha subir e o ácido descer.
    release(w, x, y, 2, true);
  }
  // Ferro: o ácido da gota passa a carregar o ferro que tira do óxido (o ácido se gasta).
  rust(w, i, j) {
    const t = Math.min(w.sol[j], w.sol[i], P.FE_STEP);
    w.solk[j] = SOL.FERRO; w.sol[j] = t; w.sol[i] -= t;
    const x = i % w.width, y = w.top + Math.floor(i / w.width);
    if (!w.sol[i]) this.empty(w, i, x, y);
    w.touch(x, y); release(w, x, y, 2, true);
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
    let dx = ox - cx, dy = oy - cy;
    const len = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy)));
    if (!dx && !dy) dy = -1;
    for (const c of list) w.sol[c] = 0;
    if (n >= P.GAS_BLAST_MIN) this.parts.explode(w, ox, oy, P.GAS_BLAST_ENERGY);
    const v = P.GAS_JET_V;
    for (const c of list) {
      if (w.mat[c] !== M.GAS) continue;
      const x = c % width, y = w.top + Math.floor(c / width), h = hash(w.seed, w.tick, c, 95);
      this.parts.lift(w, x, y, Math.trunc(dx * v / len) + (h % 301) - 150, Math.trunc(dy * v / len) + ((h >>> 9) % 301) - 150);
    }
    this.glow(w, j, 120);
  }
}
