# E1c — Integração biológica

Escopo e regras da etapa. A mecânica comum está em `arquitetura.md`; o E1a, em `e1-prototipo.md`;
testes e medições, em `testes-e-benchmarks.md`. Motivo e ordem: `decisoes.md` (05/12/2026).

A E1c antecipa parte da E4 para responder cedo a uma pergunta: tirar o organismo muda o
comportamento do solo, e não só a aparência? Continua sendo sandbox, sem o Miguelito; as
ferramentas fazem o papel dele.

## Ordem

1. **EPS e coesão com apoio**, com a cena comparativa. Feito.
2. **Teste de densidade**: unidades bacterianas desenhadas no motor a partir do estado da
   simulação, para medir sobreposição e legibilidade. Feito; regras abaixo.
3. **Unidades de população com sprite** (Bacillus): cada sprite é uma microcolônia contada pela
   simulação; divide, esporula, produz EPS e morre conforme substrato e umidade.
4. **Minhoca**: agente móvel com corpo em peças, que abre galeria e deixa coprólito.
5. **Fungo**: rede de hifas no modelo de grafo da raiz, com sprite só em pontas e esporos.

## Regras do passo 1

### Colônia e substrato

- Teto da colônia na célula: alto junto a raiz jovem; médio na matéria orgânica; baixo no solo a
  até `BIO_REACH` células de matéria orgânica; zero no resto. Sem raiz jovem nem matéria orgânica
  por perto, o inóculo não pega.
- Crescimento, declínio no seco e espalhamento para os 4 vizinhos continuam como no E1a.

### EPS

- Camada própria (`bioEps`), separada da biomassa. Move-se com o grão, como as outras camadas.
- A colônia ativa e úmida produz EPS na própria célula (`EPS_GAIN` por ciclo) e, com metade da
  taxa e até `EPS_REACH`, na areia úmida dos 4 vizinhos.
- Sem colônia, o EPS persiste enquanto a célula está úmida e some no seco (`EPS_LOSS` por ciclo).
- As ferramentas de substituição apagam o EPS da célula.

### Agregado

- `AREIA` com EPS a partir de `EPS_BIND` é `AGREGADO`; abaixo de `EPS_RELEASE`, volta a `AREIA`.
  O agregado gerado com o terreno (parede de bioporo) não tem EPS e não se desfaz.
- **Apoio**: o agregado guarda a sua falta de apoio. Vale 0 quando há sólido embaixo; herda a do
  agregado de baixo; de um vizinho lateral recebe a dele mais 1 (agregado) ou 1 (qualquer outro
  sólido em repouso). Poro, água e lama não seguram. Ao chegar a `SUPPORT_SPAN` ele se solta e
  cai como torrão até pousar; enquanto cai, não cola nas paredes.
- Consequência: um teto de agregado aguenta um vão de cerca de 2 × (`SUPPORT_SPAN` − 1) células e
  se acomoda em arco quando o vão é maior. Torrão afunda devagar em água, como a areia.

## Sprites e unidades (passo 2)

- **Passada de sprites**: depois da passada de células e antes do bloom, na resolução das
  células. Um pixel do sprite é uma célula; posição sempre inteira; sem transparência parcial.
  O sprite recebe metade do escurecimento por profundidade do solo e nenhum por umidade
  (contrato de assets da trilha A1). Os arquivos ficam em `assets/sprites/`.
- **Unidade bacteriana**: uma por ladrilho de `UNIT_W` × `UNIT_H` células ancorado no mundo,
  quando a colônia ocupa pelo menos 1/`UNIT_SHARE` dele. O estado sai da simulação: seca =
  esporo; biomassa abaixo do teto = dividindo; acima = morrendo; estável = ativa, ou com EPS
  quando o ladrilho tem areia colada. Por enquanto a unidade é derivada da camada por célula, só
  no retrato; a simulação ainda não conta unidades (isso é o passo 3).
- **Densidade medida** (`?unidade=LxA` troca o ladrilho): com 12 × 6 as bolhas de EPS cobrem o
  solo inteiro; com 18 × 10 leem-se as unidades e o túnel; com 24 × 14 fica mais limpo e mais
  ralo. Padrão: 18 × 10, até o Marco escolher.
- **Orientação e movimento**: a unidade viva nada num vaivém curto ao longo do próprio eixo e
  muda de orientação (deitada, em pé ou nas diagonais) a cada `UNIT_TUMBLE` tiques; esporo e
  célula morrendo ficam parados. O giro é em passos de 45°, sem suavização.
- **Três formas de mostrar a colônia** (`?bacterias=`): `sprite`, o quadro aprovado de 12 × 12;
  `micro`, um grupo de bastonetes de 5 × 2 recortados do mesmo sprite, tantos quanto a biomassa
  da unidade, com a película de EPS em pontos claros; `pontos`, os pontos esverdeados de antes.
  O padrão é `sprite` até o Marco escolher. Só o `micro` cabe na escala da raiz: o corpo de
  9 células do sprite é mais grosso que qualquer raiz do motor.
- Com os sprites carregados, os pontos provisórios da colônia não são desenhados.
- **Prova de arte** (`?cena=arte`): os sprites aprovados sobre o solo real, sem simulação e sem
  raiz, para julgar escala, paleta, luz e movimento. Em cima, os estados parados; no meio, o ciclo
  de vida do Bacillus, a microcolônia e uma hifa crescendo, em laço de 14 s; embaixo, o Miguelito
  e a minhoca montada das peças, que ondula coluna a coluna.

## Cena comparativa (`?cena=eps`)

Dois blocos iguais de areia úmida com matéria orgânica salpicada, um de cada lado da raiz. O da
esquerda é inoculado no primeiro tique. Os dois recebem o mesmo túnel (`SCENE_DIG_TICK`) e a mesma
água (`SCENE_WATER_TICK`). A câmera fica parada sobre os blocos; "Seguir raiz" volta ao foco.

## Fora da E1c

Miguelito controlável, economia de carbono, frente de secagem, nutrientes, patógenos e o elenco
completo continuam nas etapas do briefing.
