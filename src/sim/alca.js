import { M, P, CAP, SOL, ALCA as K, CARGAS as CG } from './params.js';
import { hash } from './rng.js';
import { wetEnough } from './bio.js';
import { paint as pintar } from './water.js';
import { COS, SEN, VOLTA } from './nematoide.js';

// E1 — a alça microbiana (docs/alca-microbiana-e1.md, Parte A): exsudato → bactérias florescem →
// protozoários e nematoides bacterívoros pastam → faíscas de amônio → nitrificação onde há ar →
// nitrato → a raiz absorve, ou a chuva leva para baixo.
//
// O exsudato e o N ficam nas camadas da biologia (bio.js: exs, nit, nh4, no3), que andam com a célula
// (trocas da física e dos fluidos) e com a água (water.js: freeWater e diffuse levam o nitrato e o
// exsudato; o amônio só anda dentro da água livre). Aqui: a ponta da raiz viva solta exsudato, ele se
// espalha e acorda as bactérias dormentes; o amônio da água prende no grão; a nitrificação; a raiz
// absorve; o N que chega ao fundo sai (lixiviado); as faíscas de amônio que os pastadores soltam.
//
// Livro do N (w.nitro): o que entrou (o N que as bactérias tomam da matéria orgânica ao crescer, os
// pincéis, o que a cena da bancada já trazia) = amônio + nitrato + N das bactérias + faíscas + N dos
// pastadores + absorvido + lixiviado + perdido como N₂O. Ver nitrogenio(w).
//
// Tudo por hash e na ordem das varreduras: a mesma semente e as mesmas entradas dão o mesmo resultado.

const N4 = [0, 1, -1, 0, 1, 0, 0, -1];
// Onde o amônio prende (troca de cátions): argila, matéria orgânica, agregado e coprólito.
const PRENDE = new Uint8Array(32);
for (const m of [M.ARGILA, M.ORGANICA, M.AGREGADO, M.COPROLITO]) PRENDE[m] = 1;
const solo = m => CAP[m] > 0 && m !== M.RAIZ;

export class Alca {
  constructor(w, op = {}) {
    this.raizes = null;
    // Faíscas de amônio em voo: posição e velocidade em 1/256 de célula, vida em tiques. Cada uma leva
    // 1 de N.
    this.faiscas = [];
    // Ralos da bancada: retângulos onde a água acima de DRENO/256 da capacidade sai, com o N dela.
    this.drenos = (op.drenos ?? []).map(d => ({ ...d, n: 0, agua: 0 }));
    // Quem guarda N além da grade (protozoários e nematoides): cada um tem nitrogenio().
    this.pastadores = [];
    // N absorvido por ramo (id → quanto), para a bancada comparar raízes.
    this.absorvidoPor = new Map();
    this.pontas = new Map();
    this.zonas = new Map();
    this.sentido = 0;
    w.alca = this;
    w.nitro = { entrou: 0, absorvido: 0, lixiviado: 0, n2o: 0, nitrificado: 0, acido: 0, excretado: 0, comidas: 0 };
    // O N que a cena já traz (bancada) entra no livro.
    w.nitro.entrou = this.naGrade(w).total;
  }

  // N na grade (e nas páginas frias, se houver).
  naGrade(w) {
    const B = w.bio, s = a => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i]; return t; };
    let nh4 = s(B.nh4), no3 = s(B.no3), bact = s(B.nit);
    for (const page of w.cold.values()) if (page.bio.nh4) { nh4 += s(page.bio.nh4); no3 += s(page.bio.no3); bact += s(page.bio.nit); }
    return { nh4, no3, bact, total: nh4 + no3 + bact };
  }
  // O livro do N; saldo 0 = fecha.
  nitrogenio(w) {
    const g = this.naGrade(w), n = w.nitro;
    const pastadores = this.pastadores.reduce((t, p) => t + p.nitrogenio(), 0);
    const faiscas = this.faiscas.length;
    // C1: o nitrato que a enxurrada levou e o que está em trânsito fora da região (clima.js).
    const escoado = n.escoado ?? 0, transito = w.clima ? w.clima.nEmTransito() : 0;
    const total = g.total + faiscas + pastadores + n.absorvido + n.lixiviado + n.n2o + escoado + transito;
    return { ...g, faiscas, pastadores, absorvido: n.absorvido, lixiviado: n.lixiviado, n2o: n.n2o, escoado, transito, entrou: n.entrou, saldo: total - n.entrou };
  }

  // A colônia da célula i cresceu até `nova` (bio.js): come exsudato e, se o N dela está abaixo do
  // que a biomassa pede, toma primeiro o amônio da célula (imobiliza) e o resto da matéria orgânica
  // do solo (entra no livro).
  cresceu(w, i, nova) {
    const B = w.bio;
    if (B.exs[i]) B.exs[i] -= Math.min(B.exs[i], K.EXS_COME);
    const alvo = nova >> K.N_BACT;
    if (B.nit[i] >= alvo) return;
    const falta = alvo - B.nit[i], am = Math.min(falta, B.nh4[i]);
    B.nh4[i] -= am; w.nitro.entrou += falta - am; B.nit[i] = alvo;
  }
  // A colônia minguou (sem exsudato, no seco): o N das bactérias que morreram vira amônio ali mesmo.
  encolheu(w, i, nova) {
    const B = w.bio, alvo = nova >> K.N_BACT;
    if (B.nit[i] <= alvo) return;
    const t = Math.min(B.nit[i] - alvo, 255 - B.nh4[i]);
    B.nit[i] -= t; B.nh4[i] += t;
  }
  // Um pastador come as bactérias da célula i inteiras: devolve o N delas (sai das bactérias).
  comer(w, i) {
    const B = w.bio, n = B.nit[i];
    B.nit[i] = 0;
    B.definir(i, 0, 0);
    w.nitro.comidas++;
    w.touch(i % w.width, w.top + Math.floor(i / w.width));
    return n;
  }
  // O pastador solta n de N em faíscas de amônio, a partir de (fx, fy) em 1/256 de célula.
  excretar(w, fx, fy, n, semente = 0) {
    for (let k = 0; k < n; k++) {
      const h = hash(w.seed, w.tick, semente * 64 + k, 510), a = h & (VOLTA - 1), v = 24 + ((h >>> 10) % (K.FAISCA_V - 23));
      const vida = K.FAISCA_VIDA + (h >>> 20) % K.FAISCA_VAR;
      this.faiscas.push({ fx, fy, vx: (COS[a] * v) >> 12, vy: (SEN[a] * v) >> 12, vida, total: vida });
    }
    w.nitro.excretado += n;
  }

  // Pincéis da bancada (E1): água com amônio, nitrato ou exsudato; bactérias no solo. Devolve true se
  // a ferramenta é da alça.
  pincel(w, tool, x, y) {
    if (!w.inside(x, y) || !x || x === w.width - 1) return false;
    const i = w.index(x, y), B = w.bio;
    if (tool === 'AMONIO' || tool === 'NITRATO' || tool === 'EXSUDATO') {
      pintar(w, 'AGUA', x, y);
      if (w.mat[i] !== M.AGUA) return true;
      const c = tool === 'AMONIO' ? B.nh4 : tool === 'NITRATO' ? B.no3 : B.exs, d = Math.min(40, 255 - c[i]);
      c[i] += d;
      if (tool !== 'EXSUDATO') w.nitro.entrou += d;
      return true;
    }
    if (tool === 'BACTERIAS') {
      if (!solo(w.mat[i])) return true;
      B.definir(i, 1, P.BIO_HIGH);
      const alvo = P.BIO_HIGH >> K.N_BACT;
      if (B.nit[i] < alvo) { w.nitro.entrou += alvo - B.nit[i]; B.nit[i] = alvo; }
      w.touch(x, y);
      return true;
    }
    return false;
  }

  run(w) {
    this.voar(w);
    if (w.tick % K.PERIODO) return;
    if (this.raizes) this.exsudar(w);
    this.varrer(w);
    if (this.raizes && (w.tick / K.PERIODO) % K.ABSORVE === 0) this.absorver(w);
    if (this.drenos.length) this.drenar(w);
  }

  // Células de um ramo (cache por ramo, refeito a cada 120 tiques): `ultimas` células do eixo, até 2
  // além do raio, que não são raiz.
  celulas(w, mapa, r, ultimas) {
    let c = mapa.get(r.id);
    if (c && w.tick - c.t < 120) return c.lista;
    const W = w.width, e = r.eixo, n = e.length >> 1, d = r.raio + 2, visto = new Set(), lista = [];
    for (let k = Math.max(0, n - ultimas); k < n; k++) {
      const cx = e[2 * k], cy = e[2 * k + 1];
      for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 1 || y < 0 || x >= W - 1 || y >= w.top + w.height) continue;
        const j = (y - w.top) * W + x;
        if (visto.has(j) || w.mat[j] === M.RAIZ) continue;
        visto.add(j); lista.push(j);
      }
    }
    mapa.set(r.id, c = { t: w.tick, lista });
    return lista;
  }
  // A ponta jovem de cada ramo vivo solta exsudato na água e no solo úmido encostados.
  exsudar(w) {
    const B = w.bio, rz = this.raizes;
    for (const r of rz.ramos) {
      if (!rz.viva(r.id)) continue;
      const e = r.eixo, n = e.length >> 1;
      if (!n || !w.inside(e[2 * n - 2], e[2 * n - 1])) continue;
      for (const j of this.celulas(w, this.pontas, r, K.PONTA)) {
        const m = w.mat[j];
        if (m !== M.AGUA && !(solo(m) && wetEnough(w, j))) continue;
        B.exs[j] = Math.min(K.EXS_MAX, B.exs[j] + K.EXS_GOTA);
      }
    }
  }
  // Na zona dos pelos de cada ramo vivo, a raiz absorve o amônio e o nitrato encostados.
  absorver(w) {
    const B = w.bio, rz = this.raizes;
    for (const r of rz.ramos) {
      if (!rz.viva(r.id)) continue;
      let n = 0;
      for (const j of this.celulas(w, this.zonas, r, CG.ZONA)) {
        if (B.nh4[j]) { B.nh4[j]--; n++; }
        if (B.no3[j]) { B.no3[j]--; n++; }
      }
      if (n) { w.nitro.absorvido += n; this.absorvidoPor.set(r.id, (this.absorvidoPor.get(r.id) ?? 0) + n); }
    }
  }

  // Varredura da região ativa (alternando o sentido, para o espalhamento não puxar para um lado).
  varrer(w) {
    const B = w.bio, exs = B.exs, nh4 = B.nh4, no3 = B.no3;
    const fundo = w.finite ? w.top + w.height - K.FUNDO : Infinity;
    this.sentido ^= 1;
    const y0 = w.ay, y1 = w.ay + w.ah - 1, x0 = w.ax, x1 = w.ax + w.aw - 1;
    for (let q = 0; q <= y1 - y0; q++) {
      const y = this.sentido ? y0 + q : y1 - q;
      for (let p = 0; p <= x1 - x0; p++) {
        const x = this.sentido ? x0 + p : x1 - p, i = w.index(x, y);
        if (!(exs[i] | nh4[i] | no3[i])) continue;
        const m = w.mat[i];
        // Fundo da fase: o N que chega lá sai (lixiviado).
        if (y >= fundo && (no3[i] || (m === M.AGUA && nh4[i]))) {
          w.nitro.lixiviado += no3[i]; no3[i] = 0;
          if (m === M.AGUA) { w.nitro.lixiviado += nh4[i]; nh4[i] = 0; }
        }
        if (m !== M.AGUA && !solo(m)) { this.realocar(w, x, y, i); continue; }
        if (exs[i]) this.espalhar(w, x, y, i, m);
        if (no3[i] && m !== M.AGUA) this.soltarNitrato(w, x, y, i);
        if (nh4[i]) {
          if (m === M.AGUA) this.prender(w, x, y, i);
          else this.nitrificar(w, x, y, i, m);
        }
      }
    }
  }
  // O que ficou numa célula que não é água nem solo (a água virou gota, a célula foi cavada) vai para
  // a vizinha de água ou de solo (de preferência a de baixo). O exsudato no ar se perde.
  realocar(w, x, y, i) {
    const B = w.bio;
    for (let k = 0; k < 8; k += 2) {
      const nx = x + N4[k], ny = y + N4[k + 1];
      if (!w.inside(nx, ny)) continue;
      const j = w.index(nx, ny), m = w.mat[j];
      if (m !== M.AGUA && !solo(m)) continue;
      for (const c of [B.nh4, B.no3]) { const t = Math.min(c[i], 255 - c[j]); c[i] -= t; c[j] += t; }
      if (!B.nh4[i] && !B.no3[i]) break;
    }
    B.exs[i] = 0;
  }
  // Exsudato: espalha para as vizinhas de água ou de solo úmido com menos; acorda as bactérias.
  espalhar(w, x, y, i, m) {
    const B = w.bio, exs = B.exs;
    const molhada = m === M.AGUA || wetEnough(w, i);
    if (!molhada) return;
    // As bactérias da célula respiram o exsudato (o florescimento fica na rizosfera, perto da ponta).
    if (B.bioInt[i] && !--exs[i]) return;
    if (m !== M.AGUA && exs[i] >= K.EXS_ACORDA && !B.bioOrg[i]) { B.definir(i, 1, P.BIO_SEED); w.touch(x, y); }
    for (let k = 0; k < 8; k += 2) {
      const nx = x + N4[k], ny = y + N4[k + 1];
      if (!w.inside(nx, ny)) continue;
      const j = w.index(nx, ny), n = w.mat[j];
      if (exs[j] >= exs[i] || !(n === M.AGUA || (solo(n) && wetEnough(w, j)))) continue;
      const d = ((exs[i] - exs[j]) / K.EXS_ESPALHA) | 0;
      if (d) { exs[i] -= d; exs[j] += d; }
    }
  }
  // Nitrato no solo encostado em água livre: metade da diferença passa para a água (o ânion não prende;
  // a água que corre pelos poros o leva).
  soltarNitrato(w, x, y, i) {
    const no3 = w.bio.no3;
    for (let k = 0; k < 8 && no3[i]; k += 2) {
      const nx = x + N4[k], ny = y + N4[k + 1];
      if (!w.inside(nx, ny)) continue;
      const j = w.index(nx, ny);
      if (w.mat[j] !== M.AGUA || no3[j] >= no3[i]) continue;
      const t = Math.min((no3[i] - no3[j] + 1) >> 1, 255 - no3[j]);
      no3[i] -= t; no3[j] += t;
    }
  }
  // Amônio na água: prende no grão vizinho que troca cátions.
  prender(w, x, y, i) {
    const nh4 = w.bio.nh4;
    for (let k = 0; k < 8 && nh4[i]; k += 2) {
      const nx = x + N4[k], ny = y + N4[k + 1];
      if (!w.inside(nx, ny)) continue;
      const j = w.index(nx, ny);
      if (!PRENDE[w.mat[j]] || nh4[j] >= K.NH4_MAX) continue;
      const t = Math.min(K.NH4_PRENDE, nh4[i], K.NH4_MAX - nh4[j]);
      nh4[i] -= t; nh4[j] += t;
    }
  }
  // Nitrificação: só no solo não encharcado e encostado em ar. Acidifica um pouco a água encostada.
  nitrificar(w, x, y, i, m) {
    const B = w.bio;
    if (w.wat[i] * 256 >= CAP[m] * K.NIT_UMIDO || B.no3[i] === 255) return;
    let ar = false, agua = 0, poca = -1;
    for (let k = 0; k < 8; k += 2) {
      const nx = x + N4[k], ny = y + N4[k + 1];
      if (!w.inside(nx, ny)) continue;
      const j = w.index(nx, ny), n = w.mat[j];
      if (n === M.AR) ar = true;
      else if (n === M.AGUA) { agua++; if (poca < 0 && (!w.solk[j] || w.solk[j] === SOL.ACIDO) && w.sol[j] < 255) poca = j; }
    }
    if (!ar || agua >= 2 || hash(w.seed, w.tick, i, 502) % K.NIT_CHANCE) return;
    B.nh4[i]--; B.no3[i]++;
    w.nitro.nitrificado++; w.nitro.acido++;
    if (poca >= 0) { w.solk[poca] = SOL.ACIDO; w.sol[poca]++; }
  }
  // Ralos da bancada: a água acima de DRENO/256 da capacidade sai pelo fundo, com o N dela.
  drenar(w) {
    const B = w.bio;
    for (const d of this.drenos) for (let y = d.y0; y <= d.y1; y++) for (let x = d.x0; x <= d.x1; x++) {
      const i = w.index(x, y), m = w.mat[i];
      if (m === M.AGUA) {
        const n = B.no3[i] + B.nh4[i];
        d.n += n; w.nitro.lixiviado += n; B.no3[i] = B.nh4[i] = 0; B.exs[i] = 0;
        d.agua += w.wat[i]; w.ledger.removida += w.wat[i]; w.wat[i] = 0;
        w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.vx[i] = w.vy[i] = 0; w.anchor[i] = 0;
        w.poreVersion++; w.touch(x, y);
        continue;
      }
      if (!solo(m)) continue;
      const limite = (CAP[m] * K.DRENO) >> 8, sai = w.wat[i] - limite;
      if (sai <= 0) continue;
      const v = B.no3[i], t = Math.floor(v * sai / w.wat[i]);
      B.no3[i] -= t; d.n += t; w.nitro.lixiviado += t;
      d.agua += sai; w.ledger.removida += sai; w.wat[i] = limite; w.touch(x, y);
    }
  }
  // Faíscas: voam pela água e pelo ar, freiam, e ao apagar (ou ao bater no solo) o amônio cai ali.
  voar(w) {
    const fs = this.faiscas;
    if (!fs.length) return;
    const B = w.bio;
    let k = 0;
    for (const f of fs) {
      const nx = f.fx + f.vx, ny = f.fy + f.vy, x = nx >> 8, y = ny >> 8;
      let pousa = --f.vida <= 0;
      if (!w.inside(x, y)) pousa = true;
      else {
        const m = w.mat[w.index(x, y)];
        if (m === M.AR || m === M.AGUA || m === M.GAS) { f.fx = nx; f.fy = ny; }
        else pousa = true;
        f.vx = (f.vx * 232) >> 8; f.vy = (f.vy * 232) >> 8;
      }
      if (pousa) {
        // Cai na célula onde está, ou na sólida onde bateu (se for solo); sem lugar, segue voando.
        let i = -1;
        if (w.inside(x, y)) { const j = w.index(x, y), m = w.mat[j]; if ((m === M.AGUA || solo(m)) && B.nh4[j] < 255) i = j; }
        const cx = f.fx >> 8, cy = f.fy >> 8;
        if (i < 0 && w.inside(cx, cy)) { const j = w.index(cx, cy); if (B.nh4[j] < 255) i = j; }
        if (i >= 0) { B.nh4[i]++; continue; }
        f.vida = 1;
      }
      fs[k++] = f;
    }
    fs.length = k;
  }
}
