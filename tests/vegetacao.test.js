import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { M, RECIFE } from '../src/sim/params.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { ESPECIE as E, carimbada, NOME_ZONA_RECIFE } from '../src/sim/recife.js';
import { rasterizar, gira } from '../src/sim/plantas.js';

// Lote 24 (docs/tarefa.md): a vegetação aprovada no jogo. Parte 1, a forma: o jardim sai da semente,
// nada flutua, nada dentro do sólido, nada em cima de planta, cada tipo em toda zona, nenhuma célula
// dos tipos que saíram e a célula carimbada com a cor do pixel da peça.

const fases = new Map();
const fase = s => { if (!fases.has(s)) fases.set(s, gerarFase(s)); return fases.get(s); };
const firme = m => m !== M.AR && m !== M.VIDA && m !== M.AGUA && m !== M.GAS && m !== M.MUCILAGEM;
// O substrato como o gerador o vê ao assentar a rasteira (recife.js, solido): o que não é ar, água nem colônia.
const solidoDe = f => (x, y) => x < 0 || y < 0 || x >= f.width || y >= f.height || (f.mat[y * f.width + x] !== M.AR && f.mat[y * f.width + x] !== M.AGUA && f.mat[y * f.width + x] !== M.VIDA);
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

// As células de uma rasteira: as da colônia dela (o mesmo sol) na caixa da peça, com 4 de folga (o
// número de colônia se repete pela fase).
const celulasDe = (f, p) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  rasterizar(p.P, (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }, p.x, p.y, p.giro);
  const out = [];
  for (let y = Math.max(0, y0 - 4); y <= Math.min(f.height - 1, y1 + 4); y++) for (let x = Math.max(0, x0 - 4); x <= Math.min(f.width - 1, x1 + 4); x++) {
    const i = y * f.width + x;
    if (f.mat[i] === M.VIDA && f.sol[i] === p.sol) out.push(i);
  }
  return out;
};

test('Lote 24 — a mesma semente dá o mesmo jardim', () => {
  const a = fase(3), b = gerarFase(3);
  assert.deepEqual(a.recife.plantas.map(({ P, ...r }) => r), b.recife.plantas.map(({ P, ...r }) => r));
  assert.ok(a.vcor.every((v, i) => v === b.vcor[i]));
  assert.ok(a.recife.plantas.length > 500, `${a.recife.plantas.length} plantas`);
});

for (const s of [1, 3]) test(`Lote 24 — semente ${s}: nenhum pé solto, nenhuma coluna de rasteira sem chão, nada dentro do sólido, nada em cima de planta`, () => {
  const f = fase(s), W = f.width, H = f.height;
  const mat = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? M.PEDRA : f.mat[y * W + x];
  let pes = 0, colunas = 0;
  for (const p of f.recife.plantas) {
    const [nx, ny] = gira(0, 1, p.giro);
    // As células da planta, como ficaram na grade (a minhoca pode ter cavado alguma; o resto é a peça).
    // (Planta com haste: a forma inteira, que o gerador exige toda livre. Rasteira: as células dela.)
    const cel = new Map();
    if (!p.rasteira) rasterizar(p.P, (x, y, cor) => cel.set(y * W + x, cor), p.x, p.y, p.giro);
    else for (const i of celulasDe(f, p)) cel.set(i, null);
    for (const i of cel.keys()) {
      const m = f.mat[i];
      assert.ok(!firme(m) || m === M.VIDA, `semente ${s}: ${p.tipo} n.º ${p.n} com célula dentro do sólido em (${i % W}, ${Math.floor(i / W)})`);
    }
    if (!p.rasteira) {
      // Cada pé (o primeiro nó de cada haste-raiz) encosta no substrato, que não é outra planta.
      for (const h of p.P.hastes) if (h.pai < 0) {
        const [u, v] = gira(Math.round(h.nos[0].x), Math.round(h.nos[0].y), p.giro), x = p.x + u, y = p.y + v, m = mat(x + nx, y + ny);
        assert.ok(firme(m), `semente ${s}: ${p.tipo} n.º ${p.n} com pé solto em (${x}, ${y}): ${m === M.VIDA ? 'em cima de planta' : 'no ar'}`);
        pes++;
      }
    } else {
      // Rasteira: cada coluna (pela normal do apoio) termina no substrato.
      const fundo = new Map();
      for (const i of cel.keys()) {
        if (f.mat[i] !== M.VIDA || f.sol[i] !== p.sol) continue;
        const x = i % W, y = (i - x) / W, k = nx ? y : x, prof = x * nx + y * ny;
        if (!fundo.has(k) || prof > fundo.get(k)[0]) fundo.set(k, [prof, x, y]);
      }
      for (const [, x, y] of fundo.values()) {
        const m = mat(x + nx, y + ny);
        assert.ok(firme(m) || (m === M.VIDA && f.sol[(y + ny) * W + x + nx] === p.sol), `semente ${s}: coluna de ${p.tipo} n.º ${p.n} sem chão em (${x}, ${y})`);
        colunas++;
      }
    }
  }
  assert.ok(pes > 200 && colunas > 1000, `${pes} pés, ${colunas} colunas de rasteira`);
});

test('Lote 24 — cada tipo aprovado aparece em toda zona; a alga, só onde há água', () => {
  for (const s of [1, 3]) {
    const f = fase(s), por = {};
    for (const p of f.recife.plantas) (por[p.tipo] ??= new Set()).add(p.zona);
    for (const t of [...Object.keys(RECIFE.VEGETACAO.planta), ...Object.keys(RECIFE.VEGETACAO.rasteira)]) {
      if (t === 'piramide' || t === 'trichoderma') continue;
      for (let z = 0; z < NOME_ZONA_RECIFE.length; z++) {
        // Exceção medida (docs/decisoes.md, Lote 24): o fundo da semente 1 só tem paredes curvas, sem
        // trecho plano da largura dos pés do musgo (7 a 13 células); a regra do chão plano vale mais.
        if (s === 1 && z === 5 && t === 'musgo') continue;
        assert.ok(por[t]?.has(z), `semente ${s}: ${t} falta na zona ${NOME_ZONA_RECIFE[z]}`);
      }
    }
    // A fase gerada não tem água parada: a alga (só na água) não nasce. Se houver água, ela deve estar lá.
    let agua = 0;
    for (let i = 0; i < f.mat.length; i++) agua += f.mat[i] === M.AGUA;
    if (!agua) assert.ok(!por.alga, `semente ${s}: alga sem água`);
  }
});

test('Lote 24 — nenhuma célula dos tipos que saíram da fase', () => {
  const fora = new Set([E.SINEMIO, E.STEMONITIS, E.LEVEDURA, E.ACTINO, E.MIXOMICETO].filter(e => e !== undefined));
  assert.equal(fora.size, 5);
  for (const s of [1, 2, 3]) {
    const f = fase(s);
    for (let i = 0; i < f.mat.length; i++) if (f.mat[i] === M.VIDA) assert.ok(!fora.has(f.solk[i]), `semente ${s}: espécie ${f.solk[i]} em ${i}`);
    for (const c of f.recife.colonias) assert.ok(!['sinemio', 'stemonitis', 'levedura', 'actino', 'po', 'rede'].includes(c.tipo), `semente ${s}: ${c.tipo}`);
  }
});

test('Lote 24 — a célula carimbada tem a cor do pixel da peça (e o mundo guarda essa cor)', () => {
  const f = fase(3), W = f.width;
  let n = 0;
    for (const p of f.recife.plantas) {
    // Planta com haste: pixel a pixel (a última cor escrita vale, como no carimbo). Rasteira (assentada
    // coluna a coluna no chão de então): a cor é uma das da peça dela.
    const cor = new Map();
    rasterizar(p.P, (x, y, c) => cor.set(y * W + x, c), p.x, p.y, p.giro);
    if (p.rasteira) {
      const paleta = new Set([...cor.values()].map(c => hex(c).join()));
      for (const i of celulasDe(f, p)) {
        assert.ok(paleta.has([f.rgb[3 * i], f.rgb[3 * i + 1], f.rgb[3 * i + 2]].join()), `${p.tipo} n.º ${p.n} em ${i}`);
        n++;
      }
      continue;
    }
    for (const [i, c] of cor) {
      if (f.mat[i] !== M.VIDA || f.sol[i] !== p.sol) continue;
      assert.deepEqual([f.rgb[3 * i], f.rgb[3 * i + 1], f.rgb[3 * i + 2]], hex(c), `${p.tipo} n.º ${p.n} em ${i}`);
      assert.ok(carimbada(f.solk[i]) && f.vcor[i] >>> 24 === f.solk[i]);
      n++;
    }
  }
  assert.ok(n > 10000, `${n} células conferidas`);
  // No mundo, a cor da célula viva é a carimbada.
  const w = new World(f.semente, faseOptions(f));
  let k = 0;
  for (let i = 0; i < f.mat.length && k < 2000; i++) if (f.vcor[i]) {
    assert.deepEqual([w.cr[i], w.cg[i], w.cb[i]], [f.rgb[3 * i], f.rgb[3 * i + 1], f.rgb[3 * i + 2]]);
    k++;
  }
});

