# Gerador de fase — handoff para o Claude Code

06/12/2026. Primeira etapa de montagem do jogo depois da cena de teste. Decisões tomadas pelo
Marco na conversa de planejamento; registrar em `docs/decisoes.md` no primeiro commit.

## 0. O que o Marco quer

Uma fase com cara de **formigueiro**, como as cavernas do Noita: câmaras e corredores ligados,
blocos de terra com caráter e, por cima das superfícies, uma "pele" viva e colorida que cresce,
quebra e reage. Gerada **proceduralmente**, com variedade de uma safra para outra. A ferramenta
"pintura para mundo" de hoje pinta textura, mas não faz galerias: é preciso cavar à mão.

## 1. Forma da fase

- **Mais larga que alta.** Cada horizonte é uma faixa larga para explorar; as passagens para a
  faixa de baixo são poucas (bioporos, canais de raiz). Explora-se para os lados e desce-se por
  decisão.
- Tamanho inicial sugerido: 3 telas de largura × 4 de altura (a tela é a região ativa atual).
  Usar as páginas e o armazém frio que a arquitetura já tem.

  > **Substituído (06/12/2026, decisão do Marco).** A tela não é mais a região ativa: a tela tem
  > cerca de 692 células de largura e a região ativa é a tela mais uma margem. Para o slice
  > vertical, a fase tem **3 telas de largura × 3 de altura** (2080 × 1312 células). Ver
  > `decisoes.md`.
- Faixas, de cima para baixo: superfície com palhada; horizonte A (matéria orgânica, galerias
  largas); pé-de-grade (quase nada aberto, só bioporos atravessando); horizonte B vermelho
  (poros finos, canais de raiz, concreções); fundo (bolsões de Al³⁺, quase só mineral).
- Tudo a partir da **semente**, inteiro e determinístico.

## 2. A rede de poros é feita pela vida do solo

O gerador "conta a história" do solo antes da partida:

- **Minhoca anécica:** galerias **verticais permanentes** até a superfície, revestidas de
  coprólito. São as estradas estáveis e por elas entra luz.
- **Minhoca endógica (antiga):** galerias horizontais e sinuosas, em parte **preenchidas de
  coprólito** atrás (trechos abertos e trechos entupidos).
- **Raízes mortas:** canais que se ramificam e afinam para baixo. Use o código de crescimento da
  raiz para traçá-los e depois abra o canal.
- **Câmaras de empacotamento:** vazios onde os agregados não se encaixam.
- **Fendas:** só em bolsões de argila expansiva (o Latossolo tem argila pouco expansiva).
- A densidade de cada tipo muda com a faixa (seção 1).

## 3. O sólido: blocos com caráter

> **Corrigida pelo adendo `gerador-fase-materiais.md` (G1b, 06/12/2026).** Os tipos de terra não são
> texturas: o material de cada célula sai de uma **receita de mistura** por faixa e por bolsão, e a
> cor vem da textura do material daquela célula. Onde esta seção e o adendo divergem, vale o
> adendo.

- **Texturas de bloco por tipo de terra**, pintadas como peças e sorteadas por faixa e bolsão:
  terra com matéria orgânica; terra com raízes velhas; terra com restos de palhada; argila
  vermelha com concreções de ferro; argila com veios de gesso; terra compactada; terra com
  coprólitos (perto das galerias).
- Agregados, grãos de quartzo e pedras como **peças pintadas** (cor + material) encaixadas em
  volta das cavidades; os espaços entre elas viram microporos.
- A cor de cada célula vem da textura ou da peça e **viaja com ela** (camada do M1).
- Superfícies recebem **material de verdade, por regra**: filme de água no fundo côncavo das
  câmaras, coprólito na parede das galerias, matéria orgânica perto do topo.

## 4. O "recife do solo": crescimentos de superfície

Sobre as superfícies cresce uma pele viva, colorida e organizada, como um recife de coral, e
**não sujeira multicor**.

**Regras do mosaico**
1. **Cor por colônia, não por pixel.** Cada mancha é uma espécie, com uma família de 3 a 4 tons.
2. **Forma por espécie:** crosta, tufo, ramificado, cacho, agulhas, rede. A espécie se reconhece
   pela forma antes da cor.
3. **Tamanho mínimo de mancha** (nada de pixel colorido solto, exceto esporo). As colônias crescem
   a partir de um ponto e formam fronteiras nítidas entre si.
4. **Contorno de 1 pixel mais escuro** em cada colônia.
5. **No máximo cerca de cinco famílias por tela**, com uma dominante em cada microambiente.

**Zonas**
- **Junto à raiz viva:** o mosaico mais denso e colorido (a rizosfera é o recife; a cor indica
  vida e exsudato).
- **Úmido e escuro** (fundos de câmara): crostas e tapetes. **Seco** (tetos, perto do topo):
  tufos e pó.
- **Com a profundidade**, a vida rareia e o mineral toma conta.

**O que cresce, e onde**

| Onde | Crescimento | Forma | Comportamento |
|---|---|---|---|
| Superfície e palhada (só aí, porque precisam de luz) | Plântulas, musgo, líquen vermelho | Haste com folhas; almofada; crosta | Quebram; secam no veranico |
| Tetos e paredes úmidas perto de matéria orgânica | Micélio branco | Tufo ramificado | Cresce; comida do colêmbolo; rompe ao cavar |
| Matéria orgânica, palhada | Mixomiceto amarelo | Rede | **Rasteja devagar** |
| Paredes úmidas | Colônias vermelhas (*Serratia*) e rosadas (leveduras) | Crosta, cacho | Crescem; o colêmbolo pasta |
| Paredes secas | Actinomicetos | Pó branco-acinzentado | Soltam pó quando tocados |
| Paredes com Fusarium | Tapete róseo-violáceo | Crosta que avança | Infecta; o colêmbolo pasta |
| Perto do Trichoderma | Esporos verdes | Tufo | Soltam esporos quando tocados |
| Canais de raiz viva | Pelos radiculares | Penugem | Exsudam; quebram |
| Horizonte B | Agulhas de gesso, concreções de ferro e manganês | Agulhas facetadas; bolinhas | Quebram em estilhaços com brilho |
| Galerias de minhoca | Montinhos de coprólito | Cacho | Desmancham com água |

**Como gerar.** Cada tipo tem um pequeno gerador de pixel art (ramificação para micélio, haste e
folhas para plântulas, crescimento facetado para cristais etc.). O gerador de fase espalha as
"sementes" nas superfícies certas (teto, parede, chão; perto da água, da matéria orgânica ou da
raiz), e cada crescimento é desenhado pixel a pixel **como material**. Por isso é destrutível e
participa da simulação; vários continuam crescendo durante a partida (micélio, Fusarium,
mixomiceto).

**Regra de cor pendente de confirmação do Marco:** trocar "saturação é informação" por **"brilho
é informação"**: as colônias podem ter cor forte, mas são **foscas**; só os sinais da química
(sideróforo, plumas, faíscas) emitem luz. Até ele confirmar, implemente com a paleta forte e
fosca, e deixe a intensidade em `params.js`.

## 5. Durante a partida, o espaço muda

- **Minhoca anécica** viva: sobe e desce pela sua galeria vertical, que mantém aberta.
- **Minhoca endógica** viva: cava na horizontal comendo solo (agenda: matéria orgânica,
  umidade, fugir da luz) e **preenche o túnel atrás de si com coprólito** — passagem temporária.
- **Raiz viva** ocupa o poro por onde passa. Quando um ramo morre ao longo da safra, ele se
  decompõe e **vira canal**.
- **Colêmbolo** mastiga passagens pequenas (quando existir).
- **Fechamento:** desabamento, argila que incha com a chuva, raiz que preenche o poro, coprólito
  que entope.

## 6. Cenas especiais pintadas e a ferramenta

- **Cenas especiais** pintadas à mão e encaixadas pelo gerador: câmara-abrigo, bolsão de Fusarium,
  grânulo de adubo, bolsão de água sob pressão, câmara de nódulo.
- Estender `ferramentas/pintura-para-mundo.html` com três modos:
  1. **textura de bloco** (ladrilho que se repete sem costura aparente);
  2. **peça** (cor + material + transparência, para agregados, pedras, restos);
  3. **cena especial**, em que é possível pintar **ar e galeria** e marcar pontos de entrada.

## 7. Validação automática da fase

- Existe caminho da superfície ao fundo com folga para o colêmbolo (por enquanto, 12 células de
  altura livre; ajustar quando o corpo dele existir).
- Os abrigos são alcançáveis e espaçados.
- A raiz tem por onde descer.
- Nada desaba sozinho nos primeiros segundos.
- Se a semente falhar, o gerador corrige (abre a passagem mínima) ou sorteia de novo, e registra
  o que fez.

## 8. Etapas e paradas

| Etapa | Conteúdo | Ao terminar |
|---|---|---|
| G1 | Faixas, rede de poros (seção 2), preenchimento por textura de bloco, validação, sobreposição de depuração mostrando a rede | push, capturas de 3 sementes, **parar** |
| G2 | Peças pintadas e a ferramenta estendida (seção 6) | push, **parar** |
| G3 | Recife do solo (seção 4) | push, capturas, **parar** |
| G4 | Espaço vivo (seção 5): minhocas anécica e endógica, raiz que morre e vira canal | push, vídeo curto, **parar** |

- Branch nova **`gerador-fase`**, a partir da `cena-teste` com o M5 aprovado. **O M6 (medição)
  foi adiado pelo Marco** até existir ao menos um slice vertical de uma fase; registre isso no
  `decisoes.md`. Se o M5 não estiver aprovado no histórico, pare e avise.
- Cena: `?cena=fase&semente=N`.
- Regras de sempre: simulação inteira e determinística; parâmetros em `params.js`; `npm test`
  antes de cada push; merge na `main` só com autorização do Marco; não mexer na origem do GitHub
  Pages sem ele pedir.
- Testes novos: mesma semente gera a mesma fase; validação passa em 20 sementes seguidas;
  estabilidade em repouso.
