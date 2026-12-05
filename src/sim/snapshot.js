import { ACTIVE } from './root.js';
import { wetEnough, substrate } from './bio.js';

// O destino pertence à vista. Nenhuma camada da simulação é escrita aqui.
export function snapshot(w,root,x0,y0,width,height,data) {
  let p=0;
  for(let y=y0;y<y0+height;y++){
    let i=w.index(x0,y);
    for(let x=x0;x<x0+width;x++,i++){
      const organism=w.bio.organismo(i);
      data[p++]=w.mat[i];data[p++]=w.wat[i];
      data[p++]=organism && wetEnough(w,i) && substrate(w,root,x,y) ? 3 : organism;
      data[p++]=w.bio.intensidade(i);
    }
  }
  for(let n=0;n<root.tips.length;n++) {
    const id=root.tips[n], x=root.x[id]-x0, y=root.y[id]-y0;
    if(root.estado[id]===ACTIVE && x>=0 && y>=0 && x<width && y<height)
      data[(y*width+x)*4+2]|=4;
  }
}
