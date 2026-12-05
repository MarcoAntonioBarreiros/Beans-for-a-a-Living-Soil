import { P } from '../../sim/params.js';

// Sprites compostos na resolução das células: um pixel do sprite é uma célula do solo.
// Cada instância é um retângulo do atlas posto numa posição inteira da janela.
export const spriteVertex = `#version 300 es
layout(location=0) in ivec4 aBox;
layout(location=1) in ivec4 aSrc;
uniform ivec2 uSize;
flat out ivec4 vBox;
flat out ivec4 vSrc;
out vec2 vLocal;
void main(){
  int id=gl_VertexID;
  vec2 corner=vec2(id==1||id==4||id==5?1.:0.,id==2||id==3||id==5?1.:0.);
  vBox=aBox;vSrc=aSrc;vLocal=corner*vec2(aBox.zw);
  gl_Position=vec4((vec2(aBox.xy)+vLocal)/vec2(uSize)*2.-1.,0.,1.);
}`;
export const spriteFragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uAtlas;
uniform int uOriginY;
flat in ivec4 vBox;
flat in ivec4 vSrc;
in vec2 vLocal;
layout(location=0) out vec4 color;
layout(location=1) out vec4 emission;
void main(){
  ivec2 p=clamp(ivec2(vLocal),ivec2(0),vBox.zw-1);
  if(vSrc.z==1)p.x=vBox.z-1-p.x;
  vec4 texel=texelFetch(uAtlas,vSrc.xy+p,0);
  if(texel.a<.5)discard;
  // Metade do escurecimento por profundidade do solo e nenhum por umidade (contrato de assets).
  float depth=float(uOriginY+int(gl_FragCoord.y)-${P.SURFACE});
  float soil=.65+.35*exp(-max(0.,depth)/275.);
  color=vec4(texel.rgb*(1.-.5*(1.-soil)),1.);
  emission=vec4(0.,0.,0.,1.);
}`;
