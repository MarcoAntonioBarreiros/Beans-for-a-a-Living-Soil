# Gerador de fase — adendo: mistura de materiais (G1b)

06/12/2026. Corrige a seção 3 do `docs/gerador-fase.md`. Lá, os tipos de terra foram descritos
como **texturas**, e o resultado foi um material só, com cara de rocha. O certo:

- **O material de cada célula** (e portanto o comportamento) é decidido **proceduralmente**,
  por uma **receita de mistura** por faixa e por bolsão.
- **A cor** vem da **textura do material** daquela célula (e viaja com ela, como já faz).

"Terra com raízes velhas" não é uma textura: é matriz de agregado + fios de raiz morta + poros,
cada um com seu comportamento e sua textura.

## 1. Padrões de distribuição

| Padrão | Forma | Exemplos |
|---|---|---|
| Matriz | Preenche o fundo da faixa | Agregado, argila, compactado |
| Bolsão | Mancha arredondada | Areia solta, matéria orgânica, argila úmida |
| Lente | Elipse achatada, horizontal | Argila sobre bolsão de água, areia em camada |
| Veio | Linhas finas que se ramificam | Gesso, raiz morta fina |
| Inclusão | Pequenas peças espalhadas | Grãos de quartzo, concreções de ferro, coprólitos |
| Fragmento | Pedaços alongados, deitados | Palha e restos vegetais perto do topo |
| Película | Camada fina sobre superfície | Água, mucilagem (junto à raiz viva) |

## 2. Receitas por faixa (proporções de partida, ajustáveis em `params.js`)

| Faixa | Matriz | O que entra por cima |
|---|---|---|
| Superfície | Matéria orgânica e agregado solto | **Fragmentos de palha**; bolsões de areia solta |
| Horizonte A | Agregado | Bolsões de matéria orgânica e de areia solta; inclusões de quartzo e coprólito; veios de raiz morta |
| Pé-de-grade | Compactado | Poucas inclusões de quartzo; quase nada mais |
| Horizonte B | Argila vermelha (agregado fino) | Inclusões de concreção de ferro; **veios de gesso (cristais)**; lentes de argila úmida |
| Fundo | Argila densa | Bolsões de Al³⁺; inclusões minerais |

**Mucilagem** é película junto à raiz **viva** (não entra na geração da matriz).

## 3. Comportamentos que têm de aparecer

Use os materiais que já existem desde a cena de teste:

- **areia solta** cai e escorrega;
- **agregado** fica com apoio e se desmancha com água rápida;
- **argila** vira lama quando encharca;
- **palha** é leve e se fragmenta;
- **mucilagem** é fluido viscoso;
- **gesso** é quebradiço e se parte em estilhaços;
- **concreção** é dura;
- **coprólito** é firme e desmancha com água;
- **compactado** é muito duro de cavar.

Se algum material da tabela ainda não existir no motor, crie-o com regras simples e registre em
`decisoes.md`.

## 4. Texturas

Cada material tem a sua textura; a camada de cor amostra a textura do material da célula. Se a
textura de um material ainda não existir, use a paleta procedural dele até a trilha de arte
entregar.

## 5. Critério para o Marco aprovar

Numa mesma tela dá para ver **materiais diferentes com comportamentos diferentes**: cavando, a
areia escorre, o agregado segura, a palha se solta em pedaços, o gesso quebra em estilhaços.
Nada de "tudo rocha".

Ao terminar: push, capturas de três sementes e um vídeo curto cavando em cada faixa, e **parar**.
