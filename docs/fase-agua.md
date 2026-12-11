# Fase da água — região de prova "A sede"

11/12/2026. Plano aprovado pelo Marco nesta data. É a primeira fase montada **a partir do objetivo**
(ver `docs/decisoes.md`, entrada de 11/12/2026): sistemas em dominó, em que o mesmo dominó pode salvar
ou destruir, com a raiz no centro. Antes de qualquer gerador de blocos, **uma região só, montada à
mão**, para provar que cinco minutos nela são divertidos.

Vem depois do `docs/recife-luz.md` (a luz do recife), que esta região usa.

## Decisões do Marco para esta fase (registrar no `docs/decisoes.md` no primeiro commit)

- **Primeiro tema: a água**, porque ela desencadeia o resto.
- **O ácido forte fere a ponta da raiz.**
- **Ponta apodrecida é fim de jogo**: a região recomeça.
- **O enxame de bactérias atraído pelo exsudato fica para depois** (tema seguinte).
- A raiz **não cresce**: fica parada, ligada à superfície, e é o que se salva.
- A ciência não veta: o que estiver aqui vale como regra de jogo.

## A região em uma frase

A ponta da raiz está com sede. A água está presa num lago, atrás de uma barragem. O caminho curto da
água passa por um ninho de nematoides secos, que acordam com ela, nadam até a ponta e a ferem; o
Fusarium ao lado entra pela ferida e apodrece a raiz.

| | Etapa 1 | Etapa 2 (depois de o Marco jogar a 1) |
|---|---|---|
| Objetivo | a ponta bebe até matar a sede | o mesmo, e a ponta salva abre a saída |
| Complicação | o caminho curto passa pelo ninho | o desvio limpo, fechado por calcário |
| Ameaça | nematoides, Fusarium, ácaros | o ácido forte que desce até a ponta |
| Curinga | | a minhoca, chamada pelo barulho |

## O que foi testado no motor (11/12/2026, sem alterar o repositório)

Cenas de bancada montadas com os auxiliares de `src/sim/bancada-j2.js`. Servem de régua para os
testes da etapa.

- **Barragem** (12 células de espessura, lago de 6.832 células em bacia de pedra): todas seguram 60 s.
  Um tiro de ar (`particles.explode`, o padrão) abre a de **agregado** (com ou sem EPS): passam umas
  4.100 células em 15 s. O coprólito abre com 2 tiros; o gesso, com 1. **Compactado, argila e calcário
  não abrem com 2 tiros.** A cápsula de água não abre nenhuma: a barragem encostada no lago já está
  molhada, e a desagregação só pega torrão seco.
- **Torrão seco no caminho da enxurrada** (8 de espessura): perde 30% e não rompe em 30 s. Não contar
  com isso.
- **Ninho:** 6 J2 secos a 100–130 células da ponta. 5 s depois do tiro, todos nadam; em 30 s, os 6
  estão fixos na ponta, com 4 feridas. A raiz bebe (35.150 unidades em 2 min na calha aberta; 14.145
  com a ponta numa bacia fechada). Os protozoários vão de 6 a 47 em 2 minutos.
- **Calcário** (galeria de 41 de altura): a bolsa de 300 células de ácido abre 4 de espessura em 6 s e
  8 em 17,5 s; 1.000 células abrem 8 em 6,6 s e 12 em 12,3 s. O ácido passa **forte** para o outro lado
  (acidez 190 de 200), e 600 células de água atrás só o baixam para 136. Uma dose do colóforo de
  **solubilizadora** (24 células) numa poça encostada abre 4 de espessura em 12 s e 6 em 20 a 27 s, com
  ácido fraco.
- **Minhoca** (cena de 1.152 × 640, `ENDOGICA` com `alt` na altura da galeria): ela mergulhou e passou
  por baixo de tudo. O lago vazou devagar depois (12.261 → 7.820 células em 160 s). Para ser dominó
  legível, precisa cruzar reta por uma faixa marcada (o trecho `reto` de `Minhocas.chamar` já existe).

### Armadilhas achadas (não repetir)

- **O `Clima` sem `sup` drena qualquer água funda**: a regra da enxurrada (`superficie()`) trata toda
  coluna de água com 2 ou mais células como lâmina de superfície. E à noite a raiz bebe menos. **A
  região não usa o `Clima`.**
- **O J2 só procura ramo de ordem 1 ou mais** (`nematoide.js`, `procurar`). A ponta a salvar é uma
  lateral, não a pivotante.
- **O campo de exsudato alcança 180 células de caminho** (`NEMATOIDE.CHEIRO`): o ninho fica a até 150.
- **Fusarium só infecta a até 2 células da ferida**, e o tiro de ar perto dele o espalha.
- **Região inteira ativa custa 28 ms por tique** (Node, 1.152 × 640): a simulação segue a câmera, como
  na fase.
- **Fora da região ativa, nada anda**: numa cena pintada sem o clima da fase isso já é assim. É a
  regra de congelar, e é o que mantém o lago cheio.

## A região: `?cena=sede`

Cena fixa de **1.152 × 640** células (uma grade de 3 × 4 blocos de 384 × 160), com cara de fase (as
texturas e o recife da fase, não a pedra das bancadas), mundo com fim, região ativa seguindo a câmera,
colêmbolo jogável. A posição exata de cada peça é de quem monta; valem as medidas abaixo.

```
        coluna 0            coluna 1              coluna 2
linha 0  ENTRADA             PLANTA (colo)         LAGO com GOTEIRA
linha 1  (etapa 2)           raiz desce            BARRAGEM  → queda
linha 2  TOCA DOS ÁCAROS     BACIA DA PONTA  ←───  CALHA com o NINHO
linha 3  (etapa 2)           FUSARIUM na bacia     (etapa 2)
```

| Peça | Medidas que valem |
|---|---|
| **Lago** | pelo menos 6.000 células de água; não vaza: com a goteira desligada, perde menos de 5% em 2 minutos |
| **Goteira** | fonte no teto do lago, sempre pingando (vê-se e ouve-se a água desde o começo); enche mais depressa quando o lago baixa da marca |
| **Ladrão** | saída no alto do lago e outra na borda da bacia: nada alaga a região |
| **Barragem** | agregado úmido com EPS, 12 de espessura: abre com um tiro de ar |
| **Calha** | canal fechado da barragem até a bacia, com pelo menos 100 células de queda; passa pelo ninho |
| **Ninho** | 8 J2 secos, visíveis, num alargamento da calha, a até 150 células de caminho da ponta |
| **Bacia da ponta** | fechada: a água empoça com 8 ou mais de fundura em volta das últimas 70 células da lateral |
| **Raiz** | pivotante (ordem 0, raio 5) do colo até a linha 1; **a lateral a salvar** (ordem 1, raio 3, 120 células ou mais) termina na bacia |
| **Fusarium** | colônia que cresce, na parede da bacia, a umas 12 células da ponta. Afinar para dar cerca de 1 minuto entre a enxurrada e a derrota, se o jogador não fizer nada |
| **Ácaros** | 3, numa toca seca acima do nível do ladrão da bacia, a até 40 células do fim da calha (é o alcance com que sentem o nematoide) |
| **Protozoários** | 6, secos, no chão da bacia, com bactérias no solo em volta (acordam e se multiplicam com a água) |
| **Luz** | ao menos uma lanterna do recife por bloco; a própria ponta dá luz (abaixo) |
| **Colêmbolo** | começa na entrada; chega ao pé da barragem e à bacia andando; 2 abrigos |

## O que é novo no código (etapa 1)

1. **A cena `?cena=sede`** (`src/sim/regiao-sede.js` e a ligação no `main.js`): montada com os
   auxiliares das bancadas e as texturas e o recife da fase. Sem `Clima`. Painel de depuração com o
   "ir" para cada peça e um botão de recomeçar.
2. **Fontes e ladrões** (`src/sim/fontes.js`): a fonte emite água (ou ácido, na etapa 2) numa célula,
   a uma taxa, e pode ter uma marca de nível (só emite com a marca seca). O ladrão tira a água livre de
   um retângulo. Os dois entram no livro-caixa (`adicionada`, `drenada`). Determinísticos.
3. **A ponta** (`src/sim/ponta.js`), com os números em `params.js` "(confirmar)":
   - **Sede:** começa vazia; a cada `CLIMA.BEBE_PERIODO` tiques, cada célula molhada da zona da ponta
     (as últimas `CARGAS.ZONA` células do eixo, até 2 além do raio) dá 1 e perde 1 de água. Cheia com
     umas 12.000 (pelos testes, de 40 a 100 s de água na bacia).
   - **Saúde:** o ácido forte (a partir de `CARGAS.ACIDO_FORTE`, a até `CARGAS.ACIDO_R` da zona) tira
     saúde enquanto estiver ali (proposta: zera em uns 20 s). A podridão é a que já existe.
   - **Estados:** com sede → bebendo → **salva** (sede cheia por 10 s) ou **perdida** (o ramo morreu
     pela podridão, ou a saúde zerou).
4. **Na tela:** a ponta dá luz pelo estado (âmbar fraco e pulsando com sede; forte quando salva;
   apagando para o violeta quando apodrece); barras de sede e de saúde; aviso de "ponta salva" (com um
   pulso de exsudato e a luz do recife da região subindo) e de fim de jogo, com o recomeçar.

## Testes da etapa 1 (`npm test` antes de cada push)

- A cena monta (medidas múltiplas de 32, paleta de todo material, nada solto no começo).
- O lago: goteira desligada, perde menos de 5% em 3.600 tiques; ligada, com o ladrão, o nível fica
  entre as marcas; o livro-caixa fecha.
- A barragem: um tiro de ar no pé e pelo menos 3.000 células passam em 450 tiques.
- A ponta: sede cheia em até 3.000 tiques depois do tiro; estado "salva" se nada a ferir.
- O ninho: sem enxurrada, os J2 seguem enrolados por 1.800 tiques; com ela, ao menos 4 dos 8 fixos na
  ponta em 1.500 tiques, com feridas.
- A derrota: com as feridas e o Fusarium, o ramo apodrece e o estado vira "perdida".
- O ácido: forte na zona da ponta tira saúde; fraco, não.
- O ácaro: come ao menos um J2 que passa no seco a até 40 células.
- Fora da região ativa nada muda; a mesma semente e as mesmas ações dão o mesmo hash.

## Entrega da etapa 1

Branch `agua-a1`, criada da `lugares-l1` atualizada (com a luz do recife). Push e **parar**. Dizer ao
Marco o que fazer em `?cena=sede`, com capturas:
1. olhar o lago, a goteira e as lanternas, sem tocar em nada;
2. atirar na barragem e acompanhar a água até a ponta;
3. ver o ninho acordar e deixar acontecer, até o fim de jogo;
4. recomeçar e tentar salvar a ponta (espantar ou matar os nematoides, atrair os ácaros para eles);
5. o custo medido com `?painel=1`.

Sem merge na `main`.

## Etapa 2 (só o contorno; o detalhe vem depois de o Marco jogar a etapa 1)

- **O desvio limpo**, que leva a água à bacia sem passar pelo ninho, fechado por **calcário** de 6 de
  espessura.
- **A bolsa de ácido** (umas 300 células, fonte de luz lilás) sobre o calcário: abre depressa, e o
  ácido forte desce até a ponta.
- **Colônias-mãe** de solubilizadora (abre o calcário devagar, sem ferir) e de Trichoderma (cura o
  Fusarium).
- **A saída:** ponta salva, um ramo velho da raiz morre e vira túnel (`Raizes.morrer` e `abrir`).
- **A minhoca:** chamada pelo barulho dos tiros de ar, cruza reta por uma faixa marcada sob a barragem
  e a derruba; o coprólito fresco que ela deixa perto da ponta a recupera.

## Fora desta fase

O gerador de blocos, a fase que carrega andando, o enxame de bactérias atraído pelo exsudato, a
vegetação que responde ao toque e as bactérias identificáveis.
