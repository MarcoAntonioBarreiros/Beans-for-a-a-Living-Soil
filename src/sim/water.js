import { P, M, CAP, SOL, INTAKE, CONDUCT, CAVA } from './params.js';
import { recolorir, ESPECIE } from './recife.js';
import { hash } from './rng.js';
import { release } from './materials.js';

// Transformações biológicas e estruturais conservam toda a água local.
// Quando o material muda de natureza, a célula ganha uma cor sorteada entre as que a pintura
// usou para esse material; areia e agregado são o mesmo grão, colado ou solto, e guardam a cor.
export function transform(w,x,y,m) {
  const i=w.index(x,y), old=w.mat[i];
  if ((old === M.AR) !== (m === M.AR)) w.poreVersion++;
  const same=(old===M.AREIA || old===M.AGREGADO) && (m===M.AREIA || m===M.AGREGADO);
  if (!same) {
    const colors=w.palette?.[m];
    if (colors?.length) {
      const k=3*(hash(w.seed,w.tick,(y-w.top)*w.width+x,40)%(colors.length/3));
      w.cr[i]=colors[k]; w.cg[i]=colors[k+1]; w.cb[i]=colors[k+2];
    } else w.cr[i]=w.cg[i]=w.cb[i]=0;
    w.anchor[i]=0;
  }
  w.mat[i]=m;
  w.touch(x,y);
}

const pumpTick=new WeakMap();
function pumped(w,i){
  let t=pumpTick.get(w);
  if(!t){t=new Int32Array(w.mat.length).fill(-1);pumpTick.set(w,t);}
  if(t[i]===w.tick) return false;
  t[i]=w.tick; return true;
}
export const PALHA=[[214,178,96],[190,150,70],[232,202,124],[168,128,58],[204,170,84]];
// Pincéis de depuração do J2 (Parte A): o material e o que ele leva (sol, solk; água em `agua`).
// Água com soluto, gás de cada tipo, óxido com P, matéria orgânica encharcada e as colônias do arsenal.
export const PINCEIS_J2 = {
  ACIDO: { m: M.AGUA, solk: SOL.ACIDO, sol: P.ACID_DOSE }, FOSFATO: { m: M.AGUA, solk: SOL.FOSFATO, sol: P.SOL_DOSE },
  FERRO: { m: M.AGUA, solk: SOL.FERRO, sol: P.SOL_DOSE }, PIOVERDINA: { m: M.AGUA, solk: SOL.PIOVERDINA, sol: P.SOL_DOSE },
  METANO: { m: M.GAS, solk: 0 }, FOSFINA: { m: M.GAS, solk: SOL.FOSFINA }, CO2: { m: M.GAS, solk: SOL.CO2 }, N2O: { m: M.GAS, solk: SOL.N2O },
  CALCARIO: { m: M.CALCARIO }, SUPERFOSFATO: { m: M.SUPERFOSFATO, sol: P.P_STOCK }, OXIDO: { m: M.OXIDO, sol: P.FE_STOCK },
  OXIDO_P: { m: M.OXIDO, sol: P.FE_STOCK, solk: P.P_FIXA_MAX }, ANOXICO: { m: M.ORGANICA, agua: CAP[M.ORGANICA] },
  SOLUBILIZADORA: { m: M.VIDA, solk: ESPECIE.SOLUBILIZADORA }, PSEUDOMONAS: { m: M.VIDA, solk: ESPECIE.PSEUDOMONAS },
  BACILLUS: { m: M.VIDA, solk: ESPECIE.BACILLUS }, DESNITRIFICANTE: { m: M.VIDA, solk: ESPECIE.DESNITRIFICANTE },
  RIZOBIO: { m: M.VIDA, solk: ESPECIE.RIZOBIO },
};
export function paint(w,tool,x,y) {
  const i=w.index(x,y);
  // A pegada da raiz permanece ligada ao grafo; as paredes contêm o mundo.
  if (!x || x===w.width-1 || w.mat[i]===M.RAIZ) return;
  const j2=PINCEIS_J2[tool];
  // LAMA: argila encharcada, acima do limiar em que escorre.
  const m=j2 ? j2.m : tool==='CAVAR' ? M.AR : tool==='LAMA' ? M.ARGILA : tool==='PALHA' ? M.ORGANICA : M[tool];
  if (m === undefined) return;
  // Cavar material duro (G1b): a célula sai com chance 1/CAVA a cada passada do pincel.
  if (tool==='CAVAR') { const n=CAVA[w.mat[i]]; if (!n || (n>1 && hash(w.seed,w.tick,i,42)%n)) return; }
  // Gás pintado onde já há gás: bombeia (soma pressão ao que estava ali).
  // Uma vez por tique: as pinceladas que se sobrepõem no mesmo tique não bombeiam de novo.
  const fresh=m===M.GAS && pumped(w,i);
  const pump=fresh && w.mat[i]===M.GAS ? w.sol[i] : -1;
  w.ledger.removida+=w.wat[i];
  w.wat[i]=m===M.AGUA ? P.W_AGUA : tool==='LAMA' ? CAP[M.ARGILA] : j2?.agua ?? 0;
  w.vx[i]=w.vy[i]=0;
  w.ledger.adicionada+=w.wat[i];
  w.bio.definir(i,0,0); w.bio.definirEps(i,0); w.flags[i]=0; w.sol[i]=w.solk[i]=0;
  transform(w,x,y,m);
  if (pump>=0) w.sol[i]=Math.min(255,pump+P.GAS_BOMBA);
  if (j2) {
    // O gás bombeado guarda a pressão; o resto recebe o estoque ou a dose do pincel.
    if (m!==M.GAS) w.sol[i]=j2.sol ?? 0;
    w.solk[i]=j2.solk ?? 0;
    // As colônias ficam presas (vegetação) e com a cor da família (colônia 255: a dos pincéis).
    if (m===M.VIDA) { w.sol[i]=255; w.anchor[i]=1; recolorir(w.mat,w.sol,w.solk,w.cr,w.cg,w.cb,w.width,w.mat.length/w.width,i, w.vcor); }
    else if (m!==M.AGUA && m!==M.GAS) w.anchor[i]=1;
  }
  // Palha: matéria orgânica seca, cor de palha (a paleta da cena para a orgânica é o húmus escuro).
  if (tool==='PALHA') { const c=PALHA[hash(w.seed,w.tick,i,41)%PALHA.length]; w.cr[i]=c[0]; w.cg[i]=c[1]; w.cb[i]=c[2]; }
  // Mexer no solo pintado perturba o que está em volta (menos os sólidos e as colônias dos pincéis do
  // J2, que ficam presos onde foram postos).
  if (w.palette && !(j2 && m!==M.AGUA && m!==M.GAS)) release(w,x,y,P.PINTURA_PERTURBA);
}

export const balance = w => w.totalWater() - w.ledger.gerada - w.ledger.adicionada
  + w.ledger.removida + w.ledger.evaporada + w.ledger.absorvida + w.ledger.engolida + (w.ledger.coloforo ?? 0)
  + (w.ledger.decomposta ?? 0) + (w.ledger.drenada ?? 0) + (w.ledger.escoada ?? 0) + (w.ledger.bebida ?? 0);

// E1: o que está dissolvido nas camadas da alça (nitrato, exsudato e, na água, o amônio) vai junto
// com a água, na proporção da água que passou (parte de total). O resto do arredondamento sai por
// hash: a média é a proporção exata. Só move: conserva.
function levar(w,c,a,b,parte,total) {
  const v=c[a];
  if (!v) return;
  let t=parte>=total ? v : Math.floor(v*parte/total);
  if (parte<total && hash(w.seed,w.tick,a,501)%total<(v*parte)%total) t++;
  t=Math.min(t,255-c[b]);
  c[a]-=t; c[b]+=t;
}
function freeWater(w,x,y,i,nx,ny) {
  if (!w.inside(nx,ny) || !w.wat[i]) return;
  const j=w.index(nx,ny), m=w.mat[j];
  const merge=m===M.AGUA && ny>y;
  const capacity=merge ? P.W_AGUA : CAP[m];
  const amount=Math.min(w.wat[i], capacity-w.wat[j],merge ? P.W_AGUA : INTAKE[m]);
  if (amount<=0) return;
  const B=w.bio;
  if (B.no3[i]|B.exs[i]|B.nh4[i]) { const t=w.wat[i]; levar(w,B.no3,i,j,amount,t); levar(w,B.exs,i,j,amount,t); levar(w,B.nh4,i,j,amount,t); }
  w.wat[i]-=amount; w.wat[j]+=amount;
  w.touch(x,y); w.touch(nx,ny);
  if (!w.wat[i]) {
    // A água que some no solo leva o soluto junto (o que não couber fica onde estava: conserva).
    if (w.sol[i] && (!w.solk[j] || w.solk[j]===w.solk[i])) {
      const t=Math.min(w.sol[i],255-w.sol[j]);
      w.sol[j]+=t; w.sol[i]-=t; if(t) w.solk[j]=w.solk[i];
      if(!w.sol[i]) w.solk[i]=0;
    }
    transform(w,x,y,M.AR);
  }
}

function diffuse(w,x,y,i,j,vertical) {
  const ma=w.mat[i], mb=w.mat[j], a=CAP[ma], b=CAP[mb];
  if (!a || !b) return;
  const gradient=w.wat[i]*b - w.wat[j]*a;
  if (!gradient) return;
  const down=gradient>0, from=down?i:j, to=down?j:i;
  const equilibrium=Math.floor(Math.abs(gradient)/(a+b));
  const speed=Math.min(CONDUCT[ma],CONDUCT[mb]) * (vertical && down ? P.DOWN_BIAS : 1);
  const amount=Math.min(equilibrium,Math.floor(equilibrium*speed/P.DIFFUSION_DIVISOR),
    (down?b:a)-w.wat[to]);
  if (amount<=0) return;
  // E1: o nitrato e o exsudato andam com a umidade; o amônio fica preso no grão.
  const B=w.bio;
  if (B.no3[from]|B.exs[from]) { const t=w.wat[from]; levar(w,B.no3,from,to,amount,t); levar(w,B.exs,from,to,amount,t); }
  w.wat[from]-=amount; w.wat[to]+=amount;
  w.touch(x,y); w.touch(x+Number(!vertical),y+Number(vertical));
}

export class Water {
  constructor(w) {
    this.air=new Uint8Array(w.mat.length);
    this.queue=new Int32Array(w.mat.length);
    this.version=-1;
  }
  markAir(w) {
    if (this.version===w.poreVersion) return;
    this.version=w.poreVersion;
    const air=this.air, queue=this.queue, width=w.width, size=air.length;
    air.fill(0);
    if (w.top!==0) return;
    let head=0, tail=0;
    for(let x=0;x<width;x++) if(w.mat[x]===M.AR) {air[x]=1; queue[tail++]=x;}
    while(head<tail){
      const i=queue[head++], x=i%width;
      if(x && !air[i-1] && w.mat[i-1]===M.AR){air[i-1]=1;queue[tail++]=i-1;}
      if(x+1<width && !air[i+1] && w.mat[i+1]===M.AR){air[i+1]=1;queue[tail++]=i+1;}
      if(i>=width && !air[i-width] && w.mat[i-width]===M.AR){air[i-width]=1;queue[tail++]=i-width;}
      if(i+width<size && !air[i+width] && w.mat[i+width]===M.AR){air[i+width]=1;queue[tail++]=i+width;}
    }
  }
  run(w) {
    const right=w.ax+w.aw, bottom=w.ay+w.ah, lastEvap=P.SURFACE+P.EVAP_DEPTH;
    for(let y=w.ay;y<bottom;y++) {
      for(let cx=w.ax;cx<right;cx+=w.chunk) {
        if (!w.awake(w.chunkAt(cx,y))) continue;
        let i=w.index(cx,y);
        for(let x=cx;x<cx+w.chunk;x++,i++) {
          if(w.mat[i]===M.AGUA) {
            // Água pintada (filme, gota presa) fica parada até ser perturbada.
            if(w.anchor[i]) continue;
            freeWater(w,x,y,i,x,y+1);
            freeWater(w,x,y,i,x-1,y);
            freeWater(w,x,y,i,x+1,y);
          } else if(CAP[w.mat[i]]) {
            if(x+1<right) diffuse(w,x,y,i,i+1,false);
            if(y+1<bottom) diffuse(w,x,y,i,i+w.width,true);
          }
        }
      }
    }
    if (w.ay>lastEvap || !w.evaporate) return;
    this.markAir(w);
    for(let y=w.ay;y<=Math.min(lastEvap,bottom-1);y++)
      for(let x=w.ax;x<right;x++) {
        const i=w.index(x,y);
        if(!CAP[w.mat[i]] || !w.wat[i]) continue;
        if(!(this.air[i-w.width] || this.air[i+w.width] || (x && this.air[i-1]) ||
            (x+1<w.width && this.air[i+1]))) continue;
        w.quiet[w.chunkAt(x,y)]=0;
        if(hash(w.seed,w.tick,y*w.width+x,7)%P.EVAP_PERIOD===0) {
          w.wat[i]--; w.ledger.evaporada++; w.touch(x,y);
        }
      }
  }
}
