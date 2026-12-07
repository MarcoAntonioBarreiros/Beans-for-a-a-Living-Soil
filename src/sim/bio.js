import { M,P,CAP,AVAIL,ALCA } from './params.js';
import { transform } from './water.js';
import { hash } from './rng.js';

// O restante do motor trata a ocupação como uma única camada lógica: organismo dominante,
// intensidade (biomassa) e EPS. O EPS é o que a colônia deixa no grão e persiste sem ela.
// E1 (alça microbiana, alca.js): mais quatro camadas que andam com a célula, como a biomassa: o
// exsudato da raiz (exs, carbono), o N das bactérias (nit), o amônio (nh4) e o nitrato (no3).
export class Biology {
  constructor(size) {
    this.bioOrg = new Uint8Array(size);
    this.bioInt = new Uint8Array(size);
    this.bioEps = new Uint8Array(size);
    this.exs = new Uint8Array(size);
    this.nit = new Uint8Array(size);
    this.nh4 = new Uint8Array(size);
    this.no3 = new Uint8Array(size);
    this.camadas = [this.bioOrg, this.bioInt, this.bioEps, this.exs, this.nit, this.nh4, this.no3];
  }
  organismo(i) { return this.bioOrg[i]; }
  intensidade(i) { return this.bioInt[i]; }
  eps(i) { return this.bioEps[i]; }
  definir(i, org, intensity) {
    this.bioOrg[i] = org;
    this.bioInt[i] = intensity;
  }
  definirEps(i, eps) { this.bioEps[i] = eps; }
  swap(a, b) {
    const k = this.camadas;
    for (let n = 0; n < 7; n++) { const c = k[n], t = c[a]; c[a] = c[b]; c[b] = t; }
  }
  freeze(start, end) {
    const intensity=this.bioInt.slice(start,end);
    return { org: this.bioOrg.slice(start, end), intensity, eps: this.bioEps.slice(start, end),
      exs: this.exs.slice(start, end), nit: this.nit.slice(start, end), nh4: this.nh4.slice(start, end), no3: this.no3.slice(start, end),
      biomassa: intensity.reduce((total,value)=>total+value,0) };
  }
  restore(offset, data) {
    this.bioOrg.set(data.org, offset);
    this.bioInt.set(data.intensity, offset);
    this.bioEps.set(data.eps, offset);
    for (const k of ['exs', 'nit', 'nh4', 'no3']) if (data[k]) this[k].set(data[k], offset);
  }
  shift(target, start, end, blank, length) {
    for (const layer of this.camadas) {
      layer.copyWithin(target, start, end);
      layer.fill(0, blank, blank + length);
    }
  }
}

const adjacent=[[0,0],[0,1],[-1,0],[1,0],[0,-1]];
// Teto da colônia na célula: alto junto a raiz jovem (exsudação), médio na matéria orgânica,
// baixo no solo a até BIO_REACH células de matéria orgânica (carbono que ela libera), zero no resto.
// E1: o exsudato na célula (alca.js) dá o mesmo teto alto da raiz jovem.
export function substrate(w,root,x,y,young=true) {
  const i=w.index(x,y), m=w.mat[i];
  if(!CAP[m]) return 0;
  if(w.bio.exs[i]>=ALCA.EXS_MIN) return P.BIO_HIGH;
  for(let k=0;root && k<adjacent.length;k++) {
    const nx=x+adjacent[k][0], ny=y+adjacent[k][1];
    if(!w.inside(nx,ny) || w.mat[w.index(nx,ny)]!==M.RAIZ) continue;
    const id=root.at.get(ny*w.width+nx);
    if(id!==undefined && (!young || w.tick-root.tiqueNascimento[id]<=P.BIO_YOUNG)) return P.BIO_HIGH;
  }
  if(m===M.ORGANICA) return P.BIO_MEDIUM;
  for(let dy=-P.BIO_REACH;dy<=P.BIO_REACH;dy++) for(let dx=-P.BIO_REACH;dx<=P.BIO_REACH;dx++)
    if(w.inside(x+dx,y+dy) && w.mat[w.index(x+dx,y+dy)]===M.ORGANICA) return P.BIO_LOW;
  return 0;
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
  // alca (E1): avisada quando a colônia cresce (come exsudato e toma N da matéria orgânica).
  constructor(w) { this.seeds=new Int32Array(w.maxAw*w.maxAh); this.alca=null; }
  run(w,root,swarm=null,fungus=null) {
    if(w.tick%P.BIO_PERIOD) return;
    let count=0;
    for(let y=w.ay;y<w.ay+w.ah;y++) for(let cx=w.ax;cx<w.ax+w.aw;cx+=w.chunk) {
      const chunk=w.chunkAt(cx,y);
      if(!w.awake(chunk)) continue;
      for(let x=cx;x<cx+w.chunk;x++) {
        const i=w.index(x,y), m=w.mat[i];
        let intensity=w.bio.intensidade(i), eps=w.bio.eps(i);
        if(!intensity && !eps) continue;
        const wet=wetEnough(w,i);
        const ceiling=intensity && wet ? substrate(w,root,x,y) : 0;
        if(intensity) {
          // Sem substrato ou no seco a colônia recua até o nível de esporo e fica ali, dormente.
          const next=intensity<ceiling ? Math.min(ceiling,intensity+P.BIO_GROW) : Math.max(ceiling,P.BIO_DORMANT,intensity-P.BIO_LOSS);
          if(next>intensity && this.alca) this.alca.cresceu(w,i,next);
          else if(next<intensity && this.alca) this.alca.encolheu(w,i,next);
          if(next!==intensity){w.bio.definir(i,next?1:0,next);w.touch(x,y);intensity=next;}
          // E1: o teto alto que vem do exsudato não segura o bloco acordado depois que a colônia o
          // alcança, nem solta células móveis (o florescimento se espalha pelo exsudato).
          const exsudato=ceiling===P.BIO_HIGH && w.bio.exs[i]>=ALCA.EXS_MIN;
          if(ceiling===P.BIO_HIGH && !(exsudato && intensity>=ceiling)) w.quiet[chunk]=0;
          // A colônia madura junto à raiz jovem solta células móveis, que vão colonizar adiante.
          if(swarm && !exsudato && intensity>=P.SWARM_EMIT && ceiling===P.BIO_HIGH
              && hash(w.seed,w.tick,y*w.width+x,32)%P.SWARM_EMIT_RATE===0 && swarm.release(w,x,y)) {
            intensity-=P.SWARM_BIOMASS;w.bio.definir(i,1,intensity);
          }
          if(intensity>=P.BIO_SPREAD && ceiling) {
            // O biofilme só avança por contato sobre a raiz jovem e o solo colado nela; para os
            // outros lugares a colônia chega nadando. A nova colônia só participa no próximo ciclo.
            for(let k=1;k<adjacent.length;k++){
              const nx=x+adjacent[k][0],ny=y+adjacent[k][1];
              if(!w.inside(nx,ny)) continue;
              const j=w.index(nx,ny);
              if(!w.bio.organismo(j) && wetEnough(w,j) && substrate(w,root,nx,ny)===P.BIO_HIGH){
                w.bio.definir(j,1,0);this.seeds[count++]=j;
              }
            }
          }
        }
        // EPS: a colônia ativa e úmida o produz na própria célula e, em menor quantidade, na
        // areia úmida vizinha. Persiste sem a colônia enquanto o solo está úmido; no seco, some.
        if(intensity>=P.BIO_AGG && wet && ceiling>0) {
          if(eps<255){eps=Math.min(255,eps+P.EPS_GAIN);w.bio.definirEps(i,eps);w.touch(x,y);}
          for(let k=1;k<adjacent.length;k++){
            const nx=x+adjacent[k][0],ny=y+adjacent[k][1];
            if(!w.inside(nx,ny)) continue;
            const j=w.index(nx,ny), near=w.bio.eps(j);
            if((w.mat[j]===M.AREIA || w.mat[j]===M.AGREGADO) && near<P.EPS_REACH && wetEnough(w,j)){
              w.bio.definirEps(j,Math.min(P.EPS_REACH,near+(P.EPS_GAIN>>1)));w.touch(nx,ny);
            }
          }
        } else if(intensity<=P.BIO_DORMANT && !wet && eps && !(!intensity && eps>P.EPS_REACH) && !(fungus && fungus.at.has(y*w.width+x))) {
          // No seco o EPS some, a não ser junto de uma hifa, que o repõe. O EPS maduro (acima de
          // EPS_REACH sem colônia: o dos agregados do plantio direto, J2) não seca.
          eps=Math.max(0,eps-P.EPS_LOSS);w.bio.definirEps(i,eps);w.touch(x,y);
        }
        // A areia com EPS suficiente é agregado; perdendo o EPS, volta a ser areia solta.
        if(m===M.AREIA && eps>=P.EPS_BIND) transform(w,x,y,M.AGREGADO);
        else if(m===M.AGREGADO && eps && eps<P.EPS_RELEASE) transform(w,x,y,M.AREIA);
      }
    }
    for(let n=0;n<count;n++) {
      const i=this.seeds[n];w.bio.definir(i,1,P.BIO_SEED);
      w.touch(i%w.width,w.top+Math.floor(i/w.width));
    }
  }
}
