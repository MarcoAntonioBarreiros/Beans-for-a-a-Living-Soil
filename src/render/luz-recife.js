import { LUZ } from '../sim/params.js';
import { ESPECIE } from '../sim/recife.js';

// O recife dá luz (decisão do Marco, 11/12/2026; docs/recife-luz.md). Só desenho: a tabela de
// LUZ.RECIFE (params.js), por número de espécie, para o shader da cena (shaders/pintura.js).
const R = LUZ.RECIFE;
export const NIVEL = Object.freeze({ sem: 0, lanterna: 1, rede: 2, tapete: 2, perigo: 3, municao: 4 });

// Por espécie (índice = o número em ESPECIE; 0 e os que faltarem não brilham): força, nível, cor da
// luz (0 a 1), se a cor é fixa também no tipo "cor do corpo" e o ritmo do piscar (s).
export function tabelaLuzRecife() {
  const n = Math.max(...Object.values(ESPECIE)) + 1;
  const t = { n, forca: new Array(n).fill(0), nivel: new Array(n).fill(0), cor: Array.from({ length: n }, () => [1, 1, 1]),
    fixa: new Array(n).fill(0), pisca: new Array(n).fill(1) };
  for (const [nome, k] of Object.entries(ESPECIE)) {
    const e = R.ESPECIE[nome];
    if (!e) continue;
    t.nivel[k] = NIVEL[e[0]];
    t.forca[k] = t.nivel[k] ? e[1] : 0;
    if (R.COR[nome]) t.cor[k] = R.COR[nome].map(v => v / 255);
    t.fixa[k] = R.COR_FIXA.includes(nome) ? 1 : 0;
    t.pisca[k] = R.PISCA_S[nome] ?? 1;
  }
  return t;
}

// A maior emissão que uma célula de recife chega a ter, com o seletor em 100% (canal mais forte da
// cor da luz, que no tipo "cor do corpo" é no máximo 1): força × respiração × molhado × piscar.
export function emissaoMaximaRecife() {
  const t = tabelaLuzRecife(), molhado = Math.max(...R.AGUA);
  let max = 0;
  for (let k = 0; k < t.n; k++) {
    if (!t.forca[k]) continue;
    const pisca = t.nivel[k] === NIVEL.municao ? 1 + R.PISCA : 1;
    max = Math.max(max, t.forca[k] * (1 + R.RESPIRA) * molhado * pisca);
  }
  return max;
}
