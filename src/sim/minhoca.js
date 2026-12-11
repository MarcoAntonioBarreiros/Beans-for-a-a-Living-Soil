import { M, P, CAP, SOL, MINHOCA as K, FASE as F, CARGAS as CG } from './params.js';
import { hash } from './rng.js';
import { SENO } from './texturas.js';
import { TIRA } from './minhoca-tira.js';
import { release } from './materials.js';
import { paint, transform } from './water.js';
import { CHUVA } from './clima.js';
import { recolorir } from './recife.js';
import { dona } from './colembolo.js';
import { ESPECIE as E } from './recife.js';

// Minhocas vivas do G4 (docs/gerador-fase-g4.md, seção 1), em escala real: o corpo é material CORPO
// na grade, uma célula por pixel da arte aprovada (lote 18b), deformada ao longo de uma linha (a
// "corrente" da trilha A2). A linha do corpo segue o caminho que a cabeça abriu (o corpo inteiro passa
// por onde a cabeça passou). A onda de contração corre da cabeça para a cauda; cada anel fica parado
// no chão quando está contraído e avança quando se estica, e daí sai o avanço em pulsos (sem
// deslizar): a velocidade média é ANEIS × CONTRACAO × ONDA × RITMO / TICK_HZ células por tique.
//
// Endógica: cava comendo o solo (as células comidas vão para o intestino, contadas, com a água e a
// cor) e o que ela come sai atrás, como coprólito em bolotas, só nas células que ela comeu: o túnel
// existe enquanto o corpo passa e se fecha atrás dela. Matéria conservada: comido = depositado +
// intestino; a água do intestino fica em ledger.engolida.
// Anécica: sobe e desce pela galeria permanente do gerador (a que atravessa o fundo da fase), puxa
// palha para dentro da galeria e a larga na parede, lá embaixo, já como matéria orgânica.
// J2 (Parte B): ácido encostado na cabeça faz a minhoca recuar e soltar muco (a endógica volta pelo
// caminho e vira para o outro lado; a anécica desce a galeria); atingida de novo depois de
// CARGAS.DE_NOVO tiques, morre (o corpo vira matéria orgânica). Explosão perto da cabeça: só recua.
// A endógica também evita a água ácida que vê à frente (avaliar).
// C1 (B2b): ela reage. A endógica pesa o campo em volta da cabeça (avaliar e campo): vai para a
// matéria orgânica, o coprólito, a umidade e os fungos que come; evita ácido, seco, luz, compactado,
// grânulo de adubo (o sal em volta), bolsão sem ar, fogo e calor. A anécica não sobe com adubo, fogo
// ou ácido na boca. Ácido, calor ou explosão encostados no corpo ferem (sentir): ela contrai, solta
// fluido celomático pelos poros dorsais (gotinhas amareladas, só desenho), o segmento fica marcado e
// ela anda mais devagar até sarar; ferida na cauda, perde a ponta (que fica, morta) e a ponta volta a
// crescer devagar. Explosão mais longe (o tiro de ar do colêmbolo estoura) é vibração: ela sobe.

// ---------- Textura: a tira reta (cauda em u = 0, cabeça em u = TW), índices da paleta ----------
const TW = TIRA.largura, TH = TIRA.altura, EIXO = TIRA.eixo;
const TEXEL = new Uint8Array(TW * TH);
{
  const b = Uint8Array.from(atob(TIRA.dados), c => c.charCodeAt(0));
  for (let k = 0, p = 0; k < b.length; k += 2) { TEXEL.fill(b[k + 1], p, p + b[k]); p += b[k]; }
}
const COR = new Uint8Array((TIRA.paleta.length + 1) * 3);
TIRA.paleta.forEach((c, k) => COR.set(c, (k + 1) * 3));
const CONTORNO = TIRA.contorno;
const texel = (u, r) => (u < 0 || r < 0 || u >= TW || r >= TH) ? 0 : TEXEL[(r | 0) * TW + (u | 0)];

// ---------- Onda de contração (seno da tabela de texturas.js: sem trigonometria em execução) ------
// Ângulos em 1/VOLTA de volta.
const VOLTA = 16384;
const sen = a => {
  a = Math.floor(a) % VOLTA; if (a < 0) a += VOLTA;
  const k = a >> 8, t = a & 255;
  return (SENO[k] * (256 - t) + SENO[(k + 1) & 63] * t) / 262144;
};
const cos = a => sen(a + VOLTA / 4);
const angdif = (a, b) => { let d = (a - b) % VOLTA; if (d > VOLTA / 2) d -= VOLTA; if (d < -VOLTA / 2) d += VOLTA; return d; };
const FU = VOLTA / K.ONDA, OMEGA = K.RITMO * VOLTA / P.TICK_HZ;
const C = K.ANEIS * K.CONTRACAO * K.ONDA * K.RITMO / P.TICK_HZ, AK = K.CONTRACAO * K.ONDA / (2 * Math.PI);
// Posição da cabeça no caminho em função do tempo da minhoca (tau): a integral da velocidade dela.
const G = tau => C * tau - K.ANEIS * AK * cos(TW * FU + OMEGA * tau);
// Distância, ao longo do caminho, da cabeça até a coluna u da textura.
const D = (u, tau) => K.ANEIS * ((TW - u) + AK * (cos(u * FU + OMEGA * tau) - cos(TW * FU + OMEGA * tau)));
// Grossura relativa na coluna u: o anel contraído engrossa.
const grossura = (u, tau) => 1 - K.ENGROSSA * K.CONTRACAO * sen(u * FU + OMEGA * tau);

const DU = K.VERTICE / K.ANEIS, NV = Math.ceil(TW / DU), RING = 8192, MASK = RING - 1, MAXC = 1 << 18;
const GIRO = K.CURVA / 360 * VOLTA / 100, DESVIO = K.DESVIO / 360 * VOLTA, LEQUE = K.FARO.LEQUE / 360 * VOLTA;
const FLUIDO = m => m === M.AGUA || m === M.GAS || m === M.MUCILAGEM;
const ACIDA = (w, i) => w.mat[i] === M.AGUA && w.solk[i] === SOL.ACIDO && w.sol[i] > 0;
// Morta (as duas minhocas): não anda mais.
const MORTA = 9;
const MINERAL = m => m === M.QUARTZO || m === M.OXIDO || m === M.GESSO || m === M.CALCARIO;
const CRUZ = [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]];
// C1 (B2b): os estímulos da bancada e da depuração (ação MINHOCA_TESTE) à frente da cabeça.
export const ATRAI = ['PALHA', 'COPROLITO', 'MICELIO', 'UMIDO'];
export const EVITA = ['ADUBO', 'ACIDO', 'SECO', 'COMPACTADO', 'ANOXICO', 'FOGO', 'LUZ'];
// O faro da endógica (campo): [peso, raio] de cada tipo de fonte, na ordem do campo. Repele: químico
// (adubo, ácido), calor, sem ar, seco, compactado. Atrai: comida, fungo, encharcado.
const Z_ = K.FARO;
const FARO = [[-Z_.QUIMICO, Z_.FARO_R], [-Z_.CALOR, Z_.CALOR_R], [-Z_.ANOXICO, Z_.FARO_R], [-Z_.SECO, Z_.FARO_R], [-Z_.DURO, Z_.FARO_R],
  [Z_.COMIDA, Z_.CHEIRO_R], [Z_.FUNGO, Z_.CHEIRO_R], [Z_.ENCHARCADO, Z_.CHEIRO_R]];
// C1 (B2b): os fungos do recife que a endógica come (micélio e leveduras).
const COME = new Set([E.MICELIO, E.LEVEDURA, E.LEVEDURA_PAREDE]);
// Vértices da linha do corpo (reaproveitados por todas as minhocas).
const VX = new Float64Array(NV + 1), VY = new Float64Array(NV + 1), VU = new Float64Array(NV + 1), VK = new Float64Array(NV + 1);
// Volta do tufo de palha: deslocamentos de um disco, do centro para fora.
const TUFO = [];
for (let dy = -K.TUFO_R; dy <= K.TUFO_R; dy++) for (let dx = -K.TUFO_R; dx <= K.TUFO_R; dx++) if (dx * dx + dy * dy <= K.TUFO_R * K.TUFO_R) TUFO.push([dx, dy]);
TUFO.sort((a, b) => (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]) || a[1] - b[1] || a[0] - b[0]);

// Matéria orgânica que já passou um tempo enterrada: a palha escurece para a cor do húmus.
export const humificar = (r, g, b) => [Math.round((r * 2 + 78 * 3) / 5 * 0.85), Math.round((g * 2 + 56 * 3) / 5 * 0.85), Math.round((b * 2 + 38 * 3) / 5 * 0.85)];

class Minhoca {
  constructor(id, marcar, lado) {
    this.id = id; this.marcar = marcar; this.lado = lado;
    this.px = new Float64Array(RING); this.py = new Float64Array(RING);
    this.ini = 0; this.fim = -1;
    this.tau = 0; this.sBase = 0; this.sHead = 0;
    this.corpo = new Int32Array(MAXC); this.troca = new Int32Array(MAXC); this.n = 0; this.atual = 0;
    // Intestino: unidades (células comidas), água, e as cores numa fila (uma entrada por passo).
    this.tripa = 0; this.agua = 0;
    this.fn = new Int32Array(32768); this.fr = new Uint8Array(32768); this.fg = new Uint8Array(32768); this.fb = new Uint8Array(32768);
    this.f0 = 0; this.f1 = 0; this.an = 0; this.ar = 0; this.ag = 0; this.ab = 0;
    this.moveu = false; this.contagem = 0; this.cheio = true;
    // C1 (B2): micróbios engolidos vivos (célula de colônia: espécie, cor, a carga que agia e onde
    // foi comida, na ordem) e a biomassa do solo engolida; novas: carga engolida → a colônia que sai.
    this.mic = []; this.biomassa = 0; this.novas = new Map();
    // C1 (B2b): feridas ({u no corpo, tique}); a ponta da cauda perdida (u abaixo de corte não existe;
    // solta: o próximo desenho deixa o pedaço como matéria orgânica); contraída e subindo até o tique.
    this.feridas = []; this.corte = 0; this.solta = false; this.contraiAte = 0; this.vibraAte = 0;
  }
  // ---------- Reação (C1, B2b) ----------
  // u do corpo (0 = ponta da cauda, TW = cabeça) no ponto s do caminho.
  uDe(s) { return Math.max(0, Math.min(TW, TW - (this.sHead - s) / K.ANEIS)); }
  // Ritmo do passo: com ferida aberta, LENTO/256; as saradas (SARA tiques) saem da lista. A ponta
  // perdida volta a crescer REGENERA de u por passo.
  ritmo(w) {
    if (this.feridas.length) this.feridas = this.feridas.filter(f => w.tick - f.t < K.SARA);
    if (this.corte > 0) this.corte = Math.max(0, this.corte - K.REGENERA);
    return this.feridas.length ? K.LENTO / 256 : 1;
  }
  // Ferida no ponto s do caminho: contrai, solta fluido, marca o segmento; na cauda, perde a ponta.
  // O trecho [s1, s] do caminho (s1 = s: um ponto) ferido: uma ferida de meia largura l (em u, no
  // mínimo FERIDA_U); junta com a que já encosta.
  ferir(w, S, s, causa, s1 = s) {
    const u = this.uDe((s + s1) / 2), l = Math.max(K.FERIDA_U, (s - s1) / 2 / K.ANEIS + K.FERIDA_U / 2);
    const f = this.feridas.find(o => Math.abs(o.u - u) < o.l + l);
    if (f) { if (w.tick - f.t < K.REFERE) return; f.t = w.tick; }
    else this.feridas.push({ u, l, t: w.tick });
    this.contraiAte = w.tick + K.CONTRAI; this.contagem = 0;
    S.feridas++; S.causa = causa;
    this.fluido(w, (s + s1) / 2);
    const zona = TW * K.CAUDA / 100;
    if (u - l < zona && u + l > this.corte) { this.corte = Math.min(u + l, zona); this.solta = true; S.pontas++; }
  }
  // Fluido celomático pelos poros dorsais (o lado de cima do corpo): gotinhas amareladas que saem
  // da pele e caem (poeira do M3: só desenho, não é matéria).
  fluido(w, s) {
    if (!w.parts) return;
    this.pos(s); const x0 = this.qx, y0 = this.qy;
    this.tangente(Math.round(s));
    let nx = -this.ty, ny = this.tx;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const [r, g, b] = K.FLUIDO_COR;
    for (let q = 0; q < K.FLUIDO; q++) {
      const h = hash(w.seed, w.tick, q, 241), ao = ((h % 61) - 30) * 0.6;
      let x = -1, y = -1;
      for (let d = this.raioCorpo() - 12; d <= this.raioCorpo() + 14; d++) {
        const cx = Math.floor(x0 + this.tx * ao + nx * d), cy = Math.floor(y0 + this.ty * ao + ny * d);
        if (!w.inside(cx, cy)) break;
        const m = w.mat[w.index(cx, cy)];
        if (m === M.AR || m === M.AGUA) { x = cx; y = cy; break; }
      }
      if (x >= 0) w.parts.esporos(w, x, y, r, g + (h >>> 8) % 24, b, 1, -K.FLUIDO_V);
    }
  }
  // Sente o que encosta no corpo (a cada SENTE células do caminho, dos dois lados, só na região):
  // ácido, calor ou explosão ferem. Explosão a até VIBRA_R da cabeça, sem encostar: vibração (sobe).
  sentir(w, S) {
    if (!this.n || this.estado === MORTA) return;
    const r = this.raioCorpo(), ex = S.explosoes, fogo = w.fire, RE = CG.EXPLO_R + r;
    this.cabeca();
    const hx = this.qx, hy = this.qy;
    for (let k = 0; k < ex.length; k += 4) if ((ex[k] - hx) ** 2 + (ex[k + 1] - hy) ** 2 <= K.VIBRA_R * K.VIBRA_R) {
      if (this.vibraAte <= w.tick) S.vibracoes++;
      this.vibraAte = w.tick + K.VIBRA_T; break;
    }
    const s0 = Math.max(this.ini, this.cauda() + this.corte * K.ANEIS);
    // A explosão fere o trecho inteiro que alcança (uma ferida só, do primeiro ao último ponto).
    let ea = -1, eb = -1;
    for (let s = this.sHead - r; s >= s0; s -= K.SENTE) {
      this.pos(s);
      const x = this.qx, y = this.qy;
      if (x < w.ax - RE || x >= w.ax + w.aw + RE || y < w.ay - RE || y >= w.ay + w.ah + RE) continue;
      let ferida = null;
      for (let k = 0; k < ex.length && !ferida; k += 4) if ((ex[k] - x) ** 2 + (ex[k + 1] - y) ** 2 <= RE * RE) ferida = 'explosão';
      if (ferida) { if (ea < 0) ea = s; eb = s; continue; }
      {
        this.tangente(Math.floor(s));
        for (const d of K.SENTE_D) for (const lado of [-1, 1]) {
          const px = Math.floor(x - this.ty * lado * (r + d)), py = Math.floor(y + this.tx * lado * (r + d));
          if (!w.inside(px, py)) continue;
          const i = w.index(px, py);
          if (ACIDA(w, i)) { ferida = 'ácido'; break; }
          if (fogo && fogo.heat[i] >= K.CALOR_FERE) { ferida = 'fogo'; break; }
        }
      }
      if (ferida) this.ferir(w, S, s, ferida);
    }
    if (ea >= 0) this.ferir(w, S, ea, 'explosão', eb);
  }
  // Cor da célula do corpo em u com as feridas: puxa para FERIDA_COR, menos com a distância da
  // ferida e com o tempo (some ao sarar).
  tingirFerida(w, u, i) {
    let a = 0;
    for (const f of this.feridas) {
      const d = Math.abs(u - f.u);
      if (d >= f.l) continue;
      a = Math.max(a, (1 - d / f.l) * (1 - (w.tick - f.t) / K.SARA));
    }
    if (a <= 0) return;
    const c = K.FERIDA_COR, k = Math.round(a * K.FERIDA_MIX);
    w.cr[i] += ((c[0] - w.cr[i]) * k) >> 8; w.cg[i] += ((c[1] - w.cg[i]) * k) >> 8; w.cb[i] += ((c[2] - w.cb[i]) * k) >> 8;
  }
  pos(s) {
    if (s <= this.ini) s = this.ini; else if (s >= this.fim) s = this.fim;
    const a = Math.floor(s), f = s - a, i = a & MASK;
    if (a >= this.fim) { this.qx = this.px[i]; this.qy = this.py[i]; return; }
    const j = (a + 1) & MASK;
    this.qx = this.px[i] + (this.px[j] - this.px[i]) * f; this.qy = this.py[i] + (this.py[j] - this.py[i]) * f;
  }
  // Direção do caminho no ponto a (para a cabeça), em tx, ty.
  tangente(a) {
    const i = Math.max(this.ini, Math.min(this.fim - 1, a - 1)), j = Math.min(this.fim, Math.max(this.ini + 1, a + 1));
    let tx = this.px[j & MASK] - this.px[i & MASK], ty = this.py[j & MASK] - this.py[i & MASK];
    const l = Math.sqrt(tx * tx + ty * ty) || 1;
    this.tx = tx / l; this.ty = ty / l;
  }
  cauda() { return this.sHead - D(0, this.tau); }
  // ---------- Intestino ----------
  engole(w, S, i) {
    // P1: a raiz grossa viva segura (a minhoca não a come nem a empurra); a fina quebra ali.
    if (w.mat[i] === M.RAIZ && S.raizes && !S.raizes.quebrar(w, i)) return;
    const m = w.mat[i], a = w.wat[i];
    this.agua += a; w.ledger.engolida += a;
    if (m === M.GAS) w.gasLedger.escapou += w.sol[i];
    else if (m !== M.AGUA) {
      this.tripa++; S.comido++;
      this.an++; this.ar += w.cr[i]; this.ag += w.cg[i]; this.ab += w.cb[i];
      if (this.marcar) S.marca[i] = 1;
      // C1 (B2): a célula de colônia (do recife ou carga) vai viva no intestino; a biomassa também.
      if (m === M.VIDA && this.mic.length < K.MICROBIOS) {
        const cg = w.cargas, e = cg?.marca[i], c = e ? cg.colonias.find(o => o.viva && o.especie === e && o.celulas.includes(i)) : null;
        this.mic.push({ e: dona(w.solk[i]), sol: w.sol[i], carga: c ?? null, s: this.sHead });
      }
      this.biomassa += w.bio.intensidade(i);
    }
    if (w.cargas) w.cargas.marca[i] = 0;
    this.vazia(w, i);
  }
  vazia(w, i) {
    if (w.mat[i] !== M.AR) w.poreVersion++;
    w.mat[i] = M.AR; w.wat[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.anchor[i] = 0; w.flags[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.sol[i] = w.solk[i] = 0;
    w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
  }
  // Fecha a entrada de cor do passo (a fila guarda a cor média do que foi comido, na ordem).
  fecha() {
    if (!this.an) return;
    const L = this.fn.length, cheia = ((this.f1 + 1) % L) === this.f0;
    const k = cheia ? (this.f1 + L - 1) % L : this.f1;
    if (!cheia) { this.fn[k] = 0; this.f1 = (this.f1 + 1) % L; }
    const n = this.fn[k] + this.an;
    this.fr[k] = Math.round((this.fr[k] * this.fn[k] + this.ar) / n);
    this.fg[k] = Math.round((this.fg[k] * this.fn[k] + this.ag) / n);
    this.fb[k] = Math.round((this.fb[k] * this.fn[k] + this.ab) / n);
    this.fn[k] = n;
    this.an = this.ar = this.ag = this.ab = 0;
  }
  // Tira uma unidade do intestino: cor em this.sr/sg/sb, água devolvida (até a capacidade de m).
  sai(w, m) {
    this.fecha();
    const L = this.fn.length;
    while (this.f0 !== this.f1 && !this.fn[this.f0]) this.f0 = (this.f0 + 1) % L;
    if (this.f0 !== this.f1) { this.sr = this.fr[this.f0]; this.sg = this.fg[this.f0]; this.sb = this.fb[this.f0]; this.fn[this.f0]--; }
    else { this.sr = 96; this.sg = 70; this.sb = 52; }
    const a = Math.min(CAP[m], this.tripa ? Math.floor(this.agua / this.tripa) : 0);
    this.sbio = this.tripa ? Math.min(255, Math.floor(this.biomassa / this.tripa)) : 0;
    this.agua -= a; w.ledger.engolida -= a; this.biomassa -= this.sbio; this.tripa--;
    return a;
  }
  // Coprólito em bolotas: as bolotas são as células de um mosaico (centros sorteados numa grade de
  // passo 2 × BOLOTA); a borda de cada bolota é mais escura, o meio mais claro.
  bolota(w, x, y) {
    const s = 2 * K.BOLOTA, gx = Math.floor(x / s), gy = Math.floor(y / s);
    let d1 = 1e9, d2 = 1e9, h1 = 0;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const h = hash(w.seed, gx + k, gy + j, 232), px = (gx + k) * s + h % s, py = (gy + j) * s + (h >>> 8) % s;
      const d = (x - px) * (x - px) + (y - py) * (y - py);
      if (d < d1) { d2 = d1; d1 = d; h1 = h; } else if (d < d2) d2 = d;
    }
    const borda = (Math.sqrt(d2) - Math.sqrt(d1)) / 2;
    let f = borda < 1 ? 0.6 : borda < 2 ? 0.78 : 0.88;
    f += 0.1 * Math.max(0, 1 - Math.sqrt(d1) / K.BOLOTA);
    f *= 0.92 + ((h1 >>> 16) % 17) / 100;
    this.br = Math.min(255, Math.round(this.sr * f)); this.bg = Math.min(255, Math.round(this.sg * f)); this.bb = Math.min(255, Math.round(this.sb * f));
  }
  // Põe uma bolota de coprólito na célula i (vazia), tirada do intestino, com a parte dela da
  // biomassa engolida. C1 (B2): o micróbio engolido TRANSITO células antes (s: o ponto do caminho
  // desta bolota; a anécica, na boca, sem espera) sai vivo no lugar dela.
  defeca(w, S, i, x, y, s = Infinity) {
    const q = this.mic[0];
    if (q && q.s + K.TRANSITO <= s) { this.mic.shift(); this.viva(w, S, i, x, y, q); return; }
    const a = this.sai(w, M.COPROLITO);
    this.bolota(w, x, y);
    w.mat[i] = M.COPROLITO; w.wat[i] = a; w.anchor[i] = 1; w.flags[i] = 0;
    w.cr[i] = this.br; w.cg[i] = this.bg; w.cb[i] = this.bb;
    if (this.sbio) w.bio.definir(i, 1, this.sbio);
    w.poreVersion++; w.touch(x, y);
    S.depositado++;
  }
  // O micróbio q sai vivo na célula i, com os que vêm logo atrás dele da mesma colônia (até TORRAO):
  // um torrão em volta de i, pelas células do túnel ainda abertas (comidas e vazias; fora do túnel,
  // na boca da anécica, só i). O que não cabe volta para a frente da fila.
  viva(w, S, i, x, y, q) {
    const lote = [q], W = w.width;
    while (this.mic.length && lote.length < K.TORRAO && this.mic[0].e === q.e && this.mic[0].sol === q.sol && this.mic[0].carga === q.carga) lote.push(this.mic.shift());
    const cel = [i];
    if (this.marcar) for (let k = 0; k < cel.length && cel.length < lote.length; k++) for (const d of [1, -1, W, -W]) {
      const j = cel[k] + d, jx = j % W;
      if (j < 0 || j >= w.mat.length || jx < 1 || jx > W - 2 || !S.marca[j] || w.mat[j] !== M.AR || cel.includes(j)) continue;
      cel.push(j);
      if (cel.length >= lote.length) break;
    }
    for (let k = lote.length - 1; k >= cel.length; k--) this.mic.unshift(lote[k]);
    for (let k = 0; k < cel.length; k++) { const j = cel[k], jx = j % W; if (this.marcar) S.marca[j] = 0; this.vivaEm(w, S, j, jx, (j - jx) / W, lote[k]); }
  }
  // Um micróbio vivo na célula i: a carga que ainda agia sai como colônia nova dela (e age de novo
  // ali); o resto, como célula do recife presa no coprólito (o micélio e o Fusarium voltam a crescer).
  // Uma unidade do intestino, sem água (a colônia não guarda água) nem biomassa.
  vivaEm(w, S, i, x, y, q) {
    this.sai(w, M.AR); this.biomassa += this.sbio;
    S.depositado++; S.vivos++;
    const cg = w.cargas;
    if (q.carga && cg) {
      let c = this.novas.get(q.carga);
      if (!c) { c = cg.nova(w, q.e, q.sol, 'minhoca'); this.novas.set(q.carga, c); }
      cg.por(w, c, x, w.top + y);
      return;
    }
    w.mat[i] = M.VIDA; w.sol[i] = q.sol; w.solk[i] = q.e; w.wat[i] = 0; w.anchor[i] = 1; w.flags[i] = 0; w.vx[i] = w.vy[i] = 0;
    w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
    S.recife?.semear(w, i, q.e, q.sol, K.SEMEIA);
  }
  // ---------- Corpo na grade ----------
  // Leva o conteúdo solto (grão, água, gás) da célula i para a primeira célula vazia na direção
  // (ox, oy), passando pelo que também está solto; falso se bate em sólido preso.
  empurra(w, S, i, x, y, ox, oy, novo) {
    const W = w.width, H = w.height;
    for (let k = 1; k <= K.EMPURRA; k++) {
      const tx = Math.floor(x + 0.5 + ox * k), ty = Math.floor(y + 0.5 + oy * k);
      if (tx < 1 || tx > W - 2 || ty < 0 || ty > H - 2) return false;
      const j = ty * W + tx, m = w.mat[j];
      if (S.carimbo[j] === novo || m === M.CORPO) continue;
      if (m !== M.AR) { if (w.anchor[j] && !FLUIDO(m)) return false; continue; }
      w.mat[j] = w.mat[i]; w.wat[j] = w.wat[i]; w.cr[j] = w.cr[i]; w.cg[j] = w.cg[i]; w.cb[j] = w.cb[i];
      w.anchor[j] = w.anchor[i]; w.vx[j] = w.vx[i]; w.vy[j] = w.vy[i]; w.sol[j] = w.sol[i]; w.solk[j] = w.solk[i]; w.flags[j] = 0;
      w.bio.swap(i, j);
      this.empurrado(w, j);
      w.mat[i] = M.AR; w.wat[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.anchor[i] = 0; w.vx[i] = w.vy[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
      w.touch(x, y); w.touch(tx, ty);
      return true;
    }
    return false;
  }
  empurrado() {}
  // Pinta a célula i do corpo. Falso se ela não pode ser corpo (pedra, a outra minhoca).
  por(w, S, i, x, y, novo, ox, oy, hx, hy) {
    const m = w.mat[i];
    if (m === M.CORPO) return false;
    if (m !== M.AR) {
      if (m === M.PEDRA) return false;
      if (FLUIDO(m) || !w.anchor[i]) {
        // Solo úmido gruda no corpo: vai junto, para a frente; o resto é empurrado para a parede.
        const umido = CAP[m] && w.wat[i] * 100 >= CAP[m] * K.GRUDA;
        if (!(umido && this.empurra(w, S, i, x, y, hx, hy, novo)) && !this.empurra(w, S, i, x, y, ox, oy, novo)) this.engole(w, S, i);
      } else this.engole(w, S, i);
      if (w.mat[i] !== M.AR) return false;
    } else w.poreVersion++;
    w.mat[i] = M.CORPO; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0; w.vx[i] = w.vy[i] = 0; w.sol[i] = w.solk[i] = 0;
    return true;
  }
  // Desenha o corpo na posição atual: linha do corpo com um vértice a cada VERTICE células, cada
  // trecho varrido por linhas; cada célula pega a cor da textura em (u ao longo, linha pela distância
  // ao eixo dividida pela grossura); a borda da silhueta vira contorno. O que era corpo e não é mais
  // vira poro. Perto da região ativa (até REDESENHO células dela), a cada passo; o corpo inteiro, a
  // cada CHEIO passos (longe da câmera ninguém vê, e a física não roda lá).
  desenhar(w, S) {
    const tau = this.tau, novo = ++S.serial, mg = K.REDESENHO;
    this.cheio = this.contagem++ % K.CHEIO === 0;
    this.rx0 = w.ax - mg; this.ry0 = w.ay - mg; this.rx1 = w.ax + w.aw + mg; this.ry1 = w.ay + w.ah + mg;
    for (let j = 0; j <= NV; j++) {
      const u = Math.max(0, TW - j * DU);
      this.pos(this.sHead - D(u, tau));
      VX[j] = this.qx; VY[j] = this.qy; VU[j] = u; VK[j] = grossura(u, tau);
    }
    let n = 0;
    for (let j = 0; j < NV; j++) n = this.trecho(w, S, j, novo, n);
    const W = w.width;
    for (let k = 0; k < this.n; k++) {
      const i = this.corpo[k];
      if (S.carimbo[i] === novo || w.mat[i] !== M.CORPO || S.carimbo[i] !== this.atual) continue;
      const x = i % W, y = (i - x) / W;
      // Longe da região ativa, fora do passo cheio: fica como estava.
      if (!this.cheio && (x < this.rx0 || x >= this.rx1 || y < this.ry0 || y >= this.ry1)) {
        S.carimbo[i] = novo; if (n < MAXC) this.troca[n++] = i;
        continue;
      }
      w.mat[i] = M.AR; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.anchor[i] = 0; w.poreVersion++;
      w.touch(x, y);
    }
    const t = this.corpo; this.corpo = this.troca; this.troca = t;
    this.n = n; this.atual = novo;
    if (this.cheio) this.solta = false;
  }
  trecho(w, S, j, novo, n) {
    const W = w.width, H = w.height, ax = VX[j + 1], ay = VY[j + 1], bx = VX[j], by = VY[j];
    let hx = bx - ax, hy = by - ay;
    const L = Math.sqrt(hx * hx + hy * hy);
    if (L < 1e-6) return n;
    hx /= L; hy /= L;
    const mx = -hy * this.lado, my = hx * this.lado;
    let px = 0, py = 0, cunha = j > 0;
    if (cunha) {
      px = VX[j - 1] - bx; py = VY[j - 1] - by;
      const l = Math.sqrt(px * px + py * py);
      if (l < 1e-6) cunha = false; else { px /= l; py /= l; }
    }
    const R = K.MEIA, e = cunha ? K.CUNHA : 0;
    // Quadrilátero do trecho (com a cunha do lado de fora da curva, na ponta da cabeça).
    const qx = [ax - mx * R, ax + mx * R, bx + hx * e + mx * R, bx + hx * e - mx * R];
    const qy = [ay - my * R, ay + my * R, by + hy * e + my * R, by + hy * e - my * R];
    const y0 = Math.max(0, Math.ceil(Math.min(qy[0], qy[1], qy[2], qy[3]) - 0.5)), y1 = Math.min(H - 2, Math.floor(Math.max(qy[0], qy[1], qy[2], qy[3]) - 0.5));
    if (y0 > y1) return n;
    const xa = Math.max(1, Math.floor(Math.min(qx[0], qx[1], qx[2], qx[3]))), xb = Math.min(W - 2, Math.ceil(Math.max(qx[0], qx[1], qx[2], qx[3])));
    if (xa > xb) return n;
    if (!this.cheio && (xb < this.rx0 || xa >= this.rx1 || y1 < this.ry0 || y0 >= this.ry1)) return n;
    this.acorda(w, xa, y0, xb, y1);
    const du = 1 / K.ANEIS;
    for (let y = y0; y <= y1; y++) {
      const cy = y + 0.5;
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) & 3, ya = qy[k], yb = qy[k2];
        if ((cy < ya) === (cy < yb)) continue;
        const x = qx[k] + (cy - ya) / (yb - ya) * (qx[k2] - qx[k]);
        if (x < lo) lo = x; if (x > hi) hi = x;
      }
      const x0 = Math.max(1, Math.ceil(lo - 0.5)), x1 = Math.min(W - 2, Math.floor(hi - 0.5));
      for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5, rx = cx - ax, ry = cy - ay, al = rx * hx + ry * hy;
        if (al < 0) continue;
        let v = rx * mx + ry * my, u, kt;
        if (al >= L) {
          if (!cunha) continue;
          const sx = cx - bx, sy = cy - by;
          if (sx * px + sy * py >= 0) continue;
          u = VU[j]; kt = VK[j]; v = (v < 0 ? -1 : 1) * Math.sqrt(sx * sx + sy * sy);
        } else {
          const f = al / L;
          u = VU[j + 1] + f * (VU[j] - VU[j + 1]); kt = VK[j + 1] + f * (VK[j] - VK[j + 1]);
        }
        const dr = 1 / (K.ESPESSURA * kt), row = EIXO + v * dr, c = texel(u, row);
        if (!c) continue;
        const i = y * W + x, ci = S.carimbo[i];
        const ja = ci === novo;
        // C1 (B2b): a ponta perdida não é mais corpo; logo depois do corte, o pedaço fica como matéria
        // orgânica (morta) onde estava.
        if (u < this.corte) {
          if (this.solta && !ja && ci === this.atual && w.mat[i] === M.CORPO) {
            const h = humificar(w.cr[i], w.cg[i], w.cb[i]);
            w.mat[i] = M.ORGANICA; w.anchor[i] = 1; w.wat[i] = 0; w.cr[i] = h[0]; w.cg[i] = h[1]; w.cb[i] = h[2];
            w.poreVersion++; w.touch(x, y);
          }
          continue;
        }
        if (!ja && !(ci === this.atual && w.mat[i] === M.CORPO) && !this.por(w, S, i, x, y, novo, v < 0 ? -mx : mx, v < 0 ? -my : my, hx, hy)) continue;
        const borda = !texel(u + du, row) || !texel(u - du, row) || !texel(u, row + dr) || !texel(u, row - dr);
        if (borda) { w.cr[i] = CONTORNO[0]; w.cg[i] = CONTORNO[1]; w.cb[i] = CONTORNO[2]; }
        else { w.cr[i] = COR[c * 3]; w.cg[i] = COR[c * 3 + 1]; w.cb[i] = COR[c * 3 + 2]; }
        if (this.feridas.length) this.tingirFerida(w, u, i);
        if (!ja) { S.carimbo[i] = novo; if (n < MAXC) this.troca[n++] = i; }
      }
    }
    return n;
  }
  acorda(w, x0, y0, x1, y1) {
    const s = w.chunk;
    for (let cy = Math.floor(y0 / s); cy <= Math.floor(y1 / s); cy++)
      for (let cx = Math.floor(x0 / s); cx <= Math.floor(x1 / s); cx++) w.quiet[cy * w.cols + cx] = 0;
  }
  // ---------- Reflexos (J2) ----------
  // Raio do corpo na cabeça e o centro dela (em this.qx, this.qy).
  cabeca() { const r = this.raioCorpo(); this.pos(this.sHead - r); return r; }
  // Água ácida encostada na cabeça (a até MINHOCA_ACIDO células da borda do corpo): devolve a célula
  // dela (a primeira na ordem da varredura) ou -1. Só na região ativa (fora dela nada reage).
  acido(w) {
    const r = this.cabeca(), x0 = Math.floor(this.qx), y0 = Math.floor(this.qy), R = r + CG.MINHOCA_ACIDO, R2 = R * R;
    if (!w.inside(x0, y0)) return -1;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R2 || !w.inside(x0 + dx, y0 + dy)) continue;
      const i = w.index(x0 + dx, y0 + dy);
      if (ACIDA(w, i)) return i;
    }
    return -1;
  }
  // Muco: MUCO células de mucilagem no ar encostado no corpo, perto da cabeça.
  muco(w, S) {
    const r = this.cabeca(), x0 = Math.floor(this.qx), y0 = Math.floor(this.qy), R = r + 3;
    let n = 0;
    for (let d = r - 2; d <= R && n < CG.MUCO; d++) for (let k = 0; k < 64 && n < CG.MUCO; k++) {
      const a = (k * 37 & 63) * (VOLTA / 64), x = Math.floor(x0 + cos(a) * d), y = Math.floor(y0 + sen(a) * d);
      if (!w.inside(x, y) || w.mat[w.index(x, y)] !== M.AR) continue;
      const W = w.width, i = w.index(x, y);
      if (w.mat[i - 1] !== M.CORPO && w.mat[i + 1] !== M.CORPO && w.mat[i - W] !== M.CORPO && w.mat[i + W] !== M.CORPO) continue;
      paint(w, 'MUCILAGEM', x, y); n++;
    }
    S.muco += n;
  }
  // Estímulo na cabeça: água ácida (acido = true) ou explosão perto. Devolve true se reagiu.
  estimulo(w, S) {
    // Fora da fase (a endógica entre uma travessia e outra) não há corpo para reagir.
    if (!this.n) return false;
    const ia = this.acido(w);
    if (ia >= 0) {
      // Atingida de novo depois de DE_NOVO tiques do primeiro reflexo: morre.
      if (this.acidoT !== undefined && w.tick - this.acidoT >= CG.DE_NOVO) { this.morrer(w, S, 'ácido'); return true; }
      if (this.acidoT === undefined) {
        this.acidoT = w.tick; this.muco(w, S);
        this.recuar(w, S, ia % w.width, w.top + Math.floor(ia / w.width)); S.reflexos++;
        return true;
      }
    }
    const ex = S.explosoes;
    if (!ex.length) return false;
    const r = this.cabeca(), hx = this.qx, hy = this.qy;
    if (!w.inside(Math.floor(hx), Math.floor(hy))) return false;
    for (let k = 0; k < ex.length; k += 4) {
      const R = CG.EXPLO_R + r;
      if ((ex[k] - hx) ** 2 + (ex[k + 1] - hy) ** 2 > R * R) continue;
      this.recuar(w, S, ex[k], ex[k + 1]); S.reflexos++;
      return true;
    }
    return false;
  }
  // O corpo vira matéria orgânica (húmus fresco) onde está; o que está no intestino fica contado nele.
  morrer(w, S, causa) {
    this.limparTufo?.(w);
    const W = w.width;
    for (let k = 0; k < this.n; k++) {
      const i = this.corpo[k];
      if (w.mat[i] !== M.CORPO) continue;
      const c = humificar(w.cr[i], w.cg[i], w.cb[i]);
      w.mat[i] = M.ORGANICA; w.anchor[i] = 1; w.wat[i] = 0; w.cr[i] = c[0]; w.cg[i] = c[1]; w.cb[i] = c[2];
      w.poreVersion++; w.touch(i % W, w.top + Math.floor(i / W));
    }
    this.n = 0; this.estado = MORTA; this.causa = causa; S.mortas++;
  }
  // Nada além da própria minhoca à frente, no caminho de agora (ax, ay → direção dx, dy)?
  livre(w, S, ax, ay, dx, dy) {
    const W = w.width, H = w.height, nx = -dy, ny = dx;
    for (let d = K.TUNEL + 2; d <= K.TUNEL + 14; d += 4) for (let l = -K.TUNEL; l <= K.TUNEL; l += 9) {
      const x = Math.floor(ax + dx * d + nx * l), y = Math.floor(ay + dy * d + ny * l);
      if (x < 1 || x > W - 2 || y < 0 || y > H - 2) continue;
      const i = y * W + x;
      if (w.mat[i] === M.CORPO && S.carimbo[i] !== this.atual) return false;
    }
    return true;
  }
}

// ---------- Endógica ----------
const FORA = 0, CAVA = 1;
class Endogica extends Minhoca {
  constructor(S, w) {
    super(0, true, 1);
    this.estado = CAVA; this.timer = 0; this.passos = 0; this.aterrado = 0; this.avanco = 0; this.volta = 0;
    // C1 (B2): a endógica é um evento; na fase, fica fora até o solo molhar com a chuva (passo).
    // chuvaVista: o número da última chuva que já teve travessia.
    this.chuvaVista = 0; this.evento = false; this.travada = 0;
    // A primeira travessia começa do lado oposto ao da galeria da anécica (assim a anécica dá uma
    // volta antes de a endógica chegar à galeria dela).
    const a = S.anecica;
    this.dir = a ? (a.xBoca > w.width / 2 ? 1 : -1) : hash(w.seed, 0, 0, 233) & 1 ? 1 : -1;
    if (S.porEvento) { this.estado = FORA; this.timer = K.EVENTO_CHECA; return; }
    this.entrar(w, S, this.dir);
    // Já está dentro da fase quando a partida começa (a cabeça a INICIO células da borda).
    this.sBase += K.INICIO; this.sHead += K.INICIO;
    this.gerar(w, S, this.sHead + 2);
    this.fecha();
    this.desenhar(w, S);
  }
  raioCorpo() { return K.TUNEL; }
  // Recua RECUA células pelo próprio caminho (o túnel atrás ainda está aberto) e vira para o lado
  // contrário ao estímulo em (sx, sy). O trecho que ela abriu à frente fica aberto (ela saiu dele).
  recuar(w, S, sx, sy) {
    if (this.estado !== CAVA) return;
    this.pos(this.sHead - K.TUNEL);
    const hx = this.qx, hy = this.qy, tx = cos(this.rumo), ty = sen(this.rumo);
    this.tau = Math.max(0, this.tau - CG.RECUA / C);
    this.sHead = this.sBase + G(this.tau);
    this.fim = Math.max(this.ini + 2, Math.min(this.fim, Math.ceil(this.sHead) + 1));
    // O lado do estímulo (produto vetorial com o rumo); ela vira para o outro lado.
    const lado = tx * (sy - hy) - ty * (sx - hx) > 0 ? -1 : 1;
    this.alvo = this.rumo + lado * VOLTA / 4; this.passos = 0;
    this.desenhar(w, S);
    this.fecha();
  }
  // Entra pela borda (sentido dir: 1 = para a direita), noutra profundidade a cada volta. Evento (C1):
  // começa AVISO células fora da região ativa, na altura do meio dela (dentro da faixa).
  entrar(w, S, dir, evento = false, yPedido = -1) {
    const W = w.width, menor = evento && this.regiaoMenor(w);
    let x = dir > 0 ? K.ENTRADA : W - 1 - K.ENTRADA;
    if (menor) x = dir > 0 ? Math.max(x, w.ax - K.AVISO) : Math.min(x, w.ax + w.aw + K.AVISO);
    const borda = Math.max(1, Math.min(W - 2, Math.round(x))), h = hash(w.seed, this.volta++, 1, 233);
    let y = S.sup[borda] + K.FAIXA[0] + h % (K.FAIXA[1] - K.FAIXA[0]);
    if (menor) y = Math.max(S.sup[borda] + K.FAIXA[0], Math.min(S.sup[borda] + K.FAIXA[1], w.ay + (w.ah >> 1) + (h >>> 16) % 121 - 60));
    if (yPedido >= 0) y = yPedido;
    this.evento = evento;
    this.dir = dir; this.lado = dir; this.cruza = dir > 0 ? 0 : VOLTA / 2; this.rumo = this.alvo = this.cruza;
    const pre = Math.ceil(D(0, 0)) + K.ABERTO + 8;
    this.ini = 0; this.fim = pre;
    for (let k = 0; k <= pre; k++) { this.px[k & MASK] = x - dir * (pre - k); this.py[k & MASK] = y + 0.5; }
    this.tau = 0; this.sBase = pre - G(0); this.sHead = pre;
    this.aterrado = Math.floor(this.cauda() - K.ABERTO);
    this.passos = 0; this.n = 0; this.estado = CAVA; this.acidoT = undefined; this.travada = 0;
    this.feridas = []; this.corte = 0; this.solta = false; this.contraiAte = this.vibraAte = 0; this.campoT = undefined;
    // O que ficou vivo no intestino da travessia anterior sai primeiro, já no começo desta.
    for (const q of this.mic) q.s = -K.TRANSITO;
    this.novas.clear();
  }
  // Está atravessando a coluna x (com meia largura r)? Da cauda até `frente` células à frente da cabeça.
  cruzando(x, r, frente) {
    if (this.estado !== CAVA) return false;
    this.pos(this.sHead); const a = this.qx;
    this.pos(this.cauda()); const b = this.qx;
    let lo = Math.min(a, b) - K.TUNEL, hi = Math.max(a, b) + K.TUNEL;
    if (this.dir > 0) hi += frente; else lo -= frente;
    return x + r >= lo && x - r <= hi;
  }
  // A região ativa é menor que a fase (há borda de onde ela vem)?
  regiaoMenor(w) { return w.aw < w.width - 2 * K.AVISO; }
  passo(w, S) {
    if (this.estado === FORA) {
      this.timer -= K.PERIODO;
      if (this.timer > 0) return;
      const c = w.clima;
      if (!S.porEvento || !c) { this.entrar(w, S, -this.dir); return; }
      // C1 (B2): só depois de uma chuva nova, com o solo molhado; no veranico, não vem.
      this.timer = K.EVENTO_CHECA;
      if (c.chuvasN <= this.chuvaVista || c.molhado() < K.EVENTO_UMIDO) return;
      if (hash(w.seed, w.tick, 7, 237) % 256 >= K.EVENTO_CHANCE) return;
      this.chuvaVista = c.chuvasN;
      this.entrar(w, S, hash(w.seed, w.tick, 8, 237) & 1 ? 1 : -1, true);
      return;
    }
    this.pos(this.sHead);
    this.moveu = this.livre(w, S, this.qx, this.qy, cos(this.rumo), sen(this.rumo));
    if (!this.moveu) {
      // Evento travado fora da vista (a cabeça fora da região) por TRAVA tiques: some.
      this.travada += K.PERIODO;
      if (this.evento && this.travada >= K.TRAVA && !w.inside(Math.floor(this.qx), Math.floor(this.qy))) this.sumir(w, S);
      return;
    }
    this.travada = 0;
    // C1 (B2b): contraída (ferida), fica parada; ferida, anda mais devagar.
    const ritmo = this.ritmo(w);
    if (this.contraiAte > w.tick) return;
    const antes = this.sHead;
    this.tau += K.PERIODO * ritmo;
    this.sHead = this.sBase + G(this.tau);
    this.gerar(w, S, this.sHead + 2);
    this.desenhar(w, S);
    this.aterrar(w, S);
    this.fecha();
    if (!(this.evento && this.aviso(w, S))) this.perturbar(w, S, this.sHead - antes);
    // Saiu inteira pelo outro lado (até o aterro, que vem ABERTO atrás da cauda)?
    this.pos(this.aterrado);
    if (this.dir > 0 ? this.qx > w.width + K.MEIA : this.qx < -K.MEIA) { this.estado = FORA; this.timer = S.porEvento ? K.EVENTO_CHECA : K.PAUSA; this.n = 0; return; }
    // Evento: passou da outra borda da região (a cauda SAI células além dela): some.
    if (this.evento && this.regiaoMenor(w)) {
      this.pos(this.cauda());
      if (this.dir > 0 ? this.qx > w.ax + w.aw + K.SAI : this.qx < w.ax - K.SAI) this.sumir(w, S);
    }
  }
  // Some da fase (longe da câmera): o corpo vira poro e o túnel inteiro se fecha em coprólito, com o
  // que está no intestino (o que sobrar fica nele, para a próxima travessia).
  sumir(w, S) {
    const W = w.width;
    for (let k = 0; k < this.n; k++) {
      const i = this.corpo[k];
      if (w.mat[i] !== M.CORPO || S.carimbo[i] !== this.atual) continue;
      w.mat[i] = M.AR; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.anchor[i] = 0; w.poreVersion++;
      w.touch(i % W, Math.floor(i / W));
    }
    this.n = 0;
    for (let a = this.aterrado + 1; a <= Math.floor(this.sHead); a++) { this.fatia(w, S, a); this.aterrado = a; }
    this.estado = FORA; this.timer = K.EVENTO_CHECA; this.evento = false;
  }
  // Evento (C1): ela vem de fora da região. Enquanto a cabeça está a até AVISO células da borda, a
  // tela treme (mais forte quanto mais perto) e, na borda daquele lado, grãos pulam do chão dos poros
  // e cai poeira do teto. Verdadeiro enquanto avisa (lá dentro, perturbar).
  aviso(w, S) {
    this.pos(this.sHead - K.TUNEL);
    const borda = this.dir > 0 ? w.ax : w.ax + w.aw - 1, dist = this.dir > 0 ? borda - this.qx : this.qx - borda;
    if (dist <= 0) return false;
    if (dist > K.AVISO) return true;
    const perto = 1 - dist / K.AVISO, hy = Math.floor(this.qy);
    if (w.parts && w.tick % K.AVISO_TIQUES < K.PERIODO) {
      w.parts.flashes.push({ x: borda, y: hy, energia: Math.round(K.TREMOR * (0.35 + 0.65 * perto)), tique: w.tick, tremor: true });
      if (w.parts.flashes.length > 16) w.parts.flashes.shift();
    }
    const h = hash(w.seed, w.tick, this.fim, 238);
    if (!w.parts || h % 256 >= K.AVISO_GRAOS * perto) return true;
    // Uma coluna perto da borda, na altura dela: o chão de um poro (o grão pula) e o teto (cai poeira).
    const x = borda + this.dir * (2 + (h >>> 8) % 48), y0 = Math.max(w.ay + 1, Math.min(w.ay + w.ah - 2, hy - 2 * K.TUNEL + (h >>> 14) % (4 * K.TUNEL)));
    if (!w.inside(x, y0) || x < 1 || x > w.width - 2) return true;
    let chao = false, teto = false;
    for (let y = y0, i = w.index(x, y0); y < Math.min(w.ay + w.ah - 1, y0 + 60) && !(chao && teto); y++, i += w.width) {
      const m = w.mat[i], acima = w.mat[i - w.width], abaixo = w.mat[i + w.width];
      if (m === M.AR || m === M.CORPO || FLUIDO(m) || m === M.PEDRA) continue;
      if (!teto && abaixo === M.AR) {
        teto = true;
        const r = w.cr[i], g = w.cg[i], b = w.cb[i];
        release(w, x, y, K.SOLTA_R);
        w.parts.esporos(w, x, y + 1, r, g, b, K.POEIRA);
      }
      if (!chao && acima === M.AR && !w.anchor[i]) {
        chao = true;
        w.parts.lift(w, x, y, ((h >>> 20) % 161) - 80, -K.PULO[0] - (h >>> 24) % K.PULO[1]);
      }
    }
    return true;
  }
  // Abre o caminho até a posição `ate`: um passo de uma célula por vez, virando aos poucos para o
  // rumo escolhido; a boca come o solo à frente.
  gerar(w, S, ate) {
    while (this.fim < ate) {
      if (++this.passos >= K.RUMO) { this.passos = 0; this.escolher(w, S); }
      const d = angdif(this.alvo, this.rumo);
      this.rumo += Math.max(-GIRO, Math.min(GIRO, d));
      const a = this.fim & MASK, b = (this.fim + 1) & MASK, dx = cos(this.rumo), dy = sen(this.rumo);
      this.px[b] = this.px[a] + dx; this.py[b] = this.py[a] + dy;
      this.fim++;
      if (this.fim - this.ini >= RING - 1) this.ini = this.fim - RING + 2;
      // O disco que a boca come fica atrás da ponta: a frente dele é a ponta da cabeça.
      const c = this.fim - K.TUNEL + 2;
      if (c - 1 < this.ini) continue;
      const pc = c & MASK, pa = (c - 1) & MASK;
      this.cavar(w, S, this.px[pc], this.py[pc], this.px[pc] - this.px[pa], this.py[pc] - this.py[pa]);
    }
  }
  // Come o disco de raio TUNEL em volta do ponto, só a parte nova (à frente do ponto anterior).
  cavar(w, S, x, y, dx, dy) {
    const W = w.width, H = w.height, R = K.TUNEL, R2 = R * R + R;
    const cx = Math.floor(x), cy = Math.floor(y);
    for (let oy = -R; oy <= R; oy++) {
      const yy = cy + oy;
      if (yy < 0 || yy > H - 2) continue;
      for (let ox = -R; ox <= R; ox++) {
        const xx = cx + ox;
        if (xx < 1 || xx > W - 2) continue;
        const rx = xx + 0.5 - x, ry = yy + 0.5 - y;
        if (rx * rx + ry * ry > R2) continue;
        const bx = rx + dx, by = ry + dy;
        if (bx * bx + by * by <= R2) continue;
        const i = yy * W + xx, m = w.mat[i];
        if (m === M.AR || m === M.PEDRA || m === M.CORPO || FLUIDO(m)) continue;
        this.engole(w, S, i);
        w.touch(xx, yy);
      }
    }
  }
  // Escolhe o rumo (a cada RUMO células): olha à frente em cinco direções, até DESVIO do rumo da
  // travessia, e pesa matéria orgânica, umidade, luz, pedra e raiz.
  escolher(w, S) {
    const x0 = this.px[this.fim & MASK], y0 = this.py[this.fim & MASK];
    if (this.reto || x0 < 1 || x0 > w.width - 2) { this.alvo = this.cruza; return; }
    this.campo(w, S, x0, y0);
    const passo = GIRO * K.RUMO / 2;
    let melhor = -Infinity, alvo = this.rumo;
    for (let k = -2; k <= 2; k++) {
      const r = this.rumo + k * passo;
      if (Math.abs(angdif(r, this.cruza)) > DESVIO) continue;
      let v = k ? 0 : K.PESOS.RETO;
      for (const d of K.OLHA) v += this.avaliar(w, S, x0 + cos(r) * d, y0 + sen(r) * d);
      // C1 (B2b): o faro olha num leque mais aberto (LEQUE por passo do rumo) para decidir o lado; a
      // curva continua a mesma (o rumo escolhido é r).
      const rf = this.rumo + k * LEQUE;
      for (const d of K.OLHA) v += this.faro(Math.floor(x0 + cos(rf) * d), Math.floor(y0 + sen(rf) * d), S, w);
      v += (hash(w.seed, this.fim, k + 2, 234) % 100) * K.PESOS.ACASO / 100;
      if (v > melhor) { melhor = v; alvo = r; }
    }
    this.alvo = alvo;
  }
  avaliar(w, S, x, y) {
    const W = w.width, H = w.height, ix = Math.floor(x), iy = Math.floor(y), Q = K.PESOS;
    if (ix < 1 || ix > W - 2 || iy < 1 || iy > H - 2) return 0;
    let v = 0;
    for (const [dx, dy] of CRUZ) {
      const xx = Math.min(W - 2, Math.max(1, ix + dx)), yy = Math.min(H - 2, Math.max(1, iy + dy)), i = yy * W + xx, m = w.mat[i];
      if (m === M.ORGANICA) v += Q.ORGANICA;
      else if (m === M.COPROLITO) v += Q.COPROLITO;
      else if (m === M.VIDA) v += COME.has(dona(w.solk[i])) ? Q.FUNGO : Q.ORGANICA / 2;
      else if (ACIDA(w, i)) v -= Q.BLOQUEIO;
      else if (m === M.AR || m === M.GAS) v -= Q.ABERTO;
      else if (m === M.COMPACTADO) v -= Q.DURO;
      else if (MINERAL(m)) v -= Q.MINERAL;
      else if (m === M.RAIZ) v -= Q.RAIZ;
      else if (m === M.PEDRA || (m === M.CORPO && S.carimbo[i] !== this.atual)) v -= Q.BLOQUEIO;
      if (CAP[m]) { const f = w.wat[i] / CAP[m]; v += Q.UMIDO * f; if (f < K.SECO / 100) v -= Q.SECO; }
    }
    const fundo = iy - S.sup[ix], vibra = this.vibraAte > w.tick, topo = vibra ? K.VIBRA_FAIXA : K.FAIXA[0];
    if (fundo < topo) v -= Q.FAIXA * (topo - fundo) / 50;
    if (fundo > K.FAIXA[1]) v -= Q.FAIXA * (fundo - K.FAIXA[1]) / 50;
    // Vibração: sobe (a luz pesa menos: ela foge do que vibra embaixo).
    if (vibra) v += Q.SOBE * (K.FAIXA[1] - fundo) / K.FAIXA[1];
    return v - Q.LUZ * S.luz(ix, iy) * (vibra ? K.VIBRA_LUZ / 100 : 1);
  }
  // C1 (B2b): o campo em volta da cabeça (o faro), em blocos de CAMPO células até CAMPO_R dela, refeito
  // a cada CAMPO_T tiques (amostra a cada CAMPO_PASSO). Cada bloco pode ser fonte de um ou mais tipos
  // (FARO): o que repele (químico: grânulo de adubo ou água ácida; calor: chama ou brasa; sem ar; seco;
  // compactado) e o que atrai (comida: matéria orgânica, palha, coprólito; fungo que ela come; solo
  // encharcado). this.fontes[k]: os centros dos blocos do tipo k.
  campo(w, S, x0, y0) {
    if (this.campoT !== undefined && w.tick - this.campoT < K.CAMPO_T) return;
    this.campoT = w.tick;
    const B = K.CAMPO, nb = Math.ceil(K.CAMPO_R / B), W = w.width, H = w.height, an = S.anoxia, Z = K.FARO;
    const topo = this.vibraAte > w.tick ? K.VIBRA_FAIXA : K.FAIXA[0];
    const bx0 = Math.floor(x0 / B) - nb, by0 = Math.floor(y0 / B) - nb, n = 2 * nb + 1;
    const fontes = this.fontes = FARO.map(() => []);
    for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++) {
      let quim = 0, calor = 0, anox = 0, comida = 0, fungo = 0, duro = 0, solo = 0, amostras = 0, umido = 0;
      const xa = (bx0 + bx) * B, ya = (by0 + by) * B;
      for (let y = ya; y < ya + B; y += K.CAMPO_PASSO) {
        if (y < 1 || y > H - 2) continue;
        for (let x = xa; x < xa + B; x += K.CAMPO_PASSO) {
          if (x < 1 || x > W - 2) continue;
          const i = y * W + x, m = w.mat[i];
          amostras++;
          if (m === M.SUPERFOSFATO || m === M.CALCARIO || ACIDA(w, i)) quim++;
          else if (w.fire?.heat[i] || w.fire?.fuel[i]) calor++;
          else if (an && an.visitas[i] >= P.ANOX_VISITAS) { anox++; continue; }
          if (m === M.ORGANICA || m === M.COPROLITO) comida++;
          else if (m === M.VIDA && COME.has(dona(w.solk[i]))) fungo++;
          else if (m === M.COMPACTADO) duro++;
          else if (CAP[m] && m !== M.CORPO && m !== M.VIDA) { solo++; umido += w.wat[i] / CAP[m]; }
        }
      }
      if (!amostras) continue;
      const cx = xa + (B >> 1), cy = ya + (B >> 1), u = solo ? umido / solo : 1;
      // O que atrai só conta dentro da faixa dela (a palha da superfície é da anécica).
      const naFaixa = cy - S.sup[Math.max(0, Math.min(W - 1, cx))] >= topo;
      if (quim) fontes[0].push(cx, cy);
      if (calor) fontes[1].push(cx, cy);
      if (anox) fontes[2].push(cx, cy);
      if (2 * solo >= amostras && u * 100 < K.SECO) fontes[3].push(cx, cy);
      if (2 * duro >= amostras) fontes[4].push(cx, cy);
      if (!naFaixa) continue;
      if (comida * 100 >= amostras * Z.COMIDA_MIN) fontes[5].push(cx, cy);
      if (fungo) fontes[6].push(cx, cy);
      if (2 * solo >= amostras && u * 100 >= Z.UMIDO_MIN) fontes[7].push(cx, cy);
    }
  }
  // O faro no ponto (x, y): para cada tipo, a fonte mais perto, com peso que cai até zero no raio do
  // tipo (FARO_R para o que repele, CALOR_R para o calor, CHEIRO_R para o que atrai); repele negativo,
  // atrai positivo.
  faro(x, y, S, w) {
    const F = this.fontes;
    if (!F) return 0;
    // Acima do topo da faixa, só o que repele (a comida não a tira da faixa).
    const acima = y - S.sup[Math.max(0, Math.min(w.width - 1, x))] < (this.vibraAte > w.tick ? K.VIBRA_FAIXA : K.FAIXA[0]);
    let v = 0;
    for (let k = 0; k < FARO.length; k++) {
      const f = F[k];
      if (!f.length) continue;
      const [peso, R] = FARO[k];
      if (acima && peso > 0) continue;
      let d2 = R * R;
      for (let j = 0; j < f.length; j += 2) { const dx = f[j] - x, dy = f[j + 1] - y, q = dx * dx + dy * dy; if (q < d2) d2 = q; }
      if (d2 < R * R) v += peso * (1 - Math.sqrt(d2) / R);
    }
    return v;
  }
  // Atrás da cauda (ABERTO células depois dela), o túnel se fecha: cada célula que ela comeu, ainda
  // vazia, recebe uma bolota de coprólito tirada do intestino.
  aterrar(w, S) {
    const alvo = Math.floor(this.cauda() - K.ABERTO);
    for (let a = this.aterrado + 1; a <= alvo; a++) { this.fatia(w, S, a); this.aterrado = a; }
  }
  fatia(w, S, a) {
    if (a < this.ini || a > this.fim) return;
    const W = w.width, H = w.height, R = K.TUNEL + K.ALARGA, R2 = R * R + R;
    this.pos(a); this.tangente(a);
    const x0 = this.qx, y0 = this.qy, tx = this.tx, ty = this.ty;
    if (x0 < -R || x0 > W + R) return;
    const cx = Math.floor(x0), cy = Math.floor(y0);
    for (let oy = -R; oy <= R; oy++) {
      const y = cy + oy;
      if (y < 0 || y > H - 2) continue;
      for (let ox = -R; ox <= R; ox++) {
        const x = cx + ox;
        if (x < 1 || x > W - 2) continue;
        const rx = x + 0.5 - x0, ry = y + 0.5 - y0, al = rx * tx + ry * ty;
        if (al > 1 || al <= -1 || rx * rx + ry * ry > R2) continue;
        const i = y * W + x;
        if (!S.marca[i]) continue;
        // A água (da chuva) que entrou no túnel aberto vai junto no coprólito (o intestino a leva).
        if (w.mat[i] === M.AGUA && this.tripa) this.engole(w, S, i);
        if (w.mat[i] !== M.AR) { if (w.mat[i] !== M.CORPO) S.marca[i] = 0; continue; }
        if (!this.tripa) return;
        S.marca[i] = 0;
        this.defeca(w, S, i, x, y, a);
      }
    }
  }
  // Ela é lenta e enorme: perto da câmera (na região ativa), solta torrões da parede (que caem
  // como partículas), levanta poeira e treme a tela de leve.
  perturbar(w, S, ds) {
    this.pos(this.sHead - K.TUNEL);
    const hx = Math.floor(this.qx), hy = Math.floor(this.qy);
    if (!w.inside(hx, hy)) { this.avanco = 0; return; }
    if (w.parts && w.tick % K.TREMOR_TIQUES < K.PERIODO) {
      w.parts.flashes.push({ x: hx, y: hy, energia: K.TREMOR, tique: w.tick, tremor: true });
      if (w.parts.flashes.length > 16) w.parts.flashes.shift();
    }
    this.avanco += ds;
    if (this.avanco < K.SOLTA) return;
    this.avanco -= K.SOLTA;
    // Um ponto da parede de cima (o teto cai), a uma distância sorteada atrás da cabeça.
    const h = hash(w.seed, w.tick, this.fim, 235), atras = K.TUNEL + h % (4 * K.TUNEL);
    this.pos(this.sHead - atras); this.tangente(Math.floor(this.sHead - atras));
    let nx = -this.ty, ny = this.tx;
    if (ny > 0) { nx = -nx; ny = -ny; }
    for (let d = K.TUNEL - 2; d <= K.TUNEL + 6; d++) {
      const x = Math.floor(this.qx + nx * d), y = Math.floor(this.qy + ny * d);
      if (!w.inside(x, y) || x < 1 || x > w.width - 2) return;
      const i = w.index(x, y), m = w.mat[i];
      if (m === M.AR || m === M.CORPO || FLUIDO(m)) continue;
      if (m === M.PEDRA) return;
      const r = w.cr[i], g = w.cg[i], b = w.cb[i];
      release(w, x, y, K.SOLTA_R);
      if (w.parts) {
        w.parts.esporos(w, x, y + 1, r, g, b, K.POEIRA);
        const v = (h >>> 12) % 161 - 80;
        w.parts.lift(w, x, y, v, 40);
      }
      return;
    }
  }
}

// ---------- Anécica ----------
// C1 (B2): BOCA = parada perto da boca no temporal; ESTIVA = enrolada no fundo, na seca.
const SOBE = 0, PUXA = 1, DESCE = 2, ESPERA = 3, BOCA = 4, ESTIVA = 5;
class Anecica extends Minhoca {
  constructor(S, w, trilha, raio) {
    super(1, false, 1);
    this.S = S; this.raio = raio;
    // Caminho fixo: a linha do centro da galeria (do gerador), de baixo (bem abaixo do fundo da
    // fase, onde fica o resto do corpo) para cima (acima da boca), uma célula por ponto.
    const pts = [];
    const n = trilha.length / 2, xb = trilha[trilha.length - 2], yb = trilha[trilha.length - 1];
    pts.push(xb, yb + Math.ceil(D(0, 0)) + K.FUNDO + 200);
    for (let k = n - 1; k >= 0; k--) pts.push(trilha[2 * k], trilha[2 * k + 1]);
    pts.push(trilha[0], trilha[1] - K.FORA - 3 * K.TUFO_R - 40);
    let k = 0;
    this.px[0] = pts[0] + 0.5; this.py[0] = pts[1] + 0.5;
    let sobra = 0;
    for (let p = 2; p < pts.length; p += 2) {
      const ax = pts[p - 2], ay = pts[p - 1], bx = pts[p], by = pts[p + 1], L = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
      let t = 1 - sobra;
      while (t <= L) { k++; this.px[k] = ax + (bx - ax) * t / L + 0.5; this.py[k] = ay + (by - ay) * t / L + 0.5; t += 1; }
      sobra = L - (t - 1);
    }
    this.ini = 0; this.fim = k;
    this.xBoca = trilha[0];
    const topo = S.sup[Math.max(0, Math.min(w.width - 1, this.xBoca))];
    this.sTopo = this.fim; this.sFundo = 0;
    for (let a = 0; a <= this.fim; a++) if (this.py[a] <= topo - K.FORA) { this.sTopo = a; break; }
    for (let a = 0; a <= this.fim; a++) if (this.py[a] <= topo + K.FUNDO) { this.sFundo = a; break; }
    // C1 (B2): onde ela fica parada de dia (REPOUSO abaixo da superfície) e no temporal (perto da boca).
    this.sRepouso = this.sBoca = this.sTopo;
    for (let a = 0; a <= this.fim; a++) if (this.py[a] <= topo + K.REPOUSO) { this.sRepouso = a; break; }
    for (let a = 0; a <= this.fim; a++) if (this.py[a] <= topo + K.BOCA_FICA) { this.sBoca = a; break; }
    this.fuga = -1;
    let s0 = this.sFundo;
    for (let a = 0; a <= this.fim; a++) if (this.py[a] <= topo + K.INICIO_ANEC) { s0 = a; break; }
    this.topo = topo;
    this.tau = 0; this.sBase = s0 - G(0); this.sHead = s0;
    this.estado = SOBE; this.timer = 0;
    // Palha: carga (cores e água) e o tufo desenhado na boca; o pedaço sendo arrastado.
    this.carga = 0; this.cargaAgua = 0; this.cr = new Uint8Array(K.PALHA_N); this.cg = new Uint8Array(K.PALHA_N); this.cb = new Uint8Array(K.PALHA_N);
    this.tufo = []; this.tufoMarca = 0; this.pedaco = null; this.tentou = new Set(); this.puxada = 0;
    this.desenhar(w, S);
  }
  // C1 (B2): o que ela quer com o tempo que faz. 'puxar': subir e puxar palha (à noite, solo
  // molhado); 'boca': ficar perto da boca (temporal); 'estiva': enrolar no fundo (seca); 'baixo':
  // ficar parada no repouso. Sem clima (bancadas antigas), puxa sempre, como antes.
  vontade(w) {
    const c = w.clima;
    if (this.fuga > w.tick) return 'fuga';
    if (!c) return 'puxar';
    // A endógica vem atravessar a galeria: desce ao fundo e espera ela passar.
    if (this.S.endogica?.cruzando(this.xBoca, this.raio, K.FOGE)) return 'fuga';
    const m = c.molhado();
    if (m < K.ESTIVA) return 'estiva';
    // C1 (B2b): adubo, fogo ou ácido na boca: não sobe. Vibração: sobe para perto da boca.
    if (this.evita(w)) return 'baixo';
    if (this.vibraAte > w.tick) return 'boca';
    if (c.chuvaEm(this.xBoca) === CHUVA.TEMPORAL) return 'boca';
    return c.sol(w) === 0 && m >= K.ANEC_UMIDO ? 'puxar' : 'baixo';
  }
  // Grânulo de adubo, calor ou água ácida a até EVITA_R da boca (refeito a cada CAMPO_T tiques).
  evita(w) {
    if (this.evitaT !== undefined && w.tick - this.evitaT < K.CAMPO_T) return this.evitou;
    this.evitaT = w.tick; this.evitou = false;
    const R = K.EVITA_R, x0 = this.xBoca, y0 = this.topo, W = w.width;
    for (let y = y0 - R; y <= y0 + R && !this.evitou; y += 2) for (let x = x0 - R; x <= x0 + R; x += 2) {
      if (x < 1 || x > W - 2 || y < 1 || y > w.height - 2) continue;
      const i = y * W + x, m = w.mat[i];
      if (m === M.SUPERFOSFATO || m === M.CALCARIO || w.fire?.heat[i] || ACIDA(w, i)) { this.evitou = true; break; }
    }
    return this.evitou;
  }
  alvo(quer) { return quer === 'puxar' ? this.sTopo : quer === 'boca' ? this.sBoca : quer === 'estiva' || quer === 'fuga' ? this.sFundo : this.sRepouso; }
  passo(w, S) {
    this.moveu = false;
    // C1 (B2b): contraída (ferida), fica parada; ferida, anda mais devagar.
    const ritmo = this.ritmo(w);
    if (this.contraiAte > w.tick) return;
    const quer = this.vontade(w), semClima = !w.clima;
    if (this.estado === PUXA) {
      this.timer -= K.PERIODO;
      this.puxar(w, S);
      this.defecarNaBoca(w, S);
      this.desenharTufo(w, S);
      if (this.timer <= 0 || quer !== 'puxar') { this.estado = DESCE; this.sDesce = this.sHead; this.pedaco = null; this.puxou = true; }
      return;
    }
    // Como antes (sem clima): depois de puxar, desce até o fundo e espera ESPERA tiques.
    if (semClima && this.estado === ESPERA) {
      this.timer -= K.PERIODO;
      if (this.timer <= 0) { this.estado = SOBE; this.timer = 0; this.puxou = false; }
      return;
    }
    // Depois de puxar, desce ao repouso (ou ao fundo, sem clima) antes de subir de novo.
    const alvo = this.puxou && quer === 'puxar' ? (semClima ? this.sFundo : this.sRepouso) : this.alvo(quer);
    if (this.sHead < alvo - 1) {
      this.estado = SOBE;
      this.pos(this.sHead);
      // A endógica atravessando a galeria: espera ela passar; se demorar, desce e espera lá embaixo.
      if (!this.livre(w, S, this.qx, this.qy, 0, -1)) {
        this.timer += K.PERIODO;
        if (this.timer >= K.ESPERA) { this.fuga = w.tick + K.ESPERA; this.sDesce = this.sHead; this.timer = 0; }
        return;
      }
      this.timer = 0;
      this.tau += K.PERIODO * ritmo; this.mover(w, S);
      if (this.sHead >= alvo - 1 && alvo === this.sTopo) { this.estado = PUXA; this.timer = K.PUXA; this.pedaco = null; this.tentou.clear(); }
    } else if (this.sHead > alvo + 1) {
      if (this.estado !== DESCE) { this.estado = DESCE; this.sDesce = this.sHead; }
      this.tau -= K.PERIODO * ritmo; this.mover(w, S);
      if (this.carga && this.sDesce - this.sHead >= K.PALHA_SOLTA) this.largar(w, S);
    } else {
      // Chegou: fica (no fundo, enrolada na seca; perto da boca no temporal).
      if (this.carga) this.largar(w, S);
      if (this.puxou) { this.puxou = false; if (semClima) { this.estado = ESPERA; this.timer = K.ESPERA; return; } }
      this.estado = quer === 'estiva' ? ESTIVA : quer === 'boca' ? BOCA : ESPERA;
    }
  }
  raioCorpo() { return this.raio; }
  // Recua: desce a galeria (de onde estiver subindo ou puxando) e fica lá um tempo.
  recuar(w) {
    if (this.estado !== SOBE && this.estado !== PUXA && this.estado !== BOCA) return;
    this.estado = DESCE; this.sDesce = this.sHead; this.pedaco = null; this.timer = 0;
    if (w) this.fuga = w.tick + K.ESPERA;
  }
  mover(w, S) {
    this.moveu = true;
    this.limparTufo(w);
    this.sHead = this.sBase + G(this.tau);
    this.desenhar(w, S);
    this.fecha();
    if (this.carga) this.desenharTufo(w, S);
  }
  // O que ela empurra contra a parede vira reboco: coprólito preso (a galeria fica revestida).
  empurrado(w, j) {
    const m = w.mat[j];
    if (FLUIDO(m)) return;
    w.mat[j] = M.COPROLITO; w.anchor[j] = 1;
    w.cr[j] = Math.round(w.cr[j] * 0.85); w.cg[j] = Math.round(w.cg[j] * 0.85); w.cb[j] = Math.round(w.cb[j] * 0.85);
  }
  limparTufo(w) {
    for (const i of this.tufo) if (w.mat[i] === M.ORGANICA && this.S.carimbo[i] === this.tufoMarca) { w.mat[i] = M.AR; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.anchor[i] = 0; w.poreVersion++; }
    this.tufo.length = 0;
  }
  // A palha carregada fica na ponta da cabeça (tufo): orgânica presa, sem água (a água da carga está
  // em ledger.engolida), reconhecida pelo carimbo do tufo.
  desenharTufo(w, S) {
    this.limparTufo(w);
    if (!this.carga) return;
    const W = w.width, H = w.height;
    this.pos(this.sHead); const x0 = this.qx, y0 = this.qy - K.TUFO_R * 0.6;
    let k = 0;
    this.tufoMarca = ++S.serial;
    for (const [dx, dy] of TUFO) {
      if (k >= this.carga) break;
      const x = Math.floor(x0 + dx), y = Math.floor(y0 + dy);
      if (x < 1 || x > W - 2 || y < 0 || y > H - 2) continue;
      const i = y * W + x;
      if (w.mat[i] !== M.AR) continue;
      w.mat[i] = M.ORGANICA; w.anchor[i] = 1; w.wat[i] = 0; S.carimbo[i] = this.tufoMarca;
      w.cr[i] = this.cr[k]; w.cg[i] = this.cg[k]; w.cb[i] = this.cb[k];
      w.poreVersion++; w.touch(x, y);
      this.tufo.push(i); k++;
    }
  }
  // Puxa a palha: o pedaço mais perto da boca é arrastado, uma célula por vez, até a boca; o que
  // chega na boca entra na carga.
  puxar(w, S) {
    if (this.carga >= K.PALHA_N) return;
    const W = w.width, xb = this.xBoca;
    if (!this.pedaco) this.pedaco = this.acharPalha(w, S);
    if (!this.pedaco) return;
    const set = this.pedaco, dir = Math.sign(xb - this.cx);
    // Entra na carga o que já está na boca.
    for (const i of [...set]) {
      const x = i % W;
      if (Math.abs(x - xb) > this.raio || this.carga >= K.PALHA_N) continue;
      if (w.mat[i] !== M.ORGANICA) { set.delete(i); continue; }
      this.cr[this.carga] = w.cr[i]; this.cg[this.carga] = w.cg[i]; this.cb[this.carga] = w.cb[i];
      this.carga++; this.cargaAgua += w.wat[i]; w.ledger.engolida += w.wat[i]; this.puxada++;
      this.vazia(w, i); w.touch(x, (i - x) / W);
      set.delete(i);
    }
    if (!set.size || this.carga >= K.PALHA_N) { this.pedaco = null; return; }
    // Arrasta o resto uma célula para a boca, inteiro (de lado, ou subindo um degrau do chão); se
    // o pedaço trava, vêm só as células da ponta, uma a uma (a palha se desfia).
    for (const dy of [0, -1]) {
      const d = dir + dy * W;
      let pode = true;
      for (const i of set) { const j = i + d; if (w.mat[i] !== M.ORGANICA || (!set.has(j) && w.mat[j] !== M.AR)) { pode = false; break; } }
      if (!pode) continue;
      const lista = [...set].sort((a, b) => d > 0 ? b - a : a - b), novo = new Set();
      for (const i of lista) { this.passa(w, i, i + d); novo.add(i + d); }
      this.pedaco = novo; this.cx += dir;
      return;
    }
    const ponta = [...set].sort((a, b) => Math.abs(a % W - xb) - Math.abs(b % W - xb) || a - b).slice(0, K.FIOS);
    let andou = false;
    for (const i of ponta) for (const d of [dir, dir - W, dir + W]) {
      const j = i + d;
      if (w.mat[j] !== M.AR) continue;
      this.passa(w, i, j); set.delete(i); set.add(j); andou = true;
      break;
    }
    if (!andou) this.pedaco = null;
  }
  passa(w, i, j) {
    const W = w.width;
    w.mat[j] = M.ORGANICA; w.wat[j] = w.wat[i]; w.cr[j] = w.cr[i]; w.cg[j] = w.cg[i]; w.cb[j] = w.cb[i]; w.anchor[j] = 1;
    w.mat[i] = M.AR; w.wat[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.anchor[i] = 0;
    let x = i % W; w.touch(x, (i - x) / W); x = j % W; w.touch(x, (j - x) / W);
  }
  // Pedaço de palha (orgânica acima da superfície) mais perto da boca, até PALHA_R dela.
  acharPalha(w, S) {
    const W = w.width, xb = this.xBoca, topo = this.topo;
    for (let d = this.raio; d <= K.PALHA_R; d++) for (const x of [xb - d, xb + d]) {
      if (x < 1 || x > W - 2) continue;
      for (let y = Math.max(1, S.sup[x] - F.PALHA_ALTURA - 20); y < S.sup[x]; y++) {
        const i = y * W + x;
        if (w.mat[i] !== M.ORGANICA || w.anchor[i] !== 1 || this.tentou.has(i)) continue;
        this.tentou.add(i);
        const set = new Set([i]), fila = [i];
        while (fila.length && set.size < 4 * K.PALHA_N) {
          const k = fila.pop(), kx = k % W, ky = (k - kx) / W;
          for (const j of [k - 1, k + 1, k - W, k + W]) {
            const jx = j % W, jy = (j - jx) / W;
            if (set.has(j) || jx < 1 || jx > W - 2 || jy >= S.sup[jx] || w.mat[j] !== M.ORGANICA || w.anchor[j] !== 1) continue;
            set.add(j); fila.push(j);
          }
        }
        this.cx = x;
        return set;
      }
    }
    return null;
  }
  // Larga a palha lá embaixo: nas células vazias encostadas na parede da galeria, perto da cabeça,
  // como matéria orgânica (já escurecida), presa.
  largar(w, S) {
    this.limparTufo(w);
    const W = w.width, H = w.height;
    this.pos(this.sHead); const x0 = this.qx, y0 = this.qy;
    const lugares = [];
    for (let dy = -K.TUFO_R * 3; dy <= K.TUFO_R; dy++) for (let dx = -this.raio - 4; dx <= this.raio + 4; dx++) {
      const x = Math.floor(x0 + dx), y = Math.floor(y0 + dy);
      if (x < 2 || x > W - 3 || y < 1 || y > H - 3) continue;
      const i = y * W + x;
      if (w.mat[i] !== M.AR) continue;
      let parede = false;
      for (const j of [i - 1, i + 1, i - W, i + W]) { const m = w.mat[j]; if (m !== M.AR && m !== M.CORPO && !FLUIDO(m) && w.anchor[j] === 1) parede = true; }
      if (parede) lugares.push([dx * dx + dy * dy, i]);
    }
    lugares.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let k = 0;
    for (const [, i] of lugares) {
      if (k >= this.carga) break;
      const a = Math.min(CAP[M.ORGANICA], Math.floor(this.cargaAgua / (this.carga - k)));
      this.cargaAgua -= a; w.ledger.engolida -= a;
      const c = humificar(this.cr[k], this.cg[k], this.cb[k]);
      w.mat[i] = M.ORGANICA; w.anchor[i] = 1; w.wat[i] = a; w.cr[i] = c[0]; w.cg[i] = c[1]; w.cb[i] = c[2];
      w.poreVersion++; const x = i % W; w.touch(x, (i - x) / W);
      S.palhaEnterrada++;
      k++;
    }
    // O que não coube fica para o próximo passo.
    for (let q = k; q < this.carga; q++) { this.cr[q - k] = this.cr[q]; this.cg[q - k] = this.cg[q]; this.cb[q - k] = this.cb[q]; }
    this.carga -= k;
    if (!this.carga) { w.ledger.engolida -= this.cargaAgua; this.cargaAgua = 0; }
  }
  // O que ela comeu (as poucas células que o corpo tocou na parede) sai na boca, em cima do chão.
  defecarNaBoca(w, S) {
    const W = w.width;
    for (let q = 0; q < K.BOCA_POR_PASSO && this.tripa; q++) {
      const h = hash(w.seed, w.tick, q, 236), lado = h & 1 ? 1 : -1, x = this.xBoca + lado * (this.raio + 3 + (h >>> 1) % K.BOCA_R);
      if (x < 1 || x > W - 2) continue;
      let y = Math.max(1, S.sup[x] - F.PALHA_ALTURA - 30);
      while (y < w.height - 2 && w.mat[y * W + x] === M.AR) y++;
      y--;
      const i = y * W + x;
      if (w.mat[i] !== M.AR || y < 1) continue;
      this.defeca(w, S, i, x, y);
    }
  }
}

export class Minhocas {
  constructor(w, dados) {
    const N = w.width * w.height;
    this.carimbo = new Int32Array(N); this.serial = 0;
    this.marca = new Uint8Array(N);
    this.sup = dados.faixas.superficie;
    // C1 (B2): a endógica é um evento da chuva (na fase; dados.porEvento falso = como antes).
    this.porEvento = dados.porEvento ?? true;
    this.comido = this.depositado = this.palhaEnterrada = 0;
    // C1 (B2): micróbios que saíram vivos no coprólito; recife: o do Simulation (semear).
    this.vivos = 0; this.recife = null;
    // J2: explosões do tique (particles.aoExplodir), reflexos, mortes e células de muco.
    this.explosoes = []; this.reflexos = 0; this.mortas = 0; this.muco = 0;
    // C1 (B2b): feridas, pontas de cauda perdidas, vibrações sentidas, a última causa; o bolsão sem
    // ar (anoxia.js, do Simulation).
    this.feridas = 0; this.pontas = 0; this.vibracoes = 0; this.causa = ''; this.anoxia = null;
    // Galerias anécicas (as janelas de luz): x do centro e raio, por linha.
    this.luzes = (dados.galerias ?? []).filter(g => g.tipo === 2).map(g => g.pontos);
    this.lista = [];
    if (dados.trilha) this.anecica = new Anecica(this, w, dados.trilha, dados.trilhaRaio);
    this.endogica = new Endogica(this, w);
    this.lista = [this.endogica, this.anecica].filter(Boolean);
  }
  // Quanto de luz chega aqui (0 a 1): perto da superfície, ou perto da boca de uma galeria anécica,
  // que leva a luz até LUZ_FUNDO células abaixo da superfície.
  luz(x, y) {
    const fundo = y - this.sup[x];
    let s = fundo < K.LUZ_DIST ? 1 - Math.max(0, fundo) / K.LUZ_DIST : 0;
    if (fundo >= K.LUZ_FUNDO) return s;
    for (const p of this.luzes) {
      let best = 0, dy = Infinity;
      for (let k = 0; k < p.length; k += 3) { const d = Math.abs(p[k + 1] - y); if (d < dy) { dy = d; best = k; } }
      const dx = Math.abs(x - p[best]) - p[best + 2];
      if (dx < K.LUZ_DIST) s = Math.max(s, (1 - Math.max(0, dx) / K.LUZ_DIST) * (1 - Math.max(0, fundo) / K.LUZ_FUNDO));
    }
    return s;
  }
  explosao(x, y, e, r) { this.explosoes.push(x, y, e, r); }
  // Depuração (ação ENDOGICA): a endógica vem agora, como evento, se está fora.
  // dir (bancada): 1 entra pela esquerda, -1 pela direita; y: a altura da entrada; avanco: já entra
  // avanco células adiante (na bancada, para a cauda caber na cena); com avanco, a que está passando
  // some antes.
  chamar(w, dir = 0, y = -1, avanco = 0) {
    const e = this.endogica;
    if (!e) return;
    if (e.estado !== 0) { if (!avanco) return; e.sumir(w, this); }
    e.chuvaVista = w.clima?.chuvasN ?? 0;
    e.entrar(w, this, dir || (hash(w.seed, w.tick, 8, 237) & 1 ? 1 : -1), true, y);
    if (avanco > 0) {
      // O trecho adiantado vem reto (na bancada, o estímulo fica à frente na mesma altura).
      e.sBase += avanco; e.sHead += avanco; e.reto = true;
      e.gerar(w, this, e.sHead + 2); e.reto = false; e.fecha(); e.desenhar(w, this); e.aterrar(w, this);
    }
  }
  run(w) {
    if (w.tick % K.PERIODO) return;
    for (const m of this.lista) {
      if (m.estado === MORTA) continue;
      m.sentir(w, this);
      if (!m.estimulo(w, this)) m.passo(w, this);
    }
    this.acompanhar(w);
    this.explosoes.length = 0;
  }
  // C1 (B2b), depuração e bancada (ação MINHOCA_TESTE): o estímulo perto da endógica (ou da anécica, se a
  // endógica está fora). ACIDO_CABECA e ACIDO_CAUDA: água ácida encostada; EXPLOSAO: no meio do
  // corpo; FERIR_FOGO: chama encostada no meio do corpo; VIBRA: explosão a VIBRA_LONGE da cabeça,
  // acima; os de ATRAI e EVITA (e NADA, o controle): à frente da cabeça (estimulo).
  teste(w, tipo) {
    const e = this.endogica?.estado === CAVA ? this.endogica : this.anecica, mh = e;
    if (!mh || !mh.n) return;
    const r = mh.raioCorpo(), W = w.width;
    const ponto = (s, lado, d) => {
      mh.pos(s); mh.tangente(Math.floor(s));
      return [Math.floor(mh.qx - mh.ty * lado * (r + d)), Math.floor(mh.qy + mh.tx * lado * (r + d))];
    };
    const ar = (x, y) => w.inside(x, y) && w.mat[w.index(x, y)] === M.AR;
    const pingar = (cx, cy) => {
      for (let dy = -K.TESTE_R; dy <= K.TESTE_R; dy++) for (let dx = -K.TESTE_R; dx <= K.TESTE_R; dx++)
        if (dx * dx + dy * dy <= K.TESTE_R * K.TESTE_R && ar(cx + dx, cy + dy)) paint(w, 'ACIDO', cx + dx, cy + dy);
    };
    // O meio do trecho do corpo que está na região (na bancada, a minhoca é maior que a cena).
    const dentro = s => { mh.pos(s); return mh.qx >= w.ax && mh.qx < w.ax + w.aw && mh.qy >= w.ay && mh.qy < w.ay + w.ah; };
    let s0 = mh.sHead;
    for (let s = mh.sHead, fimS = Math.max(mh.ini, mh.cauda()); s >= fimS; s -= K.SENTE) { if (dentro(s)) s0 = s; else if (s0 < mh.sHead) break; }
    const meio = (mh.sHead + s0) / 2;
    if (tipo === 'ACIDO_CABECA') { const [x, y] = ponto(mh.sHead - r, 1, 3); pingar(x, y); }
    else if (tipo === 'ACIDO_CAUDA') { const [x, y] = ponto(Math.max(mh.ini, mh.cauda()) + K.TESTE_CAUDA, 1, 3); pingar(x, y); }
    else if (tipo === 'EXPLOSAO') { const [x, y] = ponto(meio, -1, 6); w.parts?.explode(w, x, y); }
    else if (tipo === 'FERIR_FOGO') {
      const [x, y] = ponto(meio, 1, 2);
      for (let dy = -K.TESTE_R; dy <= K.TESTE_R; dy++) for (let dx = -K.TESTE_R; dx <= K.TESTE_R; dx++)
        if (ar(x + dx, y + dy)) w.fire?.put(w, w.index(x + dx, y + dy), 255, 0);
    } else if (tipo === 'VIBRA') {
      mh.cabeca();
      const x = Math.floor(mh.qx), y = Math.max(1, Math.floor(mh.qy - K.VIBRA_LONGE));
      w.parts?.explode(w, x, y);
    } else if (ATRAI.includes(tipo) || EVITA.includes(tipo) || tipo === 'NADA') this.estimulo(w, mh, tipo);
  }
  // Um estímulo à frente da cabeça (TESTE_FRENTE adiante, na direção em que ela vai): o que atrai numa
  // mancha de TESTE_MANCHA de lado, TESTE_LADO abaixo do caminho; o que ela evita num disco de raio
  // TESTE_EVITA em cima do caminho (NADA: só a marca, o controle). this.ensaio guarda o caminho reto e
  // a mancha; run() acompanha a cabeça: o desvio quando passa pela mancha e se entrou nela.
  estimulo(w, mh, tipo) {
    const W = w.width, H = w.height;
    mh.pos(mh.sHead); mh.tangente(Math.floor(mh.sHead));
    const x0 = mh.qx, y0 = mh.qy, tx = mh.tx, ty = mh.ty, fx = x0 + tx * K.TESTE_FRENTE, fy = y0 + ty * K.TESTE_FRENTE;
    const atrai = ATRAI.includes(tipo), cx = Math.floor(fx), cy = Math.floor(fy + (atrai ? K.TESTE_LADO : 0));
    const r = atrai ? K.TESTE_MANCHA : K.TESTE_EVITA;
    const livre = (x, y) => x > 0 && x < W - 1 && y > 0 && y < H - 1 && w.inside(x, y) && w.mat[w.index(x, y)] !== M.CORPO && w.mat[w.index(x, y)] !== M.PEDRA;
    const disco = (rr, f, quadrado = false) => {
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++)
        if ((quadrado || dx * dx + dy * dy <= rr * rr) && livre(cx + dx, cy + dy)) f(cx + dx, cy + dy, w.index(cx + dx, cy + dy), dx, dy);
    };
    const colonia = (x, y, i, especie) => {
      w.ledger.removida += w.wat[i]; w.wat[i] = 0;
      transform(w, x, y, M.VIDA); w.solk[i] = especie; w.sol[i] = 255; w.anchor[i] = 1; w.flags[i] = 0;
      recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, W, H, i, w.vcor);
    };
    if (tipo === 'PALHA' || tipo === 'COPROLITO') disco(r, (x, y) => paint(w, tipo, x, y), true);
    else if (tipo === 'MICELIO') {
      disco(r, (x, y) => paint(w, 'PALHA', x, y), true);
      disco(r >> 1, (x, y, i, dx, dy) => { if (hash(w.seed, x, y, 241) % 3) colonia(x, y, i, E.MICELIO); });
    } else if (tipo === 'UMIDO') disco(r, (x, y, i) => { const c = CAP[w.mat[i]]; if (c && w.wat[i] < c) { w.ledger.adicionada += c - w.wat[i]; w.wat[i] = c; } }, true);
    else if (tipo === 'SECO') disco(r, (x, y, i) => { if (CAP[w.mat[i]]) { w.ledger.removida += w.wat[i]; w.wat[i] = 0; } });
    else if (tipo === 'COMPACTADO') disco(r, (x, y) => paint(w, 'COMPACTADO', x, y));
    else if (tipo === 'ADUBO') {
      const d = r >> 1;
      for (const [gx, gy] of [[-d, -d], [d, -d], [-d, d], [d, d], [0, 0]])
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (livre(cx + gx + dx, cy + gy + dy)) paint(w, 'SUPERFOSFATO', cx + gx + dx, cy + gy + dy);
    } else if (tipo === 'ACIDO') disco(K.TESTE_POCO, (x, y) => paint(w, 'ACIDO', x, y));
    else if (tipo === 'ANOXICO') disco(r, (x, y, i) => { paint(w, 'ANOXICO', x, y); if (this.anoxia) this.anoxia.visitas[i] = P.ANOX_VISITAS; });
    else if (tipo === 'FOGO') {
      // Um ninho de palha seca em brasa: a cova de ar no meio com a chama, a palha em volta.
      disco(r, (x, y, i, dx, dy) => paint(w, dx * dx + dy * dy > K.TESTE_POCO * K.TESTE_POCO ? 'PALHA' : 'AR', x, y));
      disco(K.TESTE_POCO, (x, y, i) => w.fire?.put(w, i, 255, 1));
    } else if (tipo === 'LUZ') {
      // Uma janela de luz: um canal aberto da superfície até TESTE_EVITA acima do caminho (como a boca
      // de uma galeria anécica: a luz entra por ele).
      const p = [];
      for (let y = Math.max(1, this.sup[cx] ?? 1); y <= cy - r; y++) {
        for (let dx = -K.TESTE_LUZ; dx <= K.TESTE_LUZ; dx++) if (livre(cx + dx, y)) paint(w, 'AR', cx + dx, y);
        if (y % 10 === 0) p.push(cx, y, K.TESTE_LUZ);
      }
      if (p.length) this.luzes.push(p);
    }
    mh.campoT = undefined;
    this.ensaio = { tipo, m: mh, x0, y0, tx, ty, cx, cy, r, linha: Math.round(fy), desvio: null, perto: Infinity, t: w.tick };
  }
  // O ensaio (run): a cabeça em relação ao caminho reto e à mancha.
  acompanhar(w) {
    const e = this.ensaio;
    if (!e || e.m.estado === MORTA || !e.m.n) return;
    e.m.cabeca();
    const qx = e.m.qx, qy = e.m.qy, ao = (qx - e.x0) * e.tx + (qy - e.y0) * e.ty;
    if (e.desvio === null && ao >= K.TESTE_FRENTE) e.desvio = Math.round(qy - e.linha);
    const d = Math.hypot(qx - e.cx, qy - e.cy);
    if (d < e.perto) e.perto = Math.round(d);
  }
  // Para o painel: a minhoca está morta?
  morta(m) { return m?.estado === MORTA; }
  // Células comidas ainda no intestino de todas as minhocas.
  intestino() { return this.lista.reduce((t, m) => t + m.tripa, 0); }
}
