import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, RAIZ_VIVA, ARGILA_EXP, NEMATOIDE } from '../src/sim/params.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { balance } from '../src/sim/water.js';
import { NADANDO, ENROLADO, FIXO, J2, BACTERIVORO } from '../src/sim/nematoide.js';

// G4 — o espaço vivo: minhocas que cavam e devolvem o solo em coprólito, raiz que morre e vira
// canal, nematoides que só andam molhados e argila que fecha as fendas com a chuva. A planta da P1 nasce
// na partida; estes testes abrem a fase com ela no dia 14 (DIA, sem mexer na umidade), com raiz para
// morrer e pontas para o J2.
const DIA = 14;

const estado = (w, sim) => {
  const h = createHash('sha256');
  for (const layer of [w.mat, w.wat, w.cr, w.cg, w.cb, w.anchor]) h.update(layer);
  h.update(JSON.stringify(sim.nematoides.lista.map(n => [n.x, n.y, n.dir, n.estado])));
  h.update(JSON.stringify([...sim.raizes.feridas]));
  return h.digest('hex');
};

test('G4 — uma partida de 70 s: conservação, galeria aberta, canal no tempo, nematoides só na água, argila', () => {
  const fase = gerarFase(3);
  const w = new World(fase.semente, faseOptions(fase, { dia: DIA })), sim = new Simulation(w, false);
  // C1: a chuva vem pelo clima (forte, do tique 1 ao CHUVA), sem o roteiro de safra por cima.
  sim.clima.roteiro = false;
  const b0 = balance(w), mh = sim.minhocas, rz = sim.raizes, nm = sim.nematoides, ar = sim.argila;
  // Os parasitas de planta (J2 e machos); os bacterívoros do E1 vêm à parte (NEMATOIDE.BACT_N).
  const parasitas = nm.lista.filter(n => n.tipo !== BACTERIVORO).length;
  assert.ok(parasitas >= 10 && parasitas <= 30, `${parasitas} nematoides parasitas`);
  assert.equal(nm.lista.length - parasitas, NEMATOIDE.BACT_N, 'bacterívoros do E1');
  assert.ok(ar.fendas.length > 0, 'a semente 3 tem bolsão de argila expansiva');
  const primeira = rz.agenda[0].ramo, canal = RAIZ_VIVA.MORTE_INICIO + RAIZ_VIVA.DECOMPOE + 3;
  const CHUVA = 600, FIM = 2100;
  let fechadas = 0;
  // Sem água, todo nematoide está enrolado.
  sim.step();
  for (const n of nm.lista) if (!nm.molhado(w, n.y * w.width + n.x)) assert.equal(n.estado, ENROLADO);
  // C1 (B2): a endógica é um evento da chuva; antes dela, não está na fase.
  const e = mh.endogica;
  assert.equal(e.n, 0, 'sem chuva, a endógica não vem');
  for (let t = 1; t <= FIM; t++) {
    if (t === 1) sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo: 3, duracao: CHUVA - 1 });
    if (t === CHUVA) fechadas = ar.fechadas();
    sim.step();
    if (t % 50 === 0) for (const n of nm.lista) {
      const i = n.y * w.width + n.x, m = w.mat[i];
      assert.ok(m === M.AR || m === M.AGUA, `t${w.tick}: nematoide ${n.id} dentro de sólido (${m})`);
      if (n.estado === NADANDO) assert.ok(nm.molhado(w, i), `t${w.tick}: nematoide ${n.id} nadando sem água`);
    }
    if (t === canal) {
      assert.equal(primeira.estado, 2, 'a primeira lateral virou canal');
      // P1: as células da base que o eixo tomou ao engrossar (dono = outro ramo) continuam raiz viva dele.
      for (const i of primeira.celulas) if (!rz.dono[i] || rz.dono[i] === primeira.id + 1) assert.notEqual(w.mat[i], M.RAIZ, `sem raiz no canal em (${i % w.width}, ${Math.floor(i / w.width)})`);
      assert.ok(primeira.celulas.some(i => w.mat[i] === M.AR), 'o miolo abriu');
      assert.ok(primeira.micelio > 0, 'o micélio cresceu na raiz morta');
    }
    if (t === canal - 60) assert.equal(primeira.estado, 1, 'antes do tempo ainda é raiz morta');
  }
  // A endógica veio com a chuva e está atravessando. Ao sumir (o fim do evento), o túnel inteiro fecha
  // em coprólito e não sobra corpo dela na grade; a matéria se conserva (comido = coprólito + intestino).
  assert.ok(e.evento && e.chuvaVista === 1 && e.n > 0, 'a endógica veio com a chuva');
  assert.ok(mh.comido > 1000, `comido: ${mh.comido}`);
  e.sumir(w, mh);
  const daAnecica = new Set(mh.anecica.corpo.subarray(0, mh.anecica.n));
  let orfas = 0;
  for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.CORPO && !daAnecica.has(i)) orfas++;
  assert.equal(orfas, 0, 'corpo da endógica que ficou na grade');
  assert.equal(mh.comido, mh.depositado + mh.intestino(), 'comido = coprólito + intestino');
  assert.ok(mh.depositado > 1000, `coprólito depositado: ${mh.depositado}`);
  // Água: o balanço não muda (intestino, palha, micélio, chuva na fenda e evaporação entram nele).
  assert.equal(balance(w) - b0, 0, 'balanço de água');
  // A galeria da anécica fica aberta: a linha do centro só tem ar, água ou o corpo dela.
  const tr = fase.trilha;
  for (let k = 0; k < tr.length; k += 2) {
    const x = tr[k], y = tr[k + 1];
    if (y <= fase.faixas.superficie[x] || y >= w.height - 1) continue;
    const m = w.mat[y * w.width + x];
    assert.ok(m === M.AR || m === M.AGUA || m === M.CORPO || m === M.GAS, `galeria fechada em (${x}, ${y}): ${m}`);
  }
  // Argila: fechou fendas com a chuva e reabriu ao secar.
  assert.ok(fechadas >= 0.25, `fendas fechadas com a chuva: ${fechadas}`);
  assert.ok(FIM - CHUVA > ARGILA_EXP.SECA, 'tempo para secar');
  assert.equal(ar.fechadas(), 0, 'as fendas reabriram ao secar');
});

test('G4 — com água no poro, o J2 nada até a ponta da raiz e se fixa (ferida); sem água, enrola', () => {
  const fase = gerarFase(3);
  const w = new World(fase.semente, faseOptions(fase, { dia: DIA })), sim = new Simulation(w, false), nm = sim.nematoides, W = w.width;
  // Um J2 perto de uma ponta: o poro entre ele e a ponta fica cheio d'água (poro alagado). A ponta tem
  // de estar na grade (P1: a que passa por cima de outra raiz ou da rede aberta é só desenho ali).
  const naGrade = r => {
    const e = r.eixo, n = e.length >> 1, x = e[2 * n - 2], y = e[2 * n - 1], d = r.raio + 3;
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) { const i = w.index(x + dx, y + dy); if (w.mat[i] === M.RAIZ && sim.raizes.dono[i] === r.id + 1) return true; }
    return false;
  };
  let j2 = null, campo = null;
  for (const n of nm.lista) {
    if (n.tipo !== J2) continue;
    nm.procurar(w, n);
    if (n.alvo >= 0 && naGrade(sim.raizes.ramos[n.alvo])) { j2 = n; campo = nm.campo(w, sim.raizes.ramos[n.alvo]); break; }
  }
  assert.ok(j2, 'algum J2 sente o exsudato de uma ponta');
  const d0 = nm.lerCampo(campo, w, j2.y * W + j2.x), poro = [];
  for (let j = 0; j < campo.dist.length; j++) {
    if (campo.dist[j] > d0 + 8) continue;
    const i = (campo.y0 + Math.floor(j / campo.lw)) * W + campo.x0 + j % campo.lw;
    if (w.mat[i] === M.AR) { w.mat[i] = M.AGUA; w.wat[i] = P.W_AGUA; w.anchor[i] = 0; poro.push(i); }
  }
  // Parte C: fora da região, o poro alagado drena pela coluna (antes a água ficava parada); aqui ele
  // fica cheio, como numa chuva que continua.
  const alagar = () => { for (const i of poro) { if (w.mat[i] === M.AR) { w.mat[i] = M.AGUA; w.anchor[i] = 0; } if (w.mat[i] === M.AGUA) w.wat[i] = P.W_AGUA; } };
  sim.step();
  assert.equal(j2.estado, NADANDO, 'na água, nada');
  for (let t = 0; t < 3000 && j2.estado !== FIXO; t++) { alagar(); sim.step(); }
  assert.equal(j2.estado, FIXO, `o J2 chegou à ponta (distância ${d0})`);
  assert.ok(sim.raizes.feridas.has(j2.ferida), 'a raiz foi marcada como ferida');
  assert.equal(w.mat[j2.ferida], M.RAIZ);
});

test('G4 — a mesma semente dá a mesma partida viva', () => {
  const fase = gerarFase(7);
  const rodar = () => {
    const w = new World(fase.semente, faseOptions(fase, { dia: DIA })), sim = new Simulation(w, false);
    sim.actions.enqueue({ tique: 5, ferramenta: 'CHUVA', x: 0, y: 0, raio: 6 });
    for (let t = 0; t < 500; t++) sim.step();
    return estado(w, sim);
  };
  assert.equal(rodar(), rodar());
});
