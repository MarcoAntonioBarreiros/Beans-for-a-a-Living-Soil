# P1: a raiz na fase

08/12/2026. Primeira etapa da planta. Design: `C:\Users\marco\Downloads\Claude\deep-roots-arte\planta.md`
(seções 0 a 6). Decisões do Marco nesta data:
- **Lote 22 aprovado**, copiado para `C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\oficiais\lote22-planta\`
  (`raiz\`, `feijoeiro\`, `macro\` e `motor-ciclo\`, com os motores de prévia como referência de lógica).
- **Safra de ~90 min:** o dia de 1 min do C1; o feijoeiro vai de V0 a R9 em uns 90 dias.
- **P1 primeiro** (a raiz na fase), parada para teste, **depois P2** (feijoeiro e zoom).

Formato de sempre: bancada (`?cena=p1&exp=<id>`) e tudo funcionando na fase, com o painel do mapa
levando a cada coisa nova.

---

## 1. O que a raiz nova substitui e o que ela mantém
- **Substitui o desenho** da raiz do gerador (G4, `raizviva.js`) pela raiz do lote 22: esqueleto que
  cresce, com pele de textura.
- **A raiz pintada some de vez** (pedido explícito do Marco: "aquela raiz pintada e feia"). Hoje o
  `plantarRaizes` pinta a raiz nas células da grade (miolo creme, contorno escuro, luz de cima). Essa
  pintura sai: na grade a raiz continua existindo como material (colisão, água, absorção), mas o que
  aparece na tela é só a pele do lote 22. Confira na fase, em várias sementes, que não sobra nenhum
  trecho de raiz pintada (inclusive os ramos que morrem: viram canal com a película de matéria
  orgânica, como no G4, sem a pintura creme).
- **Mantém e liga tudo o que já depende da raiz:**
  - os ramos que morrem e viram canal (G4) e a podridão do Fusarium que corre pelo ramo (J2);
  - as **feridas** do J2 de nematoide na zona da ponta;
  - os **nódulos** do rizóbio esfregado (J2), agora com o **nódulo séssil com bainha** do lote 22
    (`nodulo-sessil.json`), tingido pela leg-hemoglobina, com os estágios do lote 13;
  - o **exsudato** saindo das pontas jovens (E1);
  - a **absorção** de amônio e nitrato (E1) e de **água** (C1, "a raiz bebe");
  - a colisão: o colêmbolo anda sobre a raiz (superfície áspera) e não a atravessa.
- Tudo o que prende na raiz (nódulo, ferida, podridão, e no E2 a galha e a micorriza) liga-se aos
  **segmentos do esqueleto** e ao estado deles, não ao desenho.

## 2. Esqueleto e crescimento
- Ramos como polilinhas de nós que **crescem pela ponta**, no relógio do C1 (a raiz cresce durante a
  safra de 90 dias; no começo da partida ela já tem o tamanho do ponto da safra).
- Guiados pela umidade, pela gravidade, pelos obstáculos e pelos poros (o agente tipo Lemmings);
  param em pedra, quartzo e calcário; desviam do solo compactado (no convencional, o pé-de-grade do
  C1 segura a raiz principal, o que é real).
- **Ordens:** principal (perto do colo), laterais de 1ª ordem, laterais finas, adventícias do
  hipocótilo. As laterais brotam atrás da ponta, com as **bases em broto** do lote 22 (sem colar, sem
  linha escura).
- **Colo:** desce da superfície com as peças `raiz-colo-aereo`, `raiz-colo-linha-do-solo`,
  `raiz-colo-solo` e `raiz-transicao-colo` (175 → 55 px). A fase fica junto ao colo, da superfície
  até uns 4 cm: é onde o feijoeiro concentra os nódulos.
- A lógica de crescimento, as ordens e os nódulos no colo já existem no motor de prévia do lote 22
  (`motor-ciclo\ciclo_motor.js` e `planta_motor.js`). Use como referência; a raiz do jogo tem de
  conversar com a grade.

## 3. Pele
- Tiras repetíveis varridas ao longo do esqueleto (a técnica da minhoca e do nematoide), uma por
  ordem: principal jovem e madura, principal suberizada, lateral, fina.
- **Pontas** (coifa, meristema, alongamento) por ordem, e as **células de borda** soltando em volta
  da coifa (`raiz-celula-de-borda`), com o halo de mucilagem.
- **Pelos radiculares:** linhas de 1 px pelo motor, só na zona jovem; ondulam na água e murcham no
  seco.
- **Idade:** a parte nova creme e translúcida; a velha suberizada, por máscara.
- Tudo desenhado numa camada e **contornado no conjunto** (as versões `-miolo`), para nenhuma junta
  ter linha escura.

**Notas do agente de arte para o código** (achadas na página de prévia; registro do lote 22):
- não varrer pixels além da ponta nem antes da base (o último segmento arredondado fazia um anel
  escuro na frente da coifa);
- a bainha do nódulo vai **dobrada ao longo da raiz** (cada coluna presa à superfície), não girada
  como peça rígida;
- tapar furos de 1 px na camada antes do contorno, onde peça reta encosta em raiz curva.

## 4. Estados (máscara)
Ferida, podridão (corre pela tira), suberizada, **seca** (a raiz encolhe e abre uma fresta de ar em
volta; os pelos murcham) e **morta** (encolhe, escurece, vira canal).

## 5. Movimento
- **Circumnutação:** a ponta oscila devagar enquanto cresce.
- Pelos ondulando com a água que passa.
- A **minhoca quebra as raízes finas** no caminho; não empurra a raiz grossa.

## 6. Bancada
1. **Crescendo:** uma raiz da semente ao colo com laterais, no tempo acelerado.
2. **Úmido × seco:** a mesma raiz encolhendo e murchando os pelos no seco.
3. **Nódulos:** esfregar rizóbio e ver o nódulo séssil brotar com a bainha, sem linha escura.
4. **Feridas e Fusarium:** ferir, encostar Fusarium, a podridão correndo, o ramo virando canal.
5. **Bebe e absorve:** o solo secando a partir da zona de pelos; o nitrato sumindo em volta.
6. **Minhoca:** a endógica passando e quebrando as finas (na fase).

## Testes (`npm test` antes de cada push)
- A raiz nunca invade sólido duro; o colêmbolo nunca termina dentro dela.
- Os livros fecham (água, N) com a raiz nova.
- Os testes do J2, E1 e C1 que usam a raiz continuam passando.
- Determinismo.

## Critérios para o Marco aprovar
- A raiz é bonita de perto e não tem linha escura nas juntas.
- Cresce durante a partida, com a ponta oscilando.
- O colo é um tronco; as finas são fios.
- Nódulo, ferida, podridão e seca aparecem na raiz certa, no lugar certo.
- Tudo que já existia continua funcionando com ela.
