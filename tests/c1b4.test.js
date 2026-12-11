import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, CLIMA, RECIFE_AGUA as K } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { diaDoRoteiro, veranicoLongo } from '../src/sim/clima.js';
import { experimento } from '../src/sim/bancada-c1.js';
import { tomDaAgua, ESPECIE as E } from '../src/sim/recife.js';
import { tingir } from '../src/sim/recife-agua.js';

// C1, Parte B (ajuste do B3, pedido do Marco em 08/12; docs/decisoes.md): a cor do recife só vai embora
// na seca longa. O tom sai dos dias seguidos sem chuva (normal até 5, desbotado de 5, seco de 8,
// extremo de 12); o desbotado é fosco e mais escuro, nunca branco; a chuva devolve a cor na hora; o
// roteiro traz de vez em quando um veranico longo (6 a 12 dias) e a fase começa no normal.

const montar = id => {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
const botao = ({ b, w, sim }, nome) => {
  const a = b.acoes.find(x => x.rotulo.startsWith(nome));
  assert.ok(a, `a bancada tem o botão ${nome}`);
  for (const q of a.gerar(w.tick + 1)) sim.actions.enqueue(q);
};
const roda = (c, n) => { for (let t = 0; t < n; t++) c.sim.step(); };
const luma = c => (c[0] * 77 + c[1] * 150 + c[2] * 29) >> 8;
// A luma média e quantas células vivas estão quase brancas (os três canais altos).
function foto(w) {
  let s = 0, n = 0, brancas = 0;
  for (let i = 0; i < w.mat.length; i++) {
    if (w.mat[i] !== M.VIDA) continue;
    s += luma([w.cr[i], w.cg[i], w.cb[i]]); n++;
    // O micélio é branco no desenho do Lote 24 (e cresce durante a partida): fica fora da conta.
    if (Math.min(w.cr[i], w.cg[i], w.cb[i]) >= 190 && w.solk[i] !== E.MICELIO) brancas++;
  }
  return { luma: s / n, brancas };
}

test('B3: o tom do recife vem dos dias seguidos sem chuva, não só da memória', () => {
  const c = montar('recife-familias'), { w, sim } = c, cl = sim.clima;
  roda(c, 2);
  assert.equal(tomDaAgua(w), 1, 'a bancada começa no normal');
  const tom = (umid, dias) => { cl.porUmidade(umid); cl.porDias(w, dias); return tomDaAgua(w); };
  // O normal vale numa faixa larga: até DIAS[0] dias, mesmo com a memória baixa.
  for (const [u, d] of [[170, 0], [20, 1], [20, 3], [60, 4.9]]) assert.equal(tom(u, d), 1, `memória ${u}, ${d} dias`);
  // Molhado (incha) só no primeiro dia depois da chuva, com a memória alta.
  assert.equal(tom(240, 0), 0);
  assert.equal(tom(240, 1), 1);
  // As faixas: desbotado, seco (encolhe), extremo.
  const [d5, d8, d12] = K.DIAS;
  assert.deepEqual([d5, d8 - 0.5, d8, d12 - 0.5, d12, 30].map(d => tom(130, d)), [2, 2, 3, 3, 4, 4]);
  // Pelos botões (ação SECA), a bancada parada fica no número posto.
  for (const [nome, n] of [['Normal', 1], [`${d5} dias`, 2], [`${d8} dias`, 3], [`${d12} dias`, 4]]) {
    botao(c, nome); roda(c, 3 * K.PERIODO);
    assert.equal(tomDaAgua(w), n, nome);
    assert.equal(sim.recifeAgua.n, n, `o recife leu o tom (${nome})`);
  }
  // Chovendo, molhado na hora.
  botao(c, 'Chuva'); roda(c, 2);
  assert.ok(w.rain > 0 && tomDaAgua(w) === 0, 'chovendo, o tom é molhado');
});

test('B3: o desbotado é fosco e mais escuro, nunca branco; a chuva devolve a cor na hora', () => {
  // A cor de cada tom (função pura): nunca mais clara nem mais viva que a cor cheia (o líquen vai para o
  // cinza-amarronzado CINZA_ALVO: no máximo tão vivo quanto ele).
  const amostras = [[150, 40, 36], [86, 30, 28], [210, 205, 190], [120, 150, 60], [60, 70, 140], [240, 240, 236], [30, 26, 20]];
  const viva = c => Math.max(...c) - Math.min(...c);
  for (const tipo of ['liquen', 'musgo', 'outro']) for (const c0 of amostras) for (let n = 2; n <= 4; n++) {
    const c = tingir([...c0], n, tipo);
    assert.ok(luma(c) <= luma(c0), `${tipo} ${c0} no tom ${n}: ${c} não clareia`);
    assert.ok(viva(c) <= Math.max(viva(c0), tipo === 'liquen' ? viva(K.CINZA_ALVO) : 0), `${tipo} ${c0} no tom ${n}: ${c} fica mais apagado`);
  }
  // Na bancada por família: cada faixa de seca escurece a média e nenhuma célula fica branca.
  const c = montar('recife-familias'), { w } = c;
  roda(c, 2 * K.PERIODO + 1);
  const normal = foto(w);
  let antes = normal.luma;
  for (const d of K.DIAS) {
    botao(c, `${d} dias`); roda(c, 2 * K.PERIODO + 1);
    const f = foto(w);
    assert.ok(f.luma < antes, `${d} dias: a média escurece (${antes.toFixed(1)} → ${f.luma.toFixed(1)})`);
    assert.ok(f.brancas <= normal.brancas, `${d} dias: ${f.brancas} células quase brancas`);
    antes = f.luma;
  }
  // A chuva devolve a cor numa passada (PERIODO tiques).
  botao(c, 'Chuva'); roda(c, K.PERIODO + 1);
  assert.equal(c.sim.recifeAgua.n, 0);
  assert.ok(foto(w).luma >= normal.luma, `molhado, a cor volta: ${foto(w).luma.toFixed(1)} (normal ${normal.luma.toFixed(1)})`);
});

test('B2: o roteiro traz o veranico longo (6 a 12 dias, cercado de chuva, nunca nos primeiros 16 dias)', () => {
  const R = CLIMA.ROTEIRO, N2 = 2 * R.DIAS;
  let longos = 0, pares = 0, maior = 0;
  for (let s = 1; s <= 60; s++) {
    assert.equal(veranicoLongo(s, 0), null, 'nos dois primeiros blocos, não');
    for (let p = 1; p < 8; p++) {
      pares++;
      const v = veranicoLongo(s, p);
      assert.deepEqual(v, veranicoLongo(s, p), 'a mesma semente dá o mesmo');
      if (!v) continue;
      longos++;
      const [a, b] = v;
      assert.ok(b - a >= R.LONGO[0] && b - a <= R.LONGO[1], `semente ${s}, par ${p}: ${b - a} dias`);
      assert.ok(a - 1 >= p * N2 && b < (p + 1) * N2, 'cabe no par, com a chuva de cada lado');
      for (let d = a; d < b; d++) { const x = diaDoRoteiro(s, d); assert.ok(x.tipo === 0 && x.longo && x.veranico, `dia ${d} sem chuva`); }
      assert.ok(diaDoRoteiro(s, a - 1).tipo > 0 && diaDoRoteiro(s, b).tipo > 0, 'chove no dia antes e no dia depois');
    }
    // A seca mais longa do roteiro não passa do veranico longo.
    let seco = 0;
    for (let d = 0; d < 8 * N2; d++) { seco = diaDoRoteiro(s, d).tipo ? 0 : seco + 1; maior = Math.max(maior, seco); }
  }
  assert.ok(longos > pares * 0.3 && longos < pares * 0.7, `${longos} veranicos longos em ${pares} pares de blocos (chance ${R.LONGO_CHANCE}/256)`);
  assert.ok(maior >= R.LONGO[0] && maior <= R.LONGO[1], `a maior seca: ${maior} dias`);
});

test('B3: a fase começa no normal (no máximo SECA_INICIO dias sem chuva)', () => {
  for (const s of [1, 3]) {
    const fase = gerarFase(s), w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false);
    sim.step();
    assert.ok(sim.clima.roteiro, 'a fase segue o roteiro');
    assert.ok(sim.clima.diasSemChuva(w) <= CLIMA.SECA_INICIO + 0.01, `semente ${s}: ${sim.clima.diasSemChuva(w).toFixed(2)} dias sem chuva`);
    assert.ok(tomDaAgua(w) <= 1, `semente ${s}: tom ${tomDaAgua(w)}`);
  }
});
