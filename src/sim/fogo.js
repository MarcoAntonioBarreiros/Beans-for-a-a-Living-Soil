import { M, P, CAP, SOL } from './params.js';
import { hash } from './rng.js';
import { release } from './materials.js';

// Fogo (cadeia do M4). Inspirado no fogo do Sandspiel (MIT): a chama é calor numa célula de ar, que
// esfria a cada tique, anda e acende o que encosta. Aqui ela também conversa com o ar (air.js): cada
// chama empurra o ar para cima (empuxo) e é levada pelo vento da sua célula de ar, então o próprio
// fogo cria a corrente que sobe, e o confinamento de vorticidade do ar faz os redemoinhos e a
// turbulência. Nada é animação: a forma da chama sai do calor, do ar e do que há em volta.
//
// Camadas por célula do mundo: heat (0 a 255) e kind (1: fogo de palha, amarelo-vermelho; 2: gás,
// azul) nas células de AR com chama; fuel (tiques que faltam) nas células de matéria orgânica em
// brasa. A brasa fica no lugar, solta chamas no ar em volta, passa o fogo à palha seca vizinha e,
// quando o combustível acaba, vira ar (a água que tinha evapora). Água encostada apaga as duas.

const Q = 4096;
const N4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const N8 = [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, 1]];
export const FOGO = Object.freeze({ PALHA: 1, GAS: 2 });

const flammable = (w, j) => w.mat[j] === M.GAS && w.solk[j] !== SOL.INERTE;
const pressed = (w, j) => w.mat[j] === M.GAS && w.sol[j] > 0;
export const dryOrganic = (w, j) => w.mat[j] === M.ORGANICA && w.wat[j] * 256 < CAP[M.ORGANICA] * P.FOGO_SECO;

export class Fire {
  constructor(w, reactions) {
    const n = w.mat.length;
    this.R = reactions;
    this.heat = new Uint8Array(n); this.kind = new Uint8Array(n); this.fuel = new Uint16Array(n);
    this.mark = new Uint8Array(n);
    this.flames = []; this.embers = [];
  }
  get count() { return this.flames.length; }
  // Chama nova (ou mais quente) numa célula de ar.
  put(w, i, heat, kind) {
    if (w.mat[i] !== M.AR || heat <= 0) return;
    if (this.heat[i] >= heat) return;
    if (!this.heat[i]) {
      if (this.flames.length >= P.FOGO_MAX) return;
      this.flames.push(i);
    }
    this.heat[i] = Math.min(255, heat); this.kind[i] = kind;
    w.quiet[w.chunkAt(i % w.width, w.top + Math.floor(i / w.width))] = 0;
  }
  // Palha seca pega fogo: vira brasa com combustível para alguns segundos.
  kindle(w, i) {
    if (!dryOrganic(w, i) || this.fuel[i]) return false;
    this.fuel[i] = P.FOGO_PALHA + hash(w.seed, w.tick, i, 111) % P.FOGO_PALHA_VAR;
    this.embers.push(i);
    this.R.counts.queima++;
    return true;
  }
  // Gás inflamável no solo: a célula vira chama azul (o gás é consumido).
  burnGas(w, i, heat = 255) {
    const R = this.R, x = i % w.width, y = w.top + Math.floor(i / w.width);
    R.consume(w, i, x, y);
    R.counts.combustao++;
    this.put(w, i, heat, FOGO.GAS);
  }
  wet(w, x, y) {
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      if (w.mat[w.index(x + dx, y + dy)] === M.AGUA) return true;
    }
    return false;
  }
  run(w) {
    if (this.embers.length) this.runEmbers(w);
    if (this.flames.length) this.runFlames(w);
  }
  runEmbers(w) {
    const { fuel, R } = this, width = w.width;
    let n = 0;
    const list = this.embers;
    for (let q = 0; q < list.length; q++) {
      const i = list[q];
      if (!fuel[i]) continue;
      if (w.mat[i] !== M.ORGANICA) { fuel[i] = 0; continue; }
      const x = i % width, y = w.top + Math.floor(i / width), h = hash(w.seed, w.tick, i, 112);
      if (this.wet(w, x, y)) { fuel[i] = 0; continue; }
      w.quiet[w.chunkAt(x, y)] = 0;
      // Chamas no ar em volta (de preferência em cima).
      if (h % P.FOGO_BRASA_CHAMA === 0) {
        for (let k = 0; k < 5; k++) {
          const [dx, dy] = N8[k];
          if (!w.inside(x + dx, y + dy)) continue;
          const j = w.index(x + dx, y + dy);
          if (w.mat[j] === M.AR && (hash(w.seed, w.tick, j, 116) & 1)) this.put(w, j, 190 + ((h >>> (k + 4)) % 66), FOGO.PALHA);
        }
      }
      // Passa o fogo à palha seca vizinha.
      if ((h >>> 12) % P.FOGO_ALASTRA === 0) {
        const [dx, dy] = N8[(h >>> 16) & 7];
        if (w.inside(x + dx, y + dy)) this.kindle(w, w.index(x + dx, y + dy));
      }
      // Gás vizinho acende.
      for (const [dx, dy] of N4) {
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy);
        if (flammable(w, j)) { if (pressed(w, j)) R.schedule(w, j, 1, 2); else this.burnGas(w, j); }
      }
      if (--fuel[i]) { list[n++] = i; continue; }
      // Acabou: a palha vira ar (a água dela evapora), com uma brasa que sobe de vez em quando.
      w.ledger.evaporada += w.wat[i];
      w.mat[i] = M.AR; w.anchor[i] = 0; w.wat[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
      w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
      w.poreVersion++; w.touch(x, y); release(w, x, y, 1, true);
      if ((h >>> 20) % P.FOGO_FAGULHA === 0) R.flame(w, x, y, 1, h, true);
      this.put(w, i, 255, FOGO.PALHA);
    }
    list.length = n;
  }
  runFlames(w) {
    const { heat, kind, mark, R } = this, air = R.air, width = w.width;
    const old = this.flames;
    this.flames = [];
    for (const i of old) mark[i] = 1;
    for (const i of old) {
      if (!mark[i]) continue;
      mark[i] = 0;
      let t = heat[i];
      if (!t) continue;
      if (w.mat[i] !== M.AR) { heat[i] = 0; continue; }
      const x = i % width, y = w.top + Math.floor(i / width), h = hash(w.seed, w.tick, i, 113);
      const k = kind[i];
      if (this.wet(w, x, y)) { heat[i] = 0; continue; }
      // Acende o que encosta: gás inflamável (o sob pressão detona), palha seca.
      for (let n = 0; n < 8; n++) {
        const [dx, dy] = N8[n];
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy);
        if (flammable(w, j)) { if (pressed(w, j)) R.schedule(w, j, 1, 2); else this.burnGas(w, j); }
        else if (w.mat[j] === M.ORGANICA && t > P.FOGO_PEGA_MIN && hash(w.seed, w.tick, j, 114) % P.FOGO_PEGA === 0) this.kindle(w, j);
      }
      // Ar: o gás solto na célula de ar queima; a chama empurra o ar para cima e o agita.
      const g = air ? air.cell(w, x, y) : -1;
      let vx = 0, vy = 0;
      if (g >= 0 && !air.solid[g]) {
        if (air.f[g] >= P.AIR_FOGO_MIN) R.igniteAir(w, g);
        if (air.v[g] > -P.FOGO_VENTO_MAX) air.v[g] -= (t * P.FOGO_EMPUXO) >> 8;
        air.u[g] += ((((h >>> 8) & 255) - 128) * t * P.FOGO_AGITA) >> 16;
        air.active = true;
        vx = air.u[g] * air.c; vy = air.v[g] * air.c;
      }
      // Esfria (o gás, depressa: é um clarão).
      const cool = (k === FOGO.GAS ? P.FOGO_ESFRIA_GAS : P.FOGO_ESFRIA) + (h >>> 24) % P.FOGO_ESFRIA_VAR;
      t -= cool;
      if (t <= 0) { heat[i] = 0; continue; }
      // Anda: sobe sozinha e vai com o vento da célula de ar, com um tremor.
      vx += ((h & 255) - 128) * P.FOGO_TREME >> 7;
      vy += (((h >>> 16) & 255) - 128) * P.FOGO_TREME >> 7;
      vy -= P.FOGO_SOBE;
      const r = hash(w.seed, w.tick, i, 115);
      let dx = Math.floor((vx + (r & 4095)) / Q), dy = Math.floor((vy + ((r >>> 12) & 4095)) / Q);
      dx = Math.max(-2, Math.min(2, dx)); dy = Math.max(-2, Math.min(2, dy));
      let to = i;
      if (dx || dy) {
        // Anda célula a célula até onde der (para na parede).
        let cx = x, cy = y;
        const steps = Math.max(Math.abs(dx), Math.abs(dy));
        for (let s = 1; s <= steps; s++) {
          const nx = x + Math.round(dx * s / steps), ny = y + Math.round(dy * s / steps);
          if (!w.inside(nx, ny) || w.mat[w.index(nx, ny)] !== M.AR) break;
          cx = nx; cy = ny;
        }
        // Bateu logo de cara: escorrega para o lado.
        if (cx === x && cy === y) {
          const sx = x + (r & 0x1000000 ? 1 : -1);
          if (w.inside(sx, y) && w.mat[w.index(sx, y)] === M.AR) cx = sx;
        }
        to = w.index(cx, cy);
      }
      if (to === i) { heat[i] = t; this.keep(i); continue; }
      // Língua de fogo: a chama quente deixa parte do calor para trás.
      const trail = t > P.FOGO_LINGUA_MIN && (r >>> 25) % P.FOGO_LINGUA === 0 ? (t * P.FOGO_LINGUA_CALOR) >> 8 : 0;
      heat[i] = trail;
      if (trail) this.keep(i);
      if (heat[to]) { heat[to] = Math.min(255, Math.max(heat[to], t) + (Math.min(heat[to], t) >> 3)); if (kind[to] !== FOGO.GAS) kind[to] = k; }
      else { heat[to] = t; kind[to] = k; }
      if (!mark[to]) this.keep(to);
    }
    // Se uma chama andou para uma célula ainda não processada (marcada), ela já está na lista nova.
    for (const i of old) mark[i] = 0;
    for (const i of this.flames) mark[i] = 0;
    if (this.flames.length > P.FOGO_MAX) {
      for (let n = P.FOGO_MAX; n < this.flames.length; n++) heat[this.flames[n]] = 0;
      this.flames.length = P.FOGO_MAX;
    }
  }
  keep(i) {
    if (this.mark[i] === 2) return;
    this.mark[i] = 2;
    this.flames.push(i);
  }
}
