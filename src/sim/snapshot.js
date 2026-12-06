import { ACTIVE } from './root.js';
import { M,P,LUZ } from './params.js';
import { hash } from './rng.js';
import { wetEnough, substrate } from './bio.js';

// O destino pertence à vista. Nenhuma camada da simulação é escrita aqui.
// `tints` (opcional): cor RGB de cada grão (a que viaja com ele) e, no alfa, a ancoragem da pintura
// (a ancoragem 2, das bancadas de ensaio, é desenhada como fluido solto).
export function snapshot(w,root,x0,y0,width,height,data,tints=null) {
  let p=0;
  if(tints) {
    for(let y=y0,k=0;y<y0+height;y++){
      let i=w.index(x0,y);
      for(let x=x0;x<x0+width;x++,i++){tints[k++]=w.cr[i];tints[k++]=w.cg[i];tints[k++]=w.cb[i];tints[k++]=w.anchor[i]===1?255:0;}
    }
    depths(w,x0,y0,width,height,tints);
  }
  for(let y=y0;y<y0+height;y++){
    let i=w.index(x0,y);
    for(let x=x0;x<x0+width;x++,i++){
      const organism=w.bio.organismo(i);
      data[p++]=w.mat[i];data[p++]=w.wat[i];
      let state=organism && wetEnough(w,i) && substrate(w,root,x,y) ? 3 : organism;
      // Bits 3 e 4: ordem do ramo, para o render distinguir eixo, laterais e radicelas.
      if(root && w.mat[i]===M.RAIZ) state|=Math.min(root.ordem[root.at.get(y*w.width+x)]??0,3)<<3;
      // Bits 5 a 7: EPS da célula, em 8 níveis, para a película no render.
      data[p++]=state|((w.bio.eps(i)>>5)<<5);
      data[p++]=w.bio.intensidade(i);
    }
  }
  for(let n=0;root && n<root.tips.length;n++) {
    const id=root.tips[n], x=root.x[id]-x0, y=root.y[id]-y0;
    if(root.estado[id]===ACTIVE && x>=0 && y>=0 && x<width && y<height)
      data[(y*width+x)*4+2]|=4;
  }
}

// Profundidade hidrostática da água, só para o desenho: cada corpo d'água contínuo da janela é
// rotulado; a profundidade de uma célula é quantas linhas ela está abaixo da superfície livre do
// corpo (a célula mais alta com ar ou gás em cima; sem superfície livre, o topo do corpo). Vai no
// alfa de `tints`, até 250; 255 continua marcando a água pintada e parada.
let seen=null, queue=null, kinds=null;
function depths(w,x0,y0,width,height,tints) {
  const n=width*height;
  if(!seen || seen.length<n){seen=new Uint8Array(n);queue=new Int32Array(n);kinds=new Uint8Array(n);}
  for(let y=0,k=0;y<height;y++){let i=w.index(x0,y0+y);for(let x=0;x<width;x++,k++,i++)kinds[k]=w.mat[i];}
  seen.fill(0,0,n);
  const open=m=>m===M.AR || m===M.GAS;
  for(let start=0;start<n;start++){
    if(kinds[start]!==M.AGUA || seen[start]) continue;
    let head=0, tail=0, surface=height, top=height;
    seen[start]=1; queue[tail++]=start;
    while(head<tail){
      const k=queue[head++], x=k%width, y=(k-x)/width;
      if(y<top) top=y;
      if(y<surface && (y===0 || open(kinds[k-width]))) surface=y;
      if(x>0 && kinds[k-1]===M.AGUA && !seen[k-1]){seen[k-1]=1;queue[tail++]=k-1;}
      if(x+1<width && kinds[k+1]===M.AGUA && !seen[k+1]){seen[k+1]=1;queue[tail++]=k+1;}
      if(y>0 && kinds[k-width]===M.AGUA && !seen[k-width]){seen[k-width]=1;queue[tail++]=k-width;}
      if(y+1<height && kinds[k+width]===M.AGUA && !seen[k+width]){seen[k+width]=1;queue[tail++]=k+width;}
    }
    const level=surface<height ? surface : top;
    for(let q=0;q<tail;q++){
      const k=queue[q];
      if(tints[k*4+3]!==255) tints[k*4+3]=Math.max(0,Math.min(250,(k-k%width)/width-level));
    }
  }
}

export const UNIT=Object.freeze({ESPORO:0,ATIVA:1,DIVIDINDO:2,EPS:3,MORRENDO:4});
const swim=[0,1,2,1,0,-1,-2,-1], axis=[[1,0],[0,1],[1,1],[1,-1]];
// Unidades de população do Bacillus para o render: uma por ladrilho de tw × th células ancorado
// no mundo, quando a colônia ocupa pelo menos 1/UNIT_SHARE dele. O estado sai da simulação:
// seca = esporo; biomassa abaixo do teto = dividindo; acima = morrendo; estável = ativa, ou com
// EPS quando o ladrilho tem areia colada. A unidade viva nada num vaivém curto e muda de
// orientação a cada UNIT_TUMBLE tiques; esporo e célula morrendo ficam parados. Saída, 6 valores
// por unidade: x e y do canto do quadro em células da janela, estado, espelho, giro (0 = deitada,
// 1 = em pé, 2 e 3 = diagonais) e tamanho (1 a 6, pela biomassa). Só leitura.
export function units(w,root,x0,y0,width,height,out,tw=P.UNIT_W,th=P.UNIT_H) {
  let n=0;
  const limit=Math.floor(out.length/6), need=Math.max(1,Math.ceil(tw*th/P.UNIT_SHARE));
  for(let ty=Math.floor(y0/th)-1;ty*th<y0+height;ty++) for(let tx=Math.floor(x0/tw)-1;tx*tw<x0+width;tx++) {
    let cells=0, wet=0, bound=0, top=-1, bx=0, by=0;
    for(let y=ty*th;y<ty*th+th;y++) for(let x=tx*tw;x<tx*tw+tw;x++) {
      if(!w.inside(x,y)) continue;
      const i=w.index(x,y);
      if(!w.bio.organismo(i)) continue;
      cells++;
      if(wetEnough(w,i)) wet++;
      if(w.mat[i]===M.AGREGADO && w.bio.eps(i)) bound++;
      if(w.bio.intensidade(i)>top){top=w.bio.intensidade(i);bx=x;by=y;}
    }
    if(cells<need || n>=limit) continue;
    let state=UNIT.ESPORO;
    if(wet) {
      const ceiling=substrate(w,root,bx,by);
      state=top>ceiling ? UNIT.MORRENDO : top<ceiling ? UNIT.DIVIDINDO : bound ? UNIT.EPS : UNIT.ATIVA;
    }
    // O corpo (9 × 4, a partir da coluna 2 e da linha 4 do quadro) cai dentro do ladrilho.
    const h=hash(w.seed,tx,ty,21);
    const alive=state!==UNIT.ESPORO && state!==UNIT.MORRENDO;
    const clock=w.tick+(h>>>20), phase=alive ? Math.floor(clock/P.UNIT_TUMBLE) : 0;
    const turn=hash(w.seed,tx+phase*8191,ty,22)&3;
    // Vaivém ao longo do próprio eixo: parte de 0 e volta a 0, para a troca de giro não saltar.
    const stroke=alive ? swim[Math.floor((clock%P.UNIT_TUMBLE)*swim.length/P.UNIT_TUMBLE)] : 0;
    out[n*6]=tx*tw+h%Math.max(1,tw-8)-2+stroke*axis[turn][0]-x0;
    out[n*6+1]=ty*th+(h>>>8)%Math.max(1,th-3)-4+stroke*axis[turn][1]-y0;
    out[n*6+2]=state;out[n*6+3]=(h>>>4)&1;out[n*6+4]=turn;out[n*6+5]=1+Math.min(5,Math.floor(top/48));
    n++;
  }
  return n;
}

// Biofilme para o render: bastonetes parados sobre as células colonizadas, mais densos quanto
// maior a biomassa; no nível de esporo ficam raros. Cada um troca de orientação devagar.
// Saída, 4 valores por bastonete: x e y em células da janela, giro, e 1 se ativo (0 = esporo).
export function glyphs(w,x0,y0,width,height,out) {
  let n=0;
  const limit=out.length>>2;
  for(let y=y0;y<y0+height;y++) {
    let i=w.index(x0,y);
    for(let x=x0;x<x0+width;x++,i++) {
      const value=w.bio.intensidade(i);
      if(!value) continue;
      const h=hash(w.seed,x,y,23);
      if(h%P.GLYPH_SHARE>=value) continue;
      if(n>=limit) return n;
      const active=value>P.BIO_DORMANT;
      const phase=active ? Math.floor((w.tick+(h>>>20))/P.GLYPH_TURN) : 0;
      out[n*4]=x-x0;out[n*4+1]=y-y0;out[n*4+2]=hash(w.seed,x+phase*8191,y,24)&3;out[n*4+3]=Number(active);
      n++;
    }
  }
  return n;
}

// Códigos de desenho gravados no canal de material do retrato (não são materiais da simulação):
// partícula, rastro da partícula e pontos da mira do lançador.
export const DRAW=Object.freeze({PART:200,TRAIL:201,AIM:202});
// Incandescência (M5, só desenho): a faísca esfria pela vida que lhe resta, de branco a amarelo,
// laranja, vermelho-escuro e apagada; a intensidade cai junto. Devolve [r, g, b, intensidade].
const ACID = [200, 140, 255];
const RAMP = [[0, [70, 8, 2], 0], [0.18, [150, 24, 6], 40], [0.4, [255, 92, 18], 110], [0.65, [255, 190, 60], 190], [0.85, [255, 238, 170], 240], [1, [255, 252, 236], 255]];
export function incandescence(life) {
  const t = Math.max(0, Math.min(1, life / LUZ.FAISCA_BRANCA));
  let k = 1;
  while (k < RAMP.length - 1 && RAMP[k][0] < t) k++;
  const [t0, c0, i0] = RAMP[k - 1], [t1, c1, i1] = RAMP[k], f = (t - t0) / (t1 - t0);
  const mix = (a, b) => Math.round(a + (b - a) * f);
  return [mix(c0[0], c1[0]), mix(c0[1], c1[1]), mix(c0[2], c1[2]), mix(i0, i1)];
}
// Partículas livres (M3) e mira, por cima do retrato: 1 pixel na cor da partícula e um rastro
// curto de 1 a 2 pixels para trás, só sobre o ar. `extra` (RGBA por célula): R = emissão
// (faíscas, reações); G e B, o soluto (M4). Só leitura. Devolve a emissão total da janela (soma
// das intensidades, 0 a 255 cada), que o render usa para tingir a cena (M5).
// Calor do ácido (M5, só desenho): por célula do mundo, guardado fora da simulação. Célula que
// vira ácido sozinha (gota que caiu) acende; a que vira ácido ao lado de outra herda o calor da
// vizinha (o ácido escorrendo não reacende); a que recebe mais ácido esquenta. Depois esfria.
const acidHeat=new WeakMap();
function heatOf(w){
  let h=acidHeat.get(w);
  if(!h){const n=w.mat.length;h={now:new Float32Array(n),old:new Float32Array(n),sol:new Uint8Array(n)};acidHeat.set(w,h);}
  return h;
}
// Mancha de ácido (só desenho): por célula do mundo, guardada fora da simulação. O ácido grudado
// tinge o sólido em volta, como tinta, com borda irregular; a mancha seca devagar depois que ele
// pinga. Vai no canal A da camada extra das células sólidas (o calor do ácido usa o A só na água).
const acidStain=new WeakMap();
function stain(w,x0,y0,width,height,data,extra,hung){
  let s=acidStain.get(w);
  if(!s){s=new Float32Array(w.mat.length);acidStain.set(w,s);}
  const R=LUZ.MANCHA_RAIO;
  for(const [i,count] of hung){
    const x=i%w.width, y=w.top+((i/w.width)|0), top=Math.min(1,LUZ.MANCHA_BASE+LUZ.MANCHA_GOTA*count);
    for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){
      const d=Math.sqrt(dx*dx+dy*dy);
      if(d>R||!w.inside(x+dx,y+dy)) continue;
      const j=w.index(x+dx,y+dy), m=w.mat[j];
      if(m===M.AR||m===M.AGUA||m===M.GAS) continue;
      // Borda de respingo: cada célula tem seu quanto (a mancha não sai redonda).
      const noise=0.45+(hash(w.seed,x+dx,y+dy,93)%1000)/1800;
      const v=top*(1-d/(R+1))*noise;
      if(v>s[j]) s[j]=v;
    }
  }
  for(let y=y0,p=0;y<y0+height;y++){
    let i=w.index(x0,y);
    for(let x=x0;x<x0+width;x++,i++,p+=4){
      if(!s[i]) continue;
      const m=w.mat[i];
      if(m===M.AR||m===M.AGUA||m===M.GAS||data[p]>=200){s[i]=0;continue;}
      extra[p+3]=Math.round(Math.min(1,s[i])*255);
      s[i]*=LUZ.MANCHA_SECA;
      if(s[i]<0.02) s[i]=0;
    }
  }
}
export function overlay(w,x0,y0,width,height,data,tints,extra,aim=null) {
  let total=0;
  // Camada extra das células: brilho das reações, soluto e quanto.
  if(extra && w.sol) for(let y=y0,p=0;y<y0+height;y++){
    let i=w.index(x0,y);
    for(let x=x0;x<x0+width;x++,i++,p+=4){const g=w.glow[i];extra[p]=g;total+=g;extra[p+1]=w.mat[i]===M.AGUA?w.solk[i]:0;extra[p+2]=w.mat[i]===M.AGUA?w.sol[i]:0;extra[p+3]=0;}
  }
  if(extra && w.sol){
    const h=heatOf(w), W=w.aw, cool=LUZ.ACIDO_ESFRIA;
    [h.old,h.now]=[h.now,h.old];
    for(let y=y0,p=0;y<y0+height;y++){
      let i=w.index(x0,y);
      for(let x=x0;x<x0+width;x++,i++,p+=4){
        const acid=w.mat[i]===M.AGUA&&w.solk[i]===1&&w.sol[i]>0;
        if(!acid){h.now[i]=0;h.sol[i]=0;continue;}
        let heat=h.old[i];
        if(!h.sol[i]){
          // Nova: herda da vizinha que já era ácido; sozinha, acende.
          let near=-1;
          for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
            const j=i+dy*W+dx;
            if((dx||dy)&&j>=0&&j<h.sol.length&&h.sol[j])near=Math.max(near,h.old[j]);
          }
          heat=near<0?255:near;
        } else heat+=Math.max(0,w.sol[i]-h.sol[i]-1)*LUZ.ACIDO_ACENDE;
        heat=Math.min(255,heat*cool);
        h.now[i]=heat;h.sol[i]=w.sol[i];
        extra[p+3]=heat;
      }
    }
  }
  const parts=w.parts;
  if(!parts) return total;
  const put=(x,y,code,c,glow,fade)=>{
    x-=x0;y-=y0;
    if(x<0||y<0||x>=width||y>=height) return;
    const p=(y*width+x)*4, m=data[p];
    if(code===DRAW.TRAIL && m!==M.AR && m!==M.GAS) return;
    if(code===DRAW.TRAIL && m===DRAW.PART) return;
    data[p]=code;
    tints[p]=(c[0]*fade)>>8;tints[p+1]=(c[1]*fade)>>8;tints[p+2]=(c[2]*fade)>>8;
    if(extra){extra[p]=Math.max(extra[p],(glow*fade)>>8);extra[p+1]=extra[p+2]=0;}
  };
  const hung=new Map();
  for(let k=0;k<parts.n;k++){
    const x=parts.x[k]>>8, y=parts.y[k]>>8;
    // Ácido grudado no teto: conta por célula (mancha na rocha, depois).
    if(parts.stick[k]===2&&parts.kind[k]===0&&parts.solk[k]===1&&parts.sol[k]){const key=w.index(x,y);hung.set(key,(hung.get(key)||0)+1);}
    let c=parts.color(k), glow=parts.glow[k], fade=256;
    // Faísca: cor e brilho pela rampa de incandescência; o rastro é a mesma cor, mais fraco.
    if(parts.kind[k]===2){const r=incandescence(parts.life[k]);c=r;glow=r[3];total+=glow;}
    // Poeira da explosão: fria, sem brilho; some aos poucos no fim da vida.
    // Poeira da explosão: acende ao sair e vai apagando até a cor do solo, deixando rastro.
    else if(parts.kind[k]===3){
      const t=Math.min(1,parts.life[k]/(P.DUST_LIFE+P.DUST_LIFE_VAR)), hot=t*t;
      c=[c[0]+((255-c[0])*hot|0),c[1]+((236-c[1])*hot|0),c[2]+((200-c[2])*hot|0)];
      glow=Math.round(LUZ.POEIRA_BRILHO*hot);total+=glow;fade=Math.min(256,parts.life[k]*24);
    }
    // Gota de ácido em voo: fluorescente, lilás.
    else if(parts.solk[k]===1&&parts.sol[k]){c=ACID;glow=LUZ.GOTA_ACIDO;total+=glow;}
    const vx=parts.vx[k], vy=parts.vy[k], speed=Math.max(Math.abs(vx),Math.abs(vy));
    // Rastro: o que voa rápido; a poeira e o fio de ácido pingando, mesmo devagar.
    const slow=parts.kind[k]===3||(parts.solk[k]===1&&parts.sol[k]);
    if(speed>(slow?40:256)){
      const sx=Math.round(vx*256/speed), sy=Math.round(vy*256/speed);
      const n=speed>768?2:1;
      for(let t=n;t>=1;t--) put((parts.x[k]-sx*t)>>8,(parts.y[k]-sy*t)>>8,DRAW.TRAIL,c,glow,(fade*(t===1?150:90))>>8);
    }
    put(x,y,DRAW.PART,c,glow,fade);
  }
  if(extra) stain(w,x0,y0,width,height,data,extra,hung);
  for(let n=0;aim && n<aim.length;n+=2) put(aim[n],aim[n+1],DRAW.TRAIL,[255,248,220],0,230);
  return total;
}
