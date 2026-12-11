import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, COLEMBOLO as K, CARGAS as CG, P } from '../src/sim/params.js';
import { COLOFORO } from '../src/sim/colembolo.js';
import { ESPECIE as E } from '../src/sim/recife.js';

// A dose que vira forma (aprovada pelo Marco em 11/12/2026): no voo é pó de esporo; gruda na primeira
// superfície que toca; 2,5 s depois vira a forma da espécie, que cresce da base à ponta. O
// Trichoderma, um conidióforo do Lote 25 girado pelo apoio; as bactérias, a colônia 'dep' do Lote 27.

const W = 192, H = 96;
// Câmara: chão (y 80+), teto (y < 52, de x 40 em diante) e parede (x 150+); a colônia de munição ao
// lado do colêmbolo (x 92..95, y 68..79).
function arena(e, op = {}) {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  const put = (x, y, m, o = {}) => { const i = w.index(x, y); w.mat[i] = m; w.anchor[i] = m === M.AR ? 0 : 1; w.sol[i] = o.sol ?? 0; w.solk[i] = o.solk ?? 0; w.touch(x, y); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, !x || x === W - 1 || y === H - 1 ? M.PEDRA : M.AR);
  for (let y = 80; y < 95; y++) for (let x = 1; x < 191; x++) put(x, y, M.AGREGADO);
  for (let y = 30; y < 52; y++) for (let x = 40; x < 191; x++) put(x, y, M.AGREGADO);
  for (let y = 52; y < 80; y++) for (let x = 150; x < 191; x++) put(x, y, M.AGREGADO);
  for (let y = 68; y < 80; y++) for (let x = 92; x < 96; x++) put(x, y, M.VIDA, { solk: e, sol: 2 });
  op.antes?.(put);
  w.ledger.gerada = w.totalWater();
  const sim = new Simulation(w, false);
  sim.colocarColembolo({ x: 100, y: 75 });
  return { w, sim };
}
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const roda = (sim, n, cada) => { for (let t = 0; t < n; t++) { sim.step(); cada?.(); } };
const ALVO = { teto: [0, -K.VIDA_V * 2], parede: [K.VIDA_V * 2, -K.VIDA_V], chao: [K.VIDA_V >> 2, 0] };
// Aspira, atira para o lado pedido; devolve o mundo e a colônia da dose.
function atirar(e, lado, op = {}) {
  const { w, sim } = arena(e, op);
  acao(sim, 'ENTRADA', { aspira: true }); roda(sim, 90); acao(sim, 'ENTRADA', { aspira: false }); roda(sim, 2);
  const [vx, vy] = ALVO[lado];
  acao(sim, 'DISPARO', { orgao: COLOFORO, vx, vy });
  return { w, sim };
}
const jato = w => w.cargas.colonias.find(o => o.tipo === 'jato');

test('dose — o pó gruda no teto, na parede e no chão e vira conidióforo (pendente no teto, de lado na parede)', () => {
  for (const [lado, giro] of [['teto', 2], ['parede', 3], ['chao', 0]]) {
    const { w, sim } = atirar(E.TRICHODERMA, lado);
    roda(sim, 40);
    const c = jato(w);
    assert.ok(c && c.po.length > 0, `${lado}: pó grudado`);
    for (const i of c.po) assert.equal(w.anchor[i], 1, `${lado}: o pó fica preso`);
    assert.equal(c.formas.length, 0, `${lado}: ainda é pó`);
    roda(sim, CG.BROTA + CG.CRESCE + 20);
    const p = w.cargas.plantas.find(o => o.viva);
    assert.ok(p, `${lado}: virou forma`);
    assert.equal(p.tipo, 'trichoderma');
    assert.equal(p.giro, giro, `${lado}: giro ${p.giro}`);
    assert.ok(p.alto >= CG.TRICHO_ALTO[0] && p.alto <= CG.TRICHO_ALTO[1], `${lado}: alto ${p.alto}`);
    assert.ok(p.cel.length >= 20, `${lado}: ${p.cel.length} células`);
    // A forma está mesmo na grade e encosta no apoio.
    let cacho = 0;
    for (const i of p.cel) { assert.equal(w.mat[i], M.VIDA); cacho += w.solk[i] === E.TRICHODERMA; }
    assert.ok(cacho > 0, `${lado}: cacho`);
    // No teto a ponta pende para baixo; na parede, sai para o lado.
    const ys = p.cel.map(i => Math.floor(i / W)), xs = p.cel.map(i => i % W);
    if (lado === 'teto') assert.ok(Math.max(...ys) - p.y >= 6, 'pende do teto');
    if (lado === 'parede') assert.ok(p.x - Math.min(...xs) >= 6, 'sai da parede');
    if (lado === 'chao') assert.ok(p.y - Math.min(...ys) >= 6, 'de pé no chão');
  }
});

test('dose — cresce da base à ponta', () => {
  const { w, sim } = atirar(E.TRICHODERMA, 'chao');
  roda(sim, 40);
  let p = null;
  for (let t = 0; t < CG.BROTA + 10 && !p; t++) { sim.step(); p = w.cargas.plantas[0] && w.cargas.plantas[0].cel.length > 3 ? w.cargas.plantas[0] : null; }
  assert.ok(p, 'começou a crescer');
  const topo = () => Math.min(...p.cel.map(i => Math.floor(i / W)));
  const t0 = topo();
  roda(sim, CG.CRESCE);
  assert.ok(topo() < t0, `subiu: ${t0} → ${topo()}`);
  assert.ok(p.y - t0 <= 3, 'as primeiras células são as da base');
});

test('dose — repetida no mesmo ponto deixa o conidióforo mais alto e soma vizinho', () => {
  const { w, sim } = atirar(E.TRICHODERMA, 'chao');
  roda(sim, 40 + CG.BROTA + CG.CRESCE + 10);
  const alto0 = w.cargas.plantas.find(p => p.viva).alto;
  acao(sim, 'DISPARO', { orgao: COLOFORO, vx: K.VIDA_V >> 2, vy: 0 });
  roda(sim, 40 + CG.BROTA + CG.CRESCE + 10);
  const vivas = w.cargas.plantas.filter(p => p.viva);
  assert.ok(vivas.length >= 2, `vizinho: ${vivas.length} conidióforos`);
  assert.ok(Math.max(...vivas.map(p => p.alto)) > alto0, `mais alto: ${alto0} → ${vivas.map(p => p.alto)}`);
  assert.ok(vivas.every(p => p.alto <= CG.TRICHO_TETO));
});

test('dose — Trichoderma depositado a até 14 do Fusarium chega até ele e come; depois de 5 s, nada de Trichoderma fora de conidióforo', () => {
  // Cordão de Fusarium no chão, a ~14 células de onde a dose pousa.
  const { w, sim } = atirar(E.TRICHODERMA, 'chao', { antes: put => { for (let x = 124; x < 150; x++) put(x, 79, M.VIDA, { solk: E.FUSARIUM, sol: 5 }); } });
  const fus = () => { let n = 0; for (let i = 0; i < w.mat.length; i++) n += w.mat[i] === M.VIDA && w.solk[i] === E.FUSARIUM; return n; };
  const f0 = fus();
  roda(sim, 40 + CG.BROTA + 5 * P.TICK_HZ);
  const p0 = w.cargas.plantas.find(p => p.viva);
  assert.ok(p0 && Math.abs(p0.x - 124) <= CG.BUSCA_R + 2, `dose a ${p0 && 124 - p0.x} do Fusarium`);
  roda(sim, 20 * P.TICK_HZ);
  assert.ok(w.cargas.contas.consumidas > 10 && fus() < f0 - 10, `comeu ${w.cargas.contas.consumidas}; Fusarium ${f0} → ${fus()}`);
  // O cordão comido fica murcho, e todo Trichoderma novo está num conidióforo.
  let murcho = 0; for (let i = 0; i < w.mat.length; i++) murcho += w.mat[i] === M.VIDA && w.solk[i] === E.MURCHO;
  assert.ok(murcho > 10, `murcho ${murcho}`);
  const nas = new Set(w.cargas.plantas.filter(p => p.viva).flatMap(p => p.cel));
  for (let i = 0; i < w.mat.length; i++) {
    if (w.mat[i] !== M.VIDA || (w.solk[i] !== E.TRICHODERMA && w.solk[i] !== E.TRICHO_EIXO)) continue;
    const x = i % W, y = Math.floor(i / W);
    if (x >= 92 && x < 96 && y >= 68 && y < 80) continue; // o que sobrou da munição
    assert.ok(nas.has(i), `célula de Trichoderma fora de conidióforo em (${x}, ${y})`);
  }
});

test('dose — as cinco bactérias viram a colônia do Lote 27 (20 a 40 células), no chão e no teto', () => {
  for (const e of [E.SOLUBILIZADORA, E.PSEUDOMONAS, E.BACILLUS, E.DESNITRIFICANTE, E.RIZOBIO]) for (const lado of ['chao', 'teto']) {
    const { w, sim } = atirar(e, lado);
    roda(sim, 40 + CG.BROTA + CG.CRESCE + 20);
    const p = w.cargas.plantas.find(o => o.viva);
    assert.ok(p && p.rasteira && !p.P, `${e} ${lado}: forma`);
    // 20 a 40 células da colônia (algumas colunas sem apoio saem); o rizóbio no teto soma os fios.
    assert.ok(p.cel.length >= 12 && p.cel.length <= (e === E.RIZOBIO ? 100 : 44), `${e} ${lado}: ${p.cel.length} células`);
    const c = jato(w);
    assert.ok(c.celulas.length > 0 && c.celulas.every(i => w.cargas.marca[i] === e), `${e}: a colônia age (marca)`);
  }
});

test('dose — as mesmas ações dão o mesmo resultado', () => {
  const um = () => {
    const { w, sim } = atirar(E.TRICHODERMA, 'parede', { antes: put => { for (let y = 56; y < 80; y++) put(149, y, M.VIDA, { solk: E.FUSARIUM, sol: 5 }); } });
    roda(sim, 600);
    const h = createHash('sha256');
    for (const k of ['mat', 'solk', 'sol', 'cr', 'cg', 'cb']) h.update(w[k]);
    return h.digest('hex') + JSON.stringify(w.cargas.plantas.map(p => [p.x, p.y, p.giro, p.alto, p.cel.length]));
  };
  assert.equal(um(), um());
});
