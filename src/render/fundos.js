// Fundos da cena de teste (imagens do Marco em assets/fundos/). A pintura colore os pixels; o fundo
// visto pelos poros vem de uma destas imagens, escalada para cobrir a cena. Só desenho.
export const FUNDOS=['escuro1','escuro2','escuro3','escuro4','escuro5'];

// Imagem de fundo escalada para cobrir W × H (centralizada, cortando o que sobra).
export async function cover(name,W,H) {
  if(!/^[\w-]+$/.test(name)) throw Error('Nome de fundo inválido: '+name);
  let response;
  for(const ext of ['png','jpg','jpeg','webp']) { response=await fetch('./assets/fundos/'+name+'.'+ext); if(response.ok) break; }
  if(!response.ok) throw Error('Não encontrei assets/fundos/'+name);
  const bitmap=await createImageBitmap(await response.blob());
  const k=Math.max(W/bitmap.width,H/bitmap.height), w=bitmap.width*k, h=bitmap.height*k;
  const canvas=new OffscreenCanvas(W,H), ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(bitmap,(W-w)/2,(H-h)/2,w,h);
  return ctx.getImageData(0,0,W,H).data;
}
