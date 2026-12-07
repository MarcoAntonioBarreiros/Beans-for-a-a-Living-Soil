import { DRAW } from '../sim/snapshot.js';
import { PRIMORDIO, JOVEM, MADURO, ATIVO, INATIVO, MORTO } from '../sim/cargas.js';

// Nódulos do rizóbio (J2, Parte B), pelos sprites do lote 13 (assets/sprites/nodulo/nodulo.json):
// 1 px = 1 célula, pivô na base (onde prende na raiz), virado pela normal da raiz que a simulação
// guarda no nódulo (nx, ny). Só os pixels da máscara (a zona infectada) são tingidos: rosado ativo
// (leg-hemoglobina), verde inativo (o ácido parou), marrom morto. O nódulo é desenho por cima da
// raiz: a simulação só tem o estágio, o estado e o lugar dele (cargas.js).
const ESTAGIO = { [PRIMORDIO]: '1-primordio', [JOVEM]: '2-jovem', [MADURO]: '3-maduro' };
const TINTA = { [ATIVO]: [236, 132, 150], [INATIVO]: [132, 176, 96], [MORTO]: [128, 90, 60] };
let SP = null;

export async function carregarNodulos(pixels) {
  const base = './assets/sprites/nodulo/';
  const json = await fetch(base + 'nodulo.json').then(r => r.json());
  SP = {};
  await Promise.all(Object.entries(json.estados).map(async ([nome, e]) => {
    const [img, mascara] = await Promise.all([pixels(base + e.arquivo), pixels(base + e.mascara)]);
    SP[nome] = { w: img.width, h: img.height, px: e.pivo[0], py: e.pivo[1], cor: img.data, mascara: mascara.data };
  }));
}

// Pinta os nódulos visíveis na camada de células da vista (código de partícula: a cor vai pronta).
export function pintarNodulos(view, nodulos) {
  if (!SP || !view.tints || !nodulos?.length) return;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  for (const n of nodulos) {
    if (n.estagio < 0) continue;
    // Morto depois de maduro: o senescente (o miolo escurece e encolhe).
    const s = SP[n.estado === MORTO && n.estagio === MADURO ? '4-senescente' : ESTAGIO[n.estagio]];
    if (!s) continue;
    const R = Math.max(s.w, s.h) + 2, cx = n.x + 0.5 - view.x, cy = n.y + 0.5 - view.y;
    if (cx < -R || cy < -R || cx > VW + R || cy > VH + R) continue;
    // Para cima no sprite = normal da raiz (ux, uy); para a direita = (-uy, ux).
    const ux = n.nx, uy = n.ny, rx = -uy, ry = ux, t = TINTA[n.estado];
    for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(VH, Math.ceil(cy + R)); y++) {
      for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(VW, Math.ceil(cx + R)); x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const sx = Math.floor(s.px + 0.5 + dx * rx + dy * ry), sy = Math.floor(s.py + 0.5 - (dx * ux + dy * uy));
        if (sx < 0 || sy < 0 || sx >= s.w || sy >= s.h) continue;
        const k = (sy * s.w + sx) * 4;
        if (s.cor[k + 3] < 128) continue;
        const p = (y * VW + x) * 4;
        data[p] = DRAW.PART;
        if (s.mascara[k + 3] >= 128) {
          const l = (s.cor[k] * 77 + s.cor[k + 1] * 150 + s.cor[k + 2] * 29) >> 8;
          for (let q = 0; q < 3; q++) tints[p + q] = Math.min(255, (t[q] * (l + 48)) >> 8);
        } else for (let q = 0; q < 3; q++) tints[p + q] = s.cor[k + q];
        if (extra) extra[p] = extra[p + 1] = extra[p + 2] = 0;
      }
    }
  }
}
