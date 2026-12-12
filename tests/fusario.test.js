import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, FASE_AGUA as A } from '../src/sim/params.js';
import { gerarFaseAgua, faseAguaOptions } from '../src/sim/fase-agua.js';
import { COLOFORO, C_VIDA } from '../src/sim/colembolo.js';
import { ESPECIE as E } from '../src/sim/recife.js';
import { balance } from '../src/sim/water.js';

// Lote 26 na fase da água: o Fusarium sai da câmara-mãe e cresce pela galeria até a lateral, com o
// relógio da fase (decisão do Marco de 11/12/2026; docs/decisoes.md).
const F1 = gerarFaseAgua(1);
const mundo = (f = F1) => { const w = new World(f.semente, faseAguaOptions(f)); w.ledger.gerada = w.totalWater(); const sim = new Simulation(w, false); if (sim.fusario) sim.fusario.fase = f; return { w, sim }; };
const regiao = (sim, x, y) => { const w = sim.world; w.resize(640, 576); w.fx = x; w.fy = y; sim.step(); };
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const ponta = f => { const e = f.lateral.eixo, n = e.length >> 1; return [e[2 * n - 2], e[2 * n - 1]]; };
// O Fusarium encosta na ponta da lateral (onde os J2 se fixam e ferem): alguma célula dela a até 30 da
// ponta com Fusarium a até 2 (a regra da podridão). Em algumas sementes a galeria passa rente ao corpo
// da lateral, longe da ponta; ali não há ferida.
const encosta = sim => { const [px, py] = ponta(sim.fusario.fase), W = sim.world.width; return sim.raizes.ramos[sim.fusario.d.lateral].celulas.some(i => Math.hypot(i % W - px, (i / W | 0) - py) <= 30 && sim.raizes.fusarioPerto(sim.world, i)); };
// Só o relógio do Fusarium (o crescimento segue o tique da fase; o resto do mundo não entra aqui).
const relogio = (sim, t) => { sim.world.tick = t; sim.fusario.run(sim.world, true); };

test('Fusarium da fase da água — sem ninguém mexer, chega à lateral em 8 min ± 10% (sementes 1 e 3)', () => {
  for (const f of [F1, gerarFaseAgua(3)]) {
    const { sim } = mundo(f);
    assert.ok(sim.fusario, `semente ${f.semente}: sem Fusarium`);
    regiao(sim, ...ponta(f));
    // Cresce desde o começo, longe do colêmbolo: em 30 s já há cordão fora da câmara.
    for (let t = 0; t < 900; t++) sim.step();
    assert.ok(sim.fusario.meu.size > 200, `semente ${f.semente}: ${sim.fusario.meu.size} células em 30 s`);
    const alvo = A.FUSARIO_CHEGADA * 60 * P.TICK_HZ;
    let chegada = -1;
    for (let t = sim.world.tick; t <= alvo * 1.2 && chegada < 0; t += A.FUSARIO_PASSO) { relogio(sim, t); if (encosta(sim)) chegada = t; }
    assert.ok(chegada > 0, `semente ${f.semente}: não chegou`);
    assert.ok(Math.abs(chegada - alvo) <= alvo * 0.1, `semente ${f.semente}: chegou em ${(chegada / 60 / P.TICK_HZ).toFixed(2)} min`);
  }
});

test('Fusarium da fase da água — ferida do J2 antes da chegada não apodrece até ele chegar', () => {
  const { w, sim } = mundo(), fu = sim.fusario, lat = sim.raizes.ramos[fu.d.lateral];
  regiao(sim, ...ponta(F1));
  // Relógio do Fusarium adiantado: a ponta pisa na língua uns 900 tiques daqui (a hora certa da chegada
  // é o teste acima).
  const chega = Math.ceil((fu.d.h.chegada - fu.d.S0) * fu.d.f);
  fu.desloc = chega - w.tick - 900;
  // A ferida: a célula da lateral mais perto da língua (onde os J2 se fixam).
  const W = w.width;
  let ferida = -1, dm = 1e9;
  for (const i of lat.celulas) for (const j of F1.lingua.celulas) { const d = Math.hypot(i % W - j % W, (i / W | 0) - (j / W | 0)); if (d < dm) { dm = d; ferida = i; } }
  sim.raizes.feridas.add(ferida);
  for (let t = 0; t < 450; t++) sim.step();
  assert.ok(!encosta(sim), 'o Fusarium já encosta antes da hora');
  assert.ok(!lat.podre, 'apodreceu antes de o Fusarium chegar');
  let t0 = -1;
  for (let t = 0; t < 1500 && t0 < 0; t++) { sim.step(); if (lat.podre) t0 = w.tick; }
  assert.ok(t0 > 0, 'não apodreceu depois da chegada');
  assert.ok(encosta(sim));
  assert.equal(balance(w), 0);
});

test('Fusarium da fase da água — Trichoderma no caminho para a frente: o trecho adiante murcha e não cresce mais', () => {
  const { w, sim } = mundo(), fu = sim.fusario, h = fu.d.h, W = w.width;
  // A frente no meio do caminho: o relógio vai até a idade do meio.
  const meio = fu.d.S0 + ((h.chegada - fu.d.S0) >> 1);
  fu.desloc = Math.ceil((meio - fu.d.S0) * fu.d.f) - w.tick;
  // O depósito: um cordão do caminho com muito por crescer adiante dele e ar livre em cima.
  const tam = new Int32Array(h.celulas.length).fill(1);
  for (let k = h.celulas.length - 1; k >= 0; k--) { const c = h.celulas[k]; if (c.pai >= 0 && c.pai !== k) tam[c.pai] += tam[k]; }
  let alvo = null;
  for (const c of h.celulas) {
    if (c.agua || c.lingua || c.t > meio - 150 || c.t < meio - 400 || (alvo && tam[c.k] <= tam[alvo.k])) continue;
    let livre = true;
    for (let dy = -14; dy <= -3 && livre; dy++) for (let dx = -4; dx <= 4 && livre; dx++) livre = w.mat[(c.y + dy) * W + c.x + dx] === M.AR;
    if (livre) alvo = c;
  }
  assert.ok(alvo, 'nenhum cordão com ar em cima');
  regiao(sim, alvo.x, alvo.y);
  fu.run(w, true);
  const cel = alvo.y * W + alvo.x;
  assert.equal(w.solk[cel], E.FUSARIUM, 'o cordão do depósito não está no mundo');
  const col = sim.colocarColembolo({ x: alvo.x, y: alvo.y - 10 });
  acao(sim, 'KIT', { orgao: COLOFORO, carga: C_VIDA, especie: E.TRICHODERMA }); sim.step();
  for (let t = 1; t <= 900; t++) { if (t % 15 === 1 && t < 100) acao(sim, 'DISPARO', { orgao: COLOFORO, vx: Math.sign(alvo.x - col.cx) * 200, vy: 2600 }); sim.step(); }
  const murchos = [], fora = [];
  for (const c of h.celulas) { if (fu.estado[c.k] === 1) murchos.push(c); else if (fu.estado[c.k] === 2) fora.push(c); }
  assert.ok(murchos.length >= 20, `murcharam ${murchos.length}`);
  assert.ok(fora.length > 0, 'nada deixou de crescer');
  // O murcho fica no mundo como o Lote 26 o desenha (MURCHO); adiante do corte nada nasce, nem depois da hora da chegada.
  let noMundo = 0;
  for (const c of murchos) if (w.mat[c.y * W + c.x] === M.VIDA && w.solk[c.y * W + c.x] === E.MURCHO) noMundo++;
  assert.ok(noMundo >= murchos.length / 2, `${noMundo} de ${murchos.length} murchos no mundo`);
  relogio(sim, w.tick + Math.ceil((h.chegada - meio) * fu.d.f) + 600);
  for (const c of fora) {
    const i = c.y * W + c.x;
    assert.ok(!(w.mat[i] === M.VIDA && w.solk[i] === E.FUSARIUM && fu.meu.get(i)?.k === c.k), `cresceu adiante do corte em (${c.x}, ${c.y})`);
  }
});
