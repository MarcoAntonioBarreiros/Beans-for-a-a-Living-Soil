import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, LAGO_VIVO } from '../src/sim/params.js';
import { gerarFaseAgua, faseAguaOptions, FUN } from '../src/sim/fase-agua.js';
import { NADANDO, GRUDADO, SECANDO, MORTO_C, PONTOS } from '../src/sim/cacador.js';
import { AGUA } from '../src/sim/colembolo.js';

// Lago vivo, Parte 1: o nematoide caçador (Lote 28) da fase da água.
const KC = LAGO_VIVO.CACADOR;
const F1 = gerarFaseAgua(1);
const mundo = (f = F1) => { const w = new World(f.semente, faseAguaOptions(f)); return { w, sim: new Simulation(w, false) }; };
const regiao = (sim, x, y) => { const w = sim.world; w.resize(640, 576); w.fx = x; w.fy = y; sim.step(); };
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
// O colêmbolo cai no braço oeste, em cima do grupo, e nada para a esquerda.
function noGrupo(f = F1) {
  const { w, sim } = mundo(f), a = f.alvos.cacadores;
  regiao(sim, a.x, a.y);
  acao(sim, 'IR', { x: a.x, y: a.y });
  return { w, sim };
}
const passos = (sim, n, cada) => { for (let t = 0; t < n; t++) { if (cada) cada(t); sim.step(); } };

test('caçadores: só na água do lago, fundos, o grupo no braço oeste; o gargalo e o funil sem nenhum', () => {
  for (const f of [F1, gerarFaseAgua(3)]) {
    const W = f.width, L = f.lago, B = f.braco;
    assert.ok(f.cacadores.length >= KC.GRUPO[0], `semente ${f.semente}: ${f.cacadores.length} caçadores`);
    let braco = 0;
    for (const { x, y } of f.cacadores) {
      const i = y * W + x;
      assert.equal(f.mat[i], M.AGUA, `(${x}, ${y}) fora d'água`);
      assert.equal(f.funcao[i], FUN.LAGO, `(${x}, ${y}) fora do lago (função ${f.funcao[i]})`);
      assert.ok(y - f.lago.nivel >= KC.FUNDO, `(${x}, ${y}) raso demais`);
      const noLago = ((x - L.x) / L.rx) ** 2 + ((y - L.y) / L.ry) ** 2 <= 1;
      if (!noLago && ((x - B.x) / B.rx) ** 2 + ((y - B.y) / B.ry) ** 2 <= 1.1) braco++;
    }
    assert.ok(braco >= KC.GRUPO[0] && braco <= KC.GRUPO[1], `semente ${f.semente}: ${braco} no braço`);
    assert.ok(f.alvos.cacadores, 'o "ir" dos caçadores');
  }
});

test('caçadores: as mesmas ações dão o mesmo resultado', () => {
  const rodar = () => {
    const { sim } = noGrupo();
    passos(sim, 240, t => { if (t === 30) acao(sim, 'ENTRADA', { mx: -1 }); });
    return JSON.stringify(sim.cacadores.lista.map(c => [c.fx, c.fy, c.ang, c.estado, c.ponto])) + sim.colembolo.x + ',' + sim.colembolo.y + ',' + sim.colembolo.integ;
  };
  assert.equal(rodar(), rodar());
});

test('caçadores: sentem o colêmbolo na água, grudam (até MAX), pesam, afundam com AFUNDA e sugam a vida', () => {
  const { w, sim } = noGrupo();
  const c = sim.colembolo, nivel = F1.lago.nivel;
  let maxPeso = 0, yAfundou = -1;
  passos(sim, 300, t => {
    if (t === 30) acao(sim, 'ENTRADA', { mx: -1 });
    maxPeso = Math.max(maxPeso, c.peso);
    if (c.peso >= KC.AFUNDA && c.modo === AGUA && yAfundou < 0) yAfundou = w.tick;
  });
  assert.ok(maxPeso >= KC.AFUNDA, `peso máximo ${maxPeso}`);
  assert.ok(maxPeso <= KC.MAX);
  assert.ok(c.cy >= nivel + 8, `com ${c.peso} grudados ele afundou: centro na linha ${c.cy}, superfície ${nivel}`);
  assert.ok(c.integ < 10000 && c.integ > 0, `integridade ${c.integ}`);
  // Os pontos ocupados ficam afastados (PONTO_DIST em quadras).
  const p = sim.cacadores.lista.filter(h => h.estado === GRUDADO).map(h => PONTOS[h.ponto]);
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++)
    assert.ok(Math.abs(p[i][0] - p[j][0]) + Math.abs(p[i][1] - p[j][1]) >= KC.PONTO_DIST);
});

test('caçadores: com 3 grudados ele boia mais fundo; com 4, afunda', () => {
  const linha = n => {
    const { w, sim } = mundo();
    const L = F1.lago;
    regiao(sim, L.x, L.y);
    const c = sim.colembolo;
    c.colocar(w, L.x, F1.lago.nivel - 1);
    c.modo = AGUA;
    sim.cacadores.lista.length = 0;
    // Os grudados (sem caça: o colêmbolo não nada).
    for (let k = 0; k < n; k++) { const h = sim.cacadores.novo(w, L.x, L.y + 10); h.estado = GRUDADO; h.ponto = [2, 3, 4, 5][k]; }
    passos(sim, 150);
    return c.cy;
  };
  const y0 = linha(0), y3 = linha(3), y4 = linha(4);
  assert.ok(y3 > y0, `3 grudados: centro ${y3}, sem nenhum ${y0}`);
  assert.ok(y3 - y0 <= 4, `3 grudados ainda boiam: ${y3} contra ${y0}`);
  assert.ok(y4 >= y0 + 8, `4 grudados afundam: ${y4} contra ${y0}`);
});

test('caçadores: grudado fora d\'água seca e cai em ~5 s; não sai da água sozinho', () => {
  const { w, sim } = mundo();
  const p = F1.pecas.entrada;
  regiao(sim, p.x, p.y);
  const c = sim.colembolo;
  sim.cacadores.lista.length = 0;
  const h = sim.cacadores.novo(w, F1.lago.x, F1.lago.y + 10);
  h.estado = GRUDADO; h.ponto = 3;
  passos(sim, KC.SECA - 5);
  assert.equal(h.estado, GRUDADO);
  passos(sim, 10);
  assert.equal(h.estado, SECANDO);
  passos(sim, KC.SECANDO + 5);
  assert.ok(!sim.cacadores.lista.includes(h) || h.estado === MORTO_C);
  assert.equal(c.peso, 0);
  // Os livres continuam na água boa.
  const { sim: s2 } = noGrupo();
  passos(s2, 300);
  for (const k of s2.cacadores.lista) if (k.estado === NADANDO) assert.equal(s2.world.mat[s2.world.index(k.fx >> 8, k.fy >> 8)], M.AGUA);
});
