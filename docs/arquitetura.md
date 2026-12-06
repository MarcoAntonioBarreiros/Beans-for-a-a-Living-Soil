# Arquitetura

Fonte única da arquitetura técnica. O que entra em cada etapa está em `e1-prototipo.md`; como se
testa e mede, em `testes-e-benchmarks.md`; a visão do jogo, em `briefing.md`.

Os números deste documento são **pontos de partida para medição**, não valores imutáveis. Mudá-los
exige registrar a medição em `decisoes.md`.

## 1. Princípios

1. **Simulação autoritativa na CPU**, em JavaScript (módulos ES, arrays tipados). **Render em
   WebGL 2.** Não há renderizador WebGL 1: sem WebGL 2 o jogo mostra um diagnóstico legível e para.
2. **A simulação não conhece o renderizador.** `src/sim/` não importa DOM, WebGL, relógio de parede
   nem `Math.random`. Consequências: roda em Node (testes) e pode ir para um Worker no futuro.
3. **O render só lê.** Recebe um retrato da janela visível e nunca escreve no estado da simulação.
4. Sem bundler, sem framework, sem TypeScript. Um `package.json` mínimo (`"type": "module"` e o
   script de teste), **zero dependências**.
5. Não migrar a simulação para shader, Rust/WASM ou WebGPU sem benchmark que demonstre a necessidade.
6. Extensível sem abstração antecipada: cada camada de dados é acessada por um módulo próprio, de
   modo que a representação possa mudar sem tocar em quem a usa.

## 2. Estrutura de pastas

```
index.html
package.json                 "type": "module", script "test": "node --test tests/"
src/main.js                  laço principal, ligação entre entrada, simulação e render
src/sim/params.js            todos os parâmetros numéricos da simulação
src/sim/rng.js               hash inteiro determinístico
src/sim/world.js             páginas, janela quente, armazém frio, região ativa, chunks
src/sim/gen.js               geração procedural por coordenada
src/sim/materials.js         tabela de materiais e passo físico
src/sim/water.js             infiltração, difusão, evaporação, livro-caixa
src/sim/root.js              grafo radicular e crescimento
src/sim/bio.js               camada biológica
src/sim/swarm.js             enxame: células móveis do Bacillus
src/sim/worm.js              minhoca: agente que cava e reveste a galeria
src/sim/fungus.js            fungo: rede de hifas que cola a areia e leva água
src/sim/actions.js           fila de ações do jogador por tique
src/sim/step.js              um tique completo, na ordem fixa
src/render/gl.js             contexto, programas, alvos, envio de texturas
src/render/shaders/*.js      fontes GLSL ES 3.00
src/render/view.js           escala, câmera, retrato da janela
src/render/sprites.js        atlas e passada de sprites
src/render/bacteria.js       desenho do enxame e do biofilme
src/render/worm.js           desenho da minhoca ao longo do caminho
src/render/fungus.js         desenho das hifas, pontas e esporos
src/input/pointer.js         toque/mouse → ações
src/ui/panel.js              painel de diagnóstico
tests/*.test.js              testes da simulação (Node, sem DOM)
```

## 3. Modelo de dados

Uma célula do mundo tem, ao mesmo tempo, um material físico, uma quantidade de água e uma ocupação
biológica. São **camadas independentes**; nenhuma substitui a outra.

| Camada | Array | Conteúdo |
|---|---|---|
| Física | `mat` Uint8 | id do material |
| Física | `flags` Uint8 | bit 0: carimbo de paridade do tique (anti-atualização dupla); bit 1: movida neste tique; bits 2–7: falta de apoio do agregado (`e1c-biologia.md`) |
| Ambiental | `wat` Uint8 | unidades de água da célula (§7) |
| Biológica | `bioOrg` Uint8 | organismo dominante (0 = nenhum) |
| Biológica | `bioInt` Uint8 | intensidade/biomassa simplificada |
| Biológica | `bioEps` Uint8 | EPS deixado pela colônia no grão; persiste sem ela |

Agentes ficam fora da grade, em estruturas próprias: grafo radicular (§8); mais tarde, Miguelito e
organismos móveis. Um agente pode ter "pegada" na grade (a raiz ocupa células `RAIZ`), mas sua
identidade e conectividade vivem na estrutura do agente.

> **Substituído (06/12/2026).** O agente controlado pelo jogador é o colêmbolo, não o Miguelito
> (`referencias/plano-de-jogo-v2.md`; `decisoes.md`).

Mover uma célula (troca de posição entre duas células) **troca todas as camadas juntas**: o material
leva consigo a água e a colonização.

## 4. Armazenamento × contabilidade de atividade

São duas coisas diferentes e não devem ser confundidas.

### 4.1 Armazenamento: páginas, janela quente e armazém frio

- Largura do mundo: `WORLD_W = 1024` células. Profundidade ilimitada, `y` crescendo para baixo.
- O mundo é dividido verticalmente em **páginas** de `PAGE_H = 256` linhas (1024 × 256 células).
- A **janela quente** é um conjunto de arrays **contíguos** (um por camada) com `HOT_PAGES = 4`
  páginas consecutivas (1024 × 1024 células). Toda a simulação lê e escreve aqui, com aritmética de
  índice simples (`i ± 1`, `i ± WORLD_W`). **Não existe transferência de partículas entre chunks nem
  entre páginas dentro da janela quente** — logo, não há fronteira física artificial.
- O **armazém frio** é um `Map<índice da página, cópia dos arrays>` com as páginas já visitadas que
  saíram da janela quente.
- Quando a região ativa (§4.3) se aproxima da borda da janela quente, a janela **desliza uma página**:
  a página que sai é copiada para o armazém frio; os arrays são deslocados (`copyWithin`); a página que
  entra vem do armazém frio, se existir, ou é gerada por `gen.js`.
- **Geração** é função pura de `(semente, x, y)` — nunca de um gerador sequencial nem da ordem em que
  as páginas são pedidas. Gerar página a página ou a região inteira de uma vez dá o mesmo resultado
  (sem costura).
- As bordas laterais do mundo são `PEDRA`.

### 4.2 Contabilidade de atividade: chunks

Chunks de `CHUNK = 32` × 32 células são **apenas um mapa de atividade** sobre a janela quente; não
guardam dados.

- Cada chunk tem um contador de quietude. Qualquer mudança numa célula (material, água ≥ 1 unidade,
  biologia) zera o contador do chunk e, se a célula está a 1 célula de uma borda, o do vizinho.
- Um chunk dorme após `SLEEP_TICKS` tiques sem mudança e é pulado pelo passo físico e pela difusão.
- Chunks com processo pendente que depende do tempo ou do acaso (ápice radicular ativo, colônia
  capaz de crescer ou declinar, célula sujeita a evaporação, agregado em formação ou desagregação)
  **não dormem**. Assim o sono é exato: simular com sono ligado ou desligado produz o mesmo estado
  (teste T3).
- Transferências inteiras de água param sozinhas quando o gradiente é pequeno; é isso que permite ao
  solo úmido dormir.

### 4.3 Região ativa

- Tamanho **fixo em células, igual em todos os aparelhos**: `ACTIVE_W = 640` × `ACTIVE_H = 384`
  (20 × 12 chunks). Só chunks da região ativa são simulados.
- A posição depende **do estado da simulação, nunca da câmera**. Âncora: o **foco da simulação** —
  no E1, o ápice radicular ativo mais profundo (empate: menor id de nó); a partir do E2, o Miguelito.
- Origem alinhada à grade de chunks: horizontalmente centrada no foco e limitada ao mundo;
  verticalmente com o foco a um terço do topo (mais área abaixo do que acima). Só se move quando o
  foco sai de uma caixa central (histerese), em passos de 32 células.
- A janela visível de qualquer aparelho cabe dentro da região ativa (§11). A câmera pode passear
  dentro dela; ações do jogador só valem dentro dela.
- Chunks que saem da região ficam congelados com o estado preservado; os que entram acordam.

> **Substituído em parte (06/12/2026).** O tamanho fixo de 640 × 384 e o foco no estado da
> simulação valem só nas cenas do E1. Na fase gerada, a região ativa é **a janela da câmera mais
> `REGIAO_MARGEM` (64 células) de cada lado**, arredondada aos pedaços de 32 e limitada à fase, e
> vai atrás da câmera pelas ações `REGIAO` e `FOCO` (reproduzíveis). "A partir do E2, o Miguelito"
> vale como o colêmbolo. Custo medido e decisão em `decisoes.md`.

### 4.4 Memória

- Custo: 6 bytes por célula → ~1,6 MB por página; janela quente ~6,3 MB.
- Toda página que já esteve na região ativa conta como **modificada** (a própria simulação a altera)
  e é mantida no armazém frio: **nenhuma modificação se perde**. Páginas geradas e nunca simuladas
  são descartadas ao sair e regeneradas pela semente.
- A memória cresce ~6 MB a cada 1.000 linhas de profundidade visitadas. Para a profundidade prevista
  de uma partida isso é pequeno; o painel mostra o número de páginas frias e a memória estimada.
- Limite previsto: ao passar de `COLD_PAGES_MAX`, páginas frias mais antigas são compactadas. A
  interface (`congelar(página)` / `descongelar(página)`) existe desde o E1a e, nele, apenas copia.
  A compactação só é implementada se a medição pedir. Não há persistência em disco nesta fase.

### 4.5 Atividade fora da região (previsto, não implementado no E1)

O E1 congela o que sai da região ativa. A arquitetura final não pode depender disso para processos
da planta (absorção por raízes antigas, frente de secagem, transporte). O caminho previsto **não** é
simular chunks distantes célula a célula, e sim:

1. **Região ativa** — simulação completa (existe).
2. **Processos da planta** — rodam sobre o grafo radicular (§8) e sobre um **perfil agregado por
   profundidade** (água média por faixa), independentes da grade fina.
3. **Região distante** — guarda um resumo por página (água total, biomassa total) e o tique em que
   foi congelada; ao voltar, uma função de atualização aplica a evolução agregada.

Para isso, desde o E1a: cada página fria registra `tiqueCongelada` e os totais de água e biomassa;
o grafo radicular existe e é conexo.

## 5. Laço temporal e determinismo

- Passo fixo de `TICK_HZ = 30`. O laço acumula tempo real e executa no máximo `MAX_SUBSTEPS = 3`
  tiques por quadro; o excedente é descartado e contado no painel. O render roda por
  `requestAnimationFrame`, independente.
- Um tique executa, sempre nesta ordem: ações do jogador → reposicionamento da região ativa →
  passo físico → água → raiz → biologia → contabilidade de chunks.
- **Ações do jogador são eventos da simulação**: `{tique, ferramenta, x, y, raio}`, enfileiradas e
  aplicadas no início do tique. O arrasto do ponteiro é interpolado em células antes de virar ação.
  A mesma semente com a mesma lista de ações reproduz o mesmo estado.
- **Aleatoriedade por hash**: toda decisão aleatória é `hash(semente, tique, índice da célula ou do
  nó, canal)`, em aritmética inteira de 32 bits. Não há gerador sequencial; o resultado não depende
  da ordem de varredura nem de quais chunks estão acordados.
- A simulação usa só inteiros. Nada na simulação depende de tamanho de tela, taxa de quadros, preset
  gráfico ou posição da câmera.
- Pausa não avança tiques; "passo" avança exatamente um.

## 6. Passo físico

- Varredura dos chunks acordados da região ativa, **de baixo para cima**; o sentido horizontal
  alterna a cada tique.
- **Anti-atualização dupla**: ao mover uma célula, o destino recebe o carimbo de paridade do tique
  (`flags` bit 0). Célula carimbada com a paridade corrente é pulada. Vale principalmente para o que
  sobe ou anda de lado (matéria orgânica boiando, água se espalhando).
- Regras de cada material: `e1-prototipo.md`. A arquitetura só exige que toda regra seja local
  (vizinhança imediata), inteira e que mova células por troca completa de camadas.

## 7. Água

### 7.1 Unidade única

`wat` é a quantidade de água da célula, em unidades inteiras, qualquer que seja o material:

- em célula `AGUA`, é o volume de água livre: de 1 a `W_AGUA` (uma célula cheia);
- nas demais, é a umidade retida, com capacidade `cap[material]` (≤ 255).

A água total do mundo é a soma de `wat`. Não existe outra forma de água.

### 7.2 Regras de conservação

1. **Infiltração**: célula `AGUA` com vizinho poroso com folga (`cap − wat > 0`), abaixo com
   prioridade, depois aos lados, transfere `t = min(água disponível, folga, taxa do material)`.
   Faz-se `origem −= t; destino += t`.
2. **Capacidade menor que a água disponível**: só entra o que cabe; **o restante continua como água
   livre** na célula `AGUA` (parcial), que empoça ou escorre. Nada é descartado. Célula `AGUA` que
   chega a 0 vira `AR`.
3. **Fusão**: água livre que encontra, abaixo, outra célula `AGUA` não cheia transfere para
   completá-la. Evita o acúmulo de células quase vazias.
4. **Deslocamento**: material úmido que cai, escorre ou boia leva seu `wat` (troca completa de
   camadas, §3).
5. **Transformação de material** (areia → agregado, solo → raiz e semelhantes): `wat` é preservado.
   Se ficar acima da capacidade do novo material, o excedente **permanece** e sai por difusão.
   Nunca truncar para a capacidade.
6. **Difusão**: pares de células vizinhas em ordem fixa; fluxo inteiro `t` do mais saturado para o
   menos saturado (saturação relativa `wat/cap`, comparada por produto cruzado, sem ponto
   flutuante), proporcional à condutividade do par, limitado à folga do destino e a não inverter o
   gradiente; `a −= t; b += t`. O par vertical tem viés para baixo (percolação). `AR`, `PEDRA` e
   `AGUA` não participam.
7. **Entradas e saídas intencionais passam pelo livro-caixa** (`ledger`), nunca por arredondamento:

   | Conta | Origem |
   |---|---|
   | `gerada` | umidade inicial de páginas geradas |
   | `adicionada` | ferramenta ÁGUA; chuva (futuro) |
   | `removida` | células apagadas ou substituídas pelo jogador (CAVAR, pintar material) |
   | `evaporada` | evaporação |
   | `absorvida` | absorção pela raiz (futuro) |

**Invariante**: `Σ wat − entradas + saídas` é constante. O painel exibe o saldo; o teste T2 o
verifica. Como `cap ≤ 255` e toda transferência respeita a folga, `wat` não estoura o Uint8.

O modelo é qualitativo: preserva a direção dos fenômenos, não valores hidrológicos.

## 8. Raiz

- A raiz é um **grafo** (árvore) guardado em arrays paralelos, um nó por célula `RAIZ`:
  `x`, `y`, `pai` (índice do nó; −1 na base), `segmento` (id do trecho entre ramificações),
  `ordem` (0 = principal, 1 = lateral…), `tiqueNascimento`, `estado` (interno, ápice ativo, ápice
  pausado).
- Um mapa célula → nó mantém a correspondência 1:1 entre células `RAIZ` e nós.
- **Invariantes**: todo nó alcança a base seguindo `pai`; toda célula `RAIZ` tem exatamente um nó;
  ids de nó e de segmento são estáveis.
- A célula `RAIZ` é um material físico estático (sólido para partículas) e coexiste com `wat` e com
  a camada biológica — uma colônia sobre a raiz não a substitui.
- Ao crescer, a raiz **substitui o material** da célula de destino e **preserva o `wat`** (§7.2-5).
- Ápice sem saída fica **pausado, não morto**, e é reavaliado periodicamente; retoma quando o solo
  muda. Não existe estado irreversível de bloqueio.
- Ápices fora da região ativa não crescem (limitação do E1, §4.5).
- No E1a implementa-se conectividade estrutural e identidade de segmentos. Transporte vascular,
  absorção, dano localizado e nodulação usam esse grafo em etapas posteriores.

## 9. Camada biológica

- Representação do E1: **um organismo dominante por célula** (`bioOrg`) e sua intensidade (`bioInt`).
- Todo acesso passa por `bio.js` (`organismo(i)`, `intensidade(i)`, `eps(i)`, `definir(i, org, int)`,
  `definirEps(i, eps)`); nenhum
  outro módulo lê os arrays diretamente, exceto o empacotamento para o render.
- **Não é limitação permanente**: no futuro, hifas, bactérias e outros organismos poderão coexistir
  na mesma célula (por exemplo, um canal de intensidade por guilda). Como o acesso é encapsulado,
  trocar a representação não toca nas regras dos materiais, da água nem da raiz. Nenhuma camada
  adicional é criada agora.
- A colonização nunca altera `mat` diretamente. Efeitos sobre o solo (agregação) são regras
  explícitas de transformação de material, sujeitas às regras de água.
- Crescimento limitado pelo substrato e pela umidade; regras em `e1-prototipo.md`.

## 10. Render

Encadeamento por quadro, sem alocação e sem leitura bloqueante da GPU:

1. **Retrato da janela**: as camadas da janela visível são empacotadas num `Uint8Array`
   pré-alocado e enviadas com `texSubImage2D` para uma textura criada uma única vez no tamanho
   máximo (`ACTIVE_W × ACTIVE_H`). `UNPACK_ALIGNMENT = 1`, filtro `NEAREST`, formatos sem sRGB
   (`RGBA8`/`R8`).
2. **Passada de células** (alvo na resolução de células): cor por material e horizonte × grão
   procedural × escurecimento por umidade + relevo de borda (vizinhos) + luz ambiente por
   profundidade; termo emissivo em segundo anexo (`drawBuffers`). Todos os alvos em `RGBA8` — não
   depender de `EXT_color_buffer_float`.
3. **Bloom** (opcional): emissivo reduzido e desfocado em alvos de baixa resolução (filtro linear
   apenas aqui).
4. **Composição e ampliação inteira** para o canvas, com `NEAREST`.

- O grão é **ancorado ao mundo**: hash inteiro das coordenadas de mundo da célula (GLSL ES 3.00),
  nunca das coordenadas de tela. Não cintila com a câmera.
- A câmera do E1 anda em células inteiras.
- Sprites (a partir do E2) são compostos na resolução de células, entre as etapas 2 e 4.
- Efeito decorativo não pode ser confundido com processo físico ou biológico: tudo que emite luz ou
  se move corresponde a algo da simulação.
- O painel identifica a GPU em uso (`WEBGL_debug_renderer_info` ou `gl.RENDERER`) **quando o
  navegador informa**; caso contrário mostra "indisponível". Não presumir que a GPU dedicada é a
  escolhida.
- Perda e restauração de contexto: tratadas no E1b.

## 11. Escala de apresentação

A resolução da simulação não é a resolução da tela.

- O canvas é dimensionado em **pixels físicos**: `devicePixelContentBoxSize` do `ResizeObserver`
  quando existir; senão, `round(tamanho CSS × devicePixelRatio)`. O tamanho CSS do canvas é
  exatamente `pixels físicos ÷ devicePixelRatio`, para o compositor do navegador não reamostrar.
- Fator inteiro, em pixels físicos por célula:
  `s = max(1, floor(altFísica / 190), ceil(largFísica / ACTIVE_W), ceil(altFísica / ACTIVE_H))`.
  A janela visível tem `ceil(largFísica / s) × ceil(altFísica / s)` células — cerca de 190 a 250
  linhas — e sempre cabe na região ativa.
- Ampliação com `NEAREST`; `image-rendering: pixelated` no canvas como salvaguarda.
- Limitações conhecidas a tratar sem quebrar a escala inteira: `devicePixelRatio` fracionário
  (zoom do navegador, escala do Windows), barra de endereço móvel que redimensiona a área útil,
  navegadores sem `devicePixelContentBoxSize`, tamanho máximo de canvas/textura.
- Orientação paisagem. Em retrato, o jogo pede para girar o aparelho.

> **Substituído (06/12/2026, decisão do Marco).** A fórmula acima, com as "cerca de 190 a 250
> linhas", é da época do Miguelito e foi **descartada**. Vale hoje (`src/render/view.js`):
>
> - **Fase gerada:** a tela tem cerca de **692 células de largura** (`CAMERA_LARGURA`; no notebook
>   do Marco, 4 pixels por célula) com escala inteira; em qualquer outro aparelho, a escala inteira
>   que deixa a largura mais perto de 692. O zoom é permitido na faixa de `CAMERA_MIN` (460) a
>   `CAMERA_MAX` (1040) células de largura, sem passar do tamanho da fase.
> - **Cenas do E1** (câmera presa à região ativa): a menor escala inteira em que a janela cabe na
>   região ativa; o zoom só aproxima.
>
> Ver `decisoes.md` e `referencias/plano-de-jogo-v2.md`.

## 12. Presets gráficos × parâmetros de simulação

- **Presets gráficos** (baixo, médio, ultra) alteram só custo de GPU: bloom, iluminação, sombras,
  partículas decorativas, resolução de efeitos, pós-processamento.
- **Parâmetros de simulação** (`params.js`) são os mesmos em todos os aparelhos e presets: regras,
  região ativa, frequência, escala biológica, dificuldade.
- Reduzir região ativa ou frequência só com medição que demonstre a necessidade, registrada em
  `decisoes.md` com a consequência para a jogabilidade.
