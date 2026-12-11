import { PECAS, CORES } from './pecas.js';

// Lote 24 (aprovado pelo Marco em 11/12/2026): o gerador de indivíduos da vegetação. Cópia de
// deep-roots-arte/A2/oficiais/lote24-vegetacao/scripts/plantas.js, como módulo ES (a mesma conta: a
// mesma semente dá a mesma planta que na página aprovada).
// Uma planta é um conjunto de hastes (correntes de nós, 1 célula de largura) e carimbos (peças).
// Coordenadas locais: base em (0, 0), "para cima" = -y. Cada haste guarda a forma de repouso; a dobra
// (render/plantas.js) usa os mesmos nós como corrente de Verlet. 1 px = 1 célula.
export const SEG = 2; // distância entre nós (células)

export function rng(s) { s = s >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// Uma haste: começa em (x, y) com ângulo a (0 = para cima, + = para a direita), comprimento L,
// curvatura por nó k (graus) e ondulação opcional.
function haste(P, x, y, a, L, k, cor, pai = -1, pi = 0, onda = null) {
  const n = Math.max(1, Math.round(L / SEG)), nos = [{ x, y }];
  let ang = a;
  for (let i = 1; i <= n; i++) {
    ang += k;
    let aa = ang;
    if (onda) aa += onda.amp * Math.sin(i * onda.freq + onda.fase);
    const r = aa * Math.PI / 180;
    x += Math.sin(r) * SEG; y -= Math.cos(r) * SEG;
    nos.push({ x, y });
  }
  P.hastes.push({ nos, cor, pai, pi });
  return P.hastes.length - 1;
}
const ponta = (P, h, peca, extra = {}) => P.carimbos.push({ h, i: -1, peca, ...extra });

export const G = {};

// Arvorezinha de líquen (Cladonia): podécio que se divide em dois, duas ou três vezes; nas pontas,
// apotécios vermelhos, taças, ou os dois.
G.liquen = (s) => {
  const r = rng(s), alvo = 15 + Math.floor(r() * 31), lean = (r() < .4 ? 0 : (r() < .5 ? -1 : 1) * (10 + r() * 25));
  const tipo = r(), cor = r() < .6 ? CORES.cla1[1] : CORES.cla2[1];
  const P = { tipo: 'liquen', hastes: [], carimbos: [] };
  const ramo = (x, y, a, L, prof, pai, pi) => {
    a = Math.max(-45, Math.min(45, a));
    const h = haste(P, x, y, a, L, (r() - .5) * 4, cor, pai, pi);
    const nos = P.hastes[h].nos, t = nos[nos.length - 1];
    if (prof > 0 && L > 3) {
      const abre = 18 + r() * 22, f = .55 + r() * .25;
      ramo(t.x, t.y, a - abre + (r() - .5) * 10, L * f, prof - 1, h, nos.length - 1);
      ramo(t.x, t.y, a + abre + (r() - .5) * 10, L * f * (.8 + r() * .3), prof - 1 - (r() < .3 ? 1 : 0), h, nos.length - 1);
    } else {
      const pc = tipo < .45 ? 'liquen-ponta-' + 'abc'[Math.floor(r() * 3)]
        : tipo < .7 ? 'liquen-taca-' + 'abc'[Math.floor(r() * 3)]
          : (r() < .5 ? 'liquen-ponta-' : 'liquen-taca-') + 'abc'[Math.floor(r() * 3)];
      ponta(P, h, pc);
    }
  };
  const prof = alvo < 22 ? 1 : alvo < 34 ? 2 : 3;
  const tronco = alvo * (prof === 1 ? .55 : prof === 2 ? .42 : .34);
  ramo(0, 0, lean, tronco, prof, -1, 0);
  return P;
};

// Fungo de conídios (Aspergillus): 1 a 4 conidióforos retos ou levemente curvos, cada um com a cabeça.
G.conidios = (s) => {
  const r = rng(s), alvo = 10 + Math.floor(r() * 11), n = 1 + Math.floor(r() * 4);
  const P = { tipo: 'conidios', hastes: [], carimbos: [] };
  for (let j = 0; j < n; j++) {
    const pc = 'fungo-conidios-' + (alvo >= 15 && r() < .5 ? 'b' : r() < .6 ? 'a' : 'c');
    const L = Math.max(4, alvo - PECAS[pc].enc[1] - 1 - (j % 2) * (3 + r() * 3)), a = (j - (n - 1) / 2) * (14 + r() * 10) + (r() - .5) * 6;
    const x0 = Math.round((j - (n - 1) / 2) * 3);
    const h = haste(P, x0, 0, a, L, (r() - .5) * 3, PECAS[pc].haste);
    ponta(P, h, pc);
  }
  return P;
};

// Tufo de esporângios (mixomiceto): 2 a 5 pés finos e curtos, abrindo em leque, uma bolinha em cada.
G.esporangios = (s) => {
  const r = rng(s), alvo = 6 + Math.floor(r() * 7), n = 2 + Math.floor(r() * (alvo < 9 ? 2 : 4)), cor = 'abc'[Math.floor(r() * 3)];
  const P = { tipo: 'esporangios', hastes: [], carimbos: [] };
  for (let j = 0; j < n; j++) {
    const pc = 'fungo-esporangio-' + cor;
    const L = Math.max(3, alvo - PECAS[pc].enc[1] - 1 - (j % 2) * 2), off = j - (n - 1) / 2;
    const h = haste(P, Math.round(off * 4), 0, off * (10 + r() * 6), L, 0, PECAS[pc].haste);
    ponta(P, h, pc);
  }
  return P;
};

// Tufo de chapéus (Pilobolus): 1 a 3 pés curtos de vidro, cada um com a vesícula e o chapéu preto.
G.chapeu = (s) => {
  const r = rng(s), n = 1 + Math.floor(r() * 3), alvo = 7 + Math.floor(r() * 5), amarelo = r() < .4;
  const P = { tipo: 'chapeu', hastes: [], carimbos: [] };
  for (let j = 0; j < n; j++) {
    const pc = amarelo ? 'fungo-chapeu-b' : (r() < .6 ? 'fungo-chapeu-a' : 'fungo-chapeu-c');
    const off = j - (n - 1) / 2, L = Math.max(2, alvo - PECAS[pc].enc[1] - 1 - (j % 2) * 2);
    const h = haste(P, Math.round(off * 5), 0, off * 14, L, 0, PECAS[pc].haste);
    ponta(P, h, pc);
  }
  return P;
};

// Vegetação rasteira (sem haste): 2 a 4 peças do mesmo tipo lado a lado, encostadas no chão.
export const RASTEIRAS = ['musgo', 'fusarium', 'serratia', 'xanthoria', 'micelio'];
G.rasteira = (s, qual) => {
  const r = rng(s), tipo = qual || RASTEIRAS[Math.floor(r() * RASTEIRAS.length)], n = 2 + Math.floor(r() * 3);
  const P = { tipo: 'rasteira', sub: tipo, hastes: [], carimbos: [] };
  let x = 0;
  const pcs = [];
  for (let j = 0; j < n; j++) pcs.push('rasteira-' + tipo + '-' + 'acacb'[Math.floor(r() * 5)]); // mais das grandes
  // do meio para fora, sem sobrepor demais (passo = metade das larguras menos 1)
  for (let j = 0; j < n; j++) {
    const pc = PECAS[pcs[j]];
    if (j > 0) x += Math.ceil((PECAS[pcs[j - 1]].w + pc.w) / 2) - 1 - Math.floor(r() * 2);
    P.hastes.push({ nos: [{ x, y: 0 }], cor: null, pai: -1, pi: 0 });
    P.carimbos.push({ h: P.hastes.length - 1, i: -1, peca: pcs[j], espelho: r() < .5 });
  }
  const meio = Math.round(x / 2);
  for (const h of P.hastes) h.nos[0].x -= meio;
  return P;
};
G.rasteira_musgo = s => G.rasteira(s, 'musgo'); G.rasteira_fusarium = s => G.rasteira(s, 'fusarium');
G.rasteira_serratia = s => G.rasteira(s, 'serratia'); G.rasteira_xanthoria = s => G.rasteira(s, 'xanthoria');
G.rasteira_micelio = s => G.rasteira(s, 'micelio');

// Uma peça rasteira só (o que cresce na partida: micélio e Fusarium põem uma peça nova na borda).
export function pecaRasteira(tipo, s) {
  const r = rng(s);
  return { tipo: 'rasteira', sub: tipo, hastes: [{ nos: [{ x: 0, y: 0 }], cor: null, pai: -1, pi: 0 }],
    carimbos: [{ h: 0, i: -1, peca: 'rasteira-' + tipo + '-' + 'acacb'[Math.floor(r() * 5)], espelho: r() < .5 }] };
}

// Musgo: 2 a 3 caulídios curtos com o tufo de folhas, e 1 a 2 setas finas com a cápsula.
G.musgo = (s) => {
  const r = rng(s), alvo = 6 + Math.floor(r() * 5), nc = 2 + Math.floor(r() * 2), ns = 1 + Math.floor(r() * 2);
  const P = { tipo: 'musgo', hastes: [], carimbos: [] }, mus = r() < .6 ? 'mus1' : 'mus2';
  for (let j = 0; j < nc; j++) {
    const pc = 'musgo-tufo-' + (alvo < 9 || r() < .6 ? 'b' : 'a');
    const off = j - (nc - 1) / 2, L = 1;
    const h = haste(P, Math.round(off * 6), 0, off * 6, L, 0, CORES[mus][1]);
    ponta(P, h, pc);
  }
  for (let j = 0; j < ns; j++) {
    const pc = 'musgo-capsula-' + 'abc'[Math.floor(r() * 3)];
    const L = Math.max(4, alvo - PECAS[pc].enc[1]), lado = ns === 1 ? (r() < .5 ? -1 : 1) : (j ? 1 : -1);
    const x0 = ns === 1 ? (nc === 2 ? 0 : 3 * lado) : (nc === 2 ? (j ? 6 : -6) : (j ? 3 : -3));
    const h = haste(P, x0, 0, lado * (4 + r() * 8), L, 0, CORES.cap[1]);
    ponta(P, h, pc);
  }
  return P;
};

// Plântula: haste verde que se curva de leve, folhas soltas alternadas e o par de folhas no ápice.
G.plantula = (s) => {
  const r = rng(s), alvo = 8 + Math.floor(r() * 9);
  const P = { tipo: 'plantula', hastes: [], carimbos: [] };
  const pc = 'plantula-par-' + (alvo < 11 ? 'b' : r() < .5 ? 'a' : 'c');
  const L = Math.max(4, alvo - PECAS[pc].enc[1] - 1), lado0 = r() < .5 ? -1 : 1;
  const h = haste(P, 0, 0, lado0 * r() * 12, L, -lado0 * (1 + r() * 3), CORES.pla[1]);
  ponta(P, h, pc);
  const nos = P.hastes[h].nos, nf = L < 7 ? 0 : L < 11 ? 1 : 2;
  for (let f = 0; f < nf; f++) {
    const i = Math.max(1, Math.round(nos.length * (.35 + f * .25))), lado = (f % 2 ? -1 : 1) * lado0;
    P.carimbos.push({ h, i, peca: 'plantula-folha-' + 'abc'[Math.floor(r() * 3)], lado });
  }
  return P;
};

// Alga em fios (filamentos verdes, sem peça): 2 a 5 fios ondulados a partir do mesmo ponto.
G.alga = (s) => {
  const r = rng(s), alvo = 10 + Math.floor(r() * 21), n = 2 + Math.floor(r() * 4);
  const P = { tipo: 'alga', hastes: [], carimbos: [] };
  for (let j = 0; j < n; j++) {
    const L = alvo * (.6 + r() * .4), off = j - (n - 1) / 2;
    const cor = r() < .3 ? CORES.alg[2] : CORES.alg[1];
    haste(P, Math.round(off), 0, off * 14 + (r() - .5) * 10, L, (r() - .5) * 3, cor, -1, 0,
      { amp: 10 + r() * 12, freq: .45 + r() * .4, fase: r() * 6.3 });
  }
  return P;
};

// ---------- rasterização ----------
export const gira = (dx, dy, q) => q === 0 ? [dx, dy] : q === 1 ? [-dy, dx] : q === 2 ? [-dx, -dy] : [dy, -dx];

// Desenha a planta numa função put(x, y, cor, carimbo, haste, k). ox, oy = base no mundo; giro =
// orientação do apoio (0 chão, 1 parede à esquerda: cresce para a direita, 2 teto, 3 parede à
// direita). As peças ficam na orientação do apoio; não giram com a ponta.
// solido(x, y): opcional. Com ele, a rasteira assenta coluna a coluna na superfície (sobe ou desce até
// 3 células para encostar); a coluna sem chão perto não é desenhada (nada fica flutuando na quina).
// nosVivos: as posições atuais dos nós ([x, y] já no mundo), por haste (a dobra); sem isso, o repouso.
// put recebe, além da cor, o carimbo (ou null na haste), a haste e o segmento (na haste) ou o pixel
// (no carimbo): a dobra casa o pixel dobrado com o de repouso por essa chave.
export function rasterizar(P, put, ox = 0, oy = 0, giro = 0, nosVivos = null, solido = null) {
  const T = (x, y) => { const [a, b] = gira(x, y, giro); return [ox + a, oy + b]; };
  const hastes = P.hastes.map((h, k) => (nosVivos ? nosVivos[k] : h.nos.map(p => T(p.x, p.y))));
  P.hastes.forEach((h, k) => {
    const ns = hastes[k];
    if (!h.cor) return; // rasteira: sem haste
    for (let i = 1; i < ns.length; i++) linha(ns[i - 1], ns[i], h.cor, put, k, i);
    if (ns.length === 1) put(Math.round(ns[0][0]), Math.round(ns[0][1]), h.cor, null, k, 0);
  });
  P.carimbos.forEach((c, ci) => {
    const ns = hastes[c.h], i = c.i < 0 ? ns.length - 1 : c.i;
    const q = giro;
    const rn = P.hastes[c.h].nos, ri = c.i < 0 ? rn.length - 1 : c.i, lx = rn[ri].x - rn[Math.max(0, ri - 2)].x; // pela forma de repouso
    const espelha = c.espelho !== undefined ? c.espelho : c.i < 0 ? lx < -0.3 : c.lado < 0;
    const pc = PECAS[c.peca], X = Math.round(ns[i][0]), Y = Math.round(ns[i][1]);
    const assenta = solido && c.peca.startsWith('rasteira');
    const [nx, ny] = gira(0, 1, q), desloc = {};
    pc.px.forEach(([dx, dy, cor], pi) => {
      const ex = espelha ? -dx : dx, [a, b] = gira(ex, dy, q);
      let k = 0;
      if (assenta) {
        if (!(ex in desloc)) {
          const [ta, tb] = gira(ex, 0, q), bx = X + ta, by = Y + tb;
          desloc[ex] = null;
          for (const kk of [0, 1, -1, 2, -2, 3, -3])
            if (!solido(bx + nx * kk, by + ny * kk) && solido(bx + nx * (kk + 1), by + ny * (kk + 1))) { desloc[ex] = kk; break; }
        }
        if (desloc[ex] === null) return;
        k = desloc[ex];
      }
      put(X + a + nx * k, Y + b + ny * k, cor, c, ci, pi);
    });
  });
}
function linha(a, b, cor, put, h, s) {
  let x0 = Math.round(a[0]), y0 = Math.round(a[1]); const x1 = Math.round(b[0]), y1 = Math.round(b[1]);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) { put(x0, y0, cor, null, h, s); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}

// Assenta cada pé (haste-raiz) na superfície embaixo dele: as plantas de vários pés (conídios,
// esporângios, musgo, chapéu) têm pés afastados da base, que podem cair além de uma quina ou numa
// ladeira. O pé sobe ou desce até 4 células ao longo da normal do apoio, e as ramificações vão junto.
// Devolve uma cópia; sem superfície perto, o pé fica onde estava.
export function assentar(P, ox, oy, giro, solido) {
  const Q = JSON.parse(JSON.stringify(P)), [nx, ny] = gira(0, 1, giro), dk = [];
  Q.hastes.forEach((h, k) => {
    if (h.pai >= 0) { dk[k] = dk[h.pai]; } else {
      const [a, b] = gira(Math.round(h.nos[0].x), Math.round(h.nos[0].y), giro), bx = ox + a, by = oy + b;
      dk[k] = 0;
      for (const kk of [0, 1, -1, 2, -2, 3, -3, 4, -4])
        if (!solido(bx + nx * kk, by + ny * kk) && solido(bx + nx * (kk + 1), by + ny * (kk + 1))) { dk[k] = kk; break; }
    }
    for (const p of h.nos) p.y += dk[k];
  });
  return Q;
}

// Caixa e altura (para conferir os tamanhos pedidos).
export function caixa(P) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  rasterizar(P, (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export { PECAS, CORES };
