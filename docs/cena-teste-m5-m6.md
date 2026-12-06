# Cena de teste — M5 (luz) e M6 (medição)

06/12/2026. Detalha a seção 3.7 e o marco M6 do `docs/cena-teste.md`. Os efeitos do M3 e do M4
ficaram bons mas tímidos; o Marco já mandou exemplos do que quer, e quase tudo depende da luz.

## 1. O que o Marco quer

Luz **dramática e espetacular**: **incandescência** (o que brilha de quente: faíscas, explosões,
reações violentas) e **luminescência** (brilho frio e vivo: plumas químicas, sideróforos e EPS no
futuro). O solo é escuro, e a cena se revela pelo que brilha. A referência de sensação é o Noita:
luz suave e colorida sobre um mundo de pixels grandes, que não atravessa parede.

Lembrete da regra do plano v2: o brilho é **convenção do jogo para atividade química**, não
bioluminescência inventada. Pode ser intenso; tem de ter causa.

## 2. Requisitos

### 2.1 Escuridão como base
- Ambiente muito baixo no subsolo. O que não recebe luz fica quase preto, com o fundo ainda mais
  escuro que a frente.
- Interruptor para um ambiente de depuração (ver tudo), só para teste.

### 2.2 Emissão como textura (o custo não cresce com o número de luzes)
- Toda emissão vai para **uma textura de emissão**: células emissivas, partículas emissivas
  (splat de cada faísca), plumas e reações. A luz é calculada **a partir dessa textura**, de modo
  que 10 ou 2 mil faíscas custem o mesmo. Isso é requisito: fogos de artifício são centenas de
  fontes ao mesmo tempo.
- A técnica é sua escolha, medida: **Radiance Cascades** ou **campo de distância (salto de
  inundação) com raymarch**. As duas trabalham sobre a textura de emissão e a de oclusão.

### 2.3 Oclusão e bordas
- A luz é **bloqueada pelos sólidos**. Uma faísca dentro de um poro ilumina aquele poro e não o
  vizinho através da parede.
- **Borda iluminada:** a luz penetra 1 a 2 pixels nas paredes que encara, para as bordas dos
  agregados acenderem. É boa parte do "visual Noita".
- Água deixa passar luz, absorvendo um pouco e puxando para o verde-azulado; gás e ar passam.

### 2.4 Luz suave sobre pixel duro
- O mundo continua em pixels grandes e nítidos; **a luz é suave**, com gradiente contínuo. Calcule
  a luz numa resolução que dê esse gradiente (a da tela, ou uma fração com interpolação) e
  aplique-a sobre as células. Nada de luz em degraus do tamanho da célula.

### 2.5 HDR, bloom e cor
- Render em alta faixa (alvo de ponto flutuante quando o aparelho permitir; com fallback se não
  permitir) e mapeamento de tons no final, para que as fontes fortes "estourem" de verdade.
- **Bloom em várias escalas** (halo curto intenso + halo largo suave), substituindo o bloom atual.
- **Incandescência:** partícula quente percorre uma rampa de cor ao esfriar: branco → amarelo →
  laranja → vermelho-escuro → apagada, com a intensidade caindo junto.
- **Luminescência:** brilho frio (verde, ciano, âmbar), estável ou pulsando devagar, sem rampa de
  esfriamento.

### 2.6 Luz de fora e volume
- A luz do céu entra pela superfície e pelas aberturas (bioporo, câmaras abertas) e desce como
  **feixe**, visível na poeira e na água em suspensão (espalhamento simples).
- Sem abertura, sem luz do céu.

### 2.7 Efeitos que agora podem crescer
Com a luz pronta, reveja com o Marco a intensidade dos efeitos do M3 e M4: **clarão** da explosão
(pulso de luz que expande e some), tremor de tela, faíscas com rastro luminoso, plumas que
iluminam a água ao redor. Todas as intensidades em `params.js`, para ajustar junto com ele.

## 3. Critérios para o Marco aprovar (M5)

- A cena é **escura e dramática**, e se revela pelo que brilha.
- A faísca ilumina o poro onde está e **não atravessa a parede**; as bordas dos agregados acendem.
- Uma rajada de faíscas químicas (centenas) acende a cena **sem derrubar o fps**: o custo da luz
  não depende do número de fontes.
- A incandescência esfria do branco ao vermelho; a luminescência é fria e viva.
- O feixe de luz desce pelo bioporo.
- A luz é suave sobre pixels nítidos.
- O hash da simulação é o mesmo com a luz ligada e desligada.

Ao terminar o M5: push, capturas e vídeo curto (explosão, fogos de faísca, feixe no bioporo,
pluma na água), o que observar, e **parar**.

## 4. M6 — medição

- **Aparelhos:** notebook com a Intel Arc e com a RTX 4070 (o Marco escolhe a GPU pelo Windows),
  e o celular dele. Tablet se der.
- **Por aparelho:** ms da simulação, ms do envio para a GPU, ms de GPU por etapa (luz, bloom,
  composição) com o temporizador de GPU quando disponível, número de partículas, fps médio e P95.
- **Cenários:** cena parada; chuva forte; explosão de ar comprimido; rajada de 500 e de 2 mil
  faíscas.
- **Presets gráficos** (sem mudar a simulação): resolução da luz (inteira, metade, um quarto),
  bloom ligado ou desligado. Proponha o preset padrão do celular a partir dos números.
- Resultado em `docs/testes-e-benchmarks.md`, com tabela.

Ao terminar o M6: push e um resumo curto para o Marco com a tabela e a recomendação de preset.
