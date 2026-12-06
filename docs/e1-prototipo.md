# E1 — Protótipo de validação

> **Substituído em parte (06/12/2026, decisão do Marco).** O personagem é o **colêmbolo**, não o
> Miguelito (que pode voltar depois só como observador). A escala de tela antiga (a janela com 190 a
> 250 linhas de células, `arquitetura.md` §11) foi descartada. Vale `referencias/plano-de-jogo-v2.md`
> e `decisoes.md`; as partes afetadas estão marcadas abaixo.

Escopo e conteúdo do E1. A mecânica comum (armazenamento, região ativa, água, raiz, camada
biológica, render, escala) está em `arquitetura.md` e não é repetida aqui. Testes e medições:
`testes-e-benchmarks.md`.

O E1 é um sandbox sem personagem, dividido em duas partes:

- **E1a — núcleo**: responde se a simulação é estável, se o desempenho é adequado, se o ambiente tem
  potencial visual e se interferir no solo e ver a raiz reagir já é interessante.
- **E1b — robustez**: só começa depois da porta do E1a.

## E1a — escopo

### Mundo

- Geração procedural por semente (URL `?seed=`), função de coordenada.
- Superfície em `y = 16` (acima, `AR`). Dois horizontes:
  - **A** (até ~150 células abaixo da superfície, com limite ondulado): matéria orgânica (mais
    junto à superfície), areia e argila em manchas; bioporos (canais finos de `AR` com parede de
    `AGREGADO`); mais úmido.
  - **B** (abaixo): matriz de argila e areia, lentes de areia, pedras, bolsões de `AGUA` dentro de
    lentes de argila, e **uma camada de `COMPACTADO`** em lajes de topo plano com falhas, para ver
    a raiz contornar.
- Umidade inicial decrescente com a profundidade, com bolsões úmidos.
- O terreno nasce em repouso: nada desliza nem afunda antes da primeira ação.

### Materiais

Valores iniciais; ficam em `params.js`.

| id | Material | `cap` | Comportamento |
|---|---|---|---|
| 0 | `AR` (poro) | 0 | vazio |
| 1 | `AREIA` | 60 | cai; bloqueada, desliza na diagonal (ângulo de repouso); úmida desliza menos; afunda devagar em `AGUA` |
| 2 | `ARGILA` | 150 | estática; acima de um limiar de saturação comporta-se como lama (cede e escorre devagar); volta a firmar ao secar. É estado do mesmo material, não outro id |
| 3 | `ORGANICA` | 220 | leve; cai devagar; boia em `AGUA` |
| 4 | `AGUA` | — | líquido: cai e se espalha; `wat` de 1 a `W_AGUA = 240`; infiltra conforme `arquitetura.md` §7 |
| 5 | `PEDRA` | 0 | estática, impenetrável |
| 6 | `COMPACTADO` | 30 | estático; raiz não entra; pode ser cavado pela ferramenta |
| 7 | `RAIZ` | 40 | estática; pegada do grafo radicular |
| 9 | `COPROLITO` | 160 | parede da galeria da minhoca: estático e firme; a raiz atravessa com facilidade (`e1c-biologia.md`) |
| 8 | `AGREGADO` | 120 | areia colada por EPS: fica no lugar enquanto tem apoio e cai como torrão sem ele; retém mais água e a perde mais devagar (regras em `e1c-biologia.md`) |

Condutividade para difusão: alta em areia, média em orgânica e agregado, baixa em argila, quase nula
em compactado.

Evaporação: só nas células porosas da faixa superior, expostas a `AR` ligado à superfície; debitada
em `ledger.evaporada`.

### Raiz

Estrutura e invariantes em `arquitetura.md` §8. Regras do E1a:

- Nasce na superfície, no centro do mundo.
- Cada ápice ativo avança uma célula quando seu temporizador vence; o intervalo encurta com a
  umidade local (média da água disponível na vizinhança 3 × 3 do destino, entre células com
  capacidade) e alonga com a ordem do ramo. A água disponível é `wat` sobre a referência do
  material (`AVAIL`): igual à capacidade, exceto no agregado, que usa a referência da areia.
- Destinos candidatos: abaixo e as duas diagonais de baixo (tendência gravitrópica); os lados entram
  quando abaixo há barreira física (não solo seco), e só para o eixo principal. Pontuação = peso da direção ×
  permeabilidade do material × umidade local + ruído por hash.
- Rumo: o eixo principal desce e serpenteia de leve. Cada ramo lateral guarda o seu lado, sai em
  diagonal e perde o desvio ao longo do comprimento, até descer.
- Penetráveis: `AR` e `AGUA` (passagem franca, sem limiar de secura), `AREIA`, `ORGANICA`,
  `AGREGADO`, `ARGILA` (mais lenta). Bloqueiam: `COMPACTADO` e `PEDRA`. Raízes se cruzam: a ponta
  atravessa até `ROOT_CROSS` células de `RAIZ` e sai do outro lado.
- Solo seco abaixo de um limiar, ou nenhum destino possível: o ápice **pausa** e é reavaliado
  periodicamente. Se o eixo principal fica parado em barreira física, um ápice novo de ordem 0
  nasce do nó do eixo mais próximo que tenha saída; a ponta parada continua viva. A raiz não
  sobe: a concavidade de uma pedra prende o eixo até o jogador cavar ou regar.
- Ramificação: probabilidade por célula avançada, maior em solo úmido e orgânico, com distância
  mínima entre ramos. O eixo ramifica mais que o lateral de 1ª ordem; a 2ª ordem não ramifica.
  O ramo lateral tem comprimento final; ao completá-lo, a ponta vira nó interno. Limite de ápices
  crescendo ao mesmo tempo na região ativa (`MAX_APICES = 64`).
- A raiz engrossa com a idade, por hierarquia: o eixo principal chega a 7 células, o lateral de
  1ª ordem a 3, a radicela fica com 1. Cada estágio acrescenta uma célula, de dentro para fora,
  e por isso a raiz afina em direção à ponta. O trecho deitado sobre uma barreira engrossa para
  cima.
- Sem economia de carbono, absorção ou transporte no E1.

### Colônia piloto (Bacillus produtor de EPS)

Representação em `arquitetura.md` §9. Regras do E1a (substrato, EPS e agregação foram revistos
na E1c; vale `e1c-biologia.md`):

- Inoculada pela ferramenta sobre `RAIZ`, sobre solo encostado em raiz ou sobre `ORGANICA`.
- Cresce onde há substrato e umidade: teto de intensidade alto junto a raiz jovem (onde há
  exsudação), médio em matéria orgânica, zero no restante. Espalha-se para células vizinhas com
  substrato quando a intensidade passa de um limiar. Declina em célula seca.
- Efeito: `AREIA` colonizada acima de um limiar por tempo suficiente vira `AGREGADO`. Sem colônia e
  seco por tempo prolongado, o agregado volta a `AREIA`.
- A colônia **não cria água**: o que muda é a agregação e a retenção.
- O material da raiz e da matéria orgânica colonizadas não muda.

### Ferramentas

Pincel circular de raio ajustável; cada aplicação é uma ação da simulação
(`arquitetura.md` §5): CAVAR (→ `AR`), ÁGUA, AREIA, ORGÂNICA, INOCULAR. Barra mínima no canto
inferior. Pausa e avanço de um tique. A câmera segue o foco por padrão e pode ser arrastada dentro
da região ativa; mover a câmera não é ação da simulação.

> **Tela (atualizado em 06/12/2026).** Nas cenas do E1 a câmera abre na menor escala inteira em que
> a janela cabe na região ativa, sem a regra antiga das 190 linhas; o zoom só aproxima. Na fase
> gerada vale outra câmera: cerca de 692 células de largura, com zoom numa faixa, e a região ativa
> vai atrás dela (`decisoes.md`).

### Direção visual inicial

O E1a já tem de mostrar para onde o visual vai. Em WebGL 2, conforme `arquitetura.md` §10:

- paleta por material e por horizonte (A escuro e orgânico; B avermelhado);
- grão procedural ancorado ao mundo;
- umidade visível (solo úmido mais escuro e saturado; água livre com brilho discreto);
- profundidade: fundo próprio para as cavidades (poro não é vazio preto) e relevo de borda entre
  sólido e poro (realce em cima, sombra embaixo);
- iluminação: luz ambiente que cai com a profundidade, com piso de legibilidade;
- emissivos básicos: ápice radicular, colônia ativa;
- bloom simples com chave liga/desliga.

### Painel (`?painel=1`)

fps de render; Hz efetivo de simulação; ms de simulação (média e máximo); ms de preparação e envio
do render; chunks acordados/total; células na janela; fator de escala, tamanho físico do canvas e
`devicePixelRatio`; GPU em uso, quando informada; tiques descartados; páginas frias e memória
estimada; saldo do livro-caixa da água; semente e tique. Controles: pausa, passo, raio do pincel,
bloom.

### Diagnóstico

Sem WebGL 2: mensagem legível na tela, sem tela preta.

## E1a — porta de aprovação

Todos os itens:

1. Testes T1–T10 passam (`testes-e-benchmarks.md`).
2. Cenários de medição B1–B3 executados no notebook e no celular do Marco, com os números
   registrados.
3. Comportamento visível: a água infiltra na areia e empoça sobre argila saturada; a raiz contorna a
   faixa compactada pela falha, pausa quando não há saída e retoma quando se cava; a colônia
   inoculada numa região seca muda o comportamento da raiz ali.
4. **Avaliação do Marco, em dois eixos**: a simulação prende (ele quer continuar mexendo depois de
   cinco minutos) **e** o visual mostra potencial para o nível pretendido.

## E1b — escopo (depois da porta)

- Três presets gráficos (baixo, médio, ultra) e teste de que não alteram a simulação.
- Perda e restauração do contexto WebGL.
- Percentis P95/P99 de tempo de quadro; tempo de GPU quando a extensão existir; métricas de memória
  quando disponíveis.
- Cenários de estresse automatizados e teste prolongado de estabilidade.
- Compactação de páginas frias, se a medição pedir.
- Ajustes de desempenho apontados pelas medições do E1a.

## Fora do E1

Miguelito controlável; economia de carbono; fenologia; demais organismos e patógenos; horizontes
completos; alumínio e gesso; frente de secagem e chuva; atividade fora da região ativa; som; menus
definitivos; produção de assets; PWA; Google Play.

> **Substituído (06/12/2026).** "Miguelito controlável" vale como o colêmbolo controlável
> (`referencias/plano-de-jogo-v2.md` §5; `decisoes.md`).
