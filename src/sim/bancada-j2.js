import { M, P, CAP, SOL } from './params.js';
import { hash } from './rng.js';
import { paletaDe } from './pintura.js';
import { PALHA } from './water.js';
import { gerarFase, epsDaFase } from './fase.js';

// Bancada do J2, Parte A (?cena=j2): um experimento por tela, para o Marco conferir no celular o que a
// Parte A pôs no mundo (docs/cargas-j2.md, "O que observar"). É de teste, não conteúdo de jogo, como
// as bancadas do M2 (ensaios.js): cada uma separa a causa do efeito, com um controle ao lado.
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
const CHUVA_TIQUES = 600;
// Quantas linhas de baixo ficam escondidas no celular deitado: o fundo da cena é pedra.
const PISO = 64;

function cena(w = W, h = H) {
  const n = w * h;
  return { width: w, height: h, mat: new Uint8Array(n), wat: new Uint8Array(n), rgb: new Uint8Array(n * 3), anchor: new Uint8Array(n),
    sol: new Uint8Array(n), solk: new Uint8Array(n), eps: new Uint8Array(n), seen: new Map() };
}
// Uma célula: material, cor (da lista do material, por hash), âncora e umidade de repouso. A água e o
// gás ficam soltos (escorrem e sobem); o resto fica preso até ser perturbado, como o que é pintado.
function pinta(s, x, y, m, o = {}) {
  const i = y * s.width + x, h = hash(11, x, y, 77);
  s.mat[i] = m;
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
const caixa = (s, x0, x1, y0, y1, m, o) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pinta(s, x, y, m, typeof o === 'function' ? o(x, y) : o); };
// Paredes de pedra nas bordas e o piso de pedra de PISO para baixo.
function moldura(s) {
  caixa(s, 0, s.width - 1, 0, s.height - 1, M.AR);
  caixa(s, 0, s.width - 1, PISO, s.height - 1, M.PEDRA);
  caixa(s, 0, 0, 0, PISO - 1, M.PEDRA); caixa(s, s.width - 1, s.width - 1, 0, PISO - 1, M.PEDRA);
}
// Copo (paredes de 2, fundo de 2; de pedra, ou do material m) com o vão de x0 a x1 e de y0 a y1.
function copo(s, x0, x1, y0, y1, m = M.PEDRA, o) {
  caixa(s, x0 - 2, x0 - 1, y0, y1 + 2, m, o); caixa(s, x1 + 1, x1 + 2, y0, y1 + 2, m, o);
  caixa(s, x0 - 2, x1 + 2, y1 + 1, y1 + 2, m, o);
}
function fechar(s) {
  const { seen, ...scene } = s;
  scene.palette = paletaDe(seen);
  return scene;
}

// Ações dos botões (t = primeiro tique livre). Pincel célula a célula (raio 0) num retângulo.
const area = (ferramenta, x0, x1, y0, y1, t) => {
  const a = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a.push({ tique: t, ferramenta, x, y, raio: 0 });
  return a;
};
const chuva = (t, n = CHUVA_TIQUES) => [{ tique: t, ferramenta: 'CHUVA', x: 0, y: 0, raio: P.RAIN_MAX }, { tique: t + n, ferramenta: 'CHUVA', x: 0, y: 0, raio: 0 }];

// Medição: só lê o mundo e os contadores.
const conta = (w, x0, x1, y0, y1, f) => {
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
// Cada janela vem com material, água, cor, âncora, solutos e o EPS do manejo da fase.
function colar(s, f, eps, x0, y0, sx, jw, jh) {
  for (let y = 0; y < jh; y++) for (let x = 0; x < jw; x++) {
    const fx = x0 + x, fy = y0 + y;
    if (fx < 0 || fy < 0 || fx >= f.width || fy >= f.height) continue;
    const j = fy * f.width + fx, i = y * s.width + sx + x;
    s.mat[i] = f.mat[j]; s.wat[i] = f.wat[j]; s.anchor[i] = f.anchor[j];
    s.sol[i] = f.sol[j]; s.solk[i] = f.solk[j]; s.eps[i] = eps[j];
    s.rgb[i * 3] = f.rgb[j * 3]; s.rgb[i * 3 + 1] = f.rgb[j * 3 + 1]; s.rgb[i * 3 + 2] = f.rgb[j * 3 + 2];
  }
}
function separar(s, x) { caixa(s, x, x + 1, 0, s.height - 1, M.PEDRA); }
function deFase(s, f) {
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
  // O trecho: entre os dois primeiros colos (longe da planta), onde a palhada do direto é maior.
  const sup = direto.faixas.superficie, colos = [...direto.colos].sort((a, b) => a - b);
  const meio = colos.length > 1 ? (colos[0] + colos[1]) >> 1 : direto.width >> 1;
  const x0 = meio - (F.jw >> 1), y0 = Math.max(0, sup[meio] - F.acima);
  const s = cena(); caixa(s, 0, W - 1, 0, H - 1, M.PEDRA);
  colar(s, direto, epsDaFase(direto), x0, y0, 2, F.jw, H);
  colar(s, conv, epsDaFase(conv), x0, y0, 2 + F.jw + 2, F.jw, H);
  separar(s, 0); separar(s, 2 + F.jw); separar(s, W - 2);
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
];
export const experimento = id => EXPERIMENTOS.find(e => e.id === id) ?? EXPERIMENTOS[0];
