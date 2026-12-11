import { M, P, RECIFE } from './params.js';
import { hash } from './rng.js';
import { ESPOROS, detrito, recolorir } from './recife.js';

// Fluidos que escorrem (o barro molhado é argila: quem a solta é a ferramenta ou o desabamento).
export const fluid = m => m === M.AGUA || m === M.GAS || m === M.MUCILAGEM;
// O que afunda na água (o resto do sólido não entra nela).
const sinks = m => m === M.AREIA || m === M.ARGILA || m === M.AGREGADO || m === M.GESSO || m === M.QUARTZO || m === M.OXIDO;
// Onde uma peça solta não tem apoio: poro, água, gás e mucilagem.
const empty = m => m === M.AR || m === M.AGUA || m === M.GAS || m === M.MUCILAGEM;
const N4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
// Lote 24: as hastes desenhadas andam na diagonal; a célula viva se liga à vizinha viva também pelas
// diagonais (o apoio continua sendo o contato direto, pelos 4 lados).
const DIAG = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

// Solta a ancoragem do que foi pintado num raio: dali em diante valem a regra de apoio e a queda
// (e, para os fluidos, o escoamento). Com `fluids`, só os fluidos ancorados se soltam.
export function release(w, x, y, r, fluids = false) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = x + dx, ny = y + dy;
    if (!w.inside(nx, ny)) continue;
    const j = w.index(nx, ny);
    if (w.anchor[j] && (!fluids || fluid(w.mat[j]))) { w.anchor[j] = 0; w.touch(nx, ny); }
  }
}

export class Physics {
  constructor(world) {
    this.stamped = new Int32Array(world.maxAw * world.maxAh);
    this.count = 0;
    // Peças rígidas já vistas neste tique (G1b): a peça é decidida uma vez, inteira.
    this.pieces = new Set();
    this.pieceCells = [];
    this.vidaVista = new Set();
  }
  move(w, x, y, i, dx, dy, period) {
    const nx = x + dx, ny = y + dy;
    if (!w.inside(nx, ny)) return false;
    const j = i + dx + dy*w.width, target = w.mat[j], m = w.mat[i];
    const floating = m === M.ORGANICA && dy < 0;
    if (floating ? target !== M.AGUA : target !== M.AR && !(target === M.AGUA && sinks(m))) return false;
    if (w.flags[j] & 2) return false;
    // Afundar em água tem resistência: o grão desce devagar e a água não sobe em jato.
    if (target === M.AGUA && !floating && period < P.SINK_PERIOD) period = P.SINK_PERIOD;
    if (period > 1 && hash(w.seed,w.tick,y*w.width+x,4) % period) {
      w.quiet[w.chunkAt(x,y)] = 0;
      return true;
    }
    this.swap(w, x, y, i, nx, ny, j);
    return true;
  }
  // Troca as células i (x, y) e j (nx, ny), com todas as camadas.
  swap(w, x, y, i, nx, ny, j) {
    const m = w.mat[i], target = w.mat[j];
    w.mat[j] = m; w.mat[i] = target;
    if (target === M.AR) w.poreVersion++;
    const water = w.wat[i], flags = w.flags[i];
    w.wat[i] = w.wat[j]; w.wat[j] = water;
    // A cor viaja com o grão.
    let t = w.cr[i]; w.cr[i] = w.cr[j]; w.cr[j] = t;
    t = w.cg[i]; w.cg[i] = w.cg[j]; w.cg[j] = t;
    t = w.cb[i]; w.cb[i] = w.cb[j]; w.cb[j] = t;
    t = w.anchor[i]; w.anchor[i] = w.anchor[j]; w.anchor[j] = t;
    t = w.vx[i]; w.vx[i] = w.vx[j]; w.vx[j] = t;
    t = w.vy[i]; w.vy[i] = w.vy[j]; w.vy[j] = t;
    t = w.sol[i]; w.sol[i] = w.sol[j]; w.sol[j] = t;
    t = w.solk[i]; w.solk[i] = w.solk[j]; w.solk[j] = t;
    // Grão que se mexe perturba os vizinhos pintados: o desabamento se propaga. A água que escorre
    // só solta a água vizinha (o filme drena), sem desestabilizar o solo. A matéria orgânica (e o
    // detrito) é leve: quando cai ou boia, também só solta fluido; sem isso, na chuva o teto
    // orgânico dos poros descascava em cadeia e levava o recife preso nele (C1, Parte B).
    if (w.palette) { const only = fluid(m) || m === M.ORGANICA; release(w, x, y, 1, only); release(w, nx, ny, 1, only); }
    const stamp = 2 | (w.tick & 1);
    w.flags[i] = (w.flags[j] & ~3) | stamp;
    w.flags[j] = (flags & ~3) | stamp;
    this.stamped[this.count++] = i;
    this.stamped[this.count++] = j;
    w.bio.swap(i,j);
    w.touch(x,y); w.touch(nx,ny);
  }
  // Falta de apoio vinda de um vizinho lateral: agregado passa a sua mais um; qualquer outro
  // sólido em repouso segura a um passo (o agregado está colado no solo ao lado); poro, água e
  // lama não seguram.
  lean(w,j) {
    const m = w.mat[j];
    // Vizinho pintado ainda ancorado: quem pede apoio a ele o perturba. Ele passa a calcular o
    // próprio apoio no próximo tique, e a falta de apoio corre pela face de baixo do torrão até
    // achar onde ele se segura.
    if (w.anchor[j] && m === M.AGREGADO) { w.anchor[j] = 0; w.touch(j % w.width, w.top + Math.floor(j / w.width)); }
    if (m === M.AGREGADO) return (w.flags[j] >> 2) + 1;
    if (m === M.AR || m === M.AGUA || m === M.GAS || m === M.MUCILAGEM || (m === M.ARGILA && w.wat[j] >= P.MUD_WATER)) return w.span;
    return 1;
  }
  // Coesão: o agregado fica no lugar enquanto tem apoio. Os bits altos de `flags` guardam a
  // falta de apoio: 0 = assentado; cresce 1 a cada célula de distância do apoio; em
  // SUPPORT_SPAN ele se solta e cai até pousar. Quem está caindo não cola nas paredes.
  bound(w,x,y,i) {
    const flags = w.flags[i], old = flags >> 2, span = w.span;
    let need = 0;
    if (w.inside(x,y+1)) {
      const below = w.mat[i+w.width];
      need = below === M.AGREGADO ? w.flags[i+w.width] >> 2 : below === M.AR || below === M.AGUA || below === M.GAS || below === M.MUCILAGEM ? span : 0;
      if (need && old < span) {
        need = Math.min(need, w.inside(x-1,y) ? this.lean(w,i-1) : 1, w.inside(x+1,y) ? this.lean(w,i+1) : 1);
      }
      if (need > span) need = span;
    }
    if (need !== old) { w.flags[i] = (flags & 3) | (need << 2); w.touch(x,y); }
    if (need < span) return;
    // Na cena de teste o torrão sem apoio se desfaz em grão solto, que cai e escorrega.
    if (w.crumble) { w.mat[i] = M.AREIA; w.flags[i] = flags & 3; w.touch(x,y); this.cell(w,x,y,i); return; }
    this.move(w,x,y,i,0,1,1);
  }
  // Peça rígida solta (G1b: quartzo, concreção, gesso que não quebrou): as células vizinhas do mesmo
  // material, soltas, formam a peça; ela cai uma célula, inteira, quando nenhuma célula dela tem
  // apoio embaixo. Peça maior que PECA_MAX é rocha: não cai.
  piece(w,x,y,i) {
    if (this.pieces.has(i)) return;
    const m = w.mat[i], cells = this.pieceCells;
    cells.length = 0; cells.push(i); this.pieces.add(i);
    let big = false;
    for (let n = 0; n < cells.length; n++) {
      const k = cells[n], kx = k % w.width, ky = w.top + (k - kx) / w.width;
      for (const [dx, dy] of N4) {
        if (!w.inside(kx+dx, ky+dy)) continue;
        const j = k + dx + dy*w.width;
        if (w.mat[j] !== m || w.anchor[j] || this.pieces.has(j)) continue;
        this.pieces.add(j); cells.push(j);
        if (cells.length > P.PECA_MAX) { big = true; break; }
      }
      if (big) return;
    }
    // Apoio: alguma célula da peça tem, embaixo, algo que não é a própria peça nem poro (nem água,
    // onde a peça afunda), ou o fim do mundo.
    const own = new Set(cells);
    for (const k of cells) {
      const kx = k % w.width, ky = w.top + (k - kx) / w.width;
      if (!w.inside(kx, ky+1)) return;
      const j = k + w.width, b = w.mat[j];
      if (!own.has(j) && b !== M.AR && !(b === M.AGUA && sinks(m))) return;
    }
    // Cai inteira: de baixo para cima, cada célula troca com a de baixo.
    cells.sort((a, b) => b - a);
    for (const k of cells) {
      const kx = k % w.width, ky = w.top + (k - kx) / w.width;
      this.swap(w, kx, ky, k, kx, ky+1, k + w.width);
    }
  }
  // Gesso solto (G1b). O estilhaço (sol = 1) é cascalho: cai e escorrega. O veio com uma face livre
  // se parte em estilhaços (partículas) jogados para o lado livre; a parte do veio que não quebra
  // (GESSO_QUEBRA) fica como peça rígida.
  gypsum(w,x,y,i) {
    if (w.sol[i]) {
      if (this.move(w,x,y,i,0,1,1)) return;
      const side = (hash(w.seed,w.tick,y*w.width+x,5) & 1) ? 1 : -1;
      this.move(w,x,y,i,side,1,P.GESSO_ESCORREGA) || this.move(w,x,y,i,-side,1,P.GESSO_ESCORREGA);
      return;
    }
    let ox = 0, oy = 0, open = false;
    for (const [dx, dy] of N4) {
      if (!w.inside(x+dx, y+dy) || !empty(w.mat[i + dx + dy*w.width])) continue;
      ox += dx; oy += dy; open = true;
    }
    if (!open || !w.parts || hash(w.seed, x, y, 96) % 100 >= P.GESSO_QUEBRA) { this.piece(w,x,y,i); return; }
    const h = hash(w.seed, w.tick, y*w.width+x, 97), v = P.GESSO_ESTILHACO, e = P.GESSO_ESPALHA;
    w.parts.lift(w, x, y, ox * v + (h % (2*e+1)) - e, oy * v + ((h >>> 11) % (2*e+1)) - e - P.GESSO_SOBE);
  }
  // Crescimento do recife (G3) perturbado: a colônia (as células vivas ligadas a esta) continua
  // presa se alguma célula dela encosta em sólido; então volta a ficar parada e as células tocadas
  // refazem a cor (a borda pode ter mudado). Sem nada em que se prender, vira detrito (matéria
  // orgânica escurecida, que cai). Os que soltam esporos (actinomiceto, Trichoderma, cabeças do
  // Aspergillus e do sinêmio) tocados soltam pó e às vezes se desfazem.
  vida(w,x,y,i) {
    if (this.pieces.has(i)) return;
    const cells = this.pieceCells, minha = this.vidaVista;
    cells.length = 0; cells.push(i); this.pieces.add(i); minha.clear(); minha.add(i);
    let preso = false;
    for (let n = 0; n < cells.length && !preso; n++) {
      const k = cells[n], kx = k % w.width, ky = w.top + (k - kx) / w.width;
      for (const [dx, dy] of N4) {
        if (!w.inside(kx+dx, ky+dy)) { preso = true; break; }
        const j = k + dx + dy*w.width, mj = w.mat[j];
        if (mj === M.VIDA) {
          if (minha.has(j)) continue;
          // Já vista por outra busca neste tique e ainda viva: aquela achou apoio.
          if (this.pieces.has(j)) { preso = true; break; }
          this.pieces.add(j); cells.push(j); minha.add(j);
          if (cells.length > RECIFE.GRUDA_MAX) { preso = true; break; }
        } else if (!empty(mj)) { preso = true; break; }
      }
      if (preso) break;
      for (const [dx, dy] of DIAG) {
        if (!w.inside(kx+dx, ky+dy)) continue;
        const j = k + dx + dy*w.width;
        if (w.mat[j] !== M.VIDA || minha.has(j)) continue;
        if (this.pieces.has(j)) { preso = true; break; }
        this.pieces.add(j); cells.push(j); minha.add(j);
        if (cells.length > RECIFE.GRUDA_MAX) { preso = true; break; }
      }
    }
    if (!preso) {
      for (const k of cells) {
        const c = detrito(w.cr[k], w.cg[k], w.cb[k]);
        w.mat[k] = M.ORGANICA; w.cr[k] = c[0]; w.cg[k] = c[1]; w.cb[k] = c[2];
        w.sol[k] = w.solk[k] = 0; w.anchor[k] = 0;
        w.touch(k % w.width, w.top + Math.floor(k / w.width));
      }
      return;
    }
    for (const k of cells) {
      if (w.anchor[k] || w.mat[k] !== M.VIDA) continue;
      const kx = k % w.width, ky = w.top + Math.floor(k / w.width);
      if (ESPOROS[w.solk[k]] && w.parts && hash(w.seed, w.tick, k, 98) % 100 < RECIFE.PO_DESFAZ) {
        w.parts.esporos(w, kx, ky, w.cr[k], w.cg[k], w.cb[k], RECIFE.PO_PARTICULAS);
        w.mat[k] = M.AR; w.sol[k] = w.solk[k] = 0; w.cr[k] = w.cg[k] = w.cb[k] = 0; w.poreVersion++;
        w.touch(kx, ky);
      } else w.anchor[k] = 1;
      recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, k, w.vcor);
    }
  }
  cell(w,x,y,i) {
    const m = w.mat[i];
    if ((w.flags[i] & 3) === (2 | (w.tick & 1))) return;
    if (m === M.AGREGADO) { if (!w.anchor[i]) this.bound(w,x,y,i); return; }
    if (w.anchor[i]) return;
    if (m === M.VIDA) { this.vida(w,x,y,i); return; }
    if (m === M.GESSO) { this.gypsum(w,x,y,i); return; }
    if (m === M.QUARTZO || m === M.OXIDO) { this.piece(w,x,y,i); return; }
    if (m < M.AREIA || m > M.AGUA) return;
    if (m === M.ARGILA && w.wat[i] < P.MUD_WATER) return;
    // Com os fluidos do M2, a água e a lama andam pela máquina de fluidos (fluid.js).
    if (w.fluid && (m === M.AGUA || m === M.ARGILA)) return;
    const period = m === M.ARGILA ? P.MUD_PERIOD : m === M.ORGANICA ? P.ORGANIC_PERIOD : 1;
    if (m === M.ORGANICA && this.move(w,x,y,i,0,-1,1)) return;
    if (this.move(w,x,y,i,0,1,period) || m === M.ORGANICA) return;
    const side = (hash(w.seed,w.tick,y*w.width+x,5) & 1) ? 1 : -1;
    const slide = m === M.AREIA && w.wat[i] >= P.WET_SAND ? P.WET_SLIDE_PERIOD : period;
    if (this.move(w,x,y,i,side,1,slide) || this.move(w,x,y,i,-side,1,slide)) return;
    if (m === M.AGUA || m === M.ARGILA)
      this.move(w,x,y,i,side,0,period) || this.move(w,x,y,i,-side,0,period);
  }
  run(w) {
    const dir = (w.tick & 1) ? 1 : -1, size = w.chunk;
    for (let y = w.ay + w.ah - 1; y >= w.ay; y--) {
      let x = dir > 0 ? w.ax : w.ax + w.aw - 1;
      for (let chunk = 0; chunk < w.aw / size; chunk++, x += dir*size) {
        if (!w.awake(w.chunkAt(x,y))) continue;
        let i = w.index(x,y);
        for (let j = 0; j < size; j++, i += dir) this.cell(w,x+j*dir,y,i);
      }
    }
    // O bit de validade expira aqui, inclusive para células que vão dormir.
    for (let n = 0; n < this.count; n++) w.flags[this.stamped[n]] &= ~2;
    this.count = 0;
    this.pieces.clear();
  }
}
