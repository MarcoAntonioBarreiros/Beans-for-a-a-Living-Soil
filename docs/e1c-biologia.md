# E1c — Integração biológica

Escopo e regras da etapa. A mecânica comum está em `arquitetura.md`; o E1a, em `e1-prototipo.md`;
testes e medições, em `testes-e-benchmarks.md`. Motivo e ordem: `decisoes.md` (05/12/2026).

A E1c antecipa parte da E4 para responder cedo a uma pergunta: tirar o organismo muda o
comportamento do solo, e não só a aparência? Continua sendo sandbox, sem o Miguelito; as
ferramentas fazem o papel dele.

## Ordem

1. **EPS e coesão com apoio**, com a cena comparativa. Feito.
2. **Teste de densidade**: unidades bacterianas desenhadas no motor a partir do estado da
   simulação, para medir sobreposição e legibilidade. Feito; regras abaixo.
3. **Enxame de Bacillus**: células móveis simuladas, em pixels, que nadam, procuram a raiz,
   aderem e viram biofilme com EPS. Feito; substituiu a ideia de unidades com sprite.
4. **Minhoca**: agente móvel que abre galeria na grade e a reveste de coprólito. Feito.
5. **Fungo**: rede de hifas simulada, com sprite só nas pontas e nos esporos. Feito.

## Regras do passo 1

### Colônia e substrato

- Teto da colônia na célula: alto junto a raiz jovem; médio na matéria orgânica; baixo no solo a
  até `BIO_REACH` células de matéria orgânica; zero no resto. Sem raiz jovem nem matéria orgânica
  por perto, o inóculo não pega.
- Crescimento, declínio no seco e espalhamento para os 4 vizinhos continuam como no E1a.

### EPS

- Camada própria (`bioEps`), separada da biomassa. Move-se com o grão, como as outras camadas.
- A colônia ativa e úmida produz EPS na própria célula (`EPS_GAIN` por ciclo) e, com metade da
  taxa e até `EPS_REACH`, na areia úmida dos 4 vizinhos.
- Sem colônia, o EPS persiste enquanto a célula está úmida e some no seco (`EPS_LOSS` por ciclo).
- As ferramentas de substituição apagam o EPS da célula.

### Agregado

- `AREIA` com EPS a partir de `EPS_BIND` é `AGREGADO`; abaixo de `EPS_RELEASE`, volta a `AREIA`.
  O agregado gerado com o terreno (parede de bioporo) não tem EPS e não se desfaz.
- **Apoio**: o agregado guarda a sua falta de apoio. Vale 0 quando há sólido embaixo; herda a do
  agregado de baixo; de um vizinho lateral recebe a dele mais 1 (agregado) ou 1 (qualquer outro
  sólido em repouso). Poro, água e lama não seguram. Ao chegar a `SUPPORT_SPAN` ele se solta e
  cai como torrão até pousar; enquanto cai, não cola nas paredes.
- Consequência: um teto de agregado aguenta um vão de cerca de 2 × (`SUPPORT_SPAN` − 1) células e
  se acomoda em arco quando o vão é maior. Torrão afunda devagar em água, como a areia.

## Sprites e unidades (passo 2)

- **Passada de sprites**: depois da passada de células e antes do bloom, na resolução das
  células. Um pixel do sprite é uma célula; posição sempre inteira; sem transparência parcial.
  O sprite recebe metade do escurecimento por profundidade do solo e nenhum por umidade
  (contrato de assets da trilha A1). Os arquivos ficam em `assets/sprites/`.
- **Unidade bacteriana**: uma por ladrilho de `UNIT_W` × `UNIT_H` células ancorado no mundo,
  quando a colônia ocupa pelo menos 1/`UNIT_SHARE` dele. O estado sai da simulação: seca =
  esporo; biomassa abaixo do teto = dividindo; acima = morrendo; estável = ativa, ou com EPS
  quando o ladrilho tem areia colada. Por enquanto a unidade é derivada da camada por célula, só
  no retrato; a simulação ainda não conta unidades (isso é o passo 3).
- **Densidade medida** (`?unidade=LxA` troca o ladrilho): com 12 × 6 as bolhas de EPS cobrem o
  solo inteiro; com 18 × 10 leem-se as unidades e o túnel; com 24 × 14 fica mais limpo e mais
  ralo. Padrão: 18 × 10, até o Marco escolher.
- **Orientação e movimento**: a unidade viva nada num vaivém curto ao longo do próprio eixo e
  muda de orientação (deitada, em pé ou nas diagonais) a cada `UNIT_TUMBLE` tiques; esporo e
  célula morrendo ficam parados. O giro é em passos de 45°, sem suavização.
- **Três formas de mostrar a colônia** (`?bacterias=`): `sprite`, o quadro aprovado de 12 × 12;
  `micro`, um grupo de bastonetes de 5 × 2 recortados do mesmo sprite, tantos quanto a biomassa
  da unidade, com a película de EPS em pontos claros; `pontos`, os pontos esverdeados de antes.
  O padrão é `micro`, escolhido pelo Marco, porque é o que cabe na escala da raiz. O sprite de
  12 × 12 fica para ampliações e ícones.
- Com os sprites carregados, os pontos provisórios da colônia não são desenhados.
- **Prova de arte** (`?cena=arte`): os sprites aprovados sobre o solo real, sem simulação e sem
  raiz, para julgar escala, paleta, luz e movimento. Em cima, os estados parados; no meio, o ciclo
  de vida do Bacillus, a microcolônia e uma hifa crescendo, em laço de 14 s; embaixo, o Miguelito
  e a minhoca montada das peças, que ondula coluna a coluna.

## Enxame (passo 3)

O Marco escolheu simular o Bacillus em pixels, sem sprite com halo. Módulo `src/sim/swarm.js`.

- **Célula móvel**: agente fora da grade, com posição, rumo e energia. Até `SWARM_MAX`.
- **Nada só onde há água**: água livre ou solo com água disponível a partir de `SWARM_WET`. Em
  poro vazio, cai. No seco, ou quando a energia acaba, deixa um **esporo** na célula.
- **Corrida e tombo**: segue no rumo e, de vez em quando, troca para o lado que cheira melhor
  (raiz jovem e matéria orgânica a até `SWARM_SMELL` células).
- **Adesão**: depois de nadar um pouco, a célula que está sobre substrato úmido vira biomassa da
  colônia daquele lugar; se o lugar já está colonizado, só às vezes e até o teto dele.
- **Colônia**: cresce até o teto, produz EPS e cola a areia, como no passo 1. Sem substrato ou no
  seco recua até o nível de esporo (`BIO_DORMANT`) e fica dormente; volta a crescer quando há
  água e substrato. O biofilme só avança por contato sobre a raiz jovem; para outros lugares a
  colônia chega nadando. A colônia madura junto à raiz jovem solta células móveis novas.
- **Inocular** solta uma célula móvel por célula do pincel.
- **Desenho**: cada célula móvel é um bastonete de 3 × 1 no rumo do nado; o biofilme, o mesmo
  bastonete parado, tanto mais denso quanto a biomassa; o esporo, um ponto claro. O EPS é uma
  película clara sobre o solo colado. O sprite de 12 × 12 fica para ampliações e ícones
  (`?bacterias=sprite` ainda o mostra; `?bacterias=pontos` mostra os pontos antigos).

## Minhoca (passo 4)

Módulo `src/sim/worm.js`; ferramenta **Minhoca** e cena `?cena=minhoca`.

- **Agente móvel**: a cabeça avança uma célula a cada `WORM_PERIOD` tiques; o corpo é o caminho
  recente da cabeça (`WORM_LENGTH` células) e só o render o desenha, com as peças aprovadas.
- **Cava de verdade**: as células a até `WORM_RADIUS` da cabeça viram poro. A água delas sai pela
  conta `removida`, como numa escavação. Não come pedra nem raiz e evita água livre; atravessa a
  camada compactada.
- **Reveste a galeria**: areia, matéria orgânica e agregado em volta viram `COPROLITO`, numa
  parede de `WORM_LINING` células. É um material novo, firme, que a raiz atravessa com
  facilidade. Foi preciso porque, numa vista em corte, o teto de uma galeria horizontal não tem
  parede lateral em que se apoiar: o agregado, que depende de apoio, desabava.
- **Caminho**: trechos retos ou em arco; a cada trecho escolhe o lado com mais matéria orgânica
  e umidade, e desvia de pedra, água e das bordas. Fica a pelo menos `WORM_DEPTH` células da
  superfície. Até `WORM_MAX` minhocas, afastadas entre si.
- A galeria é poro: a raiz a atravessa de graça e a água escorre por ela.

## Fungo (passo 5)

Módulo `src/sim/fungus.js`; ferramenta **Fungo** e cena `?cena=fungo`.

- **Rede fora da grade**: um nó por célula, cada um ligado ao anterior, como o grafo da raiz, mas
  sem trocar o material da célula. Até `FUNGUS_MAX` nós.
- **Esporo**: a ferramenta deixa um esporo. Ele só germina quando há alimento (matéria orgânica
  ou raiz) a até `FUNGUS_SMELL` células; até lá, espera.
- **Crescimento**: três hifas saem do esporo. Cada ponta avança uma célula a cada
  `FUNGUS_PERIOD` tiques, em qualquer direção, com leve desvio, e ramifica de lado de vez em
  quando. Cresce também em solo seco. Não entra em pedra nem na camada compactada, não sobe
  acima da superfície e mantém distância das outras hifas (`FUNGUS_CROWD`), para a rede ficar
  em fios. A ponta para a `FUNGUS_RANGE` células do alimento mais próximo, contadas pela rede.
- **Cola**: o grão de areia em que a hifa está recebe EPS e vira agregado; junto de uma hifa o
  EPS não some no seco. O resultado é uma malha de fios firmes dentro da areia solta.
- **Água**: a cada `FUNGUS_CYCLE` tiques, cada par de nós ligados passa até `FUNGUS_FLOW`
  unidades de água do mais úmido para o mais seco. A água só muda de lugar; o saldo não muda.
- **Desenho**: o fio é um pixel claro por nó; a ponta que cresce leva o sprite da ponta de hifa
  virado para o rumo dela; o esporo fica na origem.
- **Limite conhecido**: a rede é finita. Quando todas as pontas param, ela não volta a crescer,
  mesmo que chegue alimento novo; para isso é preciso outro esporo.

## Cena comparativa (`?cena=eps`)

Dois blocos iguais de areia úmida com matéria orgânica salpicada, um de cada lado da raiz. O da
esquerda é inoculado no primeiro tique. Os dois recebem o mesmo túnel (`SCENE_DIG_TICK`) e a mesma
água (`SCENE_WATER_TICK`). A câmera fica parada sobre os blocos; "Seguir raiz" volta ao foco.

## Fora da E1c

Miguelito controlável, economia de carbono, frente de secagem, nutrientes, patógenos e o elenco
completo continuam nas etapas do briefing.
