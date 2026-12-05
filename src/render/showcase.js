import { P } from '../sim/params.js';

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

// Prova de arte no motor (?cena=arte): os sprites aprovados sobre o solo real, na escala e com a
// luz do jogo. Nada aqui é simulado; serve para julgar tamanho, paleta e leitura.
export function showcase(sprites, view, tick) {
  const mid = view.world.width >> 1, left = mid - view.x, top = P.SURFACE - view.y;
  // O céu do mundo tem só SURFACE células, menos que a altura do Miguelito e da planta; por
  // isso ele aparece aqui dentro do solo, ao lado da minhoca, só para comparar a escala.
  sprites.add('miguelitoParado', Math.floor(tick * 8 / P.TICK_HZ), left - 112, top + 28);
  sprites.add('miguelitoAndar', Math.floor(tick * 10 / P.TICK_HZ), left - 78, top + 28);
  for (let state = 0; state < 5; state++) sprites.add('bacillus', state, left - 70 + state * 18, top + 14);
  sprites.add('fungoPonta', 0, left + 34, top + 18);
  sprites.add('fungoRamo', 0, left + 48, top + 16);
  sprites.add('fungoEsporo', 0, left + 62, top + 17);
  worm(sprites, left - 44, top + 44, 4, tick);
}
