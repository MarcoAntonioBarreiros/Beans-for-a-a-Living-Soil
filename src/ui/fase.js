import { mapa, marcas, redeNaJanela, CORES_REDE, LEGENDA_REDE } from '../render/mapa.js';
import { painelG4 } from './g4.js';
import { painelJ2 } from './j2.js';
import { painelE1 } from './e1.js';
import { painelC1 } from './c1.js';
import { painelP1 } from './p1.js';
import { painelVegetacao } from './vegetacao.js';
import { CLIMA } from '../sim/params.js';

// Depuração do gerador de fase (só desenho e navegação): camada da rede sobre a tela, mapa da fase
// inteira (clique para levar a câmera), registro da validação, troca de semente e, com a simulação,
// o estado do G4 (minhocas, raízes, nematoides, argila), do J2 e do E1 e a conectividade da fase no
// tempo. O "ir" das caixas leva a câmera e o colêmbolo (ação COL tipo IR, que entra na simulação no
// tique seguinte: ele aparece no lugar livre mais perto do alvo); o clique no mapa leva só a câmera.
// C1: a chuva, a hora e as contas da água (ui/c1.js); `custo` é a medida do tempo do tique (main.js).
export function painelFase(fase, view, bar, sim = null, custo = null) {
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
  // Onde o último "ir" deixou o colêmbolo (ou que não havia lugar livre perto do alvo).
  const nota = document.createElement('p');
  nota.className = 'nota-ir';
  aside.append(titulo, tela, legenda, registro, nota);
  document.body.append(aside);
  const ir = (x, y) => {
    view.follow = false; view.center = null;
    view.x = Math.round(x - view.width / 2); view.y = Math.round(y - view.height / 2); view.position();
  };
  const irPara = e => {
    const r = tela.getBoundingClientRect();
    ir((e.clientX - r.left) / r.width * fase.width, (e.clientY - r.top) / r.height * fase.height);
  };
  const levar = (x, y) => {
    ir(x, y);
    if (sim?.colembolo) sim.actions.enqueue({ tique: sim.world.tick + 1, ferramenta: 'COL', x: Math.round(x), y: Math.round(y), raio: 0, tipo: 'IR' });
  };
  const g4 = sim ? painelG4(fase, sim, aside, levar) : null;
  const j2 = sim ? painelJ2(fase, sim, aside, levar) : null;
  const e1 = sim ? painelE1(fase, sim, aside, levar) : null;
  const c1 = sim ? painelC1(fase, sim, aside, levar, custo) : null;
  const p1 = sim ? painelP1(fase, sim, aside, levar) : null;
  if (fase.recife?.plantas) painelVegetacao(fase, aside, sim ? levar : ir);
  let irVisto = null;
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
  // Safra (C1): a umidade inicial pelo ponto da safra (recarrega com ?safra=).
  const rotSafra = document.createElement('label'), safra = document.createElement('select');
  rotSafra.textContent = 'Safra ';
  for (const [v, t] of [['', 'do gerador'], ...Object.keys(CLIMA.SAFRA).map(k => [k, k])]) {
    const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = (q.get('safra') ?? '') === v; safra.append(o);
  }
  safra.title = 'Umidade inicial da fase pelo ponto da safra (V0 = plantio, solo úmido; R9 = colheita, seco)';
  rotSafra.append(safra); bar.append(rotSafra);
  const gerar = document.createElement('button');
  gerar.type = 'button'; gerar.textContent = 'Gerar';
  gerar.onclick = () => {
    const p = new URLSearchParams(location.search);
    p.set('semente', String(Number(input.value) | 0)); p.set('manejo', manejo.value);
    if (safra.value) p.set('safra', safra.value); else p.delete('safra');
    location.search = p.toString();
  };
  manejo.onchange = safra.onchange = gerar.onclick;
  bar.append(gerar);

  // A cada quadro: a camada (se ligada) e o retângulo da câmera e da região ativa no mapa.
  return function desenhar(w) {
    g4?.(w);
    j2?.(w);
    e1?.(w);
    c1?.(w);
    p1?.(w);
    const r = sim?.colembolo?.irResultado;
    if (r && r !== irVisto) {
      irVisto = r;
      nota.textContent = r.ok ? `Colêmbolo levado para (${r.px}, ${r.py}), a ${Math.round(Math.hypot(r.px - r.x, r.py - r.y))} células do alvo. "Voltar ao jogo" para agir.`
        : `Não há lugar livre para o colêmbolo perto de (${r.x}, ${r.y}): ele ficou onde estava.`;
    }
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
