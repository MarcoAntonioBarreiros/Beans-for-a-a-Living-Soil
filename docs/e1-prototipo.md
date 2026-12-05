# E1 — Protótipo de validação (especificação)

Objetivo: responder duas perguntas com o mínimo de código.
1. **Desempenho**: uma grade de ~420 × 195 células visíveis, com água, areia, argila, umidade e raiz,
   roda a ≥ 30 Hz de simulação e render fluido no celular do Marco e a 60/60 no notebook?
2. **Diversão**: observar a raiz avançar e interferir no solo (cavar, molhar, inocular) já prende,
   antes de existir personagem, horizontes e perigos?

Sem Miguelito, sem HUD, sem menu, sem som. Pixel art só a que o código produz.

## Estrutura

```
index.html
src/main.js              laço: sim a passo fixo (30 Hz, configurável), render por rAF
src/sim/world.js         mundo em blocos (chunks 32×32), geração sob demanda por profundidade
src/sim/materials.js     tabela de materiais e regras de atualização
src/sim/fields.js        campo de umidade (Uint8, difusão a 1/2 da frequência)
src/sim/root.js          raiz: lista de ápices + células RAIZ na grade
src/sim/colony.js        colônia (Bacillus/EPS) como células + regra de crescimento e efeito
src/render/gl.js         WebGL2 (fallback WebGL1): texturas da região visível, shader de paleta,
                         luz por profundidade, emissivos, bloom em baixa resolução, composição
src/render/palette.js    cores por material + variação por ruído de posição (hash de coordenada)
src/input/pointer.js     toque/mouse: ferramenta ativa + pincel
src/ui/panel.js          painel `?painel=1`: fps, ms de sim, ms de render, blocos ativos, presets
docs/
```

Sem bundler, sem framework, sem TypeScript (não há build; GitHub Pages serve direto).
Testar com `python -m http.server 8000` na raiz.

## Grade e mundo

- Célula: 1 byte de material (`Uint8Array`), 1 byte de umidade (`Uint8Array`), 1 byte de flags
  (bit de paridade "já atualizado neste passo", bit de "dormindo").
- Mundo: largura fixa **1024 células**; profundidade infinita em blocos de 32 × 32 gerados por
  semente + profundidade. Paredes laterais sólidas (pedra).
- Blocos têm flag de atividade; bloco sem mudança por N passos dorme; acorda quando um vizinho
  muda na borda ou o jogador toca. Só blocos dentro da janela + margem de 1 bloco simulam.
- Varredura de baixo para cima; direção horizontal alternada a cada passo (evita viés lateral).
- Escala de tela inteira: 2 px/célula se a tela for < 900 px de largura CSS, senão 3 ou 4, escolhida
  para a janela mostrar ~190–240 células de altura.
- Câmera: segue o ápice mais profundo da raiz (no E1) com viés — ápice no terço superior da tela.

## Materiais do E1

| id | Material | Regra |
|---|---|---|
| 0 | AR (poro) | vazio |
| 1 | AREIA | cai; se bloqueada, tenta diagonal (ângulo de repouso); molhada escorrega menos |
| 2 | ARGILA | estática; com umidade > limiar vira LAMA (cai e escorre devagar); seca de volta |
| 3 | ORGANICA | leve; absorve água (umidade sobe até capacidade alta); flutua na água |
| 4 | AGUA | líquido: cai, espalha lateralmente; ao entrar em AREIA/ORGANICA/ARGILA vira umidade da célula (infiltração) em vez de ocupar poro |
| 5 | PEDRA | estática, impenetrável |
| 6 | COMPACTADO | estático; raiz não entra; cavar possível (no E1, pelo pincel) |
| 7 | RAIZ | estática; pertence à planta; conduz (no E1 só marca) |
| 8 | COLONIA | ver colônia |
| 9 | AGREGADO | areia estabilizada pela colônia: não cai, retém umidade |

Geração E1 (sem horizontes completos): horizonte A (orgânica + areia + argila em manchas) nos
primeiros ~150 células; abaixo, matriz de argila/areia com lentes de areia, pedras, **uma faixa de
compactado** com falhas (para testar a raiz contornando) e bolsões de água. Umidade inicial
decrescente com a profundidade, com bolsões úmidos.

## Campo de umidade

- `Uint8` por célula (0–255). Difusão simples entre células não-pedra a cada 2 passos de sim;
  condutividade por material (areia alta, argila baixa, orgânica média, compactado quase zero).
- Evaporação só nas células próximas ao ar com caminho ao topo (E1: só na faixa superior).
- Render: umidade escurece/satura a cor do material (solo úmido é mais escuro) — isso é a
  "infiltração visível".

## Raiz (agente)

- Lista de ápices `{x, y, vigor, idade}`. Cada ápice avança 1 célula a cada `k` passos
  (`k` depende da umidade local: úmido = rápido; seco < limiar = para).
- Escolha do destino entre baixo, baixo-esquerda, baixo-direita (peso 3:1:1), ponderada por umidade
  e pela permeabilidade do material: AR livre; AREIA/ORGANICA/ARGILA penetráveis (custam vigor);
  COMPACTADO/PEDRA bloqueiam → ápice tenta lateral; se não há saída, para (fica vivo, retoma se as
  condições mudarem — regra de não-softlock).
- Ramificação: probabilidade por célula avançada, maior em solo úmido e orgânico; ramo lateral com
  peso horizontal.
- Célula ocupada vira RAIZ. Raiz não desenha nada além da célula; a leitura visual vem da cor e de
  um leve emissivo no ápice (foco de atenção).
- Sem carbono no E1 (vigor constante); a economia entra no E2.

## Colônia (Bacillus / EPS)

- Inoculada pelo pincel sobre RAIZ ou ORGANICA. Cresce ao longo de células vizinhas de RAIZ e
  ORGANICA úmidas (probabilidade por passo), morre em célula seca.
- Efeito: células de AREIA vizinhas à colônia viram AGREGADO; umidade das células vizinhas decai
  mais devagar (retenção). Isso é a reação em cadeia do briefing, visível.
- Render: cor própria + emissivo fraco (indicador de atividade, não decoração).

## Ferramentas ("mão de Deus")

Toque/mouse com pincel circular (raio ajustável no painel): CAVAR (→ AR), ÁGUA, AREIA, ORGÂNICA,
INOCULAR, e um botão de pausa/passo a passo. Barra de ferramentas mínima, canto inferior.

## Render

1. Por quadro, copiar a região visível (material + umidade) para uma textura `RG8` (ou duas `R8`)
   — só a janela, não o mundo.
2. Shader: cor base por material (paleta) × variação por hash de coordenada do mundo (grão) ×
   umidade (escurece) + termo emissivo (ápice, colônia, água com brilho sutil).
3. Luz: ambiente decai com a profundidade (escuridão crescente), piso mínimo para legibilidade.
4. Bloom: emissivos para um alvo a 1/4 da resolução, blur separável, somado na composição.
5. `image-rendering: pixelated`; canvas em tamanho inteiro de células × escala.
6. Preset baixo desliga o bloom e sobe o piso de luz; preset ultra liga tudo.

## Painel de medição (`?painel=1`)

fps de render, Hz efetivo de sim, ms de sim, ms de render (timer de GPU quando houver
`EXT_disjoint_timer_query_webgl2`), blocos ativos/total, células na janela, preset, escala,
raio do pincel, botões de pausa e passo. Mesma disciplina do painel do jogo de plataforma:
medir antes de otimizar.

## Critérios de aceite

- Notebook: 60 fps render, 30 Hz sim com margem (sim < 8 ms).
- Celular do Marco (Samsung): render fluido e sim ≥ 30 Hz com a janela cheia; se não, reduzir
  escala/janela pelo preset e registrar os números em `docs/decisoes.md`.
- Água infiltra visivelmente em areia e encharca argila; raiz contorna a faixa de compactado pela
  falha; colônia inoculada numa região seca muda o comportamento da raiz ali.
- Porta subjetiva: o Marco quer continuar mexendo depois de cinco minutos.

## Fora do E1 (não implementar ainda)

Miguelito, carbono, horizontes completos, Al³⁺/gesso, frente de secagem, chuva, patógenos, parte
aérea, som, HUD, menus, PWA, salvar partida.
