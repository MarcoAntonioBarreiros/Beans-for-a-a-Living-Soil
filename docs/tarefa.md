# Tarefa de agora: a fase da água, orgânica, com os 12 blocos

Este arquivo é a tarefa da vez (padrão do Marco, 11/12/2026). Branch: `agua-a2`, que já traz a `main`
e a `planta-p1` juntas (a raiz P1 com o colêmbolo V6). **Sem merge na `main`.**

Duas etapas, com parada entre elas. A Etapa A já tem os 12 blocos funcionando; a B só acrescenta o
placar (sede, saúde, vitória e derrota).

## O que o Marco pediu, nas palavras dele

- O jogo é de sistemas em dominó, como o PixelJunk Shooter: um mecanismo desencadeia o outro, e o
  mesmo dominó pode salvar ou destruir. A raiz é a peça central, parada, ligada à superfície.
- Sobre a tentativa anterior (`agua-a1`, `?cena=sede`): "parece gráfico de 8 bit", "tudo
  extremamente artificial", "não sei que bactéria teria que ativar", "o colêmbolo não conseguiu
  descer". Ela foi montada com caixas e está reprovada.
- "As galerias precisam existir e de maneira orgânica, como na fase que está no ar, dentro de cada
  bloco ou criadas depois que os blocos já estão montados."
- A raiz é a da P1, que já foi estudada e corrigida. Não desenhar outra.
- O ácido fica embaixo à direita, como no diagrama dele, e **o colêmbolo carrega ácido puro** (regra
  nova, decisão de 11/12).

## A fase em uma frase

A ponta de uma raiz está com sede. A água está presa num lago, atrás de uma barragem. O caminho curto
da água passa por um ninho de nematoides secos, que acordam com ela, nadam até a ponta e a ferem; o
Fusarium entra pela ferida e apodrece a raiz. O caminho limpo está fechado por calcário.

- **Rota bruta:** um tiro de ar na barragem. A água chega em segundos e a ponta bebe, mas o ninho
  acorda. Para salvar: matar ou espantar os nematoides, ou buscar o Trichoderma antes da podridão.
- **Rota fina:** abrir o calcário e levar a água pelo desvio, sem passar no ninho. Com o ácido do lago
  é rápido e perigoso; com a bactéria que faz ácido é lento e seguro.
- **O que dá errado sozinho:** o tiro de ar perto do Fusarium o espalha; o ácido fere o colêmbolo e a
  ponta; os ácaros caçam o colêmbolo no caminho das duas ajudas vivas; a enxurrada que transborda cai
  no lago de ácido e o enfraquece.

## O diagrama do Marco: 12 blocos

Fase de **1.440 × 896** células: 3 colunas de 480 por 4 linhas de 224, da superfície para o fundo.
Cada peça fica **dentro do seu bloco**; dentro dele, o lugar exato é do gerador.

| | coluna 0 (ajuda viva, vigiada) | coluna 1 (a planta) | coluna 2 (os líquidos) |
|---|---|---|---|
| **linha 0** | **Entrada.** Boca de galeria na superfície. O colêmbolo começa aqui, ao lado de um abrigo. | **Planta.** O colo na superfície; a raiz P1 desce pela coluna. | **Lago.** Câmara numa lente de argila, com 6.000 células de água ou mais. |
| **linha 1** | **Trichoderma.** Colônia-mãe num jardim: come o Fusarium. | **Calcário.** O desvio (do lago à bacia) fechado por um tampão de calcário. | **Barragem.** Tampão de agregado no gargalo de baixo do lago; depois dela, a queda. |
| **linha 2** | **Ácaros.** Toca seca com 3 ácaros: caçam o colêmbolo e comem nematoide. | **Raiz com sede.** A bacia com a ponta de uma lateral. É o objetivo. | **Nematoides.** Alargamento da calha com 8 J2 secos, à vista. |
| **linha 3** | **Bactéria que faz ácido.** Colônia-mãe de solubilizadora. | **Fusarium.** Colônia-mãe, com uma língua que sobe até perto da ponta. | **Ácido.** Lago de ácido forte, que dá luz. Recebe o que transborda. |

## Como o terreno nasce

**Com o gerador da fase, não com caixas.** Arquivo novo `src/sim/fase-agua.js`, que usa o `Gerador`
de `src/sim/fase.js` (hoje ele fixa o tamanho no construtor, `this.W = F.W`, e as linhas das faixas
em `FASE`: passe tamanho e faixas como opção, sem mudar a fase normal, cujos testes não podem mudar).

Ordem:

1. **Faixas** (`colunas`): superfície ondulada com palhada, horizontes com limites ondulados. Sem
   pé-de-grade nesta fase.
2. **Esqueleto dos 12 blocos.** Para cada bloco, uma ou duas câmaras com o centro sorteado dentro
   dele; depois as ligações. Tudo aberto com as primitivas do gerador: `disco`, `elipse` com ruído,
   `corredor`, e o traçado sinuoso das galerias de minhoca (`anecicas`, `endogicas`). As peças de uma
   mesma cadeia ficam puxadas para o canto que dividem, para os caminhos saírem curtos.
3. **A rede secundária do gerador** (câmaras de empacotamento, canais de raiz morta, fendas), só fora
   das zonas de função (paredes do lago, barragem, tampão, calha, bacia, lago de ácido).
4. **Sólido** (`preencher`): as texturas e misturas da fase, com revestimento de galeria.
5. **As peças** (água, ácido, tampões, colônias, bichos), a **validação**, a **vegetação**
   (`semearRecife`, fora das faces de função) e a **raiz**.

Se uma semente não fechar as garantias abaixo, o gerador sorteia de novo, como a fase normal já faz.

**Proibido:** `caixa` (ou qualquer retângulo) para abrir cavidade; poço vertical; parede, teto ou
chão em linha reta; solo em faixas retas; terreno de pedra de bancada.

**Medida de retidão**, para conferir por número: nas células de contorno das cavidades, a fração que
está em trechos retos (horizontais ou verticais) de 12 células ou mais. A da fase da água não pode
passar de 1,25 × a da fase normal (semente 3). Relate os dois números.

**Ligações para o colêmbolo.** Uma malha: da Entrada ele chega a cada um dos 12 blocos por pelo menos
dois caminhos, descendo e subindo. As descidas são rampas ou galerias inclinadas. A `validar` de hoje
só garante um quadrado livre de 12 células (`FASE.FOLGA`), e o corpo do V6 é maior: na `?cena=sede`
ele não entrou em poços de 13 e 15 células. Vale o teste de andar de verdade (abaixo).

## As peças e o que cada uma tem de fazer

Os números vêm de testes feitos no motor em 11/12 (ver "Régua").

| Peça | O que vale |
|---|---|
| **Lago** | 6.000 células de água ou mais. A lente de argila segura (a forma pode vir do `bolsoesDeArgila` do gerador): parado, perde menos de 5% em 2 minutos. O colêmbolo chega à margem. |
| **Barragem** | Tampão de agregado com EPS num gargalo, com 10 a 14 células no ponto mais fino, cercado de material que não abre com tiro. **Abre com um tiro de ar.** |
| **Queda e calha** | Da barragem a água cai no bloco dos Nematoides e corre para a bacia. Da barragem à ponta: 450 células de caminho, no máximo. |
| **Ninho** | 8 J2 enrolados, visíveis no chão do alargamento, a 150 células de caminho da ponta, no máximo (o cheiro do exsudato alcança 180). Sem água, não acordam. |
| **Bacia** | Fechada: a água empoça com 8 ou mais de fundura em volta das últimas 70 células da lateral. No chão, 6 protozoários em cisto e solo com bactérias (acordam e se multiplicam com a água). |
| **Transbordo** | O que passa da borda da calha e da bacia escorre por galeria para o lago de ácido. Nada alaga a coluna 0. |
| **Desvio e tampão** | Um braço do lago termina num funil; o tampão de calcário é o **chão** desse funil, com água do lago em cima. Embaixo dele a galeria desce até a bacia, entrando por cima da ponta, sem passar a menos de 60 células do ninho. Fechado, não passa água. |
| **Lago de ácido** | 1.500 células ou mais de ácido forte (`P.ACID_DOSE`), em câmara revestida de argila, com uma margem onde o colêmbolo aspira. |
| **Solubilizadora** | Colônia-mãe com 240 células ou mais. Um colóforo cheio (24 células) solto na água do funil afunda até o tampão e o abre devagar, com ácido fraco. |
| **Trichoderma** | Colônia-mãe com 240 células ou mais. Depositado no Fusarium, come-o; a raiz ferida sobrevive. |
| **Fusarium** | Colônia-mãe no bloco de baixo e uma língua pela parede da bacia até umas 12 células da ponta. Afinar para dar de 60 a 90 s entre a primeira ferida e a morte do ramo, se o jogador não fizer nada. |
| **Ácaros** | 3, numa toca seca, no caminho entre o Trichoderma e a Solubilizadora. Há um caminho que desvia deles. |
| **Munição** | Nesta fase só existem duas colônias de munição: Trichoderma e Solubilizadora, cada uma no seu bloco. Nenhuma outra do arsenal. |
| **Vegetação** | Jardins em todos os blocos, como na fase normal. |

## A raiz

- É a da P1, sem mexer na forma (`RAIZ_P1`, `raiz-forma.js`, `raizviva.js`, `render/raiz.js`).
- Nasce já crescida, num dia fixo (escolha o dia em que o sistema enche a coluna 1 até a linha 2 e
  relate), e **não cresce durante a partida**. A fase não usa o `Clima`.
- **A ponta a salvar é uma lateral de verdade** (ordem 1 ou mais: o J2 ignora a ordem 0).
- **O terreno se ajusta à raiz, não o contrário:** cresça a raiz no terreno gerado, escolha a lateral
  cuja ponta cai no bloco "Raiz com sede" e só então abra a bacia em volta dela e ligue a calha e o
  desvio. Se o crescimento não puder rodar antes da bacia, confira se o alvo de lateral que a P1 já
  tem (`brotar(…, alvo)`, `alvoL`) resolve. Se nenhum dos dois servir, **pare e avise**. Nunca
  desenhe raiz à mão.

## Regra nova: o colêmbolo carrega ácido puro

- Segurando Aspirar na margem do lago de ácido, o colóforo enche de ácido, como hoje enche de água
  (mesma capacidade: `DOSE × DOSES` = 360 células). Carga nova no colóforo, com nome e cor na tela.
- Atira como a cápsula de ácido que as partículas já têm (`CARGA.ACIDO`). O ácido sai com a força
  que tinha no lago (diluído, sai diluído).
- O ácido continua ferindo o colêmbolo quando encosta no corpo. Aspirar pela margem não fere.
- Um colóforo cheio de ácido forte abre o tampão em até 20 s. Afine a espessura do tampão (6 a 8)
  para isso.
- Registre no `docs/decisoes.md` e nos documentos das cargas.

## Etapa A — o lugar e o dominó (parada)

Cena `?cena=agua&semente=1`. Entra: o gerador, os 12 blocos com tudo dentro, a raiz, a regra do
ácido, o painel do mapa com "ir" para cada bloco e os **rótulos**: na primeira vez que a peça de um
bloco entra na tela, aparece junto dela o nome e uma linha do que faz (por exemplo "Trichoderma: come
o Fusarium"; "Lago de ácido: aspire na margem e atire no calcário"), e some em alguns segundos.

Sem `Clima`: sem chuva, evaporação, lençol, percolação nem varredura fora da região. O solo começa
seco; líquido livre só no lago e no lago de ácido.

**Colêmbolo em entulho.** Depois da enxurrada sobra partícula solta na queda. Defeito que o Marco já
apontou: o empurrão de partícula menor que o corpo só roda quando ele anda no chão, não em parede nem
descida (conferido em 11/12). Corrija aqui, com teste: partícula solta menor que o corpo não o segura.

**Testes da Etapa A** (`npm test` antes de cada push):
- a fase monta na semente 1, com as 12 peças dentro dos seus blocos; rode também as sementes 2 e 3 e
  relate o que passa e o que falha;
- medida de retidão dentro do limite; nenhuma chamada de `caixa` em `fase-agua.js`;
- o lago parado perde menos de 5% em 3.600 tiques; o livro-caixa da água fecha;
- um tiro de ar na barragem: pelo menos 3.000 células de água chegam à bacia em 900 tiques;
- sem enxurrada, os J2 seguem enrolados por 1.800 tiques; com ela, ao menos 4 dos 8 fixos na ponta em
  1.500 tiques, com feridas; depois, o ramo apodrece;
- Trichoderma depositado no Fusarium antes da podridão: o ramo sobrevive;
- tampão fechado: nenhuma água na galeria do desvio em 3.600 tiques;
- um colóforo de ácido forte no tampão: abre em até 600 tiques; um colóforo de solubilizadora na água
  do funil: abre em até 1.800;
- com o tampão aberto e a barragem inteira: a água chega à bacia e nenhum J2 acorda;
- o ácaro morde o colêmbolo que passa pela toca;
- determinismo: mesma semente e mesmas ações, mesmo hash; fora da região ativa nada muda.

**Andar de verdade.** Antes de entregar, leve o colêmbolo, só com ações de `ENTRADA` e salto (sem
teleporte), da Entrada a cada um dos 12 blocos e de volta, e também pela queda da barragem depois da
enxurrada. Relate o tempo de cada trecho e onde travou.

**Olhar antes de entregar.** Gere o mapa inteiro (1 px = 1 célula) e capturas de cada bloco no jogo,
e ponha ao lado de um recorte da fase normal (`?cena=fase&semente=3`). Se a fase da água não tiver a
mesma cara (texturas, galerias sinuosas, jardins, a raiz da P1), não entregue: conserte, ou pare e
avise.

**Entrega da Etapa A:** push da `agua-a2` e **pare**. Diga ao Marco como abrir e o que fazer, passo a
passo: (1) andar e olhar os 12 blocos; (2) atirar na barragem e seguir a água até a ponta; (3) deixar
os nematoides agirem até o ramo apodrecer; (4) recarregar a página e salvar a ponta com o Trichoderma;
(5) recarregar e abrir o calcário com o ácido, depois com a bactéria. Mande o mapa, as capturas lado
a lado, os números (retidão, custo por tique com `?painel=1` durante a enxurrada, tempos de andar) e
o que ficou diferente deste documento.

## Etapa A2 — o colêmbolo na água (decisão do Marco, 11/12)

Antes da Etapa B. Jogando a Etapa A, o Marco não conseguiu abrir a barragem de cima: o colêmbolo e o
tiro do plastrão não afundam. Decidiu: ele **nada na superfície** e o tiro de ar vira **carga de
profundidade**. Não faça a Etapa B.

**1. Nadar na superfície** (modo `AGUA`, `src/sim/colembolo.js` e `src/render/colembolo.js`)
- Semi-mergulhado: a linha d'água passa pelo meio do corpo desenhado; a metade de baixo aparece
  dentro da água, com uma ondinha na linha d'água. (Hoje ele fica por cima: no máximo `BOIA` = 6
  células do casco na água.)
- As patinhas remam o tempo todo na água, também parado; mais depressa quando se desloca. Animação
  própria, no estilo do V6 (não o passo de andar: hoje `boiar()` anda com `passoChao`).
- Parado, não sai do lugar. Hoje a regra do declive em `correnteza()` (`K.DECLIVE`) o empurra com 1
  célula de desnível na superfície. Zona morta: em água parada ele não deriva; só a correnteza de
  verdade (enxurrada, lago esvaziando) o leva.
- Com esquerda/direita ele nada: mais lento que andar, com um pouco de inércia. O balanço com a onda
  é só desenho.
- Continua mirando, atirando, aspirando e bebendo. Nunca afunda: empurrado para baixo, sobe, como
  hoje. Sai andando ao encostar na margem, como hoje. O salto a partir da água fica como está.

**2. Carga de profundidade** (`src/sim/particles.js`, `collide`)
- Hoje a cápsula que bate em líquido abre a cratera e estoura na superfície. A cápsula de **ar** do
  plastrão passa a entrar na água, perder velocidade e afundar devagar, soltando bolhas. Ao tocar o
  fundo, escorrega pelo declive até o ponto mais baixo e estoura quando para (com um pavio máximo). A
  explosão embaixo d'água é a mesma do seco.
- Sem botão novo: é o tiro de ar de sempre, mirado para a água, e gasta a mesma dose. As outras
  cápsulas (água, ácido, bactéria, gás) continuam como estão.
- Na fase: o gargalo desce inclinado do fundo do lago até a barragem (`src/sim/fase-agua.js`). A carga
  solta da superfície tem de chegar ao topo da barragem escorregando por ele; se o fundo do lago tiver
  bacia mais funda que a boca do gargalo, acerte o fundo no gerador.
- Abrindo por cima, o lago esvazia debaixo dele e a correnteza o leva pelo gargalo e pela queda. Ele
  tem de passar sem travar.
- A galeria de tiro por baixo continua valendo. Rótulo da Barragem: abre por baixo (galeria seca) ou
  por cima (da água).

**Testes da A2**
- parado em água parada por 600 tiques: deslocamento zero;
- nadando: desloca, mais lento que andando; empurrado para baixo, volta à tona;
- tiro de ar para baixo, da superfície do lago, de 3 pontos (em cima da boca do gargalo e a 30
  células de cada lado): a barragem abre e pelo menos 3.000 células chegam à bacia em 900 tiques;
- tiro de ar em poça rasa: estoura no fundo;
- as outras cápsulas na água: como antes;
- ele boiando em cima quando a barragem abre: termina boiando no que sobrou do lago ou no chão abaixo
  da queda; nunca dentro de sólido, nunca preso no gargalo, e vivo;
- determinismo: mesma semente e mesmas ações, mesmo hash.

**Entrega da A2.** Antes, jogue de verdade: nadar pelo lago, soltar a carga e descer com a enxurrada.
`npm test` antes do push. Push da `agua-a2` e **pare**. Mande uma gravação curta de cada coisa: ele
parado remando, ele nadando, a carga afundando e abrindo a barragem, e ele descendo com a enxurrada.
Se algo não funcionar, pare e avise em vez de trocar a solução.

## Etapa B — o placar (só depois de o Marco aprovar a A)

- **Goteira:** fonte no teto do lago, sempre pingando; enche mais depressa quando o lago baixa da
  marca. Determinística e no livro-caixa.
- **A ponta:** sede (começa vazia; enche bebendo a água que chega à zona da ponta; cheia com umas
  12.000 unidades, de 40 a 100 s de água na bacia) e saúde (o ácido forte na zona a tira; zera em uns
  20 s). Estados: com sede → bebendo → **salva** (sede cheia por 10 s) ou **perdida** (o ramo morreu
  de podridão, ou a saúde zerou).
- **Na tela:** uma linha de objetivo no começo ("A ponta da raiz está com sede. Leve água até ela.");
  a ponta dá luz pelo estado (âmbar fraco e pulsando com sede, forte quando salva, apagando para o
  violeta quando apodrece); barras de sede e de saúde; "ponta salva", com pulso de exsudato e tela de
  fase concluída; "ponta perdida", com fim de jogo e recomeçar.
- Na `agua-a1` existem `src/sim/fontes.js`, `src/sim/ponta.js` e `src/ui/sede.js`, feitos para isto.
  Pode aproveitar o que servir, conferindo cada um contra a raiz da P1. O `regiao-sede.js` não se
  aproveita.
- Testes: goteira e nível entre as marcas; sede cheia em até 3.000 tiques depois do tiro; "salva" se
  nada ferir; "perdida" pela podridão e pelo ácido forte; ácido fraco não tira saúde.

## Fora desta tarefa

A minhoca (o terremoto que derruba a barragem e o coprólito que recupera a ponta), o túnel de saída
para a fase seguinte, o enxame de bactérias atraído pelo exsudato, a fase que carrega andando e a
vegetação nova: ela está na `vegetacao-v1` e entra aqui por merge depois de aprovada. Por isso, **não
mexa em `src/sim/recife.js`** além de chamar o `semearRecife` com as zonas de função protegidas.

## Régua: o que foi medido no motor em 11/12

- **Barragem** de 12 células, lago de 6.832: todas seguram 60 s. Um tiro de ar abre a de agregado
  (com ou sem EPS): umas 4.100 células passam em 15 s. Coprólito abre com 2 tiros; gesso, com 1.
  Compactado, argila e calcário **não abrem** com 2 tiros. A cápsula de água não abre nenhuma.
- **Torrão seco** de 8 no caminho da enxurrada: perde 30% e não rompe em 30 s. Não conte com isso.
- **Ninho:** 6 J2 secos a 100–130 células da ponta: 5 s depois do tiro todos nadam; em 30 s os 6
  estão fixos, com 4 feridas. Os protozoários vão de 6 a 47 em 2 minutos.
- **Calcário** numa galeria de 41 de altura: 300 células de ácido forte abrem 4 de espessura em 6 s e
  8 em 17,5 s; 1.000 células abrem 12 em 12 s. O ácido passa forte para o outro lado (190 de 200), e
  600 células de água atrás só o baixam para 136. Um colóforo de solubilizadora (24 células) numa poça
  encostada abre 4 em 12 s e 6 em 20 a 27 s, com ácido fraco.
- Esses testes foram em bancada de pedra. **O solo da fase bebe água:** meça quanto da enxurrada
  chega. Se faltar, aumente o lago ou comece com o solo da calha úmido. Não troque o solo por pedra.

## Armadilhas já achadas

- O `Clima` sem `sup` drena qualquer água funda (a regra da enxurrada trata coluna de água de 2 ou
  mais células como lâmina de superfície). Esta fase não usa o `Clima`.
- Fusarium só infecta a até 2 células da ferida, e o tiro de ar perto dele o espalha.
- Fora da região ativa nada anda: é o que mantém o lago cheio, e é por isso que as cadeias são curtas.
- A região inteira ativa custa caro (28 ms por tique numa cena de 1.152 × 640, em Node). A simulação
  segue a câmera, como na fase normal.

## Conduta

**Se algo deste plano não funcionar, pare e avise, com o problema e as alternativas. Não troque a
solução por conta própria.** Em especial: não volte a montar com caixas, não desenhe raiz, não tire
bloco do diagrama.
