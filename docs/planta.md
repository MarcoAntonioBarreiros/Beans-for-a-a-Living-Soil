# A planta: raiz no solo, parte aérea e o zoom entre as escalas

06/12/2026. Decisões do Marco nesta data:
- A raiz é **ator principal** e tem de ser bonita: **esqueleto vivo com pele de textura**, a mesma
  família de técnica da minhoca e do nematoide (corrente + textura reta). A raiz pintada com o
  pincel foi descartada.
- A parte aérea é **animada** (vento, chuva, murcha, crescimento), não troca de figura em stop motion.
- A planta inteira aparece por **zoom contínuo** entre escalas (opção B). Sem janela fixa.

Arte: lote 22 (`C:\Users\marco\Downloads\Claude\deep-roots-arte\A2-lote22-planta.md`).
Ferramenta de corrente já existente: `C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\ferramentas\corrente.js`.

Duas etapas: **P1** (a raiz na fase) e **P2** (a parte aérea e o zoom).

---

## 0. As escalas

| Nível | Escala | O que mostra |
|---|---|---|
| **Micro** (a fase) | 1 célula ≈ 30 µm | A fase simulada: ~6 × 4 cm de solo junto ao colo da planta |
| **Macro** (a lavoura) | 1 px ≈ 1 mm | O feijoeiro inteiro (40 a 50 cm), o perfil do solo, a palha, o céu, a chuva e o vento |

Números para orientar o tamanho das coisas na fase:
- **Colo (hipocótilo) na superfície:** 4 a 7 mm, ou seja, **~150 a 200 células** de largura. É o
  tronco do mundo do colêmbolo.
- **Raiz principal perto do colo:** 1 a 2 mm, **~35 a 65 células**.
- **Laterais de 1ª ordem:** 0,3 a 0,6 mm, **~10 a 20 células**.
- **Laterais finas:** 0,15 a 0,3 mm, **~5 a 10 células**.
- **Pelos radiculares:** 1 célula de largura, 3 a 30 de comprimento.
- **Nódulos:** os do lote 13.

A fase fica **logo abaixo do colo**, onde o feijoeiro concentra os nódulos (os primeiros 10 cm).
Isso é verdadeiro e é onde está a ação.

---

## P1. A raiz na fase

### 1. Esqueleto
- Cada ramo é uma **linha de nós** (polilinha). O ramo cresce **pela ponta**, guiado pela umidade,
  pela gravidade, pelos obstáculos e pelos poros (o agente tipo Lemmings do plano).
- As laterais brotam **atrás da ponta**, em intervalos; a ordem do ramo define a grossura.
- A grossura aumenta um pouco com a idade (perto do colo é mais grossa).
- O **colo** desce da superfície como uma coluna; dele saem a raiz principal e raízes adventícias.

### 2. Pele
- **Tira de textura** varrida ao longo do esqueleto (a textura reta deformada pela corrente,
  como na minhoca). A tira é **repetível** no comprimento, porque a raiz cresce.
- **Ponta:** sprite da **coifa** com a zona meristemática, um pouco translúcida, e um halo de
  **mucilagem** (o material que já existe) em volta.
- **Pelos radiculares:** linhas de 1 px desenhadas pelo motor, **só na zona jovem**, atrás da ponta.
  Ondulam na água e murcham no seco.
- **Nódulos:** sprites do lote 13 presos às laterais, com os 5 estágios e as máscaras.
- **Idade:** a parte nova é creme e translúcida; a velha fica **suberizada** (marrom), por máscara.

### 3. Estados (por máscara de cor, como os nódulos)
- **Ferida:** onde o J2 de nematoide se fixou (o G4 já marca).
- **Podridão:** a mancha escura do Fusarium que **corre pela tira** ao longo do ramo.
- **Seca:** **a raiz encolhe** e perde contato com o solo (abre uma fresta de ar em volta). Real.
- **Morta:** encolhe, escurece e vira canal (como o G4 já faz).
- **Lesão por ácido** (para o J2): mancha pálida.

### 4. Movimento
- **Circumnutação:** a ponta oscila devagar enquanto cresce (real).
- **Pelos** ondulam com a água que passa.
- **Exsudato:** partículas que saem da zona da ponta (já há o gradiente que o J2 de nematoide segue).
- A minhoca não empurra raiz grossa; **quebra as finas**.

### 5. Ligação com a grade
- O esqueleto **carimba** a raiz na grade (material de raiz) para a água, as partículas e o
  colêmbolo colidirem. O desenho vem do esqueleto, não das células.
- O que acontece na grade (ferida, ácido, Fusarium, queima) volta para o **estado do segmento**.
- A raiz **bebe**: retira água das células vizinhas da zona de pelos (a saída de água que o motor
  ainda não tem; o C1 calibra).
- Reaproveite a lógica do `raizviva.js` (onde plantar, ramos que morrem e viram canal, feridas) e
  troque o desenho por este.

### 6. Critérios para o Marco aprovar o P1
- A raiz é bonita de perto: textura, coifa, pelos, nódulos.
- Cresce de verdade durante a partida, com a ponta oscilando.
- A grossura faz sentido (o colo é um tronco; as laterais finas são fios).
- Seca: a raiz encolhe e os pelos murcham.
- Os estados aparecem (ferida, podridão, morta).
- O colêmbolo colide e anda sobre a raiz.

---

## P2. A parte aérea e o zoom

### 7. O feijoeiro animado (nível macro)
Mesma técnica: **caule e pecíolos são correntes com mola** (como a capa do Noita e o nosso
nematoide); folhas, flores e vagens são **sprites presos nos nós**.

- **Crescimento V0 a R9** ganhando estrutura, não trocando figura:
  - V0–V1: germinação **epígea**: o hipocótilo sai em **gancho** e ergue os **cotilédones**.
  - V2: as **folhas primárias**, simples, opostas e cordiformes.
  - V3–V4: os **trifólios** (folíolo central simétrico, laterais assimétricos).
  - R5–R6: botões e **flores** (brancas no carioca, violetas no preto, conforme a cultivar).
  - R7–R8: **vagens** verdes enchendo.
  - R9: vagens maduras (palha), folhas amarelando e caindo.
- **Vento:** o caule balança; cada folíolo gira e tremula sozinho.
- **Chuva:** a gota bate na folha e a folha cede.
- **Murcha:** o pecíolo perde a mola e a folha pende. Mostra a água da planta sem frasco.
- **Paraeliotropismo:** no calor e na seca, os folíolos se viram de perfil para o sol (real no
  feijoeiro).
- **Nictinastia:** à noite as folhas se dobram para baixo (o movimento de "sono" do feijoeiro,
  real; Darwin o estudou).
- **Sintomas por máscara** em cada folha, com as cores do lote 16: falta de N (amarelece primeiro
  as folhas velhas), falta de P, lesões, lesões contidas pela ISR.

### 8. O macro do solo
- Abaixo da superfície, o **perfil do Latossolo** em textura macro, com a **palha** por cima.
- O **sistema radicular inteiro** desenhado em linhas a partir do mesmo modelo da planta (o
  esqueleto da fase é um trecho dele).
- A **fase aparece como um retângulo pequeno** junto ao colo, com a marca de "você está aqui".
- **Céu:** cor por hora do dia e por tempo; nuvens; a **chuva que vem** (a previsão do C1 se vê
  aqui: é um motivo de jogo para subir).

### 9. O zoom (opção B)
- Um botão **"subir"** afasta a câmera numa **transição contínua** do colêmbolo até o feijoeiro,
  e "descer" volta.
- Na transição, a fase é desenhada reduzida dentro do macro e se funde com o retângulo do macro
  (troca de nível de detalhe, sem corte seco).
- **A simulação da fase continua rodando** durante o zoom (ou pausa, se o custo pedir; meça e diga).
- No macro, o tempo pode correr mais rápido (proponha).

### 10. Critérios para o Marco aprovar o P2
- O feijoeiro parece vivo: vento, chuva, murcha, sono à noite.
- Cresce de V0 a R9 de forma contínua.
- O zoom é uma viagem de escala, sem corte.
- A fase está no lugar certo (junto ao colo) e o retângulo deixa isso claro.

---

## 11. Ordem
1. J1 (o colêmbolo), que não depende da planta.
2. Lote 22 de arte, em paralelo ao J1.
3. **P1** (raiz na fase), depois **P2** (parte aérea e zoom).
4. Depois: C1 (clima), J2, Q1, como no `cargas-e-reacoes.md`.
