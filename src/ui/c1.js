import { M, P, CLIMA } from '../sim/params.js';
import { NOME_CHUVA, solDaHora } from '../sim/clima.js';
import { balance } from '../sim/water.js';

// Depuração do C1 (clima, Parte A) no painel da fase: os botões da chuva (garoa, moderada, forte,
// temporal; com a duração do tipo ou sem fim) e da hora do dia, que entram na simulação como ações
// (CLIMA e HORA, reproduzíveis), e as contas da água: quanto choveu e por onde saiu (fundo, evaporação,
// raiz, enxurrada), o nitrato que o fundo levou e a água total da fase, que sob chuva longa para de
// crescer. O "ir" leva a câmera e o colêmbolo ao dreno do fundo, à superfície com palha e à de solo nu,
// à boca da galeria da anécica e à zona dos pelos das raízes que bebem. Fora os botões, só lê.

const HORAS = [['madrugada', 3], ['nascer do sol', 6.5], ['meio-dia', 12], ['pôr do sol', 17.5], ['noite', 21]];
const POR_HORA = CLIMA.DIA / 24;
const seg = t => Math.round(t / P.TICK_HZ);
const mil = n => n >= 1e6 ? `${(n / 1e6).toFixed(2)} M` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : String(n);
const relogio = h => { const m = Math.floor(h * 24 * 60 / CLIMA.DIA); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export function painelC1(fase, sim, aside, ir, custo = null) {
  const clima = sim.clima;
  if (!clima) return null;
  const W = fase.width, H = fase.height, sup = fase.faixas.superficie;
  const caixa = document.createElement('details');
  caixa.open = true; caixa.className = 'g4';
  caixa.innerHTML = '<summary>C1: clima (a água entra e sai)</summary>';
  const controles = document.createElement('div');
  controles.className = 'c1-botoes';
  const linhas = document.createElement('div');
  const nota = document.createElement('p');
  nota.className = 'nota';
  nota.textContent = 'Um dia dura 1 minuto. A chuva começa em toda a fase; "sem fim" chove até "Parar". '
    + 'A água total da fase sobe na chuva e depois se acomoda: o fundo, o sol, a raiz e a enxurrada tiram.';
  caixa.append(controles, linhas, nota);
  aside.append(caixa);

  // ---- Botões: chuva e hora (ações na simulação) ----
  const acao = a => sim.actions.enqueue({ tique: sim.world.tick + 1, x: 0, y: 0, raio: 0, ...a });
  const linhaBotoes = rotulo => { const p = document.createElement('p'); p.append(rotulo + ' '); controles.append(p); return p; };
  const pChuva = linhaBotoes('Chuva:');
  const semFim = document.createElement('input');
  semFim.type = 'checkbox';
  for (let t = 1; t < CLIMA.CHUVAS.length; t++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = NOME_CHUVA[t];
    b.title = `${NOME_CHUVA[t]}: ${seg(CLIMA.CHUVAS[t].duracao)} s (ou sem fim)`;
    b.onclick = () => acao({ ferramenta: 'CLIMA', tipo: t, duracao: semFim.checked ? 0 : CLIMA.CHUVAS[t].duracao });
    pChuva.append(b);
  }
  { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'parar'; b.onclick = () => acao({ ferramenta: 'CLIMA', tipo: 0 }); pChuva.append(b); }
  { const l = document.createElement('label'); l.append(semFim, 'sem fim'); pChuva.append(l); }
  const pHora = linhaBotoes('Hora:');
  for (const [nome, h] of HORAS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = nome; b.title = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
    b.onclick = () => acao({ ferramenta: 'HORA', x: Math.round(h * POR_HORA) });
    pHora.append(b);
  }

  // ---- Linhas (com "ir" quando há aonde ir) ----
  const itens = {};
  const item = (chave, rotulo, alvos = null) => {
    const p = document.createElement('p'), s = document.createElement('span');
    const it = { s, alvos, k: 0 };
    if (alvos) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'ir';
      b.onclick = () => { const l = it.alvos(); if (!l.length) return; const a = l[it.k++ % l.length]; ir(a[0], a[1]); };
      it.b = b; p.append(b, ' ');
    }
    p.append(`${rotulo}: `, s); linhas.append(p);
    itens[chave] = it;
  };
  const por = (chave, texto) => { const it = itens[chave]; it.s.textContent = texto; if (it.b) it.b.disabled = !it.alvos().length; };

  // Alvos fixos da fase: o dreno (logo acima da pedra do fundo, sob a câmera), a superfície com palha
  // (o meio de cada pedaço de palha deitado) e a de solo nu (colunas longe de toda palha).
  const fundoY = H - 1 - (CLIMA.FUNDO >> 1);
  const coberto = new Uint8Array(W);
  for (const p of fase.palhas ?? []) for (let x = Math.max(0, p.x - 6); x <= Math.min(W - 1, p.x + p.comprimento + 6); x++) coberto[x] = 1;
  const comPalha = (fase.palhas ?? []).map(p => { const x = Math.min(W - 2, p.x + (p.comprimento >> 1)); return [x, sup[x] - 6]; });
  const nu = [];
  for (let x = 40; x < W - 40; x += 8) {
    let livre = true;
    for (let d = -24; d <= 24 && livre; d++) if (coberto[x + d]) livre = false;
    if (livre && (!nu.length || x - nu.at(-1)[0] > 120)) nu.push([x, sup[x] - 6]);
  }
  item('chuva', 'chuva agora');
  item('hora', 'hora');
  item('agua', 'água da fase');
  item('saidas', 'por onde saiu');
  item('dreno', 'dreno do fundo', () => [[Math.round(sim.world.ax + sim.world.aw / 2), fundoY]]);
  item('palha', 'superfície com palha', () => comPalha);
  item('nu', 'superfície de solo nu', () => nu);
  item('boca', 'boca da galeria (anécica)', () => { const a = sim.minhocas?.anecica; return a ? [[a.xBoca, sup[a.xBoca] + 10]] : []; });
  // Raiz: a ponta de cada ramo vivo, os que mais beberam primeiro.
  const pontas = () => {
    const rz = sim.raizes, out = [];
    if (!rz) return out;
    for (const r of rz.ramos) {
      if (!rz.viva(r.id)) continue;
      const e = r.eixo, n = e.length >> 1;
      if (n) out.push([e[2 * n - 2], e[2 * n - 1], clima.bebidaPor.get(r.id) ?? 0, r.id]);
    }
    return out.sort((a, b) => b[2] - a[2] || a[3] - b[3]);
  };
  let ultPontas = [];
  item('raiz', 'raiz que bebe', () => ultPontas);
  item('custo', 'custo');

  // A água total da fase (a soma da grade inteira) a cada 2 s; a primeira medida é a referência.
  let inicial = null, total = 0, ultimaSoma = -1, livre = 0;
  function somar(w) {
    total = w.totalWater();
    if (inicial === null) inicial = total;
    let n = 0;
    for (let y = w.ay; y < w.ay + w.ah; y++) for (let x = w.ax, i = w.index(x, y); x < w.ax + w.aw; x++, i++) if (w.mat[i] === M.AGUA && !w.anchor[i]) n++;
    livre = n;
  }
  function estado(w) {
    const t = w.tick, c = clima.contas;
    if (t - ultimaSoma >= 2 * P.TICK_HZ || ultimaSoma < 0) { ultimaSoma = t; somar(w); }
    const ch = clima.chuvas;
    if (ch.length) {
      const z = ch[0], tipo = NOME_CHUVA[z.tipo];
      por('chuva', `${tipo}${ch.length > 1 ? ` (e mais ${ch.length - 1})` : ''}, ${z.fim < 0 ? 'sem fim' : `faltam ${seg(z.fim - t)} s`}`);
    } else {
      const u = clima.ultimaChuva;
      por('chuva', u ? `sem chuva; a última (${NOME_CHUVA[u.tipo]}) parou há ${seg(t - u.fim)} s` : 'sem chuva');
    }
    const h = clima.hora(w), sol = solDaHora(h, clima.dia);
    por('hora', `${relogio(h)}, ${sol ? `dia (sol ${Math.round(sol * 100 / 256)}%)` : 'noite'}; a evaporação segue o sol`);
    const d = total - inicial;
    por('agua', `${mil(total)} (${d >= 0 ? '+' : ''}${mil(d)} desde que a página abriu); na região, ${mil(livre)} células de água livre`);
    const b = balance(w);
    por('saidas', `choveu ${mil(c.chuva)}; saiu pelo fundo ${mil(c.drenada)}, evaporou ${mil(c.evaporada)}, a raiz bebeu ${mil(c.bebida)}, escorreu ${mil(c.escoada)} (enxurrada)`
      + `; livro-caixa ${b === 0 ? 'fechado' : `aberto em ${b}`}`);
    por('dreno', `nitrato que saiu pelo fundo: ${mil(c.nDrenado)} (o amônio fica preso no solo); N na enxurrada ${mil(c.nEscoado)}`);
    por('palha', `${comPalha.length} pedaços; sob a palha o sol não seca o solo (só a palha)`);
    por('nu', 'o sol seca a primeira célula; numa chuva forte a lâmina escorre');
    const a = sim.minhocas?.anecica;
    por('boca', a ? 'a chuva entra pela galeria aberta e molha o fundo antes' : 'não há anécica nesta fase');
    ultPontas = pontas();
    const bebendo = ultPontas.filter(p => p[2] > 0).length;
    por('raiz', `${ultPontas.length} pontas vivas, ${bebendo} já beberam; total ${mil(c.bebida)} (de dia; à noite quase nada; para no solo seco)`);
    por('custo', custo ? `${custo.ms.toFixed(1)} ms por tique (média); ${P.TICK_HZ} tiques por segundo cabem em ${Math.round(1000 / P.TICK_HZ)} ms` : '—');
  }
  let quadro = 0;
  return function atualizar(w) {
    if (!caixa.open) return;
    if (quadro++ % 15 === 0) estado(w);
  };
}
