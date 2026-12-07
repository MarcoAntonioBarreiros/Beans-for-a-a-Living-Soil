import { M, P, CAP, SOL } from './params.js';
import { hash } from './rng.js';

// Bolsões anóxicos (J2, Parte A; docs/cargas-j2.md, A3). A matéria orgânica encharcada e sem ar
// encostado fica sem oxigênio; depois de um tempo assim (ANOX_VISITAS visitas seguidas), ela se
// decompõe aos poucos em gás: a célula de matéria orgânica vira uma célula de GAS (a matéria é
// consumida). O gás é metano (queima, não acende sozinho) ou CO₂ (respiração; pesado no ar, apaga o
// fogo); com P por perto (água com P, superfosfato, óxido com P), parte do metano sai como fosfina,
// que acende sozinha ao encontrar o ar (fogo-fátuo, fogo.js). Sem saída para o ar, o gás novo faz
// pressão (pressao.js), como o CO₂ do calcário.
//
// O gerador põe alguns bolsões nas partes baixas (fase.js) e as células da matéria orgânica deles já
// nascem anóxicas. Outros se formam durante a partida, onde a chuva forte encharca a matéria orgânica.
// Uma linha em ANOX_FAIXA por tique, só na região ativa; tudo por hash (determinístico).

const N4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];

export class Anoxia {
  constructor(w, reactions, anoxicas = null) {
    this.R = reactions;
    // Visitas seguidas em que a célula estava encharcada e sem ar (até 255).
    this.visitas = new Uint8Array(w.mat.length);
    if (anoxicas) for (const i of anoxicas) this.visitas[i] = P.ANOX_VISITAS;
    this.counts = { metano: 0, co2: 0, fosfina: 0 };
  }
  // Encharcada e sem ar encostado (gás e água não trazem oxigênio).
  anoxica(w, i, x, y) {
    if (w.wat[i] * 256 < CAP[M.ORGANICA] * P.ANOX_ENCHARCADO) return false;
    if (w.fire?.fuel[i]) return false;
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      if (w.mat[w.index(x + dx, y + dy)] === M.AR) return false;
    }
    return true;
  }
  // P a até ANOX_P_RAIO células: água com P, superfosfato, óxido com P preso.
  temP(w, x0, y0) {
    const r = P.ANOX_P_RAIO;
    for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) {
      if (!w.inside(x, y)) continue;
      const j = w.index(x, y), m = w.mat[j];
      if (m === M.SUPERFOSFATO || (m === M.OXIDO && w.solk[j]) || (m === M.AGUA && w.solk[j] === SOL.FOSFATO && w.sol[j])) return true;
    }
    return false;
  }
  run(w) {
    const v = this.visitas;
    for (let y = w.ay + w.tick % P.ANOX_FAIXA; y < w.ay + w.ah; y += P.ANOX_FAIXA) {
      let i = w.index(w.ax, y);
      for (let x = w.ax; x < w.ax + w.aw; x++, i++) {
        if (w.mat[i] !== M.ORGANICA) { v[i] = 0; continue; }
        if (!this.anoxica(w, i, x, y)) { v[i] = 0; continue; }
        if (v[i] < 255) v[i]++;
        if (v[i] < P.ANOX_VISITAS) continue;
        w.quiet[w.chunkAt(x, y)] = 0;
        if (hash(w.seed, w.tick, i, 130) % P.ANOX_GAS) continue;
        this.produzir(w, i, x, y);
      }
    }
  }
  // A célula de matéria orgânica vira gás (a água dela sai da conta: ledger.decomposta).
  produzir(w, i, x, y) {
    const h = hash(w.seed, w.tick, i, 131);
    let kind = (h & 7) < P.ANOX_CO2 ? SOL.CO2 : 0;
    if (!kind && (h >>> 3) % P.ANOX_FOSFINA === 0 && this.temP(w, x, y)) kind = SOL.FOSFINA;
    w.ledger.decomposta += w.wat[i];
    w.mat[i] = M.GAS; w.wat[i] = 0; w.anchor[i] = 0; w.flags[i] = 0; w.vx[i] = w.vy[i] = 0;
    w.sol[i] = 0; w.solk[i] = kind;
    w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    const g = w.palette?.[M.GAS];
    if (g?.length) { const c = 3 * ((h >>> 8) % (g.length / 3)); w.cr[i] = g[c]; w.cg[i] = g[c + 1]; w.cb[i] = g[c + 2]; }
    this.visitas[i] = 0;
    w.gasLedger.criado++;
    this.counts[kind === SOL.CO2 ? 'co2' : kind === SOL.FOSFINA ? 'fosfina' : 'metano']++;
    this.R.pressure.produced(w, i, P.GAS_PROD);
    w.poreVersion++; w.touch(x, y);
  }
}
