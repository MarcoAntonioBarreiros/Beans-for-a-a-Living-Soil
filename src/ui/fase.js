import { mapa, marcas, redeNaJanela, CORES_REDE, LEGENDA_REDE } from '../render/mapa.js';
import { painelG4 } from './g4.js';
import { painelJ2 } from './j2.js';

// Depuração do gerador de fase (só desenho e navegação): camada da rede sobre a tela, mapa da fase
// inteira (clique para levar a câmera), registro da validação, troca de semente e, com a simulação,
// o estado do G4 (minhocas, raízes, nematoides, argila) e a conectividade da fase no tempo.
export function painelFase(fase, view, bar, sim = null) {
  const host = view.canvas.parentElement;
  // Camada da rede: um canvas por cima do solo, uma célula por pixel, ampliado como o solo.
  const camada = document.createElement('canvas');
  camada.className = 'camada-rede';
  host.append(camada);
  const ctx = camada.getContext('2d');
  let buffer = null;
  // Mapa da fase (reduzido), com a rede, as faixas, os abrigos e o caminho com folga.
  const K = 6, base = marcas(fase, mapa(fase, K, true), K);
  const aside = document.createElement('aside');
  aside.className = 'mapa-fase';
  const titulo = document.createElement('p');
  titulo.textContent = `Fase da semente ${fase.semente}` + (fase.sorteios ? ` (sorteada de novo: ${fase.sementeUsada})` : '');
  const tela = document.createElement('canvas');
  tela.width = base.width; tela.height = base.height;
  const mctx = tela.getContext('2d'), fundo = new ImageData(base.data, base.width, base.height);
  const legenda = document.createElement('ul');
  for (const [k, nome] of LEGENDA_REDE) {
    const li = document.createElement('li'), c = CORES_REDE[k];
    li.innerHTML = `<i style="background:rgb(${c})"></i>`;
    li.append(nome);
    legenda.append(li);
  }
  { const li = document.createElement('li'); li.innerHTML = '<i class="branco"></i>'; li.append('abrigo (retângulo) e caminho com folga (tracejado)'); legenda.append(li); }
  const registro = document.createElement('details');
  registro.innerHTML = '<summary>Registro da validação</summary>';
  const pre = document.createElement('pre');
  pre.textContent = fase.registro.join('\n');
  registro.append(pre);
  aside.append(titulo, tela, legenda, registro);
  document.body.append(aside);
  const ir = (x, y) => {
    view.follow = false; view.center = null;
    view.x = Math.round(x - view.width / 2); view.y = Math.round(y - view.height / 2); view.position();
  };
  const irPara = e => {
    const r = tela.getBoundingClientRect();
    ir((e.clientX - r.left) / r.width * fase.width, (e.clientY - r.top) / r.height * fase.height);
  };
  const g4 = sim ? painelG4(fase, sim, aside, ir) : null;
  const j2 = sim ? painelJ2(fase, sim, aside, ir) : null;
  tela.addEventListener('pointerdown', e => { irPara(e); tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', e => { if (e.buttons) irPara(e); });

  const estado = { rede: false, mapa: true };
  const check = (text, value, change) => {
    const label = document.createElement('label'), box = document.createElement('input');
    box.type = 'checkbox'; box.checked = value; box.onchange = () => change(box.checked);
    label.append(box, text); bar.append(label);
  };
  const q = new URLSearchParams(location.search);
  estado.rede = q.get('rede') === '1';
  estado.mapa = q.get('mapa') !== '0';
  check('Rede', estado.rede, v => { estado.rede = v; });
  check('Mapa', estado.mapa, v => { estado.mapa = v; });
  // Semente: gera outra fase (recarrega com ?semente=N).
  const label = document.createElement('label'), input = document.createElement('input');
  label.textContent = 'Semente '; input.type = 'number'; input.value = fase.semente; input.style.width = '6em';
  label.append(input); bar.append(label);
  // Manejo (J2): plantio direto ou convencional (recarrega com ?manejo=).
  const rotulo = document.createElement('label'), manejo = document.createElement('select');
  rotulo.textContent = 'Manejo ';
  for (const [v, t] of [['direto', 'Plantio direto'], ['convencional', 'Convencional']]) {
    const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = fase.manejo === v; manejo.append(o);
  }
  rotulo.append(manejo); bar.append(rotulo);
  const gerar = document.createElement('button');
  gerar.type = 'button'; gerar.textContent = 'Gerar';
  gerar.onclick = () => {
    const p = new URLSearchParams(location.search);
    p.set('semente', String(Number(input.value) | 0)); p.set('manejo', manejo.value);
    location.search = p.toString();
  };
  manejo.onchange = gerar.onclick;
  bar.append(gerar);

  // A cada quadro: a camada (se ligada) e o retângulo da câmera e da região ativa no mapa.
  return function desenhar(w) {
    g4?.(w);
    j2?.(w);
    camada.hidden = !estado.rede;
    aside.hidden = !estado.mapa;
    if (estado.rede) {
      if (camada.width !== view.width || camada.height !== view.height) {
        camada.width = view.width; camada.height = view.height;
        buffer = new ImageData(view.width, view.height);
      }
      camada.style.width = view.canvas.style.width; camada.style.height = view.canvas.style.height;
      camada.style.transform = `scale(${view.width * view.scale / view.canvas.width})`;
      redeNaJanela(fase, view.x, view.y, view.width, view.height, buffer.data);
      ctx.putImageData(buffer, 0, 0);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
      for (const a of fase.validacao.abrigos) ctx.strokeRect(a.x - view.x + 0.5, a.y - view.y + 0.5, a.w, a.h);
      const c = fase.validacao.caminho;
      ctx.setLineDash([4, 3]); ctx.beginPath();
      for (let j = 0; j < c.length; j += 2) ctx[j ? 'lineTo' : 'moveTo'](c[j] - view.x + 0.5, c[j + 1] - view.y + 0.5);
      ctx.stroke(); ctx.setLineDash([]);
    }
    if (estado.mapa) {
      mctx.putImageData(fundo, 0, 0);
      mctx.lineWidth = 1;
      mctx.strokeStyle = '#ffda84';
      mctx.strokeRect(w.ax / K + 0.5, w.ay / K + 0.5, w.aw / K, w.ah / K);
      mctx.strokeStyle = '#fff';
      mctx.strokeRect(view.x / K + 0.5, view.y / K + 0.5, view.width / K, view.height / K);
    }
  };
}
