# Testes e benchmarks

Critérios e método. O que cada regra deve fazer está em `arquitetura.md` e `e1-prototipo.md`.

## 1. Testes automatizados

- Rodam em Node, sem navegador: `npm test` (equivale a `node --test tests/`). Exigem Node 18 ou
  mais recente e nenhuma dependência.
- Importam só `src/sim/`. Cada teste monta um mundo pequeno e explícito (não o mundo gerado, salvo
  onde indicado), aplica ações e compara estados.
- "Hash de estado" = hash de todas as camadas da região ativa mais o grafo radicular e o
  livro-caixa.

### E1a — contrato da simulação

| Id | Verifica | Critério |
|---|---|---|
| T1 | Determinismo | Mesma semente e mesma lista de ações → mesmo hash de estado após N tiques, em duas execuções. O hash não muda com o tamanho da janela visível nem com render ligado ou desligado |
| T2 | Conservação da água | Em caixa fechada, `Σ wat − entradas + saídas` é constante a cada tique nos casos: água sobre coluna de areia; água sobre argila saturada (capacidade menor que a água disponível → sobra água livre); areia úmida caindo; matéria orgânica boiando; areia → agregado e solo → raiz com `wat` acima da nova capacidade; CAVAR e pintar material (débito em `removida`); ferramenta ÁGUA (crédito em `adicionada`); evaporação |
| T3 | Sono exato dos chunks | Mesmo cenário com sono ligado e desligado → mesmo hash. Inclui partícula e umidade cruzando borda de chunk e borda de página |
| T4 | Sem atualização dupla | Nenhuma célula se desloca mais de uma posição por tique, incluindo o que sobe (orgânica em água) e o que anda de lado |
| T5 | Raiz: crescimento e retomada | Cresce para baixo em solo úmido; diante de `COMPACTADO` contínuo pausa e permanece viva; aberta uma falha por ação CAVAR, retoma |
| T6 | Raiz: grafo | Todo nó alcança a base por `pai`; correspondência 1:1 entre células `RAIZ` e nós; ids estáveis entre tiques |
| T7 | Colonização sem destruir o substrato | `mat` de células `RAIZ` e `ORGANICA` colonizadas não muda; `AREIA` só vira `AGREGADO` pela regra; a colônia não altera a água total |
| T8 | Limites | `wat`, `bioInt` e ids nunca saem das faixas válidas; não há estouro de Uint8 em nenhum cenário de T2 |
| T9 | Páginas | Deslizar a janela quente para baixo e de volta preserva o estado; gerar página a página é idêntico a gerar a região de uma vez |
| T10 | Laço temporal | O acumulador executa o número esperado de tiques para uma sequência de intervalos, respeita `MAX_SUBSTEPS` e conta os descartados; pausa não avança; "passo" avança um |

### E1b

| Id | Verifica |
|---|---|
| T11 | Presets gráficos não alteram o hash de estado |
| T12 | Restauração após perda de contexto WebGL (teste manual com `WEBGL_lose_context`) |
| T13 | Execução prolongada sem crescimento anormal de memória |

## 2. Cenários de medição

Abertos por URL (`?bench=B1|B2|B3&seed=1&painel=1`); montam o cenário, rodam por tempo fixo e
mostram o resumo no painel. Nunca medir só um mundo vazio.

| Id | Cenário | Finalidade |
|---|---|---|
| B1 | Mundo gerado em repouso | Piso de custo; confere que os chunks dormem |
| B2 | Referência: pulso de água na superfície, raiz crescendo, colônia inoculada | Uso típico |
| B3 | Estresse: faixa superior inundada e avalanche de areia, com todos os chunks da região acordados | Pior caso |

## 3. Metas iniciais

| Aparelho | Meta |
|---|---|
| Notebook | Render a 60 fps; simulação a 30 Hz como mínimo (60 Hz é meta adicional, não obrigatória); passo de simulação preferencialmente abaixo de 8 ms em B2 |
| Celular e tablet | Simulação a 30 Hz ou mais; render fluido, de preferência 60 fps; estável em uso prolongado. Se necessário, avaliar um modo de render a 30 fps |

Não se promete desempenho em aparelho que não foi medido.

## 4. Aparelhos de interesse

- Galaxy Book4 Ultra — com a RTX 4070 e com a Intel Arc integrada (medir as duas; anotar qual GPU o
  painel informa, porque o navegador pode não escolher a dedicada).
- Galaxy S25.
- Galaxy Tab S11.
- Depois: equipamentos básicos das escolas.

## 5. Procedimento

1. Paisagem, tela cheia, sem outras abas pesadas; no notebook, ligado na tomada.
2. Para cada cenário: 60 s; anotar do painel fps, Hz de simulação, ms de simulação (média e
   máximo), ms de envio do render, chunks acordados, fator de escala, tamanho físico do canvas,
   GPU informada e tiques descartados.
3. Tempo de envio de comandos WebGL **não** é tempo de GPU. Tempo de GPU só quando a extensão de
   timer existir (E1b); em celular costuma não existir, e a referência passa a ser o tempo de quadro.
4. Em celular, repetir B2 por 10 minutos para ver queda por aquecimento.

## 6. Registro de medições

Preencher a cada rodada (data, commit, aparelho, navegador, GPU informada, cenário, números).

| Data | Commit | Aparelho / navegador | GPU informada | Cenário | fps | Hz sim | ms sim (méd/máx) | ms envio | Obs. |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |
