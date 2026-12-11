import { ACTIVE } from './root.js';
import { M,P,LUZ,SOL,CAP } from './params.js';
import { ESPECIE } from './recife.js';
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
// CORPO: o colêmbolo (cor pronta como a partícula; a luz nele tem teto, LUZ.AURA_CORPO).
// PELE (P1): a pele da raiz (render/raiz.js): cor pronta, como a partícula, mas sólida para a luz e a sombra.
// VEG: a vegetação do Lote 24 (render/luzveg.js): não segura a luz, sem relevo; a força da luz própria
// vai no R da camada extra. (Na main a VEG era 205; na agua-a2, com a P1, o 205 é da pele.)
export const DRAW=Object.freeze({PART:200,TRAIL:201,AIM:202,FOGO:203,CORPO:204,PELE:205,VEG:206});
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
// Chama de gás queimando (só desenho): azul, de branco-azulado a azul-escuro e apagada.
const BLUE = [[0, [8, 10, 50], 0], [0.15, [30, 50, 190], 80], [0.4, [70, 140, 255], 190], [0.7, [170, 215, 255], 240], [1, [235, 245, 255], 255]];
export function gasFlame(life) {
  const t = Math.max(0, Math.min(1, life / LUZ.FAISCA_BRANCA));
  let k = 1;
  while (k < BLUE.length - 1 && BLUE[k][0] < t) k++;
  const [t0, c0, i0] = BLUE[k - 1], [t1, c1, i1] = BLUE[k], f = (t - t0) / (t1 - t0);
  const mix = (a, b) => Math.round(a + (b - a) * f);
  return [mix(c0[0], c1[0]), mix(c0[1], c1[1]), mix(c0[2], c1[2]), mix(i0, i1)];
}
// Fogo (só desenho): cor, opacidade e brilho pelo calor. Como no ácido, o branco é só o miolo mais
// quente (poucos pixels, no fim da rampa); o corpo da chama é cor. Palha: amarelo-laranja, laranja,
// vermelho, vermelho-escuro nas pontas. Gás, como o bico de Bunsen: azul onde está mais quente (a
// chama recém-acesa), amarelo e laranja nas pontas que esfriam. Devolve [r, g, b, opacidade, brilho].
const FIRE=[[0,[40,4,0],0,0],[.15,[110,12,2],90,20],[.35,[190,35,6],190,60],[.55,[240,85,14],230,110],[.75,[255,140,28],250,150],[.9,[255,190,64],255,185],[.96,[255,215,120],255,215],[1,[255,250,230],255,250]];
// Fogo-fátuo (J2): chama fria da fosfina, verde-azulada pálida, quase sem brilho.
const FATUOFIRE=[[0,[0,18,24],0,0],[.3,[30,110,130],110,14],[.6,[80,190,200],170,26],[.85,[150,232,230],215,40],[1,[215,252,250],240,60]];
const GASFIRE=[[0,[60,24,0],0,0],[.15,[200,100,16],90,14],[.35,[255,185,55],170,26],[.55,[120,110,200],185,22],[.75,[30,70,255],215,26],[.93,[80,140,255],235,36],[1,[210,230,255],255,70]];
// O brilho do gás é baixo de propósito: a emissão azul somada ao próprio pixel passa de 1 no azul e
// vaza para os outros canais (tone, luz.js), e a chama sairia branca.
export function fireColor(t,gas){
  const R=gas===3?FATUOFIRE:gas?GASFIRE:FIRE;
  t=Math.max(0,Math.min(1,t));
  let k=1;
  while(k<R.length-1&&R[k][0]<t)k++;
  const [t0,c0,a0,g0]=R[k-1],[t1,c1,a1,g1]=R[k],f=(t-t0)/(t1-t0),mix=(a,b)=>Math.round(a+(b-a)*f);
  return [mix(c0[0],c1[0]),mix(c0[1],c1[1]),mix(c0[2],c1[2]),mix(a0,a1),mix(g0,g1)];
}
function drawFire(w,x0,y0,width,height,data,tints,extra){
  const fire=w.fire;
  if(!fire) return 0;
  let total=0;
  const flick=(i,s)=>(hash(w.seed,w.tick>>1,i,s)%1000)/1000;
  const draw=(i,c)=>{
    const x=i%w.width-x0, y=w.top+Math.floor(i/w.width)-y0;
    if(x<0||y<0||x>=width||y>=height) return;
    const p=(y*width+x)*4;
    if(data[p]===DRAW.PART) return;
    data[p]=DRAW.FOGO;tints[p]=c[0];tints[p+1]=c[1];tints[p+2]=c[2];tints[p+3]=c[3];
    if(extra){extra[p]=Math.max(extra[p],c[4]);extra[p+1]=extra[p+2]=0;}
    total+=c[4];
  };
  // Chamas: o calor com um tremor de brilho (o fogo pisca). A chama clareia o ar em volta (halo,
  // mais fraco), desenhado antes para a chama de verdade ficar por cima.
  const W=w.width;
  for(const i of fire.flames){
    const h=fire.heat[i];
    if(h<LUZ.FOGO_HALO||fire.kind[i]===2) continue;
    const c=fireColor(Math.pow(h/255,LUZ.FOGO_CURVA)*LUZ.FOGO_HALO_CALOR,fire.kind[i]===3?3:false);
    c[3]=Math.round(c[3]*LUZ.FOGO_HALO_OPACO);c[4]>>=1;
    for(const j of [i-1,i+1,i-W,i+W]) if(j>=0&&j<w.mat.length&&!fire.heat[j]&&w.mat[j]===M.AR&&!fire.fuel[j]) draw(j,c);
  }
  for(const i of fire.flames){
    const h=fire.heat[i];
    if(!h) continue;
    // Curva: só a base mais quente fica branca; o grosso é amarelo e laranja, as pontas vermelhas.
    draw(i,fireColor(Math.pow(h/255*(0.86+0.24*flick(i,120)),LUZ.FOGO_CURVA),fire.kind[i]===3?3:fire.kind[i]===2));
  }
  // Brasas: a palha queimando, opaca, pulsando. A de fora (encosta no ar) é carvão em brasa; a de
  // dentro, vermelho-escuro quase sem brilho.
  for(const i of fire.embers){
    if(!fire.fuel[i]) continue;
    const out=w.mat[i-1]===M.AR||w.mat[i+1]===M.AR||w.mat[i-W]===M.AR||w.mat[i+W]===M.AR;
    // Quanto mais combustível resta, mais quente: acabou de pegar = amarelo-branco; apagando = vermelho.
    const left=Math.min(1,fire.fuel[i]/LUZ.BRASA_CHEIA), t=0.18+0.72*left;
    // Carvão: miolo negro; só a borda que encosta no ar arde (branco, amarelo, vermelho pelo que
    // resta); a camada logo abaixo, vermelho-escuro sem brilho.
    let c;
    if(out){c=fireColor(t*(0.88+0.2*flick(i,121)),false);c[4]=Math.round(c[4]*LUZ.BRASA_BRILHO);}
    else{
      let near=false;
      for(const j of [i-W-1,i-W+1,i+W-1,i+W+1,i-2,i+2,i-2*W,i+2*W]) if(w.mat[j]===M.AR){near=true;break;}
      c=near?[80+Math.round(40*flick(i,121)),12,4,255,0]:[8,5,4,255,0];
    }
    c[3]=255;
    draw(i,c);
  }
  return total;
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
  const B=w.bio;
  if(extra && w.sol) for(let y=y0,p=0;y<y0+height;y++){
    let i=w.index(x0,y);
    // J2: no gás, G = o tipo; na Pseudomonas, G = a espécie (brilho verde); no óxido, B = o P preso.
    for(let x=x0;x<x0+width;x++,i++,p+=4){
      const g=w.glow[i], m=w.mat[i];extra[p]=g;total+=g;extra[p+3]=0;
      extra[p+1]=m===M.AGUA||m===M.GAS||(m===M.VIDA&&w.solk[i]===ESPECIE.PSEUDOMONAS)?w.solk[i]:0;
      extra[p+2]=m===M.AGUA?w.sol[i]:m===M.OXIDO?w.solk[i]:0;
      // E1: o N e o exsudato (G = o tipo, B = quanto), na água sem outro soluto e no solo. Uma cor por
      // célula: a que mais aparece (a força de cada uma no shader, pintura.js), senão um traço de amônio
      // apaga o âmbar de muito exsudato.
      const n3=B.no3[i], n4=B.nh4[i], ex=B.exs[i];
      if(!(n3|n4|ex)) continue;
      const agua=m===M.AGUA;
      if(agua ? w.solk[i] : !CAP[m] || m===M.VIDA || m===M.OXIDO || m===M.RAIZ) continue;
      const f3=agua?Math.min(n3/50,1)*.6:Math.min(n3/24,1)*.5, f4=!n4?0:agua?Math.min(n4/50,1)*.6:Math.min(Math.max(n4/40,.12),.7)*.55;
      const fe=agua?Math.min(ex/220,1)*.35:Math.min(ex/200,1)*.28;
      if(f3>=f4&&f3>=fe){extra[p+1]=SOL.NITRATO;extra[p+2]=n3;}
      else if(f4>=fe){extra[p+1]=SOL.AMONIO;extra[p+2]=n4;}
      else {extra[p+1]=SOL.EXSUDATO;extra[p+2]=ex;}
    }
  }
  if(extra && w.sol){
    const h=heatOf(w), W=w.width, cool=LUZ.ACIDO_ESFRIA;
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
  const BOLHA=[214,238,244];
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
    if(parts.kind[k]===2){const r=parts.carga[k]===1?gasFlame(parts.life[k]):incandescence(parts.life[k]);c=r;glow=r[3];total+=glow;}
    // Poeira da explosão: fria, sem brilho; some aos poucos no fim da vida.
    // Pó do actinomiceto (G3, carga 1): esporos foscos, sem brilho; somem no fim da vida.
    else if(parts.kind[k]===3&&parts.carga[k]===1){glow=0;fade=Math.min(256,parts.life[k]*16);}
    // Poeira da explosão: acende ao sair e vai apagando até a cor do solo, deixando rastro.
    else if(parts.kind[k]===3){
      const t=Math.min(1,parts.life[k]/(P.DUST_LIFE+P.DUST_LIFE_VAR)), hot=t*t;
      c=[c[0]+((255-c[0])*hot|0),c[1]+((236-c[1])*hot|0),c[2]+((200-c[2])*hot|0)];
      glow=Math.round(LUZ.POEIRA_BRILHO*hot);total+=glow;fade=Math.min(256,parts.life[k]*24);
    }
    // Gota de ácido em voo: fluorescente, lilás.
    else if(parts.solk[k]===1&&parts.sol[k]){c=ACID;glow=LUZ.GOTA_ACIDO;total+=glow;}
    // C1: a gota fina (garoa) aparece mais fraca que a gota cheia.
    else if(parts.kind[k]===0&&parts.mat[k]===M.AGUA&&parts.wat[k]<P.W_AGUA) fade=96+((parts.wat[k]*160/P.W_AGUA)|0);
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
  // A2: a carga de profundidade (cápsula clara, brilhando um pouco) e as bolhas que ela solta.
  for(const c of parts.profundas){
    for(const b of c.bolhas) put(b.x,b.y,DRAW.PART,BOLHA,0,200);
    put(c.x,c.y,DRAW.PART,[235,235,225],60,256);
  }
  total+=drawFire(w,x0,y0,width,height,data,tints,extra);
  if(extra) stain(w,x0,y0,width,height,data,extra,hung);
  for(let n=0;aim && n<aim.length;n+=2) put(aim[n],aim[n+1],DRAW.TRAIL,[255,248,220],0,230);
  return total;
}
