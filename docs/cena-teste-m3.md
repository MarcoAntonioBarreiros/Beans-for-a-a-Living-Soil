# Cena de teste — M3: partículas livres e lançador

06/12/2026. Detalha a seção 3.5 e parte da seção 4 do `docs/cena-teste.md`, com o que se
aprendeu no M1 revisado (cena pintada, cor herdada) e no M2 (água com velocidade). O resto do
handoff continua valendo.

## 1. O que o Marco quer ver (nas palavras dele)

Como no Noita: o sangue espirra, cai e se espalha; o tiro explode como fogos de artifício, as
partículas batem na parede, têm física e depois caem. Hoje tudo é grão que desliza: falta coisa
**voando**.

## 2. Partículas livres

- **Uma célula vira partícula** quando recebe impulso acima de um limiar: explosão, impacto de
  gota, jato do bolsão sob pressão (M2), ferramenta. Ela sai da grade (a célula fica vazia) e
  passa a ter posição e velocidade em **ponto fixo inteiro**, determinísticas.
- **A partícula carrega tudo o que a célula tinha:** material, **cor herdada da pintura**, água e
  camada biológica. Ao voltar à grade, devolve tudo.
- **Voo:** gravidade, arrasto do ar e, dentro d'água, arrasto forte (afunda devagar). Gás com
  gravidade invertida.
- **Colisão com a grade** (varredura por passos, sem atravessar paredes finas):
  - **líquido:** gruda e escorre pela parede, ou se divide em gotas menores se vier rápido;
  - **grão:** quica uma ou duas vezes, perdendo energia, e escorrega;
  - **ao parar**, vira célula na primeira posição livre (busca ao redor). **A matéria é
    conservada**; a água entra no livro-caixa normalmente.
- **Ao cair na água**, a partícula vira célula d'água com a velocidade que trazia (usa a camada
  de velocidade do M2): o respingo empurra a superfície.
- **Rastro:** desenhada como 1 pixel na sua cor, com um rastro curto de 1 a 2 pixels na direção do
  movimento. Brilho só para as emissivas (M4 e M5).
- **Teto** de partículas configurável em `params.js` (comece com 20 mil), em arrays contíguos, sem
  criar objetos por partícula.
- **Microcolônias:** o sistema tem de aceitar partículas que levam só a camada biológica, sem
  material. Ainda sem uso, mas é a base da descarga da carga do colêmbolo.

## 3. Explosão física (ar comprimido)

- Impulso radial a partir do ponto, decaindo com a distância e **bloqueado por sólidos**
  (o que está atrás de uma pedra recebe menos).
- **Dureza por material**, em `params.js`: agregado e argila úmida se partem em grãos que voam;
  areia solta voa fácil; quartzo grande, pedra e raiz resistem (no máximo são empurrados se
  estiverem soltos).
- Fica uma **cratera**, e o material de fora do raio que perdeu apoio desaba pela regra que já
  existe.
- O agregado coeso atingido vira **grão solto** ao sair da grade (a coesão é perdida).

## 4. Gota de chuva

A ferramenta **chuva** passa a soltar **gotas como partículas** que caem rápido e, no impacto,
**respingam** em gotículas menores e jogam alguns grãos soltos da superfície. Sem mexer ainda no
selamento da superfície: isso é reação (M4).

## 5. Lançador (ferramenta de teste)

- Mira com o mouse ou o dedo: arrastar define direção e força; soltar dispara.
- O projétil voa em balística e estoura no impacto.
- **Cargas do M3:**
  - **cápsula de água:** estoura num leque de gotas que voam, batem, escorrem e empoçam;
  - **ar comprimido:** explosão física da seção 3.
- **Ácido** e **faísca química** entram no M4, junto com as reações.

## 6. Critérios para o Marco aprovar

- A cápsula de água vira um **leque de gotas** que voa em arco, bate na parede, **escorre** e
  forma poça. É o "sangue do Noita".
- O ar comprimido abre cratera e lança grãos **com as cores da pintura**, que quicam, escorregam e
  assentam. Pedra e raiz ficam.
- A chuva cai em gotas que respingam.
- Nada atravessa parede.
- **Conservação:** contagem de material e livro-caixa da água fecham depois de explosões e
  respingos.
- **Determinismo:** mesma semente e mesmas ações gravadas dão o mesmo hash.
- Painel com número de partículas e ms da simulação; medir com 5 mil e 20 mil partículas.
- Testes novos: conservação com partículas, determinismo com o lançador, partículas assentando
  dentro de um número máximo de tiques, nada atravessando parede de 1 célula.

Ao terminar: push na branch `cena-teste`, capturas e um vídeo curto (explosão, respingo, chuva),
o que observar, e **parar**.
