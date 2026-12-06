import { CAP, P, M } from '../../sim/params.js';

// Cena pintada (?cena=teste). Cada sólido mostra a cor do seu grão (a que viaja com ele); a umidade
// só escurece e dá um brilho leve, sem pontos; o ar mostra o fundo pintado; a água livre é um
// líquido: cor contínua pela profundidade a partir da superfície, uma linha clara na superfície e
// alguma transparência sobre o fundo. Nada de ruído por célula: o padrão vem da pintura.
export const paintedSurface = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uState,uTint,uPaint,uBg;
uniform ivec2 uOrigin,uSize,uBgSize;
uniform int uViaja,uFundo,uEffects,uSpecks;
layout(location=0) out vec4 color;
layout(location=1) out vec4 emission;
const float cap[${CAP.length}]=float[${CAP.length}](${Array.from(CAP, (v, i) => (i === M.AGUA ? P.W_AGUA : Math.max(1, v)) + '.0').join(',')});
const float rest=${P.PINTURA_UMIDO}.0/256.0;
int material(ivec2 p){
  if(p.x<0||p.y<0||p.x>=uSize.x||p.y>=uSize.y)return -1;
  return int(texelFetch(uState,p,0).r*255.0+.5);
}
bool open(int m){return m==${M.AR}||m==${M.GAS};}
// Fundo visto pelos poros: paralaxe leve (0,8) e sombra perto das paredes (oclusão simples).
vec3 behind(ivec2 p,ivec2 world){
  if(uFundo==0)return vec3(.035,.03,.028);
  ivec2 q=clamp(world-uOrigin/5,ivec2(0),uBgSize-1);
  vec3 bg=texelFetch(uBg,q,0).rgb;
  float solid=0.;
  for(int k=0;k<8;k++){
    ivec2 d=ivec2(k==0?3:k==1?-3:k==2?0:k==3?0:k==4?2:k==5?-2:k==6?2:-2,
                  k==0?0:k==1?0:k==2?3:k==3?-3:k==4?2:k==5?2:k==6?-2:-2);
    int m=material(p+d);
    solid+=(m>0 && m!=${M.AGUA})?1.:0.;
  }
  return bg*(1.-.5*solid/8.);
}
vec3 grainColor(ivec2 p,ivec2 world){
  return uViaja==1?texelFetch(uTint,p,0).rgb:texelFetch(uPaint,clamp(world,ivec2(0),textureSize(uPaint,0)-1),0).rgb;
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), world=uOrigin+p;
  vec4 data=texelFetch(uState,p,0);
  int m=int(data.r*255.0+.5);
  emission=vec4(0.);
  // Água pintada e ainda parada (ancorada): é a pintura, pixel a pixel.
  if(m==${M.AGUA} && texelFetch(uTint,p,0).a>.5){color=vec4(grainColor(p,world),1.);return;}
  if(open(m)||m==${M.AGUA}){
    // Fração de água na vizinhança 3 × 3. A água que se espalha alterna células de água e de ar
    // (xadrez da simulação); o desenho junta as duas num líquido contínuo.
    int water=0,solid=0;
    for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){
      int q=material(p+ivec2(dx,dy));
      water+=int(q==${M.AGUA});solid+=int(q>0&&q!=${M.AGUA}&&!open(q));
    }
    bool liquid=water>=3 && solid<=3 && (m==${M.AGUA}||water>=4);
    if(liquid){
      // Profundidade: linhas acima que ainda têm água na faixa de 3 células, até 24.
      int depth=0;
      for(int k=1;k<=24;k++){
        ivec2 q=p-ivec2(0,k);
        if(material(q)!=${M.AGUA}&&material(q-ivec2(1,0))!=${M.AGUA}&&material(q+ivec2(1,0))!=${M.AGUA})break;
        depth=k;
      }
      float t=clamp(float(depth)/20.,0.,1.);
      vec3 c=mix(behind(p,world),mix(vec3(.30,.56,.60),vec3(.07,.21,.33),t),mix(.55,.88,t));
      if(depth==0){c=mix(c,vec3(.74,.88,.86),.4);emission=vec4(.04,.06,.06,1.);}
      color=vec4(c,1.);return;
    }
    if(open(m)){color=vec4(behind(p,world),1.);return;}
    // Água entre grãos: o grão vizinho molhado, sem ponto claro. Gota solta no ar: azul escuro.
    ivec2 s=ivec2(-1);
    for(int k=0;k<8&&s.x<0;k++){
      ivec2 o=k==0?ivec2(0,1):k==1?ivec2(-1,0):k==2?ivec2(1,0):k==3?ivec2(0,-1):k==4?ivec2(-1,1):k==5?ivec2(1,1):k==6?ivec2(-1,-1):ivec2(1,-1);
      int q=material(p+o);
      if(q>0&&q!=${M.AGUA}&&!open(q))s=p+o;
    }
    vec3 c=s.x<0?mix(behind(p,world),vec3(.16,.36,.42),.7):grainColor(s,uOrigin+s)*.66;
    color=vec4(c,1.);return;
  }
  vec3 base=grainColor(p,world);
  // Umidade relativa ao estado pintado (rest): mais seco clareia e perde cor; mais úmido escurece
  // e ganha um brilho leve na face de cima, onde a luz bate.
  float wet=clamp(data.g*255./cap[m],0.,1.)-rest;
  if(abs(wet)<.03)wet=0.; // arredondamento da umidade inicial: a pintura sai igual
  if(cap[m]>1. && wet!=0.){
    if(wet<0.){
      float l=dot(base,vec3(.3,.59,.11));
      base=mix(base,vec3(l)*1.18+.03,clamp(-wet*1.1,0.,.6));
    }else{
      base*=1.-clamp(wet*1.3,0.,.32);
      // Brilho só em face exposta (vizinhos laterais sólidos), não em grão solto isolado.
      int up=material(p-ivec2(0,1)),l=material(p-ivec2(1,0)),r=material(p+ivec2(1,0));
      if((open(up)||up==${M.AGUA}) && !open(l) && !open(r))base+=vec3(.07,.085,.085)*clamp(wet*4.,0.,1.);
    }
  }
  color=vec4(base,1.);
}`;
