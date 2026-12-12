import { P, M } from './params.js';
import { Actions } from './actions.js';
import { Physics } from './materials.js';
import { Water, paint } from './water.js';
import { Root } from './root.js';
import { Colony } from './bio.js';
import { Swarm } from './swarm.js';
import { Worms } from './worm.js';
import { Fungus } from './fungus.js';
import { Fluids } from './fluid.js';
import { Particles } from './particles.js';
import { Reactions } from './reacoes.js';
import { Anoxia } from './anoxia.js';
import { Recife } from './recife.js';
import { RecifeAgua } from './recife-agua.js';
import { Minhocas } from './minhoca.js';
import { Raizes, clonarRaizes } from './raizviva.js';
import { acaoP1 } from './bancada-p1.js';
import { Nematoides, BACTERIVORO, pontoDoCorpo } from './nematoide.js';
import { Cacadores } from './cacador.js';
import { Sangue } from './sangue.js';
import { Argila } from './argila.js';
import { Colembolo } from './colembolo.js';
import { Cargas } from './cargas.js';
import { FusarioGaleria } from './fusario.js';
import { Alca } from './alca.js';
import { Protozoarios, CISTO, AMEBA } from './protozoarios.js';
import { Acaros } from './acaro.js';
import { Fezes } from './fezes.js';
import { Clima } from './clima.js';
import { Desenho } from './desenho.js';
import { CLIMA, RAIZ_P1, FASE_AGUA } from './params.js';

// Fase da água: o colêmbolo começa no chão da Entrada, ao lado do abrigo (a oeste do meio dela).
function inicioDaAgua(w, fase) {
  // No chão da câmara da Entrada: a coluna com chão mais perto do centro (não a boca de um corredor
  // que desce do chão dela).
  const e = fase.nos.E;
  for (let d = 0; d <= e.rx; d++) for (const x of [e.x - d, e.x + d]) {
    let y = e.y;
    if (w.mat[w.index(x, y)] !== M.AR) continue;
    while (y < e.y + e.ry + 8 && w.mat[w.index(x, y + 1)] === M.AR) y++;
    if (y < e.y + e.ry + 8) return { x, y: y - 6 };
  }
  return { x: e.x, y: e.y };
}
// Os cistos de protozoário no chão da bacia (fase da água): encistados, esperando a água.
function cistosDaAgua(w, fase) {
  const p = new Protozoarios(w, { lista: fase.cistos });
  for (const c of p.lista) { c.estado = CISTO; c.cisto = 256; if (c.tipo === AMEBA) p.encolher(c); }
  return p;
}

export class Simulation {
  constructor(world, withRoot=true) {
    this.world = world;
    this.actions = new Actions();
    this.physics = new Physics(world);
    this.water = new Water(world);
    this.root = withRoot ? new Root(world) : null;
    this.colony = new Colony(world);
    this.swarm = new Swarm(world);
    this.worms = new Worms();
    this.fungus = new Fungus();
    // Fluidos do M2 só quando o mundo os pede (cena pintada).
    this.fluids = world.fluid ? new Fluids(world) : null;
    // Partículas livres (M3), também só com os fluidos: respingo, explosão, chuva em gotas, lançador.
    this.particles = world.fluid ? (world.parts = new Particles(world)) : null;
    // Escala de lançador v2: partículas só de desenho, à parte (desenho.js; nunca escrevem o mundo).
    if (this.particles) world.desenho = new Desenho();
    // Reações (M4), pela tabela de reacoes.js.
    this.reactions = this.particles ? new Reactions(world, this.particles) : null;
    if (this.reactions) this.reactions.air = this.fluids?.air ?? null;
    // J2: a matéria orgânica encharcada e sem ar vira gás aos poucos (bolsões anóxicos).
    this.anoxia = this.reactions ? new Anoxia(world, this.reactions, world.g4?.anoxicas ?? null) : null;
    // Recife do solo (G3, fase gerada): micélio, Fusarium e mixomiceto mudam durante a partida. J2:
    // existe sempre que há partículas (o pedaço de Fusarium que cai longe vira colônia nova).
    this.recife = world.recifeDados ? new Recife(world.recifeDados) : this.particles ? new Recife(null) : null;
    // C1 (B3): o recife responde à água (só com clima).
    this.recifeAgua = this.recife ? new RecifeAgua() : null;
    // G4 (fase gerada): minhocas em escala real (a endógica e a anécica), no lugar da minhoca antiga.
    // Fase da água (?cena=agua): nada de minhoca nem clima; a raiz vem crescida do gerador, parada.
    const agua = world.g4?.agua ? world.g4.fase : null;
    this.minhocas = world.g4 && !agua ? new Minhocas(world, world.g4) : null;
    // G4: a raiz viva (ramos morrem e viram canal), os nematoides e a argila que incha com a chuva.
    // P1: a raiz da planta cresce pela ponta; a partida começa no dia da safra, com ela já desse tamanho.
    this.raizes = agua ? clonarRaizes(agua.raizesProntas, { podreT: FASE_AGUA.PODRE_T, podrePasso: FASE_AGUA.PODRE_PASSO }) : world.g4?.raizesVivas ? new Raizes(world, world.g4.raizesVivas, this.minhocas?.endogica?.dir ?? 0,
      { dia: world.g4.dia ?? RAIZ_P1.DIA_SAFRA[world.g4.safra] ?? RAIZ_P1.DIA_PADRAO }) : null;
    this.nematoides = agua ? new Nematoides(world, this.raizes, { lista: agua.j2 }) : world.g4 ? new Nematoides(world, this.raizes) : null;
    this.argila = world.g4?.rede && !agua ? new Argila(world, world.g4) : null;
    // J1 (fase gerada): o colêmbolo do jogador. As entradas chegam como ações 'COL'; as explosões
    // avisam o colêmbolo no mesmo tique (ele é arremessado e se fere).
    this.colembolo = null;
    if (agua) this.colocarColembolo(inicioDaAgua(world, agua));
    else if (world.g4) this.colocarColembolo();
    // J2 (Parte B): as cargas biológicas que o colêmbolo deposita (cargas.js). As partículas avisam
    // quando uma célula de colônia sai da grade e onde ela pousa.
    this.cargas = this.particles ? new Cargas(world) : null;
    if (this.cargas) { this.particles.vida = this.cargas; this.cargas.recife = this.recife; this.cargas.raizes = this.raizes; }
    // Lote 26: o Fusarium da fase da água cresce da câmara-mãe pela galeria até a lateral (fusario.js).
    this.fusario = agua?.fusario ? new FusarioGaleria(agua.fusario, world) : null;
    if (this.fusario) this.fusario.raizes = this.raizes;
    // Lago vivo: os nematoides caçadores do lago (cacador.js).
    this.cacadores = agua?.cacadores ? new Cacadores(world, { lista: agua.cacadores, funcao: agua.funcao }) : null;
    if (this.cacadores) this.cacadores.colembolo = this.colembolo;
    // E1: a alça microbiana (exsudato, bactérias, N) e os protozoários (na fase, perto das raízes).
    this.alca = this.particles ? new Alca(world) : null;
    this.protozoarios = agua ? cistosDaAgua(world, agua) : world.g4 ? new Protozoarios(world, { fase: true, raizes: this.raizes }) : null;
    // E1 (Parte B): as fezes (de quem tem intestino) e, na fase, os ácaros predadores, longe do colêmbolo.
    this.fezes = this.particles ? new Fezes() : null;
    const c = this.colembolo;
    this.acaros = agua && this.particles ? new Acaros(world, { lista: agua.acaros }) : world.g4 && this.particles ? new Acaros(world, { fase: true, longe: c ? { x: c.cx, y: c.cy } : null }) : null;
    // C1: o clima (chuva com tipo e duração, a água que sai, dia e noite). Na fase: chove do céu, o
    // dreno são as CLIMA.FUNDO linhas acima da pedra do fundo, e a parte de fora da região é varrida
    // devagar (clima.js). Nas bancadas do C1, pela Simulation.bancada.
    const fim = world.top + world.height - 1;
    const umidade = (CLIMA.UMIDADE.INICIO * (CLIMA.SAFRA[world.g4?.safra] ?? 256)) >> 8;
    // Parte C: o lençol do fundo sobe até a base do pé-de-grade; o suspenso fica sobre o pé (no
    // convencional, o raso, logo abaixo da camada revolvida).
    let suspenso = null;
    if (world.g4) {
      const fx = world.g4.faixas, conv = world.g4.manejo === 'convencional', piso = new Int16Array(world.width);
      for (let x = 0; x < world.width; x++) piso[x] = conv ? fx.superficie[x] + fx.supProf[x] : fx.peTopo[x];
      suspenso = { piso, passa: CLIMA.LENCOL.PE[conv ? 1 : 0] };
    }
    if (agua) for (const i of agua.bacterias) world.bio.definir(i, 1, P.BIO_SEED);
    this.clima = world.g4 && !agua ? new Clima(world, { fase: true, roteiro: true, umidade, sup: world.g4.faixas.superficie, fundo: [fim - CLIMA.FUNDO, fim - 1],
      lencol: { alto: world.g4.faixas.peBase }, suspenso }) : null;
    // Parte C: a partida começa com a semana de antes (a matriz úmida, o subsolo e o lençol).
    this.clima?.comecar(world);
    this.ligarAlca();
    // A explosão avisa, no mesmo tique, quem reage a ela: o colêmbolo (arremessado, ferido), os
    // nematoides (arremessados) e as minhocas (recuam).
    if (this.particles) this.particles.aoExplodir = (x, y, e, r) => {
      this.colembolo?.explosao(x, y, e, r); this.nematoides?.explosao(x, y, e, r); this.minhocas?.explosao(x, y, e, r);
      this.acaros?.explosao(x, y, e, r); this.cacadores?.explosao(x, y, e, r);
    };
    // Lago vivo (Defesa): a carga de profundidade estoura ao encostar num bicho (não no colêmbolo).
    if (this.particles) this.particles.tocaBicho = (x, y) => !!this.cacadores?.encosta(x, y) || this.bichoEm(x, y, false);
    // O ar simulado é uma grade da região ativa: quando a região anda (fase gerada), ele anda junto.
    world.moved = (dx, dy) => this.fluids?.air?.shift(dx, dy);
    world.resized = (left, top) => this.fluids?.air?.relayout(world, left, top);
    // Inocular solta células móveis; a minhoca nasce onde o pincel começa.
    // CHUVA chega uma vez por ação, com a intensidade no raio.
    // FOCO (fase gerada): a região ativa vai para onde a câmera está; entra como ação, reproduzível.
    // REGIAO (fase gerada): a região ativa passa a ter x × y células (cresce com o zoom da câmera).
    // FERIDA (bancada do J2): a célula de raiz (x, y) ganha a ferida que o J2 do nematoide deixa.
    // C1: CLIMA (tipo, duração e colunas na ação) começa ou para uma chuva; HORA põe a hora do dia em
    // x; com o clima, a CHUVA antiga (o controle de gotas) vira chuva sem fim do tipo mais perto.
    // Parte C (depuração e bancada): LENCOL sobe (x > 0) ou desce (x < 0) x linhas agora o lençol do
    // fundo (y = 0) ou o suspenso (y = 1).
    // Parte B (depuração e bancada): UMIDADE põe a memória da chuva em x/256; SECA põe x dias seguidos
    // sem chuva (o recife desbota, encolhe e chega ao extremo por eles); ENDOGICA chama a
    // minhoca endógica agora (o evento, sem esperar a chuva; dir e alt: o lado e a altura da entrada).
    // B2b: MINHOCA_TESTE põe um estímulo perto da minhoca (tipo: ACIDO_CABECA, ACIDO_CAUDA, EXPLOSAO,
    // FOGO, VIBRA, ESTIMULOS; minhoca.js, Minhocas.teste). P1 (bancada da P1): tipo AGUA (o solo inteiro
    // para x/256 da capacidade), RIZOBIO e FERIR (na lateral mais perto de x, y), FUSARIUM (nas feridas);
    // bancada-p1.js, acaoP1.
    this.paint = (w,tool,x,y,raio,action) => tool==='FOCO' ? (w.fx=x|0, w.fy=y|0) : tool==='REGIAO' ? w.resize(x|0, y|0) : tool==='LANCAR' ? this.particles?.launch(w,x,y,action.vx|0,action.vy|0,action.carga|0)
      : tool==='COL' ? this.colembolo?.comando(action,w)
      : tool==='CLIMA' ? this.clima?.comando(w,action) : tool==='HORA' ? this.clima?.porHora(w,x|0)
      : tool==='LENCOL' ? (y ? this.clima?.suspenso : this.clima?.lencol)?.mexer(w,this.clima,x|0)
      : tool==='UMIDADE' ? this.clima?.porUmidade(x|0) : tool==='SECA' ? this.clima?.porDias(w,x|0) : tool==='ENDOGICA' ? this.minhocas?.chamar(w,action.dir|0,action.alt ?? -1,action.avanco|0)
      : tool==='MINHOCA_TESTE' ? this.minhocas?.teste(w,action.tipo)
      : tool==='P1' ? acaoP1(this,w,action)
      : tool==='CHUVA' && this.clima ? this.clima.manual(w,raio|0)
      : this.alca?.pincel(w,tool,x,y) ? true : this.pastador(w,tool,x,y) ? true
      : tool==='FERIDA' ? (w.inside(x,y) && w.mat[w.index(x,y)]===M.RAIZ && this.raizes?.feridas.add(w.index(x,y)))
      : tool==='CHUVA' ? (w.rain=Math.max(0,Math.min(P.RAIN_MAX,raio|0)))
      : tool==='INOCULAR' ? this.swarm.release(w,x,y)
      : tool==='FOGO' ? this.reactions?.light(w,x,y)
      : tool==='MINHOCA' ? this.worms.spawn(w,x,y) : tool==='FUNGO' ? this.fungus.inoculate(w,x,y) : paint(w,tool,x,y);
  }
  // Põe o colêmbolo no mundo (na fase, ao lado de um bioporo; nos testes, em {x, y} de qualquer cena
  // com fluidos).
  colocarColembolo(op = {}) {
    if (!this.particles) return null;
    this.colembolo = new Colembolo(this.world, op);
    this.ligarAlca();
    return this.colembolo;
  }
  // E1: quem guarda N e a quem a alça avisa. Parte B: quem solta fezes e quem o ácaro caça.
  ligarAlca() {
    if (this.cacadores) this.cacadores.colembolo = this.colembolo;
    // C1: a raiz viva bebe.
    if (this.clima) this.clima.raizes = this.clima.semRaiz ? null : this.raizes;
    // P1: a raiz que cresce espera onde há um bicho (nunca prende ninguém dentro dela); a minhoca quebra
    // as finas e não passa pelas grossas.
    if (this.raizes) this.raizes.ocupado = (x, y) => this.bichoEm(x, y);
    if (this.minhocas) this.minhocas.raizes = this.raizes;
    // B2: o pontinho de colônia que cai do colêmbolo começa colônia no recife.
    if (this.colembolo) this.colembolo.recife = this.recife;
    if (this.minhocas) { this.minhocas.recife = this.recife; this.minhocas.anoxia = this.anoxia; }
    if (this.fezes) {
      this.fezes.corpos = () => this.acaros ? (this.colembolo ? [this.colembolo, ...this.acaros.corpos()] : this.acaros.corpos()) : this.colembolo ? [this.colembolo] : [];
      if (this.colembolo) this.colembolo.fezes = this.fezes;
      if (this.nematoides) this.nematoides.fezes = this.fezes;
    }
    if (this.acaros) { this.acaros.colembolo = this.colembolo; this.acaros.nematoides = this.nematoides; this.acaros.fezes = this.fezes; this.acaros.alca = this.alca; }
    // Lago vivo, Parte 3: o sangue de quem estoura (caçador e ácaro).
    if (this.acaros || this.cacadores) {
      this.sangue ??= new Sangue(this.world);
      if (this.acaros) this.acaros.sangue = this.sangue;
      if (this.cacadores) this.cacadores.sangue = this.sangue;
    }
    if (!this.alca) return;
    this.colony.alca = this.alca;
    this.alca.raizes = this.raizes;
    if (this.nematoides) this.nematoides.alca = this.alca;
    if (this.protozoarios) this.protozoarios.alca = this.alca;
    this.alca.pastadores = [this.protozoarios, this.nematoides, this.acaros].filter(Boolean);
  }
  // P1: algum bicho em (x, y) (ou perto o bastante para a célula ser do corpo dele)?
  bichoEm(x, y, colembolo = true) {
    const c = this.colembolo, B = RAIZ_P1.BICHO;
    if (colembolo && c && Math.abs(c.cx - x) <= B.COLEMBOLO && Math.abs(c.cy - y) <= B.COLEMBOLO) return true;
    for (const n of this.nematoides?.lista ?? []) if (Math.abs(n.x - x) < 40 && Math.abs(n.y - y) < 40 && pontoDoCorpo(n, x, y)[2] <= B.NEMATOIDE ** 2) return true;
    for (const p of this.protozoarios?.lista ?? []) if (Math.abs(p.x - x) <= B.PROTOZOARIO && Math.abs(p.y - y) <= B.PROTOZOARIO) return true;
    for (const a of this.acaros?.lista ?? []) if (Math.abs((a.x >> 8) - x) <= B.ACARO && Math.abs((a.y >> 8) - y) <= B.ACARO) return true;
    return false;
  }
  // Pincéis da bancada do E1 que põem um pastador em (x, y), num poro (um por pincelada: nada se já há
  // um do mesmo tipo a até 6 células). Parte B: ACARO põe um ácaro na posição boa mais perto (nada se
  // já há um a até 16 células).
  pastador(w, tool, x, y) {
    if (tool === 'ACARO') {
      if (!w.inside(x, y)) return true;
      if (this.acaros?.lista.some(a => Math.abs((a.x >> 8) - x) <= 16 && Math.abs((a.y >> 8) - y) <= 16)) return true;
      this.acaros ??= new Acaros(w, { lista: [] });
      this.acaros.novo(w, x, y);
      this.ligarAlca();
      return true;
    }
    const tipos = { AMEBA: 0, CILIADO: 1, TESTACEA: 2 };
    if (!(tool in tipos) && tool !== 'RABDITIDEO') return false;
    if (!w.inside(x, y) || (w.mat[w.index(x, y)] !== M.AR && w.mat[w.index(x, y)] !== M.AGUA)) return true;
    const lista = tool === 'RABDITIDEO' ? this.nematoides?.lista : this.protozoarios?.lista;
    if (lista?.some(o => (tool === 'RABDITIDEO' ? o.tipo === BACTERIVORO : o.tipo === tipos[tool]) && Math.abs(o.x - x) <= 6 && Math.abs(o.y - y) <= 6)) return true;
    if (tool === 'RABDITIDEO') {
      this.nematoides ??= new Nematoides(w, this.raizes, { lista: [] });
      this.nematoides.novo(w, BACTERIVORO, x, y);
    } else {
      this.protozoarios ??= new Protozoarios(w, { lista: [] });
      this.protozoarios.novo(w, tipos[tool], x, y);
    }
    this.ligarAlca();
    return true;
  }
  // Bancada (?cena=j2, ?cena=e1): o que a cena pintada não traz e o experimento pede. b.raizes: ramos
  // de raiz viva (nenhum morre sozinho); b.feridas: células de raiz já feridas por nematoide;
  // b.crescem: colônias do recife que crescem (como as da fase); b.colembolo: {x, y} do colêmbolo do
  // jogador. E1: b.nematoides e b.protozoarios ([{tipo, x, y}]); b.drenos (ralos: {x0, x1, y0, y1});
  // b.depositadas (colônias de carga já agindo: {especie, sol, celulas: [[x, y]]}). Parte B: b.acaros
  // ([{x, y}]).
  bancada(b) {
    const w = this.world;
    if (b.raizes) {
      // P1: b.raizes pode ser o plano da planta que cresce ({ plano }); b.raizOp: dia, sup, fundo, agenda.
      this.raizes = new Raizes(w, b.raizes, 0, { semAgenda: true, ...(b.raizOp ?? {}) });
      if (this.cargas) this.cargas.raizes = this.raizes;
      for (const i of b.feridas ?? []) this.raizes.feridas.add(i);
    }
    if (b.crescem && this.recife) for (const c of b.crescem) this.recife.colonias.push({ ...c, celulas: c.celulas.slice(), pontas: (c.pontas ?? []).map(p => ({ ...p })), vivo: true });
    if (b.colembolo) this.colocarColembolo(b.colembolo);
    if (b.nematoides) this.nematoides = new Nematoides(w, this.raizes, { lista: b.nematoides });
    if (b.protozoarios) this.protozoarios = new Protozoarios(w, { lista: b.protozoarios });
    if (b.acaros) this.acaros = new Acaros(w, { lista: b.acaros });
    if (b.drenos && this.alca) this.alca.drenos = b.drenos.map(d => ({ ...d, n: 0, agua: 0 }));
    // C1: b.clima = opções do clima da bancada (ralos, hora, sup; semRaiz: a raiz não bebe).
    if (b.clima) { this.clima = new Clima(w, b.clima); this.clima.semRaiz = !!b.clima.semRaiz; }
    // C1 (B2b): a minhoca reagindo (b.minhocas: os dados do G4 da cena; a endógica vem pela ação ENDOGICA).
    if (b.minhocas) { this.minhocas = new Minhocas(w, b.minhocas); this.minhocas.recife = this.recife; this.minhocas.anoxia = this.anoxia; }
    if (b.depositadas && this.cargas) for (const d of b.depositadas) {
      const c = this.cargas.nova(w, d.especie, d.sol ?? 255, 'descarga');
      c.lado = d.lado;
      for (const [x, y] of d.celulas) this.cargas.por(w, c, x, y);
    }
    this.ligarAlca();
  }
  step() {
    const w = this.world;
    w.tick++;
    this.actions.apply(w, this.paint);
    w.place(w.fx, w.fy);
    this.physics.run(w);
    this.clima?.chover(w);
    this.fluids?.run(w);
    this.particles?.run(w);
    w.desenho?.run(w);
    this.reactions?.run(w);
    this.anoxia?.run(w);
    this.water.run(w);
    this.clima?.run(w);
    this.root?.run(w);
    this.swarm.run(w,this.root);
    this.fungus.run(w);
    this.colony.run(w,this.root,this.swarm,this.fungus);
    this.worms.run(w);
    this.recife?.run(w);
    this.recifeAgua?.run(w, this.recife);
    this.minhocas?.run(w);
    this.raizes?.run(w);
    this.argila?.run(w);
    this.nematoides?.run(w);
    this.protozoarios?.run(w);
    this.alca?.run(w);
    this.cargas?.run(w);
    this.fusario?.run(w);
    this.cacadores?.run(w);
    this.colembolo?.run(w);
    this.acaros?.run(w);
    this.sangue?.run(w);
    w.account();
  }
}

export class Clock {
  constructor(step) {
    this.step = step;
    this.paused = false;
    this.credit = this.dropped = 0;
  }
  advance(microseconds) {
    if (this.paused) return 0;
    this.credit += microseconds * P.TICK_HZ;
    const due = Math.floor(this.credit / 1000000);
    this.credit %= 1000000;
    const count = Math.min(due, P.MAX_SUBSTEPS);
    this.dropped += due - count;
    for (let i = 0; i < count; i++) this.step();
    return count;
  }
  pause(value) {
    this.paused = value;
    this.credit = 0;
  }
  single() { if (this.paused) this.step(); }
}
