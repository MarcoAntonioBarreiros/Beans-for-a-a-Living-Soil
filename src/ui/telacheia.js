// Tela cheia no celular, como app: no primeiro toque a página pede tela cheia (some a barra do
// navegador) e trava em paisagem quando o aparelho deixa. Instalado pela tela inicial, o
// manifest.webmanifest já abre em tela cheia. No computador (mouse) não faz nada, para não
// atrapalhar o teste local; lá (e no tablet) há o botão "Tela cheia" na barra. Se a pessoa sair da
// tela cheia pelo gesto de voltar, o próximo toque pede de novo; se sair pelo botão, não.
const toque = matchMedia('(pointer: coarse)').matches;
const app = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
const raiz = document.documentElement;
const pedir = raiz.requestFullscreen || raiz.webkitRequestFullscreen;

function cheia() {
  if (document.fullscreenElement || document.webkitFullscreenElement || !pedir) return;
  try {
    const p = pedir.call(raiz, { navigationUI: 'hide' });
    if (p && p.then) p.then(travar, () => {});
    else travar();
  } catch { /* navegador sem tela cheia (iPhone): fica a barra; instalar pela tela inicial resolve */ }
}
function travar() {
  try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* sem trava */ }
}

// Quem sai pelo botão não quer voltar no próximo toque.
let quisSair = false;
if (toque && !app) addEventListener('pointerup', () => { if (!quisSair) cheia(); }, { capture: true, passive: true });
if (app) travar();

// Botão na barra (computador e tablet): entra e sai da tela cheia da página, que também sai com Esc.
// A tela cheia do menu do Chrome (⋮) é do navegador, não da página: sai com F11 (ou o X no topo).
const barra = document.querySelector('#ferramentas'), sair = document.exitFullscreen || document.webkitExitFullscreen;
if (barra && pedir && !app) {
  const b = document.createElement('button'), ativa = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  b.type = 'button'; b.className = 'sempre';
  const rotulo = () => { b.textContent = ativa() ? 'Sair da tela cheia' : 'Tela cheia'; b.title = ativa() ? 'Sair da tela cheia (Esc)' : 'Tela cheia'; };
  b.onclick = () => { if (ativa()) { quisSair = true; sair?.call(document); } else { quisSair = false; cheia(); } };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, rotulo);
  rotulo();
  barra.prepend(b);
}
