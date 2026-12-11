# Instruções para agentes de código

Projeto: jogo de simulação de solo (*falling sand*) do Miguelito — Beans for a Living Soil.
Dono: Marco Antonio Bacellar Barreiros (UFPR Palotina).
Idioma: português do Brasil em documentos, comentários e mensagens de commit; identificadores de
código em inglês ou português, de forma consistente.

Este arquivo vale para qualquer agente (Codex, Claude Code e outros). `CLAUDE.md` apenas o importa.

## Leitura obrigatória, nesta ordem

1. `docs/tarefa.md` — **a tarefa de agora**. É um arquivo só, sobrescrito a cada entrega (padrão do
   Marco, 11/12/2026). Se ele não existir na branch, pergunte ao Marco qual é a tarefa. Os documentos
   das etapas já feitas (`docs/raiz-p1.md` e `docs/planta.md`, `docs/clima-c1.md`, `docs/ecossistema.md`,
   `docs/alca-microbiana-e1.md`, `docs/cargas-j2.md`, `docs/colembolo-j1.md`, `docs/gerador-fase.md` e
   os `gerador-fase-*.md`, `docs/cena-teste.md` e os `cena-teste-m*.md`) explicam como o que existe
   funciona; leia o que a tarefa tocar. O `docs/handoff-codex.md` é do E1a (protótipo antigo) e fica
   como histórico.
2. `docs/arquitetura.md` — como o motor é estruturado.
3. `docs/e1-prototipo.md` — escopo e regras de conteúdo da etapa.
4. `docs/testes-e-benchmarks.md` — como o trabalho é verificado.
5. `docs/briefing.md` — visão do jogo.
6. `docs/decisoes.md` — o que já foi decidido. A decisão mais recente prevalece.

Cada assunto tem uma única fonte. Se dois documentos parecerem divergir, vale `decisoes.md`; avise
da divergência em vez de escolher em silêncio.

## Conduta

- Não reabrir decisões registradas sem evidência de impedimento concreto. Preferência por outra
  tecnologia não é impedimento.
- Se algo do plano não funcionar, **parar e avisar** com o problema e as alternativas. Não trocar a
  abordagem aprovada por conta própria.
- Na dúvida, perguntar antes de fazer.
- Quando o Marco apontar um erro, procurar o erro no que foi produzido; não reinterpretar a queixa
  nem acrescentar coisa por cima.
- Não implementar nada fora do escopo da etapa corrente.
- Toda decisão nova tomada numa sessão entra em `docs/decisoes.md` no mesmo commit.

## Regras técnicas (resumo — o detalhe está em `docs/arquitetura.md`)

- JavaScript em módulos ES; sem bundler, framework, TypeScript ou dependências. Abre com
  `python -m http.server 8000` na raiz e no GitHub Pages sem etapa de build.
- Simulação na CPU, sem DOM, determinística; render em WebGL 2, somente leitura.
- Todo parâmetro numérico da simulação fica em `src/sim/params.js`.
- Paisagem sempre.
- Desempenho é requisito: medir com o painel (`?painel=1`) antes e depois de cada efeito.
- Preset gráfico nunca altera a simulação.
- `npm test` tem de passar antes de cada push.

## Fluxo de trabalho

- Uma branch por etapa. Commits pequenos, com mensagem em português que descreva o efeito.
- Ao fim de cada entrega testável: push da branch e aviso ao Marco dizendo o que testar e como, **o que
  observar na bancada e na fase**.
- Toda etapa funciona também na fase, não só na bancada, e o painel do mapa ("ir") leva a cada coisa
  nova dela (regra do Marco, 07/12/2026).
- **Merge na `main` só com autorização do Marco.** A `main` é o que o GitHub Pages publicará. Etapa
  aprovada por ele vai para a `main` (regra de 07/12/2026).
- Não tocar em outros repositórios do Marco.
- Não publicar nem hospedar nada em serviços de terceiros sem combinar.

## Nome do repositório

O nome atual tem um "a" repetido (`Beans-for-a-a-Living-Soil`) e existe outro repositório, mais
antigo, de nome parecido — não confundir. Se houver renomeação, ela vem antes de ativar o GitHub
Pages, e o `origin` dos clones é atualizado.
