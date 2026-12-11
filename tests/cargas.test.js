import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, SOL, COLEMBOLO as K, CARGAS as CG } from '../src/sim/params.js';
import { COLOFORO, PLASTRAO, C_VIDA, C_METANO, C_FOSFINA, C_CO2, VAZIO } from '../src/sim/colembolo.js';
import { ESPECIE } from '../src/sim/recife.js';
import { MADURO, ATIVO, INATIVO, MORTO } from '../src/sim/cargas.js';

// J2, Parte B — as cargas do colêmbolo: o colóforo leva colônia (aspira, atira, esfrega, mina) e o
// plastrão leva gás (metano, fosfina, CO₂). A matéria se conserva (a colônia que sai da grade volta a
// ela; o gás que entra no plastrão sai em nuvem ou queima), e cada colônia depositada faz a sua coisa.

function tanque(W = 192, H = 96) {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    w.mat[w.index(x, y)] = !x || x === W - 1 || y === H - 1 ? M.PEDRA : M.AR;
  return w;
}
const put = (w, x, y, m, o = {}) => {
  const i = w.index(x, y);
  w.mat[i] = m; w.wat[i] = m === M.AGUA ? P.W_AGUA : 0; w.anchor[i] = m === M.AGUA || m === M.AR || m === M.GAS ? 0 : 1;
  w.sol[i] = o.sol ?? 0; w.solk[i] = o.solk ?? 0; w.touch(x, y);
};
const fill = (w, x0, y0, x1, y1, m, o) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(w, x, y, m, o); };
const iniciar = (w, x, y) => { w.ledger.gerada = w.totalWater(); const sim = new Simulation(w, false); sim.colocarColembolo({ x, y }); return sim; };
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const roda = (sim, n, cada) => { for (let t = 0; t < n; t++) { sim.step(); cada?.(); } };
const conta = (w, f) => { let n = 0; for (let i = 0; i < w.mat.length; i++) n += f(i) | 0; return n; };
// Células de colônia: na grade, nas partículas e no colóforo.
const vida = (sim, e) => {
  const w = sim.world, p = w.parts, c = sim.colembolo.coloforo;
  let n = conta(w, i => w.mat[i] === M.VIDA && w.solk[i] === e);
  for (let k = 0; k < p.n; k++) n += p.mat[k] === M.VIDA && p.solk[k] === e;
  return n + (c.carga === C_VIDA && c.especie === e ? c.celulas : 0);
};
// Chão de agregado; colônia (da espécie e) encostada à direita do colêmbolo.
function arena(e, op = {}) {
  const w = tanque();
  fill(w, 1, 80, 190, 94, M.AGREGADO);
  fill(w, 36, 76, 41, 79, M.VIDA, { solk: e, sol: 3 });
  // Poça num copo de pedra (no chão de agregado ela drenaria).
  if (op.poca) { fill(w, 78, 72, 79, 81, M.PEDRA); fill(w, 120, 72, 121, 81, M.PEDRA); fill(w, 80, 80, 119, 81, M.PEDRA); fill(w, 80, 74, 119, 79, M.AGUA); }
  const sim = iniciar(w, 30, 75);
  return { w, sim, c: sim.colembolo };
}

test('J2 B — o colóforo aspira a colônia (uma espécie), atira e ela assenta e vira colônia; a matéria se conserva', () => {
  const { w, sim, c } = arena(ESPECIE.SOLUBILIZADORA, { poca: true });
  const n0 = vida(sim, ESPECIE.SOLUBILIZADORA);
  acao(sim, 'ENTRADA', { aspira: true });
  roda(sim, 40, () => assert.equal(vida(sim, ESPECIE.SOLUBILIZADORA), n0, `t${w.tick}: conserva ao aspirar`));
  acao(sim, 'ENTRADA', { aspira: false }); sim.step();
  assert.equal(c.coloforo.carga, C_VIDA);
  assert.equal(c.coloforo.especie, ESPECIE.SOLUBILIZADORA);
  assert.ok(c.coloforo.celulas >= K.DOSE_CEL, `carregou ${c.coloforo.celulas}`);
  assert.equal(c.doses(COLOFORO), Math.ceil(c.coloforo.celulas / K.DOSE_CEL));
  const antes = c.coloforo.celulas;
  // Atira na poça (para a direita e um pouco para cima).
  acao(sim, 'DISPARO', { orgao: COLOFORO, vx: K.VIDA_V, vy: -K.VIDA_V >> 2 });
  // Conserva no voo e no pó grudado; depois de CG.BROTA o pó vira a forma da espécie (Lote 27), que
  // é maior que a dose (decisão de 11/12/2026: a dose vira forma).
  const jato = () => w.cargas.colonias.find(o => o.tipo === 'jato');
  roda(sim, 60, () => { if (!jato()?.formas.length) assert.equal(vida(sim, ESPECIE.SOLUBILIZADORA), n0, `t${w.tick}: conserva no voo`); });
  assert.equal(c.coloforo.celulas, antes - K.DOSE_CEL);
  roda(sim, CG.BROTA + CG.CRESCE);
  const col = jato();
  assert.ok(col && col.celulas.length > 0, `colônia nova: ${col?.celulas.length}`);
  let k = 0; for (let q = 0; q < w.parts.n; q++) k += w.parts.mat[q] === M.VIDA;
  assert.equal(k, 0, 'tudo pousou');
});

test('J2 B — solubilizadora depositada solta ácido na água encostada; sem água, nada', () => {
  for (const poca of [true, false]) {
    const { w, sim, c } = arena(ESPECIE.SOLUBILIZADORA, { poca });
    acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 30);
    acao(sim, 'ENTRADA', { aspira: false });
    acao(sim, 'DISPARO', { orgao: COLOFORO, vx: K.VIDA_V, vy: -K.VIDA_V >> 1 });
    roda(sim, 400);
    const acido = conta(w, i => w.mat[i] === M.AGUA && w.solk[i] === SOL.ACIDO ? w.sol[i] : 0);
    if (poca) assert.ok(w.cargas.contas.acido > 0 && acido > 0, `ácido na poça: ${w.cargas.contas.acido}`);
    else assert.equal(w.cargas.contas.acido, 0, 'sem água, sem ácido');
    assert.ok(c.coloforo.celulas < K.DOSE_CEL * K.DOSES);
  }
});

test('J2 B — esfregar põe a carga célula a célula na superfície encostada; a gota-mina espera para agir', () => {
  const { w, sim, c } = arena(ESPECIE.BACILLUS);
  acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 30);
  acao(sim, 'ENTRADA', { aspira: false }); sim.step();
  const n = c.coloforo.celulas;
  acao(sim, 'ENTRADA', { esfrega: true }); roda(sim, K.ESFREGA * 4 + 2);
  acao(sim, 'ENTRADA', { esfrega: false }); sim.step();
  const esf = w.cargas.colonias.find(o => o.tipo === 'esfrega');
  assert.ok(esf && esf.celulas.length >= 3 && esf.celulas.length <= 5, `esfregou ${esf?.celulas.length}`);
  for (const i of esf.celulas) assert.equal(w.anchor[i], 1, 'presa na superfície');
  assert.equal(c.coloforo.celulas, n - esf.celulas.length);
  acao(sim, 'MINA'); roda(sim, 2);
  const mina = w.cargas.colonias.find(o => o.tipo === 'mina');
  assert.ok(mina && mina.celulas.length > 0 && mina.t0 > w.tick + CG.MINA - 10, 'a mina espera');
});

test('J2 B — Trichoderma depositado consome o Fusarium encostado (e o Fusarium perto para de crescer)', () => {
  const w = tanque();
  fill(w, 1, 80, 190, 94, M.AGREGADO);
  fill(w, 36, 76, 41, 79, M.VIDA, { solk: ESPECIE.TRICHODERMA, sol: 2 });
  fill(w, 70, 77, 90, 79, M.VIDA, { solk: ESPECIE.FUSARIUM, sol: 5 });
  const sim = iniciar(w, 30, 75), c = sim.colembolo;
  const fus0 = conta(w, i => w.mat[i] === M.VIDA && w.solk[i] === ESPECIE.FUSARIUM);
  acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 30);
  acao(sim, 'ENTRADA', { aspira: false });
  acao(sim, 'DISPARO', { orgao: COLOFORO, vx: K.VIDA_V, vy: -K.VIDA_V >> 3 });
  roda(sim, 900);
  const fus = conta(w, i => w.mat[i] === M.VIDA && w.solk[i] === ESPECIE.FUSARIUM);
  assert.ok(w.cargas.contas.consumidas > 10 && fus < fus0 - 10, `consumiu ${w.cargas.contas.consumidas}, Fusarium ${fus0} → ${fus}`);
});

test('J2 B — plastrão: guarda o gás do bolsão no lugar do ar; a fosfina estoura em faíscas, o metano e o CO₂ saem em nuvem', () => {
  for (const [solk, carga] of [[0, C_METANO], [SOL.FOSFINA, C_FOSFINA], [SOL.CO2, C_CO2]]) {
    const w = tanque();
    fill(w, 1, 80, 190, 94, M.AGREGADO);
    fill(w, 24, 72, 36, 79, M.GAS, { solk });
    const sim = iniciar(w, 30, 75), c = sim.colembolo;
    const gas0 = conta(w, i => w.mat[i] === M.GAS);
    acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 20);
    acao(sim, 'ENTRADA', { aspira: false }); sim.step();
    assert.equal(c.plastrao.carga, carga, `carga ${c.plastrao.carga} para o gás ${solk}`);
    assert.equal(c.plastrao.ar, 0, 'o gás tomou o lugar do ar');
    const g = c.plastrao.gas;
    assert.ok(g > 0 && g <= K.GAS_DOSE * K.GAS_DOSES);
    assert.equal(w.gasLedger.plastrao, g, 'livro do gás');
    const fora = gas0 - conta(w, i => w.mat[i] === M.GAS);
    assert.ok(fora >= g, `saiu do bolsão ${fora}, no plastrão ${g}`);
    const q0 = w.gasLedger.queimado, e0 = w.gasLedger.escapou;
    acao(sim, 'DISPARO', { orgao: PLASTRAO, vx: K.GAS_V, vy: -K.GAS_V });
    roda(sim, 60);
    assert.equal(c.plastrao.gas, g - Math.min(g, K.GAS_DOSE));
    if (carga === C_FOSFINA) assert.ok(w.gasLedger.queimado - q0 === Math.min(g, K.GAS_DOSE), 'a fosfina queimou na boca');
    else assert.ok(w.gasLedger.escapou - e0 >= Math.min(g, K.GAS_DOSE), 'nuvem no ar');
    acao(sim, 'ESVAZIA', { orgao: PLASTRAO }); sim.step();
    assert.ok(c.plastrao.carga < C_METANO && !c.plastrao.gas, 'esvaziou (e volta a encher de ar)'); assert.equal(w.gasLedger.plastrao, 0);
  }
});

// Raiz viva deitada no chão (y 116..119), a ponta na direita (x 200).
function raizDeitada(w) {
  const celulas = [], eixo = [];
  for (let x = 40; x <= 200; x++) { eixo.push(x, 117); for (let y = 116; y <= 119; y++) { put(w, x, y, M.RAIZ); celulas.push(w.index(x, y)); } }
  return [{ id: 0, ordem: 0, pai: -1, base: 0, raio: 2, eixo, celulas, filhos: [] }];
}
test('J2 B — rizóbio na zona jovem da raiz viva forma nódulo; o ácido forte perto inativa e mata', () => {
  const w = tanque(256, 160);
  fill(w, 1, 120, 254, 158, M.AGREGADO);
  const raizes = raizDeitada(w);
  fill(w, 162, 112, 166, 115, M.VIDA, { solk: ESPECIE.RIZOBIO, sol: 4 });
  const sim = new Simulation(w, false);
  sim.bancada({ raizes, colembolo: { x: 156, y: 111 } });
  roda(sim, CG.PERIODO * 3);
  assert.equal(w.cargas.nodulos.length, 0, 'a colônia do arsenal (munição) não nodula sozinha');
  const c = sim.colembolo;
  acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 20);
  acao(sim, 'ENTRADA', { aspira: false, esfrega: true }); roda(sim, K.ESFREGA * 6);
  acao(sim, 'ENTRADA', {}); roda(sim, CG.PERIODO * 2);
  assert.equal(w.cargas.nodulos.length, 1, 'nodulou');
  const n = w.cargas.nodulos[0];
  roda(sim, CG.NODULO_T[2] + CG.PERIODO * 2);
  assert.equal(n.estagio, MADURO); assert.equal(n.estado, ATIVO);
  // Ácido forte perto (num copo de pedra no chão, logo abaixo da raiz): inativo; demorando, morto.
  fill(w, n.x - 4, 120, n.x + 4, 126, M.PEDRA); fill(w, n.x - 2, 120, n.x + 2, 124, M.AGUA, { solk: SOL.ACIDO, sol: 200 });
  roda(sim, CG.PERIODO * 2);
  assert.equal(n.estado, INATIVO);
  roda(sim, CG.PERIODO * (CG.ACIDO_MATA + 2));
  assert.equal(n.estado, MORTO);
});

test('J2 B — sem raiz viva, o rizóbio não nodula', () => {
  const w = tanque(256, 160);
  fill(w, 1, 120, 254, 158, M.AGREGADO);
  fill(w, 162, 116, 166, 119, M.VIDA, { solk: ESPECIE.RIZOBIO, sol: 4 });
  const sim = iniciar(w, 156, 115);
  acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 20);
  acao(sim, 'ENTRADA', { aspira: false, esfrega: true }); roda(sim, K.ESFREGA * 6);
  roda(sim, 300);
  assert.equal(w.cargas.nodulos.length, 0);
});

test('J2 B — Fusarium na ferida apodrece o ramo e ele morre', () => {
  const w = tanque(256, 160);
  fill(w, 1, 120, 254, 158, M.AGREGADO);
  const celulas = [], eixo = [];
  for (let x = 40; x <= 200; x++) { eixo.push(x, 122); for (let y = 121; y <= 124; y++) { put(w, x, y, M.RAIZ); celulas.push(w.index(x, y)); } }
  const ferida = w.index(120, 121);
  fill(w, 118, 118, 122, 120, M.VIDA, { solk: ESPECIE.FUSARIUM, sol: 5 });
  const sim = new Simulation(w, false);
  sim.bancada({ raizes: [{ id: 0, ordem: 0, pai: -1, base: 0, raio: 2, eixo, celulas, filhos: [] }], feridas: [ferida] });
  roda(sim, 30);
  assert.ok(sim.raizes.ramos[0].podre, 'infectou');
  roda(sim, 600);
  assert.notEqual(sim.raizes.ramos[0].estado, 0, 'o ramo morreu');
  assert.equal(sim.raizes.podres, 1);
});

test('J2 B — ácido forte desbota a colônia (a solubilizadora resiste); a chama queima a colônia', () => {
  const w = tanque();
  fill(w, 1, 80, 190, 94, M.AGREGADO);
  fill(w, 40, 74, 49, 79, M.VIDA, { solk: ESPECIE.PSEUDOMONAS, sol: 3 });
  fill(w, 60, 74, 69, 79, M.VIDA, { solk: ESPECIE.SOLUBILIZADORA, sol: 3 });
  fill(w, 38, 70, 71, 73, M.AGUA, { solk: SOL.ACIDO, sol: 200 });
  fill(w, 37, 70, 37, 79, M.PEDRA); fill(w, 72, 70, 72, 79, M.PEDRA); fill(w, 50, 70, 59, 79, M.PEDRA);
  const sim = new Simulation(w, false);
  const n = e => conta(w, i => w.mat[i] === M.VIDA && w.solk[i] === e);
  const ps0 = n(ESPECIE.PSEUDOMONAS), so0 = n(ESPECIE.SOLUBILIZADORA);
  roda(sim, 300);
  assert.ok(n(ESPECIE.PSEUDOMONAS) < ps0 - 5, `Pseudomonas desbotou: ${n(ESPECIE.PSEUDOMONAS)} de ${ps0}`);
  assert.equal(n(ESPECIE.SOLUBILIZADORA), so0, 'a solubilizadora resiste');
  assert.ok(sim.reactions.counts.desbota > 0);
});

test('J2 B — a chama encostada queima a colônia (vira matéria orgânica em brasa) e os esporos sobem', () => {
  const w = tanque();
  fill(w, 1, 80, 190, 94, M.AGREGADO);
  fill(w, 40, 76, 59, 79, M.VIDA, { solk: ESPECIE.TRICHODERMA, sol: 3 });
  const sim = new Simulation(w, false);
  const n0 = conta(w, i => w.mat[i] === M.VIDA);
  for (let k = 0; k < 60; k++) { for (let x = 40; x <= 59; x++) w.fire.put(w, w.index(x, 75), 255, 1); sim.step(); }
  assert.ok((sim.reactions.counts.vidaQueimada ?? 0) > 5, `queimou ${sim.reactions.counts.vidaQueimada}`);
  assert.ok(conta(w, i => w.mat[i] === M.VIDA) < n0);
});

test('J2 B — determinismo com cargas: mesmas entradas, mesmo resultado', () => {
  const hash = () => {
    const { w, sim } = arena(ESPECIE.PSEUDOMONAS, { poca: true });
    acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 30);
    acao(sim, 'ENTRADA', { aspira: false });
    acao(sim, 'DISPARO', { orgao: COLOFORO, vx: K.VIDA_V, vy: -K.VIDA_V >> 2 });
    roda(sim, 300);
    const h = createHash('sha256');
    for (const l of [w.mat, w.sol, w.solk]) h.update(l);
    return h.digest('hex') + JSON.stringify(w.cargas.contas);
  };
  assert.equal(hash(), hash());
});
