import { M } from '../sim/params.js';
import { rasterizar, gira, SEG, PECAS } from '../sim/plantas.js';

// Lote 24, Parte 2 — a dobra das plantas (a física aprovada na página de teste, plantas-verlet.js).
// Só desenho: a grade guarda a planta em repouso; a planta tocada pelo colêmbolo é desenhada ao longo
// da corrente dobrada, só com as células que ainda existem (o que foi comido ou queimado não volta).
// Nada daqui escreve na simulação: o hash não muda com a dobra.
//
// Cada haste é uma corrente de nós a cada SEG células, presa na raiz (o primeiro nó da haste-raiz); as
// ramificações saem de um nó da haste-mãe. A forma de repouso fica como o ângulo entre segmentos
// (rigidez de dobra) mais uma volta fraca à posição. O corpo, as patinhas e as antenas do colêmbolo
// empurram os nós; o nó da ponta tem o raio de contato do tamanho da peça. A planta parada dorme.
// Rasteira não dobra.

const RIG = {
  liquen: { k: .30, rest: .012 }, conidios: { k: .22, rest: .015 }, esporangios: { k: .25, rest: .02 },
  musgo: { k: .32, rest: .025 }, plantula: { k: .20, rest: .015 }, chapeu: { k: .24, rest: .02 }, alga: { k: .05, rest: .004 },
  trichoderma: { k: .26, rest: .02 }, moita_trichoderma: { k: .26, rest: .02 }, // Lote 25
  arv_sinemio: { k: .40, rest: .015 }, arv_stemonitis: { k: .30, rest: .015 }, arv_phycomyces: { k: .20, rest: .012 }, // Lote 29
};
const AMORTECE = 0.12, PERTO = 70, ITERA = 6;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// O substrato da vista (a planta dobrada não entra no chão).
function solidoDe(w) {
  return (x, y) => {
    x = Math.floor(x); y = Math.floor(y);
    if (!w.inside(x, y)) return true;
    const m = w.mat[w.index(x, y)];
    return m !== M.AR && m !== M.VIDA && m !== M.AGUA && m !== M.GAS && m !== M.MUCILAGEM;
  };
}
const no = (x, y) => ({ x, y, px: x, py: y, rx: x, ry: y, r: 1, pin: false });

function montar(p) {
  const { P, x, y, giro } = p, T = (a, b) => { const [u, v] = gira(a, b, giro); return [x + u, y + v]; };
  const [nx, ny] = gira(0, 1, giro), chains = [];
  P.hastes.forEach((h, k) => {
    let nodes;
    if (h.pai < 0) nodes = h.nos.map(q => no(...T(q.x, q.y)));
    else { const pn = chains[h.pai].nodes[h.pi]; nodes = [pn, ...h.nos.slice(1).map(q => no(...T(q.x, q.y)))]; }
    // O "antes" do primeiro segmento: a raiz um passo para dentro do apoio.
    const pre = h.pai < 0 ? { rx: nodes[0].rx + nx, ry: nodes[0].ry + ny } : chains[h.pai].nodes[Math.max(0, h.pi - 1)];
    const turn = [];
    for (let i = 1; i < nodes.length; i++) {
      const a = i === 1 ? pre : nodes[i - 2], b = nodes[i - 1], c = nodes[i];
      const a1 = Math.atan2(b.ry - a.ry, b.rx - a.rx), a2 = Math.atan2(c.ry - b.ry, c.rx - b.rx);
      let d = a2 - a1; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      turn[i] = a === b ? 0 : d;
    }
    if (h.pai < 0) nodes[0].pin = true;
    // Comprimento de repouso de cada segmento (Lote 25: o último do eixo do Trichoderma pode ser < SEG).
    const segs = [];
    for (let i = 1; i < nodes.length; i++) segs[i] = Math.hypot(nodes[i].rx - nodes[i - 1].rx, nodes[i].ry - nodes[i - 1].ry) || SEG;
    chains.push({ nodes, pre, turn, segs, depth: h.pai < 0 ? 0 : chains[h.pai].depth + 1 });
  });
  for (const c of P.carimbos) if (c.i < 0) {
    const pc = PECAS[c.peca], n = chains[c.h].nodes.at(-1);
    n.r = Math.max(n.r, Math.max(pc.w, pc.h) / 2);
  }
  // As células de repouso de cada chave (segmento de haste ou pixel de peça), como estão na grade.
  const repouso = new Map();
  rasterizar(P, (cx, cy, cor, c, h, s) => {
    const k = c ? 'c' + h + ':' + s : 'h' + h + ':' + s;
    let l = repouso.get(k); if (!l) repouso.set(k, l = []);
    l.push(cx, cy);
  }, x, y, giro);
  const all = [...new Set(chains.flatMap(c => c.nodes))];
  return { p, chains, all, repouso, awake: false, quiet: 0, hit: 0, nx, ny, ...(RIG[p.tipo] ?? RIG.musgo) };
}

export class Dobra {
  // plantas: recife.plantas da fase gerada (só as com haste dobram).
  constructor(plantas) {
    this.lista = (plantas ?? []).filter(p => !p.rasteira && p.P).map(montar);
    this.ligada = true;
    this.contatos = 0; this.ativas = 0; this.ms = 0;
  }
  // As formas que a dose pôs durante a partida (cargas.plantas): entram as novas com haste, saem as
  // refeitas. `versao`: a de cargas, para só refazer quando a lista muda.
  sincronizar(cargas) {
    if (!cargas || cargas.versao === this.versaoCargas) return;
    this.versaoCargas = cargas.versao;
    const vivas = new Set(cargas.plantas.filter(p => p.viva && !p.rasteira && p.P));
    this.lista = this.lista.filter(r => !r.p.carga || vivas.has(r.p));
    const ja = new Set(this.lista.map(r => r.p));
    for (const p of vivas) if (!ja.has(p)) this.lista.push(montar(p));
  }
  // Um passo da física, com os colisores do colêmbolo ({x, y, r}, em células do mundo).
  passo(w, col) {
    const t0 = performance.now();
    this.contatos = 0; this.ativas = 0;
    if (!this.ligada) { this.ms = 0; return; }
    const solido = solidoDe(w), cx = col?.x, cy = col?.y;
    for (const r of this.lista) {
      r.hit = Math.max(0, r.hit - 1);
      const near = col && Math.abs(cx - r.p.x) < PERTO && Math.abs(cy - r.p.y) < PERTO;
      if (!near && !r.awake) continue;
      let hit = false;
      if (near) for (const n of r.all) {
        if (n.pin) continue;
        for (const c of col.pontos) {
          const dx = n.x - c.x, dy = n.y - c.y, d = Math.hypot(dx, dy), R = c.r + n.r;
          if (d >= R) continue;
          hit = true;
          // Empurra para o lado em que o nó está (ao longo do apoio) e um pouco pela normal.
          const tx = -r.ny, ty = r.nx, lado = dx * tx + dy * ty, s = Math.abs(lado) > .15 ? Math.sign(lado) : (col.face || 1), over = R - d;
          const nn = clamp((dx * r.nx + dy * r.ny) / (d || 1) * over * .3, -1, 1);
          n.x += tx * s * over * .5 + r.nx * nn; n.y += ty * s * over * .5 + r.ny * nn;
        }
      }
      if (hit) { r.awake = true; r.quiet = 0; r.hit = 12; this.contatos++; }
      if (!r.awake) continue;
      this.ativas++;
      let m = 0;
      for (const n of r.all) {
        if (n.pin) continue;
        const vx = (n.x - n.px) * (1 - AMORTECE), vy = (n.y - n.py) * (1 - AMORTECE);
        n.px = n.x; n.py = n.y; n.x += vx + (n.rx - n.x) * r.rest; n.y += vy + (n.ry - n.y) * r.rest;
        m = Math.max(m, Math.abs(vx) + Math.abs(vy), Math.abs(n.x - n.rx) + Math.abs(n.y - n.ry));
      }
      for (let it = 0; it < ITERA; it++) {
        for (const ch of r.chains) {
          const ns = ch.nodes;
          for (let i = 1; i < ns.length; i++) {
            const a = ns[i - 1], b = ns[i], wa = a.pin ? 0 : (i === 1 ? .15 : .5);
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001, k = (d - ch.segs[i]) / d;
            a.x += dx * k * wa; a.y += dy * k * wa; b.x -= dx * k * (1 - wa); b.y -= dy * k * (1 - wa);
          }
          for (let i = 1; i < ns.length; i++) {
            const a = i === 1 ? ch.pre : ns[i - 2], b = ns[i - 1], c = ns[i];
            const ax = a.x === undefined ? a.rx : a.x, ay = a.y === undefined ? a.ry : a.y;
            const ang = Math.atan2(b.y - ay, b.x - ax) + ch.turn[i];
            const t = i / ns.length, wgt = r.k * (1.15 - .5 * t) / (1 + .4 * ch.depth);
            c.x = mix(c.x, b.x + Math.cos(ang) * ch.segs[i], wgt); c.y = mix(c.y, b.y + Math.sin(ang) * ch.segs[i], wgt);
          }
        }
        // Não entra no chão: volta na direção do repouso (Lote 29; antes voltava sempre pela normal, e o nó
        // empurrado para dentro do teto subia rocha acima e a planta esticava).
        for (const n of r.all) if (!n.pin && !solido(n.rx, n.ry)) for (let k = 0; k < 6 && solido(n.x, n.y); k++) {
          const dx = n.rx - n.x, dy = n.ry - n.y, d = Math.hypot(dx, dy);
          if (d < .5) { n.x = n.rx; n.y = n.ry; break; }
          n.x += dx / d; n.y += dy / d;
        }
      }
      if (!hit && m < .08) {
        if (++r.quiet > 25) { r.awake = false; for (const n of r.all) { n.x = n.px = n.rx; n.y = n.py = n.ry; } }
      } else r.quiet = 0;
    }
    this.ms = performance.now() - t0;
  }
  // Desenha na vista as plantas acordadas: apaga as células de repouso que ainda existem e pinta a
  // forma dobrada, cada pixel com a cor atual da célula de repouso dele (a seca e o ácido ficam).
  // Devolve as plantas desenhadas dobradas (a luz usa).
  pintar(view, w) {
    const out = [];
    if (!this.ligada || !view.tints) return out;
    const data = view.pixels, tints = view.tints, extra = view.extra, VW = view.width, VH = view.height, ox = view.x, oy = view.y;
    const solido = solidoDe(w);
    const viva = (x, y, sol) => { if (!w.inside(x, y)) return -1; const i = w.index(x, y); return w.mat[i] === M.VIDA && w.sol[i] === sol ? i : -1; };
    for (const r of this.lista) {
      if (!r.awake) continue;
      const { p } = r;
      if (p.x < ox - 60 || p.x > ox + VW + 60 || p.y < oy - 60 || p.y > oy + VH + 60) continue;
      // Cor de cada chave: a da primeira célula de repouso viva (sem nenhuma viva, a chave sumiu).
      const cor = new Map();
      for (const [k, l] of r.repouso) {
        let vivas = 0, c = -1;
        for (let q = 0; q < l.length; q += 2) { const i = viva(l[q], l[q + 1], p.sol); if (i >= 0) { vivas++; if (c < 0) c = i; } }
        // O segmento de haste fica se metade das células dele ainda existe; o pixel de peça, se existe.
        if (c >= 0 && 2 * vivas >= l.length / 2) cor.set(k, c);
        for (let q = 0; q < l.length; q += 2) {
          const x = l[q] - ox, y = l[q + 1] - oy;
          if (x < 0 || y < 0 || x >= VW || y >= VH || viva(l[q], l[q + 1], p.sol) < 0) continue;
          const o = (y * VW + x) * 4;
          data[o] = M.AR; data[o + 1] = data[o + 2] = data[o + 3] = 0;
          tints[o] = tints[o + 1] = tints[o + 2] = tints[o + 3] = 0;
          if (extra) extra[o] = extra[o + 1] = extra[o + 2] = extra[o + 3] = 0;
        }
      }
      const vivos = r.chains.map(c => c.nodes.map(n => [n.x, n.y])), pix = [];
      rasterizar(p.P, (X, Y, _cor, c, h, s) => {
        const i = cor.get(c ? 'c' + h + ':' + s : 'h' + h + ':' + s);
        if (i === undefined || solido(X, Y)) return;
        const x = X - ox, y = Y - oy;
        if (x < 0 || y < 0 || x >= VW || y >= VH) return;
        const o = (y * VW + x) * 4;
        data[o] = M.VIDA; data[o + 1] = data[o + 2] = data[o + 3] = 0;
        tints[o] = w.cr[i]; tints[o + 1] = w.cg[i]; tints[o + 2] = w.cb[i]; tints[o + 3] = 255;
        pix.push(X, Y, i);
      }, 0, 0, p.giro, vivos);
      out.push({ p, pix });
    }
    return out;
  }
}

