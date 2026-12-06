import { M, P, HARD } from './params.js';
import { hash } from './rng.js';
import { release } from './materials.js';

// Pressão do gás preso (M4, cadeia). A pressão de um bolsão é a camada `sol` das células de gás
// (0 a 255). Ela vem da produção: gás novo que nasce sem saída para o ar (o CO₂ do ácido com
// calcário numa cavidade fechada) ou gás bombeado (pincel Gás pintando onde já há gás). Dentro do
// bolsão a pressão se iguala, célula a célula. Quando passa da resistência do que está em cima, o
// bolsão abre caminho:
// - grãos soltos (areia, agregado, palha): a coluna é empurrada uma célula para cima e o bolsão
//   cresce para o lugar dela, dividindo a pressão (o volume maior baixa a pressão: equilíbrio);
// - material coeso (argila seca, compactado, calcário, óxido, superfosfato): a coluna racha e os
//   pedaços são lançados para cima; o bolsão encosta no ar e sai em jato (reacoes.js, vent).
// Pedra, raiz e quartzo não cedem: a pressão fica guardada. Explosão fria só quando um bolsão
// grande e de alta pressão se abre de uma vez (vent); a pressão que sobe devagar abre caminho
// antes de chegar lá.

const N4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const LOOSE = new Set([M.AREIA, M.AGREGADO, M.ORGANICA]);
const COHESIVE = new Set([M.ARGILA, M.COMPACTADO, M.CALCARIO, M.OXIDO, M.SUPERFOSFATO, M.COPROLITO, M.GESSO]);

export class Pressure {
  constructor(reactions) { this.R = reactions; }
  // O bolsão está fechado: o espaço ligado a ele (gás, água e ar) é pequeno (até GAS_FECHADO_MAX
  // células) e não chega ao céu. Um compartimento fechado com ar dentro também conta: o gás
  // comprime o ar junto. A resposta vale para o espaço inteiro e é guardada até o fim do tique.
  closed(w, i) { return this.space(w, i).shut; }
  // O gás já enche o espaço fechado (há mais gás que ar): aí a pressão fica. Com mais ar que gás, o
  // gás pressionado se expande pelo ar do compartimento (jato) e a pressão cai.
  filled(w, i) { const s = this.space(w, i); return s.shut && s.gas >= s.air; }
  space(w, i) {
    const n = w.mat.length;
    if (!this.stamp || this.stamp.length !== n) { this.stamp = new Int32Array(n).fill(-1); this.cid = new Int32Array(n); this.spaces = []; }
    if (this.tick !== w.tick) { this.tick = w.tick; this.spaces = []; }
    if (this.stamp[i] === w.tick) return this.spaces[this.cid[i]];
    const width = w.width, list = [i], id = this.spaces.length, s = { shut: true, gas: 0, air: 0 };
    this.spaces.push(s);
    this.stamp[i] = w.tick;
    for (let q = 0; q < list.length; q++) {
      if (list.length > P.GAS_FECHADO_MAX) { s.shut = false; break; }
      const c = list[q], x = c % width, y = w.top + Math.floor(c / width), mc = w.mat[c];
      if (mc === M.GAS) s.gas++; else if (mc === M.AR) s.air++;
      if (!w.inside(x, y - 1)) { s.shut = false; break; }
      for (const [dx, dy] of N4) {
        if (!w.inside(x + dx, y + dy)) continue;
        const k = w.index(x + dx, y + dy), m = w.mat[k];
        if ((m === M.GAS || m === M.AGUA || m === M.AR) && this.stamp[k] !== w.tick) { this.stamp[k] = w.tick; list.push(k); }
      }
    }
    // O que ficou marcado sem ser visitado também é do mesmo espaço: a resposta vale para todos.
    for (const c of list) this.cid[c] = id;
    return s;
  }
  // Gás produzido na célula i: se não tem saída, carrega `amount` de pressão.
  produced(w, i, amount) {
    if (w.mat[i] !== M.GAS || !this.closed(w, i)) return;
    w.sol[i] = Math.min(255, w.sol[i] + amount);
  }
  // Uma célula de gás sob pressão, por tique.
  press(w, x, y, i) {
    const width = w.width, h = hash(w.seed, w.tick, (y - w.top) * width + x, 120);
    // Iguala com os vizinhos de gás, começando por um sorteado (só troca: a pressão se conserva).
    for (let n = 0; n < 4; n++) {
      const [dx, dy] = N4[(n + h) & 3];
      if (!w.inside(x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy);
      if (w.mat[j] !== M.GAS || w.sol[j] === w.sol[i]) continue;
      const s = w.sol[i] + w.sol[j], a = s >> 1;
      if (Math.abs(w.sol[i] - a) > 1) w.quiet[w.chunkAt(x, y)] = 0;
      w.sol[i] = s - a; w.sol[j] = a;
    }
    // Abre caminho por cima (de vez em quando: a coluna é procurada célula a célula).
    if ((h >>> 4) % P.GAS_EMPURRA_TAXA) return;
    if (!w.inside(x, y - 1)) return;
    const up = i - width, mu = w.mat[up];
    if (!LOOSE.has(mu) && !COHESIVE.has(mu)) return;
    // A coluna acima, até a primeira célula livre: quanto ela resiste e se é toda solta.
    const chain = [];
    let resist = P.GAS_RESISTE, loose = true, top = -1;
    for (let k = 1; k <= P.GAS_COLUNA_MAX; k++) {
      if (!w.inside(x, y - k)) return;
      const j = w.index(x, y - k), m = w.mat[j];
      if (m === M.AR || m === M.AGUA) { top = j; break; }
      if (!LOOSE.has(m) && !(COHESIVE.has(m) && !(m === M.ARGILA && w.wat[j] >= P.MUD_WATER))) return;
      if (!LOOSE.has(m)) loose = false;
      resist += HARD[m];
      chain.push(j);
    }
    if (top < 0 || w.sol[i] < resist) return;
    w.quiet[w.chunkAt(x, y)] = 0;
    if (loose && w.mat[top] === M.AR) this.lift(w, x, y, i, chain, top);
    else this.crack(w, x, y, i, chain, h);
  }
  // Empurra a coluna solta uma célula para cima; o bolsão ocupa o lugar e divide a pressão.
  lift(w, x, y, i, chain, top) {
    let hole = top;
    for (let k = chain.length - 1; k >= 0; k--) { this.swap(w, chain[k], hole); hole = chain[k]; }
    // hole = chain[0], logo acima do gás: agora é ar; vira gás do mesmo bolsão.
    const half = w.sol[i] >> 1;
    w.mat[hole] = M.GAS; w.anchor[hole] = 0; w.wat[hole] = 0; w.vx[hole] = w.vy[hole] = 0; w.flags[hole] = 0;
    w.cr[hole] = w.cr[i]; w.cg[hole] = w.cg[i]; w.cb[hole] = w.cb[i];
    w.solk[hole] = w.solk[i]; w.sol[hole] = half; w.sol[i] -= half;
    w.gasLedger.criado++; w.gasLedger.expandido = (w.gasLedger.expandido || 0) + 1;
    w.poreVersion++; w.touch(x, y - 1);
    release(w, x, y - chain.length - 1, 1);
    this.R.counts.empurrao = (this.R.counts.empurrao || 0) + 1;
  }
  // Racha a coluna coesa: os pedaços voam para cima, mais rápido quanto maior a pressão.
  crack(w, x, y, i, chain, h) {
    const parts = this.R.parts, p = w.sol[i];
    for (let k = 0; k < chain.length; k++) {
      const j = chain[k], cy = w.top + Math.floor(j / w.width), r = hash(w.seed, h, k, 121);
      parts.lift(w, x, cy, (r % 301) - 150, -(P.GAS_RACHA_V + p * P.GAS_RACHA_V_P) + ((r >>> 9) % 200));
    }
    release(w, x, y - 1, 2);
    this.R.counts.racha = (this.R.counts.racha || 0) + 1;
  }
  swap(w, i, j) {
    let t = w.mat[i]; w.mat[i] = w.mat[j]; w.mat[j] = t;
    for (const layer of [w.wat, w.cr, w.cg, w.cb, w.anchor, w.vx, w.vy, w.flags, w.sol, w.solk]) { t = layer[i]; layer[i] = layer[j]; layer[j] = t; }
    w.bio.swap(i, j);
    w.touch(i % w.width, w.top + Math.floor(i / w.width)); w.touch(j % w.width, w.top + Math.floor(j / w.width));
  }
}
