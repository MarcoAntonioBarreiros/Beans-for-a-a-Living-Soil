# Registro de decisões

Formato: data — decisão — motivo. **A mais recente prevalece.** Não reabrir sem evidência de
impedimento concreto. Entradas substituídas ficam marcadas, não apagadas.

## 2026-12-05 — Planejamento inicial

- **Jogo novo, independente** dos outros jogos do Miguelito; pode ter parte acima do solo; o foco é
  feijão e rizosfera.
- **Nível de qualidade**: o do protótipo de sand sim de Astropulse (X, dez/2026) ou melhor. Noita
  como referência de experiência, não de escala.
- **Raiz como agente autônomo**; o Miguelito prepara as condições à frente. Motivo: mais simulação,
  mais verdadeiro, dá sentido a cada ação.
- **E1 é sandbox sem personagem**; o Miguelito entra no E2. Motivo: a incógnita é se o solo é
  divertido.
- **Espinha do mundo = perfil por profundidade**; biomas como bolsões.
- **Pressão para descer = frente de secagem.**
- **Campos ambientais**: só umidade no início; oxigênio depois.
- **Render WebGL desde o primeiro dia; simulação na CPU.** Rejeitados: começar em Canvas 2D e
  migrar; Unity e Godot (web fraco em celular; a escola exige web).
- **Um jogo só com presets**, sem versões separadas. *(Conteúdo dos presets substituído na revisão:
  só custo gráfico.)*
- **Paisagem sempre, inclusive no celular.** Motivo: em retrato a largura é escassa.
- **Entrega**: GitHub Pages; depois PWA e Google Play com o mesmo projeto.
- **Arte**: pixel art gerada nova, ancorada nas referências originais do personagem; Retro
  Diffusion como ferramenta candidata; não gerar todos os assets antes.
- **Elenco de organismos próprio; Fusarium entra.** Motivo: mais diversidade real.
- **HUD mínima**; a informação fica no mundo.
- **Modos**: aventura, sandbox, desafios por semente.
- **Sem bundler nem TypeScript.**
- *(Substituídas na revisão: colônia como material; fallback para WebGL 1; escala definida em
  pixels CSS; tamanho de grade dentro do preset; "gesso neutraliza Al"; "hifa alcança o fosfato
  fixado"; "Bradyrhizobium é de soja" como regra absoluta.)*

## 2026-12-05 — Revisão de arquitetura

Auditoria proposta pelo GPT, revisão do Claude (Fable 5.2), ressalvas finais do GPT; aprovada pelo
Marco. Detalhes em `arquitetura.md`.

**Modelo de dados**
- Camadas independentes por célula: física, ambiental, biológica. Organismo não é material.
- Camada biológica do E1: dois bytes (organismo dominante e intensidade), com acesso encapsulado.
  **Não é limitação permanente**: coexistência de organismos na mesma célula fica prevista, sem
  camadas novas agora.
- Raiz como **grafo**: no E1a, conectividade estrutural e identidade de segmentos. Transporte
  vascular e processos agregados ficam para depois.

**Mundo**
- **Armazenamento ≠ contabilidade de atividade.** Arrays contíguos (janela quente de páginas);
  chunks 32 × 32 são só mapa de atividade. Motivo: elimina transferência entre chunks e costuras.
- Memória: páginas visitadas ficam num armazém frio em memória (nada se perde); páginas nunca
  simuladas são regeneradas pela semente; interface de congelar/descongelar pronta para
  compactação futura. Sem persistência em disco agora.
- **Região ativa de tamanho fixo (640 × 384), igual em todo aparelho**, posicionada pelo estado da
  simulação (foco = ápice ativo mais profundo; depois, o Miguelito), nunca pela câmera.
- Atividade fora da região: no E1 congela. Caminho futuro: processos da planta sobre o grafo
  radicular e um perfil agregado por profundidade, não simulação célula a célula de chunks
  distantes.

**Simulação**
- **Água com unidade única e conservação**: equivalência explícita entre água livre e umidade;
  quando a capacidade é menor que a água disponível, o resto continua como água livre; material
  úmido leva a água ao se mover; transformação preserva a água (sem truncar); entradas e saídas
  intencionais num livro-caixa.
- **Determinismo**: passo fixo, aritmética inteira, aleatoriedade por hash, ações do jogador
  registradas por tique, simulação sem DOM (testável em Node).
- Argila encharcada é estado do mesmo material, não um material à parte.
- Sem migração para shader, WASM ou WebGPU sem benchmark que demonstre a necessidade.

**Render e apresentação**
- **Só WebGL 2**; sem segundo renderizador. Diagnóstico legível quando indisponível. Rever se os
  equipamentos das escolas exigirem.
- **Escala em pixels físicos**, fator inteiro, `NEAREST`, considerando `devicePixelRatio` e o
  tamanho real do canvas.
- **Presets gráficos separados dos parâmetros de simulação**: preset não muda regra, região ativa,
  frequência nem dificuldade.
- Painel identifica a GPU em uso quando o navegador informa; não presumir a dedicada.

**Ciência**
- Gesso: reduz a toxidez do Al em profundidade (Ca e sulfato no subsolo); não corrige pH. Calagem
  age na camada aplicada.
- Micorriza amplia a exploração e absorve P em solução; a liberação de P fixado cabe a
  solubilizadores (cadeia de dois passos).
- Rizóbio do jogo: *Rhizobium* (inoculantes do feijoeiro), sem regra taxonômica absoluta.
- EPS não produz água. Crescimento microbiano limitado por substrato e ambiente.

**Etapas e processo**
- **E1 dividido em E1a (núcleo) e E1b (robustez).** O E1a já inclui direção visual inicial
  (paleta, grão, profundidade, iluminação, emissivos, bloom simples) e os testes da simulação. A
  porta do E1a avalia a simulação **e** o potencial visual.
- Trilha artística A1 em paralelo ao E1; contrato de assets definido antes do E2.
- **Documentação com fonte única por assunto**: `briefing.md` (produto), `arquitetura.md`
  (técnica), `e1-prototipo.md` (escopo), `testes-e-benchmarks.md` (verificação), `AGENTS.md`
  (regras para agentes; `CLAUDE.md` aponta para ele), `handoff-codex.md` (ordem de implementação).
- O E1a será implementado por um agente de código a partir de `handoff-codex.md`.
- Fluxo: branch por etapa; merge na `main` só com autorização do Marco.

## 2026-12-05 — Medição dos efeitos do E1a

- Marco confirmou a sequência do handoff. Os efeitos entram no passo 10. No passo 11, com o
  painel disponível, cada efeito é medido na mesma cena antes e depois de ser ligado.

## 2026-12-05 — Ferramentas e contabilidade do núcleo

- As ferramentas de substituição preservam as paredes laterais e a pegada da raiz. O E1a
  permite cavar o compactado junto ao ápice. Dano ao grafo fica para as etapas posteriores.
- A conta de geração credita cada página uma única vez. Ao descartar uma página intacta,
  só seu total de água fica contabilizado até a regeneração.

## Em aberto


- Nome do jogo e do repositório (o atual tem um "a" repetido).
- Partida com fim (ciclo da cultura) ou descida infinita.
- Parte aérea na primeira versão: só visual ou com a ação da palhada.
- Elenco final de organismos (E4).
