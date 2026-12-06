# Cena de teste "Noita" — handoff para o Claude Code

Escrito em 06/12/2026 a partir da conversa de planejamento com o Marco. É o escopo e a regra
desta etapa. Leia inteiro antes de mexer no código.

## 0. O que o Marco quer, nas palavras dele (resumo)

- Hoje o solo do motor "parece um quadro de areia com bolha, daqueles de exposição": as
  partículas são só areia, e o terreno é uma textura que se repete, sem estrutura.
- No Noita ele vê duas camadas: **atrás, um bitmap** (rochas, fundo); **na frente, as partículas
  de solo**, com aspecto de **formigueiro**: cheio de buracos e câmaras, com **pixels
  multicoloridos** formando padrão de grão, com luz e brilho.
- Referência de aspecto: as duas imagens em `docs/referencias/inspiracao/` (a segunda é a mais
  próxima: agregados com poros e filmes de água, mas com mais buracos).
- O que ele mais gosta: **fluidos e partículas que se comportam**. Sangue que espirra, cai e se
  espalha; ácido; o tiro que explode como fogos de artifício, gera partículas que reagem, batem
  na parede, têm física e depois caem.
- Pedido: **uma cena de teste que funcione desse jeito.**

## 1. Diagnóstico do motor atual (conferido no código da branch `e1c-biologia`)

1. **A cor não viaja com o grão.** Em `src/render/shaders/light.js`, a cor sai de
   `grain(world)`, um hash da coordenada de mundo. Quando a areia cai, o padrão fica parado e o
   material "desliza" por baixo dele.
2. **A água se move pela mesma função que a areia** (`Physics.move` em `src/sim/materials.js`):
   uma célula por tique, lado sorteado a cada tique, 30 Hz. Não acelera, não espalha, não tem
   pressão nem inércia.
3. **Não existem partículas fora da grade.** Nada é lançado, nada quica, nada respinga.
4. **O terreno não tem estrutura.** É ruído com limiares: não há agregados, câmaras nem canais.
5. **Não há camada de fundo,** e a luz é só paleta, profundidade e bloom, **sem oclusão**.

## 2. A cena

- Branch nova **`cena-teste`**, a partir de `e1c-biologia`. Cena **`?cena=teste`**.
- Uma tela só, do tamanho da região ativa atual ou menor. Escala do jogo novo: **cerca de 30 µm
  por pixel** (o colêmbolo tem uns 30 px; plano v2, seção 4).
- As cenas existentes continuam abrindo. Se a física nova da água mudar o resultado de testes
  antigos, ajuste o teste e registre o motivo em `docs/decisoes.md`.

## 3. Os sete pilares

### 3.1 A cor viaja com o grão
- Camada nova por célula com a **cor ou variante** do grão, trocada junto com material, água e
  biologia em toda movimentação (`move` e equivalentes). O render lê essa camada.
- Cada material tem uma **paleta de várias cores** (6 a 12), e o padrão se forma em duas
  escalas: grão a grão e por agregado.
- A cor é decidida na **geração** (e quando o material se transforma), amostrando uma textura
  procedural em coordenadas de mundo. Se existir `assets/texturas/<material>.png`, use-a no lugar
  da procedural: a trilha de arte pode fornecer essas texturas depois.
- Manter um interruptor para comparar com o modo antigo (cor presa ao mundo).
- **Critério:** num desabamento, o padrão dos grãos desce junto com eles.

### 3.2 Terreno com estrutura ("formigueiro")
Gerador da cena, com:
- **macroagregados**: blocos arredondados de 40 a 200 px de argila e matéria orgânica, com
  microporos de 1 a 3 px por dentro e filme de água nas bordas;
- **grãos de quartzo** de 10 a 50 px, claros, alguns translúcidos;
- **poros entre agregados**: câmaras e corredores ligados, o "formigueiro";
- um **bioporo de minhoca** vertical de ~100 px de diâmetro, revestido de coprólito;
- um **canal de raiz velha**;
- uma **lente de argila com um bolsão de água sob pressão** embaixo;
- um **bolsão de gás**;
- um **veio de calcário** e um **grânulo de superfosfato** (só para testar reações);
- **meniscos de água** nos contatos estreitos entre agregados.

**Coeso e solto:** o agregado é sólido parado. Vira grão solto quando uma explosão o atinge,
quando molha rápido (desagregação) ou quando perde o apoio (a regra de apoio já existe). O grão
solto cai e escorrega; pode voltar a agregado por EPS (já existe).

**Critério:** parece um formigueiro com estrutura legível, fica **estável em repouso** (nada cai
sozinho nos primeiros segundos) e reage quando mexido.

### 3.3 Fundo em bitmap
- Camada atrás da grade, vista pelos poros. Não colide e não simula.
- Procedural, do mesmo gerador, mais escura, com menos contraste e leve paralaxe (por volta de
  0,8). Se existir `assets/fundo/<nome>.png`, use-a.
- **Critério:** pelos buracos se vê uma parede de terra escura, com profundidade.

### 3.4 Fluidos
- **Água** com velocidade por célula (acelera ao cair, percorre várias células por tique, guarda
  a direção), **dispersão** lateral de várias células por tique, **pressão por massa** (vasos
  comunicantes, jorro ao furar o bolsão) e **subpassos** só nos blocos ativos.
- **Gás** com gravidade invertida: bolhas sobem, se juntam e escapam.
- **Fluido viscoso** (mucilagem) e **lama**, pela mesma máquina, com pouca dispersão e muito atrito.
- A água continua conservada: o livro-caixa fecha em zero.
- **Critérios:** a superfície fica plana rápido; fio d'água e cachoeira descem pelo bioporo;
  furar a lente faz jorrar; num "U" a água sobe do outro lado; as bolhas sobem.

### 3.5 Partículas livres (como no Noita)
- Células que se soltam da grade com velocidade quando atingidas por explosão, impacto de gota ou
  jato. Voam com gravidade e arrasto, quicam ou escorregam nas paredes e, ao parar, voltam a ser
  célula na primeira posição livre. **A matéria é conservada.**
- Este mesmo sistema será usado depois na **descarga da carga do colêmbolo** (decisão de
  06/12/2026, plano v2, seção 5): projete-o para aceitar também microcolônias como partículas.
- Tipos: água (respingo), grãos (estilhaços), gás (bolhas) e faíscas químicas emissivas, de vida
  curta, nascidas de reações.
- São simulação: inteiros ou ponto fixo, determinísticas.
- Teto de partículas (por exemplo 20 mil), medido.
- **Critério:** uma explosão espalha, quica e assenta; um respingo d'água se espalha e escorre
  pela parede como o sangue do Noita.

### 3.6 Reações
- Tabela de dados em `src/sim/reacoes.js`: material A em contato com B → produtos, taxa e
  liberação de energia (partículas, luz, impulso).
- Reações da cena:
  - **água + agregado seco sem EPS → desagregação**: o torrão estoura, o ar escapa em bolhas e os
    grãos voam;
  - **ácido + calcário → efervescência**, com bolhas de CO₂ (marcada como reação de teste);
  - **ácido + óxido de ferro → ferro dissolvido**, que tinge a água;
  - **água + superfosfato → dissolução** numa pluma;
  - **gás sob pressão + abertura → jato ou explosão.**
- **Critério:** cada reação tem assinatura visual própria e só acontece pela sua causa.

### 3.7 Luz
- Emissão (faíscas, plumas, reações), luz de cima entrando por poros e pelo bioporo, **oclusão
  pelos sólidos**, fundo pouco iluminado, bloom.
- A técnica é sua escolha, medida: campo de distância com raymarch em baixa resolução, ou
  Radiance Cascades. Comece pela mais simples que passe nos critérios e registre o custo de GPU.
- **Critério:** uma faísca dentro de um poro ilumina as paredes daquele poro e não atravessa a
  parede; o subsolo fica escuro.

## 4. Ferramentas da cena (são de teste, não mecânica do jogo)

- Cavar; soltar água; chuva com intensidade.
- **Lançador** com quatro cargas: cápsula de água (estoura em respingo), ar comprimido (explosão
  física), ácido (teste de reação), faísca química (emissiva).
- Interruptores: fundo, luz, partículas, cor que viaja / cor presa ao mundo.
- Pausa, passo, semente, reiniciar, painel (`?painel=1`).
- Sprites de escala parados num canto, com interruptor: o colêmbolo e um nematoide (J2 ou
  macho) dos oficiais da trilha A2, em `C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\`
  (veja `A2-registro.md`). Copie para `assets/sprites/` só os que usar.

## 5. Regras que continuam valendo

- Simulação na CPU, inteira, determinística e sem DOM; o render só lê; parâmetros em
  `src/sim/params.js`; preset gráfico não muda a simulação; sem bundler nem dependências.
- O hash da simulação é igual com os efeitos de desenho ligados ou desligados. Partículas de
  matéria são simulação; brilho e bloom são desenho.
- `npm test` passa antes de cada push. Testes novos para: conservação da água com partículas,
  vasos comunicantes, estabilidade do terreno em repouso e determinismo com o lançador.

## 6. Marcos e paradas

| Marco | Conteúdo | Ao terminar |
|---|---|---|
| M1 | 3.1, 3.2 e 3.3 | push, capturas, **parar** para o Marco ver |
| M2 | 3.4 | push, capturas e um vídeo curto, **parar** |
| M3 | 3.5 e o lançador | push |
| M4 | 3.6 | push |
| M5 | 3.7 | push, **parar** |
| M6 | medição: notebook (Intel Arc e RTX 4070) e celular; ms da simulação, ms do render, partículas, fps; resultado em `docs/testes-e-benchmarks.md` | push |

- Teste local: `python -m http.server 8000` na raiz e `http://localhost:8000/?cena=teste&painel=1`.
- **Não mude a origem do GitHub Pages** sem o Marco pedir. Merge na `main` só com autorização dele.
- Se algo deste plano não funcionar, pare e avise com o problema e as alternativas.

## 7. Documentação, no primeiro commit

- Copie para o repositório:
  - este arquivo → `docs/cena-teste.md`;
  - `C:\Users\marco\Downloads\Claude\deep-roots-arte\referencias\plano-de-jogo-v2.md` →
    `docs/referencias/plano-de-jogo-v2.md`;
  - as imagens de `C:\Users\marco\Downloads\Claude\deep-roots-arte\referencias\inspiracao\` →
    `docs/referencias/inspiracao/`.
- Em `AGENTS.md`, na leitura obrigatória, aponte o item 1 para `docs/cena-teste.md` nesta branch
  (o `handoff-codex.md` é do E1a).
- Em `docs/decisoes.md`, entrada nova com:
  - o **pivô para o plano de jogo v2**, aprovado pelo Marco em 05/12/2026: protagonista
    colêmbolo; escala de ~30 µm por pixel; ciclo de chuva e veranico; partida = safra com fim;
    microrganismos como carga (dispersão forética) e como pixels simulados com cor de status; o
    Miguelito fora deste jogo. Substitui o que contradiz no briefing, no E1 e na E1c;
  - **nematoides com sprites** (formas longas J2 e macho) e **colêmbolo com animação de
    desidratação e reidratação**, produzidos na trilha A2 (06/12/2026);
  - **como o colêmbolo deposita a carga** (06/12/2026): salto com descarga (a carga se solta em
    leque na aterrissagem, na direção do impacto), esfregar (deposição precisa) e fezes como
    "mina" (liberação retardada). A causa é real (desprendimento por impacto e contato; dispersão
    pelas fezes); a intensidade é licença do jogo. O colêmbolo não atira bactérias;
  - esta cena de teste e o porquê dela.
