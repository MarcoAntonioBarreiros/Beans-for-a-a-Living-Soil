import { M, P } from './params.js';
import { hash } from './rng.js';

export class Physics {
  constructor(world) {
    this.stamped = new Int32Array(world.aw * world.ah);
    this.count = 0;
  }
  move(w, x, y, i, dx, dy, period) {
    const nx = x + dx, ny = y + dy;
    if (!w.inside(nx, ny)) return false;
    const j = i + dx + dy*w.width, target = w.mat[j], m = w.mat[i];
    const floating = m === M.ORGANICA && dy < 0;
    if (floating ? target !== M.AGUA : target !== M.AR &&
        !(target === M.AGUA && (m === M.AREIA || m === M.ARGILA || m === M.AGREGADO))) return false;
    if (w.flags[j] & 2) return false;
    // Afundar em água tem resistência: o grão desce devagar e a água não sobe em jato.
    if (target === M.AGUA && !floating && period < P.SINK_PERIOD) period = P.SINK_PERIOD;
    if (period > 1 && hash(w.seed,w.tick,y*w.width+x,4) % period) {
      w.quiet[w.chunkAt(x,y)] = 0;
      return true;
    }
    w.mat[j] = m; w.mat[i] = target;
    if (target === M.AR) w.poreVersion++;
    const water = w.wat[i], flags = w.flags[i];
    w.wat[i] = w.wat[j]; w.wat[j] = water;
    const stamp = 2 | (w.tick & 1);
    w.flags[i] = (w.flags[j] & ~3) | stamp;
    w.flags[j] = (flags & ~3) | stamp;
    this.stamped[this.count++] = i;
    this.stamped[this.count++] = j;
    w.bio.swap(i,j);
    w.touch(x,y); w.touch(nx,ny);
    return true;
  }
  // Falta de apoio vinda de um vizinho lateral: agregado passa a sua mais um; qualquer outro
  // sólido em repouso segura a um passo (o agregado está colado no solo ao lado); poro, água e
  // lama não seguram.
  lean(w,j) {
    const m = w.mat[j];
    if (m === M.AGREGADO) return (w.flags[j] >> 2) + 1;
    if (m === M.AR || m === M.AGUA || (m === M.ARGILA && w.wat[j] >= P.MUD_WATER)) return P.SUPPORT_SPAN;
    return 1;
  }
  // Coesão: o agregado fica no lugar enquanto tem apoio. Os bits altos de `flags` guardam a
  // falta de apoio: 0 = assentado; cresce 1 a cada célula de distância do apoio; em
  // SUPPORT_SPAN ele se solta e cai até pousar. Quem está caindo não cola nas paredes.
  bound(w,x,y,i) {
    const flags = w.flags[i], old = flags >> 2, span = P.SUPPORT_SPAN;
    let need = 0;
    if (w.inside(x,y+1)) {
      const below = w.mat[i+w.width];
      need = below === M.AGREGADO ? w.flags[i+w.width] >> 2 : below === M.AR || below === M.AGUA ? span : 0;
      if (need && old < span) {
        need = Math.min(need, w.inside(x-1,y) ? this.lean(w,i-1) : 1, w.inside(x+1,y) ? this.lean(w,i+1) : 1);
      }
      if (need > span) need = span;
    }
    if (need !== old) { w.flags[i] = (flags & 3) | (need << 2); w.touch(x,y); }
    if (need >= span) this.move(w,x,y,i,0,1,1);
  }
  cell(w,x,y,i) {
    const m = w.mat[i];
    if ((w.flags[i] & 3) === (2 | (w.tick & 1))) return;
    if (m === M.AGREGADO) { this.bound(w,x,y,i); return; }
    if (m < M.AREIA || m > M.AGUA) return;
    if (m === M.ARGILA && w.wat[i] < P.MUD_WATER) return;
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
  }
}
