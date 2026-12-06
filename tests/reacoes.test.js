import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, SOL } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { readLegend, paintedScene, paintedOptions } from '../src/sim/pintura.js';
import { stampTrials, BANCADAS } from '../src/sim/ensaios.js';
import { CARGA } from '../src/sim/particles.js';

// Cena pintada sintética (só agregado) com as bancadas, como nos testes do M2.
function trials() {
  const legend = readLegend(JSON.parse(readFileSync(new URL('../assets/cenas/legenda.json', import.meta.url), 'utf8')));
  const W = 640, H = 384, agg = legend.find(e => e.key === 'AGREGADO').rgb;
  const material = new Uint8ClampedArray(W * H * 4), cor = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { material.set([...agg, 255], i * 4); cor.set([120, 80, 50, 255], i * 4); }
  const w = new World(1, paintedOptions(stampTrials(paintedScene(W, H, material, cor, legend))));
  return { w, sim: new Simulation(w, false) };
}
const run = (sim, n, check) => { for (let t = 0; t < n; t++) { sim.step(); check?.(); } };
const dig = (sim, x, y, raio) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'CAVAR', x, y, raio });
const shoot = (sim, x, y, vx, vy, carga) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'LANCAR', x, y, raio: 0, vx, vy, carga });
const area = (w, x0, x1, y0, y1, test) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) n += test(w.index(x, y)); return n; };
// Soluto de um tipo: dissolvido na água (e o resíduo em qualquer célula), mais o das partículas.
function dissolved(w, kind) {
  let n = 0;
  for (let i = 0; i < w.mat.length; i++) if (w.solk[i] === kind) n += w.sol[i];
  for (let k = 0; k < w.parts.n; k++) if (w.parts.solk[k] === kind) n += w.parts.sol[k];
  return n;
}
const stock = (w, m) => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === m) n += w.sol[i]; return n; };
const gasNow = w => { let n = 0; for (const m of w.mat) n += m === M.GAS; for (let k = 0; k < w.parts.n; k++) n += w.parts.mat[k] === M.GAS; return n; };

test('M4 — em repouso, nenhuma reação acontece', () => {
  const { w, sim } = trials();
  run(sim, 200);
  for (const [nome, n] of Object.entries(sim.reactions.counts)) assert.equal(n, 0, nome);
});

test('M4 — desagregação: a água que cai estoura o torrão seco sem EPS; o com EPS aguenta', () => {
  const { w, sim } = trials(), d = BANCADAS.desagregacao;
  const [[l0, l1], [r0, r1]] = d.celulas, clod = i => w.mat[i] === M.AGREGADO;
  const left = area(w, l0, l1, d.tampao + 1, d.y1, clod), right = area(w, r0, r1, d.tampao + 1, d.y1, clod);
  dig(sim, (l0 + l1) >> 1, d.tampao, 3); dig(sim, (r0 + r1) >> 1, d.tampao, 3);
  const g0 = gasNow(w);
  run(sim, 150, () => assert.equal(balance(w), 0));
  const leftAfter = area(w, l0, l1, d.tampao + 1, d.y1, clod), rightAfter = area(w, r0, r1, d.tampao + 1, d.y1, clod);
  assert.ok(sim.reactions.counts.desagregacao > 0, 'houve desagregação');
  assert.ok(leftAfter < left * 0.8, `torrão sem EPS: ${left} → ${leftAfter}`);
  assert.equal(rightAfter, right, 'torrão com EPS intacto');
  // O ar preso saiu em bolhas, registradas no livro-caixa do gás.
  assert.ok(w.gasLedger.criado > 0);
  assert.equal(gasNow(w) + w.gasLedger.escapou - w.gasLedger.criado, g0, 'gás conservado');
});

test('M4 — selamento: a chuva forma crosta no canteiro descoberto, não no coberto', () => {
  const { w, sim } = trials(), s = BANCADAS.selamento;
  const crust = (x0, x1) => area(w, x0, x1, s.borda, s.solo[1], i => w.mat[i] === M.COMPACTADO);
  run(sim, 60);
  assert.equal(crust(s.x0, s.x1), 0, 'sem chuva, sem crosta');
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CHUVA', x: 0, y: 0, raio: P.RAIN_MAX });
  run(sim, 400, () => assert.equal(balance(w), 0));
  assert.ok(crust(s.x0, s.meio - 2) > 25, `crosta no descoberto: ${crust(s.x0, s.meio - 2)}`);
  assert.equal(crust(s.meio + 2, s.x1), 0, 'a palhada protege');
});

test('M4 — ácido + calcário: efervescência; água comum não reage', () => {
  for (const carga of [CARGA.AGUA, CARGA.ACIDO]) {
    const { w, sim } = trials(), a = BANCADAS.acido, [x0, x1] = a.calcario;
    const calc = () => area(w, x0, x1, a.y0, a.y1, i => w.mat[i] === M.CALCARIO);
    const before = calc(), g0 = gasNow(w);
    shoot(sim, (x0 + x1) >> 1, a.y0 + 6, 0, 600, carga);
    run(sim, 300);
    if (carga === CARGA.AGUA) { assert.equal(calc(), before); assert.equal(sim.reactions.counts.efervescencia, 0); continue; }
    assert.ok(calc() < before - 10, `calcário: ${before} → ${calc()}`);
    assert.equal(gasNow(w) + w.gasLedger.escapou - w.gasLedger.criado, g0, 'CO₂ é matéria contada');
  }
});

test('M4 — ácido + óxido de ferro: o ferro passa para a água e se conserva; água comum não', () => {
  for (const carga of [CARGA.AGUA, CARGA.ACIDO]) {
    const { w, sim } = trials(), a = BANCADAS.acido, [x0, x1] = a.oxido;
    const total = stock(w, M.OXIDO) + dissolved(w, SOL.FERRO);
    shoot(sim, (x0 + x1) >> 1, a.y0 + 6, 0, 600, carga);
    run(sim, 300, () => assert.equal(stock(w, M.OXIDO) + dissolved(w, SOL.FERRO), total, 'ferro conservado'));
    if (carga === CARGA.AGUA) assert.equal(dissolved(w, SOL.FERRO), 0);
    else assert.ok(dissolved(w, SOL.FERRO) > 500, `ferro dissolvido: ${dissolved(w, SOL.FERRO)}`);
  }
});

test('M4 — superfosfato: só dissolve quando a água chega, e o P se conserva', () => {
  const { w, sim } = trials(), f = BANCADAS.fosfato;
  const total = () => stock(w, M.SUPERFOSFATO) + dissolved(w, SOL.FOSFATO), t0 = total();
  run(sim, 100);
  assert.equal(dissolved(w, SOL.FOSFATO), 0, 'seco, não dissolve');
  dig(sim, (f.x0 + f.x1) >> 1, f.tampao, 3);
  run(sim, 400, () => assert.equal(total(), t0, 'P conservado'));
  assert.ok(dissolved(w, SOL.FOSFATO) > 1000, `P dissolvido: ${dissolved(w, SOL.FOSFATO)}`);
  // A pluma se espalha: várias células d'água com P.
  let cells = 0;
  for (let i = 0; i < w.mat.length; i++) cells += w.mat[i] === M.AGUA && w.solk[i] === SOL.FOSFATO;
  assert.ok(cells > 30, `células com P: ${cells}`);
});

test('M4 — gás sob pressão: abrir o bolsão pequeno dá jato; o grande, explosão', () => {
  const { w, sim } = trials(), g = BANCADAS.gas;
  run(sim, 30);
  assert.equal(w.parts.n, 0, 'fechado, nada sai');
  const g0 = gasNow(w);
  const [sx0, sx1, sy0] = g.pequeno;
  // O buraco atravessa o teto: liga o bolsão à câmara de ar (uma bolha de ar fechada não é saída).
  dig(sim, (sx0 + sx1) >> 1, sy0 - 5, 4);
  sim.step();
  let fast = 0;
  for (let k = 0; k < w.parts.n; k++) fast += w.parts.mat[k] === M.GAS && Math.abs(w.parts.vy[k]) + Math.abs(w.parts.vx[k]) > 1500;
  assert.ok(fast > 30, `gás em jato: ${fast}`);
  const [bx0, bx1, by0] = g.grande;
  dig(sim, (bx0 + bx1) >> 1, by0 - 5, 4);
  sim.step(); sim.step();
  let clay = 0;
  for (let k = 0; k < w.parts.n; k++) clay += w.parts.mat[k] === M.ARGILA;
  assert.ok(clay > 20, `argila lançada pela explosão: ${clay}`);
  run(sim, 300);
  assert.equal(gasNow(w) + w.gasLedger.escapou - w.gasLedger.criado, g0, 'gás conservado');
});

test('M4 — faísca química: partículas emissivas que somem sem deixar matéria', () => {
  const { w, sim } = trials(), c = BANCADAS.camara;
  // Gêmea sem o tiro: a bancada muda sozinha com o tempo; a faísca não pode mudar nada além disso.
  const twin = trials();
  shoot(sim, (c.x0 + c.x1) >> 1, c.y0 + 10, 0, 800, CARGA.FAISCA);
  run(sim, 24);
  let sparks = 0;
  for (let k = 0; k < w.parts.n; k++) sparks += w.parts.kind[k] === 2 && w.parts.glow[k] > 0;
  assert.ok(sparks > 20);
  run(sim, 200); // a brasa grudada no teto esfria pela metade da velocidade
  assert.equal(w.parts.n, 0);
  run(twin.sim, 224);
  assert.deepEqual(w.mat, twin.w.mat);
});

test('Cadeia — bolsão de gás que detona estoura os vizinhos; o choque frio só racha; palha seca queima', () => {
  const box = () => {
    const w = new World(1, { width: 160, pageH: 96, pages: 1, aw: 160, ah: 96, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
    for (let y = 0; y < 96; y++) for (let x = 0; x < 160; x++)
      w.mat[w.index(x, y)] = !x || x === 159 || y === 95 ? M.PEDRA : y >= 40 ? M.ARGILA : M.AR;
    return w;
  };
  const pocket = (w, x0, x1) => { for (let y = 60; y <= 68; y++) for (let x = x0; x <= x1; x++) { const i = w.index(x, y); w.mat[i] = M.GAS; w.sol[i] = P.GAS_PRESSURE; } };
  const gasIn = (w, x0, x1) => area(w, x0, x1, 60, 68, i => w.mat[i] === M.GAS);
  // Quente: acende o primeiro bolsão; os outros detonam em sequência, depois dele.
  let w = box(); pocket(w, 20, 30); pocket(w, 50, 60); pocket(w, 80, 90);
  w.ledger.gerada = w.totalWater();
  let sim = new Simulation(w, false);
  sim.step();
  sim.reactions.schedule(w, w.index(25, 64), 1, 2);
  const gone = [0, 0, 0];
  for (let t = 1; t <= 80; t++) {
    sim.step();
    [[20, 30], [50, 60], [80, 90]].forEach(([a, b], n) => { if (!gone[n] && gasIn(w, a, b) === 0) gone[n] = t; });
  }
  assert.ok(gone.every(t => t > 0), `bolsões estourados: ${gone}`);
  // O aceso vai primeiro; os outros, depois (o estouro forte abre o do meio, que pode terminar de queimar por último).
  assert.ok(gone[0] < gone[1] && gone[0] < gone[2], `em sequência: ${gone}`);
  // Parte do gás sai pelas rachaduras e queima já misturada ao ar (escapou → queimadoAr).
  assert.ok(w.gasLedger.queimado + w.gasLedger.escapou > 250 && w.gasLedger.queimadoAr > 0, `o gás queimou: ${JSON.stringify(w.gasLedger)}`);
  // Frio: ar comprimido perto (fora do raio, dentro do alcance) racha o bolsão (descomprime), mas nada queima.
  w = box(); pocket(w, 20, 30);
  w.ledger.gerada = w.totalWater();
  sim = new Simulation(w, false);
  sim.step();
  w.parts.explode(w, 68, 64, P.EXPLO_ENERGY, P.EXPLO_RADIUS);
  run(sim, 40);
  assert.equal(w.gasLedger.queimado, 0, 'choque frio não acende');
  assert.ok(sim.reactions.counts.detonacao >= 1, 'o bolsão rachou');
  // Palha: a seca pega fogo com a faísca; a úmida, não.
  for (const [wet, burns] of [[10, true], [200, false]]) {
    w = box();
    for (let x = 39; x <= 121; x++) w.mat[w.index(x, 40)] = M.PEDRA;   // piso de pedra: a água não drena
    for (let y = 36; y <= 39; y++) for (let x = 40; x <= 120; x++) { const i = w.index(x, y); w.mat[i] = M.ORGANICA; w.wat[i] = wet; }
    w.ledger.gerada = w.totalWater();
    sim = new Simulation(w, false);
    shoot(sim, 80, 10, 0, 1200, CARGA.FAISCA);
    run(sim, 150);
    const left = area(w, 40, 120, 36, 39, i => w.mat[i] === M.ORGANICA);
    assert.ok(burns ? left < 324 - 40 : left === 324, `palha (umidade ${wet}): sobrou ${left}`);
    assert.equal(balance(w), 0, 'a água da palha que queimou evaporou');
  }
});

test('Pressão — gás bombeado num bolsão fechado empurra a areia e racha a argila, sem explosão fria; gás se conserva', () => {
  for (const cap of [M.AREIA, M.ARGILA]) {
    const w = new World(1, { width: 80, pageH: 60, pages: 1, aw: 80, ah: 60, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
    for (let y = 0; y < 60; y++) for (let x = 0; x < 80; x++) w.mat[w.index(x, y)] = !x || x === 79 || y >= 50 ? M.PEDRA : M.AR;
    for (let y = 36; y < 50; y++) for (let x = 25; x < 55; x++) w.mat[w.index(x, y)] = M.PEDRA;
    for (let y = 42; y < 49; y++) for (let x = 30; x < 50; x++) w.mat[w.index(x, y)] = M.GAS;
    for (let y = 36; y < 42; y++) for (let x = 30; x < 50; x++) w.mat[w.index(x, y)] = cap;
    w.ledger.gerada = w.totalWater();
    const sim = new Simulation(w, false);
    let flashes = 0;
    for (let t = 1; t <= 200; t++) {
      if (t % 2 === 0) sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'GAS', x: 40, y: 45, raio: 3 });
      sim.step();
      flashes = Math.max(flashes, w.parts.flashes.length);
    }
    const c = sim.reactions.counts;
    if (cap === M.AREIA) assert.ok((c.empurrao || 0) > 20, `areia empurrada: ${c.empurrao}`);
    else assert.ok((c.racha || 0) >= 1, `argila rachada: ${c.racha}`);
    assert.equal(flashes, 0, 'sem explosão fria: a pressão que sobe devagar sai em jato');
  }
  // Gás solto numa caverna fechada não some com o tempo.
  const w = new World(1, { width: 64, pageH: 48, pages: 1, aw: 64, ah: 48, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) w.mat[w.index(x, y)] = !x || x === 63 || y <= 4 || y >= 43 ? M.PEDRA : M.AR;
  for (let y = 30; y < 42; y++) for (let x = 20; x < 40; x++) w.mat[w.index(x, y)] = M.GAS;
  w.ledger.gerada = w.totalWater();
  const sim = new Simulation(w, false);
  run(sim, 60);
  const air = sim.fluids.air, total = () => air.d.reduce((a, b) => a + b, 0);
  const t0 = total();
  run(sim, 600);
  assert.ok(t0 > 0 && total() >= t0 * 0.95, `gás no ar: ${t0} → ${total()}`);
});
