import { M, RECIFE_AGUA as K } from './params.js';
import { hash } from './rng.js';
import { ESPECIE as E, CONTA, CRESCE, tomVida, tomDaAgua } from './recife.js';
import { dona } from './colembolo.js';

// C1, Parte B (B3) — o recife responde à água (docs/clima-c1.md). O estado vem da memória da chuva
// (clima.molhado) e de estar chovendo, num tom de 0 a 4: 0 molhado (chovendo, ou memória ≥ UMIDO),
// 1 normal, 2 a 4 cada vez mais seco (memória abaixo de SECO[0], SECO[1], SECO[2]).
// - Molhado: as colônias crescem de volta o que perderam e incham (até INCHA/256 a mais, pela borda,
//   no ar encostado nelas e no substrato), com a cor mais viva.
// - Seco: perdem a cor (o líquen e o musgo escurecem); o que incharam volta; do tom ENCOLHE_DE em
//   diante encolhem (até ENCOLHE/256 das próprias células, da borda), e o que sai vira pó (esporos
//   com a cor dela). Voltam com a água.
// - Pilobolus: de dia, com a memória ≥ PILO_UMIDO, dispara o chapéu (o esporângio) na direção do pé
//   para a vesícula (os pés se inclinam para a luz), a PILO_V; o chapéu voa como colônia e gruda onde
//   cai. À noite, o chapéu se refaz.
// Só na região ativa, a cada PERIODO tiques; cada colônia muda com chance CHANCE/256, até PASSO
// células. As colônias são os pedaços ligados de células vivas da mesma cor (sol) e família (CONTA),
// achados uma vez, na primeira vez que roda; ficam de fora as peças minerais, as que crescem
// (recife.js: micélio, mixomiceto e Fusarium respondem lá) e as do arsenal. Tudo por hash e na
// ordem das listas: a mesma semente e as mesmas entradas dão o mesmo resultado.

const MINERAL = new Set([E.AGULHA, E.CONCRECAO, E.MANGANES, E.COPROLITO]);
const LIQUEN = new Set([E.LIQUEN, E.CLADONIA, E.MUSGO]);
const vivo = e => { const d = dona(e); return d && !MINERAL.has(d) && !CRESCE[d] && d < E.SOLUBILIZADORA; };
const tmp = [0, 0, 0];

// A cor `c` no tom n (líquen e musgo escurecem; o resto acinzenta).
function tingir(c, n, liquen) {
  const B = (liquen ? K.BRILHO_LIQUEN : K.BRILHO)[n], G = (liquen ? K.CINZA_LIQUEN : K.CINZA)[n];
  if (B === 100 && G === 0) return c;
  const l = (c[0] * 77 + c[1] * 150 + c[2] * 29) >> 8;
  for (let k = 0; k < 3; k++) c[k] = Math.max(0, Math.min(255, Math.round((c[k] + (l - c[k]) * G / 100) * B / 100)));
  return c;
}

export class RecifeAgua {
  constructor() {
    this.colonias = []; this.mapa = null; this.n = 1;
    this.contas = { incharam: 0, voltaram: 0, desincharam: 0, viraramPo: 0, disparos: 0, refeitos: 0 };
  }
  // As colônias da fase (uma vez): pedaços ligados (8 vizinhos) da mesma cor e família.
  indexar(w) {
    const W = w.width, H = w.height, N = w.mat.length, mapa = this.mapa = new Int32Array(N), fila = [];
    for (let i0 = 0; i0 < N; i0++) {
      if (mapa[i0] || w.mat[i0] !== M.VIDA || !vivo(w.solk[i0]) || w.cargas?.marca[i0]) continue;
      const sol = w.sol[i0], fam = CONTA[w.solk[i0]], id = this.colonias.length + 1;
      fila.length = 0; fila.push(i0); mapa[i0] = id;
      let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (let k = 0; k < fila.length; k++) {
        const i = fila[k], x = i % W, y = (i - x) / W;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (mapa[j] || w.mat[j] !== M.VIDA || w.sol[j] !== sol || CONTA[w.solk[j]] !== fam || !vivo(w.solk[j]) || w.cargas?.marca[j]) continue;
          mapa[j] = id; fila.push(j);
        }
      }
      const e = dona(w.solk[i0]);
      const c = { id, sol, fam, cel: Int32Array.from(fila), x0, x1, y0, y1, n: 1, liquen: LIQUEN.has(e), fora: [], extra: [], caps: null };
      if (e === E.PILOBOLUS) c.caps = this.chapeus(w, c);
      this.colonias.push(c);
    }
  }
  // Os chapéus do Pilobolus (pedaços ligados de células de chapéu) e a direção do disparo (da
  // vesícula embaixo dele para o chapéu).
  chapeus(w, c) {
    const W = w.width, chapeu = new Set([...c.cel].filter(i => w.solk[i] === E.PILOBOLUS_CHAPEU)), caps = [];
    for (const i0 of chapeu) {
      if (caps.some(p => p.cel.includes(i0))) continue;
      const cel = [i0];
      for (let k = 0; k < cel.length; k++) for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) {
        const j = cel[k] + d;
        if (chapeu.has(j) && !cel.includes(j)) cel.push(j);
      }
      let cx = 0, cy = 0;
      for (const i of cel) { cx += i % W; cy += Math.floor(i / W); }
      cx /= cel.length; cy /= cel.length;
      let vx = 0, vy = 0;
      const pe = [];
      for (const i of c.cel) {
        if (w.solk[i] !== E.PILOBOLUS) continue;
        const x = i % W, y = Math.floor(i / W);
        if ((x - cx) ** 2 + (y - cy) ** 2 > K.PILO_R * K.PILO_R) continue;
        vx += x; vy += y; pe.push(i);
      }
      let dx = 0, dy = -1;
      if (pe.length) { dx = cx - vx / pe.length; dy = cy - vy / pe.length; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
      caps.push({ cel, pe, dx, dy, fora: false });
    }
    return caps;
  }
  run(w) {
    if (!w.clima || w.tick % K.PERIODO) return;
    if (!this.mapa) this.indexar(w);
    const n = this.n = tomDaAgua(w), dia = w.clima.sol(w) > 0, m = w.clima.molhado();
    const x0 = w.ax, x1 = w.ax + w.aw, y0 = w.ay - w.top, y1 = w.ay + w.ah - w.top;
    for (const c of this.colonias) {
      if (c.x1 < x0 || c.x0 >= x1 || c.y1 < y0 || c.y0 >= y1) continue;
      if (c.n !== n) this.tingirColonia(w, c, n);
      if (c.caps) { this.pilobolus(w, c, dia, m); continue; }
      if (hash(w.seed, w.tick, c.id, 380) % 256 >= K.CHANCE) continue;
      for (let q = 0; q < K.PASSO; q++) {
        if (n === 0) { if (!this.volta(w, c) && !this.incha(w, c)) break; }
        else if (c.extra.length) this.desincha(w, c);
        else if (n >= K.ENCOLHE_DE) { if (!this.encolhe(w, c)) break; }
        else break;
      }
    }
  }
  nossa(w, c, i) { return w.mat[i] === M.VIDA && w.sol[i] === c.sol && CONTA[w.solk[i]] === c.fam && this.mapa[i] === c.id; }
  dentro(w, i) { const x = i % w.width; return w.inside(x, w.top + (i - x) / w.width); }
  // Recolore a colônia inteira no tom n.
  tingirColonia(w, c, n) {
    c.n = n;
    for (const i of c.cel) if (this.nossa(w, c, i)) this.pinta(w, i, c);
    for (const i of c.extra) if (this.nossa(w, c, i)) this.pinta(w, i, c);
  }
  pinta(w, i, c) {
    tomVida(w.mat, w.sol, w.solk, w.width, i, tmp);
    tingir(tmp, c.n, c.liquen);
    w.cr[i] = tmp[0]; w.cg[i] = tmp[1]; w.cb[i] = tmp[2];
  }
  // Recolore as células vivas a até 2 da célula i (depois de mudar uma célula), cada uma no tom da
  // colônia dela.
  repinta(w, i0) {
    const W = w.width, H = w.height, x0 = i0 % W, y0 = (i0 - x0) / W;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue;
      const j = y * W + x;
      if (w.mat[j] !== M.VIDA) continue;
      const k = this.mapa[j], c = k ? this.colonias[k - 1] : null;
      if (c && this.nossa(w, c, j)) { this.pinta(w, j, c); continue; }
      tomVida(w.mat, w.sol, w.solk, W, j, tmp);
      w.cr[j] = tmp[0]; w.cg[j] = tmp[1]; w.cb[j] = tmp[2];
    }
  }
  por(w, c, i, solk) {
    const x = i % w.width, y = w.top + (i - x) / w.width;
    w.mat[i] = M.VIDA; w.sol[i] = c.sol; w.solk[i] = solk; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    this.mapa[i] = c.id;
    this.repinta(w, i);
    w.poreVersion++; w.touch(x, y);
  }
  tirar(w, i, po) {
    const x = i % w.width, y = w.top + (i - x) / w.width, r = w.cr[i], g = w.cg[i], b = w.cb[i];
    w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
    this.repinta(w, i);
    w.poreVersion++; w.touch(x, y);
    if (po && w.parts) w.parts.esporos(w, x, y, r, g, b, K.PO);
  }
  // Volta uma célula que ela perdeu na seca (a última que saiu), se o lugar ainda está vazio.
  volta(w, c) {
    while (c.fora.length) {
      const solk = c.fora.pop(), i = c.fora.pop();
      if (w.mat[i] !== M.AR || !this.dentro(w, i)) continue;
      this.por(w, c, i, solk); this.contas.voltaram++;
      return true;
    }
    return false;
  }
  // Incha: uma célula nova no ar encostado numa célula dela, que encosta no substrato ou em duas dela.
  incha(w, c) {
    if (c.extra.length * 256 >= c.cel.length * K.INCHA) return false;
    const W = w.width;
    for (let t = 0; t < 4; t++) {
      const h = hash(w.seed, w.tick, c.id, 381 + t), i = c.cel[h % c.cel.length];
      if (!this.nossa(w, c, i)) continue;
      for (let q = 0; q < 4; q++) {
        const j = i + [1, -1, W, -W][(h >>> 16) + q & 3];
        if (j < 0 || j >= w.mat.length || w.mat[j] !== M.AR || !this.dentro(w, j)) continue;
        let dela = 0, chao = false;
        for (const d of [1, -1, W, -W]) {
          const k = j + d, m = w.mat[k];
          if (this.nossa(w, c, k)) dela++;
          else if (m !== M.AR && m !== M.AGUA && m !== M.GAS && m !== M.VIDA && m !== M.MUCILAGEM && m !== M.CORPO) chao = true;
        }
        if (!chao && dela < 2) continue;
        this.por(w, c, j, w.solk[i]); c.extra.push(j); this.contas.incharam++;
        return true;
      }
    }
    return false;
  }
  desincha(w, c) {
    const i = c.extra.pop();
    if (this.nossa(w, c, i)) { this.tirar(w, i, false); this.contas.desincharam++; }
    if (w.mat[i] !== M.VIDA) this.mapa[i] = 0;
  }
  // Encolhe: uma célula dela da borda (encostada em ar ou água) vira pó.
  encolhe(w, c) {
    if (c.fora.length * 128 >= c.cel.length * K.ENCOLHE) return false;
    const W = w.width;
    for (let t = 0; t < 6; t++) {
      const i = c.cel[hash(w.seed, w.tick, c.id, 390 + t) % c.cel.length];
      if (!this.nossa(w, c, i) || !this.dentro(w, i)) continue;
      let borda = false;
      for (const d of [1, -1, W, -W]) { const m = w.mat[i + d]; if (m === M.AR || m === M.AGUA) borda = true; }
      if (!borda) continue;
      c.fora.push(i, w.solk[i]);
      this.tirar(w, i, true); this.contas.viraramPo++;
      return true;
    }
    return false;
  }
  // Pilobolus: dispara um chapéu por vez (de dia, molhado); à noite, os chapéus voltam.
  chapeu(w, c, i) { return this.dentro(w, i) && this.nossa(w, c, i) && w.solk[i] === E.PILOBOLUS_CHAPEU; }
  // O chapéu conta como inteiro com pelo menos metade das células no lugar (o falhado também dispara).
  inteiro(w, c, p) { return 2 * p.cel.filter(i => this.chapeu(w, c, i)).length >= p.cel.length; }
  pilobolus(w, c, dia, m) {
    if (!dia) {
      // À noite o chapéu que falta (disparado, ou levado pela enxurrada) se refaz se a vesícula embaixo
      // dele ainda está viva; só no ar: a célula com água ou com outra coisa fica de fora (o chapéu
      // nasce falhado) e é tentada de novo nas noites seguintes.
      for (const p of c.caps) {
        if (!p.fora && p.cel.every(i => this.nossa(w, c, i))) continue;
        if (!p.pe.some(i => this.nossa(w, c, i))) continue;
        let pos = 0;
        for (const i of p.cel) if (this.dentro(w, i) && w.mat[i] === M.AR) { this.por(w, c, i, E.PILOBOLUS_CHAPEU); pos++; }
        if ((pos || p.fora) && this.inteiro(w, c, p)) { p.fora = false; this.contas.refeitos++; }
      }
      return;
    }
    if (m < K.PILO_UMIDO || !w.parts || hash(w.seed, w.tick, c.id, 395) % 256 >= K.PILO_CHANCE) return;
    const p = c.caps.find(q => !q.fora && this.inteiro(w, c, q));
    if (!p) return;
    const W = w.width, h = hash(w.seed, w.tick, c.id, 396), v = K.PILO_V + h % K.PILO_V_VAR, j = ((h >>> 12) % 61 - 30) / 100;
    const dx = p.dx + j * p.dy, dy = p.dy - j * p.dx;
    // De cima para baixo (a célula de cima sai primeiro e não segura as de baixo).
    for (const i of p.cel.filter(i => this.chapeu(w, c, i)).sort((a, b) => a - b)) {
      const x = i % W, y = w.top + (i - x) / W;
      w.parts.lift(w, x, y, Math.round(dx * v), Math.round(dy * v));
      this.mapa[i] = c.id;
    }
    p.fora = true; this.contas.disparos++;
  }
}
