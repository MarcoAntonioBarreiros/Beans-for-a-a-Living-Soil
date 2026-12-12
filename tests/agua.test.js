import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, SOL, COLEMBOLO as K, FASE_AGUA as A } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { gerarFase } from '../src/sim/fase.js';
import { gerarFaseAgua, faseAguaOptions, BLOCOS, blocoDe, FUN } from '../src/sim/fase-agua.js';
import { retidao } from '../src/sim/retidao.js';
import { CARGA } from '../src/sim/particles.js';
import { C_ACIDO, C_VIDA, COLOFORO, PLASTRAO, MORTO, AGUA as NADANDO_C, CHAO } from '../src/sim/colembolo.js';
import { ESPECIE } from '../src/sim/recife.js';
import { NADANDO, ENROLADO, FIXO } from '../src/sim/nematoide.js';

// Etapa A da fase da água (docs/tarefa.md): ?cena=agua, gerada pelo gerador, 12 blocos e o dominó.
// A fase da semente 1 é gerada uma vez; cada teste monta o seu mundo dela.
const F1 = gerarFaseAgua(1);
const mundo = (f = F1) => { const w = new World(f.semente, faseAguaOptions(f)); w.ledger.gerada = w.totalWater(); return { w, sim: new Simulation(w, false) }; };
// Região ativa de 640 × 576 com o foco em (x, y) (a do jogo segue a câmera; aqui, a peça que importa).
const regiao = (sim, x, y, ah = 576) => { const w = sim.world; w.resize(640, ah); w.fx = x; w.fy = y; sim.step(); };
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const conta = (w, f, funs) => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.AGUA && funs.includes(f.funcao[i])) n++; return n; };
const tampao = (w, f) => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (f.funcao[i] === FUN.TAMPAO && w.mat[i] === M.CALCARIO) n++; return n; };
const estados = sim => { const e = { [NADANDO]: 0, [ENROLADO]: 0, [FIXO]: 0 }; for (const n of sim.nematoides.lista) e[n.estado] = (e[n.estado] ?? 0) + 1; return e; };
// O tiro de ar na barragem: de baixo, na queda.
const tiroNaBarragem = (w, f) => { const b = f.barragem; let y = b.y1 + 1; while (w.mat[w.index(b.x, y)] !== M.AR) y++; w.parts.launch(w, b.x, y + 6, 0, -4096, CARGA.AR); };
const regiaoDaEnchente = (sim, f) => regiao(sim, (f.barragem.x + f.bacia.x) >> 1, 120 + Math.floor(576 / 3));
const regiaoDoTampao = (sim, f) => regiao(sim, f.tampao.x + 40, 110 + Math.floor(576 / 3));

test('fase da água — semente 1 (e 2, 3) gera sem falha, com as 12 peças nos seus blocos e as garantias', () => {
  for (const s of [1, 2, 3]) {
    const f = s === 1 ? F1 : gerarFaseAgua(s);
    assert.ok(!f.falhou, `semente ${s}: ${f.registro?.slice(-3).join(' ')}`);
    assert.equal(f.width, A.W); assert.equal(f.height, A.H);
    for (const b of BLOCOS) {
      const p = f.pecas[b.id];
      assert.equal(blocoDe(p.x, p.y), b.c + 3 * b.l, `semente ${s}: ${b.nome} em (${p.x}, ${p.y}), fora do bloco`);
    }
    assert.ok(f.medidas.lago >= 6000 && f.medidas.acido >= A.ACIDO_MIN);
    assert.ok(f.barragem.largura >= 10 && f.barragem.largura <= 14, `barragem com ${f.barragem.largura}`);
    assert.ok(f.tampao.espessura >= 6 && f.tampao.espessura <= 8, `tampão com ${f.tampao.espessura}`);
    assert.equal(f.j2.length, A.J2_N);
    assert.ok(f.medidas.ninhoPonta <= 150 && f.medidas.desvioNinho >= 60);
    assert.ok(f.lateral.ordem >= 1, 'a ponta a salvar é uma lateral (ordem 1 ou mais)');
  }
});

test('fase da água — retidão até 1,25 × a da fase normal (semente 3); nenhuma caixa no gerador', () => {
  const n = gerarFase(3);
  const rn = retidao(n.width, n.height, n.mat, i => ((i / n.width) | 0) < n.faixas.superficie[i % n.width]);
  const ra = retidao(F1.width, F1.height, F1.mat, i => ((i / F1.width) | 0) < F1.faixas.superficie[i % F1.width]);
  assert.ok(ra.fracao <= 1.25 * rn.fracao, `água ${ra.fracao.toFixed(4)} × normal ${rn.fracao.toFixed(4)}`);
  const fonte = readFileSync(new URL('../src/sim/fase-agua.js', import.meta.url), 'utf8');
  assert.ok(!/\bcaixa\s*\(/.test(fonte), 'fase-agua.js chama caixa');
});

test('fase da água — lago parado perde menos de 5% em 3.600 tiques e o livro da água fecha', () => {
  const { w, sim } = mundo();
  regiao(sim, F1.lago.x, F1.lago.y);
  const lago = () => conta(w, F1, [FUN.LAGO, FUN.FUNIL, FUN.GARGALO]), l0 = lago();
  for (let t = 0; t < 3600; t++) sim.step();
  assert.ok((l0 - lago()) / l0 < 0.05, `lago ${l0} → ${lago()}`);
  assert.equal(balance(w), 0);
});

test('fase da água — tampão fechado e sem enchente: nada no desvio em 3.600 tiques; os J2 ficam enrolados', () => {
  const { w, sim } = mundo();
  regiaoDoTampao(sim, F1);
  for (let t = 1; t <= 3600; t++) {
    sim.step();
    if (t === 1800) assert.equal(estados(sim)[ENROLADO], A.J2_N, 'J2 acordou sem água');
  }
  assert.equal(conta(w, F1, [FUN.DESVIO, FUN.BACIA]), 0);
  assert.equal(tampao(w, F1), F1.tampao.n);
});

test('fase da água — tiro de ar na barragem: ≥3.000 na bacia em 900 tiques; ≥4 J2 fixos em 1.500; a lateral apodrece em 60–90 s', () => {
  const { w, sim } = mundo(), lat = sim.raizes.ramos[F1.lateral.id];
  // Lote 26: o Fusarium posto como já chegado (a chegada pela galeria tem o teste dela).
  sim.fusario.chegar(w);
  regiaoDaEnchente(sim, F1);
  // O mundo roda 30 tiques antes do tiro, como no jogo (o jogador não atira no tique em que a região
  // liga; decisoes.md, "Semente própria das partículas").
  for (let t = 0; t < 30; t++) sim.step();
  tiroNaBarragem(w, F1);
  let ferida = -1, morte = -1;
  for (let t = 1; t <= 4500 && morte < 0; t++) {
    sim.step();
    if (t === 900) assert.ok(conta(w, F1, [FUN.BACIA]) >= 3000, `bacia com ${conta(w, F1, [FUN.BACIA])}`);
    if (t === 1500) assert.ok(estados(sim)[FIXO] >= 4, `fixos: ${estados(sim)[FIXO]}`);
    if (ferida < 0 && sim.raizes.feridas.size) ferida = w.tick;
    if (lat.estado !== 0) morte = w.tick;
  }
  assert.ok(morte > 0, 'a lateral não morreu');
  const s = (morte - ferida) / 30;
  assert.ok(s >= 60 && s <= 90, `da primeira ferida à morte: ${s.toFixed(1)} s`);
  assert.equal(balance(w), 0);
});

test('fase da água — Trichoderma no Fusarium antes da enchente: a lateral sobrevive', () => {
  const { w, sim } = mundo(), lat = sim.raizes.ramos[F1.lateral.id];
  sim.fusario.chegar(w);
  regiaoDaEnchente(sim, F1);
  const e = F1.lateral.eixo, n = e.length >> 1, px = e[2 * n - 2], py = e[2 * n - 1], W = F1.width;
  const perto = F1.lingua.celulas.map(i => [i % W, (i / W) | 0]).filter(([x, y]) => Math.hypot(x - px, y - py) < 40);
  const cx = Math.round(perto.reduce((a, p) => a + p[0], 0) / perto.length), cy = Math.round(perto.reduce((a, p) => a + p[1], 0) / perto.length);
  let yc = cy - 6;
  for (; yc > cy - 40; yc--) { let livre = true; for (let dy = -5; dy <= 5 && livre; dy++) for (let dx = -5; dx <= 5 && livre; dx++) livre = w.mat[w.index(cx + dx, yc + dy)] === M.AR; if (livre) break; }
  const c = sim.colocarColembolo({ x: cx, y: yc });
  acao(sim, 'KIT', { orgao: COLOFORO, carga: C_VIDA, especie: ESPECIE.TRICHODERMA }); sim.step();
  for (let t = 1; t <= 150; t++) { if (t % 15 === 1 && t < 100) acao(sim, 'DISPARO', { orgao: COLOFORO, vx: Math.sign(cx - c.cx) * 600, vy: 2600 }); sim.step(); }
  acao(sim, 'IR', { x: F1.nos.E.x, y: F1.nos.E.y }); sim.step();
  tiroNaBarragem(w, F1);
  for (let t = 0; t < 3600; t++) sim.step();
  assert.ok(sim.raizes.feridas.size > 0 || estados(sim)[FIXO] > 0, 'nenhum J2 chegou à ponta');
  assert.equal(lat.estado, 0, 'a lateral morreu');
  assert.ok(!lat.podre, 'a lateral apodreceu');
});

test('fase da água — colóforo de ácido forte abre o tampão em até 600 tiques; com a barragem inteira, a água chega à bacia e nenhum J2 acorda', () => {
  const { w, sim } = mundo(), t = F1.tampao;
  regiaoDoTampao(sim, F1);
  const c = sim.colocarColembolo({ x: t.x - 24, y: t.y1 + 19 });
  c.coloforo.carga = C_ACIDO; c.coloforo.agua = K.DOSE * K.DOSES * P.W_AGUA; c.coloforo.forca = P.ACID_DOSE;
  w.ledger.coloforo += c.coloforo.agua; w.ledger.adicionada += c.coloforo.agua; // (o kit de teste, como o KIT de água)
  sim.step();
  for (const q of [1, 40, 80]) {
    const dx = t.x - c.cx, dy = t.y1 - c.cy, l = Math.hypot(dx, dy);
    sim.actions.enqueue({ tique: w.tick + q, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo: 'DISPARO', orgao: COLOFORO, vx: Math.round(dx / l * 4096), vy: Math.round(dy / l * 4096) });
  }
  const lagoNoDesvio = () => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.AGUA && w.solk[i] !== SOL.ACIDO && (F1.funcao[i] === FUN.DESVIO || F1.funcao[i] === FUN.BACIA)) n++; return n; };
  let abriu = -1;
  for (let k = 1; k <= 1800; k++) {
    sim.step();
    if (abriu < 0 && lagoNoDesvio() > 200) abriu = k;
  }
  assert.ok(abriu > 0 && abriu <= 600, `abriu no tique ${abriu}`);
  assert.ok(conta(w, F1, [FUN.BACIA]) > 1000, `bacia com ${conta(w, F1, [FUN.BACIA])}`);
  assert.equal(estados(sim)[ENROLADO], A.J2_N, 'um J2 acordou');
  assert.equal(balance(w), 0);
});

test('fase da água — colóforo de solubilizadora solto na água do funil abre o tampão em até 1.800 tiques', () => {
  const { w, sim } = mundo(), t = F1.tampao;
  regiao(sim, t.x, 150 + Math.floor(448 / 3), 448);
  const c = sim.colocarColembolo({ x: t.x, y: 150 });
  for (let k = 0; k < 20; k++) sim.step();
  acao(sim, 'KIT', { orgao: COLOFORO, carga: C_VIDA, especie: ESPECIE.SOLUBILIZADORA }); sim.step();
  assert.ok(c.coloforo.celulas > 0);
  let abriu = -1;
  for (let k = 1; k <= 1800 && abriu < 0; k++) {
    if (k === 2 || k === 20 || k === 40) acao(sim, 'DISPARO', { orgao: COLOFORO, vx: 0, vy: 1792 });
    sim.step();
    if (k % 20 === 0 && conta(w, F1, [FUN.DESVIO, FUN.BACIA]) > 200) abriu = k;
  }
  assert.ok(abriu > 0, 'a solubilizadora não abriu o tampão em 1.800 tiques');
});

test('fase da água — aspirar na margem do lago de ácido enche o colóforo de ácido forte, sem ferir', () => {
  const { w, sim } = mundo(), W = F1.width;
  let best = null;
  for (let i = 0; i < w.mat.length - W; i++) {
    if (F1.funcao[i] !== FUN.MARGEM || w.mat[i] !== M.AR || w.mat[i + W] === M.AR || w.mat[i + W] === M.AGUA) continue;
    const x = i % W; if (!best || x > best[0]) best = [x, (i / W) | 0];
  }
  regiao(sim, best[0], best[1]);
  const c = sim.colocarColembolo({ x: best[0] - 5, y: best[1] - 5 });
  for (let k = 0; k < 30; k++) sim.step();
  const i0 = c.integ;
  acao(sim, 'ENTRADA', { aspira: true });
  for (let k = 0; k < 240; k++) sim.step();
  acao(sim, 'ENTRADA', { aspira: false }); sim.step();
  assert.equal(c.coloforo.carga, C_ACIDO);
  assert.equal(c.coloforo.agua, K.DOSE * K.DOSES * P.W_AGUA);
  assert.ok(c.coloforo.forca >= P.ACID_COST_CA, `força ${c.coloforo.forca}`);
  assert.equal(c.integ, i0, 'aspirar pela margem feriu');
  assert.equal(balance(w), 0);
});

test('fase da água — um ácaro morde o colêmbolo que passa pela toca', () => {
  const { w, sim } = mundo(), W = F1.width;
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < w.mat.length; i++) if (F1.funcao[i] === FUN.TOCA && w.mat[i] === M.AR) { sx += i % W; sy += (i / W) | 0; n++; }
  const tx = Math.round(sx / n), ty = Math.round(sy / n);
  w.fx = tx; w.fy = ty - (w.ah >> 1) + Math.floor(w.ah / 3); sim.step();
  sim.colocarColembolo({ x: tx - 60, y: ty });
  acao(sim, 'IR', { x: tx, y: ty });
  for (let k = 0; k < 900 && !sim.acaros.contas.colembolos; k++) sim.step();
  assert.ok(sim.acaros.contas.colembolos > 0, 'nenhum ácaro atacou o colêmbolo');
});

test('fase da água — partícula solta menor que o corpo não segura o colêmbolo que cai', () => {
  const W = 224, H = 128;
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  const put = (x, y, m) => { const i = w.index(x, y); w.mat[i] = m; w.wat[i] = 0; w.touch(x, y); };
  for (let y = 96; y <= 126; y++) for (let x = 1; x <= 222; x++) { put(x, y, M.AGREGADO); w.anchor[w.index(x, y)] = 1; }
  for (let y = 94; y <= 95; y++) for (let x = 99; x <= 101; x++) put(x, y, M.AREIA);
  w.ledger.gerada = w.totalWater();
  const sim = new Simulation(w, false), c = sim.colocarColembolo({ x: 100, y: 40 });
  for (let t = 0; t < 200; t++) sim.step();
  assert.notEqual(c.modo, MORTO);
  assert.equal(c.cy, 91, `parou em ${c.cy}: o grão segurou (o chão livre deixa o centro em 91)`);
});

test('fase da água — determinismo: a mesma semente e as mesmas ações dão o mesmo mundo', () => {
  const rodar = () => {
    const f = gerarFaseAgua(1), { w, sim } = mundo(f);
    regiaoDaEnchente(sim, f); tiroNaBarragem(w, f);
    for (let t = 0; t < 300; t++) sim.step();
    const h = createHash('sha256');
    for (const l of [w.mat, w.wat, w.sol, w.solk]) h.update(l);
    h.update(JSON.stringify(sim.nematoides.lista.map(n => [n.x, n.y, n.estado])));
    return h.digest('hex');
  };
  assert.equal(rodar(), rodar());
});

// ---------- Etapa A2: o colêmbolo na água e a carga de profundidade ----------
// Ele boiando no lago, a `dx` do centro (no nível da água).
const noLago = (sim, f = F1, dx = 0) => {
  const w = sim.world; let x = f.lago.x + dx, y = f.lago.nivel - 20;
  while (w.mat[w.index(x, y)] !== M.AGUA) y++;
  const c = sim.colembolo; c.colocar(w, x, y);
  for (let t = 0; t < 60; t++) sim.step();
  return c;
};
const andarX = (sim, mx, n) => { const c = sim.colembolo, x0 = c.cx; c.entrada = { ...c.entrada, mx }; for (let t = 0; t < n; t++) sim.step(); c.entrada = { ...c.entrada, mx: 0 }; return c.cx - x0; };
// Mundo pequeno de chão liso (e, se pedido, uma poça rasa num buraco do chão).
const bancada = (poca = 0) => {
  const W = 224, H = 128;
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  const put = (x, y, m) => { const i = w.index(x, y); w.mat[i] = m; w.wat[i] = m === M.AGUA ? P.W_AGUA : 0; w.touch(x, y); };
  for (let y = 96; y <= 126; y++) for (let x = 1; x <= 222; x++) { put(x, y, M.AGREGADO); w.anchor[w.index(x, y)] = 1; }
  if (poca) for (let y = 96; y < 96 + poca; y++) for (let x = 90; x <= 130; x++) put(x, y, M.AGUA);
  w.ledger.gerada = w.totalWater();
  return { w, sim: new Simulation(w, false) };
};
const tiroDeCima = (sim, f, x) => {
  const w = sim.world, c = sim.colembolo;
  let y = f.lago.nivel - 20; while (w.mat[w.index(x, y)] !== M.AGUA) y++;
  c.colocar(w, x, y); for (let t = 0; t < 30; t++) sim.step();
  acao(sim, 'DISPARO', { orgao: PLASTRAO, vx: 0, vy: K.AR_V });
};
const regiaoDoLago = (sim, f) => regiao(sim, Math.min(f.bacia.x - 20, f.barragem.x) + 280, 312);

test('A2 — boiando parado em água parada: 600 tiques sem sair do lugar', () => {
  const { sim } = mundo();
  regiao(sim, F1.lago.x, F1.lago.y);
  const c = noLago(sim);
  assert.equal(c.modo, NADANDO_C);
  const x0 = c.cx, y0 = c.cy;
  for (let t = 0; t < 600; t++) sim.step();
  assert.equal(c.cx, x0, `andou ${c.cx - x0} de lado`);
  assert.ok(Math.abs(c.cy - y0) <= 1, `subiu/desceu ${c.cy - y0}`);
  assert.equal(c.modo, NADANDO_C);
});

test('A2 — nadar: anda, mais devagar que a pé; empurrado para baixo, volta à tona', () => {
  const { sim } = mundo();
  regiao(sim, F1.lago.x, F1.lago.y);
  const c = noLago(sim, F1, -40);
  const nado = andarX(sim, 1, 120);
  assert.equal(c.modo, NADANDO_C);
  const b = bancada(); const a = b.sim.colocarColembolo({ x: 40, y: 80 });
  for (let t = 0; t < 60; t++) b.sim.step();
  assert.equal(a.modo, CHAO);
  const pe = andarX(b.sim, 1, 120);
  assert.ok(nado > 20 && nado < pe, `nadou ${nado}, andou ${pe}`);
  c.ir(c.cx, c.cy + 12, false); sim.step();
  assert.ok(c.submerso, 'não afundou com o empurrão');
  let t = 0; for (; t < 120 && (c.submerso || c.modo !== NADANDO_C); t++) sim.step();
  assert.ok(t < 120 && !c.submerso && c.modo === NADANDO_C, 'não voltou à tona');
});

test('A2 — tiro de ar para baixo da superfície do lago (3 pontos): a barragem abre e ≥3.000 na bacia em 900 tiques', () => {
  for (const dx of [0, -30, 30]) {
    const { w, sim } = mundo();
    regiaoDoLago(sim, F1);
    tiroDeCima(sim, F1, F1.lago.x - 16 + dx);
    for (let t = 0; t < 900; t++) sim.step();
    assert.ok(conta(w, F1, [FUN.BACIA]) >= 3000, `dx ${dx}: bacia com ${conta(w, F1, [FUN.BACIA])}`);
    assert.notEqual(sim.colembolo.modo, MORTO);
    assert.equal(balance(w), 0);
  }
});

test('A2 — tiro de ar numa poça rasa: a carga afunda e explode no fundo', () => {
  const { w, sim } = bancada(6);
  w.parts.launch(w, 110, 80, 0, K.AR_V, CARGA.AR);
  let flash = null;
  for (let t = 0; t < 300 && !flash; t++) { sim.step(); if (w.parts.flashes.length) flash = w.parts.flashes.at(-1); }
  assert.ok(flash, 'não explodiu');
  assert.ok(flash.y >= 100, `explodiu em y ${flash.y} (o fundo da poça está em 101)`);
});

test('A2 — as outras cápsulas na água: batem na superfície, como antes (nenhuma vira carga de profundidade)', () => {
  for (const carga of [CARGA.AGUA, CARGA.ACIDO, CARGA.FAISCA, CARGA.METANO, CARGA.CO2]) {
    const { w, sim } = bancada(6);
    w.parts.launch(w, 110, 80, 0, K.AR_V, carga);
    let viu = false;
    for (let t = 0; t < 120; t++) { sim.step(); if (w.parts.profundas.length) viu = true; }
    assert.ok(!viu, `a carga ${carga} afundou`);
  }
});

test('A2 — boiando quando a barragem abre: a cheia o leva; nunca em sólido, nunca entalado no gargalo, vivo', () => {
  for (const dx of [0, -30, -50, 30]) {
    const { w, sim } = mundo(), c = sim.colembolo;
    regiaoDoLago(sim, F1);
    tiroDeCima(sim, F1, F1.lago.x - 16 + dx);
    for (let t = 0; t < 1800; t++) {
      sim.step();
      assert.ok(!c.ocupa(w, c.cx, c.cy), `dx ${dx}: dentro de sólido no tique ${t}`);
    }
    assert.notEqual(c.modo, MORTO, `dx ${dx}: morreu`);
    const fun = F1.funcao[w.index(c.cx, c.cy)];
    assert.notEqual(fun, FUN.GARGALO, `dx ${dx}: ficou no gargalo (${c.cx}, ${c.cy})`);
    assert.ok([FUN.LAGO, FUN.QUEDA, FUN.NINHO, FUN.CALHA, FUN.BACIA].includes(fun), `dx ${dx}: terminou em (${c.cx}, ${c.cy}), função ${fun}`);
  }
});

test('A2 — determinismo: tiro de cima e o colêmbolo na cheia, o mesmo mundo e o mesmo colêmbolo', () => {
  const rodar = () => {
    const { w, sim } = mundo(gerarFaseAgua(1));
    regiaoDoLago(sim, F1); tiroDeCima(sim, F1, F1.lago.x - 16);
    for (let t = 0; t < 400; t++) sim.step();
    const h = createHash('sha256');
    for (const l of [w.mat, w.wat, w.sol, w.solk]) h.update(l);
    const c = sim.colembolo; h.update(JSON.stringify([c.cx, c.cy, c.modo, c.integ, c.remo, w.parts.profundas.length]));
    return h.digest('hex');
  };
  assert.equal(rodar(), rodar());
});
