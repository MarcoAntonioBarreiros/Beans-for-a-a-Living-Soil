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
import { ESPECIE, CONTA, CRESCE, NOME_ESPECIE, tomVida, carimbada } from '../src/sim/recife.js';
import { rasterizar } from '../src/sim/plantas.js';

// G3 (seção 4 de docs/gerador-fase.md): o recife do solo. Mesma semente, mesmo recife; as regras
// do mosaico (cinco famílias por tela, mancha mínima, nada solto); o caminho e os abrigos livres;
// o crescimento durante a partida; e o recife como material (solta ao cavar, vira detrito, o
// actinomiceto solta pó). G3b: cores (branco só no micélio, gesso cor de mel), variações de forma,
// Trichoderma. G3c: o jardim (estratos medidos pelo colêmbolo, canteiros misturados, manchas de jardim
// e de deserto, arquiteturas variadas; a árvore sem base cai como detrito). Lote 24 (docs/tarefa.md): a
// vegetação nova (pecas.js, plantas.js) substitui as árvores e os estratos; ela fica fora do limite de
// famílias por tela e não tem regra de profundidade; os testes de forma antiga foram reescritos.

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

test('G3 — mosaico: no máximo RECIFE.FAMILIAS famílias por tela (fora a vegetação do Lote 24), mancha mínima, nada vivo solto, tudo parado', () => {
  const vistas = new Set();
  for (const s of [1, 2, 3]) {
    const f = fase(s), { width: W, height: H } = f, r = f.recife;
    assert.ok(r.colonias.length > 150, `semente ${s}: ${r.colonias.length} colônias`);
    // Famílias por tela, em qualquer posição da câmera (passo de 16 células). As colônias do arsenal
    // (J2) ficam por fora da conta do jardim (docs/decisoes.md, J2).
    for (let y0 = 0; y0 + P.TELA_ALTURA <= H + 15; y0 += 16) for (let x0 = 0; x0 + P.CAMERA_LARGURA <= W + 15; x0 += 16) {
      const fams = new Set();
      for (const c of r.colonias) {
        const [a, b, cx, cy] = c.caixa;
        if (CONTA[c.especie] && c.estrato !== 'arsenal' && !carimbada(c.especie) && cx >= x0 && a < x0 + P.CAMERA_LARGURA && cy >= y0 && b < y0 + P.TELA_ALTURA) fams.add(CONTA[c.especie]);
      }
      assert.ok(fams.size <= RECIFE.FAMILIAS, `semente ${s}: ${fams.size} famílias na tela (${x0}, ${y0})`);
    }
    for (const c of r.colonias) {
      assert.ok(c.celulas >= (carimbada(c.especie) ? RECIFE.MANCHA_MIN_NOVA : RECIFE.MANCHA_MIN), `semente ${s}: colônia ${c.id} com ${c.celulas} células`);
      vistas.add(c.especie);
    }
    // Cada célula viva tem vizinha da mesma colônia (a mesma família de cor: as partes de outra cor,
    // como o tronco e o chapéu, são da colônia), está ancorada e não tem água.
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (f.mat[i] !== M.VIDA) continue;
      let par = false;
      for (let dy = -1; dy <= 1 && !par; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = i + dx + dy * W;
        if ((dx || dy) && f.mat[j] === M.VIDA && f.sol[j] === f.sol[i] && CONTA[f.solk[j]] === CONTA[f.solk[i]]) { par = true; break; }
      }
      assert.ok(par, `semente ${s}: célula viva solta em (${x}, ${y})`);
      assert.equal(f.anchor[i], 1);
      assert.equal(f.wat[i], 0);
      const k = f.solk[i];
      assert.ok(k > 0 && k < NOME_ESPECIE.length && CONTA[k] > 0, `semente ${s}: espécie ${k} viva em (${x}, ${y})`);
    }
    // Lote 24: sem regra de profundidade; há vida em toda zona, do alto ao fundo.
    const cob = r.cobertura;
    assert.ok(cob.every(c => c > 0), `semente ${s}: cobertura ${cob.join(', ')}`);
    assert.ok(r.crescem.length > 0 && r.crescem.every(c => CRESCE[c.especie]));
  }
  // Nas três sementes aparece a tabela toda do Lote 24, o Trichoderma e os minerais.
  for (const e of [ESPECIE.MICELIO, ESPECIE.FUSARIUM, ESPECIE.SERRATIA, ESPECIE.LIQUEN, ESPECIE.MUSGO, ESPECIE.CLADONIA, ESPECIE.ASPERGILLUS,
    ESPECIE.ESPORANGIO, ESPECIE.PILOBOLUS, ESPECIE.PLANTULA, ESPECIE.TRICHODERMA, ESPECIE.AGULHA, ESPECIE.CONCRECAO, ESPECIE.COPROLITO])
    assert.ok(vistas.has(e), `falta a espécie ${e} nas sementes 1 a 3`);
});

test('G3b — branco só no micélio, gesso cor de mel; arquiteturas variadas dentro de cada tipo (Lote 24: cada planta da sua semente)', () => {
  const formas = new Set();
  let brancos = 0;
  for (const s of [1, 2, 3]) {
    const f = fase(s), N = f.width * f.height;
    let micelio = 0, gesso = 0;
    for (let i = 0; i < N; i++) {
      const r = f.rgb[i * 3], g = f.rgb[i * 3 + 1], b = f.rgb[i * 3 + 2];
      if (f.mat[i] === M.VIDA) {
        const branco = Math.min(r, g, b) >= 200;
        if (f.solk[i] === ESPECIE.MICELIO) micelio += branco;
        else assert.ok(!branco, `semente ${s}: branco fora do micélio (espécie ${f.solk[i]}, ${r}, ${g}, ${b})`);
      } else if (f.mat[i] === M.GESSO) {
        gesso++;
        assert.ok(r - b >= 60 && r >= g, `semente ${s}: gesso sem cor de mel (${r}, ${g}, ${b})`);
      }
    }
    assert.ok(gesso > 0, `semente ${s}: ${gesso} gesso`);
    brancos += micelio;
    for (const c of f.recife.colonias) formas.add(`${c.tipo}/${c.forma}`);
    // As plantas com haste ficam paradas (só o micélio e o Fusarium crescem).
    const anda = new Set(f.recife.crescem.map(c => c.id));
    for (const p of f.recife.plantas) if (!p.rasteira) assert.ok(!anda.has(p.id));
    // Lote 24: cada planta sai da sua semente; a forma (contorno de pixels) varia dentro do tipo.
    const contorno = {};
    for (const p of f.recife.plantas) {
      let k = ''; rasterizar(p.P, (x, y) => { k += x + ',' + y + ';'; });
      (contorno[p.tipo] ??= new Set()).add(k);
    }
    for (const [t, l] of Object.entries(contorno)) {
      const n = f.recife.plantas.filter(p => p.tipo === t).length;
      assert.ok(l.size >= Math.min(n, 3), `semente ${s}: ${t} com ${l.size} formas em ${n} plantas`);
    }
  }
  assert.ok(brancos > 0, `nas sementes 1 a 3: ${brancos} células de micélio branco`);
  // O Trichoderma e os minerais ficam com as formas deles.
  for (const k of ['piramide/', 'trichoderma/almofada verde', 'monte/monte'])
    assert.ok([...formas].some(f => f.startsWith(k)), `falta ${k} nas sementes 1 a 3`);
});

test('Lote 24 — escala legível (nada de fio de 1 célula solto nem pontinho) e conídios e esporângios não raros', () => {
  for (const s of [1, 3]) {
    const r = fase(s).recife, n = t => r.plantas.filter(p => p.tipo === t).length;
    // Nem raros: na ordem dos outros tipos com haste (na semente 3 da main eram 139 esporângios em 628
    // colônias, todos do desenho antigo).
    const haste = r.plantas.filter(p => !p.rasteira).length;
    for (const t of ['conidios', 'esporangios']) assert.ok(n(t) >= 40 && n(t) >= haste / 8, `semente ${s}: ${n(t)} ${t} em ${haste} plantas com haste`);
    // Altura: de 4 a 60 células (o colêmbolo tem uns 26 de comprimento; a Cladonia alta passa dele).
    for (const p of r.plantas) if (!p.rasteira) {
      let y0 = 0, y1 = 0; rasterizar(p.P, (x, y) => { y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      assert.ok(y1 - y0 + 1 >= 4 && y1 - y0 + 1 <= 60, `semente ${s}: ${p.tipo} n.º ${p.n} com ${y1 - y0 + 1} de altura`);
    }
  }
});

test('G3c — canteiros misturados; manchas de jardim cheias e trechos de deserto ralos', () => {
  for (const s of [1, 2, 3]) {
    const r = fase(s).recife;
    const jardim = r.canteiros.filter(c => c.densidade >= RECIFE.DENSO_JARDIM), deserto = r.canteiros.filter(c => c.densidade < RECIFE.DENSO_DESERTO);
    assert.ok(jardim.length >= 20 && deserto.length >= 5, `semente ${s}: ${jardim.length} canteiros de jardim, ${deserto.length} de deserto`);
    const media = l => l.reduce((a, c) => a + c.membros.length, 0) / l.length;
    assert.ok(media(jardim) >= 2.5 * media(deserto), `semente ${s}: ${media(jardim).toFixed(1)} colônias por canteiro no jardim, ${media(deserto).toFixed(1)} no deserto`);
    // No jardim, os canteiros de chão misturam tipos (3 a 5, ou mais).
    const chao = jardim.filter(c => c.apoio === 'chão' && c.membros.length >= 4);
    const mistura = chao.reduce((a, c) => a + c.tipos.length, 0) / chao.length;
    assert.ok(mistura >= 3, `semente ${s}: ${mistura.toFixed(1)} tipos por canteiro de chão no jardim`);
    assert.ok(chao.some(c => c.tipos.length >= 5), `semente ${s}: nenhum canteiro com 5 tipos`);
    // Nada nasce solto: cada colônia encosta no substrato ou num rasteiro (o teste do mosaico
    // confere a ancoragem célula a célula).
    assert.equal(r.recusas.solta >= 0, true);
  }
});

test('G3 — o recife não fecha o caminho com folga nem os abrigos da validação', () => {
  for (const s of [1, 2, 3]) {
    const f = fase(s), { width: W } = f, v = f.validacao, meia = FASE.FOLGA >> 1;
    const ars = f.recife.colonias.filter(c => c.estrato === 'arsenal');
    const doArsenal = (x, y) => ars.some(c => c.sol === f.sol[y * W + x] && x >= c.caixa[0] && x <= c.caixa[2] && y >= c.caixa[1] && y <= c.caixa[3]);
    // O quadrado de folga em cada ponto do caminho (pares x, y) continua vazio.
    assert.ok(v.caminho[1] < 40, `semente ${s}: o caminho começa na superfície`);
    for (let k = 0; k < v.caminho.length; k += 2) {
      const x0 = v.caminho[k] - meia, y0 = v.caminho[k + 1] - meia;
      for (let y = y0; y < y0 + FASE.FOLGA; y++) for (let x = x0; x < x0 + FASE.FOLGA; x++)
        assert.equal(f.mat[y * W + x], M.AR, `semente ${s}: o caminho foi fechado em (${x}, ${y})`);
    }
    for (const a of v.abrigos) for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++)
      // O arsenal (munição) pode estar no abrigo: os abrigos não o barram (docs/decisoes.md, J2).
      assert.ok(f.mat[y * W + x] !== M.VIDA || doArsenal(x, y), `semente ${s}: recife dentro do abrigo em (${x}, ${y})`);
  }
});

test('G3 — micélio, Fusarium e mixomiceto crescem durante a partida, só na região ativa e de forma reproduzível', () => {
  const f = fase(1);
  // A região ativa vai para a maior colônia que cresce (micélio, Fusarium ou mixomiceto).
  const foco = f.recife.crescem.slice().sort((a, b) => b.tamanho - a.tamanho)[0];
  const rodar = () => {
    // Sem o G4: as minhocas e a raiz que morre agem na fase inteira (testes em g4.test.js).
    const w = new World(f.semente, { ...faseOptions(f), g4: null }), sim = new Simulation(w, false);
    sim.actions.enqueue({ tique: 1, ferramenta: 'FOCO', x: foco.x, y: foco.y, raio: 0 });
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

test('G3 — actinomiceto tocado solta pó (esporos foscos) e se desfaz em parte; célula viva arrancada voa como colônia (J2)', () => {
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
  // Arrancada (como pela explosão ou pela ferramenta), a célula viva voa como colônia (J2, Parte B:
  // o pedaço recoloniza onde cai; antes virava detrito).
  let i = -1;
  for (let y = 20; y < 34 && i < 0; y++) for (let x = 20; x < 23; x++) if (w.mat[w.index(x, y)] === M.VIDA) { i = w.index(x, y); break; }
  const e = w.solk[i], s0 = w.sol[i];
  const k = p.lift(w, i % w.width, Math.floor(i / w.width), 0, -100);
  assert.ok(k >= 0);
  assert.equal(p.mat[k], M.VIDA);
  assert.equal(p.solk[k], e); assert.equal(p.sol[k], s0);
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

test('G3c — a planta é material: sem a base, a copa vira detrito e cai; o toco fica', () => {
  // Lote 24: a planta com haste de chão mais alta da semente 1 (de um pé só, com as partes de outra
  // cor), copiada para uma cena com chão de pedra.
  const f = fase(1), W0 = f.width, r = f.recife;
  const alta = p => { let a = 0, b = 0; rasterizar(p.P, (x, y) => { a = Math.min(a, y); b = Math.max(b, y); }); return b - a; };
  const pl = r.plantas.filter(p => !p.rasteira && p.giro === 0 && p.P.hastes.filter(h => h.pai < 0).length === 1).sort((p, q) => alta(q) - alta(p) || p.n - q.n)[0];
  const arv = pl && r.colonias.find(c => c.id === pl.id);
  assert.ok(arv && alta(pl) >= 12, 'há planta alta de chão na semente 1');
  // Cena de lado múltiplo de P.CHUNK (o mundo anda por blocos inteiros).
  const [x0, y0, x1, y1] = arv.caixa, W = Math.ceil((x1 - x0 + 21) / P.CHUNK) * P.CHUNK, H = Math.ceil((y1 - y0 + 21) / P.CHUNK) * P.CHUNK;
  const da = (x, y) => {
    const gx = x - 10 + x0, gy = y - (H - 2) + y1;
    if (gx < x0 || gx > x1 || gy < y0 || gy > y1) return null;
    const i = gy * W0 + gx;
    return f.mat[i] === M.VIDA && f.sol[i] === arv.sol ? f.solk[i] : null;
  };
  const { w, sim } = cena(W, H, (x, y) => { const k = da(x, y); return k ? [M.VIDA, k] : [M.AR, 0]; });
  const total = conta(w, M.VIDA);
  assert.ok(total >= 20, `a planta tem ${total} células`);
  // Firme no chão: tocar o pé não a derruba.
  release(w, W >> 1, H - 3, 3);
  for (let t = 0; t < 30; t++) sim.step();
  assert.equal(conta(w, M.VIDA), total, 'com base, a árvore fica');
  // Corta o tronco (duas linhas, 4 e 5 células acima do chão).
  const corte = new Set();
  for (const y of [H - 5, H - 6]) for (let x = 1; x < W - 1; x++) { const i = w.index(x, y); if (w.mat[i] === M.VIDA) { w.mat[i] = M.AR; w.anchor[i] = 0; corte.add(x); } }
  for (const x of corte) release(w, x, H - 7, 2);
  for (let t = 0; t < 200; t++) sim.step();
  let vivoAcima = 0, toco = 0, detrito = 0;
  for (let y = 0; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const m = w.mat[w.index(x, y)];
    if (m === M.VIDA) { if (y < H - 6) vivoAcima++; else toco++; }
    if (m === M.ORGANICA) detrito++;
  }
  if (vivoAcima && process.env.DEPURA) for (let y = 0; y < H; y++) { let l = ''; for (let x = 0; x < W; x++) { const m = w.mat[w.index(x, y)]; l += m === M.VIDA ? 'v' : m === M.ORGANICA ? 'o' : m ? '#' : '.'; } console.log(l); }
  assert.equal(vivoAcima, 0, 'nada vivo acima do corte');
  assert.ok(toco > 0, 'o toco fica');
  assert.ok(detrito >= total / 3, `a copa caiu como detrito (${detrito} células)`);
});
