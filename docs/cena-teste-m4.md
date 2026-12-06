# Cena de teste — M4: reações

06/12/2026. Detalha a seção 3.6 e completa a seção 4 do `docs/cena-teste.md`. Roda na mesma
sessão do M3, depois que o Marco aprovar o M3. Usa as partículas do M3.

## 1. Tabela de reações

- Arquivo de dados `src/sim/reacoes.js`. Cada reação diz: material (ou partícula) A em contato
  com B → produtos, taxa por tique e **liberação de energia** (partículas, emissão de luz,
  impulso). Nada de reação escrita como caso especial espalhado pelo código.
- Determinística, por hash, como o resto da simulação. Taxas em `params.js`.
- **Emissão:** cada reação pode marcar células ou partículas como emissivas por alguns tiques
  (cor e intensidade). No M4 isso aparece pelo bloom que já existe; a luz que ilumina as paredes
  é o M5.

## 2. Reações da cena

| Reação | O que acontece | Assinatura visual |
|---|---|---|
| **Água + agregado seco sem EPS** (desagregação) | A água que chega rápido ao agregado seco o faz estourar: vira grãos soltos e libera o ar preso | Torrão que **estoura** em grãos voando, com bolhas de ar subindo |
| **Gota de chuva + superfície descoberta** (selamento) | O impacto desagrega a superfície e os finos entopem os poros de cima: forma-se uma crosta de menor infiltração | Respingos; a superfície escurece numa camada fina; a água empoça e escorre em vez de entrar |
| **Ácido + calcário** (teste) | Calcário dissolve, libera gás | **Efervescência**: bolhas de CO₂ saindo do ponto de contato |
| **Ácido + óxido de ferro** | Ferro passa para a água | A água **tinge** de ferrugem e leva a cor ao escorrer |
| **Água + superfosfato** | O grânulo dissolve célula a célula | **Pluma** laranja-clara se espalhando na água, com brilho fraco |
| **Gás sob pressão + abertura** | O bolsão rompe | **Jato** de gás que lança partículas e, se o bolsão for grande, explosão física (seção 3 do M3) |

A cor das plumas e dos tingimentos segue a convenção de cores do plano v2 (seção 8).

## 3. Lançador: cargas novas

- **Ácido:** estoura num leque de gotas de ácido que reagem com o que tocam (calcário, óxido de
  ferro). É ferramenta de teste.
- **Faísca química:** estoura em partículas **emissivas** de vida curta, que quicam como as outras
  e somem. Servem para testar a luz do M5.

## 4. Critérios para o Marco aprovar

- Cada reação acontece **só pela sua causa** e tem assinatura visual própria.
- A desagregação faz o torrão seco estourar na frente da água; o agregado com EPS aguenta.
- A chuva forte sobre solo descoberto forma crosta e escorre; onde há cobertura, infiltra.
- Os produtos são conservados: a água tingida e o ferro dissolvido somam; as bolhas são matéria
  (gás) e saem pelo topo da cena com registro no livro-caixa.
- Determinismo e testes como no M3, mais um teste por reação (acontece com a causa, não acontece
  sem ela).

Ao terminar: push, capturas e vídeo curto de cada reação, o que observar, e **parar**.
