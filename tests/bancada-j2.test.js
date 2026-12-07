import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, SOL } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { EXPERIMENTOS, experimento } from '../src/sim/bancada-j2.js';
import { ESPECIE } from '../src/sim/recife.js';

// Bancada do J2 (?cena=j2): cada experimento mostra o que diz o texto dele, com o controle ao lado.
// As ações entram como entram pelos botões (no tique seguinte, pela fila de ações).

const montar = id => {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  return { b, w, sim };
};
// Roda n tiques; plano = [[tique, índice do botão]].
const roda = ({ b, w, sim }, n, plano = [], cada) => {
  for (let t = 0; t < n; t++) {
    for (const [tique, k] of plano) if (tique === w.tick) for (const a of b.acoes[k].gerar(w.tick + 1)) sim.actions.enqueue(a);
    sim.step();
    cada?.();
  }
};
const chamas = (w, x0, x1) => w.fire.flames.reduce((n, i) => n + (w.fire.heat[i] > 0 && i % w.width >= x0 && i % w.width <= x1), 0);
const conta = (w, x0, x1, f) => { let n = 0; for (let y = 0; y < w.height; y++) for (let x = x0; x <= x1; x++) n += f(w.index(x, y)) | 0; return n; };
const soluto = (w, x0, x1, k) => conta(w, x0, x1, i => w.mat[i] === M.AGUA && w.solk[i] === k ? w.sol[i] : 0);

test('bancada J2 — cada experimento monta uma cena válida (blocos de 16, paleta de tudo, texto)', () => {
  for (const e of EXPERIMENTOS) {
    const { scene } = e.montar();
    assert.equal(scene.width % 16, 0, e.id); assert.equal(scene.height % 16, 0, e.id);
    for (let i = 0; i < scene.mat.length; i++) if (scene.mat[i] !== M.AR) assert.ok(scene.palette[scene.mat[i]]?.length, `${e.id}: sem cor para o material ${scene.mat[i]}`);
    assert.ok(e.observar.length > 40 && e.nome, e.id);
  }
});

test('bancada J2 — fogo-fátuo: só o bolsão com fosfina acende ao abrir', () => {
  const c = montar('fatuo'), { w, sim } = c;
  let esq = 0, dir = 0;
  roda(c, 30); assert.equal(sim.reactions.counts.fatuo, 0, 'fechado, nada acende');
  roda(c, 400, [[30, 0]], () => { esq += chamas(w, 1, 78); dir += chamas(w, 81, 158); });
  assert.ok(sim.reactions.counts.fatuo > 20 && esq > 100, `fátuo ${sim.reactions.counts.fatuo}, chamas ${esq}`);
  assert.equal(dir, 0, 'o metano sozinho não acende');
  assert.ok(w.gasLedger.escapou > 50, 'o metano saiu para o ar');
});

test('bancada J2 — CO₂ apaga a palha em brasa; o controle segue queimando', () => {
  const c = montar('fogo'), { w } = c;
  roda(c, 330, [[30, 0], [90, 1]]);
  const palha = (x0, x1) => conta(w, x0, x1, i => w.mat[i] === M.ORGANICA);
  assert.equal(chamas(w, 82, 155), 0, 'com CO₂, apagou');
  assert.ok(palha(82, 155) > palha(4, 77) + 100, `palha: com CO₂ ${palha(82, 155)}, controle ${palha(4, 77)}`);
});

test('bancada J2 — P: a pluma some sobre o óxido e fica sobre a pedra; o ácido tira Fe do óxido', () => {
  const c = montar('fosforo'), { w } = c;
  const p0 = soluto(w, 12, 72, SOL.FOSFATO);
  roda(c, 400);
  assert.ok(soluto(w, 12, 72, SOL.FOSFATO) < p0 * 0.3, `óxido: ${soluto(w, 12, 72, SOL.FOSFATO)} de ${p0}`);
  assert.equal(soluto(w, 88, 148, SOL.FOSFATO), p0, 'pedra: o P fica na água');
  roda(c, 300, [[w.tick, 0]]);
  assert.ok(soluto(w, 12, 72, SOL.FERRO) > 1000, `Fe na água: ${soluto(w, 12, 72, SOL.FERRO)}`);
  // O P que o ácido solta não volta para o óxido (decisão do Marco): segue na água depois.
  const p1 = soluto(w, 12, 72, SOL.FOSFATO);
  assert.ok(p1 > 2000, `P solto pelo ácido: ${p1}`);
  roda(c, 500);
  assert.ok(soluto(w, 12, 72, SOL.FOSFATO) > p1 * 0.9, `P na água depois: ${soluto(w, 12, 72, SOL.FOSFATO)} de ${p1}`);
});

test('bancada J2 — pioverdina apaga com o Fe; a água pura só dilui', () => {
  const c = montar('pioverdina'), { w } = c;
  const v0 = soluto(w, 88, 148, SOL.PIOVERDINA);
  roda(c, 600, [[10, 0]]);
  assert.equal(soluto(w, 88, 148, SOL.PIOVERDINA), v0, 'controle: a pioverdina continua toda na água');
  assert.ok(soluto(w, 12, 72, SOL.PIOVERDINA) < v0 * 0.25, `com Fe: ${soluto(w, 12, 72, SOL.PIOVERDINA)} de ${v0}`);
});

test('bancada J2 — bolsão anóxico: nada antes da chuva; depois, gás nos dois e fosfina só com P', () => {
  const c = montar('anoxico'), { w, sim } = c;
  roda(c, 300);
  assert.equal(sim.anoxia.counts.metano + sim.anoxia.counts.co2, 0, 'sem chuva, sem gás');
  const lados = [{}, {}], orig = sim.anoxia.produzir.bind(sim.anoxia);
  sim.anoxia.produzir = (w2, i, x, y) => { orig(w2, i, x, y); const l = lados[x < 80 ? 0 : 1]; l[w.solk[i]] = (l[w.solk[i]] ?? 0) + 1; };
  roda(c, 1200, [[w.tick, 0]]);
  for (const l of lados) assert.ok((l[0] ?? 0) > 20 && (l[SOL.CO2] ?? 0) > 20, `metano e CO₂ nos dois: ${JSON.stringify(lados)}`);
  assert.ok((lados[0][SOL.FOSFINA] ?? 0) > 5, `fosfina com P: ${JSON.stringify(lados)}`);
  assert.equal(lados[1][SOL.FOSFINA] ?? 0, 0, 'sem P, sem fosfina');
});

test('bancada J2 — manejo: na chuva forte o convencional empoça e perde agregado; o direto não', () => {
  const c = montar('manejo'), { w } = c;
  const lados = [[2, 78], [81, 157]], ag = ([a, b]) => conta(w, a, b, i => w.mat[i] === M.AGREGADO);
  const ag0 = lados.map(ag);
  assert.equal(ag0[0], ag0[1], 'o mesmo trecho da fase');
  roda(c, 900, [[30, 0]]);
  const poca = ([a, b]) => conta(w, a, b, i => w.mat[i] === M.AGUA);
  assert.ok(poca(lados[1]) > 3 * poca(lados[0]), `água solta: direto ${poca(lados[0])}, convencional ${poca(lados[1])}`);
  assert.ok(ag(lados[1]) < ag0[1] - 50 && ag(lados[0]) > ag0[0] - 10, `agregados: direto ${ag(lados[0])}, convencional ${ag(lados[1])} (de ${ag0[1]})`);
});

test('bancada J2 — colônias: uma de cada tipo do arsenal, na caixa marcada', () => {
  const { alvos, scene } = experimento('colonias').montar();
  assert.deepEqual(alvos.map(a => a.tipo), ['rizobio', 'solubilizadora', 'pseudomonas', 'bacillus', 'desnitrificante']);
  for (const a of alvos) {
    const e = ESPECIE[a.tipo.toUpperCase()], [x0, y0, x1, y1] = a.caixa;
    let n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * scene.width + x; n += scene.mat[i] === M.VIDA && scene.solk[i] === e; }
    assert.ok(n > 5, `${a.tipo}: ${n} células na caixa`);
  }
});

test('bancada J2 — determinismo: mesmos botões nos mesmos tiques, mesmo resultado', () => {
  const hash = () => {
    const c = montar('fatuo');
    roda(c, 200, [[20, 0]]);
    const h = createHash('sha256');
    for (const l of [c.w.mat, c.w.sol, c.w.solk]) h.update(l);
    return h.digest('hex') + JSON.stringify(c.w.gasLedger);
  };
  assert.equal(hash(), hash());
});
