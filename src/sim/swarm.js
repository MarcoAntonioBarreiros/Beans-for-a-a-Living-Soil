import { M,P,AVAIL } from './params.js';
import { hash } from './rng.js';
import { substrate,wetEnough } from './bio.js';

export const HEADING=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];

// Enxame: as células móveis do Bacillus, uma por agente, fora da grade. Nadam onde há água,
// procuram raiz jovem e matéria orgânica, aderem e viram biomassa da colônia (camada biológica);
// sem energia ou no seco, deixam um esporo na célula. A colônia madura junto à raiz solta
// agentes novos (ver `Colony`). Tudo inteiro e por hash: a mesma semente repete o mesmo enxame.
export class Swarm {
  constructor(w) {
    const n=P.SWARM_MAX;
    this.x=new Int32Array(n);this.y=new Int32Array(n);
    this.dir=new Uint8Array(n);this.energy=new Uint8Array(n);this.age=new Uint8Array(n);this.count=0;
    // Tique da última soltura em cada célula da região: uma célula móvel por célula e por tique,
    // mesmo com pinceladas sobrepostas.
    this.stamp=new Int32Array(w.maxAw*w.maxAh);
  }
  // Nada-se em água livre e em solo com água disponível a partir de SWARM_WET.
  swimmable(w,x,y) {
    if(!w.inside(x,y)) return false;
    const i=w.index(x,y), m=w.mat[i];
    return m===M.AGUA || (AVAIL[m]>0 && w.wat[i]*255>=P.SWARM_WET*AVAIL[m]);
  }
  // Solta uma célula móvel. Em poro vazio, pedra ou parede não há onde ficar.
  release(w,x,y) {
    if(this.count>=P.SWARM_MAX || !w.inside(x,y)) return false;
    const m=w.mat[w.index(x,y)], cell=(y-w.ay)*w.aw+x-w.ax;
    if((m!==M.AGUA && !AVAIL[m]) || this.stamp[cell]===w.tick) return false;
    this.stamp[cell]=w.tick;
    const a=this.count++;
    this.x[a]=x;this.y[a]=y;this.energy[a]=P.SWARM_ENERGY;this.age[a]=0;
    this.dir[a]=hash(w.seed,w.tick,y*w.width+x,30)&7;
    return true;
  }
  remove(a) {
    const last=--this.count;
    this.x[a]=this.x[last];this.y[a]=this.y[last];this.dir[a]=this.dir[last];
    this.energy[a]=this.energy[last];this.age[a]=this.age[last];
  }
  // A célula para de nadar e fica na grade: soma biomassa à colônia do lugar.
  deposit(w,x,y,amount) {
    const i=w.index(x,y);
    if(!AVAIL[w.mat[i]]) return;
    w.bio.definir(i,1,Math.min(255,Math.max(amount,w.bio.intensidade(i)+(w.bio.intensidade(i)?amount:0))));
    w.touch(x,y);
  }
  scent(w,root,x,y) {
    return w.inside(x,y) && AVAIL[w.mat[w.index(x,y)]] ? substrate(w,root,x,y) : 0;
  }
  run(w,root) {
    if(w.tick%P.SWARM_PERIOD) return;
    for(let a=this.count-1;a>=0;a--) {
      const x=this.x[a], y=this.y[a];
      if(!w.inside(x,y)) continue;
      w.quiet[w.chunkAt(x,y)]=0;
      const i=w.index(x,y);
      // Em poro vazio a célula cai até pousar.
      if(w.mat[i]===M.AR){if(w.inside(x,y+1))this.y[a]=y+1;continue;}
      if(!this.swimmable(w,x,y)){this.deposit(w,x,y,P.BIO_SEED);this.remove(a);continue;}
      const food=this.scent(w,root,x,y), h=hash(w.seed,w.tick,a,31);
      if(this.age[a]<255) this.age[a]++;
      if(food && wetEnough(w,i)) {
        // Adesão, depois de nadar um pouco: na hora em lugar ainda vazio; em lugar já colonizado,
        // só às vezes e até o teto dele.
        const here=w.bio.intensidade(i);
        if(this.age[a]>P.SWARM_GRACE && (!here || (here<food && h%P.SWARM_SETTLE===0))) {
          this.deposit(w,x,y,P.SWARM_BIOMASS);this.remove(a);continue;
        }
        this.energy[a]=P.SWARM_ENERGY;
      } else if(--this.energy[a]===0){this.deposit(w,x,y,P.BIO_SEED);this.remove(a);continue;}
      // Corrida e tombo: de vez em quando troca de rumo, para o lado que cheira melhor.
      let dir=this.dir[a];
      if((h>>>3)%P.SWARM_TUMBLE===0) {
        let best=-1;
        const first=(h>>>8)&7;
        for(let k=0;k<8;k++) {
          const d=(first+k)&7, half=P.SWARM_SMELL>>1;
          const value=this.scent(w,root,x+HEADING[d][0]*half,y+HEADING[d][1]*half)
            +this.scent(w,root,x+HEADING[d][0]*P.SWARM_SMELL,y+HEADING[d][1]*P.SWARM_SMELL);
          if(value>best){best=value;dir=d;}
        }
      }
      const nx=x+HEADING[dir][0], ny=y+HEADING[dir][1];
      if(this.swimmable(w,nx,ny)){this.x[a]=nx;this.y[a]=ny;}
      else dir=(h>>>12)&7;
      this.dir[a]=dir;
    }
  }
}
