**Plano de jogo — versão 2**

Um colêmbolo na rizosfera do feijoeiro · jogo de simulação em pixel · 05/12/2026

Esta versão consolida a conversa de hoje: o plano v1, a proposta do Gemini (“Exsudato”) e as suas decisões. Ela substitui a v1. Onde algo ainda é decisão sua, está na seção 15.

# 1. O que mudou desde a v1

- **O protagonista é um colêmbolo**, não o Miguelito. O Miguelito fica no jogo de plataforma.

- **Escala de cerca de 30 µm por pixel.** Cada célula do falling sand corresponde a um grão de areia fina ou de silte.

- **O relógio é o ciclo da água nos dois sentidos:** chuva (encharcamento e anoxia, exige abrigo) e veranico (seca, desidratação).

- **A partida é uma safra do feijoeiro, com fim.** Não há descida infinita.

- **Os microrganismos não seguem o jogador como Pikmin.** São carga: o colêmbolo os leva no corpo e os deposita (dispersão forética), e depois eles agem sozinhos.

- **Microrganismo é pixel simulado, e a cor é o status.** Nada de borrão.

- **Entram:** frascos da planta, reações químicas e físicas em cadeia, fluidos de verdade, luz e uma regra de licença artística para o espetáculo.

# 2. O jogo

Você é um colêmbolo no sistema poroso de uma lavoura de feijão. Vive na janela entre afogar e secar: a chuva enche os poros e tira o oxigênio; o veranico seca o solo e desidrata. Ácaros caçam você; uma minhoca do tamanho de um prédio atravessa o mapa. A raiz do feijoeiro cresce sozinha, e é dela que vem a vida ao redor. Ao passar por colônias de bactérias e fungos, você as carrega no corpo e as deposita em outro lugar, e cada uma muda o mundo do seu jeito: nódulos, túneis que não desabam, ferro roubado de um patógeno, fósforo liberado. Sobreviver é o seu problema; levar a planta até as vagens é o objetivo.

| **Referência**                      | **O que levamos**                                                                                                            |
|-------------------------------------|------------------------------------------------------------------------------------------------------------------------------|
| Rain World                          | Vida artificial com agenda própria; o jogador no meio da cadeia alimentar; animação procedural; o ciclo da chuva e o abrigo. |
| Noita, Sandspiel, PixelJunk Shooter | Tudo simulado e reagindo: fluidos, gases, reações em cadeia que o jogador dispara.                                           |
| Burrow                              | Um corpo que cava num terreno que desaba e inunda, num subsolo escuro.                                                       |
| Lemmings                            | A raiz: agente autônomo cujo caminho o jogador só prepara.                                                                   |

# 3. Regras de projeto

- **Sobreviver mantém o colêmbolo vivo; só as PGPBs ganham a safra.** A pontuação são as vagens, e sem rizóbio, biocontrole e ISR a planta não chega lá. É a regra que impede o jogo de fugir do tema.

- **Licença artística:** a causa e a direção são verdadeiras; tempo, escala, intensidade e brilho são do jogo. O brilho é convenção do jogo para atividade química, não bioluminescência inventada. Não vale inverter causa nem dar a um organismo papel falso.

- **A simulação decide, o desenho mostra.** O hash da simulação é o mesmo com os efeitos ligados ou desligados.

- **Microrganismo é pixel simulado; a cor é o status.** Cada pixel é uma microcolônia, não uma célula.

- **Os frascos mostram a planta, não o solo.** No solo, a leitura é local, pelo farejar.

- **O colêmbolo não carrega nutrientes** até a raiz: quem move os elementos são os organismos e a água. A exceção real são as fezes dele.

- **Todo efeito é consequência de algo;** nada decorativo que possa ser confundido com mecânica.

- **Não existe estado sem saída.**

- **Plataforma:** web, sempre em paisagem; simulação na CPU, desenho na GPU.

# 4. A escala

Com o colêmbolo medindo cerca de 1 mm em uns 30 pixels, cada pixel vale uns 30 µm:

| **Tem corpo visível**                                                                    | **Vira material, película ou campo**     |
|------------------------------------------------------------------------------------------|------------------------------------------|
| Colêmbolo (~30 px); ácaros (10 a 30 px); nematoides (linhas de ~12 px)                   | Bactérias, como microcolônias de 1 pixel |
| Raízes laterais (6 a 15 px); raiz principal (30 a 90 px); pelos radiculares como penugem | Hifas, como fios de 1 pixel e tramas     |
| Nódulos (60 a 150 px), que servem de abrigo; esporos de micorriza (2 a 15 px)            | Exsudato, O₂, N, P e Fe dissolvidos      |
| Grãos de areia grossa (15 a 60 px); grânulo de adubo (60 a 120 px)                       | Protozoários, como pontinhos             |
| Minhoca e centopeia: leviatãs, maiores que a tela na altura ou no comprimento            | EPS e mucilagem                          |

# 5. O colêmbolo

| **Verbo**        | **Como funciona**                                                                                                                                                              |
|------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Andar e escalar  | Adere a argila, raiz e agregado, inclusive no teto. Escorrega em areia seca solta, a não ser que esteja colada por EPS.                                                        |
| Saltar (fúrcula) | Segurar carrega o salto. A vibração da aterrissagem atrai predadores e pode derrubar areia.                                                                                    |
| Mastigar e cavar | Abre passagem em matéria orgânica, areia solta e argila úmida, com custo de energia. Pedra e compactado seco, não.                                                             |
| Farejar          | Parado, as antenas revelam por alguns segundos as ondas de exsudato, O₂, nutrientes e perigo. É a HUD dentro do mundo.                                                         |
| Carregar         | Microcolônias grudam no corpo ao passar por uma colônia e aparecem como pixels coloridos sobre ele. Esporos vão nas mandíbulas. A carga morre aos poucos, mais rápido no seco. |
| Depositar        | Três modos, decididos em 06/12/2026: (1) **salto com descarga** — o jogador mira o salto da fúrcula e, na aterrissagem, a carga se solta do corpo em leque na direção do impacto, como partículas que voam, batem nas paredes e pegam onde há água e substrato (causa real: desprendimento por impacto e contato; a intensidade é licença do jogo); (2) **esfregar**, deposição precisa em pelos radiculares e grãos; (3) **fezes como “mina”**, a bolota fica no lugar e libera as células depois de um tempo. O colêmbolo não atira bactérias: nada de “besouro bombardeiro”. |
| Limpar-se        | Remove a carga, inclusive o patógeno pego sem querer. Custa tempo.                                                                                                             |
| Comer            | Hifas, esporos e biofilme, inclusive o micélio dos patógenos.                                                                                                                  |

**Fisiologia:** dois indicadores, hidratação e energia. A seca desidrata; o encharcamento prolongado afoga. **Visão:** o subsolo é escuro, e muitos colêmbolos do solo profundo são de fato cegos. O mundo aparece pelas fontes de luz (feixes que descem por bioporos e fendas, atividade química) e pelo farejar.

# 6. Gameplay loop

| **Escala**     | **O que acontece**                                                                                                                                                                                        |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Antes da safra | O jogador escolhe o tratamento de sementes: inoculação ou coinoculação (Rhizobium, Azospirillum). É a prática real e define com o que a safra começa.                                                     |
| Segundos       | Escalar, saltar, cavar no escuro; fugir de um ácaro; farejar; pegar ou soltar carga.                                                                                                                      |
| Minutos        | Explorar → achar uma colônia, um esporo, um perigo → levar a carga certa ao lugar certo → ver a colônia pegar e mudar o mundo → voltar a um abrigo antes da chuva ou descer atrás da umidade no veranico. |
| Um “dia”       | Um ciclo de chuva ou de seca. A planta muda de estágio se teve água, N e P; mais estágio, mais exsudato, mais vida ao redor da raiz.                                                                      |
| Safra          | Do V0 ao R9. Termina na colheita, com uma linha do tempo do que aconteceu e o laudo de saúde do solo (seção 11).                                                                                          |

## O ciclo da água

- **Chuva.** Sinais antes: o som abafado lá de cima fica mais grave, gotas pingam pelos bioporos. Depois, a infiltração: a frente de molhamento desce, bolhas de ar sobem, torrões sem EPS estouram, poros enchem, o O₂ cai. O colêmbolo precisa de abrigo: um bolsão de ar sob uma lente de argila ou um nódulo.

- **Drenagem.** A água desce, abre caminhos novos e leva o que está dissolvido (o nitrato lixivia).

- **Veranico.** A frente de secagem desce do topo. O colêmbolo desidrata e segue a umidade para baixo; a raiz acima da frente não absorve. Seca no florescimento custa vagens.

# 7. O elenco

O elenco da primeira versão jogável está marcado com ●. Os outros entram depois, sobre os mesmos módulos.

| **Organismo**                          | **Papel**                                                                                                                                         | **Simulação e desenho**                                              |
|----------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|
| ● Raiz do feijoeiro                    | Agente autônomo (Lemmings): cresce para onde o solo permite, exsuda, é a fonte de vida.                                                           | Grafo (já existe); desenho procedural; pelos como penugem.           |
| ● Nódulos                              | N para a planta e abrigo para o colêmbolo. Rosado ativo; verde sem O₂ ou sem carbono.                                                             | Estado no grafo da raiz; sprite sheet de estágios, tingido.          |
| ● Rhizobium                            | Pega nos pelos jovens e forma nódulos.                                                                                                            | Pixels simulados; quimiotaxia ao sinal da raiz.                      |
| ● Bacillus                             | EPS cola a areia (túnel que não desaba); antibiose contra fungos; esporo no seco.                                                                 | Pixels simulados, biofilme e EPS (já existem).                       |
| ● Pseudomonas                          | Sideróforos tiram o ferro dos patógenos (seção 8); estirpes solubilizam P.                                                                        | Pixels simulados; campo de sideróforo.                               |
| ● Micorriza arbuscular                 | Leva água e P até a raiz; só funciona ligada à raiz viva e cobra carbono dela.                                                                    | Grafo de hifas com transporte e corte; esporo como sprite.           |
| ● Fusarium                             | Clamidósporos acordam com o exsudato; entra por ferida ou raiz estressada; murcha mesmo com água.                                                 | Grafo de hifas com regras de patógeno; infecção como estado da raiz. |
| ● Meloidogyne                          | Segue o exsudato até a ponta da raiz, forma galha e abre a porta para o Fusarium. Comida para ácaros.                                             | Agente; linha ondulante de pixels.                                   |
| ● Ácaro predador                       | O predador do Rain World: caça o colêmbolo e nematoides, guia-se por vibração.                                                                    | Agente com IA; corpo em sprite e 8 pernas procedurais.               |
| ● Minhoca                              | Leviatã: atravessa o mapa empurrando terra e deixa um bioporo revestido. Bioindicadora.                                                           | Agente; corpo articulado em segmentos.                               |
| Azospirillum                           | Faz brotar raízes laterais.                                                                                                                       | Pixels simulados.                                                    |
| Trichoderma                            | Enrola-se nas hifas de patógenos e as consome.                                                                                                    | Grafo; enrolar procedural.                                           |
| Rhizoctonia                            | Ameaça perto da superfície; hifas em ângulo reto e escleródios.                                                                                   | Grafo; sprites pequenos.                                             |
| Arthrobotrys                           | Anéis-armadilha que estrangulam nematoides.                                                                                                       | Grafo; sprite sheet do anel.                                         |
| Nematoides bacterívoros e protozoários | Pastam bactérias e excretam amônio: a alça microbiana.                                                                                            | Linhas e pontinhos de pixels.                                        |
| Centopeia geofilomorfa                 | Segundo predador, longo e serpenteante.                                                                                                           | Corpo articulado em segmentos.                                       |
| Murcha bacteriana                      | Entra por ferida e entope o vaso. Decidir qual: a murcha-de-curtobacterium é a mais estudada no feijoeiro no Brasil; a Ralstonia também é citada. | Pixels simulados.                                                    |

# 8. Elementos e química

| **Estado no solo** | **Exemplos**                                                                                                                   | **Como aparece**                                                                                                                       |
|--------------------|--------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|
| Sólido             | Óxidos de ferro (o vermelho do Latossolo), P fixado nos óxidos, matéria orgânica, palhada, grânulos de adubo, gesso, calcário. | Material na grade, com cor e forma verdadeiras. O grânulo se dissolve pixel a pixel.                                                   |
| Dissolvido         | Exsudato, nitrato, amônio, fosfato em solução, Fe quelado, Al³⁺.                                                               | Tingimento do filme de água, só onde há água; ondas ao farejar. A água leva o que está dissolvido.                                     |
| Em fluxo           | P subindo pela hifa, N saindo do nódulo, Fe puxado pelo sideróforo.                                                            | Partículas que viajam, amostradas do fluxo simulado.                                                                                   |
| Na planta          | Água, N, P, carbono.                                                                                                           | Frascos (seção 9) e sintomas: N baixo amarela folhas velhas; P baixo atrofia e escurece; seca murcha; doença vascular murcha com água. |

**Cores (a testar na tela):** C âmbar, N verde-limão, P laranja-claro quase amarelo, Fe ferrugem escura, Al³⁺ magenta. A água é azul, então o azul fica fora. Cada elemento tem também forma ou movimento próprio, por acessibilidade.

**P total e P disponível:** no farejar perto de um ponto, dois níveis: o total (apagado) e o disponível (aceso). No Latossolo o total é alto e o disponível baixo; o solubilizador passa de um para o outro diante do jogador.

## A guerra do ferro

- A Pseudomonas solta sideróforos: pontos verde-amarelados fluorescentes (pioverdina) que se espalham pelo filme de água.

- Ao tocar uma partícula cor de ferrugem desprendida do óxido, o sideróforo muda de cor e **apaga**: a ligação com o Fe³⁺ apaga a fluorescência da pioverdina.

- O complexo é puxado de volta e absorvido pela colônia.

- O Fusarium tem sideróforos de menor afinidade: perto da Pseudomonas, o ferro não chega até ele, e as pontas das hifas desaceleram e empalidecem.

- Simulação: campos de Fe disponível e de sideróforo na grade grossa; cada colônia absorve conforme a concentração local e a afinidade; as partículas na tela são amostras desse fluxo.

# 9. Interface

- **Frascos da planta:** água, N, P e carbono, como as pipas de comida do Rain World. Ficam discretos e ganham destaque quando mudam ou quando o colêmbolo está perto da raiz. A causa aparece no mundo e o efeito no frasco, ao mesmo tempo (o pulso de P chega à raiz e o frasco sobe).

- **Colêmbolo:** hidratação e energia; a carga aparece no próprio corpo.

- **Ferro e Al³⁺ não têm frasco:** a história deles está no mundo.

- **Caderno de campo:** cada organismo descoberto ganha uma página ilustrada em estilo microscopia, com forma, nome, função e o que o jogador viu acontecer. Fica fora da ação. É onde as bactérias recuperam corpo e nome.

# 10. Reações e cadeias

| **Reação**                         | **O que se vê**                                                                                                                             |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| Impacto da gota em solo descoberto | Respingo; os poros da superfície entopem (selamento) e a água escorre. Com palhada, não.                                                    |
| Desagregação ao molhar rápido      | O torrão sem EPS estoura com o ar preso dentro; o agregado colado aguenta.                                                                  |
| Ar aprisionado                     | Bolhas sobem quando a frente de molhamento enche os poros.                                                                                  |
| Fluxo preferencial                 | A água desce rápido pela galeria da minhoca; a matriz ao redor continua seca.                                                               |
| Anoxia e desnitrificação           | Névoa de O₂ baixo; o nitrato escapa em bolhas de N₂ e N₂O.                                                                                  |
| Gleização                          | Sem O₂, o solo passa de vermelho a cinza-esverdeado; ao drenar, ficam manchas laranja (mosqueados).                                         |
| Nitrificação e lixiviação          | O amônio fica grudado na argila; com O₂, vira nitrato e corre com a água para baixo da raiz.                                                |
| Grânulo de superfosfato            | Dissolve numa pluma ácida; o P é recapturado pelos óxidos em volta (fixação).                                                               |
| Gesso e alumínio                   | O gesso desce com a água e o brilho tóxico do Al³⁺ se apaga ao longo da pluma. Na ponta da raiz, o Al³⁺ a faz parar, engrossar e escurecer. |
| Halo da rizosfera                  | Ácidos orgânicos em volta da raiz liberam o P perto dela.                                                                                   |
| Exsudato desperta esporos          | Clamidósporos de Fusarium germinam quando o exsudato os alcança.                                                                            |
| Priming                            | Exsudato fresco acende a decomposição da matéria orgânica antiga ao redor.                                                                  |
| Quorum sensing                     | A colônia atinge a densidade crítica e muda de comportamento de uma vez, com um pulso.                                                      |
| Esporulação e germinação           | O Bacillus vira esporo no seco e floresce quando a água volta.                                                                              |
| Decomposição da palhada            | Fragmentada por colêmbolos e ácaros, coberta de micélio branco, escurece até virar matéria orgânica.                                        |

**Cadeias para o jogador provocar e observar:**

- **O temporal.** Em solo descoberto e sem vida: selamento, enxurrada, torrões estourando, encharcamento, nitrato escapando em bolhas, solo acinzentando, nódulos verdes, Fusarium avançando, mosqueados ao drenar. Em solo com palhada, EPS e minhocas, a água entra pelos bioporos e quase nada acontece. A diferença entre as duas cenas é a aula de manejo.

- **A alça microbiana.** Exsudato → bactérias florescem → nematoides e protozoários pastam → faíscas de amônio → nitrificação perto do O₂ → a raiz absorve ou a chuva leva. Ácaros comem nematoides e colêmbolos; as fezes de todos voltam ao ciclo.

- **Adubo e fixação.** O superfosfato dissolve, o P é refixado, e só o solubilizador com a hifa o recuperam.

- **A guerra do ferro** (seção 8).

**Cautelas:** o Latossolo tem argila pouco expansiva, então rachaduras de contração só num bolsão de argila expansiva; calcário efervescendo é exagero, e se entrar deve ser sutil.

# 11. O que o jogo ensina

| **Tema**                                       | **Onde aparece**                                                                                                                                                                                                                                              |
|------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Função das PGPBs                               | Cada uma muda o mundo de um jeito visível.                                                                                                                                                                                                                    |
| Colonização da rizosfera                       | Exsudato alimenta; colônias disputam espaço com o patógeno.                                                                                                                                                                                                   |
| Nodulação e FBN                                | Nódulo rosado ou verde; N vira planta e exsudato.                                                                                                                                                                                                             |
| Doenças e o triângulo da doença                | Ambiente (compactação, encharcamento) e ferimento abrem a porta.                                                                                                                                                                                              |
| Biocontrole                                    | Antibiose, competição pelo ferro, Trichoderma, Arthrobotrys.                                                                                                                                                                                                  |
| ISR                                            | Bacillus ou Pseudomonas num ponto da raiz; um sinal percorre o grafo até a parte aérea; o Fusarium que tenta entrar longe dali encontra a raiz resistente, e as folhas mostram menos lesão. A SAR, disparada pela infecção, pode vir depois, para contrastar. |
| Cultura do feijão                              | Fenologia, seca no florescimento, tratamento de sementes, palhada, compactação.                                                                                                                                                                               |
| Física e química do solo                       | Infiltração, agregação, anoxia, gleização, lixiviação, fixação de P, Al³⁺ e gesso.                                                                                                                                                                            |
| Fauna e cadeia alimentar                       | Colêmbolo, ácaros, nematoides, minhoca, alça microbiana.                                                                                                                                                                                                      |
| Saúde do solo                                  | Laudo ao fim da safra: agregação, bioporos, matéria orgânica, nódulos ativos e fauna como bioindicadora. Comparável de uma safra para a outra.                                                                                                                |
| Quem são os organismos; mecanismos moleculares | Caderno de campo e aula. O jogo não ensina nitrogenase.                                                                                                                                                                                                       |

# 12. Física, fluidos, luz e efeitos

## A água hoje

No código atual, a água se move pela mesma função que a areia: uma célula por tique para baixo, na diagonal ou para o lado, com o lado sorteado a cada tique, a 30 tiques por segundo. Por isso não acelera, demora a ficar plana, tremula em vez de escorrer, não tem pressão e não respinga: é “areia azul”.

## O que muda

- **Velocidade por célula:** a água acelera ao cair, percorre várias células por tique e guarda a direção do escoamento.

- **Dispersão:** na horizontal, procura várias células por tique.

- **Pressão por massa:** o motor já guarda a quantidade de água por célula; sob uma coluna, a célula segura um pouco mais e empurra o excesso. Isso dá vasos comunicantes, bolsões sob pressão e jorro ao furar, conservando a água.

- **Partículas livres:** gota, respingo, jato e torrão lançado saem da grade com velocidade e voltam a ser célula onde pousam. São matéria, então ficam na simulação, com aritmética inteira.

- **Subpassos:** a água roda 2 a 4 vezes por tique, só nos blocos ativos.

- **Gases** com gravidade invertida (ar, N₂, CO₂) e **fluidos viscosos** (mucilagem, EPS mole, lama) pela mesma máquina.

## Luz e explosões

- **A luz é pilar e fica na GPU:** bloqueada pelos grãos, feixes descendo por bioporos e fendas, emissão das reações, escuridão profunda. A técnica (campo de distância ou Radiance Cascades) se escolhe medindo no celular.

- **Explosões com causa real:** torrão que estoura, bolsão de gás que rompe ao ser cavado, pluma ácida do adubo, a minhoca passando como onda de choque. Partículas, clarão e tremor de tela.

# 13. Representação e simulação

| **Elemento**                                         | **Simulação**                       | **Desenho**                                                                   |
|------------------------------------------------------|-------------------------------------|-------------------------------------------------------------------------------|
| Solo, água, gás, fluidos viscosos                    | Grade                               | Shader, sem sprite                                                            |
| Microcolônias, biofilme, EPS                         | Camada biológica e agentes em pixel | Pixels; matiz = espécie, brilho = estado; EPS como película quantizada        |
| N, P, Fe, C, O₂, Al³⁺ dissolvidos; sideróforo; pH    | Campos na grade grossa              | Tingimento da água; ondas ao farejar                                          |
| Colêmbolo, ácaros                                    | Corpo com colisão na grade; IA      | Articulados: peças de sprite e pernas e antenas procedurais que pisam no grão |
| Minhoca, centopeia                                   | Agente com corpo em corrente        | Segmentos articulados com peças de sprite                                     |
| Nematoides, protozoários                             | Agentes                             | Linhas e pontos de pixels                                                     |
| Raiz, hifas                                          | Grafos                              | Procedural                                                                    |
| Nódulos, anel do Arthrobotrys, planta, esporos, ovos | Estados e objetos                   | Sprite sheets e sprites, tingidos pelo estado                                 |
| Gotas, respingos, torrões voando                     | Partículas da simulação             | Partículas                                                                    |
| Bolhas, faíscas, sideróforos                         | Amostras dos fluxos                 | Partículas só do desenho                                                      |

**Arte:** o Retro Diffusion gera peças (como a minhoca já feita), e o movimento vem do código. Sprite sheets só para nódulo, anel, planta e ícones. A arte do Miguelito e os sprites de Bacillus deixam de servir neste jogo.

**CPU e GPU:** GPT, Gemini e esta análise convergem. Simulação na CPU, desenho e luz na GPU, blocos ativos que dormem e química em grade reduzida. Com a vida artificial (perceber, decidir, caçar) a CPU é o lugar natural. O que falta é medir no celular e no tablet uma cena de estresse com agentes e grade. Se houver gargalo medido, nesta ordem:

- simulação detalhada só na região ativa, com criaturas distantes em modo abstrato;

- simulação num Worker;

- núcleo das células em WASM;

- blocos em paralelo como no Noita, o que exige SharedArrayBuffer e cabeçalhos que o GitHub Pages não permite configurar, com contorno por service worker.

# 14. Protótipos

| **Protótipo**       | **O que entra**                                                                                                 | **Pergunta**                                 |
|---------------------|-----------------------------------------------------------------------------------------------------------------|----------------------------------------------|
| J0 · Fluidos        | Sandbox: água com velocidade, dispersão, pressão e partículas; gás; mucilagem; chuva caindo sobre o solo atual. | Mexer na água é gostoso? É a base de tudo.   |
| J1 · Colêmbolo      | Corpo articulado; andar, escalar, saltar, cavar, farejar; escuridão e luz.                                      | Mover-se no solo é prazeroso por si só?      |
| J2 · Água e abrigo  | Ciclo de chuva e veranico; desidratação e afogamento; abrigos; raiz crescendo.                                  | O ciclo cria tensão e decisões?              |
| J3 · Carga e planta | Pegar e depositar microcolônias; Rhizobium e nódulos; planta com frascos; tratamento de sementes.               | As PGPBs ganham a safra? (a regra do tema)   |
| J4 · Ecossistema    | Ácaro, minhoca, Bacillus, Pseudomonas e a guerra do ferro, micorriza, Fusarium, Meloidogyne.                    | Surgem histórias que você contaria a alguém? |
| J5 · Safra          | Partida completa, laudo do solo, caderno de campo, ISR.                                                         | Uma safra inteira tem arco e ensina?         |

# 15. Decisões em aberto

- Nome do jogo, e se o repositório continua o mesmo.

- O que acontece quando o colêmbolo morre: renasce no último abrigo, perdendo a carga, com a safra seguindo?

- Duração de uma safra (uma aula comporta 20 a 30 minutos).

- Cores dos elementos, a confirmar na tela.

- Qual murcha bacteriana, se entrar.

- O que fazer com a branch e1c-biologia e a publicação de teste.
