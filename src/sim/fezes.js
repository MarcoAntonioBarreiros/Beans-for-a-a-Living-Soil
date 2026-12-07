import { M, FEZES as K, COLEMBOLO } from './params.js';
import { hash } from './rng.js';

// E1 (Parte B) — fezes (docs/alca-microbiana-e1.md, B3). O colêmbolo, o ácaro e os rabditídeos soltam
// de tempos em tempos (mais depois de comer) uma pelota pequena e escura: TAM × TAM células de matéria
// orgânica, postas no poro atrás e abaixo do bicho, soltas (a física faz o resto: no ar cai, na água
// boia). Cada célula leva exsudato (o carbono que, quando a pelota molha, acorda as bactérias e as faz
// florescer: alca.espalhar e o teto alto de bio.substrate) e a pelota leva amônio (o N do bicho). A
// matéria orgânica fica: é o teto médio das bactérias (bio.substrate), como a palha.
//
// O intestino de cada bicho é um número (em 1/1024 de pelota) que ele mesmo guarda; aqui só a pelota.
// Livro do N: o N que vai na pelota sai de quem a solta (o ácaro e o rabditídeo guardam N; o do
// colêmbolo entra no livro aqui, como o que as bactérias tomam da matéria orgânica).
//
// Tudo por hash: a mesma semente e as mesmas entradas dão as mesmas pelotas.

const CASCO_R = COLEMBOLO.RAIO;

export class Fezes {
  constructor() {
    // As últimas pelotas (para o painel do mapa): {x, y, tique, quem}.
    this.lista = [];
    this.contas = { colembolo: 0, acaro: 0, nematoide: 0 };
    this.serial = 0;
    // Quem tem casco (o colêmbolo, os ácaros): a pelota não nasce dentro dele. Ligado pela simulação.
    this.corpos = () => [];
  }
  // Solta uma pelota perto de (x, y): a primeira posição da lista de candidatas (dx, dy em relação ao
  // bicho, a de cima à esquerda do bloco) em que o bloco cabe inteiro no ar (no poro, sem água, gás nem
  // sólido) e não toca no casco de ninguém. n: N em amônio (vai inteiro, dividido entre as células);
  // `entra`: o N vem de fora do livro (o colêmbolo). Devolve true se soltou.
  soltar(w, x, y, cands, n, quem, entra = false, comida = null) {
    const T = K.TAM, f = comida ? K.COR_COMIDA : 0;
    for (const [dx, dy] of cands) {
      const x0 = x + dx, y0 = y + dy;
      if (!this.cabe(w, x0, y0, T)) continue;
      const h = hash(w.seed, w.tick, this.serial++, 530), B = w.bio;
      let k = 0;
      for (let yy = y0; yy < y0 + T; yy++) for (let xx = x0; xx < x0 + T; xx++, k++) {
        const i = w.index(xx, yy), c = K.CORES[(h >>> (2 * k)) & 3];
        w.mat[i] = M.ORGANICA; w.anchor[i] = 0; w.wat[i] = 0; w.sol[i] = w.solk[i] = 0; w.flags[i] = 0;
        w.vx[i] = w.vy[i] = 0;
        // B2: a cor puxa para a do que ele comeu (comida: [r, g, b]).
        w.cr[i] = (c[0] * (256 - f) + (f ? comida[0] * f : 0)) >> 8;
        w.cg[i] = (c[1] * (256 - f) + (f ? comida[1] * f : 0)) >> 8;
        w.cb[i] = (c[2] * (256 - f) + (f ? comida[2] * f : 0)) >> 8;
        B.exs[i] = Math.min(255, B.exs[i] + K.EXS);
        // O N da pelota, em amônio, repartido pelas células (a sobra nas primeiras).
        const parte = ((n / (T * T)) | 0) + (k < n % (T * T) ? 1 : 0);
        if (parte) B.nh4[i] = Math.min(255, B.nh4[i] + parte);
        w.touch(xx, yy);
      }
      w.poreVersion++;
      if (n && entra && w.nitro) w.nitro.entrou += n;
      this.contas[quem]++;
      this.lista.push({ x: x0, y: y0, tique: w.tick, quem });
      if (this.lista.length > K.LEMBRA) this.lista.shift();
      return true;
    }
    return false;
  }
  // O bloco T × T com o canto em (x0, y0) é todo poro de ar livre, dentro da região ativa (longe da
  // borda) e fora dos cascos.
  cabe(w, x0, y0, T) {
    if (!w.inside(x0 - 1, y0 - 1) || !w.inside(x0 + T, y0 + T)) return false;
    for (let yy = y0; yy < y0 + T; yy++) for (let xx = x0; xx < x0 + T; xx++) if (w.mat[w.index(xx, yy)] !== M.AR) return false;
    const r2 = CASCO_R * CASCO_R + CASCO_R + 2;
    for (const c of this.corpos()) {
      const dx = Math.max(x0 - c.cx, 0, c.cx - (x0 + T - 1)), dy = Math.max(y0 - c.cy, 0, c.cy - (y0 + T - 1));
      if (dx * dx + dy * dy <= r2) return false;
    }
    return true;
  }
}

// Candidatas para um bicho de casco redondo de raio r, olhando para `lado` (1 direita, -1 esquerda):
// atrás e embaixo primeiro, depois embaixo, depois atrás mais alto e, por fim, o outro lado.
export function atras(r, lado) {
  const T = K.TAM, o = [];
  const tras = lado > 0 ? -r - T : r + 1, frente = lado > 0 ? r + 1 : -r - T;
  for (const dy of [r - T + 1, r - T, r - T - 1]) o.push([tras, dy], [tras - lado, dy]);
  o.push([-1, r + 1], [-T + 1 - lado, r + 1]);
  for (const dy of [0, -T]) o.push([tras, dy]);
  for (const dy of [r - T + 1, r - T]) o.push([frente, dy]);
  return o;
}

// Candidatas em volta de um ponto (a cauda do nematoide), a até 4 células: da mais perto para a mais
// longe (na mesma distância, a de baixo e depois a da esquerda); nunca em cima do próprio ponto.
export const VOLTA_PONTO = (() => {
  const o = [], T = K.TAM, c = (T - 1) / 2;
  for (let dy = -3 - T; dy <= 4; dy++) for (let dx = -3 - T; dx <= 4; dx++) {
    if (dx <= 0 && dx + T > 0 && dy <= 0 && dy + T > 0) continue;
    o.push([dx, dy]);
  }
  const d = ([dx, dy]) => (dx + c) ** 2 + (dy + c) ** 2;
  o.sort((a, b) => d(a) - d(b) || b[1] - a[1] || a[0] - b[0]);
  return o;
})();
