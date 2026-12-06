import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, CAP } from '../src/sim/params.js';
import { paletaDe, paintedOptions } from '../src/sim/pintura.js';
import { gerarFase, ZONA } from '../src/sim/fase.js';

// G1b (docs/gerador-fase-materiais.md): a fase é mistura de materiais por receita, e cada material
// se comporta do seu jeito no motor.

// Cena pintada sintética W × H: pinta(x, y) dá o material; tudo nasce ancorado (como a fase), menos
// o que solta(x, y) disser. Bordas laterais e fundo de pedra.
function cena(W, H, pinta, solta = () => false) {
  const N = W * H, mat = new Uint8Array(N), wat = new Uint8Array(N), rgb = new Uint8Array(N * 3).fill(100), anchor = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, m = x === 0 || x === W - 1 || y === H - 1 ? M.PEDRA : pinta(x, y);
    mat[i] = m; anchor[i] = m && !solta(x, y) ? 1 : 0;
    wat[i] = Math.min((CAP[m] * 100) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : 255);
  }
  const w = new World(1, paintedOptions({ width: W, height: H, mat, wat, rgb, anchor, palette: paletaDe(new Map()) }));
  return { w, sim: new Simulation(w, false) };
}
const run = (sim, n, each) => { for (let t = 0; t < n; t++) { sim.step(); each?.(); } };
const dig = (sim, x, y, raio) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'CAVAR', x, y, raio });
const count = (w, test) => { let n = 0; for (let i = 0; i < w.mat.length; i++) n += test(i) ? 1 : 0; return n; };

test('G1b — cada faixa tem a mistura da receita, não um material só', () => {
  const pedidos = {
    [ZONA.SUP]: [M.AGREGADO, M.ORGANICA, M.AREIA],
    [ZONA.A]: [M.AGREGADO, M.ORGANICA, M.AREIA, M.QUARTZO, M.COPROLITO],
    [ZONA.PE]: [M.COMPACTADO],
    [ZONA.B]: [M.ARGILA, M.GESSO, M.OXIDO],
    [ZONA.FUNDO]: [M.ARGILA, M.QUARTZO, M.OXIDO],
  };
  for (const s of [1, 2, 3]) {
    const f = gerarFase(s), W = f.width, fx = f.faixas, por = Array.from({ length: 6 }, () => new Map());
    let lente = 0;
    for (let y = 0; y < f.height; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, m = f.mat[i];
      if (!m) continue;
      const z = y < fx.superficie[x] ? ZONA.CEU : y < fx.peTopo[x] ? (y - fx.superficie[x] < fx.supProf[x] ? ZONA.SUP : ZONA.A)
        : y < fx.peBase[x] ? ZONA.PE : y < fx.fundo[x] ? ZONA.B : ZONA.FUNDO;
      por[z].set(m, (por[z].get(m) ?? 0) + 1);
      if (z === ZONA.B && m === M.ARGILA && f.wat[i] >= P.MUD_WATER - 4) lente++;
    }
    for (const [z, mats] of Object.entries(pedidos)) for (const m of mats)
      assert.ok((por[z].get(m) ?? 0) > 0, `semente ${s}: falta o material ${m} na zona ${z}`);
    // Nada de "tudo rocha": no A e no B, a matriz não passa de 97% do sólido.
    for (const [z, matriz] of [[ZONA.A, M.AGREGADO], [ZONA.B, M.ARGILA]]) {
      const total = [...por[z].values()].reduce((a, b) => a + b, 0);
      assert.ok(por[z].get(matriz) < total * 0.97, `semente ${s}: a zona ${z} é quase toda ${matriz}`);
    }
    assert.ok(lente > 200, `semente ${s}: lentes de argila úmida (${lente} células)`);
  }
});

test('G1b — cavando, a areia escorre e o agregado segura', () => {
  // Agregado com um bolsão de areia (menor que o vão que o agregado segura); o buraco corta o fundo
  // do bolsão.
  const { w, sim } = cena(128, 96, (x, y) => y < 8 ? M.AR : (x - 64) ** 2 + (y - 40) ** 2 <= 36 ? M.AREIA : M.AGREGADO);
  dig(sim, 64, 51, 5);
  run(sim, 1);
  const agregado = count(w, i => w.mat[i] === M.AGREGADO);
  const noBuraco = () => { let n = 0; for (let y = 47; y <= 56; y++) for (let x = 59; x <= 69; x++) n += w.mat[w.index(x, y)] === M.AREIA; return n; };
  assert.equal(noBuraco(), 0);
  run(sim, 240);
  assert.ok(noBuraco() > 12, `a areia escorreu para o buraco (${noBuraco()})`);
  assert.equal(count(w, i => w.mat[i] === M.AGREGADO), agregado, 'o agregado em volta segurou');
});

test('G1b — o gesso se parte em estilhaços quando o veio fica exposto', () => {
  // Argila com um veio de gesso de 2 células; cavar logo abaixo expõe o veio.
  const veio = (x, y) => (y === 40 || y === 41) && x >= 20 && x < 108;
  const { w, sim } = cena(128, 96, (x, y) => y < 8 ? M.AR : veio(x, y) ? M.GESSO : M.ARGILA);
  const antes = count(w, i => w.mat[i] === M.GESSO);
  dig(sim, 64, 46, 4);
  let voando = 0;
  run(sim, 240, () => { for (let k = 0; k < w.parts.n; k++) if (w.parts.mat[k] === M.GESSO) voando++; });
  const intacto = count(w, i => w.mat[i] === M.GESSO && !w.sol[i]), cascalho = count(w, i => w.mat[i] === M.GESSO && w.sol[i]);
  assert.ok(voando > 0, 'estilhaços voaram');
  assert.ok(cascalho > 4, `estilhaços pousaram como cascalho (${cascalho})`);
  assert.ok(intacto < antes && intacto > antes / 3, `parte do veio quebrou, o resto ficou (${intacto} de ${antes})`);
});

test('G1b — compactado é muito duro de cavar; agregado sai de uma vez', () => {
  for (const [m, maximo, minimo] of [[M.COMPACTADO, 0.4, 0], [M.AGREGADO, 1, 1]]) {
    const { w, sim } = cena(64, 64, (x, y) => y < 8 ? M.AR : m);
    const antes = count(w, i => w.mat[i] === m);
    dig(sim, 32, 32, 5);
    run(sim, 1);
    const tirou = (antes - count(w, i => w.mat[i] === m)) / 81;
    assert.ok(tirou <= maximo && tirou >= minimo, `${m}: uma passada tirou ${(100 * tirou).toFixed(0)}%`);
  }
});

test('G1b — o coprólito é firme, mas a água que chega rápido o desmancha em grãos', () => {
  // Placa de coprólito sob um vão de ar; água derramada cai nela.
  const { w, sim } = cena(96, 96, (x, y) => y < 40 ? M.AR : y < 52 && x > 16 && x < 80 ? M.COPROLITO : y < 52 ? M.AR : M.PEDRA);
  const antes = count(w, i => w.mat[i] === M.COPROLITO);
  run(sim, 60);
  assert.equal(count(w, i => w.mat[i] === M.COPROLITO), antes, 'parado, sem água, fica firme');
  for (let t = 0; t < 40; t += 4) sim.actions.enqueue({ tique: w.tick + 1 + t, ferramenta: 'AGUA', x: 48, y: 20, raio: 6 });
  run(sim, 400);
  assert.ok(sim.reactions.counts.esfarelamento > 0, 'houve esfarelamento');
  assert.ok(count(w, i => w.mat[i] === M.COPROLITO) < antes, 'parte do coprólito virou grão');
});

test('G1b — a peça rígida solta (quartzo, concreção) cai inteira e pousa com a mesma forma', () => {
  // Grão de quartzo em losango, solto no ar, sobre o fundo de pedra.
  const peca = (x, y) => Math.abs(x - 40) + Math.abs(y - 20) <= 3;
  const { w, sim } = cena(96, 64, (x, y) => peca(x, y) ? M.QUARTZO : M.AR, peca);
  const forma = () => {
    const c = [];
    for (let y = 0; y < 64; y++) for (let x = 0; x < 96; x++) if (w.mat[w.index(x, y)] === M.QUARTZO) c.push([x, y]);
    const x0 = Math.min(...c.map(p => p[0])), y0 = Math.min(...c.map(p => p[1]));
    return { y0, celulas: c.map(([x, y]) => `${x - x0},${y - y0}`).sort().join(' ') };
  };
  const a = forma();
  run(sim, 120);
  const b = forma();
  assert.equal(b.celulas, a.celulas, 'a mesma forma');
  assert.equal(b.y0 + 6, 62, 'pousou no fundo');
});
