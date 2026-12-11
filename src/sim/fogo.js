import { M, P, CAP, SOL, HARD, QUEIMA, CARGAS as CG } from './params.js';
import { hash } from './rng.js';
import { release } from './materials.js';
import { ESPOROS, tomVida } from './recife.js';

// Fogo (cadeia do M4). Inspirado no fogo do Sandspiel (MIT): a chama é calor numa célula de ar, que
// esfria a cada tique, anda e acende o que encosta. Aqui ela também conversa com o ar (air.js): cada
// chama empurra o ar para cima (empuxo) e é levada pelo vento da sua célula de ar, então o próprio
// fogo cria a corrente que sobe, e o confinamento de vorticidade do ar faz os redemoinhos e a
// turbulência. Nada é animação: a forma da chama sai do calor, do ar e do que há em volta.
//
// Camadas por célula do mundo: heat (0 a 255) e kind (1: fogo de palha, amarelo-vermelho; 2: gás,
// azul) nas células de AR com chama; fuel (tiques que faltam) nas células de matéria orgânica em
// brasa. A brasa fica no lugar, solta chamas no ar em volta, passa o fogo à palha seca vizinha e,
// quando o combustível acaba, vira ar (a água que tinha evapora). Água encostada apaga as duas.
//
// J2: o fogo-fátuo (kind 3) é a chama fria da fosfina, que acende sozinha ao encontrar o ar. Ela não
// sobe sozinha nem estoura nada: fica na boca do bolsão queimando devagar o gás inflamável que
// encosta (célula a célula) e o metano do ar dali, e acende a palha seca. O CO₂ (pesado, no ar ou no
// bolsão) apaga a chama e a brasa que encostam; o N₂O no ar faz a chama durar mais e soltar faíscas.
// J2 (Parte B): a colônia (VIDA) encostada na chama quente pega fogo com chance 1 em CARGAS.FOGO_VIDA:
// vira matéria orgânica seca, tostada, em brasa; as que têm esporos soltam esporos que sobem.

const Q = 4096;
const N4 = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const N8 = [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, 1]];
export const FOGO = Object.freeze({ PALHA: 1, GAS: 2, FATUO: 3 });

const flammable = (w, j) => w.mat[j] === M.GAS && QUEIMA[w.solk[j]] === 1;
const co2 = (w, j) => w.mat[j] === M.GAS && w.solk[j] === SOL.CO2;
const pressed = (w, j) => w.mat[j] === M.GAS && w.sol[j] > 0;
export const dryOrganic = (w, j) => w.mat[j] === M.ORGANICA && w.wat[j] * 256 < CAP[M.ORGANICA] * P.FOGO_SECO;

export class Fire {
  constructor(w, reactions) {
    const n = w.mat.length;
    this.R = reactions;
    this.heat = new Uint8Array(n); this.kind = new Uint8Array(n); this.fuel = new Uint16Array(n);
    this.mark = new Uint8Array(n);
    // Inércia da chama (Q12 células por tique): o gás que queima se expande para fora da célula que
    // o acendeu; a velocidade se perde aos poucos (FOGO_INERCIA/256 por tique). Sem gravidade.
    this.mvx = new Int32Array(n); this.mvy = new Int32Array(n);
    this.flames = []; this.embers = [];
  }
  get count() { return this.flames.length; }
  // Chama nova (ou mais quente) numa célula de ar.
  put(w, i, heat, kind, vx = 0, vy = 0) {
    if (w.mat[i] !== M.AR || heat <= 0) return;
    if (this.heat[i] >= heat) return;
    this.mvx[i] = vx; this.mvy[i] = vy;
    if (!this.heat[i]) {
      if (this.flames.length >= P.FOGO_MAX) return;
      this.flames.push(i);
    }
    this.heat[i] = Math.min(255, heat); this.kind[i] = kind;
    w.quiet[w.chunkAt(i % w.width, w.top + Math.floor(i / w.width))] = 0;
  }
  // Fosfina que encontra o ar (célula de ar i): acende sozinha, chama fria. O gás dela queimou.
  fatuo(w, i) {
    if (w.mat[i] !== M.AR) return;
    this.put(w, i, P.FATUO_CALOR, FOGO.FATUO);
    w.gasLedger.queimado++;
    this.R.counts.fatuo++;
  }
  // CO₂ do ar na célula de ar g passa do limite que apaga o fogo.
  abafado(g) { const air = this.R.air; return g >= 0 && air.k[g] >= P.AIR_APAGA; }
  // Palha seca pega fogo: vira brasa com combustível para alguns segundos.
  kindle(w, i) {
    if (!dryOrganic(w, i) || this.fuel[i]) return false;
    this.fuel[i] = P.FOGO_PALHA + hash(w.seed, w.tick, i, 111) % P.FOGO_PALHA_VAR;
    this.embers.push(i);
    this.R.counts.queima++;
    return true;
  }
  // A colônia em j queima: esporos (se a espécie tem) sobem com o calor; a célula vira matéria
  // orgânica seca e tostada (a cor dela escurecida), que fica em brasa.
  queimarVida(w, j, x, y) {
    const c = this.cor ??= [0, 0, 0];
    tomVida(w.mat, w.sol, w.solk, w.width, j, c, 0, w.vcor);
    if (ESPOROS[w.solk[j]] && w.parts) w.parts.esporos(w, x, y, c[0], c[1], c[2], CG.ESPOROS_N, CG.ESPOROS_SOBE);
    if (w.cargas) w.cargas.marca[j] = 0;
    w.ledger.evaporada += w.wat[j];
    w.mat[j] = M.ORGANICA; w.wat[j] = 0; w.sol[j] = w.solk[j] = 0; w.flags[j] = 0;
    w.bio.definir(j, 0, 0); w.bio.definirEps(j, 0);
    w.cr[j] = (w.cr[j] * 3 + 40 * 5) >> 3; w.cg[j] = (w.cg[j] * 3 + 28 * 5) >> 3; w.cb[j] = (w.cb[j] * 3 + 22 * 5) >> 3;
    w.poreVersion++; w.touch(x, y);
    this.R.counts.vidaQueimada = (this.R.counts.vidaQueimada || 0) + 1;
    this.kindle(w, j);
  }
  // Gás inflamável no solo queima: a célula vira chama que se expande na direção (dx, dy) — para
  // longe de quem a acendeu —, mais rápido quanto maior a pressão do bolsão. A expansão empurra o
  // ar e quebra a parede que encosta, se a pressão vence a dureza (os pedaços voam para fora).
  burnGas(w, i, heat = 255, dx = 0, dy = 0) {
    const R = this.R, x = i % w.width, y = w.top + Math.floor(i / w.width), p = w.sol[i];
    R.consume(w, i, x, y);
    R.counts.combustao++;
    const len = Math.sqrt(dx * dx + dy * dy) || 1, speed = P.GAS_FOGO_V + p * P.GAS_FOGO_V_P;
    const vx = Math.round(dx * speed / len), vy = Math.round(dy * speed / len);
    this.put(w, i, heat, FOGO.GAS, vx, vy);
    const air = R.air, g = air ? air.cell(w, x, y) : -1;
    if (g >= 0 && !air.solid[g]) {
      air.u[g] += (vx * P.GAS_FOGO_AR) >> 8; air.v[g] += (vy * P.GAS_FOGO_AR) >> 8;
      air.active = true;
    }
    // Expansão: o gás queimado ocupa várias vezes o volume. Empurra o que está em volta (quebra e
    // arremessa o solo que a energia vence, mais forte quanto maior a pressão; cada célula que
    // queima soma o seu empurrão, então bolsão maior faz mais estrago) e lança chama para fora, que
    // segue voando pela inércia.
    R.parts.shatter(w, x, y, P.GAS_FOGO_E + p * P.GAS_FOGO_E_P, P.GAS_FOGO_R, 0, true);
    for (let n = 0; n < P.GAS_FOGO_EXPANDE; n++) {
      const h = hash(w.seed, w.tick, i, 119 + n);
      const ox = (h % 5) - 2 + Math.sign(dx), oy = ((h >>> 4) % 5) - 2 + Math.sign(dy);
      if ((!ox && !oy) || !w.inside(x + ox, y + oy)) continue;
      const j = w.index(x + ox, y + oy), ol = Math.sqrt(ox * ox + oy * oy);
      this.put(w, j, heat - ((h >>> 8) & 63), FOGO.GAS, Math.round((ox * speed / ol + vx) / 2), Math.round((oy * speed / ol + vy) / 2));
    }
  }
  wet(w, x, y) {
    for (const [dx, dy] of N4) {
      if (!w.inside(x + dx, y + dy)) continue;
      if (w.mat[w.index(x + dx, y + dy)] === M.AGUA) return true;
    }
    return false;
  }
  // CO₂ encostado (gás do bolsão) abafa a brasa; o CO₂ do ar (acima de AIR_APAGA) também, na célula
  // de ar da brasa ou numa vizinha: o CO₂ que cobre a pilha entra nos poros e abafa a brasa de dentro.
  smothered(w, x, y) {
    for (const [dx, dy] of N4) {
      if (w.inside(x + dx, y + dy) && co2(w, w.index(x + dx, y + dy))) return true;
    }
    const air = this.R.air, g = air ? air.cell(w, x, y) : -1;
    if (g < 0) return false;
    const gx = g % air.gw, gy = (g - gx) / air.gw;
    if (this.abafado(g)) return true;
    for (const [dx, dy] of N4) {
      const ax = gx + dx, ay = gy + dy;
      if (ax >= 0 && ay >= 0 && ax < air.gw && ay < air.gh && this.abafado(ay * air.gw + ax)) return true;
    }
    return false;
  }
  run(w) {
    if (this.embers.length) this.runEmbers(w);
    if (this.flames.length) this.runFlames(w);
  }
  runEmbers(w) {
    const { fuel, R } = this, width = w.width;
    let n = 0;
    const list = this.embers;
    for (let q = 0; q < list.length; q++) {
      const i = list[q];
      if (!fuel[i]) continue;
      if (w.mat[i] !== M.ORGANICA) { fuel[i] = 0; continue; }
      const x = i % width, y = w.top + Math.floor(i / width), h = hash(w.seed, w.tick, i, 112);
      if (this.wet(w, x, y) || this.smothered(w, x, y)) { fuel[i] = 0; continue; }
      w.quiet[w.chunkAt(x, y)] = 0;
      // Chamas no ar em volta (de preferência em cima).
      if (h % P.FOGO_BRASA_CHAMA === 0) {
        for (let k = 0; k < 5; k++) {
          const [dx, dy] = N8[k];
          if (!w.inside(x + dx, y + dy)) continue;
          const j = w.index(x + dx, y + dy);
          if (w.mat[j] === M.AR && (hash(w.seed, w.tick, j, 116) & 1)) this.put(w, j, 190 + ((h >>> (k + 4)) % 66), FOGO.PALHA);
        }
      }
      // Passa o fogo à palha seca vizinha.
      if ((h >>> 12) % P.FOGO_ALASTRA === 0) {
        const [dx, dy] = N8[(h >>> 16) & 7];
        if (w.inside(x + dx, y + dy)) this.kindle(w, w.index(x + dx, y + dy));
      }
      // Gás vizinho acende.
      for (const [dx, dy] of N4) {
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy);
        if (flammable(w, j)) { if (!R.lit[j]) R.detonate(w, j); else this.burnGas(w, j, 255, dx, dy); }
      }
      if (--fuel[i]) { list[n++] = i; continue; }
      // Acabou: a palha vira ar (a água dela evapora), com uma brasa que sobe de vez em quando.
      w.ledger.evaporada += w.wat[i];
      w.mat[i] = M.AR; w.anchor[i] = 0; w.wat[i] = 0; w.cr[i] = w.cg[i] = w.cb[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
      w.bio.definir(i, 0, 0); w.bio.definirEps(i, 0);
      w.poreVersion++; w.touch(x, y); release(w, x, y, 1, true);
      if ((h >>> 20) % P.FOGO_FAGULHA === 0) R.flame(w, x, y, 1, h, true);
      this.put(w, i, 255, FOGO.PALHA);
    }
    list.length = n;
  }
  runFlames(w) {
    const { heat, kind, mark, R } = this, air = R.air, width = w.width;
    const old = this.flames;
    this.flames = [];
    for (const i of old) mark[i] = 1;
    for (const i of old) {
      if (!mark[i]) continue;
      mark[i] = 0;
      let t = heat[i];
      if (!t) continue;
      if (w.mat[i] !== M.AR) { heat[i] = 0; continue; }
      const x = i % width, y = w.top + Math.floor(i / width), h = hash(w.seed, w.tick, i, 113);
      const k = kind[i], fria = k === FOGO.FATUO;
      if (this.wet(w, x, y)) { heat[i] = 0; continue; }
      const g = air ? air.cell(w, x, y) : -1;
      // CO₂ no ar desta célula: a chama apaga.
      if (g >= 0 && this.abafado(g)) { heat[i] = 0; continue; }
      // Acende o que encosta: gás inflamável (o sob pressão detona), palha seca. O CO₂ do bolsão
      // que encosta apaga. O fogo-fátuo não detona: queima o gás da boca devagar, uma célula por vez.
      let apaga = false;
      for (let n = 0; n < 8; n++) {
        const [dx, dy] = N8[n];
        if (!w.inside(x + dx, y + dy)) continue;
        const j = w.index(x + dx, y + dy);
        if (co2(w, j)) { apaga = true; break; }
        if (fria) {
          if (flammable(w, j) && hash(w.seed, w.tick, j, 117) % P.FATUO_BOCA === 0) {
            R.consume(w, j, x + dx, y + dy); R.counts.fatuo++;
            this.put(w, j, P.FATUO_CALOR, FOGO.FATUO);
          } else if (w.mat[j] === M.ORGANICA && hash(w.seed, w.tick, j, 114) % P.FATUO_PALHA === 0) this.kindle(w, j);
          continue;
        }
        // Bolsão sob pressão ainda não aceso: detona (cadeia); o resto queima para longe da chama.
        if (flammable(w, j)) { if (!R.lit[j]) R.detonate(w, j); else this.burnGas(w, j, 255, dx, dy); }
        else if (w.mat[j] === M.ORGANICA && t > P.FOGO_PEGA_MIN && hash(w.seed, w.tick, j, 114) % P.FOGO_PEGA === 0) this.kindle(w, j);
        else if (w.mat[j] === M.VIDA && t > P.FOGO_PEGA_MIN && hash(w.seed, w.tick, j, 118) % CG.FOGO_VIDA === 0) this.queimarVida(w, j, x + dx, y + dy);
      }
      if (apaga) { heat[i] = 0; continue; }
      // Ar: o gás solto na célula de ar queima; a chama empurra o ar para cima e o agita. O fátuo
      // queima o metano dali aos poucos (sem estouro) e se mantém aceso enquanto houver.
      let vx = 0, vy = 0, n2o = false;
      if (g >= 0 && !air.solid[g]) {
        if (fria) {
          const b = Math.min(air.f[g], P.FATUO_AR);
          if (b > 0) {
            air.f[g] -= b; air.d[g] = Math.max(0, air.d[g] - b);
            w.gasLedger.queimadoAr = (w.gasLedger.queimadoAr || 0) + b;
            t = Math.max(t, P.FATUO_CALOR);
          }
        } else if (air.f[g] >= P.AIR_FOGO_MIN) R.igniteAir(w, g);
        // N₂O: oxidante; a chama dura mais e solta faíscas, gastando o N₂O.
        if (air.n[g] >= P.AIR_N2O_MIN) {
          n2o = true;
          const b = Math.min(air.n[g], P.N2O_GASTO);
          air.n[g] -= b; w.gasLedger.n2o = (w.gasLedger.n2o || 0) + b;
          if ((h >>> 4) % P.N2O_FAISCA === 0) R.flame(w, x, y, 1, h, k === FOGO.PALHA);
        }
        if (air.v[g] > -P.FOGO_VENTO_MAX) air.v[g] -= (t * P.FOGO_EMPUXO) >> (fria ? 10 : 8);
        air.u[g] += ((((h >>> 8) & 255) - 128) * t * P.FOGO_AGITA) >> 16;
        air.active = true;
        vx = air.u[g] * air.c; vy = air.v[g] * air.c;
      }
      // Esfria (o gás, depressa: é um clarão; o fátuo, devagar; com N₂O, mais devagar).
      let cool = fria ? P.FATUO_ESFRIA : (k === FOGO.GAS ? P.FOGO_ESFRIA_GAS : P.FOGO_ESFRIA) + (h >>> 24) % P.FOGO_ESFRIA_VAR;
      if (n2o) cool = (cool * P.N2O_ESFRIA) >> 8;
      t -= cool;
      if (t <= 0) { heat[i] = 0; continue; }
      // Anda: sobe sozinha e vai com o vento da célula de ar, com um tremor.
      // Inércia: a velocidade própria (expansão) soma ao vento e se perde aos poucos.
      const mx = (this.mvx[i] * P.FOGO_INERCIA) >> 8, my = (this.mvy[i] * P.FOGO_INERCIA) >> 8;
      vx += mx; vy += my;
      vx += ((h & 255) - 128) * P.FOGO_TREME >> 7;
      vy += (((h >>> 16) & 255) - 128) * P.FOGO_TREME >> 7;
      // O fátuo não sobe sozinho: paira, levado só pelo ar.
      if (!fria) vy -= P.FOGO_SOBE;
      const r = hash(w.seed, w.tick, i, 115);
      let dx = Math.floor((vx + (r & 4095)) / Q), dy = Math.floor((vy + ((r >>> 12) & 4095)) / Q);
      dx = Math.max(-3, Math.min(3, dx)); dy = Math.max(-3, Math.min(3, dy));
      let to = i;
      if (dx || dy) {
        // Anda célula a célula até onde der (para na parede).
        let cx = x, cy = y;
        const steps = Math.max(Math.abs(dx), Math.abs(dy));
        for (let s = 1; s <= steps; s++) {
          const nx = x + Math.round(dx * s / steps), ny = y + Math.round(dy * s / steps);
          if (!w.inside(nx, ny) || w.mat[w.index(nx, ny)] !== M.AR) break;
          cx = nx; cy = ny;
        }
        // Bateu logo de cara: escorrega para o lado.
        if (cx === x && cy === y) {
          const sx = x + (r & 0x1000000 ? 1 : -1);
          if (w.inside(sx, y) && w.mat[w.index(sx, y)] === M.AR) cx = sx;
        }
        to = w.index(cx, cy);
      }
      if (to === i) {
        // Parada na parede: perde a velocidade que bateu.
        heat[i] = t; this.mvx[i] = mx >> 1; this.mvy[i] = my >> 1; this.keep(i); continue;
      }
      // Língua de fogo: a chama quente deixa parte do calor para trás.
      const trail = t > P.FOGO_LINGUA_MIN && (r >>> 25) % P.FOGO_LINGUA === 0 ? (t * P.FOGO_LINGUA_CALOR) >> 8 : 0;
      heat[i] = trail;
      this.mvx[i] = this.mvy[i] = 0;
      if (trail) this.keep(i);
      this.mvx[to] = mx; this.mvy[to] = my;
      if (heat[to]) { heat[to] = Math.min(255, Math.max(heat[to], t) + (Math.min(heat[to], t) >> 3)); if (kind[to] === FOGO.PALHA) kind[to] = k; }
      else { heat[to] = t; kind[to] = k; }
      if (!mark[to]) this.keep(to);
    }
    // Se uma chama andou para uma célula ainda não processada (marcada), ela já está na lista nova.
    for (const i of old) mark[i] = 0;
    for (const i of this.flames) mark[i] = 0;
    if (this.flames.length > P.FOGO_MAX) {
      for (let n = P.FOGO_MAX; n < this.flames.length; n++) heat[this.flames[n]] = 0;
      this.flames.length = P.FOGO_MAX;
    }
  }
  keep(i) {
    if (this.mark[i] === 2) return;
    this.mark[i] = 2;
    this.flames.push(i);
  }
}
