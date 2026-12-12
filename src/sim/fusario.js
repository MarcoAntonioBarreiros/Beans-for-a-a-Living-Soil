import { M, P, SOL, CARGAS as CG, FASE_AGUA as A } from './params.js';
import { ESPECIE as E, vcorDe } from './recife.js';
import { PECAS26, CORES26 } from './fusario-pecas.js';

// Lote 26 (aprovado pelo Marco em 11/12/2026): o Fusarium da fase da água sai da câmara-mãe e cresce
// pela superfície da galeria até a lateral da bacia, com o crescimento do lote
// (deep-roots-arte/A2/oficiais/lote26-fusarium/scripts/fusarium.js).
//
// O gerador simula o crescimento UMA vez (crescer): pontas que andam rente à superfície, com onda,
// bifurcam, fundem ou passam por cima de outro cordão e rebrotam quando a frente enfraquece; cada
// célula guarda a hora (o passo) em que foi tomada e cada leque, tufo e esporodóquio a hora em que
// aparece. O que muda do lote, para o jogo:
//   - a frente é puxada pelo caminho da galeria até a lateral (a distância pela galeria, `guia`), só
//     dentro de um corredor em volta do caminho mais curto (o fungo não toma o nível inteiro);
//   - nos canais de função e debaixo d'água: só cordão de 1 célula, colado na parede (sem leque, tufo
//     nem esporodóquio); ele é pintado na parede (a passagem da água não muda);
//   - a raiz é superfície (o cordão anda rente a ela); a chegada é a língua de antes (as mesmas células
//     rente à lateral); depois da infecção a rede cobre a raiz junto com a frente da podridão.
// Durante a partida (FusarioGaleria), desenhar(idade) diz o que existe naquela idade; a idade anda com
// o relógio da fase (FUSARIO_CHEGADA da saída da câmara até a chegada).

const PEC = PECAS26, COR = CORES26;
const T = { VELHO: 45, LEQUE: [70, 40], TUFO: [55, 50], ESPORO: [140, 45], DMAX: 6, VEIA: 50, MAXPONTAS: 16 };
const V8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const mexe = s => (Math.imul(s >>> 0, 2654435761) ^ 0x5bd1e995) >>> 0;
function rng(s) { s = mexe(s) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// Distância (vizinhança 8, até 8) até a superfície (sólido).
function distancias(m) {
  const { W, H } = m, d = new Uint8Array(W * H).fill(255), fila = [];
  for (let i = 0; i < W * H; i++) if (m.solido[i]) { d[i] = 0; fila.push(i); }
  for (let q = 0; q < fila.length; q++) {
    const i = fila[q], x = i % W, y = (i / W) | 0;
    if (d[i] >= 8) continue;
    for (const [dx, dy] of V8) {
      const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const j = b * W + a; if (d[j] === 255) { d[j] = d[i] + 1; fila.push(j); }
    }
  }
  return d;
}
// Para onde sai da superfície: giro 0 apoio embaixo, 1 apoio à direita, 2 teto, 3 apoio à esquerda.
function normal(m, x, y) {
  let sx = 0, sy = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const a = x + dx, b = y + dy;
    if (a < 0 || b < 0 || a >= m.W || b >= m.H || m.solido[b * m.W + a]) { sx -= dx; sy -= dy; }
  }
  if (!sx && !sy) return 0;
  return Math.abs(sx) > Math.abs(sy) ? (sx < 0 ? 1 : 3) : (sy < 0 ? 0 : 2);
}

// m: { W, H, solido, agua (canal ou água: só cordão colado na parede), corredor, guia (Int32: passos
// pela galeria até o alvo; -1 fora), alvo (1 = célula da língua), semMarca (1 = perto da raiz) }.
// op: { origens: [[x, y, ângulo]], livre (passos sem puxão, enchendo a câmara), tmax }.
// Devolve { celulas, pontas, marcas, nos, dist, chegada (passo; -1 se não chegou), alvoEm (célula) }.
export function crescer(m, semente, op = {}) {
  const { W, H } = m, r = rng(semente), dist = distancias(m), N = W * H;
  const TMAX = op.tmax || 20000, LIVRE = op.livre ?? 0, PUXA = op.puxa ?? 1.2;
  const dono = new Int32Array(N).fill(-1), hora = new Int32Array(N).fill(-1), ref = new Int32Array(N).fill(-1);
  const celulas = [], pontas = [], marcas = [], nos = [];
  let chegada = -1, alvoEm = -1;
  let tAgora = 0;
  // Nos primeiros LIVRE passos o fungo fica na câmara (enche a colônia-mãe); depois sai, puxado pela guia.
  const livre = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !m.solido[y * W + x] && m.corredor[y * W + x] && (tAgora > LIVRE || !m.camara || m.camara[y * W + x] === 1);
  function nova(x, y, a, pai, t) {
    const p = { id: pontas.length, x, y, a, h: 1 + r() * 2.5, v: .55 + r() * .4, pai, t0: t, fim: -1, passos: 0, ult: 0, ultL: 0,
      caminho: [], vida: 1e9, dmax: T.DMAX, veia: false, onda: .18 + r() * .22, fase: r() * 6.28, ultK: ref[y * W + x] };
    pontas.push(p); return p;
  }
  function toma(p, x, y, t) {
    const i = y * W + x; dono[i] = p.id; hora[i] = t;
    const c = { k: celulas.length, x, y, t, p: p.id, dir: p.a, veia: p.veia, pai: p.ultK, agua: !!m.agua[i] };
    celulas.push(c); p.caminho.push(c); ref[i] = c.k; p.ultK = c.k;
    if (m.agua[i] || m.semMarca[i] || p.veia || dist[i] > 2 || t <= 2) return;
    const k = p.caminho.length;
    if (k - p.ultL >= 18 && r() < .1) {
      // leque de veias: 3 a 5 veias curtas abrem para fora da superfície, com placas nas pontas
      p.ultL = k; const g = normal(m, x, y), base = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][g], n = 3 + Math.floor(r() * 3);
      const t1 = t + T.VEIA + Math.floor(r() * 40), esp = r() < .5;
      for (let j = 0; j < n; j++) {
        const u = n > 1 ? j / (n - 1) : .5, ang = base + (esp ? 1 : -1) * (-1.15 + 2.3 * u) + (r() - .5) * .3;
        const q = nova(x, y, ang, p.id, t1 + j * 5 + Math.floor(r() * 8));
        q.veia = true; q.g = g; q.esp = esp; q.dmax = 10; q.h = 7 + r() * 3; q.v = .7 + r() * .3; q.ultK = c.k;
        q.vida = Math.round((1 - Math.abs(u - .55) * .9) * (6 + r() * 9));
      }
    } else if (k - p.ult >= 8 && r() < .03) {
      p.ult = k; const g = normal(m, x, y), n = 1 + (r() < .55) + (r() < .3), cap = r() < .3 ? 0 : r() < .6 ? 1 : 2;
      for (let j = 0; j < n; j++) marcas.push({ tipo: 'leque', c, desl: j * 2 + (r() < .5), g, esp: r() < .5, t0: t + T.LEQUE[0] + j * 14 + Math.floor(r() * 24), cap: Math.max(0, cap - j) });
    } else if (k - p.ult >= 4 && r() < .03) {
      p.ult = k; marcas.push({ tipo: 'tufo', c, desl: 0, g: normal(m, x, y), esp: r() < .5, t0: t + T.TUFO[0] + Math.floor(r() * 30), cap: r() < .55 ? 1 : 0 });
    } else if (k - p.ult >= 3 && r() < .045) {
      p.ult = k; marcas.push({ tipo: 'esporo', c, desl: 0, g: normal(m, x, y), esp: r() < .5, t0: t + T.ESPORO[0] + Math.floor(r() * 50), cap: r() < .5 ? 1 : 0 });
    }
  }
  for (const [x, y, a] of op.origens || []) { const p = nova(x, y, a, -1, 0); toma(p, x, y, 0); }
  function fimVeia(p, t) {
    const L = p.caminho.length; if (!L) return;
    const c = p.caminho[L - 1], cap = L >= 11 ? 2 : L >= 6 ? 1 : 0;
    marcas.push({ tipo: 'leque', c, desl: 0, g: p.g, esp: p.esp, t0: t + 12 + Math.floor(r() * 10), cap });
    if (L >= 8 && r() < .5) marcas.push({ tipo: 'leque', c: p.caminho[Math.floor(L * .55)], desl: 0, g: p.g, esp: !p.esp, t0: t + 30 + Math.floor(r() * 20), cap: 0 });
  }
  for (let t = 1; t <= TMAX && chegada < 0; t++) {
    tAgora = t;
    const vivas = pontas.filter(p => p.fim < 0 && p.t0 <= t);
    const ativas = vivas.filter(p => !p.veia).length;
    // frente fraca: um cordão velho rebrota
    if (ativas < 5 && t % 6 === 0 && celulas.length > 30) {
      for (let k = 0; k < 12; k++) {
        const c = celulas[Math.floor(r() * celulas.length)];
        if (c.veia || c.agua || t - c.t < 30) continue;
        let vazio = 0;
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const a = c.x + dx, b = c.y + dy, i = b * W + a;
          if (a >= 0 && b >= 0 && a < W && b < H && !m.solido[i] && m.corredor[i] && dist[i] <= 2 && dono[i] < 0) vazio++;
        }
        if (vazio < 6) continue;
        const q = nova(c.x, c.y, r() * 6.283, -1, t); q.ultK = c.k; break;
      }
    }
    for (const p of vivas) {
      if (r() > p.v) continue;
      if (p.veia && p.passos >= p.vida) { p.fim = t; fimVeia(p, t); continue; }
      p.passos++;
      if (p.cool > 0) p.cool--;
      else if (!p.veia) p.h = r() < .04 ? 1 + r() * 4.5 : Math.max(1, Math.min(5.5, p.h + (r() - .5) * 1.4));
      p.a += (r() - .5) * (p.veia ? .35 : .7);
      const i0 = p.y * W + p.x, puxa = !p.veia && t > LIVRE && m.guia[i0] >= 0;
      let melhor = null, ms = -1e9;
      for (const [dx, dy] of V8) {
        const x = p.x + dx, y = p.y + dy; if (!livre(x, y)) continue;
        const j = y * W + x;
        if (dist[j] > (m.agua[j] ? 1 : p.dmax)) continue;
        if (dono[j] === p.id) continue;
        if (dono[j] >= 0 && p.veia && p.passos < 5) { /* a veia sai por cima do cordão sem fundir */ }
        else if (dono[j] >= 0 && (hora[j] > t - 12 || ((dono[j] === p.pai || pontas[dono[j]].pai === p.id) && p.passos < 10))) continue;
        const L = Math.hypot(dx, dy), fr = (dx * Math.cos(p.a) + dy * Math.sin(p.a)) / L;
        const hh = p.veia ? p.h : p.h + 1.3 * Math.sin(p.passos * p.onda + p.fase);
        let s = fr * 1.7 - Math.abs(dist[j] - hh) * .8 + (r() - .5) * .9 - (dono[j] >= 0 ? .4 : 0);
        if (puxa && m.guia[j] >= 0) s += PUXA * (m.guia[i0] - m.guia[j]);
        if (s > ms) { ms = s; melhor = [x, y, dx, dy, j]; }
      }
      if (!melhor) { p.fim = t; if (p.veia) fimVeia(p, t); continue; }
      const [x, y, dx, dy, j] = melhor;
      const passa = dono[j] >= 0 && !p.veia && r() < .55;
      if (dono[j] >= 0 && !(p.veia && p.passos < 5) && !passa) { nos.push({ x, y, t, k: ref[j] }); p.fim = t; if (p.veia) fimVeia(p, t); continue; }
      { const L = Math.hypot(dx, dy); p.a = Math.atan2(Math.sin(p.a) * .55 + dy / L * .45, Math.cos(p.a) * .55 + dx / L * .45); }
      p.x = x; p.y = y;
      if (dono[j] >= 0) { nos.push({ x, y, t, k: ref[j] }); p.ultK = ref[j]; }
      else toma(p, x, y, t);
      if (!p.veia && m.alvo[j]) { chegada = t; alvoEm = ref[j]; break; }
      const pb = .028 * (ativas < T.MAXPONTAS ? 1 : 0);
      if (!p.veia && p.passos > 5 && r() < pb) {
        const lado = r() < .5 ? 1 : -1, q = nova(x, y, p.a + lado * (.7 + r() * .6) + (r() < .18 ? Math.PI : 0), p.id, t);
        q.passos = 0; q.ultK = ref[j];
      }
    }
  }
  const fimT = chegada >= 0 ? chegada : TMAX;
  for (const p of pontas) if (p.fim < 0 || p.fim > fimT) p.fim = fimT + 1;
  return { W, H, celulas, pontas, marcas: marcas.filter(k => k.c.t <= fimT), nos, dist, chegada, alvoEm };
}

// giro 0..3 (como o Lote 24): (px, py) da peça de pé -> mundo
const GIRA = [(x, y) => [x, y], (x, y) => [y, -x], (x, y) => [-x, -y], (x, y) => [-y, x]];
function carimbo(nome, x, y, giro, esp, put, cor, tag, k) {
  const P = PEC[nome], g = GIRA[giro];
  for (const [px, py, c] of P.px) { const [a, b] = g(esp ? -px : px, py); put(x + a, y + b, cor ? cor(c) : c, tag, k); }
}
const hashXY = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
const MUR = COR.murcho, mapaMurcho = {};
for (const k of ['fus', 'fus_esc', 'tufo', 'pt']) COR[k].forEach((c, i) => { mapaMurcho[c] = MUR[Math.min(2, i)]; });
const murchar = c => mapaMurcho[c] || MUR[1];

// Desenha na idade `idade` (passos). put(x, y, cor, tag, k): tag 'cordao' | 'ponta' | 'esporo' | 'peca' |
// 'murcho'; k = a célula do crescimento de quem é o pixel. op.estado(k): 0 normal, 1 murcho (o
// Trichoderma tomou: apagado, sem luz e sem esporodóquio), 2 não existe (adiante de um corte, não
// cresceu). op.solido(x, y): não desenha no sólido.
export function desenhar(h, idade, put, op = {}) {
  const solido = op.solido, est = op.estado || (() => 0), dist = h.dist, W = h.W;
  const putAr = (x, y, c, tag, k) => { if (!solido(x, y)) put(x, y, c, tag, k); };
  for (const c of h.celulas) {
    if (c.t > idade) continue;
    const s = est(c.k);
    if (s === 2) continue;
    if (s === 1) { put(c.x, c.y, MUR[1], 'murcho', c.k); continue; }
    if (idade - c.t < T.VELHO) { put(c.x, c.y, COR.fus[2], 'cordao', c.k); continue; }
    const k = hashXY(c.x, c.y);
    if (c.veia || c.agua || c.lingua) { put(c.x, c.y, c.veia ? COR.fus[0] : COR.fus[1], 'cordao', c.k); continue; }
    put(c.x, c.y, k % 4 === 0 ? COR.fus[2] : COR.fus[1], 'cordao', c.k);
    // cordão velho: + uma célula ao lado (do lado da superfície, ou do outro se for sólido)
    const px = -Math.sin(c.dir), py = Math.cos(c.dir);
    const ax = c.x + Math.round(px), ay = c.y + Math.round(py), bx = c.x - Math.round(px), by = c.y - Math.round(py);
    const dA = solido(ax, ay) ? 99 : dist[ay * W + ax], dB = solido(bx, by) ? 99 : dist[by * W + bx];
    const [sx, sy] = dA <= dB ? [ax, ay] : [bx, by];
    if (!solido(sx, sy)) put(sx, sy, k % 7 === 0 ? COR.fus_esc[0] : COR.fus[0], 'cordao', c.k);
  }
  for (const n of h.nos) {
    if (idade - n.t < T.VELHO || n.k < 0) continue;
    const c = h.celulas[n.k];
    if (c.agua || est(n.k)) continue;
    carimbo('fus-no', n.x, n.y, 0, false, putAr, null, 'peca', n.k);
  }
  // (as marcas em ordem de hora e a posição de cada uma no caminho: uma vez só)
  if (!h.ordem) { h.ordem = h.marcas.slice().sort((a, b) => a.t0 - b.t0); for (const k of h.ordem) k.pos = h.pontas[k.c.p].caminho.indexOf(k.c); }
  const vis = [];
  for (const k of h.ordem) { if (k.t0 > idade) break; vis.push(k); }
  for (const k of vis) {
    if (k.tipo === 'esporo') continue;
    const p = h.pontas[k.c.p].caminho, i = k.pos + k.desl;
    const c = i < p.length && p[i].t <= idade ? p[i] : k.c, s = est(c.k);
    if (s === 2) continue;
    if (k.tipo === 'leque') {
      const n = s ? 0 : Math.min(k.cap, Math.floor((idade - k.t0) / T.LEQUE[1]));
      carimbo('fus-leque-' + 'abc'[n], c.x, c.y, k.g, k.esp, putAr, s ? murchar : null, s ? 'murcho' : 'peca', c.k);
    } else {
      const n = Math.min(k.cap, Math.floor((idade - k.t0) / T.TUFO[1]));
      carimbo('fus-tufo-' + 'ab'[n], c.x, c.y, k.g, k.esp, putAr, s ? murchar : null, s ? 'murcho' : 'peca', c.k);
    }
  }
  let ne = 0;
  for (const k of vis) {
    if (k.tipo !== 'esporo' || est(k.c.k)) continue;
    const n = Math.min(k.cap, Math.floor((idade - k.t0) / T.ESPORO[1]));
    carimbo('fus-esporodoquio-' + 'ab'[n], k.c.x, k.c.y, k.g, k.esp, putAr, null, 'esporo:' + (ne++), k.c.k);
  }
  // a frente: a peça da ponta em cada ponta viva, virada para onde anda
  for (const p of h.pontas) {
    if (p.veia || p.t0 > idade || p.fim <= idade) continue;
    let c = null; for (let i = p.caminho.length - 1; i >= 0; i--) if (p.caminho[i].t <= idade) { c = p.caminho[i]; break; }
    if (!c || c.agua || est(c.k)) continue;
    const dx = Math.cos(c.dir), dy = Math.sin(c.dir);
    const giro = Math.abs(dx) >= Math.abs(dy) ? 0 : (dy >= 0 ? 3 : 1), esp = Math.abs(dx) >= Math.abs(dy) && dx < 0;
    carimbo('fus-ponta', c.x, c.y, giro, esp, putAr, null, 'ponta:' + p.id, c.k);
  }
}

const rgbHex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RGB = new Map();
const rgbDe = h => { let c = RGB.get(h); if (!c) RGB.set(h, c = rgbHex(h)); return c; };

// Durante a partida: o que o crescimento diz que existe na idade de agora entra no mundo; o que o mundo
// tirou (comido, explodido, aspirado) não volta. Trichoderma (e o que mais inibe o Fusarium hoje, a até
// INIBE_R: ambiente de Recife) na frente corta o cordão: o que fica adiante do corte não cresce e o que
// já existia adiante murcha. Antes da chegada nada do Fusarium encosta na lateral (a podridão espera).
export class FusarioGaleria {
  constructor(dados, w) {
    this.d = dados;
    const h = dados.h, n = h.celulas.length;
    this.estado = new Uint8Array(n);          // 0 normal, 1 murcho, 2 não cresce
    this.filhos = Array.from({ length: n }, () => []);
    for (const c of h.celulas) if (c.pai >= 0 && c.pai !== c.k) this.filhos[c.pai].push(c.k);
    this.meu = new Map();                     // índice no mundo -> { e, cor } (célula viva posta por nós)
    this.tinta = new Map();                   // índice no mundo -> cor original (parede pintada)
    this.perdido = new Uint8Array(w.width * w.height);
    this.idadeAnt = -1; this.desloc = 0; this.versao = 0;
    this.luz = [];                            // fontes: { tipo, cel: [...] }
    this.raiz = new Set();                    // células da lateral já cobertas pela rede (depois da infecção)
    this.lida = 0;
  }
  // Idade do crescimento (passos) no tique t.
  idade(t) { return this.d.S0 + (t + this.desloc) / this.d.f; }
  chegou(w) { return this.idade(w.tick) >= this.d.h.chegada; }
  // Testes e depuração: põe o Fusarium como já chegado (e a língua inteira).
  chegar(w) { const alvo = this.d.h.chegada + this.d.linguaPassos + 1; this.desloc = Math.max(this.desloc, Math.ceil((alvo - this.d.S0) * this.d.f) - w.tick); this.run(w, true); }
  // O corte em k: k e o que cresceu dele; o que já existe murcha, o resto não cresce.
  cortar(k, idade) {
    const h = this.d.h, pilha = [k];
    while (pilha.length) {
      const q = pilha.pop();
      if (this.estado[q]) continue;
      this.estado[q] = h.celulas[q].t <= idade ? 1 : 2;
      for (const f of this.filhos[q]) pilha.push(f);
    }
  }
  run(w, ja = false) {
    if (!ja && w.tick % A.FUSARIO_PASSO) return;
    const h = this.d.h, W = w.width, idade = this.idade(w.tick);
    // 1. O que o mundo tirou: comido pelo Trichoderma (murcho) corta; o resto (explodido, comido pelo
    // colêmbolo, aspirado) só some.
    for (const [i, c] of this.meu) {
      if (w.mat[i] === M.VIDA && w.solk[i] === c.e) continue;
      this.meu.delete(i);
      if (w.mat[i] === M.VIDA && w.solk[i] === E.MURCHO && c.k >= 0) this.cortar(c.k, idade);
      else this.perdido[i] = 1;
    }
    // 2. A frente nova que nasceria perto do que inibe o Fusarium: corta ali.
    for (const c of h.celulas) {
      if (c.t <= this.idadeAnt || c.t > idade || this.estado[c.k]) continue;
      if (inibido(w, c.x, c.y)) this.cortar(c.k, c.t - 1);
    }
    this.idadeAnt = idade;
    // 2b. O cordão que já existe a até INIBE_R de Trichoderma ou Bacillus depositados também corta ali
    // (o que está adiante murcha): o avanço do Trichoderma não come o que está ao alcance sem encostar.
    const marca = w.cargas?.marca, r = CG.INIBE_R;
    if (marca) for (const col of w.cargas.colonias) {
      if (col.especie !== E.TRICHODERMA && col.especie !== E.BACILLUS) continue;
      const cels = col.celulas.concat(...(col.formas ?? []).map(p => p.cel));
      for (const j of cels) {
        if (w.mat[j] !== M.VIDA || marca[j] !== w.solk[j] || marca[j] !== col.especie) continue;
        const x = j % W, y = (j - x) / W;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const c = this.meu.get((y + dy) * W + x + dx);
          if (c && c.k >= 0 && !this.estado[c.k]) this.cortar(c.k, idade);
        }
      }
    }
    // 3. O desenho da idade de agora.
    const quer = new Map(), luz = new Map();
    // O mundo inteiro (não só a região ativa): o fungo cresce com o relógio da fase, longe ou perto.
    const fora = (x, y) => x < 0 || y < 0 || x >= W || y >= w.height;
    const solido = (x, y) => fora(x, y) || this.d.solido[y * W + x] === 1;
    desenhar(h, idade, (x, y, cor, tag, k) => {
      if (fora(x, y)) return;
      const i = y * W + x;
      quer.set(i, { cor, tag, k });
    }, { solido, estado: k => this.estado[k] });
    // 4. Põe e tira.
    let mudou = false;
    this.pintadas = new Set();
    for (const [i, q] of quer) {
      if (this.perdido[i]) continue;
      const e = q.tag === 'murcho' ? E.MURCHO : q.tag.startsWith('esporo') ? E.ESPORODOQUIO : E.FUSARIUM;
      const [r, g, b] = rgbDe(q.cor);
      if (this.d.agua[i]) { this.pintar(w, i, r, g, b); continue; }
      const m = this.meu.get(i);
      if (m) {
        if (m.cor !== q.cor || m.e !== e) { this.cor(w, i, e, r, g, b); m.cor = q.cor; m.e = e; m.k = q.k; mudou = true; }
        continue;
      }
      if (w.mat[i] === M.AGUA && h.celulas[q.k]?.lingua) { if (!this.subir(w, i)) continue; }
      else if (w.mat[i] !== M.AR) continue;
      this.nasce(w, i, e, r, g, b); this.meu.set(i, { e, cor: q.cor, k: q.k }); mudou = true;
    }
    for (const [i] of this.meu) if (!quer.has(i)) { this.some(w, i); this.meu.delete(i); mudou = true; }
    for (const [i, c] of this.tinta) if (!this.pintadas.has(i)) { const [r, g, b] = c; this.tingir(w, i, r, g, b); this.tinta.delete(i); }
    // 5. A luz: só as pontas e os esporodóquios.
    if (mudou) {
      for (const [i, q] of quer) {
        if (!this.meu.has(i) || !(q.tag.startsWith('ponta') || q.tag.startsWith('esporo'))) continue;
        let f = luz.get(q.tag); if (!f) luz.set(q.tag, f = { tipo: q.tag.startsWith('ponta') ? 'ponta' : 'esporo', cel: [] });
        f.cel.push(i);
      }
      this.luz = [...luz.values()]; this.versao++;
    }
    this.envolver(w);
  }
  // A rede sobre a lateral, junto com a frente da podridão: cada célula da raiz que apodreceu e cai na
  // rede de losangos (diagonais, como o cordão do Lote 26 que atravessa a raiz e rebate nas bordas)
  // ganha a cor do cordão (a célula continua raiz).
  envolver(w) {
    const r = this.raizes?.ramos?.[this.d.lateral], p = r?.podre;
    if (!p?.feitas) return;
    const W = w.width;
    for (; this.lida < p.feitas.length; this.lida++) {
      const i = p.feitas[this.lida], x = i % W, y = (i - x) / W;
      const a = (x + y + (hashXY(x >> 3, y >> 3) & 3)) % 7, b = (((x - y) % 7) + 7 + (hashXY(y >> 3, x >> 3) & 3)) % 7;
      if (a && b) continue;
      const [cr, cg, cb] = rgbDe(hashXY(x, y) % 5 ? COR.fus[1] : COR.fus[2]);
      w.cr[i] = cr; w.cg[i] = cg; w.cb[i] = cb; w.touch(x, y); this.raiz.add(i);
    }
  }
  // Sem w.poreVersion++: o cordão fino não fecha poro, e o mapa do ar (Water.markAir, o mundo inteiro)
  // seria refeito a cada passo da ponta.
  nasce(w, i, e, r, g, b) {
    const W = w.width, x = i % W, y = (i - x) / W;
    w.mat[i] = M.VIDA; w.sol[i] = this.d.sol; w.solk[i] = e; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.bio?.definir(i, 0, 0); w.bio?.definirEps(i, 0);
    this.cor(w, i, e, r, g, b);
  }
  cor(w, i, e, r, g, b) {
    const W = w.width;
    w.solk[i] = e; w.cr[i] = r; w.cg[i] = g; w.cb[i] = b; w.vcor[i] = vcorDe(e, r, g, b);
    w.touch(i % W, (i - i % W) / W);
  }
  some(w, i) {
    const W = w.width;
    if (w.mat[i] !== M.VIDA) return;
    w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.vcor[i] = 0;
    w.touch(i % W, (i - i % W) / W);
  }
  // No canal e debaixo d'água o cordão é pintado na parede (a célula sólida encostada): a passagem
  // da água não muda.
  pintar(w, i, r, g, b) {
    const W = w.width;
    let j = -1;
    for (const o of [W, -1, 1, -W]) { const q = i + o; if (q >= 0 && q < w.mat.length && this.d.solido[q] === 1 && w.mat[q] !== M.AR && w.mat[q] !== M.AGUA && w.mat[q] !== M.VIDA) { j = q; break; } }
    if (j < 0 || this.perdido[j]) return;
    if (!this.tinta.has(j)) this.tinta.set(j, [w.cr[j], w.cg[j], w.cb[j]]);
    this.pintadas.add(j);
    this.tingir(w, j, r, g, b);
  }
  tingir(w, j, r, g, b) {
    const W = w.width;
    if (w.cr[j] === r && w.cg[j] === g && w.cb[j] === b) return;
    w.cr[j] = r; w.cg[j] = g; w.cb[j] = b; w.touch(j % W, (j - j % W) / W);
  }
  // A língua que nasce em água: a água da célula troca com o ar acima da coluna (nada se perde).
  subir(w, i) {
    const W = w.width, x = i % W;
    let k = i;
    while (k - W >= 0 && w.mat[k - W] === M.AGUA) k -= W;
    const a = k - W;
    if (a < 0 || w.mat[a] !== M.AR) return false;
    w.mat[a] = M.AGUA; w.wat[a] = w.wat[i]; w.sol[a] = w.sol[i]; w.solk[a] = w.solk[i]; w.anchor[a] = 0; w.flags[a] = 0;
    w.vx[a] = w.vy[a] = 0; w.cr[a] = w.cr[i]; w.cg[a] = w.cg[i]; w.cb[a] = w.cb[i];
    w.mat[i] = M.AR; w.wat[i] = 0; w.sol[i] = w.solk[i] = 0;
    w.touch(x, (a - x) / W);
    return true;
  }
}

// A regra de hoje do que inibe o Fusarium (Recife.ambienteFusarium): pioverdina, ou Trichoderma ou
// Bacillus depositados, a até CG.INIBE_R. Aqui no mundo inteiro (não só na região ativa): a frente
// cresce com o relógio da fase, também longe do colêmbolo.
export function inibido(w, x, y) {
  const r = CG.INIBE_R, marca = w.cargas?.marca, W = w.width;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const a = x + dx, b = y + dy;
    if (a < 0 || b < 0 || a >= W || b >= w.height) continue;
    const j = b * W + a, m = w.mat[j];
    if (m === M.AGUA && w.sol[j] && w.solk[j] === SOL.PIOVERDINA) return true;
    if (m === M.VIDA && marca && marca[j] && marca[j] === w.solk[j] && (marca[j] === E.BACILLUS || marca[j] === E.TRICHODERMA)) return true;
  }
  return false;
}

// O gerador: o mapa do crescimento, a guia pela galeria até a língua, o crescimento e a língua como
// a chegada. g: a grade da fase (já com a água); no: a câmara-mãe; lingua: as células rente à lateral.
// Devolve os dados de FusarioGaleria, ou null se a frente não chega.
export function fusarioDaFase(g, no, lingua, lateralCel, funcaoAgua, sol) {
  const { W, H } = g, N = W * H;
  const solido = new Uint8Array(N), agua = new Uint8Array(N), alvo = new Uint8Array(N), semMarca = new Uint8Array(N);
  const passa = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const m = g.mat[i];
    passa[i] = m === M.AR || m === M.AGUA || m === M.VIDA ? 1 : 0;
    solido[i] = passa[i] ? 0 : 1;
    if (passa[i] && (m === M.AGUA || funcaoAgua(g.funcao[i]))) agua[i] = 1;
  }
  for (const i of lingua) { alvo[i] = 1; agua[i] = 0; }
  // A guia anda só por onde a ponta anda: até T.DMAX da superfície (no canal e na água, colada nela).
  const dSup = distancias({ W, H, solido });
  for (let i = 0; i < N; i++) if (passa[i] && dSup[i] > (agua[i] ? 1 : T.DMAX) && !alvo[i]) passa[i] = 0;
  for (const i of lateralCel) {
    const x = i % W, y = (i - x) / W;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < W && b < H) semMarca[b * W + a] = 1; }
  }
  const bfs = (fontes) => {
    const d = new Int32Array(N).fill(-1), q = [];
    for (const i of fontes) if (passa[i]) { d[i] = 0; q.push(i); }
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % W, y = (i - x) / W;
      for (const [dx, dy] of V8) {
        const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const j = b * W + a; if (d[j] < 0 && passa[j]) { d[j] = d[i] + 1; q.push(j); }
      }
    }
    return d;
  };
  const guia = bfs(lingua);
  // Origens: o chão da câmara, do meio para fora (3 pontos).
  const dentro = i => { const x = i % W, y = (i - x) / W; return ((x - no.x) / no.rx) ** 2 + ((y - no.y) / no.ry) ** 2 <= 1; };
  const chao = [];
  for (let i = W; i < N - W; i++) if (passa[i] && !agua[i] && solido[i + W] && dentro(i) && guia[i] >= 0) chao.push(i);
  if (!chao.length) return null;
  chao.sort((a, b) => Math.abs(a % W - no.x) - Math.abs(b % W - no.x) || a - b);
  const origens = [];
  for (const i of chao) {
    if (origens.some(o => Math.abs(o % W - i % W) < A.FUSARIO_ORIGEM_PERTO)) continue;
    origens.push(i); if (origens.length >= 3) break;
  }
  const doOrigem = bfs(origens), L = Math.min(...origens.map(i => guia[i]));
  const corredor = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (passa[i] && ((guia[i] >= 0 && doOrigem[i] >= 0 && guia[i] + doOrigem[i] <= L + A.FUSARIO_FOLGA) || dentro(i))) corredor[i] = 1;
  const camara = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (corredor[i] && dentro(i)) camara[i] = 1;
  const m = { W, H, solido, agua, corredor, guia, alvo, semMarca, camara };
  const h = crescer(m, (g.seed ^ 0x26f05a) >>> 0, { origens: origens.map(i => [i % W, (i - i % W) / W, -Math.PI / 2 + (i % W < no.x ? -1 : 1)]), livre: A.FUSARIO_LIVRE, puxa: A.FUSARIO_PUXA });
  if (h.chegada < 0) return null;
  // O começo da fase: o fim dos passos na câmara (dali a frente sai).
  const S0 = A.FUSARIO_LIVRE;
  // A língua: as células de antes, tomadas da chegada para os lados (pela vizinhança 8), em
  // FUSARIO_LINGUA_T tiques.
  const f = A.FUSARIO_CHEGADA * 60 * P.TICK_HZ / Math.max(1, h.chegada - S0);
  const passos = Math.max(1, Math.round(A.FUSARIO_LINGUA_T / f));
  const set = new Set(lingua), ordem = new Map();
  let ini = lingua[0];
  { const a = h.celulas[h.alvoEm]; if (a && set.has(a.y * W + a.x)) ini = a.y * W + a.x; else { let bd = 1e9; for (const i of lingua) { const d = Math.hypot(i % W - a.x, (i - i % W) / W - a.y); if (d < bd) { bd = d; ini = i; } } } }
  // Pedaços da língua separados (mais de 2 células) se ligam pela célula mais perto do que já cresceu.
  const fila = [ini], deQuem = new Map(); ordem.set(ini, 0);
  for (let q = 0; ; ) {
    for (; q < fila.length; q++) {
      const i = fila[q], x = i % W, y = (i - x) / W;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * W + x + dx; if (set.has(j) && !ordem.has(j)) { ordem.set(j, ordem.get(i) + 1); deQuem.set(j, i); fila.push(j); } }
    }
    let bj = -1, bi = -1, bd = 1e9;
    for (const j of lingua) {
      if (ordem.has(j)) continue;
      for (const i of fila) { const d = Math.hypot(j % W - i % W, (j - j % W) / W - (i - i % W) / W); if (d < bd) { bd = d; bj = j; bi = i; } }
    }
    if (bj < 0) break;
    ordem.set(bj, ordem.get(bi) + 1); deQuem.set(bj, bi); fila.push(bj);
  }
  // Cada célula da língua cresce da vizinha de onde a frente veio (a árvore do Lote 26): o que o
  // Trichoderma come na língua murcha o que estava adiante.
  const maxO = Math.max(1, ...ordem.values()), kChega = h.alvoEm, kDe = new Map();
  const iChega = h.celulas[kChega].y * W + h.celulas[kChega].x;
  kDe.set(iChega, kChega);
  for (const i of fila) {
    if (i === iChega) continue;
    const x = i % W, y = (i - x) / W, t = h.chegada + Math.round(passos * ordem.get(i) / maxO);
    const pai = kDe.get(deQuem.get(i)) ?? kChega, k = h.celulas.length;
    kDe.set(i, k);
    h.celulas.push({ k, x, y, t, p: h.celulas[kChega].p, dir: 0, veia: false, pai, agua: false, lingua: true });
  }
  const noCamara = h.celulas.filter(c => c.t <= S0 && dentro(c.y * W + c.x)).length;
  return { h, S0, f, sol, solido, agua, linguaPassos: passos, noCamara, origens, caminho: L };
}
