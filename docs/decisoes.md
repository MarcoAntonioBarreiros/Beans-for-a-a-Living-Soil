# Registro de decisões

Formato: data — decisão — motivo. **A mais recente prevalece.** Não reabrir sem evidência de
impedimento concreto. Entradas substituídas ficam marcadas, não apagadas.

## 2026-12-05 — Planejamento inicial

- **Jogo novo, independente** dos outros jogos do Miguelito; pode ter parte acima do solo; o foco é
  feijão e rizosfera.
- **Nível de qualidade**: o do protótipo de sand sim de Astropulse (X, dez/2026) ou melhor. Noita
  como referência de experiência, não de escala.
- **Raiz como agente autônomo**; o Miguelito prepara as condições à frente. Motivo: mais simulação,
  mais verdadeiro, dá sentido a cada ação.
- **E1 é sandbox sem personagem**; o Miguelito entra no E2. Motivo: a incógnita é se o solo é
  divertido.
- **Espinha do mundo = perfil por profundidade**; biomas como bolsões.
- **Pressão para descer = frente de secagem.**
- **Campos ambientais**: só umidade no início; oxigênio depois.
- **Render WebGL desde o primeiro dia; simulação na CPU.** Rejeitados: começar em Canvas 2D e
  migrar; Unity e Godot (web fraco em celular; a escola exige web).
- **Um jogo só com presets**, sem versões separadas. *(Conteúdo dos presets substituído na revisão:
  só custo gráfico.)*
- **Paisagem sempre, inclusive no celular.** Motivo: em retrato a largura é escassa.
- **Entrega**: GitHub Pages; depois PWA e Google Play com o mesmo projeto.
- **Arte**: pixel art gerada nova, ancorada nas referências originais do personagem; Retro
  Diffusion como ferramenta candidata; não gerar todos os assets antes.
- **Elenco de organismos próprio; Fusarium entra.** Motivo: mais diversidade real.
- **HUD mínima**; a informação fica no mundo.
- **Modos**: aventura, sandbox, desafios por semente.
- **Sem bundler nem TypeScript.**
- *(Substituídas na revisão: colônia como material; fallback para WebGL 1; escala definida em
  pixels CSS; tamanho de grade dentro do preset; "gesso neutraliza Al"; "hifa alcança o fosfato
  fixado"; "Bradyrhizobium é de soja" como regra absoluta.)*

## 2026-12-05 — Revisão de arquitetura

Auditoria proposta pelo GPT, revisão do Claude (Fable 5.2), ressalvas finais do GPT; aprovada pelo
Marco. Detalhes em `arquitetura.md`.

**Modelo de dados**
- Camadas independentes por célula: física, ambiental, biológica. Organismo não é material.
- Camada biológica do E1: dois bytes (organismo dominante e intensidade), com acesso encapsulado.
  **Não é limitação permanente**: coexistência de organismos na mesma célula fica prevista, sem
  camadas novas agora.
- Raiz como **grafo**: no E1a, conectividade estrutural e identidade de segmentos. Transporte
  vascular e processos agregados ficam para depois.

**Mundo**
- **Armazenamento ≠ contabilidade de atividade.** Arrays contíguos (janela quente de páginas);
  chunks 32 × 32 são só mapa de atividade. Motivo: elimina transferência entre chunks e costuras.
- Memória: páginas visitadas ficam num armazém frio em memória (nada se perde); páginas nunca
  simuladas são regeneradas pela semente; interface de congelar/descongelar pronta para
  compactação futura. Sem persistência em disco agora.
- **Região ativa de tamanho fixo (640 × 384), igual em todo aparelho**, posicionada pelo estado da
  simulação (foco = ápice ativo mais profundo; depois, o Miguelito), nunca pela câmera.
- Atividade fora da região: no E1 congela. Caminho futuro: processos da planta sobre o grafo
  radicular e um perfil agregado por profundidade, não simulação célula a célula de chunks
  distantes.

**Simulação**
- **Água com unidade única e conservação**: equivalência explícita entre água livre e umidade;
  quando a capacidade é menor que a água disponível, o resto continua como água livre; material
  úmido leva a água ao se mover; transformação preserva a água (sem truncar); entradas e saídas
  intencionais num livro-caixa.
- **Determinismo**: passo fixo, aritmética inteira, aleatoriedade por hash, ações do jogador
  registradas por tique, simulação sem DOM (testável em Node).
- Argila encharcada é estado do mesmo material, não um material à parte.
- Sem migração para shader, WASM ou WebGPU sem benchmark que demonstre a necessidade.

**Render e apresentação**
- **Só WebGL 2**; sem segundo renderizador. Diagnóstico legível quando indisponível. Rever se os
  equipamentos das escolas exigirem.
- **Escala em pixels físicos**, fator inteiro, `NEAREST`, considerando `devicePixelRatio` e o
  tamanho real do canvas.
- **Presets gráficos separados dos parâmetros de simulação**: preset não muda regra, região ativa,
  frequência nem dificuldade.
- Painel identifica a GPU em uso quando o navegador informa; não presumir a dedicada.

**Ciência**
- Gesso: reduz a toxidez do Al em profundidade (Ca e sulfato no subsolo); não corrige pH. Calagem
  age na camada aplicada.
- Micorriza amplia a exploração e absorve P em solução; a liberação de P fixado cabe a
  solubilizadores (cadeia de dois passos).
- Rizóbio do jogo: *Rhizobium* (inoculantes do feijoeiro), sem regra taxonômica absoluta.
- EPS não produz água. Crescimento microbiano limitado por substrato e ambiente.

**Etapas e processo**
- **E1 dividido em E1a (núcleo) e E1b (robustez).** O E1a já inclui direção visual inicial
  (paleta, grão, profundidade, iluminação, emissivos, bloom simples) e os testes da simulação. A
  porta do E1a avalia a simulação **e** o potencial visual.
- Trilha artística A1 em paralelo ao E1; contrato de assets definido antes do E2.
- **Documentação com fonte única por assunto**: `briefing.md` (produto), `arquitetura.md`
  (técnica), `e1-prototipo.md` (escopo), `testes-e-benchmarks.md` (verificação), `AGENTS.md`
  (regras para agentes; `CLAUDE.md` aponta para ele), `handoff-codex.md` (ordem de implementação).
- O E1a será implementado por um agente de código a partir de `handoff-codex.md`.
- Fluxo: branch por etapa; merge na `main` só com autorização do Marco.

## 2026-12-05 — Medição dos efeitos do E1a

- Marco confirmou a sequência do handoff. Os efeitos entram no passo 10. No passo 11, com o
  painel disponível, cada efeito é medido na mesma cena antes e depois de ser ligado.

## 2026-12-05 — Ferramentas e contabilidade do núcleo

- As ferramentas de substituição preservam as paredes laterais e a pegada da raiz. O E1a
  permite cavar o compactado junto ao ápice. Dano ao grafo fica para as etapas posteriores.
- A conta de geração credita cada página uma única vez. Ao descartar uma página intacta,
  só seu total de água fica contabilizado até a regeneração.

## 2026-12-05 — Cenas de referência e comparação visual

- B1 começa a medir depois de 120 tiques de assentamento, sem semear a raiz. Isso permite
  observar o custo de repouso do terreno gerado. B2 usa a raiz central e duas ações no primeiro
  tique, um pulso de água e uma inoculação. B3 mantém os 240 chunks acordados.
- O painel fecha cada cenário após 60 segundos em paisagem e conserva o resumo. A comparação
  visual congela a mesma cena, alterna um efeito por vez e mantém os demais ligados. Para cada
  configuração, descarta oito quadros de transição e mede os 48 seguintes.

## 2026-12-05 — Correções depois do primeiro teste do Marco no E1a

O Marco testou o E1a e apontou: partículas subindo no início, raiz que não parece raiz, formas
geométricas demais. Diagnóstico feito no Node com a simulação sem navegador; ele pediu a correção
("acertar a raiz e o resto"). Regras completas em `e1-prototipo.md`; números em `params.js`.

**Raiz** (substitui as regras de direção e ramificação do planejamento inicial)
- Cada ramo guarda o seu rumo. O lateral sai em diagonal para o seu lado e perde o desvio em três
  terços do comprimento, até descer como o eixo. Motivo: sem rumo guardado, o ruído trocava o lado
  a cada célula e a raiz saía em xadrez.
- Ramo lateral tem comprimento final sorteado; ao completá-lo, a ponta vira nó interno. Não é
  bloqueio: é maturidade. Sem isso os ramos desciam em paralelo e viravam uma faixa maciça.
- Hierarquia: ramifica o eixo e, com menos chance, o lateral de 1ª ordem; a 2ª ordem não ramifica.
  Ordem maior cresce mais devagar. Há distância mínima entre ramos do mesmo eixo.
- O teto de 64 vale para os ápices que crescem ao mesmo tempo dentro da região ativa. Antes
  contava todo ápice já criado, e a ramificação acabava para sempre nos primeiros 15 segundos.
- **Raízes se cruzam**: a ponta atravessa até 6 células de `RAIZ` e sai do outro lado. Motivo: o
  corte é uma projeção; com raiz bloqueando raiz, o eixo ficava preso nos próprios ramos em todas
  as sementes medidas. `COMPACTADO` e `PEDRA` continuam bloqueando.
- Só o eixo principal corre de lado sobre uma barreira; o lateral pausa ali.
- Se o eixo fica 60 tiques sem avançar, um ápice novo de ordem 0 nasce do nó do eixo mais
  próximo da ponta que tenha saída (no máximo 3 pontas principais paradas na região). A ponta
  parada continua viva e retoma se o solo mudar.
- O eixo engrossa com a idade (uma célula aos 240 tiques, outra aos 480). A célula nova é um nó
  interno do grafo, filho do nó do eixo: a correspondência 1:1 entre célula e nó se mantém.
- O eixo serpenteia: a cada 24 células de profundidade pende para um lado ou segue reto.
- **Poro e água livre são passagem franca**: o limiar de secura vale para solo, não para `AR` nem
  `AGUA`. Motivo: a ponta ficava parada para sempre na cavidade de ar sobre um bolsão de água, e
  não respondia a poro cavado em solo seco, o que contraria "bioporo é de graça".

**Materiais**
- Areia e lama afundam em água com resistência (`SINK_PERIOD`). A gravidade não mudou. Motivo: um
  bolsão sob areia subia inteiro em menos de um segundo.
- A raiz e a colônia leem a água do agregado pela referência da areia (`AVAIL`). A capacidade do
  agregado continua o dobro. Motivo: com a leitura relativa à capacidade, virar agregado cortava a
  umidade lida pela metade e a raiz parava onde antes passava.

**Geração**
- Ruído suave em duas oitavas no lugar da interpolação linear de uma oitava; limiares recalibrados
  para manter as proporções de materiais. Água livre caiu de 6 % para ~3,5 % do horizonte B.
- O terreno nasce em repouso: parede de bioporo em agregado, argila abaixo do limiar de lama,
  bolsão de água dentro de uma lente de argila. Em 30 tiques, 16 deslocamentos para cima contra
  26.948 antes (semente 1, região ativa inicial, sem raiz).
- Matéria orgânica concentrada junto à superfície; limite entre A e B ondulado; cada bioporo com
  a sua curva e a sua profundidade.
- Camada compactada em lajes de espessura, profundidade e falhas variáveis, com pontas
  arredondadas. **O topo de cada laje é plano de propósito**: a raiz não sobe, e um topo ondulado
  cria becos sem saída.

**Render**
- O retrato leva a ordem do ramo; a raiz ficou um pouco menos clara e escurece a cada ordem.

**Testes**
- O segundo cenário de T7 dependia de a raiz não entrar em ar seco; com poro franco, o controle
  também passa. Foi trocado por dois: o agregado sustenta o vão cavado e a areia desaba; a mesma
  água é lida igual na areia e no agregado. Novos: eixo livre, rumo dos laterais e ramificação
  contínua (T5/T6); terreno em repouso (T1).
- **Limite conhecido**: com as regras do E1a, a colônia muda a raiz pela estabilidade do agregado
  e pela água que ele guarda quando a água passa. O ciclo "seca → colônia → raiz avança" inteiro
  depende da frente de secagem (E3).

## 2026-12-05 — Parada sem monte e ramificação de base menor

O Marco viu o eixo principal virar um monte claro, parecido com areia acumulada, e achou a
ramificação excessiva. Reproduzido no Node: o eixo parado diante de solo seco corria de lado,
emitia até três pontas novas e engrossava por cima.

- O eixo só corre de lado, e só emite ponta nova de trás, quando o que está embaixo é barreira
  física (`PEDRA`, `COMPACTADO`, raiz demais para atravessar). Diante de solo seco ele pausa e
  retoma quando a água chega.
- O engrossamento por cima dos trechos horizontais saiu; ficou só o lateral.
- Chance de ramificação pela metade (`BRANCH_SCALE` 1024 → 2048). Motivo: deixar espaço para o
  *Azospirillum* aumentar as laterais nas etapas seguintes. Em quatro sementes, aos 60 s, a média
  caiu de 91 para 51 segmentos.
- **Mantido de propósito**: a raiz não sobe, então a concavidade de uma pedra grande prende o
  eixo até o jogador cavar ou regar. É o papel de obstáculo que o briefing dá à pedra.
- **Mantido**: material posto com o pincel entra com zero de água.

## 2026-12-05 — Etapa E1c: integração biológica antecipada

O Marco pediu a revisão do planejamento biológico: mancha colorida não serve como representação
final, e ele quer bactérias e fungos como organismos com forma, em grande número, com dinâmica de
crescimento, fisiologia e população. Análise feita sobre o código; ele e o GPT aprovaram a E1c com
duas ressalvas, que definiram a ordem. Escopo e regras em `e1c-biologia.md`.

- **Substitui** "E1 dividido em E1a e E1b" quanto à ordem (entra a E1c) e a decisão da trilha A1
  "micróbios são colônias na grade, não sprites": passam a ser unidades de população com sprite.
- **Ordem da E1c**: (1) EPS e coesão com apoio, com a cena comparativa; (2) teste de densidade e
  sobreposição das unidades no motor, antes de gerar todos os estados do Bacillus; (3) unidades de
  população com sprite; (4) minhoca; (5) fungo. Motivo da ordem: a sustentação é o problema técnico
  que mais muda o jogo e precisava ser testada antes de se presumir torrões e galerias estáveis.
- **Passo 1 feito nesta data**: camada de EPS por célula; areia com EPS suficiente é agregado e,
  perdendo o EPS, volta a areia; o agregado só fica no lugar com apoio (antes ficava suspenso no
  ar); a colônia também cresce no solo a até 2 células de matéria orgânica (antes só junto a raiz
  jovem ou na própria matéria orgânica, e inocular areia não fazia nada); cena `?cena=eps`.
- **Medido na cena (semente 1)**: no bloco inoculado o teto do túnel se acomoda em arco e 83
  células ficam abertas; no controle sobram 0 e a superfície afunda. Média de 4,3 ms por tique no
  Node. Aos 60 s o bloco inoculado guardava menos da água da rega que o controle (117.957 contra
  142.932 unidades): o agregado recebe água mais devagar que a areia.
- **Provisório**: a colônia aparece em pontos esverdeados, sem brilho, até as unidades com sprite.
- **Em aberto na E1c**: a colônia se espalha sem gastar o substrato, então um inóculo acaba
  tomando toda a matéria orgânica ligada; falta consumo de substrato. Falta decidir se o agregado
  deve receber água mais rápido ou mais devagar que a areia.

## 2026-12-05 — E1c, passo 2: sprites no motor e teste de densidade

O Marco aprovou os assets do lote 11 (Bacillus em 5 estados, 3 peças de fungo, 4 peças da
minhoca) e pediu para testar no motor.

- Os oficiais da trilha A1 entraram em `assets/sprites/` (organismos, Miguelito, planta).
- Passada de sprites no render e unidades bacterianas derivadas do estado da simulação; regras
  em `e1c-biologia.md`. Cenas: `?cena=eps` (com `?unidade=LxA`) e `?cena=arte`.
- **Densidade**: ladrilho de 12 × 6 esconde o solo sob as bolhas de EPS (a ressalva do GPT se
  confirmou); 18 × 10 fica legível e virou o padrão provisório; 24 × 14 é a opção mais rala.
  A escolha final é do Marco.
- **Achado para o E2 e o E5**: o céu do mundo tem 16 células (`SURFACE`), menos que o Miguelito
  (32) e que a planta (até 54). Na prova de arte ele aparece dentro do solo só para comparar a
  escala. Aumentar o céu mexe na geração e fica para decidir.

## 2026-12-05 — E1c: retorno do Marco sobre os sprites no motor

- Miguelito e minhoca aprovados no motor, inclusive a animação.
- As bactérias todas deitadas ficavam repetidas: ganharam orientação variada e nado. A prova de
  arte ganhou dinâmica (ciclo do Bacillus, microcolônia, hifa crescendo), porque parada não dava
  para julgar.
- **Proporção**: a raiz ficou fina demais ao lado dos personagens, e a bactéria de 9 células é
  mais grossa que a raiz. Entrou a forma `micro` (bastonetes de 5 × 2) como alternativa que cabe
  na escala. O Marco disse que, sem solução para as bactérias, prefere os pontos de antes; as três
  formas ficam disponíveis por `?bacterias=` até ele escolher.
- **Raiz engrossada** (aprovado pelo Marco): eixo com até 7 células, lateral de 1ª ordem com 3,
  radicela com 1, crescendo um estágio a cada 90 tiques no eixo e a cada 180 no lateral
  (`ROOT_THICK_STEP`, `ROOT_GIRTH_AXIS`, `ROOT_GIRTH_LATERAL`). Substitui o engrossamento em dois
  estágios até 3 células. O trecho deitado sobre barreira volta a engrossar para cima; o monte de
  antes vinha de pontas empilhadas diante de solo seco, que já não ocorre. `ROOT_CROSS` foi a 8
  para um ramo ainda conseguir atravessar o eixo.
- As cenas ficam centradas quando a janela muda de tamanho.
- **Forma padrão das bactérias: microbastonetes** (escolha do Marco). O sprite de 12 × 12 e os
  pontos continuam disponíveis por `?bacterias=sprite` e `?bacterias=pontos`.

## 2026-12-05 — E1c: enxame simulado e minhoca que cava

- **Bacillus como enxame de pixels** (decisão do Marco): em vez de sprite com halo ou de
  unidades desenhadas, cada célula móvel é simulada: nada onde há água, procura a raiz jovem e a
  matéria orgânica, adere, vira biofilme com EPS e, sem alimento ou no seco, deixa esporo.
  Substitui o passo 3 planejado (unidades de população com sprite) e a forma `micro`.
- O biofilme só avança por contato sobre a raiz jovem; o resto da colonização é pelo enxame.
  Com isso a colônia deixou de se espalhar sem limite pela matéria orgânica. A colônia madura
  junto à raiz solta células novas, e a colônia sem substrato fica dormente em vez de sumir.
- **Minhoca** (pedido do Marco: só vale se interagir com a simulação): agente que come o solo e
  abre galeria na grade, com o corpo desenhado pelas peças aprovadas ao longo do caminho.
- **Material novo `COPROLITO`** (id 9) para a parede da galeria. Motivo: em corte, o teto de
  uma galeria horizontal não tem onde se apoiar, e o agregado com regra de apoio desabava.
  O coprólito já estava na lista de materiais previstos do briefing.
- A água do solo comido pela minhoca sai pela conta `removida`.
- `globalThis.deepRoots` expõe simulação, vista e render para inspeção e testes de navegador.
- Medido (semente 1, Node): cena comparativa 2,9 ms por tique; minhoca cavando 1,2 a 2,6 ms.

## 2026-12-05 — E1c: fungo em rede de hifas

- Rede de hifas simulada, último passo da E1c. Papel no jogo, distinto do Bacillus: a bactéria
  cola de perto, rápido e só no úmido; o fungo amarra de longe, em fios, cresce no seco e leva
  água ao longo da rede.
- Medido numa caixa com matéria orgânica úmida de um lado e areia seca do outro (Node, 60 s):
  com o fungo, as células de areia distante acima do limiar da raiz foram de 29 para 108 e a
  água ali subiu cerca de 20 % com `FUNGUS_FLOW = 2`; o valor adotado é 4.
- Sem espaçamento a rede virava um tapete (60 % das células); com `FUNGUS_CROWD` fica em fios.
- A hifa cola só o grão em que está, e não os vizinhos, para a malha não endurecer tudo.

## 2026-12-05 — Publicação de teste para celular e tablet

- A pedido do Marco, o GitHub Pages foi ligado a partir da branch `e1c-biologia` (raiz), para ele
  testar no celular e no tablet: https://marcoantoniobarreiros.github.io/Beans-for-a-a-Living-Soil/
- A `main` não foi tocada. É uma publicação de teste: a regra "a `main` é o que o Pages publica"
  volta a valer quando houver merge autorizado, e aí a origem do Pages passa a ser a `main`.
- O repositório ainda tem o nome com o "a" repetido. Se for renomeado, o endereço acima muda.
- Cada push nessa branch atualiza o site em cerca de um minuto.

## 2026-12-06 — Pivô para o plano de jogo v2 e cena de teste "Noita"

- **Plano de jogo v2** (`docs/referencias/plano-de-jogo-v2.md`), aprovado pelo Marco em
  05/12/2026. Substitui o que contradiz no briefing, no E1 e na E1c:
  - o protagonista é um **colêmbolo** (*Folsomia candida*); o **Miguelito fica fora** deste jogo
    (continua no jogo de plataforma);
  - **escala de cerca de 30 µm por pixel**: o colêmbolo tem uns 30 px, cada célula é um grão de
    areia fina ou silte;
  - o relógio é o **ciclo de chuva e veranico** (encharcamento e anoxia; seca e desidratação);
  - **a partida é uma safra do feijoeiro, com fim**; não há descida infinita;
  - os microrganismos são **carga** (dispersão forética: o colêmbolo os leva no corpo e os
    deposita) e são **pixels simulados com a cor como status**, sem borrão.
- **Arte da trilha A2** (06/12/2026): **nematoides com sprites** (formas longas J2 e macho, mais
  a fêmea) e **colêmbolo com animação de desidratação e reidratação**, aprovados pelo Marco e
  guardados em `deep-roots-arte\A2\oficiais\`. Qual forma do nematoide anda no jogo (J2 ou
  macho) segue em aberto.
- **Como o colêmbolo deposita a carga** (06/12/2026, plano v2, seção 5): (1) salto com descarga,
  em que a carga se solta em leque na aterrissagem, na direção do impacto, como partículas que
  voam, batem nas paredes e pegam onde há água e substrato; (2) esfregar, deposição precisa em
  pelos radiculares e grãos; (3) fezes como "mina", que liberam as células depois de um tempo. A
  causa é real (desprendimento por impacto e contato; dispersão pelas fezes); a intensidade é
  licença do jogo. ~~O colêmbolo não atira bactérias.~~ *(Substituída em 06/12/2026, "Cargas e
  reações": ele dispara com mira o que carrega nos órgãos; os três modos viram modos de usar a
  carga.)* Consequência para a cena de teste: o sistema de partículas livres (M3) aceita também
  microcolônias como partículas.
- **Cena de teste `?cena=teste`**, na branch `cena-teste` a partir de `e1c-biologia`, com o escopo
  em `docs/cena-teste.md`. Motivo: o Marco acha que o solo atual "parece um quadro de areia com
  bolha, daqueles de exposição" (só areia, terreno de textura repetida, água que é "areia azul") e
  quer ver, numa tela só, o solo como no Noita: fundo em bitmap atrás, partículas de solo na
  frente com estrutura de formigueiro e grão multicolorido, fluidos e partículas que se comportam,
  reações e luz. A cena testa os sete pilares antes de qualquer conteúdo de jogo; as ferramentas
  dela são de teste, não mecânica. Marcos M1 a M6 com paradas para o Marco ver.

## 2026-12-06 — M1 revisto: cena pintada em três imagens

- **O M1 por gerador de formas não foi aprovado** pelo Marco. A revisão
  (`docs/cena-teste-m1-revisao.md`) substitui a seção 3.2 de `docs/cena-teste.md`: a cena de teste
  passa a ser **pintada**, como as "pixel scenes" do Noita, em `assets/cenas/<nome>/`:
  `cor.png` (a pintura, 1 pixel = 1 célula), `material.png` (cores chapadas de
  `assets/cenas/legenda.json`) e `fundo.png` (opcional; sem ele, o fundo é derivado da pintura).
  O gerador procedural saiu do código (`src/sim/cena.js`, `src/render/paleta.js`,
  `src/render/fundo.js` e as texturas apagados). A primeira cena é a inspiração 2:
  `?cena=teste&pintura=inspiracao2`.
- **Cor por grão em RGB** (camadas `cr`, `cg`, `cb`), trocada junto com o grão em `move`. A célula
  criada depois (água, areia da ferramenta) sorteia uma cor da paleta daquele material, extraída
  da própria pintura (até 64 cores). Agregado que vira areia e areia que vira agregado mantêm a cor.
- **Ancoragem** (camada `anchor`): o que foi pintado fica parado até ser perturbado. Soltam a
  âncora: a ferramenta (raio `PINTURA_PERTURBA`), um grão que se mexe (raio 1, em cascata) e um
  vizinho que pede apoio lateral (a falta de apoio corre pela face de baixo do torrão até onde ele
  se segura). A água que escorre só solta a água vizinha, para não derrubar o solo.
- **A água pintada também é ancorada** (filmes e gotas presos por capilaridade). Sem isso ela
  escorria nos primeiros segundos, e o critério "nada se move em repouso" falhava. Ao ser
  perturbada, escoa normalmente.
- **Na cena pintada o torrão sem apoio se desfaz em areia solta** (`crumble`), com vão
  `PINTURA_SPAN` = 8 (a regra de apoio continua valendo). Matéria orgânica pintada como coesa é
  tratada como agregado (código `ORGANICA` da legenda, material `AGREGADO`).
- **Umidade inicial uniforme**, em 75 % da capacidade de cada material (`PINTURA_UMIDO`): a
  pintura é o solo úmido de referência. No desenho, mais seco clareia e perde cor; mais úmido
  escurece e ganha um brilho leve na face de cima exposta. Sem pontos azuis.
  A evaporação fica desligada na cena pintada (`evaporate: false`): é um volume fechado, sem
  superfície com a atmosfera.
- **Água livre desenhada como líquido**: cor contínua pela profundidade a partir da superfície,
  linha clara na superfície e transparência sobre o fundo, sem ruído por célula. A simulação ainda
  espalha a água alternando água e ar (é a física antiga, assunto do M2); o desenho junta as duas
  pela fração de água na vizinhança 3 × 3, e a água misturada aos grãos aparece como grão molhado.
  A água pintada parada é desenhada com a cor da pintura.
- **Materiais novos, por enquanto estáticos**: `QUARTZO`, `GAS`, `CALCARIO`, `SUPERFOSFATO`.
- **Ferramenta `ferramentas/pintura-para-mundo.html`** (núcleo em `ferramentas/pintura-core.js`):
  reduz a imagem ao tamanho nativo, quantiza (16 a 48 cores), sugere o material por luminância e
  matiz e exporta as três imagens. Água que encosta na borda de cima vira ar (na inspiração 2, o
  céu azul-petróleo virava um lago suspenso).
- `?zoom=N` aproxima a câmera da cena; sprites de escala (colêmbolo e nematoide J2 dos oficiais
  da A2) copiados para `assets/sprites/escala/`.

## 2026-12-06 — M1 revisto aprovado

- O Marco testou e **aprovou o M1 revisto** (cena pintada em cor, material e fundo; commit
  `8eff705`). A cena pintada da inspiração 2 é a base dos marcos seguintes da cena de teste, a
  começar pelo M2 (fluidos).

## 2026-12-06 — M2: fluidos na cena pintada

- **Máquina de fluidos nova** em `src/sim/fluid.js`, ligada pela opção `fluid` do mundo. Por ora
  só a cena pintada a usa; as cenas antigas (E1a, E1c) seguem com a água antiga, e os testes delas
  não mudaram. Estender às outras cenas é decisão do Marco.
- **Velocidade por célula** (camadas `vx` e `vy`, em 1/8 de célula por subpasso, levadas junto em
  toda troca): a água sem apoio acelera, anda várias células por subpasso e, ao bater, converte a
  queda em impulso lateral (respingo). **Dispersão**: apoiada, a água desliza até 4 células por
  subpasso procurando um degrau; sem degrau, fica (a superfície assenta), a não ser que traga
  impulso. **2 subpassos por tique**, só nos blocos acordados.
- **Pressão pela massa da coluna, calculada por corpo d'água** (escolha de implementação): a cada
  subpasso, a água parada e ligada é rotulada; se uma saída de ar encosta no corpo abaixo da sua
  superfície livre mais alta, a água do topo passa para essa saída (até 24 por corpo e subpasso).
  Dá vasos comunicantes e o achatamento de montes largos. Saída de até 8 células vira **jato**, com
  7/8 da velocidade de queda livre daquela altura; furo largo deixa a água subir sem jato. Por que
  não massa comprimida por célula (o modelo "W. Shadow"): a água é guardada em 8 bits (cheia = 240),
  sem folga para compressão, e a massa fracionada espalha filmes finos que voltariam ao "xadrez".
- **Gás** com gravidade invertida: sobe trocando de lugar com o líquido de cima, em bolhas (o gás
  com gás em cima espera); a água desce pelo gás só aos poucos (`GAS_DISPLACE`). Escapa ao tocar o
  ar: depressa com ar em cima, devagar com ar só ao lado.
- **Mucilagem** (material novo, id 14) e **lama** (argila com água acima de `MUD_WATER`) pela mesma
  máquina, com dispersão 1 e período de 3 e 4 subpassos: escorrem devagar e ficam amontoadas.
- **Conservação**: tudo é troca de células; a chuva entra em `adicionada`. O livro-caixa fecha em
  zero em todos os testes novos e na cena real.
- **Bancadas de ensaio** (`src/sim/ensaios.js`, `?ensaios=0` desliga), gravadas sobre a pintura
  da inspiração 2, dentro da parte visível em qualquer tela: bioporo revestido de coprólito com
  poça e tampão; poço artesiano (coluna alta, bolsão sob lente de argila, câmara de ar em cima);
  U de pedra com tampão de argila; tanque com gás sob membrana de argila. Ficam paradas até serem
  cavadas (ancoragem 2: parada como a pintura, desenhada como fluido).
- **Ferramentas da cena**: Gás, Mucilagem, Lama e Chuva (0 a 12 gotas por tique, como ação da
  simulação, reproduzível).
- **Desenho da água**: a cor varia pela **profundidade hidrostática** (linhas abaixo da superfície
  livre do corpo d'água, calculada no retrato e passada no alfa da camada de cor), não pela coluna
  de água logo acima. Correção pedida pelo Marco: o fundo do U, sob o teto de pedra, aparecia claro.
  Linha clara só na superfície livre. Gotas em queda ou em jato numa mesma coluna são ligadas em
  filete (vão de até 8 células); gota solta no ar é clara.
- Medido no notebook (Intel Arc, canvas 3200 × 2000): simulação 2,9 ms em média (máx. 4,3) com as
  bancadas em movimento; preparo do quadro 2,4 ms. Em Node, repouso 0,5 ms por tique.

## 2026-12-06 — M2: ar simulado no espaço vazio (gás com turbulência)

- Ao testar, o Marco viu que o gás solto num poro vazio "caía e sumia": no ar ele não tinha
  movimento, só uma regra que o apagava pela camada de cima. Pedido dele: no espaço vazio o gás se
  expande para todos os lados, com tendência a subir, e **com turbulência que venha da simulação**,
  não de um campo pronto. Dentro da água e dentro do solo o gás fica como estava (aprovado).
- **Ar simulado** (`src/sim/air.js`): grade grossa de 4 × 4 células, esquema "stable fluids"
  (Stam) em inteiros Q12: empuxo do gás, agitação mínima proporcional ao gás (quebra a simetria),
  confinamento de vorticidade, advecção semi-lagrangiana, projeção por 20 passos de Jacobi (o ar
  não se comprime), difusão e dissolução da densidade (lenta onde é densa, rápida onde é rala). A
  água e os sólidos são paredes; a linha de cima da cena é aberta. Os redemoinhos nascem da pluma
  que sobe e das paredes dos poros.
- O gás que encosta no espaço vazio (bolha que estoura na superfície, gás solto num poro) **vira
  densidade no ar** em vez de ser apagado. O desenho é uma névoa pela densidade, em 6 níveis com
  pontilhado ordenado.
- Custo: cerca de 2,7 ms por tique só enquanto há gás ou ar em movimento (Node); parado, zero.

## 2026-12-06 — M2: água em queda coesa e lama como corpo viscoso

- Pedido do Marco depois de testar: a água que cai "parece linhas retas, não se junta"; a lama
  "não tem grãos", é mais viscosa que a água e, quando o gás passa por ela, **não pode separar como
  areia: tem que abrir um canal**, que pode ramificar. Gás na água e no solo e o ar simulado ficam
  como estavam (aprovados).
- **Água em queda** (`fluid.js`, `cohere`): a velocidade de cada gota se iguala à das vizinhas que
  também caem (o bloco cai inteiro e acelera junto); gota que alcança a da frente segue no passo
  dela, sem respingo no meio do ar; gota sem vizinha ao lado dá um passo na direção da água mais
  próxima (até `COHESION_REACH`); a coluna fina ondula de vez em quando (`COHESION_WOBBLE`). O
  respingo só acontece ao bater em algo parado. Saiu do shader o "filete" que ligava gotas da mesma
  coluna com traço reto: a continuidade agora vem da simulação.
- **Lama** (argila encharcada): anda toda nos mesmos subpassos (corpo único, não grão a grão); fora
  da queda só escorre a da face de cima ou a da parede de um vão largo, com chance 1/`MUD_CREEP`
  (monte e cratera se acomodam devagar); presa a um vizinho apoiado (balanço de uma célula), não cai
  sobre o vão: vão de até 2 células fica coberto e cede com chance 1/`MUD_SAG`; a lama que chega
  caindo também para ali (tampa a boca do canal em vez de escorregar por ele). Desenho liso: uma cor
  só, mais escura com lama em cima, brilho molhado na face de cima, sem a cor de cada grão.
- **Gás na lama** (`vent`): não troca de lugar com a lama. Procura acima (ou para um lado, com
  chance 1/`MUD_BRANCH`: ramifica) a primeira célula livre a até `MUD_PUSH` células, empurra a fila
  de lama uma célula para lá e sobe, deixando para trás o canal (ar ou água). Na boca, a lama
  empurrada escorre para o lado: a superfície estufa em cone, não em coluna. Gás dentro do canal
  sobe por ele e só na boca passa para o ar simulado. Sem saída por perto, atravessa célula a célula
  com chance 1/`GAS_MUD_SEEP`. Bolsão largo abre cavidade e cratera, que se acomodam devagar.
- Testes novos: gota que cai inteira; gás que abre canal na lama, com lama e água conservadas.
  Custo medido em Node com cachoeira, lama e gás ativos: 4,3 ms por tique em média.

## 2026-12-06 — M2: ajustes do Marco (véu do gás e coesão da água)

- O Marco aprovou a direção atual dos fluidos ("ficou muito bom... quase perfeito"): é esta a versão
  que ele quer, não a do M1 nem as anteriores.
- **Gás no ar**: nos buracos o véu virava uma pasta cinza onde era denso. Agora é transparente, só
  pela densidade, saturando devagar (no máximo ~42% sobre o fundo), em 8 níveis com pontilhado
  ordenado. Um realce de borda (variação da densidade) foi tentado e descartado: o Marco viu que
  virava contorno em volta da nuvem.
- **Água em queda um pouco menos agregada**: a própria velocidade pesa 3 (antes 2) na média com as
  vizinhas (`COHESION_SELF`) e a gota solta só puxa para a água vizinha em metade dos subpassos
  (`COHESION_PULL`). Ele não tinha certeza: se ficar solta demais, volta.

## 2026-12-06 — M2 publicado no site de teste

- O Marco aprovou o M2 ("perfeito... publique"). A pedido dele, a `e1c-biologia` (origem atual do
  GitHub Pages) foi avançada até a `cena-teste`, sem merge: o site continua no mesmo endereço e na
  mesma origem, e a `main` segue sem tocar. Cena de teste em `?cena=teste`.

## 2026-12-06 — M2 aprovado

- O Marco **aprovou o M2** (fluidos: água com velocidade e coesão, pressão por corpo d'água, gás e ar
  simulado, lama e mucilagem; até o commit `6b4286b`). Segue o M3 (partículas livres e lançador),
  com o escopo em `docs/cena-teste-m3.md`.

## 2026-12-06 — M3: partículas livres e lançador

- **Partículas livres** em `src/sim/particles.js`, ligadas junto com os fluidos (por ora só na cena
  pintada). A célula atingida sai da grade levando material, cor herdada, água, biologia e soluto;
  voa em ponto fixo inteiro (1/256 de célula), com gravidade, arrasto e, no gás, empuxo; ao parar
  volta à grade na célula livre mais próxima que se alcança em linha reta sem cruzar pedra, raiz ou
  quartzo (a busca não põe nada do outro lado de uma parede). Varredura em passos de no máximo uma
  célula, com bloqueio de fresta diagonal. Teto em `PART_MAX` (20 mil), arrays contíguos.
- **Gota**: na água, entra na grade com a velocidade que trazia (camadas do M2) e, se rápida,
  levanta a água em que bateu; na parede, gruda e escorre (`PART_CREEP`); rápida contra sólido,
  ricocheteia uma vez (spray). "Dividir em gotas menores" virou spray e coroa: a célula d'água é a
  menor porção (8 bits, cheia = 240), e dividi-la quebraria o desenho e a conservação.
- **Grão**: quica até `PART_BOUNCES` vezes perdendo energia e só pousa com apoio embaixo (a argila
  seca não fica pendurada no ar); depois segue pela física da grade.
- **Microcolônia**: partícula sem material, só com a camada biológica; ao pousar, passa a biologia
  para o sólido embaixo. Sem uso ainda: é a base da descarga da carga do colêmbolo.
- **Explosão física** (ar comprimido): impulso radial que decai com a distância e é bloqueado pela
  dureza do que está no caminho (`HARD`, por material, em `params.js`); pedra, raiz e quartzo
  resistem; o agregado atingido vira grão solto; a cratera solta a ancoragem em volta e o resto
  desaba pela regra de apoio.
- **Chuva em gotas**: com as partículas ligadas, a chuva entra pelo topo como partícula já caindo
  e respinga no impacto, arrancando grão solto (chance `PART_KICK`).
- **Lançador** (ferramenta de teste): arrastar a partir do ponto de saída define direção e força,
  com o arco desenhado (só desenho); soltar dispara. O tiro é uma ação com velocidade e carga: é
  reproduzível. Cargas do M3: cápsula d'água (leque que segue o tiro refletido na superfície) e
  ar comprimido. Disparado de dentro do solo, estoura ali.
- **Câmara de tiro** (bancada 5 em `ensaios.js`): caixa de pedra com monte de areia solta, pilar de
  pedra, bloco de agregado e raiz, para o Marco testar o lançador.
- Desenho: 1 pixel por partícula na sua cor (gota no ar clara) e rastro de 1 a 2 pixels; a
  emissão vai numa camada nova (`extra`), lida pelo bloom.
- Testes novos (`tests/particulas.test.js`): conservação de grãos e do livro-caixa com explosões,
  cápsulas e chuva; assentamento em tempo limitado; determinismo com o lançador; nada atravessa
  parede de uma célula; microcolônia.
- Custo medido em Node (cena de 640 × 384): voo puro de 5 mil partículas 0,7 ms por tique (máx.
  1,7); de 20 mil, 1,9 ms (máx. 4,8). Com 5 mil e 20 mil partículas de gás pousando e passando
  para o ar simulado, 3,8 ms e 6,0 ms. A medição no navegador (Intel Arc e RTX 4070) é do M6.

## 2026-12-06 — M3 aprovado por antecipação; segue o M4

- No pedido desta sessão, o Marco deixou o M3 **aprovado de antemão** ("se estiver ok siga para o
  M4"), sem a parada prevista no `docs/cena-teste-m3.md`. Conferido por capturas e vídeos (cápsula
  d'água, explosão, chuva) e pelos testes, o M4 foi feito na mesma sessão, com o escopo em
  `docs/cena-teste-m4.md`. Ele testa os dois marcos juntos.

## 2026-12-06 — M4: reações

- **Tabela de reações** em `src/sim/reacoes.js` (`REACOES`): cada entrada diz o material que se
  transforma (B, com `mats` e a condição), o vizinho que causa (A), a taxa (chance 1/N por tique e
  par, por hash), o que sai e a energia liberada. O motor só percorre a tabela, nos blocos
  acordados; enquanto a causa está presente, o bloco não dorme. Impactos de partículas passam pela
  mesma tabela (`impacto`). Taxas e quantidades em `params.js`.
- **Solutos** (camadas novas `sol` e `solk`, que viajam com a célula como a cor): na água, o que
  está dissolvido (ácido, ferro, fósforo) e quanto; no óxido e no superfosfato, o estoque que falta
  dissolver; no gás, a pressão. Uma célula leva um soluto só. O soluto se difunde na água (só para
  vizinho com o mesmo soluto ou nenhum) e acompanha a água que infiltra no solo; o que não couber
  fica onde estava. Ferro e fósforo se conservam; o **ácido é reagente e se gasta**.
- **Ácido** é água com soluto ácido (não é material novo): usa toda a máquina de fluidos.
- **Material novo: óxido de ferro** (`M.OXIDO`, id 15). Cores de paleta padrão para calcário, óxido
  e superfosfato (a pintura não os tem).
- **Livro-caixa do gás** (`gasLedger`): o gás criado por reação (ar preso da desagregação, CO₂) e o
  que passa para o ar simulado. Gás na grade + gás nas partículas + escapado − criado é constante.
- As seis reações:
  - **desagregação**: agregado seco (menos de 1/4 da capacidade) e sem EPS, tocado por água que
    chega em movimento ou por gota rápida, estoura num raio de 2 em grãos lançados para longe da
    água, com uma bolha de ar a cada 3 grãos. Com EPS, aguenta;
  - **selamento**: gota que cai rápido sobre solo mineral exposto o torna crosta (compactado, mais
    escuro, ancorado), que quase não infiltra: a água empoça. Palhada (matéria orgânica) cobre;
  - **ácido + calcário** (reação de teste): o calcário vira bolha de CO₂, gasta ácido e brilha no
    ponto de contato;
  - **ácido + óxido de ferro**: o ácido da célula vira ferro dissolvido tirado do estoque do óxido
    (até 60 por reação); o óxido some quando o estoque acaba. A água fica cor de ferrugem;
  - **água + superfosfato**: o grânulo passa P para a água vizinha (24 por reação) até acabar,
    célula a célula: pluma laranja-clara com brilho fraco;
  - **gás sob pressão + abertura**: o bolsão inteiro descomprime; as células viram partículas de
    gás lançadas pela abertura (jato); com 300 células ou mais, explosão física na abertura.
- **Emissão**: camada `glow` (fica no lugar da reação, apaga em `GLOW_TICKS`) e partículas
  emissivas, pelo bloom que já existe. A luz que ilumina as paredes é o M5.
- **Cores** pela convenção do plano v2 (seção 8): ferro ferrugem escura, P laranja-claro. O ácido
  não tem cor no plano: ficou **lilás claro**, provisório (o azul é da água; verde-limão é do N).
- **Lançador**: cargas novas de ácido (leque de gotas ácidas) e faísca química (partículas
  emissivas de vida curta, que quicam e somem; não são matéria).
- **Bancadas novas** em `ensaios.js` (6 a 10), cada uma com a causa separada do efeito:
  reservatórios sobre dois torrões secos (sem e com EPS); copos de calcário e de óxido; grânulo
  de superfosfato sob reservatório; dois bolsões de gás comprimido (pequeno e grande) sob câmara
  de ar; dois canteiros a céu aberto (descoberto e com palhada).
- O teste de conservação do M3 passou a contar a crosta (compactado) como grão de solo: o
  selamento transforma o agregado, não some com ele.
- Testes novos (`tests/reacoes.test.js`): nada reage em repouso; cada reação acontece com a causa
  e não sem ela; ferro, fósforo e gás conservados; faísca não deixa matéria.
- Ajustes depois de ver os vídeos: (1) o calcário só reage com ácido ainda concentrado
  (`sol ≥ ACID_COST_CA`, agora 100); o ácido diluído pela difusão não dissolve mais nada, e uma
  cápsula abre uma cova no calcário em vez de consumir a camada inteira. (2) Ácido e água com
  ferro se misturam trocando de lugar (`SOL_MIX`): antes a primeira camada tingida isolava o
  resto e a poça ficava lilás; agora o ácido de trás chega ao óxido e a poça toda fica ferrugem.

## 2026-12-06 — Depois do M4: direção dos efeitos (M5 e M6)

- O Marco testou o M4 e mandou referências de explosão, fogo, líquido emissivo e faíscas (várias do
  Noita; o uso é da técnica, não do visual nem dos elementos). As reações funcionam, mas os efeitos
  precisam chegar a esse nível, com reações em cadeia.
- Decidido por ele: o **M5 é a luz** (halo das fontes emissivas, cena escura onde não há luz, clarão
  da explosão, tinta da cena inteira em fonte forte). Proposta para o **M6**: temperatura e
  resfriamento das partículas, partícula que gruda (inclusive no teto) e depois pinga, rastro pela
  velocidade, mais volume e a cadeia de reações. Os handoffs virão do chat; o resumo das referências
  está em `C:\Users\marco\Downloads\Claude\deep-roots-arte\resumo-efeitos-m5-m6.md`.
- Líquidos e fluidos aprovados. A mucilagem hoje é solta (parece pó-de-serra amarela); fica como
  está por ora. Nota para o futuro: na realidade é um hidrogel pegajoso que faz fio e cola grãos.

## 2026-12-06 — M3 e M4 aprovados; segue o M5 (luz)

- O Marco **aprovou o M3** (partículas livres, explosão de ar comprimido, chuva em gotas e
  lançador) **e o M4** (tabela de reações e as seis reações da cena, cargas de ácido e faísca), até
  o commit `b60accf`. A direção dos efeitos registrada logo acima continua: eles crescem com a luz.
- **Exemplos de efeito** que ele mandou depois do M4 (explosão, fogo, líquido emissivo, faíscas;
  vários do Noita, usados só como referência de técnica): não estão no repositório. O resumo deles
  está no arquivo citado acima; o reenvio foi pedido, para guardar em `docs/referencias/efeitos/`.
- O escopo do M5 e do M6 está em `docs/cena-teste-m5-m6.md` (cópia do handoff do chat).
  **Divergência, avisada ao Marco:** a entrada anterior propunha que o M6 fosse "partículas quentes
  e cadeia de reações"; o handoff manteve o M6 como **medição** (como em `docs/cena-teste.md`) e pôs
  a rampa de incandescência no M5. Vale o handoff, que é o documento mais recente. Partícula que
  gruda e pinga, rastro pela velocidade, mais volume e cadeia de reações ficam sem marco até o
  Marco decidir.

## 2026-12-06 — M5: luz

- **Técnica: propagação da luz numa grade, com oclusão** (`src/render/luz.js`,
  `src/render/shaders/luz.js`), a mais simples que passou nos critérios; Radiance Cascades fica
  como alternativa se faltar qualidade. Tudo parte de uma **textura de emissão** (saída 1 do shader
  da cena): a cada passo, cada amostra recebe o máximo do que chega das 8 vizinhas, com queda por
  distância (`LUZ.QUEDA`). Ar e gás deixam passar; a água absorve e puxa para o verde-azulado
  (`LUZ.AGUA`); o sólido recebe a luz na face e a deixa entrar 1 a 2 células (`LUZ.SOLIDO`, a borda
  acende), mas **a amostra aberta nunca recebe de um sólido**: a luz não sai do outro lado da
  parede. O quadro anterior é o ponto de partida do seguinte (`LUZ.PASSOS` = 24 por quadro), então
  o custo é fixo: 10 ou 2 mil faíscas custam o mesmo.
- **Luz do céu** pelo mesmo passo: entra pela linha de cima e desce uma linha por passo, abrindo um
  pouco para os lados (`LUZ.CEU_ABERTURA`); o que iria para uma parede fica no feixe (reflete),
  para chegar ao fundo de um poço estreito. Sem abertura, sem céu. A superfície iluminada devolve
  luz aos poros (`CEU_REBATE`) e o feixe espalha na poeira (`CEU_ESPALHA`), aparece no ar
  (`POEIRA`) e na água (`POEIRA_AGUA`). Acima da superfície é dia.
- **Escuridão como base**: ambiente `AMBIENTE` (0,035) na frente e `AMBIENTE_FUNDO` no fundo, que
  recebe só `FUNDO_LUZ` da luz das fontes. Interruptor **Luz** na barra (desligado = a pintura como
  foi pintada, para depurar) e seletor **Luz em 1 / 2 / 4 células** (resolução da luz; padrão 1 no
  computador e 2 em tela de toque).
- **Luz suave sobre pixel duro**: a luz é lida com filtro linear na resolução da tela e multiplica
  o albedo da célula, lido sem filtro.
- **HDR**: emissão, luz e bloom em ponto flutuante (RGBA16F) quando o aparelho permite; senão em
  8 bits, com os valores divididos por 8. Mapeamento de tons com joelho (`JOELHO`): abaixo dele a
  cor sai igual à pintura; acima, comprime, e o excesso vaza para os outros canais (estoura para o
  branco). **Bloom em quatro escalas** (1/2 a 1/16, pesos em `LUZ.BLOOM`) no lugar do anterior,
  na cena pintada; as cenas antigas não mudaram.
- **Incandescência**: a faísca esfria pela vida que resta, branco → amarelo → laranja →
  vermelho-escuro → apagada, com a intensidade caindo junto (`incandescence` em `snapshot.js`, só
  desenho; `FAISCA_BRANCA`). **Luminescência**: a pluma de P brilha âmbar, pulsando devagar
  (`EMISSAO_PLUMA`, `PULSO_PLUMA`); efervescência e jato brilham em branco-ciano frio
  (`EMISSAO_REACAO`). O brilho próprio (`EMISSAO`) e a luz que ele joga em volta (`LUZ_FONTE`) têm
  ganhos separados.
- **Clarão da explosão** (só desenho): a explosão física passa a anotar `{x, y, energia, tique}` em
  `parts.flashes`, lista que a simulação nunca lê e que não entra no hash. O render faz dela um pulso
  de luz que cresce e some (bloqueado pelas paredes como qualquer luz), uma bola de luz quente por
  cima, um tremor de tela curto e a **tinta da cena inteira**, que também cresce com a emissão total
  da janela (`TINTA`, `TINTA_MAX`, `TINTA_CLARAO`). Tempos em `CLARAO_MS` e `TREMOR_MS`.
- Os realces de bloom que o M2 punha na linha d'água, na lama e na mucilagem saíram: na cena pintada
  só emite o que tem causa.
- Parâmetros da luz em `src/sim/params.js` (`LUZ`), por pedido do Marco, marcados como só desenho.
- Teste novo (`tests/luz.test.js`): o hash da simulação é o mesmo com a luz "ligada" (retrato,
  rampa e lista de explosões lidos a cada tique) e desligada; a rampa esfria e apaga; a emissão
  total soma as faíscas.
- Custo de GPU medido no notebook (Intel Arc, canvas 2048 × 1536, temporizador de GPU): luz 2,8 ms
  com 1 célula por amostra, 0,23 ms com 2 e 0,14 ms com 4; bloom ~0,1 ms; composição 0,5 a 1 ms.
  Com 2 mil faíscas no ar o fps não caiu e a luz ficou na mesma faixa (varia de 1,7 a 2,8 ms de um
  quadro a outro, sem relação com o número de fontes). A medição completa é o M6.

## 2026-12-06 — M5: luz pela textura e fundo trocável

- **Por que borrava** (diagnóstico do Marco: só a borda reagia à luz): no sólido a luz era lida com
  filtro linear e só a primeira camada acendia; o fundo derivado já vinha desfocado e, aceso, virava
  névoa; no pico do clarão, a bola de luz lisa, o bloom e o estouro para o branco cobriam a câmara
  (capturas 31 e 32 dele: a 31 é a mesma cena com o clarão apagando, e é o alvo).
- **No sólido a luz é a da própria célula** (com luz em 1 célula por amostra): o contorno fica duro.
  A luz entra no solo conforme o claro da pintura (o grão claro deixa entrar mais; slider **Luz no
  solo**), a primeira camada recebe `FACE`, e o **relevo** vem do claro da pintura contra a direção
  da luz (slider **Relevo**, `RELEVO`). Slider **Ambiente** para a escuridão da base.
- **Pico do clarão contido**: bola `CLARAO_BOLA` 4 → 0,6, luz `CLARAO_LUZ` 4,5 → 2,2, bloom
  `[0,16; 0,1; 0,06; 0,04]`, tinta do clarão 0,05, fundo recebe 0,3 da luz, e o que passa de 1
  vaza menos para o branco.
- **Fundo**: a pintura serve para colorir os pixels, não para ser o fundo (repetida e nítida,
  atrapalha). O fundo passa a ser uma imagem do Marco em `assets/fundos/` (png ou jpg, qualquer
  tamanho, escalada para cobrir a cena), escolhida por `?fundo=<nome>` ou pelo seletor **Imagem** na barra (troca na hora, sem reiniciar).
  São as cinco de `deep-roots-arteackgrounds` copiadas como `escuro1` a `escuro5`
  (`escuro1`, a mais escura, é o padrão, pela opinião dele); `?fundo=pintura` volta ao fundo
  derivado antigo.

## 2026-12-06 — M5: ácido que esfria e detalhe no miolo do grão

- **O ácido esfria** (pedido do Marco: ficava branco). Calor por célula, só desenho, guardado fora
  da simulação (`overlay` em `snapshot.js`, alfa da camada extra): a célula que vira ácido sozinha
  (gota que caiu) acende; a que vira ácido ao lado de outra herda o calor da vizinha (o ácido que
  escorre não reacende); a que recebe mais ácido esquenta (`ACIDO_ACENDE`). A cada quadro perde
  `ACIDO_ESFRIA`, de lilás vivo até um roxo escuro com brilho fraco (`ACIDO_FRIO`). A cor do ácido
  frio também ficou roxo escuro (antes era um lilás quase branco, que estourava sob o feixe do céu).
- **Miolo do grão nítido**: o relevo usa uma direção de reserva (de cima, um pouco da esquerda)
  onde a luz não dá direção, e o contraste local da pintura é reforçado no sólido (`DETALHE`,
  slider **Detalhe**).

## 2026-12-06 — M5 aprovado; M6 (medição) adiado; volta ao M3 e M4

- **M5 aprovado pelo Marco** no navegador local: o shader do ácido (lilás que esfria para roxo
  escuro) "é o que quero" e a nitidez da textura está excelente. A luz fica em **4 células por
  amostra** como padrão, no computador e na tela de toque (`LUZ.RES`, `LUZ.RES_MOBILE`); ele
  prefere a luz mais suave sobre o pixel nítido. O seletor continua na barra.
- **M6 adiado**: a medição de desempenho e celular não é agora. Antes, acertar o que ficou do M3 e
  do M4: o ácido mais viscoso, a força do lançador, partículas aos milhares, partícula que gruda no
  teto e pinga esfriando, e as reações em cadeia.

## 2026-12-06 — Volta ao M3: lançador com força e partículas aos milhares

- **Lançador**: `LAUNCH_GAIN` 26 → 72 por célula arrastada (o teto continua `PART_VMAX`).
- **Explosão maior e com brasas**: raio 16 → 22, energia 200 → 260, e agora solta `EXPLO_SPARKS`
  (2 000) brasas em todas as direções, faíscas sem massa que esfriam pela rampa do M5. Elas saem do
  lado de quem causou a explosão (a célula onde o projétil estava antes de bater), nunca do outro
  lado de uma parede; direção sorteada em inteiros (sem seno e cosseno, reproduzível).
- **Faísca química** 48 → 1 200; **cápsula d'água** 140 → 360 gotas (cada gota é uma célula de
  água inteira que entra na cena, por isso não subiu mais).
- Grão preso no solo depois de uma explosão grande procura lugar para pousar até 48 células (antes
  16), para não ficar no ar para sempre.
- Medido em Node (tanque 256 × 160 de agregado): tiro de ar chega a 1 583 partículas com 1 400
  brasas, 0,7 ms por tique em média e 6,9 ms no pior; faísca 700 a 0,3 ms. O teto é 20 000.
- Teste da parede de uma célula: a parede passou a ir até o topo; as brasas sobem alto o bastante
  para passar por cima da antiga, que deixava a linha 0 aberta.

## 2026-12-06 — Tiro reto e ambiente 0,20

- **Projétil quase reto** (`PROJ_G` = 20, contra `PART_G` = 128 das outras partículas): o Marco
  não conseguia acertar o teto para testar o "gruda e goteja", porque o tiro era sempre um arco
  curto. A mira mostra o novo arco.
- **Ambiente padrão 0,20** (fundo 0,10): ele gosta da escuridão do subsolo, mas acha que o jogo
  vai precisar de 0,20. Em aberto: a alternativa de o próprio jogo ir clareando o subsolo aos
  poucos (raiz crescendo, água infiltrando, minhoca, colêmbolo).
- Observação dele: o ar comprimido e a faísca química só diferem na partícula inicial (o ar
  também quebra o solo); as brasas são iguais. A diferença entre os dois fica para decidir.

## 2026-12-06 — Ar comprimido frio, faísca química que gruda e pinga

- **Papéis separados** (o Marco não via diferença entre os dois): o ar comprimido é a ferramenta
  de cavar; a faísca química, a de acender.
- **Ar comprimido (e bolsão de gás) é frio**: a explosão solta `EXPLO_DUST` (1 600) grãos de poeira
  na cor do solo que estourou, um pouco mais clara, sem brilho e sem massa (`KIND.POEIRA`); caem
  devagar, freiam no ar e somem aos poucos. As brasas da explosão saíram. O clarão ficou branco,
  menor e mais curto (`CLARAO_BOLA` 0,35, `CLARAO_MS` 280).
- **Brasa da faísca química gruda no teto e pinga esfriando** (passo 2 do que faltava do M3): ao
  bater num teto gruda (3 em 4), esfria pela metade da velocidade e pinga com chance 1/`SPARK_DRIP`
  por tique, caindo devagar e esfriando pela rampa do M5; a que cai devagar no chão fica ali,
  esfriando também. O apoio some: volta a cair. Quando o tiro bate num teto, metade do leque
  espirra rente a ele, de volta para a superfície (sem isso, o leque saía todo para baixo e nada
  grudava). Em Node: 344 de 1 200 brasas no teto logo após o tiro, pingando até apagar em ~4 s.
- Testes: a faísca química compara com uma bancada gêmea sem o tiro (a bancada muda sozinha em
  200 tiques) e espera 200 tiques, porque a brasa grudada vive o dobro.
- O ácido ainda não gruda: é o passo 3 (viscosidade).

## 2026-12-06 — Onda do ar comprimido maior, poeira que acende e ácido como slime

- **Onda maior** (o Marco adorou o ar comprimido e pediu mais): raio 22 → 30, energia 260 → 320,
  poeira a 1 000–2 000 por tique. Em Node (tanque 200 × 120 de agregado): 1 901 partículas no
  pico, 301 células de solo arrancadas, tique mais lento 7,9 ms. No desenho, um **anel de onda de
  choque** fino se abre a 3 raios da bola do clarão e some junto.
- **Poeira acende e apaga deixando rastro**: sai clara e quente (`POEIRA_BRILHO`, emite luz) e vai
  apagando até a cor do solo de onde veio; desenha rastro mesmo devagar.
- **Ácido viscoso, como slime** (passo 3 do que faltava do M3): a gota de ácido não ricocheteia;
  no teto gruda e fica pendurada, pingando com chance 1/`ACID_DRIP` por tique (bem mais devagar
  que a brasa), caindo devagar e com fio (rastro mesmo devagar); na parede escorre a `ACID_CREEP`
  (a água escorre quase 4 vezes mais rápido). Quando a cápsula de ácido bate num teto, metade
  espirra de volta e gruda. Em Node: 182 de 360 gotas no teto, pingando ao longo de ~13 s (a
  brasa, ~4 s). Ainda falta a viscosidade do ácido já na grade (a poça escorre como água).
- **Ácido no teto igual à faísca química** (06/12): a aderência na grade (película, bolo que
  rompe em gota gorda) foi testada e revertida: no jogo virava uma cascata no teto, não parecia
  grudar. Voltam os fluidos de antes; a gota de ácido gruda no teto com a mesma chance da brasa
  (`SPARK_STICK` em 4) e pinga no mesmo ritmo e velocidade (`SPARK_DRIP`, `SPARK_DRIP_V`). Saíram
  `ACID_DRIP` e `ACID_DRIP_V`. (Corrigido logo depois, abaixo.)
- **Ácido no teto: inércia, bolos, cauda e mancha** (aprovado: "ficou perfeito"). A cópia exata da
  brasa fazia filete (cada gota pingando sozinha, em fila) e metade da cápsula despencava na hora
  (cascata). Agora: no teto, a cápsula espalha todas as gotas por até `ACID_SPLAT` células e todas
  grudam; seguram `ACID_HOLD` tiques e então o pingo é sorteado por célula (`ACID_DRIP`), de modo
  que o que se juntou ali cai junto, em bolo, com velocidades um pouco diferentes (a gota se
  alonga). Gota de ácido caindo solta poeira roxa que brilha e apaga (cauda de cometa,
  `ACID_TAIL*`). Volume desenhado embaixo do grudado foi testado e rejeitado ("parece cristal";
  fica a ideia para minerais); no lugar, o ácido grudado tinge a rocha em volta como tinta roxa
  (`MANCHA_*`, só desenho, canal A da camada extra nos sólidos), que seca devagar depois do pingo.
- **Reações em cadeia e fogo** (06/12, aprovado: "maravilhoso"). Cadeia: bolsão de gás sob
  pressão que detona estoura os vizinhos (atraso pela distância, `CADEIA_*`); explosão fria (ar
  comprimido, bolsão inerte) só racha e descomprime, só a quente (gás que detonou) acende. Gás
  inflamável x inerte: o CO₂ da efervescência e o ar preso da desagregação são `SOL.INERTE`; o gás
  pintado é metano. O gás solto no ar (air.js) carrega a parte que queima (`f`). Fogo (`fogo.js`,
  inspirado no Sandspiel, MIT): chama = calor numa célula de ar, que esfria, sobe, é levada pelo
  vento da célula de ar e empurra o ar para cima (empuxo, até `FOGO_VENTO_MAX`); o confinamento de
  vorticidade do ar faz os redemoinhos. A chama acende gás e palha vizinhos (gás e palha se acendem
  um ao outro), água encostada apaga, palha úmida não pega. Palha seca vira brasa que queima por
  `FOGO_PALHA` tiques soltando chamas e vira ar no fim. A primeira versão (faíscas caindo, célula
  sumindo) foi rejeitada: "parece desintegrar". Desenho: palha branco→amarelo→laranja→vermelho pelo
  calor, branco só no miolo mais quente (poucos pixels, como no ácido); gás como bico de Bunsen,
  branco-azulado no mais quente, azul, apagando em amarelo-laranja, com brilho baixo (senão o azul
  estoura em branco na luz); brasa = carvão negro com borda ardendo branco/amarelo/vermelho pelo
  combustível que resta. Ferramentas da cena de teste: Palha (orgânica seca, cor de palha própria,
  porque a paleta da cena para a orgânica é húmus escuro) e Fogo. A faísca química não mudou.
- **Pressão do gás, explosão do gás e impacto em líquidos** (06/12, aprovado: "tá tudo perfeito").
  Ácido no teto cai em 2–3 s no máximo (`ACID_HOLD_MAX`). Pressão (`pressao.js`): o gás produzido
  sem saída (ou bombeado com o pincel onde já há gás) acumula pressão na camada `sol`; ela se
  iguala no bolsão e, passando da resistência da coluna de cima, empurra grãos soltos (o bolsão
  cresce e a pressão se divide) ou racha material coeso e lança os pedaços; isso convive com a
  explosão fria ("manter junto"). Compartimento fechado com ar conta como fechado: com mais gás que
  ar a pressão fica (`filled`), com mais ar o gás se expande em jato. O gás solto no ar não se
  dissipa mais (a massa se conserva); quando o ar satura (`AIR_SATURA`), o gás pintado fica como
  célula e passa a gerar pressão — antes "sumia" e não explodia, e eu tinha dito, errado, que era
  só visual. Gás inflamável: qualquer bolsão detona na primeira chama, com força e alcance
  proporcionais à quantidade de gás (`GAS_ESTOURO_*`), quebrando e lançando o terreno (`shatter`),
  empurrando o ar e soltando chamas com inércia para fora (`FOGO_INERCIA`, `GAS_FOGO_*`); nuvem de
  gás no ar que queima também sopra e quebra (`GAS_AR_*`). Explosão grande treme a tela sem clarão
  branco (entrada de clarão `tremor`). Líquidos: partícula rápida que cai na água ou mucilagem
  abre uma cratera que se fecha devagar (elástica), com respingo alto (`LIQ_*`); cápsula e explosão
  também deformam o líquido. A sedimentação de grãos na água ficou a original (a mudança foi
  testada e ele preferiu a antiga). Desenhar o gás solto no ar mais visível: ele disse que não
  precisa.

## 2026-12-06 — M5 aprovado; M6 espera um slice vertical; começa o gerador de fase

- **M5 aprovado pelo Marco** (confirmado de novo ao abrir esta etapa).
- **M6 (medição de desempenho e celular) adiado até existir ao menos um slice vertical de uma
  fase.** Substitui a condição anterior ("depois de acertar o M3 e o M4", que já foi cumprida): a
  medição só faz sentido com uma fase de verdade rodando.
- **Nova etapa: gerador de fase**, branch `gerador-fase` a partir da `cena-teste`. Escopo em
  `docs/gerador-fase.md` (cópia do handoff do chat). Cena: `?cena=fase&semente=N`. Decisões dele,
  tomadas na conversa de planejamento:
  - **Forma da fase:** mais larga que alta (sugestão inicial: 3 telas × 4, a tela sendo a região
    ativa); cada horizonte é uma faixa larga para explorar, com poucas passagens para baixo
    (bioporos, canais de raiz). Faixas: superfície com palhada; horizonte A (matéria orgânica,
    galerias largas); pé-de-grade (quase nada aberto, só bioporos atravessando); horizonte B
    vermelho (poros finos, canais de raiz, concreções); fundo (bolsões de Al³⁺, quase só mineral).
    Tudo da semente, inteiro e determinístico.
  - **A rede de poros é feita pela vida do solo:** minhoca anécica (galerias verticais permanentes
    até a superfície, revestidas de coprólito, por onde entra luz); minhoca endógica antiga
    (galerias horizontais sinuosas, em parte entupidas de coprólito); raízes mortas (canais que
    ramificam e afinam para baixo, traçados com o código de crescimento da raiz); câmaras de
    empacotamento; fendas só em bolsões de argila expansiva. Densidade de cada tipo por faixa.
  - **O sólido tem caráter:** texturas de bloco por tipo de terra, sorteadas por faixa e bolsão;
    agregados, grãos e pedras como peças pintadas; a cor viaja com a célula; as superfícies
    recebem material de verdade, por regra.
  - **"Recife do solo":** uma pele viva e organizada sobre as superfícies, com cor por colônia,
    forma por espécie, mancha mínima, contorno escuro e no máximo cerca de cinco famílias por
    tela; zonas por raiz, umidade e profundidade; cada crescimento é material destrutível.
  - **Regra de cor pendente de confirmação do Marco:** "brilho é informação" no lugar de
    "saturação é informação" (colônias de cor forte, mas foscas; só os sinais da química emitem).
    Até ele confirmar: paleta forte e fosca, intensidade em `params.js`.
  - **Espaço vivo:** minhocas anécica e endógica vivas, raiz viva que ocupa o poro e, morta, vira
    canal; fechamento por desabamento, argila que incha, raiz e coprólito.
  - **Cenas especiais pintadas** encaixadas pelo gerador e a ferramenta "pintura para mundo" com os
    modos textura de bloco, peça e cena especial.
  - **Validação automática:** caminho da superfície ao fundo com folga para o colêmbolo (12 células
    por ora), abrigos alcançáveis e espaçados, a raiz com por onde descer, nada desaba sozinho; a
    semente que falha é corrigida (passagem mínima) ou sorteada de novo, com registro.
  - **Etapas:** G1 (faixas, rede de poros, textura de bloco, validação, sobreposição de depuração;
    parar com capturas de 3 sementes), G2 (peças pintadas e ferramenta), G3 (recife), G4 (espaço
    vivo). Testes novos: mesma semente, mesma fase; validação em 20 sementes seguidas; repouso.

## 2026-12-06 — G1: faixas, rede de poros, textura de bloco, validação e sobreposição

Implementação do G1 (`src/sim/fase.js`, `src/sim/validacao.js`, `src/sim/blocos.js`; cena
`?cena=fase&semente=N`). Parâmetros todos em `FASE`, em `params.js`. Escolhas e divergências do
handoff, para o Marco conferir:

- **A fase inteira fica na janela quente** (6 páginas de 256, 1920 × 1536), sem deslizar páginas
  nem usar o armazém frio. O handoff dizia "usar as páginas e o armazém frio"; não usei agora porque
  fluidos, fogo e reações guardam estado por índice de célula, e congelar/descongelar no meio de
  uma reação exigiria transportar esse estado. A memória (~220 MB no navegador) e o custo em
  repouso (~2 ms por tique) cabem. O armazém frio volta a ser pensado no M6, com o slice vertical.
- **A região ativa (640 × 384) segue a câmera** por uma ação nova, `FOCO`, que entra na fila de
  ações como as outras (determinística, reproduzível). É navegação de teste até existir o
  colêmbolo. O ar é relativo à região e é deslocado junto (`Air.shift`). Câmera livre na fase, com
  margem de 48 células para a tela nunca sair da região ativa.
- **Luz do céu nas vistas fundas:** na fase, a luz de cima entra só pelas colunas abertas até o
  céu (galerias anécicas), calculada na CPU para a janela vista. É só desenho; vale só na fase.
- **Rede de poros:** anécicas (3, uma até o fundo, revestidas de coprólito, câmara no fim);
  endógicas antigas sinuosas, com trechos entupidos de coprólito; raízes mortas traçadas com o
  código da raiz (`Root`) numa grade grossa (× 4), com poda de trechos deitados e uma ondulação de
  ruído para não ficarem retas — ramificam e afinam para baixo e só cruzam o pé-de-grade por
  bioporos; câmaras de empacotamento ligadas por corredores no A; fendas (Voronoi) só nos bolsões
  de argila expansiva do B.
- **Bolsões:** argila expansiva (com fendas), argila com gesso (só cor e textura por enquanto) e,
  no fundo, bolsões de Al³⁺ (textura mosqueada e marcação na rede; as raízes mortas não entram
  neles). A química do Al³⁺ e do gesso fica para quando houver o que reagir com eles.
- **Texturas de bloco provisórias:** ladrilhos procedurais por tipo de terra (grumos, pelotas,
  blocos; 240 × 240, sem costura), sorteados por faixa e bolsão, com material por pixel (grumo de
  húmus vira matéria orgânica, nódulo vira óxido, grão de quartzo vira quartzo). São provisórias
  até as peças pintadas do G2. Os filmes de água e demais "material de verdade nas superfícies"
  (seção 3) não entram no G1.
- **Abrigo (definição provisória):** retângulo livre de 36 × 22 células com chão firme em ao menos
  metade das colunas, abaixo da superfície e alcançável; ao menos 6 por fase, espaçados 220
  células, e nenhum ponto alcançável a mais de 480 células de um abrigo. Muda quando o colêmbolo
  tiver tamanho e alcance de verdade.
- **Validação:** 1) caminho do céu ao fundo com folga de 12 (BFS sobre somas de prefixo); 2)
  abrigos; 3) a raiz desce do A ao B atravessando o pé-de-grade; 4) nada solto (sólido sem
  âncora, água livre). Correções, nesta ordem de preferência: abrir passagem mínima, cavar um
  nicho-abrigo, abrir um bioporo no pé mais fino. Se não bastar, sorteia de novo (até 3 vezes,
  semente derivada). Tudo vai para o registro, que aparece no painel e nas capturas. Nas 20
  primeiras sementes: todas passam, com 0 a 3 correções (18 delas com no máximo 2), nenhuma
  sorteada de novo, de 9 a 14 abrigos cada.
- **Depuração:** caixa "Rede" (camada sobre a tela, por cor de origem, hachura = entupido), mapa da
  fase inteira com clique para levar a câmera, campo de semente, `?rede=1`, `?mapa=0`, `?cx=`/`?cy=`.
  Capturas em Node, sem navegador: `node ferramentas/mapa-fase.js 1 2 3 --saida <pasta>`.
- Correção de passagem: o calor do ácido em `snapshot.js` usava a largura da região ativa como
  passo da linha; na fase (mundo mais largo que a região) as linhas saíam trocadas.

## 2026-12-06 — Zoom ajustável nos testes; fundo da fase sem esticar

- **O que o Marco pediu, depois de testar o G1** ("como protótipo está excelente"): na fase, o zoom
  estava perto demais para as simulações; no tablet, a câmera da cena de teste ficou longe demais.
  Ele quer poder ajustar durante os testes, mesmo que depois a distância seja fixada.
- **Zoom na barra das cenas pintadas:** botões − e +, no começo da barra, com o tamanho da janela
  em células ao lado. A escala é inteira (pixels da tela por célula, até `ZOOM_MAX`). Cada aparelho
  guarda o próprio zoom, por cena (localStorage). `?px=N` abre com N; o antigo `?zoom=N` continua
  aproximando N vezes.
- **Na cena de teste** o zoom só aproxima, porque a cena é uma tela só.
- **Na fase** o zoom também afasta, até a fase caber na largura ou na altura, e **a região ativa
  cresce junto**:
  - nova ação `REGIAO`, reproduzível como o `FOCO`;
  - folga de `CAMERA_FOLGA` (48 células) entre a janela e a região;
  - a região nunca fica menor que a tela padrão (640 × 384);
  - o ar é refeito no tamanho novo, cada célula no mesmo lugar do solo;
  - as texturas da janela e as listas da simulação têm o tamanho da maior região (a fase inteira).
- **Custo da região maior** (medido em Node, semente 1, ms por tique em repouso / com chuva e um
  buraco): 640 × 384: 0,3 / 2,4; 960 × 576: 0,7 / 4,2; 1280 × 768: 1,2 / 6,2; 1920 × 1088: 2,4 /
  10. Cabe nos testes no PC. A distância fixa sai daqui e vai para a medição do M6.
- **Zoom automático da fase:** passou a mostrar uma tela (640 × 384), como a cena de teste. Antes,
  a folga da região empurrava a escala um passo para cima (4 pixels por célula numa tela de 1920
  pixels, contra 3 na cena de teste).
- **Fundo da fase:**
  - antes, a imagem era esticada sobre a fase inteira (1920 × 1536). As imagens já são pixel art,
    com uns 6 pixels por ponto, e cada ponto ficava com umas 10 células;
  - agora a imagem tem a largura de uma tela, como na cena de teste, e se repete em espelho;
  - se a repetição aparecer, as saídas são alternar as 5 imagens ou dar parallax ao fundo.

## 2026-12-06 — Distância padrão da câmera da fase no computador: 692 células

- **Decisão do Marco:** no computador, a fase abre com a janela de cerca de **692 células de
  largura** (`CAMERA_LARGURA`). No monitor dele (2768 pixels) isso dá 4 pixels por célula. Ele
  testou também 923 (3 pixels por célula) e escolheu 692.
- **Por que 692 e não 923:** com 692 a fase atual (1920 × 1536) continua com quase 3 telas de
  largura, como no plano (3 × 4 telas). A região ativa fica perto da de antes (uns 768 × 448). Com
  923, a fase teria de crescer para uns 2770 × 2080 células para manter as 3 × 4 telas.
- **Como vale em outras telas:** a distância é fixada em células, não em pixels. Cada tela usa a
  escala inteira que deixa a largura mais perto de 692 (1920 pixels: 640 células; 1600: 800).
- **No computador** a fase abre sempre nessa distância; os botões − e + valem até recarregar.
- **No tablet e no celular** (ponteiro de toque) a distância ainda não foi fixada: a fase abre com
  uma tela (640 × 384) e o aparelho guarda o zoom escolhido.
- **Botão "Tela cheia" na barra** (computador e tablet), no `telacheia.js` da sessão da tela cheia.
  O Marco tentou clicar na tela no computador e não funcionou: o primeiro toque só pede tela cheia
  em aparelho de toque, de propósito. Pelo menu do Chrome (⋮) entrou, mas o Esc não saiu: aquela é
  a tela cheia do navegador, que sai com F11. O botão entra e sai; a tela cheia pedida por ele sai
  também com Esc. No tablet, quem sai pelo botão não volta à tela cheia no toque seguinte.

## 2026-12-06 — G1 aprovado; correções do Marco: colêmbolo, tela, região ativa e tamanho da fase

- **G1 aprovado pelo Marco** (o gerador de fase do commit `fdde634`, com o zoom e a distância
  padrão que vieram depois).
- **O personagem é o colêmbolo**, não o Miguelito; o Miguelito pode voltar depois só como
  observador. No `briefing.md`, no `e1-prototipo.md` e no `arquitetura.md`, as partes que falam do
  Miguelito, da escala antiga (profundidades em cm) e da tela antiga ficaram marcadas como
  substituídas, apontando para `referencias/plano-de-jogo-v2.md` e para este arquivo. O texto
  antigo ficou, como histórico.
- **Descartada a regra "a tela mostra de 190 a 250 linhas de células"** (`arquitetura.md` §11),
  que era da época do Miguelito. Saiu do código (`view.rows`). Efeito nas cenas do E1 (cena de
  teste e as outras pintadas): a câmera abre na menor escala inteira em que a janela cabe na região
  ativa, e o zoom só aproxima. No notebook do Marco (2768 × 1720 pixels), a cena de teste passa de
  9 pixels por célula (cerca de 307 × 191 células) para 5 (cerca de 553 × 344).
- **Tela da fase: cerca de 692 células de largura em todo aparelho** (antes, só no computador; o
  tablet e o celular abriam com 640 × 384). Escala inteira de pixel: cada tela usa a escala que
  deixa a largura mais perto de 692. O zoom continua, dentro da faixa de `CAMERA_MIN` = 460 a
  `CAMERA_MAX` = 1040 células de largura (os limites são escolha minha, uns 2/3 e 1,5 vez a tela;
  o Marco pode mudar). O zoom não é mais guardado por aparelho: a fase abre sempre na distância
  padrão, e os botões − e + valem até recarregar.
- **A região ativa é sempre maior que a tela:** a janela mais `REGIAO_MARGEM` = 64 células de cada
  lado, arredondada aos pedaços de 32 e limitada à fase (antes: folga de 48 no total e nunca menor
  que 640 × 384). Com a tela padrão do notebook (692 × 430), a região fica com 832 × 576.
- **Custo da região** (Node, semente 1, fase do G1b; ms por tique em repouso / com chuva forte,
  40 buracos atravessando a região e 20 jatos de água — carga mais pesada que a da medição do
  zoom, por isso os números não se comparam com aqueles):

  | Região | Caso | Repouso | Com chuva e escavação |
  |---|---|---|---|
  | 640 × 384 | a de antes | 0,44 | 9,2 |
  | 832 × 576 | tela padrão + margem | 1,14 | 10,2 (até ~98 tiques/s) |
  | 1184 × 800 | zoom mais longe (1040 × 650) + margem | 2,42 | 24,1 (até ~41 tiques/s) |

  A 30 tiques por segundo o orçamento é de 33 ms por tique. Na tela padrão sobra folga; no zoom
  mais longe, com chuva e escavação, vão uns 3/4 do orçamento no PC, o que é risco em aparelho
  fraco. A medição nos aparelhos fica para o M6.
- **Fase do slice vertical: 3 telas de largura × 3 de altura** = 2080 × 1312 células (antes,
  1920 × 1536, 3 × 4 da tela antiga). A altura da tela foi tomada como `TELA_ALTURA` = 432, a
  proporção 16:10 do notebook (lá a janela tem 430 linhas); 3 × 692 e 3 × 432 arredondados aos
  pedaços de 32. As faixas foram reescaladas para a altura nova: topo do pé-de-grade em 410 (era
  480) e topo do fundo em 1056 (era 1236); superfície, espessura do pé-de-grade e ondulações
  ficaram iguais.

## 2026-12-06 — G1b: a fase é mistura de materiais, não textura

Correção do Marco à seção 3 do `gerador-fase.md`, no adendo copiado para
`docs/gerador-fase-materiais.md`: o material de cada célula sai de uma **receita de mistura** por
faixa e por bolsão; a cor vem da textura do material da célula. Implementação (`fase.js`,
`texturas.js`, que substitui o `blocos.js`; parâmetros em `FASE`, em `params.js`):

- **Zonas e matrizes:** superfície (agregado com manchas de matéria orgânica, nas primeiras 26 a
  56 linhas do horizonte A), horizonte A (agregado), pé-de-grade (compactado), horizonte B (argila
  vermelha) e fundo (argila densa; os bolsões de Al³⁺ são argila com textura própria).
- **Padrões por cima da matriz** (`FASE.RECEITA`: peças por 100 mil células, tamanho mínimo e
  variação): bolsão e lente (manchas: areia solta, matéria orgânica, argila úmida), veio (gesso no B,
  ramificado; raiz morta fina no A, inclusive saindo dos canais de raiz morta), inclusão (quartzo,
  coprólito, concreção de ferro) e fragmento (palha deitada perto do topo). Na semente 1: 5 bolsões
  de areia na superfície, 24 fragmentos de palha, 15 bolsões de matéria orgânica, 19 de areia no A,
  72 fios de raiz morta, 228 grãos de quartzo no A, 114 coprólitos, 23 lentes de argila úmida,
  45 veios de gesso, 340 concreções no B, 203 grãos de quartzo e 71 concreções no fundo.
- **Película** (água e mucilagem junto à raiz viva) **não entra na geração**: a fase não tem raiz
  viva; fica para quando tiver.
- **Texturas:** cada material tem a sua (agregado, húmus, areia, coprólito, compactado, argila,
  argila úmida, expansiva, densa, alumínio), e as peças (quartzo, concreção, pelota, palha, fibra
  de raiz, casca, gesso) têm desenho próprio. A cor viaja com a célula.
- **Umidade inicial:** a camada de superfície nasce seca (abaixo do limite em que o torrão estoura
  com água rápida); a areia dos bolsões, solta e seca; a lente de argila úmida, logo abaixo do
  limite da lama (encharcando, vira lama).
- **Material novo, `GESSO` (16):** cristal dos veios do B. Solto e com uma face livre, 85% das
  células se partem em estilhaços (partículas que voam para o lado livre); o estilhaço que pousa é
  cascalho (cai e escorrega). As células que não quebram ficam como peça rígida.
- **Peça rígida:** quartzo, concreção (óxido) e gesso inteiro, quando soltos, caem inteiros, com a
  mesma forma, enquanto nenhuma célula da peça tiver apoio (até `PECA_MAX` = 96 células; acima
  disso é rocha). Vale em todas as cenas pintadas, não só na fase.
- **Coprólito:** firme; a água que chega rápido o desmancha em grãos (reação nova
  `esfarelamento`, a areia fica com a cor dele). No revestimento das galerias da fase e dos bioporos
  das cenas de teste, a chuva forte pode desmanchar um pouco.
- **Dureza ao cavar** (`CAVA`, chance de tirar a célula a cada passada do pincel): compactado 1 em
  8, quartzo 1 em 10, concreção 1 em 12, coprólito 1 em 2; o resto sai de uma vez. Vale em todas
  as cenas, inclusive no sandbox do E1.
- **Comportamentos pedidos e onde estão:** areia solta cai e escorrega; agregado segura com apoio e
  se desmancha com água rápida; argila vira lama quando encharca; palha é leve e se parte; mucilagem
  é fluido viscoso; concreção é dura; compactado é muito duro de cavar (os que não vieram acima já
  existiam no motor). Testes novos em `tests/materiais.test.js`.
- **Saiu:** os bolsões de "argila com gesso" do G1 (só cor); o gesso agora é material, nos veios.

## 2026-12-06 — G3: recife do solo

Seção 4 do `gerador-fase.md`. Gerador e crescimento em `src/sim/recife.js`; parâmetros em
`RECIFE` (`params.js`); o gerador de fase chama o recife depois da validação (passo 5 de `fase.js`).

- **Material novo, `VIDA` (17):** o crescimento vivo de superfície. A espécie vai em `solk` e a
  colônia em `sol` (as camadas que já viajam com a célula). Não guarda água, não conduz, não tem o
  brilho de umidade e não emite luz. Os minerais do recife são materiais que já existiam: agulhas
  de `GESSO`, concreções de `OXIDO` e montinhos de `COPROLITO` (com a água inicial dele); por isso
  as agulhas se partem em estilhaços, a concreção é dura e o montinho desmancha com água rápida.
- **Forma por espécie** (um gerador pequeno para cada uma, célula a célula): musgo em almofada com
  cápsulas (no chão; na parede, crosta fina); plântula em haste com dois cotilédones; líquen
  vermelho, Serratia, Fusarium e actinomiceto em crosta (espalha pela superfície a partir da semente,
  com borda lobada, e engrossa em domo); micélio em tufo ramificado; mixomiceto em rede (película e
  arcos); levedura em cacho de bolas; agulhas de gesso em leque de prismas retos de duas faces (não
  se confundem com o micélio, que é fio torto de uma célula); concreções de ferro e manganês em
  bolinhas com reflexo; coprólito em montinho de pelotas no chão das galerias.
- **Cor por colônia:** cada espécie tem uma família de 4 tons (contorno, escuro, médio, claro), em
  duas variantes que a colônia sorteia. O tom de cada célula sai da vizinhança na própria colônia:
  contorno de 1 célula mais escuro onde há corpo atrás, luz em cima à esquerda, sombra embaixo à
  direita, fio de uma célula claro, e um padrão no miolo por espécie. A conta é da simulação
  (`tomVida`) e é refeita quando a colônia cresce ou perde célula; o render só lê a cor.
- **Regra de cor pendente do Marco ("brilho é informação"):** implementada como pedido: cor forte
  e fosca, nada do recife emite luz (o pó do actinomiceto é poeira sem brilho). A intensidade é
  `RECIFE.COR_FORTE` (256 = cor cheia; menos que isso puxa para o cinza da mesma luminância).
- **Mancha mínima e nada solto:** a colônia com menos de `MANCHA_MIN` = 12 células é desfeita, e
  de cada colônia fica só o maior pedaço ligado (o que o desenho deixou solto volta a ser ar).
- **No máximo 5 famílias de cor por tela** (`FAMILIAS`), conferido em qualquer posição da câmera
  (janela `CAMERA_LARGURA` × `TELA_ALTURA`): a colônia que traria a sexta família à tela não entra.
  Musgo e plântula são uma família; concreções e coprólito, da cor da própria terra, não contam.
- **Microambientes e dominante:** a semente cai numa superfície (teto, parede ou chão) e o lugar
  decide o elenco: superfície com luz (solo ou palhada: musgo ou líquen, plântula com o musgo,
  mixomiceto de segunda na palhada); matéria orgânica (apoio orgânico, palha no escuro ou chão
  perto de matéria orgânica: mixomiceto); canal de raiz morta e teto ou parede perto de matéria
  orgânica (micélio); parede úmida (Serratia ou levedura); parede seca, inclusive tudo que não é
  chão na camada de superfície (actinomiceto); chão de galeria (montinho de coprólito);
  horizonte B (concreções ou agulhas; agulhas perto do gesso); pé-de-grade (actinomiceto); fundo
  (manganês ou ferro, agulhas raras). Em cada microambiente a dominante sai em 75% das sementes.
- **Elenco por fase, não por bairro (decisão minha, para o Marco conferir):** a tela tem a largura
  de um bairro (692 e 700 colunas), então quase toda tela veria dois bairros, e dois elencos
  diferentes não cabem em 5 famílias (as tentativas deixavam o mixomiceto, a plântula ou o próprio
  micélio de fora). Por isso a luz (musgo ou líquen) e as paredes úmidas (Serratia ou levedura) são
  sorteadas uma vez por fase: a variedade dessas fica de uma semente para outra. Os minerais do B e
  do fundo mudam de bairro em bairro. **Um bairro por fase é o do Fusarium:** lá ele é a dominante
  das paredes úmidas, no lugar da Serratia ou da levedura (onde o Fusarium cresce é escolha minha;
  a tabela só diz "paredes com Fusarium"). As colônias ocupam do meio de cada bairro para as
  bordas, e cada espécie do elenco garante ao menos uma colônia por bairro antes das outras.
- **Zonas:** sementes por 1000 células de superfície (`SEMENTES`): luz 85, camada de superfície
  40, horizonte A 26, pé-de-grade 2, B 12, fundo 5. Nas sementes 1 a 3, a superfície coberta fica
  em 55–65% sob o céu, 28–36% na camada de superfície, 21–22% no A, 0–3% no pé-de-grade, 6–7% no
  B e 2–4% no fundo: a vida rareia com a profundidade e o mineral toma conta.
- **O recife não fecha a passagem:** o quadrado de folga do caminho validado (com 4 células de
  margem) e os abrigos ficam fora do alcance das sementes.
- **Durante a partida** (classe `Recife`, chamada em `step.js`): só o micélio, o Fusarium e o
  mixomiceto mudam, e só na região ativa. A cada `PERIODO` = 15 tiques, cada colônia dá um passo
  com chance de 60%: a ponta do micélio avança e às vezes ramifica (até 240 células por colônia);
  o Fusarium avança pela superfície (até 360); o mixomiceto rasteja (ganha a célula da frente e
  perde a de trás, sem crescer) e às vezes abre um arco novo. Inteiro e por hash: reproduzível.
- **Como material:** perturbada (cavar, explosão, água, peça que cai), a colônia que ainda encosta
  em sólido fica parada de novo e refaz a cor; sem nada em que se prender vira detrito (matéria
  orgânica escurecida) e cai. Célula arrancada que voa também vira matéria orgânica. O
  actinomiceto tocado solta pó (poeira fosca na cor da colônia, que só some) e 45% das células
  tocadas se desfazem.
- **Correção no validador (G1):** o caminho com folga era guardado com x e y trocados (o
  `reverse()` de um vetor de pares). Só o mapa de depuração usava, e o tracejado saía no lugar
  errado; agora são pares (x, y), da superfície ao fundo, e o recife usa para não fechar a passagem.
- **O que a tabela pede e ainda não existe (não inventei):** zona junto à raiz viva (o mosaico
  mais denso) e pelos radiculares (a fase não tem raiz viva); Trichoderma e os esporos verdes; o
  colêmbolo que pasta (micélio e colônias como comida); o Fusarium que infecta (só a crosta que
  avança); secar no veranico (não há estação); o recife não queima (o fogo só pega em palha e
  matéria orgânica seca); o brilho dos estilhaços de gesso é o que o gesso já tem.
- **Custo:** o recife soma uns 150 a 250 ms à geração da fase (500 a 700 ms no total, no PC); na
  partida, só as colônias que crescem, na região ativa, a cada 15 tiques.
- **Ferramenta:** `ferramentas/mapa-fase.js --recife` grava um close de cada espécie (a maior
  colônia da semente). Testes novos em `tests/recife.test.js`; os testes de repouso da fase
  ignoram o crescimento do recife.

## 2026-12-06 — G3b: escala legível, cores e variações do recife

Depois do teste do G3, o Marco aprovou o motor de crescimento e pediu esta revisão.

- **Escala: proporcional e legível, não real.** Substitui a regra de ~30 µm por célula do plano v2
  (e o que ela implicava: nematoide de ~12 px, hifa e bactéria de 1 px). Fica a ordem de tamanho
  (minhoca > raiz > colêmbolo > nematoide > colônia), com piso de tamanho legível para tudo o que o
  jogador precisa ver. Nada de "linhazinha e pontinho": hifa como fio de 1 célula, não; fungo tem
  estrutura (tufo, conidióforo, esporodóquio). O `briefing.md` e o `cena-teste.md` ainda citam os
  30 µm; vale esta entrada.
- **Exceção única: a bactéria individual** é a forma de bacilo do teste E1c ou 1 pixel (o pó que o
  colêmbolo carrega e inocula). As colônias do recife continuam colônias.
- **Nematoide = o sprite animado da A2** (já aprovado); não é pendência.
- **Plântula fora do recife**: o feijoeiro é gigante perto do resto e a raiz é personagem principal.
  O lugar dela na tabela (espécie 2) passou ao Trichoderma.
- **Branco só para o micélio.** Actinomiceto cinza-azulado com textura de pó (pontilhado claro e
  escuro no miolo); gesso cor de mel (os veios do G1b e as agulhas do recife); fio de raiz morta do
  G1b marrom; levedura de uma cor só (as duas variantes rosadas). Teste: nenhuma célula viva fora
  do micélio tem os três canais ≥ 200; todo gesso tem R − B ≥ 60.
- **Variações de forma dentro da espécie** (a mesma cor, formas diferentes, como recife de coral;
  cada colônia guarda a `forma` no resumo):
  - musgo no chão: almofada, tapete baixo, tufo de hastes em estrela (um terço de cada); na parede,
    crosta;
  - líquen vermelho: crosta, taças no chão (a "florzinha": pé de 2 células e taça aberta) e roseta
    (crosta fina com lobos);
  - mixomiceto: a rede, que rasteja, ou (35%) esporângios em pirulito, parados;
  - Fusarium: o tapete roxo com esporodóquios laranja (parte da colônia, espécie 14, mesma família
    no limite por tela);
  - **Trichoderma** (novo): almofada de micélio verde com conidióforos de cabeça redonda; tocado,
    solta esporos verdes e se desfaz em parte, como o actinomiceto. Um bairro por fase é o dele
    (outro que não o do Fusarium): lá ele toma o lugar do micélio branco nos tetos perto de matéria
    orgânica, nos canais de raiz e como segunda da matéria orgânica, sem gastar família.
- **Pés com cabeça têm 2 células de largura** (conidióforos, esporângios, taças) e cabeça de raio 2;
  colônia de hastes que não teve espaço para nenhuma cabeça (canal estreito) não fica: sobraria só a
  película, um fio. O contorno do Trichoderma é mais claro que o dos outros: o pé é todo contorno e,
  escuro, sumia contra o ar.
- **Montinho de coprólito irregular**: pelotas ovais de tamanhos diferentes, largadas perto do meio,
  cada uma parando no que encontra embaixo (chão ou outra pelota). Sem fileiras.
- Conferido no jogo, com a luz: o gesso cor de mel aparece no horizonte B; Trichoderma, levedura e
  actinomiceto se distinguem; o subsolo segue escuro (a luz é do render, não do recife).
- Pendente para o G4: escala das galerias (minhoca adulta ou enquitreídeos/minhocas jovens).
  Arte nova no Retro Diffusion, se precisar, em outra conversa.

## 2026-12-06 — G3c: o recife vira jardim misturado

O Marco achou o G3b "péssimo": repetitivo, sem variação, o amorfo rosa sem textura nem estrutura.
Pediu uma florestinha, um jardinzinho denso. A falta era de imaginação e de estrutura, não de
densidade. Depois acrescentou que a densidade também varia: há regiões de jardim e regiões mais
desérticas.

- **Estratos na escala do colêmbolo (~30 px)**: árvores de 25 a 45 células (sinêmio, Stemonitis,
  Cladonia), no máximo ARVORES_TELA (3) por tela; arbustos de 10 a 20 (Aspergillus, pirâmide de
  Trichoderma, musgo alto, actinomiceto, sinêmio e Stemonitis jovens); flores de 5 a 10 (taças de
  líquen, esporângios, Pilobolus, levedura, tufos); os rasteiros são o chão. Tudo é proporcional e
  legível, sem fio de 1 célula.
- **Cada tipo sorteia uma arquitetura** (3 ou 4 por tipo, com curva, inclinação e tamanho
  próprios); a forma fica no resumo da colônia:
  - sinêmio: clava alongada, vassoura, bifurcado, em J;
  - Stemonitis: feixe, leque, acenando;
  - Cladonia: ramificada, com taças, coral;
  - Aspergillus: dente-de-leão, colunar, buquê;
  - Trichoderma: pirâmide, verticilos, ramado;
  - musgo alto: touceira, leque, arqueado;
  - actinomiceto: espinhos, couve-flor, espirais;
  - levedura: cadeia, cacho de células, roseta de células;
  - taças de líquen: taças, trombetas, escadinha;
  - esporângios: bolinhas, peras, cilindros, acenando.
- **O canteiro é o vão todo**, não uma colônia por ponto:
  - No chão e no teto, o vão é o chão contínuo ao redor do ponto (degraus de até 2 células; pula o
    pé da árvore). O rasteiro é o chão dele, e no jardim largo vão dois rasteiros, metade cada.
  - Por cima, uma fileira de arbustos e flores de copas cruzadas (SOBRE). As flores preenchem os
    vãos que sobram.
  - Na parede, prateleiras do rasteiro a cada PRATELEIRA_PASSO linhas, com fileira em cima e
    pendentes embaixo. Outro rasteiro cobre a parede entre elas. Na parede alta, uma árvore em J.
- **Densidade em manchas**: um ruído de baixa frequência (DENSO_*), com contraste e o viés do
  microambiente, dá de 0 (deserto) a 255 (jardim cheio). O solo tem pontos quentes, como a rizosfera
  e a detritosfera.
  - No deserto (abaixo de DENSO_DESERTO), o canteiro é só a crosta e, às vezes, uma flor solitária.
  - No jardim (a partir de DENSO_JARDIM), há dois rasteiros, fileira e preenchimento.
  - Árvore só na mancha de jardim (DENSO_ARVORE).
  - O candidato a canteiro fica com chance densidade/256.
  - Nas sementes 1 a 4, o canteiro de jardim tem em média de 3,2 a 4,5 colônias, e o de deserto, 1.
- **Mistura e variedade**:
  - O tipo que já está no canteiro pesa REPETE vezes menos.
  - O que já é comum perto pesa PERTO/(PERTO + n); o comum na fase, EQUILIBRIO/(EQUILIBRIO + n).
  - **Paleta da mancha**: cada família de cor tem o seu ruído de abundância (manchas de
    ~COMUNIDADE_PASSO). Num lugar, as COMUNIDADE_K (5) mais abundantes formam a paleta: pesam
    COMUNIDADE vezes mais e **só elas abrem família nova numa tela**. Se nada da paleta serve, vale
    qualquer família que caiba.
  - Motivo da paleta: com 15 famílias e 7 por tela, quem chegava primeiro (o líquen e o musgo da
    luz, as árvores da primeira passada) tomava as 7 vagas em quase toda janela. O Fusarium era
    barrado em 100% das vezes e o Aspergillus em ~90%.
  - Agora cada família tem os seus trechos, e o elenco muda de tela em tela e de semente em semente.
- **Cores**: continuam no máximo 7 famílias por tela.
  - Os esporângios passaram à família da rede: são mixomicetos amarelos (Trichia, Hemitrichia).
    O rosa ficou só para a levedura.
  - A levedura virou células, cada uma com a sua parede mais escura (LEVEDURA_PAREDE): é a resposta
    ao "amorfo rosa" sem estrutura.
  - O Fusarium entrou também na palha (é colonizador de resíduo), com mais peso na matéria orgânica.
- **Planta é material**:
  - Ao fechar a colônia, fica só o maior pedaço ligado que se apoia no substrato ou num rasteiro.
    Nada nasce solto.
  - Na partida, a árvore cujo pé é cortado cai como detrito. Teste: copia a primeira árvore de
    chão, corta duas linhas acima do pé e confere que nada vivo fica acima do corte.
- **Ficam livres** o caminho com a folga dele e os abrigos.
- **Observação (não corrigida)**: numa cena de teste cujo lado não é múltiplo de P.CHUNK (32), as
  células da faixa que sobra não recebem passo (o mundo e a física andam por blocos inteiros). O
  teste usa cena múltipla de 32. Vale conferir se isso pode acontecer na fase.
- **Limites conhecidos**:
  - O limite de 7 famílias por tela é o maior freio à variedade dentro de uma tela; subir para 8
    ou 9 é decisão do Marco.
  - As câmaras grandes do caminho ficam nuas, porque a folga do caminho é vetada.
  - Os canais finos de raiz recebem pouco: não cabe planta.
- Sem arte do Retro Diffusion: tudo procedural.

## 2026-12-06 — G3 aprovado (recife do solo, G3 a G3c)

O Marco testou o G3c (sementes 3 e 7) e aprovou o recife: "tá muito bom, tá excelente", "vamos
manter assim por enquanto"; amou a semente 7. A pedido dele, a `main` foi avançada até o G3c
(`842b85d`) e o GitHub Pages passou a mostrar o recife.

Ressalvas dele, para quando voltarmos ao recife (sem mexer agora):
- os esporângios amarelos pendurados sob as prateleiras roxas estão geométricos demais (fileira
  regular, cabeças iguais); o que agrada é o orgânico, irregular, que se cruza;
- não gostou do sinêmio de coroa azul nascendo em cima da prateleira verde de Trichoderma (planta
  grande em cima de outra colônia de outra cor);
- gostou do "flamboyant": a Cladonia curva (forma "ramificada em J", que sai da borda e sobe), que
  hoje é rara (sementes 6, 7 e 9). Candidata a ficar mais frequente e mais alta.

Próxima etapa: G4, o espaço vivo (`docs/gerador-fase-g4.md`, cópia de
`deep-roots-arte\handoff-g4.md`).

## 2026-12-06 — G4: o espaço vivo (minhocas, raiz que morre, nematoides, argila)

Pedido do Marco: implementar o `docs/gerador-fase-g4.md` e parar para ele testar. Escolhas dele
antes de começar: **minhoca em escala real** (o corpo do lote 18b com ~2300 células de comprimento,
maior que a fase de 2080 × 1312: a endógica atravessa como um trem e a cauda da anécica fica abaixo
do fundo) e **nematoide de 56 × 7** (como aprovado na trilha A2; depois de ver no jogo, ele pediu
metade disso, ver abaixo).

No primeiro teste do Marco: **a minhoca ficou aprovada ("perfeita")**; **a pintura da raiz viva foi
rejeitada ("fake, horrível")**, decisão de como refazer pendente (o texto dele sobre a raiz se perdeu
e ele vai mandar de novo); o nematoide se debatia de um lado para o outro e andava no seco. Refeito
(abaixo), **o nematoide ficou aprovado ("perfeito")**.

Minhocas (`src/sim/minhoca.js`, parâmetros em `MINHOCA`):
- O corpo é material novo, `M.CORPO` (sólido para a física, 1 célula = 1 pixel), pintado com a tira
  reta do lote 18b (`ferramentas/minhoca-tira.py` gera `src/sim/minhoca-tira.js`) deformada pela
  linha do corpo, com o contorno refeito. Peristaltismo como no teste aprovado; a velocidade sai da
  onda (≈ 0,9 célula por tique). Redesenho parcial perto da região ativa e inteiro a cada 8 passos.
- Endógica: come o solo à frente da cabeça (túnel de raio 36; o intestino guarda células, água e
  cor), empurra o que está solto (o úmido gruda e vai junto), solta torrões e poeira e treme a tela
  perto da câmera. O coprólito, em bolotas com a cor da terra comida, volta **só nas células que
  ela comeu**, 90 células atrás da cauda: em escala real a passagem fica aberta enquanto o corpo
  está nela e fecha depois. Segue matéria orgânica e umidade, evita seco, luz (a boca e as galerias
  anécicas) e pedra. Sai pela borda, espera 20 s e volta no sentido contrário; a primeira entrada é
  pelo lado oposto à galeria da anécica.
- Anécica: sobe, puxa palha, desce e espera no fundo da galeria; se a endógica a bloqueia, desiste
  de subir e desce. A palha puxada (até 300 células) vai no tufo da cabeça e é largada humificada na
  parede, lá embaixo; o que ela come da parede sai na boca. Não aprofunda a galeria: a galeria já
  atravessa o fundo da fase.
- **A galeria da anécica viva é alargada depois do recife** (raio 46, aberta pelo fundo;
  `galeriaDaMinhoca` em `fase.js`). Alargar no gerador mudava o recife de todas as sementes (semente
  3: de 591 para 417 colônias); depois do recife, a fase fica idêntica à aprovada fora dessa
  galeria. As colônias da parede dela andam junto com a parede (linha a linha, o quanto a parede
  andou); as que ficaram sem apoio saem: semente 7, 1062 células vivas de 44 943 (2%); semente 3,
  541 de 31 306.
- A água comida ou carregada fica no balanço como `ledger.engolida`.

Raiz que morre (`src/sim/raizviva.js`, `RAIZ_VIVA`):
- A raiz viva da safra atual (3 plantas, pivotante, laterais e sublaterais, cor creme) é plantada
  pelo gerador depois do recife e da galeria. Só ocupa matriz do solo e poros pequenos: galerias,
  câmaras, corredores, canais de raiz morta, o caminho com folga e os abrigos ficam livres (a raiz
  passa "por trás" das galerias). A ponta procura poro.
- Na partida, 4 laterais (as mais velhas, mais rasas, primeiro) morrem com as sublaterais delas: aos
  15 s, depois a cada 45 s. Começam pela planta mais longe de onde a endógica entra: se ela passa
  antes do canal abrir, come a raiz morta e o canal não se vê. A raiz morta escurece em 15 s, o micélio branco do recife anda por ela
  (fios, até 1/4 das células; a água delas entra no balanço como absorvida) e, 50 s depois da morte,
  vira canal: o miolo abre e a borda que encosta no solo vira película de matéria orgânica.

Nematoides (`src/sim/nematoide.js`, `NEMATOIDE`; desenho em `src/render/nematoide.js`):
- 20 (14 J2 e 6 machos). **Só nadam na água** (célula de água, ou ar encostado nela: a borda da
  água); a umidade da parede, que não se vê, não conta (pedido do Marco: "ele tem que se enrolar se
  não tiver água, e só nadar se tiver água"). Sem água enrolam aos poucos e esperam. Na água que
  corre são levados pela velocidade do fluido. Sem nada encostado, caem. Dentro de sólido (a minhoca
  passou, a argila inchou) saem para o poro mais perto.
- **Nado como na janela de teste do lote 20** (`previa-4-corrente.html`). A primeira versão usava
  uma folha de 8 quadros girada de 45 em 45°, com espelho: a cada parede o corpo saltava de rumo e a
  onda trocava de fase, e o Marco viu "se debatendo". Agora a cabeça anda em 1/256 de célula
  (≈ 4,7 células/s na água, metade na borda) num rumo contínuo de 1024 passos, que vira aos poucos
  (até 3,5°/tique seguindo o campo, deriva lenta vagando, 10°/tique diante da parede, sempre para o
  lado livre mais perto). O corpo segue o rastro da cabeça (ele passa pelos poros por onde ela
  passou), e a onda em S corre da cabeça para a cauda e só anda quando ele anda. Desenho: a textura
  reta (miolo) deformada pela corrente, pixel a pixel na camada de células, com o contorno de 1 px
  refeito; sem água, cada junta vai curvando até 30° e o corpo fecha num anel. Fixo, o estilete pisca
  na boca.
- **Metade do tamanho da arte** (pedido do Marco): 28 células de comprimento, cerca de 4 de
  espessura (cada texel é a média de um bloco 2 × 1,75 da textura de 56 × 7).
- J2: o exsudato sai das pontas vivas com poro encostado e se espalha pelos poros (campo de
  distância até 180 células); o J2 desce o campo, se fixa atrás do ápice e marca a célula da raiz
  como ferida (`raizes.feridas`, ainda sem efeito). Seis nascem a 50–150 células de uma ponta, três
  no ar seco da superfície (esperam a chuva), o resto em poros molhados. Machos vagam.

Argila expansiva (`src/sim/argila.js`, `ARGILA_EXP`): nas fendas dos bolsões do B. Enquanto chove,
a água entra pela fenda (fluxo preferencial: pula a matriz; conta como água adicionada) e molha a
parede; a argila molhada incha para dentro da fenda, da parede para o meio. Dez segundos depois da
chuva parar, encolhe na ordem inversa e a água evapora. A semente 3 fecha 78% das fendas com chuva
8 por 40 s e reabre tudo ao secar.

Painel da fase: bloco "G4: espaço vivo" com o estado de cada sistema e botões "ir" (endógica, boca
da anécica, raiz que vai morrer, nematoide fixo, bolsão de argila) e a conectividade no tempo (área
aberta do solo e se existe caminho do céu ao fundo, numa grade 4 × 4, uma amostra a cada 2 s). Só
mede.

Outros:
- A minhoca antiga de 8 px não entra na fase (a ferramenta não aparece; a lista fica vazia).
- O colêmbolo fica fora (etapa própria).
- Os testes de repouso do G1 e de crescimento do G3 rodam sem o G4 (as minhocas e a raiz mexem na
  fase inteira de propósito); o G4 tem os seus em `tests/g4.test.js`: conservação de matéria e de
  água, galeria anécica aberta, canal no tempo, nenhum nematoide em sólido nem andando no seco,
  argila que fecha e reabre, determinismo.
- Custo: as minhocas levam de 1,5 a 2,3 ms por tique (o resto do G4, menos de 0,1 ms).
- Zoom da fase aberto para **340 a 1440 células de largura** (pedido do Marco; antes, 460 a 1040).
  A escala de pixel continua inteira, então o valor exato depende da tela: numa tela de 2880 pixels
  de largura, vai de 1440 (2 pixels por célula) a 360 (8). Mais longe, a região ativa cresce junto e
  a simulação custa mais.
- Sem vídeo: o Marco prefere testar no navegador.
- Aterro da endógica: o Marco achou bom ("não ficou geométrico") e fica como está por enquanto. A
  alternativa (as pelotas do montinho aprovado, com vãos entre elas: rastro poroso, por onde a água e
  o nematoide passam, e o que sobra reboca a parede) fica para quando a mecânica do jogo mostrar qual
  serve melhor; ele acha que essa talvez seja melhor.

## 2026-12-06 — G4 aprovado

- O Marco **aprovou o G4** (espaço vivo; commits `7a2e776` e `1f0a82a`). A minhoca funciona como
  está; na etapa de clima (C1) ela **vira evento** (aviso, passagem e o que deixa depois; ver
  `cargas-e-reacoes.md`, seção 7.4).
- A pintura da raiz viva, rejeitada no primeiro teste, não foi tratada nesta aprovação: continua
  como registrado acima, à espera do texto do Marco.

## 2026-12-06 — Cargas e reações: o que o colêmbolo carrega e como o mundo responde

Decisões do Marco, com o texto completo em `docs/cargas-e-reacoes.md` (cópia de
`deep-roots-arte\cargas-e-reacoes.md`). É a base das etapas J1, C1, J2 e Q1. Licença de sempre:
causa e direção verdadeiras; tempo, escala, intensidade e brilho do jogo.

- **Substitui "o colêmbolo não atira bactérias"** (entrada do pivô para o plano v2, acima, e plano
  v2, seção 5): ele **dispara, com mira, o que carrega nos órgãos do corpo**. Salto com descarga,
  esfregar e fezes como mina continuam, agora como modos de usar a mesma carga (jato ou bolha
  mirados, esfregar, gota-mina, salto com descarga).
- **O princípio:** mundo de materiais que reagem entre si, como o Noita. O colêmbolo é o único bicho
  controlado; a munição é o que ele coleta no mundo (o recife e os bolsões viram o arsenal). O que o
  jogador faz: abrir caminho para a água chegar à raiz, selar, destruir, acender, apagar, inocular.
  **A água é o quebra-cabeça central.** Minhoca, nematoides, ácaros e raiz seguem autônomos; o
  Miguelito fica fora.
- **Três órgãos:** **colóforo** guarda líquidos (água, suspensões de bactérias; aspira em água
  livre, filme d'água ou colônia do recife; uma carga por vez, em doses); **plastrão** guarda gases
  (enche de ar sozinho fora da água; num bolsão troca pelo gás dele: metano, fosfina ou CO₂; um gás
  por vez); **fúrcula** não guarda nada: é a mola do salto (propulsão, mira, impacto). Esvaziar um
  órgão é uma ação. Misturar cargas no mesmo órgão, não por enquanto.
- **Cargas biológicas** (colóforo), todas como partículas de microcolônia do M3 que viram colônia
  ao assentar: solubilizadora de fosfato (ácido em volta: dissolve óxido e solta P e Fe, dissolve
  calcário; fere a minhoca, desbota o recife, o Fe alimenta o Fusarium); Pseudomonas fluorescente
  (pioverdina verde luminosa que captura o Fe e apaga ao capturar; combo depois da solubilizadora);
  Bacillus (surfactina espalha a água; EPS cola grãos; inibe fungos); Trichoderma (cresce sobre o
  Fusarium e o consome); desnitrificante (só no encharcado: consome nitrato, solta N₂O, acelerante
  do fogo; o frasco de N cai); rizóbio (da semente tratada; esfregado no pelo radicular vira nódulo;
  ácido forte por perto mata).
- **Gases** (plastrão): **ar comprimido** com o mesmo visual do tiro de ar comprimido do M3 (não
  queima); **metano** do bolsão anóxico (combustível); **fosfina** do mesmo bolsão (a faísca química,
  acende sozinha no ar; substitui a faísca do lançador); **CO₂** (apaga o fogo, pesado, escorre para
  baixo). Fogo = combustível (metano, palha, matéria orgânica seca) + faísca (fosfina) + acelerante
  (N₂O). **Fogo-fátuo** é o evento natural ao abrir um bolsão anóxico; **queimada** é evento de
  superfície do agricultor. O colêmbolo não aspira fogo.
- **Como o mundo responde** (seção 5 do documento): minhoca, recife, Fusarium (ganha funções:
  respingo dos conídios, infecção pela ferida do nematoide, favorecido por Fe solto e solo úmido e
  compactado), nematoides, colêmbolo (flutua, a corrente carrega, não se afoga, desidrata no seco e
  bebe pelo colóforo, ácido e explosão ferem, fogo mata, minhoca empurra e esmaga) e materiais
  (agregado sem EPS desmancha e sela; com EPS resiste).
- **Origem dos materiais:** natural (o gerador coloca), insumo (evento do agricultor: calcário,
  superfosfato, semente tratada, queimada, depois irrigação) e vida (os organismos produzem). O loop
  do P é o mais didático. Manejo (plantio direto ou convencional) vira parâmetro da fase.
- **Clima:** água entra só pela chuva por enquanto e sai por drenagem, evaporação e pela planta
  bebendo (ainda não existe no motor). Intensidades garoa, moderada, forte e temporal; a duração
  conta. A safra segue um roteiro de chuvas e veranicos com sorteio, com previsão na interface; o
  jogador não controla a chuva e **o botão de chuva vira depuração**.
- **A minhoca vira evento** (aviso com tremor e som grave, passagem que destrói, túnel e coprólitos
  depois; o gatilho é a umidade; só pesa no processamento enquanto passa).
- **Ordem das etapas:** J1 (colêmbolo jogável) → C1 (clima) → J2 (cargas biológicas e gases) → Q1
  (origem dos materiais, manejo, matriz de respostas, Fusarium) → planta e objetivo → ameaças →
  slice vertical; depois o M6 e o desempenho.
- **Pendências:** irrigação, misturar cargas, galha e fêmea do nematoide, ISR pelo grafo da raiz,
  som.

## 2026-12-06 — J1: o colêmbolo jogável (branch `colembolo-j1`)

Implementado como `docs/colembolo-j1.md` descreve, com a arte dos lotes 12 e 12b. Arquivos:
`src/sim/colembolo.js` (o agente), `src/render/colembolo.js` (desenho), `src/ui/colembolo.js`
(controles, câmera, painel), parâmetros em `COLEMBOLO` e `SUPERFICIE` (`params.js`), testes em
`tests/colembolo.test.js`. Arte copiada para `assets/sprites/colembolo/` (textura reta, fúrcula
dobrada e estendida, morto e os dois JSON) e `assets/sprites/interface/` (tubos pequenos do lote
15b). Na fase, o colêmbolo entra sozinho (a nota do G4 "o colêmbolo fica fora" acabou).

Corpo e animação (só desenho):
- A textura reta é deformada pela corrente de 7 elos do `colembolo-elos.json`, no máximo 8° por
  junta; o contorno de 1 px é refeito depois da deformação. Sem cerdas. A corrente acompanha o
  relevo do apoio (chão, parede ou a superfície da água); no ar ela fica reta e gira inteira.
- O eixo do corpo fica 8 células acima do apoio, para as pernas aparecerem. Encostado numa parede, o
  desenho recua o corpo ao longo do eixo para a cabeça (ou a cauda) não entrar no sólido.
- Pernas (3 pares, 3 + 3 células) e antenas (4 artículos, 2-3-3-4) em linhas de 1 px; as do lado de
  lá mais escuras e atrás do corpo. Passada em tripé presa ao odômetro da simulação (o pé apoiado
  não escorrega); o joelho sobe e vai para a frente nas pernas da frente e do meio e para trás na de
  trás. Antenas: andando, sondam à frente; paradas, tocam o sólido mais perto num cone de uns 40° em
  volta da direção de repouso delas (para cima e para a frente; o chão logo abaixo não conta, senão
  pareciam pernas).
- Fúrcula: dobrada sob o ventre; no salto estende de uma vez para baixo e para trás e volta ao eixo
  em 6 tiques, e então dobra. Debaixo d'água, a borda prateada do plastrão em volta do contorno.
  Morto: o sprite do lote 12, espelhado para o lado em que olhava.

Movimento (agente, como a minhoca e os nematoides):
- Casco de colisão: um disco de raio 4 em volta do centro (o corpo de 28 células é desenho). Nunca
  termina um tique dentro de sólido: o voo anda em passos de no máximo uma célula (varredura), e o
  que entra no casco (a minhoca, uma colônia do recife que cresce, um grão que cai) o empurra para a
  posição livre mais perto, de preferência reto para cima. Sem saída, morre soterrado.
- Superfícies (`SUPERFICIE`): **ásperas, sobe** — agregado, raiz, coprólito, recife (colônias),
  palha e matéria orgânica, argila seca, compactado e a concreção de óxido; **lisas ou soltas, não
  sobe** — areia, pedra, quartzo, calcário, superfosfato, gesso; **escorrega** — mucilagem, o corpo
  da minhoca e a argila molhada (acima de `MUD_WATER`). O handoff listava agregado, raiz, coprólito,
  recife e palha; os outros materiais foram classificados por mim, para o Marco conferir.
- Andando contra uma parede áspera, ele agarra e sobe sozinho (também com W/S). No topo, dobra a
  quina e passa a andar em cima; só pula (`MONTA`) se não houver onde pisar. Não anda no teto.
  Degraus de até 3 células, subindo ou descendo, são passo. Pisadas na areia solta jogam um grão
  para trás de vez em quando (1 em `PISADA`).
- Salto: velocidade máxima `SALTO_V` (7,5 células por tique), alcance de umas 225 células a 45°
  (cerca de 8 comprimentos de corpo). A força cresce com o tempo segurando, até 0,7 s (mínimo 45%, ver abaixo).
  O corpo gira no ar, no sentido do salto e com um acaso (`GIRO`). Pouso: no chão e em parede
  áspera gruda e para; em parede lisa escorrega por ela; em mucilagem, lama e minhoca quica; no
  teto bate e cai; na água, rápido quica, devagar boia.

Água:
- Boia na superfície; empurrado para baixo, a borda do plastrão aparece e ele sobe até boiar. Não
  se afoga. No filme d'água (casco molhado) anda na metade da velocidade.
- **A corrente** usa a velocidade do fluido do M2, mas no M2 só a água que cai ou desce na diagonal
  guarda velocidade; a que se espalha pela superfície anda sem velocidade guardada. Por isso,
  boiando ou com a enxurrada passando pelo casco, ele também desce o **declive da superfície da
  água** em volta (nível medido 8 células de cada lado; `DECLIVE`). Conferido numa rampa com água
  escorrendo: a enxurrada o leva rampa abaixo até a poça. Numa represa que esvazia, longe da saída,
  ele só desce com o nível (a superfície do M2 fica plana enquanto a água sai pela pressão).

Sobrevivência:
- Hidratação e integridade de 0 a 10000. A hidratação cai quando a umidade das paredes em volta
  (água do solo pela capacidade) está abaixo de `SECO`; no seco total, zera em uns 37 s; no chão de
  superfície da semente 3, em uns 2 min; no agregado úmido, não cai. Bebe sozinho pelo colóforo
  quando encosta em água sem soluto (uma célula a cada 3 tiques, conta como `absorvida`). Zerada, a
  integridade cai (uns 30 s até morrer).
- Integridade cai com ácido encostado, explosão forte (a energia que chega, com a mesma queda e o
  mesmo bloqueio da explosão; abaixo de `EXPLO_DANO_MIN` só arremessa) e minhoca (empurra e esmaga).
  Fogo no casco mata na hora. **A integridade não se recupera sozinha** (só renascendo): fica para o
  Marco decidir.
- Morto: o sprite fica 3 s e ele renasce no abrigo mais próximo (os abrigos da validação do
  gerador), com hidratação e integridade cheias, plastrão cheio e colóforo vazio (a água que levava
  cai onde morreu).

Órgãos (estrutura do J2, duas cargas de teste):
- Cada órgão tem carga (o que guarda) e conteúdo; o painel mostra as doses. Colóforo: até 3 doses de
  120 células d'água; "aspirar" puxa a água sem soluto que encosta no casco, 6 células por tique. A
  água dentro do colóforo entra no livro-caixa (`ledger.coloforo`), e o balanço continua fechando.
- **Jato do colóforo: divergência do handoff.** O handoff pede "o lançador de água do M3"; a cápsula
  do lançador cria a água (360 gotas pelo `adicionada`), e o J1 exige que o jato conserve a matéria.
  Então o jato lança **a própria água do colóforo como gotas do M3** (mesma física das partículas,
  impacto e respingo), uma dose em 6 tiques, a 10 células por tique: ela abre caminho na areia solta
  (174 células deslocadas em 3 jatos na bancada) e conserva a água.
- Plastrão: enche de ar sozinho fora da água (uma dose de ar a cada 2 s, até 3). O disparo é **o
  projétil de ar comprimido do M3**, o mesmo do lançador (explosão de partículas, clarão, tremor,
  arrebenta pela dureza): não é empurrão invisível. A explosão também arremessa e fere o próprio
  colêmbolo se ele atirar perto demais.
- Esvaziar: o colóforo solta a água em gotas (conserva); o plastrão solta o ar. Salto com descarga
  (F ou o botão "Descarga", vale para o próximo salto): no ápice ele se sacode e solta uma dose do
  colóforo em nuvem de gotas.
- As partículas avisam o colêmbolo das explosões no mesmo tique (`particles.aoExplodir`).

Controles, câmera e modo:
- Teclado e mouse como no handoff (menos os botões do mouse, trocados depois do teste: ver abaixo),
  mais: setas valem como A/D/W/S; Shift+Q esvazia o plastrão; F arma a descarga; Tab alterna jogo e
  depuração. O clique dos órgãos mira ao apertar (aparece o arco) e dispara ao soltar.
- Toque como no handoff: metade esquerda, joystick flutuante (zona morta de 14 px); metade direita,
  estilingue: puxar para trás lança para a frente, a força vem do tamanho do puxão (máximo em 22% da
  altura da tela) e um toque curto cancela. O órgão escolhido nos botões dispara no próximo
  estilingue (também puxando para trás) e volta ao salto. Nenhuma mudança no esquema proposto.
- Câmera: zona morta de 10% da largura e 12% da altura, olha 6% à frente para onde ele olha e 16% na
  direção da mira, com suavização. Distância padrão a de sempre (692 células).
- Modo jogo (padrão): a barra mostra só tela cheia, zoom, pausar/passo e "Depuração"; o mapa e a
  camada da fase somem. Modo depuração (botão ou Tab; `?depurar=1` abre nele): pincéis, lançador,
  chuva, mapa e câmera livre de volta.
- Início: na superfície, ao lado da boca da primeira galeria anécica que não é a da minhoca viva (o
  gerador passou a guardar onde cada galeria anécica abre, `boca`; a fase gerada não muda).
- Painel: os tubos pequenos do lote 15b, **hidratação** (gota) e, para a **integridade**, o tubo
  "energia" (o da cruz), que era o outro tubo pequeno: para o Marco confirmar. Botões dos órgãos com
  as doses, "Aspirar" (segurar), "Esvaziar" e "Descarga".

Medição e testes:
- Custo do colêmbolo: de 23 a 54 µs por tique andando na fase (Node; varia com a máquina). Não
  otimizado.
- `tests/colembolo.test.js`: nunca dentro de sólido (inclusive salto e arremesso contra parede de
  uma célula, e 1500 tiques de entradas ao acaso), parede áspera e lisa, giro e pouso, jato que
  conserva a água, determinismo do salto, flutuação, tiro do plastrão, seca e bebida, renascer no
  abrigo, início na fase.
- **Vídeo:** o handoff pede um vídeo curto do Code; a entrada do G4 registra "sem vídeo: o Marco
  prefere testar no navegador". Ficou sem vídeo, à espera do Marco dizer se quer.

Depois do primeiro teste do Marco (06/12):
- **O salto "não saltava":** a direção vem do mouse, e com o mouse abaixo do colêmbolo (ou um toque
  rápido no espaço, com 18% de força) a fúrcula esticava e ele não saía do chão. Agora: o salto
  sempre sai do apoio (no chão, pelo menos 25° acima da horizontal; na parede, pelo menos 25° para
  fora dela); sem o mouse na tela, vai para cima e para a frente; o mouse é lido na tela a cada
  quadro (antes, a célula sob ele ficava parada enquanto a câmera andava); o toque curto dá 45% da
  força (sobe umas 14 células).
- **Botões do mouse trocados, a pedido dele:** o esquerdo é o do tiro. **Esquerdo = plastrão** (ar
  comprimido, começa cheio e recarrega sozinho); **direito = colóforo** (o jato d'água, depois de
  aspirar com E). O handoff dizia o contrário; o colóforo começa vazio e o clique esquerdo parecia
  não fazer nada. Atirar com o órgão vazio faz o botão dele piscar.
- **Luz em volta dele (pedido dele, "como no Yoshi's Story"):** a área em volta do colêmbolo fica
  iluminada. São duas partes (`LUZ.AURA_*`, só desenho): luz ambiente a mais num círculo de 90
  células de raio, plena até 30% do raio e sumindo suave até a borda, sem bloqueio (o solo em volta
  aparece); e uma fonte de luz quente no corpo, que se espalha pelo ar e acende as paredes da
  cavidade como as outras fontes (bloqueada por elas). O corpo dele ganhou código de desenho próprio
  (`DRAW.CORPO`), com teto de luz (`AURA_CORPO`), para a própria luz não estourá-lo no branco.
- Testando no navegador local, os arquivos novos podem vir do cache: recarregar com Ctrl+Shift+R.

**J1 aprovado pelo Marco (06/12): "tá excelente".** Publicado a pedido dele. Ajustes que ele apontou
e deixou para depois:
- a orientação do corpo ainda precisa de ajustes;
- ele anda sobre as partículas soltas que caem (grãos em queda contam como chão);
- não deveria andar sobre a vegetação (as colônias do recife contam como superfície áspera).

## 2026-12-07 — J2: cargas e elementos do mundo (branch `cargas-j2`, a partir da `colembolo-j1`)

Pedido do Marco: implementar o `docs/cargas-j2.md` (cópia de `deep-roots-arte\handoff-j2-cargas.md`),
primeiro os três ajustes do J1, depois a Parte A, com parada para ele testar; a Parte B só depois da
aprovação.

Documentos:
- `docs/cargas-e-reacoes.md` atualizado com a versão nova de `deep-roots-arte`: o **rizóbio** vem de
  uma faixa de colônias no **sulco de plantio** (inoculação no sulco; a germinação do feijoeiro é
  epígea e a semente sobe com os cotilédones), não da semente tratada; a **fosfina** aparece no
  bolsão anóxico **com P por perto** (pluma de P, superfosfato ou óxido com P); o **CO₂** é **mais
  pesado que o ar**; o J2 passa a incluir os elementos da seção 6 (o Q1 vem junto).
- `docs/cargas-j2.md` é o handoff desta etapa; `AGENTS.md` passa a apontar para ele.
- Divergências, avisadas e não escolhidas em silêncio:
  - **Ordem das etapas:** a entrada "Cargas e reações" (06/12) diz J1 → C1 → J2 → Q1, e a seção 8
    do documento novo põe planta (P1/P2) e C1 antes do J2. O J2 vem agora, antes da planta e do C1,
    a pedido do Marco. O `planta.md` citado na seção 8 não existe no repositório.
  - **"No máximo cinco famílias por tela"** (handoff, A5): o recife aprovado usa sete
    (`RECIFE.FAMILIAS`). Ficam as sete do jardim aprovado; as colônias do arsenal entram por fora
    dessa conta (abaixo).

Ajustes do J1 (o que o Marco apontou ao aprovar):
- **Vegetação não é chão** (o que mais atrapalhava, nas palavras dele: o recife "é pra reagir como
  vegetação ou não reagir"): as colônias vivas do recife (`VIDA`) saem da tabela de superfície
  (`SUPERFICIE[VIDA] = 0`). Ele passa por elas e anda no substrato embaixo; pernas e antenas também
  não encostam nelas. As peças minerais do recife (agulhas de gesso, concreções, coprólitos)
  continuam sólidas.
- **Grão em queda não é chão:** a célula solta (não ancorada) de material que cai (areia, matéria
  orgânica, argila molhada, estilhaço de gesso e agregado sem apoio) cuja coluna de grãos soltos
  chega, em até `COLEMBOLO.QUEDA_SONDA` células, a poro, gás, mucilagem ou água não bloqueia o
  colêmbolo. Quando o grão assenta, volta a ser chão.
  - Corrigido depois do teste do Marco no celular ("não consigo fazer ele subir algumas
    reentrâncias"): o grão que pousou numa colônia também não é chão. A colônia segura o grão, mas o
    colêmbolo passa por ela. Os grãos soltos da parede pousavam na colônia do fundo de um nicho e
    viravam um calombo no ar, que travava a subida.
  - Teste novo em `tests/colembolo.test.js` com parede coberta de colônia, prateleira e nicho com
    colônia.
- **Orientação na parede e na quina:**
  - Na quina de cima, subindo, o corpo ficava em pé, metade acima do topo da parede, até o casco
    passar para cima, e então deitava de uma vez. Agora o desenho dobra o corpo sobre a quina aos
    poucos, pela altura do topo acima do casco: a cabeça passa por cima e a cauda sai da parede.
  - O recuo que impede a cabeça e a cauda de entrar no sólido era suavizado ao longo da direção do
    corpo; na quina de baixo (do chão para a parede) o recuo contra a parede virava, no giro, um
    recuo para baixo e enfiava a cauda no chão por alguns quadros. Agora ele é suavizado no mundo
    (x, y).
  - Caindo da parede (parede que molhou ou recuou, pulinho no topo, beiral), o corpo deitava de uma
    vez: agora começa na pose da parede e endireita no ar (`COLEMBOLO.ENDIREITA` por tique), sem
    virar do avesso. Da parede para o chão, segue de cabeça para fora dela (descendo) ou para ela
    (subindo). Soltar a parede para o lado de fora continua virando o corpo de uma vez (ele dá as
    costas para a parede).
- **Beiral curto: ele contorna** (decisão do Marco, 07/12, depois do teste no celular: "não é [o
  nicho]... é a quina"). Achado: no bioporo ao lado de onde ele começa (semente 1, boca em x≈1000),
  a boca tem um beiral de coprólito pendurado sobre o poço. No J1 aprovado havia uma colônia do recife
  cobrindo esse beiral e ele saía subindo por ela (29 tiques); com a vegetação fora do chão, o beiral
  virou teto e ele travava embaixo da quina. Opções postas: contornar beiral curto, vegetação como
  trepadeira, ou manter e só o salto passar. Ele escolheu a primeira. A regra do J1 "não anda de
  cabeça para baixo em teto" passa a ter uma exceção:
  - Modo novo `TETO`: subindo a parede, se o teto em cima é um beiral áspero cuja ponta fica a até
    `COLEMBOLO.BEIRAL` (10) passos para fora (andando embaixo dele, com degraus de até `DEGRAU`), e a
    face de fora também é áspera, ele passa para baixo do beiral, de cabeça para baixo (os colêmbolos
    andam embaixo das folhas). Teto mais comprido ou liso continua barrando.
  - Embaixo do beiral, qualquer jeito de subir (W, o lado da parede, o lado da ponta) o leva para a
    ponta; lá ele dobra a quina, sobe pela face de fora e, no topo, dobra a quina de cima como antes.
    S volta para a parede e desce. Parado, fica agarrado; o teto que some ou molha o derruba.
  - Contorno: depois da ponta, enquanto o jogador não muda o que aperta, o lado da ponta também sobe
    a face de fora (não solta a parede) e, em cima do beiral, não o leva de volta para a ponta (ele
    para em vez de cair). No celular, o polegar costuma apontar para onde o corpo está indo.
  - Desenho: embaixo do beiral, o ventre e as pernas vão para o teto e as antenas para fora; a
    virada da parede para o teto e do teto para a face de fora gira o corpo aos poucos. Caindo do
    teto, endireita girando meia volta. A mira do salto embaixo do beiral sai para baixo.
  - Medido na semente 1: o lado esquerdo do bioporo do início volta a sair (34 tiques, os quatro
    jeitos de subir). Os outros pontos onde ele trava subindo parede na fase são os mesmos do J1
    aprovado: teto comprido (13 a 80 passos até a ponta), bolsão fechado ou vão mais baixo que o
    corpo; só um fica perto do limite (11 passos).
  - Teste novo em `tests/colembolo.test.js`: beiral de 10 células contorna com lado, W, diagonal e
    para fora; teto de 20 ou de pedra barra; S volta ao chão.

### Parte A: os elementos que faltam no mundo (aprovada pelo Marco em 07/12/2026)

Os números estão em `params.js` (`P`, bloco J2; `INSUMOS`; `LUZ`). Escolhas de design marcadas com
**(confirmar)** são propostas minhas, à espera do Marco.

Insumos e manejo (A1), postos pelo gerador depois da raiz viva e do recife (canais de sorteio novos;
o que já estava aprovado na fase não muda):
- **Calcário:** lentes na camada de superfície (zonas SUP e A), de 5 a 19 células de profundidade.
- **Superfosfato:** grânulos no sulco, dois de cada lado do colo de cada planta, a 7–17 células para o
  lado e 6–12 abaixo da superfície; cada célula com `P_STOCK` de P.
- **Rizóbio:** uma faixa de colônia mucosa sobre o chão, junto ao colo de cada planta (até
  `RIZOBIO_FAIXA` células para o lado): é o sulco fechado depois do plantio **(confirmar)**.
- **Manejo** (`?manejo=direto|convencional`, padrão direto; seletor "Manejo" no painel da fase):
  - direto: palhada inteira e 80% dos agregados com EPS 200;
  - convencional: 1 em cada 16 pedaços de palha (cobre de 17 a 32% da largura da fase, contra 65 a
    74% no direto) e nenhum agregado com EPS.
- **EPS maduro:** acima de `EPS_REACH`, o EPS sem colônia (intensidade 0) não seca mais. Antes, todo
  EPS sem colônia secava, e o agregado do plantio direto perderia a proteção em pouco tempo.

Ciclo do P (A2):
- **Fixação** (reação `fixacao`): água com P encostada no óxido passa até `P_FIXA` por reação ao
  óxido, que guarda até `P_FIXA_MAX`. No óxido, `sol` continua sendo o estoque de Fe e `solk` passa a
  ser o P preso. O óxido com P clareia para um bege pálido (`LUZ.OXIDO_P`).
- **Liberação:** o ácido no óxido com P solta P (`P_LIBERA`) ou Fe (`FE_STEP`), um dos dois sorteado
  a cada reação. O óxido só some quando acaba os dois.
- As concreções do gerador nascem com P preso (`P_LEGADO`, "adubações antigas"): o ácido já solta P
  delas, e cabe mais P até `P_FIXA_MAX` **(confirmar)**.

Bolsões anóxicos e gases (A3):
- **Anoxia** (`anoxia.js`): matéria orgânica encharcada (umidade ≥ 230/256 da capacidade), sem ar
  encostado e sem brasa.
  - Uma linha em `ANOX_FAIXA` por tique. Depois de `ANOX_VISITAS` visitas seguidas (uns 16 s), cada
    visita tem chance `1/ANOX_GAS` de a célula virar `GAS`: a matéria é consumida e a água dela entra
    no livro-caixa (`ledger.decomposta`).
  - O gás é CO₂ em 3 de 8. Do resto, um terço é fosfina se houver P a até `ANOX_P_RAIO` células
    (água com P, superfosfato, óxido com P); o que sobra é metano.
  - O gás novo faz pressão (`pressao.js`), como o CO₂ do calcário.
- **Gerador:** `ANOX_N` bolsões abaixo do pé da raiz, só onde cabem inteiros na matriz do solo.
  - Cada um tem miolo de gás, anel de matéria orgânica encharcada (já nasce anóxica) e selo de
    argila encharcada.
  - Metade tem concreções com P na borda do miolo: são os que soltam fosfina.
  - O registro da fase diz onde está cada um.
- **Tipos de gás** (`solk` do `GAS`): 0 metano, `INERTE` ar preso, `CO2`, `FOSFINA`, `N2O`. Queimam
  só o metano e a fosfina (`QUEIMA`). A efervescência do calcário passa a soltar CO₂; antes, era
  "inerte".
- **Fosfina:** quando sai para o ar (escape do líquido ou bolha que pousa), acende sozinha e vira uma
  chama de fogo-fátuo ali mesmo; não entra no ar simulado.
- **Fogo-fátuo** (`FOGO.FATUO`) **(confirmar a cor)**: chama fria azul-esverdeada pálida. A chama de
  metano real é azulada, e assim a chama de gás fica separada da brasa da matéria orgânica, que
  continua laranja.
  - Não sobe sozinha e não detona: só o ar a leva.
  - Queima o gás inflamável que encosta, uma célula por vez (`1/FATUO_BOCA` por tique), e o metano
    do ar ali (até `FATUO_AR` por tique, sem estouro).
  - Acende a palha seca (`1/FATUO_PALHA`).
- **CO₂:** canal próprio no ar (`k`), pesado (`AIR_PESO`): desce, escorre e enche os poros.
  - Acima de `AIR_APAGA` na célula de ar, apaga a chama, não deixa o metano dali acender e abafa a
    brasa. A brasa é abafada pelo CO₂ na célula de ar dela ou numa vizinha: o CO₂ que cobre a pilha
    entra nos poros e apaga também a brasa de dentro, que sem isso reacendia a de cima.
  - O bolsão de CO₂ encostado também apaga.
- **N₂O:** canal próprio (`n`). Também é pesado, como na física real: 44 g/mol, o mesmo peso do CO₂.
  - Acima de `AIR_N2O_MIN`, a chama esfria mais devagar (`N2O_ESFRIA/256`) e solta faíscas
    (`1/N2O_FAISCA`), gastando `N2O_GASTO` (livro-caixa `gasLedger.n2o`).
  - Quem solta o N₂O é a desnitrificante, na Parte B. Por ora, só o pincel.
- **Cores dos gases** **(confirmar)**: fosfina amarelo-pálido no bolsão; CO₂ cinza-azulado (no bolsão
  e na névoa do ar); N₂O rosado.

Pioverdina (A4):
- Soluto `PIOVERDINA`: verde vivo e luminoso (`LUZ.EMISSAO_PIOVERDINA`), com pulsação lenta.
- Na difusão, ao encontrar água com Fe, as duas perdem a mesma quantidade. O complexo sai da água e
  fica no livro-caixa (`w.solutos.feCapturado`), para a Parte B usar.

Arsenal do recife (A5):
- Cinco espécies novas (30 a 34) e cinco famílias de cor (16 a 20) **(confirmar as cores)**:
  - solubilizadora: pêssego-âmbar;
  - Pseudomonas: verde vivo, e a única que brilha;
  - Bacillus: ocre-creme, de borda rugosa;
  - desnitrificante: azul-anil fosco;
  - rizóbio: creme-rosado mucoso, sem chegar ao branco do micélio (o rosa vivo é da levedura).
- **Mínimos por fase** (`ARSENAL_MIN`): solubilizadora 8, Pseudomonas 10, Bacillus 10,
  desnitrificante 6, e uma faixa de rizóbio por colo.
- **Onde cada uma fica:**
  - solubilizadora: a até `SOLUB_OXIDO` células de um óxido;
  - desnitrificante: só em superfície úmida;
  - Pseudomonas: na superfície e no horizonte A;
  - Bacillus: em qualquer zona do solo.
- **Forma:** crosta (lisa, com lobos ou rugosa) ou película, com a mancha mínima e o contorno do G3.
- **Fora da conta de famílias por tela do jardim** (ver acima). Com elas, uma tela chega a ter até 4
  famílias do arsenal, além das 7 do jardim.
  - O jardim aprovado não muda: o arsenal é sorteado depois, em canal próprio.
  - A paleta das manchas (`comunidade`) conta só as famílias do jardim. Contando as novas, ela
    mudava o jardim inteiro.
- São `VIDA`: o colêmbolo passa por elas (J1: vegetação não é chão).

Depuração:
- **Lista "J2"** ao lado dos pincéis, com:
  - solutos: água ácida, com P, com Fe e pioverdina;
  - gases: metano, fosfina, CO₂ e N₂O (onde já há gás, bombeia);
  - orgânica encharcada, calcário, superfosfato, óxido e óxido com P;
  - as cinco colônias.
  - Os sólidos e as colônias desses pincéis ficam presos onde foram postos; o pincel comum soltava
    o que estava em volta, e a colônia no ar virava detrito.
- **Painel "J2"** no mapa da fase:
  - botões "ir" para cada bolsão e para as colônias de cada tipo (cada toque vai para a próxima);
  - contadores de gás produzido, fogo-fátuo, fixações de P e Fe capturado.

Testes: `tests/j2.test.js`.
- Fosfina acende ao tocar o ar e metano sozinho não; a fosfina misturada acende o metano.
- CO₂ escorre e apaga a brasa; o bolsão de CO₂ apaga a chama.
- Pioverdina captura Fe, e Fe e pioverdina se conservam.
- O óxido prende a pluma e o ácido solta P e Fe.
- Bolsão anóxico encharcado produz gás, e o seco não; com P por perto, sai fosfina.
- Determinismo.
- Insumos, bolsões, mínimos do arsenal, palha e EPS por manejo.

O teste de famílias por tela do recife deixa o arsenal de fora.

### Bancada do J2 (`?cena=j2`), para o teste da Parte A no celular

O Marco testa no celular e pediu a bancada antes de aprovar a Parte A: um experimento por tela, com
botões grandes, o que observar e um controle ao lado. Cada experimento é uma cena pintada pequena
(`sim/bancada-j2.js`, sem DOM); o painel fica no alto (`ui/bancada-j2.js`), e a escolha do
experimento recarrega a página com `&exp=<id>`.
- **Os botões só enfileiram ações** (cavar, fogo, chuva e os pincéis do J2) no tique seguinte, como
  os pincéis da cena de teste: a bancada é reproduzível. A linha de medição só lê contadores.
- **Os sete experimentos** (o que observar está no próprio painel):
  1. fogo-fátuo: bolsão de metano com fosfina × só metano, em pedra com tampa de argila; "Abrir" cava
     as tampas. Uma parede até o alto separa as câmaras (senão a nuvem de metano da direita chegava
     ao fogo da esquerda e acendia lá).
  2. CO₂ apaga o fogo: duas baias de palha seca; acender as duas e soltar CO₂ na da direita.
  3. P no óxido: lâmina de água com P sobre óxido × sobre pedra; depois, trocar a água por ácido.
  4. pioverdina: dois copos com pioverdina; água com Fe num, água pura no outro (a diluição sozinha
     não apaga).
  5. bolsão anóxico: matéria orgânica úmida sob uma laje de pedra com poros, com e sem superfosfato;
     8 s de chuva forte enchem os copos.
  6. direto × convencional: o mesmo trecho da superfície da fase (semente 1) gerado com os dois
     manejos, lado a lado; chuva forte.
  7. colônias do arsenal: uma janela da fase (semente 1) em volta da colônia de tamanho mediano de
     cada tipo, na escala do jogo; "Onde estão?" marca cada uma (marca de tela, fora da simulação).
- Os números da montagem (posições, doses, duração da chuva) ficam em `bancada-j2.js`, como os das
  bancadas do M2 em `ensaios.js`. Na tela, só a luz ambiente sobe (`LUZ.AMBIENTE_BANCADA`): a bancada
  é quase toda pedra e a luz do céu não entra.
- Pincéis na barra de baixo: cavar, água, fogo e a lista J2; abre com "Câmera" (tocar na tela não
  cava sem querer; `controls` ganhou a opção `inicial`).
- O que apareceu montando a bancada:
  - **P no óxido**: a fixação aparece bem (a lâmina sobre o óxido perde 80% do P em uns 10 s). Mas
    o ácido, no óxido com P, soltava o Fe e quase nada de P: o P que saía voltava a grudar no mesmo
    óxido logo em seguida (ficavam uns 200 na água, contra 14 400 presos). O teste do J2 passava
    porque pede só um pouco de P a mais. **Decidido pelo Marco (07/12/2026): o P que o ácido solta
    não refixa.** Ciência: o ácido do jogo é o orgânico da solubilizadora (citrato, oxalato), que
    solta o P por competição pelos sítios do óxido e por quelação do Fe; um ácido mineral sozinho
    até aumentaria a adsorção. No motor (`reacoes.js`): só prende P o óxido intacto (com todo o Fe,
    `FE_STOCK`) e sem ácido encostado; o primeiro ataque do ácido sempre tira Fe, então o óxido
    atacado é o que perdeu Fe, sem camada nova por célula. Achado junto: as células de água com o P
    solto cobriam o óxido e o ácido de trás parava (sobrava ácido); a troca de lugar que já existia
    entre ácido e água com Fe passou a valer também para a água com P. Na bancada, o copo de óxido
    fica com uns 4 900 de P na água depois do ácido, e só um pouco (~100) volta a prender, no óxido
    novo de baixo, quando o ácido acaba. O óxido atacado não prende mais P enquanto existir.
  - **N₂O** ficou fora: com palha, o fogo na zona de N₂O queimou o mesmo tanto e no mesmo ritmo do
    controle. Fica para a Parte B, quando a desnitrificante soltar o N₂O.
  - Bolsão anóxico: com areia por cima, a chuva sela a superfície da areia e a água não entra; com a
    matéria orgânica exposta, ela se solta e boia. Por isso a laje com poros.
  - Colônias: o tamanho do arsenal na semente 1 vai de 12 a 108 células; a desnitrificante mediana
    tem 19 (uma faixa de 18 × 3), a Pseudomonas 40 e o Bacillus 74.
- Testes: `tests/bancada-j2.test.js` (cada experimento faz o que o texto diz, com o controle; as
  cenas são válidas; determinismo).

### Parte B: as cargas e as respostas (aprovada pelo Marco em 07/12/2026)

Aprovada como entregue ("aprovado", depois do teste no celular com o painel encaixado). Os pontos
marcados "(confirmar)" abaixo ficam como estão; ele não comentou um a um.

O Marco aprovou a Parte A ("Tudo aprovado", 07/12/2026) e pediu a Parte B, com nova parada para o
teste. O que vale (os números ficam em `params.js`, `CARGAS` e `COLEMBOLO`; "(confirmar)" marca o que
decidi sem ele e precisa do aval):
- **Só a colônia depositada age.** As colônias do arsenal na fase são munição: ficam paradas até o
  colêmbolo aspirar e depositar. A depositada age por `VIDA` tiques (uns 45 s), uma vez a cada
  `PERIODO`, e depois fica inerte, como as do recife (`sim/cargas.js`). (confirmar)
- **Colóforo com carga biológica** (B1): aspira uma célula por tique de uma colônia a até `ASPIRA_R`
  do casco (alcance de 9 células do centro), uma espécie por vez; `DOSE_CEL` células por dose, as
  mesmas três doses da água. Três usos: o jato de microcolônias (balístico, `VIDA_V`), esfregar (uma
  célula a cada `ESFREGA` tiques na superfície encostada, a raiz primeiro) e a gota-mina (a dose fica
  parada e só age depois de `MINA` tiques).
- **Pouso:** a partícula de colônia que cai sem apoio desce até `ASSENTA` células até encostar e
  afunda na água (é assim que a colônia chega ao fundo do tanque).
- **A água que a colônia solta empurra a que estava ali** (novo, achado na bancada): uma célula de
  água tem um soluto só, e o Fe e o P que o ácido soltou cercavam a solubilizadora e a Pseudomonas, que
  paravam. Agora a célula encostada troca de lugar com uma vizinha pura (ou com o soluto da colônia)
  ou junta o soluto dela numa vizinha igual, se couber (`cargas.js`, `abrir`). Só move: conserva.
- **A pioverdina se espalha na água** (novo): com Fe dissolvido a até `PIOVERDINA_R` células pela
  água, a Pseudomonas captura o Fe ali (a regra da Parte A, a mesma quantidade das duas); sem Fe por
  perto, a pioverdina fica na água encostada e brilha. Antes ela só capturava o Fe encostado na
  colônia, e o Fe do resto do tanque ficava. (confirmar)
- **Inibição do Fusarium** só pelo Bacillus e pelo Trichoderma depositados (os do recife não contam)
  e pela pioverdina, a até `INIBE_R`. Fe dissolvido a até `FE_R` e solo encharcado ou compactado fazem
  ele crescer mais.
- **O Trichoderma come o Fusarium e também o micélio branco** encostado, e cresce na direção do
  Fusarium mais perto (até `BUSCA_R`). (confirmar)
- **Rizóbio** (B2): esfregado ou em jato na zona jovem (as últimas `ZONA` células do eixo do ramo vivo)
  forma um nódulo; fora dela, não. O nódulo é desenho por cima da raiz, 1 pixel = 1 célula, com os
  sprites do lote 13 (`render/nodulo.js`); estágios em `NODULO_T`. Ácido forte a até `ACIDO_R`: fica
  inativo (verde) e, depois de `ACIDO_MATA` ações com ácido, morto (marrom).
- **Plastrão** (B3): troca o ar pelo gás, um gás por vez; a célula de gás aspirada vira ar (o gás
  sai do bolsão). Metano e CO₂ saem em bolha que estoura em nuvem onde bater; a fosfina acende ao
  sair e estoura em faíscas na boca (acendem palha e a nuvem de metano). Uma dose são 6 células de
  gás: a nuvem de CO₂ de uma dose apaga só um fogo pequeno, com tiro direto, e se dilui em menos de
  1 s (achado na bancada; não mexi no tamanho da dose).
- **O fogo-fátuo não mata o colêmbolo** (chama fria); o fogo de palha e de gás continua matando.
  (confirmar)
- **Ácido forte desbota a colônia**: ela morre e vira matéria orgânica pálida; a solubilizadora
  resiste. Vale também para as colônias depositadas: na bancada, o ácido da solubilizadora mata a
  Pseudomonas que cai encostada nela.
- **Explosão:** os pedaços das colônias voam e recolonizam onde caem (substitui a regra do G3, em que
  viravam detrito); o pedaço de Fusarium que cai preso vira colônia nova, que cresce até
  `FUSARIO_NOVA` células. A gota de chuva forte (≥ `RESPINGO_CHUVA`) que bate no Fusarium arranca
  pedaço (respingo).
- **Fogo:** a chama encostada queima a colônia (1 em `FOGO_VIDA` por tique), que vira matéria orgânica
  tostada em brasa; as que têm esporos soltam esporos que sobem.
- **Fusarium na ferida:** a ferida é a marca do J2 de nematoide na raiz; com Fusarium a até 2 células,
  ele entra e a podridão avança pelo ramo; com `PODRE_FRACAO`% podre, o ramo morre e vira canal.
- **Minhoca:** ácido na cabeça: solta muco e recua (a endógica volta pelo caminho e vira para o outro
  lado; a anécica desce a galeria); atingida de novo depois de `DE_NOVO` tiques, morre e vira matéria
  orgânica (húmus fresco). Explosão perto: só recua.
- **Nematoide:** ácido forte (≥ `NEMA_ACIDO`) ou chama na cabeça mata; explosão perto arremessa.

Bancada da Parte B (`?cena=j2&exp=<id>`), seis cenas novas com o colêmbolo jogável (o chão é agregado
úmido, para ele não secar; morto, renasce no abrigo da cena). Na bancada, os botões só repõem o que
o experimento precisa; o resto é o colêmbolo que faz.
- `arsenal`: as quatro colônias do arsenal no chão e um alvo para cada uma (monte de areia, bacia
  encharcada, tanque com crosta de calcário).
- `ciclo`: dois tanques com P sobre óxido e um Fusarium no chão ao lado de cada um; a solubilizadora
  devolve o P e o Fe (e o Fusarium ao lado cresce mais); a Pseudomonas, longe do ácido, captura o Fe.
- `gases`: CO₂ num poço, metano e fosfina sob dois sinos de pedra, duas fogueiras pequenas em covas.
  Achado: o sino de fosfina parado não acende sozinho (o gás encostado no ar não se mistura); o fátuo
  acende quando o ar entra no sino, ao aspirar. A faixa longa de palha não serviu: o fogo corria mais
  rápido que o CO₂ de uma dose; ficaram as fogueiras pequenas.
- `rizobio`: uma raiz viva deitada; esfregar perto da ponta forma o nódulo; botão de água ácida.
- `fusarium`: duas raízes iguais com Fusarium encostado; tratar a da esquerda (Trichoderma, Bacillus)
  e "Ferir" as duas. A ferramenta `FERIDA` (só da bancada) faz a ferida do J2 numa célula de raiz.
- `recife`: Fusarium na face de uma rocha (o tiro de ar do chão acerta), micélio, musgo, líquen e uma
  concreção de ferro em cima; botões de ácido e de fogo.
- No celular deitado, nas cenas com o colêmbolo, o painel fica entre os tubos e os botões dos órgãos
  (antes ficava por baixo desses botões e cobria metade da tela, e o estilingue começado em cima dele
  não disparava) e começa dobrado: "O que observar" guarda o texto e a medição. Sem largura (celular
  em pé), ele desce para baixo dos botões.
- Testes: `tests/cargas.test.js` (as mecânicas) e `tests/bancada-j2.test.js` (as cenas da Parte B,
  com o colêmbolo aspirando e disparando pelas mesmas ações do controle).

## 2026-12-07 — Etapa E (ecossistema) e ordem nova; E1: alça microbiana (branch `ecossistema-e1`)

Decisão do Marco nesta data: **criar a etapa E (ecossistema) e fazê-la antes do clima e da planta.**
O mapa da etapa (o que já existe, o que vai em cada passo) está em `docs/ecossistema.md`; o handoff da
primeira parte, em `docs/alca-microbiana-e1.md` (cópias dos documentos do Marco, de
`deep-roots-arte\`). Este "E1" não tem relação com o E1a/E1c do protótipo antigo.

**Ordem nova:** J2 → **E1** (alça microbiana e predação) → **E2** (aliados e patógenos da raiz) →
**E3** (química e comportamentos restantes) → **C1** (clima) → **planta e safra**, juntas → **slice
vertical**. Depois: M6 e desempenho. Até o C1, a chuva vem do botão de depuração.

Regra da etapa E (do `ecossistema.md`): tudo o que prende na raiz liga-se à **lógica** da raiz
(segmentos e estados), não ao desenho, porque a planta (P1) vai trocar o desenho depois.

Branch `ecossistema-e1`, a partir da `cargas-j2` (J2 aprovado). Parte A primeiro, com parada para o
Marco testar na bancada `?cena=e1&exp=<id>`; a Parte B (ácaro, colêmbolo que come, fezes) só depois
da aprovação dele. Sem merge na `main`.

Decisões do Marco para o E1:
- **Escala dos protozoários: licença**, como o nematoide (que tem 7 de espessura em vez de 1): ameba
  de 6 a 10 células, ciliado de 5 a 8, testácea de 6 a 8. A arte é a do lote 23
  (`A2\oficiais\lote23-pequenos-e-galha\`), já registrada.
- **Ameba: baseada na simulação de sol-gel dele** (artefato "Ameba Sol-Gel",
  https://claude.ai/artifact/Vwr5WnPPDN1sfE46wEpjvB), numa versão simplificada: anel de membrana
  com área constante, pseudópodes que crescem, seguram e recolhem, gel atrás das pontas que adere ao
  substrato. Com isso, os sprites da ameba nua do lote 23 ficam só como referência de cor.

### Parte A: exsudato, protozoários, bacterívoros e nitrogênio (para o teste do Marco)

O que vale (os números ficam em `params.js`, `ALCA`, `PROTOZOARIO` e o fim de `NEMATOIDE`, com a regra
de cada um no comentário; "(confirmar)" marca o que decidi sem ele):
- **Camadas novas da biologia** (`bio.js`): exsudato (`exs`), N das bactérias (`nit`), amônio (`nh4`)
  e nitrato (`no3`), inteiros de 0 a 255 por célula, que andam com a célula (troca de lugar, água). Não
  usam `sol`/`solk`: uma célula de água continua com um soluto só, e o N anda junto com ele.
- **Livro do N** (`alca.js`, `nitrogenio`): entrou = o que está nas camadas + o que os pastadores
  guardam + faíscas no ar + absorvido pela raiz + lixiviado + N₂O. Fecha em 0 na fase e nos sete
  experimentos (teste).
- **Exsudato** (A1): a ponta de cada ramo vivo solta na água e no solo úmido encostados (no seco, não);
  ele se espalha pela umidade e anda com a água. Com exsudato, o teto das bactérias é o da raiz jovem e
  as dormentes acordam. **As bactérias respiram o exsudato** (1 por célula a cada vez) e a colônia que
  cresce come um pouco: sem isso, ele se acumulava sem fim e a fase ficava lenta (achado). O florescer
  pelo exsudato **não mantém o pedaço do mundo acordado nem solta enxame**: só o teto da raiz jovem
  sem exsudato faz isso (achado de desempenho).
- **N das bactérias**: crescendo, elas tomam N (biomassa >> `N_BACT`), primeiro o amônio da célula
  (imobilização) e o resto da matéria orgânica do solo ("entrou" no livro); murchando, o N das que
  morrem vira amônio ali. (confirmar)
- **Amônio e nitrato** (A4): o amônio fica preso no solo (argila, matéria orgânica, agregado,
  coprólito; o da água passa para a vizinha que prende); a nitrificação só acontece no solo com
  amônio, não encharcado e encostado em ar (`NIT_CHANCE` 8: na bancada, uns 30 s para o pontilhado virar
  véu); solta 1 de ácido. O nitrato anda com a água, inclusive com a umidade que se espalha no solo, e o
  solo encostado em água livre solta metade da diferença de nitrato nela (achado: a difusão da umidade no
  solo para em diferenças pequenas, e o nitrato não descia). A raiz absorve amônio e nitrato na zona dos
  pelos. **Lixiviado:** na fase, o N que chega às últimas `FUNDO` linhas sai (a água fica; a que sai é do
  C1); na bancada, o ralo tira a água acima de `DRENO` e o N dela. A desnitrificante depositada (J2)
  passa a usar esse nitrato (a camada `no3`, a até `NITRATO_R` células da célula encharcada): cada
  unidade consumida sai como N₂O no livro; sem nitrato por perto, nada.
- **Protozoários** (A2, `protozoarios.js`), na licença: ameba de ~7 células que se alonga até ~10; ciliado
  e testácea com os sprites do lote 23 como estão (ciliado 10 × 6 com os cílios, corpo de 8; testácea 9,
  12 com os pseudópodes), um pouco acima da faixa proposta (5 a 8 e 6 a 8). (confirmar)
  - Ameba: anel de 14 nós com área constante (sol-gel simplificado: pseudópode cresce, segura e
    recolhe, a traseira contrai, o gel encostado adere); quimiotaxia para as bactérias. Nenhum nó fica
    no sólido: os que caem nele voltam para o centro.
  - Ciliado: nada só onde o corpo inteiro cabe na água (centro, frente e os dois lados); vira antes de
    bater. Testácea: rasteja devagar rente ao sólido, com a abertura virada para ele.
  - Comem as bactérias inteiras de uma célula de solo encostada; digerem em uns 2 s; guardam parte do N
    e soltam o resto em **faíscas de amônio** que caem na água ou no solo; dividem-se bem alimentados.
  - Sem água livre por 2 s encistam (o cisto afunda e para quando encosta); com água de novo,
    desencistam. Com fome longa, encistam também.
  - **Na fase**: 40, a maioria perto das pontas vivas. Como os nematoides do G4, só ficam ativos com
    água livre: fora da chuva, quase todos estão em cisto. A colônia pode crescer em volta de um cisto
    (ele fica no biofilme). Custo: uns 2 ms por tique a mais na fase (15,6 contra 13,5 no PC).
- **Rabditídeos** (A3): o tipo `BACTERIVORO` do nematoide, com o corpo e o nado do J2 e a arte do lote 23;
  24 na fase. Sentem as bactérias, param com a cabeça na colônia, comem, soltam faíscas e põem juvenis.
- **Cores** (confirmar todas; o handoff pedia confirmação): nitrato num véu verde-limão sem brilho
  (na água, tinta verde-limão); amônio em pontinhos amarelo-limão no solo (na água, tinta amarelo-limão);
  exsudato num âmbar fraco. Uma cor por célula: a que mais aparece (senão um traço de amônio apagava o
  âmbar de muito exsudato e a água ficava com buracos). Faísca de amônio: ponto verde-limão com rastro
  curto e brilho baixo (com brilho de fogo, várias juntas viravam um clarão branco).
- **Desenho dos bichos do E1 com o teto de luz do colêmbolo** (código `CORPO`, "1 = a cor da arte"): na
  lâmina d'água aberta ao céu, a luz chega a ~2× e a arte clara (protozoários, rabditídeo) estourava no
  branco. O J2 e o macho continuam como foram aprovados.

Bancada do E1 (`?cena=e1&exp=<id>`, `sim/bancada-e1.js`), no formato da do J2 (dois copos, tratamento à
esquerda, controle à direita; os botões só enfileiram ações; a medição só lê):
1. `exsudato`: a mesma raiz em agregado úmido × seco; "Chuva forte" molha o seco.
2. `pastagem`: o mesmo biofilme sob uma lâmina d'água, com × sem protozoários; mede o que a raiz
   absorve (em 30 s, uns 290 contra 40).
3. `bacterivoros`: rabditídeos com × sem colônia do outro lado do canal.
4. `seca`: "Secar a esquerda" (tira a água livre) e "Chuva forte".
5. `nitrificacao`: agregado poroso com amônio, arejado × encharcado.
6. `lixiviacao`: nitrato × amônio, com ralo no fundo; "Chuva forte".
7. `desnitrificacao`: a desnitrificante com × sem nitrato, encharcada.
- O agregado da bancada tem as cores de terra da fase (a pintura do J2 não tinha cor para ele e saía
  preto). Na lixiviação, o agregado tem EPS maduro (a chuva não sela a superfície) e canais verticais a
  cada 3 colunas (os macroporos por onde a água desce até o ralo).
- Pincéis do E1 na barra de baixo: água com amônio, com nitrato, com exsudato; bactérias; ameba,
  ciliado, testácea e rabditídeo.
- Testes: `tests/bancada-e1.test.js` (cada experimento faz o que o texto diz, com o controle; livro do
  N, água e nenhum bicho no sólido em todos; determinismo; o livro do N e os protozoários na fase).

### E1 aprovado (07/12/2026)

O Marco aprovou o E1 ("O E1 foi aprovado por mim"), com a Parte A como entregue acima; os pontos
marcados "(confirmar)" ficam como estão. A Parte B do handoff (ácaro, colêmbolo que come, fezes) não
foi feita ainda: vem antes do E2 (decisão do Marco, 07/12/2026: perguntado se a Parte B entra antes do
E2 ou fica para depois, respondeu "Antes"). Antes do E2, ele quer
testar tudo na fase principal, não só na bancada; o que isso pede está na seção seguinte.

## 2026-12-07 — Regra: etapa aprovada vai para a main e funciona na fase

Decisão do Marco nesta data, vale daqui em diante:
- **Toda etapa que ele aprovar vai para a `main`** (e, com ela, para o site publicado).
- **Toda etapa precisa funcionar também na fase**, não só na bancada, com o **painel do mapa levando a
  cada coisa nova** (o "ir" do painel).
- **Cada parada para teste diz o que observar na bancada e na fase.**

Pedidos dele para cumprir isso já no E1 (branch `ecossistema-e1`): o "ir" do painel do mapa leva o
colêmbolo junto com a câmera, até o poro livre mais perto do alvo; um botão "Kit de teste" enche os
órgãos na hora com a carga escolhida; os pincéis de depuração (J2 e E1) também no modo jogo, por um
botão que abre e fecha sem sair do colêmbolo (no celular, sem cobrir os botões dos órgãos nem o
estilingue). Ele autorizou o merge da `ecossistema-e1` (com o J2) na `main`, para ver no site.

### Depuração na fase: "ir" com o colêmbolo, kit de teste e pincéis no modo jogo (feito em 07/12/2026)

- **"ir" leva o colêmbolo.** Cada "ir" dos painéis G4, J2 e E1 move a câmera (como antes) e põe na
  fila uma ação `COL` do tipo `IR` com o alvo; a simulação aplica no tique seguinte, sempre igual (a
  mesma fila, o mesmo lugar). O lugar (confirmar): parte da posição livre mais perto do alvo e procura
  em largura, pelos poros, até `COLEMBOLO.IR_R` (48) células do alvo em cada eixo, a primeira posição
  em que ele **fica de pé**: casco livre, chão firme logo embaixo e nenhuma água na metade de cima do
  casco (água rasa nos pés pode, água funda não). Se o poro do alvo não tem onde ele caiba, a posição
  de pé mais perto em linha reta, até `IR_LONGE` (240). Sem lugar, ele fica onde está e o painel diz.
  Chega parado, virado para o alvo, sem jato nem descarga pendente; morto, volta inteiro (colóforo
  vazio, plastrão com ar). O toque no minimapa continua movendo só a câmera (confirmar). Ele fica no
  modo depuração; o painel mostra "Colêmbolo levado para (x, y), a N células do alvo"; ao voltar ao
  jogo, a câmera vai direto para ele.
- Achado na semente 3: das 151 pontas de raiz viva, 35 estão no solo compacto, sem poro onde o
  colêmbolo caiba por perto; nelas ele chega a pousar a até ~190 células da ponta (por isso o
  `IR_LONGE`). As pontas que estão soltando exsudato vêm primeiro na lista do "ir".
- **Entradas do E1 no painel do mapa** (`src/ui/e1.js`): protozoários ativos (e desencistando),
  protozoários em cisto (e encistando), rabditídeos (comendo, depois nadando, depois enrolados), pontas
  de raiz viva (as que soltam exsudato primeiro) e os lugares com mais amônio e com mais nitrato
  (blocos de 32 × 32 células, os 8 maiores). Tocar de novo no mesmo "ir" vai ao seguinte. A Parte B do
  E1 (ácaro, colêmbolo que come, fezes) não foi feita, então não há entrada para ela.
- **Kit de teste** (botão no modo jogo, na fase e nas bancadas com colêmbolo): enche o órgão na hora,
  pela fila (ação `COL` tipo `KIT`). Colóforo: água ou uma das colônias do arsenal (rizóbio,
  solubilizadora, Pseudomonas, Bacillus, desnitrificante e Trichoderma, confirmar a Trichoderma); o
  Fusarium não entra. Plastrão: ar, metano, fosfina ou CO₂. O que o órgão tinha de outro tipo some.
  Livros (confirmar): a água que entra do nada vai para `adicionada` (e para o colóforo); a que some,
  para `removida`; o gás que entra vai para `criado` (e para o plastrão), descontado o que some; as
  células de colônia não têm livro (como nos pincéis). A colônia do kit tem a cor `KIT_SOL` (255, a
  mesma das colônias dos pincéis). Morto, o kit não faz nada.
- **Pincéis no modo jogo** (botão "Pincéis"): uma lista com os básicos (menos o Lançador) e os do J2 e
  do E1, mais o raio. Com um pincel escolhido, tocar ou arrastar em qualquer parte da tela pinta (as
  teclas ainda movem o colêmbolo); "—" ou fechar o painel devolve o joystick e o estilingue
  (confirmar). Kit e Pincéis abrem num painel à esquerda, abaixo dos tubos (e abaixo da bancada e dos
  botões dos órgãos, se eles estiverem na mesma coluna), com no máximo metade da largura da tela: no
  celular deitado não cobre os botões dos órgãos nem a metade direita (o estilingue), na mesma ideia
  do commit `662aabe`.
- A barra do modo depuração da fase passa a ter os pincéis do E1 junto com os do J2 (uma lista só,
  separada por grupo).
- Testes: `tests/depuracao-fase.test.js` (o kit com cada carga, pela fila, com os livros da água e do
  gás fechando; na fase da semente 3, o "ir" até cisto, rabditídeo, pontas de raiz, bolsão e colônia,
  sempre de pé, dentro da região ativa e nunca no sólido; morto e "ir"; kit e pincéis do J2 e do E1
  pela fila; balanço da água e livro do N fechando; determinismo).
- Para ver protozoário ativo na fase: fora da chuva quase todos estão em cisto. Chuva, ou o pincel de
  água segurado em cima do cisto por cerca de 1 segundo (45 tiques com água a até 2 células), e ele
  desencista e sai andando.

## 2026-12-07 — E1 Parte B: ácaro predador, fezes e a bancada (para o teste do Marco)

Branch `ecossistema-e1`; handoff em `docs/alca-microbiana-e1.md` (Parte B). Sem merge na `main` até
o Marco aprovar. Os números ficam em `params.js` (`ACARO` e `FEZES`), com a regra no comentário;
"(confirmar)" marca o que decidi sem ele. Tempos em tiques (um por quadro, ~60 por segundo).

**B2 (o colêmbolo que come):** decidido pelo Marco no mesmo dia; ver a seção "E1 Parte B2" abaixo.

### B1. Ácaro predador (`src/sim/acaro.js`, `src/render/acaro.js`)
- **Corpo e passo:** o casco é o do colêmbolo (o mesmo disco de raio 4, nunca em sólido). Anda pelos
  poros por busca em largura (chão de qualquer sólido; parede e teto só ásperos), não nada: no casco
  cabem até 2 células de água e nenhuma no centro; molhado, vai para o seco mais perto; caído na água,
  boia e sai.
- **Sente vibração (confirmar):** cada coisa que o colêmbolo faz tem um alcance em linha reta: passo
  72 células, salto 110, pouso 130, tiro 150. O handoff fala em vibração que se espalha pelo sólido e
  enfraquece; ficou um raio por evento (mais simples e barato). Parado, o colêmbolo só é achado
  encostado (a até 12 células: o par I toca nele). Os nematoides que se mexem, a até 40. A explosão,
  de longe (3 vezes o raio dela): ele foge.
- **Agenda:** patrulha devagar (um ponto a 28–56 células pelos poros, trocado a cada 300 tiques; num
  canto pequeno, o mais longe que houver) → vai à última vibração → a até 14 células, para e tateia
  (o par I bate à frente) → presa a até 20 células e 14 tiques tateando: bote (quelíceras abertas).
- **Colêmbolo:** o bote tira 18% de integridade e o prende; preso, ele não anda e leva 12% a cada 15
  tiques; **saltar solta** (e o bote em quem está no ar erra). Morto, o ácaro o come (8 de N entram no
  livro) e fica 900 tiques saciado.
- **Nematoides (confirmar):** pega por qualquer parte do corpo, a até 9 células, e come inteiro (o N
  do nematoide passa para ele); 240 tiques saciado. Sente os que nadam ou comem, de qualquer tipo.
- **Perigos:** ácido encostado tira 1,4% por tique e ele foge; calor acima de 8 a até 14 células, foge;
  chama no casco, morre; explosão arremessa (e fere acima de um limiar); o tiro de ar comprimido o
  arremessa e o deixa 60 tiques atordoado, e ele foge. **Depois de fugir, evita o lugar** (44 células)
  por 900 tiques (confirmar): sem isso a patrulha o levava de volta ao fogo. Morto: de costas por 150
  tiques e o N dele sai em faíscas.
- **Na fase (confirmar os números):** 2 ácaros (o parâmetro vai de 1 a 3), a pelo menos 360 células
  do colêmbolo e 160 um do outro, no chão, abaixo da superfície. Morto um, outro nasce 2700 tiques
  depois, longe de onde o colêmbolo estiver. Fora da região ativa ele fica parado (como os outros
  bichos). Custo medido: ~0,05 ms por tique com os 2.
- **Desenho:** idiossoma e gnatossoma do lote 17 (`assets/sprites/acaro/`, cópia de
  `A2\oficiais\lote17-acaro\`), girados em ângulo reto conforme o apoio (chão, parede, teto) e
  espelhados conforme o lado; gnatossoma aberto no bote, segurando e comendo. Pernas II–IV em linhas de
  1 px com dois ossos e o pé procurando o apoio, passada presa ao odômetro da simulação; par I como
  antena; morto, de costas com as pernas encolhidas. Só desenho.

### B3. Fezes (`src/sim/fezes.js`)
- **Pelota:** 2 × 2 células de matéria orgânica escura e solta (4 tons), no poro atrás e abaixo do
  bicho. Só nasce em ar (nunca dentro de água, gás, sólido ou de um casco) (confirmar); a física faz
  o resto (no ar cai; na água boia, e boiando é chão, como a palha).
- **Ciclo:** cada célula leva 40 de exsudato e a pelota leva o N do bicho em amônio. Molhada, o
  exsudato acorda as bactérias e elas florescem; a matéria orgânica fica (teto médio, como a palha).
- **Ritmo (confirmar):** colêmbolo, uma pelota a cada ~1024 tiques, com 1 de N (entra no livro: vem
  do corpo dele). Ácaro, ~1024 tiques de base, mais 3 pelotas depois de comer um colêmbolo e 1 depois
  de um nematoide, levando o N que ele guarda. Rabditídeo, só depois de comer (48/1024 de pelota por
  bocado de bactérias), perto da cauda, até 1 de N, no mínimo 600 tiques entre duas. **J2 e macho não
  soltam** (estão na raiz ou vivem pouco tempo soltos) (confirmar). Mínimo de 150 tiques entre duas
  pelotas do colêmbolo ou do ácaro.

### Painel do mapa da fase (`src/ui/e1.js`)
- **"ácaros predadores":** primeiro os que estão no bote, segurando ou comendo; depois caçando ou
  tateando; depois patrulhando. O "ir" leva o colêmbolo a 24 células atrás do ácaro (ou ao lugar livre
  mais perto disso), não em cima dele: ali ele ainda não é tocado e dá para ver o ácaro patrulhar. A
  linha mostra os estados e as contas da partida (botes, nematoides e colêmbolos comidos, mortos).
- **"fezes (pelotas)":** as últimas 40, da mais nova; o "ir" vai ao lugar onde a pelota nasceu (ela
  pode ter caído um pouco). A linha conta as pelotas de cada bicho e diz há quanto tempo saiu a última.
- **Pincel "Ácaro"** (modo depuração e Pincéis): põe um ácaro (não perto de outro).

### Bancada da Parte B (`?cena=e1&exp=<id>`)
- **caca:** dois copos com chão de agregado e uma poça funda; as bactérias na parede da poça, logo
  abaixo da beira; quatro rabditídeos nadam até elas. Na esquerda, um ácaro. A poça tem 9 de fundo e o
  solo em volta é encharcado (senão a água afundava no agregado e a poça secava); os nematoides nascem
  com o corpo reto, deitado dentro da poça (na rasa, o corpo de 28 células saía da água).
- **fuga:** o colêmbolo à esquerda e um ácaro na toca, à direita; uma prateleira no meio.
- **defesa:** três baias, um ácaro em cada; botões "Água ácida", "Acender a palha" e "Ar comprimido"
  (o tiro do lançador com a carga de ar). Botões em vez do colêmbolo atirando, para ver as três
  respostas lado a lado (confirmar); na fase, o colêmbolo usa o arsenal dele. A palha é curta (12
  células, no canto): com 22, o calor enchia a baia fechada e ele morria mesmo depois de fugir.
- **comer:** micélio, levedura, Fusarium e uma Pseudomonas, com o colêmbolo (o comer entrou no B2,
  abaixo).
- **fezes:** chão seco; na esquerda, quatro pelotas e um ácaro que acabou de comer; "Chuva" (curta).

### Mudanças em coisas já aprovadas
- **Colêmbolo:** guarda o que fez no tique (`vibra`, para o ácaro), pode ser preso e mordido, e solta
  fezes. Fora isso, igual.
- **Rabditídeo:** solta fezes e pode ser comido; na bancada, a lista aceita o rumo inicial (`ang`); na
  fase, nada muda.
- **Bancadas:** o chão da bancada do J2 (`terreno`) usado no E1 ganha as cores de terra (saía preto);
  funções da bancada do J2 exportadas, sem mudança.

### Testes
`tests/bancada-e1.test.js`: os 5 experimentos novos entram nos testes gerais (cena válida, livro do N
a cada 150 tiques, água, nenhum bicho no sólido, agora com o casco dos ácaros); caça (come pelo menos
2, os nematoides da esquerda somem e os da direita ficam, o ácaro nunca entra na água, solta fezes);
fuga (andando é mordido, saltar solta e não leva mais mordida; parado longe, nenhum bote); defesa
(ácido fere e faz fugir, fogo faz fugir ou mata, ar comprimido arremessa e atordoa e ele sobrevive);
fezes (secas nada cresce; molhadas as bactérias florescem só onde há pelotas); determinismo; na fase,
os ácaros nascem longe do colêmbolo, fora do sólido, e o livro do N fecha.

## 2026-12-07 — E1 Parte B2: o colêmbolo come, gruda e mostra as medidas no corpo

Decisão do Marco (07/12/2026), trazida pela sessão principal: "Gostei da sua ideia pra tirar os
tubos... Quero ela... O comer e grudar aprovado". Branch `ecossistema-e1`; sem merge na `main` até
ele aprovar. Os números ficam em `params.js` (`COLEMBOLO`, bloco do B2, e `FEZES.COR_COMIDA`) e são
todos (confirmar). O desenho do colêmbolo aprovado no J1 ficou guardado no commit `0ac52f6`, antes
das camadas novas.

### Comer (Marco: pelo Aspirar, sem botão novo)
- Mesma tecla (E) e mesmo botão do Aspirar. Encostado numa colônia que a boca come (a até 2 células
  do casco), segurando Aspirar, uma mordida a cada 5 tiques: a célula sai da grade (a colônia some
  aos poucos), a energia sobe e o intestino enche com a cor dela. **O botão vira "Comer"** quando a
  boca vai comer (Marco).
- Rendimento por célula (confirmar): 120; **Fusarium 30, rende pouco** (Marco); colônia do arsenal
  80. Não morde o que não cabe (energia máxima 10000).
- **Arsenal** (Marco): com o colóforo vazio, ou com a mesma colônia e ainda não cheio, o Aspirar enche
  o colóforo como no J2; cheio, ele come e a munição some. Com o colóforo levando outra coisa (água,
  gás ou outra colônia), come direto (confirmar).
- Cada mordida enche as fezes com 20, além do 1 por tique de antes (a pelota sai quando chega a 1024):
  quem come mais solta mais pelotas.

### Energia (medida nova)
- De 0 a 10000; começa em 7000 (confirmar). Gasta 1 a cada 2 tiques (cheio dura uns 5 minutos de
  jogo), 40 por salto e 25 por tiro (confirmar).
- Sem energia, anda à metade e perde 3 de integridade por tique (morre de fome em ~1 minuto)
  (confirmar). Morto e trazido de volta, volta com a energia do começo.

### Grudar (Marco: aprovado)
- Andando (ou voando) com colônia no casco, a cada célula percorrida há chance de 1 em 3 de uma
  célula dela grudar no corpo, até 10 pontinhos (confirmar): a célula sai da grade e vira um
  pontinho da cor dela no dorso.
- Apoiado (chão, parede ou teto), a cada célula andada a chance de cair o mais antigo é n/120 (n =
  quantos ele leva). Cai num lugar livre encostado no casco e volta a ser célula viva da mesma
  espécie e cor, solta: a física a prende no que ela encosta (no vazio, vira detrito).
- **Nada se cria** (Marco): célula de colônia + detrito + pontinhos no corpo se conservam (testado a
  cada tique). O livro do N não muda (as colônias do recife não entram nele).
- **Semeia** (confirmar): só o micélio e o Fusarium, que crescem, começam colônia onde caem (o
  micélio até 60 células; o Fusarium como o que nasce dos esporos). Os outros ficam como célula
  solta.
- Os que sobram **saem nas fezes** (Marco), em volta da pelota (em cima e dos lados). Morto, caem
  todos ali (confirmar).

### As três medidas no próprio corpo (Marco: tirar os tubos)
- Os tubos de hidratação e integridade (gota e cruz, no alto à esquerda) saíram da tela. A arte e o
  código que os desenha ficam no repositório (`carregarTubos` e `desenharTubos`, em
  `src/ui/colembolo.js`). Os botões dos órgãos e o estilingue ficam como estavam. **Sem a barra
  lateral de reserva** (Marco).
- São camadas por cima do desenho do J1 (`medidas`, em `src/render/colembolo.js`), sem redesenhá-lo.
- **Energia = intestino:** uma faixa de 2 linhas pelo meio do tronco (17 células), visível através do
  corpo, que enche da cauda para a cabeça na proporção da energia. Tem as cores do que ele comeu, em
  faixas, com a mais antiga perto da cauda (é a primeira a ser gasta); a parte vazia fica num tom
  escuro fraco. Até 10 faixas; com mais, as duas vizinhas que somam menos se misturam (confirmar).
- **As fezes puxam para a cor da comida** (confirmar): a pelota fica 31% na cor da faixa mais antiga.
- **Hidratação:** cheio, o corpo brilha (reflexo branco e azulado no dorso). Abaixo de 60% fica fosco,
  puxando para um bege baço, e murcha: o corpo achata e a cutícula enruga (ver "murchar mais", na
  seção seguinte). Na primeira versão, abaixo de 40% e de 15% só o dorso afundava 1 e 2 linhas, e
  isso quase não se via no zoom normal.
- **Integridade:** em cada dano (mordida, ou perda de 40 ou mais num tique) o corpo pisca em vermelho
  por 14 tiques. A cutícula ganha de 0 a 6 arranhões, um a cada ~17% perdidos. Abaixo de 30% ele anda
  a 62% da velocidade (confirmar).
- **Pontinhos grudados:** 2 × 2 células na cor da colônia, no dorso. As cores claras ficam um pouco
  mais escuras, para aparecer no corpo branco.

### Painel do mapa e tela
- **Painel do mapa** (`src/ui/e1.js`):
  - "colêmbolo (medidas no corpo)": a linha mostra energia, hidratação e integridade em %, quantas
    vezes ele comeu e quantos pontinhos leva.
  - "colônias que crescem (comida)": as do recife vivas (micélio, Fusarium, mixomiceto), da mais perto
    do colêmbolo.
  - "colônias novas (pontinhos, pedaços)": as que nasceram na partida, da mais nova.
- **Painéis sem os tubos:** Kit e Pincéis abrem no alto à esquerda, abaixo dos botões dos órgãos se eles
  descem até ali. O painel da bancada também começa na borda esquerda.

### Bancada "comer"
- O colêmbolo começa com fome (energia 1000) num chão com micélio, levedura, Fusarium e Pseudomonas
  (do arsenal, maior que o colóforo); o chão vazio da direita recebe os pontinhos que caem.

### Mudanças em coisas já aprovadas
- **Colêmbolo:** o salto e o tiro gastam energia; a fome e o ferimento o deixam lento; os tubos saíram
  da tela. O desenho do J1 não mudou: as medidas são camadas por cima.
- **Fezes:** `soltar` aceita a cor da comida.
- **Recife:** ganhou `semear` (colônia nova a partir de uma célula); o micélio respeita o tamanho
  máximo de cada colônia.

### Testes
Em `tests/bancada-e1.test.js`:
- **Comer:** o botão vira "Comer"; a energia sobe; as colônias somem aos poucos; o intestino fica com
  a cor do micélio; o Fusarium rende menos; o arsenal primeiro enche o colóforo e depois é comido; o
  livro do N fecha.
- **Grudar:** nada se cria, conferido a cada tique; os pontinhos caem adiante; só micélio e Fusarium
  semeiam, e crescem; o livro do N fecha.
- **Energia:** gasta com o tempo, o salto e o tiro; a fome fere; fica lento com fome e quando ferido;
  a mordida pisca.
- **Fezes:** pelotas, e os pontinhos saem junto com elas.
- **Determinismo.**
- **Na fase:** ele come uma colônia do recife e o livro do N fecha.

## 2026-12-07 — E1 Parte B2: a hidratação "murcha mais"

Decisão do Marco (07/12/2026), trazida pela sessão principal, depois do vídeo das medidas, em que o
murchar de 1 linha quase não se via: "O corpo todo achata e a cutícula enruga em listras à medida
que seca; é o que acontece com um colêmbolo desidratado". O fosco fica como estava; o colóforo não
muda. É uma camada por cima do desenho do J1, como as outras medidas (`medidas` e `achatar`, em
`src/render/colembolo.js`). O desenho de antes ficou guardado no commit `b0235c9`.
- **Três níveis de seca** (confirmar os limiares):
  - abaixo de 60% (junto com o fosco): o corpo achata 1 linha; rugas leves, uma listra a cada 4
    colunas do tronco;
  - abaixo de 35%: achata 2 linhas; uma listra a cada 3;
  - abaixo de 15%: achata 3 linhas; uma listra a cada 2, mais escura.
- **Achatar:** o ventre, as pernas, a fúrcula e o colóforo ficam no lugar; o dorso desce. O tronco
  perde, em ordem, a linha de baixo do dorso, uma linha do intestino e a linha de cima, e o intestino
  fica sempre com pelo menos 1 linha à vista. A cabeça perde 1 linha no primeiro nível e 2 nos
  outros, e a base das antenas desce junto. Tudo o que está pintado no corpo (intestino, arranhões,
  pontinhos) achata junto.
- **Rugas:** listras transversais escuras no tronco, com uma faixa clara ao lado (a dobra) nos dois
  primeiros níveis. Sobre o intestino, a força é a metade, para a energia continuar legível. Não
  pegam o colóforo.
- **Conferido no zoom normal da fase** (semente 3, tela 2768 × 1720): 78%, 50%, 25% e 7% se distinguem
  a olho. Entre 78% e 50% muda o brilho, a cor e a altura; de 50% para 25% e de 25% para 7%, a altura
  (4 px a cada nível) e as rugas. O par mais próximo é 25% e 7%.

## 2026-12-07 — E1 Parte B: o site de teste serve a `ecossistema-e1`

Decisão do Marco (07/12/2026), trazida pela sessão principal:
- Até ele aprovar a Parte B, o GitHub Pages serve a `ecossistema-e1`, e não a `main`, para ele testar
  no celular. A troca foi feita pela sessão principal; a sessão da Parte B não mexe na configuração
  do Pages.
- Na aprovação, a `main` recebe a branch e o Pages volta para a `main`.
- Cada push na `ecossistema-e1` vai direto para o site; por isso, **o `npm test` tem de passar antes
  de cada push**.

## 2026-12-07 — E1 aprovado inteiro (Partes A e B); a `main` e o site voltam juntos

O Marco aprovou o E1 inteiro: "O E1 está todo aprovado por mim (Partes A e B: ácaro, fezes, comer,
grudar)".
- As Partes A e B ficam como entregues até o `89f11a1`, com a hidratação "murcha mais". Os pontos
  marcados "(confirmar)" ficam como estão; ele não os comentou um a um.
- O `89f11a1` foi enviado sem `npm test`, a pedido dele. O `npm test` rodou depois, sobre esse mesmo
  commit, e passou (153 de 153).
- Pela regra de 07/12/2026 (etapa aprovada vai para a `main`), e a pedido dele, a `main` avança direto
  até a `ecossistema-e1`, e o GitHub Pages volta a servir a `main`.
- Próximos pedidos dele, nesta ordem, cada um registrado na sua seção quando for feito:
  1. grudar como poeirinha (uma célula grudada, um pixel, espalhado pelo corpo todo);
  2. os itens 1 e 2 das pendências do andar: andar no teto das galerias, e partícula menor que o corpo
     não barra nem serve de degrau. O item 3, orientação do corpo e comportamento, fica para sexta;
  3. câmera para observar no modo jogo;
  4. botão "Voltar ao jogo" visível no modo depuração.

## 2026-12-07 — E1: poeirinha, teto e partículas, câmera para observar e "Voltar ao jogo"

Os quatro pedidos do Marco depois de aprovar o E1 (seção anterior), trazidos pela sessão principal.
Nenhum mexe na orientação do corpo nem no comportamento, que ficam para sexta.

### 1. Grudar como poeirinha (Marco)
- **Um pixel por célula.** Cada célula de colônia grudada é 1 pixel no desenho, na cor da colônia, com
  leve variação de tom (até 14%, fixa para cada célula), sem halo nem brilho. Substitui os pontinhos de
  2 × 2 no dorso.
- **No corpo todo.** São 188 lugares: os 128 pixels do miolo do corpo (sem o contorno escuro de fora),
  6 em cada uma das 6 pernas e 12 em cada uma das 2 antenas. Cada célula tem o seu lugar, sorteado
  pelo número dela, e fica nele enquanto estiver grudada (não pula de um quadro para o outro).
- **Presa ao corpo.** No corpo, o pixel é pintado na textura antes da deformação: acompanha a curva, o
  giro e o espelhamento. Nas pernas e antenas, fica num ponto fixo da linha delas. Quando o corpo
  murcha, a poeirinha achata com ele. As cores claras ficam um pouco mais escuras, como antes, para
  aparecerem no corpo branco.
- **Limite: 40 células** (`PONTOS`, que era 10) **(confirmar)**. Andando sobre colônia, gruda em média
  uma célula a cada 3 andadas; apoiado, cai uma com chance n/120 por célula andada. Esse vaivém se
  equilibra perto de 40, então o limite quase não corta. Com 40 em 188 lugares, cerca de 1 pixel em 5
  é colônia, e o corpo ainda se lê como colêmbolo.
- **Física igual.** Uma célula, um pixel; nada se cria (célula de colônia + detrito + pontinhos, testado a
  cada tique). A dispersão é a aprovada: caem com os passos e pegam onde caem.
- **Biofilme: continua a regra atual. Este ponto segue em aberto.** Só gruda célula de colônia
  (material VIDA: as do recife e as do arsenal). O biofilme bacteriano da raiz e do solo não gruda,
  porque é uma camada (`bio` e EPS), não célula.

### 2. Teto e partículas soltas (pendências do andar, itens 1 e 2)
- **Teto (Marco: a regra do J1 cai).** Da parede, ao chegar a um teto áspero, ele passa a andar nele de
  cabeça para baixo, de qualquer comprimento. Antes, só no beiral de até 10 passos (`BEIRAL`, que
  saiu); agora o beiral é um teto como os outros. Teto liso ou escorregadio barra: ele fica na parede.
  Degraus de até 3 (`DEGRAU`), para cima e para baixo. Teto que some ou molha: ele cai.
- **Controles no teto (confirmar).**
  - Ao chegar, enquanto segura o que segurava na parede, ele segue para longe dela (o caminho de quem
    sobe); S volta para a parede.
  - Depois: A/D (ou o joystick) anda para aquele lado; W segue para onde está virado; S vai para a
    parede de onde veio.
  - Parede à frente: ele para no canto e, com S, desce por ela. Onde o teto acaba, dobra a ponta e
    sobe pela face de fora, se ela for áspera (como o beiral do J2).
- **O salto não agarra o teto (confirmar).** Saltando contra um teto, ele bate e cai, como antes; só
  chega ao teto subindo pela parede.
- **Partícula solta menor que o corpo (Marco).**
  - Partícula é uma peça de células sólidas sem âncora, ligadas entre si (grão, pedrinha, detrito,
    torrão solto), de até 48 células (`PARTICULA`, confirmar), que só encosta em sólido por baixo.
  - Não são partícula: a peça que encosta em outro sólido de lado ou em cima (é parte da parede e barra
    como antes); raiz, corpo de minhoca, mucilagem e colônia; e o solo pintado da fase, que tem
    âncora. Só é partícula o que caiu ou se soltou.
  - Andando no chão, o casco que esbarra nela não a sobe (não é degrau) nem para. Ela sai da grade
    como partícula da física, a mesma das explosões e dos jatos, com um empurrão para a frente e para
    cima (`PARTICULA_V`: 1,25 e 0,875 célula por tique, confirmar). A física a leva: anda, quica, cai e
    volta a ser célula onde pousa. Uma pedrinha de várias células sai em grãos.
  - Vale para o passo no chão; na parede e no teto não mudou nada (confirmar).
  - Nada se cria: as células da partícula se conservam a cada tique (testado).

### 3. Câmera para observar (Marco)
- **Arrastar.** No jogo, a câmera segue o colêmbolo como antes, e o jogador a arrasta para olhar em
  volta. Arrastar é como puxar o solo com a mão.
  - **Computador:** com o botão do meio do mouse, como ele propôs (não houve impedimento). Antes, o
    botão do meio mirava o plastrão, como o esquerdo; agora só o esquerdo mira.
  - **Celular:** com dois dedos. O segundo dedo forma par com o primeiro se pousa na mesma metade da
    tela. Também forma par do outro lado do meio, se pousa a menos de 160 px do primeiro e até 150 ms
    depois dele (confirmar).
  - Só o dedo do par perde o papel: com o polegar no joystick e dois dedos à direita, ele continua
    andando enquanto a câmera desvia. Tirar um dedo encerra o arrasto; o que ficou não vira joystick
    nem estilingue até sair da tela.
- **Limite (confirmar).** O desvio vai até o colêmbolo ficar perto da borda da tela (42% da largura e
  38% da altura a partir do centro), e nunca além da fase.
  - Motivo: a região simulada acompanha a tela, e o mundo fora dela para. Com o colêmbolo sempre na
    tela, ele nunca fica parado sem querer.
  - Para ver mais longe, use o zoom (−).
- **Volta suave.** A câmera recua 12% do desvio por quadro (menos de 1 s). Ela volta:
  - pelo botão "Centralizar", na barra, ou pela tecla C. O botão fica apagado quando a câmera já
    está nele;
  - com qualquer movimento do colêmbolo: o jogador mandá-lo andar (teclas ou joystick), ou ele ser
    levado 2 células de onde estava quando o jogador soltou a câmera (salto, queda, correnteza)
    (confirmar).
- Só desenho: nada entra na simulação.

### 4. "Voltar ao jogo" à vista na depuração (Marco)
- Na depuração, a barra tem todos os pincéis e fica cerca de 3 vezes mais larga que a tela. O botão
  "Voltar ao jogo" ficava no fim dela, fora de vista.
- Agora ele fica preso à ponta direita da barra, em amarelo, com a barra rolada ou não, no celular e no
  computador. A tecla Tab continua alternando os modos.

### Mudanças em coisas já aprovadas
- **Grudar (B2):** os pontinhos de 2 × 2 no dorso viraram a poeirinha de 1 pixel no corpo todo, e o
  limite foi de 10 para 40 (pedido dele).
- **Teto (J1 e J2):** a regra do J1 e a exceção do beiral curto caíram (pedido dele).
- **Mouse:** o botão do meio passou a arrastar a câmera em vez de mirar o plastrão.

### Testes
Em `tests/colembolo.test.js`:
- **Beiral e teto áspero de qualquer comprimento:** num teto de coprólito de 40 células ele anda de
  cabeça para baixo; o teto liso de 10 continua barrando.
- **Teto da galeria:** ele sobe a parede, anda o teto inteiro de cabeça para baixo, vira, para no canto
  e desce pela outra parede.
- **Partícula solta:** com um grão de quartzo de 15 células e um de areia de 4 no caminho, ele passa
  sem subir neles; nada se cria, a cada tique.

Sem teste automático, conferidos à mão:
- a poeirinha, em fotos da bancada "comer", com ele parado, andando e murcho;
- a câmera, em vídeo quadro a quadro na fase;
- o botão, em fotos na tela do notebook e do celular deitado.

## 2026-12-07 — E1: o grudar não desmancha mais o beiral (regressão do `c7531ea`)

Achado pela sessão principal no vídeo do teto: na fase (semente 3), andando para a direita desde o
começo, o beiral da laje clara da superfície se desfazia em grãos brancos e sobrava um pedaço
solto.
- **Comparação.** Mesmo caminho, sem teclado (a entrada "andar para a direita" no mesmo tique), no
  `ac8bc72` e no `c7531ea`, em cópias temporárias.
  - No `ac8bc72` o beiral fica inteiro (507 células sólidas, todas ancoradas): ele para no canto da
    parede, porque o teto comprido barrava.
  - No `c7531ea` sobram 286 sólidas e 122 ancoradas. É regressão.
- **Causa.** Quando o colêmbolo tira uma célula de colônia da grade (grudar, comer ou aspirar),
  `tirarVida` soltava a âncora de tudo em volta, solo incluído (`release`, raio 1).
  - No `c7531ea` ele passou a andar de cabeça para baixo sob o beiral, que tem colônia pendurada
    embaixo, e o grudar (limite agora de 40) leva células dela.
  - O solo do beiral, fino e sem apoio embaixo, solto da âncora, cai. Cada grão que se mexe solta a
    âncora dos vizinhos (o desabamento da fase pintada se propaga), e o beiral inteiro se desfaz.
  - Não foi o empurrão de partícula (nenhum no trajeto) nem a superfície da ponta: com o grudar
    desligado, ou com a correção, o beiral fica inteiro.
- **Correção (menor ajuste).** Tirar uma célula de colônia solta só a colônia vizinha (presa ao que
  encosta, ela fica; solta no vazio, vira detrito, como antes). O solo pintado em volta continua
  ancorado: tirar uma bactéria não é golpe no solo. Vale para o grudar, o comer e o aspirar (comer ou
  aspirar pendurado no beiral também o desmancharia).
- **O que muda no que observar.**
  - No mesmo trajeto, ele anda de cabeça para baixo sob o beiral inteiro até a ponta, contorna,
    sobe por cima e segue para a direita. Não cai mais na ponta: a queda vinha do beiral se
    desmanchando.
  - O grudar continua levando células da colônia do beiral (8 nesse trajeto).
- **Mudança em coisa aprovada (B2):** comer ou aspirar uma colônia não solta mais a âncora do solo em
  volta dela (confirmar).
- **Teste:** em `tests/colembolo.test.js`, "andando sob o beiral com colônia…". Um beiral fino ancorado
  preso a uma parede, com colônia pendurada; ele sobe e anda embaixo dele com o grudar.
  - No `c7531ea` o teste falha ("o beiral se soltou" no tique 81); com a correção, passa.
  - Ele confere também que o grudar levou células da colônia.

## 2026-12-07 — C1 (clima) antes do E2; branch `clima-c1`

Decisão do Marco nesta data: **o C1 vem antes do E2**, porque a água move quase tudo o que já existe
(bactérias, cargas, nematoides, protozoários, bolsões, nitrato, desagregação, Fusarium) e até agora ela
só aparece pelo botão de chuva da depuração ("a água move tudo"). Handoff em `docs/clima-c1.md` (cópia
de `deep-roots-arte\handoff-c1-clima.md`).

**Ordem a partir daqui:** **C1** (clima) → E2 (aliados e patógenos da raiz) → E3 (química e
comportamentos restantes) → planta e safra, juntas → slice vertical. Depois: M6 e desempenho. A queimada
e a irrigação saem do C1 (ficam para depois, como eventos).

Branch `clima-c1`, a partir da `main` (`f90dd0f`). Primeiro a seção 0 (medir o custo por sistema numa
chuva longa na fase), depois a Parte A com a bancada `?cena=c1&exp=<id>` e tudo também na fase, com
parada para o Marco testar. A Parte B só depois da aprovação dele. Durante o teste o GitHub Pages serve
a `clima-c1`; na aprovação, merge na `main` e o Pages volta para a `main`.

## 2026-12-07 — C1, seção 0 (o que pesa na chuva longa) e Parte A

**Seção 0.** Medição em Node, semente 3, região de 832 × 576 (a do computador do Marco: janela de
692 × 432 mais a margem), chuva antiga de 12 gotas por tique durante 8 min de jogo. Sem chuva o tique
custa ~13 ms; com a chuva antiga ele sobe sem parar até ~66 ms aos 8 min. O que cresce é a água solta
acumulada na região (0 → 95 mil células): fluidos 3,5 → 40 ms (a pressão, dentro deles, 1,3 → 14),
água 2,5 → 9, reações 2,4 → 8, ar 0 → 6 (liga quando o gás escapa e não desliga mais), física 1,4 → 3,5;
o resto é pequeno (minhocas 0,2 a 4 ms, sem relação com a chuva). A luz é na GPU e não depende da água.
A causa: na fase a água não tinha saída. Não havia evaporação, a região ativa era uma caixa fechada (a
água não cruzava as bordas), a chuva nascia no alto da região mesmo com ela debaixo da terra e não havia
dreno. Com o C1 (temporal sem fim, mesma medição), na primeira versão: o tique ficou entre 24 e 30 ms;
a água total da fase subiu uns 20% e parou (em ~6 min); a água solta na região ficou em 5 a 6 mil
células. Medido de novo depois dos últimos ajustes da Parte A (a gota escorre por dentro da palha; a
lâmina coberta escoa menos): o tique fica em ~27 a 38 ms (um pico de 50 ms no fim subiu tudo por igual,
até o que não depende da água: é a máquina); a água total sobe ~26% em 8 min e ainda sobe devagar no
fim (~2,5% por minuto); a água solta na região chega a ~24 mil células e não parou. O clima custa ~1 ms.
O que pesa sob chuva são os fluidos (~15 a 18 ms) e o ar (~5 a 8 ms, que não desliga depois de ligado):
é otimização geral, fora do C1; fica anotado para o M6/desempenho. A água que ainda se acumula na
região sob temporal sem fim fica em aberto para a Parte B (ver se para mais adiante ou ajustar a
saída).

**Parte A, escolhas.** As marcadas "(confirmar)" são números de jogo, em `CLIMA` (params.js):
- Chuvas: garoa (gota com 1/5 da água, lenta, 60 s), moderada (45 s), forte (30 s) e temporal (40 s)
  "(confirmar)"; "sem fim" pelo painel. O nível de cada tipo é o `w.rain` que o motor já lê (argila,
  respingo do Fusarium, protozoários).
- A chuva cai em gotas (M3) só na região ativa e só onde a linha de cima dela é céu. Fora da região, e
  onde a região começa abaixo da superfície, a mesma água entra por coluna, pelo topo (modelo de coluna,
  abaixo). A gota que bate na pilha de palha molha o que guarda água e escorre por dentro dela até o
  primeiro vão.
- Fora da região (a fase inteira está na memória, só a região simula): as colunas são varridas a cada
  32 tiques; a água acima da capacidade de campo (75% da capacidade) desce e a que chega ao fundo sai. A
  borda de baixo da região deixa a água passar para baixo (não é mais um piso fechado) "(confirmar)": é
  o jeito barato de a fase inteira ter saída e de quem volta a um lugar depois da chuva achar o solo
  molhado.
- Dreno: as 8 linhas acima da pedra do fundo da fase. A água acima da capacidade de campo sai, com o
  nitrato (conta como lixiviado); o amônio do solo fica.
- Evaporação na primeira célula de cada coluna, de cima, seguindo o sol: sob a palha seca a palha e não
  o solo; à noite quase nada; chovendo, o céu nublado deixa 10% do sol.
- Enxurrada: a lâmina d'água contínua no chão (2 células de fundura ou mais) escorre para fora do corte
  (morro abaixo, o que o 2D não desenha) "(confirmar)"; sob a palha, 1/4 disso. A água empoçada no alto
  da pilha de palha não é enxurrada: desce pelo fluido.
- A raiz bebe: a zona dos pelos (as últimas 70 células do eixo de cada ramo vivo) tira 1 de água por
  célula a cada 15 tiques de dia (à noite, 1/6 disso), até o ponto de murcha (25% da capacidade); conta
  como água absorvida (`ledger.bebida`).
- Dia de 1 min de jogo (1800 tiques) "(confirmar)"; a partida começa às 7h12. A garoa aparece mais
  fraca que a gota cheia.
- A luz segue a hora, como na prévia da planta que anoitece (pedido do Marco: só a cor do céu mudava, e
  no subsolo não se via diferença). Duas partes, só desenho (`luzDaHora`, valores em `LUZ.HORA`): a luz
  que desce do céu (à noite ~10%, azulada; no nascer e no pôr do sol, laranja) e um tom sobre a cena
  inteira iluminada (à noite × 0,42/0,50/0,82, escura e azulada; no nascer e no pôr, quente; ao
  meio-dia, neutro; chovendo, um pouco mais cinza). O tom vale também no subsolo e na aura do colêmbolo;
  no corpo dele, só a metade (continua legível). A emissão (bioluminescência, fogo, ácido) fica fora do
  tom e salta no escuro. A passagem é contínua (sem salto no pôr do sol); a faixa quente dura ~10 s de
  cada lado do dia de 1 min. Os botões de hora do painel C1 ficaram 3h, 6h30 (nascer), 12h, 17h30 (pôr)
  e 21h "(confirmar o quanto escurece)".
- Umidade inicial pelo ponto da safra (`?safra=V0`…`R9`, seletor "Safra" na barra da fase): multiplica
  a umidade do gerador (V0 × 1,17 … R9 × 0,47); o solo encharcado fica como está; sem `?safra=`, a de
  sempre "(confirmar)".
- Os livros fecham: água (a chuva entra em `adicionada`; saem `drenada`, `evaporada`, `bebida` e
  `escoada`; a água em trânsito fora da região conta) e N (lixiviado, escoado, em trânsito). A água que
  some (evaporada ou bebida) deixa o que estava dissolvido na célula; a alça leva o N para a vizinha.
- Na fase: painel "C1" no mapa (botões de chuva por tipo, "sem fim" e hora; as contas; "ir" ao dreno do
  fundo, à superfície com palha e à de solo nu, à boca da galeria da anécica e às pontas de raiz que
  bebem; o custo em ms por tique) e, no modo jogo, a linha "Chuva" no Kit de teste. O controle de gotas
  antigo saiu da fase (continua nas cenas pintadas, sem clima).
- Bancada `?cena=c1&exp=`: `chuvas` (as quatro lado a lado, mesmo solo, com dois bioporos por trecho),
  `manejo` (direto × convencional sob chuva forte, com ralo, sol e enxurrada), `nitrato` (o fundo leva o
  nitrato, o amônio fica), `raiz` (a raiz bebe; controle ao lado; dia e noite) e `longa` (temporal sem
  fim num pedaço de 320 × 192 da fase: a água total e o custo param de subir em ~5 min).

## 2026-12-07 — C1 Parte A aprovada; começa a Parte B

O Marco testou a Parte A no site (a `clima-c1`, commit `fdcc656`) e aprovou: "sim siga". Os pontos
"(confirmar)" da Parte A ficam como estão; ele não os comentou um a um.
- Como no E1, a `main` e o site voltam juntos quando o C1 for aprovado inteiro (Partes A e B); até lá o
  GitHub Pages continua servindo a `clima-c1`.
- Antes da B1, o ponto em aberto da Parte A: sob temporal sem fim, a água ainda se acumula na região
  ativa da fase (ver a seção 0). A B1 põe a chuva para rodar sozinha por vários dias, e o acúmulo
  apareceria justamente ali.

## 2026-12-07 — C1 Parte B: roteiro de safra, minhocas no tempo e recife na água (para testar)

Feita a Parte B inteira, para o Marco testar; o site continua servindo a `clima-c1`. Os números ficam em
`params.js` (`CLIMA.ROTEIRO`, `CLIMA.UMIDADE`, `MINHOCA`, `RECIFE_AGUA`), com o porquê nos comentários.
Os pontos marcados "(confirmar)" são propostas minhas.

### B1. Roteiro de safra e previsão
- Na fase o jogador não controla a chuva: os dias vêm em blocos de 8, sorteados pela semente, cada um
  com um veranico de 3 a 4 dias e, fora dele, 2 a 4 dias de chuva. O tipo sai por pesos (moderada a
  mais comum, temporal raro). A hora segue as chuvas de verão do oeste do PR: garoa de madrugada ou de
  manhã, forte e temporal à tarde. O dia 0 (o da partida) é sem chuva "(confirmar)".
- A previsão mostra hoje e os 4 dias seguintes, no canto de cima à esquerda da fase e no topo da
  bancada do roteiro "(confirmar)".
- A **memória da chuva** (`clima.molhado()`, de 0 a 256) é o quanto o solo da fase está molhado pelo
  tempo. Serve a quem responde ao tempo e não a uma célula: a endógica que aparece, a anécica, o
  recife. A chuva soma; o sol tira cerca de 37 por dia (a moderada deixa ~2/3, que o sol leva em ~4
  dias). A partida começa em 50% vezes o ponto da safra (`?safra=`) "(confirmar)".
- Na bancada o dia é curto (600 tiques). A chuva do roteiro encurta na mesma proporção, e a memória
  segue a mesma conta por dia.

### B2. Minhocas no tempo e micróbios no coprólito
- **Endógica em evento:** fica fora da fase até chover. Depois de uma chuva, com a memória acima de
  38%, ela vem: a tela treme, grãos pulam e cai poeira na borda do lado de onde ela vem, e ela
  atravessa a região e some do outro lado. No veranico, não vem.
- **Água no túnel:** a água de chuva que entra no túnel aberto vai para o intestino e sai no coprólito.
  Antes, o túnel alagado ficava sem coprólito.
- **Anécica e o tempo:** sobe para puxar palha só à noite, com a memória acima de 70%. De dia fica
  parada na galeria. No temporal fica perto da boca. Na seca (abaixo de 43%) desce e fica enrolada no
  fundo até a chuva voltar "(confirmar)".
- **Quando as duas se cruzam:** quando a endógica chega a 280 células da galeria, a anécica desce ao
  fundo e espera. O corpo dela, parado no alto, fechava a travessia, e a endógica ficava presa. Se
  mesmo assim a endógica do evento fica travada 900 tiques fora da região, ela some.
- **Micróbios vivos no coprólito:** a célula de colônia engolida (até 4096 no intestino) sai viva 400
  células adiante no túnel, junto com as da mesma colônia, num torrão (até 400 células, não em fio). A
  carga que ainda agia sai como colônia nova e age de novo; o micélio sai com 60 células para crescer;
  o Fusarium volta a crescer. A biomassa do solo engolida sai repartida nos coprólitos.
- A minhoca é grande demais para uma bancada (a endógica tem ~2300 células de comprimento): ela é
  testada na fase. O painel ganhou "Endógica: chamar agora", "ir" para a cabeça da anécica e os botões
  da memória da chuva (molhada 90%, normal 66%, seca 23%).

### B3. O recife responde à água
- **Tom da água:** molhado (chovendo, ou memória ≥ 78%), normal (≥ 59%), secando (≥ 45%), seco (≥ 31%)
  e muito seco "(confirmar)".
  - Molhada, a colônia volta ao que perdeu e incha pela borda (até 16% a mais), com a cor mais viva.
  - Secando, desincha e perde a cor.
  - Do seco em diante, encolhe pela borda (até 35% das células), e cada célula que sai vira pó
    (esporos).
  - O líquen, a Cladonia e o musgo escurecem em vez de desbotar.
- **Os que crescem durante a partida:** molhados, o micélio, o Fusarium e o mixomiceto crescem dois
  passos por vez (o mixomiceto rasteja mais). Do seco em diante, param.
- **Pilobolus:** de dia, com a memória ≥ 78%, dispara os chapéus na direção da vesícula para o chapéu.
  Na primeira versão disparava a 66%, porque 150 era baixo demais; agora o limite é 200 de 256.
  - À noite o chapéu que falta (disparado ou levado pela chuva) se refaz, se a vesícula embaixo dele
    ainda está viva.
  - Ele só se refaz no ar: onde há água ou detrito, o chapéu nasce falhado e é tentado de novo nas
    noites seguintes.
  - Com pelo menos metade das células no lugar, ele conta como inteiro e dispara.
- **Começo da fase:** a fase começa em 50%, que já é "secando". Se o roteiro começa com veranico (a
  semente 3 começa), o recife perde a cor no primeiro dia e encolhe no segundo, até a primeira chuva
  "(confirmar)".
- **Custo:** na fase, ~0,015 ms por tique.

### Bancadas da Parte B
- `roteiro` (5): um pedaço da fase com o roteiro num dia de 600 tiques e a previsão no topo. Os botões
  "Memória molhada" e "Memória seca" mudam a memória.
- `recife` (6): um pedaço do recife da fase com Pilobolus. Botões: Chuva forte, Veranico, Normal,
  Meio-dia e Noite.
- Minhocas: no painel da fase (ver B2).

### Chuva longa (o ponto em aberto da Parte A)
Com o roteiro, a chuva roda sozinha por dias. Medi de novo o temporal sem fim na fase:
- A água total da região ativa fica estável (~24 a 26 milhões).
- As células de água livre ainda crescem devagar.
- O custo do fim da medida foi tomado com a máquina carregada (outros testes rodando) e não vale como
  número: fica para medir de novo se o Marco notar lentidão na chuva longa.

### Corrigido: a chuva forte levava parte do recife (já era assim antes do C1)
Na bancada do recife, a chuva forte tirava ~1/3 das células vivas, mesmo sem o B3. Na fase (semente
3, região de 832 × 576 em volta de um Pilobolus, chuva forte de 800 tiques), tirava ~20%: na `main`,
antes do C1, 18.919 → 15.194 células.
- **A causa:** os pingos soltam alguma matéria orgânica. Cada célula que se mexe (`Physics.swap`)
  solta as 8 vizinhas pintadas. Por isso a orgânica que caía soltava a do lado e o recife preso nela,
  e o teto orgânico dos poros descascava em cadeia. A colônia sem apoio virava detrito
  (`Physics.vida`), que também caía. Medido na fase: quase tudo o que se soltou foi solto por
  orgânica que caía. Boiar pesava pouco.
- O Marco primeiro deixou para depois e, em seguida, pediu para fazer dentro do C1.
- **A correção:** a matéria orgânica (e o detrito) é leve. Quando cai ou boia, só solta fluido em
  volta, como a água; a areia e os outros grãos continuam derrubando como antes. Os pingos ainda
  soltam o recife exposto na superfície.
- **Na fase, com a mesma chuva:** o recife fica em 18.223 de 18.919 no fim. Ele chega a 19.746
  durante a chuva, porque incha. A orgânica solta é ~1.100 células, contra ~9.900 antes.
- **Na bancada, sem o B3:** 1.477 → 1.471.
- A água livre na região sobe mais, porque os poros não se enchem mais de orgânica solta: na fase,
  2.283 células no fim, contra 1.559.
- O texto da bancada não precisa mais avisar, e o teste do recife volta a conferir que o molhado tem
  mais células vivas que o seco.

### Mudanças em coisas já aprovadas
- **G4:** a endógica não está mais na fase desde o começo; ela vem com a chuva. O `g4.test.js` foi
  adaptado: confere que ela não está lá antes da chuva e que, no fim, some sem deixar células do corpo.
- **Kit de teste:** a fileira "Chuva" continua (é a depuração; o roteiro é o jogo).
- **Desabamento da cena pintada (M1):** o grão que se mexe continua soltando os vizinhos pintados,
  menos a matéria orgânica e o detrito: estes agora só soltam fluido, como a água (ver "Corrigido"
  acima).

### Testes
- `tests/c1b.test.js` (6 testes):
  - o roteiro (determinístico, veranico sem chuva, dia curto);
  - a bancada do roteiro (chove no dia da previsão; a memória sobe e cai);
  - o recife (seco vira pó, molhado volta e incha, o Pilobolus dispara de dia e se refaz à noite);
  - a chuva forte não leva o recife (sem o B3, fica pelo menos 97%);
  - o recife determinístico;
  - a endógica em evento (no seco não vem; chamada, engole uma carga, que sai viva adiante; conserva
    as células; sem pedaço do corpo solto; a água fecha a conta).

## 2026-12-07 — C1 Parte B, B2b: a minhoca reage (para testar)

O `docs/clima-c1.md` foi copiado de novo do handoff: a cópia antiga não tinha a B2b, a B3 por família
nem a Parte C. O Marco pediu as três, nesta ordem, com bancada e fase para cada uma, e parar para ele
testar no fim. Os números ficam em `MINHOCA` (`params.js`): `FARO`, `SENTE`, `FERIDA_*`, `VIBRA_*` e
`TESTE_*`.

### O faro da endógica
- Antes ela só pesava o que estava a ±7° do rumo, nos três pontos que olha à frente. Por isso não via
  uma mancha 90 células ao lado do caminho, nem desviava de um obstáculo centrado nele.
- Agora, a cada 2 s, ela lê em volta da cabeça (até 240 células, em blocos de 16) o que atrai e o que
  repele. O peso cai com a distância até zero:
  - **repele** (até 72 células): químico (grânulo de adubo, calcário, água ácida), bolsão sem ar, solo
    seco (abaixo de 30% da capacidade) e compactado. O calor (chama ou brasa) repele até 120;
  - **atrai** (até 160 células): comida (bloco com metade ou mais de matéria orgânica, palha ou
    coprólito), os fungos que ela come (micélio e leveduras) e solo encharcado (92% da capacidade).
- Para escolher o lado, o faro olha num leque mais aberto (±30°). A curva máxima continua a de antes
  (30° por 100 células).
- O que atrai só conta dentro da faixa dela (de 150 a 520 abaixo da superfície). Sem isso, na fase, a
  palha da superfície a puxava para fora do solo. A matéria orgânica sem ar não conta como comida.
- A luz ela já sentia de longe (G4).
- Pesos "(confirmar)": químico 24, calor 30, sem ar 24, seco 16, compactado 16; comida 32, fungo 32,
  encharcado 24. Com esses, na bancada, ela entra em toda mancha de comida e passa longe de todo disco
  que evita.

### Ferida
- Ácido, calor (60 ou mais) ou explosão encostados no corpo ferem. O corpo é sentido a cada 20 células
  do caminho, dos dois lados, na região ativa.
- Ela contrai (3 s parada), solta gotinhas amarelas de fluido celomático pelos poros do dorso (só
  desenho, como a poeira) e o trecho ferido fica marcado em vermelho-escuro. Anda a 43% até sarar, em
  2 minutos; a marca some aos poucos "(confirmar)".
- A explosão fere o trecho inteiro que alcança, como uma ferida só.
- Nos últimos 15% do corpo, a ferida solta a ponta da cauda. A ponta fica no túnel como matéria
  orgânica e volta a crescer: a cauda inteira em ~2 dias de jogo, um pedaço pequeno em ~20 s
  "(confirmar)".
- O reflexo do J2 continua: ácido na cabeça a faz recuar com muco; atingida de novo depois de 2 s,
  morre.
- A anécica também se fere do mesmo jeito. Ela não sobe para puxar palha se há adubo, calor ou ácido a
  até 60 células da boca.

### Vibração
- Explosão a até 520 células da cabeça, sem encostar, é vibração. Por 50 s a endógica sobe até 50
  células da superfície (a luz pesa só 25%) e depois volta à faixa. A anécica vai para perto da boca
  "(confirmar)".
- Na fase, o tiro de ar do colêmbolo estoura no fim e conta como explosão.

### Bancadas (7 a 10)
- A minhoca é maior que a cena (a endógica tem ~2300 células), então ela entra já adiantada: a ação
  ENDOGICA aceita a altura e o avanço, e o trecho adiantado vem reto. O perfil tem 1152 × 640 células,
  com solo úmido e uniforme (sem os pontinhos de orgânica), para o controle ir quase reto.
- O estímulo vai 220 células à frente da cabeça (ação MINHOCA_TESTE). A simulação acompanha a
  resposta: o desvio quando a cabeça passa pela mancha e quão perto chegou do centro.
- `minhoca-atrai` (7): palha, coprólito fresco, micélio sobre palha ou solo encharcado, numa mancha 90
  células abaixo do caminho. Nas quatro ela entra (passa 70 a 100 abaixo do caminho reto); no
  controle passa 27 abaixo.
- `minhoca-evita` (8): adubo, poça ácida, seco, compactado, bolsão sem ar, fogo ou janela de luz, num
  disco de raio 40 no caminho. Em todos ela passa a 70–95 células do centro, e no fogo não se queima.
  O controle passaria a 27 do ponto, dentro do disco.
- `minhoca-lesao` (9): cabeça ou cauda à vista; ácido na cabeça, ácido na cauda, explosão no meio e
  fogo encostado.
- `minhoca-vibracao` (10): o tiro estoura 260 células acima da cabeça. Ela sobe de 480 para ~60 da
  superfície em ~25 s; sem o tiro, fica a ~500.
- **Na fase:** no painel do C1, "Estímulo à frente dela" e "Ferir" (escolha e botão). O "ir" da
  endógica leva a câmera à cabeça; o estímulo e a ferida só agem na região ativa.

### Mudanças em coisas já aprovadas
- **G4:** na fase, a endógica agora segue a matéria orgânica da faixa. Na semente 3 ela atravessou
  entre 200 e 300 células abaixo da superfície; antes descia até ~500 "(confirmar)".
- **B2** (ainda em teste): a minhoca agora tem bancada; antes era testada só na fase.
- **Custo:** na fase, 12 a 14 ms por tique, igual ao de antes.

### Testes
- `tests/c1b2.test.js` (4 testes):
  - o que atrai a leva para a mancha; o controle não vai;
  - o que ela evita a desvia; o controle passaria por dentro; no fogo, sem ferida;
  - a ferida (ácido na cabeça, explosão larga, cauda que perde a ponta e regenera);
  - a vibração (sobe mais de 300 células, acima da faixa de sempre, sem ferida).

## 2026-12-07 — C1 Parte B, B3 por família: cada recife responde à água do seu jeito

O Marco testou a B2b ("está funcionando... talvez vamos ter que melhorar algumas coisas, mas está bom")
e pediu a Parte C agora, com tudo commitado na main. Os números da B3 ficam em `RECIFE_AGUA`
(`params.js`); o código, em `recife-agua.js`.

### O que cada família faz
- **Líquen e Cladonia.** Molhados, em 1 ou 2 s, o talo vai para o verde da alga (70% de mistura,
  mantendo o claro e o escuro de cada célula). Do tom "secando" em diante, vão para o cinza claro
  (150, 148, 140), qualquer que seja a cor de origem. A ponta vermelha da Cladonia não fica verde nem
  cinza claro: acinzenta como o resto do recife (confirmar). No seco forte, encolhem e viram pó, como
  antes.
- **Musgo.** Do tom "secando" em diante, escurece e enrola as folhinhas da ponta (as células da borda
  com até 3 vizinhas saem do desenho, sem pó), até 25% da colônia. Nos tons molhado e normal, abre
  depressa (6 por vez). A folhinha com água no lugar espera a água sair. O musgo não encolhe em pó.
- **Esporângios e Stemonitis.** Quando secam (o tom passa a "secando"), as cabeças soltam os esporos
  (nuvem escura), até metade da cabeça, 2 células por vez. Voltam com a água.
- **Actinomiceto.** Na primeira chuva depois de o tom passar de "secando" sem chuva, solta a lufada
  (geosmina): 5 células da borda viram pó claro subindo. Só uma vez por seca.
- **Aspergillus.** Do tom "secando" em diante, as cabeças soltam conídios aos poucos (uma célula por vez,
  com chance de 1 em 4), até 40% da cabeça.
- **Mixomiceto (a rede que rasteja).** Do tom "seco" em diante vira esclerócio: os fios finos (até 2
  vizinhas) recolhem, até 47% da rede. O resto fica marrom-alaranjado e para de crescer. Molhado, volta
  e rasteja de novo. Secando, de dia, a até 50 células da superfície (luz), frutifica uma vez por seca:
  até 2 esporângios de pé de 2 × 4 e cabeça redonda de 4 de largura (16 células), cada um pago com
  células da rede (proposta: a matéria passa da rede para o esporângio; confirmar). Maduro 10 s depois,
  se ainda seco, solta os esporos. A rede funda não frutifica (sem luz) (confirmar a fundura de 50).

### A bancada e a fase
- **Bancada** `?cena=c1&exp=recife-familias`: dez recortes da fase (semente 1) em duas fileiras, em volta
  da maior colônia de cada família (a rede: a maior rasa e a maior funda). A luz de cada recorte segue a
  fundura dele na fase (`clima.fundura`). Botões: Chuva (4 s), Secando, Veranico, Normal, Meio-dia,
  Noite.
- Nesta bancada o sol **não** seca a memória da chuva (`clima.fixa`): ela fica onde os botões a põem. Sem
  isso, o dia curto da bancada secava tudo em uns 6 s, e a rede frutificava antes de qualquer botão.
- A chuva da bancada é curta (4 s) e põe a memória em 94%. A chuva forte de 30 s alagava os recortes,
  que não têm por onde escorrer.
- **Fase**: o painel do C1 ganhou uma linha por família (líquen, musgo, mixomiceto, esporângios,
  actinomiceto, Aspergillus), com o estado e o "ir" às colônias dela (as maiores primeiro; as redes,
  as mais rasas primeiro, que são as que frutificam). Os botões da memória ganharam "secando" (51%).
- Conferido na fase (semente 1, cada família em foco): todas respondem, a água fecha, e o tique custa o
  mesmo que antes do B3.

### Do handoff, fica para depois
- O micélio que murcha nas pontas, as leveduras e a Serratia que racham, e o arsenal que alterna brilho
  e fosco não foram feitos.

## 2026-12-08 — C1 Parte C: a água que já está no solo (lagos no subterrâneo)

O Marco pediu a Parte C no jogo e na main, e foi claro: "A C É PRA TER ÁGUA... TIPO LAGOS NO
SUBTERRÂNEO... NÃO UMIDADE APENAS". A primeira versão só tinha o lençol do fundo, e no fundo da fase
quase não há poros (só a galeria da anécica chega lá): não aparecia nada. Os lagos vêm do **lençol
suspenso** sobre o pé-de-grade, onde estão as câmaras e as galerias do horizonte A. Os números ficam em
`CLIMA.LENCOL` (`params.js`); o código, em `lencol.js` e `clima.js`.

### C2. Os dois lençóis
- **Lençol por linhas, pelo nível.** Cada lençol guarda água num número (`s`) e enche linhas inteiras
  quando o que guarda passa do cheio: a linha vai ao máximo que o solo guarda e os poros viram água
  livre (os lagos). Quando o que guarda baixa (FOLGA/256 abaixo do cheio), a linha de cima volta: a
  água livre e o que o solo tem acima da capacidade de campo voltam para ele. Até LINHAS = 4 linhas a
  cada PERIODO = 15 tiques. Proposta: o lençol é plano e sobe por linhas, não célula a célula (custo
  fixo, e a água fecha) "(confirmar)".
- **O do fundo:** o subsolo virtual guarda SUB = 400 por coluna e drena SAI/65536 do que guarda por
  tique, mais SAI_LINHA = 2 por linha encharcada "(confirmar)". O dreno do fundo sobe com ele.
- **O suspenso:** fica em cima do pé-de-grade, sem subsolo. O pé deixa passar PE/256 por tique por
  coluna: 96 no direto, 32 no convencional "(confirmar)". O que passa vai direto para o subsolo do
  fundo (atalho: não atravessa o horizonte B célula a célula) "(confirmar)".
- **Fora da região** (longe do colêmbolo), a água desce pela coluna: o solo fica só com o que cabe até
  a capacidade de campo; o resto passa até PASSA[material]/256 por tique (o compactado, 192; o
  agregado, 768; a orgânica, 1024; a areia, 2048) "(confirmar)". O que não passa enche os poros de
  baixo para cima e, no pé, entra no suspenso. **Na região**, a água das FUNDO linhas logo acima do
  suspenso entra nele (a água livre toda, o solo acima da capacidade de campo em DRENA/256).
- **O bolso embaixo do lago:** a câmara ou a galeria que entra um pouco no pé e fecha embaixo (até
  BOLSO = 16 linhas de ar e depois solo) é o fundo do lago: a primeira linha do suspenso enche o bolso
  junto. Sem isso, a água ficava boiando sobre uma faixa de ar. A galeria que atravessa o pé não
  fecha e fica aberta (por ela a água desce) "(confirmar)".
- **Botões de depuração** (ação LENCOL, reproduzível): sobem ou descem 20 linhas (ACAO). A água que sobe
  vem de fora (`adicionada`, a recarga da paisagem); a que desce sai pelo fundo do perfil.

### C1. O começo
- A partida simula de leve os 8 dias do roteiro antes dela (uma coluna média): a chuva que entra, o pé
  que segura, o subsolo que enche e drena, a memória da chuva. Daí saem a água suspensa, o subsolo e a
  memória da chuva do começo. A matriz abaixo da camada de superfície (que nasce seca, para o torrão
  estourar): no horizonte A, entre A_SECO = 176/256 da capacidade de campo e ela, pela semana; do pé
  para baixo, na capacidade de campo; vezes o ponto da safra "(confirmar)". A água do começo entra no
  livro-caixa como `gerada`.
- Na semente 1: o direto começa com o suspenso em 11 linhas (12 lagos, uns 5.900 células de água
  livre) e o fundo em 6 linhas; o convencional, com o suspenso em 8 linhas (10 lagos, uns 3.800 células).

### C3. Enxurrada pelas laterais e erosão
- Nas duas colunas da borda, a água livre da superfície sai para os lados, LATERAL = 24 por tique.
- A lâmina que escorre (ao menos 3 de fundura) leva, com chance EROSAO = 2/256 por tique, a partícula
  fina embaixo dela (orgânica ou argila), **só nas 2 primeiras linhas do solo** (EROSAO_PROF). Sem esse
  limite, a água que ficava no buraco aprofundava a lâmina e a enxurrada comia a camada inteira
  "(confirmar)".

### C4. O pé-de-grade raso no convencional
- O gerador põe PE_CONV = 10 linhas de compactado logo abaixo da camada revolvida, só na matriz (os
  poros e as galerias ficam abertos). O pé fundo continua nos dois manejos "(confirmar)".

### Bancadas e fase
- `?cena=c1&exp=lencol`: o fundo da fase (as últimas 224 linhas) em volta da galeria que chega ao
  fundo, com um subsolo pequeno. "Subir 20 linhas": a galeria e os poros viram lago; depois o lençol
  desce devagar. "Chuva de cima (sem fim)": o subsolo enche e ele sobe sozinho.
- `?cena=c1&exp=suspenso`: o trecho com mais poros logo acima do pé raso do convencional, nos dois
  manejos. "Suspenso: subir 10 linhas" faz o lago em cima do pé; no "Temporal sem fim", o direto manda
  a água para o ralo do fundo e o convencional segura em cima do pé. Na bancada a água atravessa a
  matriz devagar (na região ela anda pelos poros e por difusão), por isso o botão.
- `?cena=c1&exp=veranico`: a matriz seca de cima para baixo e a partir da raiz.
- **Fase** (`?cena=fase&semente=N`, Tab): o painel do C1 ganhou "a semana antes", "lençol suspenso" e
  "lençol do fundo", com o "ir" aos lagos (os maiores primeiro) e os botões "fundo ±20" e "suspenso
  ±20". "Por onde saiu" mostra a enxurrada pelos lados, a de coluna cheia e as partículas levadas.
- Conferido na fase (semente 1, temporal sem fim, 2.400 tiques): livro-caixa fechado; o fundo sobe até
  70 linhas no direto; o suspenso do convencional enche até a camada revolvida.
- **Como aparece:** lá embaixo a fase é escura, e o lago também: ele aparece na luz do colêmbolo (o "ir"
  o leva até a beira). Na semente 1, o maior fica em x ≈ 1900, sobre o pé (uma câmara de umas 140
  células de largura cheia d'água). Um brilho próprio da água, para ver o lago de longe, fica para o
  Marco decidir.

### Consertos no caminho
- A ação LENCOL entrava pelo laço do pincel (só dentro da região) e, na fase, não fazia nada: agora
  chega uma vez por ação, como CLIMA e HORA.
- As cenas das bancadas novas têm largura e altura múltiplas de P.CHUNK (32); com outra medida, a água
  não andava em parte da cena.

### Mudanças em coisas já aprovadas
- **Fora da região, o poro alagado drena** pela coluna (antes a água livre longe do colêmbolo ficava
  parada). O teste do J2 da G4 alagava um poro fora da região e esperava a água ficar; agora ele mantém
  o poro cheio, como numa chuva que continua.
- **Bancada `manejo` do J2:** "o mesmo trecho" passa a contar agregado e compactado juntos (o pé raso do
  convencional troca um pelo outro).

### Testes
- `tests/c1c.test.js`: a fase começa com a matriz na capacidade de campo do pé para baixo, o suspenso com
  lagos entre a superfície e o pé, os botões sobem e descem, o livro-caixa fecha sob temporal; o
  convencional tem o pé raso e o direto não; a semana antes é reproduzível; as bancadas lencol e
  suspenso; a casca raspada só em cima; mesma bancada, mesma grade.

## 2026-12-08 — B3: a cor do recife só vai embora na seca longa

Pedido do Marco (decisão dele): qualquer dia de sol deixava o recife branco, e ele ficava quase sempre
assim. Agora a cor só vai embora na seca longa, contada em dias seguidos sem chuva.

### O que mudou
- **O tom sai dos dias sem chuva** (`clima.semChuva`, `diasSemChuva`), não só da memória. Normal (cor
  cheia) do molhado até 5 dias; desbotado com 5; encolhe e vira pó com 8; extremo com 12
  (`RECIFE_AGUA.DIAS: [5, 8, 12]`). "Molhado" (incha) só chovendo ou no primeiro dia depois da chuva
  com a memória ≥ `UMIDO` (200).
- **A chuva devolve a cor na hora:** chovendo, o tom é 0 e a colônia é repintada na passada seguinte
  (`PERIODO`, < 1 s).
- **O desbotado é fosco e mais escuro, nunca branco:** novos `BRILHO`/`CINZA` (e os do líquen); o
  líquen vai para um cinza-amarronzado (`CINZA_ALVO [96, 90, 80]`), nunca mais claro que a própria
  célula. Teste: nenhuma cor de tom seco fica mais clara nem mais viva que a cor cheia.
- **Veranico longo no roteiro** (`ROTEIRO.LONGO: [6, 12]`, `LONGO_CHANCE: 128`): a cada par de blocos
  (16 dias), meia chance de um veranico de 6 a 12 dias, com um dia de chuva antes e um depois (a seca
  dura exatamente o sorteado; dois longos nunca se juntam); nunca nos primeiros 16 dias. Em 300
  sementes, a seca mais longa do roteiro é de 12 dias. A previsão mostra "sol (veranico longo)".
- **A fase começa no normal:** no máximo `SECA_INICIO` (2) dias sem chuva contados do roteiro antes
  da partida.
- **Depuração:** ação `SECA` (põe d dias sem chuva). Na bancada parada (`fixa`), o número fica onde o
  botão põe.
- **Bancadas:** em `recife` e `recife-familias`, os botões "Secando"/"Veranico" viraram "Normal (2 dias
  sem chuva)", "5 dias", "8 dias" e "12 dias sem chuva"; no `roteiro`, "Seca de 8 dias". O painel da
  fase ganhou a linha "Dias sem chuva (depuração)" e mostra os dias contados.

### Minhas propostas (confirmar)
- As faixas 5, 8 e 12 dias (o Marco disse "uns"), `SECA_INICIO` 2, `LONGO_CHANCE` 128 por 16 dias e o
  dia de chuva em volta do longo "(confirmar)".
- "Molhado" só no primeiro dia depois da chuva "(confirmar)".
- As cores novas do desbotado "(confirmar)".
- **Muda coisa aprovada no B3:** esporos, conídios, lufada e frutificação esperam 5 dias sem chuva;
  esclerócio, encolher e as redes pararem esperam 8 "(confirmar)".

### Testes
- `tests/c1b4.test.js`: o tom pelos dias (faixa larga do normal, mesmo com a memória baixa); o
  desbotado nunca mais claro nem mais vivo, a média escurece a cada faixa, nenhuma célula branca, a
  chuva devolve a cor numa passada; o veranico longo (6 a 12 dias, cercado de chuva, nunca no começo,
  reproduzível); a fase começa no normal.
- `c1b` e `c1b3` passam a usar os botões novos; o teste dos blocos do roteiro pula o par com veranico
  longo.

## 2026-12-08 — C1 aprovado; começa a P1 (a raiz na fase), branch `planta-p1`

- **C1 aprovado** pelo Marco (Partes A, B e C, com o B3 "a cor só vai embora na seca longa").
- **Lote 22 (planta) aprovado.** Arte em `deep-roots-arte/A2/oficiais/lote22-planta/` (raiz,
  feijoeiro, macro e os motores de prévia em `motor-ciclo/`, que são referência de lógica, não código
  do jogo); o nódulo é o séssil do lote 13 (`lote13-nodulo/`).
- **Safra de ~90 minutos:** o dia do jogo tem 1 minuto (`CLIMA.DIA` = 1800 tiques) e a safra, ~90 dias.
- **Ordem: P1 e depois P2.** P1 = a raiz na fase (esqueleto que cresce, pele do lote 22, nódulos,
  estados, bancada `?cena=p1`); P2 = feijoeiro animado, macro do solo e zoom.
- O pedido está em `docs/raiz-p1.md` (cópia do `handoff-p1-raiz.md`) e o plano da planta em
  `docs/planta.md`.
- Branch `planta-p1` a partir da `main`; o Pages serve a `planta-p1` enquanto o Marco testa.

## 2026-12-09 — P1: a raiz na fase, pronta para o teste do Marco

O que ficou decidido (os valores marcados "(confirmar)" são escolhas minhas, à espera do teste):
- **A planta inteira se desenvolve pelos estágios, desde a semeadura** (pedido do Marco: "a planta
  INTEIRA tem que se desenvolver e pelos vários estágios"). A partida começa no dia 0
  (`RAIZ_P1.DIA_PADRAO`); `?safra=` abre no dia do estágio (`DIA_SAFRA`), com a raiz daquele tamanho. A
  P2 faz a parte aérea pelos mesmos estágios.
- **Germinação** (confirmar os dias): a radícula sai do ponto do colo no dia 0,6 e desce reta pela
  transição até virar a principal; o hipocótilo sobe do mesmo ponto a partir do dia 1,2 e rompe a
  superfície no dia 5 (V1). Acima do chão o colo é só desenho (ponte), a planta sobe para o ar.
- **Engrossamento** (confirmar): um fator por nó do eixo. O hipocótilo engrossa por inteiro (cilindro
  com cúpula, não ovo); a principal pela idade de cada trecho, mais fina quanto mais funda
  (`GROSSURA.LONGE`); a transição liga os dois com o afunilamento da peça; cheio em 30 dias. O eixo
  toma, ao engrossar, as células da base dos ramos que brotaram dele (não as do nódulo nem as da ferida).
- **O gerador não carimba mais a raiz.** Só escolhe o lugar do colo: uma planta por fase (antes eram
  três), perto do meio, longe da anécica, por cima de pouca rede aberta. Lentes de calcário ficam fora
  do retângulo do colo; o sulco (rizóbio e superfosfato) fica dos dois lados, fora da largura do colo.
- **Pontes:** a raiz passa desenhada por cima da rede aberta, colônia, gás, corpo, água com soluto, o
  caminho com folga da validação e o colo acima do chão, sem ocupar a célula (corte de um mundo de três
  dimensões); só o mineral duro (pedra, quartzo, calcário) a para.
- **O recife aprovado não muda:** é semeado antes de escolher o colo, como antes da P1, e a planta passa
  por cima dele. O arsenal fica fora dos abrigos da validação (sem as raízes carimbadas, o sorteio
  chegou a pôr munição dentro de um abrigo) e, se o sorteio não acha o mínimo de uma colônia, varre os
  candidatos com passo largo.
- **Recortes das bancadas:** as bancadas do J2 e do C1 que cortavam a fase "entre as duas primeiras
  plantas" cortam entre as duas primeiras covas da G4 (`covasG4`, o mesmo sorteio de antes): os recortes
  aprovados não mudam de lugar.
- **Morte:** a agenda escolhe na hora a fina mais velha (de ao menos 6 dias e 300 células); com nenhuma
  ainda, espera.
- **Desenho** (render/raiz.js): só a pele do lote 22 (a raiz pintada antiga saiu), sem linha escura nas
  juntas, furos de 1 px tapados antes do contorno; nódulo séssil do lote 13 com a bainha dobrada ao
  longo da raiz; pelos na zona jovem; células de borda soltando da coifa; trecho velho suberizado; seco
  encolhe (fresta de ar em volta) e os pelos murcham.
- **Bancada `?cena=p1`** (sim/bancada-p1.js): recorte 512 × 640 da semente 3 em volta do colo, com 64
  linhas de céu por cima (o painel cobre o alto). Cinco experimentos: crescendo (dia 0, relógio da
  planta ×4, `op.acel`), úmido × seco, nódulos, feridas e Fusarium, bebe e absorve. Os botões são a
  ação `P1` (AGUA, RIZOBIO, FERIR, FUSARIUM), aplicada dentro da simulação. A minhoca quebrando as
  finas fica na fase.
- **Painel da fase:** seção "P1: a raiz" com "ir" para a planta, a ponta da principal, a ponta mais
  nova, nódulos, feridas, ramos secos e mortos.
- **Testes:** os do G4 e o da depuração abrem a fase no dia 14 (`faseOptions(fase, { dia })`, sem mexer
  na umidade); o do J2 escolhe uma ponta que está na grade; o do canal confere só as células que
  continuam do ramo. `tests/p1.test.js` é novo.
- ~~Em aberto: não há arte da semente na escala da fase~~ — errado: a semente existe no ciclo do lote 22
  (desenhada por código no `ciclo_motor.js`); ver a entrada de 10/12.

## 2026-12-10 — Teste do Marco: a semente sai por enquanto; primeiro a forma da raiz

A semente a 1 cm (decisão do Marco) foi feita e entregue no commit `ddde22c`; no teste ele reprovou
("serviço péssimo") e disse que já ia pedir para acertar a raiz antes da semente. O que se mediu:
- **Semente:** na fase ela nunca germinava (qualquer nematoide ou protozoário na área dela travava a
  plântula inteira); ao sair do solo deixava uma cratera de ~81 mil células de ar; frestas de ar atrás
  dela; bichos desenhados por cima; o gancho era a peça reta do colo dobrada (anéis, borda borrada); a
  semente chapada, com faixas de veio de madeira; subida aos saltos depois do V1.
- **Raiz:** as basais de um lado miram todas o mesmo ângulo (`BASAL.alvo` 58 ± 10) e viram um feixe
  colado; encostar ou cruzar outra raiz custa só `OUTRA` = −6 (o que ganha numa célula úmida) e não é
  proibido, então uma cresce sobre a outra; não há repulsão à distância.
- **Nódulos:** na bancada nascem na borda de baixo da tela, metade sob a barra; na fase só com rizóbio
  depositado (não há rizóbio nativo perto da raiz).
- **Fusarium:** a podridão é só uma faixa lilás clara numa lateral; não parece doença.

Decisão do Marco ("pode começar"): **a semente sai da `planta-p1`** (este commit reverte o `ddde22c`; ela
fica guardada na branch `semente-p1`) e volta depois, com as correções. Ordem: a forma da raiz (basais em
leque com ângulo próprio, raízes que se evitam e não se cruzam, laterais em intervalos regulares), depois
nódulos e Fusarium, depois a semente. Antes de pedir teste, imagens da fase dos dias 1, 2, 5, 10 e 20.
Em aberto (decisão do Marco, com as imagens): o ritmo (a principal sai da fase no dia 2 e a janela enche
em ~10 dias de uma safra de 90).

## 2026-12-10 — P1: a forma da raiz refeita (leque, sem cruzar, laterais que curvam)

Primeiro passo do plano aprovado ("pode começar"): a forma do sistema radicular, antes de nódulos,
Fusarium e semente. O que muda (números em `RAIZ_P1`, `params.js`; código em `raizviva.js`):
- **Basais em leque:** cada uma do verticilo sai no seu ângulo (`BASAL.ANGS`) e o mantém como alvo
  (sorteio de ±5, antes todas de um lado miravam 58 ± 10 e viravam feixe), cada uma na sua altura
  (`VERTICILO`, as rasas mais altas) e com o dobro do gravitropismo (0,003): o ângulo resiste à galeria,
  que antes puxava duas basais para o mesmo caminho.
- **Raiz não cruza raiz:** a célula de outra raiz (ou a ponte dela) é obstáculo, como pedra (antes
  `OUTRA` = −6, menos que uma célula úmida). A mãe só é livre nas primeiras Lb + AFASTA + AFASTA_SAI
  células do filho (ele sai de dentro dela).
- **Raízes se evitam à distância:** cada ramo vivo marca em volta uma zona (`AFASTA` por família, mais a
  meia-largura de quem chega, até `AFASTA_MEIA`); cada ponto que a ponta olha ali perde até
  `AFASTA_PESO`. À frente da própria ponta, a marca dela não cobre a de uma vizinha (cada célula guarda
  só o ramo mais perto; sem isso a ponta escondia a vizinha de si mesma, e as finas corriam coladas).
- **Só a fina passa por trás:** cruzando outra raiz de través (seno do ângulo de ao menos
  `POR_TRAS_SEN`), cada ponto ali custa `POR_TRAS` e a fina não ocupa nada (some atrás). A zona da outra
  pesa para a fina só o quanto ela anda ao longo dela (1 − seno²).
- **Filho do lado da gravidade:** se o rumo que o filho vai manter fica do outro lado da mãe (a fina de
  cima de uma basal deitada), ele nasce do outro lado; antes ela tinha de cruzar a mãe e corria grudada.
- **Laterais e finas só curvam para baixo:** o alvo nunca é mais deitado do que o rumo de saída. Lateral:
  sai a 80°, curva até 45 ± 10° da vertical, uma a cada 130–170 células, alternando os lados. Fina: sai a
  70°, curva até 40 ± 15°, uma a cada 100–180, de 120 a 320 células.
- **Sem gancho:** a ponta não deflete para cima (`SOBE` −0,1) e um ramo (fora o eixo) que o desvio vira
  mais de `DESVIO` = 100° do alvo para (antes dava voltas e laços).

Medido no dia 10 (ramos vivos): pares que se cruzam sem nenhuma fina, 0 nas fases 3 e 7 (antes 278 pares
cruzando ou encostando no esqueleto, na fase 3); pares colados (paralelos a menos de 14 células por mais
de 30 nós), 1 na fase 3 e 5 na fase 7 (44 na fase 3 na primeira tentativa). Conferido rodando a fase 3 do
dia 0 ao 20 com tudo (bichos, água, clima), em quadros dos dias 1, 2, 5, 10 e 20 (enviados ao Marco antes
de publicar). Em aberto: o ritmo (decisão do Marco); a dobra da principal na camada compactada é física
do solo (antes era um L maior).

Estado em 2026-12-10: o Marco mandou salvar, publicar e registrar ("depois eu volto nisso, tem coisa mais
importante"). Publicado na `planta-p1` (o Pages serve essa branch). Ao voltar, falta: ele aprovar a forma
pelas imagens (`deep-roots-arte/capturas-p1-forma/`) e decidir o ritmo (minha recomendação: mais lento,
a janela enchendo por volta do V4, dia 24); depois nódulos (rizóbio nativo no colo, a partir do V2; na
bancada, o alvo no meio da tela), Fusarium (lesão marrom no hipocótilo e na principal, com o fungo à
vista) e a semente de volta da branch `semente-p1`, com as correções listadas na entrada acima.

## 2026-12-10 — Colêmbolo V6: o personagem novo e a boca de túnel

Branch `colembolo-v6`; o detalhe está em `docs/colembolo-v6.md`. Decisões do Marco em 10/12/2026.

### Decidido
- **O personagem** é o do laboratório `docs/referencias/colembolo-v6b-laboratorio.html`: poduromorfo
  rechonchudo, de rosto, com um par de cerdas por gomo (encurtando para a cauda), patinhas curtas,
  fúrcula curta que só aparece no salto. Substitui o *Folsomia* de 28 × 9 do J1.
- **Cor: Axolote** (rosa), não o Ardósia: a vegetação quase não tem o tom e os sinais de estado
  (prateado, azulado) aparecem em cima dele.
- **Apertado, ele deita** como no repouso (não afina de pé nas pernas).
- **Boca de túnel:** só com W (ou S), atravessa a boca de até 14 células alinhado à parede; apertando
  para o lado da parede, entra se couber; a boca mais alta vira chão (`COLEMBOLO.PONTE` = 14).
- **O corpo dobra na quina** (a frente segue o modo; a traseira, o rastro do casco).

### Minhas propostas (confirmar)
- O repouso (deitar e fechar os olhos depois de 6 s parado no chão), só no desenho.
- O morto: de barriga para cima, olhos fechados, cor apagada (o desenho antigo do morto saiu).
- O murchar na seca: o dorso desce 10, 20 e 30% (antes: 1, 2 e 3 linhas) e as rugas são sulcos a mais
  entre os gomos.
- Nada do corpo é pintado em célula sólida (encosta e para).
- As antenas para a frente (a outra postura do laboratório, em pé, ficou de fora).

### Testes
- `tests/colembolo.test.js`, "Boca de túnel": bocas de 5 a 14 atravessadas com W; de 15 e 24 viram
  chão; entra apertando para a parede (9 e 12) e não entra na de 7; desce pela de 12 sem cair; parado
  no vão, fica.
- Bancada nova: `?cena=j2&exp=boca`.

Aprovado pelo Marco e levado à main em 10/12/2026.

## 2026-12-11 — Direção: jogo primeiro; a fase da água refeita, orgânica, com os 12 blocos

### O que o Marco decidiu
- **Jogo primeiro, não simulador.** A ciência é opção, nunca veto a uma ideia dele. Sai a regra "nada
  decorativo que possa ser confundido com processo físico ou biológico" (removida do `AGENTS.md`).
- **Formato:** sistemas em dominó com objetivo, à moda do PixelJunk Shooter; a raiz é a peça central,
  parada, ligada à superfície; salvar a raiz abre a fase. Fase montada a partir do objetivo, em grade
  de blocos, cada fase com um tema. **Primeiro tema: a água.**
- **A tarefa da vez fica num arquivo só, `docs/tarefa.md`**, sobrescrito a cada entrega.
- **A fase da água segue o diagrama de 12 blocos** (3 × 4): Entrada, Planta, Lago / Trichoderma,
  Calcário, Barragem / Ácaros, Raiz com sede, Nematoides / Bactéria que faz ácido, Fusarium, Ácido.
- **As galerias têm de existir e ser orgânicas**, como na fase que está no ar, feitas dentro de cada
  bloco ou abertas depois que os blocos estão montados.
- **O ácido forte fere a ponta da raiz; ponta apodrecida é fim de jogo.** A raiz não cresce na fase.
- **Regra nova: o colêmbolo carrega ácido puro.** O lago de ácido fica embaixo à direita, como no
  diagrama; o colêmbolo enche o colóforo na margem e atira no calcário.
- **A raiz da fase é a da P1.** Por isso a branch `agua-a2` junta a `main` e a `planta-p1`.
- O enxame de bactérias atraído pelo exsudato e a minhoca ficam para depois.

### O que foi reprovado nesta data (fica nas branches, não entra)
- `agua-a1`: a cena `?cena=sede`, montada com caixas ("parece gráfico de 8 bit", "tudo extremamente
  artificial", o colêmbolo não descia, e as peças que resolvem tinham ficado para outra etapa). O
  `docs/fase-agua.md` daquela branch não vale mais; vale o `docs/tarefa.md`.
- `lugares-l1`: a luz do recife.

### Em paralelo
- A vegetação aprovada (Lote 24) está sendo levada ao jogo na `vegetacao-v1`, a partir da `main` pura.
  Entra na fase da água por merge, depois de aprovada.

## 2026-12-11 — Etapa A da fase da água (`?cena=agua`), na `agua-a2`

### O que entrou
- `src/sim/fase-agua.js`: a fase de 1.440 × 896 (3 × 4 blocos de 480 × 224) feita pelo `Gerador` da
  fase normal (galerias sinuosas, câmaras, recife, texturas), sem retângulo, sem poço reto e sem a
  faixa de pedra. As zonas de função (lago, gargalo, barragem, funil, tampão, queda, calha, bacia,
  ninho, desvio, transbordo, lago de ácido, margem, toca, colônias-mãe, língua) ficam marcadas numa
  camada própria (`funcao`), e o recife não cresce nelas. A raiz é a da P1, crescida até o dia
  `RAIZ_DIA` (2,25) antes de abrir a bacia; a bacia, a calha e o desvio são abertos em volta da ponta
  da lateral escolhida. Na fase, a raiz não cresce (`parada`). Sem `Clima`, sem minhoca.
- Garantias medidas a cada semente (o gerador tenta outra semente até 4 vezes): lago ≥ 6.000;
  ácido ≥ `ACIDO_MIN`; colônias-mãe ≥ 240; 8 J2; barragem com 10 a 14 no ponto mais fino; tampão com
  6 no ponto mais fino; barragem → ponta ≤ 450; ninho → ponta ≤ 150; desvio a ≥ 60 do ninho.
- `src/ui/agua.js`: mapa com a grade dos blocos, um "ir" por bloco (leva a câmera e o colêmbolo),
  o estado do dominó e o custo do tique; o rótulo de cada peça (nome e uma linha) na primeira vez que
  ela aparece na tela, sumindo em `ROTULO_T` tiques.
- `src/sim/retidao.js`: a medida de retidão (paredes retas de 12 ou mais células).

### Decisões de afinação (minhas; confirmar)
- **Solo seco a 104/256 da capacidade**, mas a margem do lago (10 células) e as paredes da queda, da
  calha e da bacia (4 células) já vêm molhadas: o solo seco bebia 9% do lago parado.
- **Lago com 9.600 células** (era 7.600), para a bacia receber ≥ 3.000 em 900 tiques.
- **Lago de ácido cheio até a metade, com uma prateleira na margem** (3 linhas acima do ácido): o
  motor não reabastece a borda rasa encostada na parede, e o colóforo secava a margem.
- **Aspirar ácido puxa pela superfície** do corpo de ácido (até `ACIDO_CORPO` células ligadas, o mais
  longe da boca primeiro), com alcance `ACIDO_R` = 9. O anel de contato não fere enquanto ele aspira
  ácido (o corpo, sim).
- **A cápsula do colóforo não cria água:** leva a água que saiu dele (`lancarDose`), com o soluto na
  força que tinha. O kit de teste continua criando (como o KIT de água).
- **Ácido grudado no calcário efervesce** (`fizzGota`): antes, a gota grudada no teto era partícula
  e não reagia; atirado de baixo, o ácido pingava sem abrir nada. Agora a gota grudada no calcário
  reage no ritmo `REA_ACID_CA`, o CO₂ sai para o ar da cavidade e a gota sobe para o buraco. Vale em
  todas as fases (antes, nenhuma usava ácido no teto de calcário).
- **Janela de tiro:** embaixo do tampão, o solo entre o calcário e a câmara (até 5 linhas) vira vão,
  para o fundo do tampão ser o teto da câmara.
- **Língua do Fusarium nos dois lados da lateral, até 6 células da ponta** (a tarefa diz "umas 12"):
  os J2 ferem entre 0 e 11 da ponta e o Fusarium só infecta a até 2 da ferida; com 12, a semente 3
  não apodrecia.
- **Podridão com prazo na fase da água** (`PODRE_T` = 2.160 tiques depois da infecção, passo
  `PODRE_PASSO`): o alvo é o que a podridão alcança pela tira; a lateral morre 72 a 80 s depois da
  primeira ferida (sementes 1 a 4). Na fase normal, o ritmo fixo de antes.
- **Partícula solta menor que o corpo não segura o colêmbolo no ar nem na parede** (o empurrão do E1
  agora roda também no voo e no passo de parede).
- **Início:** o colêmbolo começa no chão da câmara da Entrada (não na boca do corredor que desce dela).
- **A galeria "ao lago por cima da água" entra na caverna do lago:** antes ela parava no alto do
  braço do funil, e a parede entre o braço e o lago obrigava a dar a volta pelo fundo da fase (o
  teste de andar mostrou). Agora passa por cima da parede, acima do nível.

### Limites conhecidos
- **A região ativa do jogo é de 640 × 384 a 832 × 640** (segue a câmera). A enxurrada da barragem à
  bacia e o desvio do tampão à bacia só correm inteiros quando a região cobre o caminho da água; os
  testes usam 640 × 576. Fora da região a água para (regra do motor).
- Semente 5: só 1 J2 se fixou em 1.500 tiques e a lateral não apodreceu (os testes são da semente 1;
  2 e 3 conferidas).

### Testes
`tests/agua.test.js`: geração (1, 2, 3), retidão, nenhuma chamada de `caixa`, lago parado e livro da
água, tampão fechado sem enchente (J2 enrolados), enxurrada → bacia, J2 fixos e podridão em 60–90 s,
Trichoderma salva, ácido forte abre em ≤ 600 tiques com a barragem inteira (nenhum J2 acorda),
solubilizadora abre em ≤ 1.800, aspirar ácido na margem, ácaro ataca, partícula solta no voo,
determinismo.

## 2026-12-11 — Etapa A2: o colêmbolo nada na superfície e o tiro de ar vira carga de profundidade

Jogando a Etapa A, o Marco não conseguiu abrir a barragem de cima: o colêmbolo boia por cima da água
(o plastrão o empurra) e a cápsula de ar estoura na superfície. Opções que ele avaliou: esvaziar o
plastrão para mergulhar, ou um tiro que afunde. **Decisão do Marco (11/12):**
- o colêmbolo **nada na superfície**, semi-mergulhado, remando sempre, sem derivar em água parada,
  mais lento que andando; nunca afunda (o plastrão é o que o segura, como o bicho real);
- a cápsula de **ar** do plastrão, mirada para a água, vira **carga de profundidade**: afunda devagar
  soltando bolhas, escorrega pelo fundo até parar e estoura lá (mesma explosão do seco, mesma dose,
  sem botão novo). As outras cápsulas não mudam.
- A barragem passa a abrir por baixo (galeria seca) ou por cima (da água).
Detalhes de afinação e medidas: ver a entrega da A2 abaixo.

## 2026-12-11 — Direção: jogo primeiro; a vegetação aprovada (Lote 24) entra no jogo

### O que o Marco decidiu
- **Jogo primeiro, não simulador.** A ciência é opção, nunca veto a uma ideia dele. Sai a regra "nada
  decorativo que possa ser confundido com processo físico ou biológico" (removida do `AGENTS.md`).
- **A tarefa da vez fica num arquivo só, `docs/tarefa.md`**, sobrescrito a cada entrega. O `AGENTS.md`
  aponta para ele e guarda só o que não vence com a etapa.
- **A vegetação do Lote 24 e a luz dela estão aprovadas** na página de teste ("Ficou bom assim...
  Envie que vou pedir para integrar no jogo"). O material aprovado está em
  `deep-roots-arte\A2\oficiais\lote24-vegetacao\`.
- **Ordem:** primeiro a vegetação e a luz dela no jogo que está no ar; depois a fase da água.
- **Base da vegetação: a `main` pura** (branch `vegetacao-v1`). Nada da `luz-l2`, da `lugares-l1` nem
  da `agua-a1`.
- **As plantas antigas sem peça saem da fase:** sinêmio, Stemonitis, levedura, actinomiceto e a rede
  amarela de mixomiceto. Trichoderma e as colônias do arsenal ficam como estão (são munição).
- **Sem diferença entre a vegetação da superfície e a do fundo**, sem prateleira e sem planta em cima
  de planta. A vegetação responde ao toque.

### O que foi reprovado nesta data (fica nas branches, não entra)
- `lugares-l1`: a luz do recife (luz somada em cima da planta até estourar; planta virando contorno
  apagado).
- `agua-a1`: a cena `?cena=sede` (cavidades em caixa, solo em faixas retas: "parece gráfico de 8
  bit"). A fase da água será refeita dentro da fase gerada, com galerias orgânicas e os 12 blocos do
  diagrama do Marco, numa tarefa própria. O `docs/fase-agua.md` daquelas branches não vale mais.

## 2026-12-11 — Lote 24 no jogo, Parte 1: a forma (branch `vegetacao-v1`)

Pedido do Marco: `docs/tarefa.md`. As peças (`src/sim/pecas.js`) e o gerador (`src/sim/plantas.js`) são
os aprovados, em módulo; o `semearRecife` mantém a lógica dos canteiros (manchas de jardim e de deserto,
o caminho com folga e os abrigos livres) e põe as peças. Decisões tomadas na integração:

- **Cada pixel vira célula `M.VIDA`** com a espécie da parte (a regra de jogo) e a cor do pixel. A cor
  carimbada fica numa camada nova do mundo, `vcor` ((espécie << 24) | rgb); o `tomVida` a usa como base,
  e a seca e o ácido continuam agindo por cima. Cada parte tem também uma cor chapada (`PLANA`) para o
  que nasce sem peça.
- **Sem limite de famílias por tela para a vegetação nova** (o jardim denso da prévia não cabe nele); o
  limite continua para o Trichoderma e os minerais.
- **Minerais** como antes, pelo microambiente (`RECIFE.MINERAIS`, chance por canteiro).
- **Chão plano na largura dos pés**: a planta com haste só nasce onde o apoio é contínuo na largura dos
  pés mais `VEG_PLANO` de cada lado, com degrau de até `VEG_DESNIVEL_HASTE` (1) célula; cada pé encosta
  no substrato. Rasteira: degrau até `VEG_DESNIVEL`, e só ficam as colunas que descem até o substrato
  pelos próprios pixels. Colônia não conta como chão (nada em cima de planta, nem rasteira sobre rasteira).
- **A planta fica com todos os pedaços apoiados** (o tufo de esporângios tem uma haste por pé); a colônia
  antiga continua só com o maior. Pixel sozinho, cortado do resto, sai.
- **Cada tipo em toda zona:** depois dos canteiros, o que faltou numa zona procura lugar (`VEG_GARANTE`
  tentativas, até `VEG_GARANTE_N` por zona), longe de onde a galeria da minhoca vai passar. Exceção
  medida: o fundo da semente 1 só tem paredes curvas, e os pés do musgo (7 a 13 células) não cabem; a
  regra do chão plano vale mais.
- **A galeria da minhoca (G4) anda depois do recife:** a planta que ela corta ou deixa com pé fora do
  substrato sai inteira; a rasteira perde as colunas sem chão; a lista de plantas acompanha as células.
- **A alga não nasce:** a fase gerada não tem água parada (0 células de água nas sementes 1 e 3). O
  gerador dela está pronto para a fase da água.
- **O micélio e o Fusarium crescem por peça rasteira** (`pecaRasteira`), já assentada e girada com o
  apoio, com chance `PASSO_PECA` por passo, procurando a borda em até `PECA_PROCURA` células.
- **A célula viva se liga à vizinha viva também pela diagonal** (`materials.js`, `vida`): as hastes
  desenhadas andam na diagonal, e sem isso a copa cortada ficava no ar. O apoio continua sendo o
  contato direto.
- **Bancadas:** a "recife por família" (C1 B3) gera a fase com a Stemonitis, o actinomiceto e a rede de
  volta (opção `antigos` do `gerarFase`, desenho antigo), para as regras da família continuarem à vista
  e testadas (decisão do Marco: "crie os que faltam"). Na "manejo" (J2) a vegetação sai dos recortes: o
  jardim novo cobria toda a superfície do trecho e a enxurrada não chegava ao solo.
- **Arsenal nos abrigos:** pela decisão do J2 os abrigos não barram o arsenal; o teste do recife agora
  diz isso (antes passava por acaso).
- **A bancada por família escolhe a rede rasa com ar em cima** (pé e cabeça do esporângio): com o
  jardim novo, a maior rede rasa da semente ficou sob um teto e não frutificava.
- **O protozoário que nasce com o centro no sólido** (o anel ajustado numa quina; na semente 3, numa
  Cladonia) é descartado no povoamento da fase.
- **No teste do desbotado (B3), o micélio fica fora da conta de células brancas:** ele é branco no
  desenho aprovado e cresce durante a partida.
- Os testes de forma antiga (árvores, estratos, arquiteturas, cobertura que rareia com a fundura) foram
  reescritos para a forma nova; os de regra ficam.

## 2026-12-11 — Lote 24 no jogo, Parte 2: a dobra (branch `vegetacao-v1`)

- **A dobra é só desenho** (`src/render/plantas.js`): Verlet como em `plantas-verlet.js` da prévia
  (rigidez por tipo, amortecimento 0,12, 6 iterações), empurrada pelos pontos do corpo, das patas e
  das antenas do colêmbolo (`contatoColembolo`, `render/colembolo.js`) ao longo da tangente do apoio.
  O desenho apaga a planta em repouso e pinta a dobrada com a cor das células vivas dela; o mundo não
  muda (o teste confere o mesmo hash com a dobra ligada e desligada). `?dobra=0` desliga.
- Só as plantas com haste dobram; as rasteiras não (como na prévia).

## 2026-12-11 — Lote 24 no jogo, Parte 3: a luz da vegetação (branch `vegetacao-v1`)

- **A peça acesa e o brilho entram no M5** como uma classe própria do desenho (`DRAW.VEG`, 205): a
  vegetação não barra a luz e não recebe relevo; a peça que dá luz emite (brilho sobe até 1,3×, o matiz
  fica) e o bloom sai com a forma dela; o pixel da vegetação não passa de `LUZ.VEG.TETO` num canal,
  para não lavar para branco. Quem acende e os pulsos: a tabela do `LEIA-integracao.md` e o
  `scripts/luz.js` da prévia (`LUZ.VEG`). O conídio, o esporângio e o chapéu acendem só a cabeça (mapa
  por célula feito do carimbo); as rasteiras acendem inteiras.
- **A poça não vem da grade do M5** (`LUZ.VEG.GRADE` 0). Na grade, a luz de uma peça fina virava uma
  casca estreita na face do sólido, estourada com ganho e apagada sem ele ("quase backlighting",
  reprovada pelo Marco). A poça da prévia, com o corte de 5 células no chão, também foi trocada.
- **Decisão do Marco (11/12): o solo é translúcido.** A luminescência ilumina de leve a textura do solo
  em volta, com decaimento longo e suave, como luz ambiente (`render/luzveg.js`). Em cada raio a luz
  perde por célula (solo 7%, pedra e quartzo 15%); raio = tabela × 1,8; curva 0,8 × (1 − u²)^2,5; soma
  das fontes com teto suave 0,9 × (1 − exp(−soma/0,9)); cor com 25% de branco; amostra de 2 × 2
  células presa ao mundo, borrão de 1 amostra, filtrada na tela e somada à luz da cena sem relevo. O
  seletor muda só a força.
- A poça é calculada na CPU, por fonte (um carimbo guardado, refeito quando o chão muda), no máximo
  `POCA_POR_QUADRO` por quadro; a poça nova acende em `POCA_ACENDE` segundos, para a luz não estalar
  ao entrar numa região. Desenho só: não lê nem muda a simulação além de olhar o material.
- Seletor "Luz da vegetação" (0/50/100/150/200%, padrão 100) no kit de teste e em `?luzveg=`; caixa
  "Poça da vegetação" e `?poca=0` para comparar sem a poça. `LUZ.AMBIENTE`, exposição e bloom geral não
  mudaram.
- Tremido da grade de luz, medido com a simulação parada e a câmera andando 1 célula por quadro (vista
  da semente 3 em x 300, y 60; % de pixels cujo brilho muda mais de 2 níveis depois de alinhar o
  quadro, contando fundo em paralaxe e animações, por isso maior que os 6,7% da medida de 11/12):
  `main` 39,5%; `vegetacao-v1` a 0% 40,7%; a 100% 45,7%. A poça é presa ao mundo; o que sobe vem do
  brilho das peças na grade do M5, presa à câmera (limite conhecido, não corrigido aqui).
- Custo da poça na CPU, na vista inicial da semente 3: 3,9 ms por quadro (a casca anterior, 2,1 ms);
  0,35 ms por poça nova, uma vez.
- O Marco aprovou à noite ("perfeito"); o dia talvez precise de ajuste, a ver depois.

## 2026-12-11 — Organização: o que está aprovado

- **A `main` é a única versão oficial** e só recebe o que o Marco aprovou; **o site publica sempre a
  `main`** (o GitHub Pages voltou da `luz-l2` para a `main` em 11/12).
- Aprovado e na `main` em 11/12: a vegetação do Lote 24 (`vegetacao-v1`: forma, dobra e luz).
- **Não aprovado, fora da `main`:** `luz-l2` (luz sem tremor), `lugares-l1` (luz do recife,
  reprovada), `planta-p1`, `agua-a1` e `agua-a2`.
- Cada aprovação nova entra aqui com a data, no mesmo commit que a leva à `main`.

## 2026-12-11 — Luz da vegetação na fase da água: a parede não soma a emissão da planta

O passo "wall" da L2 (`src/render/shaders/luz.js`) somava a emissão de toda célula refeita; a
exceção da vegetação (`LUZ.VEG.GRADE`) só existia no passo da semente, e a borda da parede estourava
perto das plantas. Agora a célula `DRAW.VEG` entra no "wall" multiplicada por `LUZ.VEG.GRADE`, como
na semente. Nada mais muda: a poça (`render/luzveg.js`, igual à da `vegetacao-v1`), a soma `L+=Pv` e
os números de `LUZ.VEG` ficam como estão. A `main` fica como está.

Conferência em `?cena=agua&semente=1`, vista inicial, tique 300, quadros desenhados com o mesmo
tempo: com `?luzveg=0` as imagens antes e depois são iguais pixel a pixel (a L2 intacta). Com a luz da
vegetação, o acréscimo dela à tela cai de 15,1 para 8,0 em média (p99 de 201 para 129, em 0–255), e os
pixels quase brancos de 107.408 para 55.629 (44.784 sem a luz da vegetação).

## 2026-12-11 — O jogo travava no salto

Em `src/render/colembolo.js`, dentro de `pintarColembolo`, a variável da linha d'água da A2
(`let linha`) escondia a função `linha(...)`. No salto a fúrcula aparece e chama `linha(...)`:
"TypeError: linha is not a function". O erro saía de `frame()` antes do `requestAnimationFrame`, e o
jogo parava de vez. A variável agora é `linhaAgua`; a função `linha` e o `pose.linha` ficam como
estão.

Um erro no desenho não para mais o laço em silêncio: `frame()` mostra a mensagem em `#diagnostico`
(e uma vez no console) e pede o próximo quadro mesmo assim.

Teste novo, `tests/colembolo-desenho.test.js`: desenha o colêmbolo no chão, no salto (com a fúrcula),
na parede e boiando. Contra o código antigo, ele falha com "linha is not a function". Na página
(`?cena=agua&semente=1`), saltar no chão e de dentro do lago deu zero erro no console.

## 2026-12-11 — Trichoderma com morfologia (Lote 25)

Saem os dois desenhos antigos do Trichoderma (a pirâmide e a crosta "almofada verde"); entra o do
Lote 25, pelo mesmo método do Lote 24: as peças `tricho-cacho-a/b/c`, `G.trichoderma` (avulso) e
`G.moita_trichoderma`, a haste de comprimento exato (`haste(..., exato)`) e, na dobra, o comprimento
de repouso por segmento. Cacho = `ESPECIE.TRICHODERMA`; eixo = `ESPECIE.TRICHO_EIXO`. Sem crosta nem
tapete em lugar nenhum.

- **Fase normal:** o avulso entra no sorteio do jardim (`VEGETACAO.planta.trichoderma`, peso 2, no
  lugar da pirâmide; a rasteira `trichoderma` sai). A moita tem passada própria, antes dos canteiros,
  só em chão plano de ±`MOITA_PLANO` (32) células (desnível 1): até `MOITAS` (12) por fase, a
  `MOITA_ESPACO` (90) uma da outra. Nos canteiros não havia ±32 plano em nenhum vão. Nas sementes 1 e
  2: 51 avulsos e 9 moitas; 43 e 6. Há mais avulsos que moitas, mas menos moitas que na página
  aprovada, porque o chão plano é pouco.
- **Fase da água:** a colônia-mãe vira moitas. A câmara do Trichoderma não tem ±32 de chão plano (o
  maior trecho do bloco 3 tem 26 células, sementes 1 a 5), e o Marco decidiu: **a moita segue o
  chão**. A moita é uma fileira de pés; cada pé desce ou sobe até o chão embaixo dele (até a altura
  da câmara), com os ramos dele. O pé que bate na parede fica de fora, não a moita inteira.
  `A.MAE_MIN` (240) continua, contado nas células `TRICHODERMA`. Primeira passada: até `A.MOITAS` (4)
  moitas com metade dos pés ou mais, a 40 células uma da outra. Se o cacho não fecha (câmara
  apertada), a segunda põe mais moitas no bloco: até `A.MOITAS_APERTO` (8), a partir de `A.MOITA_PES`
  (2) pés, a `A.MOITA_PERTO` (20) uma da outra.
- **A fase continua a mesma.** A primeira versão (cada pé só achava chão a ±12, e a moita era
  recusada inteira) não cabia na câmara: o gerador sorteava a fase de novo, e a semente 1 saía em outro
  mapa (a moita "no morrinho"), com a barragem e o lago diferentes. Isso derrubava os testes da A2.
  Agora as sementes 1 a 5 saem com o mesmo número de sorteios de antes do Lote 25 (0, 2, 0, 0, 0):
  cacho 267, 241, 316, 282 e 342; 1, 1, 2, 3 e 2 moitas. O Marco viu a do morrinho e preferia aquela,
  mas ela só existe naquele outro mapa; decidiu deixar a da bacia.
- **Aspirar:** o eixo carrega como Trichoderma (como antes). Aspirados os cachos, o resto sem chão
  vira detrito e cai (`vida()`); nada fica flutuando.
- **Cor:** o Trichoderma depositado fica com a cor chapada das plantas (`PLANA`), como as outras
  espécies do jardim.
- **Luz:** o cacho acende pelo sistema da vegetação (`luzveg.js`): cor [110, 235, 165], raio 12,
  pulso de respiração. A base escura e o eixo não emitem. A força pedida era 0,20, mas a trava (a
  moita, com 60 a 80 cachos somados, mais fraca no escuro que uma lanterna de conídios isolada) pediu
  `LUZ.VEG.TRICHODERMA` = **0,03**: pico da poça 115 (a primeira moita-mãe, 387 cachos; a da bacia, 105) e 118 (moita da fase normal), contra
  135 da lanterna. Com 0,20, a moita dava 227. Nenhum outro número de `LUZ.VEG` mudou.
- **Painel** (`?cena=agua&semente=1&painel=1`, "ir" ao Trichoderma, moita na tela, 5 leituras), antes
  → depois: 30 → 30 fps; simulação média 2,3–2,7 → 2,6–2,9 ms; preparo 15–26 → 15–21 ms; GPU luz
  1,31–1,44 → 1,37–1,44 ms; 436 → 368 fontes de luz da vegetação.

## 11/12/2026 — A dose vira forma (aprovada pelo Marco em 11/12/2026)

A dose de colônia do colóforo deixa de ser 8 células soltas.
- **No voo** é pó de esporo na cor da espécie, clareada `CARGAS.PO_CLARO` (0,35).
- **Gruda** na primeira superfície que toca, seja chão, parede ou teto (`particles.js`, `collide`). Só
  assenta (`ASSENTA`) se pousou sem tocar nada. Na água, afunda como antes.
- **Brota** `CARGAS.BROTA` tiques (2,5 s) depois de o primeiro pó grudar. O pó sai e, no ponto do meio
  dele, nasce a forma da espécie. Ela cresce da base à ponta em `CARGAS.CRESCE` tiques (1 s) e fica
  girada pela normal do apoio.
  - Trichoderma: conidióforo `G.trichoderma` do Lote 25, de 8 a 11 de altura (`TRICHO_ALTO`); no teto
    ele pende.
  - As cinco bactérias: a colônia `'dep'` do Lote 27 (`src/sim/bacterias.js`, porte de
    `lote27-bacterias/scripts/bacterias.js`), com o halo da solubilizadora e os fios do rizóbio.
- **Dose repetida** a até `MESMO_R` (6) de uma forma da mesma espécie: o conidióforo é refeito
  `TRICHO_SOBE` (3) mais alto, até `TRICHO_TETO` (18), e ganha um vizinho a `TRICHO_AVANCO` (4 a 5)
  células pela superfície. A bactéria ganha uma colônia ao lado.
- **Avanço do Trichoderma:** a regra de hoje continua. Ele come o Fusarium (e o micélio) encostado em
  qualquer célula dos conidióforos e procura o Fusarium a até `BUSCA_R` (14). Cada passo agora é um
  conidióforo novo, brotando `TRICHO_AVANCO` células à frente pela superfície, a cada
  `TRICHO_PASSO` (48) tiques. O cordão de Fusarium (vivo ou murcho) serve de apoio.
  - O teto é `TRICHO_MAX / DOSE_CEL` = 20 conidióforos por colônia: cada dose de 8 células vale um.
  - O Fusarium comido vira cordão murcho (`ESPECIE.MURCHO`, `#5e4e5a` do Lote 26): fica, apagado, sem
    luz, e não conta para a infecção.
  - A carga esfregada (célula a célula, sem forma) come e cresce como antes.
- **Continuam:** `cargas.marca`, `INIBE_R` e as contas. As células da forma da espécie são a colônia
  que age. O eixo do conidióforo é `TRICHO_EIXO`, aspirado como Trichoderma, como na moita.
- **Dobra e luz:** as formas ficam em `cargas.plantas`; `Dobra.sincronizar` e
  `LuzVegetacao.sincronizar` as pegam a cada quadro.
  - O conidióforo dobra e acende como o da moita.
  - A Pseudomonas emite `LUZ.VEG.PSEUDOMONAS` (0,25), cor [190, 255, 120], raio 11, a colônia inteira.
- **Cor chapada:** as cinco bactérias passam a ser vegetação de cor carimbada (`PLANA`, a cor do
  desenho). As crostas que ainda existem nas colônias-mãe e no recife normal ficam na cor média até
  os commits seguintes trocá-las pelas formas do Lote 27.
- **Dentro d'água:** a dose que afunda brota igual. Cada célula da forma que nasce em água troca de
  lugar com o ar acima da coluna d'água (a água sobe; nada se perde). Assim o colóforo de
  solubilizadora no funil ainda abre o tampão.
- **Avanço por dentro da copa:** a busca do próximo conidióforo anda pelo ar rente ao substrato e
  também por dentro dos conidióforos da colônia; sem isso a copa fechava o caminho e o avanço parava.
- **Teste antigo de conservação (J2 B):** a matéria se conserva no voo e no pó grudado; depois de
  brotar, a forma é maior que a dose (é o pedido), então o teste só cobra conservação até brotar.
- Testes: `tests/dose.test.js`.

## 11/12/2026 — Colônia-mãe da solubilizadora com a placa do Lote 27 (aprovada pelo Marco em 11/12/2026)

Segundo dos 4 commits (dose, colônias-mãe, recife da fase normal, Fusarium).

- A crosta da solubilizadora na câmara dela sai. No lugar entram placas `gera('solubilizadora', …, 'mae')`
  do Lote 27 (240 a 300 células cada), no chão da câmara, do meio para fora (`maesBacteria`).
- Até `FASE_AGUA.MAES` (3) placas, a `FASE_AGUA.MAE_PERTO` (40) células uma da outra, até somar
  `MAE_MIN` (240) células.
- Cada coluna assenta no chão (`colocar`). O pixel que cairia fora da câmara ou fora do ar fica de fora:
  a vegetação do recife já ocupa parte do chão (na semente 5 o chão é quase todo planta). A placa entra
  se ficar com metade dos pixels ou mais, e a base tem de estar sobre substrato.
- O halo da solubilizadora clareia o mineral em volta (só a cor).
- Conferido: as sementes 1 a 5 fecham as garantias no mesmo sorteio de antes (0, 2, 0, 0, 0), com
  384, 270, 267, 242 e 360 células.
- O Fusarium da câmara-mãe muda no commit do Fusarium (Lote 26).

## 11/12/2026 — Recife da fase normal: as cinco bactérias com a placa do Lote 27, sem crosta (aprovada pelo Marco em 11/12/2026)

Terceiro dos 4 commits (dose, colônias-mãe, recife da fase normal, Fusarium).

- O arsenal do recife (solubilizadora, pseudomonas, bacillus, desnitrificante, rizóbio) deixa a
  crosta, a película e a faixa mucosa. No lugar entra a colônia de placa `gera(tipo, …, 'dep')` do
  Lote 27 (20 a 40 células).
- A placa fica centrada no ponto sorteado e gira com o apoio (chão, parede, teto). Cada coluna assenta
  na superfície (`colocar`). A colônia entra como planta nova (`fecha(…, nova)`): fica a parte presa.
- As regras de onde cada bactéria nasce não mudam: a solubilizadora perto do óxido, o rizóbio no sulco
  junto ao colo etc. Os mínimos (`INSUMOS.ARSENAL_MIN`) continuam valendo.
- A solubilizadora clareia o mineral em volta com o halo do Lote 27 (só a cor).
- **Branco só no micélio:** o brilho quase branco do rizóbio no desenho do Lote 27 (`#f6e6de`) sai no tom
  seguinte da paleta dele (`#dcb2a2`), em `colocar` (vale para o recife, a dose e as mães). O desenho
  do lote fica igual.
- `ARSENAL_CROSTA_R` e `ARSENAL_ESP` ficam em params.js sem uso; a limpeza fica para quando o Marco
  pedir. `RIZOBIO_FAIXA` continua valendo como a largura da procura do lugar junto ao colo.

## 11/12/2026 — Fusarium da fase da água: o Lote 26 cresce da câmara-mãe pela galeria até a lateral (decisão do Marco de 11/12/2026, opção 3)

Quarto dos 4 commits. Substitui a instrução anterior de o Fusarium já começar crescido até a raiz.

- **Crescimento:** o `crescer`/`desenhar` do Lote 26 (scripts/fusarium.js), sem o modo raiz, em
  `src/sim/fusario.js` (peças e cores em `fusario-pecas.js`). Saem da câmara-mãe e andam pela
  superfície da galeria (até DMAX da parede), puxados por uma guia (distância pela galeria até a
  língua) dentro de um corredor (o caminho mais curto + `FUSARIO_FOLGA`). Nos primeiros
  `FUSARIO_LIVRE` passos o fungo fica na câmara (enche a colônia-mãe); depois sai.
- **Relógio:** a idade do desenho é a do tique da fase (`FusarioGaleria.idade`), no mundo inteiro, com o
  colêmbolo longe ou perto. Sem ninguém impedir, a ponta pisa na língua em `FUSARIO_CHEGADA` = 8 min
  (params.js, para o Marco regular). A língua de antes se completa em `FUSARIO_LINGUA_T` tiques a partir
  da chegada. A crosta da câmara-mãe sai: a colônia-mãe é o próprio Lote 26 crescido na câmara.
- **Podridão:** a regra não muda (ferida do J2 + Fusarium a até 2; `LINGUA`, `PODRE_PASSO` e `PODRE_T`
  iguais). Antes da chegada nada do Fusarium encosta na ponta, então a ferida espera. Depois da
  infecção o cordão cobre a lateral junto com a frente da podridão (`envolver`, sobre
  `podre.feitas` de raizviva.js), numa rede de losangos.
- Em algumas sementes (a 3) o único caminho pela galeria passa rente ao corpo da lateral, longe da
  ponta. Ali não há ferida (os J2 se fixam na ponta), então não apodrece nada. Proibir essa passagem
  mudava o sorteio da semente 3, por isso não entrou.
- **Como impedir:** Trichoderma ou Bacillus depositados, ou pioverdina, a até `INIBE_R` da frente nova
  cortam ali (a regra de `ambienteFusarium`, mas checada no mundo inteiro); o Trichoderma que come o
  cordão (MURCHO) também corta. O cordão que já existe a até `INIBE_R` de Trichoderma ou Bacillus
  depositados também corta: o avanço do Trichoderma parava com células ao alcance que não encostavam
  nele (o teste "Trichoderma no Fusarium antes da enchente" deixava 2 células da língua junto à ferida).
  A língua cresce como árvore (cada célula da vizinha de onde a frente veio; pedaços separados se ligam
  pela célula mais perto), então a mordida murcha o que está adiante. O que já cresceu adiante do corte murcha (o estado murcho do Lote 26)
  e o resto não cresce. Explosão, aspirar e o colêmbolo comendo só tiram células, como hoje.
- **Água:** nos canais de função (gargalo, funil, calha, transbordo, desvio, queda, lago, ácido) e
  debaixo d'água a frente anda colada na parede, só cordão de 1 célula, sem leque, tufo nem
  esporodóquio. O cordão é pintado na parede sólida encostada (só a cor): a passagem da água não muda.
- **Luz (LEIA do Lote 26):** só a ponta ([255, 140, 215], 0,55, raio 15, pulso de perigo) e o
  esporodóquio ([255, 150, 60], 0,7, raio 18) emitem (`VEGETACAO.FUS_PONTA`, `FUS_ESPORO`). Cordão, leque,
  tufo e murcho ficam apagados. Medido com ?painel=1, semente 1, caminho inteiro crescido e a mesma
  vista (833, 775): 63 → 103 fontes na tela (40 do Fusarium), GPU luz 0,84 → 1,00 ms, simulação
  5,5 → 6,1 ms. O que custava (o mapa do ar refeito a cada passo e a parede repintada) saiu.
- `ESPORODOQUIO` entra em `PLANA` (cor fixa `#d86a1a`): a cor do desenho fica.
- Gerador: a garantia nova "o Fusarium não chega à lateral pela galeria" (o sorteio de novo, como as
  outras). Conferido: as sementes 1 a 5 fecham no mesmo sorteio de antes; chegada em 1.348 a 2.839
  passos do crescimento, caminhos de 1.039 a 2.377 células.
- O teste "tiro de ar na barragem" continua parando antes, em "bacia com 1930" (era 1933 antes destes
  commits; a barragem é do chat). Sem essa linha, a lateral apodrece em 60–90 s com o Fusarium posto
  como já chegado (conferido numa cópia do teste).
- Testes (tests/fusario.test.js): chega em 8 min ± 10% (sementes 1 e 3); ferida antes da chegada
  só apodrece depois dela; Trichoderma no caminho murcha o trecho adiante e o resto não cresce. Os
  testes da A2 que usam a podridão põem o Fusarium como já chegado (`sim.fusario.chegar`).

## 11/12/2026 — Lago vivo, Parte 1: o nematoide caçador do Lote 28 (aprovado pelo Marco em 11/12/2026)

- Bicho novo da fase da água (não é o J2 da raiz): `src/sim/cacador.js` (simulação) e
  `src/render/cacador.js` (desenho), com os números em `LAGO_VIVO.CACADOR` (params.js). A arte é a
  forma "jogo" do Lote 28 (31 × 5, corrente de 10 elos), copiada para `src/render/cacador-dados.js`:
  contorno de 1 px refeito na tela com os dois tons alternando a cada célula (o dente e a ponta
  hialina sem contorno), recheio translúcido sobre o fundo, versão seca no secando. A versão "perto"
  (61 × 9) não entra.
- Os 5 estados do LEIA: nadando (onda de 1 ciclo a cada 1,2 s), arrancada (quase reto, 34 células/s,
  até 0,5 s), grudado (o corpo pende do dente e ondula), secando (textura seca, enrola em C e cai) e
  estourando (os 3 pedaços de 0–35%, 35–70%, 70–100% se afastam girando; quem estoura é a Parte 2).
- Nadando e na arrancada o corpo vai pelo caminho da cabeça (o rastro guardado na simulação), não
  reto atrás dela: assim ele fica na água por onde a cabeça passou (reto, o corpo de 31 células saía
  da água perto da superfície). Grudado, o corpo pende; com o fundo ou a parede no caminho (o
  colêmbolo afundado no braço raso), o desenho deita o corpo para o lado com menos sólido.
- Nasce só na água do lago: o grupo (6 a 10, pela semente) no braço oeste, a primeira água a que o
  colêmbolo chega, e 2 a 4 no corpo do lago; a ≥ 6 células da superfície, com 3 de água em volta.
  O gargalo e o funil nunca têm caçador (nem nascem lá nem nadam para lá): o funil é o corpo de água
  sem caçadores. O sorteio usa o hash da semente, não o gerador: as sementes 1 a 5 fecham no mesmo
  sorteio de antes (1 a 5: 10, 12, 13, 12, 11 caçadores). "Caçadores" entra no painel "ir" (fora da
  grade dos 12 blocos).
- Caça: sente o colêmbolo na água pela vibração do ácaro (`ACARO.VIBRA`; nadando conta como passo,
  boiando parado só a 20 células), vai até ele a 13 células/s e, a 14 células do ponto livre, dá a
  arrancada. Sem chegar mais perto por 1,5 s (parede no caminho), desiste e descansa 3 s.
- Gruda pelo dente num ponto do casco abaixo d'água: 8 pontos na elipse 12 × 6 em volta do centro
  (barriga e lados; os de cima só ficam submersos quando ele já boia fundo), a ≥ 5 células (quadras)
  um do outro. Até 8 grudados (o Marco viu até 8 no teste; quanto mais, maior o dano).
- Cada grudado pesa: a linha d'água no casco sobe 4 células (boia mais fundo), o empuxo submerso cai
  56/256 e o nado 40/256; com 4 ou mais ele afunda. Cada um suga 2 de integridade por tique (com 8,
  uns 21 s até morrer; com 1, uns 2,8 min). Medido: com 3 ele ainda boia, com 4 vai ao fundo.
- Não sai da água sozinho. Grudado sem água a até 2 células: em 5 s seca e cai (o secando), e some.
- Luz só no intestino: os pixels dele vão acesos e cada bicho é uma poça de luz `[255,160,90]`,
  força 0,45, raio 9, respirando devagar (fontes que andam, em `render/luzveg.js`); a luz não tinge
  o desenho. A medida com ?painel=1 (lago com algas e 10 caçadores na tela) fica para o fim da Parte 4.
- Testes (tests/cacador.test.js): onde nascem; as mesmas ações dão o mesmo resultado; grudam,
  pesam, afundam com 4 e sugam; com 3 boia mais fundo e com 4 afunda; grudado fora d'água seca em ~5 s.

## 11/12/2026 — Lago vivo, Parte 2: a defesa do colêmbolo (aprovado pelo Marco em 11/12/2026)

- Teclas: C já centraliza a câmera, então limpar ficou no **V** (segurado); a muda no **X**. Os dois
  têm botão de toque ("Limpar", segurado, e "Muda"), só na fase que tem caçadores. `LAGO_VIVO.DEFESA`.
- Limpar: fora d'água (nada de água no casco), segurando, a perninha derruba um grudado a cada 12
  tiques (0,4 s), o último que grudou primeiro. O derrubado cai (estado novo `SOLTO`, desenhado se
  debatendo); caiu na água, volta a nadar (3 s sem caçar); no seco, seca (o arrasto até a água é a
  Parte 5). Na água, limpar não faz nada.
- Muda de emergência: a pele (uma cópia pálida e translúcida do colêmbolo daquela hora) fica 6 s no
  lugar com todos os grudados; os caçadores a até 60 células dela vão para ela em vez do colêmbolo.
  Custa o ar do plastrão (zera; na superfície ele volta a encher como sempre, 1 por tique) e só muda de
  novo depois de 20 s. A pele some e os dela voltam a nadar.
- O tiro de ar estoura (estado estourando) os caçadores livres a até o raio da explosão
  (`EXPLO_RADIUS`); os grudados ficam (a explosão feriria o colêmbolo).
- Espoleta de contato: a carga de profundidade estoura também quando passa a até 2 células de um bicho
  (o caçador, pela cabeça e pelo caminho do corpo; o nematoide, o protozoário e o ácaro, como em
  `bichoEm`); o colêmbolo não conta (ela sai dele). A regra de estourar parada no fundo continua.
- Testes (tests/defesa.test.js): limpar derruba 3 em ~1,2 s e no seco eles secam; na água não limpa;
  a muda leva os grudados, esvazia o plastrão, a pele atrai, espera 20 s; o tiro estoura no raio e
  deixa os grudados; a carga estoura no caçador, antes do fundo.

## 12/12/2026 — Os três tiros do colêmbolo, cada um com a sua cara (pedido do Marco de 12/12/2026; substitui as escalas de lançador 1 e 2)

O espetáculo é só desenho; a matéria de cada tiro é a de sempre (decisão do Marco: "é visual... efeito
espetacular sem massa"; as sementes que colonizam continuam as mesmas). As partículas de desenho
(`src/sim/desenho.js`) andam pelo mundo de verdade a cada tique (batem na parede, no teto e no chão,
grudam, escorrem, pingam, quicam), mas nunca o escrevem: não entram no livro-caixa, não reagem, não
molham, não colonizam e não gastam vaga nem número de série das partículas de verdade. Elas enxergam a
água, mas não a empurram: a gota de desenho que cai numa poça se mistura (some), sem fazer onda.

- **Efeito quente** (`EFEITO_QUENTE`): o de antes do tiro de ar (brasas, carvões com rastro curvo,
  clarão), guardado com nome próprio, com cor e tamanho por parâmetro (`desenho.quente(w, x, y, cor,
  tamanho)`). As brasas ficam na cor dada, nunca brancas; não acendem nada. O clarão dele tem duração,
  raio e cor próprios (luz.js: `uFlashCor`). Usado na explosão de esporos; reservado para o gás
  inflamado e a barragem rompendo (depois).
- **Tiro de ar, fogo de artifício** (`TIRO_AR`; Marco, com a imagem do Noita: "parece um fogo de
  artifício"): a receita é a dos fogos do Miguelito (`Miguelito-e-o-feij-o`,
  `src/render/physics-particles.js`, `fireworks`). No impacto, 64 faíscas e 8 brasinhas saem em
  estrela, 1,5 × mais abertas na horizontal, freiam forte e pairam caindo em arco; rastro contínuo
  pelas últimas 16 posições, da cor da ponta ao vermelho e ao marrom, nunca preto (Marco). Os pedaços
  de verdade da cratera voam incandescentes (ponta laranja esfriando, rastro de até 14 células) só no
  desenho; quantos são e como caem não muda. A poeira branca da explosão saiu (`P.EXPLO_DUST` = 0,
  pedido do Marco); o clarão da explosão ficou como era (Marco: "deixa como está"). Energia, raio,
  dano e a carga de profundidade não mudam. Tentativa reprovada: as faíscas só para os dois lados
  ("franja de cachorro").
- **Água** (`ESPIRRO`): a dose de verdade sai como hoje, em jato. Junto, só desenho: um leque largo
  na boca; onde o tiro bate, 250 gotas se abrem como tinta jogada (rente à superfície para os dois
  lados, parte contra ela e parte para fora); ricocheteiam uma vez e escorrem. Vivem 1 a 3 s.
- **Ácido** (`ESPIRRO`, `ACIDO_*` e `CAMPO_*`; Marco: "cara de líquido, não poeirinha; coeso"; "bate
  e volta na direção contrária de onde bateu"): onde a cápsula bate, 180 gotas de desenho voltam da
  superfície na direção refletida do tiro, num cone de ±0,4 rad, juntas no começo (lâmina) e se
  afastando (dedos, gotas). O desenho não pinta gota por gota: cada gota soma no campo uma mancha
  esticada pela velocidade e só se pinta onde o campo passa do corte (metaballs, a técnica de líquido
  de partículas dos jogos e da computação gráfica): perto, as gotas se fundem com borda lisa; longe,
  afinam e se partem; as gotas vão em 6 dedos (a lâmina se rompe em dedos) e poucas rápidas na frente
  com o grosso lento atrás, para o jato esticar em vez de inchar. O ácido anda em meia velocidade (o
  Marco aprovou o vídeo em meia velocidade). Junto com a massa saem 110 respingos soltos num leque
  largo, e a massa vai soltando respingos para trás no voo; cada respingo é uma gotinha com rastro
  curto, do lilás ao violeta escuro, nunca preto (Marco: "tem que ter partícula junto com a massa").
  Sombra pela forma da massa (borda de cima clara, de baixo violeta escuro). A gota
  é viscosa como a de verdade (gruda, pinga do teto, escorre na parede) e no calcário solta bolhas de
  desenho sem gastar calcário. Reprovados antes: gotinhas soltas ("poeirinha"), fitas com rastro
  ("faixas", "quadrado") e bolotas soltas ("espuma").
- **Bactéria e fungo** (`ESPOROS`): a dose de verdade (8 células) gruda onde bateu e vira a forma,
  como hoje. Onde ela bate: o efeito quente na cor da espécie (tamanho 0,25) e 500 grãos que voam até
  ~30 células e pintam chão, parede e teto; a tinta fica ~9 s e apaga no último ~3 s. Aqui e ali a
  tinta vira um brotinho de 3 a 5 células (só desenho).
- **Gás**: sem mudança.
- Saíram as bolhas de desenho da versão 2 em cada efervescência de verdade (centenas por tiro, todo o
  canal ficava branco) e a baforada de desenho do gás.
- Testes (`tests/desenho.test.js`): ligado ou desligado, o mundo fica idêntico e o livro fecha (com os
  três tiros e uma explosão); num canal de 16, o espirro de água toca as duas paredes e o teto; o ácido
  que bate na parede volta para o lado de onde veio; a gota de ácido de desenho no calcário efervesce e não gasta calcário; a explosão de esporos
  pinta chão, paredes e teto até ~30 células e some. Nenhum teste existente mudou de número.
- Painel (fase da água, semente 1, tampão; 3 tiros de cada tipo e 1 explosão do lançador, cada um numa
  cena nova, 240 tiques; pico de partículas de verdade / pico de desenho / tempo da simulação):
  ácido 366 / 0 / 4,8 s antes, 366 / 554 / 5,0 s depois; água 123 / 0 / 2,9 s antes, 123 / 530 / 3,2 s
  depois; Trichoderma 8 / 0 / 2,6 s antes, 8 / 2.545 / 2,9 s depois; ar (3 tiros) 4.956 / 0 / 2,8 s
  antes, 1.056 / 44 / 3,2 s depois; explosão do lançador 1.878 / 0 / 2,7 s antes, 578 / 13 / 2,9 s
  depois. O teto do desenho é 16.000.

## Em aberto

- Nome do jogo e do repositório (o atual tem um "a" repetido).
- ~~Partida com fim (ciclo da cultura) ou descida infinita.~~ Decidido no plano v2: safra com fim.
- Parte aérea na primeira versão: só visual ou com a ação da palhada.
- Elenco final de organismos (E4).

## 2026-12-12 — Vegetação com estrutura de ecossistema na fase da água (Lote 30, branch `agua-a2.1`)

- O Marco aprovou o esquema no simulador da A2 em 11/12 ("sim, aprovo"). Em 12/12 ele pediu: "No final, ele vai
  na fase da água. Só que eu não quero estragar ela", e depois: "Não era o tempo todo para fazer a cópia para eu
  olhar e aprovar?". Por isso o esquema foi feito na cópia `agua-a2.1`, para ele olhar e aprovar; a `agua-a2`
  não foi tocada. Referência: `deep-roots-arte\A2\oficiais\lote30-ecossistema\` (eco.js e HANDOFF-jogo.md).
- Só o gerador (`recife.js`, `ecoCanteiro`; números em `ECO_VEG` no params.js). As formas das plantas não mudam.
  Ele vale só na fase da água: a fase normal chama o recife sem a opção `eco` e fica como estava.
- Como funciona: cada canteiro de jardim ganha uma dona, uma companheira e às vezes um acento. A moita tem a
  matriarca no meio e as médias e os brotos em lados alternados, com o porte caindo. O tapete de rasteira vem a
  cada 5 bases. A luz é por porte (0,3 / 0,6 / 1,0). Os canteiros de deserto ficam como eram.
- Causa: matéria orgânica, palhada, canal de raiz morta e parede úmida pesam ×2,5 os decompositores no sorteio da
  dona. No simulador só havia matéria orgânica; as outras três causas são novas. "(confirmar)"
- Fora do sorteio de donas e tapetes na fase da água: o Trichoderma e o Fusarium. Eles só existem no bloco deles
  e o resto é tirado depois do recife; um jardim de Trichoderma fora do bloco ficaria vazio. "(confirmar)"
- As câmaras-mãe ficam sem jardim. Sem isso, a colônia-mãe da solubilizadora caía de 384 para 243 células na
  semente 1 (o mínimo é 240).
- `?veg=antigo` volta à vegetação do Lote 24, na mesma semente, para comparar.
- O mapa da fase (sorteio, peças, lago, ácido, barragem, tampão, J2, caçadores) sai idêntico nas sementes 1, 2 e
  3. As colônias-mãe na semente 1: Trichoderma 267 → 371, solubilizadora 384 → 399, Fusarium 466 → 336 (o
  mínimo é 60).
- Medidas (sementes 1, 2 e 3):

  | Medida | Resultado |
  |---|---|
  | Dona ≥ metade nos jardins com 5+ plantas | 31/31, 11/11, 12/12 |
  | Vizinho mais perto com outra dona | 88%, 88%, 86% |
  | Matriarca no meio e porte caindo | todas as moitas |
  | Todas as 6 donas aparecem | sim |

## 2026-12-12 — As árvores do Lote 29 entram com o ecossistema (agua-a2.1)

- O Marco sentiu falta delas ("a árvore azul, com as bolinhas azul na ponta, e o outro que parece um cabinho meio
  curvo") e disse: "Nunca pedi para fazer merda de entrega separada. Era tudo a mesma coisa." As árvores entram
  junto com o ecossistema.
- Sinêmio v2, Stemonitis e Phycomyces, com o desenho do Lote 29. As peças estão em `pecas.js`; o gerador, a haste
  grossa e a copa como uma fonte só, em `plantas.js`. Comparadas com o oficial do Lote 29: 708 de 708 iguais. As
  5985 plantas do Lote 24/25 comparadas saem iguais, pixel por pixel.
- Espécies novas: ARV_SINEMIO 38, ARV_STEMONITIS 39 e PHYCOMYCES 40, com a cor carimbada. O sinêmio e o Stemonitis
  antigos (15 a 18) ficam como estavam, para as bancadas.
- No ecossistema elas são donas como as outras. O porte vem com a semente (velha, adulta, jovem, broto): a mais
  alta que cabe é a matriarca. Luz do lote: sinêmio 1,6 (raio 50), Stemonitis 1,1 (40), Phycomyces 0,7 / 0,5 /
  0,3, sempre vezes o porte. Rigidez na dobra: 0,40, 0,30 e 0,20.
- Dobra: o nó que entra na rocha volta na direção do repouso, e não mais pela normal. É a correção do Lote 29
  ("no jogo, vale levar as duas regras para todas as plantas"). A outra regra, a planta só entrar inteira em ar
  livre, o jogo já tinha.
- Defeito corrigido na fase da água: a limpeza do arsenal do J2 tirava toda espécie de SOLUBILIZADORA (30) em
  diante. Com isso também sumiam a plântula (35) e as árvores. Agora sai só o arsenal (30 a 34), e a plântula
  volta à fase da água, também com `?veg=antigo`.
- O mapa continua idêntico nas sementes 1 a 3. As colônias-mãe ficam todas acima do mínimo; a menor é o
  Trichoderma na semente 3, com 276 (o mínimo é 240).

## 2026-12-12 — Stemonitis sempre em leque (agua-a2.1)

- O Marco, com a foto do leque: "Olha como lá de cima ela fica tipo num leque. Eu acho que tem que ser aquilo
  sempre. As da beirada mais curtinhas, do meio mais um pouco maiores." Antes os pés saíam quase paralelos e com
  alturas sorteadas.
- Agora os pés saem juntos do hipotalo e abrem em raio, de 38° a 46° na beirada. A altura cai com o quadrado da
  distância ao meio (a da beirada tem 60% da do meio), e cada pé curva para o seu lado, sem cruzar os outros.
  São 4 pés no broto, 5 ou 6 no jovem, 6 ou 7 no adulto e 7 a 9 no velho. O broto tem pelo menos 19 de altura,
  porque abaixo disso o leque vira um tufo sem forma.
- O desenho anterior está guardado no histórico do git (o commit anterior a este).

## 2026-12-12 — Semente própria das partículas (agua-a2.1)

- Por quê: a bacia da cheia mudava de 0 a 4.387 só deslocando o contador global de partículas antes do tiro. Os
  sorteios das partículas usavam `this.id`, que é o número de série global (`this.serial++` em `spawn`). Qualquer
  partícula nascida em qualquer lugar do mapa (esporo, gota, poeira) mudava todos os sorteios seguintes.
- Agora cada partícula tem `sem[k]`, tirada de onde e quando ela nasce: a semente do mundo, o tique, a célula de
  origem e a ordem dela naquela célula, naquele tique. Os 10 sorteios de `particles.js` e o de `reacoes.js`
  (o canal 92) usam `sem[k]`. O `id` continua único, porque é chave das doses da cápsula (`doses`) e dos tiros
  das cargas (`cargas.js`, `tiros`).
- Conferência: o tiro de baixo na barragem (semente 1) dá exatamente a mesma bacia com o contador deslocado em 0,
  1, 2, 3, 7, 20 e 100 (1.200 atirando no tique 0, 4.304 com 30 de espera). Com a vegetação antiga e com a nova,
  tapando a galeria de tiro do mesmo jeito, os 21 tiros diferem de 0 a 7 células na bacia: é o que sobra da ordem das
  partículas na lista, que esta mudança não toca.
- O tique 0 não é especial. Atirando no tique 0 com 10 sementes de sorteio diferentes, a bacia passou de 3.800 nas
  10. A semente 1 é que tem, a partir do tique 2, uma sequência de sorteios da água ruim. Os sorteios da água vão
  pelo tique, então repetir o tiro no tique 0 repetia a mesma sequência. Mesmo assim, o teste do tiro na barragem
  agora deixa o mundo rodar 30 tiques antes do tiro, como no jogo.
- Ficam com contador global, fora desta mudança: fezes (`fezes.js`), ácaros (`acaro.js`), nematoides
  (`nematoide.js`), protozoários (`protozoarios.js`) e sangue (`sangue.js`).
- Achado para o Marco decidir (a geometria não mudou): na vegetação antiga, uma moita na boca da galeria de tiro
  (x 1032–1050, linhas 276–295) tapava a galeria por acaso. Sem ela, no tiro de cima, a enxurrada passa a corcova
  e 900 a 1.400 células de água ficam presas na galeria. A bacia fica abaixo de 3.000 em 10 de 12 rodadas; com a
  moita trocada por pedra, passa nas 12.
- Testes (suíte inteira: 239 de 241). Nenhum teste fixava número do sorteio antigo; nenhum foi afrouxado. Mudou
  só `tests/agua.test.js`, "tiro de ar na barragem": 30 tiques de espera antes do tiro. Passam agora os que
  falhavam: esse, "A2 — boiando quando a barragem abre" e "Trichoderma no caminho para a frente" (fusário).
  Continuam falhando, sem mexer no teste:
  - "A2 — tiro de ar para baixo da superfície do lago (3 pontos)": dx 0, bacia com 2.987. É a água presa na
    galeria de tiro (o achado acima).
  - "bancada E1 — ... nenhum bicho entra no sólido", no experimento das fezes: um ácaro sobre grãos de
    matéria orgânica e areia boiando na chuva, em (31–33, 45–47), nos tiques 76, 80 e 98. Quando a água embaixo
    se mexe, o grão deixa de contar como "caindo" e vira sólido dentro do casco. Os grãos já estavam lá; a chuva
    caiu diferente com o sorteio novo. É fragilidade do contato do ácaro com grão boiando (`acaro.js` e
    `colembolo.js`, `caindo`), não das partículas.

## 2026-12-12 — Os três tiros na agua-a2.1, com a semente própria (agua-a2.1)

- Junção de `tres-tiros` (e5522c7) na agua-a2.1. Conflito só no `docs/decisoes.md` (ficaram os dois textos);
  `particles.js` juntou sem conflito e manteve a semente própria.
- Os tiros usam o `id` das partículas de verdade só como chave (marcar o tiro, o primeiro impacto, o caminho dos
  pedaços incandescentes, a faixa de ids da explosão): isso fica. O sorteio novo com contador global era o do
  desenho (`desenho.js`, `h()`, `this.serial + n`). Agora cada evento (efeito quente, fogos do tiro de ar, leque,
  balde, cordão do ácido, esporos, bolhas) começa com uma semente tirada da célula, do tique e da ordem dele
  naquela célula. Dentro do evento o sorteio anda a cada gota criada, como o contador andava, para o leque e os
  dedos do ácido saírem com a mesma cara. `snapshot.js` e `colembolo.js` só leem o `id` (chave), sem sorteio.
- Na fase (?cena=agua&semente=1): o tiro de água sai com o leque e o balde (até 400 gotas de desenho), e o de ácido
  com a massa lilás voltando da superfície. A luz da vegetação não muda: os tiros mexeram em `luz.js` e no shader
  só na cor dos clarões (as cores de sempre ficam como padrão); `luzveg.js` não mudou.
- Testes depois da junção: 243 de 246. Os 5 testes novos de `desenho.test.js` passam. Falham, sem mexer no teste:
  - "A2 — tiro de ar para baixo da superfície do lago (3 pontos)": dx 0, bacia com 2.233 (era 2.987 antes da
    junção; o tiro de ar mudou: sem a poeira da explosão).
  - "A2 — boiando quando a barragem abre": dx −50, o colêmbolo termina em (1043, 294), dentro da galeria de tiro.
    É a mesma galeria do achado da semente: a cheia entra nela.
  - "bancada E1 — ... nenhum bicho entra no sólido": o mesmo ácaro sobre grão boiando, de antes da junção.
