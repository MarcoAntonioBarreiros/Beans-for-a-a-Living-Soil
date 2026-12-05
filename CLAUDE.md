# Instruções para agentes (Claude Code, Claude no chat, outros)

Projeto: jogo de simulação de solo (falling sand) do Miguelito — Beans for a Living Soil.
Dono: Marco Antonio Bacellar Barreiros (UFPR Palotina). Idioma do projeto: português do Brasil
(código em inglês, comentários e docs em português).

## Antes de qualquer coisa

1. Ler `docs/briefing.md`, `docs/e1-prototipo.md` e `docs/decisoes.md`. A decisão mais recente em
   `decisoes.md` prevalece sobre o texto do briefing.
2. Não reabrir decisões registradas sem motivo novo. Se algo do plano não funcionar, **parar e
   avisar** antes de trocar a solução; nunca substituir a abordagem aprovada por outra por conta
   própria.
3. Na dúvida, perguntar e discutir antes de fazer. Quando o Marco questiona algo, responder por que
   sim ou por que não antes de alterar.
4. Quando o Marco aponta um erro, procurar o erro no que foi produzido — não reinterpretar a queixa
   nem acrescentar coisa por cima.

## Regras técnicas fixas

- JS em módulos ES, sem bundler, sem framework, sem TypeScript. Tem de abrir com
  `python -m http.server 8000` na raiz e no GitHub Pages sem build.
- Render WebGL (2, com fallback 1) desde o início. Nada de caminho só-Canvas 2D "para depois migrar".
- Simulação na CPU (arrays tipados), blocos 32×32 com sono, só a janela + margem simula.
- **Paisagem sempre**, orientação travada; escala inteira por aparelho; câmera com viés para baixo.
- Desempenho é requisito de cada efeito: medir com o painel (`?painel=1`) antes e depois. Nada que
  derrube a taxa no celular entra sem preset que o desligue.
- Presets de qualidade (baixo/médio/ultra) em vez de versões separadas.
- HUD mínimo; informação no mundo. Nada decorativo que pareça mecânica.
- Raiz é agente (cresce onde o solo permite). Softlock (estado sem saída) não pode existir: ápice
  bloqueado fica vivo e retoma quando as condições mudam.
- Cânone biológico: rizóbio do feijão é *Rhizobium*; Fusarium faz parte do elenco; demais organismos
  conforme `docs/briefing.md` §4.

## Fluxo de trabalho (proposta — a confirmar pelo Marco)

- Trabalho por etapa em branch própria (`e1-prototipo`, `e2-miguelito`…), com commits pequenos e
  mensagens em português descrevendo o efeito visível.
- Ao fim de cada entrega testável: push da branch e aviso ao Marco com o que testar e como
  (`python -m http.server 8000`, parâmetros de URL). Merge em `main` só com o ok dele. `main` é o
  que o GitHub Pages publica.
- Cada decisão tomada em sessão vai para `docs/decisoes.md` no mesmo commit.
- Não tocar nos outros repositórios do Miguelito (`Miguelito-e-o-feij-o`, `Miguelito-Arcade`,
  `Miguelito-Game`, `Miguelito-Game-Final`) a partir daqui.
- Não publicar nem hospedar nada em serviços de terceiros sem combinar.

## Nome do repositório

O nome atual tem um "a" repetido (`Beans-for-a-a-Living-Soil`). Se for renomeado, fazer antes de
ativar o GitHub Pages (a URL do Pages carrega o nome) e atualizar o `origin` dos clones.
Observação: `beans-for-a-living-soil` já existe na conta (privado), então o nome sem o erro não está
livre; um nome próprio do jogo é a alternativa.
