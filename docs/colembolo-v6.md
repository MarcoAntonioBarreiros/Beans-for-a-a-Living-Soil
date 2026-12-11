# Colêmbolo V6 — o personagem novo e a boca de túnel

Branch `colembolo-v6` (a partir da `main` de 08/12/2026). Decisões do Marco em 10/12/2026.
Fora do P1: mexe só no colêmbolo (`src/sim/colembolo.js`, `src/render/colembolo.js`), num parâmetro
(`COLEMBOLO.PONTE`), num teste e numa cena de bancada. **Merge na `main` só com autorização.**

## 1. O personagem

Aprovado no laboratório `docs/referencias/colembolo-v6b-laboratorio.html` (abre direto no navegador;
é o protótipo do GPT com o corpo redesenhado). No jogo:

- **Corpo:** poduromorfo rechonchudo, 26 × 13 células, a cabeça com cerca de 1/3 do comprimento; rosto
  (olho 2 × 3 com brilho, bochecha, boca).
- **Cerdas:** um par rosa-escuro no alto de cada um dos quatro gomos, encurtando da cabeça para a
  cauda; balançam com atraso e deitam para trás quando ele se aperta ou deita.
- **Patinhas** curtas, com a passada presa ao odômetro; **antenas** curtas, saindo da testa para a frente.
- **Fúrcula** curta: só aparece no salto (o bicho é um poduromorfo de aparência de *Neanura* com a
  fúrcula curta dos hipogastrurídeos, que saltam; licença do jogo).
- **Cor:** Axolote (rosa). A vegetação quase não tem esse tom (só a levedura, cerca de 1% das células
  do recife nas sementes 3 e 7; o cinza-azulado do Ardósia, 7 a 9%), e os sinais de estado desenhados
  no corpo (borda prateada do plastrão, tom da água) aparecem em cima dele. A conferir: ele dentro do
  nódulo ativo, que também é rosa.
- **Em passagem baixa** ele deita com a barriga no chão, como no repouso, e só então achata o que
  falta (o casco continua o disco de raio 4; o corpo é mais alto que ele). Nas sementes 3 e 7, só 7 a
  8% dos lugares onde ele fica de pé têm 13 células de altura livre ou menos.
- **Repouso (só desenho):** parado no chão por 6 s, deita e fecha os olhos, contente.

O casco, a física e as regras do J1/J2/E1 não mudaram. O desenho continua somente leitura.

### O que foi refeito no corpo novo

As medidas do E1 (B2) continuam no próprio corpo: o intestino (energia, com a cor do bolo), o fio de
luz e o brilho da testa (hidratado), o fosco, as rugas e o murchar (seca: o dorso desce 10, 20 e 30%),
as marcas e o piscar vermelho (integridade), a poeirinha das colônias grudadas (corpo, patas e
antenas), a borda prateada do plastrão debaixo d'água. O morto fica de barriga para cima, de olhos
fechados, com a cor apagada.

As imagens de `assets/sprites/colembolo/` (o *Folsomia* de 28 × 9) ficaram no repositório, sem uso
pelo desenho do jogo (o corpo novo é desenhado por código). A régua de escala (`render/sprites.js`)
ainda usa `escala/colembolo-reto.png`: **a trocar** quando o Marco quiser.

## 2. O corpo dobra na quina

Antes, o corpo girava rígido (no máximo 8° por junta) e, subindo a parede, começava a deitar sempre
que a parede sumia à frente da cabeça — numa boca de túnel ele deitava "como se fosse entrar", mesmo
sem entrar. Agora a metade da frente segue a direção do modo (chão, parede, teto) e a de trás segue o
rastro do caminho do casco: na quina a cabeça vira primeiro e o corpo vem atrás, dobrado. Vale para
parede → chão de cima, chão → parede, parede → teto e para a entrada numa boca.

## 3. A regra da boca de túnel (simulação)

Na parede áspera, diante de uma boca (a parede some e volta, no mesmo prumo):

1. **Só para cima (W) ou só para baixo (S), boca de até `COLEMBOLO.PONTE` = 14 células:** atravessa
   alinhado à parede, sem deitar nem soltar (os dois lábios seguram; o corpo tem umas 26 células).
   Parado no meio do vão, fica.
2. **Apertando para o lado da parede, se o casco cabe (9 células):** entra, a cabeça primeiro.
3. **Boca mais alta que o alcance:** vira chão — ele sobe nela, como no topo de uma parede.

Antes: com W, na boca de 9 ou mais ele entrava 3 células, deitava e travava (W não fazia mais nada);
descendo, caía. Sem estado novo: a regra olha a grade a cada tique (`Colembolo.vao`).

## 4. Como testar

- **Bancada:** `?cena=j2&exp=boca` — três paredes com bocas de 7, 12 e 20 células. O texto "O que
  observar" da cena diz o que fazer em cada uma.
- **Fase:** `?cena=fase&semente=3`. Olhar: ele andando na superfície e nos poros; subindo parede e
  passando por bocas; virando quinas; em corredor baixo (deita); no teto; no salto (fúrcula, cerdas);
  na água (borda prateada submerso); seco, ferido, comendo (boca e olho), morto.
- `npm test`: `tests/colembolo.test.js`, "Boca de túnel".

## 5. Em aberto

- A régua de escala com o desenho antigo (acima).
- Ele dentro do nódulo ativo (rosa sobre rosa).
- As propostas marcadas "(confirmar)" em `docs/decisoes.md`.
