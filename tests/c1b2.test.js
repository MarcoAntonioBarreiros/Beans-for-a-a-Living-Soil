import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { MINHOCA as K } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { balance } from '../src/sim/water.js';
import { experimento } from '../src/sim/bancada-c1.js';
import { ATRAI, EVITA } from '../src/sim/minhoca.js';

// C1, Parte B (B2b; docs/clima-c1.md): a minhoca reage. Nas bancadas do C1 a endógica entra reta e o
// estímulo vai à frente da cabeça (ação MINHOCA_TESTE); a simulação acompanha a resposta (ensaio).
// O que atrai (embaixo do caminho) puxa a cabeça para a mancha; o que ela evita (no caminho) a desvia,
// e o controle passaria por dentro. Ferida: contrai, marca o trecho, fica lenta; na cauda perde a
// ponta e regenera. Vibração: sobe.

const montar = id => {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
const botao = ({ b, w, sim }, k) => { for (const a of b.acoes[k].gerar(w.tick + 1)) sim.actions.enqueue(a); };
const roda = (c, n) => { for (let t = 0; t < n; t++) c.sim.step(); };
// Chama a endógica, põe o estímulo `tipo` e roda até a cabeça passar pela mancha.
function ensaio(id, tipo, n = 450) {
  const c = montar(id), k = c.b.acoes.findIndex((a, j) => j && a.gerar(0)[0].tipo === tipo);
  assert.ok(k > 0, `a bancada ${id} tem o botão de ${tipo}`);
  botao(c, 0); roda(c, 5); botao(c, k); roda(c, n);
  return { c, e: c.sim.minhocas.ensaio };
}

test('B2b: o que atrai puxa a cabeça para a mancha embaixo do caminho; o controle não vai', () => {
  const nada = ensaio('minhoca-atrai', 'NADA').e;
  assert.ok(nada.desvio !== null && Math.abs(nada.desvio - K.TESTE_LADO) > K.TESTE_MANCHA, `controle: desvio ${nada.desvio}`);
  for (const tipo of ['PALHA', 'MICELIO']) {
    const { c, e } = ensaio('minhoca-atrai', tipo);
    assert.ok(ATRAI.includes(tipo));
    assert.ok(e.perto <= e.r, `${tipo}: chegou a ${e.perto} do centro (raio ${e.r})`);
    assert.ok(e.desvio > nada.desvio + 40, `${tipo}: desvio ${e.desvio}, controle ${nada.desvio}`);
    assert.equal(balance(c.w), 0, 'o livro-caixa da água fecha');
  }
});

test('B2b: o que ela evita a desvia do disco no caminho; o controle passaria por dentro', () => {
  const nada = ensaio('minhoca-evita', 'NADA').e;
  assert.ok(nada.perto <= nada.r, `o controle chegou a ${nada.perto} do ponto (raio ${nada.r})`);
  for (const tipo of ['ADUBO', 'FOGO']) {
    const { c, e } = ensaio('minhoca-evita', tipo);
    assert.ok(EVITA.includes(tipo));
    assert.ok(e.perto > e.r + 20, `${tipo}: chegou a ${e.perto} do centro (raio ${e.r})`);
    assert.equal(c.sim.minhocas.feridas, 0, `${tipo}: passou sem se ferir`);
  }
});

test('B2b: ferida contrai, marca o trecho e deixa lenta; na cauda perde a ponta e regenera', () => {
  // Ácido na cabeça (botão 2): uma ferida, contraída, mais lenta.
  const a = montar('minhoca-lesao'), ea = a.sim.minhocas.endogica;
  botao(a, 0); roda(a, 10); botao(a, 2); roda(a, 20);
  assert.equal(a.sim.minhocas.feridas, 1); assert.equal(a.sim.minhocas.causa, 'ácido');
  assert.equal(ea.feridas.length, 1); assert.ok(ea.contraiAte > a.w.tick, 'contraída');
  assert.ok(ea.ritmo(a.w) < 1, 'ferida anda mais devagar'); assert.equal(ea.corte, 0, 'na cabeça não perde ponta');
  // Explosão no meio (botão 4): uma ferida só para o trecho alcançado.
  const x = montar('minhoca-lesao');
  botao(x, 0); roda(x, 10); botao(x, 4); roda(x, 20);
  assert.equal(x.sim.minhocas.feridas, 1); assert.equal(x.sim.minhocas.causa, 'explosão');
  assert.ok(x.sim.minhocas.endogica.feridas[0].l > K.FERIDA_U, 'a ferida da explosão é larga');
  // Ácido na cauda (botões 1 e 3): perde a ponta e ela volta a crescer.
  const c = montar('minhoca-lesao'), ec = c.sim.minhocas.endogica;
  botao(c, 1); roda(c, 10); botao(c, 3); roda(c, 20);
  assert.equal(c.sim.minhocas.pontas, 1); assert.ok(ec.corte > 0, 'perdeu a ponta');
  const corte = ec.corte;
  roda(c, 300);
  assert.ok(ec.corte < corte, 'a ponta volta a crescer');
  roda(c, 600);
  assert.equal(ec.corte, 0, 'a ponta voltou inteira');
});

test('B2b: o tiro de ar perto faz a endógica subir', () => {
  const c = montar('minhoca-vibracao'), e = c.sim.minhocas.endogica;
  botao(c, 0); roda(c, 10);
  e.cabeca(); const y0 = e.qy;
  botao(c, 1); roda(c, 900);
  e.cabeca();
  assert.equal(c.sim.minhocas.vibracoes, 1);
  assert.equal(c.sim.minhocas.feridas, 0, 'estourou longe: não feriu');
  assert.ok(y0 - e.qy > 300, `subiu ${Math.round(y0 - e.qy)} células`);
  assert.ok(e.qy - 40 < K.FAIXA[0], 'chegou acima da faixa de sempre');
});
