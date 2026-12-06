import { P } from '../sim/params.js';

// Zoom da câmera nas cenas pintadas (só desenho e navegação): botões − e + na barra, com o tamanho
// da janela em células ao lado. A fase abre sempre na distância padrão (P.CAMERA_LARGURA, em todo
// aparelho) e os botões valem até recarregar, dentro da faixa CAMERA_MIN a CAMERA_MAX células de
// largura; a região ativa acompanha (main.js). Na cena de teste o zoom só aproxima. ?px=N abre com N
// pixels da tela por célula; ?zoom=N aproxima N vezes a partir do automático.
export function controleZoom(view, bar) {
  const q = new URLSearchParams(location.search);
  // Grupo (e não <label>: um clique no texto acionaria o primeiro botão).
  const grupo = document.createElement('span'), out = document.createElement('output');
  grupo.className = 'zoom'; grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', 'Zoom');
  const botao = (texto, titulo, d) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = texto; b.title = titulo;
    b.onclick = () => aplicar(Math.max(1, Math.min(P.ZOOM_MAX, view.scale + d)));
    return b;
  };
  // Muda a escala mantendo o centro da janela no mesmo ponto do solo.
  const aplicar = s => {
    const cx = view.x + (view.width >> 1), cy = view.y + (view.height >> 1);
    view.zoom = s; view.resize();
    view.zoom = view.scale;
    view.follow = false; view.center = null;
    view.x = cx - (view.width >> 1); view.y = cy - (view.height >> 1); view.position();
    mostrar();
  };
  const longe = botao('−', 'Afastar', -1), perto = botao('+', 'Aproximar', 1);
  // Nos limites da faixa o botão apaga.
  const mostrar = () => {
    out.value = `${view.width} × ${view.height} células`;
    const c = view.canvas, [a, b] = view.free ? view.faixa(c.width, c.height) : [0, P.ZOOM_MAX];
    longe.disabled = view.scale <= a; perto.disabled = view.scale >= b;
  };
  grupo.append('Zoom', longe, perto, out);
  // No começo da barra: no tablet a barra rola de lado e o fim dela fica escondido.
  bar.prepend(grupo);
  const px = Number(q.get('px')) | 0, vezes = Number(q.get('zoom')) | 0;
  const inicial = px || (vezes > 1 ? view.scale * vezes : 0);
  if (inicial) aplicar(inicial); else mostrar();
  // A tela muda de tamanho (girar o tablet, redimensionar a janela): o texto acompanha.
  addEventListener('resize', () => requestAnimationFrame(mostrar));
}
