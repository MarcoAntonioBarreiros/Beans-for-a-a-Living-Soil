import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, CLIMA } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { balance } from '../src/sim/water.js';
import { experimento } from '../src/sim/bancada-c1.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { capacidadeDeCampo, diaDoRoteiro } from '../src/sim/clima.js';
import { semanaAntes } from '../src/sim/lencol.js';

// C1, Parte C (docs/clima-c1.md): a água que já está no solo. A fase começa com a matriz úmida (a
// semana antes), o lençol suspenso sobre o pé-de-grade e o do fundo, com lagos (água livre nas linhas
// encharcadas); a ação LENCOL sobe e desce cada um; no convencional o pé-de-grade fica logo abaixo da
// camada revolvida; a enxurrada só raspa a casca; o livro-caixa fecha; tudo reproduzível.

const L = CLIMA.LENCOL;
const MATRIZ = new Set([M.AREIA, M.ARGILA, M.ORGANICA, M.AGREGADO, M.COMPACTADO]);
const lencol = (sim, w, n, qual) => sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'LENCOL', x: n, y: qual, raio: 0 });
const celulas = l => l.reduce((t, q) => t + q[2], 0);
const livre = w => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.AGUA && !w.anchor[i]) n++; return n; };

test('C — a fase começa com a água no solo: matriz úmida, lençóis com lagos; os botões sobem e descem; o livro-caixa fecha', () => {
  const fase = gerarFase(1), w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false);
  const cl = sim.clima, lc = cl.lencol, ps = cl.suspenso, F = fase.faixas;
  assert.ok(lc && ps, 'a fase tem o lençol do fundo e o suspenso');
  assert.ok(cl.semana && cl.semana.molhado >= 0 && cl.semana.molhado <= 256, 'a semana antes deu a memória da chuva');
  assert.equal(balance(w), 0, 'o começo entra no livro-caixa (gerada)');
  // Do pé-de-grade para baixo, a matriz está pelo menos na capacidade de campo (C1).
  let n = 0, secas = 0;
  for (let x = 100; x < fase.width - 100; x += 97) for (let y = F.peTopo[x]; y < F.peTopo[x] + 200 && y < fase.height - 1; y += 7) {
    const i = w.index(x, y), m = w.mat[i];
    if (!MATRIZ.has(m)) continue;
    n++; if (w.wat[i] < capacidadeDeCampo(m)) secas++;
  }
  assert.ok(n > 100 && secas === 0, `do pé para baixo, na capacidade de campo (${secas} de ${n} abaixo)`);
  // O suspenso começa com linhas encharcadas e lagos em cima do pé.
  assert.ok(ps.n > 0, `o lençol suspenso começa com ${ps.n} linhas`);
  const lagos0 = ps.lagos(w);
  assert.ok(lagos0.length > 0 && celulas(lagos0) > 500, `lagos sobre o pé (${lagos0.length}, ${celulas(lagos0)} células)`);
  for (const [x, y] of lagos0) assert.ok(y < F.peTopo[x] && y > F.superficie[x], 'o lago fica entre a superfície e o pé');
  // Suspenso +ACAO: mais linhas e mais água livre; −ACAO: volta.
  const n0 = ps.n, f0 = livre(w);
  lencol(sim, w, L.ACAO, 1); sim.step();
  assert.equal(ps.n, Math.min(ps.limite, n0 + L.ACAO), 'o suspenso subiu');
  assert.ok(livre(w) > f0 + 1000, 'os poros acima do pé viraram água livre');
  assert.equal(balance(w), 0, 'a água que sobe vem de fora (adicionada)');
  lencol(sim, w, -L.ACAO, 1); sim.step();
  assert.ok(ps.n <= n0, 'o suspenso desceu');
  // Fundo +ACAO: a fase encharca de baixo para cima.
  const nf = Math.max(0, lc.nivel());
  lencol(sim, w, L.ACAO, 0); sim.step();
  assert.equal(lc.nivel(), nf + L.ACAO, 'o lençol do fundo subiu');
  assert.ok(lc.lagos(w).length > 0, 'a galeria que chega ao fundo vira lago');
  // Temporal sem fim: o livro-caixa segue fechado, e a enxurrada só raspa a casca.
  cl.roteiro = false;
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo: 4, duracao: 0 });
  for (let t = 0; t < 600; t++) sim.step();
  assert.equal(balance(w), 0, 'sob o temporal, o livro-caixa fecha');
  assert.ok(cl.contas.chuva > 0 && cl.contas.escoada > 0, 'choveu e escorreu');
});

test('C4 — no convencional, o pé-de-grade logo abaixo da camada revolvida', () => {
  const conta = f => {
    const F = f.faixas; let pe = 0, n = 0;
    for (let x = 10; x < f.width - 10; x += 5) { const y = F.superficie[x] + F.supProf[x] + 3; n++; if (f.mat[y * f.width + x] === M.COMPACTADO) pe++; }
    return pe / n;
  };
  const conv = conta(gerarFase(1, { manejo: 'convencional' })), direto = conta(gerarFase(1));
  assert.ok(conv > 0.5, `convencional: ${Math.round(conv * 100)}% das colunas com o pé logo abaixo da camada`);
  assert.ok(direto < 0.05, `direto: ${Math.round(direto * 100)}% (o pé é fundo)`);
});

test('C1 — a semana antes: o pé que deixa passar menos segura mais água suspensa', () => {
  const a = semanaAntes(1, CLIMA.DIA, diaDoRoteiro, L.PE[0]), b = semanaAntes(1, CLIMA.DIA, diaDoRoteiro, L.PE[1]);
  assert.deepEqual(a, semanaAntes(1, CLIMA.DIA, diaDoRoteiro, L.PE[0]), 'reproduzível');
  assert.ok(b.suspensa >= a.suspensa, `convencional ${b.suspensa} ≥ direto ${a.suspensa}`);
  assert.ok(a.subsolo >= b.subsolo, `o direto manda mais para o subsolo (${a.subsolo} ≥ ${b.subsolo})`);
});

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

test('C2 — bancada lencol: subir encharca de baixo para cima; o subsolo drena e ele desce devagar', () => {
  const c = montar('lencol'), lc = c.sim.clima.lencol;
  roda(c, 10);
  const f0 = livre(c.w);
  botao(c, 'Subir'); roda(c, 2);
  assert.equal(lc.nivel(), L.ACAO, 'subiu ACAO linhas');
  assert.ok(livre(c.w) > f0, 'os poros abaixo do nível viraram água livre');
  roda(c, 900);
  assert.ok(lc.nivel() < L.ACAO, `desceu devagar (${lc.nivel()})`);
  assert.equal(balance(c.w), 0);
});

test('C3/C4 — bancada suspenso: o lençol sobre o pé, a enxurrada pelos lados, a casca raspada só em cima', () => {
  const c = montar('suspenso'), cl = c.sim.clima, ps = cl.suspenso;
  roda(c, 10);
  botao(c, 'Suspenso: subir'); roda(c, 2);
  assert.ok(ps.n >= 10 && ps.lagos(c.w).length > 0, `o suspenso subiu (${ps.n}) com lagos`);
  // A erosão não passa das EROSAO_PROF primeiras linhas: a orgânica e a argila logo abaixo da casca ficam
  // (quase toda: perto do buraco a orgânica solta pode boiar e a água descer no lugar, pelo fluido).
  const fundas = [];
  for (let x = 2; x < c.w.width - 2; x++) {
    const s = cl.sup[x]; if (!s) continue;
    for (let y = s + L.EROSAO_PROF; y < s + L.EROSAO_PROF + 10; y++) { const i = c.w.index(x, y); if (c.w.mat[i] === M.ORGANICA || c.w.mat[i] === M.ARGILA) fundas.push(i); }
  }
  botao(c, 'Temporal'); roda(c, 900);
  assert.ok(cl.contas.escoada > 0, 'a enxurrada escorreu');
  const foram = fundas.filter(i => c.w.mat[i] === M.AGUA || c.w.mat[i] === M.AR).length;
  assert.ok(fundas.length > 200 && foram <= fundas.length / 5, `abaixo da casca, ${foram} de ${fundas.length} viraram água ou ar`);
  assert.equal(balance(c.w), 0);
});

test('C — reproduzível: a mesma bancada com os mesmos botões dá a mesma grade', () => {
  const rodar = () => {
    const c = montar('suspenso');
    botao(c, 'Suspenso: subir'); botao(c, 'Temporal'); roda(c, 400);
    return createHash('sha256').update(c.w.mat).update(new Uint8Array(c.w.wat.buffer)).digest('hex');
  };
  assert.equal(rodar(), rodar());
});
