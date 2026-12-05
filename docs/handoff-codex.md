# Handoff — implementação do E1a

Para o agente de código que vai implementar (Codex ou outro). Este documento só dá a ordem do
trabalho e o critério de pronto; o **o quê** está em `e1-prototipo.md`, o **como** em
`arquitetura.md`, a **verificação** em `testes-e-benchmarks.md`. Regras de conduta: `AGENTS.md`.

## Ponto de partida

- Base: a branch que contém este documento.
- Trabalhar numa branch nova, `e1a-nucleo`, criada a partir dela.
- O repositório ainda não tem código. Não há build: módulos ES servidos direto.

## Ordem de implementação

Cada passo termina com `npm test` passando e um commit. Não avançar com teste quebrado.

1. **Esqueleto**: `package.json` mínimo, `index.html`, estrutura de pastas de `arquitetura.md` §2,
   `params.js`, `rng.js` (hash inteiro). Teste trivial rodando em Node.
2. **Mundo**: páginas, janela quente, armazém frio, região ativa, chunks e geração por coordenada
   (`arquitetura.md` §4). Testes T9 e a parte de geração de T1.
3. **Laço e ações**: passo fixo com acumulador, fila de ações por tique, pausa e passo
   (`arquitetura.md` §5). Teste T10.
4. **Passo físico**: materiais do E1a com troca completa de camadas e carimbo de paridade
   (`arquitetura.md` §6; tabela de `e1-prototipo.md`). Testes T3 e T4.
5. **Água**: unidade única, infiltração, fusão, difusão, evaporação e livro-caixa
   (`arquitetura.md` §7). Testes T2 e T8.
6. **Render mínimo**: contexto WebGL 2 com diagnóstico, escala em pixels físicos, retrato da janela,
   passada de células com paleta (`arquitetura.md` §10 e §11). A partir daqui o trabalho é visível
   no navegador.
7. **Entrada e ferramentas**: ponteiro → ações; barra de ferramentas; câmera.
8. **Raiz**: grafo e crescimento (`arquitetura.md` §8; regras de `e1-prototipo.md`). Testes T5 e T6.
9. **Colônia piloto**: camada biológica e regras (`arquitetura.md` §9). Teste T7.
10. **Direção visual**: grão ancorado ao mundo, umidade, relevo de borda, fundo das cavidades, luz
    por profundidade, emissivos, bloom com chave (`e1-prototipo.md`, "Direção visual inicial").
11. **Painel e cenários de medição**: `?painel=1`, `?bench=B1|B2|B3`
    (`testes-e-benchmarks.md` §2). Teste T1 completo.

Ao fim dos passos 6, 8 e 11: push e aviso ao Marco com o que abrir e o que observar.

## Critério de pronto do E1a

- T1 a T10 passando.
- Abre com `python -m http.server 8000` em Chrome de desktop e de Android, em paisagem.
- Comportamentos do item 3 da porta de aprovação (`e1-prototipo.md`) reproduzíveis.
- B1, B2 e B3 executáveis por URL, com os números no painel.
- Sem erros no console; sem alocação por quadro no laço de render; sem leitura bloqueante da GPU.

As medições nos aparelhos e a avaliação da simulação e do visual são do Marco.

## Não fazer

- Nada da lista "Fora do E1" nem do E1b.
- Renderizador WebGL 1, Canvas 2D como caminho de render, bundler, TypeScript, dependências.
- Mover a simulação para shader, WASM, Worker ou WebGPU.
- Usar `Math.random`, relógio de parede ou ponto flutuante dentro de `src/sim/`.
- Truncar, arredondar ou descartar água fora do livro-caixa.
- Merge na `main`.

## Se algo não fechar

Parâmetros numéricos podem ser ajustados em `params.js`, registrando o motivo em `decisoes.md`.
Qualquer mudança de estrutura ou de regra da arquitetura: parar, descrever o impedimento concreto e
as alternativas, e aguardar a decisão.
