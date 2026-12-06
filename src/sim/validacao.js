import { M, PERMEABILITY, FASE as F } from './params.js';
import { REDE, FAIXA } from './fase.js';

// Validação automática da fase (seção 7 de docs/gerador-fase.md). Confere, nesta ordem:
//   1. caminho da superfície ao fundo com folga para o colêmbolo (quadrado livre de FOLGA células);
//   2. abrigos alcançáveis e espaçados (definição provisória: vão livre de ABRIGO_W × ABRIGO_H com
//      chão embaixo; ao menos ABRIGO_MIN, a ABRIGO_ESPACO uns dos outros, e nenhum ponto alcançável
//      a mais de ABRIGO_ALCANCE de um abrigo);
//   3. a raiz tem por onde descer (atravessar o pé-de-grade por solo permeável ou poro);
//   4. nada desaba sozinho (todo sólido nasce ancorado; nada solto, nenhuma água livre).
// Quando algo falha, corrige abrindo o mínimo (passagem, abrigo, bioporo) e confere de novo; depois
// de TENTATIVAS correções desiste e o gerador sorteia de novo. Tudo o que fez vai para o registro.

// Soma acumulada das células sólidas: S[(y + 1) × (W + 1) + x + 1] = sólidos em [0, x] × [0, y].
function somas(g) {
  const { W, H, mat } = g, S = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let linha = 0;
    for (let x = 0; x < W; x++) {
      linha += mat[y * W + x] !== M.AR ? 1 : 0;
      S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + linha;
    }
  }
  return S;
}
// Sólidos no retângulo [x, x + w) × [y, y + h).
function solidos(S, W, x, y, w, h) {
  const a = y * (W + 1) + x, b = (y + h) * (W + 1) + x;
  return S[b + w] - S[b] - S[a + w] + S[a];
}

// Busca em largura das posições (canto de cima à esquerda) em que cabe o quadrado de folga,
// a partir das posições dadas; guarda de onde veio cada uma, para refazer o caminho.
function busca(g, livre, inicio) {
  const { W } = g, N = livre.length, pai = new Int32Array(N).fill(-2), fila = new Int32Array(N);
  let a = 0, b = 0;
  for (const i of inicio) if (livre[i] && pai[i] === -2) { pai[i] = -1; fila[b++] = i; }
  while (a < b) {
    const i = fila[a++], x = i % W;
    for (const j of [i - 1, i + 1, i - W, i + W]) {
      if (j < 0 || j >= N || (j === i - 1 && x === 0) || (j === i + 1 && x === W - 1)) continue;
      if (livre[j] && pai[j] === -2) { pai[j] = i; fila[b++] = j; }
    }
  }
  return { pai, fila, total: b };
}

// Abre (ar) um disco de raio r e registra na rede como passagem do validador.
function abrirDisco(g, cx, cy, r) {
  const { W, H } = g, r2 = r * r + r;
  let n = 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = cx + dx, y = cy + dy;
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || dx * dx + dy * dy > r2) continue;
    const i = y * W + x;
    if (g.mat[i] === M.AR) continue;
    g.mat[i] = M.AR; g.wat[i] = g.anchor[i] = g.tex[i] = 0;
    g.rgb[i * 3] = g.rgb[i * 3 + 1] = g.rgb[i * 3 + 2] = 0;
    g.rede[i] = REDE.LIGACAO; n++;
  }
  return n;
}
function abrirLinha(g, x0, y0, x1, y1, r) {
  const L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  let n = 0;
  for (let s = 0; s <= L; s += 2) n += abrirDisco(g, x0 + Math.trunc((x1 - x0) * s / L), y0 + Math.trunc((y1 - y0) * s / L), r);
  return n;
}
// Nicho-abrigo aberto pelo validador ao lado do colêmbolo parado em (px, py) (canto do quadrado de
// folga): um vão ABRIGO_W × ABRIGO_H com o chão na altura dos pés dele, à direita, à esquerda ou
// centrado, onde o chão for mais sólido. Cantos de cima arredondados.
function abrirNicho(g, soma, px, py) {
  // O nicho é um pouco maior que o vão exigido (a busca dos abrigos anda de 4 em 4 colunas).
  const { W } = g, S = F.FOLGA, AW = F.ABRIGO_W + 8, AH = F.ABRIGO_H + 4, base = py + S, y0 = base - AH;
  if (y0 < g.sup[Math.min(W - 1, px)] + 4 || base + 3 >= g.H) return null;
  let melhor = null, nota = Infinity;
  for (const x0 of [px + S - 2, px + 2 - AW, px + ((S - AW) >> 1)]) {
    if (x0 < 2 || x0 + AW > W - 2) continue;
    const furos = AW * 3 - solidos(soma, W, x0, base, AW, 3), aberto = AW * AH - solidos(soma, W, x0, y0, AW, AH);
    const n = furos * 64 + aberto;
    if (n < nota) { nota = n; melhor = x0; }
  }
  if (melhor === null) return null;
  let n = 0;
  for (let y = y0; y < base; y++) for (let x = melhor; x < melhor + AW; x++) {
    const c = Math.min(x - melhor, melhor + AW - 1 - x), t = y - y0;
    if (c + t < 4) continue;
    n += abrirDisco(g, x, y, 0);
  }
  return n ? { x: melhor + (AW >> 1), y: y0 + (AH >> 1), n } : null;
}

export function validar(g) {
  const registro = [], { W, H } = g, S = F.FOLGA, meia = S >> 1;
  let correcoes = 0, caminho = [], abrigos = [], ok = false, raizOk = false, caminhoOk = false, abrigosOk = false;
  for (let tentativa = 0; tentativa <= F.TENTATIVAS; tentativa++) {
    const soma = somas(g), N = W * H, livre = new Uint8Array(N);
    for (let y = 0; y + S <= H; y++) for (let x = 0; x + S <= W; x++) livre[y * W + x] = solidos(soma, W, x, y, S, S) === 0 ? 1 : 0;
    // 1. Caminho com folga: do céu (linha de cima) até o corpo entrar na faixa do fundo.
    const inicio = [];
    for (let x = 0; x + S <= W; x++) inicio.push(x);
    const { pai, fila, total } = busca(g, livre, inicio);
    let chegada = -1;
    for (let k = 0; k < total; k++) {
      const i = fila[k], x = i % W, y = (i - x) / W;
      if (y + meia >= g.fundo[x + meia]) { chegada = i; break; }
    }
    caminhoOk = chegada >= 0;
    if (!caminhoOk) {
      // A posição alcançada mais funda e, entre as livres ligadas ao fundo, a mais próxima dela.
      let funda = fila[0];
      for (let k = 0; k < total; k++) if (fila[k] > funda) funda = fila[k];
      const fx = funda % W, fy = (funda - fx) / W, baixo = [];
      for (let x = 0; x + S <= W; x++) for (let y = g.fundo[x]; y + S <= H; y++) baixo.push(y * W + x);
      const deBaixo = busca(g, livre, baixo);
      let alvo = -1, melhor = Infinity;
      for (let k = 0; k < deBaixo.total; k++) {
        const i = deBaixo.fila[k], x = i % W, y = (i - x) / W, d = (x - fx) ** 2 + (y - fy) ** 2;
        if (y > fy && d < melhor) { melhor = d; alvo = i; }
      }
      const tx = alvo >= 0 ? alvo % W : fx, ty = alvo >= 0 ? (alvo - tx) / W : g.fundo[fx] + 60;
      const n = abrirLinha(g, fx + meia, fy + meia, tx + meia, ty + meia, F.LIGACAO_R);
      correcoes++;
      registro.push(`Sem caminho com folga de ${S} células da superfície ao fundo: abri uma passagem de (${fx + meia}, ${fy + meia}) a (${tx + meia}, ${ty + meia}), raio ${F.LIGACAO_R} (${n} células).`);
      continue;
    }
    // Pontos (centro do quadrado, a cada 6 passos) da superfície ao fundo, em pares (x, y).
    const pontos = [];
    for (let i = chegada, k = 0; i >= 0; i = pai[i], k++) if (k % 6 === 0) pontos.push(i);
    caminho = [];
    for (let k = pontos.length - 1; k >= 0; k--) { const i = pontos[k], x = i % W; caminho.push(x + meia, (i - x) / W + meia); }
    // 2. Abrigos: vão livre AW × AH dentro do solo, alcançável e com chão (sólido até 6 células
    //    abaixo em pelo menos metade das colunas).
    const visto = pai, candidatos = [], AW = F.ABRIGO_W, AH = F.ABRIGO_H;
    for (let y = 0; y + AH + 6 <= H; y += 2) for (let x = 0; x + AW <= W; x += 4) {
      if (y < g.sup[x + (AW >> 1)] + 4 || solidos(soma, W, x, y, AW, AH) !== 0) continue;
      let chao = 0;
      for (let c = x; c < x + AW; c += 2) if (solidos(soma, W, c, y + AH, 1, 6) > 0) chao++;
      if (chao * 2 < AW >> 1) continue;
      if (visto[(y + AH - S) * W + x + ((AW - S) >> 1)] === -2) continue;
      candidatos.push([x, y]);
    }
    abrigos = [];
    for (const [x, y] of candidatos)
      if (abrigos.every(a => (a.x - x) ** 2 + (a.y - y) ** 2 >= F.ABRIGO_ESPACO ** 2)) abrigos.push({ x, y, w: AW, h: AH });
    // Pontos alcançáveis dentro do solo (amostra de 16 em 16), do mais longe de um abrigo ao mais perto.
    const longe = [];
    for (let k = 0; k < total; k++) {
      const i = fila[k], x = i % W, y = (i - x) / W;
      if ((x & 15) || (y & 15) || y < g.sup[x + meia] + 8) continue;
      let d = Infinity;
      for (const a of abrigos) d = Math.min(d, (a.x + (AW >> 1) - x - meia) ** 2 + (a.y + (AH >> 1) - y - meia) ** 2);
      longe.push([d, i]);
    }
    longe.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    abrigosOk = abrigos.length >= F.ABRIGO_MIN && (!longe.length || longe[0][0] <= F.ABRIGO_ALCANCE ** 2);
    if (!abrigosOk) {
      correcoes++;
      let feito = null;
      for (let k = 0; k < longe.length && k < 12 && !feito; k++) feito = abrirNicho(g, soma, longe[k][1] % W, Math.floor(longe[k][1] / W));
      const motivo = abrigos.length < F.ABRIGO_MIN ? `Só ${abrigos.length} abrigos (mínimo ${F.ABRIGO_MIN})`
        : `Ponto alcançável a ${Math.round(Math.sqrt(longe[0][0]))} células do abrigo mais próximo (máximo ${F.ABRIGO_ALCANCE})`;
      if (!feito) { registro.push(`${motivo}, e não achei onde abrir um nicho.`); break; }
      registro.push(`${motivo}: abri um nicho-abrigo em (${feito.x}, ${feito.y}) (${feito.n} células).`);
      continue;
    }
    // 3. A raiz desce: do solo da superfície, por células permeáveis, até abaixo do pé-de-grade.
    const perm = new Uint8Array(N);
    for (let i = 0; i < N; i++) perm[i] = g.mat[i] === M.AR || PERMEABILITY[g.mat[i]] > 0 ? 1 : 0;
    const topo = [];
    for (let x = 1; x < W - 1; x++) topo.push(g.sup[x] * W + x);
    const raiz = busca(g, perm, topo);
    raizOk = false;
    for (let k = 0; k < raiz.total; k++) {
      const i = raiz.fila[k], x = i % W, y = (i - x) / W;
      if (y >= g.peBase[x] + 8 && g.faixa(x, y) >= FAIXA.B) { raizOk = true; break; }
    }
    if (!raizOk) {
      let bx = W >> 1, fino = Infinity;
      for (let x = W >> 3; x < W - (W >> 3); x++) if (g.peBase[x] - g.peTopo[x] < fino) { fino = g.peBase[x] - g.peTopo[x]; bx = x; }
      const n = abrirLinha(g, bx, g.peTopo[bx] - 10, bx, g.peBase[bx] + 10, 4);
      correcoes++;
      registro.push(`A raiz não tinha por onde atravessar o pé-de-grade: abri um bioporo em x = ${bx} (${n} células).`);
      continue;
    }
    ok = true;
    break;
  }
  // 4. Estabilidade: todo sólido nasce ancorado e não há água livre.
  let soltos = 0, agua = 0;
  for (let i = 0; i < g.mat.length; i++) {
    if (g.mat[i] !== M.AR && !g.anchor[i]) soltos++;
    if (g.mat[i] === M.AGUA) agua++;
  }
  const estavel = soltos === 0 && agua === 0;
  if (!estavel) { ok = false; registro.push(`${soltos} células sólidas soltas e ${agua} de água livre: a fase desabaria.`); }
  registro.push(ok
    ? `Validação: passou${correcoes ? ` depois de ${correcoes} correção(ões)` : ' sem correções'} — caminho com folga até o fundo, ${abrigos.length} abrigos, a raiz atravessa o pé-de-grade, nada solto.`
    : `Validação: não passou (caminho ${caminhoOk ? 'ok' : 'falhou'}, abrigos ${abrigosOk ? 'ok' : 'falharam'}, raiz ${raizOk ? 'ok' : 'falhou'}).`);
  return { ok, correcoes, caminho, abrigos, registro, folga: S };
}
