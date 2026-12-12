export const P = Object.freeze({
  PATCH_ORGANIC: 89, PATCH_SAND: 144, POCKET_WATER: 202, PATCH_ROCK: 65,
  LENS_SAND: 148, POCKET_WET: 156, POCKET_RAMP: 4, POCKET_RIM: 9, TOPSOIL: 18, TOPSOIL_GAIN: 6,
  PORE_WIDTH: 2, PORE_BEND: 12, PORE_LATTICE: 29, PORE_LINING: 2, PORE_MIN: 60, PORE_VAR: 70,
  BENCH_PULSE_RADIUS: 6, BENCH_PULSE_OFFSET: 8, BENCH_REST_TICKS: 120,
  BENCH_FLOOD_HEIGHT: 6, BENCH_PILE_HALF: 30,
  SCENE_GAP: 14, SCENE_W: 58, SCENE_TOP: 4, SCENE_H: 40, SCENE_SAND: 40, SCENE_ORGANIC: 150,
  SCENE_DIG_TICK: 300, SCENE_DIG_DEPTH: 30, SCENE_WATER_TICK: 420,
  UNIT_W: 18, UNIT_H: 10, UNIT_SHARE: 4, UNIT_TUMBLE: 40, GLYPH_SHARE: 2400, GLYPH_TURN: 60,
  BIO_PERIOD: 4, BIO_SEED: 24, BIO_YOUNG: 720, BIO_LOW: 130, BIO_MEDIUM: 155, BIO_HIGH: 240, BIO_REACH: 2,
  BIO_DRY: 20, BIO_GROW: 8, BIO_LOSS: 6, BIO_SPREAD: 100, BIO_AGG: 112,
  EPS_GAIN: 16, EPS_REACH: 128, EPS_BIND: 96, EPS_RELEASE: 48, EPS_LOSS: 4, SUPPORT_SPAN: 6, BIO_DORMANT: 8,
  SWARM_MAX: 4096, SWARM_PERIOD: 3, SWARM_WET: 64, SWARM_ENERGY: 90, SWARM_TUMBLE: 6, SWARM_SMELL: 6,
  SWARM_BIOMASS: 24, SWARM_SETTLE: 8, SWARM_GRACE: 8, SWARM_EMIT: 200, SWARM_EMIT_RATE: 120,
  WORM_MAX: 4, WORM_SPACE: 40, WORM_PERIOD: 10, WORM_RADIUS: 4, WORM_LINING: 2, WORM_LENGTH: 76, WORM_PROBE: 8,
  WORM_FOOD: 30, WORM_STRAIGHT: 80, WORM_NOISE: 90, WORM_ARC: 7, WORM_DEPTH: 18,
  FUNGUS_MAX: 6000, FUNGUS_TIPS: 40, FUNGUS_PERIOD: 5, FUNGUS_CYCLE: 8, FUNGUS_RANGE: 70, FUNGUS_BRANCH: 12,
  FUNGUS_STRAIGHT: 60, FUNGUS_NOISE: 100, FUNGUS_SMELL: 3, FUNGUS_GLUE: 160, FUNGUS_FLOW: 4,
  FUNGUS_SPORES: 32, FUNGUS_SPACE: 12, FUNGUS_CROWD: 3,
  ROOT_DRY: 32, ROOT_RETRY: 9, ROOT_FAST: 2, ROOT_DELAY: 10, CLAY_DELAY: 3, ROOT_ORDER_DELAY: 5,
  ROOT_NOISE: 1150, BRANCH_SCALE: 2048, BRANCH_BASE: 10, BRANCH_ORGANIC: 65,
  BRANCH_GAP: 6, BRANCH_MAX_ORDER: 2, BRANCH_ORDER_SHIFT: 2, BRANCH_ALTERNATE: 1,
  DIR_DOWN: 6, DIR_DIAGONAL: 4, DIR_SIDE: 3, DIR_BACK: 1, LATERAL_WEIGHT: 3,
  LATERAL_MIN: 32, LATERAL_VAR: 48, LATERAL_ORDER_SHIFT: 1,
  ROOT_THICK_STEP: 90, ROOT_GIRTH_AXIS: 3, ROOT_GIRTH_LATERAL: 1,
  ROOT_REROUTE: 60, ROOT_REROUTE_SPAN: 64, ROOT_LEADERS: 3, ROOT_CROSS: 8, ROOT_MEANDER: 24,
  BRUSH_RADIUS: 3, BRUSH_MAX: 12,
  EVAP_DEPTH: 12, EVAP_PERIOD: 45, DIFFUSION_DIVISOR: 12, DOWN_BIAS: 2,
  WET_SAND: 27, MUD_WATER: 126, WET_SLIDE_PERIOD: 4, MUD_PERIOD: 7, ORGANIC_PERIOD: 3, SINK_PERIOD: 6,
  SLEEP_TICKS: 12, COLD_PAGES_MAX: 48,
  PATCH_W: 41, PATCH_H: 23, DETAIL_W: 17, DETAIL_H: 11, POCKET_W: 89, POCKET_H: 55, PORE_PERIOD: 83,
  BAND_DEPTH: 180, BAND_H: 7, BAND_STEP: 5, GAP_PERIOD: 79, GAP_W: 8, GAP_JITTER: 12, GAP_VAR: 6,
  HORIZON_WAVE: 14, HORIZON_STEP: 97,
  TOP_MOISTURE: 155, MIN_MOISTURE: 44, MOISTURE_DEPTH: 3, POCKET_BOOST: 64,
  WORLD_W: 1024, PAGE_H: 256, HOT_PAGES: 4, CHUNK: 32,
  ACTIVE_W: 640, ACTIVE_H: 384, SURFACE: 16, HORIZON_A: 150,
  // Câmera das cenas pintadas: maior zoom (pixels da tela por célula).
  ZOOM_MAX: 16,
  // Tela da fase (decidida pelo Marco em 06/12/2026): a janela com cerca de CAMERA_LARGURA células
  // de largura, em todo aparelho, pela escala inteira de pixel mais próxima disso. O zoom vale dentro
  // da faixa CAMERA_MIN a CAMERA_MAX células de largura (fora dela, só a distância padrão; faixa
  // aberta para 340–1440 pelo Marco no G4).
  // TELA_ALTURA: altura de referência da tela (CAMERA_LARGURA na proporção 16:10 do notebook), usada
  // só para medir a fase em telas.
  CAMERA_LARGURA: 692, CAMERA_MIN: 340, CAMERA_MAX: 1440, TELA_ALTURA: 432,
  // Região ativa da fase: a janela mais REGIAO_MARGEM células de cada lado (arredondada aos pedaços
  // de 32), para o que está logo fora da tela também ser simulado. Custo medido em decisoes.md.
  REGIAO_MARGEM: 64,
  TICK_HZ: 30, MAX_SUBSTEPS: 3, W_AGUA: 240, MAX_APICES: 64,
  // Cena pintada (?cena=teste&pintura=nome): alcance da regra de apoio depois de perturbada,
  // raio da perturbação ao cavar e umidade inicial (fração de CAP, ×256).
  PINTURA_SPAN: 8, PINTURA_PERTURBA: 3, PINTURA_UMIDO: 192,
  // Fluidos (M2, cena pintada). Velocidades em 1/8 de célula por subpasso; FLUID_G é a aceleração
  // por subpasso. Dispersão: células de deslize lateral por subpasso. Período: o fluido viscoso só
  // anda a cada N subpassos. Pressão: até PRESSURE_RATE transferências por corpo d'água e por tique,
  // quando a saída está pelo menos PRESSURE_HEAD linhas abaixo da superfície mais alta do corpo;
  // furo de até JET_HOLE células vira jato, com JET_KEEP/8 da velocidade de queda livre da coluna.
  FLUID_SUBSTEPS: 2, FLUID_G: 2, FLUID_SPLASH: 5, FLUID_SPLASH_MIN: 12, FLUID_FRICTION: 2,
  WATER_VMAX: 72, WATER_DISP: 4, WATER_SINK: 4,
  MUC_VMAX: 8, MUC_DISP: 1, MUC_PERIOD: 3,
  MUD_VMAX: 8, MUD_DISP: 3, MUD_FLUID_PERIOD: 4,
  GAS_VMAX: 8, GAS_DISP: 2, GAS_PERIOD: 2, GAS_ESCAPE: 4, GAS_DISPLACE: 6,
  PRESSURE_RATE: 24, PRESSURE_HEAD: 1, JET_HOLE: 8, JET_KEEP: 7,
  RAIN_MAX: 12,
  // Coesão da água em queda: peso COHESION_SELF da própria velocidade na média com as vizinhas
  // (maior = cada gota mais solta); a gota sem vizinha ao lado puxa para a água a até
  // COHESION_REACH células, com chance 1/COHESION_PULL por subpasso; a coluna fina ondula com chance
  // 1/COHESION_WOBBLE.
  COHESION_SELF: 3, COHESION_REACH: 3, COHESION_PULL: 2, COHESION_WOBBLE: 12,
  // Lama (argila encharcada): corpo contínuo e viscoso. Fora da queda livre só escorre com chance
  // 1/MUD_CREEP; sobre um vão estreito fica em arco e cede com chance 1/MUD_SAG. O gás empurra a
  // lama até MUD_PUSH células (para cima, ou para o lado com chance 1/MUD_BRANCH: ramifica) e deixa
  // um canal; sem como empurrar, atravessa célula a célula com chance 1/GAS_MUD_SEEP.
  MUD_CREEP: 10, MUD_SAG: 400, MUD_PUSH: 32, MUD_BRANCH: 5, GAS_MUD_SEEP: 24,
  // Ar do espaço vazio (air.js), em ponto fixo Q12. Célula de ar de AIR_CELL × AIR_CELL; uma célula
  // de gás vira AIR_PUFF de densidade (4096 = cheia); empuxo e agitação por tique com gás cheio;
  // confinamento de vorticidade (/256); amortecimento 1/2^AIR_DAMP por tique; AIR_ITER passos de
  // Jacobi; difusão (/256). O gás no ar não se dissolve: só sai pelo topo da cena.
  AIR_CELL: 4, AIR_PUFF: 1024, AIR_BUOY: 200, AIR_STIR: 120, AIR_VORT: 160, AIR_DAMP: 7, AIR_ITER: 20,
  AIR_DIFFUSE: 10, GAS_RELEASE: 2,
  // Acima de AIR_SATURA de densidade (4096 = cheia) o ar não recebe mais gás: a célula de gás fica
  // na grade, acumula e, sem saída, faz pressão.
  AIR_SATURA: 4096,
  // Partículas livres (M3, particles.js). Posição e velocidade em ponto fixo: 256 = uma célula, por
  // tique. Gravidade e empuxo do gás por tique; arrasto do ar (/256 por tique). Restituição dos grãos
  // e das gotas que ricocheteiam (/256) e atrito no quique (/256). O grão pousa abaixo de
  // PART_LAND_V ou depois de PART_BOUNCES quiques, se tiver apoio; PART_AGE_MAX tiques é o limite de
  // voo. A gota que bate de lado escorre pela parede a PART_CREEP por tique. Acima de PART_SPLASH_V a
  // gota ricocheteia (spray) e levanta a água em que bate; acima de PART_KICK_V a partícula arranca o
  // grão solto em que bate (chance 1/PART_KICK).
  PART_MAX: 20000, PART_G: 128, PART_GAS_LIFT: 40, PART_DRAG: 4, PART_GAS_DRAG: 24, PART_VMAX: 6144,
  PART_REST: 110, PART_FRICTION: 190, PART_LAND_V: 160, PART_BOUNCES: 2, PART_AGE_MAX: 300,
  PART_CREEP: 70, PART_SPLASH_V: 1300, PART_REST_LIQ: 70, PART_KICK_V: 1200, PART_KICK: 3,
  // Partícula que bate num líquido (particles.js, plunge): acima de LIQ_EMPURRA_V (grão, pedaço) ou
  // LIQ_EMPURRA_LEVE (faísca, poeira) empurra a célula em respingo a LIQ_RESPINGO/256 da velocidade e
  // entra no lugar com LIQ_ARRASTO/256 da velocidade.
  // A cratera (crater) tem raio força / LIQ_CRATERA_V (até LIQ_CRATERA_MAX); o anel de LIQ_ONDA células
  // em volta recebe velocidade na grade (onda), LIQ_ONDA_V. A cápsula do lançador bate com
  // LIQ_CAPSULA × a velocidade.
  // Na explosão, o líquido arrancado sai com LIQ_EXPLO_X/256 da velocidade de lado e para cima com
  // mais LIQ_EXPLO_Y/256 dela e LIQ_EXPLO_UP (respingo alto: fica mais tempo no ar).
  LIQ_EMPURRA_V: 600, LIQ_EMPURRA_LEVE: 900, LIQ_RESPINGO: 300, LIQ_ARRASTO: 200,
  LIQ_EXPLO_X: 200, LIQ_EXPLO_Y: 200, LIQ_EXPLO_UP: 900,
  LIQ_CRATERA_V: 900, LIQ_CRATERA_MAX: 5, LIQ_ONDA: 4, LIQ_ONDA_V: 60, LIQ_CAPSULA: 2,
  // Carga de profundidade (Etapa A2, Marco, 11/12/2026): a cápsula de ar que entra na água fica com
  // PROF_V0/256 da velocidade e afunda acelerando PROF_G até PROF_VMAX (1/256 de célula por tique).
  // No fundo escorrega pelo declive a até PROF_ROLA, procurando descida até PROF_OLHA células para
  // cada lado; parada PROF_PARADO tiques (ou com PROF_PAVIO tiques de vida), estoura: a explosão
  // do seco, na célula em que ela se apoia. Solta uma bolha a cada PROF_BOLHA tiques (desenho).
  PROF_V0: 40, PROF_G: 8, PROF_VMAX: 128, PROF_ROLA: 320, PROF_OLHA: 12, PROF_PARADO: 12, PROF_PAVIO: 1500, PROF_BOLHA: 5,
  // Explosão física (ar comprimido): raio, energia no centro, quanto o que está no caminho bloqueia
  // (vezes a dureza), quanto a energia que sobra vira velocidade (/256 por unidade) e o empurrão
  // para cima. A dureza de cada material está em HARD.
  // A explosão (ar comprimido, bolsão de gás) é fria: solta EXPLO_DUST grãos de poeira (sem massa;
  // 1.600 até 12/12/2026; zero desde então, a pedido do Marco, para ver os pedaços do TIRO_AR,
  // na cor do que estourou, sem brilho), com velocidade de EXPLO_DUST_V a 2 × EXPLO_DUST_V. A poeira
  // vive DUST_LIFE + até DUST_LIFE_VAR tiques, cai devagar (DUST_G) e freia no ar (DUST_DRAG).
  EXPLO_RADIUS: 30, EXPLO_ENERGY: 320, EXPLO_BLOCK: 1, EXPLO_KICK: 26, EXPLO_UP: 300,
  EXPLO_DUST: 0, EXPLO_DUST_V: 1000, DUST_LIFE: 25, DUST_LIFE_VAR: 35, DUST_G: 30, DUST_DRAG: 26,
  // Lançador: velocidade por célula arrastada (/256 por tique). Cápsula d'água: gotas, velocidade
  // e abertura do leque, e quanto da velocidade do tiro (refletida) ele guarda (/256). Faísca química: quantas, vida em tiques, velocidade, restituição.
  // PROJ_G: gravidade do projétil (o tiro quase reto; o resto das partículas usa PART_G).
  PROJ_G: 20, LAUNCH_GAIN: 72, CAPSULE_DROPS: 360, CAPSULE_SPEED: 420, CAPSULE_SPREAD: 700, CAPSULE_KEEP: 120,
  SPARK_COUNT: 1200, SPARK_LIFE: 30, SPARK_LIFE_VAR: 40, SPARK_SPEED: 1500, SPARK_REST: 150,
  // A brasa que bate no teto gruda (chance SPARK_STICK em 4), acumula e esfria pela metade da
  // velocidade; a cada tique pinga com chance 1/SPARK_DRIP (cai a SPARK_DRIP_V, esfriando). A que
  // cai no chão devagar (abaixo de SPARK_REST_V) fica ali, esfriando também pela metade.
  SPARK_STICK: 3, SPARK_DRIP: 45, SPARK_DRIP_V: 60, SPARK_REST_V: 500,
  // Ácido (gota de ácido no ar): não ricocheteia; no teto gruda sempre e segura ACID_HOLD tiques
  // antes de poder pingar; depois, cada célula com ácido pendurado pinga (tudo o que está nela, em
  // bolo) com chance 1/ACID_DRIP por tique, caindo a SPARK_DRIP_V; com ACID_HOLD_MAX tiques, pinga de
  // qualquer jeito (mais de 3 s grudado fica estranho). Na parede escorre a ACID_CREEP
  // por tique (a água escorre a PART_CREEP).
  ACID_HOLD: 45, ACID_DRIP: 25, ACID_HOLD_MAX: 90, ACID_SPLAT: 7, ACID_DRIP_SPREAD: 90,
  // Cauda da gota de ácido caindo (acima de ACID_TAIL_V): poeira roxa, chance 1/ACID_TAIL por tique,
  // vivendo de ACID_TAIL_LIFE a 2x isso.
  ACID_TAIL: 2, ACID_TAIL_V: 30, ACID_TAIL_LIFE: 12, ACID_CREEP: 18,
  // Chuva em gotas: velocidade inicial (/256 por tique) e deriva lateral máxima.
  RAIN_V: 1400, RAIN_DRIFT: 90,
  // Reações (M4, reacoes.js). Taxa: chance 1/N por tique e par em contato. Desagregação: agregado
  // seco é o que tem menos de SLAKE_DRY/256 da capacidade; estoura num raio de SLAKE_RADIUS, com
  // SLAKE_KICK de impulso, e uma bolha de ar a cada SLAKE_AIR grãos. Selamento: gota a pelo menos
  // SEAL_V. Solutos (camadas sol e solk): acidez da gota de ácido e quanto cada CO₂ gasta; estoque
  // de ferro do óxido e de P do superfosfato por célula e quanto passa por reação; difusão do
  // soluto na água (1/2^SOL_SPREAD da diferença por tique). Gás sob pressão: pressão do bolsão,
  // tamanho a partir do qual explode, velocidade do jato e energia da explosão. Brilho das reações.
  REA_SLAKE: 2, SLAKE_DRY: 64, SLAKE_RADIUS: 2, SLAKE_KICK: 700, SLAKE_AIR: 3,
  REA_SEAL: 1, SEAL_V: 1500,
  // Coprólito (G1b): firme, mas água que chega rápido o desmancha em grãos soltos (1/REA_COPRO por
  // tique e par em contato).
  REA_COPRO: 60,
  // Gesso (G1b): o veio solto com uma face livre se parte em estilhaços (partículas) com velocidade
  // GESSO_ESTILHACO para o lado livre, espalhada ±GESSO_ESPALHA e GESSO_SOBE para cima (em 1/256 de
  // célula por tique). GESSO_QUEBRA/100 das células do veio quebram; as outras ficam como peça
  // rígida. O estilhaço que pousa é cascalho: cai e escorrega (1/GESSO_ESCORREGA por tique).
  GESSO_ESTILHACO: 520, GESSO_ESPALHA: 300, GESSO_SOBE: 160, GESSO_QUEBRA: 85, GESSO_ESCORREGA: 3,
  // Peça rígida solta (quartzo, concreção, gesso que não quebrou): cai inteira enquanto nenhuma
  // célula dela tiver apoio; acima de PECA_MAX células é rocha e não cai.
  PECA_MAX: 96,
  ACID_DOSE: 200, REA_ACID_CA: 6, ACID_COST_CA: 100,
  REA_ACID_FE: 8, FE_STOCK: 240, FE_STEP: 60,
  REA_P: 6, P_STOCK: 240, P_STEP: 24, SOL_MIX: 2,
  SOL_SPREAD: 2,
  GAS_PRESSURE: 200, GAS_BLAST_MIN: 300, GAS_JET_V: 2600, GAS_BLAST_ENERGY: 170,
  // Pressão (pressao.js). Explosão fria só com bolsão de GAS_BLAST_MIN células ou mais e pressão
  // média de GAS_BLAST_P ou mais; abaixo, jato (velocidade proporcional à pressão, piso GAS_JET_MIN).
  // O CO₂ que nasce sem saída para o ar soma GAS_PROD de pressão; pintar Gás onde já há gás bombeia
  // GAS_BOMBA. "Sem saída": o gás e a água ligados a ele não encostam no ar (procura até
  // GAS_FECHADO_MAX células). A célula sob pressão confere a coluna acima com chance 1/GAS_EMPURRA_TAXA
  // por tique, até GAS_COLUNA_MAX células: resiste GAS_RESISTE mais a dureza (HARD) de cada célula.
  // Grãos soltos sobem uma célula; coesos racham e voam a GAS_RACHA_V + pressão × GAS_RACHA_V_P.
  // Abaixo de GAS_VAZA de pressão média, o bolsão aberto só despressuriza (sem jato); o jato leva no
  // máximo GAS_JATO_MAX células. A bolha (partícula de gás) procura lugar a até PART_GAS_REACH
  // células; sem lugar, junta-se ao ar.
  GAS_VAZA: 30, GAS_JATO_MAX: 600, PART_GAS_REACH: 3,
  GAS_BLAST_P: 150, GAS_JET_MIN: 70, GAS_PROD: 40, GAS_BOMBA: 12, GAS_FECHADO_MAX: 3000,
  GAS_EMPURRA_TAXA: 1, GAS_COLUNA_MAX: 16, GAS_RESISTE: 24, GAS_RACHA_V: 400, GAS_RACHA_V_P: 6,
  // Reações em cadeia. Gás inflamável (o de zona encharcada, metano; o CO₂ e o ar não queimam):
  // a faísca acende; a chama passa à célula vizinha em FOGO_PASSO tiques (corre pelo bolsão) e solta
  // FOGO_FAISCAS faíscas por célula com chance 1/FOGO_CHAMA. Bolsão inflamável sob pressão detona:
  // explosão de DETON_BASE + DETON_CELULA por célula (até DETON_MAX), raio DETON_RAIO + raiz do
  // tamanho. Toda explosão alcança CADEIA_ALCANCE/8 do seu raio: queima na hora o gás inflamável
  // dentro do raio e, além dele, acende o gás e estoura os bolsões sob pressão com atraso de
  // 1 tique a cada CADEIA_VEL células (a cadeia se vê andar). Matéria orgânica seca (umidade
  // relativa abaixo de FOGO_SECO/256, sem água encostada) pega fogo com chance 1/FOGO_ORG por
  // vizinho em chamas, em FOGO_ORG_PASSO a 2x isso tiques, e vira BRASA_FAISCAS brasas que sobem,
  // grudam no teto e pingam; a água dela evapora.
  FOGO_PASSO: 2, FOGO_FAISCAS: 2, FOGO_CHAMA: 2, DETON_BASE: 120, DETON_CELULA: 2, DETON_MAX: 420,
  DETON_RAIO: 6, CADEIA_ALCANCE: 14, CADEIA_VEL: 3, FOGO_SECO: 120, FOGO_ORG: 3, FOGO_ORG_PASSO: 8,
  BRASA_FAISCAS: 3,
  // Gás queimando (fogo.js, burnGas): a chama sai a GAS_FOGO_V (+ pressão × GAS_FOGO_V_P) Q12
  // células por tique para longe de quem a acendeu, empurra o ar com GAS_FOGO_AR/256 disso e perde
  // a velocidade a FOGO_INERCIA/256 por tique. A expansão de cada célula quebra o solo em volta com
  // energia GAS_FOGO_E + pressão × GAS_FOGO_E_P, até GAS_FOGO_R células (como a explosão, sem
  // poeira nem clarão), e lança GAS_FOGO_EXPANDE chamas para fora.
  GAS_FOGO_V: 6000, GAS_FOGO_V_P: 40, GAS_FOGO_AR: 80, FOGO_INERCIA: 225,
  GAS_FOGO_E: 80, GAS_FOGO_E_P: 2, GAS_FOGO_R: 4, GAS_FOGO_EXPANDE: 3,
  // Estouro do bolsão inflamável que detona (reacoes.js, detonate): energia GAS_ESTOURO_BASE +
  // GAS_ESTOURO_CEL/16 por célula (até GAS_ESTOURO_MAX), vezes pressão média / GAS_PRESSURE (no
  // mínimo 1/4); alcance DETON_RAIO + raiz(células) × GAS_ESTOURO_RAIO/16 (até GAS_ESTOURO_RAIO_MAX).
  // O ar em volta é soprado para fora com energia × GAS_ESTOURO_AR (Q12 no centro).
  GAS_ESTOURO_BASE: 600, GAS_ESTOURO_CEL: 22, GAS_ESTOURO_MAX: 2400, GAS_ESTOURO_RAIO: 30,
  GAS_ESTOURO_RAIO_MAX: 64, GAS_ESTOURO_AR: 12, GAS_ESTOURO_TREME: 60, GAS_TREME_MAX: 1350,
  // Nuvem de gás no ar que queima (igniteAir): cada célula de ar sopra o ar em volta com
  // GAS_AR_SOPRO × densidade (Q12) e quebra o solo até GAS_AR_R células com GAS_AR_E × densidade.
  GAS_AR_SOPRO: 13000, GAS_AR_E: 240, GAS_AR_R: 9,
  // Gás inflamável já solto no ar (air.js): a faísca acende a célula de ar com mais de AIR_FOGO_MIN
  // de parte inflamável; ela queima inteira (AIR_FOGO_FAISCAS faíscas por 4096 queimados) e passa a
  // chama às vizinhas em AIR_FOGO_PASSO tiques.
  AIR_FOGO_MIN: 200, AIR_FOGO_FAISCAS: 12, AIR_FOGO_PASSO: 2,
  // Fogo (fogo.js). Chama = calor 0 a 255 numa célula de ar: esfria FOGO_ESFRIA (+ até FOGO_ESFRIA_VAR)
  // por tique, o gás FOGO_ESFRIA_GAS (clarão curto). Anda sozinha para cima a FOGO_SOBE (Q12 células
  // por tique), mais o vento do ar e um tremor de até FOGO_TREME. Empurra o ar para cima com
  // FOGO_EMPUXO e o agita com FOGO_AGITA (por calor 255). Acima de FOGO_LINGUA_MIN deixa para trás,
  // com chance 1/FOGO_LINGUA, uma chama com FOGO_LINGUA_CALOR/256 do calor (a língua de fogo). Até
  // FOGO_MAX chamas. Palha encostada numa chama acima de FOGO_PEGA_MIN pega com chance 1/FOGO_PEGA por
  // tique e vira brasa por FOGO_PALHA (+ até FOGO_PALHA_VAR) tiques: solta chama com chance
  // 1/FOGO_BRASA_CHAMA por tique, passa o fogo à palha vizinha com 1/FOGO_ALASTRA, e ao acabar vira ar
  // (uma fagulha que sobe com chance 1/FOGO_FAGULHA).
  // O vento que o fogo faz para cima para em FOGO_VENTO_MAX (Q12 células de ar por tique).
  FOGO_ESFRIA: 11, FOGO_ESFRIA_VAR: 8, FOGO_ESFRIA_GAS: 15, FOGO_SOBE: 1800, FOGO_TREME: 3300,
  FOGO_EMPUXO: 14, FOGO_AGITA: 150, FOGO_VENTO_MAX: 1300, FOGO_LINGUA_MIN: 150, FOGO_LINGUA: 2, FOGO_LINGUA_CALOR: 170,
  FOGO_MAX: 8000, FOGO_PEGA_MIN: 90, FOGO_PEGA: 6, FOGO_PALHA: 70, FOGO_PALHA_VAR: 90,
  FOGO_BRASA_CHAMA: 1, FOGO_ALASTRA: 6, FOGO_FAGULHA: 4,
  GLOW_TICKS: 18,
  // --- J2, Parte A (docs/cargas-j2.md) ---------------------------------------------------------
  // Ciclo do P. Fixação: a água com P encostada no óxido passa até P_FIXA por reação (chance
  // 1/REA_FIXA por tique) ao óxido, que guarda até P_FIXA_MAX (camada solk do óxido). Liberação: o
  // ácido que dissolve um óxido com P solta P (P_LIBERA por reação) e Fe, um de cada vez, sorteados.
  // As concreções da fase nascem com FE_STOCK de ferro e P_LEGADO de P preso (adubações antigas).
  REA_FIXA: 3, P_FIXA: 24, P_FIXA_MAX: 240, P_LIBERA: 40, P_LEGADO: 60,
  // Bolsão anóxico (anoxia.js): a matéria orgânica com umidade acima de ANOX_ENCHARCADO/256 da
  // capacidade e sem ar encostado é visitada a cada ANOX_FAIXA tiques (uma linha em ANOX_FAIXA por
  // tique); depois de ANOX_VISITAS visitas seguidas assim, está anóxica e, a cada visita, vira gás com
  // chance 1/ANOX_GAS (a decomposição consome a matéria). O gás é CO₂ com chance ANOX_CO2/8, senão
  // metano; com P a até ANOX_P_RAIO células (água com P, superfosfato, óxido com P), o metano vira
  // fosfina com chance 1/ANOX_FOSFINA. Sem saída para o ar, o gás novo soma GAS_PROD de pressão.
  ANOX_ENCHARCADO: 230, ANOX_FAIXA: 8, ANOX_VISITAS: 60, ANOX_GAS: 60, ANOX_CO2: 3, ANOX_P_RAIO: 8, ANOX_FOSFINA: 3,
  // Gases no ar (air.js). CO₂ e N₂O são mais pesados que o ar: descem com AIR_PESO por densidade cheia
  // (Q12, por tique), escorrem e enchem os poros. CO₂ acima de AIR_APAGA (Q12) na célula de ar apaga a
  // chama e a brasa que encostam e não deixa o metano dali acender. N₂O acima de AIR_N2O_MIN acelera a
  // chama: esfria N2O_ESFRIA/256 do normal, solta faísca com chance 1/N2O_FAISCA por tique e gasta
  // N2O_GASTO do N₂O por tique (ele é o oxidante que queima junto).
  AIR_PESO: 160, AIR_APAGA: 700, AIR_N2O_MIN: 300, N2O_ESFRIA: 110, N2O_FAISCA: 3, N2O_GASTO: 24,
  // Fogo-fátuo (fogo.js, FOGO.FATUO): a fosfina que encontra o ar acende sozinha, chama fria de calor
  // FATUO_CALOR que esfria FATUO_ESFRIA por tique. Ela não detona o bolsão: queima o gás inflamável
  // que encosta, uma célula com chance 1/FATUO_BOCA por tique, e o metano do ar dali, até FATUO_AR
  // (Q12) por tique, sem estouro. Acende palha seca com chance 1/FATUO_PALHA por tique.
  FATUO_CALOR: 200, FATUO_ESFRIA: 3, FATUO_BOCA: 6, FATUO_AR: 160, FATUO_PALHA: 12,
  // Pioverdina: na água, captura o ferro dissolvido que encosta (a mesma quantidade das duas); o
  // complexo sai da água (livro-caixa w.solutos.feCapturado). Dose dos pincéis de soluto: SOL_DOSE.
  SOL_DOSE: 200,
});

// Solutos na água (camada solk): 0 = nenhum. No óxido, `sol` é o ferro e `solk` o P preso (J2); no
// superfosfato, `sol` é o estoque que falta dissolver; no gás, `sol` é a pressão e `solk` o tipo.
// Gás: 0 = metano (queima); INERTE = ar preso que sai do torrão; CO2 (efervescência, decomposição;
// pesado, apaga o fogo); FOSFINA (acende sozinha no ar: fogo-fátuo); N2O (pesado, acelera o fogo).
// Água: ACIDO, FERRO, FOSFATO, PIOVERDINA (verde luminosa; captura o ferro).
// E1: AMONIO, NITRATO e EXSUDATO são só códigos do desenho (camada extra do retrato); os valores ficam
// nas camadas da biologia (bio.js), não em sol/solk.
export const SOL = Object.freeze({ ACIDO: 1, FERRO: 2, FOSFATO: 3, INERTE: 4, CO2: 5, FOSFINA: 6, PIOVERDINA: 7, N2O: 8,
  AMONIO: 9, NITRATO: 10, EXSUDATO: 11 });
// Gás que queima, por tipo (índice = solk do gás): metano e fosfina.
export const QUEIMA = Uint8Array.of(1, 0, 0, 0, 0, 0, 1, 0, 0);

// Dureza contra a explosão, por material (índice = M): energia que o material absorve antes de se
// soltar. 255 = resiste sempre (pedra, raiz, quartzo grande).
export const HARD = Uint8Array.of(0, 4, 26, 10, 2, 255, 60, 255, 14, 20, 255, 0, 70, 40, 6, 90, 12, 3, 255);

// GESSO (G1b, 16): cristal dos veios do horizonte B; quebradiço (ver GESSO_* acima).
// VIDA (G3, 17): crescimento de superfície do "recife do solo" (recife.js). A espécie vai em `solk` e
// a colônia em `sol` (viajam com a célula); não guarda água, não abriga bactéria e não emite luz.
// CORPO (G4, 18): o corpo da minhoca na grade (minhoca.js). Sólido ancorado que a física não move nem
// cava; a cor de cada célula é a da textura aprovada deformada pelo corpo. Não guarda água.
export const M = Object.freeze({ AR: 0, AREIA: 1, ARGILA: 2, ORGANICA: 3, AGUA: 4, PEDRA: 5, COMPACTADO: 6, RAIZ: 7, AGREGADO: 8, COPROLITO: 9,
  QUARTZO: 10, GAS: 11, CALCARIO: 12, SUPERFOSFATO: 13, MUCILAGEM: 14, OXIDO: 15, GESSO: 16, VIDA: 17, CORPO: 18 });
export const CAP = Uint8Array.of(0, 60, 150, 220, 0, 0, 30, 40, 120, 160, 0, 0, 0, 0, 0, 0, 0, 0, 0);
// Referência da água disponível para a raiz e para a colônia. O agregado guarda mais água,
// mas a mesma quantidade vale o mesmo que na areia de origem.
export const AVAIL = Uint8Array.of(0, 60, 150, 220, 0, 0, 30, 40, 60, 160, 0, 0, 0, 0, 0, 0, 0, 0, 0);
export const INTAKE =Uint8Array.of(0, 18, 3, 10, 0, 0, 1, 3, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0);
export const CONDUCT = Uint8Array.of(0, 10, 3, 6, 0, 0, 1, 3, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0);
export const PERMEABILITY = Uint8Array.of(9, 8, 4, 9, 9, 0, 0, 0, 8, 9, 0, 9, 0, 0, 0, 0, 0, 9, 0);
// Ferramenta Cavar (G1b): chance 1/CAVA de tirar a célula a cada passada do pincel; 0 = não cava.
// O compactado é muito duro de cavar; quartzo e concreção, mais ainda; o coprólito é firme.
export const CAVA = Uint8Array.of(1, 1, 1, 1, 1, 1, 8, 0, 1, 2, 10, 1, 1, 1, 1, 12, 1, 1, 0);

// Os três tiros do colêmbolo, cada um com a sua cara (Marco, 12/12/2026). Tudo aqui é só desenho
// (src/sim/desenho.js): partículas que andam pelo mundo de verdade (batem, grudam, escorrem, pingam,
// quicam) e nunca o escrevem. Não entram no livro-caixa, não reagem, não colonizam e não ocupam vaga
// das partículas de verdade. A matéria de cada tiro é a de sempre. Vidas em tiques (30 por segundo);
// velocidades em 1/256 de célula por tique.
//
// Efeito quente (era o tiro de ar da versão 2; guardado com nome próprio, com cor e tamanho por
// parâmetro). Usado na explosão de esporos; reservado para o gás inflamado e a barragem rompendo.
// - BRASAS brasas, a BRASA_V a 2 × BRASA_V, vida BRASA_VIDA + até BRASA_VIDA_VAR, rastro reto de até
//   RASTRO_BRASA células, na cor dada (um pouco mais clara) esfriando para o escuro; nunca brancas;
//   brilham BRASA_BRILHO da rampa de incandescência (até BRASA_TETO dela).
// - CARVOES carvões em leque para cima, a CARVAO_V a 2 × CARVAO_V, vida CARVAO_VIDA + até
//   CARVAO_VIDA_VAR, quicam com CARVAO_QUICA/256; rastro fino que segue o arco das últimas
//   RASTRO_CARVAO posições (até RASTRO_CELULAS células).
// - Clarão: CLARAO_MS ms, raio final CLARAO_R1, bola CLARAO_BOLA, luz CLARAO_LUZ; COR (0 a 255) é a
//   de referência (laranja); quem chama passa a sua.
// - Não acendem nada (quem acende continua sendo a faísca química).
export const EFEITO_QUENTE = Object.freeze({
  BRASAS: 900, BRASA_TETO: 0.72, BRASA_V: 1300, BRASA_VIDA: 40, BRASA_VIDA_VAR: 70, RASTRO_BRASA: 6,
  BRASA_BRILHO: 0.15,
  CARVOES: 60, CARVAO_V: 1100, CARVAO_VIDA: 30, CARVAO_VIDA_VAR: 40, CARVAO_QUICA: 140, RASTRO_CARVAO: 5, RASTRO_CELULAS: 40,
  CLARAO_MS: 650, CLARAO_R1: 64, CLARAO_BOLA: 1.1, CLARAO_LUZ: 4.5,
  COR: [255, 140, 40],
});
// Tiro de ar (Marco, 12/12/2026, com a imagem do Noita: "parece um fogo de artifício"). A receita é
// a dos fogos do Miguelito (Miguelito-e-o-feij-o, src/render/physics-particles.js, fireworks): no
// impacto, FAISCAS faíscas saem em todas as direções, abertas para os lados (LARGURA × na horizontal;
// Marco: abrir o arco; as que dão na rocha apagam), e o arrasto forte (ARRASTO/256 por tique) as
// freia até quase parar, enquanto a gravidade leve G as curva para baixo: saem rápidas e "pairam"
// caindo devagar. Cada uma alcança ALCANCE_MIN a ALCANCE_MAX células e vive
// VIDA a VIDA + VIDA_VAR tiques. O rastro é a linha pelas últimas CAUDA posições (uma por tique):
// a cor vai da cabeça para VERMELHO e termina em MARROM, nunca preto (Marco); ao apagar, a cauda
// encurta. A cabeça é luz
// (BRILHO, 0 a 255); 1 em BRILHANTE tem a cabeça branco-quente e brilha o dobro. Mais BRASAS faíscas
// curtas perto do centro (CLARAO: clarão quente extra; 0 = só o da explosão). Os pedaços de verdade da
// cratera (Marco: a ponta do arco é pedra incandescente) voam incandescentes: ponta em PEDRA_COR,
// esfriando até a cor do material em PEDRA_QUENTE tiques, brilho PEDRA_BRILHO (baixo: são ~170 pedaços)
// e rastro pelo caminho de até PEDRA_RASTRO células; quantos são, para onde voam e onde caem não
// muda (só o desenho). CORES: a paleta (laranja, como a imagem). Só desenho: não acendem nada. A poeira branca da explosão saiu (P.EXPLO_DUST = 0).
// Energia, raio, dano, os pedaços de verdade e a carga de profundidade não mudam.
export const TIRO_AR = Object.freeze({
  FAISCAS: 64, BRASAS: 8, ALCANCE_MIN: 30, ALCANCE_MAX: 55, ARRASTO: 14, G: 12, LARGURA: 1.5,
  VERMELHO: [210, 60, 20], MARROM: [105, 48, 24],
  VIDA: 42, VIDA_VAR: 24, CAUDA: 16, CABECA: 0.39, BRILHO: 120, BRILHANTE: 4,
  CORES: [[255, 176, 80], [255, 224, 160], [255, 138, 48], [255, 200, 110]], CLARAO: 0,
  PEDRA_COR: [255, 160, 60], PEDRA_QUENTE: 50, PEDRA_BRILHO: 30, PEDRA_RASTRO: 14,
});
// Água e ácido: o espirro de balde. A dose de verdade sai como hoje (a água em jato, o ácido em
// cápsula) e vai para onde foi mirada. Junto, só desenho:
// - a água sai da boca também num leque largo de GOTAS_BOCA gotas (ABRE_BOCA radianos de abertura);
// - onde o tiro bate (o 1º impacto do jato d'água; o estouro da cápsula de ácido), GOTAS_BALDE gotas
//   se abrem como tinta jogada: ao longo da superfície até ±BALDE_LADO (mais BALDE_LEVA/256 do que o
//   tiro trazia de lado), para fora dela até BALDE_FORA (as de pouco "fora" voltam contra ela até
//   BALDE_ENCOSTA e grudam perto do impacto: a mancha), e para cima até BALDE_SOBE.
// - Cada gota faz o que o seu líquido faz (desenho.js copia particles.js): a de água ricocheteia uma
//   vez, gruda de lado e escorre; a de ácido é viscosa, gruda no teto (ACID_HOLD) e pinga, escorre
//   na parede a ACID_CREEP. Vivem GOTA_VIDA + até GOTA_VIDA_VAR tiques (1 a 3 s). Grudando onde já há
//   gota de desenho, procura até ESPALHA células livres ao lado. A de ácido no calcário solta FERVE
//   bolhas de desenho (sem gastar calcário); a efervescência de verdade fica como era.
// - A gota de ácido de desenho brilha ACIDO_BRILHO em voo e ACIDO_BRILHO_GRUDADA grudada (a de
//   verdade, LUZ.GOTA_ACIDO: são centenas e juntas estourariam no branco).
// - Bolhas: sobem a BOLHA_V, vida BOLHA_VIDA + até BOLHA_VIDA_VAR, estouram no que batem.
// FX_MAX: teto da lista de desenho (cheia, a nova não nasce).
// Ácido (Marco, 12/12/2026; desenho por campo somado, depois de estudar como se faz líquido em VFX):
// no impacto, ACIDO_N gotas voltam da superfície na direção refletida do tiro (a parte contra a
// superfície inverte com peso ACIDO_FORA, a de lado continua), num cone de ±ACIDO_ABRE/2 rad, em ACIDO_DEDOS dedos (folga ±ACIDO_DEDO_FOLGA/2), de
// ACIDO_ESTICA a 1 × ACIDO_V, a fração elevada a ACIDO_CURVA (poucas rápidas, o grosso lento): saem juntas (lâmina) e se afastam (dedos, gotas). O desenho não pinta
// gota por gota: cada gota soma no campo uma mancha de raio CAMPO_R, esticada na direção do voo
// (1 + |v| × CAMPO_ALONGA, até CAMPO_ALONGA_MAX), e só se pinta a célula onde o campo passa de
// CAMPO_CORTE (metaballs): gotas perto se fundem com borda lisa, afastando afinam e se partem.
// Sombra pela forma da massa: borda de cima ACIDO_CLARO, miolo ACIDO_COR, borda de baixo ACIDO_FIM
// (nunca preto); brilho baixo (ACIDO_LUZ). Grudadas continuam no campo (poça, fio que escorre); duram
// ACIDO_VIDA + até ACIDO_VIDA_VAR tiques.
export const ESPIRRO = Object.freeze({
  ACIDO_N: 120, ACIDO_V: 750, ACIDO_ABRE: 0.8, ACIDO_FORA: 1, ACIDO_ESTICA: 0.25, ACIDO_CURVA: 1.5,
  ACIDO_DEDOS: 6, ACIDO_DEDO_FOLGA: 0.05,
  // O ácido anda em meia velocidade (Marco gostou do vídeo em meia velocidade, 12/12): ACIDO_V e
  // CAMPO_ALONGA ajustados e, em voo, ACIDO_G em vez de P.PART_G (um quarto). Junto com a massa saem
  // ACIDO_RESPINGOS gotinhas soltas (fora do campo, 1 célula), num cone ACIDO_RESPINGO_ABRE mais
  // largo, a ACIDO_RESPINGO_V × ACIDO_V: os respingos caem junto; o gotejamento grudado continua.
  ACIDO_G: 32, ACIDO_RESPINGOS: 110, ACIDO_RESPINGO_ABRE: 2.6, ACIDO_RESPINGO_V: [0.3, 1.5],
  // Rastro de respingos: nos primeiros ACIDO_SOLTA_TIQUES do voo, cada gota da massa solta um respingo
  // com chance ACIDO_SOLTA_P por tique (fica para trás: ACIDO_SOLTA_V da velocidade, ± ACIDO_SOLTA_JIT
  // de lado), que vive ACIDO_SOLTA_VIDA + até ACIDO_SOLTA_VIDA tiques. Respingo voando: cabeça
  // ACIDO_CLARO e rastro de até ACIDO_RASTRO células, do ACIDO_COR ao ACIDO_FIM (nunca preto).
  ACIDO_SOLTA_TIQUES: 24, ACIDO_SOLTA_P: 0.07, ACIDO_SOLTA_V: 0.55, ACIDO_SOLTA_JIT: 160, ACIDO_SOLTA_VIDA: 50,
  ACIDO_RASTRO: 4,
  ACIDO_VIDA: 200, ACIDO_VIDA_VAR: 100,
  CAMPO_R: 1.6, CAMPO_CORTE: 0.5, CAMPO_ALONGA: 1 / 150, CAMPO_ALONGA_MAX: 4,
  ACIDO_COR: [125, 45, 200], ACIDO_CLARO: [205, 150, 255], ACIDO_FIM: [80, 30, 140], ACIDO_LUZ: 10,
  FX_MAX: 16000,
  GOTAS_BOCA: 150, ABRE_BOCA: 1.1,
  GOTAS_BALDE: 250, BALDE_LADO: 2200, BALDE_LEVA: 180, BALDE_FORA: 1000, BALDE_ENCOSTA: 400, BALDE_SOBE: 300,
  GOTA_VIDA: 30, GOTA_VIDA_VAR: 60, ESPALHA: 6, FERVE: 2,
  BOLHA_V: 140, BOLHA_VIDA: 25, BOLHA_VIDA_VAR: 30,
  ACIDO_BRILHO: 40, ACIDO_BRILHO_GRUDADA: 14,
});
// Bactéria e fungo: a explosão de esporos. A dose de verdade (8 células) gruda onde bateu e vira a
// forma, como hoje. Onde ela bate, só desenho: o efeito quente na cor da espécie (TAMANHO) e POEIRA
// grãos que voam até ~30 células (a V, em todas as direções, um pouco para cima, SOBE; caem com G e
// freiam com ARRASTO) e pintam chão, parede e teto; a tinta fica TINTA_VIDA tiques e apaga nos
// últimos TINTA_SOME (~10 s ao todo). Grudando onde já há tinta, procura até ESPALHA células livres.
// Uma em BROTO vira um brotinho de 3 a 5 células (só desenho).
export const ESPOROS = Object.freeze({
  TAMANHO: 0.25, POEIRA: 500, V: 2600, SOBE: 300, G: 26, ARRASTO: 14,
  TINTA_VIDA: 270, TINTA_SOME: 90, ESPALHA: 10, BROTO: 14,
});


// Luz da cena pintada (M5). Só desenho: nada aqui é lido pela simulação, e mudar estes valores não
// muda o hash. Ficam aqui para serem ajustados junto com os outros parâmetros (pedido do Marco).
// Escala da luz: 1,0 = a luz que mostra a pintura como foi pintada.
export const LUZ = Object.freeze({
  // Resolução da luz: 1 = uma amostra por célula, 2 = metade, 4 = um quarto (padrão no celular: 2).
  RES: 4, RES_MOBILE: 4,
  // Passos de propagação por quadro (a luz guarda o quadro anterior e alcança PASSOS células por
  // quadro; a do céu desce PASSOS_CEU linhas por quadro). Reduzidos pela resolução.
  PASSOS: 24, PASSOS_CEU: 24,
  // Ambiente (escuridão da base): frente e fundo. O fundo recebe só FUNDO_LUZ da luz que chega.
  // FUNDO_NITIDO: o fundo derivado da pintura (que vem desfocado) é trocado pela própria pintura,
  // escurecida e sem desfoque (1 = todo nítido); use 0 com um fundo.png pintado à parte.
  AMBIENTE: 0.2, AMBIENTE_FUNDO: 0.1, FUNDO_LUZ: 0.3, FUNDO_NITIDO: 0,
  // Bancada do J2 (?cena=j2): quase tudo é pedra e a luz do céu não entra; o ambiente sobe para que
  // os copos e bolsões apareçam (o brilho da pluma, da pioverdina e das chamas continua por cima).
  AMBIENTE_BANCADA: 0.5,
  // Queda da luz por célula no ar (0,95 alcança ~100 células numa fonte forte); água absorve e puxa
  // para o verde-azulado (por célula, por canal); quanto passa, por célula, para dentro do solo (a
  // face iluminada mostra a pintura por algumas células; slider na cena) e da pedra (opaca).
  // A entrada no solo varia pelo claro de cada pixel da pintura (×0,5 na fresta escura a ×1,4 no
  // grão claro). RELEVO: força do relevo tirado da pintura (o grão acende do lado da fonte).
  QUEDA: 0.955, AGUA: [0.93, 0.975, 0.985], SOLIDO: 0.72, PEDRA: 0.3, RELEVO: 1.2,
  // Quanto da luz que chega a face do sólido recebe (abaixo de 1, a borda não vira linha branca).
  FACE: 0.6,
  // Acabamento da parede com a luz em 2 ou 4 células por amostra: passadas por quadro na resolução
  // da célula; a luz entra no sólido uma célula por passada, continuando do quadro anterior (a borda
  // acesa fica nítida, como com RES 1).
  PAREDE: 2,
  // Luz do céu: cor, quanto abre para os lados ao descer (0 = feixe reto), quanto a superfície
  // iluminada devolve para os poros e quanto o feixe aparece no ar (poeira) e na água em suspensão.
  // CEU_ESPALHA: quanto do feixe vira luz que se espalha em volta (ilumina as paredes do poço).
  CEU: [1.05, 1.0, 0.9], CEU_ABERTURA: 0.16, CEU_REBATE: 0.22, CEU_ESPALHA: 0.1, POEIRA: 0.2, POEIRA_AGUA: 0.22,
  // Emissão: brilho próprio das células e partículas emissivas (faísca no máximo = EMISSAO) e
  // quanto dessa emissão vira luz que ilumina em volta (LUZ_FONTE). O ácido é fluorescente
  // (lilás vivo, na poça e nas gotas em voo): EMISSAO_ACIDO, e GOTA_ACIDO de brilho (0 a 255).
  EMISSAO: 6.0, EMISSAO_REACAO: 3.0, EMISSAO_PLUMA: 2.6, PULSO_PLUMA: 0.35, LUZ_FONTE: 0.3,
  EMISSAO_ACIDO: 1.4, GOTA_ACIDO: 120,
  // Mancha do ácido grudado (só desenho): tinge a rocha em volta como tinta roxa, até MANCHA_RAIO
  // células, mais forte com mais gotas (MANCHA_BASE + MANCHA_GOTA por gota, até 1); a mancha
  // perde MANCHA_SECA por quadro depois que o ácido pinga; MANCHA_BRILHO: fluorescência fraca.
  MANCHA_RAIO: 4, MANCHA_BASE: 0.35, MANCHA_GOTA: 0.04, MANCHA_SECA: 0.996, MANCHA_BRILHO: 0.25,
  // POEIRA_BRILHO: brilho (0 a 255) da poeira da explosão ao sair; apaga pela vida.
  POEIRA_BRILHO: 170,
  // O ácido esfria: o que acabou de chegar (gota caindo, poça nova, ácido despejado) brilha lilás
  // vivo e, a cada quadro, perde ACIDO_ESFRIA do calor até ficar só um roxo escuro, fraco
  // (ACIDO_FRIO da emissão). ACIDO_ACENDE: calor ganho por unidade de ácido que entra na célula.
  ACIDO_ESFRIA: 0.985, ACIDO_FRIO: 0.1, ACIDO_ACENDE: 6,
  // DETALHE: contraste local da pintura no miolo do sólido (o grão aparece também longe da borda).
  DETALHE: 1.2,
  // Bloom em quatro escalas (1/2, 1/4, 1/8, 1/16): peso de cada uma (halo curto intenso + largo suave).
  BLOOM: [0.16, 0.1, 0.06, 0.04],
  // Exposição e o joelho do mapeamento de tons (abaixo dele a cor sai igual à pintura).
  EXPOSICAO: 1.0, JOELHO: 0.78,
  // Tinta da cena inteira: a emissão total da janela (faíscas, reações; soma de 0 a 255 por fonte)
  // tinge o ambiente até TINTA_MAX, chegando a 63% dele com TINTA de emissão; o clarão soma
  // TINTA_CLARAO por explosão no começo.
  TINTA: 60000, TINTA_MAX: 0.16, TINTA_CLARAO: 0.05,
  // Clarão da explosão (só desenho): duração em ms, raio em células no começo e no fim, intensidade
  // da bola de luz e da luz que ela joga na cena; tremor de tela em pixels de tela e duração.
  CLARAO_MS: 280, CLARAO_R0: 6, CLARAO_R1: 26, CLARAO_BOLA: 0.35, CLARAO_LUZ: 2.2,
  TREMOR: 5, TREMOR_MS: 260,
  // Aura do colêmbolo (J1; como nas fases escuras dos jogos de plataforma, a área em volta do
  // personagem fica iluminada). AURA_RAIO: raio em células; até AURA_MIOLO dele a luz é plena e
  // depois some suave até a borda. AURA_AMB: luz ambiente somada (não é bloqueada: mostra também o
  // sólido em volta). AURA_LUZ: uma fonte no corpo, que se espalha pelo ar e acende as paredes como
  // as outras fontes (bloqueada por elas). AURA_COR: o tom.
  // AURA_CORPO: teto da luz no próprio corpo dele (1 = a cor da arte), senão a fonte o estoura no branco.
  AURA_RAIO: 90, AURA_MIOLO: 0.3, AURA_AMB: 0.45, AURA_LUZ: 1.6, AURA_COR: [1.0, 0.93, 0.8], AURA_CORPO: 1.0,
  // Lote 24 (Parte 3, render/luzveg.js): a luz própria da vegetação, só desenho. Força por quem dá
  // luz (tabela do LEIA-integracao.md: lanternas, fracas e o perigo); pulso de respiração (RESPIRA de
  // amplitude, RESPIRA_V rad/s) e o do Fusarium (PERIGO_V rad/s, de PERIGO_MIN a 1); o pixel aceso sobe
  // o brilho até QUENTE_MAX vezes, sem passar de QUENTE_ALVO no canal mais forte (o matiz fica);
  // EMISSAO: a emissão de uma célula acesa a 100%; TETO: o máximo de um canal do pixel da vegetação na
  // tela, antes dos tons (acima, a cor desce inteira); GRADE: quanto da emissão da vegetação entra na
  // grade de luz do M5 (0: a grade só acendia uma casca estreita na borda, reprovada pelo Marco);
  // NIVEIS: o seletor "Luz da vegetação", em % (muda só a força).
  // A poça (decisão do Marco de 11/12/2026): o solo é translúcido (passa POCA_SOLO da luz por célula;
  // pedra e quartzo POCA_PEDRA; ar, água e vegetação tudo); raio = raio da tabela da prévia ×
  // POCA_RAIO; curva POCA_PICO × (1 − u²)^POCA_EXPOENTE (força 1); a soma das fontes com teto suave
  // POCA_TETO × (1 − exp(−soma / POCA_TETO)); a cor da fonte com POCA_BRANCO de branco;
  // POCA_POR_QUADRO: quantas poças novas (ou refeitas, quando o chão muda) por quadro; POCA_ACENDE:
  // segundos para uma poça nova chegar à força cheia (a luz não estala ao entrar numa região).
  VEG: Object.freeze({ CONIDIOS: 1.0, ESPORANGIOS: 0.85, CHAPEU: 1.0, FUSARIUM: 0.75, MICELIO: 0.4, SERRATIA: 0.35,
    RESPIRA: 0.1, RESPIRA_V: 1.1, PERIGO_V: 0.6, PERIGO_MIN: 0.45, QUENTE_MAX: 1.3, QUENTE_ALVO: 250,
    EMISSAO: 2.0, TETO: 0.95, GRADE: 0,
    // Lote 25: o cacho do Trichoderma (cor [110, 235, 165], raio 12). O lote pedia 0,20; a trava (a moita,
    // ~60 a 80 cachos somados, mais fraca no escuro que uma lanterna de conídios isolada) pediu 0,03:
    // pico da poça 105 (moita-mãe da semente 1) e 118 (moita da fase normal) contra 135 da lanterna; com 0,20, 227.
    TRICHODERMA: 0.03,
    // Lote 29 (proposta aceita com o lote): a copa do sinêmio e a do Stemonitis (uma fonte por árvore) e os
    // esporângios do Phycomyces (jovem, maduro, velho).
    ARV_SINEMIO: 1.6, ARV_STEMONITIS: 1.1, PHY_JOVEM: 0.7, PHY_MADURO: 0.5, PHY_VELHO: 0.3,
    // Lote 27: só a Pseudomonas emite, a colônia inteira de leve (cor [190, 255, 120], raio 11).
    PSEUDOMONAS: 0.25,
    // Lote 26 (LEIA): no Fusarium da fase da água só a ponta (frente; [255, 140, 215], raio 15, pulso de
    // perigo) e o esporodóquio ([255, 150, 60], raio 18, respiração) emitem; cordão, leque e tufo não.
    FUS_PONTA: 0.55, FUS_ESPORO: 0.7,
    POCA_SOLO: 0.93, POCA_PEDRA: 0.85, POCA_RAIO: 1.8, POCA_PICO: 0.8, POCA_EXPOENTE: 2.5, POCA_TETO: 0.9,
    POCA_BRANCO: 0.25, POCA_POR_QUADRO: 8, POCA_ACENDE: 0.4, NIVEIS: [0, 50, 100, 150, 200] }),
  // Hora do dia (C1; como na prévia da planta que anoitece). Altura do sol: -1 à meia-noite, 0 no
  // nascer e no pôr, 1 ao meio-dia. DIA_DE..DIA_ATE: de onde a onde (na altura) a noite vira dia.
  // CEU_NOITE: a luz do céu à noite (multiplica CEU; azulada e fraca). CENA_NOITE: a cena inteira à
  // noite (multiplica a cor iluminada; a emissão e o brilho ficam fora e saltam no escuro).
  // POENTE: largura (na altura) da faixa quente do nascer e do pôr do sol, centrada em POENTE_MEIO;
  // CEU_POENTE e CENA_POENTE: o tom quente nessa faixa. NUBLADO: luz do céu chovendo; CENA_NUBLADO,
  // a cena chovendo. CORPO_HORA: quanto do tom da hora vai para o corpo do colêmbolo (ele continua
  // legível à noite).
  HORA: Object.freeze({
    DIA_DE: -0.3, DIA_ATE: 0.45,
    CEU_NOITE: [0.05, 0.08, 0.2], CENA_NOITE: [0.42, 0.5, 0.82],
    POENTE: 0.3, POENTE_MEIO: 0.1, CEU_POENTE: [1.45, 0.72, 0.36], CENA_POENTE: [1.14, 0.9, 0.66],
    NUBLADO: 0.62, CENA_NUBLADO: [0.82, 0.84, 0.88], CORPO_HORA: 0.5,
  }),
  // Incandescência da faísca: vida (em tiques) em que ela ainda está branca; depois esfria pela
  // rampa branco → amarelo → laranja → vermelho-escuro → apagada.
  FAISCA_BRANCA: 50,
  // Halo do fogo (só desenho): a chama acima de FOGO_HALO de calor clareia as 4 vizinhas com
  // FOGO_HALO_CALOR do calor dela e FOGO_HALO_OPACO da opacidade. A cor sai do calor elevado a
  // FOGO_CURVA (maior: menos branco, mais laranja e vermelho).
  FOGO_HALO: 150, FOGO_HALO_CALOR: 0.6, FOGO_HALO_OPACO: 0.45, FOGO_CURVA: 1.5,
  // Brilho da brasa (palha queimando) que encosta no ar; a de dentro, um quarto disso. A cor da
  // brasa vai do amarelo-branco (combustível cheio, BRASA_CHEIA tiques ou mais) ao vermelho (no fim).
  BRASA_BRILHO: 0.3, BRASA_CHEIA: 110,
  // J2 (só desenho). Pioverdina: emissão verde da água (EMISSAO_PIOVERDINA, pulso lento como a pluma
  // de P). Pseudomonas: a única colônia que brilha, verde (BRILHO_PSEUDOMONAS, 0 a 255 na camada
  // extra). Óxido com P: clareia até OXIDO_P (0 a 1) com o estoque cheio.
  EMISSAO_PIOVERDINA: 2.2, BRILHO_PSEUDOMONAS: 150, OXIDO_P: 0.45,
});

// Gerador de fase (fase.js, texturas.js, validacao.js). Tudo em células (~30 µm). Valem para a
// geração; o que nasce dela é estado da simulação como qualquer outro.
export const FASE = Object.freeze({
  // Tamanho do slice vertical (decidido pelo Marco em 06/12/2026): 3 telas de largura × 3 de altura,
  // a tela sendo CAMERA_LARGURA × TELA_ALTURA (692 × 432), arredondado aos pedaços de 32.
  W: 2080, H: 1312,
  // Faixas: linha média de cada limite, a partir do topo da fase, e quanto ela ondula (±).
  // SUPERFICIE: topo do solo; a palhada fica por cima, em até PALHA_ALTURA linhas. O topo do
  // pé-de-grade é quase plano (a raiz não sobe); a base ondula mais.
  SUPERFICIE: 58, SUPERFICIE_ONDA: 5, PALHA_ALTURA: 30,
  PE_TOPO: 410, PE_TOPO_ONDA: 4, PE_ESPESSURA: 46, PE_BASE_ONDA: 10,
  // C4: no manejo convencional, o pé-de-grade da grade de discos: PE_CONV linhas de solo compactado logo
  // abaixo da camada revolvida (a camada de superfície), só na matriz (os poros e as galerias ficam
  // abertos). O pé fundo (PE_TOPO) continua nos dois manejos "(confirmar)".
  PE_CONV: 10,
  FUNDO_TOPO: 1056, FUNDO_ONDA: 26,
  // Palhada: pedaços por 100 colunas, comprimento, espessura e inclinação máxima (/100).
  PALHA_PECAS: 7, PALHA_MIN: 40, PALHA_VAR: 150, PALHA_ESP: 5, PALHA_ESP_VAR: 9, PALHA_INCLINA: 12,
  // Minhoca anécica: galerias, raio (mín + variação), desvio lento e tremor (amplitude, ±) e o fim:
  // uma delas desce até o fundo; as outras param no horizonte B. A câmara terminal é RAIO × 1,4.
  ANEC_N: 3, ANEC_R: 22, ANEC_R_VAR: 12, ANEC_SERPENTE: 70, ANEC_TREMOR: 7, ANEC_REVESTE: 4,
  // G4: a galeria que desce até o fundo é a da minhoca anécica viva: raio ANEC_R_MINHOCA (o corpo em
  // escala real tem ~80 células de grossura) e atravessa o fundo da fase (o resto do corpo fica abaixo).
  ANEC_R_MINHOCA: 46,
  // Minhoca endógica antiga: galerias no A e no B, raio, comprimento, trechos (abertos ou
  // entupidos de coprólito, com chance ENDO_ENTUPIDO/100) e quanto a direção pode inclinar (de 64).
  ENDO_A: 5, ENDO_B: 2, ENDO_R: 9, ENDO_R_VAR: 6, ENDO_COMP: 320, ENDO_COMP_VAR: 760,
  ENDO_TRECHO: 70, ENDO_TRECHO_VAR: 150, ENDO_ENTUPIDO: 45, ENDO_INCLINA: 9,
  // Raízes mortas (da safra anterior), traçadas pelo código de crescimento da raiz numa grade
  // RAIZ_GRADE vezes mais grossa: quantas, por quantos tiques, e o raio do canal no topo e no fundo
  // por ordem do ramo (eixo, lateral, radicela).
  // RAIZ_DEITADA: trecho deitado mais longo que fica (em células da grade grossa); RAIZ_ONDULA: quanto
  // o canal se desvia da grade (±, em x; metade em y).
  RAIZ_MORTA_N: 5, RAIZ_GRADE: 4, RAIZ_TIQUES: 2600, RAIZ_ESPACO: 150, RAIZ_DEITADA: 10, RAIZ_ONDULA: 14,
  RAIZ_R_TOPO: [8, 3, 2], RAIZ_R_FUNDO: [3, 2, 1],
  // Câmaras de empacotamento: tamanho da grade de sorteio por faixa (A, B, fundo), chance (/100) por
  // casa e raios (mín + variação) em x e y. O pé-de-grade não tem câmara.
  CAMARA_GRADE: [118, 150, 230], CAMARA_CHANCE: [62, 45, 25],
  CAMARA_RX: [20, 8, 6], CAMARA_RX_VAR: [44, 16, 10], CAMARA_RY: [13, 6, 5], CAMARA_RY_VAR: [26, 10, 7],
  // Corredores entre câmaras e até as galerias: alcance máximo e raio por faixa (A, B, fundo).
  CORREDOR_ALCANCE: [270, 200, 160], CORREDOR_R: [6, 2, 1], CORREDOR_R_VAR: [4, 2, 1],
  // Bolsões de argila expansiva no B (de 0 a FENDA_BOLSOES) e o tamanho das células das fendas.
  FENDA_BOLSOES: 2, FENDA_CELULA: 34,
  // Bolsões de Al³⁺ no fundo (só textura e registro por ora; a química vem depois).
  AL_BOLSOES: 3,
  // Umidade inicial (fração de CAP, ×256) por faixa; a palhada nasce seca (pega fogo). A camada de
  // superfície nasce seca (abaixo de SLAKE_DRY: o torrão estoura com água rápida); a areia dos
  // bolsões, solta e seca; a lente de argila úmida, logo abaixo do limite da lama (MUD_WATER).
  UMIDO_A: 150, UMIDO_B: 140, UMIDO_PALHA: 50, UMIDO_SUP: 50, UMIDO_AREIA: 70,
  // Textura de cada material: lado do ladrilho (sem costura), em células.
  LADRILHO: 240,
  // Mistura de materiais (G1b, docs/gerador-fase-materiais.md). Camada de superfície: o topo do
  // horizonte A até SUP_PROF (+ até SUP_PROF_VAR) linhas; a matriz dela é agregado com manchas de
  // matéria orgânica (SUP_ORGANICA/100 da área, manchas de passo SUP_MANCHA).
  SUP_PROF: 26, SUP_PROF_VAR: 30, SUP_ORGANICA: 40, SUP_MANCHA: 10,
  // Receitas por faixa: [peças por 100 mil células da faixa, tamanho mínimo, variação]. Tamanho =
  // raio (bolsão, inclusão), comprimento (veio, fragmento) ou meia-largura (lente, altura = 1/5).
  RECEITA: {
    SUP_PALHA: [70, 6, 22], SUP_AREIA: [10, 5, 9],
    A_ORGANICA: [4, 8, 16], A_AREIA: [5, 10, 18], A_QUARTZO: [60, 1, 3], A_COPROLITO: [30, 2, 2], A_RAIZ: [8, 18, 50],
    PE_QUARTZO: [12, 1, 2],
    B_CONCRECAO: [30, 2, 3], B_GESSO: [4, 40, 90], B_LENTE: [2, 22, 36],
    FUNDO_QUARTZO: [40, 1, 3], FUNDO_NODULO: [14, 2, 2],
  },
  // Fios de raiz morta que saem dos canais de raiz morta (chance /100 por trecho de canal).
  RAIZ_FIOS: 10,
  // Validação: folga do colêmbolo (quadrado livre), abrigo (largura × altura livres), quantos no
  // mínimo, distância mínima entre eles e alcance máximo de qualquer ponto até um abrigo.
  FOLGA: 12, ABRIGO_W: 36, ABRIGO_H: 22, ABRIGO_MIN: 6, ABRIGO_ESPACO: 220, ABRIGO_ALCANCE: 480,
  // Passagem mínima aberta pelo validador (raio) e tentativas antes de sortear de novo.
  LIGACAO_R: 9, TENTATIVAS: 6,
});

// Fase da água (docs/tarefa.md, Etapa A; fase-agua.js). 1440 × 896 células: 3 colunas de 480 por 4
// linhas de 224 (os 12 blocos do diagrama do Marco). Faixas: as chaves de FASE que mudam (sem
// pé-de-grade: espessura 0). O resto (texturas, misturas, recife) é o da fase normal.
export const FASE_AGUA = Object.freeze({
  W: 1440, H: 896, COL: 480, LIN: 224,
  FAIXAS: { SUPERFICIE: 52, SUPERFICIE_ONDA: 5, PE_TOPO: 430, PE_TOPO_ONDA: 18, PE_ESPESSURA: 0, PE_BASE_ONDA: 0, FUNDO_TOPO: 760, FUNDO_ONDA: 20 },
  // Galerias da malha do colêmbolo: raio (mín + variação). O corpo do V6 não passou em poço de 15.
  LIGA_R: 11, LIGA_R_VAR: 3,
  // Câmaras do esqueleto: o contorno ondula ±ONDA/256 do raio (ruído de passo ONDA_PASSO).
  ONDA: 90, ONDA_PASSO: 11,
  // Zonas de função: a rede secundária não entra a menos de FUNCAO_MARGEM células delas.
  FUNCAO_MARGEM: 14,
  // Revestimento (argila do lago, da calha, da bacia e do lago de ácido): espessura.
  REVESTE: 7,
  // Lago: semi-eixos e células de água; o gargalo da barragem (largura no ponto mais fino) e o tampão.
  LAGO_RX: 132, LAGO_RY: 42, LAGO_AGUA: 9600, GARGALO: 12, BARRAGEM: 12,
  // A2: o fundo do lago, do braço e do gargalo desce sempre até a barragem (ou até o tampão, no
  // braço): as covas viram terra e o fundo sobe ao menos 1 linha a cada FUNDO_K colunas de plano
  // (a carga de profundidade escorrega até a barragem).
  FUNDO_K: 10,
  // Desvio: o tampão de calcário (espessura) no chão do funil.
  TAMPAO: 6,
  // Lago de ácido: enche até o chão da margem; precisa de ACIDO_MIN células ou mais (força P.ACID_DOSE).
  ACIDO_MIN: 1500,
  // Raiz: o dia da planta (nasce crescida, não cresce na partida). Escolhido pelo sistema encher a
  // coluna 1 até a linha 2 (fase-agua.js, diaDaRaiz; registro).
  RAIZ_DIA: 2.25,
  // Bacia: em volta das últimas PONTA_N células do eixo da lateral; água com FUNDURA de fundura.
  PONTA_N: 70, FUNDURA: 8,
  // Língua do Fusarium: rente à lateral dos dois lados, terminando LINGUA células antes da ponta (o J2
  // fere a ~11 da ponta; o Fusarium infecta a até 2 células da ferida).
  LINGUA: 6,
  // Podridão na fase da água: anda a cada PODRE_PASSO tiques e alcança o que pode da lateral em PODRE_T
  // tiques depois da infecção (72 s; com a infecção ~2 s depois da 1ª ferida, a lateral morre ~74 s depois
  // dela). Na fase normal, CARGAS.PODRE_* (ritmo fixo).
  PODRE_PASSO: 6, PODRE_T: 2160,
  // Lote 26 (fusario.js): o Fusarium sai da câmara-mãe e chega à lateral pela galeria em FUSARIO_CHEGADA
  // minutos de jogo (sem ninguém impedir). A partida o atualiza a cada FUSARIO_PASSO tiques. O gerador:
  // até 3 origens no chão da câmara, a FUSARIO_ORIGEM_PERTO uma da outra; FUSARIO_LIVRE passos sem puxão
  // (o fungo enche a câmara); depois a frente é puxada pela galeria com peso FUSARIO_PUXA, num corredor de
  // FUSARIO_FOLGA células a mais que o caminho mais curto. Na chegada, a língua inteira em FUSARIO_LINGUA_T tiques.
  FUSARIO_CHEGADA: 8, FUSARIO_PASSO: 10, FUSARIO_ORIGEM_PERTO: 20, FUSARIO_LIVRE: 150, FUSARIO_PUXA: 1.2, FUSARIO_FOLGA: 60, FUSARIO_LINGUA_T: 300,
  // Ninho: J2 secos; protozoários em cisto no chão da bacia; ácaros na toca.
  J2_N: 8, CISTOS: 6, ACAROS_N: 3,
  // Colônias-mãe (células, mínimo).
  MAE_MIN: 240, MAES: 3, MAE_PERTO: 40,
  // Lote 25: a colônia-mãe do Trichoderma são moitas que seguem o chão da câmara. Primeira passada: até
  // MOITAS moitas com metade dos pés ou mais, a 40 células uma da outra; se o cacho não fecha MAE_MIN,
  // a segunda põe mais (até MOITAS_APERTO), a partir de MOITA_PES pés e a MOITA_PERTO uma da outra.
  MOITAS: 4, MOITAS_APERTO: 8, MOITA_PES: 2, MOITA_PERTO: 20,
  // Umidade inicial do solo (fração da capacidade × 256): logo acima do seco do colêmbolo (COLEMBOLO.SECO).
  SOLO_UMIDO: 104,
  // A margem do lago e do lago de ácido começa encharcada até esta distância da água (células).
  MARGEM_MOLHADA: 10,
  // As paredes da queda, da calha e da bacia começam molhadas até esta distância do poro (células).
  PAREDE_MOLHADA: 4,
  // O desvio (embaixo do tampão) nunca passa a menos disto do ninho (células, da borda dele).
  DESVIO_NINHO: 60,
  // Rótulos: tiques na tela (some no fim).
  ROTULO_T: 300,
});

// J2, Parte A: insumos e manejo na fase gerada (fase.js, depois da raiz viva; nada do que já foi
// aprovado muda de lugar). Tamanhos em células.
export const INSUMOS = Object.freeze({
  // Calagem: lentes de calcário na camada de superfície, CALCARIO_N por 1000 colunas, meia-largura
  // CALCARIO_L (+ até CALCARIO_L_VAR) e altura 1/4 disso, de CALCARIO_PROF[0] a + CALCARIO_PROF[1]
  // linhas abaixo da superfície. Só trocam a matriz do solo (agregado, areia, matéria orgânica).
  CALCARIO_N: 4, CALCARIO_L: 10, CALCARIO_L_VAR: 12, CALCARIO_PROF: [5, 14],
  // Sulco de plantio, em cada planta da raiz viva: grânulos de superfosfato (SUPERFOSFATO_N de cada
  // lado do colo, a SUPERFOSFATO_DX (+ até _VAR) células para o lado e SUPERFOSFATO_DY (+ até _VAR)
  // abaixo da superfície, raio SUPERFOSFATO_R (+ 0 ou 1), com P_STOCK de P cada célula).
  SUPERFOSFATO_N: 2, SUPERFOSFATO_DX: 7, SUPERFOSFATO_DX_VAR: 10, SUPERFOSFATO_DY: 6, SUPERFOSFATO_DY_VAR: 6, SUPERFOSFATO_R: 2,
  // Manejo (?manejo=direto|convencional). Direto: toda a palhada; EPS_DIRETO/100 dos agregados com
  // EPS_VALOR de EPS (acima de EPS_REACH: EPS maduro, que não seca). Convencional: só 1 em
  // PALHA_CONVENCIONAL pedaços de palha fica; nenhum agregado com EPS.
  EPS_DIRETO: 80, EPS_VALOR: 200, PALHA_CONVENCIONAL: 16,
  // Bolsões anóxicos do gerador: ANOX_N nas partes baixas (horizonte B e fundo), elipse de
  // ANOX_RX × ANOX_RY (+ até _VAR): miolo de gás (metano, com ANOX_CO2_GER/8 de CO₂ e, no que tem óxido
  // com P na borda, ANOX_FOSFINA_GER/8 de fosfina), cercado de matéria orgânica encharcada (anel de
  // ANOX_ANEL células) e selado por argila encharcada (ANOX_SELO). ANOX_OXIDO células de concreção com
  // P na borda de um em cada ANOX_COM_P bolsões.
  ANOX_N: 4, ANOX_RX: 16, ANOX_RX_VAR: 10, ANOX_RY: 10, ANOX_RY_VAR: 5, ANOX_ANEL: 3, ANOX_SELO: 2,
  ANOX_CO2_GER: 2, ANOX_FOSFINA_GER: 3, ANOX_OXIDO: 3, ANOX_COM_P: 2,
  // Arsenal do recife (colônias de munição; recife.js, depois do jardim): mínimo garantido de cada
  // uma na fase, alcance da crosta (CROSTA_R [mín, var]) e espessura. Solubilizadora: a até
  // SOLUB_OXIDO células de um óxido. Desnitrificante: só em superfície úmida (umidade ≥ DESNIT_UMIDO/256
  // da capacidade, ou água encostada). Rizóbio: faixa no sulco de cada planta, RIZOBIO_FAIXA células
  // para cada lado do colo.
  ARSENAL_MIN: { solubilizadora: 8, pseudomonas: 10, bacillus: 10, desnitrificante: 6 },
  ARSENAL_CROSTA_R: [7, 8], ARSENAL_ESP: 3, SOLUB_OXIDO: 14, DESNIT_UMIDO: 200, RIZOBIO_FAIXA: 22,
});

// J2, Parte B: as cargas biológicas depositadas pelo colêmbolo (cargas.js) e as respostas do mundo.
// Tempos em tiques (30 por segundo).
export const CARGAS = Object.freeze({
  // Colônia depositada: age por VIDA tiques, uma vez a cada PERIODO; depois fica parada (inerte, como
  // as do recife). Em cada ação, até AMOSTRA células dela agem. Ao pousar sem apoio, desce até
  // ASSENTA células pelo ar até encostar (e afunda na água).
  VIDA: 2700, PERIODO: 12, AMOSTRA: 24, ASSENTA: 8,
  // Solubilizadora: põe ACIDO_PASSO de ácido em cada água encostada (até ACIDO_MAX). Pseudomonas: o
  // mesmo com a pioverdina. Sem água, nada. A pioverdina se espalha na água: com Fe dissolvido a até
  // PIOVERDINA_R células da célula da colônia (pela água), ela captura PIOVERDINA_PASSO de Fe ali.
  ACIDO_PASSO: 24, ACIDO_MAX: 200, PIOVERDINA_PASSO: 24, PIOVERDINA_MAX: 200, PIOVERDINA_R: 6,
  // Bacillus. COLA_R: raio em que a areia solta (e o agregado solto) vira agregado preso com EPS
  // (COLA_EPS). ESPUMA: tiques da espuma de surfactina depois de assentar; ESPUMA_R: raio dela;
  // ESPUMA_BOLHAS: bolhas por ação; INFILTRA: água que passa, por ação, de cada célula d'água na
  // espuma para o solo encostado (o surfactante molha o solo seco).
  COLA_R: 2, COLA_EPS: 220, ESPUMA: 300, ESPUMA_R: 7, ESPUMA_BOLHAS: 3, INFILTRA: 60,
  // Inibição do Fusarium: Bacillus e Trichoderma depositados, e pioverdina, a até INIBE_R.
  INIBE_R: 8,
  // Trichoderma: come o Fusarium (e o micélio branco) encostado; procura Fusarium a até BUSCA_R e
  // cresce na direção dele. Até TRICHO_MAX células por colônia: na dose que vira forma (11/12/2026),
  // TRICHO_MAX / DOSE_CEL conidióforos (cada dose de 8 células vale um).
  TRICHO_MAX: 160, BUSCA_R: 14,
  // A dose que vira forma (aprovada pelo Marco em 11/12/2026). No voo é pó de esporo na cor da espécie
  // (PO_CLARO: quanto clareia); gruda na primeira superfície que toca (chão, parede, teto) e só assenta
  // (ASSENTA) se não tocou nada. BROTA tiques (2,5 s) depois de o primeiro pó grudar, o pó vira a
  // forma da espécie, que cresce da base à ponta em CRESCE tiques. Trichoderma: conidióforo de
  // TRICHO_ALTO (8 a 11), girado pela normal do apoio; dose repetida a até MESMO_R de um conidióforo
  // dele o deixa TRICHO_SOBE mais alto (até TRICHO_TETO) e soma um vizinho a TRICHO_AVANCO células pela
  // superfície. As bactérias: a forma 'dep' do Lote 27 (20 a 40 células); a dose repetida soma uma
  // colônia ao lado. O avanço do Trichoderma: a cada TRICHO_PASSO tiques, um conidióforo novo brota
  // TRICHO_AVANCO células à frente (pela superfície) rumo ao Fusarium mais perto.
  PO_CLARO: 0.35, BROTA: 75, CRESCE: 30, MESMO_R: 6,
  TRICHO_ALTO: Object.freeze([8, 11]), TRICHO_SOBE: 3, TRICHO_TETO: 18, TRICHO_AVANCO: Object.freeze([4, 5]), TRICHO_PASSO: 48,
  // Desnitrificante: só encharcada (ENCHARCA vizinhas molhadas de 4: água, ou umidade ≥
  // INSUMOS.DESNIT_UMIDO/256 da capacidade); uma célula de N₂O no ar a cada N2O_CELULAS células
  // encharcadas por ação, no ar a até N2O_BUSCA células.
  // E1: só com nitrato (camada no3) a até NITRATO_R células; cada N2O_CELULAS unidades de nitrato
  // consumidas soltam uma célula de N₂O.
  ENCHARCA: 2, N2O_CELULAS: 6, N2O_BUSCA: 8, NITRATO_R: 2,
  // Rizóbio → nódulo. ZONA: as últimas ZONA células do eixo do ramo (a zona jovem, dos pelos
  // radiculares). NODULO_T: tiques sem ácido até o primórdio, o jovem e o maduro. ESPACO: distância
  // mínima entre nódulos. Ácido forte (≥ ACIDO_FORTE) a até ACIDO_R: o nódulo para (inativo); depois
  // de ACIDO_MATA ações com ácido, morre.
  ZONA: 70, NODULO_T: [240, 900, 1800], ESPACO: 40, ACIDO_FORTE: 60, ACIDO_R: 10, ACIDO_MATA: 40,
  // Gota-mina: a dose fica parada e começa a agir depois de MINA tiques.
  MINA: 240,
  // Ácido que desbota as colônias do recife (a solubilizadora resiste): chance 1 em DESBOTA por tique
  // de contato, com ácido ≥ DESBOTA_MIN; gasta DESBOTA_GASTO do ácido.
  DESBOTA: 6, DESBOTA_MIN: 20, DESBOTA_GASTO: 10,
  // Fogo: a chama queima a colônia encostada (chance 1 em FOGO_VIDA) e os esporos sobem (ESPOROS_N
  // grãos de pó, para cima a ESPOROS_SOBE).
  FOGO_VIDA: 5, ESPOROS_N: 6, ESPOROS_SOBE: 260,
  // Fusarium: Fe dissolvido a até FE_R dá FE_EXTRA tentativas a mais; solo encharcado (UMIDO/256 da
  // capacidade) ou compactado encostado, mais UMIDO_EXTRA. Respingo: gota de chuva forte (chuva ≥
  // RESPINGO_CHUVA) que bate no Fusarium arranca um pedaço com chance 1 em RESPINGO.
  // Pedaço de Fusarium que cai longe vira colônia nova, que cresce até FUSARIO_NOVA células.
  FE_R: 10, FE_EXTRA: 2, UMIDO: 180, UMIDO_EXTRA: 1, RESPINGO_CHUVA: 8, RESPINGO: 3, FUSARIO_NOVA: 120,
  // Podridão do Fusarium pela ferida: avança PODRE_N células da raiz a cada PODRE_PASSO tiques; com
  // PODRE_FRACAO/100 do ramo podre, o ramo morre (e vira canal, pela regra da raiz viva).
  PODRE_N: 6, PODRE_PASSO: 6, PODRE_FRACAO: 45, PODRE_COR: [92, 46, 70],
  // Minhoca: ácido (≥ 1) encostado na cabeça (a até MINHOCA_ACIDO células da borda); recua RECUA
  // células (menos que MINHOCA.ABERTO: o túnel atrás ainda está aberto) e solta MUCO células de
  // mucilagem; atingida de novo depois de DE_NOVO tiques, morre (vira matéria orgânica). Explosão a
  // até EXPLO_R da cabeça: só recua.
  MINHOCA_ACIDO: 4, RECUA: 34, MUCO: 24, DE_NOVO: 60, EXPLO_R: 90,
  // Nematoide: ácido ≥ NEMA_ACIDO mata; chama ≥ NEMA_FOGO mata; explosão arremessa (alcance
  // NEMA_EXPLO × raio / 256, empurrão NEMA_EMPURRA por unidade de energia, gravidade NEMA_G).
  NEMA_ACIDO: 80, NEMA_FOGO: 40, NEMA_EXPLO: 384, NEMA_EMPURRA: 10, NEMA_G: 48, NEMA_VMAX: 2560,
});

// Recife do solo (G3, recife.js; seção 4 de docs/gerador-fase.md): crescimentos de superfície que o
// gerador de fase semeia nas paredes, tetos e chãos, cada um desenhado célula a célula como material
// (VIDA; os minerais como GESSO, OXIDO e COPROLITO). Tamanhos em células.
export const RECIFE = Object.freeze({
  // Mosaico. MANCHA_MIN: menor colônia que fica (a menor é desfeita). FAMILIAS: no máximo tantas
  // famílias de cor em qualquer tela (CAMERA_LARGURA × TELA_ALTURA), conferidas numa grade de cantos
  // de FAMILIA_PASSO células. As peças da cor da própria terra (coprólito, concreções) não contam.
  MANCHA_MIN: 12, FAMILIAS: 7, FAMILIA_PASSO: 32,
  // Canteiros (G3c): cada trecho de chão, parede ou teto recebe um canteiro de 3 a 5 espécies
  // juntas, por estrato (árvore, arbustos em volta, flores entre eles, rasteiro embaixo). CANTEIROS:
  // canteiros por 1000 células de superfície (ar encostado em sólido), o mesmo em qualquer zona
  // (Lote 24: sem regra de profundidade). CANTEIRO_ESPACO: distância mínima (em x e em y) entre os
  // meios de dois canteiros.
  CANTEIROS: 60, CANTEIRO_ESPACO: 26,
  // Estratos, medidos pelo colêmbolo (~30 células): altura ([mínimo, variação]) de árvore, arbusto e
  // flor; no máximo ARVORES_TELA árvores em qualquer tela, a pelo menos ARVORE_ESPACO células uma da
  // outra (em x e em y). Envelope da planta (o caminho com folga e os abrigos não contam como livres):
  // o pé (3 colunas, até a metade da altura) com FOLGA_PE/100 de ar livre e a faixa da copa com
  // FOLGA_COPA/100 (as copas vizinhas se cruzam); a árvore em J, o retângulo todo com FOLGA_PLANTA/100.
  // Sem lugar, a altura cai ALTURA_PASSO por vez até o mínimo do estrato (as flores, em vez disso, têm
  // menos hastes).
  ARVORE_A: [25, 20], ARBUSTO_A: [10, 10], FLOR_A: [6, 4],
  ARVORES_TELA: 3, ARVORE_ESPACO: 90, FOLGA_PE: 90, FOLGA_COPA: 60, FOLGA_PLANTA: 75, ALTURA_PASSO: 3,
  // Densidade: manchas de jardim e trechos desérticos (pontos quentes de vida e solo pobre entre
  // eles). Ruído de baixa frequência (manchas de ~DENSO_PASSO células), com contraste DENSO_CONTRASTE
  // (/256, em volta de DENSO_MEIO); 0 = deserto, 255 = jardim (Lote 24: sem viés do microambiente).
  // DENSO_MEIO é o meio da escala (abaixo de 128, mais deserto que jardim). Abaixo de DENSO_DESERTO, o canteiro é só a crosta (com uma flor solitária, com chance
  // SOLITARIA/100); de DENSO_JARDIM para cima, o jardim cheio (dois rasteiros no vão largo, flores nos
  // vãos, duas prateleiras); árvore só de DENSO_ARVORE para cima. O candidato a canteiro fica com
  // chance densidade/256 (no mínimo DESERTO_MIN/256).
  DENSO_PASSO: 220, DENSO_MEIO: 104, DENSO_CONTRASTE: 448, DENSO_DESERTO: 80, DENSO_JARDIM: 160, DENSO_ARVORE: 140, DESERTO_MIN: 40, SOLITARIA: 35,
  // Canteiro de chão (e de teto, pendente): o vão (chão contínuo) vai até CANTEIRO_VAO[0] +
  // CANTEIRO_VAO[1] × densidade/255 colunas para cada lado do meio, e é reservado numa faixa de VAO_FAIXA
  // células acima do chão (o vão pula o pé da árvore do canteiro, até PULA_TRONCO colunas); com
  // VAO_DUPLO colunas ou mais no jardim, dois rasteiros. A fileira: arbusto com chance ARBUSTO_P
  // (ARBUSTO_P_TETO no teto, onde pendem mais os fungos) × densidade/255 (/100), senão flor; a copa da próxima cruza SOBRE colunas com
  // a desta, mais um vão de até VAO_DESERTO colunas conforme falta densidade; a flor ocupa FLOR_MEIA
  // colunas de cada lado da base; no jardim, flores a cada PREENCHE_PASSO colunas nos vãos que
  // sobraram. A espécie que já está no canteiro tem o peso dividido por REPETE (mistura); a que já tem
  // n plantas a até REPETE_RAIO células (em x; 0,6 disso em y), o peso vezes PERTO/(PERTO + n), e a
  // que já tem n na fase toda, vezes EQUILIBRIO/(EQUILIBRIO + n) (variedade); o tipo de família da paleta da mancha (as COMUNIDADE_K famílias de cor mais abundantes ali, cada
  // uma com o seu ruído de manchas de ~COMUNIDADE_PASSO células) pesa COMUNIDADE vezes mais. Parede: o vão da parede vai até PAREDE_VAO[0] +
  // PAREDE_VAO[1] × densidade/255 linhas para cima e para baixo; nele, prateleiras (o rasteiro sai da
  // parede como uma bancada, com a fileira em cima e, com chance PENDENTE/100, uma fileira de
  // pendentes embaixo; comprimento, espessura junto à parede) a cada PRATELEIRA_PASSO linhas, e outro
  // rasteiro cobre a parede entre elas. Na parede alta, uma árvore em J (sai da
  // parede e sobe) com chance ARVORE_J/100 quando cabe.
  CANTEIRO_VAO: [6, 40], VAO_FAIXA: 6, VAO_DUPLO: 36, PULA_TRONCO: 8, ARBUSTO_P: 50, ARBUSTO_P_TETO: 75, SOBRE: 3, VAO_DESERTO: 36, FLOR_MEIA: 3, PREENCHE_PASSO: 4,
  REPETE: 4, REPETE_RAIO: 346, PERTO: 4, EQUILIBRIO: 4, COMUNIDADE: 3, COMUNIDADE_PASSO: 260, COMUNIDADE_K: 5,
  PAREDE_VAO: [8, 50], PRATELEIRA_L: [10, 10], PRATELEIRA_ESP: [3, 2], PRATELEIRA_PASSO: [16, 8], PENDENTE: 50, ARVORE_J: 60,
  // Lote 24 (vegetação aprovada pelo Marco em 11/12/2026; recife.js, canteiroVeg). Sem regra de
  // profundidade nem de luz: qualquer tipo em qualquer zona e apoio. VEGETACAO: peso de cada tipo, por
  // classe (planta com haste; rasteira). Lote 25: o Trichoderma da munição é o do lote (avulso, no
  // sorteio das plantas, e moita); sem crosta nem tapete. A moita (até MOITAS por fase, menos que os
  // avulsos, como na página aprovada) vem antes dos canteiros, só no chão, em trecho plano de
  // MOITA_PLANO células para cada lado do pé do meio, a MOITA_ESPACO uma da outra.
  // Os fungos de conídios e de esporângios pesam mais (não podem ser raros).
  // MINERAIS: chance (/100) de o canteiro ter a peça mineral, pelo microambiente (como era no elenco).
  // VEG_PLANO: células para cada lado do pé que têm de estar no mesmo nível (a planta com haste só
  // nasce em chão plano na largura dos pés); a rasteira aceita VEG_DESNIVEL de desnível (as colunas
  // dela assentam). VEG_VAO: vão ([mínimo, variação]) entre as plantas com haste no jardim, mais o vão
  // do deserto (VAO_DESERTO) conforme falta densidade; VEG_RASTEIRA: chance (/100) de cada lugar livre
  // do vão ganhar uma rasteira, com até VEG_RASTEIRA_VAO de vão entre elas. VEG_TENTA: sementes
  // tentadas por lugar (a planta com haste só entra inteira em ar livre); VEG_PROCURA: posições seguintes
  // em que a planta sorteada procura lugar plano antes de desistir. MANCHA_MIN_NOVA: menor
  // planta que fica.
  VEGETACAO: {
    planta: { conidios: 10, esporangios: 18, chapeu: 4, liquen: 3, musgo: 3, plantula: 2, trichoderma: 2 },
    rasteira: { rasteira_musgo: 3, rasteira_fusarium: 2, rasteira_serratia: 2, rasteira_xanthoria: 2, rasteira_micelio: 2 },
  },
  MINERAIS: { galeria: { monte: 57 }, b: { concrecao: 43, agulhas: 14 }, gesso: { agulhas: 83, concrecao: 17 }, fundo: { manganes: 40, concrecao: 40, agulhas: 20 } },
  VEG_PLANO: 1, VEG_DESNIVEL: 3, VEG_DESNIVEL_HASTE: 1, VEG_VAO: [1, 4], VEG_RASTEIRA: 80, VEG_RASTEIRA_VAO: 2, VEG_TENTA: 4, VEG_PROCURA: 6, VEG_GARANTE: 3000, VEG_GARANTE_N: 3, MANCHA_MIN_NOVA: 4, MOITA_PLANO: 32, MOITAS: 12, MOITA_ESPACO: 90,
  // Microambiente. Matéria orgânica "perto": ao menos MO_MIN células orgânicas no quadrado de lado
  // 2 × MO_RAIO + 1. Umidade da parede (fração de CAP, ×256) mais UMIDO_CHAO no chão e menos no teto;
  // abaixo de SECO é parede seca (pó e tufo). Gesso "perto" (agulhas): no quadrado de GESSO_RAIO.
  MO_RAIO: 7, MO_MIN: 24, UMIDO_CHAO: 40, SECO: 112, GESSO_RAIO: 14,
  // Cor: força da cor das colônias (256 = cheia, 0 = cinza). "Brilho é informação": cor forte, mas
  // fosca; nenhuma colônia emite luz (só a química emite).
  COR_FORTE: 256,
  // Formas dos rasteiros e das peças minerais ([mínimo, variação]). Crosta: alcance ao longo da
  // superfície e espessura máxima; no canteiro, o tapete cobre CANTEIRO_R e tem TAPETE_ESP de
  // espessura. Cacho: bolas e raio. Tufo (micélio): ramos, comprimento. Musgo: almofada, tapete e
  // tufo de hastes em estrela (largura da base e altura das hastes). Líquen: taças (largura da base,
  // altura do pé) e roseta (lobos de raio LOBO_R). Rede (mixomiceto): alcance e arcos. Trichoderma
  // rasteiro: almofada verde com bolinhas de esporos (quantas, raio). Fusarium: esporodóquios
  // (quantos, raio). Agulhas (gesso): quantas e comprimento. Bolinhas (concreções): quantas e raio.
  // Monte de coprólito: pelotas, largadas a até MONTE_ESPALHA colunas do meio.
  CROSTA_R: [4, 7], CROSTA_ESP: 6, LIQUEN_ESP: 4, PO_ESP: 5, CANTEIRO_R: [14, 10], TAPETE_ESP: 3,
  CACHO_BOLAS: [3, 4], CACHO_R: [2, 2],
  TUFO_RAMOS: [3, 4], TUFO_COMP: [7, 12],
  ALMOFADA_L: [9, 12], ALMOFADA_H: [4, 4],
  TAPETE_L: [14, 8], TAPETE_H: [2, 1],
  ESTRELA_L: [11, 6], ESTRELA_H: [4, 4],
  ROSETA_LOBOS: [3, 3], LOBO_R: [1, 1],
  REDE_R: [8, 10], REDE_ARCOS: [2, 3],
  ESPORODOQUIOS: [2, 3], ESPORODOQUIO_R: [1, 1],
  AGULHAS: [3, 5], AGULHA_COMP: [4, 10],
  BOLINHAS: [2, 3], BOLINHA_R: [1, 2],
  MONTE_PELOTAS: [5, 3], MONTE_ESPALHA: 3,
  // Crescimento durante a partida (só micélio, Fusarium e mixomiceto, só na região ativa): uma vez a
  // cada PERIODO tiques, cada colônia dá um passo com chance PASSO/100. Micélio: ponta que avança,
  // ramifica com chance 1/RAMIFICA, até MICELIO_MAX células e MICELIO_PONTAS pontas. Fusarium: crosta
  // que avança pela superfície, até FUSARIUM_MAX células. Mixomiceto: rasteja uma célula por passo,
  // sem crescer; abre um arco novo na frente com chance 1/MIXO_ARCO.
  // Lote 24: o micélio e o Fusarium crescem por peça rasteira (várias células de uma vez), com chance
  // PASSO_PECA/100 por passo, para andar perto do ritmo de células de antes; a peça procura a borda em até
  // PECA_PROCURA células da colônia.
  PERIODO: 15, PASSO: 60, PASSO_PECA: 5, PECA_PROCURA: 6, RAMIFICA: 7, MICELIO_MAX: 240, MICELIO_PONTAS: 14, FUSARIUM_MAX: 360, MIXO_ARCO: 9,
  // Toque. Uma colônia solta (perturbada e sem nenhuma célula encostada em sólido) vira detrito
  // (matéria orgânica, que cai); a busca da colônia para em GRUDA_MAX células (maior que isso fica).
  // Os que soltam esporos (actinomiceto, Trichoderma, cabeça do Aspergillus e do sinêmio) tocados
  // soltam PO_PARTICULAS de pó (esporos da cor deles, sem brilho) a até PO_V (/256 de célula por
  // tique) e se desfazem com chance PO_DESFAZ/100.
  GRUDA_MAX: 700, PO_PARTICULAS: 3, PO_V: 260, PO_DESFAZ: 45, PO_VIDA: 40,
});

// G4 — o espaço vivo (docs/gerador-fase-g4.md). Minhocas em escala real (1 célula = 1 px da arte do
// lote 18b, anéis ANEIS vezes mais compridos e ESPESSURA da grossura desenhada, como o Marco escolheu
// no teste de peristaltismo): o corpo é material CORPO na grade, pintado com a textura deformada.
// O corpo anda a cada PERIODO tiques, com um vértice da linha do corpo a cada VERTICE células. Onda
// de contração: CONTRACAO de amplitude, ONDA de comprimento em pixels da arte, RITMO em ciclos por
// segundo; o anel contraído engrossa ENGROSSA × CONTRACAO. Não há velocidade à parte: cada anel fica
// parado quando contraído e avança quando se estica, e a média sai da onda (ANEIS × CONTRACAO × ONDA
// × RITMO / TICK_HZ = 0,92 célula por tique). MEIA: meia grossura máxima do corpo (com o contorno);
// CUNHA: quanto o trecho passa do vértice, do lado de fora da curva. Perto da região ativa (até
// REDESENHO células dela) o corpo é redesenhado a cada passo; inteiro, a cada CHEIO passos.
// Túnel: a cabeça come um disco de raio TUNEL (a grossura dos segmentos com a onda); o clitelo, mais
// grosso, come a parede por onde passa (o aterro vai até TUNEL + ALARGA). O que está solto no caminho
// do corpo é empurrado até EMPURRA células para a parede; o solo com água acima de GRUDA% da
// capacidade gruda e vai junto, para a frente.
// Endógica: entra pela borda (a cabeça a -ENTRADA células fora) na faixa de profundidade
// [FAIXA[0], FAIXA[1]] abaixo da superfície; na partida, já está com a cabeça INICIO células dentro.
// A cada RUMO células de avanço olha à frente (OLHA, em células) em cinco direções (até DESVIO graus
// do rumo da travessia) e vira no máximo CURVA graus por 100 células. PESOS do rumo, por ponto olhado:
// matéria orgânica, umidade (× fração da capacidade), seco (abaixo de SECO% da capacidade), poro
// aberto, compactado, mineral duro (quartzo, concreção, gesso, calcário), raiz, bloqueio (pedra, a
// outra minhoca), fora da faixa (por 50 células), luz (0 a 1), seguir reto e acaso. Luz: perto da
// superfície (até LUZ_DIST) e perto da boca das galerias anécicas (até LUZ_DIST delas e LUZ_FUNDO
// abaixo da superfície). Ao sair da fase inteira, espera PAUSA tiques e volta pelo mesmo lado,
// no sentido contrário, noutra profundidade.
// Coprólito: o que ela come sai pela cauda e fecha o túnel ABERTO células atrás dela, só nas células
// que ela comeu, em bolotas de raio ~BOLOTA (cor da terra comida, borda mais escura).
// Perturbação (perto da câmera): a cada SOLTA células de avanço solta a ancoragem da parede de cima
// (raio SOLTA_R), derruba um torrão (partícula), levanta POEIRA grãos de poeira; e treme a tela
// (TREMOR de energia) a cada TREMOR_TIQUES.
// Anécica: na galeria que desce até o fundo, começa com a cabeça INICIO_ANEC abaixo da superfície e
// subindo; sobe até FORA células acima da superfície, fica PUXA tiques puxando até PALHA_N células de
// palha (orgânica acima da superfície) a até PALHA_R da boca, desce até a cabeça ficar FUNDO células
// abaixo da superfície (a palha, carregada num tufo de raio TUFO_R na ponta da cabeça, fica na
// parede, já como matéria orgânica, depois de PALHA_SOLTA células de descida) e espera ESPERA tiques.
// O pedaço de palha é arrastado inteiro; se trava, vêm as FIOS células da ponta, uma a uma.
// O pouco que o corpo come da parede sai na boca, BOCA_POR_PASSO bolotas por passo, até BOCA_R dela.
// C1, Parte B — a endógica vira evento (docs/clima-c1.md, B2): fica fora da fase até o solo molhar.
// A cada EVENTO_CHECA tiques, se começou uma chuva desde a última travessia e a memória da chuva
// (clima.molhado, 0 a 256) passou de EVENTO_UMIDO, ela vem com chance EVENTO_CHANCE/256 (no veranico,
// não). Começa AVISO células fora da região ativa, de um lado sorteado, na altura da câmera (dentro da
// faixa); enquanto se aproxima, avisa: a tela treme a cada AVISO_TIQUES (cada vez mais forte) e, na
// borda da região do lado de onde ela vem, grãos pulam do chão dos poros e cai poeira do teto (chance
// AVISO_GRAOS/256 por passo, cheia quando ela chega). Atravessa e some SAI células depois da outra
// borda (o túnel atrás dela se fecha em coprólito). Sem região menor que a fase, entra e sai pelas
// bordas da fase, como antes.
// Anécica e o tempo (B2): sobe para puxar palha só à noite e com a memória da chuva acima de
// ANEC_UMIDO; de dia (e à noite com o solo pouco molhado) fica parada com a cabeça REPOUSO células
// abaixo da superfície. No temporal sobe e fica com a cabeça BOCA_FICA células abaixo da boca. Na seca
// (memória abaixo de ESTIVA) desce ao fundo da galeria e fica parada, enrolada (estivação), até a
// chuva voltar. Quando a endógica (cavando) chega a FOGE células da galeria, a anécica desce ao fundo
// e espera ela passar (parada no repouso, o corpo fecharia a travessia). Se mesmo assim a endógica do
// evento fica travada TRAVA tiques fora da região, some.
// Micróbios no coprólito (B2): a célula de colônia que ela engole (até MICROBIOS no intestino) sai
// viva TRANSITO células adiante no túnel (o que não coube na travessia sai no começo da próxima): a
// carga que ainda agia sai como colônia nova dela e age de novo; o micélio sai com SEMEIA células
// para crescer e o Fusarium volta a crescer; o resto fica como no recife. A biomassa do solo engolida
// sai repartida nas bolotas. Os da mesma colônia saem juntos, num torrão (até TORRAO células).
// C1, Parte B (B2b) — a minhoca reage. A endógica pesa no caminho, além do que já pesava, o coprólito
// (PESOS.COPROLITO) e os fungos que come (micélio e leveduras, PESOS.FUNGO). E tem faro (FARO): o campo
// em volta da cabeça, em blocos de CAMPO células até CAMPO_R dela, refeito a cada CAMPO_T tiques
// (amostra a cada CAMPO_PASSO). Cada tipo de fonte pesa a fonte mais perto, caindo até zero no raio:
// repele até FARO_R (QUIMICO: adubo, calcário, ácido; ANOXICO; SECO: abaixo de SECO% da capacidade;
// DURO: metade do bloco compactado) e CALOR até CALOR_R (chama ou brasa); atrai até CHEIRO_R, só dentro
// da faixa (COMIDA: COMIDA_MIN% do bloco orgânica, palha ou coprólito; FUNGO; ENCHARCADO: UMIDO_MIN% da
// capacidade). O faro olha num leque de LEQUE graus por passo do rumo; a curva é a de sempre. A anécica
// não sobe com adubo, calor ou ácido a até EVITA_R da boca. Explosão a até VIBRA_R da cabeça (sem
// encostar) é vibração: por VIBRA_T tiques a endógica sobe até VIBRA_FAIXA da superfície (SOBE; a luz
// pesa VIBRA_LUZ%) e a anécica vai para perto da boca. Lesão: o corpo é amostrado a cada SENTE células
// do caminho, a r + SENTE_D da linha do meio; ácido, calor ≥ CALOR_FERE ou explosão a até
// CARGAS.EXPLO_R ferem (a explosão, o trecho inteiro que alcança, numa ferida só). A ferida contrai a
// minhoca (CONTRAI tiques parada), solta FLUIDO gotinhas de FLUIDO_COR (poeira, a FLUIDO_V para baixo)
// e marca o corpo a até FERIDA_U (em u da tira; FERIDA_MIX/256 de FERIDA_COR), que some em SARA tiques;
// ferida anda LENTO/256; a mesma ferida só conta de novo depois de REFERE tiques. Ferida nos últimos
// CAUDA% do corpo: a ponta solta e volta REGENERA de u por passo (~2 dias de jogo para a ponta
// inteira). TESTE_*: os estímulos da depuração e da bancada (ação
// MINHOCA_TESTE): gota ácida de raio TESTE_R, TESTE_CAUDA de u da ponta; os estímulos a TESTE_FRENTE à
// frente da cabeça: o que atrai numa mancha de TESTE_MANCHA de lado, TESTE_LADO abaixo do caminho; o que
// ela evita num disco de raio TESTE_EVITA no caminho (a poça ácida e a cova do fogo, raio TESTE_POCO; a
// janela de luz, um canal de meia largura TESTE_LUZ da superfície até o disco).
export const MINHOCA = Object.freeze({
  ANEIS: 1.6, ESPESSURA: 0.75, VERTICE: 16, PERIODO: 2, CONTRACAO: 0.12, ONDA: 240, RITMO: 0.6, ENGROSSA: 0.7,
  MEIA: 44, CUNHA: 16, REDESENHO: 64, CHEIO: 8,
  TUNEL: 36, ALARGA: 10, EMPURRA: 8, GRUDA: 70,
  ENTRADA: -40, FAIXA: [150, 520], INICIO: 700, RUMO: 24, OLHA: [70, 120, 170], DESVIO: 50, CURVA: 30,
  PESOS: Object.freeze({ ORGANICA: 3, UMIDO: 2, SECO: 2, ABERTO: 1, DURO: 1, MINERAL: 4, RAIZ: 6, BLOQUEIO: 20, FAIXA: 8, LUZ: 12, RETO: 1, ACASO: 2,
    COPROLITO: 3, FUNGO: 5, SOBE: 14 }),
  SECO: 30, LUZ_DIST: 120, LUZ_FUNDO: 300, PAUSA: 600,
  ABERTO: 90, BOLOTA: 7, SOLTA: 26, SOLTA_R: 3, POEIRA: 4, TREMOR: 22, TREMOR_TIQUES: 45,
  INICIO_ANEC: 300, FORA: 40, PUXA: 150, PALHA_N: 300, PALHA_R: 110, TUFO_R: 16, FUNDO: 1000, PALHA_SOLTA: 260, ESPERA: 450,
  BOCA_POR_PASSO: 2, BOCA_R: 40, FIOS: 6,
  EVENTO_CHECA: 90, EVENTO_UMIDO: 96, EVENTO_CHANCE: 96, AVISO: 280, AVISO_TIQUES: 24, AVISO_GRAOS: 200, SAI: 160,
  ANEC_UMIDO: 180, ESTIVA: 110, BOCA_FICA: 24, REPOUSO: 280, FOGE: 280, TRAVA: 900,
  MICROBIOS: 4096, TRANSITO: 400, SEMEIA: 60, TORRAO: 400, PULO: [600, 400],
  CAMPO: 16, CAMPO_R: 240, CAMPO_T: 60, CAMPO_PASSO: 4, EVITA_R: 60,
  FARO: Object.freeze({ QUIMICO: 24, CALOR: 30, ANOXICO: 24, SECO: 16, DURO: 16, FARO_R: 72, CALOR_R: 120,
    COMIDA: 32, FUNGO: 32, ENCHARCADO: 24, CHEIRO_R: 160, COMIDA_MIN: 50, UMIDO_MIN: 92, LEQUE: 15 }),
  VIBRA_R: 520, VIBRA_T: 1500, VIBRA_FAIXA: 50, VIBRA_LUZ: 25, VIBRA_LONGE: 260,
  SENTE: 20, SENTE_D: [-4, -2, 0, 2, 4, 6], CALOR_FERE: 60,
  FERIDA_U: 16, FERIDA_COR: [150, 54, 58], FERIDA_MIX: 170, SARA: 3600, REFERE: 120, LENTO: 110, CONTRAI: 90,
  FLUIDO: 18, FLUIDO_COR: [222, 196, 92], FLUIDO_V: 60, CAUDA: 15, REGENERA: 0.12,
  TESTE_R: 5, TESTE_CAUDA: 30, TESTE_FRENTE: 220, TESTE_MANCHA: 40, TESTE_LADO: 90, TESTE_EVITA: 40, TESTE_POCO: 12, TESTE_LUZ: 5,
});

// C1, Parte B (B3) — o recife responde à água (recife-agua.js). Tom da água (recife.js, tomDaAgua),
// pelos dias seguidos sem chuva (decisão do Marco, 08/12: a cor só vai embora na seca longa): 0
// molhado (chovendo, ou memória da chuva ≥ UMIDO no primeiro dia depois da chuva); 1 normal (a cor
// cheia: do molhado até DIAS[0] dias sem chuva); 2 desbotado (fosco e apagado, nunca branco), a partir
// de DIAS[0]; 3 seco (encolhe e vira pó), a partir de DIAS[1]; 4 extremo, a partir de DIAS[2]
// "(confirmar)". A chuva devolve a cor na hora (o tom volta a 0 e a colônia é repintada). A cada PERIODO tiques, na região ativa, cada colônia muda com chance
// CHANCE/256 até PASSO células: molhada, volta o que perdeu e incha (até INCHA/256 a mais); no tom 1 e
// acima, desincha; do tom ENCOLHE_DE, encolhe (até ENCOLHE/256 das células), e cada célula que sai vira
// PO esporos. Cor por tom (em %): BRILHO e CINZA (quanto vai para o cinza; negativo = mais viva); o
// líquen e o musgo têm as suas (abaixo). Pilobolus: de dia, com a
// memória ≥ PILO_UMIDO, chance PILO_CHANCE/256 por vez de disparar um chapéu a PILO_V (+ até
// PILO_V_VAR) em 1/256 de célula por tique, na direção da vesícula (a até PILO_R células) para o
// chapéu; à noite o chapéu se refaz. Micélio, Fusarium e mixomiceto (recife.js): molhados crescem
// AGUA_VEZES passos por vez (o mixomiceto rasteja mais); do tom PARA_DE, param.
// B3 por família (docs/clima-c1.md, B3):
// - Líquen (e Cladonia): do tom 2 em diante, cinza fosco e escuro (vai CINZA_LIQUEN% para CINZA_ALVO,
//   qualquer que seja a cor dele, e escurece pelo BRILHO_LIQUEN; nunca branco); molhado, a
//   alga aparece: o talo vai para VERDE_LIQUEN (VERDE_MIX% no máximo) em VERDE_PASSO% por vez (em
//   segundos); a ponta vermelha da Cladonia não fica verde nem cinza claro (acinzenta como o resto).
//   Seco, encolhe e vira pó (quebradiço).
// - Musgo: do tom 2 em diante, as folhinhas da borda (pontas, com até 3 vizinhas) se enrolam: saem do
//   desenho (sem pó) até ENROLA/256 das células, e o musgo escurece (BRILHO_MUSGO, CINZA_MUSGO); nos
//   tons 0 e 1 se abrem, ABRE por vez (voltam onde estavam).
// - Esporângios (Stemonitis e os esporângios de mixomiceto): quando secam (o tom passa a SOLTA_DE ou
//   mais), as cabeças soltam os esporos: até SOLTA/256 das células da cabeça, SOLTA_PASSO por vez, cada
//   uma vira ESPORO_N grãos de pó de ESPORO_COR (a nuvem escura). A água traz de volta.
// - Actinomiceto: na primeira chuva depois de o tom passar de LUFADA_DE (seca), cada colônia solta a
//   lufada (geosmina): LUFADA_CEL células da borda viram LUFADA_N grãos de pó de LUFADA_COR subindo a
//   LUFADA_V. Voltam com a água.
// - Aspergillus: do tom CONIDIO_DE em diante, as cabeças soltam conídios: com chance CONIDIO_CHANCE/256
//   por vez, uma célula da cabeça vira CONIDIO_N grãos (da cor dela, subindo a CONIDIO_V), até
//   CONIDIO/256 das cabeças. Voltam com a água.
// - Mixomiceto (a rede que rasteja): do tom ESCLEROCIO_DE em diante vira esclerócio: os fios finos
//   (até 2 vizinhas) se recolhem, ESCLERO_PASSO por vez, até ESCLERO/256 das células, e o resto fica
//   crosta dura (ESCLERO_MIX% de ESCLERO_COR), parada. Molhado (tom 0), volta, ESCLERO_VOLTA por vez, e
//   rasteja de novo. Seco (tom FRUTO_DE ou mais), de dia e com luz (a até FRUTO_LUZ da superfície),
//   frutifica uma vez por seca: até FRUTOS esporângios (pé de 2 × FRUTO_PE células e cabeça redonda de 4),
//   feitos com células da própria rede (a matéria passa da rede para os esporângios); maduros depois de
//   MATURA tiques, soltam os esporos se ainda estão secos.
// Lote 30 — vegetação com estrutura de ecossistema (aprovada pelo Marco em 11/12/2026 no simulador da A2;
// testada no jogo, na fase da água, a partir de 12/12, na branch agua-a2.1). Só o gerador: as formas não mudam.
// Cada canteiro de jardim tem uma DONA (~FRACAO.dona das plantas), uma companheira (~FRACAO.comp) e, em ACENTO/100
// dos canteiros, uma planta de acento. A dona é sorteada com pesos: 1 / (1 + vezes que já foi dona)^EQUILIBRIO;
// × PERTO se o canteiro vizinho (o mais perto, a até VIZINHO células) tem a mesma dona; × CAUSA_PESO para os
// decompositores (DECOMP) quando o canteiro está em matéria orgânica, palhada, canal de raiz morta ou parede úmida.
// A moita: a matriarca (a semente mais alta das SEMENTES que cabe) o mais perto do meio do vão; depois as médias e os
// brotos (as sementes mais baixas), em lados alternados, a um passo de 3 + d + PASSO_CRESCE × d do meio; as
// companheiras e o acento na borda. O tapete: uma rasteira (TAPETE, em rodízio) a cada TAPETE_PASSO bases do vão.
// PORTE_LUZ: a força da luz da planta pelo papel (broto, média, matriarca). DONAS e TAPETES: na fase da água sem o
// Trichoderma e sem o Fusarium (os dois só existem no bloco deles: o resto sai depois do recife).
export const ECO_VEG = Object.freeze({
  DONAS: ['liquen', 'conidios', 'esporangios', 'chapeu', 'musgo', 'plantula', 'arv_sinemio', 'arv_stemonitis', 'arv_phycomyces'],
  // As árvores do Lote 29 (porte com a semente, nesta ordem de sorteio: a mais alta é a matriarca).
  ARVORES: ['arv_sinemio', 'arv_stemonitis', 'arv_phycomyces'],
  PORTES: ['velha', 'adulta', 'adulta', 'jovem', 'jovem', 'jovem', 'broto', 'broto', 'broto', 'broto'],
  TAPETES: ['rasteira_musgo', 'rasteira_xanthoria', 'rasteira_micelio', 'rasteira_serratia'],
  DECOMP: ['conidios', 'esporangios', 'chapeu'],
  FRACAO: { dona: 0.6, comp: 0.3 }, ACENTO: 50, PERTO: 0.12, EQUILIBRIO: 1.6, CAUSA_PESO: 2.5, VIZINHO: 260,
  PASSO: 6.5, SEMENTES: 14, PASSO_CRESCE: 0.12, ANDA: 26, TAPETE_PASSO: 5,
  PORTE_LUZ: { broto: 0.3, media: 0.6, matriarca: 1 },
});
export const RECIFE_AGUA = Object.freeze({
  PERIODO: 20, CHANCE: 96, PASSO: 1,
  UMIDO: 200, DIAS: [5, 8, 12], ENCOLHE_DE: 3, INCHA: 40, ENCOLHE: 90, PO: 3,
  BRILHO: [108, 100, 86, 78, 70], CINZA: [-14, 0, 40, 55, 65],
  BRILHO_LIQUEN: [104, 100, 88, 80, 72], CINZA_LIQUEN: [-10, 0, 50, 65, 75], CINZA_ALVO: [96, 90, 80],
  VERDE_LIQUEN: [92, 156, 70], VERDE_MIX: 70, VERDE_PASSO: 34,
  BRILHO_MUSGO: [106, 100, 88, 80, 74], CINZA_MUSGO: [-10, 0, 15, 25, 35], ENROLA: 64, ABRE: 6,
  SOLTA_DE: 2, SOLTA: 128, SOLTA_PASSO: 2, ESPORO_N: 5, ESPORO_COR: [62, 44, 34],
  LUFADA_DE: 2, LUFADA_CEL: 5, LUFADA_N: 8, LUFADA_COR: [228, 222, 204], LUFADA_V: 200,
  CONIDIO_DE: 2, CONIDIO: 100, CONIDIO_CHANCE: 64, CONIDIO_N: 4, CONIDIO_V: 120,
  ESCLEROCIO_DE: 3, ESCLERO: 120, ESCLERO_PASSO: 2, ESCLERO_VOLTA: 4, ESCLERO_COR: [146, 82, 22], ESCLERO_MIX: 60,
  FRUTO_DE: 2, FRUTO_LUZ: 50, FRUTOS: 2, FRUTO_PE: 4, MATURA: 600,
  PILO_UMIDO: 200, PILO_CHANCE: 24, PILO_V: 2400, PILO_V_VAR: 600, PILO_R: 12,
  AGUA_VEZES: 2, PARA_DE: 3,
});

// G4 — raiz viva da safra atual (gerador, depois do recife; raizviva.js). PLANTAS plantas, longe
// (ANEC_LONGE) da galeria da anécica; a pivotante (ordem 0) desce PIVO células (sorteio até
// PIVO_VAR a mais), com laterais (ordem 1) a cada LAT_PASSO (± LAT_VAR) células a partir de
// LAT_INICIO, de LAT_COMP (+ LAT_COMP_VAR) células, e sublaterais (ordem 2) a cada SUB_PASSO, de
// SUB_COMP (+ SUB_COMP_VAR). RAIO: raio do disco de cada ordem. A ponta procura o poro: a cada
// passo, entre três rumos (± GIRO, em 1/64 de volta), vale mais o que tem ar até OLHA células à
// frente (POROS), e sorteia um tremor de até TREMOR. A raiz só ocupa matriz do solo e poros
// pequenos: galeria, câmara, corredor e canal de raiz morta do gerador ficam abertos.
// Morte (raizviva.js, na partida): MORTE_N laterais, as mais velhas (mais rasas) primeiro, a partir
// do tique MORTE_INICIO, uma a cada MORTE_PASSO tiques (as sublaterais morrem junto). A raiz morta
// escurece ao longo de ESCURECE tiques, o micélio branco do recife cresce nela (MICELIO_PONTAS fios,
// um passo a cada MICELIO_PASSO tiques) e, DECOMPOE tiques depois da morte, vira canal: o miolo
// abre (ar) e a borda que encosta no solo vira película de matéria orgânica. PONTA: as últimas
// células do ramo, onde sai o exsudato (o nematoide J2 se fixa ali).
export const RAIZ_VIVA = Object.freeze({
  PLANTAS: 3, ANEC_LONGE: 140, BORDA: 160, PIVO: 520, PIVO_VAR: 220,
  LAT_INICIO: 26, LAT_PASSO: 46, LAT_VAR: 24, LAT_COMP: 120, LAT_COMP_VAR: 140,
  SUB_PASSO: 34, SUB_COMP: 26, SUB_COMP_VAR: 40, RAIO: [5, 3, 2],
  GIRO: 4, OLHA: 6, POROS: 3, TREMOR: 2,
  MORTE_N: 4, MORTE_INICIO: 450, MORTE_PASSO: 1350, ESCURECE: 450, DECOMPOE: 1500,
  MICELIO_PONTAS: 5, MICELIO_PASSO: 6, PONTA: 14,
});

// P1 — a raiz do feijoeiro na fase (raizviva.js, raiz-forma.js; docs/raiz-p1.md). 1 célula ≈ 30 µm; o
// dia do jogo tem CLIMA.DIA tiques. Uma planta por fase: o colo perto do meio (até COLO_BUSCA células
// dele), a COLO_LONGE da galeria da anécica; entre os lugares possíveis, o de menor custo: COLO_PESO =
// [por célula de rede aberta que o colo cruza (/4), por célula longe do meio].
// A planta inteira se desenvolve na partida (pedido do Marco, 08/12): sem ?safra a partida começa na
// semeadura (dia DIA_PADRAO = 0) e a raiz nasce na frente do jogador; com ?safra=, no dia DIA_SAFRA dela,
// com a raiz já do tamanho daquele dia (o mesmo crescimento, adiantado).
// Germinação: a radícula sai do ponto do colo (o fim do hipocótilo, sTrans) no dia PRINCIPAL.t0 e desce
// pela transição até virar a principal. O hipocótilo sobe do mesmo ponto a partir do dia HIPOCOTILO.t0
// e rompe a superfície no dia HIPOCOTILO.emerge (V1); segue no mesmo ritmo até o topo da janela.
// Grossura (crescimento secundário): cada trecho do eixo nasce com a fração K0 da largura da peça e
// engrossa até KMAX em CHEIA dias de idade (curva suave). KMAX é 1 no colo e na transição e cai na
// principal até LONGE[1] a LONGE[0] células abaixo dela. Os ramos de 1ª e 2ª ordem já nascem com a
// grossura da peça (os fios). A cada ENGROSSA tiques, o eixo toma as células que a grossura nova cobre
// (inclusive as dos filhos, cuja base fica dentro dele).
// Colo: LINHA células da peça linha-do-solo ficam acima da superfície (a emenda verde-creme cai na
// linha do solo); COLO_SOLO células de colo enterrado; a transição (TRANSICAO, 175 → 55) e a principal.
// Ordens (o motor de prévia do lote 22, motor-ciclo/ciclo_motor.js, convertido: 1 mm ≈ 33 células):
// v = velocidade inicial (células por dia), tau = dias para cair a 1/e, max = comprimento máximo
// [mín, máx] (sorteado; 0 = sem), t0 = dia em que brota, grav = quanto o rumo volta ao alvo por célula,
// alvo = ângulo de equilíbrio (graus a partir da vertical, para o lado do ramo), nut = circumnutação
// (amplitude em graus) e lambda (comprimento de onda em células), tort = tortuosidade (o rumo deriva
// até tort graus, num ruído suave de comprimento de onda onda células: o solo não é igual em toda
// parte), var = quanto o alvo de cada ramo varia (± graus). Filhos: brotam a cada PASSO
// [mín, máx] células da mãe, quando a ponta dela já passou ATRAS células adiante, saindo a SAI graus
// da mãe, lados alternados. Basais: o verticilo na base da transição (ANGS, graus da vertical).
// Adventícias: brotam do colo enterrado (PROF células abaixo da superfície) no dia t0, a ANG graus.
// Finas novas (renovação): cada ramo de 1ª ordem ganha uma a cada RENOVA dias, até o dia RENOVA_ATE.
export const RAIZ_P1 = Object.freeze({
  DIA_SAFRA: { V0: 0, V1: 5, V2: 10, V3: 15, V4: 24, R1: 33, R3: 42, R5: 52, R7: 65, R9: 80 }, DIA_PADRAO: 0,
  HIPOCOTILO: { t0: 1.2, emerge: 5 },
  GROSSURA: { K0: { hipocotilo: 0.3, radicula: 0.35 }, CHEIA: 30, LONGE: [700, 0.5] }, ENGROSSA: 30,
  COLO_BUSCA: 520, COLO_LONGE: 200, COLO_PESO: [0.005, 0.007], LINHA: 65, COLO_SOLO: 0, TRANSICAO: 200,
  PRINCIPAL: { v: 860, tau: 24, max: 0, t0: 0.6, grav: 0.004, alvo: 0, nut: 5, lambda: 170, tort: 7, onda: 170, var: 0 },
  // As basais (o verticilo na base da transição): ANGS[k] é o rumo de saída de cada uma (graus da
  // vertical; negativo = para a esquerda) e também o ângulo que ela mantém (o gravitropismo de cada
  // verticilo é próprio: as de cima rasas, as de baixo fundas, como no feijão), com sorteio de ±var;
  // VERTICILO[k]: a altura de saída, em células a partir de ZONA células acima do fim da transição
  // (as rasas saem mais alto; os dois lados alternados), para o leque abrir sem as basais se tocarem.
  BASAL: { v: 430, tau: 30, max: 0, t0: 1.5, grav: 0.003, alvo: 58, nut: 4, lambda: 120, tort: 12, onda: 150, var: 5,
    ANGS: [-72, -52, -34, 38, 56, 76], VERTICILO: [0, 18, 36, 45, 27, 9], ZONA: 50 },
  ADVENTICIA: { v: 300, tau: 24, max: 0, t0: [12, 16, 20], grav: 0.0012, alvo: 72, nut: 4, lambda: 120, tort: 12, onda: 130, var: 8, PROF: [40, 110, 160], ANG: 84 },
  // As laterais (do eixo) e as finas saem SAI graus da mãe, quase de lado, e curvam para baixo até alvo ± var
  // graus da vertical (nunca mais deitadas do que saíram), uma a cada PASSO células, alternando os lados.
  LATERAL: { v: 230, tau: 13, max: 0, grav: 0.0025, alvo: 45, nut: 4, lambda: 90, tort: 16, onda: 110, var: 10, PASSO: [130, 170], ATRAS: 400, SAI: 80 },
  FINA: { v: 100, tau: 6, max: [120, 320], grav: 0.002, alvo: 40, nut: 7, lambda: 50, tort: 22, onda: 70, var: 15, PASSO: [100, 180], ATRAS: 160, SAI: 70 },
  RENOVA: 2, RENOVA_ATE: 60,
  // A ponta escolhe o rumo a cada célula: CANDIDATOS rumos a GIRO radianos um do outro em volta do
  // rumo (gravitropismo + circumnutação), cada um olhando as células a OLHA de distância, no eixo e
  // nas duas bordas. Pesos: POROS (ar pequeno), AGUA, UMIDO (× umidade relativa), COMPACTADO, PONTE (o
  // que ela cruza por cima: rede aberta, colônia, gás, corpo, o caminho da validação), ACASO (sorteio);
  // BLOQUEIO = mineral duro, céu e outra raiz (ou ela mesma longe da ponta): as raízes não se cruzam (a
  // mãe só não conta perto da base do filho). As raízes se evitam à distância: em volta de cada ramo
  // vivo, a AFASTA[família] células da pele dele mais a meia-largura da que chega (até AFASTA_MEIA),
  // cada ponto olhado perde até AFASTA_PESO (inteiro encostado, nada na borda); o filho não sente a mãe
  // nas primeiras Lb + AFASTA + AFASTA_SAI células. A fina passa por trás de outra raiz se cruza de través
  // (seno do ângulo entre as duas de ao menos POR_TRAS_SEN), e cada ponto olhado ali vale POR_TRAS. Um ramo
  // (fora o eixo) que o desvio vira mais de DESVIO graus do seu alvo para (não cresce para trás). Cada
  // candidato perde RETO por passo de GIRO que vira, grav × GRAVI por radiano longe do alvo e SUBIR se
  // aponta para cima (seno abaixo de SOBE); o rumo vira no
  // máximo CURVA radianos por célula; com tudo fechado à frente, deflete (até DEFLETE passos de GIRO
  // para um lado, nunca para cima de SOBE). Sem rumo livre, espera (PARADA tiques) e tenta de novo;
  // depois de DESISTE tentativas, para. Fora da fase (BORDA células dos lados, FUNDO acima do fundo),
  // o ramo sai da fase. Solo seco (umidade relativa abaixo de SECO/256) cresce LENTO/256; compactado,
  // DURO/256 (no convencional, o compactado é bloqueio: o pé-de-grade segura a raiz).
  CANDIDATOS: 5, GIRO: 0.22, OLHA: [3, 6, 10], CURVA: 0.07, DEFLETE: 7, RETO: 2, GRAVI: 4000, SOBE: -0.1, SUBIR: 24,
  POROS: 3, AGUA: 2, UMIDO: 6, COMPACTADO: -12, PONTE: -3, ACASO: 3, BLOQUEIO: -100,
  AFASTA: { principal: 20, lateral: 14, fina: 8 }, AFASTA_PESO: 16, AFASTA_SAI: 8, AFASTA_MEIA: 8, POR_TRAS: -4, POR_TRAS_SEN: 0.7, DESVIO: 100,
  PARADA: 90, DESISTE: 20, BORDA: 3, FUNDO: 6, SECO: 64, LENTO: 64, DURO: 80,
  // A raiz cresce a cada RODA tiques; ao montar a fase, avança até o dia da partida em passos de AVANCO dias.
  RODA: 2, AVANCO: 0.05,
  // Pele (render/raiz.js): de jovem (creme translúcida) a madura entre MADURA [início, fim] dias de
  // idade; a principal suberiza entre SUBERIZA dias. Pelos: na zona PELOS[tipo] = [de, até] células
  // atrás da ponta, de PELO[tipo] = [mín, máx] células, enquanto o ramo cresce ou parou há menos de
  // PELO_VIDA dias.
  MADURA: [1.5, 3], SUBERIZA: [8, 14], PELO_VIDA: 4,
  PELOS: { principal: [12, 150], lateral: [6, 80], fina: [3, 40] }, PELO: { principal: [5, 22], lateral: [3, 13], fina: [2, 8] },
  // Células de borda (render/raiz.js): BORDA_N[família] em volta de cada coifa que cresce; cada uma solta,
  // anda BORDA_ANDA células por tique para fora e some depois de BORDA_VIDA tiques (e outra solta).
  BORDA_N: { principal: 6, lateral: 3, fina: 2 }, BORDA_VIDA: 900, BORDA_ANDA: 0.005,
  // Cor das células da raiz na grade (neutra: o desenho é a pele; a cor da célula só guarda o estado,
  // que tinge a pele pela razão com COR) e a lesão da ferida (raio FERIDA_R).
  COR: [200, 178, 136], LESAO: [150, 92, 58], FERIDA_R: 3,
  // Seca: a cada SECA_PASSO tiques, a umidade relativa em volta do ramo (média, /256); abaixo de
  // ENCOLHE ele encolhe (a borda vira ar: a fresta; FRESTA = fração da meia-largura, ao menos 1 célula)
  // e os pelos murcham; acima de INCHA volta.
  SECA_PASSO: 90, ENCOLHE: 40, INCHA: 90, FRESTA: 0.12,
  // Morte (G4, a agenda): as finas maduras, de ao menos MORTE_MIN células; na planta que nasce na
  // partida, a agenda pega na hora a fina mais velha, de ao menos MORTE_IDADE dias.
  MORTE_MIN: 300, MORTE_IDADE: 6,
  // Quanto em volta de cada bicho a raiz não toma (células): o colêmbolo (do centro), o nematoide (de
  // qualquer ponto do corpo), o protozoário e o ácaro.
  BICHO: { COLEMBOLO: 12, NEMATOIDE: 3, PROTOZOARIO: 4, ACARO: 9 },
});

// G4 — nematoides (nematoide.js). J2 (juvenis que procuram raiz) e machos (vagam), num total entre
// 10 e 30. Só nadam na água: numa célula de água ou encostados nela (a borda da água); a umidade da
// parede, que não se vê, não conta. Sem água enrolam aos poucos (ENROLA/256 do que falta, por tique;
// anidrobiose) e esperam a água voltar. Nado contínuo, como na janela de teste do lote 20 (pedido do
// Marco: no jogo ele se debatia): a cabeça anda VELOC/256 de célula por tique na água (metade na
// borda), num rumo de 1024 passos por volta, e vira no máximo GIRO por tique seguindo o campo (J2), à
// deriva até DERIVA por tique, ou GIRO_PAREDE quando a sonda (OLHA células à frente) acha parede. O
// corpo tem COMPRIMENTO células (metade da arte de 56, pedido do Marco) e segue o rastro da cabeça; a
// onda anda ONDA/1024 de volta por tique, só quando ele anda, da cabeça para a cauda, com
// AMPLITUDE/16 células (parado ou fixo, PARADO/256 disso). A água que corre leva o nematoide: a
// velocidade do fluido (em 1/8 de célula por subpasso) vezes ARRASTO/8, no máximo ARRASTO_MAX células
// por tique. J2: o exsudato da ponta de raiz viva acessível (com poro até 2 células da ponta) se
// espalha pelos poros até CHEIRO células (campo de distância refeito a cada CAMPO tiques, enquanto
// algum J2 o usa); o J2 desce o campo e se fixa atrás do ápice (distância ≤ 1), marcando a célula da
// raiz como ferida, e pica com o estilete (a cada ESTILETE tiques). Nascem J2_PERTO J2 a uma
// distância de PERTO[0]–PERTO[1] da ponta, J2_SECO no ar seco da superfície e o resto em poros do solo
// (enrolados até chegar água). Dentro de sólido (a minhoca passou), o nematoide sai para o poro mais
// perto, até RESGATE células.
export const NEMATOIDE = Object.freeze({
  J2_N: 14, MACHO_N: 6, J2_PERTO: 6, J2_SECO: 3, PERTO: [50, 150],
  VELOC: 40, GIRO: 10, DERIVA: 2, GIRO_PAREDE: 28, OLHA: 3,
  COMPRIMENTO: 28, ONDA: 26, AMPLITUDE: 36, PARADO: 90, ENROLA: 13,
  ARRASTO: 2, ARRASTO_MAX: 3, CHEIRO: 180, CAMPO: 240, RESGATE: 48, ESTILETE: 20,
  // E1 — rabditídeos (bacterívoros; nematoide.js, tipo BACTERIVORO). BACT_N na fase, nascendo em poros
  // a até BACT_PERTO células de uma ponta de raiz viva (o resto em poros quaisquer). A cada SENTE
  // tiques procuram, numa caixa de SENTE_R células (amostras a cada 3), a célula de solo com mais
  // bactérias (pelo menos COME_MIN de biomassa) e viram para ela. Com a cabeça encostada em bactéria,
  // param e comem: BOCADO células de bactérias inteiras a cada COME tiques (o N delas vai para o
  // nematoide), digerem em DIGERE tiques, guardam GUARDA/256 do N e soltam o resto em faíscas de
  // amônio; gastam 1 do N guardado a cada RESPIRA tiques (sai em faísca). Bem alimentados (N ≥
  // DIVIDE), põem um juvenil ao lado, se houver menos de TETO bacterívoros a até TETO_R células; o N se
  // divide entre os dois. Morto (ácido, fogo), o N dele sai em faíscas.
  BACT_N: 24, BACT_PERTO: 160, SENTE: 30, SENTE_R: 48, COME_MIN: 40, BOCADO: 2, COME: 24,
  DIGERE: 60, GUARDA: 80, RESPIRA: 300, DIVIDE: 40, TETO: 8, TETO_R: 60,
});

// E1 — a alça microbiana (alca.js, protozoarios.js; docs/alca-microbiana-e1.md). Licença do jogo:
// causa e direção verdadeiras; tempo, escala e intensidade do jogo.
// Unidades: o exsudato (carbono) e o N são inteiros por célula, de 0 a 255, em camadas da biologia
// (bio.js: exs, nit = N das bactérias, nh4, no3), que andam com a célula.
// Exsudato: a cada PERIODO tiques, a ponta de cada ramo vivo (as últimas PONTA células do eixo, até
// 2 células além do raio) solta EXS_GOTA na água e no solo úmido encostados (até EXS_MAX); no seco não
// sai. Ele se espalha pela água e pelo solo úmido (1/EXS_ESPALHA da diferença para cada vizinha) e anda
// com a água. Com pelo menos EXS_MIN, o teto das bactérias é o da raiz jovem (BIO_HIGH); onde não há
// bactérias, EXS_ACORDA acorda as dormentes (BIO_SEED). Cada vez que a colônia cresce, come EXS_COME;
// a cada vez (PERIODO), as bactérias de cada célula respiram 1 de exsudato.
// N das bactérias: crescendo, elas tomam N até biomassa >> N_BACT, primeiro o amônio da célula
// (imobilizam) e o resto da matéria orgânica do solo (entra no livro do N como "entrou"); murchando
// (sem exsudato, no seco), o N das que morrem vira amônio ali. Fora isso, só o pastador o solta.
// Amônio: preso na argila, na matéria orgânica, no agregado e no coprólito (até NH4_MAX por célula); o
// que está na água passa para a vizinha que prende, NH4_PRENDE por vez. Nitrificação: na célula de solo
// com amônio, não encharcada (umidade abaixo de NIT_UMIDO/256 da capacidade, menos de 2 vizinhas de
// água) e encostada em ar, 1 unidade vira nitrato com chance 1/NIT_CHANCE por vez; solta 1 de ácido na
// água encostada (ou só conta). Nitrato: anda com a água (inclusive a umidade que se espalha no solo).
// A raiz absorve, na zona dos pelos (as últimas CARGAS.ZONA células do eixo, até 2 além do raio), 1
// de amônio e 1 de nitrato por célula a cada ABSORVE vezes. Lixiviado: o N que chega às últimas FUNDO
// linhas da fase sai dela (a água fica: a água que sai é do C1); na bancada, o ralo tira a água acima
// de DRENO/256 da capacidade e o N que vai com ela.
// Faíscas de amônio: cada unidade de N que o pastador solta sai como uma faísca (vida FAISCA_VIDA mais
// até FAISCA_VAR tiques, velocidade até FAISCA_V/256 de célula por tique) que cai na água ou no solo
// onde termina.
export const ALCA = Object.freeze({
  PERIODO: 6, PONTA: 14, EXS_GOTA: 10, EXS_MAX: 160, EXS_ESPALHA: 6, EXS_MIN: 4, EXS_ACORDA: 12, EXS_COME: 2,
  N_BACT: 4, NH4_MAX: 120, NH4_PRENDE: 4, NIT_UMIDO: 235, NIT_CHANCE: 8, ABSORVE: 2, FUNDO: 6, DRENO: 160,
  FAISCA_VIDA: 26, FAISCA_VAR: 20, FAISCA_V: 90,
});

// E1 — protozoários (protozoarios.js), na licença do Marco: ameba nua de ~7 células (anel de membrana
// pela simulação de sol-gel dele, simplificada), ciliado de 10 × 6 e testácea de 9 a 12 (sprites do
// lote 23). Vivem só na água (célula de água, ou ar encostado nela). Na fase: QUANTOS, nascendo em
// poros molhados a até PERTO células de uma ponta de raiz viva (o resto em qualquer poro molhado).
// Seca: SECA tiques sem água e encistam (o cisto se forma em CISTO tiques); com água de novo por UMIDO
// tiques, desencistam. Fome: sem comer por FOME tiques, encistam também (e acordam depois de DORME
// tiques na água). Comem as bactérias inteiras de BOCADO célula de solo encostada (com pelo menos
// COME_MIN de biomassa) a cada COME tiques; digerem em DIGERE tiques: guardam GUARDA/256 do N e soltam
// o resto em faíscas de amônio; a cada RESPIRA tiques gastam 1 do N guardado (sai como faísca também).
// Com N ≥ DIVIDE, dividem-se, se houver menos de TETO a até TETO_R células.
// Ameba (sol-gel): NOS nós no anel, raio de repouso RAIO (área constante), pseudópode que cresce
// CRESCE tiques a PONTA/256 de célula por tique, segura SEGURA e recolhe; a traseira contrai
// CONTRAI/256 por tique para o centro; os nós em gel encostados no sólido aderem (só ADESAO/256 do
// movimento passa). Quimiotaxia: o pseudópode aponta para as bactérias (até SENTE células) com chance
// QUIMIO/256. Ciliado: nada a NADA/256 de célula por tique, só onde o corpo inteiro cabe na água (centro,
// frente e lados), vira até GIRO por tique, e vira ao acaso a cada CORRIDA tiques em média. Testácea:
// rasteja a LENTA/256 por tique, rente ao sólido.
export const PROTOZOARIO = Object.freeze({
  QUANTOS: 40, PERTO: 140, SECA: 60, CISTO: 30, UMIDO: 45, FOME: 1800, DORME: 600,
  COME_MIN: 30, BOCADO: 1, COME: 30, DIGERE: 60, GUARDA: 96, RESPIRA: 240, DIVIDE: 16, TETO: 10, TETO_R: 40,
  NOS: 14, RAIO: 3.4, CRESCE: 26, SEGURA: 16, PONTA: 26, CONTRAI: 14, ADESAO: 60, SENTE: 14, QUIMIO: 190,
  NADA: 64, GIRO: 24, CORRIDA: 90, LENTA: 10,
});

// G4 — argila expansiva (argila.js): nos bolsões do horizonte B, as fendas de contração (poros
// estreitos do gerador) fecham com a chuva e reabrem ao secar. Enquanto chove, a cada PERIODO
// tiques entra água pela fenda: AGUA_CHUVA unidades em ENTRA células de argila encostadas na fenda
// (entra no balanço como água adicionada). Célula de fenda encostada em argila com pelo menos
// INCHA/256 da capacidade vira argila inchada (a água vem dessa vizinha, metade); FECHA células
// por vez. SECA tiques depois da chuva parar, a argila inchada volta a ser fenda, ABRE por vez,
// e a água dela e a da argila vizinha acima de SECO_ATE/256 da capacidade evaporam.
export const ARGILA_EXP = Object.freeze({
  PERIODO: 6, AGUA_CHUVA: 40, ENTRA: 60, INCHA: 170, FECHA: 40, SECA: 300, ABRE: 30, SECO_ATE: 120,
});

// J1 — o colêmbolo jogável (colembolo.js; docs/colembolo-j1.md). É um agente, não células: o casco é
// um disco de raio RAIO em volta do centro (9 células de diâmetro), que nunca fica em célula sólida.
// Parado no chão, o centro fica RAIO + 1 células acima do chão; o desenho do corpo (28 × 9, arte do
// lote 12b) tem o eixo 8 células acima do chão (3 acima do centro) e as pernas vão até o chão.
// Andar: ANDA/256 de célula por tique (1,5 célula: ~1,6 corpo por segundo); sobe degrau de até
// DEGRAU células; na parede sobe e desce a SOBE/256 por tique. Em filme d'água, mucilagem, lama e
// sobre a água anda a LENTO/256 da velocidade. Cada PISADA passos sobre areia solta levanta um grão.
// Salto (fúrcula): até SALTO_V/256 de célula por tique (≈ 8 corpos de alcance a 45°), gravidade G,
// arrasto ARRASTO/256 e teto VMAX; a fúrcula fica estendida FURCULA tiques. O corpo gira no ar:
// GIRO[0] (1/1024 de volta por tique) no sentido do salto, pela fração da força, mais um acaso de
// até ±GIRO[1]. No pouso o colóforo gruda (para na hora); em superfície ruim (mucilagem, lama, o
// corpo da minhoca) acima de QUICA_V ele quica com QUICA/256 da velocidade. Na água: acima de
// AGUA_QUICA_V ele quica nela; abaixo, boia. Debaixo d'água sobe (plastrão) acelerando EMPUXO até
// SOBE_AGUA; com mais de BOIA células d'água no casco, sobe uma célula. A corrente leva: a
// velocidade do fluido × CORRENTE/256 e, boiando, o declive da superfície (a água que escorre no M2
// não guarda velocidade): DECLIVE = [distância em células de cada lado onde mede o nível, 1/256 de
// célula por tique para cada célula de desnível, máximo]. Topo da parede: ele dobra a quina andando; sem onde pisar, um
// pulinho de MONTA (vx, vy). Teto (E1, Marco, 07/12/2026): áspero, de qualquer comprimento, ele anda
// nele de cabeça para baixo (degraus de até DEGRAU) e contorna a ponta; liso barra (antes só o beiral
// curto, até 10 passos). Partícula solta (células sem âncora ligadas, até PARTICULA, apoiada só por
// baixo) não barra nem vira degrau: o casco a empurra, lançando-a como partícula da física a
// PARTICULA_V (para a frente, para cima) (confirmar os números).
// Sobrevivência (0 a VIDA_MAX): a hidratação cai no ar seco (umidade das paredes em volta abaixo de
// SECO/256 da capacidade; a perda por tique é (SECO − umidade) × SECA/256) e sobe ao beber (uma
// célula d'água a cada BEBE tiques, HID_AGUA de hidratação por unidade de água). Sem hidratação, a
// integridade cai SECA_DANO por tique. Ácido encostado: ACIDO_DANO por tique. Corpo da minhoca no
// casco: empurrado (até EMPURRA células) e ESMAGA de dano por tique. Fogo (calor acima de
// FOGO_MATA no casco) mata na hora. Explosão: alcança EXPLO_ALCANCE/256 do raio dela; a energia que
// chega (com a mesma queda e o mesmo bloqueio da explosão) arremessa (EXPLO_EMPURRA por unidade de
// energia, mais EXPLO_SOBE para cima) e, acima de EXPLO_DANO_MIN, tira EXPLO_DANO por unidade.
// Morto, fica MORTO tiques e renasce no abrigo mais próximo.
// Órgãos: colóforo guarda até DOSES doses de água de DOSE células cada (aspira ASPIRA células por
// tique encostado em água); o jato sai em JATO tiques, a JATO_V/256 de célula por tique, com
// espalhamento de até ±JATO_ESPALHA. O plastrão enche de ar fora da água, uma unidade por tique, até
// AR_DOSES doses de AR_DOSE unidades; o tiro é o projétil de ar comprimido do M3 a AR_V. A descarga
// no ápice do salto solta uma dose do colóforo em nuvem, a DESCARGA_V.
export const COLEMBOLO = Object.freeze({
  RAIO: 4, DEGRAU: 3, ANDA: 384, SOBE: 256, LENTO: 128, PISADA: 6,
  // Boca de túnel na parede (decisão do Marco, 10/12/2026): subindo ou descendo, ele atravessa o vão
  // de até PONTE células de altura alinhado à parede, apoiado nos dois lábios (meio corpo de alcance).
  PONTE: 14,
  SALTO_V: 1920, G: 64, ARRASTO: 2, VMAX: 3072, FURCULA: 6, GIRO: [44, 18],
  QUICA: 90, QUICA_V: 512, AGUA_QUICA_V: 1100, EMPUXO: 40, SOBE_AGUA: 320, BOIA: [26, 42], CORRENTE: 256, DECLIVE: [8, 48, 768],
  // Etapa A2 (Marco, 11/12/2026): nadar na superfície. Semi-mergulhado: com mais de BOIA[1] células
  // d'água no casco sobe uma célula, com menos de BOIA[0] desce (a linha d'água fica no meio do
  // corpo); submerso = água SUBMERSO células acima do centro. Nado: até NADA/256 de célula por tique
  // (andar é ANDA), acelerando NADA_ACEL e freando NADA_FREIO por tique. Remo (o ciclo das patinhas,
  // em 1/256 de ciclo por tique): REMO[0] parado, REMO[1] nadando. Zona morta: o declive da
  // superfície só leva com DECLIVE_MORTO células de desnível ou mais, e a corrente só abaixo de
  // CORRENTE_MORTA/256 de célula por tique não leva.
  SUBMERSO: 2, NADA: 160, NADA_ACEL: 16, NADA_FREIO: 12, REMO: [9, 24], DECLIVE_MORTO: 2, CORRENTE_MORTA: 24, LAMINA: 3,
  MONTA: [256, -384], ENDIREITA: 24, QUEDA_SONDA: 24, PARTICULA: 48, PARTICULA_V: [320, -224],
  VIDA_MAX: 10000, SECO: 96, SECA: 24, BEBE: 3, HID_AGUA: 2, SECA_DANO: 11, ACIDO_DANO: 60,
  ESMAGA: 250, EMPURRA: 24, FOGO_MATA: 40,
  EXPLO_ALCANCE: 384, EXPLO_EMPURRA: 9, EXPLO_SOBE: 300, EXPLO_DANO_MIN: 120, EXPLO_DANO: 8,
  MORTO: 90,
  DOSE: 120, DOSES: 3, ASPIRA: 6, JATO: 6, JATO_V: 2560, JATO_ESPALHA: 180,
  AR_DOSE: 60, AR_DOSES: 3, AR_V: 4096, DESCARGA_V: 640,
  // J2 (Parte B). Colóforo com carga biológica: DOSE_CEL células de colônia por dose (as mesmas
  // DOSES doses); aspira ASPIRA_VIDA células por tique da colônia a até ASPIRA_R células do casco.
  // Jato de microcolônias: VIDA_V. Esfregar: uma célula a cada ESFREGA tiques, na superfície
  // encostada (a raiz primeiro).
  DOSE_CEL: 8, ASPIRA_VIDA: 1, ASPIRA_R: 5, VIDA_V: 1792, ESFREGA: 8,
  // Fase da água: o ácido entra pela margem (a até ACIDO_R do casco: o colóforo alcança mais fundo que
  // a beira, que encostada fere) e sai da superfície do corpo de ácido ligado a ela; a busca anda até
  // ACIDO_CORPO células.
  ACIDO_R: 9, ACIDO_CORPO: 6000,
  // Plastrão com gás: GAS_DOSE células de gás por dose, GAS_DOSES doses; aspira ASPIRA_GAS células por
  // tique (do bolsão encostado, ou do ar com pelo menos GAS_AR_MIN de densidade). Tiro da bolha:
  // GAS_V; a fosfina estoura na boca em FOSFINA_FAISCAS faíscas por célula de gás.
  GAS_DOSE: 6, GAS_DOSES: 3, ASPIRA_GAS: 2, GAS_AR_MIN: 2048, GAS_V: 2304, FOSFINA_FAISCAS: 3,
  // Depuração (07/12/2026). "ir" do painel do mapa: o colêmbolo vai para o lugar livre mais perto do
  // alvo pelos poros, procurado a até IR_R células dele (em cada eixo); se o poro do alvo não tem onde
  // ele caiba, o lugar mais perto em linha reta, a até IR_LONGE (na semente 3, uma ponta de raiz no
  // solo compacto chega a ter o poro mais perto a 190 células). Kit de teste: a colônia posta no
  // colóforo tem a cor KIT_SOL (a mesma 255 das colônias dos pincéis).
  IR_R: 48, IR_LONGE: 240, KIT_SOL: 255,
  // E1, B2 (decisão do Marco, 07/12/2026; os números, "(confirmar)"). Energia (0 a VIDA_MAX): o que
  // está no intestino. Começa em ENERGIA_INICIO; gasta 1 a cada GASTO tiques, SALTO_GASTO por salto e
  // TIRO_GASTO por tiro; em 0, anda a FOME_LENTO/256 e perde FOME_DANO de integridade por tique.
  // Comer: segurando Aspirar, a boca morde uma célula de colônia a até BOCA_R células do casco a cada
  // MORDE tiques, se ela cabe no intestino; a energia sobe COME (o Fusarium rende COME_FUSARIUM; a
  // munição, COME_ARSENAL) e as fezes enchem COME_FEZES (em 1/1024 de pelota). A colônia do arsenal
  // vai primeiro para o colóforo (J2); ele só a come com o colóforo cheio ou com outra carga.
  // Integridade abaixo de FERIDO_LENTO: anda a FERIDO_V/256. Perdeu DANO_PISCA ou mais de uma vez:
  // pisca PISCA tiques (desenho). Grudar: a cada célula andada com colônia no casco, chance 1/GRUDA de
  // levar uma célula dela no corpo (até PONTOS; cada uma é 1 pixel de poeirinha no desenho: PONTOS 40,
  // proposta de 07/12/2026, "(confirmar)"; antes 10); a cada célula andada apoiado, chance n/SOLTA (n:
  // os que tem) de cair o mais antigo, que pega onde cai (o micélio que pega começa colônia nova de até
  // SEMEIA_MICELIO células; o Fusarium, como em CARGAS.FUSARIO_NOVA). Os que sobram saem nas fezes.
  ENERGIA_INICIO: 7000, GASTO: 2, SALTO_GASTO: 40, TIRO_GASTO: 25, FOME_LENTO: 128, FOME_DANO: 3,
  BOCA_R: 2, MORDE: 5, COME: 120, COME_FUSARIUM: 30, COME_ARSENAL: 80, COME_FEZES: 20,
  FERIDO_LENTO: 3000, FERIDO_V: 160, DANO_PISCA: 40, PISCA: 14,
  GRUDA: 3, PONTOS: 40, SOLTA: 120, SEMEIA_MICELIO: 60,
});

// E1 (Parte B) — o ácaro predador Gaeolaelaps (acaro.js; corpo do lote 17). Anda pelos poros e não
// nada: o casco é o do colêmbolo (disco de COLEMBOLO.RAIO, nunca em sólido), e só fica onde está seco
// (até AGUA_MAX células d'água no casco, nenhuma no centro) e apoiado (chão de qualquer sólido;
// parede e teto só ásperos: ele anda pela parede e de cabeça para baixo). Caminho: busca em largura
// pelas posições boas numa caixa de CAIXA células em volta dele (até BUSCA posições), refeita a cada
// ROTA tiques. Velocidades em 1/256 de célula por tique: patrulha PATRULHA_V, caça CACA_V, bote
// BOTE_V, fuga FOGE_V (o colêmbolo anda a 384).
// Sente vibração: VIBRA[tipo] é o alcance, em células, de cada coisa que o colêmbolo faz (1 passo,
// 2 salto, 3 pouso, 4 tiro); parado (fora do ar), o colêmbolo só é achado encostado, a até ENCOSTA
// (o par I toca nele); a explosão ele sente de longe e foge (EXPLO_SENTE vezes o raio dela); os
// nematoides que se mexem, a até NEMA_SENTE. Patrulha (um ponto a PATRULHA_R pelos poros, trocado a
// cada PATRULHA_T tiques), vai à última vibração e, a até CHEGA células dela, para e tateia com o par
// I (TATEIA tiques; esquece a vibração depois de ESQUECE). Tateando, sente a presa encostada a até
// TOQUE células e, depois de TATEIA_MIN tiques, dá o bote (até BOTE_T tiques). Pega o colêmbolo a até
// CONTATO células (centro a centro) se ele não estiver no ar: o bote tira BOTE_DANO de integridade e
// ele fica preso; preso, a cada MORDE tiques, MORDE_DANO. Saltar solta (e o bote no ar erra). Errou ou
// a presa escapou: recua RECUA tiques. Pega o nematoide por qualquer parte do corpo a até PEGA_NEMA células.
// Comeu: fica COME tiques comendo e SACIADO (colêmbolo) ou SACIADO_NEMA (nematoide) tiques sem caçar.
// Comer o colêmbolo traz N_COLEMBOLO de N (entra no livro); o nematoide traz o N dele.
// Perigos (0 a VIDA_MAX): ácido encostado tira ACIDO_DANO por tique e ele foge (FOGE tiques); calor
// acima de FOGO_MATA no casco mata; calor acima de FOGO_CALOR a até FOGO_SENTE células, foge. Depois
// de fugir, lembra do lugar por MEDO tiques: a patrulha não volta a até MEDO_R células dele. Explosão
// como no colêmbolo (EXPLO_*), com dano só acima de EXPLO_DANO_MIN (o tiro de ar comprimido arremessa e atordoa: fica
// ATORDOA tiques parado depois de pousar, e foge). No ar: gravidade G, teto VMAX. Morto, o corpo fica
// MORTO tiques e o N dele sai em faíscas. Na fase: N ácaros (1 a 3), nascendo a pelo menos LONGE
// células do colêmbolo; morto um, outro nasce RENASCE tiques depois, longe do colêmbolo.
export const ACARO = Object.freeze({
  N: 2, LONGE: 360, RENASCE: 2700,
  AGUA_MAX: 2, CAIXA: 72, BUSCA: 7000, ROTA: 12,
  PATRULHA_V: 80, CACA_V: 300, BOTE_V: 768, FOGE_V: 340,
  VIBRA: [0, 72, 110, 130, 150], ENCOSTA: 12, EXPLO_SENTE: 3, NEMA_SENTE: 40,
  PATRULHA_R: 56, PATRULHA_T: 300, CHEGA: 14, TATEIA: 75, TATEIA_MIN: 14, ESQUECE: 240,
  TOQUE: 20, BOTE_T: 12, CONTATO: 10, BOTE_DANO: 1800, MORDE: 15, MORDE_DANO: 1200, RECUA: 36,
  PEGA_NEMA: 9, COME: 60, SACIADO: 900, SACIADO_NEMA: 240, N_COLEMBOLO: 8,
  VIDA_MAX: 10000, ACIDO_DANO: 140, FOGE: 120, FOGO_MATA: 40, FOGO_SENTE: 14, FOGO_CALOR: 8, MEDO: 900, MEDO_R: 44,
  EXPLO_ALCANCE: 384, EXPLO_EMPURRA: 10, EXPLO_SOBE: 300, EXPLO_DANO_MIN: 200, EXPLO_DANO: 12,
  ATORDOA: 60, G: 64, VMAX: 3072, MORTO: 150,
});

// E1 (Parte B) — fezes (fezes.js). Pelota de TAM × TAM células de matéria orgânica escura (CORES),
// solta no poro atrás e abaixo do bicho (cai pela física: no ar desce, na água boia). Cada célula leva
// EXS de exsudato (o carbono que acorda as bactérias quando molha: ALCA.EXS_ACORDA) e a pelota leva o N
// do bicho em amônio. O intestino enche (em 1/1024 de pelota) BASE por tique e mais o que ele come;
// cheio (1024), sai uma pelota, com pelo menos MIN tiques entre duas. Colêmbolo: BASE_COL, N_COL de N
// por pelota (entra no livro: vem do corpo dele). Ácaro: BASE_ACARO; comer o colêmbolo enche
// COME_COL, o nematoide COME_NEMA; o N sai do que ele guarda. Rabditídeo: só depois de comer
// (BOCADO_NEMA por bocado de bactérias), até N_NEMA do N dele, com MIN_NEMA tiques entre duas.
// O painel do mapa lembra as últimas LEMBRA pelotas. B2: a pelota do colêmbolo puxa COR_COMIDA/256
// para a cor do que ele comeu (o mais antigo no intestino) "(confirmar)".
export const FEZES = Object.freeze({
  TAM: 2, CORES: [[46, 34, 26], [38, 28, 22], [56, 42, 30], [42, 31, 24]], EXS: 40,
  MIN: 150, BASE_COL: 1, N_COL: 1, BASE_ACARO: 1, COME_COL: 3072, COME_NEMA: 1024,
  BOCADO_NEMA: 48, N_NEMA: 1, MIN_NEMA: 600, LEMBRA: 40, COR_COMIDA: 80,
});
// Superfície por material, para o colêmbolo (índice = M): 0 = não é sólido (ar, água, gás e as
// colônias do recife, que são vegetação e munição: ele passa por elas); 1 = áspera (anda e escala:
// agregado, raiz, coprólito, palha e matéria orgânica, argila seca, compactado, concreção); 2 = lisa
// ou solta (anda, não escala: areia, pedra, quartzo, calcário, superfosfato, gesso); 3 = escorrega
// (mucilagem, o corpo da minhoca; a argila molhada, acima de MUD_WATER, também, no código). Grão em
// queda não é chão (no código: COLEMBOLO.QUEDA_SONDA).
export const SUPERFICIE = Uint8Array.of(0, 2, 1, 1, 0, 2, 1, 1, 1, 1, 2, 0, 2, 2, 3, 1, 2, 0, 3);

// C1 — o clima (clima.js; docs/clima-c1.md, Parte A): a água entra (chuva) e sai (fundo da fase,
// evaporação, raiz que bebe, enxurrada). Licença: causa e direção verdadeiras; tempo, escala,
// intensidade e brilho do jogo.
// Dia: DIA tiques por dia de jogo (1 min a 30/s, a sugestão do handoff para testar; o B1 decide o
// ritmo). A partida começa no tique INICIO do dia (0 = meia-noite; DIA/4 = 6 h, o sol nasce; 3·DIA/4 =
// 18 h, o sol se põe) "(confirmar)". Chovendo, o céu nublado deixa NUBLADO/256 do sol (evaporação e luz).
// Chuvas (índice = tipo; 0 = sem chuva): nivel = o w.rain que o resto do motor já lê (o respingo do
// Fusarium a partir de CARGAS.RESPINGO_CHUVA; a argila que incha), taxa = gotas por tique a cada 1024
// colunas de céu, agua = água de cada gota (a garoa é fina), v e deriva = velocidade inicial e deriva
// lateral (/256 de célula por tique), duracao = tiques "(confirmar)".
// Solo: CC = a capacidade de campo (/256 da capacidade); acima dela a água desce. A fase nasce abaixo
// dela (a umidade de cada zona, FASE.UMIDO_*). A argila guarda no máximo P.MUD_WATER − 1 (acima disso
// vira lama).
// Fora da região ativa (a fase inteira fica na memória, mas só a região simula): as colunas são
// varridas uma vez a cada VARREDURA tiques; a água acima da CC desce PERCOLA[m]/256 do excesso por
// varredura (índice = M) e a que chega ao fundo sai. A chuva cai também ali (a mesma taxa por coluna);
// a superfície deixa entrar INFILTRA·CONDUCT[m]/256 por tique e o resto escorre (enxurrada).
// Borda de baixo da região: a água livre da última linha passa para fora PISO_LIVRE por tique e o
// solo acima da CC, PISO_SOLO/256 do excesso por tique (a água desce para a parte da fase fora da tela).
// Fundo da fase: as FUNDO linhas acima da pedra do fundo são o dreno (a água acima da CC sai,
// DRENA/256 do excesso por tique; a livre sai inteira) e o nitrato vai junto (lixiviado).
// Evaporação: na primeira célula de cada coluna, de cima (a superfície; a palha cobre o solo), sai 1
// de água com chance EVAP·sol/256² por tique (sol: 0 à noite, 256 ao meio-dia); NOITE/256 do pico à
// noite. Enxurrada: lâmina d'água na superfície com pelo menos ESCOA_MIN células de fundura escorre
// morro abaixo, para fora do corte: sai ESCOA de água por célula de lâmina acima do mínimo, por tique,
// com o que estiver dissolvido; sob a palha (há algo acima da lâmina), COBERTO/256 disso "(confirmar)".
// A lâmina é água no chão: de LAMINA linhas acima da superfície do gerador para baixo (a que empoça no
// alto da pilha de palha desce pelo fluido). A gota que cai sobre a pilha de palha molha o que guarda água e escorre por dentro dela.
// Raiz que bebe: a cada BEBE_PERIODO tiques, cada célula da zona dos pelos de cada ramo vivo (as
// últimas CARGAS.ZONA células do eixo, até 2 além do raio) com mais de MURCHA/256 da capacidade perde
// 1 de água (de dia; à noite com chance BEBE_NOITE/256); a lista das células da zona é refeita a cada
// ZONA_REFAZ tiques (a raiz cresce). Superfície: até SUP_FOLGA linhas abaixo da superfície do gerador
// (o relevo muda um pouco com a chuva e o cavar); o fundo de uma galeria aberta não é superfície.
// Umidade inicial da fase por ponto da safra (?safra=): multiplica (/256) a umidade que o gerador dá a
// cada zona; o solo encharcado (bolsão anóxico) fica como está. Sem ?safra=, a de sempre "(confirmar)".
// B1, roteiro de safra (na fase; o jogador não controla a chuva): os dias vêm em blocos de DIAS,
// sorteados pela semente. Em cada bloco, um veranico de VERANICO[0] a VERANICO[1] dias seguidos sem
// chuva e, fora dele, de CHUVOSOS[0] a CHUVOSOS[1] dias de chuva. O tipo sai pelos PESOS (índice =
// tipo; temporal raro); a chuva começa numa hora sorteada na janela HORAS[tipo] (em horas; a garoa de
// madrugada ou de manhã, a forte e o temporal à tarde, como as chuvas de convecção do verão no oeste do
// PR) e dura a duração do tipo. PRIMEIRO: o dia 0 (o da partida) é sem chuva, para o jogador começar.
// PREVISAO: quantos dias a faixa da tela mostra (hoje e os seguintes) "(confirmar)".
// Veranico longo (pedido do Marco, 08/12; no verão do oeste do PR eles existem): a cada dois blocos
// (16 dias), com chance LONGO_CHANCE/256, um veranico de LONGO[0] a LONGO[1] dias seguidos sem chuva
// dentro desses 16 dias (por cima das chuvas e do veranico curto deles), com um dia de chuva antes e
// um depois (a seca dura exatamente o sorteado; dois longos nunca se juntam); nunca nos dois primeiros
// blocos "(confirmar)". SECA_INICIO: a partida começa com no máximo esse tanto de dias sem chuva (os
// do roteiro antes dela), para o recife começar no normal "(confirmar)".
// B2/B3, a memória da chuva (o quanto o solo da fase está molhado pelo tempo, para quem responde ao
// tempo e não a uma célula: a minhoca que aparece, a anécica, a previsão). Vai de 0 a UMIDADE.MAX; a
// chuva soma CHUVA × nível do tipo por tique e o sol tira o sol do tique (0 a 256) por tique: uma
// chuva moderada deixa ~2/3 do máximo, que o sol leva em ~4 dias (a garoa, em ~1,5). A partida começa
// com INICIO/256 do máximo, multiplicado pelo ponto da safra (?safra=) "(confirmar)".
// Parte C, a água que já está no solo (LENCOL):
// - C2, o lençol. Abaixo do fundo da fase há um subsolo virtual que guarda até SUB de água por coluna;
//   a água que sai pelo fundo (o dreno e o fim das colunas de fora da região) entra nele, e ele drena
//   para o fundo do perfil SAI/65536 do que guarda por tique, mais SAI_LINHA por tique por linha
//   encharcada da fase (a carga d'água empurra). O que passa do cheio encharca a fase de baixo para
//   cima: a cada PERIODO tiques, até LINHAS linhas sobem (o solo vai ao máximo que guarda e os poros,
//   as galerias e as câmaras viram água livre: os lagos); quando o subsolo baixa FOLGA/256 do cheio, a
//   linha de cima volta (a água livre e o que o solo tem acima da capacidade de campo voltam para o
//   subsolo). O dreno do fundo sobe junto (fica logo acima do lençol). PROF: a fundura do subsolo em
//   células, só para mostrar o nível abaixo do fundo. ACAO: quantas linhas o botão de depuração sobe ou
//   desce "(confirmar)".
// - Fora da região, a água desce pela coluna: o solo fica só com o que cabe até a capacidade de campo
//   (os microporos); o resto passa, até PASSA[m]/256 por tique por célula (índice = M; 0 = sem limite:
//   os poros e as pedras). O que não passa fica em cima: encharca o solo e enche os poros de baixo para
//   cima (o lençol suspenso sobre o pé-de-grade, C4); se chegar à superfície, escorre (enxurrada).
// - O lençol suspenso: a água parada em cima do pé-de-grade (no direto, o pé fundo, FASE.PE_TOPO; no
//   convencional, o raso, logo abaixo da camada revolvida). Ele não tem subsolo: guarda a água que
//   chega em cima do pé (da coluna, fora da região; das FUNDO linhas acima dele, na região) e enche
//   linhas como o do fundo; o pé deixa passar PE[manejo]/256 por tique por coluna (0 = direto, 1 =
//   convencional) para o lençol do fundo. Quando o que guarda acaba, a linha de cima volta. A câmara ou a
//   galeria que entra no pé e fecha embaixo (até BOLSO linhas) é o fundo do lago: a primeira linha
//   enche esse bolso junto "(confirmar)".
// - C1, o começo: a partida simula de leve os DIAS dias do roteiro antes dela (a chuva que entra, o pé
//   que segura, o subsolo que enche e drena, a memória da chuva). Do resultado saem o subsolo e o
//   lençol do começo (os lagos do fundo, se a semana foi de chuva), a água suspensa sobre o pé e a
//   umidade da matriz: abaixo da camada de superfície (que nasce seca, para o torrão estourar), o solo
//   do horizonte A fica entre A_SECO/256 da capacidade de campo (depois de muitos dias sem chuva) e a
//   capacidade de campo (logo depois da chuva); do pé para baixo, na capacidade de campo; vezes o ponto
//   da safra "(confirmar)".
// - C3: nas duas colunas da borda da fase a água livre sai para os lados, LATERAL por tique por célula
//   (a lavoura continua dos dois lados); a lâmina que escorre (ao menos EROSAO_MIN de fundura) leva, com
//   chance EROSAO/256 por tique, a partícula fina solta embaixo dela (matéria orgânica ou argila; não
//   a palha), só nas EROSAO_PROF primeiras linhas do solo (raspa a casca, não cava): a célula vira
//   água, com a água que tinha "(confirmar)".
export const CLIMA = Object.freeze({
  DIA: 1800, INICIO: 540, NUBLADO: 26,
  CHUVAS: [
    null,
    { nome: 'garoa', nivel: 1, taxa: 3, agua: 48, v: 420, deriva: 150, duracao: 1800 },
    { nome: 'moderada', nivel: 4, taxa: 5, agua: 240, v: 1100, deriva: 100, duracao: 1350 },
    { nome: 'forte', nivel: 8, taxa: 10, agua: 240, v: 1400, deriva: 90, duracao: 900 },
    { nome: 'temporal', nivel: 12, taxa: 15, agua: 240, v: 1600, deriva: 70, duracao: 1200 },
  ],
  CC: 192, VARREDURA: 32, INFILTRA: 96,
  PERCOLA: Uint8Array.of(0, 220, 60, 140, 0, 0, 24, 0, 150, 150, 0, 0, 0, 0, 0, 0, 0, 0, 0),
  PISO_LIVRE: 24, PISO_SOLO: 64, FUNDO: 8, DRENA: 96,
  EVAP: 96, NOITE: 8, ESCOA_MIN: 2, ESCOA: 2, COBERTO: 64, LAMINA: 6,
  BEBE_PERIODO: 15, MURCHA: 64, BEBE_NOITE: 40, ZONA_REFAZ: 120, SUP_FOLGA: 8,
  SAFRA: { V0: 300, V2: 256, V4: 240, R1: 210, R3: 185, R5: 160, R7: 140, R9: 120 },
  ROTEIRO: Object.freeze({
    DIAS: 8, VERANICO: [3, 4], CHUVOSOS: [2, 4], PESOS: [0, 3, 4, 2, 1], LONGO: [6, 12], LONGO_CHANCE: 128,
    HORAS: [null, [3, 10], [8, 18], [13, 19], [14, 20]], PRIMEIRO: true, PREVISAO: 5,
  }),
  UMIDADE: Object.freeze({ MAX: 1 << 20, CHUVA: 128, INICIO: 128 }), SECA_INICIO: 2,
  LENCOL: Object.freeze({
    PASSA: Uint16Array.of(0, 2048, 384, 1024, 0, 0, 192, 0, 768, 768, 0, 0, 0, 0, 0, 0, 0, 0, 0),
    SUB: 400, SAI: 6, SAI_LINHA: 2, PROF: 240, PERIODO: 15, LINHAS: 4, FOLGA: 48,
    PE: [96, 32], DIAS: 8, A_SECO: 176, LATERAL: 24, EROSAO: 2, EROSAO_MIN: 3, EROSAO_PROF: 2, ACAO: 20, BOLSO: 16,
  }),
});

// Lago vivo (fase da água; aprovado pelo Marco em 11/12/2026): o nematoide caçador do Lote 28
// (cacador.js), a defesa do colêmbolo, o sangue, as algas e o que muda quando a água escoa. Velocidades
// em 1/256 de célula por tique (30 tiques por segundo); tempos em tiques.
// CACADOR: o grupo do braço oeste tem GRUPO[0] a GRUPO[1] caçadores a até GRUPO_R células do meio;
// o corpo do lago, CORPO[0] a CORPO[1] (pela semente); todos a pelo menos FUNDO células da superfície
// e FOLGA de qualquer coisa que não seja água. Em repouso nada em laço (raio LACO[0] a LACO[1]) a
// NADA_V, sem passar de LONGE células de casa. Sente o colêmbolo na água pela vibração do ácaro
// (ACARO.VIBRA; nadando conta como passo); boiando parado, só a até SENTE_PARADO. Vai até ele a
// CACA_V (gira até GIRO_CACA por tique, em 1/1024 de volta) e, a ARRANCA células do ponto livre do
// casco, dá a arrancada a ARRANCADA_V, por até ARRANCADA_T tiques; errou (ou PRESO tiques sem chegar
// mais perto: parede no caminho): DESCANSA tiques sem caçar.
// Gruda pelo dente num dos MAX pontos do casco (barriga e lados, na elipse de PONTO_RX × PONTO_RY em
// volta do centro, de PONTO_A0 graus a 180 − PONTO_A0, ao menos PONTO_DIST células — em quadras — um do
// outro): até MAX grudados (o Marco viu até 8 no teste; quanto mais, maior o dano). Cada
// grudado: a linha d'água sobe PESO_BOIA células d'água no casco, o empuxo perde PESO_EMPUXO/256 e o
// nado PESO_NADO/256; suga SUGA de integridade por tique. Com AFUNDA ou mais, afunda (desce AFUNDA_V).
// Grudado sem água a até 2 células: em SECA tiques seca e cai (SECANDO tiques caindo, gravidade G, e some).
// O corpo (no desenho) vai pelo caminho da cabeça: RASTRO pontos, um a cada RASTRO_PASSO (quadras,
// 1/256); ao nascer, NASCE tiques de laço já feitos. Luz só no intestino: LUZ_COR, LUZ_FORCA, LUZ_RAIO, respirando a RESPIRA_V.
export const LAGO_VIVO = Object.freeze({
  CACADOR: Object.freeze({
    GRUPO: [6, 10], GRUPO_R: 22, CORPO: [2, 4], FUNDO: 6, FOLGA: 3,
    LACO: [8, 18], NADA_V: 77, LONGE: 40, SENTE_PARADO: 20,
    CACA_V: 110, GIRO_CACA: 24, ARRANCA: 14, ARRANCADA_V: 290, ARRANCADA_T: 15, DESCANSA: 90, PRESO: 45,
    PONTO_RX: 12, PONTO_RY: 6, PONTO_A0: -30, PONTO_DIST: 5, MAX: 8,
    PESO_BOIA: 4, PESO_EMPUXO: 56, PESO_NADO: 40, SUGA: 2, AFUNDA: 4, AFUNDA_V: 120,
    SECA: 150, SECANDO: 48, G: 24, RASTRO: 28, RASTRO_PASSO: 384, NASCE: 90,
    LUZ_COR: [255, 160, 90], LUZ_FORCA: 0.45, LUZ_RAIO: 9, RESPIRA_V: 1.6,
  }),
  // DEFESA do colêmbolo contra os grudados. Limpar (V ou o botão, segurado, fora d'água): a perninha
  // derruba um grudado a cada LIMPA tiques. Muda de emergência (X ou o botão): solta a pele com todos
  // os grudados; a pele fica PELE tiques no lugar e os caçadores a até PELE_ATRAI células dela vão para
  // ela em vez do colêmbolo; custa o ar do plastrão e só se muda de novo depois de MUDA_ESPERA tiques.
  // O tiro de ar mata (estoura) os caçadores livres a até o raio da explosão; os grudados ficam. A carga
  // de profundidade estoura também quando encosta num bicho (a até ESPOLETA células do corpo dele).
  DEFESA: Object.freeze({ LIMPA: 12, PELE: 180, PELE_ATRAI: 60, MUDA_ESPERA: 600, ESPOLETA: 2 }),
  // SANGUE (src/sim/sangue.js; só desenho, não é o ácido). Estouro: GOTAS_CACADOR ou GOTAS_ACARO
  // gotas, num leque de ±LEQUE rad para longe da explosão (±LEQUE_SOLTO em volta de "para cima" sem
  // explosão), a GOTA_V (1/256 de célula por tique), com GOTA_Q de líquido cada; gravidade G, teto
  // V_MAX. Batida: borrão de BORRAO células (a força cai BORRAO_CAI por célula) e PINGOS pingos. No
  // chão: célula cheia com CHEIO; acima de FILME espalha para o lado; a poça junta até POCA cheias de
  // fundo; marca o chão até FUNDO células para dentro (força MARCA_CHAO, caindo). Rampa e parede: fio
  // de FIO por vez (na parede, a cada ESCORRE tiques), marca MARCA_FIO. Teto: uma gota de GOTA_TETO a
  // cada ~PINGA tiques. Some: líquido em VIDA (30 s), marca em MARCA (3 min), nuvem em NUVEM (10 s; a
  // nuvem leva NUVEM_Q vezes a quantidade da gota, freia NUVEM_ARRASTO/256 por tique, vai com
  // NUVEM_LEVA/256 da corrente e se abre até NUVEM_R células). Cor: caçador vermelho vivo com brilho
  // fraco (BRILHO), ácaro âmbar. O líquido é um vermelho puro e escuro (COR_*): com luz forte o canal
  // vermelho não estoura e não vira rosa. A mancha tem cor própria, cereja mais clara (MANCHA_*), com
  // alfa até MARCA_ALFA; molhada (até MOLHADA tiques, 10 s) ela ainda é o vermelho vivo e seca para o
  // cereja; SECA_COR escurece o líquido no fim da vida.
  // Sem halo: o líquido não mancha a pedra enquanto anda; a marca fica onde ele secou e nas BATIDA
  // primeiras células da batida. Na parede e no teto o líquido deixa MOLHADO de rastro (o filete que
  // fica); a gota no ar é desenhada com o rastro do último tique.
  // A marca é pontilhada (como no Noita): FALHA das células não pega; das que pegam, CHEIO_P vão com a
  // força cheia (vermelho) e o resto com PONTO_MIN dela (rosado), em dois tons e não em degradê.
  // Escorrido (o filete do print, que desce pela face do sólido, a parede vista de frente): ESC_P das
  // gotas que batem no chão ou na parede e ESC_POCA das células da poça começam um, de ESC_LEN células
  // (mais comprido com mais sangue), crescendo uma célula a cada ESC_PASSO tiques, com força ESC_COR
  // (a ponta mais clara); o da batida sai inclinado pela direção da gota (ESC_DESVIO) e cai. Ficam a
  // ESC_VAO colunas uns dos outros (juntos viravam borrão) e, molhados, são desenhados com o vermelho
  // vivo do líquido por cima da pedra; secando (MOLHADA), viram a mancha cereja.
  // Forma do filete: até ESC_LARG células de largura no alto (mais sangue, mais largo), afinando até 1
  // na ponta; a cada célula, ESC_SERPENTE de chance de passar uma coluna para o lado (ESC_VIRA de
  // trocar de lado); cruzando outro filete, seguem juntos e ele engrossa.
  SANGUE: Object.freeze({
    GOTAS_CACADOR: 60, GOTAS_ACARO: 120, LEQUE: 1.0, LEQUE_SOLTO: 1.5, GOTA_V: [90, 330], GOTA_Q: [6, 12],
    G: 22, V_MAX: 1024, BORRAO: [2, 6], BORRAO_CAI: 28, PINGOS: [1, 3],
    CHEIO: 24, FILME: 12, POCA: 3, FUNDO: 10, MARCA_CHAO: 200, MARCA_FIO: 190, FIO: 3, ESCORRE: 5, MOLHADO: 2, BATIDA: 2,
    ESC_P: 0.4, ESC_POCA: 0.3, ESC_VAO: 4, ESC_LEN: [4, 18], ESC_LARG: 3, ESC_SERPENTE: 0.35, ESC_VIRA: 0.25, ESC_DESVIO: 128, ESC_PASSO: 3, ESC_COR: 230, FALHA: 0.45, PONTO_MIN: 0.35, CHEIO_P: 0.55,
    ESCORRE_DENTRO: 6,
    PINGA: 18, GOTA_TETO: 2, VIDA: 900, MARCA: 5400, NUVEM: 300, NUVEM_Q: 6, NUVEM_ARRASTO: 220,
    NUVEM_LEVA: 200, NUVEM_R: 6,
    COR_CACADOR: [150, 4, 6], COR_ACARO: [170, 96, 14], MANCHA_CACADOR: [150, 44, 52], MANCHA_ACARO: [168, 112, 52], BRILHO: 0.08, SECA_COR: 0.6, MARCA_ALFA: 0.9, MOLHADA: 300,
  }),
});
