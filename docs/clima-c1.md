# C1: o clima (a água como motor)

07/12/2026. Decisão do Marco: o C1 vem **antes do E2**, porque a água move quase tudo o que já existe
(bactérias, cargas, nematoides, protozoários, bolsões, nitrato, desagregação, Fusarium) e hoje ela só
aparece pelo botão de chuva da depuração. Base: `cargas-e-reacoes.md` (seção 7) e `ecossistema.md`
(seção 6, pendências).

Formato de sempre: bancada no celular (`?cena=c1&exp=<id>`), e **tudo também na fase**, com o painel
do mapa levando a cada coisa nova. Paradas para o Marco testar.

Licença: **causa e direção verdadeiras; tempo, escala, intensidade e brilho do jogo.**

---

## 0. Primeiro: por que a fase fica lenta com chuva longa

O Marco ligou a chuva da depuração por muito tempo e a fase ficou lenta. Achado no código: **na fase
a água não sai** (os ralos do fundo só existem na bancada, `alca.js`, `drenar`), e a evaporação só
age na faixa de cima, devagar. A água se acumula sem limite, e com ela acordam os sistemas que
dependem dela.

Antes de mexer: **meça o custo por sistema** (fluido, partículas, biologia, alça, nematoides,
anoxia, reações, luz) numa chuva longa na fase, e diga ao Marco o que pesa. Não é para otimizar o
motor (o desempenho geral fica para depois), e sim para **a água ter saída e a quantidade dela na
fase parar de crescer**. Teste: sob temporal contínuo, a água total e o custo por tique se
estabilizam.

---

## Parte A: a água entra e sai

### A1. Chuva com intensidade e duração
| Chuva | O que faz |
|---|---|
| **Garoa** | Gotas finas e raras. Molha a crosta e a palha, e evapora. Faz o recife crescer |
| **Moderada** | Infiltra pelos macroporos e bioporos (o fluxo preferencial pela galeria da anécica) |
| **Forte** | Respinga, sela a superfície descoberta, desagrega o agregado sem EPS, espalha esporos de Fusarium (o que já existe) |
| **Temporal** | Enxurrada na superfície, o solo satura de cima para baixo, os bolsões anóxicos se formam |

Cada chuva tem duração (minutos de jogo). Use as gotas do M3 e a intensidade que já existe
(`w.rain`).

### A2. A água sai
- **Drenagem pelo fundo da fase:** a água que chega às últimas linhas sai, levando o que está
  dissolvido (o nitrato conta como **lixiviado**, como na bancada).
- **Evaporação na superfície:** mais forte de dia e no veranico, quase nada à noite e sob palha.
- **A raiz bebe:** a raiz viva tira água das células em volta da zona jovem (pelos). Conte a **água
  absorvida** (o frasco de água da planta vai usar). Com a raiz que existe hoje (`raizviva.js`); a
  planta nova troca só o desenho depois.
- **Umidade inicial** da fase conforme o ponto da safra.

### A3. Dia e noite
- A luz que entra pela superfície e pelas aberturas muda com a hora (o M5 já tem a luz de cima).
- A evaporação segue o dia.

### Bancada da Parte A
1. **Quatro chuvas** lado a lado no mesmo solo: garoa, moderada, forte, temporal.
2. **Direto × convencional** sob chuva forte (agora com drenagem e evaporação).
3. **Drenagem:** a água entrando por cima e saindo pelo fundo; o nitrato saindo junto.
4. **A raiz bebe:** solo úmido em volta de uma raiz viva secando a partir dela.
5. **Chuva longa:** temporal por muito tempo; a água total e o custo por tique se estabilizam.

---

## Parte B: o tempo da safra, a minhoca e o recife

### B1. Roteiro de safra
- A safra (V0 a R9) segue um **roteiro** de chuvas e **veranicos** (dias seguidos sem chuva, comuns no
  verão do oeste do PR), sorteado pela semente da fase dentro de regras (quantas chuvas, quantos
  veranicos, intensidades).
- **Ritmo:** proponha quanto dura um dia de jogo (sugestão para testar: 1 minuto) e deixe em
  parâmetro. Para testar, um roteiro curto de alguns dias.
- **O jogador não controla a chuva.** O botão de chuva fica só na depuração.
- **Previsão na tela:** uma faixa discreta com os próximos dias (sol, garoa, chuva, temporal), para o
  jogador se preparar, como o ciclo de chuva do Rain World. A interface final vem depois.

### B2. A minhoca como evento
A minhoca tem ~2300 células: para o colêmbolo, é um fenômeno geológico.
- **Endógica:** deixa de estar sempre na fase. Aparece como **evento** quando o solo está úmido
  (depois de chuva), com **aviso** (tremor da tela, grãos pulando, poeira caindo do lado de onde ela
  vem), **atravessa** e vai embora. No veranico, não aparece.
- **Anécica:** continua morando na galeria permanente. Sobe à superfície **à noite depois da chuva**
  para puxar palha (é quando elas forrageiam de verdade); no **temporal**, sobe e fica perto da
  boca; na **seca**, desce ao fundo da galeria e **enrola** (estivação).
- **Come microrganismos e solta nos coprólitos** (pendência do J2): as células de colônia e a
  biomassa do solo que ela engole saem vivas nos coprólitos, e a colônia volta a crescer ali. Uma
  carga deixada no caminho dela se espalha pela fase (minhocas espalham rizóbio e solubilizadoras de
  verdade).
- Ela só pesa no processamento enquanto passa.

### B3. O recife responde à água
- **Chuva:** as colônias crescem e incham; o **mixomiceto rasteja** mais; o **Pilobolus dispara os
  esporângios em direção à luz** (real).
- **Seca:** as colônias encolhem, perdem a cor e viram pó (esporos e detrito); o **líquen** e o
  **musgo** param e escurecem, e voltam com a água.
- Os pastadores e nematoides já respondem (encistam e enrolam no seco).

### Bancada da Parte B
1. **Roteiro curto:** alguns dias com chuva e veranico, com a previsão na tela.
2. **Minhoca evento:** o aviso, a passagem e o túnel novo com coprólitos que voltam a crescer.
3. **Anécica:** noite depois da chuva puxando palha; seca, enrolada no fundo.
4. **Recife:** a mesma parede na chuva e no veranico (Pilobolus disparando, colônias encolhendo).

---

## Fora do C1
- **Queimada** (evento do agricultor antes do plantio): fica para depois.
- **Irrigação:** depois, como evento.
- Orientação e comportamento do colêmbolo: sessão de sexta.

## Testes (`npm test` antes de cada push)
- A água fecha: entrada da chuva = acumulada + drenada + evaporada + absorvida pela raiz + o resto do
  livro-caixa.
- Sob temporal contínuo, a água total e o custo por tique param de crescer.
- O nitrato sai pelo fundo; o amônio fica.
- A minhoca evento não aparece no seco e aparece depois da chuva; nunca deixa nada dentro de sólido.
- Determinismo: a mesma semente dá o mesmo roteiro e a mesma fase.

## Critérios para o Marco aprovar
- A fase deixa de ser parada: chove, seca, a vida acorda e dorme com a água.
- Chuva longa não deixa o jogo lento.
- As quatro chuvas são diferentes de ver e de efeito.
- A minhoca é um acontecimento: dá para sentir que ela vem.
- Dá para planejar pela previsão.
