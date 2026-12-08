import { M, P, CLIMA, MINHOCA as MH, RECIFE_AGUA as RA } from '../sim/params.js';
import { NOME_CHUVA, solDaHora } from '../sim/clima.js';
import { balance } from '../sim/water.js';
import { tomDaAgua, ESPECIE as E } from '../sim/recife.js';
import { NOME_TOM, NOME_ESTIMULO, ensaio, familias, NOME_FAMILIA, SECAS } from '../sim/bancada-c1.js';
import { ATRAI, EVITA } from '../sim/minhoca.js';

// Depuração do C1 (clima, Parte A) no painel da fase: os botões da chuva (garoa, moderada, forte,
// temporal; com a duração do tipo ou sem fim) e da hora do dia, que entram na simulação como ações
// (CLIMA e HORA, reproduzíveis), e as contas da água: quanto choveu e por onde saiu (fundo, evaporação,
// raiz, enxurrada), o nitrato que o fundo levou e a água total da fase, que sob chuva longa para de
// crescer. O "ir" leva a câmera e o colêmbolo ao dreno do fundo, à superfície com palha e à de solo nu,
// à boca da galeria da anécica e à zona dos pelos das raízes que bebem. Fora os botões, só lê.
// Parte B: o roteiro, a memória da chuva (com botões de depuração que a põem molhada, normal ou seca:
// ação UMIDADE), a endógica (o botão a chama agora: ação ENDOGICA), a anécica e o recife (o tom da
// água e as contas; o "ir" leva aos Pilobolus). B3 por família: uma linha por família, com o "ir" às
// colônias dela (as maiores primeiro; as redes do mixomiceto, as mais rasas primeiro: as que frutificam).
// Parte C: o começo (a semana antes), o lençol suspenso sobre o pé-de-grade e o do fundo, com o "ir" aos
// lagos (a água livre nas linhas encharcadas) e botões que sobem ou descem cada um (ação LENCOL).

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
  const pMem = linhaBotoes('Memória da chuva:');
  for (const [nome, v] of [['molhada', 230], ['normal', 170], ['secando', 130], ['seca (veranico)', 60]]) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = nome; b.title = `depuração: põe a memória da chuva em ${Math.round(v * 100 / 256)}%`;
    b.onclick = () => acao({ ferramenta: 'UMIDADE', x: v });
    pMem.append(b);
  }
  // B3 (08/12): os dias seguidos sem chuva (o tom do recife): para a chuva e põe os dias (ação SECA) e a
  // memória de quem está assim (ação UMIDADE).
  { const p = linhaBotoes('Dias sem chuva (depuração):');
    for (const [d, v, rotulo] of SECAS) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = rotulo.replace(' sem chuva', '').replace('Normal (2 dias)', 'normal (2)');
      b.title = `depuração: para a chuva e põe ${d} dias seguidos sem chuva (memória da chuva em ${Math.round(v * 100 / 256)}%)`;
      b.onclick = () => { acao({ ferramenta: 'CLIMA', tipo: 0 }); acao({ ferramenta: 'UMIDADE', x: v }); acao({ ferramenta: 'SECA', x: d }); };
      p.append(b);
    }
  }
  { const p = linhaBotoes('Endógica:'), b = document.createElement('button'); b.type = 'button'; b.textContent = 'chamar agora'; b.title = 'depuração: ela vem como evento, sem esperar a chuva'; b.onclick = () => acao({ ferramenta: 'ENDOGICA' }); p.append(b); }
  // B2b: estímulos à frente da cabeça (o que atrai embaixo do caminho, o que ela evita no caminho), as
  // lesões e o tiro de ar acima dela (ação MINHOCA_TESTE; na endógica se está cavando, senão na anécica).
  const escolha = (rotulo, opcoes, botao) => {
    const p = linhaBotoes(rotulo), sel = document.createElement('select'), b = document.createElement('button');
    for (const [v, t] of opcoes) { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); }
    b.type = 'button'; b.textContent = botao; b.onclick = () => acao({ ferramenta: 'MINHOCA_TESTE', tipo: sel.value });
    p.append(sel, ' ', b);
  };
  escolha('Estímulo à frente dela:', [...ATRAI.map(t => [t, `${NOME_ESTIMULO[t]} (embaixo)`]), ...EVITA.map(t => [t, `${NOME_ESTIMULO[t]} (no caminho)`]), ['NADA', NOME_ESTIMULO.NADA]], 'pôr');
  escolha('Ferir:', [['ACIDO_CABECA', 'ácido na cabeça'], ['ACIDO_CAUDA', 'ácido na cauda'], ['EXPLOSAO', 'explosão no meio'], ['FERIR_FOGO', 'fogo encostado'], ['VIBRA', 'tiro de ar acima (vibração)']], 'aplicar');
  // Parte C: sobe ou desce o lençol do fundo e o suspenso (sobre o pé-de-grade) agora (ação LENCOL;
  // a água que sobe vem de fora, a que desce sai pelo fundo do perfil).
  { const p = linhaBotoes('Lençol (depuração):'), L = CLIMA.LENCOL.ACAO;
    for (const [nome, d, qual] of [[`fundo +${L}`, L, 0], [`fundo −${L}`, -L, 0], [`suspenso +${L}`, L, 1], [`suspenso −${L}`, -L, 1]]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = nome;
      b.title = `depuração: ${d > 0 ? 'sobe' : 'desce'} ${L} linhas ${qual ? 'o lençol suspenso (sobre o pé-de-grade)' : 'o lençol do fundo'}`;
      b.onclick = () => acao({ ferramenta: 'LENCOL', x: d, y: qual });
      p.append(b);
    }
  }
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
  // Parte B: o roteiro de safra e a memória da chuva (o que a minhoca e o recife leem).
  item('roteiro', 'roteiro de safra');
  item('memoria', 'memória da chuva');
  item('endo', 'minhoca endógica (evento)', () => { const e = sim.minhocas?.endogica; if (!e || e.estado === 0) return []; e.pos(e.sHead); return [[e.qx | 0, e.qy | 0]]; });
  item('anec', 'minhoca anécica', () => { const a = sim.minhocas?.anecica; if (!a) return []; a.pos(a.sHead); return [[a.qx | 0, Math.max(0, Math.min(H - 1, a.qy | 0))]]; });
  item('recife', 'recife e água', () => (sim.recifeAgua?.colonias ?? []).filter(c => c.caps).map(c => [(c.x0 + c.x1) >> 1, (c.y0 + c.y1) >> 1]));
  const daFamilia = tipo => () => (sim.recifeAgua?.colonias ?? []).filter(c => c.tipo === tipo && !c.matura)
    .sort((a, b) => b.cel.length - a.cel.length || a.id - b.id).slice(0, 12).map(c => [(c.x0 + c.x1) >> 1, (c.y0 + c.y1) >> 1]);
  const redes = () => (sim.recife?.colonias ?? []).filter(c => c.vivo && c.especie === E.MIXOMICETO)
    .sort((a, b) => (a.y - sup[a.x]) - (b.y - sup[b.x]) || a.id - b.id).slice(0, 12).map(c => [c.x, c.y]);
  for (const q of Object.keys(NOME_FAMILIA)) item(`fam-${q}`, NOME_FAMILIA[q], q === 'rede' ? redes : daFamilia(q));
  // Parte C: a água que já está no solo. O "ir" leva aos lagos (a água livre nas linhas encharcadas).
  let lagosFundo = [], lagosSusp = [];
  item('matriz', 'a semana antes (o começo)');
  item('suspenso', 'lençol suspenso (sobre o pé-de-grade)', () => lagosSusp);
  item('lencol', 'lençol do fundo', () => lagosFundo);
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
    const dias = clima.previsao(w), hr = x => `${String(Math.floor(x * 24 / clima.dia)).padStart(2, '0')}h`;
    const nomeDia = x => x.tipo ? `${NOME_CHUVA[x.tipo]} às ${hr(x.inicio)}` : x.longo ? 'sol (veranico longo)' : x.veranico ? 'sol (veranico)' : 'sol';
    por('roteiro', clima.roteiro ? `dia ${dias[0].dia}; hoje ${nomeDia(dias[0])}; depois: ${dias.slice(1).map(nomeDia).join(', ')}` : 'desligado (só os botões)');
    const m = clima.molhado();
    const pc = v => `${Math.round(v * 100 / 256)}%`;
    por('memoria', `${pc(m)} (a endógica vem depois de uma chuva acima de ${pc(MH.EVENTO_UMIDO)}; a anécica puxa palha à noite acima de ${pc(MH.ANEC_UMIDO)}; abaixo de ${pc(MH.ESTIVA)} ela enrola no fundo)`);
    const e = sim.minhocas?.endogica, mh = sim.minhocas;
    por('endo', !e ? 'não há' : (e.estado === 0 ? (clima.chuvasN > e.chuvaVista ? 'fora; pode vir (houve chuva nova)' : 'fora; espera a próxima chuva') : e.evento ? 'atravessando (veio com a chuva)' : 'atravessando')
      + `; ${mh.vivos} micróbios saíram vivos no coprólito (${e?.mic.length ?? 0} ainda no intestino)`
      + (e?.estado === 1 ? `; ${e.contraiAte > w.tick ? 'contraída, ' : ''}${e.feridas.length ? `${e.feridas.length} trecho(s) ferido(s), mais lenta` : 'sem ferida'}${e.corte > 0 ? ', a ponta da cauda crescendo' : ''}${e.vibraAte > w.tick ? ', subindo pela vibração' : ''}` : '')
      + `; feridas ${mh.feridas}${mh.causa ? ` (a última: ${mh.causa})` : ''}, pontas de cauda perdidas ${mh.pontas}, vibrações ${mh.vibracoes}; ${ensaio(sim)}`);
    const a = mh?.anecica, NOME_A = ['subindo', 'puxando palha', 'descendo', 'parada na galeria', 'perto da boca (temporal)', 'enrolada no fundo (seca)'];
    por('anec', a ? `${NOME_A[a.estado] ?? '—'}; ${a.vontade(w) === 'fuga' ? 'desceu para a endógica passar' : `quer ${({ puxar: 'puxar palha (noite molhada)', boca: 'ficar na boca (temporal)', estiva: 'enrolar no fundo (seca)', baixo: 'ficar parada no repouso' })[a.vontade(w)]}`}` : 'não há');
    const ra = sim.recifeAgua, k = ra?.contas;
    const ds = clima.diasSemChuva(w);
    por('recife', ra ? `${w.rain > 0 ? 'chovendo' : `${ds < 10 ? ds.toFixed(1) : Math.round(ds)} dias sem chuva`} (desbota com ${RA.DIAS[0]}, encolhe com ${RA.DIAS[1]}, extremo com ${RA.DIAS[2]}); tom da água: ${NOME_TOM[tomDaAgua(w)]}; incharam ${k.incharam}, voltaram ${k.voltaram}, viraram pó ${k.viraramPo}; Pilobolus disparou ${k.disparos} chapéus (de dia, acima de ${pc(RA.PILO_UMIDO)}), refez ${k.refeitos}` : '—');
    const fam = familias(sim), quando = { liquen: '', musgo: ' (enrola do tom secando em diante, abre molhado)',
      rede: ` (esclerócio do tom seco em diante; frutifica secando, de dia, a até ${RA.FRUTO_LUZ} da superfície)`, esporangio: ' (ao secar)',
      actino: ' (lufada na primeira chuva depois da seca)', aspergillus: ' (no seco)' };
    for (const q of Object.keys(NOME_FAMILIA)) por(`fam-${q}`, fam ? fam[q] + quando[q] : '—');
    const lc = clima.lencol, ps = clima.suspenso, sem = clima.semana;
    lagosFundo = lc ? lc.lagos(w) : []; lagosSusp = ps ? ps.lagos(w) : [];
    const cel = l => l.reduce((t, q) => t + q[2], 0);
    por('matriz', sem ? `a memória da chuva começou em ${pc(sem.molhado)}; o horizonte A, de ${pc(CLIMA.LENCOL.A_SECO)} a 100% da capacidade de campo pela semana; do pé-de-grade para baixo, na capacidade de campo; a camada de cima, seca` : '—');
    por('suspenso', ps ? `${ps.n} linhas encharcadas em cima do pé (até ${ps.limite}); ${lagosSusp.length ? `${lagosSusp.length} lagos, ${mil(cel(lagosSusp))} células de água livre` : 'sem lago'}; o pé deixou passar ${mil(ps.contas.passou)}` : '—');
    const nv = lc ? lc.nivel() : 0;
    por('lencol', lc ? `${nv > 0 ? `${nv} linhas acima da pedra do fundo` : `no subsolo, ${-nv} abaixo da pedra (${Math.round(100 * Math.min(lc.s, lc.max) / lc.max)}% cheio)`}; `
      + `${lagosFundo.length ? `${lagosFundo.length} lagos, ${mil(cel(lagosFundo))} células de água livre` : 'sem lago'}; recebeu ${mil(lc.contas.recebeu)}, drenou para o fundo do perfil ${mil(lc.contas.profundo)}` : '—');
    const d = total - inicial;
    por('agua', `${mil(total)} (${d >= 0 ? '+' : ''}${mil(d)} desde que a página abriu); na região, ${mil(livre)} células de água livre`);
    const b = balance(w);
    por('saidas', `choveu ${mil(c.chuva)}; saiu pelo fundo ${mil(c.drenada)}, evaporou ${mil(c.evaporada)}, a raiz bebeu ${mil(c.bebida)}, escorreu ${mil(c.escoada)} (enxurrada; ${mil(c.lateral)} pelos lados, ${mil(c.transbordou)} de coluna cheia), partículas levadas ${c.erodida}`
      + `; livro-caixa ${b === 0 ? 'fechado' : `aberto em ${b}`}`);
    por('dreno', `nitrato que saiu pelo fundo: ${mil(c.nDrenado)} (o amônio fica preso no solo); N na enxurrada ${mil(c.nEscoado)}`);
    por('palha', `${comPalha.length} pedaços; sob a palha o sol não seca o solo (só a palha)`);
    por('nu', 'o sol seca a primeira célula; numa chuva forte a lâmina escorre');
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
