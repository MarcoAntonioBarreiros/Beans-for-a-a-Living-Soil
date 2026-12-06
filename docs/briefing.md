# Briefing — Miguelito, jogo de simulação de solo

> **Substituído em parte (06/12/2026, decisão do Marco).** O personagem é o **colêmbolo**, não o
> Miguelito; o Miguelito pode voltar depois só como observador. As partes deste briefing que falam
> do Miguelito, da escala antiga (profundidades em centímetros) e da tela antiga estão marcadas
> abaixo e ficam só como histórico. Vale `referencias/plano-de-jogo-v2.md` e `decisoes.md`.

Visão do produto, conceito, ciência e etapas. A arquitetura técnica está em `arquitetura.md`; o
escopo do protótipo, em `e1-prototipo.md`. A decisão mais recente em `decisoes.md` prevalece sobre
a frase literal deste documento.

## 1. O que é

Jogo de simulação de partículas (*falling sand*: cada célula é um material com regra própria —
areia cai, água escorre) em que o solo é o protagonista. Ponto de partida: o protótipo de sand sim
de Astropulse publicado no X em dez/2026, cuja única meta é continuar descendo.

Referências: Noita (física por pixel, luz, atmosfera, reações em cadeia), The Powder Toy
(interação entre materiais), Terraria (exploração e descoberta), Sandspiel (padrão de simulação na
CPU com render WebGL em navegador; a simulação dele é em Rust/WASM, a nossa é em JavaScript).

**Nível de qualidade**: no mínimo o do protótipo de Astropulse. Noita é referência de experiência
visual e interatividade, não de escala de desenvolvimento.

É um jogo, visualmente sofisticado e divertido, e não um simulador educacional com fantasia de
jogo. A ciência aparece nas mecânicas e nas consequências que o jogador observa, não em
explicações.

Independente dos outros jogos do Miguelito: compartilha personagem, ciência e identidade; não
compartilha código nem, necessariamente, o elenco de organismos.

> **Substituído (06/12/2026).** O personagem deste jogo é o colêmbolo, não o Miguelito
> (`referencias/plano-de-jogo-v2.md` §1 e §5; `decisoes.md`).

## 2. Premissa e laço central

- **Objetivo**: levar a raiz do feijoeiro à maior profundidade possível mantendo a planta saudável.
  A tolerância do feijão à seca depende da profundidade de raiz, e o que a limita num Latossolo é
  o que um sand sim mostra bem.
- **A raiz é um agente**: cresce sozinha para onde o solo permite (umidade, poro, sem barreira, sem
  toxidez). O Miguelito vai à frente **preparando as condições** — abre poro, molha, inocula,
  aplica gesso, cobre a superfície — e não decide o trajeto.
- **Pressão para descer**: uma frente de secagem desce do topo com o tempo; raiz acima dela não
  absorve água e a planta murcha. A chuva repõe parte e mostra a infiltração.
- **Economia**: o carbono da fotossíntese chega pela raiz. Raiz cortada ou vaso obstruído
  (nematoide, Ralstonia, Fusarium) interrompe o fornecimento. As ações do Miguelito custam carbono;
  cavar solo compactado custa muito; bioporo é de graça.
- **Partida**: um ciclo da cultura (V0 a R9), com pontuação por profundidade e vagens. A
  alternativa de descida infinita continua em aberto.
- **Parte aérea**: a coluna do mundo começa no céu; a planta cresce conforme a raiz desce; de lá
  vêm sol, chuva e seca. Possível ação na superfície: palhada, que freia a frente de secagem e
  alimenta os organismos. O alcance disso na primeira versão está em aberto.

> **Substituído (06/12/2026).** Onde este laço fala do Miguelito (ir à frente da raiz preparando
> as condições, ações que custam carbono), vale o laço do plano v2, em que o protagonista é o
> colêmbolo (`referencias/plano-de-jogo-v2.md` §2 e §3; `decisoes.md`).

## 3. Mundo

A espinha é o **perfil por profundidade** de um Latossolo de lavoura. Os biomas da proposta
original (arenoso, argiloso, encharcado, supressivo, zona de Fusarium, reservas minerais) entram
como bolsões dentro dos horizontes, para variar as partidas.

| Profundidade | Camada | O que o jogador encontra |
|---|---|---|
| 0–20 cm | Horizonte A | Matéria orgânica, raízes velhas (bioporos), água, fácil de cavar |
| 20–30 cm | Pé-de-grade | Camada compactada: cavar custa muito carbono; bioporo atravessa de graça |
| 30–80 cm | Horizonte B | Argila que cede quando encharca, pedras, fosfato fixado em óxidos de Fe e Al |
| 80+ cm | Subsolo ácido | Bolsões com Al³⁺ tóxico, que queimam a ponta da raiz |
| variável | Bolsões de água, rocha, biomas | Recompensa, obstáculo e variedade |

> **Escala antiga (substituída em 06/12/2026).** As profundidades em centímetros são da escala da
> época do Miguelito. Vale a escala do plano v2 (`referencias/plano-de-jogo-v2.md` §4: cerca de
> 30 µm por célula, o colêmbolo com uns 30 pixels). As faixas e o tamanho da fase gerada estão em
> `gerador-fase.md`, `gerador-fase-materiais.md` e `decisoes.md`.

Materiais previstos ao longo das etapas: poro, areia, argila, matéria orgânica, água, pedra, solo
compactado, raiz, agregado, solo com Al³⁺ tóxico, gesso, fosfato fixado, coprólito, palhada.
Organismos **não** são materiais: ocupam uma camada biológica própria e coexistem com o material da
célula (`arquitetura.md` §3 e §9).

Campos ambientais: umidade desde o início; oxigênio depois (encharcamento e hipóxia); outros só
quando uma mecânica pedir.

## 4. Ciência como mecânica

Os microrganismos são as capacidades do Miguelito, não armas. O modelo é qualitativo: preserva a
direção dos fenômenos e as relações de causa, sem pretensão agronômica quantitativa. As capacidades
abaixo referem-se a estirpes e condições determinadas, não a todo o gênero.

> **Substituído (06/12/2026).** Os microrganismos não são "capacidades do Miguelito": no plano v2
> são carga que o colêmbolo leva no corpo e deposita (`referencias/plano-de-jogo-v2.md` §1 e §5).
> Onde a lista abaixo diz "o Miguelito", leia-se o colêmbolo. Ver `decisoes.md`.

- **Rizóbio**: o jogo usa *Rhizobium*, o gênero dos inoculantes do feijoeiro (por exemplo
  *R. tropici* e *R. freirei*). O feijoeiro é hospedeiro promíscuo; o jogo não trata a relação
  gênero–hospedeiro como regra absoluta. Nódulo → N → crescimento aéreo → mais carbono.
- ***Azospirillum***: estimula raiz lateral, que explora um bolsão sem o Miguelito ir até lá.
- **Micorriza**: as hifas ampliam o volume de solo explorado e absorvem o fósforo em solução além
  do alcance da raiz. **Não solubilizam, por si, o fosfato fixado.**
- **Solubilizadores de fosfato** (certas estirpes de *Bacillus* e *Pseudomonas*): liberam parte do
  P fixado. A mecânica é uma cadeia de dois passos — solubilizar, depois a hifa transporta.
- ***Bacillus* produtor de EPS**: agregação do solo e retenção de água; antagonismo a patógenos.
  **EPS não produz água**: altera a agregação e a dinâmica hídrica.
- ***Pseudomonas***: sideróforos, disputa por ferro, inibição.
- ***Trichoderma***: antagonismo a fungos.
- **Minhoca**: abre galeria (bioporo) e deixa coprólito; atravessa a camada compactada.
- **Calcário e gesso**: a calagem corrige a acidez, mas age na camada em que é aplicada. O gesso
  agrícola se dissolve, desce com a água e **reduz a toxidez do alumínio em profundidade**,
  levando cálcio e sulfato ao subsolo; **não corrige o pH**.
- **Patógenos** (elenco final na E4; Fusarium confirmado): *Fusarium oxysporum* f. sp. *phaseoli*
  (murcha vascular) e *F. solani* (podridão radicular); *Rhizoctonia*; *Meloidogyne* (fere a raiz e
  abre porta de entrada); *Ralstonia* (entra por ferimento e obstrui o vaso).
- O crescimento microbiano é limitado por substrato e ambiente. Há consequências negativas: excesso
  de água leva a hipóxia; a competição elimina colônias; condições erradas favorecem patógenos.

Exemplo de reação em cadeia: solo seco e desagregado → *Bacillus* produtor de EPS → agregação e
retenção de umidade → a raiz avança.

## 5. Modos

- **Aventura**: descer o máximo com a planta viva.
- **Sandbox**: materiais e organismos livres. É o próprio E1, serve de ferramenta de
  desenvolvimento e de simulador para sala de aula.
- **Desafios**: cenários por semente (seca, deficiência, patógeno).

## 6. Plataforma

- Aplicação web em JavaScript (módulos ES), simulação na CPU e render em WebGL 2; um jogo só, com
  presets gráficos. Detalhes em `arquitetura.md`.
- **Paisagem sempre**, inclusive no celular.
- Entrega: GitHub Pages; PWA em etapa posterior; depois, Google Play empacotando o mesmo projeto.
  Conta de desenvolvedor nova e pessoal exige teste fechado com 12 testadores por 14 dias.

## 7. Arte

No sand sim, o mundo é pixel art na resolução da grade, e a maior parte do visual é procedural
(cor, grão, umidade, luz). Assets são o Miguelito e suas animações, os organismos, a planta aérea,
ícones e título.

Duas trilhas em paralelo:

- **Tecnológica (E1)**: motor, render, materiais, umidade, raiz, colônia piloto, ferramentas,
  medições — já com direção visual inicial.
- **Artística (A1)**: resolução lógica, paleta, densidade de detalhe, escala relativa, identidade
  do personagem, testes de pixel art e sprite sheets piloto.

Regras:

- O Miguelito em pixel art é **gerado novo, ancorado nas referências visuais originais do
  personagem**. Retro Diffusion é a ferramenta candidata (aceita imagens de referência e anima um
  quadro enviado), não uma dependência do motor.
- Não gerar todos os assets antes: o teste de jogabilidade corta e muda.
- O personagem não entra no E1; no E2 entra com os primeiros assets aprovados.
- Antes do E2, definir o contrato de assets: dimensões dos quadros, transparência, pivôs e pontos
  de ancoragem, hitboxes independentes da imagem, duração e sequência dos quadros, metadados das
  animações, escala, paleta, filtragem e organização dos arquivos.

> **Substituído (06/12/2026).** O personagem da arte é o colêmbolo, não o Miguelito; as frases
> desta seção sobre o Miguelito ficam só como histórico. Ver `referencias/plano-de-jogo-v2.md` e
> `decisoes.md`.

## 8. Design e didática

- A informação está no mundo (planta murchando, água visível, raiz parando). HUD mínima.
- Cartões, quando houver, curtos; tutoriais animados por etapa quando um ciclo exigir.
- Eventos para a criança perceber sozinha, sem texto.
- Organismos se movem sem girar de ponta-cabeça.
- Nada decorativo que possa ser confundido com mecânica.
- Não pode existir estado sem saída.

## 9. Etapas e portas

| Etapa | Conteúdo | Porta para seguir |
|---|---|---|
| **E1a** | Núcleo do sandbox: mundo, materiais, água, raiz autônoma, colônia piloto, ferramentas, render WebGL 2 com direção visual inicial, painel, testes da simulação | Testes passam, medições feitas, e o Marco aprova a simulação **e** o potencial visual |
| **E1b** | Robustez: presets, restauração de contexto, percentis, estresse prolongado | Estável nos aparelhos medidos |
| **E1c** | Integração biológica antecipada: EPS e coesão do solo, cena comparativa, micróbios como unidades de população com sprite, minhoca, fungo (`e1c-biologia.md`) | Tirar o organismo muda o comportamento do solo, e observar e interferir nisso é interessante |
| E2 | Miguelito na simulação, custo de carbono, câmera | É divertido guiar o Miguelito à frente da raiz |
| E3 | Horizontes e perigos: pé-de-grade, alumínio e gesso, frente de secagem, chuva; processos da planta fora da região ativa | A descida tem tensão e decisões |
| E4 | Elenco completo de organismos e patógenos, supressividade, sobre o sistema da E1c | Reações em cadeia legíveis |
| E5 | Parte aérea, fenologia, colheita, pontuação, palhada | Partida completa |
| E6 | Pixel art final, áudio, didática, PWA | Teste em escola |
| E7 | Google Play | — |

> **Substituído (06/12/2026).** A linha E2 ("Miguelito na simulação") é da época do Miguelito: o
> personagem é o colêmbolo. O nome e a porta da etapa ficam para o Marco decidir. Ver
> `referencias/plano-de-jogo-v2.md` e `decisoes.md`.

## 10. Em aberto (não trava o E1a)

- Nome do jogo.
- Partida com fim (ciclo da cultura) ou descida infinita.
- Parte aérea na primeira versão: só visual ou com a ação da palhada.
- Elenco final de organismos.
