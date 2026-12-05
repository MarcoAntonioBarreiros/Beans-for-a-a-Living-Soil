import { M,P,CAP,PERMEABILITY } from './params.js';
import { hash } from './rng.js';
import { transform } from './water.js';

export const INTERNAL=0, ACTIVE=1, PAUSED=2;
const offsets=[[0,1],[-1,1],[1,1],[-1,0],[1,0]];

function humidity(w,x,y) {
  let sum=0, n=0;
  for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
    if(!w.inside(x+dx,y+dy)) continue;
    const i=w.index(x+dx,y+dy), cap=CAP[w.mat[i]];
    if(cap){sum+=Math.min(255,Math.floor(w.wat[i]*255/cap));n++;}
  }
  return n ? Math.floor(sum/n) : 0;
}

export class Root {
  constructor(w,x=w.width>>1,y=P.SURFACE) {
    this.x=[];this.y=[];this.pai=[];this.segmento=[];this.ordem=[];
    this.tiqueNascimento=[];this.estado=[];this.due=[];this.at=new Map();
    this.tips=[];this.nextSegment=1;
    const base=this.add(w,x,y,-1,0,0,P.ROOT_FAST);
    this.tips.push(base);
  }
  add(w,x,y,parent,segment,order,delay) {
    const id=this.x.length;
    this.x.push(x);this.y.push(y);this.pai.push(parent);
    this.segmento.push(segment);this.ordem.push(order);this.tiqueNascimento.push(w.tick);
    this.estado.push(ACTIVE);this.due.push(w.tick+delay);
    this.at.set(y*w.width+x,id);
    transform(w,x,y,M.RAIZ);
    return id;
  }
  best(w,id,lateral=false,exclude=null) {
    const x=this.x[id],y=this.y[id];
    let best=null, score=-1;
    let openBelow=false;
    for(let k=0;k<offsets.length;k++) {
      const [dx,dy]=offsets[k];
      if(!dy && openBelow) break;
      const nx=x+dx, ny=y+dy;
      if(exclude && nx===exclude.x && ny===exclude.y) continue;
      if(!w.inside(nx,ny)) continue;
      const m=w.mat[w.index(nx,ny)], permeability=PERMEABILITY[m];
      if(!permeability) continue;
      const wet=humidity(w,nx,ny);
      if(wet<P.ROOT_DRY) continue;
      if(dy) openBelow=true;
      const direction=(dx ? (dy ? P.DIR_DIAGONAL : P.DIR_SIDE) : P.DIR_DOWN)
        + (dx && (lateral || this.ordem[id]) ? P.LATERAL_WEIGHT : 0);
      const noise=hash(w.seed,w.tick,ny*w.width+nx,8)%P.ROOT_NOISE;
      const rank=direction*permeability*wet+noise;
      if(rank>score){score=rank;best={x:nx,y:ny,wet,m};}
    }
    return best;
  }
  extend(w,id,c,segment,order) {
    const delay=P.ROOT_FAST+Math.floor((255-c.wet)*P.ROOT_DELAY/255)+(c.m===M.ARGILA?P.CLAY_DELAY:0);
    return this.add(w,c.x,c.y,id,segment,order,delay);
  }
  run(w) {
    const count=this.tips.length;
    for(let t=0;t<count;t++){
      const id=this.tips[t], x=this.x[id], y=this.y[id];
      if(!w.inside(x,y)) continue;
      w.quiet[w.chunkAt(x,y)]=0;
      if(w.tick<this.due[id]) continue;
      const c=this.best(w,id);
      if(!c){this.estado[id]=PAUSED;this.due[id]=w.tick+P.ROOT_RETRY;continue;}
      this.estado[id]=INTERNAL;
      const chance=P.BRANCH_BASE+c.wet+(c.m===M.ORGANICA?P.BRANCH_ORGANIC:0);
      const fork=this.tips.length<P.MAX_APICES && hash(w.seed,w.tick,id,9)%P.BRANCH_SCALE<chance;
      const side=fork ? this.best(w,id,true,c) : null;
      this.tips[t]=this.extend(w,id,c,side?this.nextSegment++:this.segmento[id],this.ordem[id]);
      if(side) this.tips.push(this.extend(w,id,side,this.nextSegment++,this.ordem[id]+1));
    }
    let focus=this.tips[0];
    for(const id of this.tips) {
      const eligible=this.estado[id]===ACTIVE, current=this.estado[focus]===ACTIVE;
      if((eligible && !current) || (eligible===current &&
          (this.y[id]>this.y[focus] || (this.y[id]===this.y[focus] && id<focus)))) focus=id;
    }
    w.fx=this.x[focus];w.fy=this.y[focus];
  }
}
