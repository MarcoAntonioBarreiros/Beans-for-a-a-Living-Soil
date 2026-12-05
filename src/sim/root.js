import { M,P,AVAIL,PERMEABILITY } from './params.js';
import { hash } from './rng.js';
import { transform } from './water.js';

export const INTERNAL=0, ACTIVE=1, PAUSED=2;
const offsets=[[0,1],[-1,1],[1,1],[-1,0],[1,0]];
const NOWHERE={x:-1,y:-1};

function humidity(w,x,y) {
  let sum=0, n=0;
  for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
    if(!w.inside(x+dx,y+dy)) continue;
    const i=w.index(x+dx,y+dy), ref=AVAIL[w.mat[i]];
    if(ref){sum+=Math.min(255,Math.floor(w.wat[i]*255/ref));n++;}
  }
  return n ? Math.floor(sum/n) : 0;
}

export class Root {
  constructor(w,x=w.width>>1,y=P.SURFACE) {
    this.x=[];this.y=[];this.pai=[];this.segmento=[];this.ordem=[];
    this.tiqueNascimento=[];this.estado=[];this.due=[];this.at=new Map();
    // Rumo do ramo (-1, 0, +1), células desde a origem do ramo, comprimento final do ramo
    // (0 = sem limite) e células desde a última ramificação do eixo.
    this.lado=[];this.comprimento=[];this.alvo=[];this.intervalo=[];
    // Lado do último ramo emitido pelo eixo: o próximo tende a sair do lado oposto.
    this.ultimo=[];
    // Nós de eixo por ordem (0 = principal, 1 = lateral), na ordem de criação, e até onde
    // cada estágio de engrossamento já percorreu cada lista.
    this.tips=[];this.eixo=[];this.ramo=[];this.eixos=[this.eixo,this.ramo];this.grossura=[[],[]];this.nextSegment=1;
    this.avanco=w.tick;
    this.tips.push(this.add(w,x,y,-1,0,0,P.ROOT_FAST,0,0,0,0));
    this.eixo.push(this.tips[0]);
  }
  add(w,x,y,parent,segment,order,delay,side,length,target,gap) {
    const id=this.x.length;
    this.x.push(x);this.y.push(y);this.pai.push(parent);
    this.segmento.push(segment);this.ordem.push(order);this.tiqueNascimento.push(w.tick);
    this.estado.push(ACTIVE);this.due.push(w.tick+delay);
    this.lado.push(side);this.comprimento.push(length);this.alvo.push(target);this.intervalo.push(gap);
    this.ultimo.push(parent<0 ? 0 : this.ultimo[parent]);
    this.at.set(y*w.width+x,id);
    transform(w,x,y,M.RAIZ);
    return id;
  }
  // Peso da direção para o ápice `id`. O ramo lateral sai em diagonal para o seu lado e
  // perde esse desvio aos poucos, até descer como a raiz principal.
  weight(w,id,dx,dy,branch) {
    if(branch) return dx ? P.DIR_DIAGONAL+P.LATERAL_WEIGHT+(dx===-this.ultimo[id] ? P.BRANCH_ALTERNATE : 0) : P.DIR_DOWN;
    if(!dx) return P.DIR_DOWN;
    const side=this.lado[id];
    if(!side) {
      if(!dy) return P.DIR_SIDE;
      // O eixo serpenteia: a cada trecho de ROOT_MEANDER células, pende para um lado ou segue reto.
      const drift=hash(w.seed,Math.floor(this.y[id]/P.ROOT_MEANDER),this.segmento[id]&1,11)%3-1;
      return dx===drift ? P.DIR_DOWN : P.DIR_DIAGONAL;
    }
    if(dx!==side) return P.DIR_BACK;
    if(!dy) return P.DIR_SIDE+P.LATERAL_WEIGHT;
    const spent=Math.floor(P.LATERAL_WEIGHT*this.comprimento[id]/this.alvo[id]);
    return P.DIR_DIAGONAL+Math.max(0,P.LATERAL_WEIGHT-spent);
  }
  // Há barreira física embaixo do nó: pedra, compactado, o limite da região ou raiz demais
  // para atravessar. Solo seco não é barreira.
  barred(w,id) {
    let x=this.x[id], y=this.y[id]+1;
    for(let hop=0;hop<P.ROOT_CROSS && w.inside(x,y) && w.mat[w.index(x,y)]===M.RAIZ;hop++) y++;
    return !w.inside(x,y) || !PERMEABILITY[w.mat[w.index(x,y)]];
  }
  // Com `exclude`, escolhe a primeira célula de um ramo novo: só abaixo ou nas diagonais, e
  // nunca embaixo da raiz principal. Só o eixo principal corre de lado, e só sobre barreira
  // física; diante de solo seco ele pausa. O ramo lateral sempre pausa. Raízes se cruzam: a
  // ponta atravessa até ROOT_CROSS células de raiz.
  best(w,id,exclude=null) {
    const x=this.x[id],y=this.y[id], branch=exclude!==null;
    let best=null, score=-1;
    let openBelow=false;
    for(let k=0;k<offsets.length;k++) {
      const [dx,dy]=offsets[k];
      if(!dy && (openBelow || branch || this.ordem[id] || !this.barred(w,id))) break;
      if(branch && !dx && !this.ordem[id]) continue;
      let nx=x+dx, ny=y+dy;
      for(let hop=0;hop<P.ROOT_CROSS && w.inside(nx,ny) && w.mat[w.index(nx,ny)]===M.RAIZ;hop++) {
        nx+=dx;ny+=dy;
      }
      if(branch && nx===exclude.x && ny===exclude.y) continue;
      if(!w.inside(nx,ny)) continue;
      const m=w.mat[w.index(nx,ny)], permeability=PERMEABILITY[m];
      if(!permeability) continue;
      // Poro e água livre são passagem franca; o limiar de secura vale para o solo.
      const wet=m===M.AR || m===M.AGUA ? 255 : humidity(w,nx,ny);
      if(wet<P.ROOT_DRY) continue;
      if(dy) openBelow=true;
      const noise=hash(w.seed,w.tick,ny*w.width+nx,8)%P.ROOT_NOISE;
      const rank=this.weight(w,id,dx,dy,branch)*permeability*wet+noise;
      if(rank>score){score=rank;best={x:nx,y:ny,wet,m};}
    }
    return best;
  }
  extend(w,id,c,segment,order,side,length,target,gap) {
    const delay=P.ROOT_FAST+Math.floor((255-c.wet)*P.ROOT_DELAY/255)
      +(c.m===M.ARGILA?P.CLAY_DELAY:0)+order*P.ROOT_ORDER_DELAY;
    const node=this.add(w,c.x,c.y,id,segment,order,delay,side,length,target,gap);
    if(order<2) this.eixos[order].push(node);
    return node;
  }
  // A raiz engrossa com a idade, por hierarquia: o eixo principal chega a ROOT_GIRTH_AXIS
  // células de cada lado, o lateral de 1ª ordem a ROOT_GIRTH_LATERAL, a radicela fica com uma
  // célula. Cada estágio acrescenta uma célula, alternando os lados, de dentro para fora; assim
  // a raiz afina em direção à ponta. A célula nova é um nó interno, filho do nó do eixo e da
  // mesma idade. O trecho que corre deitado sobre uma barreira engrossa para cima.
  thicken(w) {
    for(let order=0;order<2;order++) {
      const list=this.eixos[order], cursors=this.grossura[order];
      const stages=2*(order ? P.ROOT_GIRTH_LATERAL : P.ROOT_GIRTH_AXIS);
      for(let stage=0;stage<stages;stage++) {
        const age=(stage+1)*P.ROOT_THICK_STEP*(order+1), reach=(stage>>1)+1, sign=stage&1 ? -1 : 1;
        while((cursors[stage]??0)<list.length) {
          const id=list[cursors[stage]??0];
          if(w.tick-this.tiqueNascimento[id]<age) break;
          cursors[stage]=(cursors[stage]??0)+1;
          const x=this.x[id], y=this.y[id];
          // Ponta parada não engrossa: a célula ao lado é a saída dela.
          if(this.estado[id]!==INTERNAL || !w.inside(x,y)) continue;
          const parent=this.pai[id], flat=parent>=0 && this.y[parent]===y;
          const nx=flat ? x : x+sign*reach, ny=flat ? y-stage-1 : y;
          // Só cresce encostada no que já é raiz, para não deixar célula solta além de uma pedra.
          const ix=flat ? x : x+sign*(reach-1), iy=flat ? y-stage : y;
          if(!w.inside(nx,ny) || !PERMEABILITY[w.mat[w.index(nx,ny)]]) continue;
          if(w.mat[w.index(ix,iy)]!==M.RAIZ) continue;
          const node=this.add(w,nx,ny,id,this.segmento[id],order,0,0,0,0,0);
          this.estado[node]=INTERNAL;
          this.tiqueNascimento[node]=this.tiqueNascimento[id];
        }
      }
    }
  }
  // Eixo principal parado em barreira por ROOT_REROUTE tiques: um ápice novo de ordem 0 nasce do
  // nó do eixo mais próximo da ponta que ainda tenha saída. A ponta parada continua viva.
  reroute(w) {
    if(w.tick-this.avanco<P.ROOT_REROUTE) return;
    this.avanco=w.tick;
    // Só vale para ponta parada em barreira: ponta nova diante de solo seco pararia igual.
    let waiting=0, barred=false;
    for(const id of this.tips)
      if(!this.ordem[id] && this.estado[id]===PAUSED && w.inside(this.x[id],this.y[id])) {
        waiting++;
        if(this.barred(w,id)) barred=true;
      }
    if(!barred || waiting>=P.ROOT_LEADERS) return;
    for(let k=this.eixo.length-1,n=0;k>=0 && n<P.ROOT_REROUTE_SPAN;k--,n++) {
      const id=this.eixo[k];
      if(this.estado[id]!==INTERNAL || !w.inside(this.x[id],this.y[id])) continue;
      const c=this.best(w,id,NOWHERE);
      if(!c) continue;
      this.tips.push(this.extend(w,id,c,this.nextSegment++,0,0,0,0,0));
      return;
    }
  }
  run(w) {
    // O teto vale para os ápices que crescem ao mesmo tempo, dentro da região ativa.
    let active=0;
    for(const id of this.tips)
      if(this.estado[id]===ACTIVE && w.inside(this.x[id],this.y[id])) active++;
    const count=this.tips.length;
    let finished=0;
    for(let t=0;t<count;t++){
      const id=this.tips[t], x=this.x[id], y=this.y[id];
      if(!w.inside(x,y)) continue;
      w.quiet[w.chunkAt(x,y)]=0;
      if(w.tick<this.due[id]) continue;
      const c=this.best(w,id);
      if(!c){this.estado[id]=PAUSED;this.due[id]=w.tick+P.ROOT_RETRY;continue;}
      const order=this.ordem[id];
      let side=null;
      if(order<P.BRANCH_MAX_ORDER && this.intervalo[id]>=P.BRANCH_GAP && active<P.MAX_APICES) {
        const chance=(P.BRANCH_BASE+c.wet+(c.m===M.ORGANICA?P.BRANCH_ORGANIC:0))>>(order*P.BRANCH_ORDER_SHIFT);
        if(hash(w.seed,w.tick,id,9)%P.BRANCH_SCALE<chance) side=this.best(w,id,c);
      }
      this.estado[id]=INTERNAL;
      if(!order) this.avanco=w.tick;
      const next=this.extend(w,id,c,side?this.nextSegment++:this.segmento[id],order,
        this.lado[id],this.comprimento[id]+1,this.alvo[id],side?0:this.intervalo[id]+1);
      if(this.alvo[next] && this.comprimento[next]>=this.alvo[next]) {
        // O ramo completou o comprimento: a ponta vira nó interno e libera a vaga.
        this.estado[next]=INTERNAL;this.tips[t]=-1;finished++;
      } else this.tips[t]=next;
      if(side) {
        this.ultimo[next]=Math.sign(side.x-x);
        const reach=(P.LATERAL_MIN+hash(w.seed,w.tick,id,10)%P.LATERAL_VAR)>>(order*P.LATERAL_ORDER_SHIFT);
        this.tips.push(this.extend(w,id,side,this.nextSegment++,order+1,side.x-x,1,Math.max(2,reach),0));
        active++;
      }
    }
    if(finished) {
      let kept=0;
      for(let t=0;t<this.tips.length;t++) if(this.tips[t]>=0) this.tips[kept++]=this.tips[t];
      this.tips.length=kept;
    }
    this.reroute(w);
    this.thicken(w);
    let focus=this.tips[0];
    for(const id of this.tips) {
      const eligible=this.estado[id]===ACTIVE, current=this.estado[focus]===ACTIVE;
      if((eligible && !current) || (eligible===current &&
          (this.y[id]>this.y[focus] || (this.y[id]===this.y[focus] && id<focus)))) focus=id;
    }
    w.fx=this.x[focus];w.fy=this.y[focus];
  }
}
