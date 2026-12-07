import { EXPERIMENTOS } from '../sim/bancada-j2.js';

// Painel da bancada do J2 (?cena=j2&exp=<id>), pensado para o celular deitado: no alto, a escolha do
// experimento (cada um recarrega a página com a sua cena), os botões grandes das ações, o texto do que
// observar (dobrável) e a medição ao vivo. Os botões só enfileiram as ações do experimento na
// simulação (sim/bancada-j2.js); a medição só lê.
export function painelBancada(exp, banc, sim) {
  const w = sim.world, q = new URLSearchParams(location.search);
  const caixa = document.createElement('section');
  caixa.className = 'bancada'; caixa.setAttribute('aria-label', 'Bancada do J2');

  const topo = document.createElement('div'); topo.className = 'linha';
  const escolha = document.createElement('select');
  escolha.setAttribute('aria-label', 'Experimento');
  EXPERIMENTOS.forEach((e, k) => {
    const o = document.createElement('option');
    o.value = e.id; o.textContent = `${k + 1}. ${e.nome}`; o.selected = e.id === exp.id;
    escolha.append(o);
  });
  escolha.onchange = () => { q.set('cena', 'j2'); q.set('exp', escolha.value); location.search = '?' + q; };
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

  const texto = document.createElement('details');
  texto.open = true;
  const titulo = document.createElement('summary');
  titulo.textContent = 'O que observar';
  const p = document.createElement('p');
  p.textContent = exp.observar;
  texto.append(titulo, p);
  const medida = document.createElement('p');
  medida.className = 'medida';
  caixa.append(topo, texto, medida);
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
  let quadro = 0;
  return function atualizar(w, view) {
    if (marcas.length) posicionar(view);
    if (++quadro % 15) return;
    const t = (w.tick / 30).toFixed(0);
    const m = banc.medir(sim, w);
    medida.textContent = `${t} s${m ? ' — ' + m : ''}`;
  };
}
