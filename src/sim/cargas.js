import { M, P, CAP, SOL, CARGAS as K, INSUMOS as I } from './params.js';
import { hash } from './rng.js';
import { ESPECIE as E, recolorir } from './recife.js';
import { KIND } from './particles.js';

// J2, Parte B — as cargas biológicas que o colêmbolo deposita (docs/cargas-j2.md, B2). A carga sai
// do colóforo como partículas de colônia (as mesmas da colônia arrancada do recife) e, ao assentar,
// vira colônia que age por K.VIDA tiques; depois fica parada, como as do recife. As colônias do
// arsenal que o gerador pôs na fase não agem: são a munição.
//
// O que cada uma faz (uma vez a cada K.PERIODO tiques, com até K.AMOSTRA células):
// - solubilizadora: ácido (SOL.ACIDO) na água encostada; sem água, nada;
// - Pseudomonas: pioverdina na água encostada (ela captura o Fe e apaga; reacoes.js);
// - Bacillus: espuma de surfactina ao assentar (bolhas brancas; a água em volta entra mais rápido no
//   solo) e cola os grãos soltos em volta (EPS: areia solta vira agregado preso);
// - Trichoderma: cresce sobre o Fusarium (e o micélio branco) encostado e o consome; procura o Fusarium
//   perto e cresce na direção dele;
// - desnitrificante: só encharcada; solta N₂O no ar e conta o nitrato perdido;
// - rizóbio: encostado na zona jovem da raiz viva, infecta e forma um nódulo (primórdio, jovem,
//   maduro, pelos sprites do lote 13), que o ácido forte por perto atrasa ou mata.
// Bacillus e Trichoderma depositados também param o Fusarium perto (recife.js, ambienteFusarium).
//
// Tudo por hash e na ordem das listas: a mesma semente e as mesmas entradas dão o mesmo resultado.

const N4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const N8 = [[0, 1], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
// O que o colêmbolo aspira e carrega: as do arsenal e o Trichoderma (o eixo é parte dele).
const CARREGA = new Uint8Array(64);
for (const e of [E.SOLUBILIZADORA, E.PSEUDOMONAS, E.BACILLUS, E.DESNITRIFICANTE, E.RIZOBIO, E.TRICHODERMA]) CARREGA[e] = e;
CARREGA[E.TRICHO_EIXO] = E.TRICHODERMA;
export const especieCarga = e => CARREGA[e] ?? 0;
// Vazio para a colônia (onde ela não se prende).
const solto = m => m === M.AR || m === M.AGUA || m === M.GAS || m === M.MUCILAGEM;
// Substrato (onde a colônia se prende e a carga é esfregada): sólido que não é colônia.
export const substrato = m => !solto(m) && m !== M.VIDA && m !== M.CORPO;
const fusario = e => e === E.FUSARIUM || e === E.ESPORODOQUIO;

// Nódulo: estágio (-1 = só a infecção, invisível; 0 primórdio, 1 jovem, 2 maduro) e estado.
export const PRIMORDIO = 0, JOVEM = 1, MADURO = 2;
export const ATIVO = 0, INATIVO = 1, MORTO = 2;
export const NOME_NODULO = ['ativo', 'inativo (ácido)', 'morto'];

export class Cargas {
  constructor(w) {
    // Espécie da colônia depositada em cada célula (0: nenhuma ou já parada).
    this.marca = new Uint8Array(w.mat.length);
    this.colonias = [];
    // Partícula em voo (id) → a colônia dela.
    this.tiros = new Map();
    this.nodulos = [];
    this.serial = 0;
    this.raizes = null; this.recife = null;
    this.contas = { depositadas: 0, acido: 0, pioverdina: 0, coladas: 0, consumidas: 0, n2o: 0, bolhas: 0, infiltrada: 0 };
    w.cargas = this;
    w.solutos.nitratoPerdido ??= 0;
  }
  // Colônia nova (tipo: jato, esfrega, mina, descarga), da espécie e da cor (sol) da carga. A mina
  // espera `espera` tiques para começar a agir.
  nova(w, especie, sol, tipo, espera = 0) {
    const c = { id: this.serial++, especie, sol, tipo, celulas: [], t0: w.tick + espera, fim: w.tick + espera + K.VIDA, espuma: 0, acum: 0, nodulou: false, viva: true };
    this.colonias.push(c);
    return c;
  }
  // Algo em volta de (x, y) que segura a colônia (sólido ou outra colônia).
  preso(w, x, y) {
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) return true;
      if (!solto(w.mat[w.index(x + dx, y + dy)])) return true;
    }
    return false;
  }
  // Uma célula da colônia c no ar livre (x, y).
  por(w, c, x, y) {
    const i = w.index(x, y);
    w.mat[i] = M.VIDA; w.sol[i] = c.sol; w.solk[i] = c.especie; w.wat[i] = 0; w.flags[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    w.anchor[i] = this.preso(w, x, y) ? 1 : 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
    c.celulas.push(i); this.marca[i] = c.especie; this.contas.depositadas++;
    // O Bacillus espuma ao assentar.
    if (c.especie === E.BACILLUS && !c.espuma) c.espuma = w.tick + K.ESPUMA;
    return i;
  }
  // Partícula de colônia (k) que vai voar com a colônia c.
  voa(pt, k, c) { this.tiros.set(pt.id[k], c); }
  // Uma célula de colônia (i) saiu da grade como a partícula k: se era de uma colônia depositada, a
  // partícula leva a colônia junto.
  solta(w, i, k) {
    const e = this.marca[i];
    if (!e) return;
    this.marca[i] = 0;
    const c = this.colonias.find(o => o.viva && o.especie === e && o.celulas.includes(i));
    if (c) this.voa(w.parts, k, c);
  }
  // A colônia que pousa assenta: sem nada que a segure, desce pelo ar (até K.ASSENTA células) até
  // encostar; sobre a água, afunda até o fundo, trocando de lugar com a água de baixo (a água sobe
  // para onde a colônia pousou). Devolve a linha onde ela fica.
  afundar(w, x, y) {
    for (let n = 0; n < K.ASSENTA && !this.preso(w, x, y) && w.inside(x, y + 1) && w.mat[w.index(x, y + 1)] === M.AR; n++) y++;
    let yy = y;
    while (w.inside(x, yy + 1) && w.mat[w.index(x, yy + 1)] === M.AGUA) yy++;
    if (yy === y) return y;
    const a = w.index(x, y), b = w.index(x, yy);
    w.mat[a] = M.AGUA; w.wat[a] = w.wat[b]; w.sol[a] = w.sol[b]; w.solk[a] = w.solk[b]; w.anchor[a] = 0; w.flags[a] = 0;
    w.vx[a] = w.vy[a] = 0; w.cr[a] = w.cr[b]; w.cg[a] = w.cg[b]; w.cb[a] = w.cb[b];
    w.mat[b] = M.AR; w.wat[b] = 0; w.sol[b] = w.solk[b] = 0;
    w.touch(x, y);
    return yy;
  }
  // A partícula de colônia k pousou na célula livre (x, y) (sobre a água, afunda). Da carga: volta à
  // colônia dela (que age). Pedaço de Fusarium (ou do esporodóquio dele) preso em algo: colônia nova
  // de Fusarium, que cresce. O resto recoloniza onde cai e fica, como o recife (a física decide se
  // prende ou vira detrito).
  pousar(w, pt, k, x, y0) {
    const y = this.afundar(w, x, y0), id = pt.id[k], c = this.tiros.get(id);
    if (c) { this.tiros.delete(id); if (c.viva) { this.por(w, c, x, y); return; } }
    const i = w.index(x, y), e = fusario(pt.solk[k]) ? E.FUSARIUM : pt.solk[k];
    w.mat[i] = M.VIDA; w.sol[i] = pt.sol[k]; w.solk[i] = e; w.wat[i] = 0; w.flags[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    w.cr[i] = pt.cr[k]; w.cg[i] = pt.cg[k]; w.cb[i] = pt.cb[k];
    w.anchor[i] = 0;
    if (e === E.FUSARIUM && this.recife && this.preso(w, x, y)) {
      w.anchor[i] = 1;
      recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
      this.recife.novaColonia(w, i, pt.sol[k]);
    }
    w.poreVersion++; w.touch(x, y);
  }

  run(w) {
    if (w.tick % K.PERIODO) return;
    for (const c of this.colonias) if (c.viva) this.agir(w, c);
    if (this.colonias.some(c => !c.viva)) this.colonias = this.colonias.filter(c => c.viva);
    for (const n of this.nodulos) this.nodulo(w, n);
    // Partículas que sumiram sem pousar (raro: teto de partículas) não ficam na lista para sempre.
    if (this.tiros.size > 4096) for (const [id, c] of this.tiros) if (!c.viva) this.tiros.delete(id);
  }
  // Para de agir: as células ficam, paradas (como as do recife).
  parar(c) {
    for (const i of c.celulas) if (this.marca[i] === c.especie) this.marca[i] = 0;
    c.viva = false;
  }
  agir(w, c) {
    const e = c.especie;
    c.celulas = c.celulas.filter(i => w.mat[i] === M.VIDA && w.solk[i] === e && this.marca[i] === e);
    // Sem células: a carga ainda pode estar no ar (as partículas pousam em alguns tiques).
    if (!c.celulas.length) { if (w.tick > c.t0 + 120) c.viva = false; return; }
    if (w.tick >= c.fim) { this.parar(c); return; }
    if (w.tick < c.t0) return;
    const cel = this.amostra(w, c);
    if (e === E.SOLUBILIZADORA) this.soltar(w, cel, SOL.ACIDO, K.ACIDO_PASSO, K.ACIDO_MAX, 'acido');
    else if (e === E.PSEUDOMONAS) this.soltar(w, cel, SOL.PIOVERDINA, K.PIOVERDINA_PASSO, K.PIOVERDINA_MAX, 'pioverdina');
    else if (e === E.BACILLUS) this.bacillus(w, c, cel);
    else if (e === E.TRICHODERMA) this.trichoderma(w, c, cel);
    else if (e === E.DESNITRIFICANTE) this.desnitrificar(w, c, cel);
    else if (e === E.RIZOBIO) this.rizobio(w, c, cel);
  }
  // Até K.AMOSTRA células da colônia (sorteadas, na ordem da lista).
  amostra(w, c) {
    const n = c.celulas.length;
    if (n <= K.AMOSTRA) return c.celulas;
    const out = [], k0 = hash(w.seed, w.tick, c.id, 600) % n, passo = Math.max(1, Math.floor(n / K.AMOSTRA));
    for (let q = 0; q < K.AMOSTRA; q++) out.push(c.celulas[(k0 + q * passo) % n]);
    return out;
  }
  xy(w, i) { return [i % w.width, w.top + Math.floor(i / w.width)]; }
  // Solubilizadora e Pseudomonas: o soluto delas na água encostada (pura ou com o mesmo soluto). A
  // pioverdina se espalha na água: com Fe dissolvido a até PIOVERDINA_R células (pela água), ela o
  // captura ali (a regra da Parte A: a mesma quantidade das duas; o complexo sai da água) e não sobra
  // pioverdina para brilhar; sem Fe por perto, ela fica na água encostada e brilha.
  soltar(w, cel, kind, passo, max, conta) {
    for (const i of cel) {
      const [x, y] = this.xy(w, i);
      if (kind === SOL.PIOVERDINA) {
        const j = this.ferroPerto(w, x, y);
        if (j >= 0) {
          const t = Math.min(passo, w.sol[j]);
          w.sol[j] -= t; if (!w.sol[j]) w.solk[j] = 0;
          w.solutos.feCapturado = (w.solutos.feCapturado ?? 0) + t; this.contas[conta] += t;
          w.touch(j % w.width, w.top + Math.floor(j / w.width));
          continue;
        }
      }
      for (const [dx, dy] of N4) {
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy);
        if (w.mat[j] !== M.AGUA || (w.solk[j] && w.solk[j] !== kind && !this.abrir(w, j, kind)) || w.sol[j] >= max) continue;
        const t = Math.min(passo, max - w.sol[j]);
        w.solk[j] = kind; w.sol[j] += t; this.contas[conta] += t;
        w.touch(x + dx, y + dy);
      }
    }
  }
  // A água com Fe dissolvido mais perto da célula (x, y) da colônia, a até PIOVERDINA_R células,
  // andando só pela água a partir da água encostada (busca em largura); -1 se não há.
  ferroPerto(w, x, y) {
    const R = K.PIOVERDINA_R, W = w.width, visto = new Set(), fila = [];
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy);
      if (w.mat[j] === M.AGUA && !visto.has(j)) { visto.add(j); fila.push(j, 1); }
    }
    for (let q = 0; q < fila.length; q += 2) {
      const j = fila[q], d = fila[q + 1];
      if (w.solk[j] === SOL.FERRO && w.sol[j]) return j;
      if (d >= R) continue;
      const jx = j % W, jy = w.top + Math.floor(j / W);
      for (const [dx, dy] of N4) {
        if (!w.inside(jx + dx, jy + dy)) continue;
        const k = w.index(jx + dx, jy + dy);
        if (w.mat[k] === M.AGUA && !visto.has(k)) { visto.add(k); fila.push(k, d + 1); }
      }
    }
    return -1;
  }
  // A água encostada já tem outro soluto (o Fe e o P que o ácido soltou, o resto da pluma de P): a
  // água que a colônia solta empurra a que estava ali. Ela troca de lugar com uma vizinha pura ou com
  // o soluto da colônia (como a mistura da Parte A, reacoes.js, spread); sem essa, junta o soluto
  // dela numa vizinha com o mesmo soluto, se couber. Só move: conserva. Devolve se a célula j ficou
  // livre para o soluto `kind`.
  abrir(w, j, kind) {
    const x = j % w.width, y = w.top + Math.floor(j / w.width), k = w.solk[j];
    for (let passo = 0; passo < 2; passo++) for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      const q = w.index(x + dx, y + dy);
      if (w.mat[q] !== M.AGUA) continue;
      if (!passo && (!w.solk[q] || w.solk[q] === kind)) {
        const s = w.sol[j]; w.sol[j] = w.sol[q]; w.solk[j] = w.solk[q]; w.sol[q] = s; w.solk[q] = k;
      } else if (passo && w.solk[q] === k && w.sol[q] + w.sol[j] <= 255) {
        w.sol[q] += w.sol[j]; w.sol[j] = 0; w.solk[j] = 0;
      } else continue;
      w.touch(x + dx, y + dy);
      return true;
    }
    return false;
  }
  // Bacillus: cola os grãos soltos em volta (EPS) e, enquanto dura a espuma, solta bolhas e faz a
  // água encostada entrar no solo.
  bacillus(w, c, cel) {
    const r = K.COLA_R;
    for (const i of cel) {
      const [x, y] = this.xy(w, i);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy), m = w.mat[j];
        if (m !== M.AREIA && !(m === M.AGREGADO && !w.anchor[j])) continue;
        // Areia vira agregado com a mesma cor (o grão fica, colado).
        w.mat[j] = M.AGREGADO; w.anchor[j] = 1; w.flags[j] = 0;
        w.bio.definirEps(j, Math.max(w.bio.eps(j), K.COLA_EPS));
        w.touch(x + dx, y + dy); this.contas.coladas++;
      }
    }
    if (w.tick >= c.espuma) return;
    const pt = w.parts;
    for (let q = 0; q < K.ESPUMA_BOLHAS && pt; q++) {
      const h = hash(w.seed, w.tick, c.id * 16 + q, 601), i = c.celulas[h % c.celulas.length];
      const [x, y] = this.xy(w, i), [dx, dy] = N8[(h >>> 8) & 7];
      if (!w.inside(x + dx, y + dy) || (w.mat[w.index(x + dx, y + dy)] !== M.AR && w.mat[w.index(x + dx, y + dy)] !== M.AGUA)) continue;
      const k = pt.spawn((x + dx) * 256 + 128, (y + dy) * 256 + 128, ((h >>> 12) % 121) - 60, -40 - ((h >>> 20) % 60), KIND.POEIRA);
      if (k < 0) break;
      pt.carga[k] = 1; pt.life[k] = 14 + ((h >>> 24) % 14);
      pt.cr[k] = 238; pt.cg[k] = 240; pt.cb[k] = 232;
      this.contas.bolhas++;
    }
    // A água em volta (até ESPUMA_R) entra no solo encostado que ainda tem onde guardar.
    const R = K.ESPUMA_R, [cx, cy] = this.xy(w, cel[0]);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (!w.inside(cx + dx, cy + dy)) continue;
      const j = w.index(cx + dx, cy + dy);
      if (w.mat[j] !== M.AGUA || w.solk[j]) continue;
      for (const [ex, ey] of N4) {
        if (!w.inside(cx + dx + ex, cy + dy + ey)) continue;
        const s = w.index(cx + dx + ex, cy + dy + ey), cap = CAP[w.mat[s]];
        if (!cap || w.mat[s] === M.AGUA || w.wat[s] >= cap) continue;
        const t = Math.min(K.INFILTRA, cap - w.wat[s], w.wat[j]);
        w.wat[s] += t; w.wat[j] -= t; this.contas.infiltrada += t;
        if (!w.wat[j]) {
          w.mat[j] = M.AR; w.vx[j] = w.vy[j] = 0; w.anchor[j] = 0; w.sol[j] = w.solk[j] = 0; w.cr[j] = w.cg[j] = w.cb[j] = 0;
          w.poreVersion++;
        }
        w.touch(cx + dx, cy + dy);
        break;
      }
    }
  }
  // Trichoderma: come o Fusarium (e o micélio branco) encostado; sem nada encostado, cresce na
  // direção do Fusarium mais perto (a até BUSCA_R).
  trichoderma(w, c, cel) {
    if (c.celulas.length >= K.TRICHO_MAX) return;
    let comeu = 0;
    for (const i of cel) {
      const [x, y] = this.xy(w, i);
      for (const [dx, dy] of N8) {
        if (!w.inside(x + dx, y + dy) || comeu >= 6) continue;
        const j = w.index(x + dx, y + dy), e = w.solk[j];
        if (w.mat[j] !== M.VIDA || !(fusario(e) || e === E.MICELIO)) continue;
        w.sol[j] = c.sol; w.solk[j] = E.TRICHODERMA; w.anchor[j] = 1;
        recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, j, w.vcor);
        w.touch(x + dx, y + dy);
        c.celulas.push(j); this.marca[j] = E.TRICHODERMA; this.contas.consumidas++; comeu++;
      }
    }
    if (comeu) return;
    // Procura: o Fusarium mais perto da célula sorteada.
    const [x0, y0] = this.xy(w, cel[0]), R = K.BUSCA_R;
    let alvo = null, md = 1e9;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (!w.inside(x0 + dx, y0 + dy)) continue;
      const j = w.index(x0 + dx, y0 + dy);
      if (w.mat[j] === M.VIDA && fusario(w.solk[j]) && dx * dx + dy * dy < md) { md = dx * dx + dy * dy; alvo = [x0 + dx, y0 + dy]; }
    }
    if (!alvo) return;
    // Da célula da colônia mais perto do alvo, uma célula a mais, no ar encostado em algo, na direção dele.
    let base = null, bd = 1e9;
    for (const i of c.celulas) {
      const [x, y] = this.xy(w, i), d = (x - alvo[0]) ** 2 + (y - alvo[1]) ** 2;
      if (d < bd) { bd = d; base = [x, y]; }
    }
    let melhor = null, mv = bd;
    for (const [dx, dy] of N8) {
      const x = base[0] + dx, y = base[1] + dy;
      if (!w.inside(x, y) || w.mat[w.index(x, y)] !== M.AR || !this.preso(w, x, y)) continue;
      const d = (x - alvo[0]) ** 2 + (y - alvo[1]) ** 2;
      if (d < mv) { mv = d; melhor = [x, y]; }
    }
    if (melhor) this.por(w, c, melhor[0], melhor[1]);
  }
  // Encharcada: pelo menos ENCHARCA vizinhas molhadas (água, ou solo acima de DESNIT_UMIDO).
  encharcada(w, x, y) {
    let n = 0;
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      const j = w.index(x + dx, y + dy), m = w.mat[j];
      if (m === M.AGUA || (CAP[m] && w.wat[j] * 256 >= CAP[m] * I.DESNIT_UMIDO)) n++;
    }
    return n >= K.ENCHARCA;
  }
  // Desnitrificante: o nitrato vira N₂O, que sai para o ar (sem ar por perto, não sai). E1: usa o
  // nitrato de verdade (camada no3 da biologia), a até NITRATO_R células da célula encharcada: cada
  // unidade consumida conta no livro do N (perdido como N₂O) e no nitrato perdido; a cada N2O_CELULAS
  // unidades sai uma célula de N₂O. Sem nitrato por perto, nada.
  desnitrificar(w, c, cel) {
    const air = w.parts?.reactions?.air, no3 = w.bio.no3, R = K.NITRATO_R;
    if (!air) return;
    for (const i of cel) {
      const [x, y] = this.xy(w, i);
      if (!this.encharcada(w, x, y)) continue;
      let j = -1;
      for (let dy = -R; dy <= R && j < 0; dy++) for (let dx = -R; dx <= R; dx++) {
        if (!w.inside(x + dx, y + dy)) continue;
        const q = w.index(x + dx, y + dy);
        if (no3[q]) { j = q; break; }
      }
      if (j < 0) continue;
      const [ax, ay] = w.parts.nearest(w, x, y, K.N2O_BUSCA);
      if (ax < 0) continue;
      no3[j]--;
      w.solutos.nitratoPerdido++;
      if (w.nitro) w.nitro.n2o++;
      c.n2o = (c.n2o ?? 0) + 1;
      if (++c.acum < K.N2O_CELULAS) continue;
      c.acum = 0;
      air.deposit(w, ax, ay, SOL.N2O);
      w.gasLedger.criado++; w.gasLedger.escapou++;
      this.contas.n2o++;
    }
  }
  // Rizóbio: encostado na zona jovem de um ramo vivo, infecta e começa um nódulo ali.
  rizobio(w, c, cel) {
    const rz = this.raizes;
    if (!rz || c.nodulou) return;
    for (const i of cel) {
      const [x, y] = this.xy(w, i);
      for (const [dx, dy] of N8) {
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy);
        if (w.mat[j] !== M.RAIZ || !rz.dono[j]) continue;
        const r = rz.ramos[rz.dono[j] - 1];
        if (!rz.viva(r.id) || !this.zonaJovem(r, x + dx, y + dy)) continue;
        if (this.nodulos.some(n => (n.x - x - dx) ** 2 + (n.y - y - dy) ** 2 < K.ESPACO * K.ESPACO)) continue;
        this.nodular(w, r, j, x + dx, y + dy, x, y);
        c.nodulou = true;
        return;
      }
    }
  }
  // A célula (x, y) do ramo r está entre as últimas ZONA células do eixo (a zona jovem).
  zonaJovem(r, x, y) {
    const e = r.eixo, n = e.length >> 1;
    let q = 0, md = 1e9;
    for (let k = 0; k < n; k++) { const d = (e[2 * k] - x) ** 2 + (e[2 * k + 1] - y) ** 2; if (d < md) { md = d; q = k; } }
    return n - 1 - q <= K.ZONA;
  }
  // Nódulo na célula de raiz (x, y), virado para fora da raiz (para o lado do rizóbio em rx, ry).
  nodular(w, r, i, x, y, rx, ry) {
    const e = r.eixo, n = e.length >> 1;
    let ex = x, ey = y, md = 1e9;
    for (let k = 0; k < n; k++) { const d = (e[2 * k] - x) ** 2 + (e[2 * k + 1] - y) ** 2; if (d < md) { md = d; ex = e[2 * k]; ey = e[2 * k + 1]; } }
    let nx = x - ex, ny = y - ey;
    if ((!nx && !ny) || nx * (rx - x) + ny * (ry - y) < 0) { nx = rx - x; ny = ry - y; }
    const l = Math.hypot(nx, ny) || 1;
    this.nodulos.push({ i, ramo: r.id, x, y, nx: nx / l, ny: ny / l, t: 0, estagio: -1, estado: ATIVO, acido: 0, t0: w.tick });
  }
  // Um passo do nódulo: o ramo morto mata; o ácido forte perto para (e, demorando, mata); sem ácido, cresce.
  nodulo(w, n) {
    if (n.estado === MORTO) return;
    if (!this.raizes?.viva(n.ramo) || w.mat[n.i] !== M.RAIZ) { n.estado = MORTO; return; }
    const R = K.ACIDO_R;
    let acido = false;
    for (let dy = -R; dy <= R && !acido; dy++) for (let dx = -R; dx <= R; dx++) {
      if (!w.inside(n.x + dx, n.y + dy)) continue;
      const j = w.index(n.x + dx, n.y + dy);
      if (w.mat[j] === M.AGUA && w.solk[j] === SOL.ACIDO && w.sol[j] >= K.ACIDO_FORTE) { acido = true; break; }
    }
    if (acido) { n.estado = ++n.acido >= K.ACIDO_MATA ? MORTO : INATIVO; return; }
    n.estado = ATIVO; n.t += K.PERIODO;
    const T = K.NODULO_T;
    n.estagio = n.t >= T[2] ? MADURO : n.t >= T[1] ? JOVEM : n.t >= T[0] ? PRIMORDIO : -1;
  }
  // Para o painel e os testes.
  ativas() { return this.colonias.filter(c => c.viva).length; }
}
