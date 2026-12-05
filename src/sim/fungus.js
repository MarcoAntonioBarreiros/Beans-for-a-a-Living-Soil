import { M,P,CAP } from './params.js';
import { hash } from './rng.js';
import { HEADING } from './swarm.js';

export const HYPHA=0, TIP=1, STOPPED=2;
const around=[[0,0],[0,1],[-1,0],[1,0],[0,-1]];

// Fungo filamentoso: uma rede de hifas fora da grade, um nó por célula, como o grafo da raiz mas
// sem ocupar o material. Nasce de um esporo que está perto de alimento (matéria orgânica ou
// raiz) e explora o solo em todas as direções, inclusive seco, até FUNGUS_RANGE células do
// alimento mais próximo, contadas ao longo da rede. Cola o grão de areia em que está (deixa EPS)
// e leva água do trecho mais úmido para o mais seco.
export class Fungus {
  constructor() {
    const n=P.FUNGUS_MAX;
    this.x=new Int32Array(n);this.y=new Int32Array(n);this.pai=new Int32Array(n);
    this.dir=new Uint8Array(n);this.dist=new Uint8Array(n);this.estado=new Uint8Array(n);
    this.count=0;this.at=new Map();this.tips=[];this.spare=[];this.spores=[];
  }
  food(w,x,y) {
    for(let k=0;k<around.length;k++) {
      const nx=x+around[k][0], ny=y+around[k][1];
      if(!w.inside(nx,ny)) continue;
      const m=w.mat[w.index(nx,ny)];
      if(m===M.ORGANICA || m===M.RAIZ) return true;
    }
    return false;
  }
  // A hifa passa por qualquer solo, poro ou água; não entra em pedra nem na camada compactada,
  // não sobe acima da superfície e não cruza outra hifa.
  passable(w,x,y) {
    if(!w.inside(x,y) || y<P.SURFACE || x<=0 || x>=w.width-1 || this.at.has(y*w.width+x)) return false;
    const m=w.mat[w.index(x,y)];
    return m!==M.PEDRA && m!==M.COMPACTADO;
  }
  // Quantas células com hifa há a até 2 células daqui. A ponta só avança para onde há pouca:
  // é isso que mantém a rede em fios separados, e não num tapete.
  crowd(w,x,y) {
    let n=0;
    for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) if(this.at.has((y+dy)*w.width+x+dx)) n++;
    return n;
  }
  near(w,x,y) {
    for(let k=0;k<around.length;k++) if(this.at.has((y+around[k][1])*w.width+x+around[k][0])) return true;
    return false;
  }
  add(w,x,y,parent,dir) {
    const id=this.count++;
    this.x[id]=x;this.y[id]=y;this.pai[id]=parent;this.dir[id]=dir;this.estado[id]=TIP;
    this.dist[id]=this.food(w,x,y) ? 0 : Math.min(255,(parent<0 ? 0 : this.dist[parent])+1);
    this.at.set(y*w.width+x,id);
    w.touch(x,y);
    return id;
  }
  // Deixa um esporo. Ele só germina quando há alimento a até FUNGUS_SMELL células.
  inoculate(w,x,y) {
    if(this.spores.length>=P.FUNGUS_SPORES || !w.inside(x,y) || y<P.SURFACE || !CAP[w.mat[w.index(x,y)]]) return false;
    for(const s of this.spores) if(Math.abs(s.x-x)+Math.abs(s.y-y)<P.FUNGUS_SPACE) return false;
    this.spores.push({x,y,born:-1});
    w.touch(x,y);
    return true;
  }
  germinate(w,spore) {
    let fed=false;
    const r=P.FUNGUS_SMELL;
    for(let dy=-r;dy<=r && !fed;dy++) for(let dx=-r;dx<=r;dx++)
      if(this.food(w,spore.x+dx,spore.y+dy)){fed=true;break;}
    if(!fed || this.count+3>P.FUNGUS_MAX || !this.passable(w,spore.x,spore.y)) return;
    spore.born=w.tick;
    const first=hash(w.seed,w.tick,spore.y*w.width+spore.x,50)&7;
    const origin=this.add(w,spore.x,spore.y,-1,first);
    this.estado[origin]=HYPHA;
    // Três hifas saem do esporo, em rumos afastados.
    for(const turn of [0,3,5]) {
      const d=(first+turn)&7, nx=spore.x+HEADING[d][0], ny=spore.y+HEADING[d][1];
      if(this.passable(w,nx,ny)) this.tips.push(this.add(w,nx,ny,origin,d));
    }
  }
  grow(w) {
    const old=this.tips, next=this.spare;
    next.length=0;
    let active=old.length;
    for(const id of old) {
      const x=this.x[id], y=this.y[id];
      if(!w.inside(x,y)){next.push(id);continue;}
      w.quiet[w.chunkAt(x,y)]=0;
      if(this.dist[id]>=P.FUNGUS_RANGE || this.count>=P.FUNGUS_MAX){this.estado[id]=STOPPED;active--;continue;}
      let dir=-1, best=-1;
      for(const turn of [0,-1,1,-2,2]) {
        const d=(this.dir[id]+turn)&7;
        const cx=x+HEADING[d][0], cy=y+HEADING[d][1];
        if(!this.passable(w,cx,cy) || this.crowd(w,cx,cy)>P.FUNGUS_CROWD) continue;
        const rank=(turn ? turn&1 ? P.FUNGUS_STRAIGHT>>1 : 0 : P.FUNGUS_STRAIGHT)+hash(w.seed,w.tick,id*8+d,52)%P.FUNGUS_NOISE;
        if(rank>best){best=rank;dir=d;}
      }
      if(dir<0){this.estado[id]=STOPPED;active--;continue;}
      this.estado[id]=HYPHA;
      next.push(this.add(w,x+HEADING[dir][0],y+HEADING[dir][1],id,dir));
      // Ramificação: uma hifa nova sai de lado, em ângulo reto com a que continua.
      const h=hash(w.seed,w.tick,id,51);
      if(active<P.FUNGUS_TIPS && h%P.FUNGUS_BRANCH===0 && this.count<P.FUNGUS_MAX) {
        const d=(dir+((h>>>8)&1 ? 2 : 6))&7, nx=x+HEADING[d][0], ny=y+HEADING[d][1];
        if(this.passable(w,nx,ny) && this.crowd(w,nx,ny)<=P.FUNGUS_CROWD+1){next.push(this.add(w,nx,ny,id,d));active++;}
      }
    }
    this.spare=old;this.tips=next;
  }
  // Cola e água: a hifa deixa EPS no grão em que está e passa água entre nós ligados, do mais
  // úmido para o mais seco.
  serve(w) {
    for(let id=0;id<this.count;id++) {
      const x=this.x[id], y=this.y[id];
      if(!w.inside(x,y)) continue;
      const here=w.index(x,y), soil=w.mat[here];
      if((soil===M.AREIA || soil===M.AGREGADO) && w.bio.eps(here)<P.FUNGUS_GLUE){w.bio.definirEps(here,P.FUNGUS_GLUE);w.touch(x,y);}
      const parent=this.pai[id];
      if(parent<0 || !w.inside(this.x[parent],this.y[parent])) continue;
      const i=w.index(x,y), j=w.index(this.x[parent],this.y[parent]), a=CAP[w.mat[i]], b=CAP[w.mat[j]];
      if(!a || !b) continue;
      const gradient=w.wat[i]*b-w.wat[j]*a;
      const from=gradient>0 ? i : j, to=gradient>0 ? j : i;
      const amount=Math.min(P.FUNGUS_FLOW,Math.floor(Math.abs(gradient)/(a+b)),(gradient>0 ? b : a)-w.wat[to]);
      if(amount<=0) continue;
      w.wat[from]-=amount;w.wat[to]+=amount;
      w.touch(x,y);w.touch(this.x[parent],this.y[parent]);
    }
  }
  run(w) {
    if(w.tick%P.FUNGUS_PERIOD===0) {
      for(const spore of this.spores) if(spore.born<0 && w.inside(spore.x,spore.y)) this.germinate(w,spore);
      this.grow(w);
    }
    if(w.tick%P.FUNGUS_CYCLE===0) this.serve(w);
  }
}
