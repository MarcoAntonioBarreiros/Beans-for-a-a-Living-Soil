import { M, RECIFE_AGUA as K } from './params.js';
import { hash } from './rng.js';
import { ESPECIE as E, CONTA, CRESCE, tomVida, tomDaAgua, recolorir } from './recife.js';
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
// B3 por família (params.js, RECIFE_AGUA): o líquen fica cinza no seco e verde em segundos ao molhar;
// o musgo enrola as folhinhas no seco e abre molhado; os esporângios soltam os esporos ao secar; o
// actinomiceto solta a lufada na primeira chuva depois da seca; o Aspergillus solta conídios no seco;
// a rede do mixomiceto (que cresce em recife.js) vira esclerócio no seco, volta a rastejar com a
// chuva e, seca e com luz, frutifica (esporângios feitos com a matéria da própria rede).

const MINERAL = new Set([E.AGULHA, E.CONCRECAO, E.MANGANES, E.COPROLITO]);
const vivo = e => { const d = dona(e); return d && !MINERAL.has(d) && !CRESCE[d] && d < E.SOLUBILIZADORA; };
const tmp = [0, 0, 0];
// B3 por família: o jeito de cada colônia (pela espécie da primeira célula) e as células de cabeça
// (as que soltam esporos ou conídios).
const TIPO = {
  [E.LIQUEN]: 'liquen', [E.CLADONIA]: 'liquen', [E.CLADONIA_PONTA]: 'liquen', [E.MUSGO]: 'musgo', [E.CAPSULA]: 'musgo',
  [E.STEMONITIS]: 'esporangio', [E.STEMONITIS_PE]: 'esporangio', [E.ESPORANGIO]: 'esporangio', [E.ESPORANGIO_PE]: 'esporangio',
  [E.ACTINO]: 'actino', [E.ASPERGILLUS]: 'aspergillus', [E.ASPERGILLUS_PE]: 'aspergillus',
};
const CABECA = new Set([E.STEMONITIS, E.ESPORANGIO, E.ASPERGILLUS]);
const luma = c => (c[0] * 77 + c[1] * 150 + c[2] * 29) >> 8;
const LUMA_VERDE = luma(K.VERDE_LIQUEN), LUMA_ALVO = luma(K.CINZA_ALVO);

// A cor `c` no tom n: o líquen seco vai para o cinza-amarronzado (CINZA_ALVO), o musgo escurece, o
// resto acinzenta (para o cinza do próprio claro e escuro). O talo do líquen molhado vai para o verde da alga
// (verde, de 0 a 100), mantendo o claro e o escuro da célula.
export function tingir(c, n, tipo, verde = 0, ponta = false) {
  // A ponta vermelha da Cladonia acinzenta como o resto do recife (não vai para o cinza claro).
  const liq = tipo === 'liquen' && !ponta;
  const B = (liq ? K.BRILHO_LIQUEN : tipo === 'musgo' ? K.BRILHO_MUSGO : K.BRILHO)[n];
  const G = (liq ? K.CINZA_LIQUEN : tipo === 'musgo' ? K.CINZA_MUSGO : K.CINZA)[n];
  if (B !== 100 || G !== 0) {
    // O líquen seco vai para o cinza-amarronzado CINZA_ALVO, nunca mais claro que a própria célula
    // (pedido do Marco, 08/12: o desbotado é fosco e apagado, nunca branco); o resto, para o cinza do
    // próprio claro e escuro. Com BRILHO abaixo de 100, fica mais escuro que a cor cheia.
    const l = luma(c), alvo = liq && G > 0, f = Math.min(1, l / LUMA_ALVO);
    for (let k = 0; k < 3; k++) c[k] = Math.max(0, Math.min(255, Math.round((c[k] + ((alvo ? K.CINZA_ALVO[k] * f : l) - c[k]) * G / 100) * B / 100)));
  }
  if (verde > 0 && !ponta) {
    const l = luma(c), a = verde * K.VERDE_MIX / 10000;
    for (let k = 0; k < 3; k++) c[k] = Math.max(0, Math.min(255, Math.round(c[k] + (K.VERDE_LIQUEN[k] * l / LUMA_VERDE - c[k]) * a)));
  }
  return c;
}
// A cabeça do esporângio novo: o disco de 4 de largura centrado entre as duas colunas do pé
// ((dx − ½)² + dy² ≤ 5; 16 células), com a linha de baixo (dy = 2) logo acima do pé.
const FORMA_CABECA = [];
for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 3; dx++) if ((dx - 0.5) ** 2 + dy * dy <= 5) FORMA_CABECA.push([dx, dy]);
const borda = (w, i) => { const W = w.width; for (const d of [1, -1, W, -W]) { const m = w.mat[i + d]; if (m === M.AR || m === M.AGUA) return true; } return false; };

export class RecifeAgua {
  constructor() {
    this.colonias = []; this.mapa = null; this.n = 1;
    this.contas = { incharam: 0, voltaram: 0, desincharam: 0, viraramPo: 0, disparos: 0, refeitos: 0,
      enrolaram: 0, abriram: 0, esporos: 0, lufadas: 0, conidios: 0, esclerocio: 0, acordou: 0, frutos: 0 };
    // A primeira chuva depois da seca (a lufada do actinomiceto).
    this.secou = false; this.chovia = false;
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
      const c = { id, sol, fam, cel: Int32Array.from(fila), x0, x1, y0, y1, n: 1, tipo: TIPO[e] ?? '', fora: [], extra: [], caps: null,
        verde: 0, enrolado: [], cabecas: fila.filter(i => CABECA.has(w.solk[i])).length, soltar: false, solto: 0, conidios: 0, matura: 0, tom: undefined };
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
  // recife: as colônias que crescem (recife.js), para a rede do mixomiceto.
  run(w, recife = null) {
    if (!w.clima || w.tick % K.PERIODO) return;
    if (!this.mapa) this.indexar(w);
    const n = this.n = tomDaAgua(w), dia = w.clima.sol(w) > 0, m = w.clima.molhado();
    const x0 = w.ax, x1 = w.ax + w.aw, y0 = w.ay - w.top, y1 = w.ay + w.ah - w.top;
    // A primeira chuva depois da seca: o tom passou de LUFADA_DE sem chuva e agora começou a chover.
    const chove = w.rain > 0, lufada = chove && !this.chovia && this.secou;
    if (chove && !this.chovia) this.secou = false;
    else if (!chove && n >= K.LUFADA_DE) this.secou = true;
    this.chovia = chove;
    for (const c of this.colonias) {
      if (c.x1 < x0 || c.x0 >= x1 || c.y1 < y0 || c.y0 >= y1) continue;
      const antes = c.tom; c.tom = n;
      if (c.tipo === 'liquen') {
        const alvo = n === 0 ? 100 : 0;
        if (c.verde !== alvo) { c.verde = alvo > c.verde ? Math.min(alvo, c.verde + K.VERDE_PASSO) : Math.max(alvo, c.verde - K.VERDE_PASSO); c.n = -1; }
      }
      if (c.n !== n) this.tingirColonia(w, c, n);
      if (c.caps) { this.pilobolus(w, c, dia, m); continue; }
      if (n === 0) { c.solto = 0; c.conidios = 0; }
      // Esporângios: secaram agora (ou o novo amadureceu seco): soltam os esporos.
      if (c.tipo === 'esporangio' && n >= K.SOLTA_DE && ((antes !== undefined && antes < K.SOLTA_DE) || (c.matura && w.tick >= c.matura))) { c.soltar = true; c.matura = 0; }
      if (c.soltar) this.soltaEsporos(w, c);
      if (lufada && c.tipo === 'actino') this.lufada(w, c);
      if (c.tipo === 'aspergillus' && n >= K.CONIDIO_DE && hash(w.seed, w.tick, c.id, 383) % 256 < K.CONIDIO_CHANCE) this.conidio(w, c);
      // O musgo abre depressa (tons 0 e 1).
      if (c.tipo === 'musgo' && n <= 1) for (let q = 0; q < K.ABRE; q++) if (!this.abre(w, c)) break;
      if (hash(w.seed, w.tick, c.id, 380) % 256 >= K.CHANCE) continue;
      for (let q = 0; q < K.PASSO; q++) {
        if (n === 0) { if (!this.volta(w, c) && !this.incha(w, c)) break; }
        else if (c.extra.length) this.desincha(w, c);
        else if (c.tipo === 'musgo') { if (n < 2 || !this.enrola(w, c)) break; }
        else if (n >= K.ENCOLHE_DE) { if (!this.encolhe(w, c)) break; }
        else break;
      }
    }
    if (recife) this.redes(w, recife, n, dia);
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
    tomVida(w.mat, w.sol, w.solk, w.width, i, tmp, 0, w.vcor);
    tingir(tmp, Math.max(0, c.n), c.tipo, c.verde, w.solk[i] === E.CLADONIA_PONTA);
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
      tomVida(w.mat, w.sol, w.solk, W, j, tmp, 0, w.vcor);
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
  // B3 por família. Uma célula da colônia, da borda, sorteada (só das espécies em `so`, se dado).
  sorteia(w, c, canal, so = null, teste = null) {
    for (let t = 0; t < 8; t++) {
      const i = c.cel[hash(w.seed, w.tick, c.id, canal + t) % c.cel.length];
      if (!this.nossa(w, c, i) || !this.dentro(w, i) || (so && !so.has(w.solk[i])) || !borda(w, i) || (teste && !teste(i))) continue;
      return i;
    }
    return -1;
  }
  // A célula sai da colônia (guardada em c.fora: volta com a água) e vira `n` grãos de pó da cor `cor`
  // (ou da dela), subindo a `sobe`.
  solta(w, c, i, n, cor, sobe) {
    const x = i % w.width, y = w.top + (i - x) / w.width, r = cor ? cor[0] : w.cr[i], g = cor ? cor[1] : w.cg[i], b = cor ? cor[2] : w.cb[i];
    c.fora.push(i, w.solk[i]);
    this.tirar(w, i, false);
    if (w.parts) w.parts.esporos(w, x, y, r, g, b, n, sobe);
  }
  // Musgo: uma folhinha da borda (ponta: até 3 vizinhas dela) se enrola (sai do desenho, sem pó).
  enrola(w, c) {
    if (c.enrolado.length * 128 >= c.cel.length * K.ENROLA) return false;
    const W = w.width, folha = new Set([E.MUSGO]);
    const i = this.sorteia(w, c, 400, folha, j => { let v = 0; for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) if (this.nossa(w, c, j + d)) v++; return v <= 3; });
    if (i < 0) return false;
    c.enrolado.push(i, w.solk[i]);
    this.tirar(w, i, false); this.contas.enrolaram++;
    return true;
  }
  // Abre uma folhinha enrolada (a última que enrolou). Com água no lugar, espera a água sair; com outra
  // coisa, a folhinha fica de fora.
  abre(w, c) {
    for (let k = c.enrolado.length - 2; k >= 0; k -= 2) {
      const i = c.enrolado[k], solk = c.enrolado[k + 1];
      if (!this.dentro(w, i) || w.mat[i] === M.AGUA) continue;
      c.enrolado.splice(k, 2);
      if (w.mat[i] !== M.AR) continue;
      this.por(w, c, i, solk); this.contas.abriram++;
      return true;
    }
    return false;
  }
  // Esporângios secando: as cabeças soltam os esporos (nuvem escura), SOLTA_PASSO células por vez.
  soltaEsporos(w, c) {
    for (let q = 0; q < K.SOLTA_PASSO; q++) {
      if (c.solto * 256 >= c.cabecas * K.SOLTA) { c.soltar = false; return; }
      const i = this.sorteia(w, c, 410, CABECA);
      if (i < 0) { c.soltar = false; return; }
      this.solta(w, c, i, K.ESPORO_N, K.ESPORO_COR, 0);
      c.solto++; this.contas.esporos++;
    }
  }
  // Actinomiceto: a lufada da primeira chuva depois da seca (pó claro subindo).
  lufada(w, c) {
    let n = 0;
    for (let q = 0; q < K.LUFADA_CEL; q++) {
      const i = this.sorteia(w, c, 420 + 10 * q);
      if (i < 0) break;
      this.solta(w, c, i, K.LUFADA_N, K.LUFADA_COR, K.LUFADA_V); n++;
    }
    if (n) this.contas.lufadas++;
  }
  // Aspergillus no seco: uma célula da cabeça vira conídios (pó da cor dela).
  conidio(w, c) {
    if (c.conidios * 256 >= c.cabecas * K.CONIDIO) return;
    const i = this.sorteia(w, c, 430, CABECA);
    if (i < 0) return;
    this.solta(w, c, i, K.CONIDIO_N, null, K.CONIDIO_V);
    c.conidios++; this.contas.conidios++;
  }
  // A rede do mixomiceto (as colônias que rastejam, recife.js): esclerócio no seco, acorda com a chuva,
  // frutifica seca, de dia e com luz.
  redes(w, recife, n, dia) {
    for (const c of recife.colonias) {
      if (!c.vivo || c.especie !== E.MIXOMICETO || !w.inside(c.x, c.y)) continue;
      c.esclero ??= [];
      if (n >= K.ESCLEROCIO_DE) this.esclerocio(w, c);
      else if (n === 0 && (c.esclero.length || c.duro)) this.acorda(w, c);
      if (n >= K.FRUTO_DE && dia && !c.frutificou && this.luz(w, c)) this.frutificar(w, c, n);
      if (n === 0) c.frutificou = false;
    }
  }
  rede(w, c, i) { return w.mat[i] === M.VIDA && w.sol[i] === c.sol && w.solk[i] === E.MIXOMICETO; }
  // Um fio fino da rede (até 2 vizinhas dela), sorteado.
  fio(w, c, canal) {
    const W = w.width, cel = c.celulas;
    if (!cel.length) return -1;
    for (let t = 0; t < 8; t++) {
      const i = cel[hash(w.seed, w.tick, c.id, canal + t) % cel.length];
      if (!this.rede(w, c, i) || !this.dentro(w, i)) continue;
      let v = 0;
      for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) if (this.rede(w, c, i + d)) v++;
      if (v <= 2) return i;
    }
    return -1;
  }
  vivasRede(w, c) { let v = 0; for (const i of c.celulas) if (this.rede(w, c, i)) v++; return v; }
  apaga(w, i) {
    const x = i % w.width, y = w.top + (i - x) / w.width;
    w.mat[i] = M.AR; w.sol[i] = w.solk[i] = 0; w.anchor[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0;
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
  }
  // Crosta: a cor de cada célula da rede puxada para ESCLERO_COR (ou de volta à dela).
  crosta(w, c, dura) {
    for (const i of c.celulas) {
      if (!this.rede(w, c, i)) continue;
      tomVida(w.mat, w.sol, w.solk, w.width, i, tmp, 0, w.vcor);
      if (dura) for (let k = 0; k < 3; k++) tmp[k] += Math.round((K.ESCLERO_COR[k] - tmp[k]) * K.ESCLERO_MIX / 100);
      w.cr[i] = tmp[0]; w.cg[i] = tmp[1]; w.cb[i] = tmp[2];
    }
  }
  esclerocio(w, c) {
    let mudou = !c.duro;
    for (let q = 0; q < K.ESCLERO_PASSO; q++) {
      if (c.esclero.length * 256 >= (c.celulas.length) * K.ESCLERO) break;
      const i = this.fio(w, c, 440 + 10 * q);
      if (i < 0) break;
      c.esclero.push(i); this.apaga(w, i); this.contas.esclerocio++; mudou = true;
    }
    c.duro = true;
    if (mudou) this.crosta(w, c, true);
  }
  acorda(w, c) {
    const W = w.width;
    for (let q = 0; q < K.ESCLERO_VOLTA && c.esclero.length; q++) {
      const i = c.esclero.pop();
      if (w.mat[i] !== M.AR || !this.dentro(w, i)) continue;
      const x = i % W, y = w.top + (i - x) / W;
      w.mat[i] = M.VIDA; w.sol[i] = c.sol; w.solk[i] = E.MIXOMICETO; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
      w.vx[i] = w.vy[i] = 0; w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
      w.poreVersion++; w.touch(x, y);
      if (!c.celulas.includes(i)) c.celulas.push(i);
      this.contas.acordou++;
    }
    if (!c.esclero.length) { c.duro = false; }
    this.crosta(w, c, c.duro);
  }
  // Luz: perto da superfície (a até FRUTO_LUZ células), de dia.
  luz(w, c) {
    const { sup, fundura } = w.clima;
    if (!sup && !fundura) return true;
    for (const i of c.celulas) {
      if (!this.rede(w, c, i)) continue;
      const x = i % w.width, y = w.top + (i - x) / w.width;
      if ((fundura ? fundura(x, y) : y - sup[x]) <= K.FRUTO_LUZ) return true;
    }
    return false;
  }
  // Frutifica: até FRUTOS esporângios no ar em cima da rede, como os da fase (recife.js): pé de 2
  // colunas e FRUTO_PE linhas e cabeça redonda de 4 de largura (FORMA_CABECA). Cada célula nova é paga
  // com uma célula da rede (os fios finos primeiro). Os esporângios viram uma colônia daqui
  // (esporângio), que solta os esporos quando madura (MATURA tiques) e seca.
  frutificar(w, c, n) {
    c.frutificou = true;
    const W = w.width, PE = K.FRUTO_PE, usados = [];
    const ar = i => i >= 0 && i < w.mat.length && w.mat[i] === M.AR && this.dentro(w, i);
    const ordem = c.celulas.filter(i => this.rede(w, c, i) && this.rede(w, c, i + 1) && ar(i - W) && ar(i + 1 - W))
      .sort((a, b) => hash(w.seed, w.tick, a, 450) - hash(w.seed, w.tick, b, 450));
    for (const i of ordem) {
      if (usados.length >= K.FRUTOS) break;
      const x = i % W;
      if (usados.some(j => Math.abs((j % W) - x) < 7)) continue;
      const pe = [], cab = [];
      for (let k = 1; k <= PE; k++) pe.push(i - k * W, i + 1 - k * W);
      for (const [dx, dy] of FORMA_CABECA) cab.push(i + dx - (PE + 3 + dy) * W);
      if (![...pe, ...cab].every(ar)) continue;
      const custo = pe.length + cab.length;
      if (this.vivasRede(w, c) < custo + 12) break;
      // A matéria sai da rede: os fios finos (ou quaisquer) viram o esporângio.
      let pagos = 0;
      for (let t = 0; t < 4 * custo && pagos < custo; t++) {
        let j = this.fio(w, c, 460 + t);
        if (j < 0 || j === i || j === i + 1) j = c.celulas.find(q => q !== i && q !== i + 1 && this.rede(w, c, q)) ?? -1;
        if (j < 0) break;
        this.apaga(w, j); pagos++;
      }
      const cel = [];
      for (const j of pe) { this.fruto(w, c, j, E.ESPORANGIO_PE); cel.push(j); }
      for (const j of cab) { this.fruto(w, c, j, E.ESPORANGIO); cel.push(j); }
      usados.push(i);
      let x0 = W, x1 = 0, y0 = w.height, y1 = 0;
      for (const j of cel) { const xx = j % W, yy = (j - xx) / W; x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); }
      const id = this.colonias.length + 1;
      this.colonias.push({ id, sol: c.sol, fam: CONTA[E.ESPORANGIO], cel: Int32Array.from(cel), x0, x1, y0, y1, n: -1, tipo: 'esporangio', fora: [], extra: [], caps: null,
        verde: 0, enrolado: [], cabecas: cab.length, soltar: false, solto: 0, conidios: 0, matura: w.tick + K.MATURA, tom: n });
      for (const j of cel) this.mapa[j] = id;
      this.contas.frutos++;
    }
  }
  fruto(w, c, i, solk) {
    const x = i % w.width, y = w.top + (i - x) / w.width;
    w.mat[i] = M.VIDA; w.sol[i] = c.sol; w.solk[i] = solk; w.anchor[i] = 1; w.wat[i] = 0; w.flags[i] = 0;
    w.vx[i] = w.vy[i] = 0; w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
    recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i, w.vcor);
    w.poreVersion++; w.touch(x, y);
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
