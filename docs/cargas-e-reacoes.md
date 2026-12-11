# Cargas e reações: o que o colêmbolo carrega e como o mundo responde

06/12/2026. Decisões do Marco nesta data. É a base das próximas etapas: J1 (colêmbolo jogável),
C1 (clima), J2 (cargas), Q1 (origem dos materiais e matriz de interações).

**Substitui** a regra "o colêmbolo não atira bactérias" (plano v2, seção 5, e `docs/decisoes.md`
de 06/12). Agora ele dispara, com mira, o que carrega nos órgãos do corpo. Os três modos de
depositar continuam e viram modos de usar a mesma carga (seção 2.2).

Licença, como sempre: **causa e direção verdadeiras; tempo, escala, intensidade e brilho do jogo.**

---

## 1. O princípio

O jogo é um mundo de materiais que reagem entre si, como o Noita. O colêmbolo é o único bicho
controlado. A munição dele é **o que ele coleta no mundo**: passou pela colônia de solubilizadora,
carregou ácido; entrou num bolsão encharcado, encheu o plastrão de gás do pântano. O recife (G3)
e os bolsões viram o arsenal.

O que o jogador faz com isso: **abrir caminho para a água chegar à raiz, selar para ela não
escapar, destruir, acender, apagar, inocular.** A água é o quebra-cabeça central.

Minhoca, nematoides, ácaros e raiz continuam autônomos. O Miguelito fica fora (talvez volte como
observador).

---

## 2. Os três órgãos

| Órgão | Base real | Guarda | Usa para |
|---|---|---|---|
| **Colóforo** (tubo ventral) | Absorve água dos filmes e serve de adesão no pouso | **Líquidos:** água, suspensões de bactérias | Jato mirado, esfregar, gota-mina |
| **Plastrão** (ar preso na cutícula hidrofóbica) | É o que deixa o colêmbolo vivo debaixo d'água | **Gases:** ar, metano, fosfina, CO₂ | Bolha disparada com mira |
| **Fúrcula** (a mola do salto, presa no retináculo) | Salto real, potente e meio descontrolado | Nada | Propulsão, mira do disparo, impacto |

### 2.1 Coletar
- **Colóforo:** aspira ao encostar em água livre, num filme d'água ou numa colônia do recife (uma
  carga por vez; a quantidade em doses).
- **Plastrão:** enche de ar sozinho fora da água. Dentro de um bolsão de gás, troca o ar pelo gás
  do bolsão (metano, fosfina, CO₂). Um gás por vez.
- Esvaziar um órgão é uma ação (para trocar de carga).
- **Ácido puro (fase da água, 11/12/2026):** segurando Aspirar na margem do lago de ácido, o colóforo
  enche de ácido (a mesma capacidade da água: `DOSE × DOSES` = 360 células). É uma carga nova
  (`C_ACIDO`), com nome na tela ("ácido forte" ou "ácido fraco", pela força) e pílulas lilás. A
  força é a média do que entrou (o lago tem força `ACID_DOSE` = 200; diluído, entra diluído). O
  colóforo puxa pela superfície do corpo de ácido em que encosta (até `ACIDO_R` da borda do corpo, o
  de cima primeiro): a margem não seca à frente dele. Aspirar pela margem não fere; o ácido que
  encosta no corpo continua ferindo.

### 2.2 Usar
- **Jato** (colóforo) ou **bolha** (plastrão): segurar para mirar, soltar para disparar na direção
  da mira.
- **Esfregar:** encostado numa superfície (pelo radicular, parede), deposita devagar e com
  precisão. É o jeito de inocular a raiz.
- **Gota-mina:** deixa a carga parada, e ela age depois (útil para o desnitrificante, seção 3).
- **Salto com descarga:** no ápice do salto, o corpo se sacode e solta uma nuvem do que estiver
  no colóforo. Cobre área, perde precisão.
- **Tiro de ácido:** sai como a cápsula de ácido (`CARGA.ACIDO`), levando só o ácido que estava no
  colóforo (uma dose de 120 células por tiro, gota a gota, com a força que tinha; nada é criado).
  No teto gruda e, se o teto é **calcário**, a gota grudada efervesce com ele (sai CO₂ para o ar da
  cavidade) e sobe para o buraco que abriu, enquanto tiver força: um colóforo cheio de ácido forte
  abre o tampão de 6 de espessura em menos de 20 s.

---

## 3. Cargas biológicas (colóforo)

Cada carga sai como **partículas de microcolônia** (o sistema do M3) que reagem onde caem. Elas
são vivas: quando assentam, viram colônia que continua agindo por um tempo.

| Carga | Onde coleta | O que faz | O preço | Ciência |
|---|---|---|---|---|
| **Solubilizadora de fosfato** | Colônia nova do recife | As colônias soltam **ácido** em volta. O ácido dissolve **óxido de ferro** (libera **P e Fe**), dissolve **calcário** (que o neutraliza), amolece agregado sem EPS | Fere a minhoca. Desbota o recife. O **Fe solto alimenta o Fusarium** | Ácidos orgânicos (glucônico, por exemplo). Intensidade do jogo |
| **Pseudomonas fluorescente** | Colônia nova do recife, **verde brilhante** | **Pioverdina** (verde luminoso) que captura o Fe dissolvido. O brilho **apaga ao capturar**. Fusarium sem Fe para de crescer | Inútil onde não há Fe solto | Sideróforo; a fluorescência apaga com Fe³⁺. É a briga do ferro. Combo: solubilizadora, depois Pseudomonas |
| **Bacillus** | Colônia nova do recife | **Surfactina:** espuma que espalha a água, infiltra e desaloja grãos. **EPS:** onde assenta, cola grãos (pontes, paredes, agregado firme que resiste à chuva). Inibe fungos | Gasta a carga devagar | Lipopeptídeos e biofilme reais |
| **Trichoderma** | Já existe no recife | Esporos viram micélio verde que **cresce sobre o Fusarium** e o consome | Compete com o micélio bom | Micoparasitismo. Colêmbolos carregam esporos de fungo de verdade |
| **Desnitrificante** | Colônia nova, em zona úmida | Só age em solo **encharcado**: consome **nitrato** e solta **N₂O**, o **acelerante do fogo** (seção 4) | O **frasco de N cai** | Desnitrificação real. Concentração do jogo |
| **Rizóbio** | Faixa de colônias no **sulco de plantio** (inoculação no sulco; a germinação é epígea e a semente sobe) | Não briga. Esfregado no pelo radicular, vira **nódulo** | Ácido forte por perto mata | É a carga que ganha a safra |

---

## 4. Gases (plastrão) e fogo

| Gás | Onde coleta | O que faz |
|---|---|---|
| **Ar comprimido** | Qualquer lugar fora da água | Estouro seco, **com o mesmo visual do tiro de ar comprimido do M3** (explosão de partículas, clarão, tremor). Empurra grãos e água, é mais forte em poro fechado, arrebenta conforme a dureza do material. Não queima. Debaixo d'água a bolha sobe e desloca a água |
| **Metano** (gás do pântano) | Bolsão **anóxico**: encharcado e com matéria orgânica | **Combustível.** Nuvem que sobe e espalha. Com faísca, queima; sob pressão, detona (reações `combustao` e `detonacao` que já existem) |
| **Fosfina** | Bolsão anóxico **com P por perto** (pluma de P, superfosfato, óxido com P) | **A faísca química.** A mistura de fosfina com difosfano **acende sozinha no ar**. A bolha disparada estoura em faíscas: substitui a faísca do lançador |
| **CO₂** | Efervescência do calcário, respiração (raiz, bolsões de decomposição) | **Apaga o fogo** (sufoca). Mais pesado que o ar: escorre para baixo e enche poros |

### 4.1 O fogo
- **Combustível:** metano (e palha, matéria orgânica seca, peças do lote 21).
- **Faísca:** fosfina.
- **Acelerante:** N₂O do desnitrificante (a chama numa zona com N₂O é mais quente, rápida e
  violenta).

O **fogo-fátuo** é o evento natural: quando um bolsão anóxico é aberto (pelo colêmbolo, pela
minhoca ou por uma explosão), o gás encontra o ar e acende sozinho. É a luz dos pântanos, o
boitatá do folclore. Licença: a fosfina no solo é real, mas pouca; a ignição espontânea fica
exagerada.

**A queimada** é evento de superfície (do agricultor): queima palha e serapilheira e **mata a camada
de microrganismos de cima**. O calor aprofunda poucas células. O colêmbolo sobrevive descendo.

O colêmbolo **não aspira fogo** (morreria). Ele provoca (abre bolsão, dispara metano e fosfina) e
combate (CO₂, água).

---

## 5. Como o mundo responde

### 5.1 Minhoca (agora um **evento**; seção 7)
- **Ácido:** solta muco, recua e desvia. Atingida de novo, **morre**, vira matéria orgânica e pesa no
  laudo de saúde do solo.
- **Explosão e ar comprimido:** recua por reflexo (fibras gigantes).
- **Temporal:** sobe para perto da superfície.
- **Seca:** enrola e para (estivação).
- **Come microrganismos no caminho e os solta nos coprólitos.** Uma carga deixada no caminho dela
  se espalha pela fase (minhocas dispersam rizóbio e solubilizadoras de verdade).

### 5.2 Recife (G3)
- **Água:** colônias crescem e incham; mixomiceto rasteja; **Pilobolus dispara os esporângios em
  direção à luz** (real).
- **Seca:** encolhe, vira pó; líquen dorme.
- **Ácido:** colônias desbotam; **concreções de ferro e manganês dissolvem** e soltam metal.
- **Fogo:** queima; os esporos sobem.
- **Explosão:** fragmenta em partículas que **recolonizam onde caem**. Explodir perto do Fusarium
  espalha o Fusarium.

### 5.3 Fusarium (material do recife que ganha funções)
- Cresce pela superfície, como já faz.
- A chuva espalha os conídios dos **esporodóquios por respingo** (real).
- **Encostou numa ferida** (a que o J2 de nematoide marca na raiz): **infecta**. As células da raiz
  viram **podridão**, o apodrecimento avança pelo grafo da raiz, o ramo morre e vira canal.
- **Favorecem:** solo úmido e compactado; **Fe solto**.
- **Freiam:** pioverdina (tira o Fe), Trichoderma, Bacillus.

### 5.4 Nematoides
- **Explosão e ar comprimido:** arremessados como partículas.
- **Ácido:** param e morrem se a dose for alta.
- **Fogo:** morrem.
- O resto como no G4 (só na água, anidrobiose no seco, levados pela enxurrada).

### 5.5 Colêmbolo
- **Água:** flutua (cutícula hidrofóbica); a corrente o carrega; não se afoga (plastrão).
- **Seca:** **desidrata** (colêmbolos são sensíveis à seca, real). Reidrata bebendo pelo colóforo.
- **Ácido:** perde integridade.
- **Fogo:** morre.
- **Explosão:** arremessado; dano se for forte.
- **Minhoca passando:** empurrado; esmagado se ficar no caminho do corpo.

### 5.6 Materiais
- **Agregado sem EPS:** desmancha com água rápida (desagregação, que é ar comprimido de verdade
  dentro do agregado) e sela a superfície.
- **Agregado com EPS:** resiste.
- **Peças do lote 21** (folhas, palha, sementes, fungos, exúvias): são matéria; molham, secam,
  queimam, se partem e se decompõem.

---

## 6. De onde vem cada material

Três origens:

- **Natural (o gerador coloca):** óxido de ferro (Latossolo), concreções, quartzo, basalto, bolsões
  anóxicos nas zonas que acumulam água.
- **Insumo (evento do agricultor):** **calcário** (calagem, lentes perto da superfície), **superfosfato**
  (grânulos no sulco de plantio), **rizóbio inoculado no sulco**, queimada, (depois) irrigação.
- **Vida (os organismos produzem):** ácido, pioverdina, EPS, gás do pântano, coprólito, N₂O, CO₂.

**O loop do P (o mais didático do jogo):** o superfosfato dissolve com a água e vira a pluma de P
brilhante. A pluma encosta no óxido, **o brilho apaga e o P fica preso** (fixação de P do
Latossolo, verdadeira e visível). A solubilizadora solta o P de volta, mas solta Fe junto, e o Fe
alimenta o Fusarium. A Pseudomonas captura o Fe.

**Manejo como parâmetro da fase:** plantio direto com palha dá muito agregado com EPS (resiste à
chuva); convencional dá agregado sem EPS (desmancha e sela). Fases diferentes que ensinam saúde do
solo.

---

## 7. Clima e eventos

### 7.1 Água
- **Entra:** só pela **chuva** (por enquanto). A umidade inicial depende da estação. A irrigação
  fica para depois, como evento do agricultor.
- **Sai:** drenagem pelo fundo, evaporação na superfície e **a planta bebendo** pela raiz (no
  veranico, o solo seca a partir da raiz). A saída pela raiz ainda não existe no motor.

### 7.2 Intensidades de chuva
| Chuva | O que faz |
|---|---|
| **Garoa** | Molha a crosta e evapora. Faz o recife crescer |
| **Moderada** | Infiltra pelos macroporos |
| **Forte** | Respinga, sela a superfície descoberta, desagrega o que não tem EPS, espalha esporos de Fusarium |
| **Temporal** | Enxurrada, solo saturado, bolsões anóxicos se formam, minhoca sobe. É quando o desnitrificante funciona |

A duração conta tanto quanto a intensidade.

### 7.3 Roteiro de safra
- A safra (V0 a R9) segue um **roteiro** de chuvas e veranicos, com sorteio. O jogador não
  controla a chuva. O botão de chuva vira **depuração**.
- **Previsão** na interface, para o jogador se preparar (como o ciclo de chuva do Rain World).

### 7.4 A minhoca como evento
A minhoca tem ~2300 células (maior que a fase). Para o colêmbolo, é um fenômeno geológico.
- **Aviso:** tremor, grãos pulando, som grave vindo de um lado.
- **Passagem:** destrói tudo; o colêmbolo foge ou se agarra.
- **Depois:** túnel novo e coprólitos ricos em N e microrganismos. Ela destrói, mas deixa um
  presente.
- **Gatilho:** a umidade. Solo úmido traz minhoca; no veranico ela some.
- Só pesa no processamento enquanto passa.

---

## 8. Ordem das etapas

1. **J1:** colêmbolo jogável (corpo, movimento, salto com mira, água, câmera, órgãos com água e ar
   comprimido de teste).
2. **P1 e P2:** a planta (raiz na fase com esqueleto e pele de textura; feijoeiro animado e zoom
   entre escalas). Ver `planta.md`. Vem antes do clima porque é a planta que bebe a água.
3. **C1:** clima (roteiro de safra, intensidades, água que entra e sai, raiz bebendo, minhoca como
   evento, queimada).
4. **J2:** cargas biológicas e gases (seções 3 e 4), colônias novas no recife, fogo-fátuo, e os elementos da
   seção 6 (o Q1 vem junto). Ver `handoff-j2-cargas.md`.
5. **Q1:** origem dos materiais (seção 6), manejo da fase, matriz de respostas (seção 5), Fusarium
   com funções.
6. Objetivo da safra (frascos, fim da safra, laudo).
7. Ameaças (ácaro predador do lote 17, Fusarium entrando pela ferida).
8. Slice vertical. Depois: M6 e desempenho.

## 9. Pendências
- Irrigação (depois, como evento).
- Misturar cargas no mesmo órgão (não por enquanto).
- Galha e fêmea do nematoide; ISR pelo grafo da raiz.
- Som.
