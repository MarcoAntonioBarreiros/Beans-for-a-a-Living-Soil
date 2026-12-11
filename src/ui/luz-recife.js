import { M, LUZ } from '../sim/params.js';
import { ESPECIE, NOME_ESPECIE } from '../sim/recife.js';

// Luz do recife no painel do mapa (11/12/2026; docs/recife-luz.md): uma linha com o "ir" para as
// lanternas maiores (as cabeças que brilham forte), as mais fundas primeiro. Só lê a fase, uma vez, ao
// abrir (as cabeças não crescem). Fica de fora o que está a menos de ESCURO células da superfície (sob
// o céu, a luz do recife quase não aparece).
const N = 8, ESCURO = 25, LADO = 110;
const LANTERNA = new Set(Object.entries(LUZ.RECIFE.ESPECIE).filter(([, e]) => e[0] === 'lanterna').map(([nome]) => ESPECIE[nome]));

// As lanternas: os pedaços ligados (8 vizinhas) de células da mesma espécie-lanterna, com o tamanho, o
// centro e a profundidade abaixo da superfície; as n maiores no escuro, das mais fundas às mais rasas.
export function lanternasDoRecife(w, superficie, n = N) {
  const W = w.width, H = w.height, mat = w.mat, solk = w.solk;
  const visto = new Uint8Array(W * H), pilha = [], grupos = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = w.index(x, y);
    if (visto[y * W + x] || mat[i] !== M.VIDA || !LANTERNA.has(solk[i])) continue;
    const k = solk[i];
    let c = 0, sx = 0, sy = 0;
    visto[y * W + x] = 1; pilha.push(x, y);
    while (pilha.length) {
      const py = pilha.pop(), px = pilha.pop();
      c++; sx += px; sy += py;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const qx = px + dx, qy = py + dy;
        if (qx < 0 || qy < 0 || qx >= W || qy >= H || visto[qy * W + qx]) continue;
        const j = w.index(qx, qy);
        if (mat[j] === M.VIDA && solk[j] === k) { visto[qy * W + qx] = 1; pilha.push(qx, qy); }
      }
    }
    const cx = Math.round(sx / c), cy = Math.round(sy / c);
    grupos.push({ k, n: c, x: cx, y: cy, prof: cy - (superficie?.[cx] ?? 0) });
  }
  return grupos.filter(g => g.prof > ESCURO).sort((a, b) => b.n - a.n).slice(0, n).sort((a, b) => b.y - a.y);
}

export function painelLuzRecife(fase, sim, aside, ir) {
  const f = fase.faixas, lista = lanternasDoRecife(sim.world, f.superficie);
  const horizonte = l => l.y < f.peTopo[l.x] ? 'horizonte A' : l.y < f.peBase[l.x] ? 'pé-de-grade' : l.y < f.fundo[l.x] ? 'horizonte B' : 'fundo';
  const p = document.createElement('p'), nota = document.createElement('p');
  p.className = 'luz-recife'; nota.className = 'nota';
  p.append('Luz do recife, as lanternas maiores (as mais fundas primeiro): ');
  lista.forEach((l, j) => {
    const b = document.createElement('button'), texto = `${j + 1}: ${NOME_ESPECIE[l.k]}, ${l.n} células, ${horizonte(l)}, ${l.prof} células abaixo da superfície`;
    b.type = 'button'; b.textContent = `ir ${j + 1}`; b.title = texto;
    // O colêmbolo fica a LADO células da lanterna, para o lado do meio da fase: em cima dela, a aura
    // dele apagaria o brilho que se quer ver (a câmera o segue, e a lanterna continua na tela).
    const dx = l.x < sim.world.width / 2 ? LADO : -LADO;
    b.onclick = () => { ir(l.x + dx, l.y); nota.textContent = texto; };
    p.append(b, ' ');
  });
  if (!lista.length) p.append('nenhuma lanterna no escuro nesta semente.');
  aside.append(p, nota);
}
