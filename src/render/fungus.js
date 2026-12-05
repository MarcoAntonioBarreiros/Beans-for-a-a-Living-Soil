// Desenho do fungo: cada nó da rede é um pixel claro (a cor do fio do sprite aprovado), a ponta
// que cresce leva o sprite da ponta de hifa virado para o rumo dela, e o esporo fica na origem.
// Giro e espelho do sprite da ponta (desenhado virado para a direita) para cada rumo.
const turnOf = [0, 2, 1, 3, 0, 2, 1, 3], flipOf = [0, 0, 0, 1, 1, 1, 1, 0];
const stepX = [1, 1, 0, -1, -1, -1, 0, 1], stepY = [0, 1, 1, 1, 0, -1, -1, -1];

export function drawFungus(sprites, view, fungus) {
  const w = view.width, h = view.height;
  for (let id = 0; id < fungus.count; id++) {
    const x = fungus.x[id] - view.x, y = fungus.y[id] - view.y;
    if (x < -8 || y < -8 || x > w + 8 || y > h + 8) continue;
    if (fungus.estado[id] === 1) {
      const d = fungus.dir[id];
      sprites.add('fungoPonta', 0, x - 3 - 2 * stepX[d], y - 1 - 2 * stepY[d], flipOf[d], 0, 0, turnOf[d]);
    } else sprites.add('fungoPonta', 0, x, y - 1, 0, 2, 1);
  }
  for (const spore of fungus.spores) sprites.add('fungoEsporo', 0, spore.x - view.x - 2, spore.y - view.y - 2);
}
