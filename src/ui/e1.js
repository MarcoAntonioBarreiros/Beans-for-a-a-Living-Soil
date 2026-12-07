import { ATIVO, ENCISTANDO, CISTO, DESENCISTANDO } from '../sim/protozoarios.js';
import { BACTERIVORO, NADANDO, ENROLADO, COMENDO } from '../sim/nematoide.js';
import { NOME_ESTADO_ACARO, MORTO as ACARO_MORTO, PATRULHA, CACA, TATEIA, BOTE, SEGURA, COME } from '../sim/acaro.js';

// Depuração do E1 (alça microbiana, Parte A) no painel da fase: os protozoários ativos e os em cisto,
// os rabditídeos (bacterívoros), as pontas de raiz viva soltando exsudato e o nitrogênio (amônio e
// nitrato na grade, absorvido pela raiz, lixiviado, N₂O). O "ir" leva a câmera e o colêmbolo ao
// próximo de cada lista (tocar de novo vai para o seguinte). Só lê; nada aqui muda a simulação.
// Parte B: os ácaros predadores (os que estão caçando primeiro) e as últimas pelotas de fezes (a mais
// nova primeiro). B2: as medidas do colêmbolo (energia, hidratação, integridade, o que comeu, os
// pontinhos no corpo; sem "ir": ele é quem vai), as colônias que crescem que ele come (a mais perto
// primeiro) e as colônias novas (dos pontinhos que caíram do corpo e dos pedaços de Fusarium; a mais
// nova primeiro).

const BLOCO = 32, ALVOS_N = 8;
const ativo = p => p.estado === ATIVO || p.estado === DESENCISTANDO;
const cisto = p => p.estado === CISTO || p.estado === ENCISTANDO;
// Rabditídeos: comendo primeiro, depois nadando, depois enrolados.
const ORDEM_RABD = { [COMENDO]: 0, [NADANDO]: 1, [ENROLADO]: 2 };
// Ácaros: os que estão no bote, segurando ou comendo primeiro; depois caçando e tateando; depois o resto.
const ORDEM_ACARO = { [BOTE]: 0, [SEGURA]: 0, [COME]: 0, [TATEIA]: 1, [CACA]: 1, [PATRULHA]: 2 };
const PERTO_ACARO = 24;
const QUEM_FEZ = { colembolo: 'do colêmbolo', acaro: 'de ácaro', nematoide: 'de rabditídeo' };
const pl = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;

export function painelE1(fase, sim, aside, ir) {
  const caixa = document.createElement('details');
  caixa.open = true; caixa.className = 'g4';
  caixa.innerHTML = '<summary>E1: alça microbiana</summary>';
  const linhas = document.createElement('div');
  const nota = document.createElement('p');
  nota.className = 'nota';
  nota.textContent = 'Fora da chuva quase todos os protozoários ficam em cisto: chova (C1: Chuva) ou pinte água perto deles para vê-los ativos.';
  caixa.append(linhas, nota);
  aside.append(caixa);
  const itens = {};
  // alvos(): a lista de [x, y] na hora do toque (os bichos andam).
  const item = (chave, rotulo, alvos) => {
    const p = document.createElement('p'), b = document.createElement('button'), s = document.createElement('span');
    const it = { s, b, alvos, k: 0 };
    b.type = 'button'; b.textContent = 'ir'; b.disabled = true;
    b.onclick = () => { const l = it.alvos(); if (!l.length) return; const a = l[it.k++ % l.length]; ir(a[0], a[1]); };
    p.append(b, ` ${rotulo}: `, s); linhas.append(p);
    itens[chave] = it;
  };
  const W = fase.width, H = fase.height, gw = Math.ceil(W / BLOCO), gh = Math.ceil(H / BLOCO);
  const protos = () => sim.protozoarios?.lista ?? [];
  const rabds = () => (sim.nematoides?.lista ?? []).filter(n => n.tipo === BACTERIVORO && !n.morto);
  // Pontas vivas: [x, y, soltando] (soltando: há exsudato em volta da ponta).
  const pontas = w => {
    const rz = sim.raizes, exs = w.bio.exs, out = [];
    if (!rz) return out;
    for (const r of rz.ramos) {
      if (!rz.viva(r.id)) continue;
      const e = r.eixo, n = e.length >> 1;
      if (!n) continue;
      const x = e[2 * n - 2], y = e[2 * n - 1], d = r.raio + 3;
      let solta = false;
      for (let yy = Math.max(w.top, y - d); yy <= Math.min(w.top + w.height - 1, y + d) && !solta; yy++)
        for (let xx = Math.max(0, x - d); xx <= Math.min(W - 1, x + d); xx++) if (exs[w.index(xx, yy)]) { solta = true; break; }
      out.push([x, y, solta]);
    }
    return out;
  };
  let ultPontas = [];
  item('ativos', 'protozoários ativos', () => protos().filter(ativo).sort((a, b) => a.id - b.id).map(p => [p.x, p.y]));
  item('cistos', 'protozoários em cisto', () => protos().filter(cisto).sort((a, b) => a.id - b.id).map(p => [p.x, p.y]));
  item('rabd', 'rabditídeos (bacterívoros)', () => rabds().sort((a, b) => (ORDEM_RABD[a.estado] ?? 3) - (ORDEM_RABD[b.estado] ?? 3) || a.id - b.id).map(n => [n.x, n.y]));
  // O "ir" leva o colêmbolo para PERTO_ACARO células atrás do ácaro (ou o lugar livre mais perto disso),
  // e não para cima dele: ali ele ainda não é tocado e pode ver o ácaro patrulhar.
  const acaros = () => (sim.acaros?.lista ?? []).filter(a => a.estado !== ACARO_MORTO);
  item('acaros', 'ácaros predadores', () => acaros().sort((a, b) => (ORDEM_ACARO[a.estado] ?? 3) - (ORDEM_ACARO[b.estado] ?? 3) || a.id - b.id)
    .map(a => [(a.x >> 8) - PERTO_ACARO * (a.lado || 1), a.y >> 8]));
  // Fezes: as pelotas lembradas, da mais nova para a mais velha (o centro do bloco).
  const pelotas = () => (sim.fezes?.lista ?? []).slice().reverse().map(f => [f.x + 1, f.y + 1]);
  item('fezes', 'fezes (pelotas)', pelotas);
  // B2. Colônias do recife que crescem (micélio, Fusarium, mixomiceto), vivas: [x, y] de uma célula delas.
  const ondeColonia = c => { const i = c.pontas?.[0]?.i ?? c.celulas?.at(-1); return i == null ? [c.x, c.y] : [i % W, sim.world.top + Math.floor(i / W)]; };
  const vivas = () => (sim.recife?.colonias ?? []).filter(c => c.vivo && c.n > 0);
  item('colembolo', 'colêmbolo (medidas no corpo)', () => []);
  item('comida', 'colônias que crescem (comida)', () => {
    const c = sim.colembolo, l = vivas().map(ondeColonia);
    if (c) l.sort((a, b) => (a[0] - c.cx) ** 2 + (a[1] - c.cy) ** 2 - ((b[0] - c.cx) ** 2 + (b[1] - c.cy) ** 2));
    return l;
  });
  item('semeadas', 'colônias novas (pontinhos, pedaços)', () => vivas().filter(c => c.id >= 1 << 20).sort((a, b) => b.id - a.id).map(ondeColonia));
  item('pontas', 'pontas de raiz viva', () => { const s = ultPontas.filter(p => p[2]); return (s.length ? s : ultPontas).map(p => [p[0], p[1]]); });
  // Nitrogênio: somado por blocos de BLOCO × BLOCO (com o centro de massa), de tempos em tempos.
  const somaNh4 = new Float64Array(gw * gh), somaNo3 = new Float64Array(gw * gh);
  const cx4 = new Float64Array(gw * gh), cy4 = new Float64Array(gw * gh), cx3 = new Float64Array(gw * gh), cy3 = new Float64Array(gw * gh);
  let alvosNh4 = [], alvosNo3 = [], total = { nh4: 0, no3: 0 };
  item('nh4', 'amônio', () => alvosNh4);
  item('no3', 'nitrato', () => alvosNo3);
  function medirN(w) {
    const B = w.bio, nh4 = B.nh4, no3 = B.no3;
    somaNh4.fill(0); somaNo3.fill(0); cx4.fill(0); cy4.fill(0); cx3.fill(0); cy3.fill(0);
    let t4 = 0, t3 = 0;
    for (let y = w.top; y < w.top + Math.min(w.height, H); y++) {
      const row = (y - w.top) * W, gy = ((y / BLOCO) | 0) * gw;
      for (let x = 0; x < W; x++) {
        const a = nh4[row + x], b = no3[row + x];
        if (!(a | b)) continue;
        const g = gy + ((x / BLOCO) | 0);
        if (a) { somaNh4[g] += a; cx4[g] += a * x; cy4[g] += a * y; t4 += a; }
        if (b) { somaNo3[g] += b; cx3[g] += b * x; cy3[g] += b * y; t3 += b; }
      }
    }
    const top = (soma, cx, cy) => {
      const ids = [];
      for (let g = 0; g < soma.length; g++) if (soma[g]) ids.push(g);
      ids.sort((a, b) => soma[b] - soma[a] || a - b);
      return ids.slice(0, ALVOS_N).map(g => [Math.round(cx[g] / soma[g]), Math.round(cy[g] / soma[g])]);
    };
    alvosNh4 = top(somaNh4, cx4, cy4); alvosNo3 = top(somaNo3, cx3, cy3);
    total = { nh4: t4, no3: t3 };
  }
  const por = (chave, texto) => { const it = itens[chave]; it.s.textContent = texto; it.b.disabled = !it.alvos().length; };
  function estado(w) {
    const ps = protos(), at = ps.filter(ativo), ci = ps.filter(cisto), pc = sim.protozoarios?.contas ?? {};
    const tipos = l => [['ameba', 'amebas'], ['ciliado', 'ciliados'], ['testácea', 'testáceas']]
      .map(([um, muitos], k) => pl(l.filter(p => p.tipo === k).length, um, muitos)).join(', ');
    por('ativos', `${at.length} (${tipos(at)}); ${pc.divisoes ?? 0} divisões e ${pc.comidas ?? 0} células de bactérias comidas na partida`);
    por('cistos', `${ci.length} (${tipos(ci)})`);
    const rs = rabds(), nc = sim.nematoides?.contas ?? {};
    const conta = e => rs.filter(n => n.estado === e).length;
    por('rabd', `${rs.length}: ${conta(COMENDO)} comendo, ${conta(NADANDO)} nadando, ${pl(conta(ENROLADO), 'enrolado', 'enrolados')}; ${pl(nc.juvenis ?? 0, 'juvenil', 'juvenis')} na partida`);
    ultPontas = pontas(w);
    const soltando = ultPontas.filter(p => p[2]).length;
    por('pontas', `${pl(ultPontas.length, 'viva', 'vivas')}, ${soltando} soltando exsudato agora (o "ir" vai a elas primeiro; só solta a ponta perto da câmera, com água ou solo úmido)`);
    const ac = acaros(), conta2 = {}, k = sim.acaros?.contas ?? {};
    for (const a of ac) conta2[a.estado] = (conta2[a.estado] ?? 0) + 1;
    const estados = Object.keys(conta2).map(Number).sort((a, b) => a - b).map(e => `${conta2[e]} ${NOME_ESTADO_ACARO[e]}`).join(', ');
    por('acaros', `${ac.length}${estados ? ` (${estados})` : ''}; na partida: ${pl(k.botes ?? 0, 'bote', 'botes')}, ${pl(k.nematoides ?? 0, 'nematoide comido', 'nematoides comidos')}, ${pl(k.colembolos ?? 0, 'colêmbolo comido', 'colêmbolos comidos')}, ${pl(k.mortos ?? 0, 'morto', 'mortos')}`);
    const fz = sim.fezes, ult = fz?.lista.at(-1);
    const c = sim.colembolo, cem = v => Math.round(v / 100);
    por('colembolo', c ? `energia ${cem(c.energia)}% (o intestino aparece pelo corpo), hidratação ${cem(c.hid)}% (seco: fosco e mais fino), integridade ${cem(c.integ)}% (marcas; pisca no dano); comeu ${pl(c.comidas, 'célula', 'células')}; ${pl(c.pontos.length, 'pontinho', 'pontinhos')} de colônia no corpo` : '—');
    const vv = vivas(), novas = vv.filter(o => o.id >= 1 << 20);
    por('comida', `${vv.length} vivas (segure Aspirar encostado: o botão vira "Comer")`);
    por('semeadas', `${novas.length} vivas, ${sim.recife?.novas ?? 0} na partida`);
    por('fezes', fz ? `${fz.contas.colembolo} do colêmbolo, ${fz.contas.acaro} de ácaros e ${fz.contas.nematoide} de rabditídeos na partida${ult ? `; a última ${QUEM_FEZ[ult.quem] ?? ''}, há ${w.tick - ult.tique} tiques` : ''} (pelota escura 2 × 2; molhada, as bactérias crescem em volta)` : '—');
  }
  function estadoN(w) {
    medirN(w);
    const n = w.nitro ?? {};
    por('nh4', `${total.nh4} na grade (pontinhos amarelo-limão no solo; o "ir" vai aos lugares com mais)`);
    por('no3', `${total.no3} na grade (véu verde-limão); ${n.absorvido ?? 0} de N absorvido pela raiz, ${n.lixiviado ?? 0} lixiviado, ${n.n2o ?? 0} em N₂O`);
  }
  let quadro = 0;
  return function atualizar(w) {
    if (!caixa.open) return;
    if (quadro % 15 === 0) estado(w);
    if (quadro % 120 === 0) estadoN(w);
    quadro++;
  };
}
