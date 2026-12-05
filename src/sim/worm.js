import { M,P } from './params.js';
import { hash } from './rng.js';
import { transform } from './water.js';
import { HEADING } from './swarm.js';

// Minhoca: agente móvel fora da grade. A cabeça avança uma célula por passo e abre a galeria na
// grade de verdade: come o solo à frente (vira poro) e reveste a parede com coprólito, que é
// firme e não desaba. Não come pedra nem raiz, evita água livre e atravessa a camada compactada. O corpo
// é o caminho recente da cabeça; só o render o desenha.
export class Worms {
  constructor() { this.list=[]; }
  spawn(w,x,y) {
    if(this.list.length>=P.WORM_MAX || !this.fits(w,x,y)) return false;
    for(const o of this.list) if(Math.abs(o.x-x)+Math.abs(o.y-y)<P.WORM_SPACE) return false;
    const worm={id:this.list.length,x,y,dir:hash(w.seed,w.tick,y*w.width+x,40)&7,
      pathX:new Int32Array(P.WORM_LENGTH),pathY:new Int32Array(P.WORM_LENGTH),steps:0,spin:0,until:0};
    this.list.push(worm);
    this.advance(w,worm,x,y);
    return true;
  }
  // A cabeça cabe aqui: dentro da região, longe das paredes do mundo e fundo o bastante para o
  // teto da galeria não abrir na superfície.
  fits(w,x,y) {
    const r=P.WORM_RADIUS+P.WORM_LINING+1;
    return w.inside(x-r,y-r) && w.inside(x+r,y+r) && y>=P.SURFACE+P.WORM_DEPTH && x>r && x<w.width-1-r;
  }
  // Quanto vale seguir no rumo `dir`: -1 se há pedra, água ou borda à frente.
  ahead(w,x,y,dir) {
    let total=0;
    for(let reach=P.WORM_PROBE>>1;reach<=P.WORM_PROBE;reach+=P.WORM_PROBE>>1) {
      const px=x+HEADING[dir][0]*reach, py=y+HEADING[dir][1]*reach;
      if(!this.fits(w,px,py)) return -1;
      const i=w.index(px,py), m=w.mat[i];
      if(m===M.PEDRA || m===M.AGUA) return -1;
      total+=P.WORM_FOOD+(w.wat[i]>>3)
        +(m===M.ORGANICA ? P.WORM_FOOD : m===M.RAIZ || m===M.AR ? -P.WORM_FOOD : 0);
    }
    return total;
  }
  advance(w,worm,x,y) {
    worm.x=x;worm.y=y;
    worm.pathX[worm.steps%P.WORM_LENGTH]=x;worm.pathY[worm.steps%P.WORM_LENGTH]=y;worm.steps++;
    // A parede tem WORM_LINING células de espessura: com uma só, a areia escorre pelos cantos.
    const r=P.WORM_RADIUS, open=r*r+r, reach=r+P.WORM_LINING, wall=reach*reach+reach;
    for(let dy=-reach;dy<=reach;dy++) for(let dx=-reach;dx<=reach;dx++) {
      const d=dx*dx+dy*dy, cx=x+dx, cy=y+dy;
      if(d>wall || !w.inside(cx,cy) || cx<=0 || cx>=w.width-1) continue;
      const i=w.index(cx,cy), m=w.mat[i];
      if(d<=open) {
        // Come o solo: a água da célula sai pela conta de removidas, como numa escavação.
        if(m===M.AR || m===M.AGUA || m===M.PEDRA || m===M.RAIZ) continue;
        w.ledger.removida+=w.wat[i];w.wat[i]=0;
        w.bio.definir(i,0,0);w.bio.definirEps(i,0);w.flags[i]=0;
        transform(w,cx,cy,M.AR);
      } else if(m===M.AREIA || m===M.ORGANICA || m===M.AGREGADO) transform(w,cx,cy,M.COPROLITO);
    }
  }
  run(w) {
    if(w.tick%P.WORM_PERIOD) return;
    for(const worm of this.list) {
      const {x,y}=worm;
      if(!w.inside(x,y)) continue;
      w.quiet[w.chunkAt(x,y)]=0;
      // O caminho é feito de trechos: reto ou em arco para um dos lados. A cada trecho novo, ou
      // diante de um obstáculo, ela escolhe o lado que promete mais comida e umidade.
      const blocked=this.ahead(w,x,y,worm.dir)<0;
      if(blocked || worm.steps>=worm.until) {
        let best=-1, pick=0;
        for(const spin of [0,-1,1]) {
          const d=(worm.dir+spin)&7, value=this.ahead(w,x,y,d);
          if(value<0) continue;
          const rank=value+(spin ? 0 : P.WORM_STRAIGHT)+hash(w.seed,worm.steps,worm.id*8+d,41)%P.WORM_NOISE;
          if(rank>best){best=rank;pick=spin;}
        }
        for(const turn of [-2,2,-3,3,4]) {
          if(best>=0) break;
          const d=(worm.dir+turn)&7;
          if(this.ahead(w,x,y,d)>=0){worm.dir=d;best=0;pick=0;}
        }
        if(best<0) continue;
        worm.spin=pick;
        worm.until=worm.steps+P.WORM_ARC*(1+hash(w.seed,worm.steps,worm.id,42)%3);
        if(blocked && pick) worm.dir=(worm.dir+pick)&7;
      } else if(worm.spin && worm.steps%P.WORM_ARC===0) {
        const d=(worm.dir+worm.spin)&7;
        if(this.ahead(w,x,y,d)>=0) worm.dir=d;
      }
      if(this.ahead(w,x,y,worm.dir)<0) continue;
      this.advance(w,worm,x+HEADING[worm.dir][0],y+HEADING[worm.dir][1]);
    }
  }
}
