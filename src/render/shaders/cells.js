export const vertex = `#version 300 es
void main() {
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.0-1.0,0.0,1.0);
}`;
export const cells = `#version 300 es
precision highp float;
uniform sampler2D uState;
out vec4 color;
const vec3 palette[9]=vec3[9](
  vec3(.25,.20,.16),vec3(.69,.46,.28),vec3(.54,.28,.17),
  vec3(.31,.21,.14),vec3(.20,.48,.58),vec3(.39,.38,.34),
  vec3(.50,.30,.21),vec3(.89,.77,.50),vec3(.53,.38,.23));
void main(){
  int m=int(texelFetch(uState,ivec2(gl_FragCoord.xy),0).r*255.0+.5);
  color=vec4(palette[m],1.0);
}`;
export const compose = `#version 300 es
precision highp float;
uniform sampler2D uColor;
uniform int uHeight,uScale;
out vec4 color;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  p.y=uHeight-1-p.y;
  color=texelFetch(uColor,p/uScale,0);
}`;
