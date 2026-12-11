import { M, P, CAP, CLIMA, RECIFE_AGUA as RA, MINHOCA } from './params.js';
import { hash } from './rng.js';
import { gerarFase, epsDaFase } from './fase.js';
import { cena, pinta, caixa, moldura, copo, fechar, raiz, conta, colar, separar, deFase, PISO } from './bancada-j2.js';
import { NOME_CHUVA, capacidadeDeCampo } from './clima.js';
import { balance } from './water.js';
import { TERRA } from './bancada-e1.js';
import { ESPECIE as E, tomDaAgua } from './recife.js';
import { ATRAI, EVITA } from './minhoca.js';

// Bancada do C1 (?cena=c1&exp=<id>): o clima, Partes A e B (docs/clima-c1.md). Um experimento por tela, no
// formato das bancadas do J2 e do E1: a cena pintada (ou recortada da fase), os botões que enfileiram
// ações (CLIMA começa ou para uma chuva; HORA põe a hora do dia) e a medição, que só lê o mundo e as
// contas do clima. b.clima: as opções do clima da bancada (sup = a superfície por coluna; ralos = os
// drenos do fundo; porColuna = as contas por coluna, para comparar os trechos lado a lado).
//
// A água sai por onde sai na fase: pelo ralo do fundo (a água acima da capacidade de campo, com o
// nitrato), pela evaporação na superfície (segue o sol), pela raiz que bebe e pela enxurrada (a lâmina
// funda na superfície escorre para fora do corte). As quantidades aparecem em gotas cheias (W_AGUA).

const W = 160, H = 96;
const gotas = v => Math.round(v / P.W_AGUA);
const s = t => Math.round(t / P.TICK_HZ);
const K_LENTO = MINHOCA.LENTO;
// Ações dos botões (t = primeiro tique livre).
const chover = (t, tipo, x0, x1, duracao) => ({ tique: t, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo, x0, x1, duracao });
const hora = (t, h) => ({ tique: t, ferramenta: 'HORA', x: Math.round(h * CLIMA.DIA / 24), y: 0, raio: 0 });
const solo = m => CAP[m] > 0 && m !== M.RAIZ;
// Parte B: a memória da chuva em v/256 (ação UMIDADE), d dias seguidos sem chuva (ação SECA: o tom do
// recife) e o nome do tom da água (recife.js, tomDaAgua). Os botões de seca põem os dois juntos.
const umidade = (t, v) => ({ tique: t, ferramenta: 'UMIDADE', x: v, y: 0, raio: 0 });
const seca = (t, d) => ({ tique: t, ferramenta: 'SECA', x: d, y: 0, raio: 0 });
const pct = v => `${Math.round(v * 100 / 256)}%`;
const RD = RA.DIAS;
export const NOME_TOM = ['molhado: incha', 'normal (cor cheia)', `desbotado (fosco; ${RD[0]} dias sem chuva)`,
  `seco: encolhe e vira pó (${RD[1]} dias sem chuva)`, `seca extrema (${RD[2]} dias sem chuva)`];
// Os botões de seca: d dias sem chuva, com a memória da chuva de quem está assim (para a minhoca e o
// Pilobolus, que leem a memória).
export const SECAS = [[2, 170, 'Normal (2 dias sem chuva)'], [RD[0], 130, `${RD[0]} dias sem chuva`], [RD[1], 60, `${RD[1]} dias sem chuva`], [RD[2], 20, `${RD[2]} dias sem chuva`]];
const botoesSeca = () => SECAS.map(([d, m, rotulo]) => ({ rotulo, gerar: t => [chover(t, 0), umidade(t, m), seca(t, d)] }));
const diasTxt = (sim, w) => { const d = sim.clima.diasSemChuva(w); return w.rain > 0 ? 'chovendo' : `${d < 10 ? d.toFixed(1) : Math.round(d)} dias sem chuva`; };
const relogio = (h, dia) => { const m = Math.floor(h * 24 * 60 / dia); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// O trecho de um corte da fase entre as duas primeiras covas da G4 (fase.js, covasG4): x0 e o alto y0 (a
// superfície a `acima` linhas do alto).
function trecho(f, jw, acima) {
  const sup = f.faixas.superficie, colos = [...f.covas].sort((a, b) => a - b);
  const meio = colos.length > 1 ? (colos[0] + colos[1]) >> 1 : f.width >> 1;
  return [meio - (jw >> 1), Math.max(0, sup[meio] - acima)];
}

// Perfil de solo pintado: 2 linhas de matéria orgânica por cima e agregado (nas cores de terra da fase,
// como na bancada do E1) com manchas de orgânica, com `umido`/256 da capacidade de água.
function perfil(c, x0, x1, y0, y1, umido, pontos = true) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const m = y < y0 + 2 || (pontos && hash(5, x, y, 31) % 9 === 0) ? M.ORGANICA : M.AGREGADO;
    pinta(c, x, y, m, m === M.AGREGADO ? { agua: (CAP[m] * umido) >> 8, eps: 200, cores: TERRA } : { agua: (CAP[m] * umido) >> 8 });
  }
}
// Medição (só lê): água guardada no solo, poça (água solta), fundura molhada.
const noSolo = (w, x0, x1, y0, y1) => conta(w, x0, x1, y0, y1, i => solo(w.mat[i]) ? w.wat[i] : 0);
const naCena = (c, x0, x1, y0, y1) => { let t = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * c.width + x; if (solo(c.mat[i])) t += c.wat[i]; } return t; };
const poca = (w, x0, x1, y0, y1) => conta(w, x0, x1, y0, y1, i => w.mat[i] === M.AGUA && !w.anchor[i] ? w.wat[i] : 0);
// A última linha (contada da superfície y0) cuja umidade média passou `base`/256 da capacidade em mais
// de 20/256: até onde a frente de molhamento chegou.
function frente(w, x0, x1, y0, y1, base) {
  let f = 0;
  for (let y = y0; y <= y1; y++) {
    let a = 0, n = 0;
    for (let x = x0; x <= x1; x++) { const i = w.index(x, y), m = w.mat[i]; if (solo(m)) { a += w.wat[i] * 256 / CAP[m]; n++; } }
    if (n && a / n > base + 20) f = y - y0 + 1;
  }
  return f;
}
const contas = (cl, x0, x1) => ({ chuva: cl.somaX('chuva', x0, x1), fundo: cl.somaX('drenada', x0, x1), evap: cl.somaX('evaporada', x0, x1),
  escoada: cl.somaX('escoada', x0, x1), bebida: cl.somaX('bebida', x0, x1), n: cl.somaX('nDrenado', x0, x1) });
const chuvaAgora = (sim, w) => {
  const c = sim.clima?.chuvas ?? [];
  if (!c.length) return 'sem chuva';
  const fim = Math.max(...c.map(z => z.fim));
  return `chovendo${c.some(z => z.fim < 0) ? ' sem fim' : `, faltam ${s(fim - w.tick)} s`}`;
};

// 1. Quatro chuvas, o mesmo solo: garoa, moderada, forte e temporal, cada uma no seu trecho, lado a lado,
// com a duração de cada tipo. Solo meio seco (como no fim de uma semana sem chuva), ralo no fundo e, em
// cada trecho, os mesmos dois canais abertos (bioporos, de minhoca ou de raiz morta) da superfície ao
// fundo: a lâmina que se forma na chuva forte desce por eles direto ao ralo.
const CH = { topo: 30, ralo: 3, umido: 120, canais: [9, 26], trechos: [[3, 39], [42, 78], [81, 117], [120, 156]] };
function chuvas() {
  const c = cena(), F = CH;
  moldura(c);
  caixa(c, 0, 2, 0, PISO - 1, M.PEDRA); caixa(c, W - 3, W - 1, 0, PISO - 1, M.PEDRA);
  for (let k = 1; k < F.trechos.length; k++) caixa(c, F.trechos[k - 1][1] + 1, F.trechos[k][0] - 1, 0, PISO - 1, M.PEDRA);
  for (const [x0, x1] of F.trechos) {
    perfil(c, x0, x1, F.topo, PISO - 1, F.umido);
    for (const d of F.canais) caixa(c, x0 + d, x0 + d, F.topo, PISO - 1, M.AR);
  }
  const ini = F.trechos.map(([x0, x1]) => naCena(c, x0, x1, F.topo, PISO - 1));
  return {
    scene: fechar(c),
    clima: { sup: new Int16Array(W).fill(F.topo), ralos: F.trechos.map(([x0, x1]) => ({ x0, x1, y0: PISO - F.ralo, y1: PISO - 1 })), porColuna: true },
    acoes: [
      { rotulo: 'Chover nas quatro', gerar: t => F.trechos.map(([x0, x1], k) => chover(t, k + 1, x0, x1)) },
      { rotulo: 'Parar', gerar: t => [chover(t, 0)] },
    ],
    medir(sim, w) {
      const cl = sim.clima;
      return chuvaAgora(sim, w) + ' — ' + F.trechos.map(([x0, x1], k) => {
        const a = contas(cl, x0, x1), d = noSolo(w, x0, x1, F.topo, PISO - 1) - ini[k];
        return `${NOME_CHUVA[k + 1]}: choveu ${gotas(a.chuva)}, o solo guardou ${d >= 0 ? '+' : ''}${gotas(d)}, molhou ${frente(w, x0, x1, F.topo, PISO - 1, F.umido)} linhas, poça ${gotas(poca(w, x0, x1, 0, PISO - 1))}, `
          + `fundo ${gotas(a.fundo)}, enxurrada ${gotas(a.escoada)}, evaporou ${gotas(a.evap)}`;
      }).join(' · ');
    },
  };
}

// 2. Plantio direto × convencional sob chuva forte: o mesmo trecho da fase (semente 1) com os dois
// manejos (como na bancada do J2), agora com o ralo no fundo, a evaporação e a enxurrada. A superfície
// fica a `acima` linhas do alto: a pilha de palha do direto chega a umas 30 linhas acima dela, e a
// chuva tem de cair do céu sobre ela. O ralo fica nas linhas de baixo da cena (abaixo da tela no
// celular deitado: os números contam).
const MAN = { semente: 1, jw: 77, acima: 46, ralo: 3 };
function manejo() {
  const F = MAN;
  const direto = gerarFase(F.semente), conv = gerarFase(F.semente, { manejo: 'convencional' });
  const sup = direto.faixas.superficie, colos = [...direto.covas].sort((a, b) => a - b);
  const meio = colos.length > 1 ? (colos[0] + colos[1]) >> 1 : direto.width >> 1;
  const x0 = meio - (F.jw >> 1), y0 = Math.max(0, sup[meio] - F.acima);
  const c = cena(); caixa(c, 0, W - 1, 0, H - 1, M.PEDRA);
  const lados = [[2, 1 + F.jw], [4 + F.jw, 3 + 2 * F.jw]], fases = [direto, conv];
  const supCena = new Int16Array(W);
  lados.forEach(([a], k) => {
    const f = fases[k];
    colar(c, f, epsDaFase(f), x0, y0, a, F.jw, H);
    for (let x = 0; x < F.jw; x++) supCena[a + x] = f.faixas.superficie[x0 + x] - y0;
  });
  separar(c, 0); separar(c, 2 + F.jw); separar(c, W - 2);
  const ini = lados.map(([a, b]) => naCena(c, a, b, 0, H - 1));
  const agr0 = lados.map(([a, b]) => { let n = 0; for (let y = 0; y < H; y++) for (let x = a; x <= b; x++) if (c.mat[y * W + x] === M.AGREGADO) n++; return n; });
  return {
    scene: deFase(c, direto),
    clima: { sup: supCena, ralos: lados.map(([a, b]) => ({ x0: a, x1: b, y0: H - F.ralo, y1: H - 1 })), porColuna: true },
    acoes: [
      { rotulo: `Chuva forte (${s(CLIMA.CHUVAS[3].duracao)} s)`, gerar: t => [chover(t, 3)] },
      { rotulo: 'Sol a pino', gerar: t => [hora(t, 12)] },
    ],
    medir(sim, w) {
      const cl = sim.clima;
      return chuvaAgora(sim, w) + ' — ' + lados.map(([a, b], k) => {
        const q = contas(cl, a, b), d = noSolo(w, a, b, 0, H - 1) - ini[k];
        const agr = conta(w, a, b, 0, H - 1, i => w.mat[i] === M.AGREGADO);
        return `${k ? 'convencional' : 'direto'}: choveu ${gotas(q.chuva)}, entrou no solo e na palha ${d >= 0 ? '+' : ''}${gotas(d)}, poça ${gotas(poca(w, a, b, 0, H - 1))}, `
          + `enxurrada ${gotas(q.escoada)}, fundo ${gotas(q.fundo)}, evaporou ${gotas(q.evap)}; ${agr0[k] - agr} agregados desmancharam`;
      }).join(' · ');
    },
  };
}

// 3. O fundo leva o nitrato: agregado poroso com nitrato (esquerda) e com amônio (direita), os
// macroporos (canais verticais) por onde a chuva desce, e o ralo no fundo de cada copo. O nitrato vai
// com a água e sai pelo ralo (lixiviado); o amônio fica preso no agregado.
const NIT = { copos: [[8, 74], [86, 152]], topo: 30, solo: [38, 58], dose: 20, eps: 200, canal: 3, ralo: 2 };
function nitrato() {
  const c = cena(), F = NIT;
  moldura(c);
  F.copos.forEach(([x0, x1], k) => {
    copo(c, x0, x1, F.topo, F.solo[1]);
    caixa(c, x0, x1, F.solo[0], F.solo[1], M.AGREGADO, k ? { nh4: F.dose, eps: F.eps, cores: TERRA } : { no3: F.dose, eps: F.eps, cores: TERRA });
    for (let x = x0 + 1; x <= x1; x += F.canal) caixa(c, x, x, F.solo[0], F.solo[1], M.AR);
  });
  const sup = new Int16Array(W).fill(F.solo[0]);
  return {
    scene: fechar(c),
    clima: { sup, ralos: F.copos.map(([x0, x1]) => ({ x0, x1, y0: F.solo[1] - F.ralo + 1, y1: F.solo[1] })), porColuna: true },
    acoes: [
      { rotulo: `Chuva moderada (${s(CLIMA.CHUVAS[2].duracao)} s)`, gerar: t => [chover(t, 2)] },
      { rotulo: 'Temporal', gerar: t => [chover(t, 4)] },
    ],
    medir(sim, w) {
      const cl = sim.clima, [[a0, a1], [b0, b1]] = F.copos, [y0, y1] = [F.topo, F.solo[1]];
      const no3 = (a, b) => conta(w, a, b, y0, y1, i => w.bio.no3[i]), nh4 = (a, b) => conta(w, a, b, y0, y1, i => w.bio.nh4[i]);
      const e = contas(cl, a0, a1), d = contas(cl, b0, b1);
      return `${chuvaAgora(sim, w)} — nitrato: ${no3(a0, a1)} no copo, ${e.n} saíram pelo fundo com ${gotas(e.fundo)} de água`
        + ` · amônio: ${nh4(b0, b1)} no copo (virou nitrato: ${no3(b0, b1)}), ${d.n} saíram pelo fundo com ${gotas(d.fundo)} de água`
        + ` — N lixiviado no total: ${w.nitro?.lixiviado ?? 0}`;
    },
  };
}

// 4. A raiz bebe: dois copos de solo úmido; na esquerda, uma raiz viva deitada (ponta à direita); a
// direita é o controle. De dia a raiz tira água da zona dos pelos: o solo em volta dela clareia (seca)
// e a secura se espalha devagar; à noite ela quase para; no solo seco (abaixo do ponto de murcha) ela
// não consegue mais tirar.
const RZ = { copos: [[8, 74], [86, 152]], topo: 28, solo: [34, 58], umido: 200, eixo: 46, raio: 2, h0: 8 };
function raizBebe() {
  const c = cena(), F = RZ;
  moldura(c);
  F.copos.forEach(([x0, x1]) => { copo(c, x0, x1, F.topo, F.solo[1]); perfil(c, x0, x1, F.solo[0], F.solo[1], F.umido); });
  const [x0, x1] = F.copos[0], r = raiz(c, 0, x0 + 3, x1 - 6, F.eixo, F.raio);
  const perto = (w, a, b) => {
    let t = 0, n = 0;
    for (let y = F.eixo - F.raio - 3; y <= F.eixo + F.raio + 3; y++) for (let x = a; x <= b; x++) {
      const i = w.index(x, y), m = w.mat[i];
      if (solo(m)) { t += w.wat[i] * 256 / CAP[m]; n++; }
    }
    return n ? Math.round(t * 100 / n / 256) : 0;
  };
  return {
    scene: fechar(c), raizes: [r],
    clima: { sup: new Int16Array(W).fill(F.solo[0]), hora: Math.round(F.h0 * CLIMA.DIA / 24), porColuna: true },
    acoes: [
      { rotulo: 'Noite', gerar: t => [hora(t, 21)] },
      { rotulo: 'Dia', gerar: t => [hora(t, 9)] },
      { rotulo: 'Garoa', gerar: t => [chover(t, 1)] },
    ],
    medir(sim, w) {
      const cl = sim.clima, [[a0, a1], [b0, b1]] = F.copos, sol = cl.sol(w);
      return `${sol ? `dia (sol ${Math.round(sol * 100 / 256)}%)` : 'noite'}, ${chuvaAgora(sim, w)} — com raiz: umidade em volta da raiz ${perto(w, a0, a1)}%, a raiz bebeu ${gotas(contas(cl, a0, a1).bebida)}`
        + ` · controle: umidade na mesma faixa ${perto(w, b0, b1)}% — o solo começou com ${Math.round(F.umido * 100 / 256)}%; a raiz para abaixo de ${Math.round(CLIMA.MURCHA * 100 / 256)}%`;
    },
  };
}

// 5. Chuva longa: um pedaço grande da fase (semente 1, 320 × 192, da superfície para baixo) sob temporal
// sem fim. A água total sobe e depois para de crescer (o que entra = o que sai pelo fundo, pela
// enxurrada e pelo sol), e o custo do tique também.
const LONGA = { semente: 1, w: 320, h: 192, acima: 30, ralo: 4 };
function longa() {
  const F = LONGA, f = gerarFase(F.semente), sup = f.faixas.superficie;
  const colos = [...f.covas].sort((a, b) => a - b), meio = colos.length > 1 ? (colos[0] + colos[1]) >> 1 : f.width >> 1;
  const x0 = Math.max(0, Math.min(f.width - F.w, meio - (F.w >> 1))), y0 = Math.max(0, sup[meio] - F.acima);
  const c = cena(F.w, F.h); caixa(c, 0, F.w - 1, 0, F.h - 1, M.PEDRA);
  colar(c, f, epsDaFase(f), x0 + 2, y0, 2, F.w - 4, F.h - 2);
  const supCena = new Int16Array(F.w);
  for (let x = 2; x < F.w - 2; x++) supCena[x] = sup[x0 + x] - y0;
  let serie = [], ultimo = -1;
  return {
    scene: deFase(c, f),
    clima: { sup: supCena, ralos: [{ x0: 2, x1: F.w - 3, y0: F.h - 2 - F.ralo, y1: F.h - 3 }] },
    acoes: [
      { rotulo: 'Temporal sem fim', gerar: t => [chover(t, 4, undefined, undefined, 0)] },
      { rotulo: 'Parar', gerar: t => [chover(t, 0)] },
    ],
    medir(sim, w, custo) {
      const k = sim.clima.contas, total = w.totalWater();
      // A água total a cada 5 s, para ver se ainda cresce (a diferença nos últimos 20 s).
      if (ultimo < 0 || w.tick - ultimo >= 5 * P.TICK_HZ) { ultimo = w.tick; serie.push(total); if (serie.length > 5) serie = serie.slice(-5); }
      const dif = serie.length > 1 ? total - serie[0] : 0, livre = conta(w, 0, F.w - 1, 0, F.h - 1, i => w.mat[i] === M.AGUA && !w.anchor[i]);
      return `${chuvaAgora(sim, w)} — água total ${gotas(total)} (${dif >= 0 ? '+' : ''}${gotas(dif)} em ${5 * (serie.length - 1)} s); ${livre} células de água solta; `
        + `choveu ${gotas(k.chuva)}, saiu pelo fundo ${gotas(k.drenada)}, enxurrada ${gotas(k.escoada)}, evaporou ${gotas(k.evaporada)}`
        + (custo ? `; ${custo.ms.toFixed(1)} ms por tique` : '');
    },
  };
}

// 6. Roteiro curto (B1): um trecho da fase (semente 1, da superfície para baixo) com o roteiro de safra
// num dia de ROT.dia tiques (20 s; a chuva dura a mesma parte do dia e a memória da chuva molha e seca
// na mesma medida por dia que na fase). Chove e seca sozinho, pelos dias do roteiro; a previsão fica no
// painel. Os botões mexem na memória da chuva e nos dias sem chuva, para ver o tom da água mudar sem
// esperar.
const ROT = { semente: 1, jw: 156, acima: 30, ralo: 3, dia: 600, hora: 0.3 };
function roteiro() {
  const F = ROT, f = gerarFase(F.semente), sup = f.faixas.superficie, [x0, y0] = trecho(f, F.jw, F.acima);
  const c = cena(); caixa(c, 0, W - 1, 0, H - 1, M.PEDRA);
  colar(c, f, epsDaFase(f), x0, y0, 2, F.jw, H);
  separar(c, 0); separar(c, W - 2);
  const supCena = new Int16Array(W);
  for (let x = 0; x < F.jw; x++) supCena[2 + x] = sup[x0 + x] - y0;
  const ini = naCena(c, 2, W - 3, 0, H - 1);
  return {
    scene: deFase(c, f), previsao: true,
    clima: { sup: supCena, ralos: [{ x0: 2, x1: W - 3, y0: H - F.ralo, y1: H - 1 }], roteiro: true, dia: F.dia, hora: Math.round(F.hora * F.dia) },
    acoes: [
      { rotulo: 'Memória molhada', gerar: t => [umidade(t, 230), seca(t, 0)] },
      { rotulo: `Seca de ${RD[1]} dias`, gerar: t => [umidade(t, 60), seca(t, RD[1])] },
    ],
    medir(sim, w) {
      const cl = sim.clima, d = cl.previsao(w), m = cl.molhado(), hr = x => `${String(Math.floor(x * 24 / cl.dia)).padStart(2, '0')}h`;
      const nome = x => x.tipo ? `${NOME_CHUVA[x.tipo]} às ${hr(x.inicio)}` : x.veranico ? 'sol (veranico)' : 'sol';
      const dd = noSolo(w, 2, W - 3, 0, H - 1) - ini;
      return `dia ${d[0].dia}, ${relogio(cl.hora(w), cl.dia)}, ${chuvaAgora(sim, w)} — hoje: ${nome(d[0])}; depois: ${d.slice(1).map(nome).join(', ')}`
        + ` · memória da chuva ${pct(m)}, ${diasTxt(sim, w)} (tom da água: ${NOME_TOM[tomDaAgua(w)]}) · o solo guardou ${dd >= 0 ? '+' : ''}${gotas(dd)}, saiu pelo fundo ${gotas(cl.contas.drenada)}, evaporou ${gotas(cl.contas.evaporada)}`;
    },
  };
}

// 7. O recife e a água (B3): o pedaço do recife da fase (semente 3) perto da superfície com Pilobolus e
// mais espécies juntas (o recorte com mais células vivas e mais espécies em volta de um Pilobolus),
// começando de manhã, com a memória da chuva normal. "Chuva forte": as colônias incham e ficam mais
// vivas; de dia, o Pilobolus dispara os chapéus. Os botões de seca põem os dias seguidos sem chuva:
// com 5 o recife desbota (fosco); com 8 encolhe e vira pó; com 12, o extremo. À noite, os chapéus se
// refazem. Aqui o tempo anda: os dias sem chuva sobem sozinhos (um dia = 1 minuto).
const REC = { semente: 3, jw: 156, linha: 48, hora: 9, umidade: 170 };
function recifeAgua() {
  const F = REC, f = gerarFase(F.semente), Wf = f.width, Hf = f.height, sup = f.faixas.superficie;
  let melhor = null;
  for (let i = 0; i < f.mat.length; i++) {
    if (f.mat[i] !== M.VIDA || f.solk[i] !== E.PILOBOLUS_CHAPEU) continue;
    const cx = i % Wf, cy = (i - cx) / Wf;
    // O chapéu na linha F.linha do recorte (abaixo do painel, que cobre o alto da tela).
    for (const ox of [-110, -80, -50]) {
      const x0 = Math.max(0, Math.min(Wf - F.jw, cx + ox)), y0 = Math.max(0, Math.min(Hf - H, cy - F.linha));
      if (cy < y0 + 30 || cy > y0 + H - 10 || (melhor && melhor.x0 === x0 && melhor.y0 === y0)) continue;
      let n = 0; const esp = new Set();
      for (let y = y0; y < y0 + H; y++) for (let x = x0; x < x0 + F.jw; x++) { const j = y * Wf + x; if (f.mat[j] === M.VIDA) { n++; esp.add(f.solk[j]); } }
      const nota = n + 300 * esp.size;
      if (!melhor || nota > melhor.nota) melhor = { nota, x0, y0 };
    }
  }
  const { x0, y0 } = melhor ?? { x0: 0, y0: 0 };
  const c = cena(); caixa(c, 0, W - 1, 0, H - 1, M.PEDRA);
  colar(c, f, epsDaFase(f), x0, y0, 2, F.jw, H);
  separar(c, 0); separar(c, W - 2);
  const supCena = new Int16Array(W);
  for (let x = 0; x < F.jw; x++) supCena[2 + x] = sup[x0 + x] - y0;
  return {
    scene: deFase(c, f),
    clima: { sup: supCena, ralos: [{ x0: 2, x1: W - 3, y0: H - 2, y1: H - 1 }], hora: Math.round(F.hora * CLIMA.DIA / 24), umidade: F.umidade },
    acoes: [
      { rotulo: `Chuva forte (${s(CLIMA.CHUVAS[3].duracao)} s)`, gerar: t => [chover(t, 3)] },
      ...botoesSeca(),
      { rotulo: 'Meio-dia', gerar: t => [hora(t, 12)] },
      { rotulo: 'Noite', gerar: t => [hora(t, 21)] },
    ],
    medir(sim, w) {
      const cl = sim.clima, ra = sim.recifeAgua, k = ra?.contas ?? {}, sol = cl.sol(w);
      const vivas = conta(w, 0, W - 1, 0, H - 1, i => w.mat[i] === M.VIDA);
      return `${relogio(cl.hora(w), cl.dia)}, ${sol ? 'dia' : 'noite'}, ${chuvaAgora(sim, w)} — ${diasTxt(sim, w)}, memória da chuva ${pct(cl.molhado())}, tom da água: ${NOME_TOM[tomDaAgua(w)]}`
        + ` · ${vivas} células vivas; incharam ${k.incharam ?? 0}, voltaram ${k.voltaram ?? 0}, desincharam ${k.desincharam ?? 0}, viraram pó ${k.viraramPo ?? 0}`
        + ` · Pilobolus: ${k.disparos ?? 0} chapéus disparados, ${k.refeitos ?? 0} refeitos (dispara de dia com a memória acima de ${pct(RA.PILO_UMIDO)})`;
    },
  };
}

// 7b. O recife por família (B3): recortes da fase (semente 1) em duas fileiras de cinco, cada um em
// volta da maior colônia de uma família (a rede do mixomiceto: a maior das que rastejam, uma rasa e
// uma funda). Em cima, a superfície: líquen, Cladonia, musgo, Stemonitis e a rede rasa (tem luz:
// frutifica); embaixo, o fundo: esporângios, actinomiceto, Aspergillus, a rede funda (sem luz: só
// vira esclerócio) e Pilobolus. Começa de manhã, com a memória da chuva normal.
const FAM = {
  semente: 1, jw: 48, jh: 60, ceu: 24, hora: 9, umidade: 170, chuva: 4, molhado: 240,
  cima: [['líquen', [E.LIQUEN]], ['Cladonia', [E.CLADONIA, E.CLADONIA_PONTA]], ['musgo', [E.MUSGO, E.CAPSULA]],
    ['Stemonitis', [E.STEMONITIS, E.STEMONITIS_PE]], ['rede rasa', 'rasa']],
  baixo: [['esporângios', [E.ESPORANGIO, E.ESPORANGIO_PE]], ['actinomiceto', [E.ACTINO]], ['Aspergillus', [E.ASPERGILLUS, E.ASPERGILLUS_PE]],
    ['rede funda', 'funda'], ['Pilobolus', [E.PILOBOLUS, E.PILOBOLUS_CHAPEU]]],
  // A rede rasa: a até RASA células da superfície (abaixo ou acima); a funda: abaixo de FUNDA.
  rasa: 60, funda: 150,
  // Lote 24: a Stemonitis, o actinomiceto e a rede saíram da fase do jogo; nesta bancada a fase é gerada
  // com eles de volta (o desenho antigo), para as regras da família continuarem à vista.
  antigos: { planta: { stemonitis: 3, actino: 3 }, rasteira: { rede: 4 } },
};
// A maior peça (8 vizinhos) das espécies `esp` que cabe folgada no recorte: a caixa [x0, y0, x1, y1].
function maiorPeca(f, esp, jw, jh) {
  const W = f.width, N = f.mat.length, set = new Set(esp), vis = new Uint8Array(N);
  let melhor = null;
  for (let i0 = 0; i0 < N; i0++) {
    if (vis[i0] || f.mat[i0] !== M.VIDA || !set.has(f.solk[i0])) continue;
    const fila = [i0]; vis[i0] = 1;
    let x0 = W, x1 = 0, y0 = f.height, y1 = 0;
    for (let k = 0; k < fila.length; k++) {
      const i = fila[k], x = i % W, y = (i - x) / W;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = i + dx + dy * W;
        if (j >= 0 && j < N && !vis[j] && f.mat[j] === M.VIDA && set.has(f.solk[j])) { vis[j] = 1; fila.push(j); }
      }
    }
    if (x1 - x0 > jw - 14 || y1 - y0 > jh - 14) continue;
    if (!melhor || fila.length > melhor.n) melhor = { n: fila.length, caixa: [x0, y0, x1, y1] };
  }
  return melhor?.caixa ?? null;
}
// A maior rede do mixomiceto que rasteja (recife.crescem), rasa ou funda.
function maiorRede(f, onde, jw, jh) {
  const W = f.width, sup = f.faixas.superficie;
  let melhor = null;
  for (const c of f.recife.crescem) {
    if (c.especie !== E.MIXOMICETO) continue;
    let x0 = W, x1 = 0, y0 = f.height, y1 = 0;
    for (const i of c.celulas) { const x = i % W, y = (i - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const fundo = y0 - sup[(x0 + x1) >> 1];
    if (onde === 'rasa' ? Math.abs(fundo) > FAM.rasa : fundo < FAM.funda) continue;
    if (x1 - x0 > jw - 14 || y1 - y0 > jh - 14) continue;
    // A rasa precisa de ar em cima para frutificar (pé e cabeça do esporângio, recife-agua.js): com o
    // jardim do Lote 24 a maior rede rasa da semente ficou sob um teto.
    if (onde === 'rasa' && !c.celulas.some(i => { for (let k = 1; k <= RA.FRUTO_PE + 6; k++) for (const j of [i - k * W, i + 1 - k * W]) if (f.mat[j] !== M.AR) return false; return true; })) continue;
    if (!melhor || c.celulas.length > melhor.n) melhor = { n: c.celulas.length, caixa: [x0, y0, x1, y1] };
  }
  return melhor?.caixa ?? null;
}
function recifeFamilias() {
  const F = FAM, f = gerarFase(F.semente, { antigos: F.antigos }), sup = f.faixas.superficie, eps = epsDaFase(f);
  const Wc = 2 + 5 * (F.jw + 2), Hc = F.ceu + 2 * F.jh + 2, W = f.width;
  const c = cena(Wc, Hc); caixa(c, 0, Wc - 1, 0, Hc - 1, M.PEDRA);
  for (let y = 0; y < F.ceu; y++) for (let x = 0; x < Wc; x++) pinta(c, x, y, M.AR);
  // supCena: a superfície da fileira de cima (a do clima: chuva, evaporação, enxurrada); topo e fundo:
  // a superfície da fase sobre cada recorte (a do de baixo fica bem acima da cena), para a luz.
  const supCena = new Int16Array(Wc), topo = new Int16Array(Wc), fundo = new Int16Array(Wc), crescem = [], faixas = [];
  const y2 = F.ceu + F.jh + 2;
  [F.cima, F.baixo].forEach((fila, r) => fila.forEach(([nome, esp], k) => {
    const caixaP = typeof esp === 'string' ? maiorRede(f, esp, F.jw, F.jh) : maiorPeca(f, esp, F.jw, F.jh);
    const sx = 2 + k * (F.jw + 2), sy = r ? y2 : F.ceu;
    faixas.push({ nome, x0: sx, x1: sx + F.jw - 1, y0: sy, y1: sy + F.jh - 1, cima: !r });
    if (!caixaP) return;
    const [a0, b0, a1, b1] = caixaP, cx = (a0 + a1) >> 1, cy = (b0 + b1) >> 1;
    let fx0 = Math.max(0, Math.min(W - F.jw, cx - (F.jw >> 1))), fy0 = cy - (F.jh >> 1);
    // Na fileira de cima, a superfície fica no recorte (a 12 do fundo dele, se der) e a colônia, a 4 do alto.
    if (!r && sup[cx] - fy0 > F.jh - 12) fy0 = sup[cx] - (F.jh - 12);
    if (b0 - fy0 < 4) fy0 = b0 - 4;
    fy0 = Math.max(0, Math.min(f.height - F.jh, fy0));
    colar(c, f, eps, fx0, fy0, sx, F.jw, F.jh, sy);
    for (let x = 0; x < F.jw; x++) (r ? fundo : topo)[sx + x] = sup[fx0 + x] - fy0 + sy;
    if (!r) for (let x = 0; x < F.jw; x++) supCena[sx + x] = Math.min(sy + F.jh - 1, Math.max(0, topo[sx + x]));
    // As colônias que rastejam com células no recorte, com os índices da cena.
    const mapa = j => { const x = j % W, y = (j - x) / W; return x >= fx0 && x < fx0 + F.jw && y >= fy0 && y < fy0 + F.jh ? (y - fy0 + sy) * Wc + (x - fx0 + sx) : -1; };
    for (const g of f.recife.crescem) {
      const celulas = g.celulas.map(mapa).filter(i => i >= 0);
      if (!celulas.length) continue;
      const pontas = (g.pontas ?? []).map(p => ({ ...p, i: mapa(p.i) })).filter(p => p.i >= 0);
      const i0 = celulas[0], x = i0 % Wc, y = (i0 - x) / Wc;
      crescem.push({ ...g, x, y, celulas, pontas, tamanho: celulas.length, n: celulas.length });
    }
  }));
  // As colunas de pedra entre os recortes: a superfície da vizinha.
  for (let x = 1; x < Wc; x++) if (!supCena[x]) supCena[x] = supCena[x - 1] || F.ceu;
  for (let k = 0; k <= 5; k++) separar(c, k * (F.jw + 2));
  const ralos = [0, 1].map(r => ({ x0: 2, x1: Wc - 3, y0: (r ? Hc : F.ceu + F.jh) - 2, y1: (r ? Hc : F.ceu + F.jh) - 1 }));
  return {
    scene: deFase(c, f), crescem,
    clima: { sup: supCena, ralos, hora: Math.round(F.hora * CLIMA.DIA / 24), umidade: F.umidade, fixa: true, fundura: (x, y) => y - (y >= y2 ? fundo : topo)[x] },
    acoes: [
      // Chuva curta (a longa alaga os recortes, que não têm por onde escorrer) e a memória molhada.
      { rotulo: `Chuva (${F.chuva} s)`, gerar: t => [chover(t, 3, undefined, undefined, F.chuva * P.TICK_HZ), umidade(t, F.molhado)] },
      ...botoesSeca(),
      { rotulo: 'Meio-dia', gerar: t => [hora(t, 12)] },
      { rotulo: 'Noite', gerar: t => [hora(t, 21)] },
    ],
    faixas,
    medir(sim, w) {
      const cl = sim.clima, sol = cl.sol(w);
      const f = familias(sim) ?? {};
      return `${relogio(cl.hora(w), cl.dia)}, ${sol ? 'dia' : 'noite'}, ${chuvaAgora(sim, w)} — ${diasTxt(sim, w)}, memória da chuva ${pct(cl.molhado())}, tom da água: ${NOME_TOM[tomDaAgua(w)]}`
        + Object.entries(f).map(([q, v]) => ` · ${NOME_FAMILIA[q]}: ${v}`).join('');
    },
  };
}
// O estado de cada família (recife-agua.js), em texto, para a bancada e para o painel da fase (só lê).
export function familias(sim) {
  const ra = sim.recifeAgua, k = ra?.contas, w = sim.world;
  if (!ra) return null;
  // O verde do líquen: a média das colônias na região ativa (as de fora não mudam).
  const x0 = w.ax, x1 = w.ax + w.aw, y0 = w.ay - w.top, y1 = w.ay + w.ah - w.top;
  const liq = ra.colonias.filter(c => c.tipo === 'liquen' && c.tom !== undefined && !(c.x1 < x0 || c.x0 >= x1 || c.y1 < y0 || c.y0 >= y1));
  const verde = liq.length ? Math.round(liq.reduce((a, c) => a + c.verde, 0) / liq.length) : 0;
  const redes = (sim.recife?.colonias ?? []).filter(c => c.vivo && c.especie === E.MIXOMICETO);
  return {
    liquen: `${verde}% verde (molhado: verde; seco: cinza claro)`,
    musgo: `${k.enrolaram - k.abriram} folhinhas enroladas (enrolaram ${k.enrolaram}, abriram ${k.abriram})`,
    rede: `${redes.filter(c => c.duro).length} rede(s) em esclerócio (${k.esclerocio} fios recolhidos, ${k.acordou} voltaram); ${k.frutos} esporângio(s) novo(s)`,
    esporangio: `${k.esporos} cabeças soltaram esporos`,
    actino: `${k.lufadas} lufada(s)`,
    aspergillus: `${k.conidios} conídios`,
  };
}
export const NOME_FAMILIA = { liquen: 'líquen', musgo: 'musgo', rede: 'mixomiceto', esporangio: 'esporângios', actino: 'actinomiceto', aspergillus: 'Aspergillus' };

// B2b. A minhoca reagindo: um perfil largo de solo úmido e uniforme (sem os pontos de matéria orgânica,
// para o controle ir quase reto; a endógica tem ~2300 células e cava de 150 a
// 520 abaixo da superfície), MINH.w × MINH.h, céu nas MINH.ceu linhas de cima. A endógica vem pela ação
// ENDOGICA, pela esquerda, na altura `alt` (y da cena); avanco: já entra adiante (a cabeça à vista, ou
// a cauda à vista com a cabeça fora, à direita). Os estímulos (ação MINHOCA_TESTE) vão à frente da
// cabeça, onde ela estiver (minhoca.js, estimulo), e a simulação acompanha a resposta (ensaio).
const MINH = { w: 1152, h: 640, ceu: 40, umido: 170, avanco: 300 };
const chamar = (t, alt, avanco = 0) => ({ tique: t, ferramenta: 'ENDOGICA', x: 0, y: 0, raio: 0, dir: 1, alt, avanco });
const testar = (t, tipo) => ({ tique: t, ferramenta: 'MINHOCA_TESTE', x: 0, y: 0, raio: 0, tipo });
function perfilMinhoca() {
  const F = MINH, c = cena(F.w, F.h);
  caixa(c, 0, F.w - 1, 0, F.h - 1, M.AR);
  caixa(c, 0, F.w - 1, F.h - 3, F.h - 1, M.PEDRA);
  perfil(c, 1, F.w - 2, F.ceu, F.h - 4, F.umido, false);
  const sup = new Int16Array(F.w).fill(F.ceu);
  return { scene: fechar(c), clima: { sup, semRaiz: true }, minhocas: { faixas: { superficie: sup }, porEvento: true } };
}
// O estado da endógica para os textos: onde está a cabeça, feridas, cauda, vibração.
function estadoMinhoca(sim, w) {
  const e = sim.minhocas?.endogica;
  if (e && sim.minhocas.morta(e)) return 'a endógica morreu (o corpo virou matéria orgânica)';
  if (!e || e.estado !== 1) return 'endógica fora da cena';
  e.cabeca();
  const x = Math.round(e.qx), fundo = Math.round(e.qy) - MINH.ceu;
  const onde = x >= MINH.w ? 'cabeça já saiu pela direita' : `cabeça em x ${x}, ${fundo} células abaixo da superfície`;
  const ferida = e.feridas.length ? `${e.feridas.length} trecho(s) ferido(s), anda a ${Math.round(K_LENTO * 100 / 256)}%` : 'sem ferida';
  return `${onde}; ${e.contraiAte > w.tick ? 'contraída; ' : ''}${ferida}`
    + (e.corte > 0 ? `; a ponta da cauda está crescendo de novo (faltam ${Math.round(e.corte * MINHOCA.ANEIS)} células)` : '')
    + (e.vibraAte > w.tick ? `; subindo pela vibração (mais ${s(e.vibraAte - w.tick)} s)` : '');
}
// O ensaio do último estímulo: o desvio da cabeça (+ abaixo, − acima do caminho reto) ao passar pela
// mancha e a menor distância dela até o centro da mancha.
export const NOME_ESTIMULO = {
  NADA: 'nada (controle)', PALHA: 'palha', COPROLITO: 'coprólito fresco', MICELIO: 'micélio', UMIDO: 'solo encharcado',
  ADUBO: 'grânulos de adubo', ACIDO: 'poça ácida', SECO: 'solo seco', COMPACTADO: 'solo compactado', ANOXICO: 'bolsão sem ar', FOGO: 'fogo', LUZ: 'janela de luz',
};
export function ensaio(sim) {
  const e = sim.minhocas?.ensaio;
  if (!e) return 'nenhum estímulo ainda';
  const atrai = ATRAI.includes(e.tipo), lado = d => d === 0 ? 'no caminho reto' : `${Math.abs(d)} células ${d > 0 ? 'abaixo' : 'acima'} do caminho reto`;
  const passou = e.desvio === null ? 'ainda não chegou à mancha' : `ao passar ${e.tipo === 'NADA' ? 'pelo ponto' : 'pela mancha'}, a cabeça estava ${lado(e.desvio)}`;
  const alvo = e.tipo === 'NADA' ? '' : atrai ? ` (a mancha: ${MINHOCA.TESTE_LADO} abaixo, ${e.r} de lado)` : ` (o disco: no caminho, raio ${e.r})`;
  const dentro = e.tipo === 'NADA' ? `; chegou a ${e.perto} células do ponto do caminho reto (o disco do que ela evita tem raio ${e.r}: ${e.perto <= e.r ? 'teria entrado' : 'não teria entrado'})`
    : `; chegou a ${e.perto} células do centro${e.perto <= e.r ? ', entrou' : ', não entrou'}`;
  return `${NOME_ESTIMULO[e.tipo]}: ${passou}${alvo}${dentro}`;
}
const estimulos = (tipos, rot) => tipos.map(t => ({ rotulo: rot(t), gerar: tt => [testar(tt, t)] }));
function bancadaMinhoca(tipos, rot, alt) {
  return { ...perfilMinhoca(),
    acoes: [{ rotulo: 'Chamar a endógica', gerar: t => [chamar(t, MINH.ceu + alt, MINH.avanco)] }, ...estimulos(tipos, rot),
      { rotulo: 'Nada (controle)', gerar: t => [testar(t, 'NADA')] }],
    medir(sim, w) { return `${estadoMinhoca(sim, w)} — ${ensaio(sim)}`; },
  };
}
// 6. O que atrai, numa mancha abaixo do caminho, à frente da cabeça. 7. O que ela evita, no caminho
// (a janela de luz: um canal aberto da superfície até perto do caminho; por isso ela vem mais rasa).
const minhocaAtrai = () => bancadaMinhoca(ATRAI, t => `${NOME_ESTIMULO[t][0].toUpperCase()}${NOME_ESTIMULO[t].slice(1)} embaixo`, 300);
const minhocaEvita = () => bancadaMinhoca(EVITA, t => `${NOME_ESTIMULO[t][0].toUpperCase()}${NOME_ESTIMULO[t].slice(1)} à frente`, 200);
// 8. Lesão: a endógica entra a LES.alt da superfície, com a cabeça à vista ou com a cauda à vista (a
// cabeça já saiu pela direita). Ácido, explosão e fogo encostados nela.
const LES = { alt: 290, cabeca: 700, cauda: 2950 };
function minhocaLesao() {
  return { ...perfilMinhoca(),
    acoes: [
      { rotulo: 'Chamar (cabeça à vista)', gerar: t => [chamar(t, MINH.ceu + LES.alt, LES.cabeca)] },
      { rotulo: 'Chamar (cauda à vista)', gerar: t => [chamar(t, MINH.ceu + LES.alt, LES.cauda)] },
      { rotulo: 'Ácido na cabeça', gerar: t => [testar(t, 'ACIDO_CABECA')] },
      { rotulo: 'Ácido na cauda', gerar: t => [testar(t, 'ACIDO_CAUDA')] },
      { rotulo: 'Explosão no meio', gerar: t => [testar(t, 'EXPLOSAO')] },
      { rotulo: 'Fogo encostado', gerar: t => [testar(t, 'FERIR_FOGO')] },
    ],
    medir(sim, w) {
      const S = sim.minhocas;
      return `${estadoMinhoca(sim, w)} — ${S.feridas} ferida(s) (a última: ${S.causa || 'nenhuma'}), ${S.pontas} ponta(s) de cauda perdida(s), ${S.reflexos} reflexo(s), ${S.mortas ? 'morreu' : 'viva'}`;
    },
  };
}
// 9. Vibração: a endógica entra funda (VIB.alt da superfície); o tiro de ar estoura VIBRA_LONGE acima
// da cabeça (perto, sem encostar). Ela sobe até VIBRA_FAIXA da superfície e depois volta à faixa.
const VIB = { alt: 480 };
function minhocaVibracao() {
  return { ...perfilMinhoca(),
    acoes: [
      { rotulo: 'Chamar a endógica', gerar: t => [chamar(t, MINH.ceu + VIB.alt, MINH.avanco)] },
      { rotulo: 'Tiro de ar acima dela', gerar: t => [testar(t, 'VIBRA')] },
    ],
    medir(sim, w) {
      const S = sim.minhocas;
      return `${estadoMinhoca(sim, w)} — ${S.vibracoes} vibração(ões) sentida(s), ${S.feridas} ferida(s)`;
    },
  };
}

// ---- Parte C: a água que já está no solo ----
const lencol = (t, n, qual) => ({ tique: t, ferramenta: 'LENCOL', x: n, y: qual, raio: 0 });
const LA = CLIMA.LENCOL.ACAO;
const livreEm = (w, x0, x1, y0, y1) => conta(w, x0, x1, y0, y1, i => w.mat[i] === M.AGUA && !w.anchor[i]);
const balancoTxt = w => { const b = balance(w); return `livro-caixa ${b === 0 ? 'fechado' : `aberto em ${b}`}`; };

// C2. O lençol do fundo: o fundo da fase (semente 1; 316 × 224, em volta da galeria da anécica que
// chega ao fundo), com a matriz na capacidade de campo (C1) e um subsolo pequeno (LEN.sub por coluna,
// para encher depressa). A chuva aqui cai no alto do recorte: é a água que desce do resto do perfil.
// Quando o subsolo enche, a fase encharca de baixo para cima e a galeria vira um poço d'água.
// (A largura e a altura da cena são múltiplas do pedaço de simulação, P.CHUNK.)
const LEN = { semente: 1, jw: 316, jh: 224, sub: 40, ralo: 8 };
function lencolFundo() {
  const F = LEN, f = gerarFase(F.semente), fim = f.height - 1, FW = f.width;
  // A coluna com o poro mais fundo (o fundo da galeria que desce até o fundo).
  let gx = FW >> 1, fundo = -1;
  for (let x = 2; x < FW - 2; x++) for (let y = fim - 1; y > fundo; y--) if (f.mat[y * FW + x] === M.AR) { fundo = y; gx = x; break; }
  const x0 = Math.max(0, Math.min(FW - F.jw, gx - (F.jw >> 1))), y0 = fim - F.jh + 1, W2 = F.jw + 4;
  const c = cena(W2, F.jh);
  caixa(c, 0, W2 - 1, 0, F.jh - 1, M.PEDRA);
  colar(c, f, epsDaFase(f), x0, y0, 2, F.jw, F.jh);
  for (let i = 0; i < c.mat.length; i++) if (solo(c.mat[i])) c.wat[i] = Math.max(c.wat[i], capacidadeDeCampo(c.mat[i]));
  const fimC = F.jh - 1;
  return {
    scene: deFase(c, f),
    clima: { ralos: [{ x0: 2, x1: F.jw + 1, y0: fimC - F.ralo, y1: fimC - 1 }], lencol: { sub: F.sub, fim: fimC } },
    acoes: [
      { rotulo: 'Chuva de cima (sem fim)', gerar: t => [chover(t, 4, undefined, undefined, 0)] },
      { rotulo: 'Parar', gerar: t => [chover(t, 0)] },
      { rotulo: `Subir ${LA} linhas`, gerar: t => [lencol(t, LA, 0)] },
      { rotulo: `Descer ${LA} linhas`, gerar: t => [lencol(t, -LA, 0)] },
    ],
    medir(sim, w) {
      const lc = sim.clima.lencol, nv = lc.nivel(), sub = Math.round(100 * Math.min(lc.s, lc.max) / lc.max);
      return `${chuvaAgora(sim, w)} — lençol: ${nv > 0 ? `${nv} linhas acima do fundo (a fase encharcou de baixo para cima)` : `no subsolo, ${-nv} células abaixo do fundo`}; `
        + `subsolo ${sub}% cheio; ${livreEm(w, 2, F.jw + 1, 0, fimC)} células de água livre; chegou ao subsolo ${gotas(lc.contas.recebeu)}, `
        + `ele drenou para o fundo do perfil ${gotas(lc.contas.profundo)}; ${balancoTxt(w)}`;
    },
  };
}

// C4 (e C3). O pé-de-grade segura a água: o mesmo trecho da fase (semente 1, da superfície para baixo)
// nos dois manejos, com a matriz na capacidade de campo (C1). No convencional, o pé fica logo abaixo da
// camada revolvida e o lençol suspenso sobe em cima dele (os poros e as galerias da camada enchem); no
// direto, o pé está fundo (fora do recorte). A enxurrada sai pelos lados e leva partículas finas. Aqui a
// água atravessa a matriz devagar (difusão, dentro da região): os botões sobem e descem o suspenso.
const SUS = { semente: 1, jw: 157, jh: 160, acima: 40, ralo: 3, poro: 20 }, LS = 10;
function suspensoManejo() {
  const F = SUS, direto = gerarFase(F.semente), conv = gerarFase(F.semente, { manejo: 'convencional' });
  // O recorte: as jw colunas com mais poros (ar) nas F.poro linhas logo acima do pé raso do
  // convencional (onde o lençol suspenso faz lago).
  const fx = conv.faixas, FW = conv.width, poros = new Int32Array(FW);
  for (let x = 0; x < FW; x++) { const p = fx.superficie[x] + fx.supProf[x]; for (let y = p - F.poro; y < p; y++) if (conv.mat[y * FW + x] === M.AR) poros[x]++; }
  let x0 = 1, melhor = -1, soma = 0;
  for (let x = 1; x < FW - 1; x++) {
    soma += poros[x]; if (x - F.jw >= 1) soma -= poros[x - F.jw];
    if (x - F.jw + 1 >= 1 && soma > melhor) { melhor = soma; x0 = x - F.jw + 1; }
  }
  let topo = 1 << 14;
  for (let x = x0; x < x0 + F.jw; x++) topo = Math.min(topo, fx.superficie[x], direto.faixas.superficie[x]);
  const y0 = Math.max(0, topo - F.acima), W2 = 2 * F.jw + 6;
  const c = cena(W2, F.jh);
  caixa(c, 0, W2 - 1, 0, F.jh - 1, M.PEDRA);
  const lados = [[2, 1 + F.jw], [4 + F.jw, 3 + 2 * F.jw]], fases = [direto, conv];
  const supCena = new Int16Array(W2), piso = new Int16Array(W2).fill(F.jh);
  lados.forEach(([a], k) => {
    const f = fases[k], fx = f.faixas;
    colar(c, f, epsDaFase(f), x0, y0, a, F.jw, F.jh - 1);
    for (let x = 0; x < F.jw; x++) {
      supCena[a + x] = fx.superficie[x0 + x] - y0;
      if (k) piso[a + x] = fx.superficie[x0 + x] + fx.supProf[x0 + x] - y0;
      // A matriz na capacidade de campo (depois de uma semana de chuva; molhado, o torrão não estoura).
      for (let y = supCena[a + x]; y < F.jh - 1; y++) {
        const i = y * W2 + a + x;
        if (solo(c.mat[i])) c.wat[i] = Math.max(c.wat[i], capacidadeDeCampo(c.mat[i]));
      }
    }
  });
  const [ca, cb] = lados[1];
  return {
    scene: deFase(c, direto),
    clima: { sup: supCena, ralos: lados.map(([a, b]) => ({ x0: a, x1: b, y0: F.jh - 2 - F.ralo, y1: F.jh - 2 })), porColuna: true,
      suspenso: { piso, x0: ca, x1: cb, passa: CLIMA.LENCOL.PE[1] } },
    acoes: [
      { rotulo: `Chuva forte (${s(CLIMA.CHUVAS[3].duracao)} s)`, gerar: t => [chover(t, 3)] },
      { rotulo: 'Temporal sem fim', gerar: t => [chover(t, 4, undefined, undefined, 0)] },
      { rotulo: 'Parar', gerar: t => [chover(t, 0)] },
      { rotulo: 'Sol a pino', gerar: t => [hora(t, 12)] },
      { rotulo: `Suspenso: subir ${LS} linhas`, gerar: t => [lencol(t, LS, 1)] },
      { rotulo: `Suspenso: descer ${LS} linhas`, gerar: t => [lencol(t, -LS, 1)] },
    ],
    medir(sim, w) {
      const cl = sim.clima, ps = cl.suspenso;
      // Água livre da superfície até o fundo da camada revolvida (no convencional, até o pé).
      const camada = (a, b) => { let n = 0; for (let x = a; x <= b; x++) for (let y = Math.max(0, supCena[x] - 6); y < supCena[x] + 70 && y < F.jh; y++) { const i = w.index(x, y); if (w.mat[i] === M.AGUA && !w.anchor[i]) n++; } return n; };
      return chuvaAgora(sim, w) + ' — ' + lados.map(([a, b], k) => {
        const q = contas(cl, a, b);
        return `${k ? 'convencional' : 'direto'}: ${camada(a, b)} células de água livre na camada de cima, `
          + (k ? `lençol suspenso ${ps.n} linhas acima do pé (o pé deixou passar ${gotas(ps.contas.passou)}), ` : `saiu pelo fundo ${gotas(q.fundo)}, `)
          + `enxurrada ${gotas(q.escoada)}, partículas levadas ${cl.somaX('erodida', a, b)}`;
      }).join(' · ') + `; ${balancoTxt(w)}`;
    },
  };
}

// C1. O veranico seca a matriz de cima para baixo e a partir da raiz: dois copos de solo na capacidade
// de campo (o começo depois de uma semana de chuva); à esquerda, uma raiz viva no meio da fundura. De
// dia o sol seca a primeira camada e a secura desce; a raiz bebe em volta dela. A medição mostra a
// umidade (em % da capacidade de campo) por fundura e em volta da raiz.
const VER = { copos: [[8, 74], [86, 152]], topo: 24, solo: [28, 63], eixo: 46, raio: 2, h0: 11 };
function veranico() {
  const c = cena(), F = VER, cc = CLIMA.CC;
  moldura(c);
  F.copos.forEach(([x0, x1]) => { copo(c, x0, x1, F.topo, F.solo[1]); perfil(c, x0, x1, F.solo[0], F.solo[1], cc); });
  const [x0, x1] = F.copos[0], r = raiz(c, 0, x0 + 3, x1 - 6, F.eixo, F.raio);
  const faixas = [[0, 3], [4, 11], [12, 23], [24, 35]];
  const umid = (w, a, b, y0, y1) => {
    let t = 0, n = 0;
    for (let y = y0; y <= y1; y++) for (let x = a; x <= b; x++) { const i = w.index(x, y), m = w.mat[i]; if (solo(m) && capacidadeDeCampo(m)) { t += w.wat[i] / capacidadeDeCampo(m); n++; } }
    return n ? `${Math.round(t * 100 / n)}%` : '—';
  };
  return {
    scene: fechar(c), raizes: [r],
    clima: { sup: new Int16Array(W).fill(F.solo[0]), hora: Math.round(F.h0 * CLIMA.DIA / 24), porColuna: true },
    acoes: [
      { rotulo: 'Meio-dia', gerar: t => [hora(t, 12)] },
      { rotulo: 'Noite', gerar: t => [hora(t, 21)] },
      { rotulo: 'Garoa', gerar: t => [chover(t, 1)] },
    ],
    medir(sim, w) {
      const cl = sim.clima, sol = cl.sol(w);
      const linha = ([a, b]) => faixas.map(([p, q]) => `${p}–${q}: ${umid(w, a, b, F.solo[0] + p, Math.min(F.solo[1], F.solo[0] + q))}`).join(', ');
      return `${sol ? `dia (sol ${Math.round(sol * 100 / 256)}%)` : 'noite'}, ${chuvaAgora(sim, w)} — umidade por fundura (linhas abaixo da superfície, % da capacidade de campo): `
        + `com raiz ${linha(F.copos[0])}; em volta da raiz ${umid(w, x0, x1, F.eixo - F.raio - 3, F.eixo + F.raio + 3)} · sem raiz ${linha(F.copos[1])}; `
        + `evaporou ${gotas(cl.contas.evaporada)}, a raiz bebeu ${gotas(cl.contas.bebida)}`;
    },
  };
}

export const EXPERIMENTOS = [
  { id: 'chuvas', nome: 'Quatro chuvas, o mesmo solo', montar: chuvas,
    observar: 'Toque em "Chover nas quatro". Da esquerda: garoa (gotas finas e fracas, 60 s), moderada (45 s), forte (30 s) e temporal (40 s), no mesmo solo meio seco. O solo escurece onde molha: a garoa molha só a casca de cima; a moderada desce mais; na forte e no temporal a água chega ao ralo do fundo (veja "fundo") e, no temporal, a lâmina na superfície escorre (enxurrada). Os números são em gotas cheias.' },
  { id: 'manejo', nome: 'Direto × convencional', montar: manejo,
    observar: 'O mesmo trecho da fase com os dois manejos. Toque em "Chuva forte". Esquerda (direto): a palha segura a gota e os agregados com EPS deixam a água entrar ("entrou no solo" maior). Direita (convencional): os agregados desmancham, a superfície sela, a água empoça e escorre (enxurrada maior). Depois toque em "Sol a pino": no convencional o solo nu seca por cima; no direto o sol seca a palha e o solo embaixo dela fica úmido.' },
  { id: 'nitrato', nome: 'O fundo leva o nitrato', montar: nitrato,
    observar: 'Agregado poroso com nitrato (esquerda, véu verde-limão) e com amônio (direita, pontinhos), com ralo no fundo de cada copo. Toque em "Chuva moderada": a água desce pelos canais, o nitrato vai com ela e sai pelo fundo (os números de "saíram pelo fundo" sobem na esquerda); o amônio fica preso. Parado no ar, o amônio vira nitrato devagar, e aí a próxima chuva o leva.' },
  { id: 'raiz', nome: 'A raiz bebe', montar: raizBebe,
    observar: 'Dois copos de solo úmido; na esquerda, uma raiz viva. Começa de manhã. De dia a raiz bebe: o solo em volta dela clareia (seca) e a umidade em volta cai, enquanto o controle (direita) só perde um pouco pela superfície. Toque em "Noite": ela quase para. Quando o solo perto dela chega ao ponto de murcha, ela não tira mais. "Garoa" molha de novo.' },
  { id: 'roteiro', nome: 'Roteiro curto e previsão (B)', montar: roteiro,
    observar: 'O roteiro de safra num dia de 20 s (a chuva e a memória da chuva na mesma medida por dia que na fase). No painel, a previsão: hoje e os próximos dias (sol, garoa, moderada, forte, temporal; fundo marrom = veranico) e, embaixo de hoje, o dia passando. Espere: chove no dia e na hora que a previsão mostra, e nos dias de veranico não chove. A memória da chuva sobe com a chuva e cai com o sol (uns 37% por dia de sol); o tom da água mostra o que a vida está sentindo. O recife conta os dias seguidos sem chuva (na medição): desbota com 5, encolhe com 8, extremo com 12. De vez em quando (a partir do dia 16) o roteiro traz um veranico longo, de 6 a 12 dias: a previsão mostra a fileira de dias marrons. Os botões mexem na memória e nos dias sem chuva, para ver o tom mudar sem esperar ("Seca de 8 dias": o recife encolhe e vira pó).' },
  { id: 'recife', nome: 'O recife e a água (B)', montar: recifeAgua,
    observar: 'Um pedaço do recife da fase com Pilobolus (o pé de vidro com o chapéu preto), de manhã, no normal (cor cheia). O recife conta os dias seguidos sem chuva (veja na medição): a cor fica cheia do molhado até 5 dias sem chuva. Aqui o tempo anda (um dia = 1 minuto) e os dias sobem sozinhos. Toque em "Chuva forte": as colônias incham pela borda e a cor fica mais viva; de dia, com a memória da chuva acima de 78%, os Pilobolus disparam os chapéus (voam para cima e grudam onde batem). Toque em "5 dias sem chuva": o recife desbota, fosco e mais escuro (nunca branco). "8 dias sem chuva": as colônias desincham, encolhem pela borda e viram pó; o musgo e o líquen escurecem mais. "12 dias sem chuva": o extremo, mais apagado ainda. "Chuva forte" de novo: a cor volta na hora e o que saiu volta aos poucos. "Normal (2 dias sem chuva)": a cor cheia. "Noite": os chapéus se refazem.' },
  { id: 'recife-familias', nome: 'O recife por família (B3)', montar: recifeFamilias,
    observar: 'Dez recortes da fase, de manhã, no normal (cor cheia). Em cima (a superfície), da esquerda: líquen (o vermelho-escuro ramificado em cima da pedra), Cladonia (a taça de pé com a borda vermelha), musgo, Stemonitis (os cilindros marrons de pé) e uma rede de mixomiceto rasa (os fios amarelo-escuros); embaixo (o fundo): esporângios (as cabecinhas amarelas em pés marrons), actinomiceto (o azul-acinzentado), Aspergillus (as cabeças amarelo-oliva), uma rede funda (na galeria) e Pilobolus. Nesta bancada o tempo fica parado: a memória da chuva e os dias sem chuva ficam onde os botões põem. Toque em "Chuva (4 s)": em 1 ou 2 s o líquen fica verde-oliva e o tronco da Cladonia verde (a alga acorda; a borda vermelha não muda); o musgo fica mais vivo. Toque em "5 dias sem chuva": tudo desbota, fosco e mais escuro (o líquen e a Cladonia vão para um cinza-amarronzado apagado, nunca branco); os cilindros da Stemonitis e as cabecinhas dos esporângios soltam os esporos (nuvem escura) e afinam; o Aspergillus solta conídios aos poucos (uns 20 s); o musgo escurece e enrola as pontas das folhinhas; e a rede rasa, de dia, frutifica: nasce um esporângio amarelo de pé em cima dela, feito com a matéria da rede. Uns 10 s depois ele amadurece e solta os esporos. Toque em "8 dias sem chuva": as redes viram esclerócio (os fios finos recolhem, o resto fica marrom-alaranjado e para; a funda também, mas não frutifica: está longe da luz); o líquen e a Cladonia encolhem e viram pó. "12 dias sem chuva": o extremo, mais apagado ainda. Depois toque em "Chuva (4 s)": a cor volta na hora; na primeira chuva depois da seca o actinomiceto solta a lufada (pó claro subindo, o cheiro de terra molhada); as redes acordam e voltam a rastejar; o musgo abre; tudo o que saiu volta. "Normal (2 dias sem chuva)": a cor cheia. "Meio-dia" e "Noite" mudam a hora (a rede só frutifica de dia).' },
  { id: 'minhoca-atrai', nome: 'O que atrai a minhoca (B2b)', montar: minhocaAtrai,
    observar: 'O perfil de solo úmido e uniforme. Toque em "Chamar a endógica": ela entra pela esquerda já com a cabeça à vista, reta, 300 células abaixo da superfície. Logo depois toque num estímulo: a mancha aparece 220 células à frente da cabeça e 90 abaixo do caminho (palha, coprólito fresco, micélio branco sobre palha, ou solo encharcado, que só escurece). Ela sente de longe e vai descendo: em uns 10 s a cabeça entra na mancha (na medição: o desvio quando passa por ela, 70 a 100 abaixo do caminho reto, e "entrou"). Para comparar, toque em Recomeçar, chame de novo e toque em "Nada (controle)": sem a mancha ela passa só 27 abaixo do caminho reto, longe de onde a mancha estaria (de 50 a 130 abaixo).' },
  { id: 'minhoca-evita', nome: 'O que a minhoca evita (B2b)', montar: minhocaEvita,
    observar: 'O mesmo perfil, com a endógica 200 células abaixo da superfície. Toque em "Chamar a endógica" e logo num estímulo: um disco de raio 40 aparece no caminho, 220 à frente da cabeça: grânulos de adubo, poça ácida, solo seco, solo compactado, bolsão sem ar (matéria orgânica encharcada), fogo (um ninho de palha seca em brasa) ou janela de luz (um canal aberto até a superfície, por onde a luz entra). Ela sente de longe e contorna: na medição, passa a 70 a 95 células do centro e "não entrou"; no fogo, passa sem se queimar. Para comparar, Recomeçar e "Nada (controle)": sem nada ela passaria a 27 do ponto, dentro do disco.' },
  { id: 'minhoca-lesao', nome: 'A minhoca ferida (B2b)', montar: minhocaLesao,
    observar: 'Toque em "Chamar (cabeça à vista)" e depois em "Ácido na cabeça": ela recua (o reflexo do J2, com muco), contrai e fica parada uns 3 s, solta gotinhas amarelas de fluido celomático pelo dorso, o trecho ferido fica marcado em vermelho-escuro e ela passa a andar a 43% até sarar (2 minutos; a marca vai sumindo). Se o ácido pegar a cabeça de novo depois de 2 s, ela morre (a regra do J2: o corpo vira matéria orgânica). "Explosão no meio": uma ferida larga no meio do corpo (e ela sobe, pela vibração). "Fogo encostado": ferida de fogo. Depois toque em Recomeçar, "Chamar (cauda à vista)" (a cabeça já saiu pela direita) e "Ácido na cauda": ela perde a ponta da cauda, que fica no túnel como matéria orgânica, e a ponta volta a crescer (em uns 20 s está inteira; a medição mostra quanto falta).' },
  { id: 'minhoca-vibracao', nome: 'A minhoca sente o tiro (B2b)', montar: minhocaVibracao,
    observar: 'Toque em "Chamar a endógica": ela entra funda, 480 células abaixo da superfície. Toque em "Tiro de ar acima dela": o tiro estoura 260 células acima da cabeça, sem encostar. Ela sente a vibração e sobe: em uns 25 s está a 60 da superfície (sem vibração ela não sobe acima de 150). A vibração dura 50 s. Sem o tiro (Recomeçar e só chamar), ela segue a uns 500 da superfície.' },
  { id: 'lencol', nome: 'O lençol do fundo sobe (C)', montar: lencolFundo,
    observar: 'O fundo da fase (as últimas 224 linhas), em volta da galeria da anécica que chega ao fundo, com a matriz na capacidade de campo e um subsolo pequeno embaixo. Toque em "Subir 20 linhas": a fase encharca de baixo para cima e a galeria e os poros abaixo do nível viram água livre (azul), num nível plano de um lado ao outro. Depois espere: o subsolo drena para o fundo do perfil e o lençol desce devagar (uma linha a cada poucos segundos). "Chuva de cima (sem fim)" é a água que desce do resto do perfil: ela molha o alto, desce pelos poros e pela galeria, e o que chega ao fundo entra no subsolo (veja "chegou ao subsolo"); quando ele enche, o lençol sobe sozinho. "Descer 20 linhas" baixa na hora.' },
  { id: 'suspenso', nome: 'O pé-de-grade segura a água (C)', montar: suspensoManejo,
    observar: 'O mesmo trecho da superfície da fase (o de mais poros logo acima do pé raso do convencional) nos dois manejos, com a matriz úmida (depois de uma semana de chuva). Esquerda: direto (o pé-de-grade está fundo, fora do recorte). Direita: convencional (a faixa cinza logo abaixo da camada revolvida é o pé-de-grade). Toque em "Suspenso: subir 10 linhas": no convencional a água fica parada em cima do pé (o lençol suspenso) e os poros e as galerias logo acima dele viram água livre (azul). Depois "Temporal sem fim": no direto a água desce pelos poros até o ralo do fundo (veja "saiu pelo fundo"); no convencional ela para em cima do pé, entra no lençol suspenso e ele sobe devagar (a medição: "lençol suspenso N linhas"); a superfície alaga, a enxurrada escorre pelos lados e leva partículas finas da casca de cima (só as 2 primeiras linhas). "Parar" e "Sol a pino": o lençol suspenso só baixa depois que a água de cima acaba, e devagar (o pé deixa passar pouco: veja "o pé deixou passar"). Nesta bancada a água atravessa a matriz devagar (perto do colêmbolo ela anda pelos poros e de célula em célula), por isso o botão; na fase, longe dele, ela desce a coluna depressa. "Suspenso: descer 10 linhas" baixa na hora.' },
  { id: 'veranico', nome: 'O veranico seca a matriz (C)', montar: veranico,
    observar: 'Dois copos de solo na capacidade de campo (como a fase começa depois de uma semana de chuva); à esquerda, uma raiz viva no meio. Começa de manhã. De dia, a primeira faixa (0–3 linhas) seca primeiro e a secura desce aos poucos (0–3 cai mais que 4–11, que cai mais que 12–23); em volta da raiz a umidade cai mais depressa que na mesma fundura do copo sem raiz. "Noite": quase para. "Garoa" molha só em cima.' },
  { id: 'longa', nome: 'Chuva longa', montar: longa,
    observar: 'Um pedaço grande da fase (320 × 192). Toque em "Temporal sem fim" e espere uns 5 minutos. A água total sobe nos primeiros 3 ou 4 minutos (os poros e as galerias enchem) e depois para: a diferença dos últimos 20 s fica perto de zero, porque o que entra sai pelo fundo, pela enxurrada e pelo sol. As células de água solta param de crescer e o tempo do tique (ms) para de subir. "Parar" e a água baixa.' },
];
export const experimento = id => EXPERIMENTOS.find(e => e.id === id) ?? EXPERIMENTOS[0];
