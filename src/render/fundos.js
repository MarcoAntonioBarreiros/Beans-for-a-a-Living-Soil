// Fundos da cena de teste (imagens do Marco em assets/fundos/). A pintura colore os pixels; o fundo
// visto pelos poros vem de uma destas imagens, escalada para cobrir a cena (na fase gerada, repetida
// sem esticar). Só desenho.
export const FUNDOS=['escuro1','escuro2','escuro3','escuro4','escuro5'];

async function carregar(name) {
  if(!/^[\w-]+$/.test(name)) throw Error('Nome de fundo inválido: '+name);
  let response;
  for(const ext of ['png','jpg','jpeg','webp']) { response=await fetch('./assets/fundos/'+name+'.'+ext); if(response.ok) break; }
  if(!response.ok) throw Error('Não encontrei assets/fundos/'+name);
  return createImageBitmap(await response.blob());
}

// Imagem de fundo com `largura` células de largura (na fase: uma tela, como na cena de teste),
// repetida em espelho até cobrir W × H. É o fundo da fase gerada: esticar uma imagem só sobre a
// fase inteira engrossava os pixels dela (as imagens já são pixel art, uns 6 pixels por ponto).
export async function ladrilhar(name,W,H,largura) {
  const bitmap=await carregar(name), k=(largura||bitmap.width)/bitmap.width;
  const bw=Math.round(bitmap.width*k), bh=Math.round(bitmap.height*k);
  const canvas=new OffscreenCanvas(W,H), ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  for(let ty=0;ty*bh<H;ty++) for(let tx=0;tx*bw<W;tx++){
    ctx.setTransform(tx&1?-1:1,0,0,ty&1?-1:1,tx*bw+(tx&1?bw:0),ty*bh+(ty&1?bh:0));
    ctx.drawImage(bitmap,0,0,bw,bh);
  }
  return ctx.getImageData(0,0,W,H).data;
}

// Imagem de fundo escalada para cobrir W × H (centralizada, cortando o que sobra).
export async function cover(name,W,H) {
  const bitmap=await carregar(name);
  const k=Math.max(W/bitmap.width,H/bitmap.height), w=bitmap.width*k, h=bitmap.height*k;
  const canvas=new OffscreenCanvas(W,H), ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(bitmap,(W-w)/2,(H-h)/2,w,h);
  return ctx.getImageData(0,0,W,H).data;
}
