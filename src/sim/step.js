import { P } from './params.js';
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
import { Minhocas } from './minhoca.js';
import { Raizes } from './raizviva.js';
import { Nematoides } from './nematoide.js';
import { Argila } from './argila.js';
import { Colembolo } from './colembolo.js';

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
    // Reações (M4), pela tabela de reacoes.js.
    this.reactions = this.particles ? new Reactions(world, this.particles) : null;
    if (this.reactions) this.reactions.air = this.fluids?.air ?? null;
    // J2: a matéria orgânica encharcada e sem ar vira gás aos poucos (bolsões anóxicos).
    this.anoxia = this.reactions ? new Anoxia(world, this.reactions, world.g4?.anoxicas ?? null) : null;
    // Recife do solo (G3, fase gerada): micélio, Fusarium e mixomiceto mudam durante a partida.
    this.recife = world.recifeDados ? new Recife(world.recifeDados) : null;
    // G4 (fase gerada): minhocas em escala real (a endógica e a anécica), no lugar da minhoca antiga.
    this.minhocas = world.g4 ? new Minhocas(world, world.g4) : null;
    // G4: a raiz viva (ramos morrem e viram canal), os nematoides e a argila que incha com a chuva.
    this.raizes = world.g4?.raizesVivas ? new Raizes(world, world.g4.raizesVivas, this.minhocas?.endogica?.dir ?? 0) : null;
    this.nematoides = world.g4 ? new Nematoides(world, this.raizes) : null;
    this.argila = world.g4?.rede ? new Argila(world, world.g4) : null;
    // J1 (fase gerada): o colêmbolo do jogador. As entradas chegam como ações 'COL'; as explosões
    // avisam o colêmbolo no mesmo tique (ele é arremessado e se fere).
    this.colembolo = null;
    if (world.g4) this.colocarColembolo();
    // O ar simulado é uma grade da região ativa: quando a região anda (fase gerada), ele anda junto.
    world.moved = (dx, dy) => this.fluids?.air?.shift(dx, dy);
    world.resized = (left, top) => this.fluids?.air?.relayout(world, left, top);
    // Inocular solta células móveis; a minhoca nasce onde o pincel começa.
    // CHUVA chega uma vez por ação, com a intensidade no raio.
    // FOCO (fase gerada): a região ativa vai para onde a câmera está; entra como ação, reproduzível.
    // REGIAO (fase gerada): a região ativa passa a ter x × y células (cresce com o zoom da câmera).
    this.paint = (w,tool,x,y,raio,action) => tool==='FOCO' ? (w.fx=x|0, w.fy=y|0) : tool==='REGIAO' ? w.resize(x|0, y|0) : tool==='LANCAR' ? this.particles?.launch(w,x,y,action.vx|0,action.vy|0,action.carga|0)
      : tool==='COL' ? this.colembolo?.comando(action)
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
    this.particles.aoExplodir = (x, y, e, r) => this.colembolo.explosao(x, y, e, r);
    return this.colembolo;
  }
  step() {
    const w = this.world;
    w.tick++;
    this.actions.apply(w, this.paint);
    w.place(w.fx, w.fy);
    this.physics.run(w);
    this.fluids?.run(w);
    this.particles?.run(w);
    this.reactions?.run(w);
    this.anoxia?.run(w);
    this.water.run(w);
    this.root?.run(w);
    this.swarm.run(w,this.root);
    this.fungus.run(w);
    this.colony.run(w,this.root,this.swarm,this.fungus);
    this.worms.run(w);
    this.recife?.run(w);
    this.minhocas?.run(w);
    this.raizes?.run(w);
    this.argila?.run(w);
    this.nematoides?.run(w);
    this.colembolo?.run(w);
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
