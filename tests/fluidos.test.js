import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';

// Caixa de pedra W × H com os fluidos do M2 ligados, sem evaporação e sem raiz.
function tank(W = 96, H = 96) {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    w.mat[w.index(x, y)] = !x || x === W - 1 || y === H - 1 ? M.PEDRA : M.AR;
  return w;
}
const put = (w, x, y, m) => {
  const i = w.index(x, y);
  w.mat[i] = m; w.wat[i] = m === M.AGUA ? P.W_AGUA : m === M.ARGILA ? CAPCLAY : 0; w.touch(x, y);
};
const CAPCLAY = 100;
const fill = (w, x0, y0, x1, y1, m) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(w, x, y, m); };
const start = w => { w.ledger.gerada = w.totalWater(); return new Simulation(w, false); };
const run = (sim, n, check) => { for (let t = 0; t < n; t++) { sim.step(); check?.(); } };
// Linha da superfície (primeira água de cima) numa coluna, ou -1.
const surface = (w, x) => { for (let y = 0; y < w.ah; y++) if (w.mat[w.index(x, y)] === M.AGUA) return y; return -1; };
const count = (w, m) => w.mat.reduce((n, v) => n + (v === m), 0);

test('M2 — uma coluna d\'água desaba e a superfície fica plana, com a água conservada', () => {
  const w = tank();
  fill(w, 1, 30, 16, 94, M.AGUA);
  const sim = start(w), cells = count(w, M.AGUA);
  run(sim, 240, () => assert.equal(balance(w), 0));
  const tops = [];
  for (let x = 2; x < 94; x++) tops.push(surface(w, x));
  assert.ok(Math.max(...tops) - Math.min(...tops) <= 1, `superfície: ${Math.min(...tops)} a ${Math.max(...tops)}`);
  assert.equal(count(w, M.AGUA), cells);
});

test('M2 — a água que cai acelera e percorre várias células por tique', () => {
  const w = tank(32, 160);
  put(w, 16, 2, M.AGUA);
  const sim = start(w);
  const ys = [];
  for (let t = 0; t < 14; t++) { sim.step(); for (let y = 0; y < 160; y++) if (w.mat[w.index(16, y)] === M.AGUA) { ys.push(y); break; } }
  const first = ys[3] - ys[2], last = ys[13] - ys[12];
  assert.ok(last > first && last >= 4, `passo por tique: ${first} → ${last}`);
});

test('M2 — vasos comunicantes: num U, a água sobe do outro lado até o mesmo nível', () => {
  const w = tank(64, 96);
  // U: braços 10–19 e 44–53, canal no fundo (linhas 84–94), parede central de pedra.
  fill(w, 1, 0, 9, 94, M.PEDRA); fill(w, 54, 0, 62, 94, M.PEDRA); fill(w, 20, 10, 43, 83, M.PEDRA);
  fill(w, 10, 30, 19, 94, M.AGUA); fill(w, 20, 84, 30, 94, M.AGUA);
  const sim = start(w);
  run(sim, 600, () => assert.equal(balance(w), 0));
  const left = surface(w, 15), right = surface(w, 48);
  assert.ok(Math.abs(left - right) <= 2, `níveis: ${left} e ${right}`);
  assert.ok(right < 84, 'a água subiu no braço direito');
});

test('M2 — furar o teto de um bolsão ligado a uma coluna alta faz jorrar', () => {
  const w = tank(80, 120);
  // Reservatório alto à esquerda (4–11), canal no fundo, bolsão à direita sob um teto de pedra.
  fill(w, 12, 0, 78, 100, M.PEDRA); fill(w, 1, 0, 3, 118, M.PEDRA);
  fill(w, 4, 20, 11, 118, M.AGUA); fill(w, 12, 101, 78, 118, M.AGUA);
  fill(w, 40, 40, 70, 96, M.AR); // câmara acima do teto (linhas 97–100 são o teto)
  const sim = start(w);
  run(sim, 5);
  fill(w, 52, 97, 55, 100, M.AR); // o furo
  let highest = 999;
  run(sim, 90, () => {
    assert.equal(balance(w), 0);
    for (let y = 40; y < 97; y++) if (w.mat[w.index(53, y)] === M.AGUA || w.mat[w.index(54, y)] === M.AGUA) { highest = Math.min(highest, y); break; }
  });
  assert.ok(highest <= 70, `o jato chegou à linha ${highest} (furo na 97)`);
});

test('M2 — bolhas de gás sobem pela água e escapam no ar', () => {
  const w = tank(48, 96);
  fill(w, 1, 30, 46, 94, M.AGUA); fill(w, 20, 86, 27, 93, M.GAS);
  const sim = start(w), water = count(w, M.AGUA);
  let rose = false;
  run(sim, 400, () => {
    assert.equal(balance(w), 0);
    for (let y = 30; y < 60; y++) for (let x = 1; x < 47; x++) if (w.mat[w.index(x, y)] === M.GAS) rose = true;
  });
  assert.ok(rose, 'o gás passou pela metade de cima da coluna');
  assert.equal(count(w, M.GAS), 0, 'todo o gás escapou');
  assert.equal(count(w, M.AGUA), water);
});

test('M2 — mucilagem e lama escorrem devagar e ficam amontoadas mais tempo que a água', () => {
  const heights = {};
  for (const m of [M.AGUA, M.MUCILAGEM, M.ARGILA]) {
    const w = tank(96, 64);
    fill(w, 40, 40, 55, 62, m);
    if (m === M.ARGILA) for (let y = 40; y <= 62; y++) for (let x = 40; x <= 55; x++) w.wat[w.index(x, y)] = P.MUD_WATER + 10;
    const sim = start(w);
    run(sim, 60, () => assert.equal(balance(w), 0));
    let top = 64;
    for (let x = 1; x < 95; x++) for (let y = 0; y < 64; y++) if (w.mat[w.index(x, y)] === m) { top = Math.min(top, y); break; }
    heights[m] = top;
  }
  assert.ok(heights[M.MUCILAGEM] < heights[M.AGUA] - 4, `mucilagem ${heights[M.MUCILAGEM]}, água ${heights[M.AGUA]}`);
  assert.ok(heights[M.ARGILA] < heights[M.AGUA] - 4, `lama ${heights[M.ARGILA]}, água ${heights[M.AGUA]}`);
});

test('M2 — chuva entra no livro-caixa e a simulação é determinística', () => {
  const play = () => {
    const w = tank(64, 64);
    fill(w, 20, 50, 40, 62, M.AGUA); fill(w, 24, 58, 27, 61, M.GAS);
    const sim = start(w);
    sim.actions.enqueue({ tique: 2, ferramenta: 'CHUVA', x: 0, y: 0, raio: 6 });
    sim.actions.enqueue({ tique: 50, ferramenta: 'CAVAR', x: 30, y: 55, raio: 3 });
    sim.actions.enqueue({ tique: 80, ferramenta: 'CHUVA', x: 0, y: 0, raio: 0 });
    run(sim, 200, () => assert.equal(balance(w), 0));
    assert.ok(w.ledger.adicionada > 0);
    const h = createHash('sha256');
    for (const layer of [w.mat, w.wat, w.vx, w.vy, w.cr, w.anchor]) h.update(layer);
    return h.digest('hex');
  };
  assert.equal(play(), play());
});

// Cena pintada sintética de 640 × 384 (só agregado) com as bancadas de ensaio do M2.
import { readFileSync } from 'node:fs';
import { readLegend, paintedScene, paintedOptions } from '../src/sim/pintura.js';
import { stampTrials, BANCADAS } from '../src/sim/ensaios.js';
function trials() {
  const legend = readLegend(JSON.parse(readFileSync(new URL('../assets/cenas/legenda.json', import.meta.url), 'utf8')));
  const W = 640, H = 384, agg = legend.find(e => e.key === 'AGREGADO').rgb;
  const material = new Uint8ClampedArray(W * H * 4), cor = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { material.set([...agg, 255], i * 4); cor.set([120, 80, 50, 255], i * 4); }
  const w = new World(1, paintedOptions(stampTrials(paintedScene(W, H, material, cor, legend))));
  return { w, sim: new Simulation(w, false) };
}
test('M2 — bancadas de ensaio: nada se move em repouso; cavar o tampão do U nivela os braços', () => {
  const { w, sim } = trials(), start = balance(w);
  const before = createHash('sha256').update(w.mat).update(w.wat).digest('hex');
  run(sim, 150);
  assert.equal(createHash('sha256').update(w.mat).update(w.wat).digest('hex'), before);
  const u = BANCADAS.u;
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CAVAR', x: (u.tampao[0] + u.tampao[1]) >> 1, y: (u.canal[0] + u.canal[1]) >> 1, raio: 6 });
  run(sim, 300, () => assert.equal(balance(w), start));
  const left = surface(w, (u.esquerdo[0] + u.esquerdo[1]) >> 1), right = surface(w, (u.direito[0] + u.direito[1]) >> 1);
  assert.ok(Math.abs(left - right) <= 2 && right < u.canal[0], `braços: ${left} e ${right}`);
});

test('M2 — gás no espaço vazio: vira nuvem no ar simulado, sobe, se espalha e se dissolve', () => {
  const play = () => {
    const w = tank(128, 128), sim = start(w), air = sim.fluids.air;
    sim.actions.enqueue({ tique: 1, ferramenta: 'GAS', x: 64, y: 110, raio: 6 });
    const rows = [], widths = [];
    for (let t = 1; t <= 400; t++) {
      sim.step();
      if (t === 20 || t === 80) {
        let mass = 0, my = 0, xs = [];
        for (let i = 0; i < air.d.length; i++) if (air.d[i]) { mass += air.d[i]; my += air.d[i] * Math.floor(i / air.gw); if (air.d[i] > 64) xs.push(i % air.gw); }
        rows.push(my / mass); widths.push(Math.max(...xs) - Math.min(...xs));
      }
    }
    assert.equal(count(w, M.GAS), 0, 'o gás passou todo para o ar');
    assert.ok(rows[1] < rows[0] - 2, `a nuvem subiu (linha ${rows[0].toFixed(1)} → ${rows[1].toFixed(1)})`);
    assert.ok(widths[1] > widths[0], `a nuvem se espalhou (${widths[0]} → ${widths[1]})`);
    let left = 0; for (const v of air.d) left += v;
    return createHash('sha256').update(air.d).update(air.u).update(air.v).digest('hex') + left;
  };
  assert.equal(play(), play());
});
