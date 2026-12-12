import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, LAGO_VIVO, COLEMBOLO as K } from '../src/sim/params.js';
import { gerarFaseAgua, faseAguaOptions } from '../src/sim/fase-agua.js';
import { NADANDO, GRUDADO, SECANDO, ESTOURANDO, SOLTO, MORTO_C } from '../src/sim/cacador.js';
import { AGUA, C_AR } from '../src/sim/colembolo.js';
import { CARGA } from '../src/sim/particles.js';

// Lago vivo, Parte 2: a defesa do colêmbolo (limpar, muda, o tiro de ar e a espoleta de contato).
const KD = LAGO_VIVO.DEFESA, KC = LAGO_VIVO.CACADOR;
const F1 = gerarFaseAgua(1);
const mundo = () => { const w = new World(F1.semente, faseAguaOptions(F1)); return { w, sim: new Simulation(w, false) }; };
const regiao = (sim, x, y) => { const w = sim.world; w.resize(640, 576); w.fx = x; w.fy = y; sim.step(); };
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const passos = (sim, n) => { for (let t = 0; t < n; t++) sim.step(); };
const grudar = (sim, n, x, y) => {
  const out = [];
  for (let k = 0; k < n; k++) { const h = sim.cacadores.novo(sim.world, x, y); h.estado = GRUDADO; h.ponto = [2, 3, 4, 5, 1, 6][k]; h.serialGruda = k + 1; out.push(h); }
  return out;
};

test('defesa: limpar (fora d\'água) derruba um grudado a cada ~0,4 s; no seco, o derrubado seca', () => {
  const { w, sim } = mundo();
  const p = F1.pecas.entrada;
  regiao(sim, p.x, p.y);
  passos(sim, 30);
  sim.cacadores.lista.length = 0;
  const hs = grudar(sim, 3, F1.lago.x, F1.lago.y + 10);
  passos(sim, 2);
  assert.equal(sim.colembolo.peso, 3);
  acao(sim, 'ENTRADA', { limpa: true });
  passos(sim, KD.LIMPA * 3 + 4);
  assert.equal(sim.colembolo.peso, 0, 'os 3 derrubados em ~1,2 s');
  assert.ok(hs.every(h => h.estado === SOLTO || h.estado === SECANDO || h.estado === MORTO_C));
  passos(sim, 60 + KC.SECANDO);
  assert.ok(hs.every(h => h.estado === SECANDO || h.estado === MORTO_C), hs.map(h => h.estado).join());
});

test('defesa: limpar não funciona na água', () => {
  const { w, sim } = mundo();
  const L = F1.lago;
  regiao(sim, L.x, L.y);
  const c = sim.colembolo;
  c.colocar(w, L.x, L.nivel - 1); c.modo = AGUA;
  sim.cacadores.lista.length = 0;
  grudar(sim, 2, L.x, L.y + 10);
  acao(sim, 'ENTRADA', { limpa: true });
  passos(sim, KD.LIMPA * 4);
  assert.equal(c.peso, 2);
});

test('defesa: a muda solta os grudados com a pele, esvazia o plastrão e espera 20 s; a pele atrai', () => {
  const { w, sim } = mundo();
  const L = F1.lago;
  regiao(sim, L.x, L.y);
  const c = sim.colembolo;
  c.colocar(w, L.x, L.nivel - 1); c.modo = AGUA;
  sim.cacadores.lista.length = 0;
  const hs = grudar(sim, 3, L.x, L.y + 10);
  passos(sim, 2);
  assert.equal(c.plastrao.carga, C_AR);
  assert.ok(c.plastrao.ar > 0);
  acao(sim, 'MUDA');
  passos(sim, 3);
  assert.ok(c.pele, 'a pele ficou');
  assert.equal(c.peso, 0, 'nenhum grudado nele');
  assert.ok(hs.every(h => h.estado === GRUDADO && h.naPele), 'os 3 na pele');
  // O plastrão ficou vazio (na superfície ele volta a encher, 1 por tique, como sempre).
  assert.ok(c.plastrao.ar < K.AR_DOSE, `o ar do plastrão foi junto: ${c.plastrao.ar}`);
  // A pele fica no lugar; os grudados nela também, mesmo com ele indo embora.
  const px = c.pele.x >> 8, py = c.pele.y >> 8;
  c.colocar(w, L.x + 60, L.nivel - 1); c.modo = AGUA;
  passos(sim, 30);
  for (const h of hs) assert.ok(Math.abs((h.fx >> 8) - px) <= 13 && Math.abs((h.fy >> 8) - py) <= 7);
  // Um caçador livre perto da pele vai para ela, não para o colêmbolo.
  const livre = sim.cacadores.novo(w, px - 20, py + 6);
  livre.descansa = 0;
  passos(sim, 90);
  assert.ok(livre.estado === GRUDADO && livre.naPele, `o livre: estado ${livre.estado}, na pele ${livre.naPele}`);
  // Mudar de novo antes de 20 s não faz nada.
  const serial = c.pele.serial;
  acao(sim, 'MUDA'); passos(sim, 2);
  assert.equal(c.pele.serial, serial);
  // A pele some em ~6 s e os da pele voltam a nadar.
  passos(sim, KD.PELE);
  assert.equal(c.pele, null);
  assert.ok(hs.every(h => h.estado === NADANDO), hs.map(h => h.estado).join());
  passos(sim, KD.MUDA_ESPERA);
  acao(sim, 'MUDA'); passos(sim, 2);
  assert.ok(c.pele && c.pele.serial === serial + 1, 'depois da espera, muda de novo');
});

test('defesa: o tiro de ar estoura os caçadores livres no raio; os grudados ficam', () => {
  const { w, sim } = mundo();
  const L = F1.lago;
  regiao(sim, L.x, L.y);
  const c = sim.colembolo;
  c.colocar(w, L.x - 80, L.nivel - 1); c.modo = AGUA;
  sim.cacadores.lista.length = 0;
  const g = grudar(sim, 1, L.x, L.y + 10)[0];
  const perto = sim.cacadores.novo(w, L.x + 6, L.nivel + 12), longe = sim.cacadores.novo(w, L.x + 6 + P.EXPLO_RADIUS + 20, L.nivel + 12);
  perto.descansa = longe.descansa = 9999;
  sim.particles.explode(w, L.x, L.nivel + 10, P.EXPLO_ENERGY, P.EXPLO_RADIUS);
  assert.equal(perto.estado, ESTOURANDO);
  assert.notEqual(longe.estado, ESTOURANDO);
  assert.equal(g.estado, GRUDADO);
});

test('defesa: a carga de profundidade estoura ao encostar num caçador', () => {
  const { w, sim } = mundo();
  const L = F1.lago;
  regiao(sim, L.x, L.y);
  sim.cacadores.lista.length = 0;
  const x = L.x;
  // O fundo embaixo de x.
  let fundo = L.nivel + 1;
  while (w.mat[w.index(x, fundo + 1)] === M.AGUA) fundo++;
  assert.ok(fundo - L.nivel > 20, `lago fundo o bastante em ${x}: ${fundo - L.nivel}`);
  const alvo = L.nivel + ((fundo - L.nivel) >> 1);
  const h = sim.cacadores.novo(w, x, alvo);
  h.descansa = 9999; h.estado = GRUDADO; h.ponto = -1; // parado no meio da água (ponto -1: só para não nadar)
  h.estado = NADANDO; h.fx = (x << 8) + 128; h.fy = (alvo << 8) + 128; h.rastro = [[h.fx, h.fy]];
  // Segura o caçador parado: o laço pula enquanto descansa? Não; pomos a carga logo acima dele.
  let explodiu = null;
  const antes = sim.particles.aoExplodir;
  sim.particles.aoExplodir = (ex, ey, e, r) => { explodiu ??= [ex, ey]; antes(ex, ey, e, r); };
  sim.particles.profundas.push({ x, y: alvo - 4, s: 0, a: 0, d: 1, parado: 0, idade: 0, id: 999, fundo: false, bolhas: [] });
  for (let t = 0; t < 60 && !explodiu; t++) sim.step();
  assert.ok(explodiu, 'estourou');
  assert.ok(explodiu[1] < fundo - 3, `estourou no caçador (linha ${explodiu[1]}), não no fundo (${fundo})`);
  assert.equal(h.estado, ESTOURANDO);
});
