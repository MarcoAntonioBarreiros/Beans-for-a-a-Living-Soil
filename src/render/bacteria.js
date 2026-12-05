// Desenho das unidades bacterianas. Dois modos:
//  'sprite' — o quadro aprovado de 12 × 12 (corpo de 9 × 4), com giro e nado;
//  'micro'  — um grupo de bastonetes de 5 × 2 recortados do mesmo sprite, tantos quanto o tamanho
//             da unidade. É a versão que cabe na escala da raiz.
// O estado, o giro e o tamanho vêm da simulação (`units`); aqui só se desenha.
const swim = [0, 1, 2, 1, 0, -1, -2, -1], axis = [[1, 0], [0, 1], [1, 1], [1, -1]];
// Recorte do miolo de cada estado dentro do quadro: quadro, coluna, largura.
const core = [[0, 3, 4], [1, 3, 5], [1, 3, 5], [1, 3, 5], [4, 3, 5]];

function mix(a) {
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return (a ^ (a >>> 16)) >>> 0;
}

export function microcolony(sprites, x, y, state, size, seed, tick, spreadX, spreadY) {
  const [frame, column, width] = core[state], alive = state !== 0 && state !== 4;
  const count = state === 2 ? Math.max(2, size) : size;
  for (let n = 0; n < count; n++) {
    const h = mix(seed + n * 0x9e3779b1), clock = tick + (h >>> 20);
    const turn = alive ? mix(h + Math.floor(clock / 40)) & 3 : h & 3;
    const stroke = alive ? swim[Math.floor((clock % 40) / 5)] : 0;
    const px = x + (h >>> 4) % (2 * spreadX + 1) - spreadX + stroke * axis[turn][0];
    const py = y + (h >>> 12) % (2 * spreadY + 1) - spreadY + stroke * axis[turn][1];
    sprites.add('bacillus', frame, px, py, 0, column, width, turn, 5, 2);
    // EPS: uma película clara junto ao bastonete, tirada da cor da bolha aprovada.
    if (state === 3) sprites.add('bacillus', 3, px + (h & 3) - 1, py + ((h >>> 2) & 3) - 2, 0, 2, 1, 0, 3, 1);
  }
}

export function drawUnits(sprites, view, mode, tick) {
  const units = view.units, spreadX = Math.max(1, (view.unitW >> 1) - 4), spreadY = Math.max(1, (view.unitH >> 1) - 2);
  for (let n = 0; n < view.unitCount; n++) {
    const x = units[n * 6], y = units[n * 6 + 1], state = units[n * 6 + 2];
    if (mode === 'micro') {
      const seed = Math.imul(x + view.x, 73856093) ^ Math.imul(y + view.y, 19349663);
      microcolony(sprites, x + 6, y + 6, state, units[n * 6 + 5], seed, tick, spreadX, spreadY);
    } else sprites.add('bacillus', state, x, y, units[n * 6 + 3], 0, 0, units[n * 6 + 4]);
  }
}

// Giro do bastonete para cada rumo de nado (ver HEADING): deitado, diagonal, em pé, diagonal.
const turnOf = [0, 2, 1, 3, 0, 2, 1, 3];

// Enxame simulado: cada célula móvel é um bastonete de 3 × 1 no rumo em que nada. O biofilme
// (células aderidas) usa o mesmo bastonete, parado; o esporo é um ponto claro de 2 × 1.
export function drawSwarm(sprites, view, swarm) {
  const glyphs = view.glyphs;
  for (let n = 0; n < view.glyphCount; n++) {
    const active = glyphs[n * 4 + 3];
    sprites.add('bacillus', active ? 1 : 0, glyphs[n * 4] - 1, glyphs[n * 4 + 1], 0, 3, active ? 3 : 2, glyphs[n * 4 + 2], 5, 1);
  }
  for (let a = 0; a < swarm.count; a++) {
    const x = swarm.x[a] - view.x, y = swarm.y[a] - view.y;
    if (x < -2 || y < -2 || x > view.width + 1 || y > view.height + 1) continue;
    sprites.add('bacillus', 1, x - 1, y, 0, 3, 3, turnOf[swarm.dir[a]], 5, 1);
  }
}
