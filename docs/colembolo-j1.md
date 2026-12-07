# J1: o colêmbolo jogável

06/12/2026. Primeira etapa do jogo propriamente dito: o protagonista entra na fase. Base de design:
`C:\Users\marco\Downloads\Claude\deep-roots-arte\cargas-e-reacoes.md` (seções 2, 4 e 5.5).

**Escopo:** corpo, movimento, salto com mira, água, câmera, sobrevivência básica e os órgãos com
**duas cargas de teste** (água no colóforo, ar comprimido no plastrão). As cargas biológicas, os
outros gases e o fogo do jogador ficam para o J2.

---

## 1. Corpo

Arte aprovada (Folsomia candida, 1 px = 1 célula, ~28 × 9, virado para a direita; o motor espelha):

- `C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\oficiais\lote12b-colembolo-elos\`: corpo em
  corrente. **Use a textura reta `colembolo-reto.png` deformada pela corrente** (vértices em
  `colembolo-elos.json`), como recomenda o JSON. Máximo de 8° por junta. **Sem cerdas.**
- `C:\Users\marco\Downloads\Claude\deep-roots-arte\A2\oficiais\lote12-colembolo\`: fúrcula
  dobrada e estendida, colêmbolo morto, e o `colembolo.json` com antenas (4 artículos) e pernas
  (3 pares, 2 segmentos), que o **motor desenha como linhas de 1 px**.

Copie para `assets/sprites/` só o que usar.

Animação procedural:
- **Pernas:** passada em tripé alternado, sincronizada com o deslocamento (sem patinar).
- **Antenas:** sondam à frente quando ele anda; tocam a parede quando para.
- **Corpo:** a corrente acompanha o relevo do chão e a curva na parede.
- **Fúrcula:** dobrada sob o corpo (presa no retináculo); estende de uma vez no salto e volta a
  dobrar no ar.

## 2. Movimento e colisão

O colêmbolo é um agente (como a minhoca e os nematoides), não células. Nunca fica dentro de
célula sólida.

- **Anda** sobre sólidos e granulares. Pisadas deslocam 1 ou 2 grãos soltos (ele empurra
  partículas leves).
- **Sobe paredes** de superfície áspera: agregado, raiz, coprólito, recife, palha. **Escorrega** em
  água, mucilagem e argila molhada. Não anda de cabeça para baixo em teto.
- **Salto com a fúrcula:**
  - Segurar para mirar: aparece a **trajetória prevista** (parábola). Força proporcional ao tempo
    segurando, até um máximo (parâmetro; comece com ~8 comprimentos de corpo).
  - Soltar para saltar. O salto real é potente e meio caótico: **o corpo gira no ar**.
  - No pouso, o **colóforo gruda** em superfície adequada e evita o ricochete. Em superfície ruim
    (água, mucilagem), ele quica ou escorrega.
- **Colisão em alta velocidade:** varredura do caminho por tique, para não atravessar parede fina.

## 3. Água

- **Flutua** na superfície da água (cutícula hidrofóbica).
- **A corrente o carrega** (velocidade do fluido do M2): a enxurrada leva o colêmbolo.
- Empurrado para baixo da água, aparece o **plastrão** (borda prateada de ar em volta do corpo) e ele
  sobe. **Não se afoga.**
- No filme d'água das paredes, anda mais devagar.

## 4. Sobrevivência básica

Duas medidas, mostradas de forma discreta (os tubos pequenos aprovados no lote 15b, `A2\oficiais\lote15b-tubos\`, se servirem):
- **Hidratação:** cai no ar seco (colêmbolos são sensíveis à seca, de verdade); sobe ao beber pelo
  colóforo num filme ou poça. Zerada, ele começa a perder integridade.
- **Integridade:** cai com explosão forte, ácido (o do lançador já existe) e esmagamento pela
  minhoca. Fogo mata na hora.

Morto: sprite `colembolo-morto`, e ele **renasce no abrigo mais próximo** (a validação do gerador já
garante abrigos alcançáveis).

## 5. Órgãos (estrutura completa, duas cargas de teste)

Crie a estrutura que o J2 vai usar: cada órgão com **conteúdo** e **doses**, e um painel que mostra
os dois.

- **Colóforo:** coletar **água** ao encostar em água livre ou filme (ação "aspirar"). Disparo: **jato
  de água** mirado, usando o lançador de água do M3.
- **Plastrão:** enche de **ar** sozinho fora da água. Disparo: **ar comprimido mirado, com
  exatamente o visual do tiro de ar comprimido do M3** (explosão de partículas, clarão, tremor,
  arrebentar conforme a dureza do material). Pedido explícito do Marco: não pode virar um empurrão
  invisível.
- **Esvaziar** um órgão é uma ação.
- **Salto com descarga:** no ápice do salto, solta o conteúdo do colóforo em nuvem (com água, já
  dá para testar).

## 6. Controles

Teste os dois; o Marco joga mais no celular, então o toque tem prioridade.

- **Teclado e mouse:** A/D anda; W/S sobe e desce na parede; espaço segurado mira o salto (mira pelo
  mouse) e solta para saltar; clique esquerdo dispara o colóforo na direção do mouse; clique
  direito, o plastrão; E aspira; Q esvazia.
- **Toque (paisagem):** lado esquerdo, joystick virtual (andar e subir parede); lado direito,
  **arrastar e soltar como estilingue** para saltar. Botões de colóforo e plastrão: tocar seleciona,
  e o próximo arrasto no lado direito mira e dispara o órgão selecionado em vez de saltar. Botão de
  aspirar.

Se achar um esquema melhor para o toque, proponha antes de mudar.

## 7. Câmera e modo

- A câmera segue o colêmbolo com folga (zona morta) e **olha um pouco à frente** na direção da
  mira. Zoom padrão: a tela de 692 células. A região ativa acompanha a câmera, como já faz.
- **Modo jogo** (padrão) e **modo depuração** (tecla ou menu): as ferramentas de pintura, o
  lançador e o botão de chuva ficam só na depuração.
- Início: na superfície, perto de um bioporo.

## 8. Fora do J1
Cargas biológicas, metano, fosfina, CO₂, fogo do jogador (J2); clima e minhoca como evento (C1);
ácaro (ameaças). **Desempenho:** não otimizar agora; só meça o custo do colêmbolo por tique.

## 9. Testes (`npm test` antes de cada push)
- O colêmbolo nunca termina um tique dentro de célula sólida (inclusive em salto rápido contra
  parede fina).
- O jato de água conserva a matéria (água que sai do colóforo = água que entra na grade).
- Mesmo estado e mesmas entradas dão o mesmo salto (determinismo).
- Flutua: solto debaixo d'água, chega à superfície.

## 10. Critérios para o Marco aprovar
- Andar e subir parede parecem um bicho, não um sprite deslizando.
- O salto é forte, gira no ar e o pouso gruda.
- Mirar e saltar é gostoso no celular.
- A enxurrada carrega o colêmbolo e ele flutua.
- O jato de água abre caminho na terra solta; o ar comprimido tem o mesmo espetáculo do M3.
- Seca: a hidratação cai, e beber no filme d'água resolve.
- Vídeo curto do Code mostrando tudo isso, com a lista do que observar.
