import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { CARGA } from '../src/sim/particles.js';

// Caixa de pedra W × H com fluidos e partículas (M3), sem evaporação e sem raiz.
function tank(W = 128, H = 128) {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    w.mat[w.index(x, y)] = !x || x === W - 1 || y === H - 1 ? M.PEDRA : M.AR;
  return w;
}
const put = (w, x, y, m) => { const i = w.index(x, y); w.mat[i] = m; w.wat[i] = m === M.AGUA ? P.W_AGUA : m === M.AGREGADO ? 60 : 0; w.touch(x, y); };
const fill = (w, x0, y0, x1, y1, m) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(w, x, y, m); };
const start = w => { w.ledger.gerada = w.totalWater(); return new Simulation(w, false); };
// Grãos de solo (agregado e areia são o mesmo grão, colado ou solto; a crosta do selamento, M4,
// é o mesmo grão compactado), na grade e no ar.
const soil = m => m === M.AREIA || m === M.AGREGADO || m === M.COMPACTADO;
function grains(w) {
  let n = 0;
  for (const m of w.mat) n += soil(m);
  for (let k = 0; k < w.parts.n; k++) n += soil(w.parts.mat[k]);
  return n;
}
const count = (w, m) => { let n = 0; for (const v of w.mat) n += v === m; for (let k = 0; k < w.parts.n; k++) n += w.parts.mat[k] === m; return n; };
const shot = (sim, tique, x, y, vx, vy, carga) => sim.actions.enqueue({ tique, ferramenta: 'LANCAR', x, y, raio: 0, vx, vy, carga });

function scene() {
  const w = tank();
  fill(w, 1, 80, 126, 126, M.AGREGADO);
  fill(w, 60, 70, 66, 79, M.PEDRA);
  fill(w, 90, 60, 110, 79, M.AREIA);
  fill(w, 20, 70, 40, 79, M.AGUA);
  const sim = start(w);
  shot(sim, 2, 30, 20, 900, 400, CARGA.AR);
  shot(sim, 5, 100, 20, -700, -300, CARGA.AGUA);
  shot(sim, 9, 64, 10, 200, 1500, CARGA.AR);
  shot(sim, 30, 10, 30, 1600, -400, CARGA.AGUA);
  sim.actions.enqueue({ tique: 40, ferramenta: 'CHUVA', x: 0, y: 0, raio: 6 });
  sim.actions.enqueue({ tique: 90, ferramenta: 'CHUVA', x: 0, y: 0, raio: 0 });
  return sim;
}

test('M3 — conservação: explosões, cápsulas e chuva não criam nem somem matéria', () => {
  const sim = scene(), w = sim.world;
  const soil = grains(w), stone = count(w, M.PEDRA);
  let peak = 0;
  for (let t = 0; t < 500; t++) {
    sim.step();
    peak = Math.max(peak, w.parts.n);
    assert.equal(balance(w), 0, `livro-caixa da água no tique ${w.tick}`);
    assert.equal(grains(w), soil, `grãos no tique ${w.tick}`);
  }
  assert.equal(count(w, M.PEDRA), stone, 'a pedra resiste');
  assert.ok(peak > 100, `houve partículas no ar (pico ${peak})`);
});

test('M3 — as partículas assentam dentro de um número máximo de tiques', () => {
  const sim = scene(), w = sim.world;
  for (let t = 0; t < 120; t++) sim.step();
  let t = 0;
  while (w.parts.n && t < 600) { sim.step(); t++; }
  assert.equal(w.parts.n, 0, `ainda no ar depois de ${t} tiques: ${w.parts.n}`);
});

function digest(sim) {
  const w = sim.world, h = createHash('sha256'), p = w.parts;
  for (const layer of [w.mat, w.wat, w.cr, w.cg, w.cb, w.anchor, w.vx, w.vy, w.flags]) h.update(layer);
  for (const a of [p.x, p.y, p.vx, p.vy, p.mat, p.wat]) h.update(a.subarray(0, p.n));
  h.update(JSON.stringify([w.tick, w.ledger, p.n, p.serial]));
  return h.digest('hex');
}
test('M3 — determinismo: mesma semente e mesmos tiros dão o mesmo hash', () => {
  const run = () => { const sim = scene(), out = []; for (let t = 0; t < 260; t++) { sim.step(); if (t % 20 === 0) out.push(digest(sim)); } return out; };
  assert.deepEqual(run(), run());
});

test('M3 — nada atravessa uma parede de uma célula', () => {
  const w = tank(96, 64);
  fill(w, 48, 0, 48, 62, M.PEDRA);              // parede vertical de 1 célula, até o topo (as brasas sobem)
  fill(w, 1, 50, 47, 62, M.AREIA);
  const sim = start(w);
  // Tiros rápidos, explosão encostada na parede e cápsulas d'água contra ela.
  for (let n = 0; n < 6; n++) shot(sim, 2 + n * 3, 10 + n * 4, 10 + n * 5, P.PART_VMAX, 300 * (n - 3), n % 2 ? CARGA.AGUA : CARGA.AR);
  shot(sim, 30, 46, 48, 0, 0, CARGA.AR);
  const right = () => { let n = 0; for (let y = 0; y < 64; y++) for (let x = 49; x < 95; x++) n += w.mat[w.index(x, y)] !== M.AR && w.mat[w.index(x, y)] !== M.PEDRA; for (let k = 0; k < w.parts.n; k++) n += (w.parts.x[k] >> 8) > 48; return n; };
  for (let t = 0; t < 300; t++) { sim.step(); assert.equal(right(), 0, `algo passou no tique ${w.tick}`); }
  assert.equal(count(w, M.PEDRA) >= 62, true);
});

test('M3 — microcolônia como partícula: só a biologia, sem material, deposita no sólido', () => {
  const w = tank(48, 48);
  fill(w, 1, 40, 46, 46, M.AGREGADO);
  const sim = start(w), p = w.parts;
  const k = p.spawn(20 * 256, 10 * 256, 0, 0);
  p.org[k] = 1; p.int[k] = 90;
  let t = 0;
  while (p.n && t < 60) { sim.step(); t++; }
  assert.equal(p.n, 0);
  // Logo ao pousar (a dinâmica da colônia muda a biomassa depois): uma célula do solo a recebeu.
  let found = 0;
  for (let x = 1; x < 47; x++) if (w.bio.organismo(w.index(x, 40)) === 1) found++;
  assert.equal(found, 1);
});
