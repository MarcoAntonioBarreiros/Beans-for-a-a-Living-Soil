import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, ACARO, COLEMBOLO } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { EXPERIMENTOS, experimento } from '../src/sim/bancada-e1.js';
import { balance } from '../src/sim/water.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { AMEBA, ATIVO, CISTO } from '../src/sim/protozoarios.js';
import { COMENDO, ENROLADO } from '../src/sim/nematoide.js';
import { Colembolo } from '../src/sim/colembolo.js';
import { MORTO as ACARO_MORTO, VOO, ATORDOADO, SEGURA } from '../src/sim/acaro.js';

// Bancada do E1 (?cena=e1): a alça microbiana (docs/alca-microbiana-e1.md, Parte A). Cada experimento
// mostra o que diz o texto dele, com o controle ao lado; o livro do N fecha sempre. As ações entram como
// entram pelos botões (no tique seguinte, pela fila de ações).

const montar = id => {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
// Roda n tiques; plano = [[tique, índice do botão]].
const roda = ({ b, w, sim }, n, plano = [], cada) => {
  for (let t = 0; t < n; t++) {
    for (const [tique, k] of plano) if (tique === w.tick) for (const a of b.acoes[k].gerar(w.tick + 1)) sim.actions.enqueue(a);
    sim.step();
    cada?.();
  }
};
const COPOS = [[8, 74], [86, 152]];
const lado = x => (x < 80 ? 0 : 1);
const soma = (w, k, f) => { let n = 0; for (let y = 0; y < w.height; y++) for (let x = COPOS[k][0]; x <= COPOS[k][1]; x++) n += f(w.index(x, y)); return n; };
const fluido = m => m === M.AR || m === M.AGUA || m === M.GAS;
// Bichos dentro de sólido: o centro de cada protozoário (e cada nó do anel da ameba, quando o anel é o
// desenho: fora do cisto) e a cabeça de cada nematoide têm de estar em fluido. (No cisto pronto o anel não
// aparece, e a colônia pode crescer em volta dele: o cisto fica no biofilme.) O casco de cada ácaro (o
// mesmo disco do colêmbolo) nunca toca sólido.
const GEO = { caindo: Colembolo.prototype.caindo, bloq: Colembolo.prototype.bloq, ocupa: Colembolo.prototype.ocupa };
const noSolido = (w, sim) => {
  let n = 0;
  for (const p of sim.protozoarios?.lista ?? []) {
    const pts = p.tipo === AMEBA && p.estado !== CISTO ? [...p.nx].map((x, k) => [Math.floor(x), Math.floor(p.ny[k])]) : [[p.x, p.y]];
    if (pts.some(([x, y]) => !fluido(w.mat[w.index(x, y)]))) n++;
  }
  for (const nm of sim.nematoides?.lista ?? []) if (!fluido(w.mat[w.index(nm.x, nm.y)])) n++;
  for (const a of sim.acaros?.lista ?? []) if (GEO.ocupa(w, a.x >> 8, a.y >> 8)) n++;
  return n;
};

test('bancada E1 — cada experimento monta uma cena válida (blocos de 16, cor de tudo, agregado com cor de terra, texto)', () => {
  for (const e of EXPERIMENTOS) {
    const { scene } = e.montar();
    assert.equal(scene.width % 16, 0, e.id); assert.equal(scene.height % 16, 0, e.id);
    for (let i = 0; i < scene.mat.length; i++) {
      if (scene.mat[i] === M.AR) continue;
      assert.ok(scene.palette[scene.mat[i]]?.length, `${e.id}: sem cor para o material ${scene.mat[i]}`);
      if (scene.mat[i] === M.AGREGADO) assert.ok(scene.rgb[3 * i] + scene.rgb[3 * i + 1] + scene.rgb[3 * i + 2] > 0, `${e.id}: agregado preto`);
    }
    assert.ok(e.observar.length > 40 && e.nome, e.id);
  }
});

test('bancada E1 — o livro do N fecha, a água se conserva e nenhum bicho entra no sólido (todos, com os botões)', () => {
  for (const e of EXPERIMENTOS) {
    const c = montar(e.id), b0 = balance(c.w);
    let ruins = 0;
    roda(c, 900, c.b.acoes.map((_, k) => [30 + 300 * k, k]), () => {
      ruins += noSolido(c.w, c.sim);
      if (c.w.tick % 150 === 0) assert.equal(c.sim.alca.nitrogenio(c.w).saldo, 0, `${e.id}: livro do N no tique ${c.w.tick}`);
    });
    assert.equal(balance(c.w) - b0, 0, `${e.id}: água`);
    assert.equal(ruins, 0, `${e.id}: bicho no sólido`);
    assert.ok(c.b.medir(c.sim, c.w).length > 20, e.id);
  }
});

test('bancada E1 — exsudato: no úmido as bactérias florescem na ponta; no seco, nada até a chuva chegar', () => {
  const c = montar('exsudato'), { w } = c;
  const bact = k => soma(w, k, i => w.bio.bioInt[i] > 0 ? 1 : 0), exs = k => soma(w, k, i => w.bio.exs[i]);
  roda(c, 600);
  assert.ok(bact(0) > 100 && exs(0) > 1000, `úmido: ${bact(0)} células, exsudato ${exs(0)}`);
  assert.equal(bact(1), 0, 'seco: sem bactérias'); assert.equal(exs(1), 0, 'seco: sem exsudato');
  roda(c, 1500, [[600, 0]]);
  assert.ok(bact(1) > 20, `depois da chuva: ${bact(1)} células no copo que era seco`);
});

test('bancada E1 — pastagem: com protozoários a raiz recebe o amônio das bactérias comidas; sem eles, o N fica preso', () => {
  const c = montar('pastagem'), { w, sim } = c;
  roda(c, 900);
  const nh4 = k => soma(w, k, i => w.bio.nh4[i]), bio = k => soma(w, k, i => w.bio.bioInt[i]), raiz = k => sim.alca.absorvidoPor.get(k) ?? 0;
  assert.ok(sim.protozoarios.contas.comidas > 50 && w.nitro.excretado > 300, `comeram ${sim.protozoarios.contas.comidas}, soltaram ${w.nitro.excretado}`);
  assert.ok(raiz(0) > 3 * raiz(1), `raiz com ${raiz(0)} × sem ${raiz(1)}`);
  assert.ok(nh4(0) > 2 * nh4(1), `amônio com ${nh4(0)} × sem ${nh4(1)}`);
  assert.ok(bio(0) < bio(1), `biomassa com ${bio(0)} × sem ${bio(1)}`);
});

test('bancada E1 — bacterívoros: chegam à colônia, comem e soltam amônio; sem bactérias, só nadam', () => {
  const c = montar('bacterivoros'), { w, sim } = c;
  roda(c, 900);
  const nm = sim.nematoides, comendo = k => nm.lista.filter(n => lado(n.x) === k && n.estado === COMENDO).length;
  assert.ok(comendo(0) >= 2 && nm.contas.comidas > 20 && w.nitro.excretado > 0, `comendo ${comendo(0)}, comeram ${nm.contas.comidas}`);
  assert.equal(comendo(1), 0, 'sem bactérias, ninguém come');
});

test('bancada E1 — seca: sem água livre os protozoários encistam e os nematoides enrolam; a chuva os acorda', () => {
  const c = montar('seca'), { sim } = c;
  const pz = k => sim.protozoarios.lista.filter(p => lado(p.x) === k), nm = k => sim.nematoides.lista.filter(n => lado(n.x) === k);
  roda(c, 400, [[30, 0]]);
  assert.ok(pz(0).length >= 5 && pz(0).every(p => p.estado === CISTO), `esquerda: ${pz(0).map(p => p.estado)}`);
  assert.ok(nm(0).every(n => n.estado === ENROLADO), `esquerda: ${nm(0).map(n => n.estado)}`);
  assert.ok(pz(1).every(p => p.estado === ATIVO) && nm(1).every(n => n.estado !== ENROLADO), 'o controle segue ativo');
  roda(c, 700, [[400, 1]]);
  assert.ok(pz(0).filter(p => p.estado === ATIVO).length >= 5, `depois da chuva: ${pz(0).map(p => p.estado)}`);
  assert.ok(nm(0).some(n => n.estado !== ENROLADO), 'depois da chuva, os nematoides desenrolam');
});

test('bancada E1 — nitrificação: só com ar nos poros o amônio vira nitrato', () => {
  const c = montar('nitrificacao'), { w } = c, nh40 = soma(w, 1, i => w.bio.nh4[i]);
  roda(c, 900);
  assert.ok(w.nitro.nitrificado > 1000 && soma(w, 0, i => w.bio.no3[i]) > 1000, `nitrificado ${w.nitro.nitrificado}`);
  assert.equal(soma(w, 1, i => w.bio.no3[i]), 0, 'encharcado: sem nitrato');
  assert.equal(soma(w, 1, i => w.bio.nh4[i]), nh40, 'encharcado: o amônio fica');
});

test('bancada E1 — lixiviação: a chuva leva o nitrato pelo ralo; o amônio fica preso', () => {
  const c = montar('lixiviacao'), { w, sim } = c, no30 = soma(w, 0, i => w.bio.no3[i]), nh40 = soma(w, 1, i => w.bio.nh4[i]);
  roda(c, 700, [[20, 0]]);
  const [d0, d1] = sim.alca.drenos, no3 = soma(w, 0, i => w.bio.no3[i]), nh4 = soma(w, 1, i => w.bio.nh4[i]);
  assert.ok(d0.n > 3 * d1.n, `nitrato saiu ${d0.n} × amônio ${d1.n}`);
  assert.ok(no3 < 0.3 * no30, `fica pouco nitrato no solo (${no3} de ${no30})`);
  assert.ok(nh4 > 0.6 * nh40, `o amônio fica (${nh4} de ${nh40})`);
});

test('bancada E1 — desnitrificante: N₂O só com nitrato e encharcado', () => {
  const c = montar('desnitrificacao'), { w } = c;
  roda(c, 900);
  const cs = w.cargas.colonias;
  assert.ok(cs[0].n2o > 0 && w.nitro.n2o > 0, `com nitrato: N₂O ${cs[0].n2o}`);
  assert.equal(cs[1].n2o ?? 0, 0, 'sem nitrato: nada');
});

test('bancada E1 — determinismo: mesma cena, mesmo resultado', () => {
  const hash = () => {
    const c = montar('pastagem');
    roda(c, 300);
    const h = createHash('sha256');
    for (const l of [c.w.mat, c.w.bio.bioInt, c.w.bio.nh4, c.w.bio.exs]) h.update(l);
    h.update(JSON.stringify(c.sim.protozoarios.lista.map(p => [p.tipo, p.estado, p.fx, p.fy])));
    h.update(JSON.stringify(c.sim.alca.faiscas.map(f => [f.fx, f.fy, f.vida])));
    return h.digest('hex') + JSON.stringify(c.w.nitro);
  };
  assert.equal(hash(), hash());
});

test('E1 na fase — o livro do N fecha e os protozoários ficam no fluido', () => {
  const fase = gerarFase(3);
  const w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false);
  assert.ok(sim.protozoarios.lista.length > 0, 'a fase tem protozoários perto das raízes');
  let ruins = 0;
  for (let t = 1; t <= 200; t++) {
    sim.step();
    ruins += noSolido(w, { protozoarios: sim.protozoarios });
  }
  assert.equal(sim.alca.nitrogenio(w).saldo, 0, 'livro do N');
  assert.equal(ruins, 0, 'protozoário no sólido');
});

// ——— Parte B: o ácaro predador e as fezes ———
const acao = (c, tipo, extra = {}) => c.sim.actions.enqueue({ tique: c.w.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });

test('bancada E1 — caça: o ácaro tateia na beira da poça, come os nematoides sem entrar na água; sem ácaro, eles ficam', () => {
  const c = montar('caca'), { w, sim } = c, a = sim.acaros.lista[0];
  const nemas = k => sim.nematoides.lista.filter(n => lado(n.x) === k).length;
  let molhado = 0, ruins = 0;
  roda(c, 1500, [], () => {
    if (a.estado !== ACARO_MORTO && w.mat[w.index(a.x >> 8, a.y >> 8)] === M.AGUA) molhado++;
    ruins += noSolido(w, sim);
  });
  assert.ok(sim.acaros.contas.nematoides >= 2, `comeu ${sim.acaros.contas.nematoides}`);
  assert.ok(nemas(0) < nemas(1) && nemas(1) >= 4, `esquerda ${nemas(0)}, direita ${nemas(1)}`);
  assert.equal(molhado, 0, 'o ácaro entrou na água');
  assert.equal(ruins, 0, 'bicho no sólido');
  assert.ok(sim.fezes.contas.acaro >= 1, 'o ácaro soltou fezes');
  assert.equal(sim.alca.nitrogenio(w).saldo, 0, 'livro do N');
});

test('bancada E1 — fuga: andando, o colêmbolo é achado e mordido; saltar solta; parado longe, o ácaro não acha', () => {
  const c = montar('fuga'), { w, sim } = c, col = sim.colembolo;
  acao(c, 'ENTRADA', { mx: 1, my: 0 });
  let pego = -1;
  for (let t = 0; t < 400 && pego < 0; t++) { sim.step(); if (col.preso) pego = w.tick; }
  assert.ok(pego > 0, 'o ácaro deu o bote no colêmbolo que andava');
  assert.ok(col.integ < COLEMBOLO.VIDA_MAX, `integridade ${col.integ}`);
  const segura = sim.acaros.lista[0].estado === SEGURA;
  acao(c, 'ENTRADA', { mx: 0, my: 0 });
  acao(c, 'SALTO', { vx: -COLEMBOLO.SALTO_V, vy: -COLEMBOLO.SALTO_V });
  roda(c, 3);
  assert.ok(segura && !col.preso, 'o salto soltou o colêmbolo');
  const integ = col.integ;
  roda(c, 20);
  assert.equal(col.integ, integ, 'solto, não leva mais mordidas');

  const p = montar('fuga');
  roda(p, 1500);
  assert.equal(p.sim.acaros.contas.botes, 0, 'parado longe, nenhum bote');
  assert.equal(p.sim.colembolo.integ, COLEMBOLO.VIDA_MAX, 'parado longe, inteiro');
});

test('bancada E1 — defesa: o ácido fere e faz fugir, o fogo faz fugir (ou mata), o ar comprimido arremessa e atordoa', () => {
  // Um ácaro por baia, na ordem delas (o objeto fica mesmo depois que o corpo some da lista).
  const defesa = (k, cada) => {
    const c = montar('defesa'), a = c.sim.acaros.lista[k];
    roda(c, 600, [[30, k]], cada && (() => cada(a)));
    return { c, a };
  };
  // Ácido.
  let { c, a } = defesa(0);
  assert.ok(a.estado === ACARO_MORTO || (a.integ < ACARO.VIDA_MAX && c.sim.acaros.contas.fugas >= 1), `ácido: ${a.estado}, ${a.integ}`);
  // Fogo.
  ({ c, a } = defesa(1));
  assert.ok(c.sim.acaros.contas.fugas >= 1 || a.causa === 'fogo', `fogo: ${a.estado}, ${a.causa}`);
  // Ar comprimido: voa, fica atordoado e volta a andar, vivo.
  const vistos = new Set();
  ({ c, a } = defesa(2, b => vistos.add(b.estado)));
  assert.ok(vistos.has(VOO) && vistos.has(ATORDOADO), `ar: estados ${[...vistos]}`);
  assert.ok(a.estado !== ACARO_MORTO && a.integ > 0, 'ar: sobreviveu');
  assert.equal(c.sim.alca.nitrogenio(c.w).saldo, 0, 'livro do N');
});

test('bancada E1 — fezes: molhadas, as pelotas fazem as bactérias florescerem; sem pelotas, nada', () => {
  const c = montar('fezes'), { w, sim } = c;
  const bact = k => soma(w, k, i => w.bio.bioInt[i] > 0 ? 1 : 0);
  roda(c, 300);
  assert.ok(sim.fezes.contas.acaro >= 1, 'o ácaro alimentado soltou fezes');
  assert.equal(bact(0) + bact(1), 0, 'secas, nada cresce');
  roda(c, 900, [[w.tick + 1, 0]]);
  assert.ok(bact(0) > 20 && bact(1) === 0, `bactérias: com fezes ${bact(0)}, sem ${bact(1)}`);
  assert.equal(sim.alca.nitrogenio(w).saldo, 0, 'livro do N');
});

test('bancada E1 — determinismo com o ácaro e as fezes', () => {
  const h = () => {
    const c = montar('caca');
    roda(c, 600);
    return JSON.stringify(c.sim.acaros.lista.map(a => [a.x, a.y, a.estado, a.n])) + JSON.stringify(c.sim.fezes.lista)
      + createHash('sha256').update(c.w.mat).update(c.w.bio.nh4).digest('hex');
  };
  assert.equal(h(), h());
});

test('E1 na fase — os ácaros nascem longe do colêmbolo, fora do sólido, e o livro do N fecha', () => {
  const fase = gerarFase(3);
  const w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false), col = sim.colembolo;
  assert.equal(sim.acaros.lista.length, ACARO.N);
  for (const a of sim.acaros.lista) assert.ok(Math.hypot((a.x >> 8) - col.cx, (a.y >> 8) - col.cy) >= ACARO.LONGE, `ácaro a ${(a.x >> 8)},${(a.y >> 8)}`);
  let ruins = 0;
  for (let t = 1; t <= 200; t++) { sim.step(); ruins += noSolido(w, { acaros: sim.acaros }); }
  assert.equal(ruins, 0, 'ácaro no sólido');
  assert.equal(sim.alca.nitrogenio(w).saldo, 0, 'livro do N');
});
