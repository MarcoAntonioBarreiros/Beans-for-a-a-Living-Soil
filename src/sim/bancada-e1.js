import { M, CAP } from './params.js';
import { hash } from './rng.js';
import { ESPECIE } from './recife.js';
import { cena, caixa as caixaJ2, moldura, copo, fechar, raiz, area, chuva, conta } from './bancada-j2.js';
import { AMEBA, CILIADO, TESTACEA, ATIVO, CISTO } from './protozoarios.js';
import { BACTERIVORO, COMENDO, ENROLADO, NADANDO } from './nematoide.js';

// Bancada do E1 (?cena=e1&exp=<id>): a alça microbiana (docs/alca-microbiana-e1.md, Parte A), um
// experimento por tela, com o controle ao lado, como a do J2 (bancada-j2.js, de onde vêm a cena, os
// pincéis e a medição). Dois copos de pedra lado a lado: o da esquerda é o tratamento, o da direita o
// controle. Os botões só enfileiram ações (cavar, chuva); a medição só lê o mundo e os contadores.
//
// A raiz de cada copo é um ramo vivo deitado (o da bancada do J2: nenhum morre sozinho); a ponta dele
// solta exsudato. As bactérias pintadas (bio) já vêm com o N delas; o amônio, o nitrato e o exsudato
// pintados entram no livro do N (alca.js) quando a simulação começa.

// O agregado com as cores de terra da fase (as rampas terra e terra2 de texturas.js, tons do meio): a
// pintura da bancada do J2 não tem lista para ele.
const TERRA = [[72, 47, 31], [92, 61, 40], [80, 44, 30], [101, 57, 39], [86, 55, 36]];
const caixa = (s, x0, x1, y0, y1, m, o) => caixaJ2(s, x0, x1, y0, y1, m, m !== M.AGREGADO ? o
  : typeof o === 'function' ? (x, y) => ({ ...o(x, y), cores: TERRA }) : { ...o, cores: TERRA });
const COPOS = [[8, 74], [86, 152]];
const POROS = 4; // 1 em POROS células do solo poroso é poro
// Solo poroso: agregado com poros (ar, ou água no encharcado) sorteados por hash.
function poroso(s, x0, x1, y0, y1, o = {}, poro = M.AR) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (hash(5, x, y, 601) % POROS) caixa(s, x, x, y, y, M.AGREGADO, o);
    else caixa(s, x, x, y, y, poro);
  }
}
// Biofilme pintado (bactérias crescidas e exsudato) num retângulo do solo.
const biofilme = (s, x0, x1, y0, y1) => caixa(s, x0, x1, y0, y1, M.AGREGADO, { bio: 220, exs: 60 });
// Somas num copo (k = 0 esquerda, 1 direita), das linhas y0 a y1.
const noCopo = (w, k, y0, y1, f) => conta(w, COPOS[k][0], COPOS[k][1], y0, y1, f);
const ladoDe = x => (x < 80 ? 0 : 1);

// 1. Exsudato: a mesma raiz em agregado úmido (esquerda) e seco (direita). Na esquerda, a ponta solta
// exsudato (âmbar) que se espalha pela umidade e acorda as bactérias, que florescem em volta da ponta;
// na direita (seca), nada. A chuva molha o copo seco de cima para baixo: quando chega na ponta, começa.
const EXS = { topo: 20, solo: [26, 58], eixo: 42, raio: 2, comprimento: 40, eps: 200 };
function exsudato() {
  const s = cena(), F = EXS;
  moldura(s);
  const raizes = COPOS.map(([x0, x1], k) => {
    copo(s, x0, x1, F.topo, F.solo[1]);
    caixa(s, x0, x1, F.solo[0], F.solo[1], M.AGREGADO, k ? { agua: 0, eps: F.eps } : { eps: F.eps });
    const r = raiz(s, k, x0, x0 + F.comprimento, F.eixo, F.raio);
    if (k) for (const i of r.celulas) s.wat[i] = 0;
    return r;
  });
  return {
    scene: fechar(s), raizes,
    acoes: [{ rotulo: 'Chuva forte', gerar: t => chuva(t) }],
    medir(sim, w) {
      const lado = k => `exsudato ${noCopo(w, k, F.solo[0], F.solo[1], i => w.bio.exs[i])}, bactérias ${noCopo(w, k, F.solo[0], F.solo[1], i => w.bio.bioInt[i] > 0)} células`;
      return `úmido: ${lado(0)} · seco: ${lado(1)}`;
    },
  };
}

// 2. Pastagem: o mesmo biofilme (bactérias sobre o agregado, sustentadas pelo exsudato da raiz) sob uma
// lâmina d'água nos dois copos; só o da esquerda tem protozoários. Eles comem as bactérias (a biomassa
// cai onde passam) e, depois de digerir, soltam o N que sobra em faíscas de amônio verde-limão; a raiz
// absorve o amônio. Na direita, o N fica preso nas bactérias.
// A raiz fica deitada no fundo, dentro da lâmina (a zona dos pelos pega o amônio da água e do fundo).
const PAST = { topo: 26, agua: [32, 43], solo: [44, 58], eixo: 41, raio: 2, comprimento: 30 };
function lamina(s, F, x0, x1) {
  copo(s, x0, x1, F.topo, F.solo[1]);
  caixa(s, x0, x1, F.agua[0], F.agua[1], M.AGUA);
  caixa(s, x0, x1, F.solo[0], F.solo[1], M.AGREGADO);
}
function pastagem() {
  const s = cena(), F = PAST, S = F.solo[0];
  moldura(s);
  const raizes = COPOS.map(([x0, x1], k) => {
    lamina(s, F, x0, x1);
    biofilme(s, x0 + 14, x0 + 42, S, S + 1);
    return raiz(s, k, x0, x0 + F.comprimento, F.eixo, F.raio);
  });
  const x0 = COPOS[0][0];
  const protozoarios = [
    { tipo: AMEBA, x: x0 + 35, y: S - 4 }, { tipo: AMEBA, x: x0 + 43, y: S - 4 },
    { tipo: CILIADO, x: x0 + 34, y: S - 9 }, { tipo: CILIADO, x: x0 + 46, y: S - 10 },
    { tipo: TESTACEA, x: x0 + 39, y: S - 1 },
  ];
  return {
    scene: fechar(s), raizes, protozoarios,
    acoes: [],
    medir(sim, w) {
      const pz = sim.protozoarios, al = sim.alca, nh4 = k => noCopo(w, k, F.agua[0], F.solo[1], i => w.bio.nh4[i]);
      const bio = k => noCopo(w, k, S - 1, F.solo[1], i => w.bio.bioInt[i]);
      return `com protozoários: comeram ${pz?.contas.comidas ?? 0}, N solto ${w.nitro?.excretado ?? 0}, biomassa ${bio(0)}, amônio ${nh4(0)}, a raiz absorveu ${al?.absorvidoPor.get(0) ?? 0}`
        + ` · sem: biomassa ${bio(1)}, amônio ${nh4(1)}, a raiz absorveu ${al?.absorvidoPor.get(1) ?? 0}`;
    },
  };
}

// 3. Bacterívoros: os mesmos rabditídeos na ponta direita de dois canais alagados. Na esquerda há um
// biofilme junto à ponta de uma raiz (do outro lado do canal): eles sentem, nadam até lá, param para
// comer (a cabeça encostada) e soltam faíscas de amônio; bem alimentados, põem juvenis. Na direita
// (sem bactérias), só nadam.
const BACT = { topo: 26, agua: [32, 47], solo: [48, 58], eixo: 53, raio: 2, comprimento: 16 };
function bacterivoros() {
  const s = cena(), F = BACT, S = F.solo[0];
  moldura(s);
  let raizes = null;
  COPOS.forEach(([x0, x1], k) => {
    lamina(s, F, x0, x1);
    if (!k) { biofilme(s, x0 + 1, x0 + 24, S, S + 2); raizes = [raiz(s, 0, x0, x0 + F.comprimento, F.eixo, F.raio)]; }
  });
  const nematoides = COPOS.flatMap(([x0]) => [[52, 36], [58, 40], [50, 43], [60, 45]].map(([dx, y]) => ({ tipo: BACTERIVORO, x: x0 + dx, y })));
  return {
    scene: fechar(s), raizes, nematoides,
    acoes: [],
    medir(sim, w) {
      const nm = sim.nematoides, l = k => nm.lista.filter(n => ladoDe(n.x) === k);
      const lado = k => `${l(k).length} nematoides, ${l(k).filter(n => n.estado === COMENDO).length} comendo`;
      return `com bactérias: ${lado(0)}, ${l(0).filter(n => n.x < COPOS[0][0] + 28).length} na colônia, comeram ${nm.contas.comidas}, juvenis ${nm.contas.juvenis}, N solto ${w.nitro?.excretado ?? 0}`
        + ` · sem: ${lado(1)}`;
    },
  };
}

// 4. Seca: dois copos iguais (lâmina d'água, biofilme, raiz) com protozoários e rabditídeos. "Secar a
// esquerda" tira a água livre do copo da esquerda: em uns 2 s os protozoários encistam (arredondam,
// encolhem e afundam) e os nematoides enrolam. "Chuva forte" devolve a água: os cistos desencistam e os
// nematoides desenrolam e voltam a nadar. A direita é o controle (só ganha a chuva).
const SECA = { topo: 26, agua: [34, 45], solo: [46, 58], eixo: 43, raio: 2, comprimento: 30 };
function seca() {
  const s = cena(), F = SECA, S = F.solo[0];
  moldura(s);
  const raizes = COPOS.map(([x0, x1], k) => {
    lamina(s, F, x0, x1);
    biofilme(s, x0 + 14, x0 + 42, S, S + 1);
    return raiz(s, k, x0, x0 + F.comprimento, F.eixo, F.raio);
  });
  const protozoarios = COPOS.flatMap(([x0]) => [
    { tipo: AMEBA, x: x0 + 35, y: S - 4 }, { tipo: AMEBA, x: x0 + 44, y: S - 4 },
    { tipo: CILIADO, x: x0 + 36, y: S - 8 }, { tipo: CILIADO, x: x0 + 52, y: S - 7 },
    { tipo: TESTACEA, x: x0 + 40, y: S - 1 },
  ]);
  const nematoides = COPOS.flatMap(([x0]) => [[56, 38], [60, 42], [10, 37]].map(([dx, y]) => ({ tipo: BACTERIVORO, x: x0 + dx, y })));
  const [a0, a1] = COPOS[0];
  return {
    scene: fechar(s), raizes, protozoarios, nematoides,
    acoes: [
      { rotulo: 'Secar a esquerda', gerar: t => area('CAVAR', a0, a1, F.agua[0], F.agua[1], t) },
      { rotulo: 'Chuva forte', gerar: t => chuva(t) },
    ],
    medir(sim, w) {
      const pz = sim.protozoarios.lista, nm = sim.nematoides.lista;
      const lado = k => {
        const p = pz.filter(q => ladoDe(q.x) === k), n = nm.filter(q => ladoDe(q.x) === k);
        return `protozoários ${p.filter(q => q.estado === ATIVO).length} ativos, ${p.filter(q => q.estado === CISTO).length} cistos`
          + ` (${p.length - p.filter(q => q.estado === ATIVO || q.estado === CISTO).length} mudando); nematoides ${n.filter(q => q.estado === ENROLADO).length} enrolados, ${n.filter(q => q.estado === NADANDO || q.estado === COMENDO).length} ativos`;
      };
      return `esquerda: ${lado(0)} · direita: ${lado(1)}`;
    },
  };
}

// 5. Nitrificação: o mesmo agregado poroso com amônio (pontinhos amarelo-limão) nos dois copos. Na
// esquerda os poros têm ar: o amônio vira nitrato aos poucos (o pontilhado vira um véu verde-limão).
// Na direita o solo está encharcado e os poros cheios d'água: nada muda.
const NIT = { topo: 22, agua: [24, 27], solo: [28, 58], dose: 20 };
function nitrificacao() {
  const s = cena(), F = NIT;
  moldura(s);
  COPOS.forEach(([x0, x1], k) => {
    copo(s, x0, x1, F.topo, F.solo[1]);
    if (!k) poroso(s, x0, x1, F.solo[0], F.solo[1], { nh4: F.dose });
    else {
      caixa(s, x0, x1, F.agua[0], F.agua[1], M.AGUA);
      poroso(s, x0, x1, F.solo[0], F.solo[1], { nh4: F.dose, agua: CAP[M.AGREGADO] }, M.AGUA);
    }
  });
  return {
    scene: fechar(s),
    acoes: [],
    medir(sim, w) {
      const lado = k => `amônio ${noCopo(w, k, F.agua[0], F.solo[1], i => w.bio.nh4[i])}, nitrato ${noCopo(w, k, F.agua[0], F.solo[1], i => w.bio.no3[i])}`;
      return `arejado: ${lado(0)} · encharcado: ${lado(1)} — nitrificado ${w.nitro?.nitrificado ?? 0}`;
    },
  };
}

// 6. Lixiviação: agregado poroso com nitrato (esquerda) e com amônio (direita), um ralo no fundo de cada
// copo (a água acima de ALCA.DRENO da capacidade sai, com o N dela). "Chuva forte": a água desce, o
// nitrato vai junto e sai pelo ralo; o amônio fica preso no agregado. (Parado no ar, o amônio da direita
// vira nitrato devagar, e aí a próxima chuva o leva: aperte a chuva logo para ver o contraste.)
// O agregado (com EPS maduro, o do plantio direto: a chuva não sela a superfície) em colunas de 2
// células separadas por canais verticais (os macroporos, por onde a água da chuva desce até o ralo).
const LIX = { topo: 30, solo: [38, 58], dose: 20, eps: 200, canal: 3 };
function lixiviacao() {
  const s = cena(), F = LIX;
  moldura(s);
  COPOS.forEach(([x0, x1], k) => {
    copo(s, x0, x1, F.topo, F.solo[1]);
    caixa(s, x0, x1, F.solo[0], F.solo[1], M.AGREGADO, k ? { nh4: F.dose, eps: F.eps } : { no3: F.dose, eps: F.eps });
    for (let x = x0 + 1; x <= x1; x += F.canal) caixa(s, x, x, F.solo[0], F.solo[1], M.AR);
  });
  const drenos = COPOS.map(([x0, x1]) => ({ x0, x1, y0: F.solo[1] - 1, y1: F.solo[1] }));
  return {
    scene: fechar(s), drenos,
    acoes: [{ rotulo: 'Chuva forte', gerar: t => chuva(t) }],
    medir(sim, w) {
      const d = sim.alca?.drenos ?? [], n = (k, c) => noCopo(w, k, F.topo, F.solo[1], i => w.bio[c][i]);
      return `nitrato: ${n(0, 'no3')} no solo, ${d[0]?.n ?? 0} saíram pelo ralo · amônio: ${n(1, 'nh4')} no solo (nitrato ${n(1, 'no3')}), ${d[1]?.n ?? 0} saíram`
        + ` — água pelos ralos ${d[0]?.agua ?? 0} · ${d[1]?.agua ?? 0}`;
    },
  };
}

// 7. Desnitrificante: a mesma colônia desnitrificante assentada no fundo de duas bacias encharcadas. Na
// esquerda a água e o solo têm nitrato: ela o consome e solta N₂O (gás rosado que sobe). Na direita
// (sem nitrato), nada.
const DES = { topo: 34, agua: [43, 49], solo: [50, 58], colonia: [26, 40], dose: [30, 20] };
function desnitrificacao() {
  const s = cena(), F = DES, [c0, c1] = F.colonia;
  moldura(s);
  COPOS.forEach(([x0, x1], k) => {
    copo(s, x0, x1, F.topo, F.solo[1]);
    caixa(s, x0, x1, F.agua[0], F.agua[1], M.AGUA, k ? {} : { no3: F.dose[0] });
    caixa(s, x0, x1, F.solo[0], F.solo[1], M.AGREGADO, k ? { agua: CAP[M.AGREGADO] } : { agua: CAP[M.AGREGADO], no3: F.dose[1] });
  });
  const depositadas = COPOS.map(([x0]) => {
    const celulas = [];
    for (let y = F.agua[1] - 1; y <= F.agua[1]; y++) for (let x = x0 + c0; x <= x0 + c1; x++) celulas.push([x, y]);
    return { especie: ESPECIE.DESNITRIFICANTE, sol: 5, celulas };
  });
  return {
    scene: fechar(s), depositadas,
    acoes: [],
    medir(sim, w) {
      const cs = w.cargas?.colonias ?? [], no3 = k => noCopo(w, k, F.topo, F.solo[1], i => w.bio.no3[i]);
      return `com nitrato: N₂O ${cs[0]?.n2o ?? 0}, nitrato ${no3(0)} · sem: N₂O ${cs[1]?.n2o ?? 0}, nitrato ${no3(1)} — nitrato perdido ${w.solutos?.nitratoPerdido ?? 0}`;
    },
  };
}

export const EXPERIMENTOS = [
  { id: 'exsudato', nome: 'Exsudato: úmido × seco', montar: exsudato,
    observar: 'A mesma raiz viva nos dois copos; a ponta está no meio. Esquerda (agregado úmido): a ponta solta exsudato (âmbar fraco) que se espalha pela umidade, e as bactérias acordam e florescem em volta dela (os bastonetes). Direita (seco): nada. "Chuva forte" molha o seco de cima para baixo; quando a água chega na ponta, o exsudato e as bactérias começam ali também.' },
  { id: 'pastagem', nome: 'Pastagem: com × sem protozoários', montar: pastagem,
    observar: 'O mesmo biofilme de bactérias (sobre o agregado, alimentado pelo exsudato da raiz) sob uma lâmina d\'água. Na esquerda há amebas (mudam de forma e rastejam no fundo), ciliados (nadam rápido) e uma testácea (com carapaça, devagar). Eles comem as bactérias (some o bastonete onde passam) e, uns 2 s depois, soltam faíscas verde-limão: o amônio que sobra. A raiz absorve esse amônio (veja os números). Na direita, sem protozoários, o N fica preso nas bactérias.' },
  { id: 'bacterivoros', nome: 'Nematoides bacterívoros', montar: bacterivoros,
    observar: 'Os mesmos 4 rabditídeos na ponta direita de dois canais alagados. Na esquerda há bactérias junto à ponta de uma raiz, do outro lado: os nematoides sentem, nadam até lá, param com a cabeça na colônia para comer e soltam faíscas de amônio; bem alimentados, põem juvenis. Na direita (sem bactérias) só nadam.' },
  { id: 'seca', nome: 'Seca: encistar e enrolar', montar: seca,
    observar: 'Dois copos iguais com protozoários e nematoides. Toque em "Secar a esquerda": sem a água livre, em uns 2 s os protozoários encistam (arredondam, encolhem e afundam) e os nematoides enrolam. Depois "Chuva forte": com a água de volta, os cistos se abrem e os nematoides desenrolam e nadam. A direita é o controle.' },
  { id: 'nitrificacao', nome: 'Nitrificação: arejado × encharcado', montar: nitrificacao,
    observar: 'O mesmo agregado poroso com amônio (pontinhos amarelo-limão) nos dois copos. Esquerda: poros com ar; o amônio vira nitrato aos poucos (o pontilhado dá lugar a um véu verde-limão, em uns 30 s). Direita: encharcado, poros cheios d\'água; nada muda.' },
  { id: 'lixiviacao', nome: 'Lixiviação: nitrato × amônio', montar: lixiviacao,
    observar: 'Agregado poroso com nitrato (esquerda, véu verde-limão) e com amônio (direita, pontinhos), e um ralo no fundo de cada copo. Toque logo em "Chuva forte": a água desce, o nitrato vai com ela e sai pelo ralo (veja os números); o amônio fica preso. Parado no ar, o amônio da direita vira nitrato devagar (nitrificação), e aí a próxima chuva o leva.' },
  { id: 'desnitrificacao', nome: 'Desnitrificante: com × sem nitrato', montar: desnitrificacao,
    observar: 'A mesma colônia desnitrificante no fundo de duas bacias encharcadas. Esquerda (água e solo com nitrato): ela consome o nitrato e solta N₂O, um gás rosado que sobe. Direita (sem nitrato): nada.' },
];
export const experimento = id => EXPERIMENTOS.find(e => e.id === id) ?? EXPERIMENTOS[0];
