// Capturas do gerador de fase em Node, sem navegador: para cada semente, o mapa inteiro da fase
// (cor), o mesmo com a rede de poros por cima e o registro da validação. Com --telas, também três
// telas em tamanho real (CAMERA_LARGURA × TELA_ALTURA células, ampliadas --amplia vezes): do topo do
// solo, do meio do horizonte B e do fundo, no meio da fase. Com --recife (G3), um close de cada
// espécie do recife que a semente tem (a maior colônia dela; 120 × 75 células, ampliadas 6 vezes).
//   node ferramentas/mapa-fase.js 1 2 3 --saida <pasta> [--reduz 2] [--telas] [--recife] [--amplia 2]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gerarFase, NOME_FAIXA } from '../src/sim/fase.js';
import { NOME_ESPECIE } from '../src/sim/recife.js';
import { P } from '../src/sim/params.js';
import { mapa, marcas } from '../src/render/mapa.js';
import { writePNG } from './png.js';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const k = args.indexOf(name); return k >= 0 ? args.splice(k, 2)[1] : fallback; };
const saida = opt('--saida', 'capturas-fase'), k = Number(opt('--reduz', 1)) | 0 || 1, amplia = Number(opt('--amplia', 2)) | 0 || 1;
const telas = args.includes('--telas') ? args.splice(args.indexOf('--telas'), 1) : null;
const recife = args.includes('--recife') ? args.splice(args.indexOf('--recife'), 1) : null;
// Recorte da cor da fase (x0, y0, largura, altura), ampliado a vezes.
function recorte(fase, x0, y0, w, h, a) {
  const out = new Uint8Array(w * a * h * a * 4);
  for (let y = 0; y < h * a; y++) for (let x = 0; x < w * a; x++) {
    const i = (y0 + Math.floor(y / a)) * fase.width + x0 + Math.floor(x / a), o = (y * w * a + x) * 4;
    if (fase.mat[i]) { out[o] = fase.rgb[i * 3]; out[o + 1] = fase.rgb[i * 3 + 1]; out[o + 2] = fase.rgb[i * 3 + 2]; } else { out[o] = 8; out[o + 1] = 10; out[o + 2] = 14; }
    out[o + 3] = 255;
  }
  return { width: w * a, height: h * a, data: out };
}
mkdirSync(saida, { recursive: true });
for (const s of args.map(Number)) {
  const t0 = performance.now(), fase = gerarFase(s), ms = Math.round(performance.now() - t0);
  const cor = mapa(fase, k, false), rede = marcas(fase, mapa(fase, k, true), k);
  writePNG(join(saida, `fase-${s}-cor.png`), cor.width, cor.height, cor.data);
  writePNG(join(saida, `fase-${s}-rede.png`), rede.width, rede.height, rede.data);
  let abertas = 0;
  for (let i = 0; i < fase.mat.length; i++) if (!fase.mat[i]) abertas++;
  const linhas = [`Semente ${s} (gerada em ${ms} ms${fase.sorteios ? `; sorteada de novo ${fase.sorteios} vez(es), semente usada ${fase.sementeUsada}` : ''})`,
    `Tamanho: ${fase.width} × ${fase.height} células; aberto: ${(100 * abertas / fase.mat.length).toFixed(1)}% (com o céu).`,
    `Faixas (linha média): ${['superficie', 'peTopo', 'peBase', 'fundo'].map((n, j) => `${NOME_FAIXA[j + 1]} desde ${Math.round(fase.faixas[n].reduce((a, b) => a + b) / fase.width)}`).join('; ')}.`,
    `Galerias: ${fase.galerias.filter(g => g.tipo === 2).length} anécicas (uma até o fundo), ${fase.galerias.filter(g => g.tipo === 3).length} endógicas; ${fase.raizes.length} raízes mortas; ${fase.camaras.length} câmaras; ${fase.corredores.length} corredores.`,
    `Bolsões: ${fase.bolsoes.map(b => b.tipo).join(', ') || 'nenhum'}.`,
    `Abrigos achados pela validação: ${fase.validacao.abrigos.length}.`, '', 'Registro da validação:', ...fase.registro.map(t => '- ' + t)];
  linhas.splice(5, 0, `Mistura (peças): ${Object.entries(fase.mistura).map(([n, v]) => `${v} ${n}`).join('; ')}.`);
  if (telas) {
    const w = P.CAMERA_LARGURA, h = P.TELA_ALTURA, x0 = (fase.width - w) >> 1, media = n => Math.round(fase.faixas[n].reduce((a, b) => a + b) / fase.width);
    const ys = { a: media('superficie') - 40, b: ((media('peBase') + media('fundo')) >> 1) - (h >> 1), fundo: fase.height - h };
    for (const [nome, y0] of Object.entries(ys)) {
      const r = recorte(fase, x0, Math.max(0, Math.min(fase.height - h, y0)), w, h, amplia);
      writePNG(join(saida, `fase-${s}-tela-${nome}.png`), r.width, r.height, r.data);
    }
  }
  if (recife) {
    // A maior colônia de cada espécie em cada forma (G3b: as variações de forma).
    const maior = new Map(), chave = c => `${String(c.especie).padStart(2, '0')}-${c.forma}`;
    for (const c of fase.recife.colonias) if (!maior.has(chave(c)) || c.celulas > maior.get(chave(c)).celulas) maior.set(chave(c), c);
    linhas.push('', 'Closes do recife (a maior colônia de cada espécie, em cada forma):');
    for (const [k, c] of [...maior].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
      const e = c.especie, so = t => t.normalize('NFD').replace(/[^a-z ]/gi, '').split(' ')[0];
      const w = 120, h = 75, [a, b, cx, cy] = c.caixa;
      const x0 = Math.max(0, Math.min(fase.width - w, ((a + cx) >> 1) - (w >> 1))), y0 = Math.max(0, Math.min(fase.height - h, ((b + cy) >> 1) - (h >> 1)));
      const r = recorte(fase, x0, y0, w, h, 6);
      const nome = `fase-${s}-recife-${String(e).padStart(2, '0')}-${so(NOME_ESPECIE[e])}-${so(c.forma)}.png`;
      writePNG(join(saida, nome), r.width, r.height, r.data);
      linhas.push(`- ${nome}: ${NOME_ESPECIE[e]} (${c.forma}), ${c.celulas} células, em (${c.x}, ${c.y}).`);
    }
  }
  writeFileSync(join(saida, `fase-${s}.txt`), linhas.join('\n') + '\n');
  console.log(linhas.join('\n'), '\n');
}
