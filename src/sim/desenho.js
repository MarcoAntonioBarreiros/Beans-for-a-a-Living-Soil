// Os três tiros do colêmbolo, cada um com a sua cara (Marco, 12/12/2026). Partículas só de desenho:
// andam pelo mundo de verdade (batem na parede, no teto e no chão, grudam, escorrem, pingam, quicam,
// pela forma real da caverna a cada tique), mas nunca o escrevem. Não entram no livro-caixa, não
// reagem, não molham, não colonizam e não tiram vaga nem número de série das partículas de verdade;
// por isso o mundo fica idêntico com o desenho ligado ou desligado (tests/desenho.test.js). A matéria
// de cada tiro é a de sempre. Os números estão em params.js: EFEITO_QUENTE, TIRO_AR, ESPIRRO, ESPOROS.
import { M, P, EFEITO_QUENTE as EQ, TIRO_AR as TA, ESPIRRO as ES, ESPOROS as EP } from './params.js';
import { hash } from './rng.js';

export const FX = Object.freeze({ AGUA: 1, ACIDO: 2, POEIRA: 3, BRASA: 4, TINTA: 5, BOLHA: 6, CARVAO: 7, PEDACO: 8 });
// Grudada: 1 no teto, 2 na parede, 3 no chão.
const TETO = 1, PAREDE = 2, CHAO = 3;
const ONE = 256, HALF = 128;
const abs = Math.abs, sign = Math.sign;
const ACIDO = [204, 178, 236];
const GOTA = [102, 173, 184];
// Anel de posições (rastro curvo): o maior dos rastros (carvão e pedaço).
const R = Math.max(EQ.RASTRO_CARVAO, TA.CAUDA);

export class Desenho {
  constructor(max = ES.FX_MAX) {
    this.max = max; this.n = 0; this.peak = 0; this.serial = 0; this.ligado = true;
    // Semente de sorteio do evento (o leque, o balde, os fogos...): de onde e quando ele acontece, e não
    // do contador global; `cont` anda a cada gota criada, como o contador andava (decisoes.md).
    this.base = 0; this.cont = 0; this.evTick = -1; this.evConta = new Map();
    const I = () => new Int32Array(max), B = () => new Uint8Array(max);
    this.x = I(); this.y = I(); this.vx = I(); this.vy = I();
    this.tipo = B(); this.stick = B(); this.ferveu = B(); this.quica = B(); this.cr = B(); this.cg = B(); this.cb = B(); this.lado = new Int8Array(max);
    this.life = new Uint16Array(max); this.vida0 = new Uint16Array(max); this.creep = new Uint16Array(max);
    // Rastro curvo: as últimas R posições (em células), em anel; rast: quantas células desenhar.
    this.rx = new Int16Array(max * R); this.ry = new Int16Array(max * R); this.rn = B(); this.rast = B();
    // Clarões só de desenho (a explosão de esporos): a simulação e os testes não os veem.
    this.flashes = [];
    // Tiros cujo primeiro impacto já soltou o efeito (o jato d'água, a dose de esporos).
    this.feitos = new WeakSet(); this.marcas = new Map();
    // Quantas vezes o desenho bateu em cada lado (para os testes e o painel).
    this.tocou = { teto: 0, chao: 0, esq: 0, dir: 0 };
    // Pedaços de verdade incandescentes: faixas de id lançadas por explosão e o caminho de cada um
    // (id → posições, a mais nova primeiro). Só leitura das partículas de verdade.
    this.quentes = []; this.caminho = new Map();
  }
  incandescente(w, a, b) {
    if (!this.ligado || b <= a) return;
    this.quentes.push({ a, b, tique: w.tick });
  }
  spawn(x, y, vx, vy, tipo, vida, cor) {
    if (!this.ligado || this.n >= this.max || vida <= 0) return -1;
    const k = this.n++;
    if (this.n > this.peak) this.peak = this.n;
    this.x[k] = x; this.y[k] = y; this.vx[k] = vx; this.vy[k] = vy; this.tipo[k] = tipo;
    this.stick[k] = this.ferveu[k] = this.quica[k] = this.rn[k] = this.rast[k] = 0; this.lado[k] = 0; this.creep[k] = 0;
    this.life[k] = this.vida0[k] = Math.min(65535, vida); this.cr[k] = cor[0]; this.cg[k] = cor[1]; this.cb[k] = cor[2];
    this.serial++; this.cont++;
    return k;
  }
  remove(k) {
    const l = --this.n;
    if (k === l) return;
    for (const a of [this.x, this.y, this.vx, this.vy, this.tipo, this.stick, this.ferveu, this.quica, this.cr, this.cg, this.cb, this.lado, this.life, this.vida0, this.creep, this.rn, this.rast]) a[k] = a[l];
    if (this.rn[k]) { this.rx.copyWithin(k * R, l * R, l * R + R); this.ry.copyWithin(k * R, l * R, l * R + R); }
  }
  // 0: livre (ar, gás); 1: líquido; 2: sólido (ou fora da região ativa).
  ocupa(w, x, y) {
    if (!w.inside(x, y)) return 2;
    const m = w.mat[w.index(x, y)];
    return m === M.AR || m === M.GAS ? 0 : m === M.AGUA || m === M.MUCILAGEM ? 1 : 2;
  }
  h(w, n, sal) { return hash(w.seed, this.base + this.cont + n, w.tick, sal); }
  // Começa um evento em (x, y): a semente vem da célula, do tique e da ordem dele nela naquele tique.
  ev(w, x, y) {
    if (w.tick !== this.evTick) { this.evTick = w.tick; this.evConta.clear(); }
    const cel = Math.imul(y | 0, 65536) + (x | 0), n = this.evConta.get(cel) || 0;
    this.evConta.set(cel, n + 1);
    this.base = hash(hash(w.seed, w.tick, cel, 730), n, 0, 731) & 0x3fffffff; this.cont = 0;
  }
  // Marca uma partícula de verdade (pelo id) como parte do tiro `tiro`: o primeiro impacto de
  // qualquer uma delas solta o efeito do tiro (impacto()).
  marcar(id, tiro) { if (this.ligado) { this.marcas.set(id, tiro); if (this.marcas.size > 4096) this.marcas.delete(this.marcas.keys().next().value); } }
  // Chamado pela partícula de verdade quando bate (particles.js, collide). Só lê.
  impacto(w, id, cx, cy, vx, vy, blockX, blockY, cor) {
    const t = this.marcas.get(id);
    if (!t) return;
    this.marcas.delete(id);
    if (this.feitos.has(t)) return;
    this.feitos.add(t);
    // O jato de microcolônias (leva a colônia) estoura em esporos; o de líquido, em balde.
    if (t.colonia) this.esporos(w, cx, cy, cor);
    else this.balde(w, cx, cy, vx, vy, blockX, blockY, t.tipo);
  }

  // ---------- Item 0: o efeito quente (bola de brasas e carvões com rastro curvo, clarão) ----------
  // Guardado com nome próprio: cor (do miolo das brasas e do clarão) e tamanho (1 = o de referência)
  // por parâmetro. Usado na explosão de esporos; reservado para o gás inflamado e a barragem.
  quente(w, x, y, cor = EQ.COR, tamanho = 1) {
    if (this.ocupa(w, x, y) || !this.ligado) return;
    this.ev(w, x, y);
    // A cor dada, um pouco mais clara e variada (nunca branca: o miolo claro fica para o clarão).
    const quente = (h) => [cor[0] + 40 + (h & 15), cor[1] + 30 + ((h >>> 4) & 15), cor[2] + 20 + ((h >>> 8) & 15)].map(v => Math.min(235, Math.round(v)));
    const nb = Math.round(EQ.BRASAS * tamanho);
    for (let q = 0, t = 0; q < nb && t < 2 * nb; t++) {
      const h = this.h(w, t, 706), dx = (h & 511) - 256, dy = ((h >>> 9) & 511) - 256, len = Math.round(Math.sqrt(dx * dx + dy * dy));
      if (len < 16 || len > 256) continue;
      const s = Math.round((EQ.BRASA_V + ((h >>> 18) % EQ.BRASA_V)) * Math.sqrt(tamanho));
      this.spawn(x * ONE + HALF, y * ONE + HALF, Math.trunc(dx * s / len), Math.trunc(dy * s / len) - 300, FX.BRASA, EQ.BRASA_VIDA + (h >>> 22) % EQ.BRASA_VIDA_VAR, quente(h));
      q++;
    }
    const nc = Math.round(EQ.CARVOES * tamanho);
    for (let q = 0; q < nc; q++) {
      const h = this.h(w, q, 711), ang = ((h & 1023) / 1023 - 0.5) * Math.PI * 1.6 - Math.PI / 2;
      const s = Math.round((EQ.CARVAO_V + ((h >>> 10) % EQ.CARVAO_V)) * Math.sqrt(tamanho));
      const k = this.spawn(x * ONE + HALF, y * ONE + HALF, Math.round(Math.cos(ang) * s), Math.round(Math.sin(ang) * s), FX.CARVAO, EQ.CARVAO_VIDA + (h >>> 22) % EQ.CARVAO_VIDA_VAR, quente(h >>> 3));
      if (k >= 0) this.rast[k] = EQ.RASTRO_CELULAS;
    }
    this.flashes.push({ x, y, energia: Math.round(P.EXPLO_ENERGY * tamanho), tique: w.tick, efeito: 'quente', cor });
    if (this.flashes.length > 16) this.flashes.shift();
  }

  // ---------- Item 1: o tiro de ar, fogo de artifício (receita dos fogos do Miguelito) ----------
  // (x, y): de onde saem (o lado de quem causou a explosão).
  pedacos(w, x, y) {
    if (this.ocupa(w, x, y) || !this.ligado) return;
    this.ev(w, x, y);
    const n = TA.FAISCAS + TA.BRASAS, d = TA.ARRASTO;
    for (let q = 0; q < n; q++) {
      const h = this.h(w, q, 721), brasa = q >= TA.FAISCAS;
      // Ângulo pelo número de ouro (cobertura uniforme), com um pouco de sorteio.
      const ang = q * 2.399963 + ((h & 255) / 255 - 0.5) * 0.09;
      const alc = brasa ? 2 + (h >>> 8) % 8 : TA.ALCANCE_MIN + (h >>> 8) % (TA.ALCANCE_MAX - TA.ALCANCE_MIN + 1);
      // Distância total com arrasto d/256 por tique: v0 × 256/d. Então v0 = alcance × d (em 1/256).
      const v = alc * d * ((h >>> 16) % 20 + 90) / 100;
      const cor = TA.CORES[(h >>> 22) % TA.CORES.length];
      const vida = brasa ? 10 + (h >>> 24) % 15 : TA.VIDA + (h >>> 24) % TA.VIDA_VAR;
      const k = this.spawn(x * ONE + HALF, y * ONE + HALF, Math.round(Math.cos(ang) * v * TA.LARGURA), Math.round(Math.sin(ang) * v), FX.PEDACO, vida, cor);
      if (k < 0) break;
      this.rast[k] = TA.CAUDA;
      // quica = 1: cabeça branco-quente (1 em BRILHANTE).
      this.quica[k] = (h >>> 28) % TA.BRILHANTE === 0 ? 1 : 0;
    }
    if (TA.CLARAO > 0) this.flashes.push({ x, y, energia: Math.round(P.EXPLO_ENERGY * TA.CLARAO), tique: w.tick, efeito: 'quente', cor: TA.CORES[0] });
    if (this.flashes.length > 16) this.flashes.shift();
  }

  // ---------- Item 2: água e ácido, o espirro de balde ----------
  // Leque largo saindo da boca (a água, junto do jato de verdade).
  leque(w, x, y, vx, vy, tipo, n = ES.GOTAS_BOCA) {
    this.ev(w, x, y);
    const len = Math.max(1, Math.sqrt(vx * vx + vy * vy)), ux = vx / len, uy = vy / len;
    for (let q = 0; q < n; q++) {
      const h = this.h(w, q, 701), a = ((h & 1023) / 1023 - 0.5) * ES.ABRE_BOCA, s = len * (0.55 + ((h >>> 10) & 255) / 400);
      const c = Math.cos(a), si = Math.sin(a);
      this.gota(w, x * ONE + HALF, y * ONE + HALF, Math.round((ux * c - uy * si) * s), Math.round((ux * si + uy * c) * s), tipo, h);
    }
  }
  // O balde: onde o tiro bate em (cx, cy), vindo com (vx, vy), contra a superfície (blockX/blockY),
  // o líquido se abre como tinta jogada: parte segue rente à superfície (para os dois lados, com o
  // que o tiro trazia de lado), parte volta para fora dela, e tudo bate nas paredes, teto e chão perto.
  balde(w, cx, cy, vx, vy, blockX, blockY, tipo, n = ES.GOTAS_BALDE) {
    if (!this.ligado) return;
    this.ev(w, cx, cy);
    if (tipo === FX.ACIDO) { this.cordao(w, cx, cy, vx, vy, blockX, blockY); return; }
    // Normal da superfície (para fora) e a tangente.
    let nx = blockX ? -sign(vx) : 0, ny = blockY ? -sign(vy) : 0;
    if (!nx && !ny) ny = -1;
    const tx = -ny, ty = nx;
    const vt = vx * tx + vy * ty;
    for (let q = 0; q < n; q++) {
      const h = this.h(w, q, 702);
      const lado = ((h & 1023) / 1023) * 2 - 1;                      // -1 a 1 ao longo da superfície
      const fora = ((h >>> 10) & 255) / 255;                          // 0 a 1 para fora dela
      const t = lado * ES.BALDE_LADO + (vt * ES.BALDE_LEVA >> 8);
      // As de pouco "fora" voltam contra a superfície e grudam nela, perto do impacto (a mancha).
      const o = fora * fora * ES.BALDE_FORA - ES.BALDE_ENCOSTA * (1 - fora);
      this.gota(w, cx * ONE + HALF, cy * ONE + HALF, Math.round(tx * t + nx * o), Math.round(ty * t + ny * o) - ((h >>> 18) % ES.BALDE_SOBE), tipo, h);
    }
  }
  // O ácido: um cordão denso de gotas que volta da superfície (o desenho o funde pelo campo; ESPIRRO).
  cordao(w, cx, cy, vx, vy, blockX, blockY) {
    this.ev(w, cx, cy);
    let nx = blockX ? -sign(vx) : 0, ny = blockY ? -sign(vy) : 0;
    if (!nx && !ny) ny = -1;
    const vl = Math.max(1, Math.hypot(vx, vy)), tx = -ny, ty = nx, vt = (vx * tx + vy * ty) / vl;
    let dx0 = nx * ES.ACIDO_FORA + tx * vt, dy0 = ny * ES.ACIDO_FORA + ty * vt;
    const l = Math.hypot(dx0, dy0) || 1; dx0 /= l; dy0 /= l;
    for (let q = 0; q < ES.ACIDO_N; q++) {
      // A lâmina se rompe em ACIDO_DEDOS dedos: cada gota vai num deles, com pouca folga de ângulo.
      const h = this.h(w, q, 705), D = ES.ACIDO_DEDOS, dedo = (this.h(w, q % D, 706) & 1023) / 1023 * 0.4 + (q % D);
      const a = (dedo / D - 0.5 + 0.5 / D) * ES.ACIDO_ABRE + ((h & 1023) / 1023 - 0.5) * ES.ACIDO_DEDO_FOLGA, c = Math.cos(a), si = Math.sin(a);
      // Poucas rápidas na frente, o grosso lento atrás: o jato estica em vez de inchar.
      const u = ES.ACIDO_ESTICA + (1 - ES.ACIDO_ESTICA) * Math.pow(((h >>> 10) & 1023) / 1023, ES.ACIDO_CURVA);
      const v = ES.ACIDO_V * u, dx = dx0 * c - dy0 * si, dy = dx0 * si + dy0 * c;
      const k = this.gota(w, cx * ONE + HALF, cy * ONE + HALF, Math.round(dx * v), Math.round(dy * v), FX.ACIDO, h);
      if (k >= 0) this.life[k] = this.vida0[k] = ES.ACIDO_VIDA + (h >>> 22) % ES.ACIDO_VIDA_VAR;
    }
    // Respingos: gotinhas soltas que saem junto com a massa (quica = 1: o desenho não as funde).
    const [r0, r1] = ES.ACIDO_RESPINGO_V;
    for (let q = 0; q < ES.ACIDO_RESPINGOS; q++) {
      const h = this.h(w, q, 709), a = ((h & 1023) / 1023 - 0.5) * ES.ACIDO_RESPINGO_ABRE, c = Math.cos(a), si = Math.sin(a);
      const v = ES.ACIDO_V * (r0 + (r1 - r0) * (((h >>> 10) & 1023) / 1023)), dx = dx0 * c - dy0 * si, dy = dx0 * si + dy0 * c;
      const k = this.gota(w, cx * ONE + HALF, cy * ONE + HALF, Math.round(dx * v), Math.round(dy * v), FX.ACIDO, h);
      if (k >= 0) { this.quica[k] = 1; this.life[k] = this.vida0[k] = ES.ACIDO_VIDA + (h >>> 22) % ES.ACIDO_VIDA_VAR; }
    }
  }
  gota(w, x, y, vx, vy, tipo, h) {
    const vida = ES.GOTA_VIDA + (h >>> 22) % ES.GOTA_VIDA_VAR;
    let cor = tipo === FX.ACIDO ? ACIDO : GOTA;
    const pal = w.palette?.[M.AGUA];
    if (tipo === FX.AGUA && pal?.length) { const c = 3 * ((h >>> 5) % (pal.length / 3)); cor = [(pal[c] + GOTA[0]) >> 1, (pal[c + 1] + GOTA[1]) >> 1, (pal[c + 2] + GOTA[2]) >> 1]; }
    return this.spawn(x, y, vx, vy, tipo, vida, cor);
  }

  // ---------- Item 3: bactéria e fungo, a explosão de esporos ----------
  // O efeito quente na cor da espécie, mais a poeira que pinta chão, parede e teto até ~ALCANCE
  // células e some devagar; aqui e ali a tinta vira um brotinho (só desenho).
  esporos(w, x, y, cor) {
    if (!this.ligado) return;
    this.ev(w, x, y);
    this.quente(w, x, y, cor, EP.TAMANHO);
    for (let q = 0; q < EP.POEIRA; q++) {
      const h = this.h(w, q, 704), ang = (h & 1023) / 1023 * Math.PI * 2;
      // Até ALCANCE células: a velocidade vai de 1/4 ao total (mais perto é mais provável).
      const f = 0.25 + 0.75 * (((h >>> 10) & 255) / 255) ** 1.5, s = EP.V * f;
      const c = [cor[0] + ((h >>> 18) & 31) - 16, cor[1] + ((h >>> 23) & 31) - 16, cor[2] + ((h >>> 5) & 31) - 16].map(v => Math.max(0, Math.min(255, v)));
      this.spawn(x * ONE + HALF, y * ONE + HALF, Math.round(Math.cos(ang) * s), Math.round(Math.sin(ang) * s) - EP.SOBE, FX.TINTA, EP.TINTA_VIDA + (h >>> 26) % 60, c);
    }
  }
  bolhas(w, x, y, n) {
    this.ev(w, x, y);
    const g = w.palette?.[M.GAS];
    for (let q = 0; q < n; q++) {
      const h = this.h(w, q, 707), v = ES.BOLHA_V;
      let cor = [220, 230, 235];
      if (g?.length) { const c = 3 * ((h >>> 14) % (g.length / 3)); cor = [g[c], g[c + 1], g[c + 2]]; }
      this.spawn(x * ONE + HALF, y * ONE + HALF, (h % (v + 1)) - (v >> 1), -v - ((h >>> 10) % v), FX.BOLHA, ES.BOLHA_VIDA + (h >>> 20) % ES.BOLHA_VIDA_VAR, cor);
    }
  }

  // ---------- Um tique ----------
  run(w) {
    // Caminho dos pedaços de verdade incandescentes, enquanto voam e estão quentes.
    this.quentes = this.quentes.filter(q => w.tick - q.tique < TA.PEDRA_QUENTE);
    if (this.quentes.length || this.caminho.size) {
      const novo = new Map(), pt = w.parts;
      if (pt && this.quentes.length) for (let k = 0; k < pt.n; k++) {
        const id = pt.id[k];
        if (pt.stick[k] || pt.kind[k] !== 0) continue;
        const q = this.quentes.find(q => id >= q.a && id < q.b);
        if (!q) continue;
        const c = this.caminho.get(id) || { tique: q.tique, p: [] };
        c.p.unshift(pt.x[k] >> 8, pt.y[k] >> 8);
        if (c.p.length > TA.CAUDA * 2) c.p.length = TA.CAUDA * 2;
        novo.set(id, c);
      }
      this.caminho = novo;
    }
    // Células com gota grudada (a nova não empilha na mesma célula: se espalha).
    this.cheias = new Set();
    for (let k = 0; k < this.n; k++) if (this.stick[k]) this.cheias.add(((this.x[k] >> 8) << 16) | (this.y[k] >> 8));
    for (let k = 0; k < this.n;) if (this.passo(w, k)) k++;
  }
  // Devolve falso se a partícula saiu (o índice k passa a ser outra).
  passo(w, k) {
    if (--this.life[k] === 0) { this.remove(k); return false; }
    const t = this.tipo[k], cx = this.x[k] >> 8, cy = this.y[k] >> 8;
    if (this.rast[k]) {
      // Guarda a posição deste tique no anel (o rastro segue o arco de verdade).
      const b = k * R;
      this.rx.copyWithin(b + 1, b, b + R - 1); this.ry.copyWithin(b + 1, b, b + R - 1);
      this.rx[b] = cx; this.ry[b] = cy; if (this.rn[k] < R) this.rn[k]++;
    }
    if (this.stick[k]) return this.grudada(w, k, t, cx, cy);
    let vx = this.vx[k], vy = this.vy[k];
    if (t === FX.BOLHA) { vy -= P.PART_GAS_LIFT >> 2; vx -= vx >> 3; }
    else if (t === FX.POEIRA) { vy += P.DUST_G; vx -= (vx * P.DUST_DRAG) >> 8; vy -= (vy * P.DUST_DRAG) >> 8; }
    else if (t === FX.PEDACO) { vx -= (vx * TA.ARRASTO) >> 8; vy -= (vy * TA.ARRASTO) >> 8; vy += TA.G; }
    else if (t === FX.ACIDO) {
      vy += ES.ACIDO_G; vx -= (vx * P.PART_DRAG) >> 8; vy -= (vy * P.PART_DRAG) >> 8;
      // A massa vai soltando respingos para trás (rastro de partículas).
      if (!this.quica[k] && this.vida0[k] - this.life[k] < ES.ACIDO_SOLTA_TIQUES) {
        const h = hash(w.seed, w.tick, k, 710);
        if ((h & 1023) < ES.ACIDO_SOLTA_P * 1024) {
          const j = (((h >>> 10) & 1023) / 1023 - 0.5) * 2 * ES.ACIDO_SOLTA_JIT, j2 = (((h >>> 20) & 1023) / 1023 - 0.5) * 2 * ES.ACIDO_SOLTA_JIT;
          const q = this.gota(w, this.x[k], this.y[k], Math.round(vx * ES.ACIDO_SOLTA_V + j), Math.round(vy * ES.ACIDO_SOLTA_V + j2), FX.ACIDO, h);
          if (q >= 0) { this.quica[q] = 1; this.life[q] = this.vida0[q] = ES.ACIDO_SOLTA_VIDA + (h >>> 26) % ES.ACIDO_SOLTA_VIDA; }
        }
      }
    }
    else if (t === FX.TINTA) { vy += EP.G; vx -= (vx * EP.ARRASTO) >> 8; vy -= (vy * EP.ARRASTO) >> 8; }
    else { vy += P.PART_G; vx -= (vx * P.PART_DRAG) >> 8; vy -= (vy * P.PART_DRAG) >> 8; }
    vx = Math.max(-P.PART_VMAX, Math.min(P.PART_VMAX, vx)); vy = Math.max(-P.PART_VMAX, Math.min(P.PART_VMAX, vy));
    this.vx[k] = vx; this.vy[k] = vy;
    const steps = Math.max(1, Math.ceil(Math.max(abs(vx), abs(vy)) / ONE));
    for (let s = 1; s <= steps; s++) {
      const nx = this.x[k] + Math.trunc(vx * s / steps) - Math.trunc(vx * (s - 1) / steps);
      const ny = this.y[k] + Math.trunc(vy * s / steps) - Math.trunc(vy * (s - 1) / steps);
      const ax = this.x[k] >> 8, ay = this.y[k] >> 8, bx = nx >> 8, by = ny >> 8;
      if (bx !== ax || by !== ay) {
        const o = this.ocupa(w, bx, by);
        if (o) {
          const bX = bx !== ax && this.ocupa(w, bx, ay) !== 0, bY = by !== ay && this.ocupa(w, ax, by) !== 0;
          return this.bate(w, k, t, ax, ay, bx, by, bX || !bY, bY || !bX, o);
        }
      }
      this.x[k] = nx; this.y[k] = ny;
    }
    return true;
  }
  // Bateu em (hx, hy) vindo de (ax, ay); o = 1 líquido, 2 sólido.
  bate(w, k, t, ax, ay, hx, hy, blockX, blockY, o) {
    const vx = this.vx[k], vy = this.vy[k], speed = abs(vx) + abs(vy);
    // No líquido: a gota se mistura (some), a brasa apaga, o resto afunda e some.
    if (o === 1 && t !== FX.BOLHA) {
      if (t === FX.POEIRA) { this.vx[k] = vx >> 1; this.vy[k] = 0; return true; }
      this.remove(k); return false;
    }
    if (t === FX.ACIDO && w.inside(hx, hy) && w.mat[w.index(hx, hy)] === M.CALCARIO) this.ferve(w, k, ax, ay);
    const como = blockY ? (vy < 0 ? TETO : CHAO) : PAREDE, ld = sign(hx - ax) || 1;
    this.tocou[como === TETO ? 'teto' : como === CHAO ? 'chao' : ld < 0 ? 'esq' : 'dir']++;
    switch (t) {
      case FX.BOLHA: this.vx[k] = 0; this.vy[k] = 0; this.life[k] = Math.min(this.life[k], 3); return true;
      case FX.POEIRA:
        this.vx[k] = blockX ? -(vx * P.SPARK_REST) >> 8 : vx; this.vy[k] = blockY ? -(vy * P.SPARK_REST) >> 8 : vy;
        return true;
      case FX.TINTA: return this.gruda(w, k, ax, ay, como, ld, true);
      case FX.PEDACO:
        // A faísca que dá na rocha apaga ali (a cauda se recolhe nela).
        this.stick[k] = como; this.vx[k] = this.vy[k] = 0; this.life[k] = Math.min(this.life[k], 8);
        return true;
      case FX.CARVAO:
        this.vx[k] = blockX ? -(vx * EQ.CARVAO_QUICA) >> 8 : (vx * 220) >> 8; this.vy[k] = blockY ? -(vy * EQ.CARVAO_QUICA) >> 8 : vy;
        if (blockY && vy > 0 && abs(vy) < P.SPARK_REST_V) return this.gruda(w, k, ax, ay, CHAO, 0);
        return true;
      case FX.BRASA: {
        const h = hash(w.seed, w.tick, k, 708);
        if (blockY && vy < 0 && (h & 3) < P.SPARK_STICK) return this.gruda(w, k, ax, ay, TETO, 0);
        if (blockY && vy > 0 && vy < P.SPARK_REST_V) return this.gruda(w, k, ax, ay, CHAO, 0);
        this.vx[k] = blockX ? -(vx * P.SPARK_REST) >> 8 : vx; this.vy[k] = blockY ? -(vy * P.SPARK_REST) >> 8 : vy;
        return true;
      }
      case FX.ACIDO:
        // Como o ácido de verdade (particles.js): viscoso, não ricocheteia; no teto gruda como slime
        // e pinga; na parede gruda e escorre devagar; no chão fica.
        return this.gruda(w, k, ax, ay, como, ld);
      default: {
        // Água, como a de verdade: rápida, ricocheteia uma vez perdendo quase tudo (spray); de lado
        // gruda e escorre; no teto e no chão, pousa.
        if (speed >= P.PART_SPLASH_V && !this.quica[k]) {
          this.quica[k] = 1;
          this.vx[k] = blockX ? (-(vx * P.PART_REST_LIQ) >> 8) * 3 >> 2 : (vx * 3) >> 2;
          this.vy[k] = blockY ? -(vy * P.PART_REST_LIQ) >> 8 : vy;
          return true;
        }
        if (como === TETO) { this.vy[k] = 0; this.vx[k] = vx >> 1; return true; }
        return this.gruda(w, k, ax, ay, como, ld);
      }
    }
  }
  // Gruda em (x, y); se já há partícula de desenho grudada ali, procura até ESPALHA células ao
  // longo da superfície (para os lados no teto e no chão, para cima e para baixo na parede).
  gruda(w, k, x, y, como, lado, tinta = false) {
    const cheias = this.cheias, chave = (a, b) => (a << 16) | b;
    const apoio = (a, b) => como === TETO ? this.ocupa(w, a, b - 1) : como === CHAO ? this.ocupa(w, a, b + 1) : this.ocupa(w, a + lado, b);
    if (cheias?.has(chave(x, y))) {
      const s = hash(w.seed, w.tick, k, 710) & 1 ? 1 : -1, espalha = tinta ? EP.ESPALHA : ES.ESPALHA;
      busca: for (let d = 1; d <= espalha; d++) for (const q of [s * d, -s * d]) {
        const a = como === PAREDE ? x : x + q, b = como === PAREDE ? y + q : y;
        if (!this.ocupa(w, a, b) && apoio(a, b) && !cheias.has(chave(a, b))) { x = a; y = b; break busca; }
      }
    }
    cheias?.add(chave(x, y));
    this.stick[k] = como; this.lado[k] = lado; this.vx[k] = this.vy[k] = 0;
    this.x[k] = x * ONE + HALF; this.y[k] = y * ONE + HALF;
    // Ácido no teto: segura ACID_HOLD a ACID_HOLD_MAX tiques antes de poder pingar (creep conta).
    this.creep[k] = 0;
    // Tinta: aqui e ali vira um brotinho (de 3 a 5 células para fora da superfície, ponta mais clara).
    if (tinta && hash(w.seed, w.tick, k, 715) % EP.BROTO === 0) this.broto(w, k, x, y, como, lado);
    return true;
  }
  broto(w, k, x, y, como, lado) {
    const nx = como === PAREDE ? -lado : 0, ny = como === TETO ? 1 : como === CHAO ? -1 : 0, h = hash(w.seed, w.tick, k, 716);
    const alto = 3 + h % 3, cor = [this.cr[k], this.cg[k], this.cb[k]];
    for (let q = 1; q <= alto; q++) {
      const a = x + nx * q, b = y + ny * q;
      if (this.ocupa(w, a, b)) break;
      const f = q / alto, c = cor.map(v => Math.round(v + (255 - v) * f * 0.55));
      const p = this.spawn(a * ONE + HALF, b * ONE + HALF, 0, 0, FX.TINTA, this.life[k], c);
      if (p < 0) break;
      this.stick[p] = como; this.lado[p] = lado;
    }
  }
  ferve(w, k, x, y) {
    if (this.ferveu[k]) return;
    this.ferveu[k] = 1;
    this.bolhas(w, x, y, ES.FERVE);
  }
  // A grudada: o apoio sumiu, volta a cair; no teto pinga; na parede escorre.
  grudada(w, k, t, cx, cy) {
    const st = this.stick[k];
    if (t === FX.TINTA || t === FX.CARVAO || t === FX.PEDACO) return true;
    const apoio = st === TETO ? this.ocupa(w, cx, cy - 1) : st === CHAO ? this.ocupa(w, cx, cy + 1) : this.ocupa(w, cx + this.lado[k], cy);
    if (!apoio) { this.stick[k] = 0; return true; }
    if (t === FX.ACIDO && !this.ferveu[k]) {
      const ax = st === PAREDE ? cx + this.lado[k] : cx, ay = st === TETO ? cy - 1 : st === CHAO ? cy + 1 : cy;
      if (w.inside(ax, ay) && w.mat[w.index(ax, ay)] === M.CALCARIO) this.ferve(w, k, cx, cy);
    }
    if (st === TETO) {
      if (t === FX.BRASA) { if (hash(w.seed, w.tick, k, 709) % P.SPARK_DRIP === 0) { this.stick[k] = 0; this.vy[k] = P.SPARK_DRIP_V; } return true; }
      if (t === FX.ACIDO) {
        // Como o de verdade: segura ACID_HOLD, depois pinga com chance 1/ACID_DRIP; em ACID_HOLD_MAX, pinga.
        const segura = ++this.creep[k];
        if (segura >= P.ACID_HOLD_MAX || (segura >= P.ACID_HOLD && hash(w.seed, w.tick, k, 709) % P.ACID_DRIP === 0)) { this.stick[k] = 0; this.vy[k] = P.SPARK_DRIP_V; }
      }
      return true;
    }
    if (st === PAREDE) {
      this.creep[k] += t === FX.ACIDO ? P.ACID_CREEP : P.PART_CREEP;
      if (this.creep[k] >= ONE) {
        this.creep[k] -= ONE;
        if (this.ocupa(w, cx, cy + 1)) this.stick[k] = CHAO;
        else this.y[k] += ONE;
      }
    }
    return true;
  }
}
