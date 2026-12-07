import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { M, P, CAP, CLIMA } from '../src/sim/params.js';
import { paintedOptions } from '../src/sim/pintura.js';
import { balance } from '../src/sim/water.js';
import { gerarFase, faseOptions, umidadeDaSafra } from '../src/sim/fase.js';
import { solDaHora, capacidadeDeCampo, luzDaHora } from '../src/sim/clima.js';
import { experimento } from '../src/sim/bancada-c1.js';
import { cena, caixa, fechar } from '../src/sim/bancada-j2.js';

// C1, Parte A (docs/clima-c1.md): a chuva tem tipo e duração, a água sai (fundo, evaporação, raiz,
// enxurrada), o livro-caixa da água fecha, o nitrato sai pelo fundo e o amônio fica, e a água total
// para de crescer sob temporal contínuo. As ações entram como pelos botões (fila de ações).

const montar = id => {
  const b = experimento(id).montar(), w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  return { b, w, sim };
};
const botao = ({ b, w, sim }, k) => { for (const a of b.acoes[k].gerar(w.tick + 1)) sim.actions.enqueue(a); };
const roda = (c, n, cada) => { for (let t = 0; t < n; t++) { c.sim.step(); cada?.(); } };
const livre = w => { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === M.AGUA && !w.anchor[i]) n++; return n; };

test('sol e hora: noite sem sol, meio-dia no máximo, inteiro', () => {
  const D = CLIMA.DIA;
  assert.equal(solDaHora(0, D), 0);
  assert.equal(solDaHora(D / 4, D), 0);
  assert.equal(solDaHora(D / 2, D), 256);
  assert.equal(solDaHora((3 * D) / 4 + 1, D), 0);
  assert.ok(solDaHora(D / 3, D) > 0 && solDaHora(D / 3, D) < 256);
  assert.ok(Number.isInteger(solDaHora(D / 3 + 7, D)));
  assert.ok(capacidadeDeCampo(M.ARGILA) < P.MUD_WATER, 'a argila não vira lama na capacidade de campo');
});

test('luz da hora: noite escura e azulada, pôr do sol quente, sem salto', () => {
  const D = CLIMA.DIA, lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const meio = luzDaHora(D / 2, D), noite = luzDaHora(0, D);
  // O momento mais quente da tarde.
  let poente = meio;
  for (let h = D / 2; h < D; h += 6) { const l = luzDaHora(h, D); if (l.cena[0] / l.cena[2] > poente.cena[0] / poente.cena[2]) poente = l; }
  assert.ok(lum(noite.cena) < 0.6 * lum(meio.cena), 'a noite escurece a cena');
  assert.ok(noite.cena[2] / noite.cena[0] > 1.5, 'a noite é azulada');
  assert.ok(poente.cena[0] / poente.cena[2] > 1.4 && poente.ceu[0] / poente.ceu[2] > 2, 'o pôr do sol é quente');
  assert.ok(lum(noite.ceu) < 0.15 * lum(meio.ceu), 'o céu quase apaga à noite');
  assert.ok(lum(luzDaHora(D / 2, D, true).ceu) < lum(meio.ceu), 'chovendo, nublado');
  for (let h = 1; h < D; h++) {
    const a = luzDaHora(h - 1, D), b = luzDaHora(h, D);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(a.cena[k] - b.cena[k]) < 0.02 && Math.abs(a.ceu[k] - b.ceu[k]) < 0.03, `salto na hora ${h}`);
  }
});

test('quatro chuvas: a água fecha e cada tipo molha diferente', () => {
  const c = montar('chuvas'), { w, sim } = c;
  botao(c, 0);
  roda(c, 2400, () => { if (w.tick % 200 === 0) assert.equal(balance(w), 0, `livro-caixa da água no tique ${w.tick}`); });
  const cl = sim.clima, T = [[3, 39], [42, 78], [81, 117], [120, 156]];
  const k = T.map(([a, b]) => ({ chuva: cl.somaX('chuva', a, b), fundo: cl.somaX('drenada', a, b), escoada: cl.somaX('escoada', a, b), evap: cl.somaX('evaporada', a, b) }));
  // Quanto mais forte, mais chove; a garoa não chega ao fundo pelo solo nem escorre; o temporal escorre.
  assert.ok(k[0].chuva < k[1].chuva && k[1].chuva < k[2].chuva && k[2].chuva < k[3].chuva, JSON.stringify(k));
  assert.equal(k[0].escoada, 0, 'a garoa não faz enxurrada');
  assert.ok(k[3].escoada > k[2].escoada && k[3].escoada > 0, 'o temporal escorre mais que a forte');
  assert.ok(k[3].fundo > k[0].fundo * 10, 'no temporal a água chega ao fundo');
  // Depois da chuva o sol evapora (a hora anda), igual nos quatro trechos.
  assert.ok(k.every(q => q.evap > 0));
  assert.equal(cl.chuvas.length, 0, 'as chuvas acabaram (duração do tipo)');
});

test('temporal contínuo: a água total e a água solta param de crescer', () => {
  const c = montar('chuvas'), { w, sim } = c;
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo: 4, duracao: 0 });
  const tot = [], sol = [];
  roda(c, 4800, () => { if (w.tick % 1200 === 0) { tot.push(w.totalWater()); sol.push(livre(w)); assert.equal(balance(w), 0); } });
  const chuvaJanela = 4 * 37 * 1200 * CLIMA.CHUVAS[4].taxa * CLIMA.CHUVAS[4].agua / 1024;
  const [, , a, b] = tot;
  assert.ok(Math.abs(b - a) < chuvaJanela * 0.05, `a água total ainda cresce: ${tot.join(', ')}`);
  assert.ok(sol[3] <= sol[2] * 1.1 + 20, `a água solta ainda cresce: ${sol.join(', ')}`);
  assert.ok(sim.clima.contas.drenada + sim.clima.contas.escoada > chuvaJanela, 'a água sai');
});

test('o fundo leva o nitrato e não o amônio do solo; o livro do N fecha', () => {
  // Mecanismo: solo acima da capacidade de campo no ralo, com nitrato e amônio.
  const s = cena(20, 20);
  caixa(s, 0, 19, 0, 19, M.PEDRA); caixa(s, 1, 18, 0, 9, M.AR);
  caixa(s, 1, 18, 10, 18, M.AGREGADO, { agua: CAP[M.AGREGADO], no3: 30, nh4: 30 });
  const b = { scene: fechar(s), clima: { ralos: [{ x0: 1, x1: 18, y0: 17, y1: 18 }] } };
  const w = new World(1, paintedOptions(b.scene)), sim = new Simulation(w, false);
  sim.bancada(b);
  // O ralo: as linhas 17 e 18.
  const soma = c => { let n = 0; for (let y = 17; y <= 18; y++) for (let x = 1; x <= 18; x++) n += w.bio[c][w.index(x, y)]; return n; };
  const no3 = soma('no3'), nh4 = soma('nh4'), lix = w.nitro.lixiviado;
  sim.clima.run(w);
  assert.ok(soma('no3') < no3, 'o nitrato sai com a água');
  assert.equal(soma('nh4'), nh4, 'o amônio fica preso');
  assert.equal(w.nitro.lixiviado - lix, no3 - soma('no3'), 'o nitrato que saiu é o lixiviado');
  assert.equal(balance(w), 0);
  // Bancada: com chuva moderada, sai mais N pelo fundo do copo de nitrato que do de amônio.
  const c = montar('nitrato');
  botao(c, 0);
  roda(c, 1350, () => { if (c.w.tick % 150 === 0) assert.equal(c.sim.alca.nitrogenio(c.w).saldo, 0, `livro do N no tique ${c.w.tick}`); });
  const cl = c.sim.clima, e = cl.somaX('nDrenado', 8, 74), d = cl.somaX('nDrenado', 86, 152);
  assert.ok(e > 0 && e > d, `nitrato ${e} × amônio ${d}`);
  assert.equal(balance(c.w), 0);
});

test('a raiz bebe: o solo em volta seca, de dia mais que à noite, e o controle não', () => {
  const c = montar('raiz'), { w, sim } = c;
  const perto = (a, b) => { let t = 0; for (let y = 41; y <= 51; y++) for (let x = a; x <= b; x++) { const i = w.index(x, y), m = w.mat[i]; if (CAP[m] && m !== M.RAIZ) t += w.wat[i]; } return t; };
  const raiz0 = perto(8, 74), ctrl0 = perto(86, 152);
  // Começa às 8 h: 600 tiques de dia.
  roda(c, 600);
  const dia = sim.clima.contas.bebida;
  assert.ok(dia > 0, 'de dia a raiz bebe');
  botao(c, 0); // Noite
  roda(c, 1);
  const n0 = sim.clima.contas.bebida;
  roda(c, 300);
  const noite = sim.clima.contas.bebida - n0;
  assert.ok(noite * 600 < dia * 300 * 0.5, `à noite bebe bem menos (dia ${dia} em 600, noite ${noite} em 300)`);
  assert.ok(raiz0 - perto(8, 74) > (ctrl0 - perto(86, 152)) + sim.clima.contas.bebida * 0.5, 'o solo em volta da raiz seca mais que o controle');
  assert.equal(balance(w), 0);
});

test('clima determinístico: mesmas ações, mesmo mundo', () => {
  const rodar = () => {
    const c = montar('chuvas');
    botao(c, 0);
    roda(c, 700);
    c.sim.actions.enqueue({ tique: c.w.tick + 1, ferramenta: 'HORA', x: 1000, y: 0, raio: 0 });
    roda(c, 200);
    const h = createHash('sha256');
    for (const l of [c.w.mat, c.w.wat, c.w.bio.no3, c.w.bio.nh4]) h.update(l);
    h.update(JSON.stringify([c.w.ledger, c.sim.clima.contas]));
    return h.digest('hex');
  };
  assert.equal(rodar(), rodar());
});

test('safra: a umidade inicial muda pelo ponto da safra; o encharcado fica', () => {
  const fase = gerarFase(1);
  const v0 = umidadeDaSafra(fase, 'V0'), r9 = umidadeDaSafra(fase, 'R9');
  assert.equal(umidadeDaSafra(fase, undefined), fase.wat, 'sem ?safra=, a do gerador');
  let maisV0 = 0, menosR9 = 0, lama = 0;
  for (let i = 0; i < fase.wat.length; i++) {
    const m = fase.mat[i];
    if (!CAP[m] || m === M.RAIZ) continue;
    if (fase.wat[i] >= CAP[m]) { assert.equal(v0[i], fase.wat[i]); assert.equal(r9[i], fase.wat[i]); continue; }
    if (v0[i] > fase.wat[i]) maisV0++;
    if (r9[i] < fase.wat[i]) menosR9++;
    if (m === M.ARGILA && v0[i] >= P.MUD_WATER) lama++;
  }
  assert.ok(maisV0 > 1000 && menosR9 > 1000);
  assert.equal(lama, 0, 'a argila não vira lama pela safra');
});

test('na fase: chove do céu, o livro-caixa fecha e a parte de fora também recebe e drena', () => {
  const fase = gerarFase(3), w = new World(fase.semente, faseOptions(fase)), sim = new Simulation(w, false);
  assert.ok(sim.clima, 'a fase tem clima');
  sim.actions.enqueue({ tique: 1, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo: 4, duracao: 0 });
  for (let t = 0; t < 200; t++) sim.step();
  const k = sim.clima.contas;
  assert.equal(balance(w), 0);
  assert.equal(w.rain, CLIMA.CHUVAS[4].nivel, 'o resto do motor vê a chuva');
  assert.ok(k.chuva > k.fora && k.fora > 0, 'chove na região (gotas) e fora dela (por coluna)');
  assert.equal(sim.alca.nitrogenio(w).saldo, 0, 'livro do N');
  sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo: 0 });
  sim.step(); sim.step();
  assert.equal(w.rain, 0);
  assert.equal(sim.clima.chuvas.length, 0);
});
