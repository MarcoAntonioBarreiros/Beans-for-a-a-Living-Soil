import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, COLEMBOLO as K, ESPIRRO as ES, ESPOROS as EP } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { COLOFORO, PLASTRAO, C_AGUA, C_ACIDO, C_VIDA, C_METANO } from '../src/sim/colembolo.js';
import { ESPECIE } from '../src/sim/recife.js';
import { CARGA } from '../src/sim/particles.js';
import { FX } from '../src/sim/desenho.js';

// Os três tiros do colêmbolo (Marco, 12/12/2026): a matéria não muda, o espetáculo sim. As partículas
// só de desenho (desenho.js) andam pelo mundo de verdade mas nunca o escrevem: a mesma sequência de
// tiros com o desenho ligado e desligado deixa o mundo idêntico (materiais, água e solutos) e o livro
// em zero.

function tanque(W = 224, H = 128) {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    w.mat[w.index(x, y)] = !x || x === W - 1 || y === H - 1 || y === 0 ? M.PEDRA : M.AR;
  return w;
}
const put = (w, x, y, m) => { const i = w.index(x, y); w.mat[i] = m; w.wat[i] = m === M.AGUA ? P.W_AGUA : m === M.AGREGADO ? 60 : 0; w.touch(x, y); };
const fill = (w, x0, y0, x1, y1, m) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(w, x, y, m); };
// Chão de agregado, teto baixo de pedra, parede de calcário à direita, poça à esquerda.
function bancada() {
  const w = tanque();
  fill(w, 1, 96, 222, 126, M.AGREGADO);
  fill(w, 1, 1, 222, 30, M.PEDRA);
  fill(w, 180, 31, 200, 95, M.CALCARIO);
  fill(w, 16, 70, 60, 95, M.AGUA);
  fill(w, 10, 64, 15, 95, M.AGREGADO); fill(w, 61, 64, 66, 95, M.AGREGADO);
  return w;
}
const col = (sim, q, tipo, extra = {}) => sim.actions.enqueue({ tique: q, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const lancar = (sim, q, x, y, vx, vy, carga) => sim.actions.enqueue({ tique: q, ferramenta: 'LANCAR', x, y, raio: 0, vx, vy, carga });

// A sequência: água (jato), ácido (cápsula no calcário), gás (bolha), Trichoderma (balde) e um
// tiro de ar do lançador (explosão). Devolve o mundo depois de N tiques e o pico do desenho.
function rodar(desenho) {
  const w = bancada();
  w.ledger.gerada = w.totalWater();
  const sim = new Simulation(w, false);
  if (!desenho) w.desenho.ligado = false;
  const c = sim.colocarColembolo({ x: 120, y: 90 });
  sim.step();
  col(sim, 2, 'KIT', { orgao: COLOFORO, carga: C_AGUA });
  for (const q of [4, 14, 24]) col(sim, q, 'DISPARO', { orgao: COLOFORO, vx: K.JATO_V, vy: -900 });
  for (let t = 0; t < 60; t++) {
    if (w.tick === 40) { // ácido forte no colóforo, como o kit do teste da fase da água
      c.coloforo.carga = C_ACIDO; c.coloforo.agua = K.DOSE * K.DOSES * P.W_AGUA; c.coloforo.forca = P.ACID_DOSE;
      w.ledger.coloforo += c.coloforo.agua; w.ledger.adicionada += c.coloforo.agua;
    }
    sim.step();
  }
  for (const q of [62, 66, 70]) col(sim, q, 'DISPARO', { orgao: COLOFORO, vx: 4096, vy: -300 });
  col(sim, 100, 'KIT', { orgao: PLASTRAO, carga: C_METANO });
  col(sim, 104, 'DISPARO', { orgao: PLASTRAO, vx: -2304, vy: -600 });
  col(sim, 120, 'KIT', { orgao: COLOFORO, carga: C_VIDA, especie: ESPECIE.TRICHODERMA });
  for (const q of [124, 134]) col(sim, q, 'DISPARO', { orgao: COLOFORO, vx: 300, vy: -1792 });
  lancar(sim, 150, 90, 60, 0, 3000, CARGA.AR);
  let pico = 0;
  for (let t = 0; t < 400; t++) { sim.step(); pico = Math.max(pico, w.desenho.n); }
  return { w, pico, peak: w.desenho.peak };
}

test('desenho do lançador — ligado ou desligado, o mundo fica idêntico e o livro fecha', () => {
  const a = rodar(true), b = rodar(false);
  assert.ok(a.peak > ES.GOTAS_BALDE, `o desenho apareceu (pico ${a.peak})`);
  assert.equal(b.peak, 0, 'desligado, nada de desenho');
  for (const k of ['mat', 'wat', 'sol', 'solk', 'anchor']) {
    const x = a.w[k], y = b.w[k];
    let dif = -1;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { dif = i; break; }
    assert.equal(dif, -1, `${k} difere na célula ${dif}`);
  }
  assert.equal(a.w.parts.n, b.w.parts.n, 'as partículas de verdade são as mesmas');
  assert.equal(a.w.parts.serial, b.w.parts.serial, 'o desenho não gasta número de série');
  assert.equal(balance(a.w), 0, 'livro da água (ligado)');
  assert.equal(balance(b.w), 0, 'livro da água (desligado)');
  assert.deepEqual(a.w.gasLedger, b.w.gasLedger, 'livro do gás');
});

// Canal vertical de 16 células de largura (x 24..39), teto de pedra em y 19, paredes: calcário à
// esquerda, pedra à direita. Devolve o mundo e a simulação.
function canal() {
  const W = 64, H = 112;
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = w.index(x, y), dentro = x >= 24 && x <= 39 && y >= 20 && y < H - 4;
    w.mat[i] = dentro ? M.AR : x < 24 && y >= 20 && y < H - 4 ? M.CALCARIO : M.PEDRA; w.anchor[i] = dentro ? 0 : 1;
  }
  w.ledger.gerada = w.totalWater();
  return { w, sim: new Simulation(w, false) };
}
// Onde o desenho bateu (parede esquerda, direita, teto) e quantas bolhas fez.
function onde(w, sim, n) {
  const d = w.desenho; let bolhas = 0;
  for (let t = 0; t < n; t++) { sim.step(); for (let k = 0; k < d.n; k++) bolhas += d.tipo[k] === FX.BOLHA; }
  return { ...d.tocou, bolhas };
}

test('desenho — num canal de 16, o espirro de água toca as duas paredes e o teto', () => {
  for (const carga of [CARGA.AGUA]) {
    const { w, sim } = canal();
    w.ledger.adicionada += 4 * P.W_AGUA;
    w.parts.lancarDose(w, 31, 100, 200, -3600, carga, 4 * P.W_AGUA, carga === CARGA.ACIDO ? P.ACID_DOSE : 0);
    const v = onde(w, sim, 60);
    for (const lado of ['esq', 'dir', 'teto']) assert.ok(v[lado] > 0, `${carga === CARGA.ACIDO ? 'ácido' : 'água'}: nada grudou em ${lado} (${JSON.stringify(v)})`);
    assert.equal(balance(w), 0, 'livro da água');
  }
});

// Marco, 12/12/2026: o ácido bate e volta na direção contrária de onde bateu, não abre para todo lado.
test('desenho — o ácido que bate na parede volta para o lado de onde veio (num canal, gruda na parede da frente)', () => {
  for (const [vx, nx] of [[3600, -1], [-3600, 1]]) {
    const { w, sim } = canal();
    w.desenho.balde(w, nx < 0 ? 39 : 24, 60, vx, -400, true, false, FX.ACIDO);
    const d = w.desenho; let volta = 0, entra = 0;
    for (let k = 0; k < d.n; k++) if (d.tipo[k] === FX.ACIDO) { if (Math.sign(d.vx[k]) === nx) volta++; else entra++; }
    assert.ok(volta >= ES.ACIDO_N * 0.95 && entra <= ES.ACIDO_N * 0.05, `volta ${volta}, entra ${entra}`);
    const v = onde(w, sim, 60);
    const frente = nx < 0 ? 'esq' : 'dir', atras = nx < 0 ? 'dir' : 'esq';
    assert.ok(v[frente] > v[atras] * 10, `não voltou (${JSON.stringify(v)})`);
  }
});

test('desenho — a gota de ácido de desenho que bate no calcário efervesce (bolhas) e não gasta o calcário', () => {
  const { w, sim } = canal();
  let ca0 = 0; for (let i = 0; i < w.mat.length; i++) ca0 += w.mat[i] === M.CALCARIO;
  // Só o desenho: um balde de ácido batendo no teto do meio do canal, sem dose de verdade; as gotas
  // que vão para a esquerda batem no calcário.
  w.desenho.balde(w, 31, 60, 0, -3000, false, true, FX.ACIDO);
  const v = onde(w, sim, 40);
  assert.ok(v.bolhas > 0, 'sem bolhas');
  let ca = 0; for (let i = 0; i < w.mat.length; i++) ca += w.mat[i] === M.CALCARIO;
  assert.equal(ca, ca0, 'o desenho gastou calcário');
});

test('desenho — a explosão de esporos pinta chão, paredes e teto até ~30 células e some em ~10 s', () => {
  const { w, sim } = canal();
  w.desenho.esporos(w, 31, 50, [120, 200, 90]);
  const v = onde(w, sim, 60);
  for (const lado of ['esq', 'dir', 'teto']) assert.ok(v[lado] > 0, `a tinta não chegou em ${lado} (${JSON.stringify(v)})`);
  const d = w.desenho;
  let longe = 0; for (let k = 0; k < d.n; k++) if (d.tipo[k] === FX.TINTA && d.stick[k] && Math.abs((d.y[k] >> 8) - 50) >= 20) longe++;
  assert.ok(longe > 0, 'a tinta não passou de 20 células');
  for (let t = 0; t < EP.TINTA_VIDA + 60; t++) sim.step();
  let tinta = 0; for (let k = 0; k < d.n; k++) tinta += d.tipo[k] === FX.TINTA;
  assert.equal(tinta, 0, 'a tinta não sumiu');
});
