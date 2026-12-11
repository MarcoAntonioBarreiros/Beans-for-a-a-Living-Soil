import { M, P } from './params.js';
import { transform } from './water.js';

// Fase da água (docs/fase-agua.md): fontes e ladrões. Determinísticos; só agem dentro da região
// ativa (fora dela nada anda, como o resto da simulação).
//
// Fonte: põe uma célula de água (ou, na etapa 2, de ácido) em (x, y) a cada `periodo` tiques, se a
// célula estiver livre (ar). Com `marca` ({x, y} ou [x, y]), só emite com a marca seca: o lago baixou.
// Entra no livro-caixa como `adicionada`.
// Ladrão: tira a água livre de um retângulo (x0..x1, y0..y1) a cada tique. Entra como `drenada`.
export class Fontes {
  constructor(fontes = [], ladroes = []) {
    this.fontes = fontes.map(f => ({ ...f, marca: Array.isArray(f.marca) ? { x: f.marca[0], y: f.marca[1] } : f.marca ?? null, ligada: f.ligada ?? true, n: 0 }));
    this.ladroes = ladroes.map(l => ({ ...l, n: 0 }));
    this.contas = { adicionada: 0, drenada: 0 };
  }
  // A marca está seca (sem água livre na célula, ou fora da região: aí não emite).
  marcaSeca(w, f) {
    if (!f.marca) return true;
    const { x, y } = f.marca;
    return w.inside(x, y) && w.mat[w.index(x, y)] !== M.AGUA;
  }
  run(w) {
    for (const f of this.fontes) {
      if (!f.ligada || w.tick % f.periodo || !w.inside(f.x, f.y) || !this.marcaSeca(w, f)) continue;
      const i = w.index(f.x, f.y);
      if (w.mat[i] !== M.AR) continue;
      transform(w, f.x, f.y, M.AGUA);
      w.wat[i] = P.W_AGUA; w.vx[i] = 0; w.vy[i] = 8; w.sol[i] = w.solk[i] = 0;
      w.ledger.adicionada += P.W_AGUA; this.contas.adicionada += P.W_AGUA; f.n++;
    }
    for (const l of this.ladroes) {
      const x0 = Math.max(l.x0, w.ax), x1 = Math.min(l.x1, w.ax + w.aw - 1);
      const y0 = Math.max(l.y0, w.ay), y1 = Math.min(l.y1, w.ay + w.ah - 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = w.index(x, y);
        if (w.mat[i] !== M.AGUA) continue;
        const t = w.wat[i];
        w.wat[i] = 0; w.vx[i] = w.vy[i] = 0; w.sol[i] = w.solk[i] = 0;
        transform(w, x, y, M.AR);
        w.ledger.drenada += t; this.contas.drenada += t; l.n += t;
      }
    }
  }
  // Liga ou desliga a fonte k (depuração e testes).
  ligar(k, on) { if (this.fontes[k]) this.fontes[k].ligada = !!on; }
}
