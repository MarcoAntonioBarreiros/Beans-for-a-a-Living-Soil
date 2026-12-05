// Corpo da minhoca ao longo do caminho que a cabeça fez na simulação. As peças aprovadas são
// desenhadas coluna a coluna: em pé onde ela anda de lado, deitadas onde sobe ou desce.
const pieces = [['minhocaCauda', 14], ['minhocaSegmento', 12], ['minhocaSegmento', 12],
  ['minhocaClitelo', 12], ['minhocaSegmento', 12], ['minhocaCabeca', 14]];
const names = [], columns = [];
for (const [name, width] of pieces) for (let c = 0; c < width; c++) { names.push(name); columns.push(c); }
export const WORM_COLUMNS = names.length;

export function drawWorm(sprites, view, worm, tick) {
  const length = worm.pathX.length, n = Math.min(worm.steps, length), start = worm.steps - n;
  for (let k = 0; k < n; k++) {
    const at = (start + k) % length, x = worm.pathX[at] - view.x, y = worm.pathY[at] - view.y;
    if (x < -12 || y < -12 || x > view.width + 12 || y > view.height + 12) continue;
    const a = (start + Math.max(0, k - 2)) % length, b = (start + Math.min(n - 1, k + 2)) % length;
    const dx = worm.pathX[b] - worm.pathX[a], dy = worm.pathY[b] - worm.pathY[a];
    // A cabeça fica sempre na ponta do caminho, mesmo com o corpo ainda saindo.
    const column = Math.min(WORM_COLUMNS - 1, k + WORM_COLUMNS - n);
    const wave = Math.round(1.2 * Math.sin((k + tick * .4) / 5));
    if (Math.abs(dx) >= Math.abs(dy)) sprites.add(names[column], 0, x, y - 4 + wave, 0, columns[column], 1);
    else sprites.add(names[column], 0, x + wave, y - 4, 0, columns[column], 1, 1);
  }
}
