import { NOME_TIPO } from '../sim/raiz-forma.js';
import { NOME_ESTADO_RAIZ } from '../sim/raizviva.js';
import { MORTO } from '../sim/cargas.js';
import { resumoPlanta, contarRamos, relogioPlanta } from '../sim/bancada-p1.js';

// Depuração da P1 no painel da fase: a planta que se desenvolve (dia, estágio, hipocótilo, principal,
// ramos), os nódulos, as feridas, os ramos secos e os que morreram, cada um com o botão "ir" (leva a
// câmera e o colêmbolo até lá). Só lê.
const NOME_NOD = ['primórdio', 'jovem', 'maduro'];

export function painelP1(fase, sim, aside, ir) {
  const rz = sim.raizes;
  if (!rz?.vivo) return null;
  const caixa = document.createElement('details');
  caixa.open = true; caixa.className = 'g4';
  caixa.innerHTML = '<summary>P1: a raiz</summary>';
  aside.append(caixa);
  const itens = {};
  const item = (chave, rotulo) => {
    const p = document.createElement('p'), b = document.createElement('button'), s = document.createElement('span');
    b.type = 'button'; b.textContent = 'ir'; b.onclick = () => { const a = itens[chave].alvo; if (a) ir(a[0], a[1]); };
    p.append(b, ` ${rotulo}: `, s); caixa.append(p);
    itens[chave] = { s, b, alvo: null };
  };
  item('planta', 'planta'); item('ponta', 'ponta da principal'); item('nova', 'ponta mais nova'); item('nod', 'nódulos');
  item('ferida', 'feridas'); item('seco', 'ramos secos'); item('morto', 'ramos mortos');
  const por = (chave, texto, alvo) => { const it = itens[chave]; it.s.textContent = texto; it.alvo = alvo; it.b.disabled = !alvo; };
  const ponta = r => { const e = r.eixo, n = e.length >> 1; return [e[2 * n - 2], e[2 * n - 1]]; };
  const meio = r => { const e = r.eixo, m = e.length >> 2; return [e[2 * m], e[2 * m + 1]]; };

  function estado(w) {
    const e = rz.ramos[0], c = e.colo;
    // Enquanto a semente está no solo, o "ir" leva a ela; depois, ao colo na linha do solo.
    const sg = rz.pl?.g, naTerra = sg && sg.ys - sg.hh > c.ySolo;
    por('planta', `${relogioPlanta(rz)}; ${resumoPlanta(rz)}`, naTerra ? [Math.round(sg.xs), Math.round(sg.ys)] : [c.cx, c.ySolo]);
    por('ponta', e.L > c.sTrans ? `${e.parou ? 'parada' : 'crescendo'} em (${ponta(e).join(', ')})` : 'ainda na semente', e.L > c.sTrans ? ponta(e) : null);
    // O ramo vivo mais novo que ainda cresce (onde a planta está brotando agora).
    let nova = null;
    for (const r of rz.ramos) if (r.estado === 0 && !r.parou && !r.saiu && r.L > 4 && r !== e && (!nova || r.nasce > nova.nasce)) nova = r;
    por('nova', `${contarRamos(rz)}${nova ? `; a mais nova: ${NOME_TIPO[nova.tipo]} ${nova.id}` : ''}`, nova ? ponta(nova) : null);
    const nd = w.cargas?.nodulos ?? [];
    const vivos = nd.filter(n => n.estado !== MORTO);
    por('nod', nd.length ? vivos.map(n => n.estagio < 0 ? 'infectando' : NOME_NOD[n.estagio]).join(', ') + (nd.length > vivos.length ? `; ${nd.length - vivos.length} morto(s)` : '') : 'nenhum (o rizóbio encostado na zona jovem infecta)',
      nd.length ? [nd[nd.length - 1].x, nd[nd.length - 1].y] : null);
    const fer = [...rz.feridas], podres = rz.ramos.filter(r => r.podre && r.estado === 0).length;
    por('ferida', `${fer.length}${podres ? `; ${podres} ramo(s) apodrecendo` : ''}`, fer.length ? [fer[0] % w.width, w.top + Math.floor(fer[0] / w.width)] : null);
    const secos = rz.ramos.filter(r => r.seco && r.estado === 0);
    por('seco', `${secos.length}${secos.length ? ` (fresta em volta; molha e volta)` : ''}`, secos.length ? meio(secos[0]) : null);
    const mortos = rz.ramos.filter(r => r.estado !== 0), morrendo = mortos.find(r => r.estado === 1) ?? mortos[mortos.length - 1];
    const p = rz.proximo(w.tick);
    por('morto', `${mortos.length} (${rz.canais} viraram canal)${p && p.ramo.estado === 0 ? `; a próxima (${NOME_TIPO[p.ramo.tipo]} ${p.ramo.id}) morre em ${Math.ceil(p.falta / 30)} s` : ''}${morrendo ? `; ${NOME_TIPO[morrendo.tipo]} ${morrendo.id}: ${NOME_ESTADO_RAIZ[morrendo.estado]}` : ''}`,
      morrendo ? meio(morrendo) : p ? meio(p.ramo) : null);
  }
  let quadro = 0;
  return function atualizar(w) { if (caixa.open && ++quadro % 15 === 0) estado(w); };
}
