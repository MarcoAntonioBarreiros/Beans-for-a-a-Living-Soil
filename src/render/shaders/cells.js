export const vertex = `#version 300 es
void main() {
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.0-1.0,0.0,1.0);
}`;
export const compose = `#version 300 es
precision highp float;
uniform sampler2D uColor,uGlow;
uniform int uBloom;
uniform ivec2 uSmall;
uniform int uHeight,uScale;
out vec4 color;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  p.y=uHeight-1-p.y;
  color=texelFetch(uColor,p/uScale,0);
  if(uBloom==1){
    vec2 q=clamp((vec2(p/uScale)+.5)/4.,vec2(.5),vec2(uSmall)-.5);
    color.rgb+=.68*texture(uGlow,q/vec2(textureSize(uGlow,0))).rgb;
  }
}`;
