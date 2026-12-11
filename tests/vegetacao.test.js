import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, RECIFE, FASE_AGUA as A } from '../src/sim/params.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { gerarFaseAgua, faseAguaOptions, blocoDe } from '../src/sim/fase-agua.js';
import { C_VIDA } from '../src/sim/colembolo.js';
import { ESPECIE as E, carimbada, NOME_ZONA_RECIFE } from '../src/sim/recife.js';
import { rasterizar, gira } from '../src/sim/plantas.js';
import { Dobra } from '../src/render/plantas.js';
import { pintarColembolo, contatoColembolo } from '../src/render/colembolo.js';

// Lote 24 (docs/tarefa.md): a vegetação aprovada no jogo. Parte 1, a forma: o jardim sai da semente,
// nada flutua, nada dentro do sólido, nada em cima de planta, cada tipo em toda zona, nenhuma célula
// dos tipos que saíram e a célula carimbada com a cor do pixel da peça. Parte 2, a dobra: só desenho
// (o hash da simulação é o mesmo com a dobra ligada e desligada enquanto o colêmbolo cruza um jardim).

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

test('Lote 24 — a dobra é só desenho: o mesmo hash com a dobra ligada e desligada enquanto o colêmbolo cruza um jardim', () => {
  const f = fase(3);
  // O jardim de chão mais cheio da semente 3.
  const L = f.recife.plantas.filter(p => !p.rasteira && p.giro === 0);
  let alvo = L[0], melhor = 0;
  for (const p of L) { const n = L.filter(q => Math.abs(q.x - p.x) < 25 && Math.abs(q.y - p.y) < 6).length; if (n > melhor) { melhor = n; alvo = p; } }
  const rodar = dobrar => {
    const w = new World(f.semente, faseOptions(f)), sim = new Simulation(w, false), col = sim.colembolo, dobra = new Dobra(f.recife.plantas);
    const VW = 200, VH = 120, view = { width: VW, height: VH, x: 0, y: 0, pixels: new Uint8Array(VW * VH * 4), tints: new Uint8Array(VW * VH * 4), extra: new Uint8Array(VW * VH * 4) };
    const acao = (tipo, extra) => sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
    sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'FOCO', x: alvo.x, y: alvo.y, raio: 0 });
    sim.step();
    sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'COL', x: alvo.x + 26, y: alvo.y - 6, raio: 0, tipo: 'IR' });
    sim.step();
    acao('ENTRADA', { mx: -1, my: 0 });
    let contatos = 0, desvio = 0;
    for (let t = 0; t < 360; t++) {
      sim.step();
      view.x = Math.round(col.x / 256) - VW / 2; view.y = Math.round(col.y / 256) - VH / 2;
      view.pixels.fill(0); view.tints.fill(0);
      pintarColembolo(view, col, w, w.tick);
      if (dobrar) {
        dobra.passo(w, contatoColembolo);
        dobra.pintar(view, w);
        contatos += dobra.contatos;
        for (const r of dobra.lista) if (r.awake) for (const n of r.all) desvio = Math.max(desvio, Math.hypot(n.x - n.rx, n.y - n.ry));
      }
    }
    const h = createHash('sha256');
    for (const l of [w.mat, w.flags, w.wat, w.cr, w.cg, w.cb, w.anchor, w.sol, w.solk, w.vcor]) h.update(l);
    return { hash: h.digest('hex'), contatos, desvio, x: col.x / 256 };
  };
  const a = rodar(true), b = rodar(false);
  assert.ok(a.contatos > 20 && a.desvio > 2, `o colêmbolo dobrou as plantas (${a.contatos} contatos, desvio ${a.desvio.toFixed(1)} células)`);
  assert.ok(Math.abs(a.x - (alvo.x + 26)) > 15, `ele andou pelo jardim (de ${alvo.x + 26} a ${a.x.toFixed(0)})`);
  assert.equal(a.hash, b.hash);
});

// Lote 25 — o Trichoderma com morfologia: avulso (pinheirinho) e moita; sem crosta nem tapete.
const TRI = new Set([E.TRICHODERMA, E.TRICHO_EIXO]);
const agua1 = (() => { let f; return () => (f ??= gerarFaseAgua(1)); })();
// Toda célula de Trichoderma é de uma planta do lote (avulso ou moita), na forma dela.
const soDePlanta = (f, nome) => {
  const W = f.width, dela = new Map();
  for (const p of f.recife.plantas) if (p.tipo === 'trichoderma' || p.tipo === 'moita_trichoderma')
    rasterizar(p.P, (x, y) => dela.set(y * W + x, p), p.x, p.y, p.giro);
  // O resto de uma planta que o terreno cortou depois do jardim (galeria, raiz) sai da lista e fica
  // como recife parado (regra do Lote 24): vale se for de uma colônia avulso/moita ali perto.
  const resto = i => { const x = i % W, y = (i - x) / W; return f.recife.colonias.some(c => (c.tipo === 'trichoderma' || c.tipo === 'moita_trichoderma') && c.sol === f.sol[i] && Math.abs(c.x - x) < 40 && Math.abs(c.y - y) < 40); };
  let n = 0;
  for (let i = 0; i < f.mat.length; i++) if (f.mat[i] === M.VIDA && TRI.has(f.solk[i])) {
    assert.ok(dela.has(i) || resto(i), `${nome}: célula de Trichoderma fora de planta (crosta?) em (${i % W}, ${Math.floor(i / W)})`);
    n++;
  }
  for (const c of f.recife.colonias) assert.ok(!['almofada verde', 'pirâmide', 'verticilos', 'ramado'].includes(c.forma), `${nome}: forma antiga ${c.forma}`);
  return n;
};
// Pés: o primeiro nó de cada haste-raiz em cima do substrato (não no ar, não em outra planta).
const pesNoChao = (f, p, nome) => {
  const W = f.width, [nx, ny] = gira(0, 1, p.giro);
  for (const h of p.P.hastes) if (h.pai < 0) {
    const [u, v] = gira(Math.round(h.nos[0].x), Math.round(h.nos[0].y), p.giro), x = p.x + u, y = p.y + v, m = f.mat[(y + ny) * W + x + nx];
    if (f.mat[y * W + x] !== M.VIDA) continue; // o pé que a galeria levou
    assert.ok(firme(m), `${nome}: ${p.tipo} n.º ${p.n} com pé solto em (${x}, ${y})`);
  }
};

test('Lote 25 — fase normal (5 sementes): Trichoderma só avulso e moita, sem crosta; mais avulsos que moitas; 0 pés soltos; nada em cima de planta', () => {
  let avulsos = 0, moitas = 0;
  for (const s of [1, 2, 3, 4, 5]) {
    const f = fase(s), W = f.width;
    assert.ok(soDePlanta(f, `semente ${s}`) > 300, `semente ${s}: pouco Trichoderma`);
    for (const p of f.recife.plantas) {
      if (p.tipo !== 'trichoderma' && p.tipo !== 'moita_trichoderma') continue;
      pesNoChao(f, p, `semente ${s}`);
      // A moita: só no chão, em trecho plano de MOITA_PLANO para cada lado (±1 de desnível).
      if (p.tipo === 'moita_trichoderma') {
        assert.equal(p.giro, 0);
        for (let d = -RECIFE.MOITA_PLANO; d <= RECIFE.MOITA_PLANO; d++) {
          let ok = false;
          for (let k = -1; k <= 1; k++) { const i = (p.y + k + 1) * W + p.x + d; ok ||= firme(f.mat[i]) && !firme(f.mat[i - W]); }
          assert.ok(ok, `semente ${s}: moita n.º ${p.n} sem chão plano em x ${p.x + d}`);
        }
      }
      // Nada em cima de planta: cada célula da forma é desta planta.
      // (a galeria da minhoca, cavada depois do jardim, ainda pode cortar uma célula: fica ar)
      rasterizar(p.P, (x, y) => { const i = y * W + x; assert.ok(f.mat[i] !== M.VIDA || f.sol[i] === p.sol, `semente ${s}: ${p.tipo} n.º ${p.n} com outra planta em (${x}, ${y})`); }, p.x, p.y, p.giro);
    }
    avulsos += f.recife.plantas.filter(p => p.tipo === 'trichoderma').length;
    moitas += f.recife.plantas.filter(p => p.tipo === 'moita_trichoderma').length;
  }
  assert.ok(moitas >= 5 && avulsos > moitas, `${avulsos} avulsos e ${moitas} moitas nas 5 sementes`);
});

test('Lote 25 — fase da água: a colônia-mãe são moitas (que seguem o chão), com cacho >= MAE_MIN no bloco; sem crosta', () => {
  const f = agua1(), W = f.width;
  assert.ok(!f.falhou);
  soDePlanta(f, 'cena da água');
  const maes = f.recife.plantas.filter(p => p.tipo === 'moita_trichoderma');
  assert.ok(maes.length >= 1, 'sem moita-mãe');
  let cacho = 0;
  for (const p of maes) {
    assert.equal(blocoDe(p.x, p.y), 3, 'a moita-mãe fora do bloco do Trichoderma');
    pesNoChao(f, p, 'cena da água');
    rasterizar(p.P, (x, y) => { const i = y * W + x; if (f.mat[i] === M.VIDA && f.sol[i] === p.sol && f.solk[i] === E.TRICHODERMA) cacho++; }, p.x, p.y, p.giro);
  }
  assert.ok(cacho >= A.MAE_MIN && f.medidas.trichoderma >= A.MAE_MIN, `cacho da mãe: ${cacho} (medida ${f.medidas.trichoderma})`);
});

test('Lote 25 — aspirar a moita-mãe carrega a munição; o que sobra não flutua', () => {
  const f = agua1(), p = f.recife.plantas.find(q => q.tipo === 'moita_trichoderma');
  const w = new World(f.semente, faseAguaOptions(f)), sim = new Simulation(w, false);
  w.resize(640, 576); w.fx = p.x; w.fy = p.y; sim.step();
  // Um lugar livre (11 × 11) ao lado da moita, na altura dos cachos.
  let lugar = null;
  for (let d = 34; d < 70 && !lugar; d += 2) for (const s of [1, -1]) {
    const x = p.x + s * d;
    for (let y = p.y - 2; y > p.y - 30 && !lugar; y--) {
      let livre = true;
      for (let dy = -5; dy <= 5 && livre; dy++) for (let dx = -5; dx <= 5 && livre; dx++) livre = w.mat[w.index(x + dx, y + dy)] === M.AR;
      if (livre) lugar = { x, y, s };
    }
    if (lugar) break;
  }
  assert.ok(lugar, 'sem lugar ao lado da moita');
  const c = sim.colocarColembolo({ x: lugar.x, y: lugar.y });
  const acao = extra => sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo: 'ENTRADA', ...extra });
  const cachos = () => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.VIDA && w.solk[i] === E.TRICHODERMA && w.sol[i] === p.sol) n++; return n; };
  const antes = cachos();
  acao({ mx: -lugar.s, my: 0, aspira: true });
  for (let t = 0; t < 400 && c.coloforo.carga !== C_VIDA; t++) sim.step();
  for (let t = 0; t < 10; t++) sim.step();
  assert.equal(c.coloforo.carga, C_VIDA, 'o colóforo não carregou');
  assert.equal(c.coloforo.especie, E.TRICHODERMA);
  assert.ok(c.coloforo.celulas > 0);
  acao({ mx: 0, my: 0, aspira: false });
  assert.ok(cachos() < antes, `os cachos aspirados saíram da moita (${antes} → ${cachos()})`);
  for (let t = 0; t < 120; t++) sim.step();
  // Nenhum pedaço de Trichoderma sem apoio: cada grupo (vizinhança de 8) encosta em algo sólido.
  const W = w.width, vis = new Set();
  for (let y = p.y - 40; y <= p.y + 10; y++) for (let x = p.x - 50; x <= p.x + 50; x++) {
    const i0 = w.index(x, y);
    if (vis.has(i0) || w.mat[i0] !== M.VIDA || !TRI.has(w.solk[i0])) continue;
    const fila = [i0]; vis.add(i0);
    let apoio = false;
    for (let q = 0; q < fila.length; q++) {
      const i = fila[q];
      for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) {
        const j = i + d, m = w.mat[j];
        if (m === M.VIDA) { if (!vis.has(j)) { vis.add(j); fila.push(j); } }
        else if (firme(m) && Math.abs(d) !== W + 1 && Math.abs(d) !== W - 1) apoio = true;
      }
    }
    assert.ok(apoio, `pedaço de ${fila.length} células de Trichoderma flutuando perto de (${x}, ${y})`);
  }
});
