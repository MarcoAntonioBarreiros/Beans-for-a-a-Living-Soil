# Gerador de fase — G4: o espaço vivo

06/12/2026. Detalha a seção 5 do `docs/gerador-fase.md`. Roda depois que o Marco aprovar o G3.

## 1. Minhocas vivas

Dois tipos ecológicos, com comportamentos opostos. O corpo é o da minhoca leviatã aprovada na
trilha A2: `C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\oficiais\lote18b-minhoca-alongada\`
(peças, `minhoca.json` com eixos e juntas). O teste de peristaltismo em
`C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\testes\minhoca-peristalse\` é a referência de
movimento. Copie para `assets/sprites/` só o que usar. A minhoca de 8 px antiga sai.

### 1.1 Endógica (*Pontoscolex corethrurus*, a do lote 18b)
- Cava na horizontal **comendo solo**: as células à frente da cabeça entram no "intestino" (com a
  água e a biologia delas, contabilizadas) e saem atrás como **coprólito**, que **preenche o
  túnel**. A passagem existe por um tempo e se fecha atrás dela. A matéria é conservada.
- Agenda: segue matéria orgânica e umidade; evita o seco; evita a luz (aberturas iluminadas);
  desvia de pedra e quartzo grande.
- Lenta e enorme: ao passar, empurra grãos soltos, derruba o que perde apoio e solta poeira
  (partículas do M3), com um tremor leve de tela.

### 1.2 Anécica
- Usa uma **galeria vertical permanente** do gerador (seção 2 do handoff): sobe e desce por ela,
  mantém a parede revestida de coprólito e às vezes a aprofunda.
- Na superfície, **puxa fragmentos de palha para dentro da galeria**. Em profundidade, essa palha
  vira matéria orgânica.
- É a estrada estável da fase. Por ela entra luz (já existe pelo M5).

### 1.3 O solo reage à minhoca (pedido do Marco: "ela tem que cavar o buraco")
- A cabeça **abre o caminho de verdade**: as células comidas somem da frente, e o túnel aparece
  na grade, com a parede marcada pelo corpo.
- Grãos soltos em volta **escorrem para dentro** do túnel; agregado sem apoio **desaba** em
  torrões (partículas do M3); solo úmido **se deforma** e gruda no corpo; água próxima **entra**
  pelo túnel aberto.
- Coprólito sai atrás em bolotas, com a cor da terra que foi comida.
- O corpo empurra o que está nos poros por onde passa (partículas, água, nematoides).

### 1.4 Quantidade
Uma endógica e uma anécica no slice, com parâmetros em `params.js`.

## 1b. Nematoides vivos

Corpo: o nematoide articulado aprovado na trilha A2,
`C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\oficiais\lote20-nematoide\` (J2,
macho e fêmea, `nematoide.json` com a corrente e os pontos do estilete e do bulbo). Copie para
`assets/sprites/` só o que usar.

- **Só se movem na água.** Nadam com ondulação sinusoidal na água livre e deslizam pelos
  **filmes d'água** nas paredes dos poros, sempre encostados em alguma superfície. Não flutuam no
  ar, não atravessam sólido e não cavam.
- **No seco, enrolam e param** (anidrobiose) até a água voltar.
- **A água que escorre os carrega** (usa a velocidade do fluido do M2): uma enxurrada pelo
  bioporo leva nematoides junto.
- **J2:** segue o gradiente de exsudato até a **ponta da raiz** e se fixa ali, atrás do ápice.
  Marque a célula da raiz como **ferida** (estado novo, sem efeito ainda; servirá ao Fusarium).
  A galha e a fêmea ficam para depois.
- **Machos:** vagam pelos filmes d'água, sem buscar a raiz.
- **Quantidade:** 10 a 30 no slice, com parâmetros em `params.js`.
- A minhoca que passa empurra os nematoides junto com a água e os grãos.

O **colêmbolo fica fora** desta etapa: como personagem, ele precisa do corpo com pernas
procedurais (etapa própria). Para escala, o sprite parado que já existe basta.

## 2. Raiz que morre e vira canal

- Ramos da raiz **morrem** ao longo da safra (laterais velhas e ramos acima da frente de secagem,
  quando ela existir; por enquanto por idade).
- Material `RAIZ` → **raiz morta** (mais escura, sem exsudato) → depois de um tempo de
  decomposição, **canal aberto**, com película de matéria orgânica na parede.
- A raiz morta é colonizada pelos crescimentos do G3 (micélio branco), antes de abrir.
- A raiz viva continua ocupando os poros por onde passa.

## 3. O espaço também fecha

- Argila que **incha com a chuva** e fecha poros estreitos; volta ao secar.
- Coprólito que entope (da endógica).
- Desabamento pelas regras que já existem.

## 4. Depuração

No painel: conectividade da fase ao longo do tempo (área aberta e se ainda existe caminho da
superfície ao fundo), para ver a fase respirar: abrir e fechar. Ainda sem regra de correção
automática durante a partida; só medir.

## 5. Critérios para o Marco aprovar

- A endógica atravessa a fase cavando e deixando coprólito atrás, e a passagem se fecha.
- A anécica sobe e desce pela galeria e puxa palha para dentro.
- Um ramo de raiz morre, escurece, recebe micélio e vira canal.
- A argila fecha poros com a chuva e reabre ao secar.
- Os nematoides nadam só onde há água, enrolam no seco, são levados pela enxurrada, e os J2
  chegam à ponta da raiz e se fixam.
- Conservação de matéria e de água; determinismo com a mesma semente.
- Testes novos: a endógica conserva matéria (comido = coprólito); a galeria anécica fica aberta;
  o canal de raiz se forma no tempo previsto; nenhum nematoide fica dentro de célula sólida nem no
  ar sem água.

Ao terminar: push, vídeo curto das coisas acima, o que observar, e **parar**.
