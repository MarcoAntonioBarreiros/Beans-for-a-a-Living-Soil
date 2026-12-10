# Instruções para agentes de código

Projeto: jogo de simulação de solo (*falling sand*) do Miguelito — Beans for a Living Soil.
Dono: Marco Antonio Bacellar Barreiros (UFPR Palotina).
Idioma: português do Brasil em documentos, comentários e mensagens de commit; identificadores de
código em inglês ou português, de forma consistente.

Este arquivo vale para qualquer agente (Codex, Claude Code e outros). `CLAUDE.md` apenas o importa.

## Leitura obrigatória, nesta ordem

1. `docs/raiz-p1.md` — o que fazer agora nesta branch (`planta-p1`): a raiz na fase, a primeira
   etapa da planta (o plano da planta inteira, P1 e P2, está em `docs/planta.md`). A planta inteira se
   desenvolve pelos estágios, desde a semeadura (decisão do Marco, 08/12/2026). O C1 (`docs/clima-c1.md`:
   o clima, o roteiro de safra, a minhoca como evento e o recife que responde à água) está aprovado e é
   a base, com o resto abaixo. O mapa da etapa E (o que já existe e o que falta) é
   `docs/ecossistema.md`; a alça microbiana e a predação (`docs/alca-microbiana-e1.md`, E1 aprovado) e
   as cargas (`docs/cargas-j2.md`, J2 aprovado) são a base, com o colêmbolo jogável do
   `docs/colembolo-j1.md`. O gerador de fase (`docs/gerador-fase.md` e os `gerador-fase-*.md`, G1 a G4
   aprovados) e a cena de teste (`docs/cena-teste.md` e os `cena-teste-m*.md`) são a base do motor e
   continuam valendo onde a P1 não diz outra coisa. O `docs/handoff-codex.md` é do E1a (protótipo
   antigo, outro "E1") e fica como histórico.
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
- Nada decorativo que possa ser confundido com processo físico ou biológico.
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
