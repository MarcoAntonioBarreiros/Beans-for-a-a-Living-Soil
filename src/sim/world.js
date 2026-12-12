import { P } from './params.js';
import { generate } from './gen.js';
import { Biology } from './bio.js';

const sum = array => array.reduce((a, b) => a + b, 0);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export class World {
  constructor(seed = 1, options = {}) {
    this.seed = seed | 0;
    this.poreVersion = 0;
    this.width = options.width ?? P.WORLD_W;
    this.pageH = options.pageH ?? P.PAGE_H;
    this.height = this.pageH * (options.pages ?? P.HOT_PAGES);
    this.aw = options.aw ?? P.ACTIVE_W;
    this.ah = options.ah ?? P.ACTIVE_H;
    // Maior região ativa que este mundo aceita (ação REGIAO, na fase gerada: a região cresce com o
    // zoom da câmera). As grades presas à região são alocadas com esta capacidade.
    this.maxAw = Math.max(this.aw, options.maxAw ?? this.aw);
    this.maxAh = Math.max(this.ah, options.maxAh ?? this.ah);
    this.chunk = options.chunk ?? P.CHUNK;
    this.generator = options.generator ?? generate;
    this.sleep = options.sleep ?? true;
    // Regra de apoio do agregado: distância máxima, em células, até o apoio (cabe em 6 bits).
    this.span = options.span ?? P.SUPPORT_SPAN;
    // Na cena de teste o agregado que perde o apoio se solta como grão (AREIA) em vez de cair inteiro.
    this.crumble = options.crumble ?? false;
    this.evaporate = options.evaporate ?? true;
    // Fase gerada (fase.js): o mundo tem fim embaixo (a região ativa não passa da última linha) e a
    // fase inteira cabe na janela quente, sem deslizar.
    this.finite = options.finite ?? false;
    // Recife do solo (G3): as colônias da fase que crescem durante a partida (a Simulation copia).
    this.recifeDados = options.recifeDados ?? null;
    // G4 (fase gerada): faixas, galerias, raízes e bolsões, para os sistemas vivos (minhocas etc.).
    this.g4 = options.g4 ?? null;
    // Avisado quando a região ativa anda (dx, dy em células) ou muda de tamanho (canto e tamanho
    // antigos): o ar simulado, que é relativo à região, vai junto (ver Simulation).
    this.moved = null;
    this.resized = null;
    // Fluidos do M2 (velocidade, dispersão, pressão, gás, viscoso): por ora só na cena pintada.
    this.fluid = options.fluid ?? false;
    // Chuva: gotas por tique (ferramenta da cena de teste; faz parte do estado da simulação).
    this.rain = 0;
    // Partículas livres (M3): criadas pela simulação quando os fluidos estão ligados.
    this.parts = null;
    this.desenho = null;
    this.tick = this.top = this.ax = this.ay = 0;
    this.fx = this.width >> 1;
    this.fy = P.SURFACE;
    const size = this.width * this.height;
    this.mat = new Uint8Array(size);
    this.flags = new Uint8Array(size);
    this.wat = new Uint8Array(size);
    // Cor do grão (RGB), herdada da pintura e levada junto quando ele se move. Só o render lê.
    this.cr = new Uint8Array(size);
    this.cg = new Uint8Array(size);
    this.cb = new Uint8Array(size);
    // 1 = sólido pintado, parado até ser perturbado (não passa pela regra de apoio); 2 = fluido das
    // bancadas de ensaio, parado do mesmo jeito, mas desenhado como fluido.
    this.anchor = new Uint8Array(size);
    // Velocidade do fluido, em 1/8 de célula por subpasso (y positivo para baixo). Viaja com a célula.
    this.vx = new Int8Array(size);
    this.vy = new Int8Array(size);
    // Solutos (M4): na água, o que está dissolvido (solk) e quanto (sol); no óxido e no
    // superfosfato, o estoque; no gás, a pressão. Viajam com a célula.
    this.sol = new Uint8Array(size);
    this.solk = new Uint8Array(size);
    // Brilho das reações (emissão por alguns tiques, no lugar da reação). Só o render lê.
    this.glow = new Uint8Array(size);
    // Lote 24: a cor carimbada da vegetação ((espécie << 24) | rgb; recife.js, carimbada).
    this.vcor = new Uint32Array(size);
    // Livro-caixa do gás: criado por reações e o que passou para o ar simulado.
    this.gasLedger = { criado: 0, escapou: 0, queimado: 0 };
    // J2: ferro que a pioverdina capturou (o complexo sai da água; a Pseudomonas o usa na Parte B).
    this.solutos = { feCapturado: 0 };
    // Cores de cada material tiradas da pintura, para as células criadas depois (ver pintura.js).
    this.palette = options.palette ?? null;
    this.bio = new Biology(size);
    this.cols = this.width / this.chunk;
    this.quiet = new Uint8Array(this.cols * this.height / this.chunk);
    this.cold = new Map();
    this.visited = new Set();
    // engolida (G4): água dentro das minhocas (comida com o solo) e a que saiu da fase com elas.
    // decomposta (J2): a água da matéria orgânica que virou gás no bolsão anóxico.
    // C1: drenada (saiu pelo fundo), escoada (enxurrada) e bebida (pela raiz viva).
    this.ledger = { gerada: 0, adicionada: 0, removida: 0, evaporada: 0, absorvida: 0, engolida: 0, coloforo: 0, decomposta: 0, drenada: 0, escoada: 0, bebida: 0 };
    // C1: o clima (clima.js), quando a simulação o cria.
    this.clima = null;
    this.lastGenerated = -1;
    this.dormantWater = 0;
    for (let y = 0; y < this.height; y += this.pageH) this.loadPage(y / this.pageH, y * this.width);
    this.place(this.fx, this.fy, true);
  }
  index(x, y) { return (y - this.top) * this.width + x; }
  inside(x, y) { return x >= this.ax && x < this.ax + this.aw && y >= this.ay && y < this.ay + this.ah; }
  chunkAt(x, y) { return Math.floor((y - this.top) / this.chunk) * this.cols + Math.floor(x / this.chunk); }
  awake(c) { return !this.sleep || this.quiet[c] < P.SLEEP_TICKS; }
  touch(x, y) {
    const s = this.chunk;
    const left = Math.max(0, Math.floor((x - 1) / s));
    const right = Math.min(this.cols - 1, Math.floor((x + 1) / s));
    const first = Math.max(0, Math.floor((y - this.top - 1) / s));
    const last = Math.min(this.height / s - 1, Math.floor((y - this.top + 1) / s));
    for (let row = first; row <= last; row++)
      for (let col = left; col <= right; col++) this.quiet[row * this.cols + col] = 0;
  }
  congelar(page, offset) {
    const end = offset + this.pageH * this.width;
    const bio = this.bio.freeze(offset, end), wat = this.wat.slice(offset, end);
    this.cold.set(page, { mat: this.mat.slice(offset, end), flags: this.flags.slice(offset, end),
      wat, bio, cr: this.cr.slice(offset, end), cg: this.cg.slice(offset, end), cb: this.cb.slice(offset, end), anchor: this.anchor.slice(offset, end),
      vx: this.vx.slice(offset, end), vy: this.vy.slice(offset, end), sol: this.sol.slice(offset, end), solk: this.solk.slice(offset, end), vcor: this.vcor.slice(offset, end),
      tiqueCongelada: this.tick, agua: sum(wat), biomassa: bio.biomassa });
  }
  descongelar(page, offset) {
    const data = this.cold.get(page);
    for (const key of ['mat', 'wat', 'flags', 'cr', 'cg', 'cb', 'anchor', 'vx', 'vy', 'sol', 'solk', 'vcor']) this[key].set(data[key], offset);
    this.bio.restore(offset, data.bio);
    this.cold.delete(page);
  }
  loadPage(page, offset) {
    if (this.cold.has(page)) return this.descongelar(page, offset);
    // O gerador pode escrever também a cor e a ancoragem (recebe o mundo como último argumento).
    const y0 = page * this.pageH;
    const total = this.generator(this.seed, this.width, y0, this.pageH, this.mat, this.wat, offset, this);
    if (page > this.lastGenerated) {
      this.ledger.gerada += total;
      this.lastGenerated = page;
    } else this.dormantWater -= total;
  }
  slide(dir) {
    const n = this.pageH * this.width, size = this.mat.length;
    const down = dir === 1, outgoing = down ? 0 : size - n;
    const page = (this.top + outgoing / this.width) / this.pageH;
    if (this.visited.has(page)) this.congelar(page, outgoing);
    else this.dormantWater += sum(this.wat.subarray(outgoing, outgoing + n));
    const target = down ? 0 : n, start = down ? n : 0, end = down ? size : size - n;
    const blank = down ? size - n : 0;
    for (const layer of [this.mat, this.flags, this.wat, this.cr, this.cg, this.cb, this.anchor, this.vx, this.vy, this.sol, this.solk, this.glow, this.vcor]) {
      layer.copyWithin(target, start, end);
      layer.fill(0, blank, blank + n);
    }
    this.bio.shift(target, start, end, blank, n);
    const cells = this.chunk * this.chunk;
    this.quiet.copyWithin(target / cells, start / cells, end / cells);
    this.quiet.fill(0, blank / cells, (blank + n) / cells);
    this.top += dir * this.pageH;
    this.poreVersion++;
    this.loadPage((this.top + blank / this.width) / this.pageH, blank);
  }
  place(x, y, initial = false) {
    this.fx = x; this.fy = y;
    const s = this.chunk, left = this.ax, top = this.ay;
    const align = n => Math.floor(n / s) * s;
    if (initial || Math.abs(x - (left + (this.aw >> 1))) >= s)
      this.ax = clamp(align(x - (this.aw >> 1)), 0, this.width - this.aw);
    const above = Math.floor(this.ah / 3);
    if (initial || Math.abs(y - (top + above)) >= s)
      this.ay = Math.max(0, align(y - above));
    if (this.finite) this.ay = Math.min(this.ay, this.top + this.height - this.ah);
    if (!initial && left === this.ax && top === this.ay) return;
    if (!initial) this.moved?.(this.ax - left, this.ay - top);
    while (this.ay < this.top) this.slide(-1);
    while (this.ay + this.ah > this.top + this.height) this.slide(1);
    this.wake(left, top, this.aw, this.ah, initial);
  }
  // Acorda os pedaços da região que estavam fora da anterior (canto left, top; tamanho ow × oh).
  wake(left, top, ow, oh, all = false) {
    const s = this.chunk;
    for (let cy = this.ay; cy < this.ay + this.ah; cy += s) {
      this.visited.add(Math.floor(cy / this.pageH));
      for (let cx = this.ax; cx < this.ax + this.aw; cx += s) {
        if (all || cx < left || cx >= left + ow || cy < top || cy >= top + oh) {
          // A borda que continuou ativa volta a ter vizinhos acessíveis.
          this.touch(cx,cy);this.touch(cx+s-1,cy);
          this.touch(cx,cy+s-1);this.touch(cx+s-1,cy+s-1);
        }
      }
    }
  }
  // Muda o tamanho da região ativa (ação REGIAO; só no mundo com fim, a fase gerada, que fica toda
  // na janela quente). Arredonda aos pedaços, cabe na capacidade e no mundo, recentra no foco e
  // acorda o que entrou.
  resize(aw, ah) {
    if (!this.finite) return;
    const s = this.chunk, up = n => Math.ceil(n / s) * s;
    aw = clamp(up(aw), s, Math.min(this.maxAw, this.width));
    ah = clamp(up(ah), s, Math.min(this.maxAh, this.height));
    if (aw === this.aw && ah === this.ah) return;
    const left = this.ax, top = this.ay, ow = this.aw, oh = this.ah;
    this.aw = aw; this.ah = ah;
    this.ax = clamp(Math.floor((this.fx - (aw >> 1)) / s) * s, 0, this.width - aw);
    this.ay = clamp(Math.floor((this.fy - Math.floor(ah / 3)) / s) * s, this.top, this.top + this.height - ah);
    this.wake(left, top, ow, oh);
    this.resized?.(left, top, ow, oh);
  }
  account() {
    for (let y = this.ay; y < this.ay + this.ah; y += this.chunk) {
      const first = this.chunkAt(this.ax, y);
      for (let c = first; c < first + this.aw / this.chunk; c++)
        if (this.quiet[c] < P.SLEEP_TICKS) this.quiet[c]++;
    }
  }
  totalWater() {
    let total = this.dormantWater + sum(this.wat) + (this.parts ? this.parts.water() : 0) + (this.clima ? this.clima.emTransito() : 0);
    for (const page of this.cold.values()) total += page.agua;
    return total;
  }
}
