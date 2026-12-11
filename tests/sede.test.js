import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, SOL, PONTA } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { balance } from '../src/sim/water.js';
import { montarSede, sedeOptions, SEDE } from '../src/sim/regiao-sede.js';
import { SALVA, PERDIDA } from '../src/sim/ponta.js';
import { ENROLADO, FIXO } from '../src/sim/nematoide.js';

// Fase da água, etapa 1 (?cena=sede; docs/fase-agua.md): a região montada à mão, as fontes e os
// ladrões, a ponta com sede e saúde. As medidas são as do plano.

const montar = () => {
  const b = montarSede(), w = new World(1, sedeOptions(b.scene, paintedOptions)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
// A região ativa com o tamanho (aw × ah) e o foco (x, y), pelas ações (como a câmera faz no jogo).
const regiao = (sim, w, x, y, aw = 768, ah = 448) => {
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'REGIAO', x: aw, y: ah, raio: 0 }); sim.step();
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'FOCO', x, y, raio: 0 }); sim.step();
};
const conta = (w, r, f) => { let n = 0; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) n += f(w.mat[w.index(x, y)]) | 0; return n; };
const agua = m => m === M.AGUA;
// O tiro de ar no pé da barragem (6 células acima da base, encostado na face da câmara).
const tiro = w => w.parts.explode(w, SEDE.barragem.x0 - 2, SEDE.barragem.y1 - 6);

test('sede: a cena monta (medidas de 32, paleta de todo material, raiz e peças no lugar)', () => {
  const b = montarSede(), s = b.scene;
  assert.equal(s.width % 32, 0); assert.equal(s.height % 32, 0);
  const presentes = new Set(s.mat);
  for (const m of presentes) assert.ok(s.palette[m]?.length || m === M.AR, `paleta do material ${m}`);
  // A lateral a salvar: 120 células de eixo ou mais, e a ponta no fundo da bacia.
  const lat = b.raizes[b.ponta], n = lat.eixo.length >> 1, [px, py] = [lat.eixo[2 * n - 2], lat.eixo[2 * n - 1]];
  assert.ok(n >= 120, `eixo da lateral ${n}`);
  const B = SEDE.bacia;
  assert.ok(px >= B.x0 && px <= B.x1b && py >= B.y1 - 12 && py <= B.y1, `ponta em (${px}, ${py})`);
  assert.equal(b.nematoides.length, 8); assert.equal(b.acaros.length, 3); assert.equal(b.protozoarios.length, 6);
  // O lago: 6.000 células de água ou mais.
  assert.ok(conta({ mat: s.mat, index: (x, y) => y * s.width + x }, SEDE.lago, agua) >= 6000);
});

test('sede: o lago não vaza (goteira desligada) e o livro-caixa fecha', () => {
  const { w, sim } = montar(), L = SEDE.lago;
  sim.fontes.fontes.forEach((f, k) => sim.fontes.ligar(k, false));
  regiao(sim, w, (L.x0 + L.x1) >> 1, 230, 640, 384);
  const b0 = balance(w), n0 = conta(w, L, agua);
  for (let t = 0; t < 3600; t++) sim.step();
  const n1 = conta(w, L, agua);
  assert.ok(n1 >= n0 * 0.95, `lago ${n0} → ${n1}`);
  assert.equal(balance(w) - b0, 0, 'água');
});

test('sede: com a goteira e o ladrão, o nível fica entre as marcas e a conta fecha', () => {
  const { w, sim } = montar(), L = SEDE.lago;
  regiao(sim, w, (L.x0 + L.x1) >> 1, 230, 640, 384);
  const b0 = balance(w), led0 = { ...w.ledger };
  for (let t = 0; t < 3600; t++) sim.step();
  // A superfície do lago: a linha de água mais alta na coluna do meio.
  let topo = L.y1;
  for (let y = L.y0; y <= L.y1; y++) if (w.mat[w.index(L.x0 + 100, y)] === M.AGUA) { topo = y; break; }
  assert.ok(topo >= SEDE.ladraoLago[2] - 2 && topo <= SEDE.marca[1] + 2, `nível na linha ${topo}`);
  assert.ok(sim.fontes.contas.adicionada > 0);
  // balance() já conta o que as fontes puseram e os ladrões tiraram (o livro-caixa).
  assert.ok(w.ledger.adicionada > led0.adicionada);
  assert.equal(balance(w) - b0, 0, 'livro-caixa');
});

test('sede: sem enxurrada, os J2 seguem enrolados e a ponta não bebe', () => {
  const { w, sim } = montar();
  regiao(sim, w, 700, 330);
  for (let t = 0; t < 1800; t++) sim.step();
  assert.ok(sim.nematoides.lista.every(n => n.estado === ENROLADO), 'J2 enrolados');
  assert.equal(sim.ponta.sede, 0);
});

test('sede: o tiro abre a barragem; os J2 se fixam com feridas; o ácaro come; a ponta apodrece', () => {
  const { w, sim } = montar(), B = SEDE.bacia;
  regiao(sim, w, 780, 300);
  for (let t = 0; t < 300; t++) sim.step();
  const lago0 = conta(w, SEDE.lago, agua);
  tiro(w);
  let fixos = 0, feridas = 0, fim = -1;
  for (let t = 1; t <= 3000; t++) {
    sim.step();
    if (t === 450) assert.ok(lago0 - conta(w, SEDE.lago, agua) >= 3000, `saíram ${lago0 - conta(w, SEDE.lago, agua)} do lago em 450 tiques`);
    if (t === 1500) { fixos = sim.nematoides.lista.filter(n => n.estado === FIXO).length; feridas = sim.raizes.feridas.size; }
    if (fim < 0 && sim.ponta.estado === PERDIDA) fim = t;
  }
  assert.ok(conta(w, B, agua) > 0, 'água na bacia');
  assert.ok(fixos + sim.acaros.contas.nematoides >= 4 && fixos >= 3, `J2 fixos ${fixos}, comidos ${sim.acaros.contas.nematoides}`);
  assert.ok(feridas >= 1, 'feridas');
  assert.ok(sim.acaros.contas.nematoides >= 1, 'o ácaro come um J2');
  assert.ok(fim > 0, 'a ponta apodrece');
  assert.equal(sim.ponta.causa, 'apodreceu');
});

test('sede: sem nada que a fira, a sede enche em até 3.000 tiques do tiro e a ponta fica salva', () => {
  const { w, sim } = montar();
  sim.nematoides.lista.length = 0;
  regiao(sim, w, 780, 300);
  for (let t = 0; t < 300; t++) sim.step();
  tiro(w);
  let cheia = -1;
  for (let t = 1; t <= 3000 + PONTA.SALVA + 60; t++) {
    sim.step();
    if (cheia < 0 && sim.ponta.sede >= PONTA.CHEIA) cheia = t;
  }
  assert.ok(cheia > 0 && cheia <= 3000, `sede cheia no tique ${cheia}`);
  assert.equal(sim.ponta.estado, SALVA);
});

test('sede: ácido forte na zona da ponta tira saúde; fraco, não', () => {
  for (const [forte, perde] of [[200, true], [20, false]]) {
    const { w, sim } = montar();
    regiao(sim, w, 700, 330);
    const p = sim.ponta, s0 = p.saude;
    for (let t = 0; t < 120; t++) {
      // Mantém água ácida nas células de ar perto da ponta.
      for (const j of p.perto) if (w.mat[j] === M.AR || (w.mat[j] === M.AGUA && w.solk[j] === SOL.ACIDO)) {
        w.mat[j] = M.AGUA; w.wat[j] = P.W_AGUA; w.solk[j] = SOL.ACIDO; w.sol[j] = forte;
      }
      sim.step();
    }
    assert.equal(p.saude < s0, perde, `ácido ${forte}: saúde ${s0} → ${p.saude}`);
  }
});

test('sede: fora da região ativa nada muda; mesma semente e ações, mesmo hash', () => {
  const rodar = () => {
    const { w, sim } = montar();
    regiao(sim, w, 780, 300);
    const fora = { x0: 2, x1: 300, y0: 450, y1: 630 };
    const antes = createHash('sha256');
    for (let y = fora.y0; y <= fora.y1; y++) for (let x = fora.x0; x <= fora.x1; x++) antes.update(Uint8Array.of(w.mat[w.index(x, y)], w.wat[w.index(x, y)]));
    for (let t = 0; t < 200; t++) sim.step();
    tiro(w);
    for (let t = 0; t < 400; t++) sim.step();
    const depois = createHash('sha256');
    for (let y = fora.y0; y <= fora.y1; y++) for (let x = fora.x0; x <= fora.x1; x++) depois.update(Uint8Array.of(w.mat[w.index(x, y)], w.wat[w.index(x, y)]));
    assert.equal(depois.digest('hex'), antes.digest('hex'), 'fora da região');
    return createHash('sha256').update(w.mat).update(w.wat).update(Int32Array.of(sim.ponta.sede)).digest('hex');
  };
  assert.equal(rodar(), rodar());
});
