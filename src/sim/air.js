import { M, P } from './params.js';
import { hash } from './rng.js';

// Ar do espaço vazio (poros abertos): um fluido simulado numa grade grossa (AIR_CELL × AIR_CELL
// células do solo por célula de ar), no esquema de "stable fluids" (Stam): forças, advecção
// semi-lagrangiana da velocidade, projeção (o ar não se comprime: pressão por Jacobi) e advecção
// da densidade de gás. A turbulência nasce da simulação: o gás é mais leve e sobe arrastando o ar
// (empuxo); as paredes dos poros desviam o fluxo; o confinamento de vorticidade devolve aos
// redemoinhos o que a grade grossa apaga; uma agitação mínima, proporcional ao gás, quebra a
// simetria perfeita. O gás que chega ao ar (bolha que estoura, gás solto num poro) vira densidade
// aqui, se espalha para todos os lados e se dissolve quando fica ralo.
//
// Tudo em inteiros (ponto fixo Q12: 4096 = 1 célula de ar por tique, ou densidade cheia), com
// divisões truncadas: determinístico. A água e os sólidos são paredes para o ar.

const Q = 4096;

export class Air {
  constructor(w) {
    const c = this.c = P.AIR_CELL;
    this.gw = Math.ceil(w.aw / c); this.gh = Math.ceil(w.ah / c);
    const n = this.gw * this.gh;
    // f: a parte da densidade de gás que queima (metano); o CO₂ e o ar preso entram só em d.
    for (const k of ['u', 'v', 'u0', 'v0', 'd', 'd0', 'f', 'p', 'p2', 'div', 'curl']) this[k] = new Int32Array(n);
    this.solid = new Uint8Array(n);
    this.active = false;
  }
  // Célula de ar que contém a célula (x, y) do solo, ou -1.
  cell(w, x, y) {
    const gx = Math.floor((x - w.ax) / this.c), gy = Math.floor((y - w.ay) / this.c);
    return gx < 0 || gy < 0 || gx >= this.gw || gy >= this.gh ? -1 : gy * this.gw + gx;
  }
  // Uma célula de gás (do solo) que entra no ar.
  deposit(w, x, y, burns = false) {
    const i = this.cell(w, x, y);
    if (i < 0) return;
    this.d[i] += P.AIR_PUFF;
    if (burns) this.f[i] += P.AIR_PUFF;
    this.active = true;
  }
  // Célula de ar aberta: pelo menos metade das células do solo dentro dela é ar ou gás.
  mask(w) {
    const { c, gw, gh, solid } = this, half = (c * c) >> 1;
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      let open = 0;
      for (let y = w.ay + gy * c, ye = Math.min(y + c, w.ay + w.ah); y < ye; y++) {
        let i = w.index(w.ax + gx * c, y);
        for (let x = gx * c, xe = Math.min(x + c, w.aw); x < xe; x++, i++) { const m = w.mat[i]; if (m === M.AR || m === M.GAS) open++; }
      }
      solid[gy * gw + gx] = open < half ? 1 : 0;
    }
  }
  run(w) {
    if (!this.active) return;
    const { gw, gh, u, v, d, solid } = this, n = gw * gh;
    this.mask(w);
    for (let i = 0; i < n; i++) if (solid[i]) { u[i] = v[i] = 0; }
    // Forças: empuxo do gás (v negativo = para cima) e agitação mínima onde há gás.
    for (let i = 0; i < n; i++) {
      if (solid[i] || !d[i]) continue;
      const g = Math.min(d[i], Q);
      const h = hash(w.seed, w.tick, i, 80);
      v[i] -= Math.trunc(g * P.AIR_BUOY / Q);
      u[i] += Math.trunc(((h & 255) - 128) * g * P.AIR_STIR / (128 * Q));
      v[i] += Math.trunc((((h >>> 8) & 255) - 128) * g * P.AIR_STIR / (128 * Q));
    }
    this.vorticity();
    // Advecção da velocidade por ela mesma, depois projeção.
    this.u0.set(u); this.v0.set(v);
    this.advect(this.u0, u, this.u0, this.v0, false);
    this.advect(this.v0, v, this.u0, this.v0, false);
    this.project();
    // Densidade: levada pelo ar, espalhada e dissolvida.
    this.d0.set(d);
    this.advect(this.d0, d, u, v, true);
    this.spread(d);
    // A parte que queima anda junto (mesmo ar), nunca mais que o gás que há.
    const f = this.f;
    this.d0.set(f);
    this.advect(this.d0, f, u, v, true);
    this.spread(f);
    for (let i = 0; i < n; i++) if (f[i] > d[i]) f[i] = d[i];
    let total = 0, moving = 0;
    for (let i = 0; i < n; i++) {
      u[i] -= u[i] >> P.AIR_DAMP; v[i] -= v[i] >> P.AIR_DAMP;
      total += d[i];
      if (Math.abs(u[i]) > 16 || Math.abs(v[i]) > 16) moving++;
    }
    this.active = total > 0 || moving > 0;
    if (!this.active) { u.fill(0); v.fill(0); }
  }
  // Amostra bilinear de `src` no ponto (X, Y), em Q12 de células de ar.
  sample(src, X, Y, keep, own) {
    const { gw, gh, solid } = this;
    X = Math.max(0, Math.min((gw - 1) * Q, X)); Y = Math.max(0, Math.min((gh - 1) * Q, Y));
    const x0 = X >> 12, y0 = Y >> 12, fx = X & 4095, fy = Y & 4095;
    const x1 = Math.min(x0 + 1, gw - 1), y1 = Math.min(y0 + 1, gh - 1);
    // Na parede: a densidade não se perde (usa o valor da própria célula); a velocidade é nula.
    const s = j => solid[j] ? (keep ? own : 0) : src[j];
    const top = s(y0 * gw + x0) * (Q - fx) + s(y0 * gw + x1) * fx;
    const bottom = s(y1 * gw + x0) * (Q - fx) + s(y1 * gw + x1) * fx;
    return Math.trunc((Math.trunc(top / Q) * (Q - fy) + Math.trunc(bottom / Q) * fy) / Q);
  }
  advect(src, dst, u, v, keep) {
    const { gw, gh, solid } = this;
    for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) {
      if (solid[i]) { dst[i] = keep ? src[i] : 0; continue; }
      dst[i] = this.sample(src, x * Q - u[i], y * Q - v[i], keep, src[i]);
    }
  }
  // Vizinhos de cada célula para a projeção: parede (sólido ou borda) aponta para a própria célula
  // (pressão sem fluxo); acima da cena, -1 (ar aberto, pressão nula).
  neighbors() {
    const { gw, gh, solid } = this, n = gw * gh;
    if (!this.nb) this.nb = new Int32Array(n * 4);
    const nb = this.nb;
    for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) {
      const l = x > 0 && !solid[i - 1] ? i - 1 : i, r = x < gw - 1 && !solid[i + 1] ? i + 1 : i;
      const u = y === 0 ? -1 : !solid[i - gw] ? i - gw : i, d = y < gh - 1 && !solid[i + gw] ? i + gw : i;
      nb[i * 4] = l; nb[i * 4 + 1] = r; nb[i * 4 + 2] = u; nb[i * 4 + 3] = d;
    }
  }
  project() {
    const { gw, gh, u, v, p, p2, div, solid } = this, n = gw * gh;
    this.neighbors();
    const nb = this.nb;
    for (let i = 0; i < n; i++) {
      p[i] = 0;
      if (solid[i]) { div[i] = 0; continue; }
      const l = nb[i * 4], r = nb[i * 4 + 1], up = nb[i * 4 + 2], down = nb[i * 4 + 3];
      // Velocidade na parede é nula; acima da cena o ar sai livre.
      const ul = l === i ? 0 : u[l], ur = r === i ? 0 : u[r];
      const vu = up < 0 ? v[i] : up === i ? 0 : v[up], vd = down === i ? 0 : v[down];
      div[i] = -Math.trunc((ur - ul + vd - vu) / 2);
    }
    let a = p, b = p2;
    for (let k = 0; k < P.AIR_ITER; k++) {
      for (let i = 0, q = 0; i < n; i++, q += 4) {
        if (solid[i]) { b[i] = 0; continue; }
        const up = nb[q + 2];
        b[i] = Math.trunc((div[i] + a[nb[q]] + a[nb[q + 1]] + (up < 0 ? 0 : a[up]) + a[nb[q + 3]]) / 4);
      }
      const t = a; a = b; b = t;
    }
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      if (solid[i]) continue;
      const up = nb[q + 2];
      u[i] -= Math.trunc((a[nb[q + 1]] - a[nb[q]]) / 2);
      v[i] -= Math.trunc((a[nb[q + 3]] - (up < 0 ? 0 : a[up])) / 2);
    }
  }
  // Confinamento de vorticidade: empurra o ar em volta dos redemoinhos, no sentido do giro.
  vorticity() {
    const { gw, gh, u, v, curl, solid } = this;
    const get = (a, j) => solid[j] ? 0 : a[j];
    curl.fill(0);
    for (let y = 1; y < gh - 1; y++) for (let x = 1, i = y * gw + 1; x < gw - 1; x++, i++)
      if (!solid[i]) curl[i] = Math.trunc((get(v, i + 1) - get(v, i - 1) - get(u, i + gw) + get(u, i - gw)) / 2);
    for (let y = 2; y < gh - 2; y++) for (let x = 2, i = y * gw + 2; x < gw - 2; x++, i++) {
      if (solid[i] || !curl[i]) continue;
      const nx = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]), ny = Math.abs(curl[i + gw]) - Math.abs(curl[i - gw]);
      const len = Math.floor(Math.sqrt(nx * nx + ny * ny));
      if (!len) continue;
      u[i] += Math.trunc(P.AIR_VORT * ny * curl[i] / (len * 256));
      v[i] -= Math.trunc(P.AIR_VORT * nx * curl[i] / (len * 256));
    }
  }
  // Difusão (o gás se espalha para todos os lados) e dissolução: devagar onde é denso, depressa
  // onde já ficou ralo. Na linha de cima da cena, o gás sai para a atmosfera.
  spread(d) {
    const { gw, gh, d0, solid } = this;
    d0.set(d);
    for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) {
      if (solid[i]) continue;
      let sum = 0, k = 0;
      for (const j of [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, y > 0 ? i - gw : -1, y < gh - 1 ? i + gw : -1]) {
        sum += j >= 0 && !solid[j] ? d0[j] : d0[i]; k++;
      }
      let value = d0[i] + Math.trunc((Math.trunc(sum / k) - d0[i]) * P.AIR_DIFFUSE / 256);
      value -= (value >> P.AIR_DECAY) + (value < P.AIR_THIN ? P.AIR_FADE : 0);
      if (y === 0) value >>= 1;
      d[i] = Math.max(0, value);
    }
  }
}
