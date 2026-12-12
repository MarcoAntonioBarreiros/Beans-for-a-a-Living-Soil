import { M, P, HARD, SOL, ACARO as K, COLEMBOLO as KC, FEZES as KF, LAGO_VIVO } from './params.js';
import { AMBAR } from './sangue.js';
import { hash } from './rng.js';
import { KIND } from './particles.js';
import { FOGO } from './fogo.js';
import { Colembolo, CASCO, AR as COL_AR, MORTO as COL_MORTO } from './colembolo.js';
import { NADANDO as NEMA_NADANDO, COMENDO as NEMA_COMENDO, pontoDoCorpo } from './nematoide.js';
import { atras } from './fezes.js';

// E1 (Parte B) — o ácaro predador Gaeolaelaps (docs/alca-microbiana-e1.md, B1; corpo do lote 17).
// É um agente, como o colêmbolo: o casco é o mesmo disco (COLEMBOLO.RAIO) e as mesmas regras dizem o
// que é sólido (colembolo.js: bloq, ocupa, classe), então ele passa pelos mesmos poros. Não nada: só
// fica onde está seco e apoiado (chão de qualquer sólido; parede e teto ásperos), anda célula a
// célula por um caminho achado em largura pelas posições boas, e cai quando perde o apoio.
//
// Caça pela vibração (o colêmbolo diz o que fez no tique: passo, salto, pouso, tiro; colembolo.vibra):
// patrulha, vai até onde sentiu, para e tateia com o par I, e dá o bote na presa que encosta. O
// colêmbolo pego fica preso e é mordido até saltar (saltar solta; o bote em quem está no ar erra). Os
// nematoides que se mexem ele sente de perto e come inteiros (nematoides.comido). Foge do ácido, do
// fogo e da explosão; o ácido e a explosão ferem, o fogo mata; a explosão (o tiro de ar comprimido
// também) arremessa e atordoa.
//
// Livro do N: o que ele guarda (nitrogenio()) vem do nematoide comido ou entra ao comer o colêmbolo;
// sai nas fezes (fezes.js) e, morto, em faíscas de amônio.
//
// Tudo inteiro e por hash: a mesma semente e as mesmas entradas dão o mesmo ácaro.

export const PATRULHA = 0, CACA = 1, TATEIA = 2, BOTE = 3, SEGURA = 4, RECUA = 5, FOGE = 6, VOO = 7,
  ATORDOADO = 8, COME = 9, MORTO = 10;
export const NOME_ESTADO_ACARO = ['patrulha', 'caça', 'tateia', 'bote', 'segura', 'recua', 'foge', 'no ar',
  'atordoado', 'come', 'morto'];
// Apoio: 1 chão, 2 parede, 3 teto (0: nenhum).
export const CHAO = 1, PAREDE = 2, TETO = 3;

const ONE = 256, HALF = 128;
const R = KC.RAIO, RR = R * R + R;
const C = Colembolo.prototype;
// A geometria do colêmbolo (o mesmo casco, o mesmo "o que é sólido").
const GEO = { caindo: C.caindo, bloq: C.bloq, ocupa: C.ocupa, classe: C.classe, aguaEm: C.aguaEm, aguaNoCasco: C.aguaNoCasco };
const DISCO = CASCO;
// Em volta do casco, até 2 células (para sentir ácido).
const ANEL = [];
for (let dy = -R - 2; dy <= R + 2; dy++) for (let dx = -R - 2; dx <= R + 2; dx++) {
  const d2 = dx * dx + dy * dy;
  if (d2 > RR && d2 <= (R + 2) * (R + 2) + R) ANEL.push(dx, dy);
}
const V8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const sign = v => (v > 0) - (v < 0);
const SOLIDO = 2, AGUA = 4;
// Dentro do mundo, longe da borda (o casco cabe), mesmo fora da região ativa.
const noMundo = (w, x, y) => x >= R + 1 && x < w.width - R - 1 && y >= w.top + R + 1 && y < w.top + w.height - R - 1;

// Busca pelos poros numa caixa em volta de um ponto, com o que já se sabe das células e das posições
// guardado só durante a busca (o mundo muda de um tique para o outro).
class Busca {
  constructor() {
    const L = 2 * K.CAIXA + 1, CL = L + 2 * (R + 1);
    this.L = L; this.CL = CL;
    this.pos = new Uint8Array(L * L);       // 0 não sei, 1 boa, 2 ruim, 3 livre mas molhada
    this.cel = new Uint8Array(CL * CL);     // 1 sei, | SOLIDO, | AGUA
    this.dist = new Int32Array(L * L);
    this.pai = new Int32Array(L * L);
    this.fila = new Int32Array(L * L);
    this.x0 = this.y0 = 0;
  }
  abrir(cx, cy) {
    this.x0 = cx - K.CAIXA; this.y0 = cy - K.CAIXA;
    this.pos.fill(0); this.cel.fill(0);
  }
  celula(w, x, y) {
    const qx = x - this.x0 + R + 1, qy = y - this.y0 + R + 1, CL = this.CL;
    const dentro = qx >= 0 && qy >= 0 && qx < CL && qy < CL, q = qy * CL + qx;
    if (dentro && this.cel[q]) return this.cel[q];
    let f = 1;
    if (GEO.bloq(w, x, y)) f |= SOLIDO;
    else if (w.mat[w.index(x, y)] === M.AGUA) f |= AGUA;
    if (dentro) this.cel[q] = f;
    return f;
  }
  ocupa(w, x, y) {
    for (let k = 0; k < DISCO.length; k += 2) if (this.celula(w, x + DISCO[k], y + DISCO[k + 1]) & SOLIDO) return true;
    return false;
  }
  // 1 boa (livre, seca e apoiada), 2 ruim, 3 livre e apoiada mas molhada.
  estado(w, x, y) {
    const qx = x - this.x0, qy = y - this.y0, L = this.L;
    const dentro = qx >= 0 && qy >= 0 && qx < L && qy < L, p = qy * L + qx;
    if (dentro && this.pos[p]) return this.pos[p];
    let agua = 0, e = 0;
    for (let k = 0; k < DISCO.length; k += 2) {
      const f = this.celula(w, x + DISCO[k], y + DISCO[k + 1]);
      if (f & SOLIDO) { e = 2; break; }
      if (f & AGUA) agua++;
    }
    if (!e) e = !this.apoio(w, x, y) ? 2 : agua > K.AGUA_MAX || (this.celula(w, x, y) & AGUA) ? 3 : 1;
    if (dentro) this.pos[p] = e;
    return e;
  }
  // Apoio da posição livre (x, y): {tipo, lado} (lado da parede: 1 direita, -1 esquerda), ou 0.
  apoio(w, x, y) {
    if (this.ocupa(w, x, y + 1)) return CHAO;
    for (const L of [1, -1]) if (this.ocupa(w, x + L, y) && GEO.classe(w, x, y, L, 0) === 1) return PAREDE * L;
    if (this.ocupa(w, x, y - 1) && GEO.classe(w, x, y, 0, -1) === 1) return TETO;
    return 0;
  }
  // Em largura a partir de (sx, sy), pelas posições boas (com `molhadas`, também pelas molhadas), até
  // `escolher` decidir: escolher(x, y, dist) devolve um número (quanto maior, melhor; Infinity para
  // parar já) ou -Infinity (não serve). Devolve o caminho até a melhor (Int32Array de x, y, sem o
  // início) ou null.
  buscar(w, sx, sy, escolher, molhadas = false, max = K.BUSCA, longe = Infinity) {
    this.abrir(sx, sy);
    const L = this.L, { dist, pai, fila } = this;
    dist.fill(-1);
    const s = K.CAIXA * L + K.CAIXA;
    dist[s] = 0; pai[s] = -1;
    let a = 0, b = 0, melhor = -1, nota = -Infinity;
    fila[b++] = s;
    while (a < b && a < max) {
      const p = fila[a++], qx = p % L, qy = (p - qx) / L, x = this.x0 + qx, y = this.y0 + qy;
      if (p !== s) {
        const v = escolher(x, y, dist[p]);
        if (v > nota) { nota = v; melhor = p; if (v === Infinity) break; }
      }
      for (const [dx, dy] of V8) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= L || ny >= L) continue;
        const n = ny * L + nx;
        if (dist[n] !== -1 || dist[p] >= longe) continue;
        const e = this.estado(w, this.x0 + nx, this.y0 + ny);
        if (e !== 1 && !(molhadas && e === 3)) { dist[n] = -2; continue; }
        dist[n] = dist[p] + 1; pai[n] = p; fila[b++] = n;
      }
    }
    if (melhor < 0) return null;
    let n = 0;
    for (let p = melhor; p !== s; p = pai[p]) n++;
    const rota = new Int32Array(2 * n);
    for (let p = melhor, k = n - 1; p !== s; p = pai[p], k--) { rota[2 * k] = this.x0 + p % L; rota[2 * k + 1] = this.y0 + Math.floor(p / L); }
    return rota;
  }
}

export class Acaros {
  // op.lista (bancada): [{x, y}]; op.fase: povoa a fase com ACARO.N, longe de op.longe ({x, y}).
  constructor(w, op = {}) {
    this.lista = [];
    this.serial = 0;
    this.explosoes = [];
    this.busca = new Busca();
    this.colembolo = null; this.nematoides = null; this.alca = null; this.fezes = null;
    this.fase = !!op.fase;
    this.agenda = [];
    this.contas = { botes: 0, mordidas: 0, colembolos: 0, nematoides: 0, mortos: 0, fugas: 0 };
    if (op.lista) {
      // Bancada: um ácaro já alimentado traz N (entra no livro) e o intestino cheio.
      for (const p of op.lista) {
        const a = this.novo(w, p.x, p.y);
        if (!a) continue;
        a.n = p.n ?? 0; a.intestino = p.intestino ?? 0; a.ultimaFezes = w.tick - KF.MIN;
        if (a.n && w.nitro) w.nitro.entrou += a.n;
      }
      return;
    }
    if (this.fase) for (let k = 0; k < K.N; k++) this.nascer(w, op.longe ?? null, k);
  }
  // Um ácaro na posição boa mais perto de (x, y) (a até 12 células); null se não houver.
  novo(w, x, y) {
    const B = this.busca;
    B.abrir(x, y);
    let p = null;
    for (let d = 0; d <= 12 && !p; d++) for (let dy = -d; dy <= d && !p; dy++) for (let dx = -d; dx <= d; dx += Math.abs(dy) === d ? 1 : 2 * d || 1) {
      if (noMundo(w, x + dx, y + dy) && B.estado(w, x + dx, y + dy) === 1) { p = [x + dx, y + dy]; break; }
    }
    if (!p) return null;
    const id = this.serial++, h = hash(w.seed, id, 0, 540);
    const a = { id, x: p[0] * ONE + HALF, y: p[1] * ONE + HALF, vx: 0, vy: 0, estado: PATRULHA, lado: h & 1 ? 1 : -1,
      apoio: CHAO, parede: 1, vert: -1, odo: 0, passo: 0, rota: null, ri: 0, troca: 0, alvo: null, presa: null, perigo: null,
      tempo: 0, desde: w.tick, saciado: 0, medo: null, semRota: false, arremessado: false, integ: K.VIDA_MAX, causa: '', n: 0,
      intestino: 0, ultimaFezes: w.tick, morto: 0, fim: false };
    a.apoio = this.apoioDe(w, p[0], p[1]) || CHAO;
    this.lista.push(a);
    return a;
  }
  // Fase: um ácaro numa posição boa, sobre chão, a pelo menos LONGE células de `longe` e a 160 dos
  // outros; procurado por hash (n: qual nascimento).
  nascer(w, longe, n) {
    const W = w.width, sup = w.g4?.faixas?.superficie;
    for (let t = 0; t < 6000; t++) {
      const x = 16 + hash(w.seed, t, 2 * n + 1, 541) % (W - 32);
      const y0 = sup ? sup[x] + 24 : w.top + 24, y1 = w.top + w.height - 40;
      if (y1 <= y0) continue;
      const y = y0 + hash(w.seed, t, 2 * n + 2, 541) % (y1 - y0);
      if (longe && (x - longe.x) ** 2 + (y - longe.y) ** 2 < K.LONGE * K.LONGE) continue;
      if (this.lista.some(o => ((o.x >> 8) - x) ** 2 + ((o.y >> 8) - y) ** 2 < 160 * 160)) continue;
      this.busca.abrir(x, y);
      if (this.busca.estado(w, x, y) !== 1 || this.busca.apoio(w, x, y) !== CHAO) continue;
      return this.novo(w, x, y);
    }
    return null;
  }
  apoioDe(w, x, y) { this.busca.abrir(x, y); return this.busca.apoio(w, x, y); }
  // A explosão avisa no mesmo tique (particles.aoExplodir); o efeito sai no tique dos ácaros.
  explosao(x, y, e, r) { this.explosoes.push(x, y, e, r); }
  // N guardado (para o livro do N).
  nitrogenio() { let t = 0; for (const a of this.lista) t += a.n; return t; }
  vivos() { return this.lista.filter(a => a.estado !== MORTO); }
  // Os cascos (para as fezes não nascerem dentro deles): {cx, cy}.
  corpos() { return this.lista.map(a => ({ cx: a.x >> 8, cy: a.y >> 8 })); }

  run(w) {
    for (const a of this.lista) this.um(w, a);
    this.explosoes.length = 0;
    if (this.lista.some(a => a.fim)) {
      for (const a of this.lista) if (a.fim && this.fase) this.agenda.push(w.tick + K.RENASCE);
      this.lista = this.lista.filter(a => !a.fim);
    }
    // Fase: o que morreu volta, longe do colêmbolo.
    for (let k = 0; k < this.agenda.length; k++) {
      if (this.agenda[k] > w.tick) continue;
      const c = this.colembolo;
      if (this.nascer(w, c ? { x: c.cx, y: c.cy } : null, this.serial + 7)) { this.agenda.splice(k, 1); k--; }
      else this.agenda[k] = w.tick + 300;
    }
  }

  um(w, a) {
    const cx = a.x >> 8, cy = a.y >> 8;
    // Fora da região ativa, fica parado, como o resto do mundo.
    if (!w.inside(cx, cy)) return;
    if (a.estado === MORTO) { this.cadaver(w, a); return; }
    this.perigos(w, a);
    if (a.estado === MORTO) return;
    if (a.integ <= 0) { this.morrer(w, a, a.causa || 'ferimentos'); return; }
    if (a.estado === VOO) { this.voar(w, a); return; }
    const B = this.busca;
    B.abrir(cx, cy);
    // Nunca dentro de sólido: sai para a posição livre mais perto (a minhoca passou, a argila inchou).
    if (B.ocupa(w, cx, cy)) { if (!this.desencaixar(w, a)) return; }
    const x = a.x >> 8, y = a.y >> 8;
    const ap = B.apoio(w, x, y);
    // Sem apoio: cai.
    if (!ap) { this.soltar(a); a.estado = VOO; a.vx = a.vy = 0; a.arremessado = false; return; }
    a.apoio = Math.abs(ap) === PAREDE ? PAREDE : ap; a.parede = ap === -PAREDE ? -1 : 1;
    // Na água: debaixo d'água boia (sobe uma célula a cada 2 tiques); molhado, sai para o seco.
    if (B.celula(w, x, y) & AGUA) {
      this.soltar(a);
      if (w.tick & 1 && !B.ocupa(w, x, y - 1)) a.y -= ONE;
      return;
    }
    if (B.estado(w, x, y) === 3) {
      if (a.estado !== FOGE || !a.rota) { this.soltar(a); a.estado = FOGE; a.tempo = K.FOGE; a.rota = B.buscar(w, x, y, (qx, qy) => B.estado(w, qx, qy) === 1 ? Infinity : -Infinity, true); a.ri = 0; }
      this.andar(w, a, K.FOGE_V);
      return;
    }
    this.digerir(w, a);
    if (a.saciado > 0) a.saciado--;
    this.sentir(w, a);
    switch (a.estado) {
      case PATRULHA: this.patrulhar(w, a); break;
      case CACA: this.cacar(w, a); break;
      case TATEIA: this.tatear(w, a); break;
      case BOTE: this.bote(w, a); break;
      case SEGURA: this.segurar(w, a); break;
      case RECUA: if (--a.tempo <= 0) this.depois(w, a); break;
      case COME: if (--a.tempo <= 0) { a.estado = PATRULHA; a.rota = null; } break;
      case FOGE: this.fugir(w, a); break;
      case ATORDOADO: if (--a.tempo <= 0) this.correr(w, a, a.perigo); break;
    }
  }

  // ---------- Sentidos ----------
  sentir(w, a) {
    if (a.saciado || a.estado === FOGE || a.estado === ATORDOADO || a.estado === COME) return;
    const cx = a.x >> 8, cy = a.y >> 8, c = this.colembolo;
    // O colêmbolo: pela vibração (o alcance depende do que ele fez) ou, parado, só encostado (o par I
    // toca nele a até ENCOSTA células).
    if (c && c.modo !== COL_MORTO) {
      const alc = c.vibra ? K.VIBRA[c.vibra] ?? 0 : c.modo !== COL_AR ? K.ENCOSTA : 0, dx = c.cx - cx, dy = c.cy - cy;
      if (dx * dx + dy * dy <= alc * alc) a.alvo = { x: c.cx, y: c.cy, t: w.tick, col: true };
    }
    // Os nematoides que se mexem, de perto (a vibração do colêmbolo manda mais).
    const nm = this.nematoides;
    if (nm && (w.tick + a.id) % 6 === 0 && !(a.alvo?.col && w.tick - a.alvo.t < 60)) {
      let melhor = null, md = K.NEMA_SENTE * K.NEMA_SENTE + 1;
      for (const n of nm.lista) {
        if (n.voo || (n.estado !== NEMA_NADANDO && n.estado !== NEMA_COMENDO)) continue;
        const d2 = (n.x - cx) ** 2 + (n.y - cy) ** 2;
        if (d2 < md) { md = d2; melhor = n; }
      }
      if (melhor) a.alvo = { x: melhor.x, y: melhor.y, t: w.tick, col: false, nema: melhor.id };
    }
  }
  // A presa encostada (a até `r` células): o colêmbolo (fora do ar) ou o corpo de um nematoide.
  presaPerto(a, r) {
    const cx = a.x >> 8, cy = a.y >> 8, c = this.colembolo;
    if (c && c.modo !== COL_MORTO && c.modo !== COL_AR && (c.cx - cx) ** 2 + (c.cy - cy) ** 2 <= r * r) return { col: true };
    if (this.nematoides) {
      let melhor = null, md = r * r + 1;
      for (const n of this.nematoides.lista) {
        if (n.voo) continue;
        const d2 = pontoDoCorpo(n, cx, cy)[2];
        if (d2 < md) { md = d2; melhor = n; }
      }
      if (melhor) return { col: false, nema: melhor.id };
    }
    return null;
  }
  // Onde está a presa: o centro do colêmbolo ou o ponto do corpo do nematoide mais perto do ácaro.
  posPresa(p, a) {
    if (p.col) { const c = this.colembolo; return c && c.modo !== COL_MORTO ? [c.cx, c.cy] : null; }
    const n = this.nematoides?.lista.find(o => o.id === p.nema);
    return n ? pontoDoCorpo(n, a.x >> 8, a.y >> 8) : null;
  }

  // ---------- Estados ----------
  patrulhar(w, a) {
    if (a.alvo && w.tick - a.alvo.t <= K.ESQUECE && !a.saciado) { a.estado = CACA; a.rota = null; this.cacar(w, a); return; }
    const cx = a.x >> 8, cy = a.y >> 8;
    // Rota nova ao chegar (sem rota e sem destino, espera a troca para buscar de novo) ou na troca.
    const acabou = !a.rota || a.ri >= a.rota.length >> 1;
    if ((acabou && !(a.semRota && w.tick < a.troca)) || w.tick >= a.troca) {
      const h = hash(w.seed, w.tick, a.id, 542), R2 = K.PATRULHA_R;
      // Um ponto a até PATRULHA_R pelos poros: o de nota maior entre os que estão entre metade e o todo;
      // num canto pequeno (nada tão longe), o mais longe que houver.
      const m = a.medo && w.tick < a.medo.ate ? a.medo : null, MR = K.MEDO_R * K.MEDO_R;
      // Com medo, longe do lugar do perigo; se tudo em volta é perto dele, o mais longe.
      a.rota = this.busca.buscar(w, cx, cy, (x, y, d) => {
        if (d < R2 >> 1) return d - 8192;
        const e = m ? (x - m.x) ** 2 + (y - m.y) ** 2 : MR;
        return e < MR ? e - MR - 1024 : hash(h, x, y, 543) & 1023;
      }, false, K.BUSCA, R2);
      a.ri = 0; a.semRota = !a.rota; a.troca = w.tick + (a.rota ? K.PATRULHA_T : 30);
    }
    if (!this.andar(w, a, K.PATRULHA_V)) a.troca = Math.min(a.troca, w.tick + 30);
  }
  cacar(w, a) {
    const al = a.alvo;
    if (!al || w.tick - al.t > K.ESQUECE || a.saciado) { a.alvo = null; a.estado = PATRULHA; a.rota = null; return; }
    const cx = a.x >> 8, cy = a.y >> 8, d2 = (al.x - cx) ** 2 + (al.y - cy) ** 2;
    if (d2 <= K.CHEGA * K.CHEGA) { this.tatear(w, a, true); return; }
    if (!a.rota || (w.tick + a.id) % K.ROTA === 0) { a.rota = this.rumo(w, a, al.x, al.y); a.ri = 0; }
    // Chegou ao mais perto que dá: tateia ali.
    if (!this.andar(w, a, K.CACA_V)) this.tatear(w, a, true);
  }
  // Caminho até a posição boa mais perto de (tx, ty) (para no primeiro a até 2 células).
  rumo(w, a, tx, ty, max = K.BUSCA) {
    return this.busca.buscar(w, a.x >> 8, a.y >> 8, (x, y, d) => {
      const e = (x - tx) ** 2 + (y - ty) ** 2;
      return e <= 4 ? Infinity : -e * 64 - d;
    }, false, max);
  }
  tatear(w, a, comeca = false) {
    if (comeca) { a.estado = TATEIA; a.tempo = K.TATEIA; a.desde = w.tick; a.rota = null; a.passo = 0; }
    const cx = a.x >> 8, al = a.alvo;
    const p = this.presaPerto(a, K.TOQUE);
    if (p) {
      const q = this.posPresa(p, a);
      if (q && q[0] !== cx) a.lado = sign(q[0] - cx);
      if (w.tick - a.desde >= K.TATEIA_MIN) {
        a.estado = BOTE; a.presa = p; a.tempo = K.BOTE_T; a.rota = null; a.passo = 0;
        this.contas.botes++;
        this.bote(w, a);
      }
      return;
    }
    if (al && al.x !== cx) a.lado = sign(al.x - cx);
    // Sentiu de novo, mais longe: volta a ir atrás.
    if (al && al.t === w.tick && (al.x - cx) ** 2 + (al.y - (a.y >> 8)) ** 2 > K.CHEGA * K.CHEGA) { a.estado = CACA; a.rota = null; return; }
    if (--a.tempo <= 0) { a.alvo = null; a.estado = PATRULHA; a.rota = null; }
  }
  bote(w, a) {
    const q = this.posPresa(a.presa, a), c = this.colembolo;
    if (!q || (a.presa.col && c.modo === COL_AR)) { this.recuar(a); return; }
    if (!a.rota || (w.tick - a.desde) % 3 === 0) { a.rota = this.rumo(w, a, q[0], q[1], 1500); a.ri = 0; }
    if (this.pegar(w, a)) return;
    this.andar(w, a, K.BOTE_V, () => this.pegar(w, a));
    if (a.estado === BOTE && --a.tempo <= 0) this.recuar(a);
  }
  // Encostou na presa: o colêmbolo fica preso e leva o bote; o nematoide é comido. true se pegou.
  pegar(w, a) {
    if (a.estado !== BOTE) return true;
    const cx = a.x >> 8, cy = a.y >> 8;
    if (a.presa.col) {
      const c = this.colembolo;
      if (!c || c.modo === COL_AR || c.modo === COL_MORTO) return false;
      if ((c.cx - cx) ** 2 + (c.cy - cy) ** 2 > K.CONTATO * K.CONTATO) return false;
      a.estado = SEGURA; a.desde = w.tick; a.rota = null; a.passo = 0;
      if (c.cx !== cx) a.lado = sign(c.cx - cx);
      c.preso = 2; c.mordida(w, K.BOTE_DANO);
      this.contas.mordidas++;
      return true;
    }
    const nm = this.nematoides, n = nm?.lista.find(o => o.id === a.presa.nema);
    const q = n && pontoDoCorpo(n, cx, cy);
    if (!q || q[2] > K.PEGA_NEMA * K.PEGA_NEMA) return false;
    if (q[0] !== cx) a.lado = sign(q[0] - cx);
    a.n += nm.comido(w, n);
    a.intestino += KF.COME_NEMA;
    a.saciado = K.SACIADO_NEMA; a.alvo = null; a.presa = null;
    a.estado = COME; a.tempo = K.COME; a.rota = null; a.passo = 0;
    this.contas.nematoides++;
    return true;
  }
  segurar(w, a) {
    const c = this.colembolo, cx = a.x >> 8, cy = a.y >> 8;
    if (!c) { this.recuar(a); return; }
    if (c.modo === COL_MORTO) {
      // Comeu o colêmbolo.
      const n = K.N_COLEMBOLO;
      a.n += n; if (w.nitro) w.nitro.entrou += n;
      a.intestino += KF.COME_COL;
      a.saciado = K.SACIADO; a.alvo = null; a.presa = null;
      a.estado = COME; a.tempo = K.COME;
      this.contas.colembolos++;
      return;
    }
    if (c.modo === COL_AR || (c.cx - cx) ** 2 + (c.cy - cy) ** 2 > (K.CONTATO + 4) ** 2) { this.recuar(a); return; }
    c.preso = 2;
    if ((w.tick - a.desde) % K.MORDE === 0 && w.tick > a.desde) { c.mordida(w, K.MORDE_DANO); this.contas.mordidas++; }
  }
  recuar(a) { a.estado = RECUA; a.tempo = K.RECUA; a.rota = null; a.passo = 0; a.presa = null; }
  // Depois de recuar: tateia de novo se ainda sente; senão, patrulha.
  depois(w, a) {
    if (a.alvo && w.tick - a.alvo.t <= K.ESQUECE && !a.saciado) this.tatear(w, a, true);
    else { a.estado = PATRULHA; a.rota = null; }
  }
  // Foge de (px, py): para a posição boa mais longe dele (a até 60 passos).
  correr(w, a, perigo) {
    this.soltar(a);
    a.estado = FOGE; a.tempo = K.FOGE; a.passo = 0; a.alvo = null; a.presa = null;
    const cx = a.x >> 8, cy = a.y >> 8, [px, py] = perigo ?? [cx, cy];
    a.medo = { x: px, y: py, ate: w.tick + K.MEDO };
    a.rota = this.busca.buscar(w, cx, cy, (x, y) => (x - px) ** 2 + (y - py) ** 2, false, 4000, 60);
    a.ri = 0;
    this.contas.fugas++;
  }
  fugir(w, a) {
    const andou = this.andar(w, a, K.FOGE_V);
    if (--a.tempo <= 0 || !andou) { a.estado = PATRULHA; a.rota = null; a.perigo = null; }
  }
  // Solta o colêmbolo, se estava segurando.
  soltar(a) {
    if (a.estado === SEGURA && this.colembolo) this.colembolo.preso = 0;
  }

  // Anda pela rota a v/256 de célula por tique. `parar()` a cada passo (o bote: pegou). false se não
  // tem mais para onde ir.
  andar(w, a, v, parar = null) {
    if (!a.rota || a.ri >= a.rota.length >> 1) { a.passo = 0; return false; }
    a.passo += v;
    const B = this.busca;
    while (a.passo >= ONE) {
      if (a.ri >= a.rota.length >> 1) { a.passo = 0; return false; }
      const nx = a.rota[2 * a.ri], ny = a.rota[2 * a.ri + 1], cx = a.x >> 8, cy = a.y >> 8;
      B.abrir(cx, cy);
      if (B.estado(w, nx, ny) !== 1 && !(a.estado === FOGE && B.estado(w, nx, ny) === 3)) { a.rota = null; a.passo = 0; return false; }
      a.passo -= ONE;
      if (nx !== cx) a.lado = sign(nx - cx);
      if (ny !== cy) a.vert = sign(ny - cy);
      a.x = nx * ONE + HALF; a.y = ny * ONE + HALF; a.odo++; a.ri++;
      const ap = B.apoio(w, nx, ny);
      if (ap) { a.apoio = Math.abs(ap) === PAREDE ? PAREDE : ap; a.parede = ap === -PAREDE ? -1 : 1; }
      if (parar && parar()) { a.passo = 0; break; }
    }
    return true;
  }

  // ---------- No ar ----------
  voar(w, a) {
    a.vy = Math.min(K.VMAX, a.vy + K.G);
    a.vx = Math.max(-K.VMAX, Math.min(K.VMAX, a.vx));
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(a.vx), Math.abs(a.vy)) / ONE));
    let cx = a.x >> 8, cy = a.y >> 8;
    for (let s = 1; s <= n; s++) {
      const nx = a.x + Math.trunc(a.vx * s / n) - Math.trunc(a.vx * (s - 1) / n);
      const ny = a.y + Math.trunc(a.vy * s / n) - Math.trunc(a.vy * (s - 1) / n);
      const ncx = nx >> 8, ncy = ny >> 8;
      if (ncx === cx && ncy === cy) { a.x = nx; a.y = ny; continue; }
      let bx = false, by = false;
      if (GEO.ocupa(w, ncx, ncy)) {
        bx = ncx !== cx && GEO.ocupa(w, ncx, cy);
        by = ncy !== cy && GEO.ocupa(w, cx, ncy);
        if (!bx && !by) { bx = ncx !== cx; by = ncy !== cy; }
      }
      if (bx || by) {
        a.x = cx * ONE + HALF; a.y = cy * ONE + HALF;
        if (by && a.vy > 0) { this.pousar(w, a); return; }
        if (bx) a.vx = 0;
        if (by) a.vy = 0;
        return;
      }
      a.x = nx; a.y = ny; cx = ncx; cy = ncy;
      // Caiu na água: para ali (e boia).
      if (GEO.aguaEm(w, cx, cy)) { this.pousar(w, a); return; }
    }
  }
  pousar(w, a) {
    a.vx = a.vy = 0; a.rota = null; a.passo = 0;
    if (a.arremessado) { a.arremessado = false; a.estado = ATORDOADO; a.tempo = K.ATORDOA; }
    else a.estado = a.alvo ? CACA : PATRULHA;
  }

  // ---------- Perigos ----------
  perigos(w, a) {
    const cx = a.x >> 8, cy = a.y >> 8;
    // Explosões deste tique: a energia que chega (a mesma queda e o mesmo bloqueio do colêmbolo).
    for (let k = 0; k < this.explosoes.length; k += 4) {
      const x0 = this.explosoes[k], y0 = this.explosoes[k + 1], e0 = this.explosoes[k + 2], raio = this.explosoes[k + 3];
      const alc = (raio * K.EXPLO_ALCANCE) >> 8, dx = cx - x0, dy = cy - y0, d2 = dx * dx + dy * dy;
      if (d2 > alc * alc) {
        // De longe ele só sente, e foge.
        if (d2 <= (raio * K.EXPLO_SENTE) ** 2 && a.estado !== VOO) this.correr(w, a, [x0, y0]);
        continue;
      }
      const d16 = Math.round(Math.sqrt(d2) * 16);
      let e = Math.floor(e0 * (alc * 16 - d16) / (alc * 16));
      let ax = x0, ay = y0;
      const sx = sign(dx), sy = sign(dy), adx = Math.abs(dx), ady = -Math.abs(dy);
      let err = adx + ady;
      while ((ax !== cx || ay !== cy) && e > 0) {
        const e2 = 2 * err;
        if (e2 >= ady) { err += ady; ax += sx; }
        if (e2 <= adx) { err += adx; ay += sy; }
        if (ax === cx && ay === cy) break;
        if (w.inside(ax, ay)) e -= Math.min(255, HARD[w.mat[w.index(ax, ay)]]) * P.EXPLO_BLOCK;
      }
      if (e <= 0) { if (a.estado !== VOO) this.correr(w, a, [x0, y0]); continue; }
      if (e > K.EXPLO_DANO_MIN) { a.integ -= (e - K.EXPLO_DANO_MIN) * K.EXPLO_DANO; a.causa = 'explosão'; }
      const v = e * K.EXPLO_EMPURRA, len = Math.max(16, d16);
      const ux = d2 ? Math.trunc(dx * 16 * v / len) : 0, uy = d2 ? Math.trunc(dy * 16 * v / len) : 0;
      this.soltar(a);
      a.estado = VOO; a.arremessado = true; a.rota = null; a.passo = 0; a.alvo = null; a.presa = null;
      a.perigo = [x0, y0];
      let vx = a.vx + ux, vy = a.vy + uy - K.EXPLO_SOBE;
      const n2 = vx * vx + vy * vy;
      if (n2 > K.VMAX * K.VMAX) { const nn = Math.sqrt(n2); vx = Math.trunc(vx * K.VMAX / nn); vy = Math.trunc(vy * K.VMAX / nn); }
      a.vx = vx; a.vy = vy;
    }
    if (a.estado === VOO && a.integ > 0) return;
    // Fogo no casco: morre. Perto: foge. Ácido encostado: fere e foge.
    const fogo = w.fire;
    let acido = null;
    for (let k = 0; k < DISCO.length; k += 2) {
      const x = cx + DISCO[k], y = cy + DISCO[k + 1];
      if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) continue;
      const i = w.index(x, y);
      if (fogo && fogo.heat[i] > K.FOGO_MATA && fogo.kind[i] !== FOGO.FATUO) { this.morrer(w, a, 'fogo'); return; }
      if (!acido && w.mat[i] === M.AGUA && w.solk[i] === SOL.ACIDO && w.sol[i] > 0) acido = [x, y];
    }
    for (let k = 0; k < ANEL.length && !acido; k += 2) {
      const x = cx + ANEL[k], y = cy + ANEL[k + 1];
      if (!GEO.aguaEm(w, x, y)) continue;
      const i = w.index(x, y);
      if (w.solk[i] === SOL.ACIDO && w.sol[i] > 0) acido = [x, y];
    }
    const pt = w.parts;
    if (pt && !acido) for (let k = 0; k < pt.n; k++) {
      if (pt.kind[k] !== KIND.MATERIA || pt.solk[k] !== SOL.ACIDO || !pt.sol[k]) continue;
      const px = pt.x[k] >> 8, py = pt.y[k] >> 8;
      if (Math.abs(px - cx) <= R + 1 && Math.abs(py - cy) <= R + 1) { acido = [px, py]; break; }
    }
    if (acido) {
      a.integ -= K.ACIDO_DANO; a.causa = 'ácido';
      if (a.estado !== FOGE && a.estado !== VOO) this.correr(w, a, acido);
      return;
    }
    if (fogo && a.estado !== FOGE) {
      const F = K.FOGO_SENTE, o = (w.tick + a.id) & 1;
      for (let dy = -F + o; dy <= F; dy += 2) for (let dx = -F + o; dx <= F; dx += 2) {
        const x = cx + dx, y = cy + dy;
        if (!w.inside(x, y)) continue;
        const i = w.index(x, y);
        if (fogo.heat[i] > K.FOGO_CALOR && fogo.kind[i] !== FOGO.FATUO) { this.correr(w, a, [x, y]); return; }
      }
    }
  }
  morrer(w, a, causa) {
    if (a.estado === MORTO) return;
    this.soltar(a);
    // Lago vivo, Parte 3: morto pela explosão, estoura em sangue âmbar (para longe dela).
    if (causa === 'explosão' && this.sangue) {
      const o = a.perigo ?? [null, null];
      this.sangue.estouro(w, a.x >> 8, a.y >> 8, LAGO_VIVO.SANGUE.GOTAS_ACARO, AMBAR, o[0], o[1]);
    }
    a.estado = MORTO; a.causa = causa; a.integ = 0; a.morto = K.MORTO; a.rota = null; a.vx = a.vy = 0;
    a.alvo = null; a.presa = null;
    this.contas.mortos++;
  }
  // O corpo cai (se não tem apoio) e some depois de MORTO tiques; o N dele sai em faíscas de amônio.
  cadaver(w, a) {
    const cx = a.x >> 8, cy = a.y >> 8;
    if (!GEO.ocupa(w, cx, cy + 1) && !GEO.aguaEm(w, cx, cy + R + 1) && !GEO.aguaEm(w, cx, cy)) a.y += ONE;
    if (--a.morto > 0) return;
    if (a.n && this.alca) this.alca.excretar(w, a.x, a.y, a.n, 900 + a.id);
    a.n = 0; a.fim = true;
  }
  // Para a posição livre mais perto (anéis até 24 células). false se não há (fica onde está).
  desencaixar(w, a) {
    const cx = a.x >> 8, cy = a.y >> 8, B = this.busca;
    for (let d = 1; d <= 24; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx += Math.abs(dy) === d ? 1 : 2 * d) {
      if (B.ocupa(w, cx + dx, cy + dy)) continue;
      this.soltar(a);
      a.x = (cx + dx) * ONE + HALF; a.y = (cy + dy) * ONE + HALF; a.rota = null; a.passo = 0;
      return true;
    }
    return false;
  }

  // ---------- Fezes ----------
  digerir(w, a) {
    a.intestino += KF.BASE_ACARO;
    if (a.intestino < 1024 || w.tick - a.ultimaFezes < KF.MIN || !this.fezes) return;
    if (a.estado === BOTE || a.estado === SEGURA) return;
    const n = Math.min(a.n, Math.ceil(a.n * 1024 / a.intestino));
    if (this.fezes.soltar(w, a.x >> 8, a.y >> 8, atras(R, a.lado), n, 'acaro')) {
      a.n -= n; a.intestino -= 1024; a.ultimaFezes = w.tick;
    }
  }
}
