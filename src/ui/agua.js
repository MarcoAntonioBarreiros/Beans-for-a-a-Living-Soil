import { mapa } from '../render/mapa.js';
import { BLOCOS, blocoDe } from '../sim/fase-agua.js';
import { FASE_AGUA as A } from '../sim/params.js';

// Painel da fase da água (?cena=agua, Etapa A): o mapa da fase inteira com a grade dos 12 blocos
// (clique leva a câmera), a lista dos blocos com um "ir" cada (leva a câmera e o colêmbolo, pela ação
// COL tipo IR: entra na simulação no tique seguinte), o registro do gerador e a troca de semente.
// Rótulos: na primeira vez que a peça de um bloco entra na tela, o nome e uma linha aparecem em cima
// dela e somem em ROTULO_T tiques. Só desenho e navegação: nada aqui muda a simulação além do "ir".
export function painelAgua(fase, view, bar, sim, custo = null) {
  const K = 4, img = mapa(fase, K, true);
  const aside = document.createElement('aside');
  aside.className = 'mapa-fase mapa-agua';
  const titulo = document.createElement('p');
  titulo.textContent = `Fase da água — semente ${fase.semente}` + (fase.sementeUsada !== fase.semente ? ` (gerada com ${fase.sementeUsada})` : '');
  const tela = document.createElement('canvas');
  tela.width = img.width; tela.height = img.height;
  const mctx = tela.getContext('2d'), fundo = new ImageData(img.data, img.width, img.height);
  const lista = document.createElement('ol');
  lista.className = 'blocos-agua';
  const nota = document.createElement('p');
  nota.className = 'nota-ir';
  const estado = document.createElement('p');
  estado.className = 'estado-agua';
  const registro = document.createElement('details');
  registro.innerHTML = '<summary>Registro do gerador</summary>';
  const pre = document.createElement('pre');
  pre.textContent = fase.registro.join('\n');
  registro.append(pre);
  aside.append(titulo, tela, lista, estado, nota, registro);
  document.body.append(aside);

  const olhar = (x, y) => {
    view.follow = false; view.center = null;
    view.x = Math.round(x - view.width / 2); view.y = Math.round(y - view.height / 2); view.position();
  };
  const levar = (x, y) => {
    olhar(x, y);
    if (sim?.colembolo) sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: Math.round(x), y: Math.round(y), raio: 0, tipo: 'IR' });
  };
  const ordem = [...BLOCOS].sort((a, b) => a.l - b.l || a.c - b.c);
  for (const b of ordem) {
    const li = document.createElement('li'), botao = document.createElement('button');
    botao.type = 'button'; botao.textContent = 'ir';
    const alvo = fase.alvos[b.id];
    botao.onclick = () => levar(alvo.x, alvo.y);
    const nome = document.createElement('b'); nome.textContent = b.nome;
    li.append(botao, ' ', nome, ` — ${b.linha}`);
    li.title = `bloco ${b.l + 1}.${b.c + 1}: coluna ${b.c + 1}, linha ${b.l + 1}`;
    lista.append(li);
  }
  // Lago vivo: os nematoides caçadores (fora da grade dos 12 blocos: moram no braço oeste do lago).
  if (fase.alvos.cacadores) {
    const li = document.createElement('li'), botao = document.createElement('button');
    botao.type = 'button'; botao.textContent = 'ir';
    botao.onclick = () => levar(fase.alvos.cacadores.x, fase.alvos.cacadores.y);
    const nome = document.createElement('b'); nome.textContent = 'Caçadores';
    li.append(botao, ' ', nome, ' — nematoides do lago: grudam no colêmbolo na água e pesam');
    li.title = 'braço oeste do lago';
    lista.append(li);
  }
  const irPara = e => {
    const r = tela.getBoundingClientRect();
    olhar((e.clientX - r.left) / r.width * fase.width, (e.clientY - r.top) / r.height * fase.height);
  };
  tela.addEventListener('pointerdown', e => { irPara(e); tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', e => { if (e.buttons) irPara(e); });

  // Semente: outra fase (recarrega com ?semente=N).
  const rotulo = document.createElement('label'), campo = document.createElement('input');
  rotulo.textContent = 'Semente '; campo.type = 'number'; campo.value = fase.semente; campo.style.width = '6em';
  rotulo.append(campo); bar.append(rotulo);
  const gerar = document.createElement('button');
  gerar.type = 'button'; gerar.textContent = 'Gerar';
  gerar.onclick = () => { const p = new URLSearchParams(location.search); p.set('semente', String(Number(campo.value) | 0)); location.search = p.toString(); };
  bar.append(gerar);
  const caixa = document.createElement('label'), marca = document.createElement('input');
  marca.type = 'checkbox'; marca.checked = new URLSearchParams(location.search).get('mapa') !== '0';
  caixa.append(marca, 'Mapa'); bar.append(caixa);

  // Rótulos sobre a tela: um por bloco, na primeira vez que a peça entra na janela.
  const host = view.canvas.parentElement;
  const rotulos = new Map();
  const vistos = new Set();
  const novoRotulo = (b, p, tique) => {
    const el = document.createElement('div');
    el.className = 'rotulo-agua';
    const n = document.createElement('b'); n.textContent = b.nome;
    const l = document.createElement('span'); l.textContent = b.linha;
    el.append(n, l);
    host.append(el);
    rotulos.set(b.id, { el, p, tique });
  };

  let irVisto = null;
  return function desenhar(w) {
    aside.hidden = !marca.checked;
    // Rótulos.
    for (const b of BLOCOS) {
      if (vistos.has(b.id)) continue;
      const p = fase.pecas[b.id];
      if (p.x >= view.x && p.x < view.x + view.width && p.y >= view.y && p.y < view.y + view.height) { vistos.add(b.id); novoRotulo(b, p, w.tick); }
    }
    const r = view.canvas.getBoundingClientRect(), hr = host.getBoundingClientRect(), esc = r.width / view.width;
    for (const [id, o] of rotulos) {
      const idade = w.tick - o.tique;
      if (idade > A.ROTULO_T) { o.el.remove(); rotulos.delete(id); continue; }
      o.el.style.opacity = String(Math.min(1, 2 * (1 - idade / A.ROTULO_T)));
      o.el.style.left = `${r.left - hr.left + (o.p.x - view.x) * esc}px`;
      o.el.style.top = `${r.top - hr.top + (o.p.y - view.y) * esc}px`;
    }
    // "ir": onde o colêmbolo ficou.
    const ir = sim?.colembolo?.irResultado;
    if (ir && ir !== irVisto) {
      irVisto = ir;
      nota.textContent = ir.ok ? `Colêmbolo levado para (${ir.px}, ${ir.py}), bloco ${BLOCOS.find(b => b.c + 3 * b.l === blocoDe(ir.px, ir.py))?.nome ?? '?'}. "Voltar ao jogo" para agir.`
        : `Não há lugar livre para o colêmbolo perto de (${ir.x}, ${ir.y}): ele ficou onde estava.`;
    }
    // Estado do dominó: J2, raiz, tampão e custo do tique.
    if (sim && w.tick % 15 === 0) {
      const j = sim.nematoides?.lista ?? [];
      const nadando = j.filter(n => n.estado === 0).length, fixos = j.filter(n => n.estado === 2).length;
      const lat = sim.raizes?.ramos?.[fase.lateral.id];
      const raiz = !lat ? '—' : lat.estado !== 0 ? 'morreu' : lat.podre ? 'apodrecendo' : sim.raizes.feridas.size ? 'ferida' : 'viva';
      const c = sim.colembolo;
      estado.textContent = `J2: ${j.length - nadando - fixos} enrolados, ${nadando} nadando, ${fixos} fixos · ponta: ${raiz}`
        + (c ? ` · colêmbolo no bloco ${BLOCOS.find(b => b.c + 3 * b.l === blocoDe(c.cx, c.cy))?.nome}` : '')
        + (custo ? ` · tique ${custo.ms.toFixed(1)} ms` : '');
    }
    // Mapa: a grade dos blocos, a região ativa (amarelo) e a janela (branco).
    if (!aside.hidden) {
      mctx.putImageData(fundo, 0, 0);
      mctx.strokeStyle = '#ffffff55'; mctx.lineWidth = 1;
      for (let c = 1; c < 3; c++) { mctx.beginPath(); mctx.moveTo(c * A.COL / K + 0.5, 0); mctx.lineTo(c * A.COL / K + 0.5, tela.height); mctx.stroke(); }
      for (let l = 1; l < 4; l++) { mctx.beginPath(); mctx.moveTo(0, l * A.LIN / K + 0.5); mctx.lineTo(tela.width, l * A.LIN / K + 0.5); mctx.stroke(); }
      mctx.strokeStyle = '#ffda84';
      mctx.strokeRect(w.ax / K + 0.5, w.ay / K + 0.5, w.aw / K, w.ah / K);
      mctx.strokeStyle = '#fff';
      mctx.strokeRect(view.x / K + 0.5, view.y / K + 0.5, view.width / K, view.height / K);
      if (sim?.colembolo) { mctx.fillStyle = '#7fe0ff'; mctx.fillRect(sim.colembolo.cx / K - 1, sim.colembolo.cy / K - 1, 3, 3); }
    }
  };
}
