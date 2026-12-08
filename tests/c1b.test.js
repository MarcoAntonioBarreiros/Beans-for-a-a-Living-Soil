import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, CLIMA, MINHOCA as MH } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { balance } from '../src/sim/water.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { diaDoRoteiro, veranicoLongo } from '../src/sim/clima.js';
import { experimento } from '../src/sim/bancada-c1.js';
import { ESPECIE as E, tomDaAgua } from '../src/sim/recife.js';

// C1, Parte B (docs/clima-c1.md): o roteiro de safra (chuva e veranico pela semente, a previsão), a
// memória da chuva, a minhoca endógica como evento (vem depois da chuva, nunca no seco, e solta vivos
// no coprólito os micróbios que engoliu) e o recife que responde à água (incha molhado, encolhe e vira
// pó no seco e volta; o Pilobolus dispara de dia molhado e refaz o chapéu à noite).

const montar = id => {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
const botao = ({ b, w, sim }, k) => { for (const a of b.acoes[k].gerar(w.tick + 1)) sim.actions.enqueue(a); };
const roda = (c, n) => { for (let t = 0; t < n; t++) c.sim.step(); };
const vivas = w => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.VIDA) n++; return n; };

test('roteiro de safra: a mesma semente dá o mesmo; veranico sem chuva; no dia curto a chuva é mais curta', () => {
  const R = CLIMA.ROTEIRO, dias = s => Array.from({ length: 4 * R.DIAS }, (_, d) => diaDoRoteiro(s, d));
  assert.deepEqual(dias(7), dias(7));
  assert.notDeepEqual(dias(7), dias(8));
  for (const s of [1, 2, 3, 7]) {
    const l = dias(s);
    assert.equal(l[0].tipo, 0, 'o primeiro dia da partida é seco');
    for (let b = 0; b < 4; b++) {
      // O par de blocos com veranico longo (c1b4.test.js) não segue a regra do bloco.
      if (veranicoLongo(s, Math.floor(b / 2))) continue;
      const bloco = l.slice(b * R.DIAS, (b + 1) * R.DIAS), ver = bloco.filter(d => d.veranico), chuva = bloco.filter(d => d.tipo);
      assert.ok(ver.length >= R.VERANICO[0] && ver.length <= R.VERANICO[1], `semente ${s}, bloco ${b}: ${ver.length} dias de veranico`);
      assert.ok(ver.every(d => !d.tipo), 'no veranico não chove');
      assert.ok(chuva.length >= 1 && chuva.length <= R.CHUVOSOS[1], `semente ${s}, bloco ${b}: ${chuva.length} dias de chuva`);
      for (const d of chuva) assert.ok(d.inicio >= 0 && d.inicio < CLIMA.DIA && d.duracao === CLIMA.CHUVAS[d.tipo].duracao);
    }
  }
  const curto = Array.from({ length: R.DIAS }, (_, d) => diaDoRoteiro(1, d, CLIMA.DIA / 3)).find(d => d.tipo);
  assert.equal(curto.duracao, Math.round(CLIMA.CHUVAS[curto.tipo].duracao / 3));
});

test('bancada do roteiro: chove quando a previsão diz; a memória da chuva sobe com a chuva e cai com o sol', () => {
  const c = montar('roteiro'), { w, sim } = c, cl = sim.clima;
  assert.ok(cl.roteiro && cl.dia < CLIMA.DIA);
  const b0 = balance(w);
  const prev = cl.previsao(w), chuvoso = prev.find(d => d.tipo);
  assert.ok(chuvoso, 'a previsão tem chuva nos próximos dias');
  let choveu = -1, m0 = cl.molhado();
  for (let t = 0; t < (chuvoso.dia + 1) * cl.dia + 10 && choveu < 0; t++) {
    m0 = cl.molhado();
    sim.step();
    if (w.rain > 0) choveu = cl.diaDe(w);
  }
  assert.equal(choveu, chuvoso.dia, 'a chuva veio no dia da previsão');
  assert.equal(cl.chuvasN, 1);
  roda(c, chuvoso.duracao + 20);
  const molhada = cl.molhado();
  assert.ok(molhada > m0, `a chuva molhou a memória: ${m0} → ${molhada}`);
  // Um dia de sol (sem chuva) seca uns 37 /256.
  const antes = cl.molhado(), d0 = cl.diaDe(w);
  let seco = true;
  for (let t = 0; t < cl.dia; t++) { sim.step(); if (w.rain) seco = false; }
  if (seco) assert.ok(antes - cl.molhado() >= 25 && antes - cl.molhado() <= 50, `um dia de sol: ${antes} → ${cl.molhado()} (dia ${d0})`);
  assert.equal(balance(w) - b0, 0, 'livro-caixa da água');
  // Os botões põem a memória (depuração).
  botao(c, 1); sim.step();
  assert.ok(Math.abs(cl.molhado() - 60) <= 1);
  assert.ok(tomDaAgua(w) >= 3 || w.rain > 0);
});

test('recife e água: seco encolhe e vira pó, molhado volta e incha; o Pilobolus dispara de dia e refaz à noite', () => {
  const c = montar('recife'), { w, sim } = c, ra = sim.recifeAgua;
  roda(c, 30);
  assert.ok(ra.colonias.length > 5 && ra.colonias.some(o => o.caps?.length), `${ra.colonias.length} colônias, com Pilobolus`);
  const n0 = vivas(w);
  botao(c, 3); // 8 dias sem chuva
  roda(c, 900);
  const seco = vivas(w);
  assert.ok(ra.contas.viraramPo > 20 && seco < n0, `seco: ${n0} → ${seco} células vivas (${ra.contas.viraramPo} viraram pó)`);
  assert.equal(ra.contas.disparos, 0, 'no seco o Pilobolus não dispara');
  botao(c, 0); // Chuva forte, de dia
  roda(c, CLIMA.CHUVAS[3].duracao + 300);
  const molhado = vivas(w);
  assert.ok(ra.contas.voltaram > 0 && ra.contas.incharam > 0, JSON.stringify(ra.contas));
  assert.ok(molhado > seco, `molhado: ${seco} → ${molhado}`);
  assert.ok(ra.contas.disparos > 0, 'de dia e molhado, o Pilobolus disparou');
  botao(c, 6); // Noite
  roda(c, 400);
  assert.ok(ra.contas.refeitos > 0, 'à noite os chapéus se refazem');
  // Nada fica dentro de sólido: toda célula viva que voltou ou inchou está no lugar de ar.
  for (const col of ra.colonias) for (const i of col.extra) assert.ok(w.mat[i] === M.VIDA || w.mat[i] === M.AR || w.mat[i] === M.AGUA);
});

test('chuva forte não leva o recife: a matéria orgânica que cai ou boia não derruba o que está em volta', () => {
  // Sem o B3, só a física: antes, o teto orgânico dos poros descascava em cadeia e levava ~1/3 do recife.
  const c = montar('recife'), { w } = c;
  c.sim.recifeAgua = null;
  roda(c, 30);
  const n0 = vivas(w);
  botao(c, 0);
  roda(c, CLIMA.CHUVAS[3].duracao + 300);
  const n1 = vivas(w);
  assert.ok(n1 >= n0 * 0.97, `recife: ${n0} → ${n1} células vivas`);
});

test('recife e água: determinístico (as mesmas ações, o mesmo mundo)', () => {
  const rodar = () => {
    const c = montar('recife');
    botao(c, 3); roda(c, 300); botao(c, 0); roda(c, 600);
    const h = createHash('sha256');
    for (const l of [c.w.mat, c.w.sol, c.w.solk, c.w.cr, c.w.cg, c.w.cb]) h.update(l);
    return h.digest('hex');
  };
  assert.equal(rodar(), rodar());
});

test('endógica (evento): no seco não vem; chamada, engole a carga e ela sai viva no coprólito, adiante', () => {
  const fase = gerarFase(3), w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false);
  sim.clima.roteiro = false;
  const mh = sim.minhocas, e = mh.endogica, cg = w.cargas, b0 = balance(w);
  sim.actions.enqueue({ tique: 1, ferramenta: 'REGIAO', x: 832, y: 576, raio: 0 });
  sim.actions.enqueue({ tique: 1, ferramenta: 'UMIDADE', x: 40, y: 0, raio: 0 });
  for (let t = 0; t < 3 * MH.EVENTO_CHECA; t++) sim.step();
  assert.equal(e.n, 0, 'sem chuva nova (veranico), a endógica não vem');
  // Chamada (depuração): entra pela borda da fase, na altura do meio da região.
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'ENDOGICA', x: 0, y: 0, raio: 0 });
  let posta = false, c = null, postas = 0;
  for (let t = 0; t < 1500; t++) {
    sim.step();
    e.pos(e.sHead);
    const hx = Math.floor(e.qx), hy = Math.floor(e.qy), x0 = hx + e.dir * 140;
    if (!posta && e.n > 0 && w.inside(hx, hy) && w.inside(x0, hy)) {
      c = cg.nova(w, E.RIZOBIO, 5, 'teste');
      // Nos poros (ar) de um trecho à frente da cabeça: a colônia fica no poro, e ela come o que é sólido.
      for (let y = hy - 12; y < hy + 12; y++) for (let x = x0 - 15; x < x0 + 15; x++) if (w.mat[w.index(x, y)] === M.AR) cg.por(w, c, x, y);
      posta = true; postas = c.celulas.length;
    }
  }
  assert.ok(posta && postas > 20, `carga no caminho dela: ${postas} células`);
  assert.ok(e.evento && e.n > 0, 'ela está atravessando');
  e.sumir(w, mh);
  const nova = cg.colonias.find(o => o.tipo === 'minhoca' && o.especie === E.RIZOBIO);
  assert.ok(mh.vivos > 0 && nova && nova.celulas.length > 0, `a carga saiu viva (${mh.vivos} vivos)`);
  assert.ok(nova.viva && nova.fim > w.tick, 'e age de novo');
  assert.equal(mh.comido, mh.depositado + mh.intestino(), 'comido = coprólito + vivos + intestino');
  const daAnecica = new Set(mh.anecica.corpo.subarray(0, mh.anecica.n));
  for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.CORPO) assert.ok(daAnecica.has(i), 'corpo da endógica na grade');
  assert.equal(balance(w) - b0, 0, 'livro-caixa da água');
});
