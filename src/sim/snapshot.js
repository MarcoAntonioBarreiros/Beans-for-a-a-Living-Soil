import { ACTIVE } from './root.js';
import { M,P } from './params.js';
import { hash } from './rng.js';
import { wetEnough, substrate } from './bio.js';

// O destino pertence à vista. Nenhuma camada da simulação é escrita aqui.
export function snapshot(w,root,x0,y0,width,height,data) {
  let p=0;
  for(let y=y0;y<y0+height;y++){
    let i=w.index(x0,y);
    for(let x=x0;x<x0+width;x++,i++){
      const organism=w.bio.organismo(i);
      data[p++]=w.mat[i];data[p++]=w.wat[i];
      let state=organism && wetEnough(w,i) && substrate(w,root,x,y) ? 3 : organism;
      // Bits 3 e 4: ordem do ramo, para o render distinguir eixo, laterais e radicelas.
      if(root && w.mat[i]===M.RAIZ) state|=Math.min(root.ordem[root.at.get(y*w.width+x)]??0,3)<<3;
      data[p++]=state;
      data[p++]=w.bio.intensidade(i);
    }
  }
  for(let n=0;root && n<root.tips.length;n++) {
    const id=root.tips[n], x=root.x[id]-x0, y=root.y[id]-y0;
    if(root.estado[id]===ACTIVE && x>=0 && y>=0 && x<width && y<height)
      data[(y*width+x)*4+2]|=4;
  }
}

export const UNIT=Object.freeze({ESPORO:0,ATIVA:1,DIVIDINDO:2,EPS:3,MORRENDO:4});
// Unidades de população do Bacillus para o render: uma por ladrilho de tw × th células ancorado
// no mundo, quando a colônia ocupa pelo menos 1/UNIT_SHARE dele. O estado sai da simulação:
// seca = esporo; biomassa abaixo do teto = dividindo; acima = morrendo; estável = ativa, ou com
// EPS quando o ladrilho tem areia colada. Saída, 4 valores por unidade: x e y do canto do
// quadro em células da janela, estado, espelho. Só leitura.
export function units(w,root,x0,y0,width,height,out,tw=P.UNIT_W,th=P.UNIT_H) {
  let n=0;
  const limit=out.length>>2, need=Math.max(1,Math.ceil(tw*th/P.UNIT_SHARE));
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
    const sway=alive && (((w.tick>>3)+(h>>>16))&7)===0 ? 1 : 0;
    out[n*4]=tx*tw+h%Math.max(1,tw-8)-2+sway-x0;
    out[n*4+1]=ty*th+(h>>>8)%Math.max(1,th-3)-4-y0;
    out[n*4+2]=state;out[n*4+3]=(h>>>4)&1;
    n++;
  }
  return n;
}
