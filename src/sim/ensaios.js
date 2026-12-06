import { M, P, CAP, SOL } from './params.js';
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
// 5. Câmara de tiro (M3), para o lançador.
// Reações (M4), cada uma com a causa separada do efeito, para conferir que só acontece por ela:
// 6. Desagregação: dois reservatórios sobre dois torrões secos (o da esquerda sem EPS, o da
//    direita com EPS). Cavar o tampão: a água cai e o torrão sem EPS estoura.
// 7. Ácido: copo com um veio de calcário e copo com um bloco de óxido de ferro. Lançar ácido
//    dentro de cada um.
// 8. Superfosfato: grânulo seco sob um reservatório com tampão. Cavar o tampão.
// 9. Gás sob pressão: dois bolsões fechados em argila (pequeno = jato; grande = explosão) sob uma
//    câmara de ar. Cavar o teto de argila até abrir um deles.
// 10. Selamento: dois canteiros a céu aberto, um descoberto e um com palhada. Ligar a chuva.

export const BANCADAS = Object.freeze({
  bioporo: { x0: 299, x1: 316, y1: 322, poca: [280, 336, 66, 91] },
  bolsao: { coluna: [166, 189, 196, 325], nivel: 206, bolsao: [215, 262, 301, 325], lente: [212, 265, 298, 300], camara: [212, 265, 240, 297] },
  u: { esquerdo: [440, 451], direito: [520, 531], topo: 200, canal: [312, 322], nivel: 214, tampao: [482, 489] },
  bolhas: { x0: 345, x1: 384, y0: 240, y1: 322, agua: 250, membrana: 311 },
  // 5. Câmara de tiro (M3): caixa de pedra com ar dentro, para o lançador. Dentro: um monte de
  // areia solta, um pilar de pedra, um bloco de agregado e um pedaço de raiz.
  camara: { x0: 448, x1: 575, y0: 101, y1: 187, monte: [452, 492, 14], pilar: [500, 505, 150], bloco: [520, 545, 165], raiz: [552, 574, 174, 177] },
  desagregacao: { y0: 101, agua: 114, tampao: 116, y1: 160, celulas: [[64, 108, 0], [113, 156, 200]] },
  acido: { y0: 171, y1: 224, calcario: [64, 108, 215], oxido: [113, 156, 120, 150, 211] },
  fosfato: { x0: 64, x1: 107, y0: 245, agua: 256, tampao: 258, y1: 294, granulo: [82, 88, 288] },
  gas: { x0: 114, x1: 156, camara: [245, 268], teto: [269, 273], y1: 327, pequeno: [118, 126, 276, 284], grande: [131, 154, 278, 300] },
  selamento: { x0: 345, x1: 464, meio: 404, solo: [38, 49], palha: [35, 37], borda: 32 },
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
    else if (m === M.CALCARIO || m === M.OXIDO || m === M.SUPERFOSFATO) { const pal = palette[m], k = 3 * (h % (pal.length / 3)); c = [pal[k], pal[k + 1], pal[k + 2]]; }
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

  // Reações (M4).
  const { eps, sol } = scene;
  const at = (x, y) => y * W + x;
  const dry = (x0, x1, y0, y1, value) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) wat[at(x, y)] = value; };
  // 6. Desagregação.
  const d = BANCADAS.desagregacao;
  box(61, 159, d.y0 - 3, d.y1 + 3, M.PEDRA);
  for (const [x0, x1, glue] of d.celulas) {
    box(x0, x1, d.y0, d.y1, M.AR);
    box(x0, x1, d.y0, d.agua, M.AGUA);
    box(x0, x1, d.agua + 1, d.tampao, M.ARGILA);
    // Torrão: elipse de agregado seco no chão da câmara; com EPS, o da direita.
    const cx = (x0 + x1) >> 1, cy = d.y1 - 9;
    for (let y = cy - 9; y <= d.y1; y++) for (let x = x0 + 4; x <= x1 - 4; x++) {
      if (((x - cx) / 16) ** 2 + ((y - cy) / 10) ** 2 > 1 && y < d.y1 - 2) continue;
      set(x, y, M.AGREGADO); wat[at(x, y)] = 0; eps[at(x, y)] = glue;
    }
  }
  // 7. Ácido: dois copos abertos por dentro (lançar de dentro deles).
  const ac = BANCADAS.acido, [ca0, ca1, caTop] = ac.calcario, [ox0, ox1, ob0, ob1, obTop] = ac.oxido;
  box(61, 159, ac.y0 - 3, ac.y1 + 3, M.PEDRA);
  box(ca0, ca1, ac.y0, ac.y1, M.AR); box(ox0, ox1, ac.y0, ac.y1, M.AR);
  for (let x = ca0; x <= ca1; x++) box(x, x, caTop + ((hash(3, x >> 2, 0, 72) % 4) | 0), ac.y1, M.CALCARIO);
  box(ob0, ob1, obTop, ac.y1, M.OXIDO);
  for (let y = obTop; y <= ac.y1; y++) for (let x = ob0; x <= ob1; x++) sol[at(x, y)] = P.FE_STOCK;
  // 8. Superfosfato.
  const f = BANCADAS.fosfato, [g0, g1, gTop] = f.granulo;
  box(f.x0 - 3, f.x1 + 3, f.y0 - 3, f.y1 + 3, M.PEDRA);
  box(f.x0, f.x1, f.y0, f.y1, M.AR);
  box(f.x0, f.x1, f.y0, f.agua, M.AGUA);
  box(f.x0, f.x1, f.agua + 1, f.tampao, M.ARGILA);
  box(g0, g1, gTop, f.y1, M.SUPERFOSFATO);
  for (let y = gTop; y <= f.y1; y++) for (let x = g0; x <= g1; x++) sol[at(x, y)] = P.P_STOCK;
  // 9. Gás sob pressão.
  const gz = BANCADAS.gas;
  box(gz.x0 - 3, gz.x1 + 3, gz.camara[0] - 3, gz.y1 + 3, M.PEDRA);
  box(gz.x0, gz.x1, gz.camara[0], gz.camara[1], M.AR);
  box(gz.x0, gz.x1, gz.teto[0], gz.y1, M.ARGILA);
  for (const [x0, x1, y0, y1] of [gz.pequeno, gz.grande]) {
    box(x0, x1, y0, y1, M.GAS);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) sol[at(x, y)] = P.GAS_PRESSURE;
  }
  // 10. Selamento: canteiros de agregado úmido (não seco: aqui a causa é o impacto da gota).
  const s = BANCADAS.selamento, [s0, s1] = s.solo, [p0, p1] = s.palha;
  box(s.x0 - 5, s.x1 + 5, 0, s.borda - 1, M.AR);
  box(s.x0 - 3, s.x1 + 3, s.borda, s1 + 3, M.PEDRA);
  box(s.meio - 1, s.meio + 1, s.borda, s1, M.PEDRA);
  box(s.x0, s.meio - 2, s.borda, s0 - 1, M.AR); box(s.meio + 2, s.x1, s.borda, p0 - 1, M.AR);
  box(s.x0, s.meio - 2, s0, s1, M.AR); box(s.meio + 2, s.x1, s0, s1, M.AR);
  box(s.x0, s.meio - 2, s0, s1, M.AGREGADO); box(s.meio + 2, s.x1, s0, s1, M.AGREGADO);
  dry(s.x0, s.x1, s0, s1, (CAP[M.AGREGADO] * 90) >> 8);
  box(s.meio + 2, s.x1, p0, p1, M.ORGANICA);
  for (let y = p0; y <= p1; y++) for (let x = s.meio + 2; x <= s.x1; x++) {
    const h = hash(9, x, y, 73) % 3, i = at(x, y);
    wat[i] = (CAP[M.ORGANICA] * 90) >> 8;          // mesma umidade relativa do solo: nada escorre em repouso
    [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]] = [[206, 176, 112], [188, 158, 98], [220, 192, 128]][h];
  }
  return scene;
}
