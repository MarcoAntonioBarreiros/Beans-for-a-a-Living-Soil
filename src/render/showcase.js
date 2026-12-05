import { P } from '../sim/params.js';
import { microcolony } from './bacteria.js';

// Corpo da minhoca montado das peças e ondulado coluna a coluna. A cabeça fica à direita.
// x, y: canto de cima à esquerda da cauda, em células da janela.
export function worm(sprites, x, y, segments, tick) {
  const pieces = ['minhocaCauda'];
  for (let n = 0; n < segments; n++) pieces.push(n === segments - 2 ? 'minhocaClitelo' : 'minhocaSegmento');
  pieces.push('minhocaCabeca');
  let column = 0;
  for (const name of pieces) {
    const width = sprites.at[name]?.width ?? 0;
    for (let c = 0; c < width; c++, column++) {
      const lift = Math.round(2.4 * Math.sin((column + tick * .35) / 6.5));
      sprites.add(name, 0, x + column, y + lift, 0, c, 1);
    }
  }
}

const swim = [0, 1, 2, 1, 0, -1, -2, -1], axis = [[1, 0], [0, 1], [1, 1], [1, -1]];
function swimmer(sprites, frame, x, y, tick, key) {
  const turn = (Math.floor(tick / 40) * 7 + key * 3) & 3, stroke = swim[Math.floor((tick % 40) / 5)];
  sprites.add('bacillus', frame, x + stroke * axis[turn][0], y + stroke * axis[turn][1], 0, 0, 0, turn);
}

// Ciclo de vida do Bacillus em 14 s: esporo, germina e nada, divide, as duas produzem EPS, uma
// morre. É uma demonstração da animação, não a simulação.
function lifeCycle(sprites, x, y, tick) {
  const t = tick % 420;
  if (t < 50) sprites.add('bacillus', 0, x, y);
  else if (t < 150) swimmer(sprites, 1, x, y, t, 0);
  else if (t < 190) sprites.add('bacillus', 2, x, y, 0, 0, 0, (Math.floor(150 / 40) * 7) & 3);
  else {
    const apart = Math.min(9, Math.floor((t - 190) / 8)), glue = t >= 290;
    swimmer(sprites, glue ? 3 : 1, x - apart, y, t, 1);
    if (t < 380) swimmer(sprites, glue ? 3 : 1, x + apart, y + 2, t, 2);
    else sprites.add('bacillus', 4, x + apart, y + 2);
  }
}

// Microcolônia em bastonetes pequenos: cresce de 1 a 6, cola (EPS) e seca em esporos.
function microCycle(sprites, x, y, tick) {
  const t = tick % 420;
  const state = t < 40 ? 0 : t < 250 ? 2 : t < 360 ? 3 : 0;
  const size = t < 40 ? 1 : Math.min(6, 1 + Math.floor((t - 40) / 35));
  microcolony(sprites, x, y, state, size, 12345, tick, 7, 4);
}

// Hifa crescendo a partir de um esporo: avança, ramifica e recomeça. O fio é desenhado pixel a
// pixel com a cor do próprio sprite da ponta.
function hypha(sprites, x, y, tick) {
  const t = tick % 420, length = Math.min(58, Math.floor(t / 5)), fork = 26;
  sprites.add('fungoEsporo', 0, x - 5, y - 2);
  const lift = n => Math.round(3 * Math.sin(n / 8));
  for (let n = 0; n < length; n++) sprites.add('fungoPonta', 0, x + n, y - 1 + lift(n), 0, 2, 1);
  if (length < 58) sprites.add('fungoPonta', 0, x + length - 4, y - 1 + lift(length), 0);
  const branch = Math.min(22, length - fork);
  for (let n = 0; n < branch; n++) sprites.add('fungoPonta', 0, x + fork + n, y + n + lift(fork), 0, 2, 1);
  if (branch > 3 && branch < 22) sprites.add('fungoPonta', 0, x + fork + branch - 4, y + branch - 1 + lift(fork), 0, 0, 0, 2);
  if (branch >= 22) sprites.add('fungoRamo', 0, x + fork + branch - 3, y + branch - 4 + lift(fork));
}

// Prova de arte no motor (?cena=arte): os sprites aprovados sobre o solo real, na escala e com a
// luz do jogo. Nada aqui é simulado; serve para julgar tamanho, paleta, leitura e movimento.
export function showcase(sprites, view, tick) {
  const mid = view.world.width >> 1, left = mid - view.x, top = P.SURFACE - view.y;
  // Linha de cima: os estados parados, para ler cada desenho.
  for (let state = 0; state < 5; state++) sprites.add('bacillus', state, left - 70 + state * 18, top + 8);
  sprites.add('fungoPonta', 0, left + 34, top + 12);
  sprites.add('fungoRamo', 0, left + 48, top + 10);
  sprites.add('fungoEsporo', 0, left + 62, top + 11);
  // Linha do meio: os mesmos organismos em movimento.
  lifeCycle(sprites, left - 52, top + 26, tick);
  microCycle(sprites, left - 6, top + 31, tick);
  hypha(sprites, left + 30, top + 30, tick);
  // O céu do mundo tem só SURFACE células, menos que a altura do Miguelito e da planta; por
  // isso ele aparece aqui dentro do solo, ao lado da minhoca, só para comparar a escala.
  sprites.add('miguelitoParado', Math.floor(tick * 8 / P.TICK_HZ), left - 112, top + 44);
  sprites.add('miguelitoAndar', Math.floor(tick * 10 / P.TICK_HZ), left - 78, top + 44);
  worm(sprites, left - 44, top + 62, 4, tick);
}
