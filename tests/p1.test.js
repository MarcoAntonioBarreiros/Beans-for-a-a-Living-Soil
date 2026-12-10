import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { experimento, EXPERIMENTOS } from '../src/sim/bancada-p1.js';
import { MORTO as COL_MORTO } from '../src/sim/colembolo.js';

// P1 (docs/raiz-p1.md): a raiz na fase. A planta se desenvolve desde a semeadura (a semente a 1 cm; o
// hipocótilo sobe em gancho, leva a semente pelo solo e rompe a superfície no V1; o colo engrossa com os
// dias); a raiz nunca entra no mineral duro; o
// colêmbolo nunca fica dentro dela; os livros da água e do N fecham; tudo é reproduzível; e a bancada
// (?cena=p1) faz o que o texto de cada experimento promete.

const fase = gerarFase(3);
const DURO = new Set([M.PEDRA, M.QUARTZO, M.CALCARIO]);
const abrir = (dia, op = {}) => { const w = new World(fase.semente, faseOptions(fase, { dia, ...op })); return { w, sim: new Simulation(w, false) }; };
const hash = (w, sim) => {
  const h = createHash('sha256');
  for (const l of [w.mat, w.wat, w.cr, w.cg, w.cb]) h.update(l);
  h.update(JSON.stringify(sim.raizes.ramos.map(r => [r.L, r.estado, r.sIni ?? 0])));
  return h.digest('hex');
};

test('P1 — a planta se desenvolve: semente a 1 cm, radícula, gancho que leva a semente e rompe a superfície no V1, colo que engrossa', () => {
  const linha = [];
  for (const dia of [0, 2, 4.5, 6, 20]) {
    const { w, sim } = abrir(dia), rz = sim.raizes, e = rz.ramos[0], c = e.colo, g = rz.pl.g;
    linha.push({ dia, L: e.L, sIni: e.sIni, k: e.K[c.sTrans - 1] ?? 0, ramos: rz.ramos.length, superficie: c.ySolo - c.topo, c,
      g: g && { ...g }, fora: rz.pl.fora, cel: rz.pl.cel.length, sem: rz.pl.cel.every(i => w.mat[i] === M.RAIZ && !rz.dono[i] && !DURO.has(fase.mat[i])) });
  }
  const [d0, d2, d45, d6, d20] = linha, c = d0.c;
  // Dia 0: só a semente (a radícula ainda não saiu do ponto do colo, nenhum outro ramo), enterrada com o
  // centro a 1 cm (SEMENTE.PROF), ocupando as células dela (nunca o mineral duro).
  assert.equal(d0.L, c.sTrans, 'dia 0: sem radícula');
  assert.equal(d0.ramos, 1, 'dia 0: só o eixo');
  assert.ok(Math.abs(d0.g.ys - c.ySolo - c.semente.PROF) <= 1, `a semente com o centro a ${(d0.g.ys - c.ySolo).toFixed(0)} células da linha do solo`);
  assert.ok(d0.cel > 40000 && d0.sem, `a semente ocupa ${d0.cel} células de raiz (sem dono, fora do mineral duro)`);
  assert.ok(!d0.g.arco, 'dia 0: sem o gancho');
  // O gancho sobe com a semente: no dia 4,5 o arco ainda está no solo; no dia 6 já saiu; no dia 20 a semente
  // passou do alto da janela (a P2 segue com ela).
  assert.ok(d2.g.arco && d2.g.ys < d0.g.ys && d45.g.ys < d2.g.ys, 'a semente sobe');
  assert.ok(d45.g.yA - c.semente.GANCHO - d45.g.m > c.ySolo, 'dia 4,5: o arco ainda no solo');
  assert.ok(d6.fora || d6.g.yA - c.semente.GANCHO < c.ySolo, 'dia 6: o arco fora do solo');
  assert.ok(d20.fora && d20.cel === 0, 'dia 20: a semente saiu da janela');
  // Dia 2: a principal já desce e o hipocótilo ainda não chegou à superfície.
  assert.ok(d2.L > c.sPrinc, `dia 2: a principal desceu (L ${d2.L})`);
  assert.ok(d2.sIni > d2.superficie, `dia 2: o hipocótilo ainda no solo (topo em s ${d2.sIni}, superfície em s ${d2.superficie})`);
  // Dia 6 (V1): o hipocótilo rompeu a superfície.
  assert.ok(d6.sIni <= d6.superficie, `dia 6: o hipocótilo fora do solo (topo em s ${d6.sIni})`);
  // O colo engrossa com os dias e os ramos aumentam.
  assert.ok(d2.k < d6.k && d6.k < d20.k, `grossura do colo: ${d2.k.toFixed(2)}, ${d6.k.toFixed(2)}, ${d20.k.toFixed(2)}`);
  assert.ok(d2.ramos < d6.ramos && d6.ramos < d20.ramos, `ramos: ${d2.ramos}, ${d6.ramos}, ${d20.ramos}`);
});

test('P1 — a raiz nunca entra no mineral duro; livros da água e do N fecham; reproduzível', () => {
  const ref = gerarFase(3);
  const roda = () => {
    const { w, sim } = abrir(3);
    sim.clima.roteiro = false;
    const b0 = balance(w);
    sim.actions.enqueue({ tique: 2, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo: 3 });
    for (let t = 0; t < 900; t++) sim.step();
    assert.equal(balance(w) - b0, 0, 'livro da água');
    assert.equal(sim.alca.nitrogenio(w).saldo, 0, 'livro do N');
    for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.RAIZ) assert.ok(!DURO.has(ref.mat[i]), `raiz no mineral duro em (${i % w.width}, ${Math.floor(i / w.width)})`);
    return hash(w, sim);
  };
  assert.equal(roda(), roda(), 'determinismo');
});

test('P1 — o colêmbolo na frente da ponta que cresce nunca fica dentro da raiz', () => {
  // Dia 1,4: a principal ainda desce dentro da fase (no dia 2 ela já passou do fundo).
  const { w, sim } = abrir(1.4), c = sim.colembolo, e = sim.raizes.ramos[0];
  const n = e.px.length - 1, a = Math.atan2(e.py[n] - e.py[n - 4], e.px[n] - e.px[n - 4]);
  const x = Math.round(e.px[n] + Math.cos(a) * 14), y = Math.round(e.py[n] + Math.sin(a) * 14);
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'FOCO', x, y, raio: 0 });
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'COL', x, y, raio: 0, tipo: 'IR' });
  const L0 = e.L;
  for (let t = 0; t < 900; t++) {
    sim.step();
    if (c.modo === COL_MORTO) continue;
    assert.ok(!c.ocupa(w, c.cx, c.cy), `t${w.tick}: o colêmbolo dentro de sólido em (${c.cx}, ${c.cy})`);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) assert.notEqual(w.mat[w.index(c.cx + dx, c.cy + dy)], M.RAIZ, `t${w.tick}: raiz no colêmbolo`);
  }
  assert.ok(e.L > L0, `a principal cresceu (${L0} → ${e.L})`);
});

// A bancada: monta cada experimento e aperta os botões (a medição só lê).
function bancada(id, botoes, passos) {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  const b0 = balance(w);
  for (let k = 0; k <= passos; k++) {
    const a = botoes.find(([t]) => t === k);
    if (a) for (const acao of b.acoes[a[1]].gerar(w.tick + 1)) sim.actions.enqueue(acao);
    sim.step();
  }
  assert.equal(balance(w) - b0, 0, `${id}: livro da água`);
  assert.ok(b.medir(sim, w).length > 0);
  return { w, sim, b };
}

test('bancada P1 — crescendo, úmido × seco, nódulos, feridas e Fusarium, bebe e absorve', () => {
  assert.equal(EXPERIMENTOS.length, 5);
  {
    const { sim } = bancada('crescendo', [], 450), e = sim.raizes.ramos[0];
    assert.ok(e.L > e.colo.sTrans, 'a radícula saiu');
  }
  {
    const { sim } = bancada('umido-seco', [[5, 0]], 200);
    const secos = sim.raizes.ramos.filter(r => r.seco).length;
    assert.ok(secos >= 5, `${secos} ramos secos`);
    for (let t = 0; t < 120; t++) sim.step();
    sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'P1', x: 218, y: 0, raio: 0, tipo: 'AGUA' });
    for (let t = 0; t < 200; t++) sim.step();
    assert.equal(sim.raizes.ramos.filter(r => r.seco).length, 0, 'molhado, todos voltam');
  }
  {
    const { w } = bancada('nodulos', [[5, 0]], 400);
    assert.ok(w.cargas.nodulos.length >= 1 && w.cargas.nodulos[0].estagio >= 0, 'o nódulo brotou');
  }
  {
    const { sim } = bancada('feridas', [[5, 0], [10, 1]], 400);
    assert.equal(sim.raizes.feridas.size, 1, 'uma ferida');
    const r = sim.raizes.ramos[sim.raizes.dono[[...sim.raizes.feridas][0]] - 1];
    assert.ok(r.podre && r.podre.n > 0, 'a podridão corre pela tira');
  }
  {
    const { sim, w } = bancada('bebe', [], 300);
    assert.ok(sim.clima.contas.bebida > 0, 'a raiz bebeu');
    assert.ok(w.nitro.absorvido > 0, 'a raiz absorveu nitrato');
  }
});
