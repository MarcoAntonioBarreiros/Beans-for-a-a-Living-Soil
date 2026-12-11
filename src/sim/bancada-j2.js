import { M, P, CAP, SOL, CARGAS as CG, ALCA } from './params.js';
import { hash } from './rng.js';
import { paletaDe } from './pintura.js';
import { PALHA } from './water.js';
import { gerarFase, epsDaFase } from './fase.js';
import { ESPECIE, tomVida } from './recife.js';
import { CREME } from './raizviva.js';
import { PLASTRAO, C_METANO, nomeCarga } from './colembolo.js';

// Bancada do J2 (?cena=j2): um experimento por tela, para o Marco conferir no celular o que o J2 pôs
// no mundo (docs/cargas-j2.md, "O que observar"). É de teste, não conteúdo de jogo, como as bancadas
// do M2 (ensaios.js): cada uma separa a causa do efeito, com um controle ao lado. Os da Parte A só
// têm botões; os da Parte B trazem o colêmbolo do jogador (que coleta e dispara as cargas) e, quando
// o experimento pede, raiz viva e colônias do recife que crescem (Simulation.bancada).
//
// Cada experimento monta uma cena pintada (o formato de paintedScene: material, água, cor, âncora,
// solutos e EPS) e diz quais ações os botões põem na simulação. Os botões só enfileiram ações (cavar,
// fogo, chuva e os pincéis do J2), como os pincéis da cena de teste: a bancada é reproduzível. A
// medição (medir) só lê contadores. Nada aqui mexe no DOM.
//
// Cenas de 160 × 96 (o desenho fica nas linhas de cima: no celular deitado aparecem umas 70 linhas).
// As de colônias e de manejo são recortes da fase gerada (semente 1), lado a lado, separados por
// pedra: o que se vê ali é o que o gerador põe na partida.

const W = 160, H = 96;
const STONE = [[74, 70, 66], [88, 82, 76], [62, 58, 55], [98, 92, 84], [80, 74, 68]];
const CLAY = [[150, 108, 76], [138, 98, 70], [162, 120, 86], [126, 90, 66], [144, 104, 74]];
const GASC = [[176, 206, 210], [160, 192, 198], [190, 216, 218]];
const HUMUS = [[62, 46, 34], [54, 40, 30], [70, 52, 38], [48, 36, 28]];
const SAND = [[176, 146, 104], [164, 134, 94], [188, 158, 116], [154, 126, 90]];
const PADRAO = paletaDe(new Map());
// Chuva forte dos botões: intensidade máxima por CHUVA_TIQUES tiques (a 30 por segundo). A caixa da
// bancada é fechada (a água não sai): chuva demais vira uma piscina.
export const CHUVA_TIQUES = 600;
// Quantas linhas de baixo ficam escondidas no celular deitado: o fundo da cena é pedra.
export const PISO = 64;

// E1: bactérias (bio), o N delas (nit), amônio, nitrato e exsudato por célula (pintura.js os grava).
export function cena(w = W, h = H) {
  const n = w * h;
  return { width: w, height: h, mat: new Uint8Array(n), wat: new Uint8Array(n), rgb: new Uint8Array(n * 3), anchor: new Uint8Array(n),
    sol: new Uint8Array(n), solk: new Uint8Array(n), eps: new Uint8Array(n), vcor: new Uint32Array(n),
    bio: new Uint8Array(n), nit: new Uint8Array(n), nh4: new Uint8Array(n), no3: new Uint8Array(n), exs: new Uint8Array(n), seen: new Map() };
}
// Uma célula: material, cor (da lista do material, por hash), âncora e umidade de repouso. A água e o
// gás ficam soltos (escorrem e sobem); o resto fica preso até ser perturbado, como o que é pintado.
export function pinta(s, x, y, m, o = {}) {
  const i = y * s.width + x, h = hash(11, x, y, 77);
  s.mat[i] = m;
  s.eps[i] = o.eps ?? 0; s.bio[i] = o.bio ?? 0; s.nit[i] = o.bio ? o.bio >> ALCA.N_BACT : 0; s.nh4[i] = o.nh4 ?? 0; s.no3[i] = o.no3 ?? 0; s.exs[i] = o.exs ?? 0;
  s.anchor[i] = m === M.AR || m === M.AGUA || m === M.GAS ? 0 : 1;
  s.wat[i] = o.agua ?? (m === M.AGUA ? P.W_AGUA : CAP[m] ? Math.min((CAP[m] * P.PINTURA_UMIDO) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : 255) : 0);
  s.sol[i] = o.sol ?? 0; s.solk[i] = o.solk ?? 0;
  const lista = o.cores ?? (m === M.PEDRA ? STONE : m === M.ARGILA ? CLAY : m === M.GAS ? GASC : m === M.ORGANICA ? HUMUS : m === M.AREIA ? SAND : null);
  let c = [0, 0, 0];
  if (lista) c = lista[h % lista.length];
  else if (PADRAO[m]) { const p = PADRAO[m], k = 3 * (h % (p.length / 3)); c = [p[k], p[k + 1], p[k + 2]]; }
  s.rgb.set(c, i * 3);
  if (m !== M.AR) {
    let l = s.seen.get(m);
    if (!l) s.seen.set(m, l = new Map());
    l.set((c[0] << 16) | (c[1] << 8) | c[2], 1);
  }
}
export const caixa = (s, x0, x1, y0, y1, m, o) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pinta(s, x, y, m, typeof o === 'function' ? o(x, y) : o); };
// Paredes de pedra nas bordas e o piso de pedra de PISO para baixo.
export function moldura(s) {
  caixa(s, 0, s.width - 1, 0, s.height - 1, M.AR);
  caixa(s, 0, s.width - 1, PISO, s.height - 1, M.PEDRA);
  caixa(s, 0, 0, 0, PISO - 1, M.PEDRA); caixa(s, s.width - 1, s.width - 1, 0, PISO - 1, M.PEDRA);
}
// Copo (paredes de 2, fundo de 2; de pedra, ou do material m) com o vão de x0 a x1 e de y0 a y1.
export function copo(s, x0, x1, y0, y1, m = M.PEDRA, o) {
  caixa(s, x0 - 2, x0 - 1, y0, y1 + 2, m, o); caixa(s, x1 + 1, x1 + 2, y0, y1 + 2, m, o);
  caixa(s, x0 - 2, x1 + 2, y1 + 1, y1 + 2, m, o);
}
export function fechar(s) {
  const { seen, ...scene } = s;
  // As colônias pintadas tomam a cor pela regra do recife (família da espécie, contorno), como na fase.
  const out = [0, 0, 0];
  let vida = null;
  for (let i = 0; i < s.mat.length; i++) {
    if (s.mat[i] !== M.VIDA) continue;
    tomVida(s.mat, s.sol, s.solk, s.width, i, out);
    s.rgb.set(out, i * 3);
    (vida ??= new Map()).set((out[0] << 16) | (out[1] << 8) | out[2], 1);
  }
  if (vida) seen.set(M.VIDA, vida);
  scene.palette = paletaDe(seen);
  return scene;
}

// Parte B. Colônia pintada (do arsenal ou do recife): células vivas da espécie e, da colônia `sol`
// (a variante da cor). Ficam presas, como as da fase; as do arsenal são munição (não agem sozinhas).
export const colonia = (s, x0, x1, y0, y1, e, sol) => caixa(s, x0, x1, y0, y1, M.VIDA, { solk: e, sol });
// Colônia do recife que cresce (como as da fase, recife.js): o Fusarium avança pela superfície.
export function cresce(s, id, x0, x1, y0, y1, e, sol) {
  colonia(s, x0, x1, y0, y1, e, sol);
  const celulas = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) celulas.push(y * s.width + x);
  return { id, sol, especie: e, x: (x0 + x1) >> 1, y: (y0 + y1) >> 1, celulas, pontas: [], tamanho: celulas.length, n: celulas.length, tx: 1, ty: 0 };
}
// Raiz viva deitada (o ramo de raizviva.js): eixo na linha y, da base em x0 até a ponta em x1, com
// `raio` células para cada lado, na cor da raiz viva da fase (contorno escuro, luz de cima, miolo creme).
export function raiz(s, id, x0, x1, y, raio) {
  const W = s.width, eixo = [], celulas = [], dono = new Set(), passo = x1 >= x0 ? 1 : -1;
  for (let x = x0; x !== x1 + passo; x += passo) {
    eixo.push(x, y);
    for (let dy = -raio; dy <= raio; dy++) { const i = (y + dy) * W + x; celulas.push(i); dono.add(i); }
  }
  for (const i of celulas) {
    const x = i % W, yy = (i - x) / W;
    let borda = false, luz = false;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (!dono.has(i + dx + dy * W)) { borda = true; if (dx < 0 || dy < 0) luz = true; }
    const c = borda ? (luz ? CREME[1] : CREME[0]) : (!dono.has(i - 2) || !dono.has(i - 2 * W)) ? CREME[2] : CREME[1];
    const h = hash(11, x, yy, 409) % 9 - 4;
    pinta(s, x, yy, M.RAIZ, { cores: [[c[0] + h, c[1] + h, c[2] + h]] });
  }
  return { id, ordem: 0, pai: -1, base: 0, raio, eixo, celulas, filhos: [] };
}
// O colêmbolo do jogador começa em (x, y) (o centro, 5 linhas acima do chão) e renasce ali.
export const colembolo = (x, y) => ({ x, y, abrigos: [{ x: x - 4, y: y - 6, w: 8, h: 8 }] });
// Chão da Parte B: agregado úmido de `chao` até a pedra (o colêmbolo anda nele; na pedra seca, ele
// resseca), com a moldura de pedra.
export function terreno(s, chao) {
  moldura(s);
  caixa(s, 1, s.width - 2, chao, chao + 3, M.AGREGADO);
  caixa(s, 1, s.width - 2, chao + 4, PISO - 1, M.PEDRA);
}
const vivas = (w, x0, x1, y0, y1, e) => conta(w, x0, x1, y0, y1, i => w.mat[i] === M.VIDA && w.solk[i] === e);

// Ações dos botões (t = primeiro tique livre). Pincel célula a célula (raio 0) num retângulo.
export const area = (ferramenta, x0, x1, y0, y1, t) => {
  const a = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a.push({ tique: t, ferramenta, x, y, raio: 0 });
  return a;
};
export const chuva = (t, n = CHUVA_TIQUES) => [{ tique: t, ferramenta: 'CHUVA', x: 0, y: 0, raio: P.RAIN_MAX }, { tique: t + n, ferramenta: 'CHUVA', x: 0, y: 0, raio: 0 }];

// Medição: só lê o mundo e os contadores.
export const conta = (w, x0, x1, y0, y1, f) => {
  let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) n += f(w.index(x, y)) | 0;
  return n;
};
const soluto = (w, x0, x1, y0, y1, k) => conta(w, x0, x1, y0, y1, i => w.mat[i] === M.AGUA && w.solk[i] === k ? w.sol[i] : 0);
const chamasEm = (w, x0, x1) => {
  let n = 0;
  for (const i of w.fire?.flames ?? []) { const x = i % w.width; if (w.fire.heat[i] > 0 && x >= x0 && x <= x1) n++; }
  return n;
};

// 1. Fogo-fátuo: dois bolsões de gás fechados em pedra, com tampa de argila. O da esquerda tem
// metano com fosfina misturada; o da direita, só metano. "Abrir" cava as duas tampas. Uma parede
// até o alto separa as duas câmaras de ar (a nuvem de metano da direita não chega ao fogo da esquerda).
const FATUO = { blocos: [[14, 74], [86, 146]], topo: 30, bolsao: [38, 56], parede: [79, 80] };
function fatuo() {
  const s = cena(); moldura(s);
  const F = FATUO;
  caixa(s, F.parede[0], F.parede[1], 0, PISO - 1, M.PEDRA);
  F.blocos.forEach(([x0, x1], lado) => {
    caixa(s, x0, x1, F.topo, PISO - 1, M.PEDRA);
    caixa(s, x0 + 10, x1 - 10, F.bolsao[0], F.bolsao[1], M.GAS, (x, y) => ({ sol: 0, solk: lado === 0 && (x + y) % 4 === 0 ? SOL.FOSFINA : 0 }));
    const cx = (x0 + x1) >> 1;
    caixa(s, cx - 1, cx + 1, F.topo, F.bolsao[0] - 1, M.ARGILA);
  });
  return {
    scene: fechar(s),
    acoes: [{ rotulo: 'Abrir os bolsões', gerar: t => F.blocos.flatMap(([x0, x1]) => { const cx = (x0 + x1) >> 1; return area('CAVAR', cx - 1, cx + 1, F.topo, F.bolsao[0] - 1, t); }) }],
    medir(sim, w) {
      const g = w.gasLedger, [a, b] = F.parede;
      return `chamas: com fosfina ${chamasEm(w, 1, a - 1)} · só metano ${chamasEm(w, b + 1, w.width - 2)}`
        + ` — fogos-fátuos: ${sim.reactions.counts.fatuo} · células de gás queimadas: ${g.queimado + Math.round((g.queimadoAr ?? 0) / P.AIR_PUFF)}`
        + ` · que saíram para o ar: ${g.escapou}`;
    },
  };
}

// 2. CO₂ apaga o fogo: duas baias de pedra, cada uma com um leito de palha seca. "Acender" põe fogo
// nas duas; "Soltar CO₂" despeja CO₂ na da direita, com o fogo pegando (pesado, ele escorre para o
// fundo da baia). A da esquerda é o controle.
const FOGO = { baias: [[4, 77], [82, 155]], parede: [78, 81], topo: 22, palha: [58, 63], gas: [34, 44] };
function fogo() {
  const s = cena(); moldura(s);
  const F = FOGO, [b0, b1] = F.baias;
  caixa(s, F.parede[0], F.parede[1], F.topo, PISO - 1, M.PEDRA);
  for (const [x0, x1] of F.baias) caixa(s, x0 + 3, x1 - 3, F.palha[0], F.palha[1], M.ORGANICA, { agua: 0, cores: PALHA });
  const meio = ([x0, x1]) => (x0 + x1) >> 1;
  return {
    scene: fechar(s),
    acoes: [
      { rotulo: '1. Acender as palhas', gerar: t => F.baias.flatMap(b => [-20, 0, 20].map(dx => ({ tique: t, ferramenta: 'FOGO', x: meio(b) + dx, y: F.palha[0], raio: 0 }))) },
      { rotulo: '2. Soltar CO₂ na direita', gerar: t => area('CO2', b1[0] + 4, b1[1] - 4, F.gas[0], F.gas[1], t) },
    ],
    medir(sim, w) {
      const palha = b => conta(w, b[0], b[1], F.palha[0] - 2, F.palha[1], i => w.mat[i] === M.ORGANICA);
      return `chamas: controle ${chamasEm(w, ...b0)} · com CO₂ ${chamasEm(w, ...b1)} — palha que sobrou: controle ${palha(b0)} · com CO₂ ${palha(b1)}`;
    },
  };
}

// 3. Ciclo do P: dois copos iguais com uma lâmina de água com P (a pluma, que brilha). O da esquerda
// é de óxido de ferro; o da direita, de pedra (controle). Só o contato com o óxido prende o P (cada
// célula de óxido guarda até P_FIXA_MAX), por isso a lâmina é rasa. "Ácido" despeja água ácida nos dois.
const FOSFORO = { copos: [[12, 72], [88, 148]], borda: 30, agua: [45, 49], dose: 60 };
function fosforo() {
  const s = cena(); moldura(s);
  const F = FOSFORO;
  F.copos.forEach(([x0, x1], lado) => {
    copo(s, x0, x1, F.borda, F.agua[1] + 3);
    caixa(s, x0, x1, F.agua[1] + 1, F.agua[1] + 3, lado === 0 ? M.OXIDO : M.PEDRA, lado === 0 ? { sol: P.FE_STOCK, solk: 0 } : undefined);
    caixa(s, x0, x1, F.agua[0], F.agua[1], M.AGUA, { solk: SOL.FOSFATO, sol: F.dose });
  });
  return {
    scene: fechar(s),
    acoes: [{ rotulo: 'Trocar a água por ácido', gerar: t => F.copos.flatMap(([x0, x1]) => area('ACIDO', x0, x1, F.agua[0], F.agua[1], t)) }],
    medir(sim, w) {
      const [a, b] = F.copos, y1 = F.agua[1] + 2;
      const preso = conta(w, a[0] - 2, a[1] + 2, 0, y1, i => w.mat[i] === M.OXIDO ? w.solk[i] : 0);
      return `P na água: copo de óxido ${soluto(w, a[0], a[1], 0, y1, SOL.FOSFATO)} · copo de pedra ${soluto(w, b[0], b[1], 0, y1, SOL.FOSFATO)}`
        + ` — P preso no óxido: ${preso} — Fe na água: ${soluto(w, a[0], a[1], 0, y1, SOL.FERRO)}`;
    },
  };
}

// 4. Pioverdina: dois copos de água com pioverdina (verde, luminosa). "Despejar" põe água com Fe no
// da esquerda e a mesma água sem Fe no da direita (controle: a diluição sozinha não apaga).
const PIOVERDINA = { copos: [[12, 72], [88, 148]], borda: 26, agua: [40, 49], dose: 60 };
function pioverdina() {
  const s = cena(); moldura(s);
  const F = PIOVERDINA;
  for (const [x0, x1] of F.copos) {
    copo(s, x0, x1, F.borda, F.agua[1]);
    caixa(s, x0, x1, F.agua[0], F.agua[1], M.AGUA, { solk: SOL.PIOVERDINA, sol: F.dose });
  }
  const [a, b] = F.copos, y0 = F.borda + 2, y1 = F.borda + 5;
  return {
    scene: fechar(s),
    acoes: [{ rotulo: 'Despejar Fe (esq.) e água (dir.)', gerar: t => [...area('FERRO', a[0] + 4, a[1] - 4, y0, y1, t), ...area('AGUA', b[0] + 4, b[1] - 4, y0, y1, t)] }],
    medir(sim, w) {
      return `pioverdina livre: com Fe ${soluto(w, a[0], a[1], 0, PISO, SOL.PIOVERDINA)} · controle ${soluto(w, b[0], b[1], 0, PISO, SOL.PIOVERDINA)}`
        + ` — Fe capturado: ${w.solutos?.feCapturado ?? 0}`;
    },
  };
}

// 5. Bolsão anóxico: em cada copo, uma lente de matéria orgânica úmida (abaixo do encharcado) presa
// sob uma laje de pedra furada por poros verticais (como bioporos), com espaço para a água em cima.
// Na da esquerda há grânulos de superfosfato no meio da matéria orgânica (P por perto). "Chuva forte"
// enche os copos; a água desce pelos poros e encharca a lente, que fica sem ar; depois de um tempo
// assim, ela vira gás aos poucos (o bolsão enche e o gás sobe pelos poros). Sem a laje não dá: a
// chuva sela a areia por cima (a água não entra) e a matéria orgânica solta boia na água.
// A chuva dura só o bastante para encher os copos (o resto transbordaria e alagaria a caixa).
const ANOXICO = { copos: [[12, 72], [88, 148]], borda: 22, laje: [32, 39], organica: [40, 53], poros: 8, umida: 200, chuva: 240 };
function anoxico() {
  const s = cena(); moldura(s);
  const F = ANOXICO;
  F.copos.forEach(([x0, x1], lado) => {
    copo(s, x0, x1, F.borda, F.organica[1]);
    caixa(s, x0, x1, F.organica[0], F.organica[1], M.ORGANICA, { agua: (CAP[M.ORGANICA] * F.umida) >> 8 });
    caixa(s, x0, x1, F.laje[0], F.laje[1], M.PEDRA);
    for (let x = x0 + 4; x < x1 - 2; x += F.poros) caixa(s, x, x + 1, F.laje[0], F.laje[1], M.AR);
    if (lado === 0) for (let x = x0 + 8; x <= x1 - 6; x += 8) caixa(s, x, x + 1, F.organica[0] + 6, F.organica[0] + 7, M.SUPERFOSFATO, { sol: P.P_STOCK });
  });
  return {
    scene: fechar(s),
    acoes: [{ rotulo: 'Chuva forte (8 s)', gerar: t => chuva(t, F.chuva) }],
    medir(sim, w) {
      const v = sim.anoxia?.visitas, c = sim.anoxia?.counts ?? { metano: 0, co2: 0, fosfina: 0 };
      const lado = ([x0, x1]) => {
        let encharcada = 0, anoxica = 0, gas = 0;
        for (let y = F.laje[0]; y <= F.organica[1]; y++) for (let x = x0; x <= x1; x++) {
          const i = w.index(x, y);
          if (w.mat[i] === M.GAS) gas++;
          if (w.mat[i] !== M.ORGANICA) continue;
          if (w.wat[i] * 256 >= CAP[M.ORGANICA] * P.ANOX_ENCHARCADO) encharcada++;
          if (v && v[i] >= P.ANOX_VISITAS) anoxica++;
        }
        return `${encharcada} encharcadas, ${anoxica} anóxicas, ${gas} de gás`;
      };
      return `com P: ${lado(F.copos[0])} · sem P: ${lado(F.copos[1])}`
        + ` — gás novo: ${c.metano} metano, ${c.co2} CO₂, ${c.fosfina} fosfina — fogos-fátuos: ${sim.reactions.counts.fatuo}`;
    },
  };
}

// Recortes da fase gerada: janelas de largura jw coladas lado a lado na cena, separadas por pedra.
// Cada janela vem com material, água, cor, âncora, solutos e o EPS do manejo da fase. sy: a linha da
// cena onde a janela começa (fileiras de recortes).
export function colar(s, f, eps, x0, y0, sx, jw, jh, sy = 0) {
  for (let y = 0; y < jh; y++) for (let x = 0; x < jw; x++) {
    const fx = x0 + x, fy = y0 + y;
    if (fx < 0 || fy < 0 || fx >= f.width || fy >= f.height) continue;
    const j = fy * f.width + fx, i = (sy + y) * s.width + sx + x;
    s.mat[i] = f.mat[j]; s.wat[i] = f.wat[j]; s.anchor[i] = f.anchor[j];
    s.sol[i] = f.sol[j]; s.solk[i] = f.solk[j]; s.eps[i] = eps[j]; if (f.vcor) s.vcor[i] = f.vcor[j];
    s.rgb[i * 3] = f.rgb[j * 3]; s.rgb[i * 3 + 1] = f.rgb[j * 3 + 1]; s.rgb[i * 3 + 2] = f.rgb[j * 3 + 2];
  }
}
export function separar(s, x) { caixa(s, x, x + 1, 0, s.height - 1, M.PEDRA); }
export function deFase(s, f) {
  const { seen, ...scene } = s;
  // A paleta da fase (as cores que a fase usa para o que nasce depois) mais as da moldura.
  scene.palette = { ...f.palette, ...Object.fromEntries(Object.entries(paletaDe(seen)).filter(([m]) => !f.palette[m])) };
  return scene;
}

// 6. Plantio direto × convencional: o mesmo trecho da superfície da fase (semente 1), gerado com
// os dois manejos. Esquerda: direto (palha e agregados com EPS); direita: convencional.
// A superfície fica a `acima` linhas do alto: abaixo do painel da bancada, que cobre o alto da tela.
const MANEJO = { semente: 1, jw: 77, acima: 30 };
function manejo() {
  const F = MANEJO;
  const direto = gerarFase(F.semente), conv = gerarFase(F.semente, { manejo: 'convencional' });
  // O trecho: entre as duas primeiras covas da G4 (fase.js, covasG4), onde a palhada do direto é maior.
  const sup = direto.faixas.superficie, colos = [...direto.covas].sort((a, b) => a - b);
  const meio = colos.length > 1 ? (colos[0] + colos[1]) >> 1 : direto.width >> 1;
  const x0 = meio - (F.jw >> 1), y0 = Math.max(0, sup[meio] - F.acima);
  const s = cena(); caixa(s, 0, W - 1, 0, H - 1, M.PEDRA);
  colar(s, direto, epsDaFase(direto), x0, y0, 2, F.jw, H);
  colar(s, conv, epsDaFase(conv), x0, y0, 2 + F.jw + 2, F.jw, H);
  separar(s, 0); separar(s, 2 + F.jw); separar(s, W - 2);
  // Lote 24: o jardim novo cobre toda a superfície deste trecho e protege o solo da enxurrada; a
  // bancada compara o solo dos dois manejos, então a vegetação sai dos dois lados (como estava na main,
  // onde o trecho era quase nu).
  for (let i = 0; i < s.mat.length; i++) if (s.mat[i] === M.VIDA) {
    s.mat[i] = M.AR; s.anchor[i] = 0; s.wat[i] = 0; s.sol[i] = s.solk[i] = 0; s.vcor[i] = 0; s.rgb[i * 3] = s.rgb[i * 3 + 1] = s.rgb[i * 3 + 2] = 0;
  }
  const lados = [[2, 1 + F.jw], [4 + F.jw, 3 + 2 * F.jw]];
  return {
    scene: deFase(s, direto),
    acoes: [{ rotulo: 'Chuva forte (20 s)', gerar: chuva }],
    medir(sim, w) {
      const fala = ([a, b]) => {
        const agregado = conta(w, a, b, 0, H - 1, i => w.mat[i] === M.AGREGADO);
        const poca = conta(w, a, b, 0, H - 1, i => w.mat[i] === M.AGUA);
        const solo = conta(w, a, b, 0, H - 1, i => w.mat[i] !== M.AGUA && w.mat[i] !== M.AR ? w.wat[i] : 0);
        return `${agregado} agregados, ${poca} de água solta, ${Math.round(solo / P.W_AGUA)} de água no solo`;
      };
      return `direto: ${fala(lados[0])} · convencional: ${fala(lados[1])}`;
    },
  };
}

// 7. Colônias do arsenal: uma janela da fase (semente 1) em volta de uma colônia de cada tipo, na
// escala do jogo (a câmera da fase mostra umas 700 células de largura). Esquerda para a direita:
// rizóbio, solubilizadora, Pseudomonas, Bacillus, desnitrificante.
const NOMES = { rizobio: 'rizóbio', solubilizadora: 'solubilizadora', pseudomonas: 'Pseudomonas', bacillus: 'Bacillus', desnitrificante: 'desnitrificante' };
const COLONIAS = { semente: 1, w: 640, h: 384, jw: 122, linha: 150, tipos: ['rizobio', 'solubilizadora', 'pseudomonas', 'bacillus', 'desnitrificante'] };
function colonias() {
  const F = COLONIAS, f = gerarFase(F.semente), eps = epsDaFase(f);
  const ars = f.recife.colonias.filter(c => c.estrato === 'arsenal');
  const s = cena(F.w, F.h); caixa(s, 0, F.w - 1, 0, F.h - 1, M.PEDRA);
  const alvos = [];
  F.tipos.forEach((tipo, k) => {
    // A colônia do meio em tamanho (nem a maior nem a menor do tipo).
    const de = ars.filter(c => c.tipo === tipo).sort((a, b) => a.celulas - b.celulas || a.x - b.x);
    const c = de[de.length >> 1], sx = 8 + k * (F.jw + 4);
    separar(s, sx - 2);
    if (!c) return;
    // A colônia fica na linha F.linha da janela (abaixo do painel); acima do alto da fase, é céu.
    const y0 = Math.min(f.height - F.h, c.y - F.linha);
    caixa(s, sx, sx + F.jw - 1, 0, F.h - 1, M.AR);
    const x0 = c.x - (F.jw >> 1);
    colar(s, f, eps, x0, y0, sx, F.jw, F.h);
    // A caixa da colônia na cena (para o botão que marca onde ela está).
    const [a, b, d, e] = c.caixa;
    alvos.push({ tipo, nome: NOMES[tipo], caixa: [Math.max(sx, a - x0 + sx), b - y0, Math.min(sx + F.jw - 1, d - x0 + sx), e - y0] });
  });
  separar(s, 8 + F.tipos.length * (F.jw + 4) - 2);
  return { scene: deFase(s, f), acoes: [], alvos, medir: () => '' };
}

// ---------- Parte B: o colêmbolo coleta e dispara ----------
// Em todas: o chão é agregado úmido na linha `chao`, o colêmbolo começa em x = `inicio` e as colônias
// do arsenal ficam no chão (munição: só agem depois de depositadas pelo colêmbolo).

// 8. Coletar e disparar: quatro colônias do arsenal à esquerda; à direita, um alvo para cada.
// (a) Monte de areia solta: o Bacillus cola os grãos (o tiro de ar espalha a areia solta e não a
// colada) e espuma. (b) Bacia de matéria orgânica encharcada, alagada: a desnitrificante solta N₂O
// (no chão úmido comum, nada). (c) Tanque com água sobre uma crosta de calcário (impermeável), com
// solo seco embaixo: o ácido da solubilizadora dissolve a crosta e a água desce; a Pseudomonas acende
// a água.
const ARSENAL = { chao: 50, inicio: 31,
  colonias: [[3, ESPECIE.PSEUDOMONAS, 2], [13, ESPECIE.SOLUBILIZADORA, 3], [46, ESPECIE.BACILLUS, 4], [56, ESPECIE.DESNITRIFICANTE, 5]],
  areia: { x: 80, topo: 43 }, bacia: { x: [96, 116], topo: 48, agua: [50, 51], lama: [52, 59] },
  crosta: { x: [128, 154], topo: 38, agua: [41, 46], calcario: [47, 48], seco: [49, 57] } };
function arsenal() {
  const s = cena(), F = ARSENAL, G = F.chao;
  terreno(s, G);
  for (const [x, e, sol] of F.colonias) colonia(s, x, x + 5, G - 3, G - 1, e, sol);
  for (let y = F.areia.topo; y < G; y++) { const m = y - F.areia.topo + 1; caixa(s, F.areia.x - m, F.areia.x + m, y, y, M.AREIA); }
  const b = F.bacia;
  copo(s, b.x[0], b.x[1], b.topo, b.lama[1]);
  caixa(s, b.x[0], b.x[1], b.topo, b.agua[0] - 1, M.AR);
  // E1: a água e a lama da bacia têm nitrato (o desnitrificante o consome e solta N₂O).
  caixa(s, b.x[0], b.x[1], b.agua[0], b.agua[1], M.AGUA, { no3: 30 });
  caixa(s, b.x[0], b.x[1], b.lama[0], b.lama[1], M.ORGANICA, { agua: CAP[M.ORGANICA], no3: 20 });
  const c = F.crosta;
  copo(s, c.x[0], c.x[1], c.topo, c.seco[1]);
  caixa(s, c.x[0], c.x[1], c.topo, c.agua[0] - 1, M.AR);
  caixa(s, c.x[0], c.x[1], c.agua[0], c.agua[1], M.AGUA);
  caixa(s, c.x[0], c.x[1], c.calcario[0], c.calcario[1], M.CALCARIO);
  caixa(s, c.x[0], c.x[1], c.seco[0], c.seco[1], M.AGREGADO, { agua: 0 });
  const a0 = F.areia.x - (G - F.areia.topo), a1 = F.areia.x + (G - F.areia.topo);
  return {
    scene: fechar(s), colembolo: colembolo(F.inicio, G - 5), acoes: [],
    medir(sim, w) {
      const k = w.cargas?.contas ?? {};
      const agua = conta(w, c.x[0], c.x[1], c.topo, c.calcario[1], i => w.mat[i] === M.AGUA);
      const solta = conta(w, a0 - 6, a1 + 6, 0, G - 1, i => w.mat[i] === M.AREIA);
      return `areia: ${solta} solta, ${k.coladas ?? 0} colada, espuma ${k.bolhas ?? 0} bolhas`
        + ` — N₂O ${k.n2o ?? 0}, nitrato perdido ${w.solutos?.nitratoPerdido ?? 0}`
        + ` — crosta: ${agua} de água em cima, ácido ${k.acido ?? 0}, pioverdina ${k.pioverdina ?? 0}`;
    },
  };
}

// 9. Ciclo do P com as cargas: dois tanques iguais com uma lâmina rasa de água com P (a pluma) sobre
// óxido de ferro, e uma colônia de Fusarium no chão ao lado de cada um. Primeiro a pluma apaga
// sozinha (o óxido prende o P; a lâmina é rasa para ele prender tudo). Depois: a solubilizadora no
// tanque da esquerda solta ácido, que dissolve o óxido e devolve o P (a pluma volta) e o Fe; o Fe
// dissolvido faz o Fusarium ao lado crescer mais; a Pseudomonas solta pioverdina, que captura o Fe
// (o brilho dela apaga) e faz o Fusarium perto parar. O da direita é o controle.
const CICLO = { chao: 50, inicio: 26, pseudo: 4, solub: 44, copos: [[68, 90], [116, 138]], topo: 42, agua: [46, 48], oxido: [49, 51], fusario: [3, 7], dose: 60 };
function ciclo() {
  const s = cena(), F = CICLO, G = F.chao;
  terreno(s, G);
  colonia(s, F.pseudo, F.pseudo + 5, G - 3, G - 1, ESPECIE.PSEUDOMONAS, 2);
  colonia(s, F.solub, F.solub + 5, G - 3, G - 1, ESPECIE.SOLUBILIZADORA, 3);
  const crescem = F.copos.map(([x0, x1], k) => {
    copo(s, x0, x1, F.topo, F.oxido[1]);
    caixa(s, x0, x1, F.topo, F.agua[0] - 1, M.AR);
    caixa(s, x0, x1, F.agua[0], F.agua[1], M.AGUA, { solk: SOL.FOSFATO, sol: F.dose });
    caixa(s, x0, x1, F.oxido[0], F.oxido[1], M.OXIDO, { sol: P.FE_STOCK, solk: 0 });
    return cresce(s, 1 + k, x1 + F.fusario[0], x1 + F.fusario[1], G - 3, G - 1, ESPECIE.FUSARIUM, 5 + k);
  });
  return {
    scene: fechar(s), colembolo: colembolo(F.inicio, G - 5), crescem, acoes: [],
    medir(sim, w) {
      const lado = ([x0, x1], k) => {
        const y1 = F.oxido[1], fim = k ? w.width - 2 : F.copos[1][0] - 3;
        const preso = conta(w, x0, x1, F.oxido[0], y1, i => w.mat[i] === M.OXIDO ? w.solk[i] : 0);
        return { p: soluto(w, x0, x1, F.topo, y1, SOL.FOSFATO), preso, fe: soluto(w, x0, x1, F.topo, y1, SOL.FERRO),
          pv: soluto(w, x0, x1, F.topo, y1, SOL.PIOVERDINA), fus: vivas(w, x1 + 1, fim, 0, G + 3, ESPECIE.FUSARIUM) };
      };
      const [a, b] = F.copos.map(lado);
      return `P na água: tratado ${a.p} · controle ${b.p} — P preso: ${a.preso} · ${b.preso} — Fe na água: ${a.fe} · ${b.fe}`
        + ` — pioverdina: ${a.pv} — Fusarium: ${a.fus} · ${b.fus} células`;
    },
  };
}

// 10. Gases do plastrão: CO₂ num poço (pesado, fica no fundo), metano e fosfina presos sob dois sinos
// de pedra (leves, ficam no teto): passar por baixo do sino encosta no gás. À direita, duas fogueiras
// pequenas de palha seca em covas no chão. A fosfina acende quando o ar entra no sino (fogo-fátuo,
// chama fria) e o sino se esvazia: "Encher" repõe os três gases. "Acender as fogueiras" põe fogo nas
// duas pela ponta: a dose de CO₂ disparada direto numa delas (nuvem pesada, AIR_APAGA) apaga a chama
// e a brasa; a outra é o controle. Uma dose é pouca: só apaga fogo pequeno, com tiro direto.
const GASES = { chao: 50, inicio: 12, poco: [22, 44], sinos: [[52, 76, 0], [84, 108, SOL.FOSFINA]], teto: 30, boca: 40,
  covas: [[120, 128], [144, 152]], fundo: 2, palha: 2 };
function gases() {
  const s = cena(), F = GASES, G = F.chao;
  terreno(s, G);
  caixa(s, F.poco[0], F.poco[1], G, G + 3, M.GAS, { solk: SOL.CO2 });
  for (const [x0, x1, solk] of F.sinos) {
    caixa(s, x0, x1, F.teto, F.teto + 1, M.PEDRA);
    caixa(s, x0, x0 + 1, F.teto, F.boca, M.PEDRA); caixa(s, x1 - 1, x1, F.teto, F.boca, M.PEDRA);
    caixa(s, x0 + 2, x1 - 2, F.teto + 2, F.boca, M.GAS, { solk });
  }
  // Cova: ar nas primeiras F.fundo linhas abaixo do chão, palha seca nas F.palha de baixo.
  for (const [x0, x1] of F.covas) {
    caixa(s, x0, x1, G, G + F.fundo - 1, M.AR);
    caixa(s, x0, x1, G + F.fundo, G + F.fundo + F.palha - 1, M.ORGANICA, { agua: 0, cores: PALHA });
  }
  const [s1, s2] = F.sinos, topoPalha = G + F.fundo;
  return {
    scene: fechar(s), colembolo: colembolo(F.inicio, G - 5),
    acoes: [
      { rotulo: 'Encher os sinos e o poço', gerar: t => [...area('METANO', s1[0] + 2, s1[1] - 2, F.teto + 2, F.boca, t),
        ...area('FOSFINA', s2[0] + 2, s2[1] - 2, F.teto + 2, F.boca, t), ...area('CO2', F.poco[0], F.poco[1], G, G + 3, t)] },
      { rotulo: 'Acender as fogueiras', gerar: t => F.covas.map(([x0]) => ({ tique: t, ferramenta: 'FOGO', x: x0 + 1, y: topoPalha, raio: 0 })) },
    ],
    medir(sim, w) {
      const g = w.gasLedger, col = sim.colembolo, pl = col?.plastrao;
      const nome = !pl ? '' : `${nomeCarga(col, PLASTRAO)} (${pl.carga >= C_METANO ? pl.gas : pl.ar})`;
      const total = (F.covas[0][1] - F.covas[0][0] + 1) * F.palha;
      const covas = F.covas.map(([x0, x1], k) => `cova ${k + 1}: chamas ${chamasEm(w, x0 - 1, x1 + 1)}, palha ${conta(w, x0, x1, topoPalha, G + F.fundo + F.palha - 1, i => w.mat[i] === M.ORGANICA)} de ${total}`);
      return `plastrão: ${nome} — ${covas.join(' · ')} — fogos-fátuos ${sim.reactions.counts.fatuo} · gás queimado ${g.queimado}`;
    },
  };
}

// 11. Rizóbio e nódulo: uma raiz viva deitada (a ponta à direita); a zona jovem (dos pelos
// radiculares, onde o rizóbio entra) são as últimas ZONA células, perto da ponta. Esfregar o rizóbio
// ali forma um nódulo (primórdio, jovem, maduro); esfregar no trecho velho, não. O botão derrama água
// ácida em cima da zona jovem: o nódulo para (verde, inativo) e, demorando, morre.
const RIZOBIO = { chao: 50, inicio: 18, colonia: 3, raiz: [26, 154], eixo: 47, raio: 2, calha: [80, 156], borda: 38 };
function rizobio() {
  const s = cena(), F = RIZOBIO, G = F.chao;
  terreno(s, G);
  colonia(s, F.colonia, F.colonia + 5, G - 3, G - 1, ESPECIE.RIZOBIO, 2);
  const r = raiz(s, 0, F.raiz[0], F.raiz[1], F.eixo, F.raio);
  // Depois da ponta, uma parede de pedra até o chão segura a água ácida em cima da raiz.
  caixa(s, F.raiz[1] + 1, F.calha[1], F.borda, G - 1, M.PEDRA);
  return {
    scene: fechar(s), colembolo: colembolo(F.inicio, G - 5), raizes: [r],
    acoes: [{ rotulo: 'Água ácida na zona jovem', gerar: t => area('ACIDO', F.raiz[1] - CG.ZONA, F.raiz[1] - 2, F.borda + 2, F.borda + 3, t) }],
    medir(sim, w) {
      const n = w.cargas?.nodulos ?? [];
      const est = ['primórdio', 'jovem', 'maduro'], st = ['ativo', 'inativo', 'morto'];
      const lista = n.map(o => o.estagio < 0 ? 'começando' : `${est[o.estagio]} ${st[o.estado]}`).join(', ');
      return `nódulos: ${n.length}${lista ? ` (${lista})` : ''} — a zona jovem começa em x ${F.raiz[1] - CG.ZONA}`;
    },
  };
}

// 12. Fusarium e a ferida: duas raízes vivas iguais (esquerda tratável, direita controle, separadas
// por uma parede), cada uma com uma colônia de Fusarium encostada em cima. O Fusarium encostado na
// raiz inteira não faz nada; "Ferir" faz a ferida do J2 (nematoide) no mesmo ponto das duas, ao lado
// do Fusarium: ele entra, a podridão avança pelo ramo e o ramo morre. Antes de ferir, dá para tratar
// a da esquerda: o Trichoderma (no chão) cresce sobre o Fusarium e o consome; o Bacillus (na
// prateleira) para o crescimento dele em volta.
const FUSARIUM = { chao: 50, inicio: 18, tricho: 3, prateleira: [1, 12, 36], raizes: [[30, 76], [112, 158]], eixo: 47, raio: 2, ferida: 22, parede: [79, 81] };
function fusarium() {
  const s = cena(), F = FUSARIUM, G = F.chao, topo = F.eixo - F.raio;
  terreno(s, G);
  caixa(s, F.parede[0], F.parede[1], 22, G - 1, M.PEDRA);
  colonia(s, F.tricho, F.tricho + 5, G - 3, G - 1, ESPECIE.TRICHODERMA, 2);
  const [p0, p1, py] = F.prateleira;
  caixa(s, p0, p1, py, py + 1, M.PEDRA);
  colonia(s, p0 + 3, p0 + 8, py - 3, py - 1, ESPECIE.BACILLUS, 4);
  const raizes = F.raizes.map(([x0, x1], k) => raiz(s, k, x0, x1, F.eixo, F.raio));
  const crescem = F.raizes.map(([x0], k) => cresce(s, 1 + k, x0 + F.ferida + 2, x0 + F.ferida + 7, topo - 3, topo - 1, ESPECIE.FUSARIUM, 5 + k));
  const feridas = F.raizes.map(([x0]) => [x0 + F.ferida, topo]);
  return {
    scene: fechar(s), colembolo: colembolo(F.inicio, G - 5), raizes, crescem,
    acoes: [{ rotulo: 'Ferir as duas raízes', gerar: t => feridas.map(([x, y]) => ({ tique: t, ferramenta: 'FERIDA', x, y, raio: 0 })) }],
    medir(sim, w) {
      const rz = sim.raizes, estado = r => !r ? '' : r.estado ? 'morta' : r.podre ? 'apodrecendo' : 'viva';
      const lado = ([x0, x1]) => vivas(w, x0 - 4, Math.min(w.width - 2, x1 + 2), 0, G - 1, ESPECIE.FUSARIUM);
      return `raiz tratada: ${estado(rz?.ramos[0])} · controle: ${estado(rz?.ramos[1])} — feridas ${rz?.feridas.size ?? 0}`
        + ` — Fusarium: ${lado(F.raizes[0])} · ${lado(F.raizes[1])} células — o Trichoderma comeu ${w.cargas?.contas.consumidas ?? 0}`;
    },
  };
}

// 13. O recife responde: um bloco de pedra com Fusarium que cresce na face da esquerda (de frente
// para o colêmbolo) e colônias do recife em cima (micélio branco, musgo, líquen) e uma concreção de
// ferro. O tiro de ar (o do J1) explode: os pedaços das colônias voam e recolonizam onde caem (o
// Fusarium que cai preso vira colônia nova, que cresce). Os botões põem água ácida (as colônias
// desbotam; a concreção solta Fe) e chamas encostadas nas colônias de cima (a colônia queima e os
// esporos sobem).
const RECIFE_B = { chao: 50, inicio: 22, rocha: [92, 152, 32] };
function recife() {
  const s = cena(), F = RECIFE_B, G = F.chao, [r0, r1, ry] = F.rocha;
  terreno(s, G);
  caixa(s, r0, r1, ry, G - 1, M.PEDRA);
  const crescem = [cresce(s, 1, r0 - 3, r0 - 1, ry + 2, ry + 12, ESPECIE.FUSARIUM, 5)];
  colonia(s, r0 + 4, r0 + 18, ry - 3, ry - 1, ESPECIE.MICELIO, 4);
  colonia(s, r0 + 22, r0 + 30, ry - 3, ry - 1, ESPECIE.MUSGO, 2);
  caixa(s, r0 + 34, r0 + 40, ry - 4, ry - 1, M.OXIDO, { sol: P.FE_STOCK, solk: P.P_LEGADO });
  colonia(s, r0 + 44, r0 + 54, ry - 3, ry - 1, ESPECIE.LIQUEN, 3);
  // As chamas do botão: uma linha de ar logo acima de cada colônia de cima.
  const chamas = [[r0 + 4, r0 + 18], [r0 + 22, r0 + 30], [r0 + 44, r0 + 54]].flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k));
  return {
    scene: fechar(s), colembolo: colembolo(F.inicio, G - 5), crescem,
    acoes: [
      { rotulo: 'Água ácida no recife', gerar: t => area('ACIDO', r0 + 4, r1 - 4, ry - 10, ry - 9, t) },
      { rotulo: 'Fogo no recife', gerar: t => chamas.map(x => ({ tique: t, ferramenta: 'FOGO', x, y: ry - 4, raio: 0 })) },
    ],
    medir(sim, w) {
      const c = sim.reactions.counts;
      return `Fusarium: ${vivas(w, 1, w.width - 2, 0, G - 1, ESPECIE.FUSARIUM)} células, ${sim.recife?.novas ?? 0} colônias novas`
        + ` — desbotadas ${c.desbota ?? 0} · queimadas ${c.vidaQueimada ?? 0} — Fe na água ${soluto(w, 1, w.width - 2, 0, G + 3, SOL.FERRO)}`;
    },
  };
}

// 14. Boca de túnel na parede (colêmbolo V6, 10/12/2026). Três paredes de solo compactado (áspero e
// firme: a coluna alta de agregado desmancha) com uma boca na
// face esquerda: de 7 células (o casco não cabe), de 12 (cabe) e de 20 (mais alta que o alcance,
// COLEMBOLO.PONTE = 14). O chão das três bocas fica na mesma linha.
const BOCA = { chao: 58, inicio: 20, topo: 14, fundo: 9, labio: 47, paredes: [[44, 57, 7], [84, 97, 12], [124, 137, 20]] };
function boca() {
  const s = cena(), F = BOCA, G = F.chao;
  terreno(s, G);
  for (const [x0, x1, alt] of F.paredes) {
    caixa(s, x0, x1, F.topo, G - 1, M.COMPACTADO);
    caixa(s, x0, x0 + F.fundo, F.labio - alt + 1, F.labio, M.AR);
  }
  const MODO = ['chão', 'parede', 'ar', 'água', 'morto', 'teto'];
  return {
    scene: fechar(s), colembolo: colembolo(F.inicio, G - 5), acoes: [],
    medir(sim) {
      const c = sim.colembolo;
      if (!c) return '';
      const p = F.paredes.find(([x0, x1]) => c.cx >= x0 - 8 && c.cx <= x1 + 8);
      return `colêmbolo: ${MODO[c.modo]} em (${c.cx}, ${c.cy})` + (p ? ` — parede da boca de ${p[2]}` : '');
    },
  };
}

export const EXPERIMENTOS = [
  { id: 'fatuo', nome: 'Fogo-fátuo', montar: fatuo,
    observar: 'Toque em "Abrir os bolsões". Esquerda (metano com fosfina): a fosfina acende sozinha ao encontrar o ar e a chama azul-pálida pega no metano. Direita (só metano): o gás sai e não acende.' },
  { id: 'fogo', nome: 'CO₂ apaga o fogo', montar: fogo,
    observar: 'Acenda as duas palhas; com o fogo pegando, solte o CO₂ na da direita. O CO₂ é pesado: escorre, enche o fundo da baia e apaga a chama e a brasa. A da esquerda (controle) segue queimando.' },
  { id: 'fosforo', nome: 'P no óxido', montar: fosforo,
    observar: 'A lâmina de água com P (a que brilha) perde o brilho sobre o fundo de óxido de ferro (esquerda) e continua brilhando sobre a pedra (direita). Depois de apagar, troque a água por ácido: no copo de óxido ele solta o Fe e o P preso, a lâmina volta a brilhar e o P não é preso de novo (veja os números).' },
  { id: 'pioverdina', nome: 'Pioverdina', montar: pioverdina,
    observar: 'Os dois copos têm pioverdina (verde luminoso). Despeje: água com Fe na esquerda, água pura na direita. Onde o Fe encontra a pioverdina, o brilho apaga; na direita a água pura só dilui.' },
  { id: 'anoxico', nome: 'Bolsão anóxico', montar: anoxico,
    observar: 'Toque em "Chuva forte". A água enche os copos, desce pelos poros da laje e encharca a matéria orgânica embaixo, que fica sem ar. Uns 20 s depois (no relógio do painel, que é o tempo da simulação) ela começa a virar gás: o bolsão enche e o gás sobe pelos poros. Só o da esquerda (com superfosfato) solta fosfina, que acende ao chegar no ar.' },
  { id: 'manejo', nome: 'Direto × convencional', montar: manejo,
    observar: 'O mesmo trecho da fase com os dois manejos. Toque em "Chuva forte". Esquerda (direto): palha e agregados com EPS, a água entra. Direita (convencional): os agregados desmancham e selam a superfície, e a água empoça em cima.' },
  { id: 'colonias', nome: 'Colônias do arsenal', montar: colonias,
    observar: 'Uma colônia de cada tipo (a de tamanho mediano da fase), na escala do jogo. Da esquerda para a direita: rizóbio (faixa no sulco), solubilizadora, Pseudomonas (a única de brilho verde), Bacillus (borda rugosa) e desnitrificante. Dá para reconhecer cada uma de longe? "Onde estão?" marca cada uma; + aproxima e arrastar move.' },
  // Parte B: o colêmbolo do jogador entra em cena.
  { id: 'arsenal', nome: 'B · Coletar e disparar', montar: arsenal,
    observar: 'No chão, da esquerda: Pseudomonas, solubilizadora, Bacillus e desnitrificante. Encoste numa e segure "Aspirar": o colóforo leva só aquela (esvazie para trocar). Dispare: a colônia voa, assenta onde cai (na água, afunda) e age. Bacillus no monte de areia: espuma branca e os grãos colados (um tiro de ar depois espalha a areia solta e não a colada). Desnitrificante na bacia alagada (água com nitrato): consome o nitrato e solta N₂O; no chão comum, nada. Solubilizadora no tanque da direita: o ácido dissolve a crosta de calcário (bolhas de CO₂) e a água desce para o solo seco; no seco, ela espera. Pseudomonas na água: verde luminoso.' },
  { id: 'ciclo', nome: 'B · Ciclo do P', montar: ciclo,
    observar: 'Os dois tanques têm uma lâmina de água com P (brilha) sobre óxido de ferro; no chão ao lado de cada um cresce um Fusarium. Primeiro a pluma apaga sozinha (o óxido prende o P). Leve a solubilizadora (direita da casa) ao tanque da esquerda: o ácido solta o P (a pluma volta) e o Fe, e o Fusarium ao lado passa a crescer mais que o do controle. Depois leve a Pseudomonas (esquerda da casa) para a outra ponta do mesmo tanque, longe da solubilizadora (o ácido forte mata a Pseudomonas que encosta nele): a pioverdina se espalha pela água e captura o Fe (onde há Fe ela não brilha; quando sobra, acende verde), e o Fusarium perto dela cresce mais devagar. A solubilizadora segue soltando ácido por uns 45 s, então o Fe não zera.' },
  { id: 'gases', nome: 'B · Gases do plastrão', montar: gases,
    observar: 'Segure "Aspirar" dentro do gás (o plastrão troca o ar pelo gás, um gás por vez): no poço (CO₂, pesado), sob o primeiro sino (metano) ou sob o segundo (fosfina: o ar que entra no sino a acende, chama fria que não mata, e o sino se esvazia; "Encher" repõe). Dispare o plastrão: metano sai em nuvem inflamável; fosfina estoura em faíscas na saída (acendem a palha e a nuvem de metano); CO₂ sai em nuvem pesada. "Acender as fogueiras" acende as duas covas de palha pela ponta esquerda e o fogo leva uns 3 s para tomar a cova. Com CO₂ no plastrão, fique a umas 10 células da primeira cova e dispare direto na palha que queima: a nuvem pesada assenta e apaga (a palha que sobrou fica); a segunda cova é o controle e queima até o fim. A nuvem de CO₂ de uma dose é pequena e se dilui em menos de 1 s: errou o alvo, não apaga (o CO₂ do poço dá duas doses). Perto do fogo o colêmbolo morre. "Recomeçar" repõe a palha.' },
  { id: 'rizobio', nome: 'B · Rizóbio e nódulo', montar: rizobio,
    observar: 'Aspire o rizóbio (a mancha à esquerda), suba na raiz e segure "Esfregar" perto da ponta (a zona jovem, as últimas 70 células, à direita): ele sai célula a célula na raiz. Em uns 4 s nasce o primórdio do nódulo, depois o jovem (15 s) e o maduro (30 s), rosado. Esfregar no trecho velho (perto da base, à esquerda) não forma nódulo. Com o nódulo feito, saia de cima e aperte "Água ácida na zona jovem": ele fica verde (inativo) e, uns 5 s depois, marrom (morto).' },
  { id: 'fusarium', nome: 'B · Fusarium e a ferida', montar: fusarium,
    observar: 'Duas raízes iguais com Fusarium encostado (o da direita é o controle). Sem ferida, nada acontece. Trate a da esquerda: Trichoderma (no chão) disparado no Fusarium cresce sobre ele e o consome; Bacillus (na prateleira) para o crescimento em volta. Depois toque em "Ferir": onde ainda há Fusarium encostado na ferida, ele entra, a podridão (roxa-escura) avança pela raiz e ela morre.' },
  { id: 'boca', nome: 'B · Boca de túnel na parede', montar: boca,
    observar: 'Três paredes, cada uma com uma boca na face esquerda: de 7 células (ele não cabe), de 12 (cabe) e de 20 (mais alta que o alcance dele). Suba só com W (ou o joystick para cima): nas de 7 e de 12 ele atravessa a boca alinhado à parede, sem deitar; na de 20 sobe no chão da boca, dobrando o corpo na quina. Suba apertando para o lado da parede (D): na de 12 ele entra, a cabeça primeiro; na de 7 não cabe e atravessa. Lá de cima, desça com S: atravessa as bocas de 7 e de 12 sem cair. Parado no meio do vão, fica.' },
  { id: 'recife', nome: 'B · O recife responde', montar: recife,
    observar: 'Dispare o ar (plastrão) na face da rocha, onde está o Fusarium (dá para mirar reto, do chão): a explosão arranca pedaços, que voam e recolonizam onde caem; o Fusarium que cai preso vira colônia nova e cresce (veja "colônias novas"). O micélio, o musgo e o líquen ficam em cima da rocha. "Água ácida no recife": as colônias desbotam (a solubilizadora resiste) e a concreção de ferro solta Fe na água. "Fogo no recife": as colônias de cima queimam e viram matéria orgânica tostada; as que têm esporos soltam esporos que sobem.' },
];
export const experimento = id => EXPERIMENTOS.find(e => e.id === id) ?? EXPERIMENTOS[0];
