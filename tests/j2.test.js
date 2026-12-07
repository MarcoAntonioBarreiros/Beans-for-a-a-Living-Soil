import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, CAP, SOL, INSUMOS } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { ESPECIE } from '../src/sim/recife.js';

// J2, Parte A (docs/cargas-j2.md): fosfina e fogo-fátuo, CO₂ pesado que apaga o fogo, pioverdina,
// ciclo do P no óxido, bolsões anóxicos, manejo da fase e as colônias do arsenal.

// Caixa de pedra com fluidos (como as do reacoes.test.js): ar em cima, pedra embaixo de y = piso.
// Largura e altura múltiplas do bloco (16), senão o motor não acha o bloco acordado.
const caixa = (W = 80, H = 60, piso = 50) => {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) w.mat[w.index(x, y)] = !x || x === W - 1 || y >= piso ? M.PEDRA : M.AR;
  return w;
};
const pinta = (w, x0, x1, y0, y1, m, f = null) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = w.index(x, y); w.mat[i] = m; f?.(i, x, y); w.touch(x, y); }
};
const pronta = w => { w.ledger.gerada = w.totalWater(); return new Simulation(w, false); };
const run = (sim, n, check) => { for (let t = 0; t < n; t++) { sim.step(); check?.(); } };
const conta = (w, test) => { let n = 0; for (let i = 0; i < w.mat.length; i++) n += test(i) ? 1 : 0; return n; };
const gasNow = w => { let n = conta(w, i => w.mat[i] === M.GAS); for (let k = 0; k < w.parts.n; k++) n += w.parts.mat[k] === M.GAS; return n; };
// Gás conservado: o que há + o que saiu para o ar + o que queimou = o que havia + o que nasceu.
const gasFecha = (w, g0) => gasNow(w) + w.gasLedger.escapou + w.gasLedger.queimado - w.gasLedger.criado - g0;
const dissolvido = (w, kind) => {
  let n = 0;
  for (let i = 0; i < w.mat.length; i++) if (w.solk[i] === kind && w.mat[i] !== M.OXIDO && w.mat[i] !== M.GAS) n += w.sol[i];
  for (let k = 0; k < w.parts.n; k++) if (w.parts.solk[k] === kind) n += w.parts.sol[k];
  return n;
};
const chamas = w => w.fire.flames.reduce((n, i) => n + (w.fire.heat[i] > 0), 0);

// Bolsão de gás (sem pressão) num bloco de pedra, aberto para a câmara de ar por um canal.
const bolsao = (tipo, mistura = 0) => {
  const w = caixa();
  pinta(w, 20, 60, 30, 49, M.PEDRA);
  pinta(w, 30, 50, 36, 46, M.GAS, (i, x, y) => { w.sol[i] = 0; w.solk[i] = mistura && (x + y) % mistura ? 0 : tipo; });
  pinta(w, 39, 41, 30, 35, M.AR);
  return w;
};

test('J2 — fosfina acende sozinha ao encontrar o ar (fogo-fátuo); metano sozinho não acende', () => {
  for (const tipo of [SOL.FOSFINA, 0]) {
    const w = bolsao(tipo), sim = pronta(w), g0 = gasNow(w);
    let vistas = 0;
    run(sim, 400, () => { assert.equal(gasFecha(w, g0), 0, 'gás conservado'); vistas = Math.max(vistas, chamas(w)); });
    const R = sim.reactions;
    if (tipo === SOL.FOSFINA) {
      assert.ok(R.counts.fatuo > 20 && w.gasLedger.queimado > 20, `fosfina: fátuo ${R.counts.fatuo}, queimado ${w.gasLedger.queimado}`);
      assert.ok(vistas > 0, 'houve chama');
      // A chama do fátuo é fria: nada detonou.
      assert.equal(R.counts.detonacao, 0);
    } else {
      assert.equal(w.gasLedger.queimado, 0, 'metano não acende sozinho');
      assert.equal(R.counts.fatuo, 0);
      assert.equal(vistas, 0, 'nenhuma chama');
      assert.ok(w.gasLedger.escapou > 20, `o metano saiu para o ar: ${w.gasLedger.escapou}`);
    }
  }
});

test('J2 — fogo-fátuo: a fosfina misturada acende o metano do bolsão', () => {
  const w = bolsao(SOL.FOSFINA, 4), sim = pronta(w), g0 = gasNow(w);
  const fosfina = conta(w, i => w.mat[i] === M.GAS && w.solk[i] === SOL.FOSFINA);
  run(sim, 600, () => assert.equal(gasFecha(w, g0), 0, 'gás conservado'));
  // Queimou mais do que a fosfina que havia: o metano pegou fogo dela (no bolsão ou no ar).
  const ar = w.gasLedger.queimadoAr ?? 0;
  assert.ok(w.gasLedger.queimado > fosfina || ar > 0, `fosfina ${fosfina}, queimado ${w.gasLedger.queimado}, no ar ${ar}`);
});

test('J2 — CO₂ é pesado: escorre para baixo e apaga a palha em brasa', () => {
  const queima = co2 => {
    const w = caixa();
    pinta(w, 25, 55, 46, 49, M.ORGANICA, i => { w.wat[i] = 0; });
    const sim = pronta(w);
    run(sim, 2);
    sim.reactions.light(w, 40, 46);
    run(sim, 30);
    const air = sim.fluids.air;
    if (co2) for (let k = 0; k < 40; k++) for (let x = 24; x <= 56; x += 4) air.deposit(w, x, 10, SOL.CO2);
    // O CO₂ desce: no fundo da câmara há mais do que no alto.
    run(sim, 60);
    const k = (x, y) => air.k[air.cell(w, x, y)];
    if (co2) assert.ok(k(40, 44) > k(40, 8), `CO₂ embaixo ${k(40, 44)}, em cima ${k(40, 8)}`);
    run(sim, 300);
    return { sobra: conta(w, i => w.mat[i] === M.ORGANICA), brasa: conta(w, i => w.fire.fuel[i] > 0), balanco: balance(w) };
  };
  const sem = queima(false), com = queima(true), total = 31 * 4;
  assert.ok(sem.sobra < total - 20, `sem CO₂ a palha queima: sobrou ${sem.sobra} de ${total}`);
  assert.ok(com.sobra > sem.sobra + 15, `com CO₂ apaga: sobrou ${com.sobra} (sem CO₂, ${sem.sobra})`);
  assert.equal(com.brasa, 0, 'nenhuma brasa acesa sob o CO₂');
  assert.equal(com.balanco, 0);
});

test('J2 — CO₂ do bolsão que encosta apaga a chama', () => {
  const w = caixa();
  pinta(w, 20, 60, 40, 49, M.PEDRA);
  pinta(w, 30, 50, 44, 48, M.GAS, i => { w.sol[i] = 0; w.solk[i] = SOL.CO2; });
  const sim = pronta(w), fire = sim.reactions.fire;
  run(sim, 1);
  // Chamas na boca do bolsão (encostadas no CO₂) e longe dele.
  for (let x = 32; x <= 48; x += 2) fire.put(w, w.index(x, 43), 255, 1);
  fire.put(w, w.index(10, 20), 255, 1);
  pinta(w, 30, 50, 43, 43, M.AR);
  sim.step();
  for (let x = 32; x <= 48; x += 2) assert.equal(fire.heat[w.index(x, 43)], 0, `chama em (${x}, 43) apagou`);
  assert.ok(chamas(w) > 0, 'a chama longe do CO₂ segue acesa');
});

test('J2 — pioverdina captura o Fe dissolvido e apaga; o Fe sai da água', () => {
  const w = caixa(64, 48, 30);
  pinta(w, 10, 49, 22, 29, M.AGUA, (i, x) => { w.wat[i] = CAP[M.AGUA]; w.solk[i] = x < 30 ? SOL.FERRO : SOL.PIOVERDINA; w.sol[i] = 60; });
  const sim = pronta(w), fe0 = dissolvido(w, SOL.FERRO), pv0 = dissolvido(w, SOL.PIOVERDINA);
  run(sim, 600, () => {
    const cap = w.solutos.feCapturado;
    assert.equal(dissolvido(w, SOL.FERRO) + cap, fe0, 'Fe conservado');
    assert.equal(dissolvido(w, SOL.PIOVERDINA) + cap, pv0, 'pioverdina conservada');
  });
  assert.ok(sim.reactions.counts.pioverdina > 0);
  assert.ok(w.solutos.feCapturado > fe0 / 4, `Fe capturado: ${w.solutos.feCapturado} de ${fe0}`);
  assert.ok(dissolvido(w, SOL.PIOVERDINA) < pv0 * 0.75, `a pioverdina apagou: ${dissolvido(w, SOL.PIOVERDINA)} de ${pv0}`);
  assert.equal(balance(w), 0);
});

test('J2 — ciclo do P: o óxido prende a pluma de P e o ácido solta P e Fe juntos', () => {
  const w = caixa(64, 48, 30);
  pinta(w, 10, 49, 26, 29, M.OXIDO, i => { w.sol[i] = P.FE_STOCK; w.solk[i] = 0; w.anchor[i] = 1; });
  pinta(w, 10, 49, 18, 25, M.AGUA, i => { w.wat[i] = CAP[M.AGUA]; w.solk[i] = SOL.FOSFATO; w.sol[i] = 80; });
  const sim = pronta(w);
  const preso = () => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.OXIDO) n += w.solk[i]; return n; };
  const fe = () => { let n = dissolvido(w, SOL.FERRO); for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.OXIDO) n += w.sol[i]; return n; };
  const p0 = dissolvido(w, SOL.FOSFATO), fe0 = fe();
  run(sim, 500, () => assert.equal(dissolvido(w, SOL.FOSFATO) + preso(), p0, 'P conservado'));
  assert.ok(sim.reactions.counts.fixacao > 0);
  assert.ok(dissolvido(w, SOL.FOSFATO) < p0 * 0.6, `a pluma diminuiu: ${dissolvido(w, SOL.FOSFATO)} de ${p0}`);
  // Ácido sobre o óxido com P: volta P para a água, e sai Fe também.
  pinta(w, 10, 49, 18, 25, M.AGUA, i => { w.wat[i] = CAP[M.AGUA]; w.solk[i] = SOL.ACIDO; w.sol[i] = 255; });
  w.ledger.gerada += balance(w);
  const p1 = dissolvido(w, SOL.FOSFATO), p2 = p1 + preso();
  run(sim, 400, () => {
    assert.equal(dissolvido(w, SOL.FOSFATO) + preso(), p2, 'P conservado com ácido');
    assert.equal(fe(), fe0, 'Fe conservado');
  });
  assert.ok(dissolvido(w, SOL.FOSFATO) > p1 + 100, `o ácido soltou P: ${p1} → ${dissolvido(w, SOL.FOSFATO)}`);
  assert.ok(dissolvido(w, SOL.FERRO) > 100, `e Fe: ${dissolvido(w, SOL.FERRO)}`);
});

// Matéria orgânica encharcada, fechada em argila molhada (sem ar encostado).
const anoxico = (agua, comP = false) => {
  const w = caixa(64, 48, 44);
  pinta(w, 8, 51, 20, 43, M.ARGILA, i => { w.wat[i] = P.MUD_WATER - 1; w.anchor[i] = 1; });
  pinta(w, 18, 41, 28, 37, M.ORGANICA, i => { w.wat[i] = agua; w.anchor[i] = 1; });
  if (comP) pinta(w, 26, 33, 38, 39, M.SUPERFOSFATO, i => { w.sol[i] = P.P_STOCK; w.anchor[i] = 1; });
  return w;
};

test('J2 — bolsão anóxico: a matéria orgânica encharcada e sem ar vira gás; a seca, não', () => {
  for (const agua of [CAP[M.ORGANICA], 0]) {
    const w = anoxico(agua), sim = pronta(w), g0 = gasNow(w);
    run(sim, 1500, () => { assert.equal(gasFecha(w, g0), 0, 'gás conservado'); assert.equal(balance(w), 0, 'água conservada'); });
    const c = sim.anoxia.counts, n = c.metano + c.co2 + c.fosfina;
    if (!agua) { assert.equal(n, 0, 'seca não vira gás'); continue; }
    assert.ok(n > 10, `gás produzido: ${JSON.stringify(c)}`);
    assert.ok(c.metano > 0 && c.co2 > 0, `metano e CO₂: ${JSON.stringify(c)}`);
    assert.equal(c.fosfina, 0, 'sem P por perto, sem fosfina');
    assert.ok(w.ledger.decomposta > 0);
  }
});

test('J2 — bolsão anóxico com P por perto solta fosfina', () => {
  const w = anoxico(CAP[M.ORGANICA], true), sim = pronta(w);
  // Já anóxico (como os que o gerador põe): pula a espera.
  for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.ORGANICA) sim.anoxia.visitas[i] = P.ANOX_VISITAS;
  run(sim, 1200);
  assert.ok(sim.anoxia.counts.fosfina > 0, `fosfina: ${JSON.stringify(sim.anoxia.counts)}`);
});

test('J2 — determinismo: mesma cena e mesmas entradas, mesmo resultado', () => {
  const roda = () => {
    const w = anoxico(CAP[M.ORGANICA], true), sim = pronta(w);
    for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.ORGANICA) sim.anoxia.visitas[i] = P.ANOX_VISITAS;
    run(sim, 400);
    sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CAVAR', x: 30, y: 24, raio: 4 });
    run(sim, 300);
    const h = createHash('sha256');
    for (const l of [w.mat, w.wat, w.sol, w.solk]) h.update(l);
    return h.digest('hex') + JSON.stringify(w.gasLedger) + JSON.stringify(sim.anoxia.counts);
  };
  assert.equal(roda(), roda());
});

test('J2 — fase: insumos, bolsões e arsenal no lugar; manejo direto com EPS, convencional sem', () => {
  const direto = gerarFase(3), conv = gerarFase(3, { manejo: 'convencional' });
  assert.equal(direto.manejo, 'direto');
  assert.equal(conv.manejo, 'convencional');
  // A mesma semente e o mesmo manejo dão a mesma fase.
  assert.deepEqual(gerarFase(3, { manejo: 'convencional' }).registro, conv.registro);
  for (const f of [direto, conv]) {
    const n = m => conta(f, i => f.mat[i] === m);
    assert.ok(n(M.CALCARIO) > 0 && n(M.SUPERFOSFATO) > 0, `calcário ${n(M.CALCARIO)}, superfosfato ${n(M.SUPERFOSFATO)}`);
    assert.ok(f.anoxicos.length >= INSUMOS.ANOX_N - 1 && f.anoxicas.length > 50, `bolsões ${f.anoxicos.length}, células ${f.anoxicas.length}`);
    for (const i of f.anoxicas) assert.equal(f.mat[i], M.ORGANICA);
    assert.ok(conta(f, i => f.mat[i] === M.GAS && f.solk[i] === SOL.FOSFINA) > 0, 'há bolsão com fosfina');
    assert.ok(conta(f, i => f.mat[i] === M.OXIDO && f.solk[i] > 0) > 0, 'há óxido com P');
    // Arsenal: os mínimos de cada colônia, e o rizóbio no sulco de cada colo.
    const ars = f.recife.colonias.filter(c => c.estrato === 'arsenal'), de = e => ars.filter(c => c.especie === e).length;
    for (const [nome, min] of Object.entries(INSUMOS.ARSENAL_MIN)) assert.ok(de(ESPECIE[nome.toUpperCase()]) >= min, `${nome}: ${de(ESPECIE[nome.toUpperCase()])}`);
    assert.ok(de(ESPECIE.RIZOBIO) >= f.colos.length, `rizóbio ${de(ESPECIE.RIZOBIO)} para ${f.colos.length} colos`);
  }
  // Palha: convencional fica com pouca.
  const palha = f => f.palhas.length;
  assert.ok(palha(conv) < palha(direto) / 3, `palha: direto ${palha(direto)}, convencional ${palha(conv)}`);
  // EPS dos agregados: direto, a maior parte; convencional, nenhum.
  for (const [f, min, max] of [[direto, 0.6, 1], [conv, 0, 0]]) {
    const w = new World(f.semente, { ...faseOptions(f), g4: null });
    let ag = 0, eps = 0;
    for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.AGREGADO) { ag++; eps += w.bio.eps(i) > 0; }
    assert.ok(ag > 0 && eps / ag >= min && eps / ag <= max, `${f.manejo}: ${eps} de ${ag} agregados com EPS`);
  }
});
