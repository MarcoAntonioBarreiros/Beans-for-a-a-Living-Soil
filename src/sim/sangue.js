import { M, P, LAGO_VIVO } from './params.js';
import { hash } from './rng.js';

// Sangue (Lago vivo, Parte 3; aprovado pelo Marco em 11/12/2026; referência: os prints do Noita). Não
// é o ácido nem vem dele: é um líquido ralo só desenhado, que não ocupa célula (o mundo não muda; o
// livro-caixa da água não sabe dele) e que anda por regras de fluido na grade:
//
// - Estouro: GOTAS gotas saem do bicho (para longe da explosão, quando há uma) e voam com gravidade.
// - Gota que bate no sólido: borrão irregular de BORRAO células na face batida, esticado na direção
//   da gota, e PINGOS pingos pequenos em volta; o que sobra da gota vira líquido na célula de ar.
// - Líquido apoiado (chão ou líquido cheio embaixo): desce pela rampa (diagonal) deixando a pedra
//   marcada; se tem mais que FILME, espalha para o lado nivelando (pele no chão); acima de CHEIO
//   transborda para cima (a poça junta nas baixadas, até POCA células de fundo). Marca o sólido de
//   baixo, até FUNDO células para dentro, mais fraco quanto mais fundo.
// - Líquido sem apoio: encostado numa parede que continua para baixo, escorre por ela em fio (a
//   parede fica marcada); preso num teto ou na quina, pinga uma gota fina por vez; solto no ar, cai.
// - Na água: vira nuvem, que anda com a corrente e se dilui em NUVEM tiques.
// - Some sozinho: o líquido em VIDA tiques, a marca em MARCA tiques.
//
// Tudo por hash(semente, tique, ...): determinístico, sem tocar no gerador da fase.
const K = LAGO_VIVO.SANGUE, ONE = 256;
export const VERMELHO = 1, AMBAR = 2;
const aberto = m => m === M.AR || m === M.GAS;

export class Sangue {
  constructor(w) {
    this.gotas = [];
    this.nuvens = [];
    // Líquido: célula → {a (quantidade), k (cor), b (tique em que nasceu), v (tique em que andou)}.
    this.liq = new Map();
    // Marca no sólido: célula → {v (força 0–255), t (tique), k}.
    this.marcas = new Map();
    // Escorridos: o sangue descendo pela face do sólido (o sólido, na vista de lado, é a parede vista de
    // frente): {x, y (ponta, em 1/256), dx (desvio por célula, 1/256), falta (células), v, k, ok (tique
    // em que anda de novo)}.
    this.escorridos = [];
    this.serial = 0;
    this.contas = { estouros: 0, gotas: 0, borroes: 0 };
  }
  // O bicho estourou em (x, y) (células). (ox, oy): o centro da explosão (as gotas voam para longe
  // dele) ou null (para todo lado, mais para cima).
  estouro(w, x, y, n, k, ox = null, oy = null) {
    this.contas.estouros++;
    const s = ++this.serial;
    const base = ox === null || (ox === x && oy === y) ? null : Math.atan2(y - oy, x - ox);
    for (let g = 0; g < n; g++) {
      const h = hash(w.seed, w.tick, s * 4096 + g, 171);
      const leque = base === null ? -Math.PI / 2 + ((h & 1023) / 1023 - 0.5) * 2 * K.LEQUE_SOLTO : base + ((h & 1023) / 1023 - 0.5) * 2 * K.LEQUE;
      const v = K.GOTA_V[0] + ((h >>> 10) & 1023) * (K.GOTA_V[1] - K.GOTA_V[0]) / 1023;
      const q = K.GOTA_Q[0] + ((h >>> 20) & 15) % (K.GOTA_Q[1] - K.GOTA_Q[0] + 1);
      const ex = ((h >>> 24) & 7) - 3, ey = ((h >>> 27) & 7) - 3;
      this.gota(w, (x + ex) * ONE + 128, (y + ey) * ONE + 128, Math.round(Math.cos(leque) * v), Math.round(Math.sin(leque) * v), q, k);
    }
  }
  gota(w, x, y, vx, vy, q, k) {
    const cx = x >> 8, cy = y >> 8;
    if (w.inside(cx, cy) && w.mat[w.index(cx, cy)] === M.AGUA) { this.nuvem(x, y, vx, vy, q, k); return; }
    this.gotas.push({ x, y, vx, vy, q, k, id: ++this.serial });
    this.contas.gotas++;
  }
  nuvem(x, y, vx, vy, q, k) { this.nuvens.push({ x, y, vx: vx >> 1, vy: vy >> 1, q: Math.min(255, q * K.NUVEM_Q), k, t: 0, id: ++this.serial }); }
  run(w) {
    this.voar(w);
    this.escorrer(w);
    this.descer(w);
    this.diluir(w);
    if ((w.tick & 63) === 0) for (const [i, m] of this.marcas) if (w.tick - m.t > K.MARCA || aberto(w.mat[i]) || w.mat[i] === M.AGUA) this.marcas.delete(i);
  }
  // Gotas no ar: gravidade, passo de no máximo meia célula; bate e borra.
  voar(w) {
    const vivas = [];
    for (const d of this.gotas) {
      d.px = d.x; d.py = d.y;
      d.vy = Math.min(d.vy + K.G, K.V_MAX);
      const passos = Math.max(1, Math.ceil(Math.max(Math.abs(d.vx), Math.abs(d.vy)) / 128));
      let fica = true;
      for (let s = 0; s < passos && fica; s++) {
        const nx = d.x + Math.trunc(d.vx / passos), ny = d.y + Math.trunc(d.vy / passos);
        const cx = nx >> 8, cy = ny >> 8;
        if (!w.inside(cx, cy)) { fica = false; break; }
        const m = w.mat[w.index(cx, cy)];
        if (m === M.AGUA) { this.nuvem(nx, ny, d.vx, d.vy, d.q, d.k); fica = false; break; }
        if (!aberto(m)) { this.bater(w, d, cx, cy); fica = false; break; }
        d.x = nx; d.y = ny;
      }
      if (fica) vivas.push(d);
    }
    this.gotas = vivas;
  }
  // A gota bateu no sólido (sx, sy) vindo de (d.x, d.y): borrão esticado na direção dela, pingos em
  // volta, o resto vira líquido na célula de ar.
  bater(w, d, sx, sy) {
    const px = d.x >> 8, py = d.y >> 8;
    const nx = Math.sign(sx - px), ny = Math.sign(sy - py);
    // Direção ao longo da face: a componente da velocidade que não entra na pedra.
    let tx = 0, ty = 0;
    if (ny !== 0 && nx === 0) tx = Math.sign(d.vx) || 1;
    else if (nx !== 0 && ny === 0) ty = Math.sign(d.vy) || 1;
    else { tx = Math.sign(d.vx) || 1; }
    const h = hash(w.seed, w.tick, d.id, 172);
    const vel = Math.hypot(d.vx, d.vy);
    const L = Math.min(K.BORRAO[1], K.BORRAO[0] + (h % (K.BORRAO[1] - K.BORRAO[0] + 1)) + (vel > K.GOTA_V[1] ? 1 : 0));
    this.contas.borroes++;
    let x = px, y = py;
    for (let s = 0; s < L; s++) {
      // Célula da face: a vizinha sólida na direção da normal (ou a própria, se a gota escorregou).
      const fx = x + nx, fy = y + ny;
      const forca = 255 - s * K.BORRAO_CAI - ((hash(w.seed, d.id, s, 173) & 63));
      if (s < K.BATIDA && this.solido(w, fx, fy)) this.pontilhar(w, w.index(fx, fy), forca, d.k, d.id * 31 + s);
      const ax = x + tx, ay = y + ty;
      if (!w.inside(ax, ay) || !aberto(w.mat[w.index(ax, ay)])) break;
      x = ax; y = ay;
    }
    // Escorrido: da batida no chão ou na parede (não no teto), ESC_P das gotas começam um filete que
    // desce pela face; o desvio inicial vem da direção da gota (na neve do print, os riscos se abrem em
    // leque e depois caem).
    if (ny >= 0 && ((h >>> 24) & 255) < K.ESC_P * 256) {
      const len = K.ESC_LEN[0] + (((h >>> 4) % (K.ESC_LEN[1] - K.ESC_LEN[0] + 1)) * Math.min(1, d.q / K.GOTA_Q[1]) | 0);
      this.escorrido(w, sx, sy, Math.max(-160, Math.min(160, Math.trunc(d.vx * K.ESC_DESVIO / Math.max(64, Math.abs(d.vy) + 64)))), len, d.k);
    }
    // Pingos: gotinhas que saltam para trás e para os lados.
    const np = K.PINGOS[0] + (h >>> 8) % (K.PINGOS[1] - K.PINGOS[0] + 1);
    for (let k = 0; k < np && d.q > 1; k++) {
      const hk = hash(w.seed, d.id, k, 175);
      const vx = -nx * (40 + (hk & 63)) + ((hk >>> 6) & 127) - 64 + tx * 40;
      const vy = -ny * (40 + ((hk >>> 13) & 63)) - 30 - ((hk >>> 19) & 63);
      this.gotas.push({ x: px * ONE + 128, y: py * ONE + 128, vx, vy, q: 1, k: d.k, id: ++this.serial });
      d.q--;
    }
    if (w.inside(px, py) && aberto(w.mat[w.index(px, py)])) this.por(w, w.index(px, py), d.q, d.k, w.tick);
  }
  // Marca de força desigual por célula (como no Noita: pixels soltos, uns vermelho cheio, outros
  // rosados, com falhas), nunca uma faixa lisa.
  pontilhar(w, i, v, k, sem) {
    const h = hash(w.seed, i, sem, 179);
    if ((h & 1023) < K.FALHA * 1024) return;
    // Dois tons, não um degradê: o pixel cheio (vermelho) ou o claro (rosado), com uma variação pequena.
    const cheio = ((h >>> 10) & 1023) < K.CHEIO_P * 1024;
    const var_ = 0.85 + 0.15 * ((h >>> 20) & 255) / 255;
    this.marcar(w, i, Math.round(v * (cheio ? 1 : K.PONTO_MIN) * var_), k);
  }
  escorrido(w, x, y, dx, len, k) {
    if (len <= 0 || !this.solido(w, x, y)) return;
    // Espaçados: nenhum outro filete a menos de ESC_VAO colunas, nem começando aqui perto.
    for (const e of this.escorridos) if (Math.abs((e.x >> 8) - x) < K.ESC_VAO && Math.abs(e.y - y) < len) return;
    for (let d = -K.ESC_VAO + 1; d < K.ESC_VAO; d++) for (let yy = y; yy < y + 3; yy++) {
      if (!w.inside(x + d, yy)) continue;
      if (this.marcas.get(w.index(x + d, yy))?.f) return;
    }
    // Mais sangue, mais comprido e mais grosso no alto.
    const w0 = Math.min(K.ESC_LARG, 1 + (len >= K.ESC_LEN[1] * 0.5 ? 1 : 0) + (len >= K.ESC_LEN[1] * 0.85 ? 1 : 0));
    const id = ++this.serial;
    this.escorridos.push({ x: x * ONE + 128, y, dx, falta: len, n: 0, len, w0, lado: (hash(w.seed, id, 0, 182) & 1) ? 1 : -1, k, ok: w.tick, id });
  }
  // Os escorridos crescem para baixo, uma célula a cada ESC_PASSO tiques (devagar, como tinta), pela
  // face do sólido; o desvio cai pela metade a cada célula (a gravidade ganha); acaba no comprimento,
  // no vão ou na água. A ponta é mais clara (o filete afina).
  descer(w) {
    const vivos = [], porId = new Map();
    for (const e of this.escorridos) porId.set(e.id, e);
    for (const e of this.escorridos) {
      if (e.fim) continue;
      if (w.tick < e.ok) { vivos.push(e); continue; }
      const cx = e.x >> 8;
      if (!this.solido(w, cx, e.y)) continue;
      // Cruzou o filete de outro (ainda descendo): daqui seguem juntos; o outro ganha o resto deste
      // e engrossa uma célula.
      const ja = this.marcas.get(w.index(cx, e.y));
      const outro = ja?.f && ja.r !== e.id ? porId.get(ja.r) : null;
      if (outro && !outro.fim && e.n > 1) {
        outro.falta += e.falta >> 1; outro.len += e.falta >> 1; outro.w0 = Math.min(K.ESC_LARG, outro.w0 + 1);
        e.fim = true; continue;
      }
      // Largura: w0 no alto, afinando até 1 na ponta.
      const larg = Math.max(1, Math.round(e.w0 * (1 - e.n / e.len)));
      const ponta = e.falta <= 2;
      for (let q = 0; q < larg; q++) {
        const xx = cx + q - (larg >> 1);
        if (!this.solido(w, xx, e.y)) continue;
        const i = w.index(xx, e.y);
        const v = e.n === 0 ? 255 : Math.round(K.ESC_COR * (ponta ? 0.55 : 1) * (q === 0 || q === larg - 1 ? 0.9 : 1));
        this.marcar(w, i, v, e.k);
        const m = this.marcas.get(i);
        if (m) { m.f = true; m.r = e.id; }
      }
      e.n++; e.falta--;
      if (e.falta <= 0) continue;
      // Desce serpenteando: às vezes passa uma coluna para o lado, quase sempre para o mesmo lado
      // de antes (como a raiz crescendo); só onde ainda é sólido.
      const h = hash(w.seed, e.id, e.n, 181);
      e.x += e.dx; e.dx = e.dx >> 1; e.y++;
      if (((h >>> 8) & 255) < K.ESC_SERPENTE * 256) {
        if (((h >>> 16) & 255) < K.ESC_VIRA * 256) e.lado = -e.lado;
        if (this.solido(w, (e.x >> 8) + e.lado, e.y)) e.x += e.lado * ONE;
      }
      e.ok = w.tick + K.ESC_PASSO + (h & 3);
      vivos.push(e);
    }
    this.escorridos = vivos;
  }
  marcar(w, i, v, k) {
    if (v <= 0) return;
    const m = this.marcas.get(i);
    if (m) {
      const atual = m.v * Math.max(0, 1 - (w.tick - m.t) / K.MARCA);
      if (v < atual) return;
      m.v = Math.min(255, v); m.t = w.tick; m.k = k;
    } else this.marcas.set(i, { v: Math.min(255, v), t: w.tick, k });
  }
  // Põe líquido na célula de ar i (b: tique em que esse sangue saiu do bicho).
  por(w, i, a, k, b) {
    if (a <= 0) return;
    const c = this.liq.get(i);
    if (c) { c.a = Math.min(255, c.a + a); c.b = Math.max(c.b, b); if (a > c.a >> 1) c.k = k; c.v = w.tick; }
    else this.liq.set(i, { a: Math.min(255, a), k, b, v: w.tick });
  }
  // Tira até a do líquido de i e põe em j.
  mover(w, i, c, j, a) {
    a = Math.min(a, c.a);
    if (a <= 0) return 0;
    c.a -= a;
    this.por(w, j, a, c.k, c.b);
    if (!c.a) this.liq.delete(i);
    return a;
  }
  apoio(w, x, y) {
    if (!w.inside(x, y + 1)) return true;
    const j = w.index(x, y + 1), m = w.mat[j];
    if (m === M.AGUA) return false;
    if (!aberto(m)) return true;
    const c = this.liq.get(j);
    return !!c && c.a >= K.CHEIO;
  }
  solido(w, x, y) { if (!w.inside(x, y)) return false; const m = w.mat[w.index(x, y)]; return !aberto(m) && m !== M.AGUA; }
  livre(w, x, y) { return w.inside(x, y) && aberto(w.mat[w.index(x, y)]); }
  escorrer(w) {
    const W = w.width;
    for (const i of [...this.liq.keys()]) {
      const c = this.liq.get(i);
      if (!c || c.v === w.tick) continue;
      const x = i % W, y = w.top + ((i / W) | 0);
      if (!w.inside(x, y)) continue;
      const m = w.mat[i];
      // A água chegou: vira nuvem. O sólido chegou (grão caiu): fica a marca.
      if (m === M.AGUA) { this.nuvem(x * ONE + 128, y * ONE + 128, 0, 0, c.a, c.k); this.liq.delete(i); continue; }
      if (!aberto(m)) { this.marcar(w, i, 200, c.k); this.liq.delete(i); continue; }
      if (w.tick - c.b > K.VIDA) {
        // Secou: fica a marca só onde ele estava (o sólido embaixo ou do lado), pontilhada.
        for (const j of [i + W, i - 1, i + 1, i - W]) if (this.solido(w, j % W, w.top + ((j / W) | 0))) { this.pontilhar(w, j, K.MARCA_CHAO, c.k, i); break; }
        this.liq.delete(i); continue;
      }
      // Água encostada embaixo ou do lado: dissolve.
      const baixo = w.inside(x, y + 1) ? w.mat[i + W] : -1;
      if (baixo === M.AGUA || (w.inside(x - 1, y) && w.mat[i - 1] === M.AGUA) || (w.inside(x + 1, y) && w.mat[i + 1] === M.AGUA)) {
        this.nuvem(x * ONE + 128, (y + 1) * ONE + 128, 0, 0, c.a, c.k); this.liq.delete(i); continue;
      }
      const h = hash(w.seed, w.tick, i, 176);
      const lado = (h & 1) ? 1 : -1;
      if (this.apoio(w, x, y)) {
        // A poça escorre pela face de baixo: cada célula de líquido no chão começa um filete uma vez, com
        // chance ESC_POCA, mais comprido quanto mais sangue tem ali.
        if (!c.e && this.solido(w, x, y + 1) && c.a >= K.FILME && !this.marcas.has(i + W)) {
          c.e = true;
          if (((h >>> 20) & 255) < K.ESC_POCA * 256) this.escorrido(w, x, y + 1, 0, Math.min(K.ESC_LEN[1] + 4, 2 + Math.round(c.a * K.ESC_LEN[1] / (K.CHEIO * 2))), c.k);
        }
        // O chão embaixo bebe o sangue: a face pontilhada e, de vez em quando, um risco para baixo
        // (mais comprido quanto mais funda a poça), como a madeira do print embaixo da poça.

        // Transborda para cima (a poça cresce de baixo para cima).
        if (c.a > K.CHEIO && this.livre(w, x, y - 1)) { this.mover(w, i, c, i - W, c.a - K.CHEIO); c.v = w.tick; }
        // Rampa: desce na diagonal (fio), marcando a pedra por onde passa.
        let foi = false;
        for (const d of [lado, -lado]) {
          if (this.livre(w, x + d, y) && this.livre(w, x + d, y + 1)) {
            const j = i + d + W, cj = this.liq.get(j);
            if (cj && cj.a >= K.CHEIO) continue;
            this.mover(w, i, c, j, Math.max(1, Math.min(c.a - (c.a > K.MOLHADO ? K.MOLHADO : 0), K.FIO)));
            foi = true; break;
          }
        }
        if (foi || !this.liq.has(i)) continue;
        // Pele: acima de FILME, espalha para o lado nivelando.
        if (c.a > K.FILME) for (const d of [lado, -lado]) {
          if (!this.livre(w, x + d, y)) continue;
          const j = i + d, cj = this.liq.get(j), aj = cj ? cj.a : 0;
          if (aj >= c.a - 1) continue;
          this.mover(w, i, c, j, Math.max(1, (c.a - aj) >> 1));
          break;
        }
        continue;
      }
      // Sem apoio.
      const paredeE = this.solido(w, x - 1, y), paredeD = this.solido(w, x + 1, y), teto = this.solido(w, x, y - 1);
      const continua = (paredeE && this.solido(w, x - 1, y + 1)) || (paredeD && this.solido(w, x + 1, y + 1));
      if (continua && this.livre(w, x, y + 1)) {
        // Escorre pela parede em fio, devagar, e deixa para trás a linha molhada (MOLHADO fica na
        // célula e não anda mais): o filete que se vê descendo e que fica.
        if (c.a > K.MOLHADO && ((w.tick + i) % K.ESCORRE) === 0) this.mover(w, i, c, i + W, Math.min(c.a - K.MOLHADO, K.FIO));
        continue;
      }
      if (paredeE || paredeD || teto) {
        // Preso no teto (ou na quina da parede): pinga uma gota fina de cada vez.
        if (c.a > K.MOLHADO && (h >>> 4) % K.PINGA === 0) {
          const q = Math.min(c.a - K.MOLHADO, K.GOTA_TETO);
          c.a -= q;
          this.gotas.push({ x: x * ONE + 128, y: y * ONE + 200, vx: 0, vy: 0, q, k: c.k, id: ++this.serial });
          if (!c.a) this.liq.delete(i);
        }
        continue;
      }
      // Solto no ar: cai como gota.
      this.gotas.push({ x: x * ONE + 128, y: y * ONE + 128, vx: 0, vy: 0, q: c.a, k: c.k, id: ++this.serial });
      this.liq.delete(i);
    }
  }
  // Nuvem na água: anda com a corrente (a velocidade da célula), espalha devagar e some em NUVEM
  // tiques. A água que vai embora a leva junto: sem água na célula, procura a água logo abaixo ou ao
  // lado; não achou, o que resta cai como gota.
  diluir(w) {
    const vivas = [], W = w.width, SUB = P.FLUID_SUBSTEPS;
    for (const n of this.nuvens) {
      if (++n.t > K.NUVEM) continue;
      let cx = n.x >> 8, cy = n.y >> 8;
      if (!w.inside(cx, cy)) continue;
      let i = w.index(cx, cy);
      if (w.mat[i] !== M.AGUA) {
        let achou = false;
        for (const [dx, dy] of [[0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, 2]]) {
          if (w.inside(cx + dx, cy + dy) && w.mat[i + dx + dy * W] === M.AGUA) { n.x += dx * ONE; n.y += dy * ONE; achou = true; break; }
        }
        if (!achou) {
          const q = Math.round(n.q * (1 - n.t / K.NUVEM) / K.NUVEM_Q);
          if (q > 0) this.gotas.push({ x: n.x, y: n.y, vx: 0, vy: 0, q, k: n.k, id: ++this.serial });
          continue;
        }
        cx = n.x >> 8; cy = n.y >> 8; i = w.index(cx, cy);
      }
      const h = hash(w.seed, w.tick, n.id, 177);
      // A corrente: vx, vy da água em 1/8 de célula por subpasso; aqui em 1/256 de célula por tique.
      n.vx = ((n.vx * K.NUVEM_ARRASTO) >> 8) + ((w.vx[i] * 32 * SUB * K.NUVEM_LEVA) >> 8) + ((h & 31) - 16);
      n.vy = ((n.vy * K.NUVEM_ARRASTO) >> 8) + ((w.vy[i] * 32 * SUB * K.NUVEM_LEVA) >> 8) + (((h >>> 5) & 31) - 16);
      const nx = n.x + n.vx, ny = n.y + n.vy;
      if (w.inside(nx >> 8, ny >> 8) && w.mat[w.index(nx >> 8, ny >> 8)] === M.AGUA) { n.x = nx; n.y = ny; }
      else { n.vx = -n.vx >> 1; n.vy = -n.vy >> 1; }
      vivas.push(n);
    }
    this.nuvens = vivas;
  }
  // Para o painel e os testes.
  resumo() {
    let liquido = 0;
    for (const c of this.liq.values()) liquido += c.a;
    return { gotas: this.gotas.length, liquido, celulas: this.liq.size, marcas: this.marcas.size, nuvens: this.nuvens.length };
  }
}
