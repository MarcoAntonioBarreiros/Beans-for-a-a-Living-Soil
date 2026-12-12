import { M, LAGO_VIVO } from '../sim/params.js';
import { DRAW } from '../sim/snapshot.js';
import { VERMELHO } from '../sim/sangue.js';

// O sangue (Lago vivo, Parte 3) na camada da vista, depois do retrato e antes dos bichos. Só desenho.
// - Marca no sólido: a cor da célula puxada para o sangue seco (SECA_COR da cor), com alfa até
//   MARCA_ALFA, sumindo com a idade (MARCA tiques). Fica a textura do grão.
// - Líquido e gotas: célula de partícula (DRAW.PART) com a cor do sangue; o do caçador brilha fraco
//   (BRILHO); a face de cima da poça é mais clara; perto do fim (VIDA) escurece para o seco.
// - Nuvem na água: o código NUVEM_V ou NUVEM_A no canal G da camada extra (o tipo de soluto do
//   desenho; o sangue não é soluto na simulação) e a força no B; a pintura (shaders/pintura.js) mistura
//   com a cor da água. Não pinta por cima de outro soluto (o ácido ganha).
export const NUVEM_V = 20, NUVEM_A = 21;
const K = LAGO_VIVO.SANGUE;
const cor = k => k === VERMELHO ? K.COR_CACADOR : K.COR_ACARO;
const mancha = k => k === VERMELHO ? K.MANCHA_CACADOR : K.MANCHA_ACARO;
const aberto = m => m === M.AR || m === M.GAS;

export function pintarSangue(view, w, s, tick) {
  if (!s) return;
  const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height;
  const x0 = view.x, y0 = view.y, W = w.width;
  const em = (x, y) => { const vx = x - x0, vy = y - y0; return vx < 0 || vy < 0 || vx >= VW || vy >= VH ? -1 : (vy * VW + vx) * 4; };
  for (const [i, m] of s.marcas) {
    const p = em(i % W, w.top + ((i / W) | 0));
    if (p < 0 || data[p] >= 200 || aberto(data[p]) || data[p] === M.AGUA) continue;
    const idade = (tick - m.t) / K.MARCA;
    if (idade >= 1) continue;
    // Molhada (até MOLHADA tiques), a marca é o vermelho vivo do líquido; depois seca para o cereja.
    const a = m.v / 255 * (1 - idade * idade) * K.MARCA_ALFA, c1 = cor(m.k), c2 = mancha(m.k);
    const u = Math.min(1, (tick - m.t) / K.MOLHADA);
    if (m.f) {
      // Filete: pixel de sangue por cima da pedra (o vermelho vivo do líquido, a ponta mais escura) que,
      // secando, vira a mancha cereja misturada à cor da pedra.
      const f = m.v / 255;
      for (let q = 0; q < 3; q++) {
        const seca = tints[p + q] * (1 - a) + c2[q] * a;
        tints[p + q] = Math.round(c1[q] * (0.7 + 0.3 * f) * (1 - u) + seca * u);
      }
      data[p] = DRAW.PART;
      continue;
    }
    for (let q = 0; q < 3; q++) tints[p + q] = Math.round(tints[p + q] * (1 - a) + (c1[q] * (1 - u) + c2[q] * u) * a);
  }
  const celula = (p, c, f, topo, brilho) => {
    data[p] = DRAW.PART;
    // Sem clarear o topo: o vermelho fica puro (clarear puxava para o rosa).
    const k = 1 - (1 - K.SECA_COR) * f;
    tints[p] = Math.min(255, Math.round(c[0] * k)); tints[p + 1] = Math.min(255, Math.round(c[1] * k)); tints[p + 2] = Math.min(255, Math.round(c[2] * k));
    if (extra) extra[p] = Math.max(extra[p], Math.round(brilho * 255));
  };
  for (const [i, l] of s.liq) {
    const x = i % W, y = w.top + ((i / W) | 0), p = em(x, y);
    if (p < 0 || !aberto(data[p])) continue;
    // Escurece no último terço da vida (seca).
    const f = Math.max(0, ((tick - l.b) / K.VIDA - 0.66) / 0.34);
    const topo = !s.liq.has(i - W);
    // O líquido parado não brilha (o brilho espalhava um halo e borrava a borda); só a gota no ar e a
    // nuvem brilham fraco.
    celula(p, cor(l.k), f, topo, 0);
  }
  // A gota no ar com o rastro do último tique (o espirro se lê como riscos, não como pontinhos).
  for (const d of s.gotas) {
    const x1 = d.x >> 8, y1 = d.y >> 8, x0 = (d.px ?? d.x) >> 8, y0_ = (d.py ?? d.y) >> 8;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0_));
    for (let k = 0; k <= n; k++) {
      const p = em(n ? Math.round(x0 + (x1 - x0) * k / n) : x1, n ? Math.round(y0_ + (y1 - y0_) * k / n) : y1);
      if (p < 0 || !aberto(data[p])) continue;
      celula(p, cor(d.k), k < n ? 0.4 : 0, true, d.k === VERMELHO && k === n ? K.BRILHO : 0);
    }
  }
  if (!extra) return;
  for (const n of s.nuvens) {
    const f = 1 - n.t / K.NUVEM, forca = n.q * f;
    if (forca < 1) continue;
    const r = 1 + Math.floor(n.t * K.NUVEM_R / K.NUVEM), cx = n.x >> 8, cy = n.y >> 8, cod = n.k === VERMELHO ? NUVEM_V : NUVEM_A;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      const p = em(cx + dx, cy + dy);
      if (p < 0 || data[p] !== M.AGUA) continue;
      if (extra[p + 1] && extra[p + 1] !== NUVEM_V && extra[p + 1] !== NUVEM_A) continue;
      extra[p + 1] = cod;
      extra[p + 2] = Math.min(255, extra[p + 2] + Math.round(forca * (1 - Math.sqrt(d2) / (r + 1)) / (1 + r * 0.35)));
    }
  }
}
