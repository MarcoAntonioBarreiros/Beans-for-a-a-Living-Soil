import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { readLegend, paintedScene, paintedOptions } from '../src/sim/pintura.js';

// Cena pintada sintética (96 × 64): um torrão de agregado sobre um poro, apoiado nos lados, um chão
// de agregado e uma poça d'água numa bacia. Cada célula tem uma cor própria, para seguir os grãos.
const legend = readLegend(JSON.parse(readFileSync(new URL('../assets/cenas/legenda.json', import.meta.url), 'utf8')));
const W = 96, H = 64, code = key => legend.find(e => e.key === key).rgb;
function painting() {
  const material = new Uint8ClampedArray(W * H * 4), cor = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let key = 'AR';
    if (y >= 48) key = 'AGREGADO';
    else if (x >= 20 && x <= 75 && y >= 16 && (y <= 40 || x <= 29 || x >= 66)) key = 'AGREGADO';
    else if (x >= 16 && x <= 19 && y >= 40) key = 'AGREGADO';
    else if (x >= 2 && x <= 15 && y >= 44) key = 'AGUA';
    const i = (y * W + x) * 4;
    material.set([...code(key), 255], i);
    cor.set([(x * 5) & 255, (y * 7) & 255, (x * y) & 255, 255], i);
  }
  return { material, cor };
}
function scene() {
  const { material, cor } = painting();
  return { cor, scene: paintedScene(W, H, material, cor, legend) };
}
const digest = w => {
  const h = createHash('sha256');
  for (const layer of [w.mat, w.wat, w.cr, w.cg, w.cb, w.anchor]) h.update(layer);
  return h.digest('hex');
};
function dig(sim, w) {
  for (let k = 0; k < 4; k++) sim.actions.enqueue({ tique: w.tick + 1 + k, ferramenta: 'CAVAR', x: 34 + k * 9, y: 38, raio: 4 });
}

test('cena pintada: a cor de cada célula é a da pintura ao carregar', () => {
  const { cor, scene: s } = scene();
  const w = new World(1, paintedOptions(s));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = w.index(x, y), o = (y * W + x) * 4;
    assert.deepEqual([w.cr[i], w.cg[i], w.cb[i]], [cor[o], cor[o + 1], cor[o + 2]]);
  }
  assert.equal(w.mat[w.index(0, 50)], M.PEDRA);
  assert.equal(w.anchor[w.index(40, 30)], 1);
  assert.equal(w.anchor[w.index(5, 46)], 1, 'a água pintada também fica parada');
});

test('cena pintada: nada se move em repouso e a água fecha', () => {
  const w = new World(1, paintedOptions(scene().scene)), sim = new Simulation(w, false);
  const before = digest(w), start = balance(w);
  for (let t = 0; t < 300; t++) sim.step();
  assert.equal(digest(w), before);
  assert.equal(balance(w), start);
});

test('cena pintada: cavar solta o torrão, os grãos caem com as suas cores', () => {
  const { cor, scene: s } = scene();
  const w = new World(1, paintedOptions(s)), sim = new Simulation(w, false), start = balance(w);
  const colors = new Set();
  for (let i = 0; i < W * H; i++) colors.add((cor[i * 4] << 16) | (cor[i * 4 + 1] << 8) | cor[i * 4 + 2]);
  dig(sim, w);
  for (let t = 0; t < 400; t++) sim.step();
  let fallen = 0;
  for (let y = 41; y <= 47; y++) for (let x = 30; x <= 65; x++) {
    const i = w.index(x, y);
    if (w.mat[i] !== M.AR) {
      fallen++;
      assert.ok(colors.has((w.cr[i] << 16) | (w.cg[i] << 8) | w.cb[i]), 'o grão caído traz uma cor da pintura');
    }
  }
  assert.ok(fallen > 20, `grãos caíram no poro (${fallen})`);
  assert.equal(balance(w), start);
});

test('cena pintada: determinismo com cavar', () => {
  const run = () => {
    const w = new World(7, paintedOptions(scene().scene)), sim = new Simulation(w, false);
    dig(sim, w);
    for (let t = 0; t < 250; t++) sim.step();
    return digest(w);
  };
  assert.equal(run(), run());
});
