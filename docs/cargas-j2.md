# J2: as cargas do colêmbolo e os elementos que faltam no mundo

07/12/2026. Implementa as seções 2 a 6 do `docs/cargas-e-reacoes.md` (cópia de
`C:\Users\marco\Downloads\Claude\deep-roots-arte\cargas-e-reacoes.md`). O J1 deixou a estrutura dos
órgãos, o jato d'água e o ar comprimido; aqui entram as outras cargas, os gases e tudo o que elas
precisam encontrar no mundo.

Duas partes, com uma parada para o Marco testar entre elas:
- **Parte A:** os elementos que faltam no mundo (insumos, bolsões de gás, novas colônias, o ciclo do P).
- **Parte B:** as cargas e os gases nos órgãos, e as respostas do mundo.

Antes da Parte A, três ajustes que o Marco apontou no J1 (`docs/decisoes.md`, "J1 aprovado"),
porque mexem com a coleta das cargas:
- **Não andar sobre a vegetação:** as colônias do recife deixam de ser superfície. Agora elas são
  munição: o colêmbolo encosta e aspira, mas não pisa nelas.
- **Não andar sobre grãos em queda:** partícula caindo não é chão.
- **Orientação do corpo:** corrija o que o Marco apontou.

Licença: **causa e direção verdadeiras; tempo, escala, intensidade e brilho do jogo.**

---

## Parte A — os elementos que faltam

### A1. Insumos na fase (o gerador coloca)
- **Calcário:** lentes perto da superfície (calagem). O material já existe.
- **Superfosfato:** grânulos no **sulco de plantio**, ao lado do colo. O material já existe.
- **Rizóbio:** faixa de colônias **no sulco** (inoculação no sulco, prática real). Não fica numa
  semente: a germinação do feijoeiro é epígea e a semente sobe com os cotilédones.
- **Manejo como parâmetro da fase** (`?manejo=direto|convencional`, padrão direto):
  - plantio direto: palha na superfície e a maior parte dos agregados **com EPS** (o `bio.eps` que já
    existe);
  - convencional: pouca palha, agregados **sem EPS** (desmancham e selam com a chuva forte, pelas
    reações que já existem).

### A2. O ciclo do P (o mais didático do jogo)
- **Fixação (reação nova):** a pluma de P (soluto `FOSFATO`) que encosta no **óxido de ferro**
  perde o brilho e fica presa. O óxido passa a guardar P (um estado do óxido: "com P").
- **Liberação:** o ácido que dissolve um óxido **com P** solta **P e Fe** juntos. Hoje só sai Fe.

### A3. Bolsões anóxicos e gases
- **Bolsão anóxico:** solo **encharcado com matéria orgânica** por tempo suficiente. O gerador
  coloca alguns nas partes baixas, e eles também se formam durante a partida, depois de chuva forte.
  Produzem gás aos poucos (o `GAS` com pressão que já existe).
- **Metano:** o gás comum do bolsão. Inflamável (a parte `f` do `air.js` já é o metano). Não acende
  sozinho.
- **Fosfina:** gás novo. Aparece no bolsão anóxico **que tem P por perto** (pluma de P, superfosfato
  ou óxido com P). **Acende sozinha ao encontrar o ar.** É a faísca química do jogo.
- **Fogo-fátuo:** um bolsão com fosfina aberto (pelo colêmbolo, pela minhoca, por explosão) solta o
  gás, a fosfina acende no ar e incendeia o metano. Proponha a cor da chama: a de metano real é
  azulada, o que separaria a chama de gás (azul-pálida) da brasa de matéria orgânica (laranja).
- **CO₂:** sai da efervescência do calcário com ácido (já existe) e da respiração nos bolsões em
  decomposição. **É mais pesado que o ar:** escorre para baixo e enche os poros (hoje o gás do
  `air.js` sobe). **Apaga o fogo** que encosta.
- **N₂O:** solto pelas colônias de desnitrificante (Parte B). Fica no ar como densidade própria.
  **Acelera o fogo:** a chama numa zona com N₂O corre mais rápido e solta mais faíscas.

### A4. Pioverdina
- **Soluto novo**, verde e **luminoso** (emissão do M5). A Pseudomonas solta na água (Parte B).
- Ao encontrar **Fe dissolvido**, captura o Fe e **o brilho apaga** (o Fe sai da água).

### A5. Colônias novas no recife (o arsenal)
Mesmas regras de forma e cor do G3 (família de cores, mancha mínima, contorno, no máximo cinco
famílias por tela). Cada uma precisa ser reconhecível de longe, porque é munição:
- **Solubilizadora de fosfato:** de preferência perto de óxido.
- **Pseudomonas fluorescente:** a única colônia com **brilho verde** (o verde vivo é o sinal da
  pioverdina).
- **Bacillus:** colônia de bordas rugosas, com biofilme.
- **Desnitrificante:** só em zonas úmidas.
- **Rizóbio:** a faixa do sulco (A1).
- O **Trichoderma** já existe no recife.

Ferramentas de depuração para pôr cada coisa nova (materiais, colônias, bolsões, gases).

**Parada para o Marco testar a Parte A.** O que observar:
- a pluma de P apagando no óxido;
- um bolsão anóxico enchendo de gás depois da chuva;
- fogo-fátuo ao abrir um bolsão com fosfina;
- o CO₂ escorrendo e apagando uma chama;
- as colônias novas reconhecíveis;
- a diferença entre plantio direto e convencional na chuva forte.

---

## Parte B — as cargas e as respostas

### B1. Coletar e usar
- **Colóforo:** encostar numa colônia e aspirar carrega **aquela carga** (doses). Um tipo por vez;
  esvaziar para trocar.
- **Plastrão:** dentro de um bolsão de gás, troca o ar pelo gás do bolsão (metano, fosfina ou CO₂).
  Um gás por vez.
- Modos de uso (o J1 já tem jato, bolha e salto com descarga):
  - **Esfregar** (novo): encostado numa superfície, segurar deposita devagar e com precisão. É o
    jeito de inocular a raiz.
  - **Gota-mina** (nova): deixa uma dose parada, que age depois.

### B2. As cargas biológicas
Cada carga sai como **partículas de microcolônia** (o `MATERIA` com biologia das partículas do M3)
e, ao assentar, **vira colônia** que age por um tempo.

| Carga | O que faz no motor |
|---|---|
| **Solubilizadora** | A colônia solta **ácido** (`SOL.ACIDO`) na água em volta. **Só age com água** (no seco, espera). O ácido dissolve óxido (Fe, e P se o óxido tiver P), dissolve calcário e amolece agregado sem EPS |
| **Pseudomonas** | Solta **pioverdina** na água: verde luminoso que captura o Fe e apaga |
| **Bacillus** | Ao cair, **espuma** de surfactina (bolhas brancas que estouram): a água em volta espalha e infiltra mais rápido por um tempo. Onde assenta, **cola os grãos** (EPS): areia solta vira agregado firme, e dá para fazer ponte e parede. Inibe fungos em volta |
| **Trichoderma** | Os esporos viram micélio verde que **cresce sobre o Fusarium** e o consome |
| **Desnitrificante** | Só age em solo **encharcado**. Solta **N₂O** no ar e conta o **nitrato perdido** (um contador que o frasco de N vai usar depois) |
| **Rizóbio** | **Esfregado** na zona jovem da raiz viva, forma um **nódulo** ali depois de um tempo (os sprites do lote 13, do primórdio ao maduro). Ácido forte por perto atrasa ou mata |

### B3. Os gases do plastrão
| Gás | Disparo |
|---|---|
| **Ar** | Como no J1 (o ar comprimido do M3) |
| **Metano** | A bolha vira nuvem inflamável no ar. Uma faísca acende |
| **Fosfina** | A bolha **estoura em faíscas** ao sair: acende metano, matéria orgânica seca, palha |
| **CO₂** | Nuvem pesada que escorre e **apaga o fogo** |

O colêmbolo não aspira fogo, e o fogo continua matando-o na hora.

### B4. Respostas do mundo
- **Minhoca:**
  - Ácido: solta muco, recua e desvia. Atingida de novo, morre e vira matéria orgânica.
  - Explosão: recua por reflexo.
  - Ela vai virar evento no C1; por enquanto, as respostas valem para as minhocas que já existem.
- **Recife:**
  - Ácido: as colônias desbotam. As concreções de ferro e manganês dissolvem e soltam metal.
  - Fogo: queima, e os esporos sobem.
  - Explosão: fragmenta em partículas que **recolonizam onde caem**. Explodir perto do Fusarium
    espalha o Fusarium.
- **Fusarium:**
  - Encostou numa **ferida** (a marca do J2 de nematoide na raiz): **infecta**. As células da raiz
    viram podridão, que avança pelo ramo, e o ramo morre e vira canal (a lógica do `raizviva.js`).
  - Cresce mais em solo úmido e compactado e com **Fe dissolvido** perto.
  - Para de crescer com pioverdina (sem Fe), Bacillus e Trichoderma por perto.
  - Esporos por **respingo** na chuva forte.
- **Nematoides:** explosão arremessa; ácido em dose alta mata; fogo mata.
- **Colêmbolo:** como no J1 (ácido fere, fogo mata, explosão arremessa).

---

## Testes (`npm test` antes de cada push)
- A matéria fecha: o que sai do colóforo e do plastrão entra no mundo; colônias que viram partícula
  e voltam a ser colônia conservam a biologia.
- Determinismo com a mesma semente e as mesmas entradas.
- Ácido da solubilizadora não aparece sem água.
- Fosfina acende ao tocar o ar; metano sozinho não acende.
- CO₂ apaga a chama que encosta.
- Pioverdina apaga ao capturar Fe, e o Fe sai da água.
- P fixado no óxido volta à água com ácido.
- Nenhum nódulo nasce fora da raiz viva.

## Critérios para o Marco aprovar
- Coletar no recife e disparar parece Noita: cada carga tem cara e comportamento próprios.
- O ciclo do P se vê: pluma brilhando, apagando no óxido, voltando com a solubilizadora, e o Fe
  solto alimentando o Fusarium até a Pseudomonas apagar o brilho dele.
- Dá para abrir caminho para a água com ácido e ar, selar e construir com Bacillus, e acender e
  apagar fogo com os gases.
- Inocular a raiz esfregando o rizóbio e ver o nódulo nascer.
- O mundo responde: minhoca recua do ácido, recife se espalha com a explosão, Fusarium entra pela
  ferida.

Pare para o Marco testar ao fim de cada parte, com a lista do que observar.
