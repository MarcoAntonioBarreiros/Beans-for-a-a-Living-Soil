import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M } from '../src/sim/params.js';
import { CARGA } from '../src/sim/particles.js';
import { snapshot, overlay, incandescence } from '../src/sim/snapshot.js';

// M5 (luz): a luz é só desenho. O que o render lê da simulação (retrato, partículas com a rampa de
// incandescência, lista de explosões para o clarão) não pode mudar o resultado da simulação.

function scene() {
  const W = 128, H = 96;
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = w.index(x, y);
    w.mat[i] = !x || x === W - 1 || y === H - 1 ? M.PEDRA : y > 60 ? M.AGREGADO : M.AR;
    if (w.mat[i] === M.AGREGADO) w.wat[i] = 60;
  }
  w.ledger.gerada = w.totalWater();
  const sim = new Simulation(w, false);
  const shot = (tique, x, y, vx, vy, carga) => sim.actions.enqueue({ tique, ferramenta: 'LANCAR', x, y, raio: 0, vx, vy, carga });
  shot(2, 30, 20, 400, 900, CARGA.AR);
  shot(4, 90, 20, -500, 300, CARGA.FAISCA);
  shot(6, 60, 10, 0, 1200, CARGA.FAISCA);
  shot(20, 100, 30, -200, 1400, CARGA.AR);
  return sim;
}
function digest(sim) {
  const w = sim.world, h = createHash('sha256'), p = w.parts;
  for (const layer of [w.mat, w.wat, w.cr, w.cg, w.cb, w.anchor, w.vx, w.vy, w.flags, w.sol, w.solk, w.glow]) h.update(layer);
  for (const a of [p.x, p.y, p.vx, p.vy, p.mat, p.wat, p.life, p.glow, p.cr, p.cg, p.cb]) h.update(a.subarray(0, p.n));
  h.update(JSON.stringify([w.tick, w.ledger, p.n, p.serial]));
  return h.digest('hex');
}

test('M5 — o hash da simulação é o mesmo com a luz ligada e desligada', () => {
  // Desligada: ninguém lê. Ligada: a cada tique o render tira o retrato, desenha as partículas
  // (rampa de incandescência) e consome a lista de explosões, como faz o quadro do navegador.
  const run = (lit) => {
    const sim = scene(), w = sim.world, out = [];
    const W = w.aw, H = w.ah, px = new Uint8Array(W * H * 4), tints = new Uint8Array(W * H * 4), extra = new Uint8Array(W * H * 4);
    let flashes = 0;
    for (let t = 0; t < 200; t++) {
      sim.step();
      if (lit) {
        snapshot(w, null, 0, 0, W, H, px, tints);
        extra.fill(0);
        overlay(w, 0, 0, W, H, px, tints, extra, null);
        flashes = Math.max(flashes, w.parts.flashes.length);
      }
      if (t % 20 === 0) out.push(digest(sim));
    }
    return { out, flashes };
  };
  const off = run(false), on = run(true);
  assert.ok(on.flashes >= 1, 'as explosões ficaram registradas para o clarão');
  assert.deepEqual(on.out, off.out);
});

test('M5 — incandescência: a faísca esfria do branco ao vermelho e apaga', () => {
  const hot = incandescence(1000), warm = incandescence(20), cold = incandescence(4), out = incandescence(0);
  assert.deepEqual(hot.slice(0, 3), [255, 252, 236], 'nasce branca');
  assert.ok(hot[3] === 255 && warm[3] < hot[3] && cold[3] < warm[3] && out[3] === 0, 'a intensidade cai junto');
  assert.ok(warm[1] < hot[1] && warm[2] < hot[2], 'amarela/laranja ao esfriar');
  assert.ok(cold[0] > cold[1] * 3, 'vermelho-escuro perto do fim');
});

test('M5 — a emissão total da janela soma faíscas e brilho das reações', () => {
  const sim = scene(), w = sim.world, W = w.aw, H = w.ah;
  const lit = () => { let n = 0; for (let k = 0; k < w.parts.n; k++) n += w.parts.kind[k] === 2; return n; };
  for (let t = 0; t < 150 && !lit(); t++) sim.step();
  const px = new Uint8Array(W * H * 4), tints = new Uint8Array(W * H * 4), extra = new Uint8Array(W * H * 4);
  snapshot(w, null, 0, 0, W, H, px, tints);
  const total = overlay(w, 0, 0, W, H, px, tints, extra, null);
  const sparks = lit();
  assert.ok(sparks > 0 && total > 0, `faíscas no ar (${sparks}) e emissão (${total})`);
});
