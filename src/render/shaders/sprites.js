import { P } from '../../sim/params.js';

// Sprites compostos na resolução das células: um pixel do sprite é uma célula do solo.
// Cada instância é um recorte do atlas posto numa posição inteira da janela, com espelho e
// rotação em passos de 45 graus (vizinho mais próximo, sem suavização).
export const spriteVertex = `#version 300 es
layout(location=0) in ivec4 aBox;
layout(location=1) in ivec4 aSrc;
layout(location=2) in ivec4 aMode;
uniform ivec2 uSize;
flat out ivec4 vBox;
flat out ivec4 vSrc;
flat out ivec4 vMode;
out vec2 vLocal;
void main(){
  int id=gl_VertexID;
  vec2 corner=vec2(id==1||id==4||id==5?1.:0.,id==2||id==3||id==5?1.:0.);
  vBox=aBox;vSrc=aSrc;vMode=aMode;vLocal=corner*vec2(aBox.zw);
  gl_Position=vec4((vec2(aBox.xy)+vLocal)/vec2(uSize)*2.-1.,0.,1.);
}`;
export const spriteFragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uAtlas;
uniform int uOriginY;
flat in ivec4 vBox;
flat in ivec4 vSrc;
flat in ivec4 vMode;
in vec2 vLocal;
layout(location=0) out vec4 color;
layout(location=1) out vec4 emission;
void main(){
  vec2 q=floor(vLocal)+.5-vec2(vBox.zw)*.5;
  int turn=vMode.y;
  vec2 r=turn==0?q:turn==1?vec2(q.y,-q.x):turn==2?vec2(q.x+q.y,q.y-q.x)*.70710678:vec2(q.x-q.y,q.x+q.y)*.70710678;
  ivec2 p=ivec2(floor(r+vec2(vSrc.zw)*.5));
  if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,vSrc.zw)))discard;
  if(vMode.x==1)p.x=vSrc.z-1-p.x;
  vec4 texel=texelFetch(uAtlas,vSrc.xy+p,0);
  if(texel.a<.5)discard;
  // Metade do escurecimento por profundidade do solo e nenhum por umidade (contrato de assets).
  float depth=float(uOriginY+int(gl_FragCoord.y)-${P.SURFACE});
  float soil=.65+.35*exp(-max(0.,depth)/275.);
  color=vec4(texel.rgb*(1.-.5*(1.-soil)),1.);
  emission=vec4(0.,0.,0.,1.);
}`;
