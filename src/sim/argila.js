import { M, CAP, ARGILA_EXP as K } from './params.js';
import { hash } from './rng.js';

// G4 — argila expansiva. Nos bolsões do horizonte B, as fendas de contração do gerador (poros
// estreitos) fecham com a chuva e reabrem ao secar. A chuva entra pela fenda (fluxo preferencial,
// que pula a matriz) e molha a argila da parede; a argila molhada incha para dentro da fenda,
// célula a célula, da parede para o meio. Sem chuva por SECA tiques, a argila inchada encolhe na
// ordem inversa (o meio reabre primeiro) e a água dela evapora.
const N4 = [1, -1, 0, 0];
export class Argila {
  constructor(w, dados) {
    const W = w.width, { rede, bolsoes } = dados, FENDA = 7;
    this.fendas = [];
    for (const b of bolsoes.filter(b => b.tipo === 'argila expansiva'))
      for (let y = b.y - b.ry; y <= b.y + b.ry; y++) for (let x = b.x - b.rx; x <= b.x + b.rx; x++) {
        if (x < 1 || y < 1 || x >= W - 1 || y >= w.height - 1) continue;
        const i = y * W + x;
        if (rede[i] === FENDA && w.mat[i] === M.AR) this.fendas.push(i);
      }
    this.inchada = new Uint8Array(this.fendas.length);
    this.pilha = [];
    this.seco = 0;
    this.cursor = 0;
    this.bolsoes = bolsoes.filter(b => b.tipo === 'argila expansiva');
  }
  // Fração das fendas fechadas (para o painel e os testes).
  fechadas() { return this.fendas.length ? this.pilha.length / this.fendas.length : 0; }
  run(w) {
    if (!this.fendas.length || w.tick % K.PERIODO) return;
    if (w.rain > 0) { this.seco = 0; this.molhar(w); this.fechar(w); }
    else if ((this.seco += K.PERIODO) >= K.SECA) this.abrir(w);
  }
  molhar(w) {
    const W = w.width, n = this.fendas.length;
    for (let t = 0; t < K.ENTRA; t++) {
      const i = this.fendas[hash(w.seed, w.tick, t, 430) % n];
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (w.mat[j] !== M.ARGILA) continue;
        const d = Math.min(K.AGUA_CHUVA, CAP[M.ARGILA] - w.wat[j]);
        if (d <= 0) continue;
        w.wat[j] += d; w.ledger.adicionada += d;
        break;
      }
    }
  }
  fechar(w) {
    const W = w.width, n = this.fendas.length, cap = CAP[M.ARGILA];
    let feitas = 0;
    for (let t = 0; t < n && feitas < K.FECHA; t++) {
      const k = (this.cursor + t) % n, i = this.fendas[k];
      if (this.inchada[k] || w.mat[i] !== M.AR) continue;
      let viz = -1;
      for (let q = 0; q < 4; q++) {
        const j = i + N4[q] + (q < 2 ? 0 : q === 2 ? -W : W);
        if (w.mat[j] === M.ARGILA && w.wat[j] * 256 >= K.INCHA * cap) { viz = j; break; }
      }
      if (viz < 0) continue;
      const agua = w.wat[viz] >> 1;
      w.wat[viz] -= agua;
      w.mat[i] = M.ARGILA; w.wat[i] = agua; w.anchor[i] = 1; w.flags[i] = 0;
      w.cr[i] = (w.cr[viz] * 7) >> 3; w.cg[i] = (w.cg[viz] * 7) >> 3; w.cb[i] = (w.cb[viz] * 7) >> 3;
      this.inchada[k] = 1; this.pilha.push(k); feitas++;
      w.poreVersion++; w.touch(i % W, w.top + Math.floor(i / W));
    }
    this.cursor = (this.cursor + 97) % n;
  }
  abrir(w) {
    const W = w.width, cap = CAP[M.ARGILA], ate = (K.SECO_ATE * cap) >> 8;
    for (let t = 0; t < K.ABRE && this.pilha.length; t++) {
      const k = this.pilha.pop(), i = this.fendas[k];
      this.inchada[k] = 0;
      if (w.mat[i] !== M.ARGILA) continue;
      w.ledger.evaporada += w.wat[i];
      w.mat[i] = M.AR; w.wat[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
      // A parede seca junto (senão incharia de novo com a água que ficou).
      for (const j of [i - 1, i + 1, i - W, i + W]) if (w.mat[j] === M.ARGILA && w.wat[j] > ate) { w.ledger.evaporada += w.wat[j] - ate; w.wat[j] = ate; }
      w.poreVersion++; w.touch(i % W, w.top + Math.floor(i / W));
    }
  }
}
