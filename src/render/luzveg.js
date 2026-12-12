import { M, LUZ, LAGO_VIVO } from '../sim/params.js';
import { ESPECIE as E, carimbada } from '../sim/recife.js';
import { DRAW } from '../sim/snapshot.js';
import { rasterizar } from '../sim/plantas.js';

// Luz da vegetação do Lote 24 (aprovada na prévia 4, docs/tarefa.md, Parte 3). Só desenho: lê o
// mundo e o retrato da janela e escreve no retrato; nunca na simulação.
//
// No sistema de luz do M5, a vegetação vira uma classe própria de célula (DRAW.VEG): não segura a luz
// (a poça passa por ela como pelo ar) e não leva o relevo da pintura (a cor é a do desenho, chapada).
// As peças que dão luz entram como emissão: o pixel fica aceso (o brilho sobe e o matiz fica, sem
// lavar para o branco: shaders/pintura.js) e a emissão faz o resto pelo caminho de sempre: a poça
// espalhada pela grade de luz, que para nas paredes, e o brilho com a forma da peça pelo bloom.
//
// Quem dá luz (tabela do LEIA-integracao.md e de scripts/luz.js da prévia): a cabeça dos conídios, a
// bola dos esporângios e a vesícula do Pilobolus (o chapéu preto, as hastes e os pés não); fraca, o
// micélio e a Serratia; o Fusarium com o pulso lento de perigo; Lote 25: o cacho do Trichoderma, verde
// fraco (LUZ.VEG.TRICHODERMA, raio 12; a base escura do cacho e o eixo não). Musgo, líquen, Xanthoria
// e plântula não dão luz. Cada planta "respira" com um pulso pequeno, com a fase dela.

const V = LUZ.VEG;
// Força por espécie, para as que acendem inteiras (rasteiras e o que cresce durante a partida).
const FORCA = [];
FORCA[E.FUSARIUM] = V.FUSARIUM; FORCA[E.MICELIO] = V.MICELIO; FORCA[E.SERRATIA] = V.SERRATIA;
// Lote 27: a Pseudomonas, a colônia inteira de leve.
FORCA[E.PSEUDOMONAS] = V.PSEUDOMONAS;
// Nas plantas com haste, só os pixels de peça que acendem; pela peça e pela cor.
const PECA = [['fungo-conidios', 1, V.CONIDIOS], ['fungo-esporangio', 2, V.ESPORANGIOS], ['fungo-chapeu', 3, V.CHAPEU], ['tricho-cacho', 4, V.TRICHODERMA],
  // Lote 29: as árvores (a copa é um grupo: arv-sinemio, arv-stemonitis; os esporângios do Phycomyces, cada um).
  ['arv-sinemio', 8, V.ARV_SINEMIO], ['arv-stemonitis', 9, V.ARV_STEMONITIS], ['phy-esp-a', 10, V.PHY_JOVEM], ['phy-esp-b', 11, V.PHY_MADURO], ['phy-esp-c', 12, V.PHY_VELHO]];
const FORCA_ARV = []; for (const [, a, f] of PECA) if (a >= 8) FORCA_ARV[a] = f;
const ARVORE = new Set([E.ARV_SINEMIO, E.ARV_STEMONITIS, E.PHYCOMYCES]);
// A chave de luz de um pixel: o grupo da copa (Lote 29), o carimbo, ou a haste que emite (a esporoteca).
const chaveLuz = (c, luz) => c ? (c.grupo || c) : luz || null;
const NAO = { 1: new Set(['#c8bc92']), 3: new Set(['#34343e']), 4: new Set(['#2c6a50']) };
const FORCA_PECA = [0, V.CONIDIOS, V.ESPORANGIOS, V.CHAPEU, V.TRICHODERMA];
// A poça de luz, como na prévia aprovada (scripts/luz.js): por peça acesa, cor da luz, força, raio em
// células e pulso. A peça é a fonte (o centro dos pixels que acendem).
const POCA = [['fungo-conidios', [120, 190, 255], V.CONIDIOS, 34], ['fungo-esporangio-a', [255, 214, 90], V.ESPORANGIOS, 26],
  ['fungo-esporangio-b', [175, 155, 255], V.ESPORANGIOS, 26], ['fungo-esporangio-c', [255, 170, 80], V.ESPORANGIOS, 26],
  ['fungo-chapeu', [200, 238, 245], V.CHAPEU, 30], ['rasteira-fusarium', [200, 105, 255], V.FUSARIUM, 22, true],
  ['rasteira-micelio', [225, 235, 255], V.MICELIO, 14], ['rasteira-serratia', [255, 105, 105], V.SERRATIA, 13],
  ['tricho-cacho', [110, 235, 165], V.TRICHODERMA, 12],
  ['arv-sinemio', [100, 215, 240], V.ARV_SINEMIO, 50], ['arv-stemonitis', [255, 150, 80], V.ARV_STEMONITIS, 40],
  ['phy-esp-a', [255, 215, 100], V.PHY_JOVEM, 30], ['phy-esp-b', [170, 200, 235], V.PHY_MADURO, 26], ['phy-esp-c', [225, 225, 235], V.PHY_VELHO, 18]];
// Curva da poça (u = distância / raio): PICO × (1 − u²)^EXPOENTE; sem miolo quente, decaimento longo.
const curva = u => u >= 1 ? 0 : V.POCA_PICO * Math.pow(1 - u * u, V.POCA_EXPOENTE);
// Quanto da luz passa por célula (o solo é translúcido: a luz entra devagar na textura).
const PASSA = new Float32Array(256).fill(V.POCA_SOLO);
for (const m of [M.AR, M.AGUA, M.VIDA, M.GAS, M.MUCILAGEM]) PASSA[m] = 1;
for (const m of [M.PEDRA, M.QUARTZO]) PASSA[m] = V.POCA_PEDRA;

export class LuzVegetacao {
  constructor(world, plantas) {
    this.nivel = 1;
    // Cada pixel de peça que acende, no mundo: 1 conídio, 2 esporângio, 3 Pilobolus (0: não acende).
    const W = world.width, H = world.height;
    this.acende = new Uint8Array(W * H);
    for (const p of plantas ?? []) {
      if (p.rasteira) continue;
      rasterizar(p.P, (x, y, cor, c0, _h, _s, luz) => {
        const c = chaveLuz(c0, luz);
        if (!c || x < 0 || y < 0 || x >= W || y >= H) return;
        const t = PECA.find(([pre]) => c.peca.startsWith(pre));
        if (t && !NAO[t[1]]?.has(cor)) this.acende[y * W + x] = t[1];
      }, p.x, p.y, p.giro);
    }
    this.celulas = 0; this.acesas = 0;
    // Fontes da poça: uma por peça acesa (como na prévia).
    this.poca = true; this.fontes = [];
    for (const p of plantas ?? []) {
      const porPeca = new Map();
      rasterizar(p.P, (x, y, cor, c0, _h, _s, luz) => {
        const c = chaveLuz(c0, luz);
        if (!c || x < 0 || y < 0 || x >= W || y >= H) return;
        const t = POCA.find(([pre]) => c.peca.startsWith(pre));
        if (!t || (t[0] === 'fungo-conidios' && NAO[1].has(cor)) || (t[0] === 'fungo-chapeu' && NAO[3].has(cor)) || (t[0] === 'tricho-cacho' && NAO[4].has(cor))) return;
        let f = porPeca.get(c);
        if (!f) porPeca.set(c, f = { t, sx: 0, sy: 0, cel: [] });
        f.sx += x; f.sy += y; f.cel.push(y * W + x);
      }, p.x, p.y, p.giro);
      for (const f of porPeca.values()) {
        const n = f.cel.length;
        // Lote 30: a força pelo porte (broto 0,3, média 0,6, matriarca 1; sem porte, 1).
        this.fontes.push({ cx: f.sx / n + .5, cy: f.sy / n + .5, cor: f.t[1].map(v => v / 255), f: f.t[2] * (p.porte ?? 1), r: f.t[3], perigo: !!f.t[4],
          sol: p.sol, cel: f.cel, carimbo: null });
      }
    }
    this.buf = null; this.bytes = null; this.versao = -1;
    this.W = W; this.H = H;
  }
  // As fontes de uma forma: uma por peça acesa (como no construtor); a Pseudomonas do Lote 27, uma só,
  // a colônia inteira (cor [190, 255, 120], raio 11).
  fontesDe(p) {
    const W = this.W, H = this.H, out = [];
    if (p.especie === E.PSEUDOMONAS) {
      let sx = 0, sy = 0;
      for (const i of p.cel) { sx += i % W; sy += Math.floor(i / W); }
      if (p.cel.length) out.push({ cx: sx / p.cel.length + .5, cy: sy / p.cel.length + .5, cor: [190 / 255, 1, 120 / 255], f: V.PSEUDOMONAS, r: 11, perigo: false,
        sol: p.sol, cel: p.cel.slice(), carimbo: null, planta: p });
      return out;
    }
    if (!p.P) return out;
    const porPeca = new Map();
    rasterizar(p.P, (x, y, cor, c0, _h, _s, luz) => {
      const c = chaveLuz(c0, luz);
      if (!c || x < 0 || y < 0 || x >= W || y >= H) return;
      const t = POCA.find(([pre]) => c.peca.startsWith(pre));
      if (!t || (t[0] === 'tricho-cacho' && NAO[4].has(cor))) return;
      if (t[0] === 'tricho-cacho') this.acende[y * W + x] = 4;
      let f = porPeca.get(c);
      if (!f) porPeca.set(c, f = { t, sx: 0, sy: 0, cel: [] });
      f.sx += x; f.sy += y; f.cel.push(y * W + x);
    }, p.x, p.y, p.giro);
    for (const f of porPeca.values()) {
      const n = f.cel.length;
      out.push({ cx: f.sx / n + .5, cy: f.sy / n + .5, cor: f.t[1].map(v => v / 255), f: f.t[2] * (p.porte ?? 1), r: f.t[3], perigo: !!f.t[4], sol: p.sol, cel: f.cel, carimbo: null, planta: p });
    }
    return out;
  }
  // As formas que a dose pôs (cargas.plantas): fontes novas entram; as das refeitas saem. A Pseudomonas
  // ainda crescendo refaz a fonte dela quando a forma muda de tamanho.
  sincronizar(cargas) {
    if (!cargas) return;
    const chave = cargas.versao * 1e6 + cargas.plantas.reduce((n, p) => n + (p.especie === E.PSEUDOMONAS ? p.cel.length : 0), 0);
    if (chave === this.chaveCargas) return;
    this.chaveCargas = chave;
    const vivas = new Set(cargas.plantas.filter(p => p.viva));
    this.fontes = this.fontes.filter(f => !f.planta || (vivas.has(f.planta) && f.planta.especie !== E.PSEUDOMONAS));
    const ja = new Set(this.fontes.map(f => f.planta).filter(Boolean));
    for (const p of vivas) if (!ja.has(p)) this.fontes.push(...this.fontesDe(p));
  }
  // Lote 26: o Fusarium da fase da água (sim.fusario). Só a ponta e o esporodóquio acendem (o resto das
  // células dele fica apagado: acende 7); uma fonte por peça acesa.
  sincronizarFusario(fu) {
    if (!fu || fu.versao === this.versaoFus) return;
    this.versaoFus = fu.versao;
    for (const i of this.fusAcesas ?? []) this.acende[i] = 0;
    this.fusAcesas = [];
    for (const [i] of fu.meu) { this.acende[i] = 7; this.fusAcesas.push(i); }
    // A fonte que não mudou (o esporodóquio parado) fica com o carimbo dela; só a da ponta que andou refaz.
    const velhas = new Map(this.fontes.filter(f => f.fus).map(f => [f.chave, f]));
    this.fontes = this.fontes.filter(f => !f.fus);
    const W = this.W;
    for (const L of fu.luz) {
      let sx = 0, sy = 0;
      for (const i of L.cel) { sx += i % W; sy += Math.floor(i / W); this.acende[i] = L.tipo === 'ponta' ? 5 : 6; }
      const n = L.cel.length; if (!n) continue;
      const chave = L.tipo + ':' + L.cel.join(','), v = velhas.get(chave);
      if (v) { this.fontes.push(v); continue; }
      const ponta = L.tipo === 'ponta';
      this.fontes.push({ cx: sx / n + .5, cy: sy / n + .5, cor: (ponta ? [255, 140, 215] : [255, 150, 60]).map(v => v / 255), f: ponta ? V.FUS_PONTA : V.FUS_ESPORO,
        r: ponta ? 15 : 18, perigo: ponta, sol: fu.d.sol, cel: L.cel, carimbo: null, fus: true, chave });
    }
  }
  // A poça de uma fonte (decisão do Marco de 11/12/2026, no lugar da casca de 5 células da prévia): em
  // cada raio a luz atravessa o que encontra e perde por célula (ar, água e vegetação nada; solo
  // POCA_SOLO; pedra e quartzo POCA_PEDRA); luz na célula = curva(d/R) × transmissão até ela (com
  // ela). Guardada em amostras de 2 × 2 células alinhadas ao mundo (a média das 4).
  carimbo(w, f, R) {
    const x0 = 2 * Math.floor((f.cx - R) / 2), y0 = 2 * Math.floor((f.cy - R) / 2), L = 2 * Math.ceil(R) + 4, Lh = L >> 1;
    const cel = new Float32Array(L * L);
    const N = Math.ceil(2 * Math.PI * R * 1.5), passo = .5;
    for (let k = 0; k < N; k++) {
      const a = k / N * 2 * Math.PI, dx = Math.cos(a), dy = Math.sin(a);
      let T = 1, ult = -1;
      for (let d = 0; d < R; d += passo) {
        const x = Math.floor(f.cx + dx * d), y = Math.floor(f.cy + dy * d), lx = x - x0, ly = y - y0;
        if (lx < 0 || ly < 0 || lx >= L || ly >= L) break;
        const j = ly * L + lx;
        if (j !== ult) { ult = j; T *= w.inside(x, y) ? PASSA[w.mat[w.index(x, y)]] : 0; if (T < .01) break; }
        const v = curva(d / R) * T;
        if (v > cel[j]) cel[j] = v;
      }
    }
    const peso = new Float32Array(Lh * Lh);
    for (let y = 0; y < Lh; y++) for (let x = 0; x < Lh; x++) {
      const j = 2 * y * L + 2 * x;
      peso[y * Lh + x] = (cel[j] + cel[j + 1] + cel[j + L] + cel[j + L + 1]) / 4;
    }
    return { R, hx: x0 >> 1, hy: y0 >> 1, Lh, peso };
  }
  // A poça de cada fonte acesa perto da janela, somada numa grade de 2 × 2 células alinhada ao mundo
  // (a câmera andando não faz a poça tremer), com um borrão de 1 amostra e o teto suave
  // POCA_TETO × (1 − exp(−soma / POCA_TETO)). Vai para view.pocaVeg (RGBA) com o deslocamento da
  // janela (view.pocaOff), e a composição soma à luz da cena, sem relevo. O seletor muda só a força.
  pocas(view, w, t) {
    const VW = view.width, VH = view.height, ox = view.x, oy = view.y;
    if (!this.poca || !this.nivel) { view.pocaVeg = null; return; }
    const hx0 = Math.floor(ox / 2), hy0 = Math.floor(oy / 2), HW = Math.ceil((ox + VW) / 2) - hx0 + 1, HH = Math.ceil((oy + VH) / 2) - hy0 + 1, n = HW * HH;
    if (!this.buf || this.buf.length !== n * 3) { this.buf = new Float32Array(n * 3); this.tmp = new Float32Array(n * 3); this.bytes = new Uint8Array(n * 4); }
    const buf = this.buf; buf.fill(0);
    // O chão mudou (cavaram, caiu): refaz os carimbos aos poucos.
    if (w.poreVersion !== this.versao) { this.versao = w.poreVersion; for (const f of this.fontes) f.velho = true; }
    let refeitos = 0;
    const B = V.POCA_BRANCO;
    for (const f of this.fontes) {
      const R = f.r * V.POCA_RAIO;
      if (f.cx + R < ox || f.cx - R > ox + VW || f.cy + R < oy || f.cy - R > oy + VH) continue;
      // Viva? (a peça comida, queimada ou arrancada não dá mais luz)
      let viva = 0;
      for (let k = 0; k < f.cel.length; k += 3) if (w.mat[f.cel[k]] === M.VIDA && w.sol[f.cel[k]] === f.sol) { viva = 1; break; }
      if (!viva) continue;
      if (!f.carimbo) { if (refeitos >= V.POCA_POR_QUADRO) continue; f.carimbo = this.carimbo(w, f, R); f.velho = false; f.nasce = t; refeitos++; }
      else if (f.velho && refeitos < V.POCA_POR_QUADRO) { f.carimbo = this.carimbo(w, f, R); f.velho = false; refeitos++; }
      const { hx, hy, Lh, peso } = f.carimbo, I = f.f * this.nivel * this.pulso(f.sol, f.perigo, t)
        * Math.min(1, Math.max(0, (t - f.nasce) / V.POCA_ACENDE)); // a poça nova acende aos poucos (sem estalo)
      // A cor da fonte com POCA_BRANCO de branco (a textura do solo aparece).
      const cr = (f.cor[0] * (1 - B) + B) * I, cg = (f.cor[1] * (1 - B) + B) * I, cb = (f.cor[2] * (1 - B) + B) * I;
      for (let y = 0; y < Lh; y++) {
        const by = hy + y - hy0; if (by < 0 || by >= HH) continue;
        for (let x = 0; x < Lh; x++) {
          const bx = hx + x - hx0, pw = peso[y * Lh + x]; if (!pw || bx < 0 || bx >= HW) continue;
          const o = (by * HW + bx) * 3;
          buf[o] += cr * pw; buf[o + 1] += cg * pw; buf[o + 2] += cb * pw;
        }
      }
    }
    // Lago vivo: as poças que andam (o intestino dos caçadores): [{cx, cy, f, id}], com a cor e o raio
    // do Lote 28; o carimbo é refeito quando a fonte muda de célula.
    const KC = LAGO_VIVO.CACADOR, RM = KC.LUZ_RAIO * V.POCA_RAIO, cm = KC.LUZ_COR.map(v => (v / 255) * (1 - B) + B);
    this.carimbosMoveis ??= new Map();
    const vivos = new Map();
    for (const m of this.moveis ?? []) {
      if (m.cx + RM < ox || m.cx - RM > ox + VW || m.cy + RM < oy || m.cy - RM > oy + VH) continue;
      const chave = Math.floor(m.cx) + ',' + Math.floor(m.cy), velho = this.carimbosMoveis.get(m.id);
      const k = velho && velho.chave === chave && velho.versao === w.poreVersion ? velho : { chave, versao: w.poreVersion, c: this.carimbo(w, { cx: Math.floor(m.cx) + .5, cy: Math.floor(m.cy) + .5 }, RM) };
      vivos.set(m.id, k);
      const { hx, hy, Lh, peso } = k.c, I = m.f * this.nivel;
      for (let y = 0; y < Lh; y++) {
        const by = hy + y - hy0; if (by < 0 || by >= HH) continue;
        for (let x = 0; x < Lh; x++) {
          const bx = hx + x - hx0, pw = peso[y * Lh + x]; if (!pw || bx < 0 || bx >= HW) continue;
          const o = (by * HW + bx) * 3;
          buf[o] += cm[0] * I * pw; buf[o + 1] += cm[1] * I * pw; buf[o + 2] += cm[2] * I * pw;
        }
      }
    }
    this.carimbosMoveis = vivos;
    // Borrão de 1 amostra (1-2-1 nas duas direções) e o teto suave.
    const tmp = this.tmp, K = V.POCA_TETO;
    for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) for (let c = 0; c < 3; c++) {
      const o = (y * HW + x) * 3 + c, l = x > 0 ? o - 3 : o, r = x < HW - 1 ? o + 3 : o;
      tmp[o] = (buf[l] + 2 * buf[o] + buf[r]) / 4;
    }
    const b = this.bytes;
    for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
      const i = y * HW + x, u = y > 0 ? i - HW : i, d = y < HH - 1 ? i + HW : i;
      for (let c = 0; c < 3; c++) {
        const s = (tmp[u * 3 + c] + 2 * tmp[i * 3 + c] + tmp[d * 3 + c]) / 4;
        b[i * 4 + c] = Math.round(255 * K * (1 - Math.exp(-s / K)));
      }
      b[i * 4 + 3] = 255;
    }
    view.pocaVeg = b; view.pocaW = HW; view.pocaH = HH; view.pocaOff = [ox - 2 * hx0, oy - 2 * hy0];
  }
  // Pulso de uma colônia (pela identidade dela; t em segundos de tela).
  pulso(sol, perigo, t) {
    const fase = (sol * 2.399) % 6.283;
    if (perigo) { const s = .5 + .5 * Math.sin(t * V.PERIGO_V + fase); return V.PERIGO_MIN + (1 - V.PERIGO_MIN) * s * s; }
    return 1 + V.RESPIRA * Math.sin(t * V.RESPIRA_V + fase);
  }
  // Depois do retrato e da dobra: marca as células da vegetação e acende as que dão luz. `dobradas`
  // (de Dobra.pintar) diz de que célula do mundo veio cada pixel da haste dobrada.
  pintar(view, w, dobradas, t) {
    const data = view.pixels, tints = view.tints, extra = view.extra;
    if (!tints || !extra) return;
    const VW = view.width, VH = view.height, ox = view.x, oy = view.y, W = w.width;
    const marca = (o, i) => {
      const e = w.solk[i];
      data[o] = DRAW.VEG;
      let f = FORCA[e] ?? 0;
      const a = this.acende[i];
      if (a >= 8 && ARVORE.has(e)) f = FORCA_ARV[a]; // Lote 29: a copa e os esporângios das árvores
      else if (a && a < 5 && (e === E.ASPERGILLUS || e === E.ESPORANGIO || e === E.PILOBOLUS || e === E.TRICHODERMA)) f = FORCA_PECA[a];
      // Lote 26: o Fusarium da fase da água (7 apagado, 5 ponta, 6 esporodóquio).
      else if (a >= 5 && (e === E.FUSARIUM || e === E.ESPORODOQUIO || e === E.MURCHO)) f = a === 5 ? V.FUS_PONTA : a === 6 ? V.FUS_ESPORO : 0;
      this.celulas++;
      if (!f || !this.nivel) { extra[o] = 0; return; }
      const I = f * this.nivel * this.pulso(w.sol[i], e === E.FUSARIUM, t);
      // R da camada extra: a força (0 a 2 → 0 a 255); o shader acende a cor da célula com ela.
      extra[o] = Math.min(255, Math.round(I * 127.5));
      this.acesas++;
    };
    this.celulas = this.acesas = 0;
    for (let y = 0; y < VH; y++) {
      const wy = oy + y;
      if (wy < 0 || wy >= w.height) continue;
      for (let x = 0; x < VW; x++) {
        const o = (y * VW + x) * 4;
        if (data[o] !== M.VIDA) continue;
        const wx = ox + x;
        if (wx < 0 || wx >= W) continue;
        const i = wy * W + wx;
        if (w.mat[i] === M.VIDA && carimbada(w.solk[i])) marca(o, i);
      }
    }
    for (const { pix } of dobradas ?? []) for (let k = 0; k < pix.length; k += 3) {
      const x = pix[k] - ox, y = pix[k + 1] - oy;
      if (x < 0 || y < 0 || x >= VW || y >= VH) continue;
      const o = (y * VW + x) * 4;
      if (data[o] === M.VIDA || data[o] === DRAW.VEG) marca(o, pix[k + 2]);
    }
    this.pocas(view, w, t);
  }
}
