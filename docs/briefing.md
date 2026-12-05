# Briefing — Miguelito, jogo de simulação de solo

Consolidado em 5/dez/2026 a partir da conversa de planejamento (Claude) e da proposta
"Miguelito — Profundezas da Rizosfera / Deep Roots" (GPT, em `docs/referencias/`).
Este documento é o ponto de partida de qualquer sessão de trabalho; a decisão mais recente registrada
em `docs/decisoes.md` prevalece sobre a frase literal daqui.

## 1. O que é

Jogo de simulação de partículas (*falling sand*: cada célula é um material com regra própria —
areia cai, água escorre, gás sobe) em que o solo é o protagonista. Referência de partida: o protótipo
de sand sim de Astropulse publicado no X em dez/2026 ("a única meta é continuar descendo").
Referências de gênero: Noita (física por pixel, luz, reações em cadeia), The Powder Toy (interações
entre materiais), Terraria (exploração vertical e descoberta).

**Nível de qualidade exigido**: o do protótipo do tweet, no mínimo. Noita é inalcançável em escala
(equipe, anos, motor C++ multithread); o que se alcança é o que faz Noita *parecer* Noita — física por
pixel numa grade menor, materiais emissivos, escuridão e luz, fluidos, partículas, tremor, som, pixel
art boa. Sem isso o projeto não vale o tempo.

Independente do jogo de plataforma (`Miguelito-e-o-feij-o`) e do arcade. Compartilha personagem,
ciência e identidade; não compartilha código nem obrigatoriamente o elenco de organismos.

## 2. Premissa e laço central

- **Objetivo**: levar a raiz do feijoeiro à maior profundidade possível mantendo a planta saudável.
  Tolerância do feijão à seca = profundidade de raiz; o que a impede num Latossolo é exatamente o que
  um sand sim sabe mostrar.
- **A raiz é um agente, não um rastro**: cresce sozinha para onde o solo permite (umidade, poro, sem
  barreira, sem toxidez). O Miguelito vai à frente **preparando as condições** (abre poro, molha,
  inocula, aplica gesso, cobre a superfície). Cada ação dele tem sentido porque a raiz responde.
- **Pressão para descer**: uma *frente de secagem* desce do topo com o tempo; raiz acima dela não
  absorve água e a planta murcha. Chuva repõe parte e mostra infiltração em tempo real. Substitui a
  lava do tweet por algo verdadeiro.
- **Economia**: o carbono vem da fotossíntese pela raiz (cordão umbilical). Raiz cortada (nematoide,
  Ralstonia, Fusarium vascular) = carbono para de chegar. Ações do Miguelito custam carbono; cavar
  compactado custa muito; bioporo de minhoca é de graça.
- **Partida** = um ciclo da cultura (V0 → R9). Pontuação: profundidade + vagens (função de água, N e P
  alcançados). Mundo procedural, cada vez mais hostil, sem fundo. (Alternativa "descida infinita pura"
  ainda em aberto — ver decisões pendentes.)
- **Parte aérea**: a coluna do mundo começa no céu; a planta cresce conforme a raiz desce; de lá vêm
  sol, chuva, seca. Ação possível na superfície: palhada/cobertura, que freia a frente de secagem e
  alimenta os organismos (plantio direto como mecânica). Escopo da v1 em aberto (só visual ou com ação).

## 3. Mundo

Espinha = **perfil por profundidade** (Latossolo de lavoura). Biomas da proposta do GPT (arenoso,
argiloso, encharcado, supressivo, zona de Fusarium, reservas minerais) entram como **bolsões** dentro
dos horizontes, para variar as partidas.

| Profundidade | Camada | O que o jogador encontra |
|---|---|---|
| 0–20 cm | Horizonte A | Matéria orgânica, raízes velhas (bioporos), água, fácil cavar |
| 20–30 cm | Pé-de-grade | Camada compactada: cavar custa muito carbono; bioporo atravessa de graça |
| 30–80 cm | Horizonte B | Argila que vira lama molhada, pedras, fosfato fixado em óxidos de Fe/Al |
| 80+ cm | Subsolo ácido | Bolsões de Al³⁺ que queimam a ponta da raiz (o "lava" do tweet) |
| variável | Bolsões de água, rocha, veios, biomas | Recompensa, obstáculo e variedade |

Materiais (grade, 1 byte): ar/poro, areia (granular), argila (coesa; molhada escorre devagar),
matéria orgânica (leve, esponja), água (líquido), pedra, compactado, Al³⁺ (dano por contato),
gesso (dissolve na água e **desce** neutralizando Al — calcário só corrige em cima: lição real),
fosfato fixado, raiz, hifa, colônia(s), coprólito (poroso, fértil), palhada.

Campos escalares (segunda camada, resolução e frequência menores): **umidade** primeiro; O₂ depois
(encharcamento/hipóxia); exsudato/Fe talvez. Cada campo é uma passada na grade inteira — adicionar
só quando a mecânica pedir.

## 4. Biologia como mecânica

Os microrganismos são as capacidades do Miguelito (não armas). Elenco **não precisa** repetir o do
jogo de plataforma; diversidade real é bem-vinda (decisão de 5/dez).

- *Rhizobium* (feijão: *R. tropici*, *R. freirei*… — **não** *Bradyrhizobium*, que é de soja):
  nódulo → N → crescimento aéreo → mais carbono por segundo.
- *Azospirillum*: raiz lateral que explora um bolsão sem o Miguelito ir lá.
- Micorriza: hifas alcançam fosfato fixado onde a raiz não passa; trazem P.
- *Bacillus* (EPS, agregação, retenção de água, antagonismo) / *Trichoderma*: ataque e supressão.
- *Pseudomonas*: sideróforos, ferro, inibição.
- Minhoca: come solo, deixa galeria (bioporo) e coprólito; atravessa o compactado. Minhoca gigante
  pode seguir como evento raro (abre galeria enorme pela camada compactada).
- Patógenos (elenco em aberto; Fusarium confirmado): *Fusarium oxysporum* f. sp. *phaseoli* (murcha
  vascular) e *F. solani* (podridão radicular) — hifas pela matéria orgânica úmida, entrada por
  ferimento, corta o carbono; *Rhizoctonia* (espalha "como fogo" na orgânica úmida); *Meloidogyne*
  (fere a raiz, abre porta); *Ralstonia* (entra pelo ferimento, sobe pelo vaso). Solo supressivo =
  antagonistas ativos. Consequências negativas existem: excesso de água → hipóxia; competição elimina
  colônias; condições erradas favorecem Fusarium.

Reação em cadeia exemplo (do GPT, válida): solo seco e desagregado → Bacillus produtor de EPS →
agregação + retenção de umidade → comunidade reativa → raiz avança.

## 5. Modos

- **Aventura**: descer o máximo, planta viva.
- **Sandbox**: materiais e organismos livres — sai de graça do motor, é ferramenta de desenvolvimento
  e pode render mais em sala que o próprio jogo.
- **Desafios científicos**: cenários por semente (seca, deficiência, patógeno).

## 6. Plataforma e tecnologia (decidido)

- **Um jogo só**, sem a divisão 2D/2,5D do jogo de plataforma. Render **WebGL desde o primeiro dia**
  (quad de tela cheia com paleta, materiais emissivos, escuridão, bloom) — é barato e é o que
  responde "está no nível?". **Presets de qualidade** (tamanho da grade, passes de brilho,
  partículas): baixo para a escola, ultra para o Marco.
- **Simulação na CPU** (JS, arrays tipados; Rust/WASM se faltar fôlego — caminho do Sandspiel),
  render na GPU. Autômato em shader fica como caminho "ultra" futuro, não como início: complica a
  interação dos agentes (Miguelito, minhoca, raiz) com a grade.
- **Paisagem sempre, inclusive no celular** (decisão de 5/dez). Em retrato a largura é escassa
  (~195 células a 2 px/célula) — corredor. Em paisagem: ~420 × 195 células visíveis, a área do tweet.
  Consequências: câmera com viés para baixo (personagem no terço superior; ~32 células de altura,
  16 % da tela); mundo largo e finito (~2–3 ecrãs, ~1.000 células), profundidade infinita por blocos;
  só blocos perto da janela simulam. Orientação travada no PWA e no app. Escala inteira por aparelho
  (2 px/célula celular, 3–4 tablet/desktop).
- Sem bundler: JS em módulos ES servidos direto (GitHub Pages / `python -m http.server`). Nada de
  Unity/Godot: a escola exige web, e o web desses motores é fraco em celular.
- **Entrega**: PWA no GitHub Pages (escola e uso geral; offline após o primeiro acesso). Depois,
  **Google Play** com o mesmo build empacotado (TWA via Bubblewrap/PWABuilder, ou Capacitor).
  Conta de desenvolvedor: US$ 25 uma vez; conta pessoal nova exige teste fechado com 12 testadores
  por 14 dias antes da produção (uma turma resolve). iOS só se houver demanda (US$ 99/ano + Mac).

## 7. Arte

Num sand sim o mundo é pixel art na resolução da grade; a maior parte do visual **não é asset** —
solo, água, argila, Al³⁺ são pixels procedurais com cor, ruído e brilho em código. Assets: Miguelito
e animações, organismos, planta aérea por estádio, ícones, título.

- Miguelito pixel (~32 células de altura): **gerar novo, ancorado na arte própria do Marco** como
  referência (Retro Diffusion aceita até 9 imagens de referência; RD Pro ≤ 256 px; custo por geração
  de centavos de dólar; advanced animation anima um quadro enviado — walking, idle, jump, crouch,
  attack, custom_action; `fix_pixel_art` gratuito recupera a grade de uma imagem suavizada).
  Plano B: Nano Banana 2 + `fix_pixel_art`.
- Ordem: fixar escala da célula e paleta por horizonte → teste de identidade do Miguelito → animações
  do herói → motor já com o sprite real. Não gerar todos os assets antes (o teste de jogabilidade
  corta e muda); não começar o motor com a arte em alta (não cabe na grade).
- O Retro Diffusion **não** serve para refazer as sheets do jogo de plataforma (arte detalhada em alta,
  estilo diferente). Problema conhecido dessas sheets: franja azul-petróleo de 1–2 px pintada pelo
  gerador em volta da linha preta — só reconstrução de contorno resolve; fora do escopo daqui.

## 8. Didática

- Texto mínimo: a informação está no mundo (planta murchando, água visível, raiz parando), não em
  barras. HUD limpo (no máximo um ou dois indicadores); nada da HUD de cinco barras da proposta.
- Cartões, quando houver, curtos; tutoriais animados por etapa quando um ciclo exigir.
- Eventos para a criança perceber sozinha (minhoca), sem texto.
- Regras herdadas do jogo de plataforma que valem aqui: organismos se movem sem girar de ponta-cabeça;
  nada decorativo que pareça mecânica (hifa que não é da simulação confunde); softlock = estado sem
  saída, e não pode existir.

## 9. Etapas e portas

| Etapa | Conteúdo | Porta para seguir |
|---|---|---|
| **E1** | Sandbox de validação: grade, materiais básicos, umidade, raiz autônoma, uma colônia, "mão de Deus" (cavar, molhar, inocular), render WebGL com brilho/escuridão, painel de medição | Roda no celular do Marco (≥30 Hz sim, render fluido) **e** observar/interferir já prende |
| E2 | Miguelito no autômato (controle, cavar, custo de carbono), câmera com viés | É divertido guiar o Miguelito à frente da raiz |
| E3 | Horizontes e perigos: pé-de-grade, Al³⁺ + gesso, frente de secagem, chuva, bolsões | A descida tem tensão e decisões |
| E4 | Organismos e patógenos (elenco final), supressividade | Reações em cadeia legíveis |
| E5 | Parte aérea, fenologia, colheita, pontuação, palhada | Partida completa com começo e fim |
| E6 | Pixel art final, áudio, didática, PWA, presets afinados | Teste em escola |
| E7 | Google Play | — |

Especificação do E1: `docs/e1-prototipo.md`.

## 10. Decisões pendentes (não travam o E1)

- Nome do jogo ("Deep Roots" é genérico; o projeto já tem nome internacional).
- Partida como ciclo da cultura com fim × descida infinita pura.
- Parte aérea na v1: só visual ou já com a ação da palhada.
- Elenco final de organismos (Fusarium confirmado; demais na E4).
- Fluxo de entrega no repositório (ver `CLAUDE.md`, a confirmar pelo Marco).
