// Tela cheia no celular, como app: no primeiro toque a página pede tela cheia (some a barra do
// navegador) e trava em paisagem quando o aparelho deixa. Instalado pela tela inicial, o
// manifest.webmanifest já abre em tela cheia. No computador (mouse) não faz nada, para não
// atrapalhar o teste local. Se a pessoa sair da tela cheia (gesto de voltar), o próximo toque pede
// de novo.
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

if (toque && !app) addEventListener('pointerup', cheia, { capture: true, passive: true });
if (app) travar();
