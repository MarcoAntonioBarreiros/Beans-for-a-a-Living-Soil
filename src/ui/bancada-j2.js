import { EXPERIMENTOS } from '../sim/bancada-j2.js';
import { faixaPrevisao } from './previsao.js';

// Painel das bancadas (?cena=j2&exp=<id>; ?cena=e1 e ?cena=c1 com op.lista e op.cena delas; op.custo: o
// tempo do tique, para a medição do C1), pensado para o celular deitado: no alto, a escolha do
// experimento (cada um recarrega a página com a sua cena), os botões grandes das ações, o texto do que
// observar (dobrável) e a medição ao vivo. Os botões só enfileiram as ações do experimento na
// simulação (sim/bancada-j2.js); a medição só lê.
export function painelBancada(exp, banc, sim, op = {}) {
  const w = sim.world, q = new URLSearchParams(location.search), lista = op.lista ?? EXPERIMENTOS, cena = op.cena ?? 'j2';
  const caixa = document.createElement('section');
  caixa.className = 'bancada'; caixa.setAttribute('aria-label', op.rotulo ?? 'Bancada do J2');

  const topo = document.createElement('div'); topo.className = 'linha';
  const escolha = document.createElement('select');
  escolha.setAttribute('aria-label', 'Experimento');
  lista.forEach((e, k) => {
    const o = document.createElement('option');
    o.value = e.id; o.textContent = `${k + 1}. ${e.nome}`; o.selected = e.id === exp.id;
    escolha.append(o);
  });
  escolha.onchange = () => { q.set('cena', cena); q.set('exp', escolha.value); location.search = '?' + q; };
  topo.append(escolha);

  const botao = (texto, acao, classe = '') => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = texto; b.className = classe; b.onclick = acao;
    topo.append(b); return b;
  };
  for (const a of banc.acoes) {
    const b = botao(a.rotulo, () => {
      for (const acao of a.gerar(w.tick + 1)) sim.actions.enqueue(acao);
      b.classList.add('feito');
      // O texto dobra para a cena aparecer inteira (no celular deitado ele cobre o alto da bancada).
      texto.open = false;
    }, 'acao');
  }
  // Colônias: marcas (só na tela, fora da simulação) em volta de cada uma, com o nome.
  const marcas = [];
  if (banc.alvos?.length) {
    const b = botao('Onde estão?', () => {
      const ver = !marcas[0].isConnected;
      for (const m of marcas) ver ? document.body.append(m) : m.remove();
      b.setAttribute('aria-pressed', String(ver));
    });
    for (const a of banc.alvos) {
      const m = document.createElement('div');
      m.className = 'marca-colonia'; m.dataset.nome = a.nome; m.caixa = a.caixa;
      marcas.push(m);
    }
  }
  // Pausar e Passo ficam na barra de baixo (a mesma das outras cenas).
  botao('Recomeçar', () => location.reload());

  // Com o colêmbolo (Parte B), o texto (e a medição) começa dobrado: a tela é do toque (joystick e
  // estilingue).
  const texto = document.createElement('details');
  texto.open = !sim.colembolo;
  const titulo = document.createElement('summary');
  titulo.textContent = 'O que observar';
  const p = document.createElement('p');
  p.textContent = exp.observar;
  texto.append(titulo, p);
  const medida = document.createElement('p');
  medida.className = 'medida';
  // C1 (B1): a faixa da previsão, quando a bancada tem o roteiro de safra.
  const previsao = banc.previsao && sim.clima?.roteiro ? faixaPrevisao(sim) : null;
  if (previsao) topo.append(previsao.el);
  // Com o colêmbolo, a medição também fica dentro do dobrável (o painel dobrado é só a linha dos botões).
  if (sim.colembolo) { texto.append(medida); caixa.append(topo, texto); } else caixa.append(topo, texto, medida);
  document.body.append(caixa);
  document.body.classList.add('bancada-j2');

  // Posição das marcas na tela: célula → pixel CSS (a câmera pode ter sido aproximada ou movida).
  const posicionar = view => {
    const k = view.scale / (devicePixelRatio || 1), r = view.canvas.getBoundingClientRect();
    for (const m of marcas) {
      if (!m.isConnected) continue;
      const [x0, y0, x1, y1] = m.caixa, pad = 3;
      m.style.left = `${r.left + (x0 - view.x) * k - pad}px`; m.style.top = `${r.top + (y0 - view.y) * k - pad}px`;
      m.style.width = `${(x1 - x0 + 1) * k + 2 * pad}px`; m.style.height = `${(y1 - y0 + 1) * k + 2 * pad}px`;
    }
  };
  // Com o colêmbolo, o painel fica entre a borda esquerda (B2: os tubos saíram) e os botões dos órgãos (à direita),
  // sem cobrir esses botões nem o cenário em volta; o toque fora do painel é do joystick e do
  // estilingue. Sem largura para isso (celular em pé), ele desce para baixo deles.
  const encaixar = () => {
    const s = caixa.style;
    if (!sim.colembolo || !document.body.classList.contains('jogo')) { s.left = s.right = s.top = ''; return; }
    const t = document.querySelector('.col-hud')?.getBoundingClientRect();
    const o = document.querySelector('.col-orgaos')?.getBoundingClientRect();
    if (!t || !o?.width) return;
    if (o.left - t.left - 12 >= 260) { s.left = `${Math.round(t.left)}px`; s.right = `${Math.round(innerWidth - o.left + 6)}px`; s.top = ''; }
    else { s.left = s.right = ''; s.top = `${Math.round(o.bottom + 6)}px`; }
  };
  let quadro = 0;
  return function atualizar(w, view) {
    if (marcas.length) posicionar(view);
    previsao?.atualizar();
    if (++quadro % 15) return;
    encaixar();
    const t = (w.tick / 30).toFixed(0);
    const m = banc.medir(sim, w, op.custo);
    medida.textContent = `${t} s${m ? ' — ' + m : ''}`;
  };
}
