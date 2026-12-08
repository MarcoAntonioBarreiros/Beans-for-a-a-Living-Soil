# C1: o clima (a água como motor)

07/12/2026. Decisão do Marco: o C1 vem **antes do E2**, porque a água move quase tudo o que já existe
(bactérias, cargas, nematoides, protozoários, bolsões, nitrato, desagregação, Fusarium) e hoje ela só
aparece pelo botão de chuva da depuração. Base: `cargas-e-reacoes.md` (seção 7) e `ecossistema.md`
(seção 6, pendências).

Formato de sempre: bancada no celular (`?cena=c1&exp=<id>`), e **tudo também na fase**, com o painel
do mapa levando a cada coisa nova. Paradas para o Marco testar.

Licença: **causa e direção verdadeiras; tempo, escala, intensidade e brilho do jogo.**

**Estado (08/12/2026):** Parte A, Parte B (B1, B2, B2b e B3) e Parte C feitas e na main. A Parte C
está em teste pelo Marco. Ajuste do B3 (08/12): a cor do recife só vai embora na seca longa (desbota
com 5 dias seguidos sem chuva, encolhe com 8, extremo com 12; o roteiro traz veranicos longos de 6 a
12 dias); ver `decisoes.md`. Do handoff do B3 ficaram para depois: o micélio que murcha nas pontas, as
leveduras e a Serratia que racham, e o arsenal que alterna brilho e fosco. As decisões e os números
estão em `decisoes.md`.

---

## 0. Primeiro: por que a fase fica lenta com chuva longa

O Marco ligou a chuva da depuração por muito tempo e a fase ficou lenta. Achado no código: **na fase
a água não sai** (os ralos do fundo só existem na bancada, `alca.js`, `drenar`), e a evaporação só
age na faixa de cima, devagar. A água se acumula sem limite, e com ela acordam os sistemas que
dependem dela.

Antes de mexer: **meça o custo por sistema** (fluido, partículas, biologia, alça, nematoides,
anoxia, reações, luz) numa chuva longa na fase, e diga ao Marco o que pesa. Não é para otimizar o
motor (o desempenho geral fica para depois), e sim para **a água ter saída e a quantidade dela na
fase parar de crescer**. Teste: sob temporal contínuo, a água total e o custo por tique se
estabilizam.

---

## Parte A: a água entra e sai

### A1. Chuva com intensidade e duração
| Chuva | O que faz |
|---|---|
| **Garoa** | Gotas finas e raras. Molha a crosta e a palha, e evapora. Faz o recife crescer |
| **Moderada** | Infiltra pelos macroporos e bioporos (o fluxo preferencial pela galeria da anécica) |
| **Forte** | Respinga, sela a superfície descoberta, desagrega o agregado sem EPS, espalha esporos de Fusarium (o que já existe) |
| **Temporal** | Enxurrada na superfície, o solo satura de cima para baixo, os bolsões anóxicos se formam |

Cada chuva tem duração (minutos de jogo). Use as gotas do M3 e a intensidade que já existe
(`w.rain`).

### A2. A água sai
- **Drenagem pelo fundo da fase:** a água que chega às últimas linhas sai, levando o que está
  dissolvido (o nitrato conta como **lixiviado**, como na bancada).
- **Evaporação na superfície:** mais forte de dia e no veranico, quase nada à noite e sob palha.
- **A raiz bebe:** a raiz viva tira água das células em volta da zona jovem (pelos). Conte a **água
  absorvida** (o frasco de água da planta vai usar). Com a raiz que existe hoje (`raizviva.js`); a
  planta nova troca só o desenho depois.
- **Umidade inicial** da fase conforme o ponto da safra.

### A3. Dia e noite
- A luz que entra pela superfície e pelas aberturas muda com a hora (o M5 já tem a luz de cima).
- A evaporação segue o dia.

### Bancada da Parte A
1. **Quatro chuvas** lado a lado no mesmo solo: garoa, moderada, forte, temporal.
2. **Direto × convencional** sob chuva forte (agora com drenagem e evaporação).
3. **Drenagem:** a água entrando por cima e saindo pelo fundo; o nitrato saindo junto.
4. **A raiz bebe:** solo úmido em volta de uma raiz viva secando a partir dela.
5. **Chuva longa:** temporal por muito tempo; a água total e o custo por tique se estabilizam.

---

## Parte B: o tempo da safra, a minhoca e o recife

### B1. Roteiro de safra
- A safra (V0 a R9) segue um **roteiro** de chuvas e **veranicos** (dias seguidos sem chuva, comuns no
  verão do oeste do PR), sorteado pela semente da fase dentro de regras (quantas chuvas, quantos
  veranicos, intensidades).
- **Ritmo:** proponha quanto dura um dia de jogo (sugestão para testar: 1 minuto) e deixe em
  parâmetro. Para testar, um roteiro curto de alguns dias.
- **O jogador não controla a chuva.** O botão de chuva fica só na depuração.
- **Previsão na tela:** uma faixa discreta com os próximos dias (sol, garoa, chuva, temporal), para o
  jogador se preparar, como o ciclo de chuva do Rain World. A interface final vem depois.

### B2. A minhoca como evento
A minhoca tem ~2300 células: para o colêmbolo, é um fenômeno geológico.
- **Endógica:** deixa de estar sempre na fase. Aparece como **evento** quando o solo está úmido
  (depois de chuva), com **aviso** (tremor da tela, grãos pulando, poeira caindo do lado de onde ela
  vem), **atravessa** e vai embora. No veranico, não aparece.
- **Anécica:** continua morando na galeria permanente. Sobe à superfície **à noite depois da chuva**
  para puxar palha (é quando elas forrageiam de verdade); no **temporal**, sobe e fica perto da
  boca; na **seca**, desce ao fundo da galeria e **enrola** (estivação).
- **Come microrganismos e solta nos coprólitos** (pendência do J2): as células de colônia e a
  biomassa do solo que ela engole saem vivas nos coprólitos, e a colônia volta a crescer ali. Uma
  carga deixada no caminho dela se espalha pela fase (minhocas espalham rizóbio e solubilizadoras de
  verdade).
- Ela só pesa no processamento enquanto passa.

### B2b. A minhoca reage (pedido do Marco, 07/12: "mais que comendo, quero ela reagindo")
Vale para a endógica no evento e para a anécica. A agenda dela pesa estes estímulos pelo campo em
volta da cabeça:
- **Atraída por:** matéria orgânica, palha e coprólitos frescos; umidade; os fungos que ela come
  (micélio, leveduras do recife).
- **Evita:**
  - **ácido** (já existe: muco e recuo);
  - **seco** e **luz** (a pele sente a luz);
  - **solo compactado**;
  - **grânulos de adubo** (superfosfato, calcário: o sal concentrado em volta do grânulo afasta);
  - **encharcado sem ar** (bolsões anóxicos);
  - **fogo e calor**.
- **Sente lesão:** ferida por ácido, explosão ou fogo:
  - contrai e solta **fluido celomático** pelos poros dorsais (gotinhas amareladas; defesa real);
  - os **segmentos feridos ficam marcados** no corpo, e ela anda mais devagar até sarar;
  - lesão na cauda: perde a ponta e **regenera** devagar (real).
- **Sente vibração:** explosões e disparos perto fazem a minhoca **subir** (é o que ela faz quando
  uma toupeira cava perto). O colêmbolo pode atraí-la ou espantá-la com o ar comprimido.

Bancada: uma cena com a minhoca entre estímulos (matéria orgânica de um lado, grânulo de adubo e
luz do outro), outra com lesão (ácido e explosão) e outra com vibração.

### B3. O recife responde à água e à seca (pedido do Marco, 07/12)
Cada família reage do seu jeito, e tudo é verdadeiro na direção:
- **Micélio:** cresce com umidade; no seco, para e as pontas murcham.
- **Mixomiceto:** na água, o plasmódio rasteja e se espalha; na seca, **vira esclerócio** (uma crosta
  dura, encolhida) e volta a rastejar com a chuva; seco e com luz, **frutifica** (os esporângios
  aparecem).
- **Esporângios** (Stemonitis e parentes): **soltam os esporos quando secam** (nuvem de pó escuro).
- **Pilobolus:** depois da chuva, de manhã, **dispara os esporângios em direção à luz**.
- **Leveduras e Serratia** (colônias úmidas): incham e brilham com a água; no seco, perdem o
  brilho, encolhem e racham.
- **Actinomiceto:** na **primeira chuva depois da seca**, solta uma lufada de esporos: é o cheiro de
  terra molhada (geosmina), mostrado como pó claro subindo.
- **Aspergillus:** no seco, as cabeças soltam conídios em pó.
- **Líquen:** seco, fica cinza e quebradiço; molhado, **fica verde e vivo em segundos** (a alga
  aparece através do fungo).
- **Musgo:** seco, as folhinhas **se enrolam**; molhado, **se abrem**.
- **Fusarium:** cresce com umidade e se espalha pelo respingo da chuva (já existe).
- **Colônias do arsenal:** molhadas, brilhantes; secas, foscas (prepara a aparência úmida anotada no
  `ecossistema.md`, seção 6).
- Tudo que encolhe ou vira pó **conserva a matéria** (esporos e detrito saem como partículas).

### Bancada da Parte B
1. **Roteiro curto:** alguns dias com chuva e veranico, com a previsão na tela.
2. **Minhoca evento:** o aviso, a passagem e o túnel novo com coprólitos que voltam a crescer.
3. **Anécica:** noite depois da chuva puxando palha; seca, enrolada no fundo.
4. **Recife:** a mesma parede na chuva e no veranico, com uma faixa de cada família (líquen ficando verde, musgo abrindo, mixomiceto virando esclerócio, Pilobolus disparando, actinomiceto soltando a lufada na primeira chuva).
5. **Minhoca reagindo:** estímulos, lesão e vibração (B2b).

---

## Parte C: a água que já está no solo (pedido do Marco, 07/12, depois da Parte A)

Achado do Code na Parte A: na bancada `longa` a água total para de crescer, mas na fase inteira, sob
temporal sem fim, ainda sobe devagar. O Marco quer também **encharcamento** e **água sempre presente**.
Ciência: num Latossolo profundo e bem drenado, o lençol freático fica a metros; não aparece nos 4 cm
da fase. O que aparece de verdade é o seguinte:

### C1. Água retida na matriz
- A matriz nunca começa seca: os microporos guardam água (capacidade de campo). A fase começa com a
  matriz úmida conforme o ponto da safra e a chuva dos dias anteriores do roteiro.
- O veranico seca aos poucos, de cima para baixo e a partir da raiz.

### C2. Subsolo virtual e lençol suspenso temporário
- O fundo da fase não é o fim do solo. Abaixo dela há um **subsolo virtual** com um **nível de
  saturação** (estado do roteiro, em células abaixo do fundo).
- A água que sai pelo fundo entra nesse subsolo; ele drena para o fundo do perfil **devagar**
  (parâmetro).
- Numa chuva longa, a água chega mais rápido do que ele drena: o nível sobe e, quando passa do fundo
  da fase, **a fase encharca de baixo para cima** (as células do fundo ficam saturadas e a frente
  sobe).
- No veranico o nível baixa devagar e a fase volta a drenar.
- Os bolsões anóxicos, a desnitrificante e a gleização (E3) passam a ter onde acontecer
  naturalmente.

### C3. Enxurrada pelas laterais
- Com o solo saturado, a água que sobra **empoça** na superfície e **escorre para fora pelas
  laterais** da fase (a lavoura continua dos dois lados), levando o que está dissolvido e partículas
  finas (erosão). É por isso que, sob temporal sem fim, a água total para de crescer.

### C4. Camada compactada no convencional
- No manejo convencional, o gerador põe uma **camada compactada** (pé-de-grade) logo abaixo da camada
  revolvida. Ela segura a água em cima: a fase encharca mais rápido e fica encharcada por mais tempo
  que no plantio direto.

### Como ficou (08/12)
- **Dois lençóis.** O do fundo (sobre a pedra, com o subsolo virtual embaixo) e o **suspenso**, em cima
  do pé-de-grade (no direto, o pé fundo; no convencional, o raso, logo abaixo da camada revolvida).
  Cada um enche linhas inteiras: o solo vai ao máximo que guarda e os poros, as galerias e as câmaras
  viram **água livre (os lagos)**. O pé deixa passar devagar para o do fundo.
- **A fase começa molhada:** a semana antes do roteiro dá a umidade da matriz, a água suspensa sobre o
  pé e o subsolo. Na semente 1, o direto começa com uns 6 mil células de água livre em lagos sobre o pé.
- **Painel da fase:** linhas "a semana antes", "lençol suspenso" e "lençol do fundo", com o "ir" aos
  lagos, e botões de depuração que sobem ou descem cada lençol 20 linhas.

### Bancada da Parte C
- `lencol`: o fundo da fase em volta da galeria que chega ao fundo; subir, descer, chuva de cima.
- `suspenso`: direto × convencional no mesmo trecho; o pé raso segura a água, a enxurrada sai pelos
  lados e raspa a casca.
- `veranico`: a matriz seca de cima para baixo e a partir da raiz.

Teste: a água fecha (entrada = acumulada + subsolo + drenada para o fundo do perfil + enxurrada +
evaporada + absorvida + o resto do livro-caixa).

## Fora do C1
- **Queimada** (evento do agricultor antes do plantio): fica para depois.
- **Irrigação:** depois, como evento.
- Orientação e comportamento do colêmbolo: sessão de sexta.

## Testes (`npm test` antes de cada push)
- A água fecha: entrada da chuva = acumulada + drenada + evaporada + absorvida pela raiz + o resto do
  livro-caixa.
- Sob temporal contínuo, a água total e o custo por tique param de crescer.
- O nitrato sai pelo fundo; o amônio fica.
- A minhoca evento não aparece no seco e aparece depois da chuva; nunca deixa nada dentro de sólido.
- Determinismo: a mesma semente dá o mesmo roteiro e a mesma fase.

## Critérios para o Marco aprovar
- A fase deixa de ser parada: chove, seca, a vida acorda e dorme com a água.
- Chuva longa não deixa o jogo lento.
- As quatro chuvas são diferentes de ver e de efeito.
- A minhoca é um acontecimento: dá para sentir que ela vem.
- Dá para planejar pela previsão.
