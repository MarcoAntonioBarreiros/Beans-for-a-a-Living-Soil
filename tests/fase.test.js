import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, FASE } from '../src/sim/params.js';
import { gerarFase, faseOptions, REDE } from '../src/sim/fase.js';

// Gerador de fase (etapa G1): mesma semente, mesma fase; validação em 20 sementes seguidas;
// a fase gerada fica em repouso no motor, com a região ativa andando por ela.

const resumo = f => {
  const h = createHash('sha256');
  for (const layer of [f.mat, f.wat, f.rgb, f.anchor, f.rede]) h.update(layer);
  return h.digest('hex');
};
const estado = w => {
  const h = createHash('sha256');
  for (const layer of [w.mat, w.wat, w.cr, w.cg, w.cb, w.anchor]) h.update(layer);
  return h.digest('hex');
};

test('G1 — a mesma semente gera a mesma fase; outra semente, outra fase', () => {
  const a = gerarFase(7), b = gerarFase(7), c = gerarFase(8);
  assert.equal(resumo(a), resumo(b));
  assert.deepEqual(a.registro, b.registro);
  assert.notEqual(resumo(a), resumo(c));
  assert.equal(a.width, FASE.W);
  assert.equal(a.height, FASE.H);
});

test('G1 — a validação passa em 20 sementes seguidas, com a rede pela vida do solo', () => {
  const correcoes = [];
  for (let s = 1; s <= 20; s++) {
    const f = gerarFase(s);
    assert.ok(f.validacao.ok, `semente ${s}: ${f.registro.join(' | ')}`);
    assert.ok(f.validacao.abrigos.length >= FASE.ABRIGO_MIN, `semente ${s}: abrigos`);
    assert.ok(f.validacao.caminho.length > 4, `semente ${s}: caminho`);
    // A rede tem as origens da seção 2: anécica, endógica, raiz morta, câmara.
    const tipos = new Set();
    for (let i = 0; i < f.rede.length; i += 3) if (f.rede[i] < 16) tipos.add(f.rede[i]);
    for (const k of [REDE.ANECICA, REDE.ENDOGICA, REDE.RAIZ, REDE.CAMARA, REDE.CORREDOR])
      assert.ok(tipos.has(k), `semente ${s}: falta o tipo ${k} na rede`);
    // Bordas e fundo fecham o mundo.
    for (let y = 0; y < f.height; y += 97) assert.equal(f.mat[y * f.width], M.PEDRA);
    correcoes.push(f.validacao.correcoes + 10 * f.sorteios);
  }
  // Correção é exceção: a maior parte das sementes passa com no máximo duas, sem sortear de novo.
  assert.ok(correcoes.filter(c => c <= 2).length >= 15, `correções por semente: ${correcoes.join(', ')}`);
});

test('G1 — a fase fica em repouso no motor, com a região ativa andando pela fase (FOCO)', () => {
  const fase = gerarFase(3);
  const rodar = () => {
    // Sem o G4 (minhocas, raízes, nematoides e argila mexem na fase de propósito; testes em g4.test.js).
    const w = new World(fase.semente, { ...faseOptions(fase), g4: null }), sim = new Simulation(w, false);
    const antes = Uint8Array.from(w.mat);
    // Topo, meio e fundo: a região vai atrás do foco e para no fim da fase.
    const pontos = [[960, 0], [400, 600], [1500, 1150], [2000, 1311]];
    const visto = [];
    for (const [x, y] of pontos) {
      sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'FOCO', x, y, raio: 0 });
      for (let t = 0; t < 90; t++) sim.step();
      visto.push([w.ax, w.ay]);
      assert.ok(w.ay + w.ah <= w.height && w.ax + w.aw <= w.width, 'região dentro da fase');
    }
    // O recife que cresce durante a partida (G3: micélio, Fusarium, mixomiceto) não conta.
    let mudou = 0;
    for (let i = 0; i < antes.length; i++) if (antes[i] !== w.mat[i] && antes[i] !== M.VIDA && w.mat[i] !== M.VIDA) mudou++;
    return { mudou, visto, hash: estado(w) };
  };
  const a = rodar();
  assert.equal(a.mudou, 0, 'nada desaba nem escorre em repouso');
  assert.deepEqual(a.visto[0], [640, 0]);
  assert.equal(a.visto[3][1], fase.height - 384);
  assert.ok(a.visto[1][1] > 0 && a.visto[2][1] > a.visto[1][1]);
  // Reproduzível: as mesmas ações dão o mesmo estado.
  assert.equal(rodar().hash, a.hash);
});

test('Zoom — a região ativa muda de tamanho por ação (REGIAO), em repouso e reproduzível; o ar vai junto', () => {
  const fase = gerarFase(2);
  const rodar = () => {
    // Sem o G4 (minhocas, raízes, nematoides e argila mexem na fase de propósito; testes em g4.test.js).
    const w = new World(fase.semente, { ...faseOptions(fase), g4: null }), sim = new Simulation(w, false);
    const antes = Uint8Array.from(w.mat), visto = [];
    const acao = (ferramenta, x, y) => sim.actions.enqueue({ tique: w.tick + 1, ferramenta, x, y, raio: 0 });
    // Afasta (região maior), anda, aproxima (menor), afasta até a largura da fase.
    for (const [f, x, y] of [['REGIAO', 1088, 832], ['FOCO', 900, 900], ['REGIAO', 640, 384], ['REGIAO', 5000, 1000]]) {
      acao(f, x, y);
      for (let t = 0; t < 40; t++) sim.step();
      visto.push([w.ax, w.ay, w.aw, w.ah]);
      assert.ok(w.ax >= 0 && w.ay >= 0 && w.ax + w.aw <= w.width && w.ay + w.ah <= w.height, 'região dentro da fase');
      assert.equal(sim.fluids.air.gw, Math.ceil(w.aw / sim.fluids.air.c));
    }
    // O recife que cresce durante a partida (G3: micélio, Fusarium, mixomiceto) não conta.
    let mudou = 0;
    for (let i = 0; i < antes.length; i++) if (antes[i] !== w.mat[i] && antes[i] !== M.VIDA && w.mat[i] !== M.VIDA) mudou++;
    return { mudou, visto, hash: estado(w) };
  };
  const a = rodar();
  assert.equal(a.mudou, 0, 'nada desaba nem escorre com a região mudando de tamanho');
  assert.deepEqual(a.visto.map(v => v.slice(2)), [[1088, 832], [1088, 832], [640, 384], [2080, 1024]]);
  assert.equal(rodar().hash, a.hash);

  // O ar fica no mesmo lugar do solo quando a grade muda de tamanho.
  const w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false), air = sim.fluids.air;
  const x = w.ax + 300, y = w.ay + 200;
  air.d[air.cell(w, x, y)] = 1234;
  w.resize(1280, 768);
  assert.equal(air.gw * air.c, 1280);
  assert.equal(air.d[air.cell(w, x, y)], 1234, 'o gás continua no mesmo ponto depois de crescer');
  w.resize(640, 384);
  assert.equal(air.d.reduce((s, v) => s + v, 0), air.cell(w, x, y) >= 0 ? 1234 : 0);
});
