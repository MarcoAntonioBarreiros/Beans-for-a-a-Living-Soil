import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, COLEMBOLO as K } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { gerarFase, faseOptions } from '../src/sim/fase.js';
import { CHAO, PAREDE, AR, AGUA, MORTO, TETO, COLOFORO, PLASTRAO, C_AGUA } from '../src/sim/colembolo.js';

// J1 — o colêmbolo jogável: nunca dentro de sólido (nem no salto rápido contra parede fina), o jato
// d'água conserva a matéria, o mesmo estado com as mesmas entradas dá o mesmo salto e, solto debaixo
// d'água, ele chega à superfície. Mais: o tiro do plastrão é a explosão do M3, a seca tira
// hidratação e beber devolve.

function tanque(W = 224, H = 128) {
  const w = new World(1, { width: W, pageH: H, pages: 1, aw: W, ah: H, chunk: 16, generator: () => 0, fluid: true, evaporate: false, crumble: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    w.mat[w.index(x, y)] = !x || x === W - 1 || y === H - 1 ? M.PEDRA : M.AR;
  return w;
}
const put = (w, x, y, m) => { const i = w.index(x, y); w.mat[i] = m; w.wat[i] = m === M.AGUA ? P.W_AGUA : m === M.AGREGADO ? 60 : 0; w.touch(x, y); };
const fill = (w, x0, y0, x1, y1, m) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(w, x, y, m); };
// Bancada: chão de agregado, parede áspera, parede lisa, degrau e uma poça funda.
function bancada() {
  const w = tanque();
  fill(w, 1, 96, 222, 126, M.AGREGADO);
  fill(w, 170, 30, 182, 95, M.AGREGADO);
  fill(w, 196, 50, 208, 95, M.PEDRA);
  fill(w, 100, 92, 112, 95, M.AGREGADO);
  fill(w, 16, 66, 64, 95, M.AGUA);
  fill(w, 10, 60, 15, 95, M.AGREGADO); fill(w, 65, 60, 70, 95, M.AGREGADO);
  return w;
}
const iniciar = (w, x, y) => { w.ledger.gerada = w.totalWater(); const sim = new Simulation(w, false); sim.colocarColembolo({ x, y }); return sim; };
const acao = (sim, tipo, extra = {}) => sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });
const dentro = (sim) => { const c = sim.colembolo; return c.modo !== MORTO && c.ocupa(sim.world, c.cx, c.cy); };
// Toda a água do mundo: na grade (livre e a do solo) e nas partículas.
const agua = w => w.totalWater();

test('J1 — nunca termina um tique dentro de sólido, nem no salto rápido contra parede fina', () => {
  // Parede de uma célula: o salto mais forte, reto contra ela, não atravessa.
  const w = tanque();
  fill(w, 1, 96, 222, 126, M.AGREGADO);
  fill(w, 90, 20, 90, 95, M.PEDRA);
  const sim = iniciar(w, 60, 91), c = sim.colembolo;
  acao(sim, 'SALTO', { vx: K.SALTO_V, vy: -K.SALTO_V >> 4 });
  for (let t = 0; t < 60; t++) {
    sim.step();
    assert.ok(!dentro(sim), `t${w.tick}: dentro de sólido em ${c.cx},${c.cy}`);
    assert.ok(c.cx < 90, `t${w.tick}: atravessou a parede fina (x ${c.cx})`);
  }
  // Mesmo com velocidade acima do máximo do salto (arremesso de explosão), a varredura segura.
  c.colocar(w, 60, 91); c.cair(K.VMAX, -K.VMAX >> 3);
  for (let t = 0; t < 40; t++) { sim.step(); assert.ok(!dentro(sim) && c.cx < 90, `arremesso t${t}: ${c.cx},${c.cy}`); }

  // Na bancada, 1500 tiques de entradas ao acaso (andar, parede, saltos em toda direção).
  const b = iniciar(bancada(), 130, 91), cb = b.colembolo;
  let s = 12345;
  const rnd = n => { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 8) % n; };
  for (let t = 0; t < 1500; t++) {
    if (t % 23 === 0) acao(b, 'ENTRADA', { mx: rnd(3) - 1, my: rnd(3) - 1, aspira: false });
    if (t % 41 === 0) { const a = rnd(360) * Math.PI / 180; acao(b, 'SALTO', { vx: Math.round(Math.cos(a) * K.SALTO_V), vy: Math.round(Math.sin(a) * K.SALTO_V) }); }
    b.step();
    assert.ok(!dentro(b), `bancada t${b.world.tick}: dentro de sólido em ${cb.cx},${cb.cy} (modo ${cb.modo})`);
  }
  // Ele andou, subiu parede e saltou.
  assert.ok(cb.saltos > 10 && cb.odo > 256 * 100, `saltos ${cb.saltos}, odômetro ${cb.odo >> 8}`);
});

test('J1 — anda, sobe parede áspera, dobra a quina; escorrega na lisa; salto gira e o pouso gruda', () => {
  const sim = iniciar(bancada(), 130, 91), c = sim.colembolo, w = sim.world;
  acao(sim, 'ENTRADA', { mx: 1, my: 0 });
  let parede = false, emCima = false;
  for (let t = 0; t < 200; t++) {
    sim.step();
    if (c.modo === PAREDE && c.lado === 1) parede = true;
    if (parede && c.modo === CHAO && c.cy < 32) emCima = true;
  }
  assert.ok(parede, 'agarrou a parede de agregado');
  assert.ok(emCima, 'passou para cima dela');
  // Parede lisa (pedra): não agarra.
  const s2 = iniciar(bancada(), 189, 91), c2 = s2.colembolo;
  acao(s2, 'ENTRADA', { mx: 1, my: -1 });
  for (let t = 0; t < 60; t++) { s2.step(); assert.ok(c2.modo !== PAREDE || c2.lado !== 1, 'agarrou a pedra lisa'); }
  assert.ok(c2.cx >= 189 && c2.cx <= 191, `parou na pedra (x ${c2.cx})`);
  // Salto: gira no ar e, ao bater na parede áspera, gruda nela.
  const s3 = iniciar(bancada(), 130, 91), c3 = s3.colembolo;
  acao(s3, 'SALTO', { vx: 900, vy: -1600 });
  let giro = 0, a0 = null;
  for (let t = 0; t < 60 && (t < 2 || c3.modo === AR); t++) {
    s3.step();
    if (c3.modo === AR) { if (a0 !== null) giro += Math.abs(((c3.ang - a0 + 1536) & 1023) - 512); a0 = c3.ang; }
  }
  assert.equal(c3.modo, PAREDE, 'o pouso na parede áspera gruda');
  assert.ok(giro > 0, 'o corpo girou no ar');
  assert.equal(c3.vx | c3.vy, 0);
});

test('J1 — a vegetação não é chão, mas não trava a subida: parede com colônia, prateleira e nicho com colônia', () => {
  const vida = (w, x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = w.index(x, y); w.mat[i] = M.VIDA; w.anchor[i] = 1; w.sol[i] = 9; w.solk[i] = 1; w.touch(x, y); }
  };
  const casos = {
    'parede coberta': w => vida(w, 164, 30, 169, 95),
    prateleira: w => vida(w, 160, 60, 169, 62),
    // Nicho na parede com colônia no fundo: os grãos que a parede solta pousam na colônia.
    'nicho com colônia': w => { fill(w, 170, 55, 175, 70, M.AR); vida(w, 170, 66, 175, 70); },
  };
  for (const [nome, f] of Object.entries(casos)) {
    const w = bancada();
    f(w);
    const sim = iniciar(w, 130, 91), c = sim.colembolo;
    acao(sim, 'ENTRADA', { mx: 1, my: 0 });
    let emCima = false;
    for (let t = 0; t < 400 && !emCima; t++) { sim.step(); emCima = c.modo === CHAO && c.cy < 32; }
    assert.ok(emCima, `${nome}: não chegou em cima da parede (parou em ${c.cx}, ${c.cy})`);
  }
});

test('J2/E1 — beiral e teto áspero de qualquer comprimento: anda de cabeça para baixo e contorna a ponta; teto liso barra', () => {
  // Beiral na face esquerda da parede (x 170), de y 50 a 55, avançando `comp` células para fora.
  const comBeiral = (comp, m) => { const w = bancada(); fill(w, 170 - comp, 50, 169, 55, m); return w; };
  // Anda até a parede (D) e, agarrado, passa a apertar `e`. Devolve o que aconteceu.
  const subir = (w, e, tiques = 500) => {
    const sim = iniciar(w, 130, 91), c = sim.colembolo;
    acao(sim, 'ENTRADA', { mx: 1, my: 0 });
    let trocou = false, teto = false, emCimaDoBeiral = -1, noTopo = -1;
    for (let t = 0; t < tiques; t++) {
      sim.step();
      assert.ok(!dentro(sim), `t${w.tick}: dentro de sólido`);
      if (c.modo === PAREDE && !trocou) { trocou = true; acao(sim, 'ENTRADA', e); }
      if (c.modo === TETO) teto = true;
      if (c.modo === CHAO && c.cy < 50 && emCimaDoBeiral < 0) emCimaDoBeiral = t;
      if (c.modo === CHAO && c.cy < 32 && noTopo < 0) noTopo = t;
    }
    return { teto, emCimaDoBeiral, noTopo, c };
  };
  // Beiral de 10 células (a ponta a 9 passos), de coprólito: contorna com qualquer jeito de subir.
  for (const [nome, e] of Object.entries({ lado: { mx: 1, my: 0 }, cima: { mx: 0, my: -1 }, diagonal: { mx: 1, my: -1 }, 'para fora': { mx: -1, my: -1 } })) {
    const r = subir(comBeiral(10, M.COPROLITO), e);
    assert.ok(r.teto, `${nome}: não passou por baixo do beiral`);
    assert.ok(r.emCimaDoBeiral >= 0, `${nome}: não chegou em cima do beiral (parou em ${r.c.cx}, ${r.c.cy}, modo ${r.c.modo})`);
    // Apertando para o lado da ponta, fica em cima do beiral (não volta para a ponta e cai).
    if (nome === 'para fora') assert.ok(r.c.modo === CHAO && r.c.cy < 50, `para fora: caiu do beiral (${r.c.cx}, ${r.c.cy})`);
  }
  // Apertando para a parede (D), segue: em cima do beiral, anda até a parede e sobe até o topo.
  assert.ok(subir(comBeiral(10, M.COPROLITO), { mx: 1, my: 0 }).noTopo >= 0, 'lado: não chegou ao topo da parede');
  // E1 (Marco, 07/12/2026): teto comprido (40 células) e áspero também: anda nele e contorna a ponta.
  {
    const r = subir(comBeiral(40, M.COPROLITO), { mx: 0, my: -1 });
    assert.ok(r.teto && r.emCimaDoBeiral >= 0, `comprido: não passou por baixo do teto (${r.c.cx}, ${r.c.cy}, modo ${r.c.modo})`);
  }
  // Teto liso (pedra): não anda de cabeça para baixo; fica na parede.
  {
    const r = subir(comBeiral(10, M.PEDRA), { mx: 0, my: -1 }, 300);
    assert.ok(!r.teto && r.emCimaDoBeiral < 0 && r.c.modo === PAREDE, `liso: entrou embaixo do teto (${r.c.cx}, ${r.c.cy}, modo ${r.c.modo})`);
  }
  // Embaixo do beiral, S volta para a parede e desce até o chão.
  {
    const w = comBeiral(10, M.COPROLITO), sim = iniciar(w, 130, 91), c = sim.colembolo;
    acao(sim, 'ENTRADA', { mx: 1, my: 0 });
    let t = 0;
    for (; t < 300 && c.modo !== TETO; t++) sim.step();
    assert.equal(c.modo, TETO);
    for (let k = 0; k < 3; k++) sim.step();
    acao(sim, 'ENTRADA', { mx: 0, my: 1 });
    for (t = 0; t < 300 && !(c.modo === CHAO && c.cy > 85); t++) sim.step();
    assert.ok(c.modo === CHAO && c.cy > 85, `não voltou ao chão (${c.cx}, ${c.cy}, modo ${c.modo})`);
  }
});

test('E1 — teto da galeria: sobe a parede, anda de cabeça para baixo o teto inteiro, vira, para no canto e desce pela outra parede', () => {
  // Galeria fechada: paredes ásperas em x 60–70 e 150–160, teto áspero em y 40–50 (79 células).
  const w = tanque();
  fill(w, 1, 96, 222, 126, M.AGREGADO);
  fill(w, 60, 40, 70, 95, M.AGREGADO); fill(w, 150, 40, 160, 95, M.AGREGADO); fill(w, 71, 40, 149, 50, M.AGREGADO);
  // Ancorado, como o solo pintado da fase (senão o teto comprido desaba na bancada de teste).
  for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.AGREGADO) w.anchor[i] = 1;
  const sim = iniciar(w, 100, 91), c = sim.colembolo;
  const ate = (cond, max, nome) => {
    for (let t = 0; t < max; t++) { if (cond()) return; sim.step(); assert.ok(!dentro(sim), `t${w.tick}: dentro de sólido`); }
    assert.ok(cond(), `${nome} (${c.cx}, ${c.cy}, modo ${c.modo})`);
  };
  acao(sim, 'ENTRADA', { mx: -1, my: 0 });
  ate(() => c.modo === TETO, 400, 'não chegou ao teto pela parede da esquerda');
  // Ainda apertando o que apertava na parede: segue pelo teto, para longe dela.
  ate(() => c.cx >= 110, 200, 'não andou pelo teto');
  assert.equal(c.modo, TETO);
  // Soltou e apertou A de novo: anda para a esquerda, de cabeça para baixo.
  acao(sim, 'ENTRADA', { mx: 0, my: 0 }); sim.step();
  acao(sim, 'ENTRADA', { mx: -1, my: 0 });
  const x0 = c.cx;
  for (let t = 0; t < 30; t++) sim.step();
  assert.ok(c.modo === TETO && c.cx < x0 - 10, `não virou no teto (${x0} → ${c.cx}, modo ${c.modo})`);
  // D até o canto da direita: para lá, agarrado.
  acao(sim, 'ENTRADA', { mx: 1, my: 0 });
  ate(() => c.cx >= 140, 300, 'não chegou ao canto da direita');
  for (let t = 0; t < 40; t++) sim.step();
  assert.ok(c.modo === TETO && c.cx >= 140, `não ficou no canto (${c.cx}, modo ${c.modo})`);
  // S: desce pela parede da direita até o chão.
  acao(sim, 'ENTRADA', { mx: 0, my: 1 });
  ate(() => c.modo === CHAO, 300, 'não desceu pela parede');
  assert.ok(c.cx >= 140 && c.cy > 85, `desceu fora do lugar (${c.cx}, ${c.cy})`);
});

test('E1 — andando sob o beiral com colônia, o grudar leva células dela sem desmanchar o beiral', () => {
  // Como a laje clara da fase (semente 3): beiral fino de matéria orgânica, ancorado, preso a uma
  // parede, com colônia pendurada embaixo. No c7531ea, cada célula que grudava soltava a âncora do
  // solo em volta e o beiral se desfazia em grãos.
  const w = tanque();
  fill(w, 1, 96, 222, 126, M.AGREGADO);
  fill(w, 150, 40, 160, 95, M.AGREGADO);
  fill(w, 90, 40, 149, 42, M.ORGANICA);
  for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.AGREGADO || w.mat[i] === M.ORGANICA) w.anchor[i] = 1;
  for (let x = 92; x <= 146; x += 2) { const i = w.index(x, 43); w.mat[i] = M.VIDA; w.anchor[i] = 1; w.sol[i] = 9; w.solk[i] = 1; w.touch(x, 43); }
  const beiral = [];
  for (let y = 40; y <= 42; y++) for (let x = 90; x <= 149; x++) beiral.push(w.index(x, y));
  const colonia = () => { let n = 0; for (let x = 90; x <= 149; x++) n += w.mat[w.index(x, 43)] === M.VIDA; return n; };
  const n0 = colonia();
  const sim = iniciar(w, 100, 91), c = sim.colembolo;
  acao(sim, 'ENTRADA', { mx: 1, my: 0 });
  let noTeto = 0;
  for (let t = 0; t < 900; t++) {
    sim.step();
    if (c.modo === TETO) noTeto++;
    const solta = beiral.find(i => w.mat[i] !== M.ORGANICA || !w.anchor[i]);
    assert.equal(solta, undefined, `t${w.tick}: o beiral se soltou em (${solta % w.width}, ${w.top + Math.floor(solta / w.width)})`);
  }
  assert.ok(noTeto > 30, `não andou sob o beiral (${noTeto} tiques no teto)`);
  assert.ok(colonia() < n0, `o grudar não levou nada da colônia (${n0} → ${colonia()})`);
});

test('E1 — partícula solta menor que o corpo não barra nem vira degrau: ele a empurra e ela cai; nada se cria', () => {
  // Chão firme (ancorado) e, no caminho, uma pedrinha solta de quartzo (3 × 5, mais alta que o
  // degrau) e um montinho de areia solta (2 × 2).
  const w = tanque();
  fill(w, 1, 96, 222, 126, M.AGREGADO);
  for (let y = 96; y <= 126; y++) for (let x = 1; x <= 222; x++) w.anchor[w.index(x, y)] = 1;
  fill(w, 120, 91, 122, 95, M.QUARTZO); fill(w, 140, 94, 141, 95, M.AREIA);
  const conta = () => {
    let n = 0;
    for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.QUARTZO || w.mat[i] === M.AREIA) n++;
    for (let k = 0; k < w.parts.n; k++) if (w.parts.mat[k] === M.QUARTZO || w.parts.mat[k] === M.AREIA) n++;
    return n;
  };
  const sim = iniciar(w, 100, 91), c = sim.colembolo, n0 = conta();
  acao(sim, 'ENTRADA', { mx: 1, my: 0 });
  let subiu = false;
  for (let t = 0; t < 300 && c.cx < 170; t++) {
    sim.step();
    assert.ok(!dentro(sim), `t${w.tick}: dentro de sólido`);
    assert.equal(conta(), n0, `t${w.tick}: grãos ${conta()} ≠ ${n0}`);
    if (c.cy < 90 || c.modo === PAREDE) subiu = true;
  }
  assert.ok(c.cx >= 170, `a partícula barrou (parou em ${c.cx}, ${c.cy}, modo ${c.modo})`);
  assert.ok(!subiu, 'subiu na partícula (degrau ou parede)');
  // Nenhum grão ficou no ar: os empurrados caíram (voltaram à grade, no chão).
  for (let t = 0; t < 120; t++) sim.step();
  assert.equal(w.parts.n, 0, 'grão ainda voando');
  assert.equal(conta(), n0);
});

test('J1 — o jato de água conserva a matéria (o que sai do colóforo entra na grade)', () => {
  const w = bancada(), sim = iniciar(w, 40, 60), c = sim.colembolo;
  // Boiando na poça, aspira até encher.
  acao(sim, 'ENTRADA', { mx: 0, my: 0, aspira: true });
  for (let t = 0; t < 200 && c.coloforo.agua < K.DOSE * K.DOSES * P.W_AGUA; t++) sim.step();
  acao(sim, 'ENTRADA', { mx: 0, my: 0, aspira: false });
  sim.step();
  assert.equal(c.coloforo.carga, C_AGUA);
  assert.ok(c.coloforo.agua >= K.DOSE * P.W_AGUA, `colóforo com ${c.coloforo.agua}`);
  assert.equal(balance(w), 0, 'aspirar não cria nem apaga água');
  // Jato: a água que sai do colóforo é a que aparece na grade e nas partículas.
  const antes = agua(w), noOrgao = c.coloforo.agua, bebida = w.ledger.absorvida;
  acao(sim, 'DISPARO', { orgao: COLOFORO, vx: K.JATO_V, vy: -800 });
  for (let t = 0; t < 40; t++) { sim.step(); assert.equal(balance(w), 0, `t${w.tick}: balanço`); }
  const saiu = noOrgao - c.coloforo.agua;
  assert.ok(saiu >= K.DOSE * P.W_AGUA * 0.99, `saiu ${saiu}`);
  // Bebe um pouco enquanto boia (absorvida); a conta fecha com ela.
  assert.equal(agua(w) - antes, saiu - (w.ledger.absorvida - bebida));
  // Esvaziar também conserva.
  acao(sim, 'ESVAZIA', { orgao: COLOFORO });
  for (let t = 0; t < 20; t++) sim.step();
  assert.equal(c.coloforo.agua, 0);
  assert.equal(balance(w), 0);
});

test('J1 — mesmo estado e mesmas entradas dão o mesmo salto', () => {
  const rodar = () => {
    const sim = iniciar(bancada(), 130, 91), c = sim.colembolo, rastro = [];
    acao(sim, 'ENTRADA', { mx: -1, my: 0 });
    for (let t = 0; t < 12; t++) sim.step();
    acao(sim, 'SALTO', { vx: -1100, vy: -1500, descarga: true });
    for (let t = 0; t < 70; t++) { sim.step(); rastro.push(c.x, c.y, c.vx, c.vy, c.ang, c.modo); }
    return rastro.join();
  };
  assert.equal(rodar(), rodar());
});

test('J1 — solto debaixo d\'água, sobe (plastrão) e boia na superfície', () => {
  const w = bancada(), sim = iniciar(w, 40, 88), c = sim.colembolo;
  sim.step();
  assert.ok(c.submerso, 'começa submerso');
  let t = 0;
  for (; t < 120 && (c.submerso || c.modo !== AGUA); t++) sim.step();
  assert.ok(!c.submerso && c.modo === AGUA, `boiando (modo ${c.modo}, y ${c.cy})`);
  // A2 (11/12): boia meio submerso, com a linha d'água (66) passando pelo meio do corpo.
  assert.ok(c.cy >= 64 && c.cy <= 67, `chegou à superfície, com a linha d'água no meio do corpo (y ${c.cy})`);
  // Fica boiando, sem afundar nem se afogar.
  for (let k = 0; k < 90; k++) { sim.step(); assert.equal(c.modo, AGUA); }
  assert.ok(c.integ === K.VIDA_MAX && c.hid > K.VIDA_MAX * 0.9);
});

test('J1 — o plastrão dispara o ar comprimido do M3; seca e bebida; renasce no abrigo', () => {
  const w = bancada(), sim = iniciar(w, 130, 91), c = sim.colembolo;
  const ar = c.plastrao.ar, flashes = w.parts.flashes.length;
  acao(sim, 'DISPARO', { orgao: PLASTRAO, vx: 2000, vy: 1200 });
  for (let t = 0; t < 30; t++) sim.step();
  assert.equal(w.parts.flashes.length, flashes + 1, 'uma explosão do M3');
  assert.ok(c.plastrao.ar < ar, 'gastou uma dose');
  // Seca: em cima da pedra (nada úmido em volta) a hidratação cai; no chão de agregado úmido, não;
  // na poça, bebendo, volta.
  c.colocar(w, 202, 45);
  const h0 = c.hid;
  for (let t = 0; t < 300; t++) sim.step();
  assert.ok(c.hid < h0 - 300, `a hidratação caiu no ar seco (${h0} → ${c.hid})`);
  c.colocar(w, 150, 91);
  const h1 = c.hid;
  for (let t = 0; t < 100; t++) sim.step();
  assert.equal(c.hid, h1, 'no agregado úmido não seca');
  c.hid = 3000;
  const seca = c.hid;
  c.colocar(w, 40, 60);
  for (let t = 0; t < 120; t++) sim.step();
  assert.ok(c.hid > seca, 'bebendo, a hidratação subiu');
  assert.ok(w.ledger.absorvida > 0);
  // Fogo mata; renasce no abrigo mais perto.
  c.abrigos = [{ x: 120, y: 80, w: 20, h: 12 }];
  c.morrer(w, 'teste');
  assert.equal(c.modo, MORTO);
  for (let t = 0; t <= K.MORTO; t++) sim.step();
  assert.notEqual(c.modo, MORTO);
  assert.ok(Math.abs(c.cx - 130) <= 12 && c.integ === K.VIDA_MAX, `renasceu em ${c.cx},${c.cy}`);
});

test('J1 — na fase gerada ele começa na superfície, ao lado de um bioporo, e não pesa', () => {
  const fase = gerarFase(3);
  const w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false), c = sim.colembolo;
  assert.ok(c, 'a fase tem colêmbolo');
  const boca = w.g4.bocas.find(b => !b.viva);
  assert.ok(Math.abs(c.cx - boca.x) < boca.r + 100, `perto da boca (${c.cx} × ${boca.x})`);
  assert.ok(c.cy < fase.faixas.superficie[c.cx] + 2, 'na superfície');
  assert.equal(c.modo, CHAO);
  sim.actions.enqueue({ tique: 1, ferramenta: 'FOCO', x: c.cx, y: c.cy + 100, raio: 0 });
  acao(sim, 'ENTRADA', { mx: 1, my: 0 });
  let custo = 0;
  const run = c.run.bind(c);
  c.run = w => { const a = performance.now(); run(w); custo += performance.now() - a; };
  for (let t = 0; t < 300; t++) {
    sim.step();
    assert.ok(!dentro(sim), `t${w.tick}: dentro de sólido`);
  }
  console.log(`custo do colêmbolo: ${(custo / 300 * 1000).toFixed(1)} µs por tique (andando na fase)`);
});

// Boca de túnel na parede (decisão do Marco, 10/12/2026): só subindo (W), atravessa a boca de até
// K.PONTE células alinhado à parede, sem deitar nem soltar; descendo (S), também; apertando para o
// lado da parede, entra se couber; a boca mais alta que o alcance vira chão: ele sobe nela.
test('Boca de túnel — atravessa alinhado até PONTE, entra só apertando para a parede', () => {
  const cena = alt => {
    const w = tanque();
    fill(w, 1, 96, 222, 126, M.AGREGADO);
    fill(w, 120, 20, 160, 95, M.AGREGADO);
    fill(w, 120, 61 - alt, 150, 60, M.AR);
    for (let y = 20; y <= 126; y++) for (let x = 1; x <= 222; x++) { const i = w.index(x, y); if (w.mat[i] === M.AGREGADO) w.anchor[i] = 1; }
    return iniciar(w, 110, 91);
  };
  // Sobe com `tecla` depois de agarrar; devolve o que aconteceu em 140 tiques.
  const subir = (alt, entrada, depois = null) => {
    const sim = cena(alt), c = sim.colembolo;
    let trocou = false, saiu = false, minY = 999, dentro = false;
    acao(sim, 'ENTRADA', { mx: 1, my: 0 });
    for (let t = 0; t < 140; t++) {
      if (c.modo === PAREDE && !trocou) { trocou = true; acao(sim, 'ENTRADA', entrada); }
      if (depois && t === depois.t) acao(sim, 'ENTRADA', depois.entrada);
      sim.step();
      if (trocou && c.cy < 88 && c.cy > 25 && c.modo !== PAREDE) saiu = true;
      if (c.cx > 121 && c.cx < 151 && c.cy > 61 - alt && c.cy < 61) dentro = true;
      minY = Math.min(minY, c.cy);
    }
    return { c, saiu, minY, dentro };
  };
  for (const alt of [5, 7, 9, 12, K.PONTE]) {
    const r = subir(alt, { mx: 0, my: -1 });
    assert.ok(!r.saiu && !r.dentro, `boca de ${alt}: soltou a parede ou entrou (${r.c.cx}, ${r.c.cy}, modo ${r.c.modo})`);
    assert.ok(r.minY <= 20, `boca de ${alt}: não passou da boca (chegou a y ${r.minY})`);
  }
  // Mais alta que o alcance: sobe no chão da boca (como no topo de uma parede).
  for (const alt of [K.PONTE + 1, 24]) {
    const r = subir(alt, { mx: 0, my: -1 });
    assert.ok(r.c.modo === CHAO && r.c.cy === 56 && r.c.cx > 115, `boca de ${alt}: não subiu no chão da boca (${r.c.cx}, ${r.c.cy}, modo ${r.c.modo})`);
  }
  // Apertando para o lado da parede: entra onde o casco cabe (9 células); onde não cabe, atravessa.
  assert.ok(subir(9, { mx: 1, my: 0 }).dentro, 'boca de 9, apertando para a parede: não entrou');
  assert.ok(subir(12, { mx: 1, my: -1 }).dentro, 'boca de 12, na diagonal para a parede: não entrou');
  const estreita = subir(7, { mx: 1, my: 0 });
  assert.ok(!estreita.dentro && estreita.minY <= 20, `boca de 7, apertando para a parede: não atravessou (y ${estreita.minY})`);
  // Descendo: sobe além da boca e volta com S; atravessa sem cair e chega ao chão pela parede.
  const sim = cena(12), c = sim.colembolo;
  let trocou = false, caiu = false;
  acao(sim, 'ENTRADA', { mx: 1, my: 0 });
  for (let t = 0; t < 150; t++) {
    if (c.modo === PAREDE && !trocou) { trocou = true; acao(sim, 'ENTRADA', { mx: 0, my: -1 }); }
    if (t === 60) acao(sim, 'ENTRADA', { mx: 0, my: 1 });
    sim.step();
    if (c.modo === AR) caiu = true;
    assert.ok(!dentro(sim), `descendo t${t}: dentro de sólido em ${c.cx},${c.cy}`);
  }
  assert.ok(!caiu && c.modo === CHAO && c.cy === 91, `descendo pela boca de 12: caiu ou não chegou ao chão (${c.cx}, ${c.cy}, modo ${c.modo})`);
  // Parado no meio do vão, fica (os dois lábios seguram).
  const p = subir(12, { mx: 0, my: -1 }, { t: 40, entrada: { mx: 0, my: 0 } });
  assert.ok(p.c.modo === PAREDE && p.c.cy > 48 && p.c.cy < 60, `parado no vão: não ficou (${p.c.cx}, ${p.c.cy}, modo ${p.c.modo})`);
});
