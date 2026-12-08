import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, RECIFE_AGUA as K } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { balance } from '../src/sim/water.js';
import { experimento } from '../src/sim/bancada-c1.js';
import { ESPECIE as E } from '../src/sim/recife.js';

// C1, Parte B (B3 por família; docs/clima-c1.md): na bancada recife-familias (recortes da fase,
// memória da chuva fixa nos botões), o líquen fica verde ao molhar e volta ao cinza no seco; o musgo
// enrola e abre; os esporângios soltam esporos ao secar; a rede rasa do mixomiceto frutifica (com
// luz) e a funda não; na seca longa as redes viram esclerócio e acordam com a chuva; o actinomiceto solta
// a lufada na primeira chuva depois da seca; o Aspergillus solta conídios no seco.

const montar = () => {
  const b = experimento('recife-familias').montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
const botao = ({ b, w, sim }, nome) => {
  const a = b.acoes.find(x => x.rotulo.startsWith(nome));
  assert.ok(a, `a bancada tem o botão ${nome}`);
  for (const q of a.gerar(w.tick + 1)) sim.actions.enqueue(q);
};
const roda = (c, n) => { for (let t = 0; t < n; t++) c.sim.step(); };
const verde = sim => { const l = sim.recifeAgua.colonias.filter(c => c.tipo === 'liquen' && c.tom !== undefined); return l.reduce((a, c) => a + c.verde, 0) / l.length; };
const redes = (c, nome) => {
  const f = c.b.faixas.find(q => q.nome === nome);
  return c.sim.recife.colonias.filter(r => r.especie === E.MIXOMICETO && r.x >= f.x0 && r.x <= f.x1 && r.y >= f.y0 && r.y <= f.y1);
};

test('C1 B3 — o recife por família: verde, enrola, esporos, frutifica, esclerócio, lufada e conídios', () => {
  const c = montar(), { sim, w } = c, k = sim.recifeAgua.contas;
  roda(c, 30);
  assert.equal(sim.clima.molhado(), 170, 'a memória fica onde a bancada põe (o sol não seca)');
  // Molhado: o líquen vai ao verde em segundos.
  botao(c, 'Chuva'); roda(c, 90);
  assert.equal(verde(sim), 100, 'molhado, o líquen fica verde');
  roda(c, 200);
  assert.ok(sim.clima.molhado() >= K.UMIDO, 'depois da chuva curta a memória fica molhada');
  // 5 dias sem chuva: desbota, esporos, enrola, conídios, a rede rasa frutifica (de dia, com luz).
  botao(c, `${K.DIAS[0]} dias`); roda(c, 120);
  assert.equal(verde(sim), 0, 'sem chuva, o líquen perde o verde');
  assert.ok(k.esporos > 10, `os esporângios soltaram os esporos (${k.esporos})`);
  assert.ok(k.frutos >= 1, 'a rede rasa frutificou');
  const novos = sim.recifeAgua.colonias.filter(q => q.tipo === 'esporangio' && q.matura);
  assert.ok(novos.every(q => [...q.cel].every(i => w.mat[i] === M.VIDA)), 'o esporângio novo nasce inteiro');
  assert.ok(redes(c, 'rede funda').every(r => !r.frutificou), 'a rede funda (sem luz) não frutifica');
  const antes = k.esporos;
  roda(c, K.MATURA + 200);
  assert.ok(k.esporos > antes, 'maduro e seco, o esporângio novo solta os esporos');
  assert.ok(k.enrolaram > 0, 'o musgo enrolou');
  assert.ok(k.conidios > 0, 'o Aspergillus soltou conídios');
  assert.equal(k.lufadas, 0, 'sem chuva, nada de lufada');
  // 8 dias sem chuva: as redes viram esclerócio e param.
  botao(c, `${K.DIAS[1]} dias`); roda(c, 400);
  assert.ok(k.esclerocio > 0, 'os fios finos recolheram');
  assert.ok(redes(c, 'rede funda').every(r => r.duro), 'a rede funda virou esclerócio');
  // A primeira chuva depois da seca: a lufada; as redes acordam; o musgo abre.
  botao(c, 'Chuva'); roda(c, 60);
  assert.ok(k.lufadas > 0, 'o actinomiceto soltou a lufada');
  const lufadas = k.lufadas;
  roda(c, 400);
  assert.equal(k.lufadas, lufadas, 'a lufada é só na primeira chuva');
  assert.ok(redes(c, 'rede funda').every(r => !r.duro), 'molhadas, as redes acordam');
  assert.ok(k.acordou > 0 && k.abriram > 0, 'os fios voltam e o musgo abre');
  assert.equal(balance(w), 0, 'a água fecha');
});

test('C1 B3 — a bancada por família é reproduzível', () => {
  const um = () => { const c = montar(); roda(c, 30); botao(c, `${K.DIAS[0]} dias`); roda(c, 300); botao(c, `${K.DIAS[1]} dias`); roda(c, 200); botao(c, 'Chuva'); roda(c, 100); return JSON.stringify(c.sim.recifeAgua.contas); };
  assert.equal(um(), um());
});
