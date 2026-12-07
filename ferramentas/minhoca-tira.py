# Gera src/sim/minhoca-tira.js: a tira reta da minhoca (peças aprovadas do lote 18b, em
# assets/sprites/minhoca/), sem o contorno de borda (o motor refaz o contorno depois de deformar),
# como paleta + índices em RLE (base64). A simulação lê a tira para pintar as células do corpo.
# Ordem, da cauda para a cabeça, como no teste de peristaltismo aprovado: cauda, 8 segmentos,
# clitelo (início, 2 clitelares, fim), 3 segmentos, prostômio.
# Uso: python ferramentas/minhoca-tira.py
import base64, json, os
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = os.path.join(RAIZ, 'assets', 'sprites', 'minhoca')
SAIDA = os.path.join(RAIZ, 'src', 'sim', 'minhoca-tira.js')
PECAS = json.load(open(os.path.join(PASTA, 'minhoca.json'), encoding='utf-8'))['pecas']
ORDEM = ['minhoca-cauda'] + ['minhoca-segmento-%d' % (1 + k % 2) for k in range(8)] + \
        ['minhoca-clitelo-inicio', 'minhoca-clitelo', 'minhoca-clitelo', 'minhoca-clitelo-fim'] + \
        ['minhoca-segmento-%d' % (1 + k % 2) for k in range(3)] + ['minhoca-prostomio']
CONTORNO = (58, 36, 38)

acima = max(PECAS[n]['eixo_y'] for n in ORDEM)
abaixo = max(PECAS[n]['tamanho'][1] - PECAS[n]['eixo_y'] for n in ORDEM)
W = sum(PECAS[n]['tamanho'][0] for n in ORDEM)
H = acima + abaixo
tira = Image.new('RGBA', (W, H), (0, 0, 0, 0))
x = 0
for n in ORDEM:
    im = Image.open(os.path.join(PASTA, PECAS[n]['arquivo'])).convert('RGBA')
    tira.alpha_composite(im, (x, acima - PECAS[n]['eixo_y']))
    x += im.width

# Miolo: o contorno da borda da silhueta vira a cor de dentro (o motor refaz o contorno).
t = tira.load()
miolo = tira.copy()
m = miolo.load()
for y in range(H):
    for xx in range(W):
        if t[xx, y][3] and t[xx, y][:3] == CONTORNO:
            viz = [(xx + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            if any(not (0 <= a < W and 0 <= b < H) or t[a, b][3] == 0 for a, b in viz):
                dentro = [t[a, b] for a, b in viz if 0 <= a < W and 0 <= b < H and t[a, b][3] and t[a, b][:3] != CONTORNO]
                m[xx, y] = dentro[0] if dentro else t[xx, y]

paleta, idx = [], {}
dados = bytearray()
for y in range(H):
    linha = []
    for xx in range(W):
        p = m[xx, y]
        if p[3] < 128: linha.append(0); continue
        c = p[:3]
        if c not in idx:
            paleta.append(c); idx[c] = len(paleta)
        linha.append(idx[c])
    k = 0
    while k < W:
        v, n = linha[k], 1
        while k + n < W and linha[k + n] == v and n < 255: n += 1
        dados += bytes((n, v)); k += n
assert len(paleta) < 255
js = ('// Gerado por ferramentas/minhoca-tira.py a partir de assets/sprites/minhoca/ (lote 18b aprovado).\n'
      '// Tira reta da minhoca, cauda em x = 0, cabeça à direita; eixo do corpo na linha `eixo`; sem o\n'
      '// contorno de borda. `dados`: RLE (repetições, índice) por linha, em base64; índice 0 = vazio.\n'
      'export const TIRA = %s;\n') % json.dumps({
          'largura': W, 'altura': H, 'eixo': acima, 'contorno': list(CONTORNO),
          'paleta': [list(c) for c in paleta], 'dados': base64.b64encode(bytes(dados)).decode()}, separators=(',', ':'))
open(SAIDA, 'w', encoding='utf-8', newline='\n').write(js)
print('tira', W, 'x', H, 'eixo', acima, 'cores', len(paleta), 'bytes', len(js))
