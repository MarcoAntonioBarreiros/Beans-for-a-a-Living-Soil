import { M, P, SOL } from './params.js';
import { hash } from './rng.js';
import { release } from './materials.js';
import { Air } from './air.js';

// Fluidos do M2 (cena pintada): água, lama (argila encharcada), mucilagem e gás pela mesma máquina.
//
// - Velocidade por célula (camadas vx e vy do mundo, em 1/8 de célula por subpasso): o fluido sem
//   apoio acelera, percorre várias células por subpasso e guarda a direção; ao bater com força, a
//   queda vira impulso lateral (respingo).
// - Dispersão: apoiado, o fluido desliza até `disp` células para o lado procurando onde descer; sem
//   degrau por perto ele fica (a superfície assenta), a não ser que traga impulso.
// - Pressão pela massa da coluna: cada corpo d'água contínuo e parado é rotulado; se uma saída de
//   ar encosta no corpo abaixo da sua superfície mais alta, a água do topo passa para essa saída
//   (vasos comunicantes). Saída estreita vira jato, com a velocidade da queda daquela altura.
// - Subpassos: FLUID_SUBSTEPS por tique, só nos blocos acordados (a pressão também roda em cada um).
// - Gás: gravidade invertida; sobe trocando de lugar com o líquido de cima; no espaço vazio passa
//   para o ar simulado (air.js).
// - Aderência: líquido que gruda (o ácido; a água não) e está pendurado, sem apoio embaixo, fica
//   preso enquanto o peso do aglomerado cabe no que os contatos com teto e parede seguram. Passou
//   disso, rompe na seção mais carregada (peso abaixo dela contra as ligações que a atravessam): a
//   parte de baixo cai inteira, como gota gorda; o fio que sobra volta para a película.
// Tudo é troca de células: a água nunca é criada nem destruída aqui (a chuva entra no livro-caixa).

const WATER = 0, MUCILAGE = 1, MUD = 2, GAS = 3;
// g: sentido da gravidade; dens: quem é mais denso afunda no menos denso.
const KIND = [
  { g: 1, dens: 2, vmax: P.WATER_VMAX, disp: P.WATER_DISP, period: 1 },
  { g: 1, dens: 3, vmax: P.MUC_VMAX, disp: P.MUC_DISP, period: P.MUC_PERIOD },
  { g: 1, dens: 4, vmax: P.MUD_VMAX, disp: P.MUD_DISP, period: P.MUD_FLUID_PERIOD },
  { g: -1, dens: 1, vmax: P.GAS_VMAX, disp: P.GAS_DISP, period: P.GAS_PERIOD },
];
const sign = v => (v > 0) - (v < 0);
const MUD_DENS = KIND[MUD].dens;

export class Fluids {
  constructor(w) {
    const size = w.mat.length;
    this.stamp = new Uint32Array(size);
    this.counter = 0;
    this.sub = 0;
    this.seen = new Uint32Array(size);
    this.tag = 0;
    this.queue = new Int32Array(size);
    this.sources = [];
    // Aderência: aglomerado avaliado neste subpasso (cmark) e o destino de cada célula (cdec:
    // 0 flui como água, 1 fica grudada, 2 rompeu e cai); somas por linha do aglomerado.
    this.cmark = new Uint32Array(size);
    this.cdec = new Uint8Array(size);
    const rows = Math.ceil(size / w.width) + 1;
    this.rowMass = new Int32Array(rows); this.rowConn = new Int32Array(rows); this.rowSide = new Int32Array(rows);
    this.outlets = [];
    // O ar do espaço vazio, que recebe o gás que sai dos líquidos e do solo.
    this.air = new Air(w);
  }
  // Tipo de fluido da célula, ou -1. Fluido ancorado (pintado, preso por capilaridade) não anda.
  kind(w, i) {
    const m = w.mat[i];
    if (m === M.AGUA) return WATER;
    if (m === M.GAS) return GAS;
    if (m === M.MUCILAGEM) return MUCILAGE;
    if (m === M.ARGILA && w.wat[i] >= P.MUD_WATER) return MUD;
    return -1;
  }
  // Densidade de quem ocupa a célula: 0 = ar; -1 = sólido ou fluido ancorado (não cede lugar).
  dens(w, j) {
    const m = w.mat[j];
    if (m === M.AR) return 0;
    if (w.anchor[j]) return -1;
    const k = this.kind(w, j);
    return k < 0 ? -1 : KIND[k].dens;
  }
  // Pode entrar na célula j na vertical (no sentido da gravidade)? O líquido entra no ar e no gás;
  // num líquido mais leve, afunda devagar. O gás sobe por dentro de qualquer líquido.
  enter(w, f, j) {
    const t = this.dens(w, j);
    if (t < 0) return false;
    // A lama o gás não atravessa trocando de lugar: empurra (vent).
    if (f.g < 0) return t >= 2 && t !== MUD_DENS;
    if (t === 0) return true;
    // O líquido só desce pelo gás aos poucos: quem sobe é a bolha, no ritmo dela.
    if (t === 1) return this.stamp[j] !== this.counter && hash(w.seed, this.sub, j, 55) % P.GAS_DISPLACE === 0;
    return t < f.dens && this.stamp[j] !== this.counter && hash(w.seed, this.sub, j, 52) % P.WATER_SINK === 0;
  }
  // Pode deslizar para a célula j de lado? Líquido só para o ar ou o gás; gás só por dentro de líquido.
  side(w, f, j) {
    const t = this.dens(w, j);
    if (t < 0 || this.stamp[j] === this.counter && t > 0) return false;
    return f.g < 0 ? t >= 2 && t !== MUD_DENS : t <= 1;
  }
  swap(w, i, j) {
    let t = w.mat[i]; w.mat[i] = w.mat[j]; w.mat[j] = t;
    if (w.mat[i] === M.AR || w.mat[j] === M.AR) w.poreVersion++;
    for (const layer of [w.wat, w.cr, w.cg, w.cb, w.anchor, w.vx, w.vy, w.flags, w.sol, w.solk]) { t = layer[i]; layer[i] = layer[j]; layer[j] = t; }
    w.bio.swap(i, j);
    this.stamp[i] = this.stamp[j] = this.counter;
    const xi = i % w.width, yi = w.top + Math.floor(i / w.width), xj = j % w.width, yj = w.top + Math.floor(j / w.width);
    w.touch(xi, yi); w.touch(xj, yj);
    // O fluido que escorre solta o fluido pintado em volta (o filme drena), sem mexer no solo.
    if (w.palette) { release(w, xi, yi, 1, true); release(w, xj, yj, 1, true); }
  }
  step(w, x, y, i, k) {
    const f = KIND[k], width = w.width;
    // A lama anda toda nos mesmos subpassos (corpo único); os outros viscosos, célula a célula.
    if (f.period > 1 && hash(w.seed, this.sub, k === MUD ? 0 : (y - w.top) * width + x, 51) % f.period) { w.quiet[w.chunkAt(x, y)] = 0; return; }
    if (k === WATER && this.adh(w, i)) {
      const d = this.decide(w, i);
      if (d === 1) { this.hold(w, x, y, i); return; }
      if (d === 2 && w.vy[i] <= 0) w.vy[i] = P.FLUID_G;
    }
    if (k === GAS && w.inside(x, y - 1)) {
      const up = i - width;
      if (this.kind(w, up) === MUD && !w.anchor[up]) { this.vent(w, x, y, i); return; }
      // Canal aberto na lama: o gás sobe por ele até a boca, e só lá passa para o ar.
      if (w.mat[up] === M.AR && this.holds(w, x - 1, y - 1) && this.holds(w, x + 1, y - 1) && this.mudNear(w, x, y - 1)) {
        this.swap(w, i, up); w.quiet[w.chunkAt(x, y)] = 0; return;
      }
    }
    if (k === GAS && this.escape(w, x, y, i)) return;
    let vx = w.vx[i], vy = w.vy[i];
    const g = f.g, rnd = hash(w.seed, this.sub, (y - w.top) * width + x, 50);
    const below = w.inside(x, y + g) && this.enter(w, f, i + g * width);
    // Lama sobre vão estreito: fica em arco, apoiada nos lados, e cede devagar. A que chega caindo
    // também para ali (tampa a boca do canal, não escorrega por ele).
    if (k === MUD && below && this.arch(w, x, y, i)) {
      w.vy[i] = 0; w.quiet[w.chunkAt(x, y)] = 0;
      if (hash(w.seed, this.sub, (y - w.top) * width + x, 56) % P.MUD_SAG) return;
      vy = 0;
    }
    // Líquido caindo sobre líquido que também cai: segue junto (mesma gota), sem respingo.
    if (!below && g > 0 && vy > 0 && w.inside(x, y + 1) && w.mat[i + width] === w.mat[i] && w.vy[i + width] > 0) {
      w.vy[i] = Math.min(f.vmax, vy + P.FLUID_G); w.touch(x, y);
      return;
    }
    // Sem apoio, ou subindo em jato: balística vertical, depois a deriva lateral.
    if (vy * g < 0 || below) {
      let pull = 0;
      if (g > 0 && vy > 0) [vy, pull] = this.cohere(w, x, y, i, vy, rnd);
      vy = Math.max(-f.vmax, Math.min(f.vmax, vy + g * P.FLUID_G));
      const dir = vy ? sign(vy) : g;
      let n = Math.max(1, Math.abs(vy) >> 3);
      for (; n > 0; n--) {
        const ny = y + dir, j = i + dir * width;
        if (!w.inside(x, ny) || !(dir === g ? this.enter(w, f, j) : this.side(w, f, j))) {
          // Alcançou a gota da frente, que também cai: segue no passo dela, sem respingar.
          if (dir === g && g > 0 && w.mat[j] === w.mat[i] && w.vy[j] > 0) { vy = Math.min(vy, w.vy[j]); break; }
          if (dir === g && Math.abs(vy) >= P.FLUID_SPLASH_MIN)
            vx = (vx ? sign(vx) : rnd & 1 ? 1 : -1) * Math.min(f.vmax, (Math.abs(vy) * P.FLUID_SPLASH) >> 3);
          vy = 0;
          break;
        }
        this.swap(w, i, j); i = j; y = ny;
      }
      for (let m = Math.abs(vx) >> 3, s = sign(vx); m > 0; m--) {
        const j = i + s;
        if (!w.inside(x + s, y) || !this.side(w, f, j)) { vx = 0; break; }
        this.swap(w, i, j); i = j; x += s;
      }
      // Coesão: um passo de lado, rumo à água vizinha (não vira velocidade guardada).
      if (pull && !vx && w.inside(x + pull, y) && this.side(w, f, i + pull)) { this.swap(w, i, i + pull); i += pull; }
      w.vx[i] = vx; w.vy[i] = vy;
      return;
    }
    // Lama apoiada: viscosa. Só escorre, de vez em quando, a da face de cima ou a da parede de um vão
    // largo (o monte e a cratera se desfazem devagar); por dentro não flui, e o canal estreito
    // aberto pelo gás fica.
    if (k === MUD) {
      const up = w.inside(x, y - 1) ? this.dens(w, i - width) : 0;
      const air = (nx) => w.inside(nx, y) && w.mat[w.index(nx, y)] === M.AR;
      const wide = (air(x - 1) && air(x - 2)) || (air(x + 1) && air(x + 2));
      if ((up < 0 || up === MUD_DENS) && !wide) { w.vx[i] = w.vy[i] = 0; return; }
      w.quiet[w.chunkAt(x, y)] = 0;
      if (hash(w.seed, this.sub, (y - w.top) * width + x, 57) % P.MUD_CREEP) { w.vx[i] = w.vy[i] = 0; return; }
    }
    // Bateu no chão com força: a queda vira impulso lateral.
    if (vy * g > 0 && Math.abs(vy) >= P.FLUID_SPLASH_MIN)
      vx = (vx ? sign(vx) : rnd & 1 ? 1 : -1) * Math.min(f.vmax, (Math.abs(vy) * P.FLUID_SPLASH) >> 3);
    vy = 0;
    // Bolha: o gás que tem gás em cima espera a parte de cima subir, em vez de se espalhar; assim
    // as bolhas sobem inteiras e se juntam.
    if (k === GAS && w.inside(x, y - 1) && w.mat[i - width] === M.GAS) { w.vx[i] = w.vy[i] = 0; w.quiet[w.chunkAt(x, y)] = 0; return; }
    const first = vx ? sign(vx) : rnd & 2 ? 1 : -1;
    // Diagonal para baixo, primeiro para o lado em que já ia.
    for (const s of [first, -first]) {
      const j = i + s + g * width;
      if (w.inside(x + s, y + g) && this.side(w, f, i + s) && this.enter(w, f, j)) {
        this.swap(w, i, j);
        w.vx[j] = s * Math.max(8, Math.abs(vx) - P.FLUID_FRICTION); w.vy[j] = 0;
        return;
      }
    }
    // Dispersão: desliza até achar um degrau; com impulso, segue mesmo sem degrau.
    const reach = f.disp + (Math.abs(vx) >> 3);
    for (const s of [first, -first]) {
      let go = 0, k2 = 1;
      for (; k2 <= reach; k2++) {
        const nx = x + s * k2;
        if (!w.inside(nx, y) || !this.side(w, f, i + s * k2)) break;
        if (w.inside(nx, y + g) && this.enter(w, f, i + s * k2 + g * width)) { go = k2; break; }
      }
      if (!go && s === first && Math.abs(vx) >= 8) go = k2 - 1;
      if (go > 0) {
        const j = i + s * go;
        this.swap(w, i, j);
        w.vx[j] = s * Math.max(0, Math.abs(vx) - P.FLUID_FRICTION); w.vy[j] = 0;
        return;
      }
    }
    if (vx || w.vy[i]) w.touch(x, y);
    w.vx[i] = 0; w.vy[i] = 0;
  }
  // Aderência do líquido da célula (peso por contato, em células cheias): água 0, ácido alto.
  adh(w, i) {
    if (w.mat[i] !== M.AGUA || w.anchor[i]) return 0;
    return w.solk[i] === SOL.ACIDO && w.sol[i] >= P.ACID_STICK_MIN ? P.ADERENCIA_ACIDO : P.ADERENCIA_AGUA;
  }
  // Destino do aglomerado de líquido aderente que contém a célula (calculado uma vez por subpasso).
  // Apoiado embaixo (poça) ou sem contato nenhum: flui como água (0). Pendurado: compara o peso com
  // o que segura — os contatos com o teto (A cada) e com a parede (A/2) — e, em cada linha, o peso
  // abaixo dela com as ligações verticais que a atravessam (C cada). Nada passa do limite: fica (1).
  // Passa: rompe onde o excesso é maior; abaixo da linha, cai (2). Se o excesso maior é o do teto,
  // o aglomerado inteiro se solta.
  decide(w, start) {
    const tok = this.sub + 1, mark = this.cmark, dec = this.cdec;
    if (mark[start] === tok) return dec[start];
    const width = w.width, q = this.queue, A = this.adh(w, start) * P.W_AGUA, C = P.COESAO_ACIDO * P.W_AGUA;
    let head = 0, tail = 0, big = false;
    mark[start] = tok; q[tail++] = start;
    while (head < tail) {
      const i = q[head++], x = i % width, y = w.top + ((i / width) | 0);
      for (let d = 0; d < 4; d++) {
        const nx = d === 0 ? x - 1 : d === 1 ? x + 1 : x, ny = d === 2 ? y - 1 : d === 3 ? y + 1 : y;
        if (!w.inside(nx, ny)) continue;
        const j = i + (nx - x) + (ny - y) * width;
        if (mark[j] === tok || !this.adh(w, j)) continue;
        if (tail >= P.ADH_MAX) { big = true; continue; }
        mark[j] = tok; q[tail++] = j;
      }
    }
    let r0 = 1e9, r1 = -1;
    for (let n = 0; n < tail; n++) { const r = (q[n] / width) | 0; if (r < r0) r0 = r; if (r > r1) r1 = r; }
    const rowMass = this.rowMass, rowConn = this.rowConn, rowSide = this.rowSide;
    for (let r = r0; r <= r1; r++) rowMass[r] = rowConn[r] = rowSide[r] = 0;
    let ceil = 0, side = 0, mass = 0, supported = big;
    const solid = (nx, ny, j) => !w.inside(nx, ny) || this.dens(w, j) < 0;
    for (let n = 0; n < tail && !supported; n++) {
      const i = q[n], x = i % width, y = w.top + ((i / width) | 0), r = (i / width) | 0;
      mass += w.wat[i]; rowMass[r] += w.wat[i];
      if (solid(x, y - 1, i - width)) ceil++;
      for (const s of [-1, 1]) if (solid(x + s, y, i + s)) { side++; rowSide[r]++; }
      if (!w.inside(x, y + 1)) { supported = true; break; }
      const j = i + width;
      if (mark[j] === tok && this.adh(w, j)) rowConn[r]++;
      else { const t = this.dens(w, j); if (t < 0 || t >= 2) supported = true; }
    }
    let out = 1, cut = -1;
    if (supported || (!ceil && !side)) out = 0;
    else {
      // Só na parede (sem teto): o aglomerado inteiro escorrega se pesar mais que o contato segura.
      // Com teto, a camada que molha o teto fica sempre; o que rompe é o líquido (ruptura coesiva).
      let best = ceil ? 0 : mass - ((A * side) >> 1), below = mass, sideBelow = side;
      for (let r = r0; r < r1; r++) {
        below -= rowMass[r]; sideBelow -= rowSide[r];
        const e = below - ((A * sideBelow) >> 1) - C * rowConn[r];
        if (e > 0 && e > best) { best = e; cut = r; }
      }
      if (best > 0 && cut < 0) out = 0;
    }
    for (let n = 0; n < tail; n++) dec[q[n]] = out === 1 && cut >= 0 && ((q[n] / width) | 0) > cut ? 2 : out;
    return dec[start];
  }
  // Célula grudada: fica. Se é a ponta de um fio de uma célula (ar embaixo e dos lados, sem tocar
  // sólido), sobe pelo fio até a película: passa para o ar mais alto ao lado do fio que tenha teto
  // ou ácido em cima (tensão superficial; o fio encolhe em vez de ficar pendurado como risco).
  // A célula de baixo da película, ao lado de uma parte mais funda (uma gota se formando), escorre
  // para baixo rente a ela: a película drena para a gota, que engorda até romper.
  hold(w, x, y, i) {
    w.vx[i] = w.vy[i] = 0;
    const width = w.width, air = (nx, ny) => w.inside(nx, ny) && w.mat[w.index(nx, ny)] === M.AR;
    if (!air(x, y + 1)) return;
    const h = hash(w.seed, this.sub, (y - w.top) * width + x, 59);
    if (!air(x - 1, y) || !air(x + 1, y) || !w.inside(x, y - 1) || !this.adh(w, i - width)) {
      // A que encosta no teto fica: é ela que segura a película.
      if (!w.inside(x, y - 1) || this.dens(w, i - width) < 0) return;
      // Parte grossa (três células ou mais até o teto): espalha pelo teto, se há teto seco perto.
      if ((h >>> 6) % P.ACID_SPREAD === 0 && this.spread(w, x, y, i, h)) return;
      for (const s of h & 1 ? [1, -1] : [-1, 1]) {
        if (!w.inside(x + s, y + 2) || !this.adh(w, i + s + width) || !this.adh(w, i + s + 2 * width)) continue;
        w.quiet[w.chunkAt(x, y)] = 0;
        if ((h >>> 4) % P.ACID_GATHER === 0) this.swap(w, i, i + width);
        return;
      }
      return;
    }
    w.quiet[w.chunkAt(x, y)] = 0;
    if ((h >>> 4) % P.ACID_RETRACT) return;
    let target = -1;
    for (let cy = y - 1, n = 0; n < 8 && w.inside(x, cy) && this.adh(w, w.index(x, cy)); cy--, n++)
      for (const s of [-1, 1]) {
        if (!air(x + s, cy) || !w.inside(x + s, cy - 1)) continue;
        const up = w.index(x + s, cy - 1);
        if (this.dens(w, up) < 0 || this.adh(w, up)) target = w.index(x + s, cy);
      }
    if (target >= 0) this.swap(w, i, target);
  }
  // Molhar o teto: sobe pela coluna até a célula que encosta no teto e, dali, anda pela película
  // até achar ar com teto em cima (a até ACID_SPREAD_REACH células); a célula passa para lá.
  spread(w, x, y, i, h) {
    const width = w.width;
    let yc = y - 1;
    while (w.inside(x, yc - 1) && this.adh(w, w.index(x, yc - 1))) yc--;
    if (y - yc < 2 || !w.inside(x, yc - 1) || this.dens(w, w.index(x, yc - 1)) >= 0) return false;
    for (const s of h & 2 ? [1, -1] : [-1, 1])
      for (let d = 1; d <= P.ACID_SPREAD_REACH; d++) {
        const nx = x + s * d;
        if (!w.inside(nx, yc) || !w.inside(nx, yc - 1)) break;
        const j = w.index(nx, yc);
        if (this.adh(w, j)) { if (this.dens(w, j - width) >= 0) break; continue; }
        if (w.mat[j] === M.AR && this.dens(w, j - width) < 0) { this.swap(w, i, j); return true; }
        break;
      }
    return false;
  }
  // Coesão da água em queda: a velocidade se iguala à das gotas vizinhas que também caem (andam
  // juntas, em vez de se esticar em fio); gota sem vizinho ao lado puxa para a água mais próxima;
  // coluna de uma célula de largura ondula de vez em quando (o fio não fica reto).
  cohere(w, x, y, i, vy, rnd) {
    const width = w.width, m = w.mat[i];
    let sum = vy * P.COHESION_SELF, n = P.COHESION_SELF;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || !w.inside(x + dx, y + dy)) continue;
      const j = i + dx + dy * width;
      if (w.mat[j] === m && w.vy[j] > 0) { sum += w.vy[j]; n++; }
    }
    vy = Math.round(sum / n);
    const same = (nx, ny) => w.inside(nx, ny) && w.mat[w.index(nx, ny)] === m;
    if (same(x - 1, y) || same(x + 1, y) || (rnd >>> 12) % P.COHESION_PULL) return [vy, 0];
    for (let d = 2; d <= P.COHESION_REACH; d++)
      for (const s of rnd & 4 ? [1, -1] : [-1, 1])
        for (let dy = -1; dy <= 1; dy++) if (same(x + s * d, y + dy)) return [vy, s];
    if (same(x, y - 1) && same(x, y + 1) && (rnd >>> 8) % P.COHESION_WOBBLE === 0) return [vy, rnd & 16 ? 1 : -1];
    return [vy, 0];
  }
  // Apoio da lama: sólido parado ou outra lama.
  holds(w, x, y) {
    if (!w.inside(x, y)) return true;
    const j = w.index(x, y);
    return this.dens(w, j) < 0 || this.kind(w, j) === MUD;
  }
  // Há lama de pelo menos um lado (a célula é parte de um canal na lama, não ar entre pedras).
  mudNear(w, x, y) {
    const m = (nx, ny) => w.inside(nx, ny) && this.kind(w, w.index(nx, ny)) === MUD;
    return m(x - 1, y) || m(x + 1, y);
  }
  // Arco: lama presa a um vizinho de lado que tem apoio embaixo (balanço de uma célula) não cai de
  // uma vez. Vão de até duas células fica coberto; mais largo, a lama do meio despenca.
  arch(w, x, y) {
    return (this.holds(w, x - 1, y) && this.holds(w, x - 1, y + 1)) || (this.holds(w, x + 1, y) && this.holds(w, x + 1, y + 1));
  }
  // Gás embaixo de lama: empurra a lama em vez de trocar de lugar com ela. Procura, acima (ou para
  // um lado, às vezes: ramifica), a primeira célula livre a até MUD_PUSH células; a lama entre as
  // duas anda uma célula para lá (a superfície estufa), o gás sobe e deixa para trás o que estava
  // livre (ar ou água): o canal. Sem saída por perto, atravessa devagar, célula a célula.
  vent(w, x, y, i) {
    const width = w.width, h = hash(w.seed, this.sub, (y - w.top) * width + x, 58);
    w.quiet[w.chunkAt(x, y)] = 0;
    const free = j => { const t = this.dens(w, j); return t >= 0 && t !== MUD_DENS; };
    const mud = j => this.kind(w, j) === MUD && !w.anchor[j];
    const side = h & 1 ? 1 : -1;
    const ways = h % P.MUD_BRANCH ? [[0, -1], [side, 0], [-side, 0]] : [[side, 0], [0, -1], [-side, 0]];
    for (const [dx, dy] of ways) {
      // A fila de lama começa na célula logo acima do gás e segue na direção (dx, dy).
      const x0 = x, y0 = y - 1, chain = [w.index(x0, y0)];
      let found = -1;
      for (let k = 1; k <= P.MUD_PUSH; k++) {
        const nx = x0 + dx * k, ny = y0 + dy * k;
        if (!w.inside(nx, ny)) break;
        const j = w.index(nx, ny);
        if (free(j)) { found = j; break; }
        if (!mud(j)) break;
        chain.push(j);
      }
      if (found < 0) continue;
      // Na boca (ar livre acima da superfície), a lama empurrada escorre para o lado, onde tem
      // apoio: a superfície estufa em domo, não sobe em coluna.
      if (dy && w.mat[found] === M.AR) {
        const fx = found % width, fy = w.top + Math.floor(found / width);
        for (const s of [side, -side]) {
          if (!w.inside(fx + s, fy) || !w.inside(fx + s, fy + 1)) continue;
          const j = found + s;
          if (w.mat[j] === M.AR && this.holds(w, fx + s, fy + 1)) { found = j; break; }
        }
      }
      for (let k = chain.length - 1; k >= 0; k--) { this.swap(w, chain[k], found); found = chain[k]; }
      this.swap(w, i, i - width);
      return;
    }
    if ((h >>> 8) % P.GAS_MUD_SEEP === 0) this.swap(w, i, i - width);
  }
  // O gás que encosta no espaço vazio passa para o ar simulado (air.js), onde se expande e sobe.
  // Bolha na superfície da água: depressa com ar em cima, mais devagar com ar só ao lado. Gás seco
  // (solto num poro, sem água em volta): logo.
  escape(w, x, y, i) {
    const width = w.width, air = j => w.mat[j] === M.AR, water = j => w.mat[j] === M.AGUA;
    const up = w.inside(x, y - 1) && air(i - width);
    const left = w.inside(x - 1, y), right = w.inside(x + 1, y), down = w.inside(x, y + 1);
    if (!up && !(left && air(i - 1)) && !(right && air(i + 1))) return false;
    const wet = (left && water(i - 1)) || (right && water(i + 1)) || (down && water(i + width));
    w.quiet[w.chunkAt(x, y)] = 0;
    const period = !wet ? P.GAS_RELEASE : up ? P.GAS_ESCAPE : P.GAS_ESCAPE * 4;
    if (hash(w.seed, this.sub, (y - w.top) * width + x, 53) % period) return false;
    w.mat[i] = M.AR; w.vx[i] = w.vy[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.sol[i] = 0;
    this.air.deposit(w, x, y);
    w.gasLedger.escapou++;
    w.poreVersion++; w.touch(x, y);
    return true;
  }
  // Chuva: gotas na primeira linha da região ativa, onde houver ar. Entram no livro-caixa.
  rain(w) {
    const n = Math.min(w.rain | 0, P.RAIN_MAX), colors = w.palette?.[M.AGUA];
    for (let k = 0; k < n; k++) {
      const h = hash(w.seed, w.tick, k, 54), x = w.ax + 1 + h % (w.aw - 2), y = w.ay, i = w.index(x, y);
      if (w.mat[i] !== M.AR) continue;
      // Com as partículas (M3), a chuva cai em gotas que voam e respingam no impacto.
      if (w.parts) { if (w.parts.drop(w, x, y, h)) w.ledger.adicionada += P.W_AGUA; continue; }
      w.mat[i] = M.AGUA; w.wat[i] = P.W_AGUA; w.ledger.adicionada += P.W_AGUA;
      w.anchor[i] = 0; w.vx[i] = 0; w.vy[i] = 16;
      if (colors?.length) { const c = 3 * ((h >>> 16) % (colors.length / 3)); w.cr[i] = colors[c]; w.cg[i] = colors[c + 1]; w.cb[i] = colors[c + 2]; }
      w.poreVersion++; w.touch(x, y);
    }
  }
  run(w) {
    if (w.rain) this.rain(w);
    const size = w.chunk;
    for (let s = 0; s < P.FLUID_SUBSTEPS; s++) {
      this.counter++;
      this.sub = w.tick * P.FLUID_SUBSTEPS + s;
      const dir = this.sub & 1 ? 1 : -1;
      for (let y = w.ay + w.ah - 1; y >= w.ay; y--) {
        let x = dir > 0 ? w.ax : w.ax + w.aw - 1;
        for (let chunk = 0; chunk < w.aw / size; chunk++, x += dir * size) {
          if (!w.awake(w.chunkAt(x, y))) continue;
          let i = w.index(x, y);
          for (let j = 0; j < size; j++, i += dir) {
            if (w.anchor[i] || this.stamp[i] === this.counter) continue;
            const k = this.kind(w, i);
            if (k >= 0) this.step(w, x + j * dir, y, i, k);
          }
        }
      }
      this.pressure(w);
    }
    this.air.run(w);
  }
  // Água parada e apoiada (faz parte de um corpo hidrostático). A pintada também conta.
  still(w, i, x, y) {
    if (w.mat[i] !== M.AGUA || w.vy[i]) return false;
    // Ácido grudado no teto não faz parte de corpo hidrostático.
    if (this.cmark[i] === this.sub + 1 && this.cdec[i]) return false;
    if (!w.inside(x, y + 1)) return true;
    const t = this.dens(w, i + w.width);
    return t < 0 || t >= 2;
  }
  // Pressão pela massa da coluna (a cada subpasso). Semente: água solta e parada num bloco acordado; o corpo se
  // estende por toda a água parada ligada a ela, inclusive a pintada.
  pressure(w) {
    const width = w.width, size = w.chunk, seen = this.seen, queue = this.queue;
    this.tag++; this.counter++;
    const tag = this.tag;
    for (let y = w.ay; y < w.ay + w.ah; y++) {
      for (let cx = w.ax; cx < w.ax + w.aw; cx += size) {
        if (!w.awake(w.chunkAt(cx, y))) continue;
        let i = w.index(cx, y);
        for (let x = cx; x < cx + size; x++, i++) {
          if (seen[i] === tag || w.mat[i] !== M.AGUA || w.anchor[i] || !this.still(w, i, x, y)) continue;
          this.body(w, i, tag, width, queue);
        }
      }
    }
  }
  body(w, start, tag, width, queue) {
    const seen = this.seen, src = this.sources, out = this.outlets;
    src.length = 0; out.length = 0;
    let head = 0, tail = 0;
    seen[start] = tag; queue[tail++] = start;
    while (head < tail) {
      const i = queue[head++], x = i % width, y = w.top + Math.floor(i / width);
      for (let d = 0; d < 4; d++) {
        const nx = d === 0 ? x - 1 : d === 1 ? x + 1 : x, ny = d === 2 ? y - 1 : d === 3 ? y + 1 : y;
        if (!w.inside(nx, ny)) continue;
        const j = i + (nx - x) + (ny - y) * width;
        const m = w.mat[j];
        // Ar acima de uma célula do corpo: superfície livre. Ar acima ou ao lado: saída possível.
        if (m === M.AR && d === 2) src.push(i);
        if (seen[j] === tag) continue;
        if (m === M.AGUA) {
          if (this.still(w, j, nx, ny)) { seen[j] = tag; queue[tail++] = j; }
        } else if (m === M.AR && d !== 3) { seen[j] = tag; out.push(j); }
      }
    }
    if (!src.length || !out.length) return;
    src.sort((a, b) => a - b);
    out.sort((a, b) => Math.floor(b / width) - Math.floor(a / width) || a - b);
    let s = 0, moved = 0;
    for (const o of out) {
      if (moved >= P.PRESSURE_RATE) break;
      while (s < src.length && w.mat[src[s]] !== M.AGUA) s++;
      if (s >= src.length) break;
      const from = src[s], head = Math.floor(o / width) - Math.floor(from / width);
      if (head < P.PRESSURE_HEAD) break;
      if (w.mat[o] !== M.AR) continue;
      this.swap(w, from, o);
      w.anchor[o] = 0;
      this.jet(w, o, head, width);
      s++; moved++;
    }
  }
  // Saída estreita vira jato: velocidade de queda livre da altura da coluna, com perda.
  jet(w, o, head, width) {
    w.vx[o] = w.vy[o] = 0;
    const x = o % width, y = w.top + Math.floor(o / width);
    const v = Math.min(P.WATER_VMAX, (Math.round(4 * Math.sqrt(P.FLUID_G * head)) * P.JET_KEEP) >> 3);
    const water = j => w.mat[j] === M.AGUA;
    // De onde veio a pressão: de baixo (furo no teto) ou de um lado (furo na parede).
    let dx = 0, dy = 0;
    if (w.inside(x, y + 1) && water(o + width)) dy = -1;
    else if (w.inside(x - 1, y) && water(o - 1)) dx = 1;
    else if (w.inside(x + 1, y) && water(o + 1)) dx = -1;
    else return;
    // Largura do furo: células vizinhas na mesma situação (ar, ou água que acabou de sair por ali).
    let run = 1;
    for (const s of [-1, 1]) for (let k = 1; k <= P.JET_HOLE; k++) {
      const nx = dy ? x + s * k : x, ny = dy ? y : y + s * k;
      if (!w.inside(nx, ny)) break;
      const j = w.index(nx, ny);
      const open = w.mat[j] === M.AR || (w.mat[j] === M.AGUA && this.stamp[j] === this.counter);
      const feed = dy ? w.inside(nx, ny + 1) && water(j + width) : w.inside(nx - dx, ny) && water(j - dx);
      if (!open || !feed) break;
      run++;
    }
    if (run > P.JET_HOLE) return;
    if (dy) w.vy[o] = -v; else w.vx[o] = dx * v;
  }
}
