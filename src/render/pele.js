import { M } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';

// Fase da água (?cena=sede): a raiz pintada com a pele do lote 22 (sim/regiao-sede.js) vai para a tela
// como DRAW.PELE, a cor pronta da célula (a mesma regra da P1): o shader não passa relevo nem detalhe
// por cima da arte, que já tem o volume. A cor é a da grade (a podridão e a ferida a mudam lá).
export function peleNaVista(view) {
  const w = view.world, data = view.pixels, extra = view.extra;
  for (let y = 0; y < view.height; y++) {
    let i = w.index(view.x, view.y + y), p = y * view.width * 4;
    for (let x = 0; x < view.width; x++, i++, p += 4) {
      if (w.mat[i] !== M.RAIZ) continue;
      data[p] = DRAW.PELE;
      if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
    }
  }
}
