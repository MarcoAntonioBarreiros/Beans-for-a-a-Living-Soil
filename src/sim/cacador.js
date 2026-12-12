import { M, LAGO_VIVO, ACARO } from './params.js';
import { hash } from './rng.js';
import { AGUA, MORTO, VIBRA_PASSO } from './colembolo.js';
import { FUN } from './fase-agua.js';
import { VERMELHO } from './sangue.js';

// O nematoide caçador da fase da água (Lote 28, aprovado pelo Marco em 11/12/2026; não é o J2 da
// raiz). Vive só na água do lago: em repouso nada em laço em volta de casa; sente o colêmbolo na água
// pela vibração (a mesma do ácaro), vai até ele e, a ARRANCA células, dá a arrancada. Não morde: gruda
// pelo dente num ponto do casco abaixo d'água (barriga e lados) e pesa (ele boia mais fundo, nada mais
// devagar e, com AFUNDA grudados, afunda) e suga a vida devagar. Não sai da água sozinho; grudado fora
// d'água, seca e cai. Os 5 estados do LEIA: nadando, arrancada, grudado, secando, estourando.
//
// O bicho é um ponto (a ponta do dente, em 1/256 de célula) com um rumo (1/1024 de volta); o corpo de
// 31 células vem atrás dele no desenho (render/cacador.js), que não volta para a simulação.
const K = LAGO_VIVO.CACADOR, KD = LAGO_VIVO.DEFESA, KS = LAGO_VIVO.SANGUE;
// SOLTO: derrubado pela perninha ou largado pela pele fora d'água, caindo (desenhado nadando no lugar).
export const NADANDO = 0, ARRANCADA = 1, GRUDADO = 2, SECANDO = 3, ESTOURANDO = 4, MORTO_C = 5, SOLTO = 6;
export const NOME_ESTADO_CACADOR = ['nadando', 'arrancada', 'grudado', 'secando', 'estourando', 'morto', 'solto'];
const VOLTA = 1024, ONE = 256;
const COS = new Int32Array(VOLTA), SEN = new Int32Array(VOLTA);
for (let a = 0; a < VOLTA; a++) { COS[a] = Math.round(Math.cos(a * 2 * Math.PI / VOLTA) * 4096); SEN[a] = Math.round(Math.sin(a * 2 * Math.PI / VOLTA) * 4096); }
// Os pontos do casco (em células, do centro do colêmbolo): a elipse PONTO_RX × PONTO_RY, da lateral
// direita pela barriga até a esquerda, espaçados de ao menos PONTO_DIST (quadras).
// MAX pontos igualmente espaçados pelo arco, de PONTO_A0 graus (acima da linha do meio, do lado direito)
// a 180 − PONTO_A0 (do lado esquerdo): os de cima só ficam debaixo d'água quando ele já boia fundo.
export const PONTOS = [];
{
  const amostra = [];
  let L = 0, ant = null;
  for (let g = K.PONTO_A0 * 10; g <= (180 - K.PONTO_A0) * 10; g++) {
    const a = g / 10 * Math.PI / 180, p = [K.PONTO_RX * Math.cos(a), K.PONTO_RY * Math.sin(a)];
    if (ant) L += Math.hypot(p[0] - ant[0], p[1] - ant[1]);
    amostra.push([L, p]); ant = p;
  }
  for (let k = 0; k < K.MAX; k++) {
    const t = L * k / (K.MAX - 1), q = amostra.find(s => s[0] >= t - 1e-9) ?? amostra[amostra.length - 1];
    const p = q[1].map(Math.round);
    if (PONTOS.every(o => Math.abs(o[0] - p[0]) + Math.abs(o[1] - p[1]) >= K.PONTO_DIST)) PONTOS.push(p);
  }
}
const angDe = (dx, dy) => ((Math.round(Math.atan2(dy, dx) * VOLTA / (2 * Math.PI)) % VOLTA) + VOLTA) % VOLTA;
const difAng = (a, b) => ((b - a + VOLTA * 1.5) % VOLTA) - VOLTA / 2;

export class Cacadores {
  // lista: [{x, y}] (células); funcao: a camada de funções da fase (o gargalo e o funil ficam fora).
  constructor(w, op = {}) {
    this.funcao = op.funcao ?? null;
    this.colembolo = null;
    this.lista = [];
    this.serial = 0;
    for (const p of op.lista ?? []) this.novo(w, p.x, p.y);
  }
  novo(w, x, y) {
    const id = this.serial++, h = hash(0x28ca, 0, id, 1);
    const c = {
      id, fx: (x << 8) + 128, fy: (y << 8) + 128, casa: [x, y], ang: h & 1023, estado: NADANDO, t: 0,
      laco: K.LACO[0] + ((h >>> 10) % (K.LACO[1] - K.LACO[0] + 1)), sentido: (h >>> 20) & 1 ? 1 : -1,
      ponto: -1, seco: 0, descansa: 0, vy: 0, fase: (h >>> 12) % 1000 / 1000 * 6.283,
      // O caminho da cabeça (da mais nova para a mais velha, em 1/256): o corpo vai por ele, na água.
      rastro: [[(x << 8) + 128, (y << 8) + 128]],
    };
    this.lista.push(c);
    // Nasce já nadando: o laço de NASCE tiques desenha o caminho por onde o corpo vem.
    for (let k = 0; k < K.NASCE; k++) { this.laco(w, c); this.marcar(c); }
    c.t = 0;
    return c;
  }
  // Água boa para o caçador nadar: água (sem ácido), fora do gargalo e do funil.
  agua(w, x, y) {
    if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) return false;
    const i = w.index(x, y);
    if (w.mat[i] !== M.AGUA || w.sol[i]) return false;
    const f = this.funcao ? this.funcao[y * w.width + x] : 0;
    return f !== FUN.GARGALO && f !== FUN.FUNIL;
  }
  aguaQualquer(w, x, y) {
    return x >= 0 && x < w.width && y >= w.top && y < w.top + w.height && w.mat[w.index(x, y)] === M.AGUA;
  }
  // Água a até 2 células (o ponto do casco encostado no fundo continua molhado).
  molhado(w, x, y) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (this.aguaQualquer(w, x + dx, y + dy)) return true;
    return false;
  }
  solido(w, x, y) {
    if (x < 0 || x >= w.width || y < w.top || y >= w.top + w.height) return true;
    const m = w.mat[w.index(x, y)];
    return m !== M.AR && m !== M.AGUA && m !== M.GAS;
  }
  // Guarda a cabeça no rastro a cada RASTRO_PASSO; até RASTRO pontos.
  marcar(c) {
    const r = c.rastro, u = r[0];
    if (Math.abs(c.fx - u[0]) + Math.abs(c.fy - u[1]) < K.RASTRO_PASSO) return;
    r.unshift([c.fx, c.fy]);
    if (r.length > K.RASTRO) r.length = K.RASTRO;
  }
  // Quantos estão grudados no colêmbolo (o peso; colembolo.js lê). Os da pele não contam.
  grudados() { let n = 0; for (const c of this.lista) if (c.estado === GRUDADO && !c.naPele) n++; return n; }
  // O centro (em células) de quem o caçador quer: o colêmbolo ou a pele da muda.
  centro(col, naPele) { return naPele ? [col.pele.x >> 8, col.pele.y >> 8] : [col.cx, col.cy]; }
  // O ponto livre (debaixo d'água) mais perto do caçador no colêmbolo ou na pele; -1 se não há.
  pontoLivre(w, col, c, naPele = false) {
    const usados = new Set(this.lista.filter(o => o !== c && o.ponto >= 0 && !!o.naPele === naPele && o.estado !== SECANDO).map(o => o.ponto));
    if (usados.size >= K.MAX) return -1;
    const [ox, oy] = this.centro(col, naPele);
    let melhor = -1, md = Infinity;
    for (let p = 0; p < PONTOS.length; p++) {
      if (usados.has(p) || !this.aguaQualquer(w, ox + PONTOS[p][0], oy + PONTOS[p][1])) continue;
      const dx = ox + PONTOS[p][0] - (c.fx >> 8), dy = oy + PONTOS[p][1] - (c.fy >> 8), d = dx * dx + dy * dy;
      if (d < md) { md = d; melhor = p; }
    }
    return melhor;
  }
  // O alcance em que o caçador sente o colêmbolo (0: não sente). Só na água; nadando conta como passo.
  alcance(w, col) {
    if (!col || col.modo === MORTO || !col.aguaNoCasco(w, col.cx, col.cy)) return 0;
    const v = col.vibra || (col.modo === AGUA && (col.nado || col.entrada.mx) ? VIBRA_PASSO : 0);
    return v ? ACARO.VIBRA[v] ?? 0 : K.SENTE_PARADO;
  }

  run(w) {
    const col = this.colembolo;
    const alc = this.alcance(w, col);
    // A muda nova: os grudados vão com a pele.
    if (col?.pele && col.pele.serial !== this.peleVista) {
      this.peleVista = col.pele.serial;
      for (const c of this.lista) if (c.estado === GRUDADO) c.naPele = true;
    }
    // A perninha derrubou um (o último que grudou cai primeiro).
    while (col?.derrubar > 0) {
      col.derrubar--;
      let q = null;
      for (const c of this.lista) if (c.estado === GRUDADO && !c.naPele && (!q || c.serialGruda > q.serialGruda)) q = c;
      if (q) this.largar(w, q, col.face || 1);
    }
    for (const c of this.lista) {
      c.t++;
      if (c.estado === MORTO_C) continue;
      if (c.estado === ESTOURANDO) {
        // Parte 3: o sangue sai no primeiro tique do estouro, do meio do corpo, para longe da explosão.
        if (c.sangra) {
          const m = c.rastro?.[Math.min(10, c.rastro.length - 1)] ?? [c.fx, c.fy];
          this.sangue?.estouro(w, m[0] >> 8, m[1] >> 8, KS.GOTAS_CACADOR, VERMELHO, c.sangra[0], c.sangra[1]);
          c.sangra = null;
        }
        if (c.t > K.SECANDO) c.estado = MORTO_C;
        continue;
      }
      if (c.estado === SECANDO) { this.cair(w, c); if (c.t > K.SECANDO) c.estado = MORTO_C; continue; }
      if (c.estado === SOLTO) { this.caindo(w, c); continue; }
      if (c.estado === GRUDADO) { this.grudado(w, c, col); continue; }
      if (c.descansa > 0) c.descansa--;
      // Caça: a pele da muda perto (PELE_ATRAI) ganha do colêmbolo; o colêmbolo, na água, dentro do
      // alcance, com ponto livre.
      let alvo = null;
      c.naPele = false;
      if (col?.pele && !c.descansa) {
        const [px, py] = this.centro(col, true), dx = px - (c.fx >> 8), dy = py - (c.fy >> 8);
        if (dx * dx + dy * dy <= KD.PELE_ATRAI * KD.PELE_ATRAI) {
          const p = this.pontoLivre(w, col, c, true);
          if (p >= 0) { c.ponto = p; c.naPele = true; alvo = [px + PONTOS[p][0], py + PONTOS[p][1]]; }
        }
      }
      if (!alvo && alc && !c.descansa) {
        const dx = col.cx - (c.fx >> 8), dy = col.cy - (c.fy >> 8);
        if (dx * dx + dy * dy <= alc * alc) {
          const p = this.pontoLivre(w, col, c);
          if (p >= 0) { c.ponto = p; alvo = [col.cx + PONTOS[p][0], col.cy + PONTOS[p][1]]; }
        }
      }
      if (c.estado === ARRANCADA && !alvo) { c.estado = NADANDO; c.t = 0; c.descansa = K.DESCANSA; c.ponto = -1; }
      if (!alvo) { c.ponto = -1; c.melhor = undefined; this.laco(w, c); this.marcar(c); continue; }
      this.cacar(w, c, alvo);
      this.marcar(c);
    }
    this.lista = this.lista.filter(c => c.estado !== MORTO_C || c.t < 2);
    if (col) col.peso = this.grudados();
  }
  // Um passo de v (1/256) no rumo a; desvia da parede (e do que não é água boa) pelas sondas.
  nadar(w, c, a, v, sonda = 4) {
    for (const d of [0, 48, -48, 96, -96, 160, -160, 256, -256, 384, -384, 512]) {
      const b = (a + d + VOLTA) & 1023;
      const nx = c.fx + ((COS[b] * v) >> 12), ny = c.fy + ((SEN[b] * v) >> 12);
      const sx = (nx >> 8) + ((COS[b] * sonda) >> 12), sy = (ny >> 8) + ((SEN[b] * sonda) >> 12);
      if (!this.agua(w, nx >> 8, ny >> 8) || !this.agua(w, sx, sy)) continue;
      c.fx = nx; c.fy = ny; c.ang = b;
      return d === 0;
    }
    return false;
  }
  // Repouso: o laço em volta de casa (gira sempre para o mesmo lado; longe de casa, volta).
  laco(w, c) {
    if (c.estado !== NADANDO) { c.estado = NADANDO; c.t = 0; }
    const giro = Math.max(1, Math.round(K.NADA_V * VOLTA / (2 * Math.PI * c.laco * ONE)));
    let a = (c.ang + c.sentido * giro + VOLTA) & 1023;
    const dx = c.casa[0] - (c.fx >> 8), dy = c.casa[1] - (c.fy >> 8);
    if (dx * dx + dy * dy > K.LONGE * K.LONGE) {
      const d = difAng(a, angDe(dx, dy));
      a = (a + Math.max(-K.GIRO_CACA, Math.min(K.GIRO_CACA, d)) + VOLTA) & 1023;
    }
    // Fora d'água boa (a água baixou, o gargalo): fica parado (a Parte 5 cuida do seco).
    if (!this.agua(w, c.fx >> 8, c.fy >> 8)) return;
    if (!this.nadar(w, c, a, K.NADA_V)) c.sentido = -c.sentido;
  }
  cacar(w, c, alvo) {
    const x = c.fx / ONE, y = c.fy / ONE, dx = alvo[0] + .5 - x, dy = alvo[1] + .5 - y, d = Math.hypot(dx, dy);
    if (c.estado === NADANDO && d < K.ARRANCA) { c.estado = ARRANCADA; c.t = 0; }
    if (c.estado === ARRANCADA && c.t > K.ARRANCADA_T) { c.estado = NADANDO; c.t = 0; c.descansa = K.DESCANSA; c.ponto = -1; return; }
    const v = c.estado === ARRANCADA ? K.ARRANCADA_V : K.CACA_V;
    // Chegou: gruda pelo dente.
    if (d * ONE <= v + 96) { c.fx = (alvo[0] << 8) + 128; c.fy = (alvo[1] << 8) + 128; c.estado = GRUDADO; c.t = 0; c.seco = 0; c.serialGruda = ++this.serial; return; }
    // Sem chegar mais perto por PRESO tiques (uma parede no caminho): desiste e descansa.
    if (c.melhor === undefined || d < c.melhor - .5) { c.melhor = d; c.preso = 0; }
    else if (++c.preso > K.PRESO) { c.estado = NADANDO; c.t = 0; c.descansa = K.DESCANSA; c.ponto = -1; c.melhor = undefined; return; }
    const quer = angDe(dx, dy);
    if (c.estado === ARRANCADA) c.ang = quer;
    else c.ang = (c.ang + Math.max(-K.GIRO_CACA, Math.min(K.GIRO_CACA, difAng(c.ang, quer))) + VOLTA) & 1023;
    // Na arrancada vai reto: a sonda curta (o colêmbolo está logo ali).
    if (!this.agua(w, c.fx >> 8, c.fy >> 8)) return;
    this.nadar(w, c, c.ang, v, c.estado === ARRANCADA ? 1 : 3);
  }
  // Grudado: anda com o colêmbolo; fora d'água seca e cai em SECA tiques.
  grudado(w, c, col) {
    // A pele acabou (ou o colêmbolo morreu): solta.
    if (!col || c.ponto < 0 || (c.naPele ? !col.pele : col.modo === MORTO)) { this.largar(w, c, 0); return; }
    const [px, py] = PONTOS[c.ponto], [ox, oy] = this.centro(col, c.naPele);
    c.fx = ((ox + px) << 8) + 128; c.fy = ((oy + py) << 8) + 128;
    c.ang = (768 + (Math.abs(px) >= 8 ? -Math.sign(px) * 65 : 0) + VOLTA) & 1023;
    if (this.molhado(w, ox + px, oy + py)) c.seco = 0;
    else if (++c.seco >= K.SECA) { c.estado = SECANDO; c.t = 0; c.ponto = -1; c.vy = 0; c.naPele = false; return; }
    if (!c.naPele) col.sugar?.(w, K.SUGA);
  }
  // Solta (vivo): na água volta a nadar, sem caçar por DESCANSA tiques; fora d'água cai.
  largar(w, c, lado) {
    c.ponto = -1; c.naPele = false; c.seco = 0; c.t = 0; c.descansa = K.DESCANSA; c.vy = 0;
    if (lado) c.fx += lado * 3 * ONE;
    if (this.agua(w, c.fx >> 8, c.fy >> 8)) { c.estado = NADANDO; c.rastro = [[c.fx, c.fy]]; }
    else c.estado = SOLTO;
  }
  // Solto fora d'água: cai; caiu na água, nada; no seco, seca (a Parte 5 dá o arrasto até a água).
  caindo(w, c) {
    if (this.agua(w, c.fx >> 8, c.fy >> 8)) { c.estado = NADANDO; c.t = 0; c.rastro = [[c.fx, c.fy]]; return; }
    const vy0 = c.vy;
    this.cair(w, c);
    if (!c.vy && vy0 >= 0 && c.t > 2) { c.estado = SECANDO; c.t = 0; }
  }
  // Defesa: o tiro de ar estoura os caçadores livres no raio da explosão (os grudados ficam).
  explosao(x, y, e, r) {
    for (const c of this.lista) {
      if (c.estado === GRUDADO || c.estado === MORTO_C || c.estado === ESTOURANDO) continue;
      const dx = (c.fx >> 8) - x, dy = (c.fy >> 8) - y;
      if (dx * dx + dy * dy <= r * r) this.estourar(c, x, y);
    }
  }
  // Espoleta de contato: algum caçador vivo (a cabeça ou o caminho do corpo) a até ESPOLETA de (x, y)?
  encosta(x, y) {
    const R2 = KD.ESPOLETA * KD.ESPOLETA;
    for (const c of this.lista) {
      if (c.estado === MORTO_C || c.estado === ESTOURANDO) continue;
      const pts = c.estado === NADANDO || c.estado === ARRANCADA ? [[c.fx, c.fy], ...c.rastro.slice(0, 20)] : [[c.fx, c.fy]];
      for (const [px, py] of pts) { const dx = (px >> 8) - x, dy = (py >> 8) - y; if (dx * dx + dy * dy <= R2) return true; }
    }
    return false;
  }
  // Seco, cai (gravidade) até o chão.
  cair(w, c) {
    c.vy = Math.min(c.vy + K.G, 1024);
    let y = c.fy, x = c.fx >> 8;
    const alvo = c.fy + c.vy;
    while (y < alvo) { const ny = Math.min(alvo, y + 128); if (this.solido(w, x, (ny >> 8) + 1)) { c.vy = 0; break; } y = ny; }
    c.fy = y;
  }
  // Estoura (o tiro de ar mata no raio); (ox, oy): o centro da explosão, para onde o sangue não vai.
  estourar(c, ox = null, oy = null) {
    if (c.estado === MORTO_C || c.estado === ESTOURANDO) return;
    c.estado = ESTOURANDO; c.t = 0; c.ponto = -1; c.sangra = [ox, oy];
  }
}
