import { M, P } from '../sim/params.js';
import { NOME_ESTADO_RAIZ } from '../sim/raizviva.js';
import { NOME_TIPO } from '../sim/raiz-forma.js';

// Depuração do G4 no painel da fase: o que os sistemas vivos estão fazendo (com botões que levam a
// câmera até eles) e a conectividade da fase ao longo do tempo (área aberta e se ainda existe
// caminho da superfície ao fundo), para ver a fase respirar. Só mede; não corrige nada.
const G = 4, LIM = 6, AMOSTRA = 60, SERIE = 120;
const NOME_ANEC = ['subindo', 'puxando palha', 'descendo', 'parada na galeria', 'perto da boca (temporal)', 'enrolada no fundo (seca)'];

export function painelG4(fase, sim, aside, ir) {
  const W = fase.width, H = fase.height, gw = Math.floor(W / G), gh = Math.floor(H / G);
  const sup = fase.faixas.superficie;
  const caixa = document.createElement('details');
  caixa.open = true; caixa.className = 'g4';
  caixa.innerHTML = '<summary>G4: espaço vivo</summary>';
  const linhas = document.createElement('div');
  const grafico = document.createElement('canvas');
  grafico.width = 240; grafico.height = 56; grafico.className = 'serie';
  const legenda = document.createElement('p');
  legenda.className = 'nota';
  caixa.append(linhas, grafico, legenda);
  aside.append(caixa);
  const ctx = grafico.getContext('2d');
  const livre = new Uint8Array(gw * gh), visto = new Uint8Array(gw * gh), fila = new Int32Array(gw * gh);
  const area = [], caminho = [];
  let ultimo = -1, quadro = 0;

  // Linha com texto e botão "ir" (leva a câmera até o ponto).
  const itens = {};
  const item = (chave, rotulo) => {
    const p = document.createElement('p'), b = document.createElement('button'), s = document.createElement('span');
    b.type = 'button'; b.textContent = 'ir'; b.onclick = () => { const a = itens[chave].alvo; if (a) ir(a[0], a[1]); };
    p.append(b, ` ${rotulo}: `, s); linhas.append(p);
    itens[chave] = { s, b, alvo: null };
  };
  item('endo', 'endógica'); item('anec', 'anécica'); item('raiz', 'raiz que morre'); item('nem', 'nematoides'); item('argila', 'argila expansiva');
  const por = (chave, texto, alvo) => { const it = itens[chave]; it.s.textContent = texto; it.alvo = alvo; it.b.disabled = !alvo; };

  function medir(w) {
    const mat = w.mat;
    let abertos = 0, solo = 0;
    livre.fill(0);
    for (let y = 0; y < gh * G; y++) {
      const gy = (y / G) | 0, row = y * W;
      for (let x = 0; x < gw * G; x++) {
        const m = mat[row + x];
        if (m === M.AR || m === M.AGUA) { livre[gy * gw + ((x / G) | 0)]++; if (y > sup[x]) abertos++; }
        if (y > sup[x]) solo++;
      }
    }
    // Caminho: do céu (linha de cima) até a última linha acima do fundo, por blocos com poro.
    visto.fill(0);
    let a = 0, b = 0, chegou = false;
    for (let x = 0; x < gw; x++) if (livre[x] >= LIM) { visto[x] = 1; fila[b++] = x; }
    while (a < b && !chegou) {
      const j = fila[a++], x = j % gw, y = (j - x) / gw;
      if (y >= gh - 2) { chegou = true; break; }
      for (const k of [j - 1, j + 1, j - gw, j + gw]) {
        if (k < 0 || k >= gw * gh || visto[k] || livre[k] < LIM) continue;
        if ((k === j - 1 && x === 0) || (k === j + 1 && x === gw - 1)) continue;
        visto[k] = 1; fila[b++] = k;
      }
    }
    area.push(abertos * 100 / Math.max(1, solo)); caminho.push(chegou);
    if (area.length > SERIE) { area.shift(); caminho.shift(); }
  }
  function desenharSerie() {
    const Wc = grafico.width, Hc = grafico.height, n = area.length;
    ctx.fillStyle = '#16180f'; ctx.fillRect(0, 0, Wc, Hc);
    if (!n) return;
    let lo = Math.min(...area), hi = Math.max(...area);
    if (hi - lo < 0.2) { lo -= 0.1; hi += 0.1; }
    const dx = Wc / SERIE;
    for (let k = 0; k < n; k++) { ctx.fillStyle = caminho[k] ? '#5f9e57' : '#c4503f'; ctx.fillRect(k * dx, Hc - 6, Math.ceil(dx), 6); }
    ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let k = 0; k < n; k++) { const y = 4 + (Hc - 14) * (1 - (area[k] - lo) / (hi - lo)); ctx[k ? 'lineTo' : 'moveTo'](k * dx + dx / 2, y); }
    ctx.stroke();
    legenda.textContent = `Área aberta do solo ${area[n - 1].toFixed(2)}% (linha; de ${lo.toFixed(2)} a ${hi.toFixed(2)}%). `
      + `Faixa de baixo: caminho da superfície ao fundo ${caminho[n - 1] ? 'existe' : 'fechado'} (verde = existe; grade ${G} × ${G}, poro em ${LIM} de ${G * G} células). Uma amostra a cada ${AMOSTRA / P.TICK_HZ} s.`;
  }
  function estado(w) {
    const mh = sim.minhocas, t = w.tick;
    if (mh?.endogica) {
      const e = mh.endogica; e.pos(e.sHead);
      const dentro = e.qx >= 0 && e.qx < W;
      const fora = mh.porEvento ? 'fora da fase (vem depois de uma chuva, com o solo molhado)' : 'fora da fase (volta já)';
      por('endo', `${e.estado === 0 ? fora : dentro ? 'cavando' : 'entrando ou saindo'}; comeu ${mh.comido} células, devolveu ${mh.depositado} em coprólito`,
        dentro ? [e.qx | 0, e.qy | 0] : null);
    }
    if (mh?.anecica) {
      const a = mh.anecica;
      por('anec', `${NOME_ANEC[a.estado]}; ${mh.palhaEnterrada} células de palha enterradas`, [a.xBoca, a.topo + 40]);
    }
    const rz = sim.raizes;
    if (rz) {
      const p = rz.proximo(t);
      if (p) {
        const e = p.ramo.eixo, m = e.length >> 2, falta = p.ramo.estado === 0 ? `morre em ${Math.ceil(p.falta / P.TICK_HZ)} s` : `${NOME_ESTADO_RAIZ[p.ramo.estado]} há ${Math.floor((t - p.ramo.t0) / P.TICK_HZ)} s`;
        por('raiz', `${NOME_TIPO[p.ramo.tipo]} ${p.ramo.id}: ${falta}; ${rz.canais} ramos já viraram canal`, [e[2 * m], e[2 * m + 1]]);
      } else por('raiz', `${rz.canais} ramos viraram canal`, null);
    }
    const nm = sim.nematoides;
    if (nm) {
      const [nada, enr, fix] = nm.contagem(), f = nm.lista.find(n => n.estado === 2) ?? nm.lista.find(n => n.estado === 0);
      por('nem', `${nada} nadando, ${enr} enrolados, ${fix} J2 fixos; ${sim.raizes?.feridas.size ?? 0} feridas na raiz`, f ? [f.x, f.y] : null);
    }
    const ar = sim.argila;
    if (ar) {
      const b = ar.bolsoes[0];
      por('argila', ar.fendas.length ? `${Math.round(ar.fechadas() * 100)}% das fendas fechadas; ${w.rain ? 'chovendo' : 'sem chuva'}` : 'não há bolsão nesta semente', b ? [b.x, b.y] : null);
    }
  }
  return function atualizar(w) {
    if (caixa.open && ++quadro % 15 === 0) estado(w);
    if (w.tick - ultimo >= AMOSTRA || ultimo < 0) { ultimo = w.tick; medir(w); if (caixa.open) desenharSerie(); }
  };
}
