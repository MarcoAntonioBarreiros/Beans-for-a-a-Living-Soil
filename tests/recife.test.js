import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, CAP, FASE, RECIFE } from '../src/sim/params.js';
import { paletaDe, paintedOptions } from '../src/sim/pintura.js';
import { release } from '../src/sim/materials.js';
import { KIND } from '../src/sim/particles.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { ESPECIE, CONTA, CRESCE, tomVida } from '../src/sim/recife.js';

// G3 (seção 4 de docs/gerador-fase.md): o recife do solo. Mesma semente, mesmo recife; as regras
// do mosaico (cinco famílias por tela, mancha mínima, nada solto); o caminho e os abrigos livres;
// o crescimento durante a partida; e o recife como material (solta ao cavar, vira detrito, o
// actinomiceto solta pó). G3b: cores (branco só no micélio, gesso cor de mel), variações de forma,
// Trichoderma.

const fases = new Map();
const fase = s => { if (!fases.has(s)) fases.set(s, gerarFase(s)); return fases.get(s); };
const resumo = f => {
  const h = createHash('sha256');
  for (const layer of [f.mat, f.rgb, f.anchor, f.sol, f.solk]) h.update(layer);
  return h.digest('hex');
};
const estado = w => {
  const h = createHash('sha256');
  for (const layer of [w.mat, w.cr, w.cg, w.cb, w.anchor, w.sol, w.solk]) h.update(layer);
  return h.digest('hex');
};

test('G3 — a mesma semente gera o mesmo recife; outra semente, outro', () => {
  const a = gerarFase(5), b = gerarFase(5);
  assert.equal(resumo(a), resumo(b));
  assert.deepEqual(a.recife, b.recife);
  assert.notEqual(resumo(a), resumo(fase(1)));
});

test('G3 — mosaico: no máximo cinco famílias por tela, mancha mínima, nada vivo solto, tudo parado', () => {
  const vistas = new Set();
  for (const s of [1, 2, 3]) {
    const f = fase(s), { width: W, height: H } = f, r = f.recife;
    assert.ok(r.colonias.length > 150, `semente ${s}: ${r.colonias.length} colônias`);
    // Famílias por tela, em qualquer posição da câmera (passo de 16 células).
    for (let y0 = 0; y0 + P.TELA_ALTURA <= H + 15; y0 += 16) for (let x0 = 0; x0 + P.CAMERA_LARGURA <= W + 15; x0 += 16) {
      const fams = new Set();
      for (const c of r.colonias) {
        const [a, b, cx, cy] = c.caixa;
        if (CONTA[c.especie] && cx >= x0 && a < x0 + P.CAMERA_LARGURA && cy >= y0 && b < y0 + P.TELA_ALTURA) fams.add(CONTA[c.especie]);
      }
      assert.ok(fams.size <= RECIFE.FAMILIAS, `semente ${s}: ${fams.size} famílias na tela (${x0}, ${y0})`);
    }
    for (const c of r.colonias) {
      assert.ok(c.celulas >= RECIFE.MANCHA_MIN, `semente ${s}: colônia ${c.id} com ${c.celulas} células`);
      vistas.add(c.especie);
    }
    // Cada célula viva tem vizinha da mesma colônia, está ancorada e não tem água.
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (f.mat[i] !== M.VIDA) continue;
      let par = false;
      for (let dy = -1; dy <= 1 && !par; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = i + dx + dy * W;
        if ((dx || dy) && f.mat[j] === M.VIDA && f.sol[j] === f.sol[i] && f.solk[j] === f.solk[i]) { par = true; break; }
      }
      assert.ok(par, `semente ${s}: célula viva solta em (${x}, ${y})`);
      assert.equal(f.anchor[i], 1);
      assert.equal(f.wat[i], 0);
      assert.ok((f.solk[i] >= ESPECIE.MUSGO && f.solk[i] <= ESPECIE.FUSARIUM) || f.solk[i] === ESPECIE.ESPORODOQUIO);
    }
    // A vida rareia com a profundidade: superfície com luz > horizonte A > fundo.
    const cob = r.cobertura;
    assert.ok(cob[0] > cob[2] && cob[2] > cob[5], `semente ${s}: cobertura ${cob.join(', ')}`);
    assert.ok(r.crescem.length > 0 && r.crescem.every(c => CRESCE[c.especie]));
  }
  // Nas três sementes aparece a tabela quase toda (Serratia ou levedura: uma por fase).
  for (const e of [ESPECIE.MICELIO, ESPECIE.MIXOMICETO, ESPECIE.FUSARIUM, ESPECIE.ACTINO, ESPECIE.LIQUEN, ESPECIE.MUSGO,
    ESPECIE.TRICHODERMA, ESPECIE.AGULHA, ESPECIE.CONCRECAO, ESPECIE.COPROLITO])
    assert.ok(vistas.has(e), `falta a espécie ${e} nas sementes 1 a 3`);
});

test('G3b — branco só no micélio, gesso cor de mel; variações de forma dentro de cada espécie', () => {
  const formas = new Set();
  for (const s of [1, 2, 3]) {
    const f = fase(s), N = f.width * f.height;
    let micelio = 0, gesso = 0, esporodoquio = 0;
    for (let i = 0; i < N; i++) {
      const r = f.rgb[i * 3], g = f.rgb[i * 3 + 1], b = f.rgb[i * 3 + 2];
      if (f.mat[i] === M.VIDA) {
        const branco = Math.min(r, g, b) >= 200;
        if (f.solk[i] === ESPECIE.MICELIO) micelio += branco;
        else assert.ok(!branco, `semente ${s}: branco fora do micélio (espécie ${f.solk[i]}, ${r}, ${g}, ${b})`);
        if (f.solk[i] === ESPECIE.ESPORODOQUIO) { esporodoquio++; assert.ok(r > g && g > b, 'esporodóquio laranja'); }
      } else if (f.mat[i] === M.GESSO) {
        gesso++;
        assert.ok(r - b >= 60 && r >= g, `semente ${s}: gesso sem cor de mel (${r}, ${g}, ${b})`);
      }
    }
    assert.ok(micelio > 0 && gesso > 0 && esporodoquio > 0, `semente ${s}: ${micelio} micélio branco, ${gesso} gesso, ${esporodoquio} esporodóquio`);
    for (const c of f.recife.colonias) formas.add(`${c.especie}/${c.forma}`);
    // Os esporângios do mixomiceto ficam parados; a rede rasteja.
    const anda = new Set(f.recife.crescem.map(c => c.id));
    for (const c of f.recife.colonias) if (c.forma === 'esporângios') assert.ok(!anda.has(c.id));
  }
  for (const [e, fs] of [[ESPECIE.MUSGO, ['almofada', 'tapete', 'estrela']], [ESPECIE.LIQUEN, ['crosta', 'taças', 'roseta']],
    [ESPECIE.MIXOMICETO, ['rede', 'esporângios']], [ESPECIE.TRICHODERMA, ['conidióforos']], [ESPECIE.COPROLITO, ['monte']]])
    for (const fo of fs) assert.ok(formas.has(`${e}/${fo}`), `falta ${fo} (espécie ${e}) nas sementes 1 a 3`);
});

test('G3 — o recife não fecha o caminho com folga nem os abrigos da validação', () => {
  for (const s of [1, 2, 3]) {
    const f = fase(s), { width: W } = f, v = f.validacao, meia = FASE.FOLGA >> 1;
    // O quadrado de folga em cada ponto do caminho (pares x, y) continua vazio.
    assert.ok(v.caminho[1] < 40, `semente ${s}: o caminho começa na superfície`);
    for (let k = 0; k < v.caminho.length; k += 2) {
      const x0 = v.caminho[k] - meia, y0 = v.caminho[k + 1] - meia;
      for (let y = y0; y < y0 + FASE.FOLGA; y++) for (let x = x0; x < x0 + FASE.FOLGA; x++)
        assert.equal(f.mat[y * W + x], M.AR, `semente ${s}: o caminho foi fechado em (${x}, ${y})`);
    }
    for (const a of v.abrigos) for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++)
      assert.notEqual(f.mat[y * W + x], M.VIDA, `semente ${s}: recife dentro do abrigo em (${x}, ${y})`);
  }
});

test('G3 — micélio, Fusarium e mixomiceto crescem durante a partida, só na região ativa e de forma reproduzível', () => {
  const f = fase(1);
  const rodar = () => {
    const w = new World(f.semente, faseOptions(f)), sim = new Simulation(w, false);
    sim.actions.enqueue({ tique: 1, ferramenta: 'FOCO', x: 1040, y: 200, raio: 0 });
    sim.step();
    const antes = Uint8Array.from(w.mat), { ax, ay, aw, ah } = w;
    for (let t = 0; t < 400; t++) sim.step();
    let ganhou = 0, perdeu = 0, fora = 0, outro = 0;
    for (let i = 0; i < antes.length; i++) {
      if (antes[i] === w.mat[i]) continue;
      const x = i % w.width, y = (i - x) / w.width;
      if (x < ax || x >= ax + aw || y < ay || y >= ay + ah) fora++;
      if (w.mat[i] === M.VIDA) ganhou++;
      else if (antes[i] === M.VIDA) perdeu++;
      else outro++;
    }
    return { ganhou, perdeu, fora, outro, hash: estado(w) };
  };
  const a = rodar();
  assert.ok(a.ganhou > 20, `cresceu ${a.ganhou} células`);
  assert.ok(a.ganhou > a.perdeu);
  assert.equal(a.fora, 0, 'nada muda fora da região ativa');
  assert.equal(a.outro, 0, 'o resto da fase fica em repouso');
  assert.equal(rodar().hash, a.hash);
});

// Cena pintada pequena com uma colônia: pinta(x, y) dá [material, espécie]. Tudo ancorado; borda
// lateral e fundo de pedra.
function cena(W, H, pinta) {
  const N = W * H, mat = new Uint8Array(N), wat = new Uint8Array(N), rgb = new Uint8Array(N * 3).fill(90), anchor = new Uint8Array(N);
  const sol = new Uint8Array(N), solk = new Uint8Array(N), eps = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, [m, e] = x === 0 || x === W - 1 || y === H - 1 ? [M.PEDRA, 0] : pinta(x, y);
    mat[i] = m; anchor[i] = m ? 1 : 0; wat[i] = (CAP[m] * 100) >> 8;
    if (m === M.VIDA) { sol[i] = 1; solk[i] = e; rgb[i * 3] = 200; rgb[i * 3 + 1] = 40; rgb[i * 3 + 2] = 50; }
  }
  const w = new World(1, paintedOptions({ width: W, height: H, mat, wat, rgb, anchor, sol, solk, eps, palette: paletaDe(new Map()) }));
  return { w, sim: new Simulation(w, false) };
}
const conta = (w, m) => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === m) n++; return n; };

test('G3 — colônia sem apoio vira detrito (matéria orgânica escurecida) e cai; com apoio, fica', () => {
  // Teto de agregado; a colônia (Serratia, 8 × 3) pendurada nele por um pilar de 2 células.
  const pinta = (x, y) => y < 8 ? [M.AGREGADO, 0] : y < 10 && (x === 31 || x === 32) ? [M.AGREGADO, 0]
    : y >= 10 && y < 13 && x >= 28 && x < 36 ? [M.VIDA, ESPECIE.SERRATIA] : [M.AR, 0];
  // Com apoio: tocar a colônia não a derruba.
  {
    const { w, sim } = cena(64, 64, pinta);
    release(w, 32, 11, 3);
    for (let t = 0; t < 30; t++) sim.step();
    assert.equal(conta(w, M.VIDA), 24, 'presa ao pilar, a colônia continua lá');
    assert.equal(w.anchor[w.index(30, 11)], 1, 'e volta a ficar parada');
  }
  // Sem apoio: corta o pilar.
  const { w, sim } = cena(64, 64, pinta);
  for (const x of [31, 32]) for (const y of [8, 9]) { const i = w.index(x, y); w.mat[i] = M.AR; w.anchor[i] = 0; }
  release(w, 32, 9, 3);
  for (let t = 0; t < 120; t++) sim.step();
  assert.equal(conta(w, M.VIDA), 0, 'nada vivo sobra');
  let caiu = 0, cor = 0;
  for (let y = 30; y < 63; y++) for (let x = 1; x < 63; x++) {
    const i = w.index(x, y);
    if (w.mat[i] === M.ORGANICA) { caiu++; cor = Math.max(cor, w.cr[i]); }
  }
  assert.ok(caiu >= 20, `o detrito caiu (${caiu} células no chão)`);
  assert.ok(cor < 200, 'o detrito é escurecido');
});

test('G3 — actinomiceto tocado solta pó (esporos foscos) e se desfaz em parte; célula viva arrancada é detrito', () => {
  // Parede de agregado à esquerda com uma crosta de actinomiceto.
  const pinta = (x, y) => x < 20 ? [M.AGREGADO, 0] : x < 23 && y >= 20 && y < 34 ? [M.VIDA, ESPECIE.ACTINO] : [M.AR, 0];
  const { w, sim } = cena(64, 64, pinta);
  const antes = conta(w, M.VIDA);
  release(w, 21, 27, 8);
  sim.step();
  const p = w.parts;
  let po = 0;
  for (let k = 0; k < p.n; k++) if (p.kind[k] === KIND.POEIRA && p.carga[k] === 1) po++;
  assert.ok(po > 0, 'soltou pó');
  for (let t = 0; t < 120; t++) sim.step();
  const depois = conta(w, M.VIDA);
  assert.ok(depois < antes && depois > 0, `desfez em parte (${antes} → ${depois})`);
  let resta = 0;
  for (let k = 0; k < p.n; k++) if (p.kind[k] === KIND.POEIRA && p.carga[k] === 1) resta++;
  assert.equal(resta, 0, 'o pó some (não é matéria)');
  // Arrancada (como pela explosão ou pela ferramenta), a célula viva voa como matéria orgânica.
  let i = -1;
  for (let y = 20; y < 34 && i < 0; y++) for (let x = 20; x < 23; x++) if (w.mat[w.index(x, y)] === M.VIDA) { i = w.index(x, y); break; }
  const k = p.lift(w, i % w.width, Math.floor(i / w.width), 0, -100);
  assert.ok(k >= 0);
  assert.equal(p.mat[k], M.ORGANICA);
  assert.equal(w.mat[i], M.AR);
});

test('G3b — Trichoderma tocado solta esporos verdes e se desfaz em parte', () => {
  const pinta = (x, y) => x < 20 ? [M.AGREGADO, 0] : x < 23 && y >= 20 && y < 34 ? [M.VIDA, ESPECIE.TRICHODERMA] : [M.AR, 0];
  const { w, sim } = cena(64, 64, pinta), t = [0, 0, 0];
  for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.VIDA) { tomVida(w.mat, w.sol, w.solk, w.width, i, t); w.cr[i] = t[0]; w.cg[i] = t[1]; w.cb[i] = t[2]; }
  const antes = conta(w, M.VIDA);
  release(w, 21, 27, 8);
  sim.step();
  const p = w.parts;
  let po = 0, verde = 0;
  for (let k = 0; k < p.n; k++) if (p.kind[k] === KIND.POEIRA && p.carga[k] === 1) { po++; if (p.cg[k] > p.cr[k] && p.cg[k] > p.cb[k]) verde++; }
  assert.ok(po > 0 && verde === po, `soltou esporos verdes (${verde} de ${po})`);
  for (let k = 0; k < 120; k++) sim.step();
  const depois = conta(w, M.VIDA);
  assert.ok(depois < antes && depois > 0, `desfez em parte (${antes} → ${depois})`);
});
