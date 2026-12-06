import { M, P, CAP } from './params.js';
import { hash } from './rng.js';

// Bancadas de ensaio do M2, gravadas por cima da cena pintada (?ensaios=0 desliga). São de teste,
// não conteúdo de jogo: cada uma isola um comportamento dos fluidos para o Marco observar.
// Coordenadas em células da cena de 640 × 384 (a inspiração 2), dentro da parte que aparece em
// qualquer tela (x 60 a 580, y até 330); em cena menor, as bancadas são puladas.
//
// 1. Bioporo: canal vertical revestido de coprólito, com uma poça em cima presa por um tampão.
//    Cavar o tampão: fio d'água e cachoeira pelo bioporo.
// 2. Bolsão sob pressão: bolsão d'água sob uma lente de argila, ligado por baixo a uma coluna alta
//    (poço artesiano). Cavar a lente com raio 2: jorro na câmara de cima (furo largo, de mais de
//    JET_HOLE células, deixa a água subir sem jato).
// 3. Vasos comunicantes: um U de pedra com um braço cheio e um tampão de argila no fundo.
//    Cavar o tampão: o outro braço enche até o mesmo nível.
// 4. Bolhas: tanque d'água com gás no fundo, sob uma membrana de argila. Cavar a membrana:
//    as bolhas sobem, se juntam e escapam no ar de cima.

export const BANCADAS = Object.freeze({
  bioporo: { x0: 299, x1: 316, y1: 322, poca: [280, 336, 66, 91] },
  bolsao: { coluna: [166, 189, 196, 325], nivel: 206, bolsao: [215, 262, 301, 325], lente: [212, 265, 298, 300], camara: [212, 265, 240, 297] },
  u: { esquerdo: [440, 451], direito: [520, 531], topo: 200, canal: [312, 322], nivel: 214, tampao: [482, 489] },
  bolhas: { x0: 345, x1: 384, y0: 240, y1: 322, agua: 250, membrana: 311 },
  // 5. Câmara de tiro (M3): caixa de pedra com ar dentro, para o lançador. Dentro: um monte de
  // areia solta, um pilar de pedra, um bloco de agregado e um pedaço de raiz.
  camara: { x0: 448, x1: 575, y0: 101, y1: 187, monte: [452, 492, 14], pilar: [500, 505, 150], bloco: [520, 545, 165], raiz: [552, 574, 174, 177] },
});

const STONE = [[74, 70, 66], [88, 82, 76], [62, 58, 55], [98, 92, 84], [80, 74, 68]];
const CLAY = [[150, 108, 76], [138, 98, 70], [162, 120, 86], [126, 90, 66], [144, 104, 74]];
const GASC = [[176, 206, 210], [160, 192, 198], [190, 216, 218]];

// Só os marrons da paleta (vermelho > verde > azul), sem os verdes e azulados da pintura: assim
// o grão posto pela bancada não vira confete.
function browns(pal) {
  const out = [];
  for (let k = 0; k < pal.length; k += 3) if (pal[k] > pal[k + 1] + 8 && pal[k + 1] > pal[k + 2] + 4) out.push(pal[k], pal[k + 1], pal[k + 2]);
  return out.length ? Uint8Array.from(out) : pal;
}

export function stampTrials(scene) {
  const { width: W, height: H, mat, wat, rgb, anchor, palette } = scene;
  if (W < 640 || H < 384) return scene;
  const water = palette[M.AGUA];
  const set = (x, y, m, color) => {
    const i = y * W + x, h = hash(7, x, y, 70);
    mat[i] = m;
    // 2 = parado como o pintado, mas desenhado como líquido (a bancada não tem pintura por baixo).
    anchor[i] = m === M.AR ? 0 : m === M.AGUA || m === M.GAS ? 2 : 1;
    wat[i] = m === M.AGUA ? P.W_AGUA : CAP[m] ? Math.min((CAP[m] * P.PINTURA_UMIDO) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : 255) : 0;
    let c;
    if (m === M.AR) c = [0, 0, 0];
    else if (m === M.PEDRA) c = STONE[h % STONE.length];
    else if (m === M.ARGILA) c = CLAY[h % CLAY.length];
    else if (m === M.GAS) c = GASC[h % GASC.length];
    // Grão de solo sobre o que era poro na pintura: cor da paleta do agregado, em grãos de 2 × 2.
    else if ((m === M.AREIA || m === M.AGREGADO) && rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2] < 90) {
      const pal = browns(palette[M.AGREGADO] ?? palette[M.AREIA]), k = 3 * (hash(7, x >> 1, y >> 1, 71) % (pal.length / 3));
      c = [pal[k], pal[k + 1], pal[k + 2]];
    }
    else if (m === M.RAIZ) c = [[196, 172, 138], [182, 158, 126], [210, 188, 152]][h % 3];
    else if (m === M.AGUA) { const k = 3 * (h % (water.length / 3)); c = [water[k], water[k + 1], water[k + 2]]; }
    // Coprólito: a cor da pintura naquele ponto, escurecida e puxada para o marrom.
    else if (m === M.COPROLITO) c = [rgb[i * 3] * .55 + 30, rgb[i * 3 + 1] * .5 + 18, rgb[i * 3 + 2] * .45 + 10].map(v => Math.min(255, v | 0));
    if (c) { rgb[i * 3] = c[0]; rgb[i * 3 + 1] = c[1]; rgb[i * 3 + 2] = c[2]; }
  };
  const box = (x0, x1, y0, y1, m) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, m); };

  // 1. Bioporo e poça.
  const b = BANCADAS.bioporo, [px0, px1, py0, py1] = b.poca;
  box(px0 - 2, px1 + 2, py0 - 2, py1 + 3, M.COPROLITO);   // bacia da poça e tampão (linhas py1+1 a py1+3)
  box(px0, px1, py0, py1, M.AGUA);
  box(b.x0, b.x1, py1 + 4, b.y1, M.COPROLITO);              // revestimento do bioporo
  box(b.x0 + 2, b.x1 - 2, py1 + 4, b.y1 - 2, M.AR);          // canal (14 células)
  box(px0 + 4, px1 - 4, py0 - 2, py0 - 1, M.AR);             // a poça tem ar em cima

  // 2. Poço artesiano: coluna, canal, bolsão sob a lente de argila e câmara de ar em cima.
  const a = BANCADAS.bolsao, [cx0, cx1, cy0, cy1] = a.coluna, [bx0, bx1, by0, by1] = a.bolsao;
  box(cx0 - 3, bx1 + 3, cy1 + 1, cy1 + 3, M.PEDRA);          // piso
  box(cx0 - 3, cx0 - 1, cy0, cy1, M.PEDRA);                   // parede esquerda da coluna
  box(cx1 + 1, cx1 + 3, cy0, cy1 - 8, M.PEDRA);               // parede direita (aberta no fundo)
  box(cx1 + 1, bx0 - 1, cy1 - 10, cy1 - 8, M.PEDRA);          // teto do canal
  box(bx0 - 3, bx0 - 1, a.lente[2], cy1 - 8, M.PEDRA);        // parede esquerda do bolsão
  box(bx1 + 1, bx1 + 3, a.lente[2], cy1, M.PEDRA);            // parede direita do bolsão
  box(cx0, cx1, cy0, a.nivel - 1, M.AR);
  box(cx0, cx1, a.nivel, cy1, M.AGUA);
  box(cx1 + 1, bx0 - 1, cy1 - 7, cy1, M.AGUA);                // canal cheio
  box(bx0, bx1, by0, by1, M.AGUA);
  box(...a.lente.slice(0, 2), a.lente[2], a.lente[3], M.ARGILA);
  box(...a.camara.slice(0, 2), a.camara[2], a.camara[3], M.AR);

  // 3. U de pedra.
  const u = BANCADAS.u, [lx0, lx1] = u.esquerdo, [rx0, rx1] = u.direito, [ky0, ky1] = u.canal;
  box(lx0 - 3, rx1 + 3, ky1 + 1, ky1 + 3, M.PEDRA);                    // piso
  box(lx0 - 3, lx0 - 1, u.topo, ky1, M.PEDRA); box(rx1 + 1, rx1 + 3, u.topo, ky1, M.PEDRA);
  box(lx1 + 1, lx1 + 3, u.topo, ky0 - 1, M.PEDRA); box(rx0 - 3, rx0 - 1, u.topo, ky0 - 1, M.PEDRA);
  box(lx1 + 1, rx0 - 1, ky0 - 3, ky0 - 1, M.PEDRA);                     // teto do canal
  box(lx0, lx1, u.topo, ky1, M.AR); box(rx0, rx1, u.topo, ky1, M.AR); box(lx1 + 1, rx0 - 1, ky0, ky1, M.AR);
  box(lx0, lx1, u.nivel, ky1, M.AGUA); box(lx1 + 1, u.tampao[0] - 1, ky0, ky1, M.AGUA);
  box(u.tampao[0], u.tampao[1], ky0, ky1, M.ARGILA);

  // 4. Tanque de bolhas.
  const t = BANCADAS.bolhas;
  box(t.x0 - 3, t.x1 + 3, t.y0, t.y1 + 3, M.PEDRA);
  box(t.x0, t.x1, t.y0, t.agua - 1, M.AR);
  box(t.x0, t.x1, t.agua, t.membrana - 1, M.AGUA);
  box(t.x0, t.x1, t.membrana, t.membrana + 1, M.ARGILA);
  box(t.x0, t.x1, t.membrana + 2, t.y1, M.GAS);

  // 5. Câmara de tiro.
  const c = BANCADAS.camara;
  box(c.x0 - 3, c.x1 + 3, c.y0 - 3, c.y1 + 3, M.PEDRA);
  box(c.x0, c.x1, c.y0, c.y1, M.AR);
  const [mx0, mx1, mh] = c.monte, mid = (mx0 + mx1) >> 1;
  for (let x = mx0; x <= mx1; x++) for (let y = c.y1 - Math.max(0, mh - Math.abs(x - mid) * 2 * mh / (mx1 - mx0)) | 0; y <= c.y1; y++) {
    set(x, y, M.AREIA); anchor[y * W + x] = 0;       // solta: cai e escorrega
  }
  box(c.pilar[0], c.pilar[1], c.pilar[2], c.y1, M.PEDRA);
  box(c.bloco[0], c.bloco[1], c.bloco[2], c.y1, M.AGREGADO);
  box(c.raiz[0], c.raiz[1], c.raiz[2], c.raiz[3], M.RAIZ);
  return scene;
}
