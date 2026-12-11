# Tarefa de agora: a vegetação aprovada (Lote 24) no jogo

Este arquivo é a tarefa da vez. Ele é sobrescrito a cada entrega (padrão aprovado pelo Marco em
11/12/2026). Branch: `vegetacao-v1`, criada da `main`. **Sem merge na `main`.**

## O pedido do Marco (11/12/2026)

Ele aprovou, na página de teste, a vegetação nova e a luz dela: "Ficou bom assim... Envie que vou pedir
para integrar no jogo". Quer isso **no jogo que está no ar** (`main`, `?cena=fase`), antes da fase da
água. O que ele já tinha dito da vegetação do jogo: as formas são grosseiras, "parece geleia"; acha
horríveis as plantas que crescem uma em cima da outra; os fungos com esporos e conídios estão raros;
nunca pediu diferença entre a vegetação da superfície e a do fundo; a vegetação tem de responder ao
toque. Sobre a luz: "Essa luz é fake... A vegetação deve emitir luz".

Decisões dele para esta tarefa:
- a base é a `main` pura. **Nada** da `luz-l2`, da `lugares-l1` nem da `agua-a1` entra aqui;
- as plantas antigas que não ganharam peça **saem da fase** (lista abaixo).

## A referência: o que tem de aparecer no jogo

Pasta (só leitura; copie para o repositório o que precisar):
`C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\oficiais\lote24-vegetacao\`

1. `LEIA-integracao.md` — leia primeiro. As regras que o Marco aprovou estão lá.
2. `previa-4-plantas-dobrando.html` — a página aprovada. Abra, ligue **Escuro** e passe o colêmbolo
   pelas plantas. É assim que tem de ficar no jogo: forma, dobra e luz.
3. `previas\previa-3-contexto-4x.png` — como fica um trecho de galeria (chão, parede, teto e poça).
4. `pecas\` (42 PNG + `pecas.json`) e `scripts\` (`plantas.js`, `plantas-verlet.js`, `luz.js`,
   `pecas-dados.js`).

Se o resultado no jogo ficar diferente da página (forma, cor, dobra ou luz), **pare e avise**. Não
entregue uma aproximação.

## Parte 1 — Forma (primeiro commit)

**Trazer para o repositório.** As peças e o gerador entram como módulos ES em `src/sim/`, sem
dependência e sem etapa de build. O jardim sai da semente da fase: mesma semente, mesmo jardim;
semente nova, jardim novo; cada indivíduo diferente do vizinho.

**O que continua.** A lógica de canteiros do `semearRecife` (`src/sim/recife.js`): onde há vida,
manchas densas e trechos vazios, o caminho com folga e os abrigos da validação livres. Troca-se **o
que é plantado e como é desenhado**.

**De para** (tabela `TIPO` do `recife.js` → gerador de `plantas.js`):

| Hoje no jogo | Passa a ser |
|---|---|
| `cladonia` (arvorezinha) e `tacas` | `G.liquen` (pontas vermelhas e taças) |
| `aspergillus` | `G.conidios` (cabeças azuis) |
| `esporangios` | `G.esporangios` (as três cores) |
| `pilobolus` | `G.chapeu` |
| `musgo`, `estrela` | `G.musgo` (tufos e cápsulas) |
| `tapete`, `almofada` | `G.rasteira_musgo` |
| `fusarium` | `G.rasteira_fusarium` |
| `serratia` | `G.rasteira_serratia` |
| `micelio` | `G.rasteira_micelio` |
| `liquen` (crosta) | `G.rasteira_xanthoria` |
| não existia | `G.plantula` |
| não existia | `G.alga`, só dentro d'água |

**Saem da fase** (não nascem mais; decisão do Marco): `sinemio`, `stemonitis`, `levedura`, `actino`,
`po` e `rede` (mixomiceto amarelo). Os números de espécie podem ficar, para não quebrar o resto.

**Ficam como estão**, sem mexer no desenho: o Trichoderma (`piramide` e `trichoderma`) e as colônias
do arsenal (solubilizadora, Pseudomonas, Bacillus, desnitrificante, rizóbio), porque são munição; e
os minerais (`agulhas`, `concrecao`, `manganes`, `monte`).

**Regras de onde nasce:**
- **Sem regra de profundidade nem de luz.** Toda planta aprovada pode nascer em qualquer zona, da
  superfície ao fundo. Hoje há duas travas a tirar: o elenco por microambiente (`RECIFE.ELENCO`) e a
  quantidade por zona (`RECIFE.CANTEIROS` = 40, 40, 35, 4, 12, 5). A chance de jardim por trecho de
  superfície de galeria passa a ser a mesma em qualquer profundidade.
- **Sem prateleira e sem planta em cima de planta.** Sai a `prateleira` da parede. Em parede e teto a
  planta nasce girada com o apoio (giro 1, 2 e 3 do `rasterizar`), como na página.
- **Nada flutua** (regra do `LEIA-integracao.md`): cada pé e cada coluna de rasteira assentam na
  superfície (`assentar`, e a consulta ao sólido do `rasterizar`); planta com haste só em chão plano na
  largura dos pés; nada sobre quina.
- **Fungos de conídios e de esporângios não podem ser raros.** Jardins densos e variados, como na
  prévia de contexto.

**Célula e cor.** Cada pixel de peça e cada célula de haste vira uma célula `M.VIDA`, com a espécie
certa em `solk` e **a cor do desenho**. Hoje a cor da vegetação é refeita por fórmula (`tomVida`,
`recolorir` e `corEspecie`, em `recife.js`, chamadas também por `cargas.js`, `colembolo.js` e
`fogo.js`): contorno escuro, brilho e sombra acompanhando a borda. Para as plantas novas isso sai:
cor chapada por parte, como na peça. Os efeitos que já mudam a cor (seca longa, ácido que desbota)
continuam, aplicados sobre a cor carimbada.

**Continua sendo matéria.** Quebra, queima, é comida pelo colêmbolo, o ácido desbota, o Trichoderma
consome o Fusarium, o Fusarium perto da ferida apodrece a raiz, o Aspergillus solta esporos. Nenhuma
regra de jogo some.

**O que cresce na partida** (micélio e Fusarium): cresce pondo peças rasteiras novas na borda, já
assentadas. Nunca mancha por fórmula.

## Parte 2 — Dobra (segundo commit)

Leve a física do `plantas-verlet.js`: a haste é uma corrente de nós a cada 2 células (distância,
rigidez de dobra, volta fraca ao repouso), presa na raiz; o corpo, as patas e as antenas do colêmbolo
empurram os nós; a peça da ponta tem raio de contato do tamanho dela; a planta parada dorme. Rasteira
não dobra.

No jogo a dobra é **só desenho**. A grade guarda a planta em repouso; a planta tocada é desenhada ao
longo da corrente dobrada, só com as células que ainda existem (o que foi comido ou queimado não
volta). O hash da simulação não muda com a dobra.

## Parte 3 — Luz (terceiro commit, que possa ser desfeito sozinho)

As regras estão no `LEIA-integracao.md` e valem inteiras:
- a luz **não tinge o desenho**;
- a peça que dá luz aparece **acesa** (o brilho sobe e o matiz fica; nunca lava para branco) e solta
  brilho **com a forma dela**;
- a poça de luz acende o chão e a parede em volta e respeita parede;
- quem dá luz, por espécie, e os pulsos: a tabela do `LEIA-integracao.md` e os valores do
  `scripts\luz.js` (cor, força, raio e pulso de cada peça).

No jogo isso entra no sistema de luz que já existe (emissão, luz espalhada e bloom), não como camada
de canvas. A vegetação vira uma classe própria na luz: não barra a luz, não recebe sombreado de
relevo e mantém a cor desenhada. (Conferido em 11/12 por quem planejou: hoje a luz trata a vegetação
como parede e a sombreia como relevo. Confira de novo antes de mexer.)

Seletor **Luz da vegetação**: 0, 50, 100, 150 e 200%, padrão 100%. É ajuste gráfico: não altera a
simulação.

Não mude `LUZ.AMBIENTE`, exposição, bloom geral nem outros valores de `LUZ` além do que isto exige. A
fase continua escura. O que foi reprovado na `lugares-l1` e não pode voltar: luz somada em cima da
própria planta até estourar, e planta virando contorno fino e apagado.

**Limite conhecido, para medir e relatar, não para corrigir aqui.** Na `main` a grade da luz (1
amostra a cada 4 × 4 células) é presa à câmera: medido em 11/12, 6,7% dos pixels mudam de brilho a
cada célula que a câmera anda. Meça o mesmo com a simulação parada e a câmera andando 1 célula por
quadro, com o seletor em 0% e em 100%, e relate os dois números.

## O que não muda

Terreno, galerias, validação, colêmbolo, cargas, raiz, clima, minhoca, bancadas e as regras de jogo.
Teste que confere **forma antiga** pode ser reescrito para a forma nova; teste de **regra de jogo**
não se apaga.

## Testes novos

- mesma semente, mesmo jardim; a mesma partida, com o colêmbolo atravessando um jardim, dá o mesmo
  hash da simulação com a dobra ligada e desligada;
- nas sementes 1 e 3: nenhum pé solto, nenhuma coluna de rasteira sem chão, nenhuma célula de planta
  dentro do sólido, nenhuma planta apoiada em planta;
- cada tipo aprovado aparece em todas as zonas (a alga, onde houver água);
- nenhuma célula dos tipos que saíram na fase gerada;
- a célula carimbada tem a cor do pixel da peça (sem seca e sem ácido).

`npm test` passa antes de cada push.

## Custo

Meça com `?painel=1`, na semente 3, antes e depois, nos mesmos pontos: milissegundos por tique e por
quadro. O custo da página (~3,5 ms por quadro em canvas 2D) é só referência.

## Entrega

Três commits (forma, dobra, luz), cada um com `npm test` passando. Push da `vegetacao-v1` e **pare**.
O painel do mapa ("ir") leva a: um jardim denso, uma parede e um teto com plantas, uma poça com alga
e um tapete de Fusarium.

Diga ao Marco:
1. como abrir (`?cena=fase&semente=3`) e aonde ir;
2. o que observar: as formas, o colêmbolo dobrando as plantas, a luz no escuro;
3. capturas dos mesmos pontos na `main` e na `vegetacao-v1`, e uma gravação curta do colêmbolo
   atravessando um jardim;
4. os números: custo antes e depois, a medida da luz com a câmera andando (0% e 100%), e a contagem
   de plantas por tipo e por zona;
5. o que aconteceu com cada espécie antiga (virou qual planta, saiu ou ficou).

**Se algo do plano não funcionar, pare e avise, com o problema e as alternativas. Não troque a
solução por conta própria e não mexa na forma aprovada para "resolver".** Se a Parte 3 não fechar,
faça push das Partes 1 e 2 e relate a luz à parte.
