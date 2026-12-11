import { M } from './params.js';

// Medida de retidão das cavidades (docs/tarefa.md, fase da água): nas células de contorno (sólido
// encostado, pelos 4 lados, numa cavidade), a fração que está em trechos retos, horizontais ou
// verticais, de RETO células ou mais. Um trecho horizontal é uma fileira de contornos seguidos na
// mesma linha com a cavidade do mesmo lado (em cima ou embaixo); o vertical, na mesma coluna com a
// cavidade à esquerda ou à direita. Cavidade: ar, água ou colônia do recife abaixo do céu (céu =
// `ceu(i)` verdadeiro). A borda do mundo (pedra das bordas e do fundo) fica de fora.
export const RETO = 12;
export function retidao(W, H, mat, ceu, reto = RETO) {
  const cav = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const m = mat[i]; cav[i] = (m === M.AR || m === M.AGUA || m === M.VIDA || m === M.GAS) && !ceu(i) ? 1 : 0; }
  const solido = i => !cav[i] && mat[i] !== M.AR && mat[i] !== M.AGUA && mat[i] !== M.VIDA && mat[i] !== M.GAS;
  const contorno = new Uint8Array(W * H), noReto = new Uint8Array(W * H);
  let total = 0;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x;
    if (!solido(i)) continue;
    const c = (cav[i - W] ? 1 : 0) | (cav[i + W] ? 2 : 0) | (cav[i - 1] ? 4 : 0) | (cav[i + 1] ? 8 : 0);
    if (c) { contorno[i] = c; total++; }
  }
  // Trechos: para cada lado da cavidade, as fileiras de contorno com aquele bit.
  const marca = (passoIni, passos, passo, bit, comp) => {
    let ini = -1, n = 0;
    for (let k = 0; k <= passos; k++) {
      const i = passoIni + k * passo, tem = k < passos && (contorno[i] & bit);
      if (tem) { if (ini < 0) ini = k; n++; continue; }
      if (n >= comp) for (let q = ini; q < ini + n; q++) noReto[passoIni + q * passo] = 1;
      ini = -1; n = 0;
    }
  };
  for (let y = 2; y < H - 2; y++) { marca(y * W, W, 1, 1, reto); marca(y * W, W, 1, 2, reto); }
  for (let x = 2; x < W - 2; x++) { marca(x, H, W, 4, reto); marca(x, H, W, 8, reto); }
  let retos = 0;
  for (let i = 0; i < W * H; i++) if (noReto[i]) retos++;
  return { total, retos, fracao: total ? retos / total : 0 };
}
