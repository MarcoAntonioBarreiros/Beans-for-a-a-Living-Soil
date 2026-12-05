# Registro de decisões

Formato: data — decisão — motivo. A mais recente prevalece. Não reabrir sem motivo novo; o Marco
não quer auditar repetição.

## 2026-12-05 (planejamento, chat)

- **Jogo novo, independente** do jogo de plataforma e do arcade; não se prende ao que já existe;
  pode ter parte acima do solo; foco é feijão e rizosfera.
- **Nível de qualidade**: o do protótipo de sand sim de Astropulse (X, dez/2026) ou melhor; senão
  não vale o tempo. Noita como referência de sensação, não de escala.
- **Raiz como agente autônomo** (cresce para onde o solo permite); Miguelito prepara as condições à
  frente. Substitui a ideia inicial de "raiz segue o túnel do Miguelito". Motivo: mais simulação,
  mais verdadeiro, dá sentido a cada ação. (Origem: proposta do GPT; adotada.)
- **Ordem de validação**: E1 é sandbox sem personagem (solo + água + raiz + uma colônia + mão de
  Deus); Miguelito entra no E2. Motivo: o personagem é problema resolvido; a incógnita é se o solo
  é divertido.
- **Espinha do mundo = perfil por profundidade** (A → pé-de-grade → B → subsolo ácido com Al³⁺);
  biomas do GPT entram como bolsões. Motivo: é o que o feijão encontra de verdade e dá lógica à
  descida; a proposta do GPT não tinha compactação, Al³⁺ nem frente de secagem.
- **Pressão para descer = frente de secagem** vinda de cima (não lava). Gesso desce e corrige Al;
  calcário só corrige em cima.
- **Campos escalares**: só umidade no início; O₂ depois. Cada campo é uma passada na grade inteira.
- **Render WebGL desde o primeiro dia**; **simulação na CPU**; autômato em shader só como "ultra"
  futuro. Rejeitado: começar em Canvas 2D e migrar depois (retrabalho sem ganho; o render é o que
  responde se está no nível). Rejeitados: Unity e Godot (web fraco em celular; a escola exige web).
- **Um jogo só com presets de qualidade**, sem a divisão 2D/2,5D do jogo de plataforma.
- **Paisagem sempre, inclusive no celular** (decisão do Marco). Motivo: em retrato a largura é
  escassa — corredor ou pixel ilegível. Consequências: câmera com viés para baixo, personagem
  ~32 células (16 % da altura), mundo largo e finito (~1.000 células) com profundidade infinita por
  blocos, orientação travada, escala inteira por aparelho.
- **Entrega**: PWA no GitHub Pages; depois Google Play com o mesmo build (TWA/Capacitor). Conta
  pessoal nova exige 12 testadores por 14 dias — uma turma.
- **Arte**: pixel art gerada nova, ancorada na arte própria do Marco como referência (Retro
  Diffusion, 9 referências; plano B Nano Banana 2 + `fix_pixel_art`). Sequência: escala e paleta →
  teste de identidade do Miguelito → animações → motor com sprite real. Não gerar todos os assets
  antes; não começar com a arte em alta. Retro Diffusion **não** refaz as sheets do jogo de
  plataforma.
- **Elenco de organismos não precisa repetir o do jogo de plataforma; Fusarium entra** (*F.
  oxysporum* f. sp. *phaseoli*, *F. solani*). Motivo (Marco): mais variabilidade, diversidade de
  verdade. Correção de cânone: rizóbio do feijão é *Rhizobium*, não *Bradyrhizobium*.
- **HUD limpo**: no máximo um ou dois indicadores; rejeitada a HUD de cinco barras + "espécies
  descobertas" da proposta do GPT. A informação fica no mundo.
- **Modos**: aventura, sandbox (sai de graça; serve de ferramenta e de simulador didático),
  desafios por semente.
- **Sem bundler/TypeScript**: JS em módulos ES, servido direto; teste com `python -m http.server`.
- Repositório: `MarcoAntonioBarreiros/Beans-for-a-a-Living-Soil` (nome com "a-a" repetido — ver
  nota no README/CLAUDE.md sobre renomear antes de publicar Pages).

## Pendentes

- Nome do jogo.
- Partida com fim (ciclo da cultura) × descida infinita.
- Parte aérea na v1: só visual ou com ação da palhada.
- Elenco final de organismos (E4).
- Fluxo de entrega no repositório (proposta em `CLAUDE.md`, a confirmar).
- Modelo/esforço de IA para as sessões de código (decisão do Marco).
