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
// curvatura por nó k (graus) e ondulação opcional. exato (Lote 25): o comprimento sai exato; o último
// segmento fica mais curto que SEG se precisar.
function haste(P, x, y, a, L, k, cor, pai = -1, pi = 0, onda = null, exato = false) {
  const n = exato ? Math.max(1, Math.ceil(L / SEG)) : Math.max(1, Math.round(L / SEG)), nos = [{ x, y }];
  let ang = a;
  for (let i = 1; i <= n; i++) {
    ang += k;
    let aa = ang;
    if (onda) aa += onda.amp * Math.sin(i * onda.freq + onda.fase);
    const r = aa * Math.PI / 180, seg = exato && i === n ? L - (n - 1) * SEG : SEG;
    x += Math.sin(r) * seg; y -= Math.cos(r) * seg;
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

// Lote 25 (aprovado pelo Marco em 11/12/2026; lote25-trichoderma/scripts/plantas.js, a mesma conta) —
// Trichoderma: conidióforo em pirâmide ("pinheirinho de bolinhas"). Eixo fino, reto ou um pouco
// inclinado; 2 a 4 andares de ramos laterais em pares (um para cada lado, no mesmo nó), mais curtos e
// mais erguidos para cima; um cacho de esporos verdes na ponta de cada ramo e no topo.
const mexe = s => (Math.imul(s >>> 0, 2654435761) ^ 0x5bd1e995) >>> 0; // espalha sementes vizinhas
G.trichoderma = (s, alvoFixo) => {
  const r = rng(mexe(s)), alvo = alvoFixo || 8 + Math.floor(r() * 11);
  const lean = r() < .45 ? 0 : (r() < .5 ? -1 : 1) * (4 + r() * 9), curva = (r() - .5) * 2;
  const P = { tipo: 'trichoderma', hastes: [], carimbos: [] }, cor = CORES.tri_eixo[1];
  // topo pequeno e base larga: o cacho do topo é o menor ou o médio; os maiores ficam embaixo
  const topo = 'tricho-cacho-' + (alvo >= 15 ? 'b' : 'a');
  const L = Math.max(4, alvo - PECAS[topo].enc[1] - 1);
  const h = haste(P, 0, 0, lean, L, curva, cor, -1, 0, null, true);
  ponta(P, h, topo);
  const nos = P.hastes[h].nos, ult = nos.length - 1;            // nós do eixo: 0 (base) .. ult (topo)
  // andares: entre o nó 1 e o penúltimo, 2 a 4, com 2 nós (4 células) entre eles quando couber
  const cabem = Math.max(1, ult - 1), quer = Math.min(cabem, 2 + Math.floor(r() * 3));
  const passo = Math.max(1, Math.min(2, Math.floor((cabem - 1) / Math.max(1, quer - 1))));
  const uniq = [];
  for (let i = 1; i <= ult - 1 && uniq.length < quer; i += passo) uniq.push(i);
  uniq.forEach((i, k) => {
    const t = uniq.length === 1 ? 0 : k / (uniq.length - 1);          // 0 = andar de baixo, 1 = de cima
    const Lr = Math.max(2, Math.round((1.5 + alvo * .3) * (1 - .55 * t) + (r() - .5)));
    const abre = 64 - 24 * t + (r() - .5) * 8;                       // em graus, a partir do eixo
    const pc = 'tricho-cacho-' + (t === 0 && alvo >= 16 ? 'c' : t < .5 && alvo >= 11 ? 'b' : 'a');
    for (const lado of [-1, 1]) {
      // o cacho do ramo não passa do cacho do topo (pirâmide): se a ponta subir demais, o ramo abre
      // mais e encurta
      let ab = abre, LL = Lr, hr;
      for (let t2 = 0; t2 < 8; t2++) {
        hr = haste(P, nos[i].x, nos[i].y, lean + lado * ab, LL, -lado * r() * 2, cor, h, i);
        const pt = P.hastes[hr].nos.at(-1);
        if (pt.y - PECAS[pc].enc[1] >= nos[ult].y - PECAS[topo].enc[1] + 1) break;
        P.hastes.pop(); ab = Math.min(90, ab + 8); if (t2 % 2) LL = Math.max(2, LL - 1);
        if (t2 === 7) hr = haste(P, nos[i].x, nos[i].y, lean + lado * 90, 2, 0, cor, h, i);
      }
      ponta(P, hr, pc);
    }
  });
  return P;
};

// Moita de Trichoderma (a colônia-mãe): 10 a 12 conidióforos juntos, os do meio mais altos, pés a cada
// 4 a 5 células (os cachos encostam, mas cada pinheirinho ainda se lê).
G.moita_trichoderma = (s) => {
  const r = rng(mexe(s + 77)), n = 10 + Math.floor(r() * 3);
  const P = { tipo: 'moita_trichoderma', hastes: [], carimbos: [] };
  let x = 0; const xs = [];
  for (let j = 0; j < n; j++) { xs.push(x); x += 4 + Math.floor(r() * 2); }
  const meio = (xs[0] + xs[n - 1]) / 2, larg = (xs[n - 1] - xs[0]) / 2 || 1;
  // altos e baixos alternados (um baixo na frente de dois altos), mais altos no meio
  for (let j = 0; j < n; j++) {
    const u = Math.abs(xs[j] - meio) / larg;                         // 0 no meio, 1 na borda
    const alvo = Math.max(8, Math.min(18, Math.round(18 - 8 * u * u - (j % 2) * (3 + r() * 3) + (r() - .5) * 2)));
    const Q = G.trichoderma(Math.floor(r() * 1e9), alvo), base = P.hastes.length, dx = Math.round(xs[j] - meio);
    for (const hh of Q.hastes) P.hastes.push({ ...hh, nos: hh.nos.map(p => ({ x: p.x + dx, y: p.y })), pai: hh.pai < 0 ? -1 : hh.pai + base });
    for (const c of Q.carimbos) P.carimbos.push({ ...c, h: c.h + base });
  }
  return P;
};

// ---------- Lote 29: as árvores (o estrato alto do jardim) ----------
// Porte: broto (13–17, para a moita), jovem (24–28), adulta (32–37), velha (40–45) células de altura.
// Inclinação de 5 a 15 graus para um lado sorteado, nunca reta nem simétrica; o tronco afina.
const PORTE = { broto: [13, 17], jovem: [24, 28], adulta: [32, 37], velha: [40, 45] };
const alvoDe = (r, porte) => { const [a, b] = PORTE[porte] || PORTE.adulta; return a + Math.floor(r() * (b - a + 1)); };
const grossa_ = (P, h, w, tex, c1, c2, c3, extra = {}) => Object.assign(P.hastes[h], { w, tex, cor2: c2, cor3: c3 }, extra);

// Sinêmio v2 (coremium de Penicillium), na linha do Phycomyces: um feixe fino de largura constante
// (2 ou 3 fios paralelos de 1 célula: claro, médio, escuro), curvo e inclinado, que no topo se abre em
// leque: fios de 1 célula que vão abrindo para fora (nunca se cruzam: o ângulo cresce de um lado ao
// outro e cada um curva para o seu lado), cada um com uma cabecinha azul de conídios. A velha tem os
// fios de fora bifurcados.
G.sinemio = (s, porte = 'adulta') => {
  const r = rng(s), alvo = alvoDe(r, porte), lado = r() < .5 ? -1 : 1, lean = lado * (5 + r() * 9);
  const P = { tipo: 'sinemio', porte, hastes: [], carimbos: [] };
  const T = CORES.sin_tr, larg = { broto: 1, jovem: 2, adulta: 2, velha: 3 }[porte];
  const nf = { broto: 3, jovem: 4, adulta: 5, velha: 6 }[porte] + (r() < .5 ? 0 : 1);
  const ht = alvo * (.5 + r() * .05), n = Math.max(1, Math.round(ht / SEG));
  const h = haste(P, 0, 0, lean * .3, ht, lean * .7 / n, T[1], -1, 0, { amp: 2 + r() * 2, freq: .35 + r() * .2, fase: r() * 6 });
  if (larg > 1) grossa_(P, h, [larg, larg], 'fios', T[1], T[2], T[0]);
  const nos = P.hastes[h].nos, ult = nos.length - 1, topo = alvo - ht - 2;
  const abre = { broto: 46, jovem: 60, adulta: 70, velha: 80 }[porte] + r() * 8;
  // os fios saem escalonados dos últimos nós do feixe (os de fora mais embaixo), como fonte: começam quase
  // juntos e vão curvando para fora; os do meio são os mais altos
  for (let k = 0; k < nf; k++) {
    const u = k / (nf - 1) - .5 + (r() - .5) * .04;
    const pt = Math.max(1, ult - Math.round(Math.abs(u) * 2 * Math.min(3, ult - 1)));
    // assimetria: o leque pende para o lado da inclinação, e os fios desse lado são mais longos
    const a = lean * 1.1 + (u + lado * .18) * abre * .45;
    const l = (topo + (ult - pt) * SEG) * (1 - Math.abs(u) * .35) * (1 + lado * u * .45) * (.82 + r() * .18);
    const m = Math.max(1, Math.round(l / SEG));
    const hf = haste(P, nos[pt].x, nos[pt].y, a, Math.max(3, l), u * abre * 1.1 / m, T[2], h, pt);
    const pc = 'sin-cab-' + (porte !== 'broto' && Math.abs(u) < .15 ? 'c' : r() < .5 ? 'a' : 'b');
    ponta(P, hf, pc, { espelho: u < 0 });
  }
  return P;
};

// Stemonitis: tufo de pés pretos finos saindo de um hipotalo comum; em cada pé, a esporoteca
// ferrugem (o "charuto" de pluma) ocupa os dois terços de cima e dobra com ele. A velha acena (as
// pontas tombam para o lado).
G.stemonitis = (s, porte = 'adulta') => {
  const r = rng(s), alvo0 = alvoDe(r, porte), lado = r() < .5 ? -1 : 1, lean = lado * (5 + r() * 8);
  // o broto do leque com no mínimo 19 de altura: menor que isso o leque vira um tufo sem forma
  const alvo = Math.max(alvo0, 19);
  const P = { tipo: 'stemonitis', porte, hastes: [], carimbos: [] }, C = CORES.stm, PE = CORES.stm_pe;
  const n = { broto: 4, jovem: 5 + Math.floor(r() * 2), adulta: 6 + Math.floor(r() * 2), velha: 7 + Math.floor(r() * 3) }[porte];
  const acena = porte === 'velha' || (porte === 'adulta' && r() < .35), larg = porte === 'broto' ? [2, 2] : [3, 2];
  // hipotalo: rasteira brilhante na base (não dobra)
  P.hastes.push({ nos: [{ x: 0, y: 0 }], cor: null, pai: -1, pi: 0 });
  P.carimbos.push({ h: 0, i: -1, peca: n > 4 ? 'stm-hipotalo-b' : 'stm-hipotalo-a', espelho: lado < 0 });
  // Leque (pedido do Marco, 12/12/2026, com a foto): os pés saem juntos do hipotalo e abrem em raio; o do
  // meio é o mais alto e os da beirada são mais curtos e mais deitados, sempre, em todo porte.
  const abre = 38 + r() * 8, ld = (r() - .5) * 6;
  for (let j = 0; j < n; j++) {
    const u = n > 1 ? j / (n - 1) * 2 - 1 : 0, x0 = Math.round(u * (n - 1) * .35);
    const Hj = alvo * (1 - .4 * u * u) - r() * 1.5, a = ld + u * abre + (r() - .5) * 3;
    const pe = Hj * (.24 + r() * .06), hp = haste(P, x0, 0, a, pe, 0, PE[1]);
    const tp = P.hastes[hp].nos.at(-1), le = Math.max(4, Hj - pe - 3), nn = Math.max(1, Math.round(le / SEG));
    const tomba = (u * 6 + (acena ? lado * 3 : 0)) / nn; // cada um curva para o seu lado (não se cruzam)
    const he = haste(P, tp.x, tp.y, a, le, tomba, C[1], hp, P.hastes[hp].nos.length - 1);
    grossa_(P, he, larg, 'pluma', C[1], C[2], C[0], { luz: { peca: 'stm-esporoteca' } });
    ponta(P, he, 'stm-ponta-' + (porte === 'broto' || r() < .5 ? 'a' : 'b'), { espelho: lado < 0 });
  }
  return P;
};

// Phycomyces (proposta): esporangióforos altos e finos, dourados, que crescem curvados para a luz (o
// tufo inteiro inclina para o mesmo lado, mais na ponta), cada um com o esporângio: jovem amarelo,
// maduro cinza-azulado de brilho metálico, velho aberto.
G.phycomyces = (s, porte = 'adulta') => {
  const r = rng(s), alvo = alvoDe(r, porte), lado = r() < .5 ? -1 : 1;
  const P = { tipo: 'phycomyces', porte, hastes: [], carimbos: [] }, PE = CORES.phy_pe;
  const n = { broto: 1 + Math.floor(r() * 2), jovem: 2 + Math.floor(r() * 2), adulta: 3 + Math.floor(r() * 2), velha: 4 + Math.floor(r() * 2) }[porte];
  const ordem = Array.from({ length: n }, (_, j) => j).sort(() => r() - .5);
  for (let j = 0; j < n; j++) {
    const k = ordem[j], maior = k === 0, x0 = Math.round((j - (n - 1) / 2) * (2 + r() * 1.5));
    const pc = 'phy-esp-' + (porte === 'velha' ? (r() < .45 ? 'c' : 'b') : porte === 'adulta' ? (r() < .55 ? 'b' : 'a') : (r() < .8 ? 'a' : 'b'));
    const Hj = (maior ? alvo : alvo * (.55 + r() * .35)) - PECAS[pc].enc[1] - 1, nn = Math.max(1, Math.round(Hj / SEG));
    const a0 = lado * (2 + r() * 3) + (j - (n - 1) / 2) * 2, k1 = lado * (9 + r() * 6) / nn; // ponta chega a ~11–20°
    const h = haste(P, x0, 0, a0, Hj, k1, PE[1], -1, 0, { amp: 1.5, freq: .6, fase: r() * 6 });
    grossa_(P, h, maior && porte !== 'broto' && porte !== 'jovem' ? [2, 1] : [1, 1], 'pe', PE[1], PE[2], PE[0], { escuroAte: .12 });
    ponta(P, h, pc, { espelho: lado < 0 });
  }
  return P;
};

// copa: todos os pixels que emitem numa árvore somam UMA fonte (o 'grupo' que a luz usa de chave)
const copa = (P, peca) => {
  const g = { peca };
  for (const c of P.carimbos) if (!c.peca.startsWith('stm-hipotalo')) c.grupo = g;
  for (const h of P.hastes) if (h.luz) h.luz = g;
  return P;
};
for (const [t, peca] of [['sinemio', 'arv-sinemio'], ['stemonitis', 'arv-stemonitis']]) { const f = G[t]; G[t] = (s, porte) => copa(f(s, porte), peca); }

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
    if (h.w) { grossa(ns, h, put, k); return; } // Lote 29: haste grossa (feixe, esporoteca, pé)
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
const hs = (a, b) => { let v = Math.imul(a * 73856093 ^ b * 19349663, 2654435761) >>> 0; v ^= v >>> 15; return (v % 1000) / 1000; };
function grossa(ns, h, put, hk) {
  const [w0, w1] = h.w, n = ns.length, feitos = new Set();
  let s = 0;
  const tot = ns.reduce((t, p, i) => i ? t + Math.hypot(p[0] - ns[i - 1][0], p[1] - ns[i - 1][1]) : 0, 0) || 1;
  for (let i = 1; i < n; i++) {
    const [ax, ay] = ns[i - 1], [bx, by] = ns[i], L = Math.hypot(bx - ax, by - ay) || .001;
    const px = -(by - ay) / L, py = (bx - ax) / L, passos = Math.max(1, Math.ceil(L * 2));
    for (let k = 0; k <= passos; k++) {
      const t = k / passos, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, sg = s + L * t, f = sg / tot;
      const W = h.w.length === 3 ? (f < .35 ? h.w[0] + (h.w[1] - h.w[0]) * f / .35 : h.w[1] + (h.w[2] - h.w[1]) * (f - .35) / .65) : w0 + (w1 - w0) * f;
      let w = Math.max(1, Math.round(W)), desl = 0;
      if (h.calombo && w >= 3) { const q = hs(97, Math.floor(sg / 2)); if (q < .3) { w++; desl = -.5; } else if (q > .7) { w++; desl = .5; } }
      const meio = (w - 1) / 2;
      for (let j = 0; j < w; j++) {
        const o = j - meio + desl, X = Math.round(x + px * o), Y = Math.round(y + py * o), key = X + ',' + Y;
        if (feitos.has(key)) continue; feitos.add(key);
        let cor = h.cor;
        if (h.tex === 'fibra' && w >= 2) { const q = hs(j * 7 + (w & 1), Math.floor(sg / 6)); cor = q < .28 ? h.cor2 : q > .9 ? h.cor3 : h.cor; }
        else if (h.tex === 'pluma') { const q = hs(j + 31, Math.round(sg)); cor = q < .16 + .22 * f ? h.cor2 : q > .93 ? h.cor3 : h.cor; }
        else if (h.tex === 'pe' && f < (h.escuroAte || 0)) cor = h.cor3;
        else if (h.tex === 'fios') cor = j === 0 ? h.cor2 : j === w - 1 ? h.cor3 : h.cor; // fios paralelos
        put(X, Y, cor, null, hk, i, h.luz); // a chave da dobra: haste hk, segmento i; h.luz: a copa que emite
      }
    }
    s += L;
  }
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
  // Lote 29: a cópia separa o grupo da copa em objetos iguais; volta a ser um só (uma fonte de luz).
  const gr = {}, um = o => o && o.peca ? (gr[o.peca] || (gr[o.peca] = o)) : o;
  for (const c of Q.carimbos) if (c.grupo) c.grupo = um(c.grupo);
  for (const h of Q.hastes) if (h.luz) h.luz = um(h.luz);
  return Q;
}

// Caixa e altura (para conferir os tamanhos pedidos).
export function caixa(P) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  rasterizar(P, (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export { PECAS, CORES };
