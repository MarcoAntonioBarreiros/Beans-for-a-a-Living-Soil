import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P } from '../src/sim/params.js';
import { CHAO, PAREDE, AR, AGUA } from '../src/sim/colembolo.js';
import { pintarColembolo } from '../src/render/colembolo.js';

// O desenho do colêmbolo (src/render/colembolo.js) passa por todas as poses sem erro. Até 11/12 nenhum
// teste passava pelo desenho, e o salto travava o jogo: a variável da linha d'água (A2) escondia a
// função `linha` e a fúrcula do salto chamava "linha is not a function".

function bancada() {
  const W = 224, H = 128;
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  const put = (x, y, m) => { const i = w.index(x, y); w.mat[i] = m; w.wat[i] = m === M.AGUA ? P.W_AGUA : m === M.AGREGADO ? 60 : 0; w.touch(x, y); };
  const fill = (x0, y0, x1, y1, m) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, m); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) w.mat[w.index(x, y)] = !x || x === W - 1 || y === H - 1 ? M.PEDRA : M.AR;
  fill(1, 96, 222, 126, M.AGREGADO);
  fill(170, 30, 182, 95, M.AGREGADO);                      // parede áspera
  fill(16, 66, 64, 95, M.AGUA);                            // poça funda
  fill(10, 60, 15, 95, M.AGREGADO); fill(65, 60, 70, 95, M.AGREGADO);
  w.ledger.gerada = w.totalWater();
  return w;
}
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });

// Uma vista como a do jogo (pixels com o material, tints e extra), cobrindo a bancada inteira.
function vista(w) {
  const W = w.width, H = w.height, pixels = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) pixels[i * 4] = w.mat[i];
  return { x: 0, y: 0, width: W, height: H, pixels, tints: new Uint8Array(W * H * 4), extra: new Uint8Array(W * H * 4) };
}
// Desenha vários quadros seguidos (o desenho guarda estado entre quadros) e conta o corpo na vista.
function desenhar(sim, nome, quadros = 12) {
  let corpo = 0;
  for (let k = 0; k < quadros; k++) {
    const v = vista(sim.world);
    assert.doesNotThrow(() => pintarColembolo(v, sim.colembolo, sim.world, sim.world.tick), `${nome}: o desenho deu erro`);
    corpo = 0;
    for (let i = 0; i < v.pixels.length; i += 4) if (v.tints[i] || v.tints[i + 1] || v.tints[i + 2]) corpo++;
    if (k < quadros - 1) sim.step();
  }
  assert.ok(corpo > 40, `${nome}: o corpo não apareceu (${corpo} pixels)`);
}

test('desenho do colêmbolo — no chão, na parede, no salto (com a fúrcula) e boiando, sem erro', () => {
  // No chão.
  const w = bancada(), sim = new Simulation(w, false);
  sim.colocarColembolo({ x: 130, y: 91 });
  const c = sim.colembolo;
  for (let t = 0; t < 30; t++) sim.step();
  assert.equal(c.modo, CHAO);
  desenhar(sim, 'no chão');

  // No salto: a fúrcula aparece (é onde o jogo travava).
  acao(sim, 'SALTO', { vx: 2, vy: -6 });
  let viu = false;
  for (let t = 0; t < 6 && !viu; t++) { sim.step(); viu = c.modo === AR && c.furcula > 0; }
  assert.ok(viu, `não saltou (modo ${c.modo}, fúrcula ${c.furcula})`);
  desenhar(sim, 'no salto', 4);

  // Na parede: anda para a direita até agarrar a parede áspera.
  for (let t = 0; t < 60; t++) sim.step();
  acao(sim, 'ENTRADA', { mx: 1, my: 0 });
  let parede = false;
  for (let t = 0; t < 300 && !parede; t++) { sim.step(); parede = c.modo === PAREDE; }
  assert.ok(parede, 'não chegou à parede');
  desenhar(sim, 'na parede', 6);

  // Boiando: solto na poça, sobe à superfície.
  const w2 = bancada(), s2 = new Simulation(w2, false);
  s2.colocarColembolo({ x: 40, y: 80 });
  const c2 = s2.colembolo;
  let boia = false;
  for (let t = 0; t < 400 && !boia; t++) { s2.step(); boia = c2.modo === AGUA && !c2.submerso; }
  assert.ok(boia, `não boiou (modo ${c2.modo}, submerso ${c2.submerso})`);
  desenhar(s2, 'boiando');
});
