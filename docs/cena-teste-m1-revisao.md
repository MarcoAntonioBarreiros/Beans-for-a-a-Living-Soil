# Cena de teste — revisão do M1: "pintura → mundo"

06/12/2026. Substitui a seção 3.2 do `docs/cena-teste.md` (terreno gerado por formas) e
complementa a 3.1 e a 3.3. O resto do handoff continua valendo.

## 1. O que o Marco viu no M1 e por que não serve

- **Formas geométricas** (retângulos, círculos, elipses) preenchidas com ruído: continua sendo
  textura, só que recortada. Não há forma reconhecível. Isso vem do plano, que pedia "blocos
  arredondados" gerados por código: a abordagem estava errada, não só a execução.
- **Pontinhos azuis espalhados por todo o solo:** leem como confete, não como umidade.
- **A água desenhada em xadrez azul** lê como areia azul. O comportamento da água é o M2, mas o
  desenho já tem de parecer líquido.

O que ele quer: o motor como um **gerador de pixel art**. As cores formam formas que se
reconhecem (agregado, grão, raiz, câmara), e cada pixel **herda a cor da pintura** e a leva
consigo quando se move.

## 2. A abordagem: cena pintada, como as "pixel scenes" do Noita

No Noita, uma cena é carregada de três imagens do mesmo tamanho: o mapa de materiais, as cores
dos pixels (se vazio, usa as cores dos materiais) e o fundo (veja a documentação do
`PixelSceneComponent` na wiki do Noita: `pixel_scene`, `pixel_scene_visual`,
`pixel_scene_background`). Fazemos o mesmo:

| Arquivo | Conteúdo |
|---|---|
| `assets/cenas/<nome>/cor.png` | A pintura em pixel art, em resolução nativa: **1 pixel = 1 célula** |
| `assets/cenas/<nome>/material.png` | O mapa de materiais: cores chapadas que codificam o material (legenda em `assets/cenas/legenda.json`) |
| `assets/cenas/<nome>/fundo.png` | A parede distante; não simula, aparece pelos poros |

**Ao carregar:** cada célula recebe o material de `material.png` e a cor de `cor.png`, na camada
de cor do M1. A cor viaja com a célula. Células criadas depois (água de chuva, material das
ferramentas) recebem uma cor sorteada da paleta daquele material, extraída da própria pintura.

**Repouso:** o que foi pintado como sólido fica parado até ser perturbado. Areia **solta** só cai
se estiver marcada como solta na legenda; o padrão é coeso. A regra de apoio do agregado continua.

**Umidade:** nada de pontos azuis. A umidade escurece o grão e dá um brilho leve. A água livre se
desenha como líquido: cor contínua por profundidade a partir da superfície, uma linha clara na
superfície e um pouco de transparência sobre o fundo. Sem xadrez, sem ruído por célula.

**O gerador procedural de formas sai da cena de teste.** Pode ficar no código, desligado.

## 3. A ferramenta "pintura para mundo"

Página local `ferramentas/pintura-para-mundo.html`, para o Marco usar no notebook:

1. carrega uma imagem qualquer (pintura, imagem de IA, pixel art do Retro Diffusion);
2. se ela for maior que a cena, reduz para a resolução nativa (por padrão a da região ativa) e
   quantiza para um número de cores escolhido (16 a 48);
3. mostra a paleta resultante; o Marco clica em cada cor e escolhe o material (poro/ar, água,
   quartzo, areia solta, argila, agregado, matéria orgânica, coprólito, raiz, pedra, compactado),
   com uma sugestão automática inicial por luminância e matiz (escuro = poro, azul = água etc.);
4. mostra lado a lado a cor e o mapa de materiais, para ele corrigir;
5. exporta `cor.png`, `material.png` e, se ele carregar outra imagem para isso, `fundo.png`.
   Sem fundo próprio, gera um a partir da própria pintura: escurecido, com menos contraste e
   levemente desfocado.

## 4. Primeira cena

Para testar hoje: use `docs/referencias/inspiracao/inspiracao-2-agregados.png` na ferramenta e
carregue o resultado como `?cena=teste&pintura=inspiracao2`. A cena definitiva virá de pixel art
gerada no Retro Diffusion pela trilha de arte, em paralelo.

## 5. Mais adiante (não fazer agora)

Para o jogo, o mundo será montado com **peças pintadas** (agregados, pedras, raízes velhas,
câmaras, bolsões), cada uma com `cor.png` e `material.png`, encaixadas pelo gerador, como os Wang
tiles e as pixel scenes do Noita. A ferramenta da seção 3 serve também para preparar essas peças.

## 6. Critérios para o Marco aprovar

- A cena aparece **idêntica à pintura**, pixel a pixel.
- Com **Cavar**, os grãos caem levando as suas cores, e as formas se desfazem de um jeito
  reconhecível.
- Nada se mexe sozinho em repouso.
- O fundo aparece pelos buracos.
- A água parada parece líquido, não areia azul.
- `npm test` passa.

Ao terminar: push na branch `cena-teste`, capturas antes e depois de cavar, e **parar**.
