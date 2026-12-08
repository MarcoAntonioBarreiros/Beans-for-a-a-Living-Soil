import { CLIMA } from '../sim/params.js';
import { NOME_CHUVA } from '../sim/clima.js';

// C1, Parte B (B1): a previsão na tela do jogo, uma faixa discreta no canto de cima, à esquerda, com
// hoje e os próximos dias do roteiro de safra (sol, garoa, moderada, forte, temporal), para o jogador
// se preparar. Embaixo de hoje, o dia passando (a noite em azul). A interface final vem depois. Só lê
// o clima; redesenha só quando muda o que mostra.

const Q = 22, ICONE = 16;
const NOME_DIA = d => d === 0 ? 'hoje' : d === 1 ? 'amanhã' : `+${d}`;

// Um ícone em pixels (ctx, canto x, y; tipo 0 = sol).
function icone(ctx, x, y, tipo) {
  const px = (a, b, w, h, cor) => { ctx.fillStyle = cor; ctx.fillRect(x + a, y + b, w, h); };
  if (!tipo) {
    px(5, 5, 6, 6, '#f2c94c'); px(6, 4, 4, 8, '#f2c94c'); px(4, 6, 8, 4, '#f2c94c');
    for (const [a, b] of [[7, 0], [7, 14], [0, 7], [14, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) px(a, b, 2, 2, '#e8b23a');
    return;
  }
  const escura = tipo >= 3, nuvem = escura ? '#7d8590' : '#c9ced4', borda = escura ? '#5d6570' : '#a3aab2';
  px(3, 3, 9, 5, nuvem); px(1, 5, 14, 4, nuvem); px(5, 2, 4, 1, nuvem); px(1, 9, 14, 1, borda);
  const gota = tipo === 1 ? '#9cc4e4' : '#5aa6dc';
  if (tipo === 1) { px(4, 12, 1, 1, gota); px(9, 13, 1, 1, gota); px(12, 11, 1, 1, gota); return; }
  const n = tipo === 2 ? 3 : 5;
  for (let k = 0; k < n; k++) px(2 + k * (12 / n) | 0, 11 + (k & 1), 1, 3, gota);
  if (tipo === 4) { px(8, 10, 2, 2, '#ffe27a'); px(7, 12, 2, 2, '#ffe27a'); px(8, 14, 1, 2, '#ffe27a'); }
}

export function faixaPrevisao(sim) {
  const cl = sim.clima, w = sim.world, N = CLIMA.ROTEIRO.PREVISAO;
  const el = document.createElement('div'); el.className = 'col-previsao';
  const tela = document.createElement('canvas');
  tela.width = N * Q; tela.height = Q + 6;
  const legenda = document.createElement('div'); legenda.className = 'legenda';
  el.append(tela, legenda);
  const ctx = tela.getContext('2d');
  let antes = '';
  function atualizar() {
    const dias = cl.previsao(w, N), h = cl.hora(w), parte = Math.floor(h * 48 / cl.dia);
    const chave = dias.map(d => d.tipo).join() + '|' + dias[0].dia + '|' + parte + '|' + cl.chovendo();
    if (chave === antes) return;
    antes = chave;
    ctx.clearRect(0, 0, tela.width, tela.height);
    dias.forEach((d, k) => {
      if (d.veranico) { ctx.fillStyle = '#6b5a3a66'; ctx.fillRect(k * Q + 1, 1, Q - 2, Q - 2); }
      icone(ctx, k * Q + (Q - ICONE) / 2, (Q - ICONE) / 2, d.tipo);
    });
    // Hoje: o dia passando (noite azul, dia claro) e onde estamos.
    for (let x = 0; x < Q; x++) {
      const hh = x * cl.dia / Q, noite = hh < cl.dia / 4 || hh > (3 * cl.dia) / 4;
      ctx.fillStyle = noite ? '#2c3a5c' : '#d9c98a'; ctx.fillRect(x, Q + 2, 1, 3);
    }
    ctx.fillStyle = '#fff'; ctx.fillRect(Math.floor(h * Q / cl.dia), Q, 1, 6);
    // Hoje com a chuva já passada ou caindo: o contorno diz.
    ctx.strokeStyle = cl.chovendo() ? '#84bee8' : '#d8cfb6'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, Q - 1, Q - 1);
    const hoje = dias[0], hr = t => `${String(Math.floor(t * 24 / cl.dia)).padStart(2, '0')}h`;
    legenda.textContent = dias.map((d, k) => `${NOME_DIA(k)}: ${d.tipo ? `${NOME_CHUVA[d.tipo]} às ${hr(d.inicio)}` : d.longo ? 'sol (veranico longo)' : d.veranico ? 'sol (veranico)' : 'sol'}`).join(' · ');
    el.title = `Previsão: ${legenda.textContent}`;
    legenda.textContent = hoje.tipo ? `hoje: ${NOME_CHUVA[hoje.tipo]} às ${hr(hoje.inicio)}` : `hoje: sol${hoje.longo ? ' (veranico longo)' : hoje.veranico ? ' (veranico)' : ''}`;
  }
  return { el, atualizar };
}
