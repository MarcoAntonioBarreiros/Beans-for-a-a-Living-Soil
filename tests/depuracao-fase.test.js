import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, COLEMBOLO as K } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { ESPECIE } from '../src/sim/recife.js';
import { BACTERIVORO } from '../src/sim/nematoide.js';
import { CISTO, ENCISTANDO, AMEBA, CILIADO, TESTACEA } from '../src/sim/protozoarios.js';
import { MORTO, COLOFORO, PLASTRAO, C_AGUA, C_AR, C_VIDA, C_METANO, C_FOSFINA, C_CO2 } from '../src/sim/colembolo.js';

// Depuração na fase (pedido do Marco, 07/12/2026): o "ir" do painel do mapa leva o colêmbolo junto
// (ao lugar livre mais perto do alvo: nunca no sólido, na água funda nem no ar sem apoio), o kit de
// teste enche os órgãos e os pincéis do J2 e do E1 funcionam na fase (o painel do modo jogo enfileira
// as mesmas ações dos pincéis da depuração). Tudo pela fila de ações: determinístico, com os livros da
// água, do gás e do N fechando.

const R = K.RAIO;
const col = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
// O "ir" como o painel o manda: o colêmbolo (COL tipo IR) e a câmera (o FOCO, que segue a câmera).
const ir = (sim, x, y) => {
  sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x, y, raio: 0, tipo: 'IR' });
  sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'FOCO', x, y, raio: 0 });
};
// Pincel como o painel (ou a barra) o manda: ferramenta, célula e raio, no tique seguinte.
const pincel = (sim, ferramenta, x, y, raio = 1) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta, x, y, raio });
const dentro = (w, c) => c.modo !== MORTO && c.ocupa(w, c.cx, c.cy);
// De pé, conferido por fora: casco fora do sólido, chão firme embaixo, nada de água na metade de cima.
function dePe(w, c) {
  if (c.ocupa(w, c.cx, c.cy) || !c.ocupa(w, c.cx, c.cy + 1)) return false;
  for (let dy = -R; dy < 0; dy++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dy * dy > R * R + R) continue;
    if (w.mat[w.index(c.cx + dx, c.cy + dy)] === M.AGUA) return false;
  }
  return true;
}
const gasNow = w => { let n = 0; for (const m of w.mat) n += m === M.GAS; for (let k = 0; k < w.parts.n; k++) n += w.parts.mat[k] === M.GAS; return n; };
// Livro do gás com o plastrão: o que está na grade e no ar das partículas, no plastrão, o que escapou
// para o ar simulado e o que queimou, menos o criado (o kit soma em criado o que põe e desconta o que tira).
const gasLivro = w => gasNow(w) + (w.gasLedger.plastrao || 0) + w.gasLedger.escapou + w.gasLedger.queimado - w.gasLedger.criado;

function tanque(W = 224, H = 128) {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = w.index(x, y);
    w.mat[i] = !x || x === W - 1 || y === H - 1 ? M.PEDRA : y >= 96 ? M.AGREGADO : M.AR;
    w.wat[i] = w.mat[i] === M.AGREGADO ? 60 : 0;
  }
  w.ledger.gerada = w.totalWater();
  return w;
}

test('kit de teste — cada carga pela fila, com os livros da água e do gás fechando', () => {
  const roda = () => {
    const w = tanque(), sim = new Simulation(w, false), c = sim.colocarColembolo({ x: 60, y: 91 });
    const b0 = balance(w), g0 = gasLivro(w), passos = n => { for (let t = 0; t < n; t++) sim.step(); };
    const kit = (orgao, carga, especie = 0) => { col(sim, 'KIT', { orgao, carga, especie }); sim.step(); };
    // Colóforo: água cheia, do nada (adicionada) — o balanço da água não muda.
    kit(COLOFORO, C_AGUA);
    assert.equal(c.coloforo.carga, C_AGUA); assert.equal(c.doses(COLOFORO), K.DOSES);
    assert.equal(balance(w), b0, 'água do kit no livro');
    // Trocar por cada colônia que ele carrega: a água sai do livro (removida); a colônia enche.
    for (const e of [ESPECIE.RIZOBIO, ESPECIE.SOLUBILIZADORA, ESPECIE.PSEUDOMONAS, ESPECIE.BACILLUS, ESPECIE.DESNITRIFICANTE, ESPECIE.TRICHODERMA]) {
      kit(COLOFORO, C_VIDA, e);
      assert.equal(c.coloforo.carga, C_VIDA); assert.equal(c.coloforo.especie, e);
      assert.equal(c.coloforo.celulas, K.DOSE_CEL * K.DOSES); assert.equal(c.doses(COLOFORO), K.DOSES);
      assert.equal(balance(w), b0, `colônia ${e}: água no livro`);
    }
    // O que ele não carrega (Fusarium) não entra.
    kit(COLOFORO, C_VIDA, ESPECIE.FUSARIUM);
    assert.equal(c.coloforo.especie, ESPECIE.TRICHODERMA);
    // A água do kit sai no jato e o balanço continua fechando.
    kit(COLOFORO, C_AGUA);
    col(sim, 'DISPARO', { orgao: COLOFORO, vx: K.JATO_V, vy: -K.JATO_V >> 2 });
    passos(60);
    assert.ok(c.coloforo.agua < K.DOSE * K.DOSES * P.W_AGUA, 'o jato gastou a água');
    assert.equal(balance(w), b0, 'água do jato');
    // Plastrão: cada gás do nada (criado), trocando um pelo outro; o livro do gás fecha.
    for (const g of [C_METANO, C_FOSFINA, C_CO2]) {
      kit(PLASTRAO, g);
      assert.equal(c.plastrao.carga, g); assert.equal(c.doses(PLASTRAO), K.GAS_DOSES);
      assert.equal(gasLivro(w), g0, `gás ${g} no livro`);
    }
    // Atirar o CO₂ e a fosfina do kit: o gás sai, estoura ou queima, e o livro continua fechando.
    col(sim, 'DISPARO', { orgao: PLASTRAO, vx: K.GAS_V, vy: -K.GAS_V >> 1 });
    passos(90);
    kit(PLASTRAO, C_FOSFINA);
    col(sim, 'DISPARO', { orgao: PLASTRAO, vx: K.GAS_V, vy: -K.GAS_V >> 1 });
    passos(90);
    assert.equal(gasLivro(w), g0, 'gás atirado');
    // Ar: o plastrão volta a ser de ar, cheio; o gás que sobrava sai do livro.
    kit(PLASTRAO, C_AR);
    assert.equal(c.plastrao.carga, C_AR); assert.equal(c.doses(PLASTRAO), K.AR_DOSES);
    assert.equal(gasLivro(w), g0, 'ar');
    // Morto, o kit não faz nada.
    c.morrer(w, 'teste');
    kit(PLASTRAO, C_METANO);
    assert.notEqual(c.plastrao.carga, C_METANO, 'morto: nada');
    passos(K.MORTO + 5);
    assert.equal(balance(w), b0, 'água no fim');
    const h = createHash('sha256');
    for (const l of [w.mat, w.wat]) h.update(l);
    return h.digest('hex') + JSON.stringify([c.x, c.y, c.coloforo, c.plastrao, w.gasLedger]);
  };
  assert.equal(roda(), roda(), 'determinismo');
});

// Na fase da semente 3: o "ir" a cada coisa nova do E1 (cisto, rabditídeo, ponta viva) e às do J2
// (bolsão anóxico, colônia do arsenal), o "ir" com ele morto, o kit e os pincéis do J2 e do E1.
// P1: a planta abre no dia 14 (no dia 0 a semente ainda não germinou: não há ponta viva).
function roteiro() {
  const fase = gerarFase(3);
  const w = new World(fase.semente, faseOptions(fase, { dia: 14 })), sim = new Simulation(w, false), c = sim.colembolo;
  const b0 = balance(w), passos = n => { for (let t = 0; t < n; t++) { sim.step(); assert.ok(!dentro(w, c), `t${w.tick}: no sólido em ${c.cx},${c.cy}`); } };
  const ponta = sim.raizes.ramos.filter(r => sim.raizes.viva(r.id)).map(r => { const e = r.eixo, n = e.length >> 1; return [e[2 * n - 2], e[2 * n - 1]]; });
  const cisto = sim.protozoarios.lista.find(p => p.estado === CISTO || p.estado === ENCISTANDO);
  const rabd = sim.nematoides.lista.find(n => n.tipo === BACTERIVORO);
  const bolsao = fase.anoxicos[0], arsenal = fase.recife.colonias.find(o => o.estrato === 'arsenal');
  assert.ok(cisto && rabd && ponta.length && bolsao && arsenal, 'a fase tem cada coisa');
  const alvos = [['cisto', cisto.x, cisto.y], ['rabditídeo', rabd.x, rabd.y], ['ponta viva', ...ponta[0]], ['ponta viva', ...ponta[ponta.length >> 1]],
    ['bolsão anóxico', bolsao.x, bolsao.y], ['arsenal', arsenal.x, arsenal.y]];
  const pos = [];
  for (const [nome, x, y] of alvos) {
    ir(sim, x, y);
    sim.step();
    const r = c.irResultado;
    assert.ok(r?.ok && r.tique === w.tick, `${nome}: achou lugar`);
    assert.deepEqual([c.cx, c.cy], [r.px, r.py], `${nome}: foi para o lugar`);
    assert.ok(Math.abs(c.cx - x) <= K.IR_LONGE && Math.abs(c.cy - y) <= K.IR_LONGE, `${nome}: perto do alvo (${c.cx},${c.cy} × ${x},${y})`);
    assert.ok(dePe(w, c), `${nome}: de pé, fora do sólido e da água funda`);
    assert.ok(w.inside(c.cx, c.cy), `${nome}: dentro da região ativa (a câmera foi junto)`);
    pos.push([c.cx, c.cy]);
    passos(20);
  }
  // Morto, o "ir" o traz de volta inteiro no alvo.
  c.morrer(w, 'teste');
  ir(sim, cisto.x, cisto.y);
  sim.step();
  assert.notEqual(c.modo, MORTO, 'o "ir" traz o morto de volta');
  assert.equal(c.integ, K.VIDA_MAX);
  assert.ok(dePe(w, c));
  // Kit na fase.
  col(sim, 'KIT', { orgao: COLOFORO, carga: C_AGUA }); col(sim, 'KIT', { orgao: PLASTRAO, carga: C_FOSFINA });
  sim.step();
  assert.equal(c.coloforo.carga, C_AGUA); assert.equal(c.plastrao.carga, C_FOSFINA);
  // Pincéis do J2 e do E1 junto do colêmbolo (no ar do casco, dentro da região ativa).
  let px = -1, py = -1;
  for (let dy = -R; dy <= 0 && px < 0; dy++) for (let dx = -R; dx <= R; dx++) if (w.mat[w.index(c.cx + dx, c.cy + dy)] === M.AR) { px = c.cx + dx; py = c.cy + dy; break; }
  assert.ok(px >= 0, 'ar no casco');
  const np = sim.protozoarios.lista.length, nn = sim.nematoides.lista.length, entrou = w.nitro.entrou, nh40 = sim.alca.naGrade(w).nh4;
  // O pincel põe um bicho por pincelada, e nada se já há um do mesmo tipo a até 6 células: o tipo de
  // protozoário que não tem vizinho ali.
  const perto = (l, f) => l.some(o => f(o) && Math.abs(o.x - px) <= 6 && Math.abs(o.y - py) <= 6);
  const tipo = [AMEBA, CILIADO, TESTACEA].find(t => !perto(sim.protozoarios.lista, o => o.tipo === t));
  const rabdPerto = perto(sim.nematoides.lista, o => o.tipo === BACTERIVORO);
  pincel(sim, ['AMEBA', 'CILIADO', 'TESTACEA'][tipo], px, py); pincel(sim, 'RABDITIDEO', px, py);
  sim.step();
  assert.equal(sim.protozoarios.lista.length, np + 1, 'protozoário do pincel');
  assert.equal(sim.protozoarios.lista[np].tipo, tipo);
  assert.equal(sim.nematoides.lista.length, nn + (rabdPerto ? 0 : 1), 'rabditídeo do pincel');
  if (!rabdPerto) assert.equal(sim.nematoides.lista[nn].tipo, BACTERIVORO);
  pincel(sim, 'AGUA', px, py - 3, 2);
  sim.step();
  assert.equal(w.mat[w.index(px, py - 3)], M.AGUA, 'pincel de água');
  pincel(sim, 'AMONIO', px + 3, py - 3, 1); pincel(sim, 'METANO', px - 6, py - 8, 1); pincel(sim, 'RIZOBIO', px + 6, py - 8, 1);
  sim.step();
  // A água com amônio escorre e o amônio passa para o solo que prende: confere no total da grade.
  assert.ok(w.nitro.entrou > entrou && sim.alca.naGrade(w).nh4 > nh40, 'água com amônio');
  // (o gás pode já ter andado uma célula no tique do pincel: depende do vão onde caiu)
  let gas = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (w.mat[w.index(px - 6 + dx, py - 8 + dy)] === M.GAS) gas++;
  assert.ok(gas > 0, 'metano');
  assert.ok(w.mat[w.index(px + 6, py - 8)] === M.VIDA && w.solk[w.index(px + 6, py - 8)] === ESPECIE.RIZOBIO, 'colônia de rizóbio');
  passos(60);
  assert.equal(balance(w), b0, 'balanço da água (ir, kit e pincéis)');
  assert.equal(sim.alca.nitrogenio(w).saldo, 0, 'livro do N');
  const h = createHash('sha256');
  for (const l of [w.mat, w.wat, w.bio.nh4, w.bio.exs]) h.update(l);
  h.update(JSON.stringify([pos, c.x, c.y, c.modo, c.coloforo, c.plastrao, sim.protozoarios.lista.map(p => [p.tipo, p.estado, p.fx, p.fy]), sim.nematoides.lista.map(n => [n.fx, n.fy])]));
  return h.digest('hex');
}

test('depuração na fase — o "ir" leva o colêmbolo às coisas do E1 e do J2; kit e pincéis pela fila; determinismo', () => {
  assert.equal(roteiro(), roteiro());
});
