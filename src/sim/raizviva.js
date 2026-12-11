import { M, CAP, FASE as F, RAIZ_VIVA as K, CARGAS as CG } from './params.js';
import { hash } from './rng.js';
import { cosT, sinT } from './texturas.js';
import { ESPECIE, recolorir, detrito } from './recife.js';

// G4 — raiz viva da safra atual. O gerador planta as raízes depois do recife (os jardins aprovados
// não mudam) e a partida faz alguns ramos morrerem: escurecem, recebem o micélio branco do recife
// e viram canal com película de matéria orgânica.

// Cores da raiz viva (creme, com contorno e luz de cima à esquerda) e da raiz morta.
export const CREME = [[140, 108, 72], [204, 180, 136], [226, 208, 168]];
const MORTA = [56, 38, 28];
// O que a raiz pode ocupar: a matriz do solo e os poros pequenos (o ar fora da rede do gerador).
const OCUPA = new Uint8Array(32);
for (const m of [M.AREIA, M.ARGILA, M.ORGANICA, M.COMPACTADO, M.AGREGADO, M.COPROLITO, M.MUCILAGEM]) OCUPA[m] = 1;
const PARA = new Uint8Array(32);
for (const m of [M.PEDRA, M.QUARTZO, M.CALCARIO]) PARA[m] = 1;
const N4 = [1, 0, -1, 0, 0, 1, 0, -1];

// Gerador: planta K.PLANTAS plantas e devolve os ramos (células, eixo, ponta) e uma linha do registro.
// `REDE`: os códigos da rede do gerador (fase.js). `v`: a validação (caminho com folga e abrigos ficam livres).
export function plantarRaizes(g, REDE, v) {
  const { W, H, seed } = g, N = W * H;
  const dono = new Uint16Array(N), guarda = new Uint8Array(N);
  // O caminho com folga e os abrigos da validação não recebem raiz.
  const meia = (F.FOLGA >> 1) + 2;
  for (let k = 0; k < v.caminho.length; k += 2) disco(W, H, v.caminho[k], v.caminho[k + 1], meia, i => { guarda[i] = 1; });
  for (const a of v.abrigos) for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) if (x >= 0 && y >= 0 && x < W && y < H) guarda[y * W + x] = 1;
  const anec = g.galerias.filter(a => a.tipo === REDE.ANECICA).map(a => a.pontos[0]);
  const xs = [], vao = Math.floor((W - 2 * K.BORDA) / (K.PLANTAS + 1));
  for (let t = 0; xs.length < K.PLANTAS && t < 200; t++) {
    const x = K.BORDA + hash(seed, t, 0, 400) % (W - 2 * K.BORDA);
    if (anec.some(a => Math.abs(a - x) < K.ANEC_LONGE) || xs.some(o => Math.abs(o - x) < vao)) continue;
    xs.push(x);
  }
  xs.sort((a, b) => a - b);
  const ramos = [];
  const aberto = i => { const r = g.rede[i]; return r > 0 && r < 16; };
  const livre = (x, y) => x >= 4 && y >= 4 && x < W - 4 && y < H - 6;
  // Traça um ramo a partir de (x, y) no rumo `dir` (1/64 de volta; 16 = para baixo).
  const tracar = (x, y, dir, comp, ordem, pai, base) => {
    const id = ramos.length, pts = [];
    let fx = x, fy = y, d = dir, batidas = 0;
    for (let s = 0; s < comp; s++) {
      let melhor = d, mv = -1e9;
      for (let c = -1; c <= 1; c++) {
        const nd = (d + c * K.GIRO) & 63;
        let val = hash(seed, id, s * 3 + c + 1, 401) % 3;
        for (let a = 2; a <= K.OLHA; a += 2) {
          const px = Math.round(fx + cosT(nd) * a / 1024), py = Math.round(fy + sinT(nd) * a / 1024);
          if (!livre(px, py)) { val -= 20; continue; }
          const j = py * W + px;
          if (g.mat[j] === M.AR && !aberto(j)) val += K.POROS;
          if (PARA[g.mat[j]] || py <= g.sup[px] + 2) val -= 10;
        }
        // Gravitropismo: a pivotante volta para baixo; a lateral cai devagar a partir do rumo inicial.
        const alvo = ordem === 0 ? 16 : ordem === 1 ? dir + Math.sign(16 - (dir & 63) || 0) * Math.min(8, s >> 5) : dir;
        val -= Math.abs((((nd - alvo) & 63) + 32) % 64 - 32) / (ordem === 0 ? 2 : 4);
        if (val > mv) { mv = val; melhor = nd; }
      }
      d = (melhor + (hash(seed, id, s, 402) % (2 * K.TREMOR + 1)) - K.TREMOR) & 63;
      const nx = fx + cosT(d) / 1024, ny = fy + sinT(d) / 1024, ix = Math.round(nx), iy = Math.round(ny);
      if (!livre(ix, iy) || iy <= g.sup[ix] + 2) break;
      if (PARA[g.mat[iy * W + ix]]) { if (++batidas > 2) break; continue; }
      batidas = 0; fx = nx; fy = ny;
      pts.push(ix, iy);
    }
    if (pts.length < 8) return -1;
    const r = K.RAIO[ordem], celulas = [];
    for (let k = 0; k < pts.length; k += 2) disco(W, H, pts[k], pts[k + 1], r, i => {
      if (dono[i] || guarda[i]) return;
      const m = g.mat[i];
      if (!(OCUPA[m] || (m === M.AR && !aberto(i)))) return;
      if (i < W * (g.sup[i % W] + 2)) return;
      dono[i] = id + 1; celulas.push(i);
    });
    ramos.push({ id, ordem, pai, base, raio: r, eixo: pts, celulas, filhos: [] });
    if (pai >= 0) ramos[pai].filhos.push(id);
    return id;
  };
  for (let p = 0; p < xs.length; p++) {
    const x = xs[p], pivo = tracar(x, g.sup[x] + 3, 16, K.PIVO + hash(seed, p, 1, 403) % K.PIVO_VAR, 0, -1, 0);
    if (pivo < 0) continue;
    const eixo = ramos[pivo].eixo;
    let lado = hash(seed, p, 2, 403) & 1 ? 1 : -1;
    for (let s = K.LAT_INICIO + hash(seed, p, 3, 403) % K.LAT_VAR; 2 * s < eixo.length; s += K.LAT_PASSO + hash(seed, p, s, 404) % K.LAT_VAR) {
      const dir = lado > 0 ? 6 + hash(seed, p, s, 405) % 6 : 26 - hash(seed, p, s, 405) % 6;
      const comp = Math.floor((K.LAT_COMP + hash(seed, p, s, 406) % K.LAT_COMP_VAR) * (1 - 0.5 * s * 2 / eixo.length));
      const lat = tracar(eixo[2 * s], eixo[2 * s + 1], dir, comp, 1, pivo, s);
      lado = -lado;
      if (lat < 0) continue;
      const le = ramos[lat].eixo;
      for (let q = K.SUB_PASSO >> 1; 2 * q < le.length - 16; q += K.SUB_PASSO + hash(seed, lat, q, 407) % 16) {
        const dl = ((lat * 7 + q) & 1 ? 12 : -12) + (lado > 0 ? 6 : 26);
        tracar(le[2 * q], le[2 * q + 1], dl & 63, K.SUB_COMP + hash(seed, lat, q, 408) % K.SUB_COMP_VAR, 2, lat, q);
      }
    }
  }
  // Pinta: contorno escuro onde a raiz encosta em outra coisa, luz de cima à esquerda, miolo creme.
  let total = 0;
  for (const r of ramos) for (const i of r.celulas) {
    const x = i % W;
    let borda = false, luz = false;
    for (let k = 0; k < 8; k += 2) {
      const j = i + N4[k] + N4[k + 1] * W;
      if (!dono[j]) { borda = true; if (N4[k] < 0 || N4[k + 1] < 0) luz = true; }
    }
    const c = borda ? (luz ? CREME[1] : CREME[0]) : (!dono[i - 2] || !dono[i - 2 * W]) ? CREME[2] : CREME[1];
    const h = hash(seed, x, i, 409) % 9 - 4;
    g.mat[i] = M.RAIZ; g.anchor[i] = 1; g.wat[i] = Math.min(g.wat[i], CAP[M.RAIZ]);
    g.sol[i] = g.solk[i] = 0;
    g.rgb[i * 3] = c[0] + h; g.rgb[i * 3 + 1] = c[1] + h; g.rgb[i * 3 + 2] = c[2] + h;
    total++;
  }
  const dados = ramos.map(r => ({ id: r.id, ordem: r.ordem, pai: r.pai, base: r.base, raio: r.raio, filhos: r.filhos,
    eixo: Int32Array.from(r.eixo), celulas: Int32Array.from(r.celulas) }));
  const porOrdem = [0, 1, 2].map(o => ramos.filter(r => r.ordem === o).length);
  const acessiveis = dados.filter(r => pontaAcessivel(g.mat, W, r)).length;
  return {
    ramos: dados, colos: xs.slice(),
    registro: `Raiz viva (G4): ${xs.length} plantas, ${ramos.length} ramos (${porOrdem[0]} pivotantes, ${porOrdem[1]} laterais, `
      + `${porOrdem[2]} sublaterais), ${total} células; ${acessiveis} pontas com poro encostado (o J2 chega a elas).`,
  };
}

function disco(W, H, cx, cy, r, f) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r + r) continue;
    const x = cx + dx, y = cy + dy;
    if (x > 0 && y > 0 && x < W - 1 && y < H - 1) f(y * W + x);
  }
}

// As células de poro (ar ou água) encostadas na ponta do ramo (as últimas K.PONTA células do eixo),
// até 2 células além do raio: é por aí que o exsudato sai.
export function porosDaPonta(mat, W, r, saida = []) {
  saida.length = 0;
  const e = r.eixo, n = e.length >> 1, d = r.raio + 2, visto = new Set();
  for (let k = Math.max(0, n - K.PONTA); k < n; k++) {
    const cx = e[2 * k], cy = e[2 * k + 1];
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      const j = (cy + dy) * W + cx + dx, m = mat[j];
      if ((m === M.AR || m === M.AGUA) && !visto.has(j)) { visto.add(j); saida.push(j); }
    }
  }
  return saida;
}
const pontaAcessivel = (mat, W, r) => porosDaPonta(mat, W, r).length > 0;

const VIVA = 0, MORRENDO = 1, CANAL = 2;
export const NOME_ESTADO_RAIZ = ['viva', 'morta', 'canal'];

// Partida: a agenda de morte, o escurecimento, o micélio e a abertura do canal.
// J2 (Parte B): Fusarium encostado numa ferida (a até 2 células) infecta o ramo; a podridão avança
// pelas células dele a partir da ferida (PODRE_N a cada PODRE_PASSO tiques, puxando para PODRE_COR) e,
// com PODRE_FRACAO% do ramo podre, o ramo morre (e a família dele, como na morte da agenda).
const N8F = [];
for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx || dy) N8F.push(dx, dy);

export class Raizes {
  // `entrada`: o lado por onde a endógica entra na fase (1 = pela esquerda, -1 = pela direita, 0 = sem ela).
  // op.semAgenda: nenhum ramo morre sozinho (bancada).
  constructor(w, ramos, entrada = 0, op = {}) {
    const N = w.width * w.height;
    this.dono = new Uint16Array(N);
    this.ramos = ramos.map(r => ({ ...r, estado: VIVA, t0: -1, fios: [], micelio: 0, cor: null }));
    for (const r of this.ramos) for (const i of r.celulas) if (w.mat[i] === M.RAIZ) this.dono[i] = r.id + 1;
    // Feridas (G4: só marcadas; servirão ao Fusarium): células de raiz onde um J2 se fixou.
    this.feridas = new Set();
    // As laterais mais velhas (mais rasas na pivotante) morrem primeiro; as sublaterais vão junto.
    // Começa pela planta mais longe de onde a endógica entra: ela só chega lá depois do canal aberto
    // (se passasse antes, comeria a raiz morta e o canal não se veria).
    const xp = r => this.ramos[r.pai].eixo[0] * -(entrada || 1);
    const lat = this.ramos.filter(r => r.ordem === 1 && r.celulas.length >= 120).sort((a, b) => xp(a) - xp(b) || a.base - b.base || a.id - b.id);
    this.agenda = op.semAgenda ? [] : lat.slice(0, K.MORTE_N).map((r, k) => ({ ramo: r, t: K.MORTE_INICIO + k * K.MORTE_PASSO }));
    this.canais = 0; this.podres = 0;
  }
  viva(id) { return this.ramos[id]?.estado === VIVA; }
  // Próximo ramo a morrer (ou o que está morrendo), para o painel.
  proximo(tick) {
    for (const a of this.agenda) if (a.ramo.estado !== CANAL) return { ramo: a.ramo, t: a.t, falta: a.t - tick };
    return null;
  }
  run(w) {
    if (w.tick % 3) return;
    for (const a of this.agenda) if (a.ramo.estado === VIVA && w.tick >= a.t) this.morrer(w, a.ramo);
    if (w.tick % CG.PODRE_PASSO === 0) {
      for (const i of this.feridas) if (this.fusarioPerto(w, i)) this.infectar(w, i);
      for (const r of this.ramos) if (r.podre && r.estado === VIVA) this.apodrecer(w, r);
    }
    for (const r of this.ramos) if (r.estado === MORRENDO) this.decompor(w, r);
  }
  // Fusarium (ou o esporodóquio dele) a até 2 células da célula i.
  fusarioPerto(w, i) {
    const W = w.width, x = i % W, y = w.top + Math.floor(i / W);
    for (let k = 0; k < N8F.length; k += 2) {
      if (!w.inside(x + N8F[k], y + N8F[k + 1])) continue;
      const j = w.index(x + N8F[k], y + N8F[k + 1]);
      if (w.mat[j] === M.VIDA && (w.solk[j] === ESPECIE.FUSARIUM || w.solk[j] === ESPECIE.ESPORODOQUIO)) return true;
    }
    return false;
  }
  // O Fusarium entra pela ferida i: o ramo dela começa a apodrecer (uma vez).
  infectar(w, i) {
    if (w.mat[i] !== M.RAIZ || !this.dono[i]) return false;
    const r = this.ramos[this.dono[i] - 1];
    if (r.estado !== VIVA || r.podre) return false;
    r.podre = { fila: [i], visto: new Set([i]), n: 0, t0: w.tick };
    return true;
  }
  // A podridão avança pelas células do ramo (em largura, a partir da ferida).
  apodrecer(w, r) {
    const p = r.podre, W = w.width, [cr, cg, cb] = CG.PODRE_COR;
    for (let q = 0; q < CG.PODRE_N && p.fila.length; q++) {
      const i = p.fila.shift();
      if (!this.minha(w, r, i)) continue;
      w.cr[i] = (w.cr[i] + 2 * cr) / 3 | 0; w.cg[i] = (w.cg[i] + 2 * cg) / 3 | 0; w.cb[i] = (w.cb[i] + 2 * cb) / 3 | 0;
      w.touch(i % W, w.top + Math.floor(i / W));
      p.n++;
      for (let k = 0; k < 8; k += 2) {
        const j = i + N4[k] + N4[k + 1] * W;
        if (j >= 0 && j < w.mat.length && !p.visto.has(j) && this.minha(w, r, j)) { p.visto.add(j); p.fila.push(j); }
      }
    }
    if (p.n * 100 >= r.celulas.length * CG.PODRE_FRACAO || !p.fila.length) { this.podres++; this.morrer(w, r); }
  }
  familia(r) { const f = [r]; for (const id of r.filhos) f.push(...this.familia(this.ramos[id])); return f; }
  morrer(w, r) {
    for (const m of this.familia(r)) {
      m.estado = MORRENDO; m.t0 = w.tick;
      m.cor = new Uint8Array(m.celulas.length * 3);
      m.celulas.forEach((i, k) => { m.cor[k * 3] = w.cr[i]; m.cor[k * 3 + 1] = w.cg[i]; m.cor[k * 3 + 2] = w.cb[i]; });
    }
  }
  minha(w, r, i) { return w.mat[i] === M.RAIZ && this.dono[i] === r.id + 1; }
  decompor(w, r) {
    const idade = w.tick - r.t0, W = w.width;
    // Escurece (a cada 15 tiques, até ficar da cor da raiz morta).
    if (idade <= K.ESCURECE + 15 && idade % 15 === 0) {
      const f = Math.min(256, Math.floor(idade * 256 / K.ESCURECE));
      r.celulas.forEach((i, k) => {
        if (!this.minha(w, r, i)) return;
        w.cr[i] = (r.cor[k * 3] * (256 - f) + MORTA[0] * f) >> 8;
        w.cg[i] = (r.cor[k * 3 + 1] * (256 - f) + MORTA[1] * f) >> 8;
        w.cb[i] = (r.cor[k * 3 + 2] * (256 - f) + MORTA[2] * f) >> 8;
        w.touch(i % W, w.top + Math.floor(i / W));
      });
    }
    // Micélio branco: fios que andam pela raiz morta (a partir da metade do escurecimento).
    if (idade >= K.ESCURECE >> 1 && idade % K.MICELIO_PASSO < 3) this.micelio(w, r);
    if (idade >= K.DECOMPOE) this.abrir(w, r);
  }
  micelio(w, r) {
    const W = w.width, n = r.celulas.length;
    if (r.micelio * 4 >= n) return;
    while (r.fios.length < K.MICELIO_PONTAS) {
      const k = hash(w.seed, w.tick, r.id * 16 + r.fios.length, 410) % n, i = r.celulas[k];
      if (!this.minha(w, r, i)) { if (r.fios.length === 0 && (w.tick & 7) === 0) return; r.fios.push({ i: -1 }); continue; }
      r.fios.push({ i, dir: hash(w.seed, w.tick, i, 411) & 63, falhas: 0 });
      this.nasce(w, r, i);
    }
    for (const f of r.fios) {
      if (f.i < 0) continue;
      const x = f.i % W, y = Math.floor(f.i / W);
      f.dir = (f.dir + (hash(w.seed, w.tick, f.i, 412) % 5) - 2) & 63;
      let feito = false;
      for (const giro of [0, 6, -6, 12, -12]) {
        const d = (f.dir + giro) & 63, j = (y + Math.round(sinT(d) / 1024)) * W + x + Math.round(cosT(d) / 1024);
        if (j !== f.i && this.minha(w, r, j)) { f.dir = d; f.i = j; this.nasce(w, r, j); feito = true; break; }
      }
      if (!feito && ++f.falhas > 2) f.i = -1;
    }
    r.fios = r.fios.filter(f => f.i >= 0);
  }
  nasce(w, r, i) {
    const W = w.width;
    // A água da célula fica com o fungo (entra no balanço como absorvida).
    w.ledger.absorvida += w.wat[i];
    w.mat[i] = M.VIDA; w.sol[i] = 251 + (r.id & 3); w.solk[i] = ESPECIE.MICELIO; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, W, w.height, i, w.vcor);
    r.micelio++;
    w.poreVersion++; w.touch(i % W, w.top + Math.floor(i / W));
  }
  // Canal: o miolo abre e a borda que encosta no solo vira película de matéria orgânica. A água do
  // miolo vai para a parede, até a capacidade dela; o resto a decomposição consome (removida).
  abrir(w, r) {
    const W = w.width, pelicula = [], miolo = [];
    for (const i of r.celulas) {
      if (!this.minha(w, r, i)) continue;
      let solo = false;
      for (let k = 0; k < 8; k += 2) {
        const j = i + N4[k] + N4[k + 1] * W, m = w.mat[j];
        if (m !== M.AR && m !== M.AGUA && m !== M.VIDA && m !== M.GAS && !(m === M.RAIZ && this.dono[j] === r.id + 1)) { solo = true; break; }
      }
      (solo ? pelicula : miolo).push(i);
    }
    for (const i of pelicula) {
      const c = detrito(w.cr[i], w.cg[i], w.cb[i]);
      w.mat[i] = M.ORGANICA; w.cr[i] = c[0]; w.cg[i] = c[1]; w.cb[i] = c[2]; this.dono[i] = 0;
    }
    for (const i of miolo) {
      let agua = w.wat[i];
      for (let k = 0; k < 8 && agua; k += 2) {
        const j = i + N4[k] + N4[k + 1] * W, m = w.mat[j], cabe = CAP[m] - w.wat[j];
        if (cabe > 0 && m !== M.AR) { const d = Math.min(cabe, agua); w.wat[j] += d; agua -= d; }
      }
      w.ledger.removida += agua;
      w.mat[i] = M.AR; w.wat[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; this.dono[i] = 0;
      w.touch(i % W, w.top + Math.floor(i / W));
    }
    for (const i of miolo) recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, W, w.height, i, w.vcor);
    w.poreVersion++;
    r.estado = CANAL; this.canais++;
    for (const i of [...this.feridas]) if (w.mat[i] !== M.RAIZ) this.feridas.delete(i);
  }
}
