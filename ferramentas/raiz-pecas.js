// P1: tira das peças da raiz do lote 22 (assets/sprites/raiz/) a silhueta que a simulação usa e grava
// src/sim/raiz-pecas.js. Para cada peça (a versão -miolo, a mesma silhueta da peça com contorno), por
// coluna, a primeira e a última linha opacas (alfa >= 128): a raiz ocupa na grade exatamente as células
// que o desenho cobre. Os testes rodam no Node sem imagens, por isso a silhueta vai como dado.
// Uso: node ferramentas/raiz-pecas.js
import { writeFileSync, readFileSync } from 'node:fs';
import { readPNG } from './png.js';

const base = new URL('../assets/sprites/raiz/', import.meta.url);
const json = JSON.parse(readFileSync(new URL('raiz.json', base), 'utf8'));
const linhas = [];
let buracos = 0;
for (const [nome, p] of Object.entries(json.pecas)) {
  if (p.tipo === 'particula') continue;
  const img = readPNG(new URL(p.miolo, base));
  if (img.width !== p.tamanho[0] || img.height !== p.tamanho[1]) throw Error(`${nome}: tamanho ${img.width}×${img.height} ≠ ${p.tamanho}`);
  const t = [], b = [];
  for (let x = 0; x < img.width; x++) {
    let a = -1, z = -1;
    for (let y = 0; y < img.height; y++) if (img.data[(y * img.width + x) * 4 + 3] >= 128) { if (a < 0) a = y; z = y; }
    for (let y = a; y >= 0 && y <= z; y++) if (img.data[(y * img.width + x) * 4 + 3] < 128) buracos++;
    t.push(a); b.push(z);
  }
  linhas.push(`  '${nome}': { w: ${img.width}, h: ${img.height}, e: ${p.eixo_y}, tipo: '${p.tipo}', t: [${t.join(',')}], b: [${b.join(',')}] },`);
}
const saida = `// Gerado por ferramentas/raiz-pecas.js a partir de assets/sprites/raiz/ (lote 22). Não editar à mão.
// Silhueta de cada peça da raiz: w × h pixels (1 pixel = 1 célula), eixo do ramo na linha e; por coluna,
// a primeira (t) e a última (b) linha opacas (-1: coluna vazia).
export const PECAS = {
${linhas.join('\n')}
};
`;
writeFileSync(new URL('../src/sim/raiz-pecas.js', import.meta.url), saida);
console.log(`${linhas.length} peças; ${buracos} pixels transparentes dentro das colunas`);
