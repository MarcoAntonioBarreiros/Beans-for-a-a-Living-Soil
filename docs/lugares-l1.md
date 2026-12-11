# L1 — Mecânicas funcionando na fase: lugares com líquidos, vegetação que responde, bactérias identificáveis

> **Atualizado em 11/12/2026 (decisão do Marco; ver `docs/decisoes.md`, entrada de 11/12).**
> - **A tarefa de agora nesta branch é `docs/recife-luz.md`** (o recife dá luz).
> - **A Parte A abaixo não será implementada como está.** Os lagos, o ácido e as quedas entram pela
>   fase da água, montada a partir do objetivo, que está em planejamento. Não comece a Parte A.
> - As Partes B e C continuam valendo, depois.

Branch `lugares-l1` (a partir da `main` de 10/12/2026, `59b7fc4`). Pedido do Marco em 10/12/2026:
"EU PRECISO DAS MECÂNICAS IMPLEMENTADAS FUNCIONANDO NA FASE." Referência de sensação: as fases do
PixelJunk Shooter e do Noita — líquidos parados e caindo, que reagem entre si e com o cenário, na
frente do jogador, sem ele precisar montar nada.

**Tudo aqui é na fase** (`?cena=fase&semente=N`). Para água e ácido **não** há bancada: o Marco testa
com a depuração e os pincéis que já existem. Bancada só é admitida nas Partes B e C (vegetação e
bactérias), e mesmo nelas a entrega vale na fase.

## O que foi conferido no código (10/12/2026)

- O motor já tem: ácido líquido (`SOL.ACIDO`) que gruda no teto e pinga (`particles.js`, parâmetros
  `ACID_*` em `params.js`), mancha a rocha, dissolve calcário e óxido e fere o colêmbolo
  (`COLEMBOLO.ACIDO_DANO`); água, CO₂ (apaga o fogo, é pesado), metano, fosfina, fogo, N₂O.
- **O gerador (`src/sim/fase.js`) não põe nenhuma água nem ácido na fase.** A água só entra pela chuva
  (`src/sim/clima.js`) e sai pelo fundo, pela evaporação e pela raiz; o ácido só existe quando o
  jogador deposita a solubilizadora. Por isso nada acontece sozinho na frente do jogador.
- O gerador já tem onde pendurar isto: `bolsoesDeArgila()`, `fendas()`, `camarasECorredores()`,
  `insumos()` (calcário, superfosfato), `preencher()`.
- Não conferido: se a água dilui o ácido; como a poça se comporta com a drenagem e a evaporação do C1;
  o custo de fontes permanentes na região ativa. **Conferir antes de desenhar a solução.**

## Decisões que mudam (pedido do Marco, 10/12/2026)

- "A água do jogo só entra pela chuva" (cargas-e-reacoes.md, 7.1): passa a haver **água parada e
  goteiras postas pelo gerador**.
- "O ácido vem só dos organismos" (cargas-e-reacoes.md, 6): passa a haver **lago de ácido desde o
  começo da fase**.

## Parte A — Lugares com líquidos (primeiro; parar para o Marco testar)

Um "lugar" = um reservatório + uma fonte que o mantém + algo que ele tranca ou destranca.

1. **Lago:** água acumulada numa bacia que segura (lente de argila, solo compactado, pedra), cheia
   desde o início e mantida durante a partida. Água caindo de cima nela.
2. **Lago de ácido:** o mesmo, com ácido, e ácido caindo de cima. Origem a propor (banda de
   superfosfato, mancha grande de solubilizadoras no teto, outra): a causa pode ser real e a
   intensidade é licença do jogo.
3. **Os dois caindo de lugares acima no mesmo salão:** água e ácido se encontrando, com calcário
   (efervesce, o CO₂ enche o fundo), óxido de ferro (solta P e Fe) e gesso por perto.

Requisitos:
- **Aparecem sem o jogador fazer nada** e continuam funcionando a partida toda (não secam em um dia
  de jogo nem alagam a fase: prever o ladrão/escoamento).
- **Perto do começo:** pelo menos um lugar visível no primeiro minuto de jogo. Por fase de 3 × 3
  telas, no mínimo 2 lagos, 2 lagos de ácido e 1 salão das duas quedas (propor os números).
- **Legíveis de longe:** dá para dizer o que é água e o que é ácido num relance; a queda se vê e se
  ouve na tela (respingo, luz). Se o ácido de hoje não se distingue, corrigir.
- **Trancas com as reações que já existem** (pelo menos três, espalhadas pelos lugares): tampão de
  calcário que o ácido dissolve; barragem de agregado sem EPS que a água (ou o tiro de ar) derruba;
  poço de CO₂; passagem tomada pelo ácido. Se faltar reação (ex.: a água diluir o ácido), propor.
- A fonte: propor entre reservatório de verdade acima (lençol suspenso que vaza por uma fenda) e
  emissor (célula-fonte). O livro-caixa da água (`w.ledger`) tem de continuar fechando.
- O painel do mapa ("ir", `src/ui/fase.js`) leva a cada lugar. Determinístico pela semente.
- Medir com `?painel=1` antes e depois; `npm test` passa; testes novos para os lugares
  (existem, seguram o líquido por N tiques, a fonte mantém o nível, a tranca abre com a reação).

## Parte B — A vegetação responde ao toque (depois da A aprovada)

O recife hoje é parado: o colêmbolo atravessa e nada se mexe. Quer-se que dobre e balance quando ele
passa, e que solte esporos/pó conforme a espécie (ver o recife com Verlet do protótipo em
`docs/referencias/colembolo-v6b-laboratorio.html`). Bancada admitida para afinar; vale na fase.

## Parte C — Bactérias identificáveis (depois da B)

Hoje, na fase, as colônias funcionais são riscos coloridos de 2 a 3 células, 6% das células do
recife, indistinguíveis da vegetação decorativa. Cada tipo tem de ser reconhecido pela forma e pelo
que faz (as da raiz já são: bastonetes animados). Proposta anterior, a discutir com o Marco antes de
implementar: guildas na camada biológica com morfologia própria (Bacillus em cadeias, Pseudomonas
nadadora e a única que brilha, rizóbio indo para o pelo radicular, solubilizadora com halo de
dissolução, desnitrificante com bolhas). Bancada admitida; vale na fase.

## Conduta

As de `AGENTS.md`. Em especial: se algo do plano não funcionar, parar e avisar; cada decisão nova em
`docs/decisoes.md`; merge na `main` só com autorização do Marco. A branch `planta-p1` (P1, do Claude
Code, ainda sem merge) também mexe em `src/sim/fase.js`, `params.js`, `recife.js` e `main.js`: não
tocar nela; avisar o Marco dos arquivos em comum ao entregar.
