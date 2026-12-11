import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, LUZ } from '../src/sim/params.js';
import { ESPECIE, tomDaAgua } from '../src/sim/recife.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { snapshot, overlay } from '../src/sim/snapshot.js';
import { tabelaLuzRecife, emissaoMaximaRecife, NIVEL } from '../src/render/luz-recife.js';

// O recife dá luz (decisão do Marco, 11/12/2026; docs/recife-luz.md). Só desenho: a camada extra leva
// a espécie de toda célula de recife até o shader, a tabela de força cobre todas as espécies, a luz
// mais forte fica abaixo de um terço da das reações, e ler a camada a cada tique não muda a simulação.

const R = LUZ.RECIFE;

test('Luz do recife — a tabela de força cobre todas as espécies, com cor e ritmo onde precisa', () => {
  for (const nome of Object.keys(ESPECIE)) {
    const e = R.ESPECIE[nome];
    assert.ok(e, `${nome} está na tabela`);
    assert.ok(e[0] in NIVEL, `${nome}: nível conhecido (${e[0]})`);
    assert.ok(e[1] >= 0 && e[1] <= 1, `${nome}: força de 0 a 1`);
    if (e[0] !== 'sem') assert.ok(e[1] > 0 && R.COR[nome], `${nome} brilha: força e cor da luz`);
    if (e[0] === 'municao') assert.ok(R.PISCA_S[nome] > 0, `${nome}: ritmo do piscar`);
  }
  for (const nome of Object.keys(R.ESPECIE)) assert.ok(nome in ESPECIE, `${nome} existe em ESPECIE`);
  const t = tabelaLuzRecife();
  for (const nome of ['MUSGO', 'LIQUEN', 'CLADONIA', 'ACTINO', 'STEMONITIS_PE', 'SINEMIO_TRONCO', 'TRICHO_EIXO', 'AGULHA', 'COPROLITO'])
    assert.equal(t.forca[ESPECIE[nome]], 0, `${nome} fica sem luz`);
  for (const nome of ['STEMONITIS', 'SINEMIO', 'ASPERGILLUS', 'PILOBOLUS_CHAPEU', 'ESPORANGIO'])
    assert.equal(t.nivel[ESPECIE[nome]], NIVEL.lanterna, `${nome} é lanterna`);
});

test('Luz do recife — a emissão mais forte fica abaixo de um terço da das reações, e a luz espalhada abaixo da do ácido (seletor em 100%)', () => {
  const max = emissaoMaximaRecife(), teto = LUZ.EMISSAO_REACAO / 3;
  assert.ok(max < teto, `máximo ${max.toFixed(3)} < ${teto.toFixed(3)}`);
  // A luz que se espalha do recife também fica abaixo da do efeito mais fraco (o ácido).
  const espalha = max * R.FONTE, acido = LUZ.EMISSAO_ACIDO * LUZ.LUZ_FONTE;
  assert.ok(espalha < acido, `luz espalhada ${espalha.toFixed(3)} < a do ácido ${acido.toFixed(3)}`);
  assert.equal(R.PASSOS[0], 0, 'o seletor começa em 0% (a fase como antes)');
  assert.equal(R.INICIO, 1, 'e abre em 100%');
});

test('Luz do recife — overlay() entrega a espécie e o tom da água em toda célula de recife', () => {
  const fase = gerarFase(3), w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false);
  for (let t = 0; t < 5; t++) sim.step();
  const tom = tomDaAgua(w);
  let vistas = 0;
  const especies = new Set();
  // Janelas do começo (horizonte A) e de uma galeria do horizonte B.
  for (const [x0, y0] of [[50, 0], [1405, 780]]) {
    const Wv = 683, Hv = 512, n = Wv * Hv * 4;
    const data = new Uint8Array(n), tints = new Uint8Array(n), extra = new Uint8Array(n);
    snapshot(w, null, x0, y0, Wv, Hv, data, tints);
    overlay(w, x0, y0, Wv, Hv, data, tints, extra);
    for (let y = 0, p = 0; y < Hv; y++) for (let x = 0; x < Wv; x++, p += 4) {
      const i = w.index(x0 + x, y0 + y);
      if (w.mat[i] !== M.VIDA || data[p] >= 200) continue; // partícula desenhada por cima
      vistas++; especies.add(w.solk[i]);
      assert.equal(extra[p + 1], w.solk[i], `(${x0 + x}, ${y0 + y}): a espécie`);
      assert.equal(extra[p + 2] >> 5, tom, `(${x0 + x}, ${y0 + y}): o tom da água`);
    }
  }
  assert.ok(vistas > 500 && especies.size >= 8, `${vistas} células de recife, ${especies.size} espécies`);
});

test('Luz do recife — ler a camada extra a cada tique não muda a simulação da fase', () => {
  const digest = w => {
    const h = createHash('sha256');
    for (const a of [w.mat, w.wat, w.sol, w.solk, w.glow]) h.update(a);
    h.update(String(w.tick));
    return h.digest('hex');
  };
  const run = lido => {
    const fase = gerarFase(3), w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false);
    const Wv = 683, Hv = 512, n = Wv * Hv * 4, data = new Uint8Array(n), tints = new Uint8Array(n), extra = new Uint8Array(n);
    for (let t = 0; t < 30; t++) {
      sim.step();
      if (lido) { snapshot(w, null, 50, 0, Wv, Hv, data, tints); extra.fill(0); overlay(w, 50, 0, Wv, Hv, data, tints, extra); }
    }
    return digest(w);
  };
  assert.equal(run(true), run(false));
});
