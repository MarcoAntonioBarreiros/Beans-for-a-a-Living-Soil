import { M, P, HARD, SOL, RECIFE, CARGAS } from './params.js';
import { hash } from './rng.js';
import { release } from './materials.js';
import { ESPECIE } from './recife.js';
import { FX } from './desenho.js';

// Partículas livres (M3), como no Noita: a célula que recebe impulso sai da grade e voa, levando
// tudo o que tinha (material, cor herdada da pintura, água, biologia e soluto). Voa com gravidade e
// arrasto, quica ou escorre nas paredes e, ao parar, volta à grade na primeira posição livre.
// A matéria é conservada: nada é criado nem apagado aqui, exceto o que entra pelo livro-caixa
// (gotas da cápsula e da chuva) e as faíscas, que não são matéria.
//
// Tudo em inteiros: posição e velocidade em 1/256 de célula (por tique). Arrays contíguos, sem
// objeto por partícula; a partícula que acaba dá lugar à última da lista (ordem determinística).
// A partícula só ocupa espaço vazio (ar): ao entrar numa célula ocupada, colide.
//
// Tipos: MATERIA (célula solta; sem material e com biologia = microcolônia, base da descarga da
// carga do colêmbolo), PROJETIL (o tiro do lançador, que estoura no impacto), FAISCA (brasa
// emissiva que gruda no teto e pinga esfriando; não é matéria) e POEIRA (fria, da explosão; não é
// matéria, só some).
//
// J2 (Parte B): o pedaço de colônia do recife (VIDA) voa como colônia e recoloniza onde cai (o mundo
// decide como, em cargas.js: `vida`); as bolhas de metano e de CO₂ do plastrão são projéteis que
// estouram em nuvem no ar (a quantidade de gás vai em `sol`).

export const KIND = Object.freeze({ MATERIA: 0, PROJETIL: 1, FAISCA: 2, POEIRA: 3 });
export const CARGA = Object.freeze({ AGUA: 1, AR: 2, ACIDO: 3, FAISCA: 4, METANO: 5, CO2: 6 });
const ONE = 256, HALF = 128;
const sign = v => (v > 0) - (v < 0);
const abs = Math.abs;
// Cor da gota no ar (a mesma do shader para gota solta), para o rastro das partículas d'água.
const DROP = [102, 173, 184];

export class Particles {
  constructor(w, max = P.PART_MAX) {
    this.max = max; this.n = 0; this.serial = 0; this.peak = 0;
    const I = () => new Int32Array(max), B = () => new Uint8Array(max);
    this.x = I(); this.y = I(); this.vx = I(); this.vy = I(); this.id = I(); this.sem = I();
    // Semente de sorteio de cada partícula: vem de onde e quando ela nasceu (semente do mundo, tique,
    // célula de origem e a ordem dela naquela célula), não do contador global. Assim o que nasce longe
    // não muda os sorteios daqui. `id` segue único (chave das doses e dos tiros).
    this.semTick = -1; this.semConta = new Map();
    this.mat = B(); this.wat = B(); this.cr = B(); this.cg = B(); this.cb = B();
    this.org = B(); this.int = B(); this.eps = B(); this.sol = B(); this.solk = B();
    this.kind = B(); this.carga = B(); this.bounce = B(); this.glow = B();
    this.stick = new Int8Array(max); this.age = new Uint16Array(max); this.life = new Uint16Array(max);
    // Ganchos das reações (M4): chamados no impacto de uma partícula e na explosão.
    this.reactions = null;
    // Explosões recentes, só para o desenho (clarão do M5): {x, y, energia, tique}. A simulação
    // nunca lê esta lista, e ela não entra no hash.
    this.flashes = [];
    // Quem precisa saber das explosões no mesmo tique (o colêmbolo, os nematoides e as minhocas):
    // (x, y, energia, raio).
    this.aoExplodir = null;
    // Lago vivo (Defesa): a espoleta de contato da carga de profundidade; (x, y) → algum bicho ali?
    this.tocaBicho = null;
    // J2: as cargas (cargas.js): sabem quando uma célula de colônia sai da grade e decidem onde ela
    // volta (solta(w, i, k) e pousar(w, parts, k, x, y)).
    this.vida = null;
    // Fase da água: a cápsula que sai do colóforo leva a água dele (id do projétil → { agua, forca }):
    // no estouro vira só essa água, com o soluto na força que tinha (nada é criado).
    this.doses = new Map();
    // Etapa A2: cargas de profundidade (a cápsula de ar que entrou na água). Não ocupam a grade:
    // {x, y, s (velocidade), a (fração de célula), d (sentido no fundo), parado, idade, id, bolhas}.
    this.profundas = [];
    this.w = w;
  }
  // Água guardada nas partículas (entra no livro-caixa do mundo).
  water() { let t = 0; for (let k = 0; k < this.n; k++) t += this.wat[k]; for (const d of this.doses.values()) t += d.agua; return t; }
  // Nova partícula na posição (em 1/256 de célula) com velocidade; -1 se o teto foi atingido.
  spawn(x, y, vx, vy, kind = KIND.MATERIA) {
    if (this.n >= this.max) return -1;
    const k = this.n++;
    if (this.n > this.peak) this.peak = this.n;
    this.x[k] = x; this.y[k] = y; this.vx[k] = vx; this.vy[k] = vy; this.id[k] = this.serial++;
    this.sem[k] = this.semente(x, y);
    this.mat[k] = this.wat[k] = this.cr[k] = this.cg[k] = this.cb[k] = 0;
    this.org[k] = this.int[k] = this.eps[k] = this.sol[k] = this.solk[k] = 0;
    this.kind[k] = kind; this.carga[k] = this.bounce[k] = this.glow[k] = 0;
    this.stick[k] = 0; this.age[k] = 0; this.life[k] = 0;
    return k;
  }
  // Semente da partícula que nasce agora em (x, y) (em 1/256 de célula).
  semente(x, y) {
    const w = this.w, t = w ? w.tick : 0, cel = Math.imul(y >> 8, 65536) + (x >> 8);
    if (t !== this.semTick) { this.semTick = t; this.semConta.clear(); }
    const n = this.semConta.get(cel) || 0; this.semConta.set(cel, n + 1);
    return hash(hash(w ? w.seed : 0, t, cel, 77), t, n, 78) | 0;
  }
  remove(k) {
    // Uma cápsula do colóforo que some sem estourar (saiu do mundo) leva a água para fora do livro.
    if (this.doses.size && this.doses.has(this.id[k])) { this.w.ledger.removida += this.doses.get(this.id[k]).agua; this.doses.delete(this.id[k]); }
    const last = --this.n;
    if (k === last) return;
    for (const a of [this.x, this.y, this.vx, this.vy, this.id, this.sem, this.mat, this.wat, this.cr, this.cg, this.cb,
      this.org, this.int, this.eps, this.sol, this.solk, this.kind, this.carga, this.bounce, this.glow,
      this.stick, this.age, this.life]) a[k] = a[last];
  }
  // Tira a célula da grade e a lança. O agregado perde a coesão (vira grão solto).
  lift(w, cx, cy, vx, vy) {
    if (!w.inside(cx, cy)) return -1;
    const i = w.index(cx, cy), m = w.mat[i];
    if (m === M.AR) return -1;
    const k = this.spawn(cx * ONE + HALF, cy * ONE + HALF, vx, vy);
    if (k < 0) return -1;
    this.mat[k] = m === M.AGREGADO ? M.AREIA : m; this.wat[k] = w.wat[i];
    this.cr[k] = w.cr[i]; this.cg[k] = w.cg[i]; this.cb[k] = w.cb[i];
    this.org[k] = w.bio.organismo(i); this.int[k] = w.bio.intensidade(i); this.eps[k] = w.bio.eps(i);
    if (w.sol) { this.sol[k] = w.sol[i]; this.solk[k] = w.solk[i]; w.sol[i] = w.solk[i] = 0; }
    // Gesso que voa é estilhaço (sol = 1): ao pousar, é cascalho e não se parte de novo.
    if (m === M.GESSO) this.sol[k] = 1;
    // Pedaço de colônia do recife arrancado: voa como colônia (sol: a colônia; solk: a espécie) e
    // recoloniza onde cai (J2, Parte B; antes virava detrito).
    if (m === M.VIDA) this.vida?.solta(w, i, k);
    w.mat[i] = M.AR; w.wat[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.anchor[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.flags[i] = 0;
    w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    w.poreVersion++; w.touch(cx, cy);
    // O que estava preso a ela passa a depender do próprio apoio.
    if (w.palette) release(w, cx, cy, 1);
    return k;
  }
  // Célula livre para a partícula ocupar (dentro da região ativa e vazia).
  free(w, cx, cy) { return w.inside(cx, cy) && w.mat[w.index(cx, cy)] === M.AR; }
  // Devolve a partícula à grade na primeira célula livre perto dela. Falso se não achou lugar.
  land(w, k) {
    const cx = this.x[k] >> 8, cy = this.y[k] >> 8;
    // Quanto mais tempo sem lugar, mais longe procura.
    // Até 16 células; presa há muito tempo (explosão grande), até 48.
    // O gás não procura longe: sem lugar logo ali (dentro de outro gás, preso no solo), junta-se ao
    // ar simulado (air.js), como o gás que escapa. A busca larga de milhares de bolhas travava tudo.
    const gas = this.mat[k] === M.GAS;
    const [tx, ty] = this.nearest(w, cx, cy, gas ? P.PART_GAS_REACH : Math.min(this.age[k] > P.PART_AGE_MAX * 2 ? 48 : 16, 3 + (this.age[k] >> 3)));
    if (tx < 0 && gas && this.reactions?.air) {
      // A bolha de fosfina acende sozinha no ar (fogo-fátuo); as outras se juntam ao ar.
      if (this.solk[k] === SOL.FOSFINA && w.fire && this.free(w, cx, cy)) w.fire.fatuo(w, w.index(cx, cy));
      else { this.reactions.air.deposit(w, cx, cy, this.solk[k]); w.gasLedger.escapou++; }
      this.remove(k);
      return true;
    }
    if (tx < 0) return false;
    const i = w.index(tx, ty), m = this.mat[k];
    // Colônia: volta à grade como colônia (as cargas decidem se ela age, se é Fusarium que se espalha
    // ou se só fica, como as do recife).
    if (m === M.VIDA && this.vida) { this.vida.pousar(w, this, k, tx, ty); this.remove(k); return true; }
    if (!m) {
      // Microcolônia: a biologia passa para o sólido logo abaixo (ou ao lado) de onde ela parou.
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const j = w.inside(tx + dx, ty + dy) ? w.index(tx + dx, ty + dy) : -1;
        if (j >= 0 && w.mat[j] !== M.AR && w.mat[j] !== M.AGUA && w.mat[j] !== M.GAS) { this.colonize(w, k, tx + dx, ty + dy); break; }
      }
      this.remove(k);
      return true;
    }
    w.mat[i] = m; w.wat[i] = this.wat[k];
    w.cr[i] = this.cr[k]; w.cg[i] = this.cg[k]; w.cb[i] = this.cb[k];
    w.anchor[i] = 0; w.flags[i] = 0;
    w.bio.definir(i, this.org[k], this.int[k]); w.bio.definirEps(i, this.eps[k]);
    if (w.sol) { w.sol[i] = this.sol[k]; w.solk[i] = this.solk[k]; }
    // O líquido entra na grade com a velocidade que trazia (1/8 de célula por subpasso dos fluidos).
    const liquid = m === M.AGUA || m === M.MUCILAGEM;
    const fv = v => Math.max(-P.WATER_VMAX, Math.min(P.WATER_VMAX, v >> 6));
    w.vx[i] = liquid ? fv(this.vx[k]) : 0; w.vy[i] = liquid ? fv(this.vy[k]) : 0;
    w.poreVersion++; w.touch(tx, ty);
    this.remove(k);
    return true;
  }
  // Célula livre mais próxima de (cx, cy), em anéis até `reach`; [-1, -1] se não houver.
  // Só vale a célula que se alcança em linha reta sem cruzar material que resiste (pedra, raiz,
  // quartzo): a busca não põe nada do outro lado de uma parede.
  nearest(w, cx, cy, reach) {
    if (this.free(w, cx, cy)) return [cx, cy];
    for (let r = 1; r <= reach; r++)
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (abs(dx) !== r && abs(dy) !== r) continue;
        if (this.free(w, cx + dx, cy + dy) && this.clear(w, cx, cy, cx + dx, cy + dy)) return [cx + dx, cy + dy];
      }
    return [-1, -1];
  }
  clear(w, x0, y0, x1, y1) {
    const sx = sign(x1 - x0), sy = sign(y1 - y0), adx = abs(x1 - x0), ady = -abs(y1 - y0);
    let err = adx + ady, x = x0, y = y0;
    while (x !== x1 || y !== y1) {
      const e2 = 2 * err;
      if (e2 >= ady) { err += ady; x += sx; }
      if (e2 <= adx) { err += adx; y += sy; }
      if (x === x1 && y === y1) break;
      if (!w.inside(x, y) || HARD[w.mat[w.index(x, y)]] >= 255) return false;
    }
    return true;
  }
  // Deposita a microcolônia (partícula sem material) no sólido atingido.
  colonize(w, k, hx, hy) {
    if (!w.inside(hx, hy)) return;
    const j = w.index(hx, hy);
    if (w.mat[j] === M.AR || w.mat[j] === M.AGUA || w.mat[j] === M.GAS) return;
    if (this.int[k] > w.bio.intensidade(j)) w.bio.definir(j, this.org[k], this.int[k]);
    w.touch(hx, hy);
  }
  run(w) {
    for (let k = 0; k < this.n;) {
      if (this.update(w, k)) k++;
    }
    if (this.profundas.length) this.afundar(w);
  }
  // ---------- Carga de profundidade (A2) ----------
  // A cápsula de ar k entra na água em (x, y): sai da lista de partículas e vira carga.
  mergulhar(w, k, x, y) {
    const s = Math.min(P.PROF_VMAX, ((abs(this.vx[k]) + abs(this.vy[k])) * P.PROF_V0) >> 8);
    this.profundas.push({ x, y, s, a: 0, d: sign(this.vx[k]), parado: 0, idade: 0, id: this.id[k], sem: this.sem[k], fundo: false, bolhas: [] });
    this.remove(k);
  }
  afundar(w) {
    const agua = (x, y) => w.inside(x, y) && w.mat[w.index(x, y)] === M.AGUA;
    const vazio = (x, y) => w.inside(x, y) && (w.mat[w.index(x, y)] === M.AR || w.mat[w.index(x, y)] === M.GAS);
    for (let n = 0; n < this.profundas.length;) {
      const c = this.profundas[n];
      // Fora da região ativa nada anda (nem a água em volta): ela espera.
      if (!w.inside(c.x, c.y)) { n++; continue; }
      c.idade++;
      // Bolhas (só desenho): sobem até sair da água.
      for (let b = c.bolhas.length - 1; b >= 0; b--) { const q = c.bolhas[b]; q.t++; if (q.t & 1) q.y--; if (!agua(q.x, q.y) || q.t > 90) c.bolhas.splice(b, 1); }
      if (c.idade % P.PROF_BOLHA === 0 && c.bolhas.length < 12) c.bolhas.push({ x: c.x + ((hash(w.seed, c.sem, c.idade, 120) % 3) - 1), y: c.y - 1, t: 0 });
      let estoura = c.idade >= P.PROF_PAVIO;
      if (!estoura && !agua(c.x, c.y)) {
        // Fora da água (a cratera da entrada, um bolsão de ar): cai até a água ou até bater.
        if (vazio(c.x, c.y + 1) || agua(c.x, c.y + 1)) c.y++; else estoura = true;
      } else if (!estoura) {
        if (!agua(c.x, c.y + 1)) c.fundo = true;
        // Afundando na água aberta, devagar; depois de tocar o fundo, escorregando pelo declive.
        c.s = Math.min(c.fundo ? P.PROF_ROLA : P.PROF_VMAX, c.s + P.PROF_G);
        c.a += c.s;
        // Parada: nem afunda nem tem declive para descer (no ponto mais baixo).
        let parou = !agua(c.x, c.y + 1) && !this.descida(w, c, agua);
        while (!parou && c.a >= 256) {
          c.a -= 256;
          // Afunda; no fundo, desce o declive (a diagonal ou o lado que leva a uma descida perto).
          if (agua(c.x, c.y + 1)) { c.y++; continue; }
          const lado = this.descida(w, c, agua);
          if (!lado) { parou = true; break; }
          c.d = lado;
          if (agua(c.x + lado, c.y + 1)) { c.x += lado; c.y++; } else c.x += lado;
        }
        if (!parou) c.parado = 0;
        else { c.a = 0; c.s = 0; c.parado++; }
        estoura = c.parado >= P.PROF_PARADO;
        // Lago vivo: também estoura quando encosta num bicho (o caçador, o nematoide, o ácaro).
        if (!estoura && this.tocaBicho?.(c.x, c.y)) estoura = true;
      }
      if (estoura) {
        // A explosão do seco, na célula em que ela se apoia (ou onde está, se não houver apoio).
        const hx = c.x, hy = agua(c.x, c.y + 1) || vazio(c.x, c.y + 1) ? c.y : c.y + 1;
        this.profundas.splice(n, 1);
        this.explode(w, hx, hy, P.EXPLO_ENERGY, P.EXPLO_RADIUS, c.x, c.y);
        continue;
      }
      n++;
    }
  }
  // Para que lado o fundo desce: o lado com uma célula d'água mais baixa a até PROF_OLHA células,
  // andando por água; primeiro o sentido em que ela vinha. 0: está no ponto mais baixo.
  descida(w, c, agua) {
    let melhor = 0, dist = 1e9;
    for (const d of c.d ? [c.d, -c.d] : [1, -1]) {
      for (let j = 1; j <= P.PROF_OLHA; j++) {
        if (!agua(c.x + d * j, c.y)) break;
        if (agua(c.x + d * j, c.y + 1)) { if (j < dist) { dist = j; melhor = d; } break; }
      }
    }
    return melhor;
  }
  // Um tique de uma partícula. Devolve falso se ela saiu da lista (o índice k passa a ser outra).
  update(w, k) {
    this.age[k]++;
    const kind = this.kind[k];
    if (kind === KIND.FAISCA || kind === KIND.POEIRA) {
      // Brasa grudada (no teto, 2, ou no chão, 3): esfria pela metade da velocidade.
      const hung = this.stick[k];
      if ((!hung || (this.age[k] & 1) === 0) && --this.life[k] === 0) { this.remove(k); return false; }
      if (hung) {
        const cx = this.x[k] >> 8, cy = this.y[k] >> 8, by = hung === 2 ? cy - 1 : cy + 1;
        const open = (a, b) => w.inside(a, b) && (w.mat[w.index(a, b)] === M.AR || w.mat[w.index(a, b)] === M.GAS);
        // O apoio sumiu: volta a cair. No teto, pinga de vez em quando.
        if (open(cx, by)) { this.stick[k] = 0; this.vx[k] = this.vy[k] = 0; }
        else if (hung === 2 && hash(w.seed, w.tick, this.sem[k], 86) % P.SPARK_DRIP === 0) { this.stick[k] = 0; this.vx[k] = 0; this.vy[k] = P.SPARK_DRIP_V; }
        else return true;
      }
    }
    if (this.age[k] > P.PART_AGE_MAX * 2 && kind === KIND.MATERIA) {
      // Presa sem lugar por muito tempo: tenta pousar com alcance maior a cada tique.
      if (this.land(w, k)) return false;
    }
    const m = this.mat[k], gas = m === M.GAS, liquid = m === M.AGUA || m === M.MUCILAGEM;
    // Escorrendo pela parede (a gota que bateu de lado): desce devagar enquanto há parede ao lado.
    if (this.stick[k] === 2) return this.hang(w, k);
    if (this.stick[k]) return this.creep(w, k);
    let vx = this.vx[k], vy = this.vy[k];
    // O projétil do lançador cai bem menos (PROJ_G): o tiro vai quase reto até o alvo, até o teto.
    vy += gas ? -P.PART_GAS_LIFT : kind === KIND.PROJETIL ? P.PROJ_G : kind === KIND.POEIRA ? P.DUST_G : P.PART_G;
    const drag = gas ? P.PART_GAS_DRAG : kind === KIND.POEIRA ? P.DUST_DRAG : P.PART_DRAG;
    vx -= (vx * drag) >> 8; vy -= (vy * drag) >> 8;
    vx = Math.max(-P.PART_VMAX, Math.min(P.PART_VMAX, vx)); vy = Math.max(-P.PART_VMAX, Math.min(P.PART_VMAX, vy));
    this.vx[k] = vx; this.vy[k] = vy;
    let x = this.x[k], y = this.y[k], cx = x >> 8, cy = y >> 8;
    // A célula onde ela está foi ocupada (a água escorreu para lá): pousa por perto.
    const light = kind === KIND.FAISCA || kind === KIND.POEIRA;
    if (!light && !this.free(w, cx, cy)) {
      // A2: a cápsula de ar lançada de dentro da água (o colêmbolo boiando atira para baixo) afunda.
      if (kind === KIND.PROJETIL && this.carga[k] === CARGA.AR && w.inside(cx, cy) && w.mat[w.index(cx, cy)] === M.AGUA) { this.mergulhar(w, k, cx, cy); return false; }
      if (kind === KIND.PROJETIL) { this.burst(w, k, cx, cy, cx, cy, false, true); return false; }
      if (this.land(w, k)) return false;
    }
    // Varredura em passos de no máximo uma célula: não atravessa parede de uma célula.
    const steps = Math.max(1, Math.ceil(Math.max(abs(vx), abs(vy)) / ONE));
    for (let s = 1; s <= steps; s++) {
      const nx = this.x[k] + Math.trunc(vx * s / steps) - Math.trunc(vx * (s - 1) / steps);
      const ny = this.y[k] + Math.trunc(vy * s / steps) - Math.trunc(vy * (s - 1) / steps);
      const ncx = nx >> 8, ncy = ny >> 8;
      if (ncx === cx && ncy === cy) { this.x[k] = nx; this.y[k] = ny; continue; }
      const pass = (a, b) => light ? w.inside(a, b) && (w.mat[w.index(a, b)] === M.AR || w.mat[w.index(a, b)] === M.GAS) : this.free(w, a, b);
      let blockX = false, blockY = false;
      if (!pass(ncx, ncy)) {
        blockX = ncx !== cx && !pass(ncx, cy);
        blockY = ncy !== cy && !pass(cx, ncy);
        if (!blockX && !blockY) { blockX = ncx !== cx; blockY = ncy !== cy; }
      } else if (ncx !== cx && ncy !== cy && !pass(ncx, cy) && !pass(cx, ncy)) {
        // Fresta diagonal entre dois sólidos: não passa.
        blockX = blockY = true;
      }
      if (blockX || blockY) {
        const hx = blockX && !blockY ? ncx : cx, hy = blockY ? ncy : cy;
        return this.collide(w, k, cx, cy, blockY ? hx : ncx, hy, blockX, blockY);
      }
      this.x[k] = nx; this.y[k] = ny; cx = ncx; cy = ncy;
    }
    // Faísca dentro de gás inflamável: acende (reações em cadeia, reacoes.js).
    if (kind === KIND.FAISCA && this.reactions && w.inside(cx, cy)) {
      const i = w.index(cx, cy);
      if (w.mat[i] === M.GAS) this.reactions.schedule(w, i, 1);
      else if (w.mat[i] === M.AR) this.reactions.scheduleAir(w, this.reactions.airAt(w, cx, cy), 1);
    }
    // Gota de ácido caindo: solta atrás de si um rastro de poeira roxa que brilha e apaga (cauda de
    // cometa; não é matéria).
    if (kind === KIND.MATERIA && this.solk[k] === 1 && this.sol[k] && vy > P.ACID_TAIL_V && hash(w.seed, w.tick, this.sem[k], 90) % P.ACID_TAIL === 0) this.tail(w, k);
    // Quase parada e apoiada: pousa (o grão segue pela física da grade: cai e escorrega).
    if (kind === KIND.MATERIA && abs(vx) + abs(vy) < P.PART_LAND_V && !gas && !this.free(w, cx, cy + 1)) {
      if (this.land(w, k)) return false;
    }
    if (gas && abs(vx) + abs(vy) < P.PART_LAND_V && this.age[k] > 4) { if (this.land(w, k)) return false; }
    return true;
  }
  // Pó do actinomiceto tocado (G3): esporos, poeira fria e fosca (carga 1: sem o brilho da poeira
  // da explosão), na cor da colônia, saindo devagar em volta de (cx, cy). Não é matéria: só some.
  // `sobe`: empurrão para cima (os esporos que o calor do fogo levanta).
  esporos(w, cx, cy, r, g, b, n, sobe = 0) {
    for (let q = 0; q < n; q++) {
      const h = hash(w.seed, w.tick, cy * w.width + cx + q * 7919, 99), v = RECIFE.PO_V;
      const p = this.spawn(cx * ONE + HALF, cy * ONE + HALF, (h % (2 * v + 1)) - v, ((h >>> 10) % (2 * v + 1)) - v - sobe, KIND.POEIRA);
      if (p < 0) return;
      this.carga[p] = 1; this.life[p] = RECIFE.PO_VIDA + ((h >>> 20) % RECIFE.PO_VIDA);
      this.cr[p] = r; this.cg[p] = g; this.cb[p] = b;
    }
  }
  tail(w, k) {
    const h = hash(w.seed, w.tick, this.sem[k], 91);
    const p = this.spawn(this.x[k], this.y[k], ((h & 255) - 128) >> 1, this.vy[k] >> 2, KIND.POEIRA);
    if (p < 0) return;
    this.life[p] = P.ACID_TAIL_LIFE + (h >>> 8) % P.ACID_TAIL_LIFE;
    this.cr[p] = 140 + ((h >>> 16) & 63); this.cg[p] = 60 + ((h >>> 22) & 31); this.cb[p] = 220 + ((h >>> 27) & 31);
  }
  // Ácido grudado encostado no calcário: efervesce (reacoes.js, fizzGota), como a gota pousada.
  corroi(w, k, x, y) {
    if (this.solk[k] !== SOL.ACIDO || this.sol[k] < P.ACID_COST_CA || !this.reactions || !w.inside(x, y)) return false;
    const i = w.index(x, y);
    if (w.mat[i] !== M.CALCARIO || hash(w.seed, w.tick, this.sem[k], 87) % P.REA_ACID_CA !== 0) return false;
    this.reactions.fizzGota(w, i, this, k);
    return true;
  }
  // Ácido grudado no teto: segura ACID_HOLD tiques (inércia do grudar) e depois pinga. O pingo é
  // sorteado por célula, não por gota: o que se acumulou na mesma célula cai junto, em bolo, e
  // entre um bolo e outro há pausa (não vira filete). Sem teto, volta a cair.
  hang(w, k) {
    const cx = this.x[k] >> 8, cy = this.y[k] >> 8;
    if (this.corroi(w, k, cx, cy - 1)) return true;
    if (this.free(w, cx, cy - 1)) {
      // O buraco que outra gota abriu no calcário em cima: o ácido sobe para ele, colado ao teto novo.
      if (this.solk[k] === SOL.ACIDO && this.sol[k] && w.inside(cx, cy - 2) && w.mat[w.index(cx, cy - 2)] === M.CALCARIO) { this.y[k] -= 256; return true; }
      this.stick[k] = 0; this.vx[k] = this.vy[k] = 0; return true;
    }
    if (this.age[k] < P.ACID_HOLD) return true;
    // O bolo cai com velocidades um pouco diferentes: a gota sai gorda e se alonga ao cair.
    if (this.age[k] >= P.ACID_HOLD_MAX || hash(w.seed, w.tick, cy * w.width + cx, 88) % P.ACID_DRIP === 0) {
      const h = hash(w.seed, w.tick, this.sem[k], 89);
      this.stick[k] = 0; this.vx[k] = (h % 81) - 40; this.vy[k] = P.SPARK_DRIP_V + ((h >>> 8) % P.ACID_DRIP_SPREAD);
    }
    return true;
  }
  creep(w, k) {
    const cx = this.x[k] >> 8, cy = this.y[k] >> 8, side = this.stick[k];
    if (this.corroi(w, k, cx + side, cy)) return true;
    // Sem parede ao lado: volta a cair. Com algo embaixo: pousa (vira água da grade).
    if (this.free(w, cx + side, cy)) { this.stick[k] = 0; this.vx[k] = 0; this.vy[k] = 0; return true; }
    const ny = this.y[k] + (this.solk[k] === 1 && this.sol[k] ? P.ACID_CREEP : P.PART_CREEP);
    if ((ny >> 8) !== cy && !this.free(w, cx, ny >> 8)) return !this.land(w, k);
    this.y[k] = ny;
    return true;
  }
  // Colisão: (cx, cy) é a célula livre onde a partícula está; (hx, hy), a que ela atingiu.
  // Partícula que entra no líquido. Rápida, empurra: a célula de líquido atingida sai em respingo
  // (para cima e para os lados, mais forte quanto mais rápido o impacto) e a partícula entra no
  // lugar, freada pelo arrasto do líquido; no tique seguinte, se ainda estiver rápida, abre mais
  // (cratera, canal). Devagar, pousa e afunda pela física da grade. A faísca apaga e a poeira se
  // mistura no líquido, depois de empurrá-lo.
  plunge(w, k, hx, hy, vx, vy, speed) {
    const kind = this.kind[k], light = kind === KIND.FAISCA || kind === KIND.POEIRA;
    const push = speed >= (light ? P.LIQ_EMPURRA_LEVE : P.LIQ_EMPURRA_V);
    if (push) this.crater(w, hx, hy, vx, vy, light ? speed >> 1 : speed);
    if (light) { this.remove(k); return false; }
    if (push && w.mat[w.index(hx, hy)] === M.AR) {
      this.x[k] = hx * ONE + HALF; this.y[k] = hy * ONE + HALF;
      this.vx[k] = (vx * P.LIQ_ARRASTO) >> 8; this.vy[k] = (vy * P.LIQ_ARRASTO) >> 8;
      return true;
    }
    if (!this.land(w, k)) { this.vx[k] = this.vy[k] = 0; return true; }
    return false;
  }
  // Cratera no líquido onde algo bateu com `force` (velocidade, Q12): o líquido até o raio (maior
  // quanto mais forte) sai em coroa de respingo, para longe do ponto e para cima; o anel em volta é
  // empurrado para fora pela grade (onda).
  crater(w, hx, hy, vx, vy, force) {
    const r = Math.min(P.LIQ_CRATERA_MAX, Math.floor(force / P.LIQ_CRATERA_V));
    const len = Math.max(1, Math.sqrt(vx * vx + vy * vy)), ux = vx / len, uy = vy / len;
    // Centro um pouco para dentro, no sentido do impacto.
    const x0 = hx, y0 = hy, liquid = j => w.mat[j] === M.AGUA || w.mat[j] === M.MUCILAGEM;
    const ring = r + P.LIQ_ONDA;
    for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (!w.inside(x, y)) continue;
      const j = w.index(x, y);
      if (!liquid(j)) continue;
      const d = Math.sqrt(dx * dx + dy * dy), h = hash(w.seed, w.tick, j, 94);
      // Para fora do ponto de impacto, com o sentido do golpe somado (o que estava na frente vai junto).
      let ox = d ? dx / d : 0, oy = d ? dy / d : -1;
      if (d <= r) {
        const s = force * (r + 1 - d) / (r + 1) * P.LIQ_RESPINGO / 256;
        this.lift(w, x, y, Math.round((ox - ux * 0.3) * s) + (h % 161) - 80, Math.round(Math.min(oy - 0.6, -0.4) * s) - ((h >>> 8) % 160));
      } else if (d <= ring) {
        const s = Math.round(force * P.LIQ_ONDA_V / (256 * 64 * d));
        w.vx[j] = Math.max(-P.WATER_VMAX, Math.min(P.WATER_VMAX, w.vx[j] + Math.round(ox * s)));
        w.vy[j] = Math.max(-P.WATER_VMAX, Math.min(P.WATER_VMAX, w.vy[j] + Math.round(oy * s) - (s >> 1)));
        w.quiet[w.chunkAt(x, y)] = 0;
      }
    }
  }
  collide(w, k, cx, cy, hx, hy, blockX, blockY) {
    const kind = this.kind[k], m = this.mat[k];
    let vx = this.vx[k], vy = this.vy[k];
    const speed = abs(vx) + abs(vy);
    const hit = w.inside(hx, hy) ? w.mat[w.index(hx, hy)] : M.PEDRA;
    // O primeiro impacto de um tiro marcado solta o efeito dele (só desenho; desenho.js). Só lê.
    if (w.desenho?.marcas.size) w.desenho.impacto(w, this.id[k], cx, cy, vx, vy, blockX, blockY, [this.cr[k], this.cg[k], this.cb[k]]);
    if (kind === KIND.PROJETIL) {
      // A2: a cápsula de ar que bate na água entra nela e afunda (carga de profundidade), com um
      // respingo pequeno na entrada.
      if (this.carga[k] === CARGA.AR && hit === M.AGUA && w.inside(hx, hy)) {
        this.crater(w, hx, hy, vx, vy, (speed * P.LIQ_CAPSULA) >> 2);
        this.mergulhar(w, k, hx, hy); return false;
      }
      // A cápsula que cai no líquido abre a cratera dela antes de estourar.
      if ((hit === M.AGUA || hit === M.MUCILAGEM) && w.inside(hx, hy)) this.crater(w, hx, hy, vx, vy, speed * P.LIQ_CAPSULA);
      this.burst(w, k, cx, cy, hx, hy, blockX, blockY); return false;
    }
    // Bateu num líquido (água, ácido, mucilagem): o líquido não é parede, cede ao impacto. A gota que
    // cai no líquido tem a regra dela, mais abaixo.
    if ((hit === M.AGUA || hit === M.MUCILAGEM) && m !== M.AGUA && m !== M.MUCILAGEM && m !== M.GAS && w.inside(hx, hy))
      return this.plunge(w, k, hx, hy, vx, vy, speed);
    // Faísca que bate em matéria orgânica (palha, serrapilheira): pode acendê-la (se estiver seca).
    if (kind === KIND.FAISCA && this.reactions && hit === M.ORGANICA && hash(w.seed, w.tick, this.sem[k], 105) % P.FOGO_ORG === 0)
      this.reactions.schedule(w, w.index(hx, hy), 2);
    if (kind === KIND.FAISCA && blockY) {
      // Brasa no teto: gruda (quase sempre). No chão, devagar: fica.
      const h = hash(w.seed, w.tick, this.sem[k], 87);
      if ((vy < 0 && (h & 3) < P.SPARK_STICK) || (vy > 0 && vy < P.SPARK_REST_V)) {
        this.stick[k] = vy < 0 ? 2 : 3; this.vx[k] = this.vy[k] = 0; return true;
      }
    }
    if (kind === KIND.FAISCA || kind === KIND.POEIRA) {
      if (blockX) vx = -(vx * P.SPARK_REST) >> 8;
      if (blockY) vy = -(vy * P.SPARK_REST) >> 8;
      this.vx[k] = vx; this.vy[k] = vy;
      return true;
    }
    // A dose do colóforo (pó de esporo, 11/12/2026) gruda na primeira superfície que toca.
    if (m === M.VIDA && this.vida?.tiros.has(this.id[k]) && hit !== M.CORPO && this.free(w, cx, cy)) {
      this.vida.pousar(w, this, k, cx, cy, true); this.remove(k); return false;
    }
    // As reações (M4) olham o impacto antes da física: gota na superfície, gota em torrão seco.
    // impact devolve 0 (nada aconteceu), 1 (a partícula segue) ou 2 (ela saiu da lista).
    const reacted = this.reactions ? this.reactions.impact(w, this, k, hx, hy, blockX, blockY, speed) : 0;
    if (reacted) return reacted === 1;
    if (!m) { this.colonize(w, k, hx, hy); this.remove(k); return false; }
    const h = hash(w.seed, w.tick, this.sem[k], 80);
    // Impacto forte em grão solto (areia que não está presa): arranca o grão.
    if (speed >= P.PART_KICK_V && w.inside(hx, hy) && hit === M.AREIA && !w.anchor[w.index(hx, hy)] && h % P.PART_KICK === 0)
      this.lift(w, hx, hy, (vx >> 2) + ((h >>> 8) % 256) - 128, -abs(vy >> 1) - 200);
    if (m === M.GAS) { this.land(w, k); return false; }
    if (m === M.AGUA || m === M.MUCILAGEM) {
      const fast = speed >= P.PART_SPLASH_V;
      // J2: gota de chuva forte que bate no Fusarium arranca um pedaço (esporos por respingo).
      if (hit === M.VIDA && w.rain >= CARGAS.RESPINGO_CHUVA && fast && w.inside(hx, hy)) {
        const j = w.index(hx, hy), e = w.solk[j];
        if ((e === ESPECIE.FUSARIUM || e === ESPECIE.ESPORODOQUIO) && (h >>> 6) % CARGAS.RESPINGO === 0)
          this.lift(w, hx, hy, -(vx >> 1) + ((h >>> 12) % 256) - 128, -abs(vy >> 1) - 160);
      }
      if (hit === M.AGUA) {
        // Gota na água: entra na grade com a velocidade que trazia (empurra a superfície); se veio
        // rápido, levanta a água em que bateu (coroa do respingo).
        if (fast && (h >>> 4) % 2 === 0) {
          const back = (abs(vy) * P.PART_REST_LIQ) >> 8;
          this.lift(w, hx, hy, ((h >>> 12) % 512) - 256 + (vx >> 1), blockY ? -sign(vy) * back - 120 : -200);
        }
        if (!this.land(w, k)) { this.vx[k] = this.vy[k] = 0; return true; }
        return false;
      }
      if (this.solk[k] === 1 && this.sol[k]) {
        // Ácido viscoso: não ricocheteia. No teto gruda como slime; na parede escorre devagar.
        if (blockY && vy < 0) { this.stick[k] = 2; this.vx[k] = this.vy[k] = 0; return true; }
        if (blockX && !blockY) { this.stick[k] = sign(vx) || 1; this.vx[k] = this.vy[k] = 0; return true; }
        if (!this.land(w, k)) { this.vx[k] = this.vy[k] = 0; return true; }
        return false;
      }
      if (fast && this.bounce[k] < 1) {
        // Spray: a gota rápida ricocheteia uma vez, perdendo quase tudo.
        if (blockX) vx = -(vx * P.PART_REST_LIQ) >> 8;
        if (blockY) vy = -(vy * P.PART_REST_LIQ) >> 8;
        this.vx[k] = (vx * 3) >> 2; this.vy[k] = vy; this.bounce[k]++;
        return true;
      }
      if (blockX && !blockY) {
        // Bateu de lado: gruda e escorre pela parede.
        this.stick[k] = sign(vx) || 1; this.vx[k] = 0; this.vy[k] = 0;
        return true;
      }
      if (!this.land(w, k)) { this.vx[k] = this.vy[k] = 0; return true; }
      return false;
    }
    // Grão: quica perdendo energia e escorrega; pousa quando parar ou depois de alguns quiques.
    if (blockX) vx = -(vx * P.PART_REST) >> 8;
    if (blockY) { vy = -(vy * P.PART_REST) >> 8; vx = (vx * P.PART_FRICTION) >> 8; }
    if (blockX && !blockY) vy = (vy * P.PART_FRICTION) >> 8;
    this.bounce[k]++;
    const supported = !this.free(w, cx, cy + 1);
    if (supported && (this.bounce[k] > P.PART_BOUNCES || abs(vx) + abs(vy) < P.PART_LAND_V)) {
      if (this.land(w, k)) return false;
    }
    // Sem apoio, depois dos quiques, só cai (escorrega pela parede).
    if (this.bounce[k] > P.PART_BOUNCES) vx = (vx * P.PART_FRICTION) >> 9;
    this.vx[k] = vx; this.vy[k] = vy;
    return true;
  }
  // Explosão física (ar comprimido): impulso radial que decai com a distância e é bloqueado pelo
  // que está no caminho. O que recebe mais energia que a própria dureza sai voando. Lê o estado
  // antes de soltar qualquer célula (a ordem não muda o resultado).
  // (ox, oy): de onde saem as brasas, do lado de quem causou a explosão (o projétil antes de
  // bater); sem ele, o centro, se for vazio.
  explode(w, x0, y0, energy = P.EXPLO_ENERGY, radius = P.EXPLO_RADIUS, ox = x0, oy = y0, hot = false) {
    // A explosão alcança gás, bolsões e matéria orgânica em volta (reações em cadeia).
    this.reactions?.blast(w, x0, y0, radius, hot);
    this.flashes.push({ x: x0, y: y0, energia: energy, tique: w.tick });
    if (this.flashes.length > 16) this.flashes.shift();
    this.aoExplodir?.(x0, y0, energy, radius);
    const s0 = this.serial, dust = this.shatter(w, x0, y0, energy, radius);
    // Os pedaços de verdade que a explosão lançou voam incandescentes (só desenho; desenho.js).
    w.desenho?.incandescente(w, s0, this.serial);
    // A cratera solta o que está em volta: o que perdeu o apoio desaba pela regra que já existe.
    if (w.palette) release(w, x0, y0, radius + 3);
    this.dustCloud(w, ox, oy, energy, dust);
    // Fogo de artifício de faíscas com rastro (só desenho; desenho.js, TIRO_AR).
    w.desenho?.pedacos(w, ox, oy);
  }
  // Quebra o que a energia vence em volta de (x0, y0) e lança os pedaços para longe do centro. O
  // que está no caminho segura parte da energia. Devolve as cores do que quebrou (para a poeira).
  // keepGas: o gás fica (a frente de chama vai queimá-lo; não sai voando).
  shatter(w, x0, y0, energy, radius, up = P.EXPLO_UP, keepGas = false) {
    const out = [], dust = [];
    const hard = (i) => {
      const m = w.mat[i];
      // Argila úmida e lama se partem mais fácil que a seca.
      if (m === M.ARGILA && w.wat[i] >= 90) return HARD[m] >> 1;
      return HARD[m];
    };
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > radius * radius) continue;
      const x = x0 + dx, y = y0 + dy;
      if (!w.inside(x, y)) continue;
      const i = w.index(x, y);
      if (w.mat[i] === M.AR || (keepGas && w.mat[i] === M.GAS)) continue;
      const d = Math.round(Math.sqrt(d2) * 16);
      let e = Math.floor(energy * (radius * 16 - d) / (radius * 16));
      // O que está entre o centro e a célula segura parte da energia (Bresenham).
      let ax = x0, ay = y0;
      const sx = sign(dx), sy = sign(dy), adx = abs(dx), ady = -abs(dy);
      let err = adx + ady;
      while ((ax !== x || ay !== y) && e > 0) {
        const e2 = 2 * err;
        if (e2 >= ady) { err += ady; ax += sx; }
        if (e2 <= adx) { err += adx; ay += sy; }
        if (ax === x && ay === y) break;
        if (w.inside(ax, ay)) e -= Math.min(255, hard(w.index(ax, ay))) * P.EXPLO_BLOCK;
      }
      const hd = hard(i);
      if (hd >= 255 || e <= hd) continue;
      out.push(x, y, e - hd);
      if (dust.length < 96) dust.push(w.cr[i], w.cg[i], w.cb[i]);
    }
    for (let n = 0; n < out.length; n += 3) {
      const x = out[n], y = out[n + 1], e = out[n + 2], dx = x - x0, dy = y - y0;
      const h = hash(w.seed, w.tick, (y - w.top) * w.width + x, 81);
      const len = Math.max(1, Math.round(Math.sqrt(dx * dx + dy * dy) * 16));
      const v = e * P.EXPLO_KICK;
      const jx = (h % 257) - 128, jy = ((h >>> 9) % 257) - 128;
      let vx = Math.trunc(dx * 16 * v / len) + jx * 2, vy = Math.trunc(dy * 16 * v / len) + jy * 2 - up;
      // Líquido: sai em coluna de respingo, mais alto (fica mais tempo no ar; a cratera demora a fechar).
      const m = w.mat[w.index(x, y)];
      if (m === M.AGUA || m === M.MUCILAGEM) { vx = (vx * P.LIQ_EXPLO_X) >> 8; vy = Math.min(vy, 0) - ((abs(vy) * P.LIQ_EXPLO_Y) >> 8) - P.LIQ_EXPLO_UP; }
      this.lift(w, x, y, vx, vy);
    }
    return dust;
  }
  dustCloud(w, ox, oy, energy, dust) {
    // Poeira fria em todas as direções, na cor do que estourou. Direção inteira sorteada no
    // quadrado e aceita só dentro do círculo (sem seno nem cosseno: reproduzível).
    if (!w.inside(ox, oy)) return;
    const om = w.mat[w.index(ox, oy)];
    if (om !== M.AR && om !== M.GAS) return;
    const sx0 = ox, sy0 = oy;
    const count = Math.trunc(P.EXPLO_DUST * energy / P.EXPLO_ENERGY), shades = dust.length / 3;
    for (let n = 0, tries = 0; n < count && tries < count * 2; tries++) {
      const h = hash(w.seed, w.tick, tries, 84);
      const dx = (h & 511) - 256, dy = ((h >>> 9) & 511) - 256, len = Math.round(Math.sqrt(dx * dx + dy * dy));
      if (len < 16 || len > 256) continue;
      const s = P.EXPLO_DUST_V + ((h >>> 18) % P.EXPLO_DUST_V);
      const p = this.spawn(sx0 * ONE + HALF, sy0 * ONE + HALF, Math.trunc(dx * s / len), Math.trunc(dy * s / len) - 200, KIND.POEIRA);
      if (p < 0) return;
      const g = hash(w.seed, w.tick, tries, 85), c = shades ? 3 * (g % shades) : -1;
      this.life[p] = P.DUST_LIFE + (g >>> 8) % P.DUST_LIFE_VAR;
      // Um pouco mais clara que o solo de onde veio (poeira levantada).
      const lift = v => Math.min(255, v + 40 + ((g >>> 16) & 15));
      this.cr[p] = lift(c < 0 ? 120 : dust[c]); this.cg[p] = lift(c < 0 ? 110 : dust[c + 1]); this.cb[p] = lift(c < 0 ? 100 : dust[c + 2]);
      n++;
    }
  }
  // Um leque de partículas a partir de (cx, cy), em torno da normal (nx, ny) da superfície
  // atingida. `make(k, h)` completa cada uma. Só inteiros: direção = normal + tangente × t.
  fan(w, k, cx, cy, nx, ny, count, speed, spread, make) {
    const x = cx * ONE + HALF, y = cy * ONE + HALF;
    for (let n = 0; n < count; n++) {
      const h = hash(w.seed, this.sem[k], n, 82);
      const t = (h % 513) - 256, a = 256 - (abs(t) >> 1);
      const s = speed + ((h >>> 10) % spread);
      // Tangente: (−ny, nx).
      let dx = (nx * a + -ny * t) >> 8, dy = (ny * a + nx * t) >> 8, up = -200;
      // Bateu num teto (a normal aponta para baixo): metade espirra rente a ele, de volta para a
      // superfície, devagar; é essa metade que gruda e pinga.
      if (ny > 0 && (h >>> 28) & 1) { dy = -abs(dy) >> 2; dx = dx >> 1; up = 0; }
      const p = this.spawn(x, y, (dx * s) >> 8, ((dy * s) >> 8) + up);
      if (p < 0) return;
      make(p, h);
    }
  }
  // Leque de gotas da cápsula: segue o tiro refletido na superfície (perde metade da força), mais
  // um empurrão para fora dela e um espalhamento. Assim o leque voa em arco a partir do impacto.
  splat(w, k, cx, cy, blockX, blockY, make, gotas = P.CAPSULE_DROPS) {
    let rx = this.vx[k], ry = this.vy[k];
    if (blockX) rx = -rx;
    if (blockY) ry = -ry;
    rx = (rx * P.CAPSULE_KEEP) >> 8; ry = (ry * P.CAPSULE_KEEP) >> 8;
    const nx = blockX ? -sign(this.vx[k]) : 0, ny = blockY ? -sign(this.vy[k]) : (blockX ? 0 : -1);
    const x = cx * ONE + HALF, y = cy * ONE + HALF, sp = P.CAPSULE_SPREAD, acidCeiling = this.carga[k] === CARGA.ACIDO && ny > 0;
    for (let n = 0; n < gotas; n++) {
      const h = hash(w.seed, this.sem[k], n, 83);
      const push = P.CAPSULE_SPEED * ((h & 255) + 64) >> 8;
      let vx = rx + nx * push + ((h >>> 8) % sp) - (sp >> 1), vy = ry + ny * push + ((h >>> 18) % sp) - (sp >> 1);
      // Ácido no teto: tudo espirra rente a ele, espalhado por até ACID_SPLAT células para cada
      // lado do impacto, e gruda (nada despenca na hora; desce só pingando).
      let sx = x;
      if (acidCeiling) {
        const d = ((h >>> 8) % (2 * P.ACID_SPLAT + 1)) - P.ACID_SPLAT;
        if (this.free(w, cx + d, cy) && this.clear(w, cx, cy, cx + d, cy)) sx = x + d * ONE;
        vx >>= 2; vy = -700 - ((h >>> 4) % 300);
      }
      const p = this.spawn(sx, y, vx, vy);
      if (p < 0) return;
      make(p, h);
    }
  }
  // O projétil estoura: (cx, cy) é onde ele estava; (hx, hy), o que ele atingiu.
  burst(w, k, cx, cy, hx, hy, blockX, blockY) {
    const carga = this.carga[k];
    // Normal da superfície atingida (aponta para fora dela); sem informação, para cima.
    let nx = blockX ? -sign(this.vx[k]) * 256 : 0, ny = blockY ? -sign(this.vy[k]) * 256 : 0;
    if (!nx && !ny) ny = -256;
    if (nx && ny) { nx = (nx * 181) >> 8; ny = (ny * 181) >> 8; }
    if (carga === CARGA.AR) { this.remove(k); this.explode(w, hx, hy, P.EXPLO_ENERGY, P.EXPLO_RADIUS, cx, cy); return; }
    // Bolha de gás do plastrão: estoura em nuvem no ar (metano: inflamável; CO₂: pesado, escorre).
    if (carga === CARGA.METANO || carga === CARGA.CO2) {
      this.nuvem(w, cx, cy, carga === CARGA.CO2 ? SOL.CO2 : 0, this.sol[k]);
      this.remove(k); return;
    }
    // Estourou dentro de algo (disparado de dentro do solo): a carga sai do vazio mais próximo; sem
    // vazio por perto, não estoura (nada é criado).
    [cx, cy] = this.nearest(w, cx, cy, 16);
    if (cx < 0) { this.remove(k); return; }
    const water = w.palette?.[M.AGUA];
    const dose = this.doses.get(this.id[k]);
    if (dose) {
      // A cápsula do colóforo: só a água que ela leva, gota a gota, com a força do soluto dela.
      this.doses.delete(this.id[k]);
      // O espirro de balde em volta (só desenho; desenho.js, ESPIRRO).
      w.desenho?.balde(w, cx, cy, this.vx[k], this.vy[k], blockX, blockY, carga === CARGA.ACIDO && dose.forca ? FX.ACIDO : FX.AGUA);
      let resta = dose.agua;
      this.splat(w, k, cx, cy, blockX, blockY, (p, h) => {
        const a = Math.min(P.W_AGUA, resta); resta -= a;
        this.mat[p] = M.AGUA; this.wat[p] = a;
        if (water?.length) { const c = 3 * ((h >>> 20) % (water.length / 3)); this.cr[p] = water[c]; this.cg[p] = water[c + 1]; this.cb[p] = water[c + 2]; }
        if (carga === CARGA.ACIDO && dose.forca) { this.solk[p] = SOL.ACIDO; this.sol[p] = dose.forca; this.cr[p] = 204; this.cg[p] = 178; this.cb[p] = 236; }
      }, Math.ceil(dose.agua / P.W_AGUA));
      // O que não coube (teto de partículas) volta como água perdida do livro.
      if (resta > 0) w.ledger.removida += resta;
      this.remove(k);
      return;
    }
    if (carga === CARGA.AGUA || carga === CARGA.ACIDO) {
      this.splat(w, k, cx, cy, blockX, blockY, (p, h) => {
        this.mat[p] = M.AGUA; this.wat[p] = P.W_AGUA; w.ledger.adicionada += P.W_AGUA;
        if (water?.length) { const c = 3 * ((h >>> 20) % (water.length / 3)); this.cr[p] = water[c]; this.cg[p] = water[c + 1]; this.cb[p] = water[c + 2]; }
        if (carga === CARGA.ACIDO) this.reactions?.acid?.(this, p);
      });
    } else if (carga === CARGA.FAISCA) {
      this.fan(w, k, cx, cy, nx, ny, P.SPARK_COUNT, P.SPARK_SPEED, P.SPARK_SPEED, (p, h) => {
        this.kind[p] = KIND.FAISCA; this.life[p] = P.SPARK_LIFE + (h >>> 20) % P.SPARK_LIFE_VAR;
        this.glow[p] = 255; this.cr[p] = 255; this.cg[p] = 214 + ((h >>> 8) & 31); this.cb[p] = 120 + ((h >>> 14) & 63);
      });
    }
    this.remove(k);
  }
  // Nuvem de `n` células de gás do tipo `kind` no ar simulado, em volta de (x, y) (as células de ar
  // mais perto, até 3 de distância). O gás entra no ar como o que escapa de um bolsão.
  nuvem(w, x, y, kind, n) {
    const air = this.reactions?.air;
    if (!air || !n) return;
    for (let q = 0; q < n; q++) {
      const h = hash(w.seed, w.tick, q, 107), dx = (h % 7) - 3, dy = ((h >>> 3) % 7) - 3;
      const ok = this.free(w, x + dx, y + dy) && this.clear(w, x, y, x + dx, y + dy);
      air.deposit(w, ok ? x + dx : x, ok ? y + dy : y, kind);
      w.gasLedger.escapou++;
    }
  }
  // Lançador: projétil com a carga escolhida, a partir de (x, y), velocidade em 1/256 de célula.
  // A bolha de gás leva `gas` células (em sol).
  // Cápsula do colóforo (fase da água): como launch, levando `agua` (unidades) com soluto de força `forca`.
  lancarDose(w, x, y, vx, vy, carga, agua, forca) {
    const k = this.launch(w, x, y, vx, vy, carga);
    if (k >= 0) this.doses.set(this.id[k], { agua, forca });
    return k;
  }
  launch(w, x, y, vx, vy, carga, gas = 0) {
    const k = this.spawn(x * ONE + HALF, y * ONE + HALF, vx, vy, KIND.PROJETIL);
    if (k < 0) return -1;
    this.carga[k] = carga; this.sol[k] = gas;
    const c = carga === CARGA.AGUA ? [120, 200, 220] : carga === CARGA.AR ? [235, 235, 225] : carga === CARGA.ACIDO ? [214, 188, 240]
      : carga === CARGA.METANO ? [196, 214, 226] : carga === CARGA.CO2 ? [150, 156, 160] : [255, 230, 150];
    this.cr[k] = c[0]; this.cg[k] = c[1]; this.cb[k] = c[2];
    if (carga === CARGA.FAISCA) this.glow[k] = 160;
    return k;
  }
  // Gota de chuva: entra pelo topo como partícula, já caindo. C1: a água, a velocidade e a deriva
  // da gota vêm do tipo de chuva (a garoa é fina e lenta).
  drop(w, x, y, h, agua = P.W_AGUA, v = P.RAIN_V, deriva = P.RAIN_DRIFT) {
    const k = this.spawn(x * ONE + HALF, y * ONE + HALF, ((h >>> 4) % (2 * deriva + 1)) - deriva, v);
    if (k < 0) return false;
    this.mat[k] = M.AGUA; this.wat[k] = agua;
    const water = w.palette?.[M.AGUA];
    if (water?.length) { const c = 3 * ((h >>> 16) % (water.length / 3)); this.cr[k] = water[c]; this.cg[k] = water[c + 1]; this.cb[k] = water[c + 2]; }
    return true;
  }
  // Para o desenho: cor de cada partícula (a gota no ar é clara, como no shader).
  color(k) {
    if (this.mat[k] === M.AGUA && this.solk[k] !== 1) return DROP;
    return [this.cr[k], this.cg[k], this.cb[k]];
  }
}
