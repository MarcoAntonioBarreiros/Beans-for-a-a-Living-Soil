import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generate } from '../src/sim/gen.js';
test('T1/T9 — geração por coordenada independe dos cortes e da ordem', () => {
  const w = 64, h = 320;
  const layers = () => [new Uint8Array(w*h), new Uint8Array(w*h)];
  const a = layers(), b = layers();
  generate(6, w, 0, h, ...a);
  for (let y = h-16; y >= 0; y -= 16) generate(6, w, y, 16, ...b, y*w);
  assert.deepEqual(a,b);
});
test('T9 — ida e volta conserva as cinco camadas e os totais da página', () => {
  const w = new World(7, {width:32,pageH:16,pages:4,aw:32,ah:16,chunk:8});
  w.place(16,0);
  const i = w.index(4,3);
  w.mat[i]=2; w.wat[i]=83; w.flags[i]=18; w.bio.definir(i,1,44);
  w.tick=9; w.place(16,140);
  assert.equal(w.cold.get(0).tiqueCongelada,9);
  assert.equal(w.cold.get(0).biomassa,44);
  w.place(16,0);
  assert.deepEqual([w.mat[i],w.wat[i],w.flags[i],w.bio.organismo(i),w.bio.intensidade(i)], [2,83,18,1,44]);
  assert.equal(w.totalWater(), w.ledger.gerada+83);
});
