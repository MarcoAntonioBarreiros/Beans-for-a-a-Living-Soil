import { CAP,P } from '../../sim/params.js';

export const surface = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uState;
uniform ivec2 uOrigin,uSize;
uniform int uEffects,uSpecks;
layout(location=0) out vec4 color;
layout(location=1) out vec4 emission;
const vec3 horizonA[10]=vec3[10](
 vec3(.29,.22,.16),vec3(.66,.47,.30),vec3(.49,.295,.20),vec3(.33,.245,.17),
 vec3(.17,.44,.53),vec3(.44,.42,.36),vec3(.49,.335,.235),vec3(.87,.73,.48),vec3(.50,.37,.24),vec3(.40,.27,.17));
const vec3 horizonB[10]=vec3[10](
 vec3(.32,.175,.12),vec3(.76,.51,.30),vec3(.68,.31,.185),vec3(.35,.245,.16),
 vec3(.19,.46,.55),vec3(.49,.405,.35),vec3(.56,.32,.22),vec3(.90,.75,.50),vec3(.58,.39,.25),vec3(.43,.27,.16));
const float cap[10]=float[10](${Array.from(CAP.subarray(0,10),(v,i)=>(i===4?P.W_AGUA:Math.max(1,v))+'.0').join(',')});
bool enabled(int bit){return (uEffects & bit)!=0;}
float grain(ivec2 p){
  uint h=uint(p.x)*0x9e3779b1u ^ uint(p.y)*0x85ebca77u;
  h=(h^(h>>16u))*0x7feb352du;
  h=(h^(h>>15u))*0x846ca68bu;
  return float((h^(h>>16u))&1023u)/1023.0;
}
int material(ivec2 p){return int(texelFetch(uState,clamp(p,ivec2(0),uSize-1),0).r*255.0+.5);}
int glue(ivec2 p){return int(texelFetch(uState,clamp(p,ivec2(0),uSize-1),0).b*255.0+.5)>>5;}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), world=uOrigin+p;
  vec4 data=texelFetch(uState,p,0);
  int m=int(data.r*255.0+.5), bio=int(data.b*255.0+.5);
  float depth=float(world.y-${P.SURFACE});
  float h=enabled(1)?smoothstep(112.,${P.HORIZON_A+28}.0,depth):0.;
  vec3 base=mix(horizonA[m],horizonB[m],h);
  if(m==7){int order=(bio>>3)&3;base*=order==0?1.:order==1?.87:.76;}
  float n=enabled(2)?grain(world):.5;
  if(m==0 && depth<0.){
    base=mix(vec3(.66,.77,.72),vec3(.87,.82,.66),clamp(float(world.y)/${P.SURFACE}.0,0.,1.));
  }else{
    if(enabled(16) && m==0)
      base=mix(vec3(.25,.195,.145),vec3(.195,.14,.12),h)*(.84+.16*grain(world/4));
    if(enabled(2)){
      float coarse=grain(world/3)-.5;
      float rough=m==3?.25:m==1?.18:m==4?.035:.11;
      base+=base*(rough*(n-.5)+.12*coarse);
      if(m==6) base*=.91+.09*grain(ivec2(world.x/12,world.y));
      if(m==8) base*=.92+.15*grain(world/2);
    }
    if(enabled(4)){
      float wet=clamp(data.g*255./cap[m],0.,1.);
      if(m==4)base=mix(vec3(.28,.54,.58),base,wet)+.065*n;
      else if(m!=7)base*=mix(vec3(1.),vec3(.73,.65,.57),wet);
    }
    if(enabled(8) && m!=0){
      if(material(p-ivec2(0,1))==0)base+=m==4?vec3(.23,.30,.28):vec3(.13,.095,.052);
      if(material(p+ivec2(0,1))==0)base*=.73;
    }
    if(enabled(32))base*=.65+.35*exp(-max(0.,depth)/275.);
  }
  // EPS: película clara sobre o solo colado, com brilhos esparsos; sem halo.
  float film=float(bio>>5)/7.;
  if(film>0. && m!=0 && m!=4){
    // Solo colado: tom azul-esverdeado claro, tanto mais forte quanto mais EPS; brilhos
    // esparsos, como muco; e uma borda clara onde o EPS encontra o solo sem ele.
    base=mix(base,vec3(.62,.86,.84),.36*film);
    if(grain(world*ivec2(3,5)+ivec2(11,7))<.16*film)base+=vec3(.13,.19,.19);
    if(glue(p-ivec2(1,0))==0||glue(p+ivec2(1,0))==0||glue(p-ivec2(0,1))==0||glue(p+ivec2(0,1))==0)
      base+=vec3(.07,.12,.12)*film;
  }
  // Provisório até as unidades com sprite: a colônia aparece em pontos, mais densos quanto
  // maior a biomassa, e não como mancha.
  bool speck=uSpecks==1 && (bio&1)!=0 && grain(world+ivec2(17,31))<.06+.34*data.a;
  if(speck)base=mix(base,vec3(.52,.58,.28),.7);
  vec3 glow=vec3(0.);
  if(enabled(64)){
    if((bio&4)!=0)glow+=vec3(.95,.71,.29);
  }
  color=vec4(min(vec3(1.),base+glow*.55),1.);
  emission=vec4(glow,1.);
}`;

export const blur = `#version 300 es
precision highp float;
uniform sampler2D uInput;
uniform ivec2 uSize,uAxis;
uniform int uDown;
out vec4 color;
vec3 sampleAt(ivec2 p){return texelFetch(uInput,clamp(p,ivec2(0),uSize-1),0).rgb;}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 v=vec3(0.);
  if(uDown==1){
    for(int y=0;y<4;y++)for(int x=0;x<4;x++)v=max(v,sampleAt(4*p+ivec2(x,y)));
  }else{
    v=sampleAt(p)*.375;
    v+=.25*(sampleAt(p-uAxis)+sampleAt(p+uAxis));
    v+=.0625*(sampleAt(p-2*uAxis)+sampleAt(p+2*uAxis));
  }
  color=vec4(v,1.);
}`;
