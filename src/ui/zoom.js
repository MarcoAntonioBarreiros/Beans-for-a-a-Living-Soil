import { P } from '../sim/params.js';

// Zoom da câmera nas cenas pintadas (só desenho e navegação): botões − e + na barra, com o tamanho
// da janela em células ao lado. No computador a fase abre sempre na distância padrão
// (P.CAMERA_LARGURA) e os botões valem até recarregar; no tablet e no celular, onde a distância
// ainda não foi fixada, o aparelho guarda o zoom escolhido, por cena (localStorage). ?px=N abre
// com N pixels da tela por célula; ?zoom=N aproxima N vezes a partir do automático. Na fase gerada
// o zoom também afasta, e a região ativa cresce junto (main.js).
export function controleZoom(view, bar, cena) {
  const chave = 'deepRoots.zoom.' + cena, q = new URLSearchParams(location.search), View = view.constructor;
  const ler = () => { if (!View.toque) return 0; try { return Number(localStorage.getItem(chave)) | 0; } catch { return 0; } };
  const guardar = s => { if (!View.toque) return; try { localStorage.setItem(chave, String(s)); } catch { /* sem armazenamento */ } };
  // Grupo (e não <label>: um clique no texto acionaria o primeiro botão).
  const grupo = document.createElement('span'), out = document.createElement('output');
  grupo.className = 'zoom'; grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', 'Zoom');
  const botao = (texto, titulo, d) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = texto; b.title = titulo;
    b.onclick = () => { aplicar(Math.max(1, Math.min(P.ZOOM_MAX, view.scale + d))); guardar(view.scale); };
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
  const mostrar = () => { out.value = `${view.width} × ${view.height} células`; };
  grupo.append('Zoom', botao('−', 'Afastar', -1), botao('+', 'Aproximar', 1), out);
  // No começo da barra: no tablet a barra rola de lado e o fim dela fica escondido.
  bar.prepend(grupo);
  const px = Number(q.get('px')) | 0, vezes = Number(q.get('zoom')) | 0;
  const inicial = px || (vezes > 1 ? view.scale * vezes : ler());
  if (inicial) aplicar(inicial); else mostrar();
  // A tela muda de tamanho (girar o tablet, redimensionar a janela): o texto acompanha.
  addEventListener('resize', () => requestAnimationFrame(mostrar));
}
