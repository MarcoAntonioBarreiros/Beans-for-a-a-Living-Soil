# O recife dá luz (tarefa de agora na branch `lugares-l1`)

11/12/2026. Decisão do Marco nesta data: **os fungos e as colônias do recife passam a dar luz.** É a
resposta dele para a fase escura: a luz ambiente **não sobe**; a fase ganha luz própria por região, e
os efeitos (ácido, fogo, faísca, pluma) continuam sendo o que há de mais claro na tela.

Ele quer **ver isso na fase que existe hoje** (`?cena=fase&semente=N`), antes de qualquer outra coisa.
É só desenho: a simulação não muda.

**Feito em 11/12/2026** na `lugares-l1`, à espera do Marco. O que se escolheu e o que ficou para ele
confirmar está em `docs/decisoes.md`, entrada "2026-12-11 — A luz do recife: como ficou".

## O que muda nas regras

- **Revogado** para o recife: "nenhuma colônia emite luz; só a química emite" (G3, "brilho é
  informação") e, no `AGENTS.md`, "nada decorativo que possa ser confundido com processo físico ou
  biológico". Vale a entrada de 11/12/2026 do `docs/decisoes.md`.
- A Pseudomonas deixa de ser "a única colônia que brilha".

## Como está hoje (conferido no código em 11/12/2026)

- `src/sim/snapshot.js`, `overlay()`: a camada extra de cada célula leva R = brilho de reação, G = o
  tipo (o soluto da água, o gás, e **a espécie só quando é Pseudomonas**), B = quanto, A = mancha.
- `src/render/shaders/pintura.js` (perto da linha 225): `m == VIDA` com G = Pseudomonas soma emissão
  verde (`LUZ.BRILHO_PSEUDOMONAS`). A emissão entra na luz que se espalha (`LUZ.LUZ_FONTE`) e no bloom.
- A espécie de cada célula de recife está em `w.solk` e a colônia em `w.sol` (`src/sim/recife.js`,
  `ESPECIE`). Cabeça e pé são espécies diferentes (ex.: `STEMONITIS` e `STEMONITIS_PE`).
- Medido na fase de hoje (sementes 1 e 3): nenhuma célula de ácido, de água com P ou de pioverdina na
  fase inteira. Fora o céu e a aura do colêmbolo, não há fonte de luz.

## O que fazer

1. **Toda célula de recife manda a espécie para o desenho** (o caminho que hoje só a Pseudomonas usa).
2. **Ponto de partida: a luz de cada célula tem a cor da própria célula** (a cor da família, que já
   viaja com ela), vezes a força da espécie. Assim cada espécie se reconhece pela luz, e a colônia
   desbotada pela seca apaga sozinha (a cor dela já escurece).
   **O tipo de brilho está livre** (Marco, 11/12: "se precisar, pode ser outro brilho; você vê como
   vai ficar melhor"). Se outro jeito ficar mais bonito na tela (uma cor de luz própria por espécie,
   diferente da cor do corpo; halo em volta das cabeças; borda acesa e miolo escuro), use-o. O que
   não muda: a luz ambiente fica como está, os efeitos continuam mais claros que o recife, e cada
   espécie se reconhece pela luz. Se houver dois jeitos bons, deixe os dois no seletor do item 7 para
   o Marco comparar.
3. **Força por espécie**, numa tabela em `LUZ` (`params.js`), em três níveis. Os números são proposta
   para o Marco afinar na tela "(confirmar)":

   | Nível | Quem | Como |
   |---|---|---|
   | Lanterna (forte; ilumina as paredes em volta) | as cabeças: Stemonitis, sinêmio, Aspergillus, chapéu do Pilobolus, esporângios | a cabeça brilha, o pé fica escuro |
   | Rede e tapete (média a fraca) | micélio branco, mixomiceto amarelo, Trichoderma, levedura, Serratia | brilho baixo e contínuo, que desenha a forma |
   | Perigo | Fusarium e esporodóquios | violeta, com pulso lento e fundo, diferente de todos |
   | Munição | solubilizadora, Pseudomonas, Bacillus, desnitrificante, rizóbio | média, com um piscar curto e próprio |
   | Sem luz | musgo, líquen e Cladonia (ficam sob o céu), actinomiceto, pés, troncos e eixos, e os minerais (agulhas, concreções, coprólito) | como hoje |

4. **Respiração:** pulso lento e pequeno por colônia (a fase do pulso sai do número da colônia, para
   as vizinhas não pulsarem juntas).
5. **Água:** molhado (tom 0 de `tomDaAgua`) brilha um pouco mais; do desbotado em diante, bem menos.
6. **Teto da luz:** a emissão mais forte do recife fica abaixo de um terço de `LUZ.EMISSAO_REACAO`.
   `LUZ.AMBIENTE` e `LUZ.AMBIENTE_FUNDO` não mudam.
7. **Controle para o Marco afinar ao vivo**, junto dos controles de luz da fase: um seletor "Luz do
   recife" (0%, 50%, 100%, 150%, 200%). Em 0% a fase fica como hoje.
8. **Painel do mapa:** uma linha "luz do recife" com o "ir" para as lanternas maiores (umas 8), as
   mais fundas primeiro.

## O que não fazer

- Nada na simulação: o hash e os testes de determinismo ficam iguais.
- Nada de vegetação que responde ao toque (é outra etapa), nem lagos, nem blocos.
- Não mexer na `planta-p1` nem na `main`.

## Testes e medidas

- `npm test` passa. Teste novo: `overlay()` entrega a espécie em toda célula de recife, e a tabela de
  força cobre todas as espécies de `ESPECIE`.
- Medir com `?painel=1` antes e depois, na semente 3, parado no começo e numa galeria do horizonte B.

## Entrega

Push na `lugares-l1` e **parar**. Dizer ao Marco:
- o que abrir (`?cena=fase&semente=3`, e as sementes 1 e 2) e onde olhar (os "ir" da luz do recife);
- capturas de antes e depois, no escuro do horizonte A e do horizonte B, com 100% e com 200%;
- o custo medido;
- o que ficou como proposta para ele decidir (as forças, quem brilha, as cores do perigo).

Sem merge na `main`.
