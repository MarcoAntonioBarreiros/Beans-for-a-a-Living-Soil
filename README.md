# Miguelito — jogo de simulação de solo (falling sand)

Jogo do universo *Beans for a Living Soil / Rizosfera Viva*. Simulação de partículas em que o solo é
o protagonista: a raiz do feijoeiro desce sozinha para onde o solo permite, e o Miguelito vai à
frente preparando as condições.

**Estado: arquitetura revisada e aprovada; E1a (núcleo do protótipo) pronto para implementação.**

| Documento | Assunto |
|---|---|
| `docs/briefing.md` | Visão do jogo, ciência, etapas |
| `docs/arquitetura.md` | Arquitetura técnica |
| `docs/e1-prototipo.md` | Escopo do E1a e do E1b |
| `docs/testes-e-benchmarks.md` | Testes, cenários de medição, registro de medições |
| `docs/handoff-codex.md` | Ordem de implementação do E1a |
| `docs/decisoes.md` | Registro de decisões |
| `AGENTS.md` | Regras para agentes de código (`CLAUDE.md` aponta para ele) |
| `docs/referencias/` | Proposta original usada como insumo |

Rodar (quando houver código): `python -m http.server 8000` na raiz e abrir
`http://localhost:8000/?painel=1`. Testes: `npm test`.
