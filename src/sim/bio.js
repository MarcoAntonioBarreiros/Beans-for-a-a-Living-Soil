import { M,P,CAP,AVAIL } from './params.js';
import { transform } from './water.js';

// O restante do motor trata a ocupação como uma única camada lógica.
export class Biology {
  constructor(size) {
    this.bioOrg = new Uint8Array(size);
    this.bioInt = new Uint8Array(size);
  }
  organismo(i) { return this.bioOrg[i]; }
  intensidade(i) { return this.bioInt[i]; }
  definir(i, org, intensity) {
    this.bioOrg[i] = org;
    this.bioInt[i] = intensity;
  }
  swap(a, b) {
    const org = this.organismo(a), intensity = this.intensidade(a);
    this.definir(a, this.organismo(b), this.intensidade(b));
    this.definir(b, org, intensity);
  }
  freeze(start, end) {
    const intensity=this.bioInt.slice(start,end);
    return { org: this.bioOrg.slice(start, end), intensity,
      biomassa: intensity.reduce((total,value)=>total+value,0) };
  }
  restore(offset, data) {
    this.bioOrg.set(data.org, offset);
    this.bioInt.set(data.intensity, offset);
  }
  shift(target, start, end, blank, length) {
    for (const layer of [this.bioOrg, this.bioInt]) {
      layer.copyWithin(target, start, end);
      layer.fill(0, blank, blank + length);
    }
  }
}

const adjacent=[[0,0],[0,1],[-1,0],[1,0],[0,-1]];
export function substrate(w,root,x,y,young=true) {
  const m=w.mat[w.index(x,y)];
  if(!CAP[m]) return 0;
  for(let k=0;root && k<adjacent.length;k++) {
    const nx=x+adjacent[k][0], ny=y+adjacent[k][1];
    if(!w.inside(nx,ny) || w.mat[w.index(nx,ny)]!==M.RAIZ) continue;
    const id=root.at.get(ny*w.width+nx);
    if(id!==undefined && (!young || w.tick-root.tiqueNascimento[id]<=P.BIO_YOUNG)) return P.BIO_HIGH;
  }
  return m===M.ORGANICA?P.BIO_MEDIUM:0;
}
export function wetEnough(w,i) {
  return w.wat[i]*255 >= P.BIO_DRY*AVAIL[w.mat[i]] && w.wat[i]>0;
}
export function inoculate(w,root,x,y) {
  const i=w.index(x,y);
  if(substrate(w,root,x,y,false) && !w.bio.organismo(i)) {
    w.bio.definir(i,1,P.BIO_SEED);w.touch(x,y);
  }
}

export class Colony {
  constructor(w) { this.seeds=new Int32Array(w.aw*w.ah); }
  run(w,root) {
    if(w.tick%P.BIO_PERIOD) return;
    let count=0;
    for(let y=w.ay;y<w.ay+w.ah;y++) for(let cx=w.ax;cx<w.ax+w.aw;cx+=w.chunk) {
      const chunk=w.chunkAt(cx,y);
      if(!w.awake(chunk)) continue;
      for(let x=cx;x<cx+w.chunk;x++) {
        const i=w.index(x,y), m=w.mat[i];
        let intensity=w.bio.intensidade(i);
        if(!intensity && m!==M.AGREGADO) continue;
        const wet=wetEnough(w,i);
        const ceiling=intensity && wet ? substrate(w,root,x,y) : 0;
        if(intensity) {
          const next=intensity<ceiling ? Math.min(ceiling,intensity+P.BIO_GROW) : Math.max(ceiling,intensity-P.BIO_LOSS);
          if(next!==intensity){w.bio.definir(i,next?1:0,next);w.touch(x,y);intensity=next;}
          if(ceiling===P.BIO_HIGH) w.quiet[chunk]=0;
          if(intensity>=P.BIO_SPREAD && ceiling) {
            // A nova colônia só participa no próximo ciclo biológico.
            for(let k=1;k<adjacent.length;k++){
              const nx=x+adjacent[k][0],ny=y+adjacent[k][1];
              if(!w.inside(nx,ny)) continue;
              const j=w.index(nx,ny);
              if(!w.bio.organismo(j) && wetEnough(w,j) && substrate(w,root,nx,ny)){
                w.bio.definir(j,1,0);this.seeds[count++]=j;
              }
            }
          }
        }
        const forming=m===M.AREIA && intensity>=P.BIO_AGG && wet && ceiling>0;
        const breaking=m===M.AGREGADO && !intensity && !wet;
        let age=w.flags[i]>>2;
        if(forming || breaking) {
          w.quiet[chunk]=0;
          if(++age>=(forming?P.AGG_CYCLES:P.BREAK_CYCLES)){
            transform(w,x,y,forming?M.AGREGADO:M.AREIA);age=0;
          }
        } else age=0;
        w.flags[i]=(w.flags[i]&3)|(age<<2);
      }
    }
    for(let n=0;n<count;n++) {
      const i=this.seeds[n];w.bio.definir(i,1,P.BIO_SEED);
      w.touch(i%w.width,w.top+Math.floor(i/w.width));
    }
  }
}
