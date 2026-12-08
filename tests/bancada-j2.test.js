import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, SOL, COLEMBOLO as K } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { EXPERIMENTOS, experimento } from '../src/sim/bancada-j2.js';
import { ESPECIE } from '../src/sim/recife.js';
import { PLASTRAO } from '../src/sim/colembolo.js';

// Bancada do J2 (?cena=j2): cada experimento mostra o que diz o texto dele, com o controle ao lado.
// As ações entram como entram pelos botões (no tique seguinte, pela fila de ações).

const montar = id => {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
// Roda n tiques; plano = [[tique, índice do botão]].
const roda = ({ b, w, sim }, n, plano = [], cada) => {
  for (let t = 0; t < n; t++) {
    for (const [tique, k] of plano) if (tique === w.tick) for (const a of b.acoes[k].gerar(w.tick + 1)) sim.actions.enqueue(a);
    sim.step();
    cada?.();
  }
};
const chamas = (w, x0, x1) => w.fire.flames.reduce((n, i) => n + (w.fire.heat[i] > 0 && i % w.width >= x0 && i % w.width <= x1), 0);
const conta = (w, x0, x1, f) => { let n = 0; for (let y = 0; y < w.height; y++) for (let x = x0; x <= x1; x++) n += f(w.index(x, y)) | 0; return n; };
const soluto = (w, x0, x1, k) => conta(w, x0, x1, i => w.mat[i] === M.AGUA && w.solk[i] === k ? w.sol[i] : 0);

test('bancada J2 — cada experimento monta uma cena válida (blocos de 16, paleta de tudo, texto)', () => {
  for (const e of EXPERIMENTOS) {
    const { scene } = e.montar();
    assert.equal(scene.width % 16, 0, e.id); assert.equal(scene.height % 16, 0, e.id);
    for (let i = 0; i < scene.mat.length; i++) if (scene.mat[i] !== M.AR) assert.ok(scene.palette[scene.mat[i]]?.length, `${e.id}: sem cor para o material ${scene.mat[i]}`);
    assert.ok(e.observar.length > 40 && e.nome, e.id);
  }
});

test('bancada J2 — fogo-fátuo: só o bolsão com fosfina acende ao abrir', () => {
  const c = montar('fatuo'), { w, sim } = c;
  let esq = 0, dir = 0;
  roda(c, 30); assert.equal(sim.reactions.counts.fatuo, 0, 'fechado, nada acende');
  roda(c, 400, [[30, 0]], () => { esq += chamas(w, 1, 78); dir += chamas(w, 81, 158); });
  assert.ok(sim.reactions.counts.fatuo > 20 && esq > 100, `fátuo ${sim.reactions.counts.fatuo}, chamas ${esq}`);
  assert.equal(dir, 0, 'o metano sozinho não acende');
  assert.ok(w.gasLedger.escapou > 50, 'o metano saiu para o ar');
});

test('bancada J2 — CO₂ apaga a palha em brasa; o controle segue queimando', () => {
  const c = montar('fogo'), { w } = c;
  roda(c, 330, [[30, 0], [90, 1]]);
  const palha = (x0, x1) => conta(w, x0, x1, i => w.mat[i] === M.ORGANICA);
  assert.equal(chamas(w, 82, 155), 0, 'com CO₂, apagou');
  assert.ok(palha(82, 155) > palha(4, 77) + 100, `palha: com CO₂ ${palha(82, 155)}, controle ${palha(4, 77)}`);
});

test('bancada J2 — P: a pluma some sobre o óxido e fica sobre a pedra; o ácido tira Fe do óxido', () => {
  const c = montar('fosforo'), { w } = c;
  const p0 = soluto(w, 12, 72, SOL.FOSFATO);
  roda(c, 400);
  assert.ok(soluto(w, 12, 72, SOL.FOSFATO) < p0 * 0.3, `óxido: ${soluto(w, 12, 72, SOL.FOSFATO)} de ${p0}`);
  assert.equal(soluto(w, 88, 148, SOL.FOSFATO), p0, 'pedra: o P fica na água');
  roda(c, 300, [[w.tick, 0]]);
  assert.ok(soluto(w, 12, 72, SOL.FERRO) > 1000, `Fe na água: ${soluto(w, 12, 72, SOL.FERRO)}`);
  // O P que o ácido solta não volta para o óxido (decisão do Marco): segue na água depois.
  const p1 = soluto(w, 12, 72, SOL.FOSFATO);
  assert.ok(p1 > 2000, `P solto pelo ácido: ${p1}`);
  roda(c, 500);
  assert.ok(soluto(w, 12, 72, SOL.FOSFATO) > p1 * 0.9, `P na água depois: ${soluto(w, 12, 72, SOL.FOSFATO)} de ${p1}`);
});

test('bancada J2 — pioverdina apaga com o Fe; a água pura só dilui', () => {
  const c = montar('pioverdina'), { w } = c;
  const v0 = soluto(w, 88, 148, SOL.PIOVERDINA);
  roda(c, 600, [[10, 0]]);
  assert.equal(soluto(w, 88, 148, SOL.PIOVERDINA), v0, 'controle: a pioverdina continua toda na água');
  assert.ok(soluto(w, 12, 72, SOL.PIOVERDINA) < v0 * 0.25, `com Fe: ${soluto(w, 12, 72, SOL.PIOVERDINA)} de ${v0}`);
});

test('bancada J2 — bolsão anóxico: nada antes da chuva; depois, gás nos dois e fosfina só com P', () => {
  const c = montar('anoxico'), { w, sim } = c;
  roda(c, 300);
  assert.equal(sim.anoxia.counts.metano + sim.anoxia.counts.co2, 0, 'sem chuva, sem gás');
  const lados = [{}, {}], orig = sim.anoxia.produzir.bind(sim.anoxia);
  sim.anoxia.produzir = (w2, i, x, y) => { orig(w2, i, x, y); const l = lados[x < 80 ? 0 : 1]; l[w.solk[i]] = (l[w.solk[i]] ?? 0) + 1; };
  roda(c, 1200, [[w.tick, 0]]);
  for (const l of lados) assert.ok((l[0] ?? 0) > 20 && (l[SOL.CO2] ?? 0) > 20, `metano e CO₂ nos dois: ${JSON.stringify(lados)}`);
  assert.ok((lados[0][SOL.FOSFINA] ?? 0) > 5, `fosfina com P: ${JSON.stringify(lados)}`);
  assert.equal(lados[1][SOL.FOSFINA] ?? 0, 0, 'sem P, sem fosfina');
});

test('bancada J2 — manejo: na chuva forte o convencional empoça e perde agregado; o direto não', () => {
  const c = montar('manejo'), { w } = c;
  const lados = [[2, 78], [81, 157]], ag = ([a, b]) => conta(w, a, b, i => w.mat[i] === M.AGREGADO);
  const ag0 = lados.map(ag);
  // O mesmo trecho da fase (no convencional, o pé-de-grade raso troca agregado por compactado: C4).
  const matriz = ([a, b]) => conta(w, a, b, i => w.mat[i] === M.AGREGADO || w.mat[i] === M.COMPACTADO);
  assert.equal(matriz(lados[0]), matriz(lados[1]), 'o mesmo trecho da fase');
  roda(c, 900, [[30, 0]]);
  const poca = ([a, b]) => conta(w, a, b, i => w.mat[i] === M.AGUA);
  assert.ok(poca(lados[1]) > 3 * poca(lados[0]), `água solta: direto ${poca(lados[0])}, convencional ${poca(lados[1])}`);
  assert.ok(ag(lados[1]) < ag0[1] - 50 && ag(lados[0]) > ag0[0] - 10, `agregados: direto ${ag(lados[0])}, convencional ${ag(lados[1])} (de ${ag0[1]})`);
});

test('bancada J2 — colônias: uma de cada tipo do arsenal, na caixa marcada', () => {
  const { alvos, scene } = experimento('colonias').montar();
  assert.deepEqual(alvos.map(a => a.tipo), ['rizobio', 'solubilizadora', 'pseudomonas', 'bacillus', 'desnitrificante']);
  for (const a of alvos) {
    const e = ESPECIE[a.tipo.toUpperCase()], [x0, y0, x1, y1] = a.caixa;
    let n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * scene.width + x; n += scene.mat[i] === M.VIDA && scene.solk[i] === e; }
    assert.ok(n > 5, `${a.tipo}: ${n} células na caixa`);
  }
});

test('bancada J2 — determinismo: mesmos botões nos mesmos tiques, mesmo resultado', () => {
  const hash = () => {
    const c = montar('fatuo');
    roda(c, 200, [[20, 0]]);
    const h = createHash('sha256');
    for (const l of [c.w.mat, c.w.sol, c.w.solk]) h.update(l);
    return h.digest('hex') + JSON.stringify(c.w.gasLedger);
  };
  assert.equal(hash(), hash());
});

// Parte B: o colêmbolo entra como entra pelo controle (ações COL no tique seguinte).
const col = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const passo = (sim, n) => { for (let t = 0; t < n; t++) sim.step(); };
const ir = (sim, x) => {
  const c = sim.colembolo;
  for (let t = 0; t < 900 && Math.abs(x - c.cx) > 1; t++) { col(sim, 'ENTRADA', { mx: Math.sign(x - c.cx) }); sim.step(); }
  col(sim, 'ENTRADA', {}); passo(sim, 20);
};
const segura = (sim, botao, n) => { col(sim, 'ENTRADA', { [botao]: true }); passo(sim, n); col(sim, 'ENTRADA', {}); sim.step(); };
const botao = ({ b, w, sim }, k) => { for (const a of b.acoes[k].gerar(w.tick + 1)) sim.actions.enqueue(a); };
const vivas = (w, e) => conta(w, 1, w.width - 2, i => w.mat[i] === M.VIDA && w.solk[i] === e);

test('bancada J2 B — gases: o CO₂ aspirado no poço, disparado na fogueira acesa, apaga; a outra queima', () => {
  const c = montar('gases'), { w, sim } = c, [[a0, a1], [b0, b1]] = [[120, 128], [144, 152]];
  const palha = (x0, x1) => conta(w, x0, x1, i => w.mat[i] === M.ORGANICA);
  const p0 = palha(a0, a1);
  passo(sim, 20); ir(sim, 33); segura(sim, 'aspira', 80);
  assert.equal(sim.colembolo.plastrao.carga, 6, 'CO₂ no plastrão');
  ir(sim, 108); botao(c, 1); passo(sim, 30);
  assert.ok(chamas(w, a0 - 1, a1 + 1) > 5 && chamas(w, b0 - 1, b1 + 1) > 5, 'as duas acesas');
  for (const t of [0, 10]) { passo(sim, t); col(sim, 'DISPARO', { orgao: PLASTRAO, vx: Math.round(K.GAS_V * 0.95), vy: Math.round(K.GAS_V * 0.3) }); }
  passo(sim, 300);
  assert.equal(chamas(w, a0 - 1, a1 + 1), 0, 'a do CO₂ apagou');
  assert.ok(palha(a0, a1) > p0 - 5 && palha(b0, b1) < 3, `palha: com CO₂ ${palha(a0, a1)}, controle ${palha(b0, b1)} (de ${p0})`);
  assert.equal(sim.colembolo.morto, 0, 'de longe, o colêmbolo não morre');
});

test('bancada J2 B — rizóbio: no trecho velho, nada; na zona jovem, nódulo que cresce; o ácido mata', () => {
  const c = montar('rizobio'), { w, sim } = c;
  passo(sim, 20); ir(sim, 6); segura(sim, 'aspira', 60);
  ir(sim, 50); segura(sim, 'esfrega', 60); passo(sim, 60);
  assert.equal(w.cargas.nodulos.length, 0, 'raiz velha não noduliza');
  ir(sim, 120); segura(sim, 'esfrega', 60); ir(sim, 30);
  assert.equal(w.cargas.nodulos.length, 1, 'um nódulo na zona jovem');
  passo(sim, 960);
  assert.ok(w.cargas.nodulos[0].estagio >= 1 && w.cargas.nodulos[0].estado === 0, `jovem e ativo: ${JSON.stringify(w.cargas.nodulos[0])}`);
  botao(c, 0); passo(sim, 700);
  assert.equal(w.cargas.nodulos[0].estado, 2, 'o ácido mata');
});

test('bancada J2 B — Fusarium: com Trichoderma esfregado, a raiz ferida sobrevive; o controle apodrece e morre', () => {
  const c = montar('fusarium'), { w, sim } = c;
  passo(sim, 20); ir(sim, 6); segura(sim, 'aspira', 60);
  ir(sim, 49); segura(sim, 'esfrega', 90); ir(sim, 20);
  assert.ok(w.cargas.contas.consumidas > 10, `o Trichoderma comeu ${w.cargas.contas.consumidas}`);
  passo(sim, 300); botao(c, 0); passo(sim, 600);
  const [tratada, controle] = sim.raizes.ramos;
  assert.equal(tratada.estado, 0, 'a tratada vive');
  assert.ok(controle.estado !== 0, 'o controle morre');
});

test('bancada J2 B — recife: o tiro de ar espalha o Fusarium em colônias novas; o fogo queima; o ácido desbota e solta Fe', () => {
  { const c = montar('recife'), { w, sim } = c, f0 = vivas(w, ESPECIE.FUSARIUM);
    passo(sim, 20); ir(sim, 60);
    col(sim, 'DISPARO', { orgao: PLASTRAO, vx: K.AR_V, vy: Math.round(-0.15 * K.AR_V) }); passo(sim, 800);
    assert.ok(sim.recife.novas >= 5 && vivas(w, ESPECIE.FUSARIUM) > 2 * f0, `novas ${sim.recife.novas}, Fusarium ${vivas(w, ESPECIE.FUSARIUM)} de ${f0}`); }
  { const c = montar('recife'), { sim } = c; passo(sim, 20); botao(c, 1); passo(sim, 240);
    assert.ok((sim.reactions.counts.vidaQueimada ?? 0) > 20, `queimadas ${sim.reactions.counts.vidaQueimada}`); }
  { const c = montar('recife'), { w, sim } = c; passo(sim, 20); botao(c, 0); passo(sim, 300);
    assert.ok(sim.reactions.counts.desbota > 20 && soluto(w, 1, w.width - 2, SOL.FERRO) > 500, `desbota ${sim.reactions.counts.desbota}, Fe ${soluto(w, 1, w.width - 2, SOL.FERRO)}`); }
});

test('bancada J2 B — ciclo: o óxido prende o P; a solubilizadora o devolve com o Fe; a pioverdina captura o Fe', () => {
  const c = montar('ciclo'), { w, sim } = c, tanques = [[70, 88], [118, 136]];
  passo(sim, 400);
  const p = ([a, b]) => soluto(w, a, b, SOL.FOSFATO), fe = ([a, b]) => soluto(w, a, b, SOL.FERRO);
  assert.ok(p(tanques[0]) < 400 && p(tanques[1]) < 400, `P preso: ${p(tanques[0])} · ${p(tanques[1])}`);
  const dep = (e, xs) => { const o = w.cargas.nova(w, e, 3, 'jato'); for (const x of xs) w.cargas.por(w, o, x, w.cargas.afundar(w, x, 44)); };
  dep(ESPECIE.SOLUBILIZADORA, [71, 72, 73, 74, 75, 76]); passo(sim, 600);
  assert.ok(p(tanques[0]) > 1000 && fe(tanques[0]) > 1000, `tratado: P ${p(tanques[0])}, Fe ${fe(tanques[0])}`);
  assert.ok(p(tanques[1]) < 400 && fe(tanques[1]) === 0, 'o controle segue preso');
  dep(ESPECIE.PSEUDOMONAS, [83, 84, 85, 86, 87, 88]); passo(sim, 150);
  assert.ok(w.solutos.feCapturado > 300, `Fe capturado ${w.solutos.feCapturado}`);
});
