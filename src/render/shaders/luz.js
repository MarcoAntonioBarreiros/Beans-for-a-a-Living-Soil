import { M, LUZ } from '../../sim/params.js';
import { DRAW } from '../../sim/snapshot.js';

// Luz da cena pintada (M5). Tudo aqui é desenho: lê o retrato da simulação e nunca escreve nela.
//
// Técnica: propagação da luz numa grade (uma amostra por célula, ou por 2 × 2 ou 4 × 4 células),
// a partir de uma textura de emissão. A grade é presa ao mundo, não à câmera: cada amostra cobre
// sempre as mesmas células (múltiplos de D), e uOff é quanto a janela está à frente da grade (0 a
// D-1 células em x e y). Assim a câmera andar uma célula não muda o que cada amostra cobre. Cada passo, a amostra recebe o máximo do que chega das 8
// vizinhas, com queda por distância; o ar deixa passar, a água absorve e tinge, o sólido só deixa a
// luz entrar 1 a 2 células (a borda acende) e nunca a devolve para o outro lado: a parede não deixa
// passar luz. O resultado do quadro anterior é o ponto de partida do seguinte, então a luz alcança
// PASSOS células por quadro e o custo não depende de quantas fontes há (10 ou 2 mil faíscas custam
// o mesmo). A luz do céu desce pelo mesmo caminho, uma linha por passo, abrindo um pouco para os
// lados: entra só onde há abertura e forma o feixe.
//
// Valores de luz e emissão são guardados divididos por ENC (8), para caber também num alvo de 8 bits
// quando o aparelho não renderiza em ponto flutuante.

// A pele da raiz (205, P1) segura a luz como sólido, mas a arte dela já tem o volume (sem relevo nem detalhe).
const OPEN = `bool openCell(int m){return m==${M.AR}||m==${M.GAS}||(m>=200&&m!=205);}
bool liquidCell(int m){return m==${M.AGUA}||m==${M.MUCILAGEM};}`;

// Semente: emissão e tipo de cada amostra de luz (0 = aberto, 0,5 = água, 0,66 a 0,89 = solo, 1 =
// pedra; no solo, o tipo leva também quão claro é o pixel da pintura, que decide quanto a luz entra
// nele: o grão claro pega e passa luz, a fresta escura segura), mais o
// clarão das explosões (luz que a cena recebe, bloqueada pelas paredes como qualquer outra).
export const seed = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uEmit,uState,uColor,uEdge;
uniform ivec2 uView,uOff;
uniform int uD,uFlashN;
uniform float uGain;
uniform vec4 uFlash[8];
uniform vec3 uFlashCor[8];
uniform vec4 uAura;
uniform vec3 uAuraCor;
out vec4 outSeed;
${OPEN}
void main(){
  // base: a primeira célula da amostra, na janela (as da beira da janela ficam só com parte dentro).
  ivec2 q=ivec2(gl_FragCoord.xy), base=q*uD-uOff;
  vec3 e=vec3(0.);vec3 sum=vec3(0.);
  int n=0,solid=0,water=0,hard=0,veg=0;
  float lum=0.;
  for(int dy=0;dy<uD;dy++)for(int dx=0;dx<uD;dx++){
    ivec2 p=base+ivec2(dx,dy);
    if(p.x<0||p.y<0||p.x>=uView.x||p.y>=uView.y)continue;
    vec3 v=texelFetch(uEmit,p,0).rgb;
    e=max(e,v);sum+=v;n++;
    int m=int(texelFetch(uState,p,0).r*255.+.5);
    if(m==${DRAW.VEG}&&v.r+v.g+v.b>0.)veg++;
    solid+=int(!openCell(m)&&!liquidCell(m));water+=int(liquidCell(m));hard+=int(m==${M.PEDRA});
    lum+=dot(texelFetch(uColor,p,0).rgb,vec3(.3,.59,.11));
  }
  if(n>1)e=mix(e,sum/float(n),.5);
  e*=uGain;
  // Lote 24: a emissão da vegetação acesa entra na grade só com LUZ.VEG.GRADE (a poça dela é a da
  // prévia, em render/luzveg.js, somada na composição).
  if(veg>0)e*=${LUZ.VEG.GRADE.toFixed(3)};
  float t=clamp((lum/float(max(n,1))-.12)/.45,0.,1.);
  // Na beira da janela, as células da amostra que ficaram fora dela (contadas no mundo, luz.js):
  // o tipo sai da amostra inteira, e não muda quando a câmera anda.
  ivec4 eo=ivec4(texelFetch(uEdge,q,0)*255.+.5);
  int nt=max(n+eo.r,1);solid+=eo.g;water+=eo.b;hard+=eo.a;
  float type=solid*2>=nt?(hard*2>=nt?1.:.66+.23*t):water*2>=nt?.5:0.;
  if(type<.65){
    vec2 c=vec2(base)+float(uD)*.5;
    for(int k=0;k<uFlashN;k++){
      float d=distance(c,uFlash[k].xy)/max(uFlash[k].z,1.);
      e+=uFlashCor[k]*uFlash[k].w*clamp(1.-d,0.,1.);
    }
    // Aura do colêmbolo: uma fonte pequena no corpo (a propagação a leva pelo ar até as paredes).
    if(uAura.w>0.)e+=uAuraCor*uAura.w*clamp(1.-distance(c,uAura.xy)/uAura.z,0.,1.);
  }
  outSeed=vec4(e,type);
}`;

// Um passo de propagação: luz das fontes (saída 0) e luz do céu (saída 1). O tipo de cada amostra
// vai junto no alfa da luz, para a vizinha ler tipo e luz numa leitura só.
export const propagate = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uSeed,uLight,uSky,uSkyCol;
uniform ivec2 uSize;
uniform float uK,uKd,uSolid,uSolidHard,uFace,uSpread,uBounce,uScatter;
uniform vec3 uWater,uSkyTop;
uniform int uTop,uCol;
layout(location=0) out vec4 outLight;
layout(location=1) out vec4 outSky;
const ivec2 O[8]=ivec2[8](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(1,-1),ivec2(-1,-1));
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy);
  vec4 s=texelFetch(uSeed,q,0);
  bool solid=s.a>.65, water=!solid&&s.a>.25;
  vec3 trans=water?uWater:vec3(1.);
  // Quanto a luz entra no sólido, por célula: solo (grãos, agregados) deixa a face iluminada
  // mostrar a pintura por algumas células; a pedra é opaca.
  float pen=s.a>.95?uSolidHard:clamp(uSolid*(.5+.9*(s.a-.66)/.23),0.,.97);
  // Fontes: o máximo do que chega das vizinhas. Amostra aberta não recebe de sólido (a luz não sai
  // do outro lado da parede); sólido que recebe de sólido perde uSolid por passo (borda acesa).
  vec3 g=vec3(0.);
  bool up[3]=bool[3](false,false,false); // acima é sólido (-1, 0, +1)
  for(int k=0;k<8;k++){
    ivec2 n=q+O[k];
    if(n.x<0||n.y<0||n.x>=uSize.x||n.y>=uSize.y)continue;
    vec4 l=texelFetch(uLight,n,0);
    bool ns=l.a>.65;
    if(O[k].y==-1)up[O[k].x+1]=ns;
    if(!solid&&ns)continue;
    g=max(g,l.rgb*((k<4?uK:uKd)*(solid?(ns?pen:uFace):1.)));
  }
  // Céu: desce da linha de cima (linha 0 = topo da janela), abrindo uSpread para cada lado. O que
  // iria para uma parede fica no feixe (reflete nela): num poço estreito a luz chega ao fundo.
  vec3 sk=vec3(0.);
  if(q.y==0){
    if(uTop==1)sk=uSkyTop;
    // Janela abaixo do topo (fase gerada): o céu que desceu até esta linha (CPU, com a abertura
    // para os lados e, no sólido, a face); a água tinge abaixo, como nas outras linhas.
    else if(uCol==1)sk=uSkyTop*texelFetch(uSkyCol,ivec2(q.x,0),0).r;
  }else{
    float wsum=0.;
    for(int dx=-1;dx<=1;dx++){
      ivec2 n=q+ivec2(dx,-1);
      if(n.x<0||n.x>=uSize.x)continue;
      bool ns=up[dx+1];
      if(!solid&&ns)continue;
      float wgt=dx==0?1.-2.*uSpread:uSpread;
      sk+=texelFetch(uSky,n,0).rgb*wgt*(solid?(ns?pen:uFace):1.);wsum+=wgt;
    }
    if(!solid&&wsum>0.)sk/=wsum;
  }
  sk*=trans;
  // A superfície iluminada pelo céu devolve um pouco de luz para os poros em volta, e o feixe
  // espalha um pouco na poeira do ar (ilumina as paredes do poço por onde desce).
  vec3 bounce=sk*(solid?uBounce:uScatter);
  outLight=vec4(s.rgb+bounce+g*trans,s.a);
  outSky=vec4(sk,1.);
}`;

// A grade andou com a câmera (em amostras inteiras): a luz do quadro anterior é levada junto, para
// cada amostra continuar com a luz do mesmo lugar do mundo; o que entra pela borda começa com a luz
// da vizinha (no salto, uPrev = 0, tudo no escuro). O tipo (alfa da luz) já vem da semente deste quadro.
export const shift = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uSeed,uLight,uSky;
uniform ivec2 uShift,uPrev;
layout(location=0) out vec4 outLight;
layout(location=1) out vec4 outSky;
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy), p=q+uShift;
  float type=texelFetch(uSeed,q,0).a;
  if(uPrev.x==0){outLight=vec4(0.,0.,0.,type);outSky=vec4(0.,0.,0.,1.);return;}
  // A amostra que entra pela borda começa com a luz da vizinha (a da borda antiga), não no escuro:
  // o céu desce sem perda no ar aberto, e um zero na linha que entra pelo topo descia o feixe
  // inteiro como uma linha escura (câmera subindo).
  p=clamp(p,ivec2(0),uPrev-1);
  outLight=vec4(texelFetch(uLight,p,0).rgb,type);outSky=texelFetch(uSky,p,0);
}`;

// Acabamento da parede, na resolução da célula (só com a luz em 2 ou 4 células por amostra).
// A célula aberta longe da parede (as quatro amostras em volta abertas) fica com a luz da grade,
// filtrada como na composição. As outras (o sólido, e o ar ou a água perto de uma amostra sólida:
// a face, as frestas e os poros que a grade não vê) são refeitas célula a célula com a regra da
// propagação, a partir dessa luz: o sólido recebe uFace na face e perde uSolid
// ou uSolidHard por célula para dentro; o aberto não recebe do sólido; o céu desce abrindo uSpread.
// Assim a borda acesa fica nítida, por célula, sem propagar a cena inteira numa célula por amostra.
// Na primeira passada, essas células partem da luz que tinham no quadro anterior (a mesma célula do
// mundo: uShift é quanto a câmera andou, em células); como na grade, a luz anda poucas células por
// quadro e atravessa as placas grossas em alguns quadros. O alfa diz o que é a célula: 0 = luz da
// grade, 1 = ar refeito, ~0,985 = água refeita, abaixo = sólido (quanto a luz entra nele).
export const wall = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uLight,uSky,uState,uColor,uEmit,uPrevL,uPrevS;
uniform ivec2 uView,uOff,uShift,uPrev;
uniform int uD,uInit;
uniform float uK,uKd,uSolid,uSolidHard,uFace,uSpread,uBounce,uScatter,uGain;
uniform vec3 uWater;
layout(location=0) out vec4 outL;
layout(location=1) out vec4 outS;
${OPEN}
const ivec2 O[8]=ivec2[8](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(1,-1),ivec2(-1,-1));
bool solidA(float a){return a>0.&&a<.975;}
vec2 gridUV(ivec2 p){return (vec2(p)+.5+vec2(uOff))/float(uD)/vec2(textureSize(uLight,0));}
// Vizinha: a célula refeita, ou, fora da janela, a luz da grade naquele ponto (aberta ou sólida pelo
// tipo da amostra), para a beira da janela não ficar sem o céu e sem a luz que vem de fora.
void near(ivec2 n,out vec4 l,out vec4 s){
  if(n.x>=0&&n.y>=0&&n.x<uView.x&&n.y<uView.y){l=texelFetch(uPrevL,n,0);s=texelFetch(uPrevS,n,0);return;}
  float a=texelFetch(uLight,clamp((n+uOff)/uD,ivec2(0),textureSize(uLight,0)-1),0).a>.65?.5:0.;
  l=vec4(texture(uLight,gridUV(n)).rgb,a);s=vec4(texture(uSky,gridUV(n)).rgb,a);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  if(uInit==1){
    int m=int(texelFetch(uState,p,0).r*255.+.5);
    bool open=openCell(m)||liquidCell(m);
    ivec2 top=textureSize(uLight,0)-1;
    vec2 u=(vec2(p)+.5+vec2(uOff))/float(uD)-.5;
    ivec2 i0=ivec2(floor(u));
    bool far=open;
    for(int k=0;k<16;k++)far=far&&texelFetch(uLight,clamp(i0+ivec2(k&3,k>>2)-1,ivec2(0),top),0).a<.65;
    if(far){outL=vec4(texture(uLight,gridUV(p)).rgb,0.);outS=vec4(texture(uSky,gridUV(p)).rgb,0.);return;}
    // Quanto a luz entra nesta célula sólida (a mesma conta da semente, com o claro do pixel).
    float t=clamp((dot(texelFetch(uColor,p,0).rgb,vec3(.3,.59,.11))-.12)/.45,0.,1.);
    float a=open?(liquidCell(m)?.985:1.):m==${M.PEDRA}?uSolidHard:clamp(uSolid*(.5+.9*t),.01,.97);
    // Sem valor refeito no quadro anterior (célula que entrou na janela, ou que era longe da
    // parede), parte da luz da grade.
    ivec2 o=p+uShift;
    vec4 pl=vec4(0.),ps=vec4(0.);
    if(o.x>=0&&o.y>=0&&o.x<uPrev.x&&o.y<uPrev.y){pl=texelFetch(uPrevL,o,0);ps=texelFetch(uPrevS,o,0);}
    if(pl.a==0.){pl.rgb=texture(uLight,gridUV(p)).rgb;ps.rgb=texture(uSky,gridUV(p)).rgb;}
    outL=vec4(pl.rgb,a);outS=vec4(ps.rgb,a);
    return;
  }
  vec4 me=texelFetch(uPrevL,p,0);
  if(me.a==0.){outL=me;outS=texelFetch(uPrevS,p,0);return;}
  bool solid=solidA(me.a), water=!solid&&me.a<.995;
  float pen=me.a;
  vec3 trans=water?uWater:vec3(1.);
  vec3 sk=vec3(0.);float wsum=0.;
  for(int dx=-1;dx<=1;dx++){
    vec4 nl,ns;near(p+ivec2(dx,-1),nl,ns);
    bool nsol=solidA(ns.a);
    if(!solid&&nsol)continue;
    float w=dx==0?1.-2.*uSpread:uSpread;
    sk+=ns.rgb*w*(solid?(nsol?pen:uFace):1.);wsum+=w;
  }
  if(!solid&&wsum>0.)sk/=wsum;
  sk*=trans;
  vec3 g=vec3(0.);
  for(int k=0;k<8;k++){
    vec4 nl,ns;near(p+O[k],nl,ns);
    bool nsol=solidA(nl.a);
    if(!solid&&nsol)continue;
    g=max(g,nl.rgb*((k<4?uK:uKd)*(solid?(nsol?pen:uFace):1.)));
  }
  // Lote 24: como na semente, a emissão da vegetação acesa entra só com LUZ.VEG.GRADE (a luz dela é a
  // poça, somada na composição); sem isso a borda da parede refeita estourava perto das plantas.
  outL=vec4(texelFetch(uEmit,p,0).rgb*uGain*(int(texelFetch(uState,p,0).r*255.+.5)==${DRAW.VEG}?${LUZ.VEG.GRADE.toFixed(3)}:1.)+sk*(solid?uBounce:uScatter)+g*trans,me.a);
  outS=vec4(sk,me.a);
}`;

// Bloom: redução (a primeira, da emissão por célula, guarda metade do máximo para a faísca de um
// pixel não sumir) e desfoque separável de 5 amostras em cada escala.
export const bloomDown = `#version 300 es
precision highp float;
uniform sampler2D uInput;
uniform ivec2 uSize;
uniform int uFirst;
out vec4 color;
vec3 at(ivec2 p){return texelFetch(uInput,clamp(p,ivec2(0),uSize-1),0).rgb;}
void main(){
  ivec2 p=2*ivec2(gl_FragCoord.xy);
  vec3 a=at(p),b=at(p+ivec2(1,0)),c=at(p+ivec2(0,1)),d=at(p+ivec2(1,1));
  vec3 avg=(a+b+c+d)*.25;
  color=vec4(uFirst==1?mix(avg,max(max(a,b),max(c,d)),.5):avg,1.);
}`;
export const bloomBlur = `#version 300 es
precision highp float;
uniform sampler2D uInput;
uniform ivec2 uSize,uAxis;
out vec4 color;
vec3 at(ivec2 p){return texelFetch(uInput,clamp(p,ivec2(0),uSize-1),0).rgb;}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 v=at(p)*.375+.25*(at(p-uAxis)+at(p+uAxis))+.0625*(at(p-2*uAxis)+at(p+2*uAxis));
  color=vec4(v,1.);
}`;

// Composição na tela: albedo das células (pixel nítido) vezes a luz (suave, filtrada), emissão
// própria, bloom em quatro escalas, bola de luz do clarão, tinta da cena e mapeamento de tons.
export const composite = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uColor,uEmit,uState,uLight,uSky,uB0,uB1,uB2,uB3,uCellL,uCellS,uPoca;
uniform int uPocaOn;
uniform vec2 uPocaOff;
uniform ivec2 uView,uShake,uOff;
uniform int uHeight,uScale,uD,uLit,uBloomOn,uFlashN,uCell;
uniform float uAmb,uAmbBg,uBgLight,uHaze,uHazeWater,uExposure,uKnee,uRelief,uDetail;
uniform vec3 uTint,uHora;
uniform float uCorpoHora;
uniform vec4 uBloomW,uFlash[8],uAura;
uniform vec3 uFlashCor[8];
uniform vec3 uAuraCor;
out vec4 color;
${OPEN}
const float ENC=8.;
float lumAt(ivec2 p){return dot(texelFetch(uColor,clamp(p,ivec2(0),uView-1),0).rgb,vec3(.3,.59,.11));}
// Luz numa célula, para a direção do relevo: a do acabamento da parede (por célula), ou a da amostra.
vec3 lightAt(ivec2 p){
  if(uCell==1)return texelFetch(uCellL,clamp(p,ivec2(0),uView-1),0).rgb;
  return texelFetch(uLight,clamp((p+uOff)/uD,ivec2(0),textureSize(uLight,0)-1),0).rgb;
}
vec3 tone(vec3 c){
  c*=uExposure;
  // O que passa de 1 vaza para os outros canais: fonte forte estoura para o branco.
  float over=max(max(c.r,max(c.g,c.b))-1.,0.);
  c+=over*.12;
  // Abaixo do joelho, a cor sai igual; acima, comprime até 1.
  float k=uKnee;
  vec3 hi=k+(1.-k)*(1.-exp(-(c-k)/(1.-k)));
  return mix(c,hi,step(vec3(k),c));
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  p.y=uHeight-1-p.y;p+=uShake;
  vec2 cf=(vec2(p)+.5)/float(uScale);
  ivec2 c=clamp(ivec2(floor(cf)),ivec2(0),uView-1);
  vec3 albedo=texelFetch(uColor,c,0).rgb;
  vec3 em=texelFetch(uEmit,c,0).rgb*ENC;
  int m=int(texelFetch(uState,c,0).r*255.+.5);
  vec3 bloom=vec3(0.);
  if(uBloomOn==1){
    vec2 u=cf/vec2(uView);
    bloom=(texture(uB0,u*vec2(uView)/2./vec2(textureSize(uB0,0))).rgb*uBloomW.x
         +texture(uB1,u*vec2(uView)/4./vec2(textureSize(uB1,0))).rgb*uBloomW.y
         +texture(uB2,u*vec2(uView)/8./vec2(textureSize(uB2,0))).rgb*uBloomW.z
         +texture(uB3,u*vec2(uView)/16./vec2(textureSize(uB3,0))).rgb*uBloomW.w)*ENC;
  }
  if(uLit==0){color=vec4(min(albedo+em*.25+bloom*.5,1.),1.);return;}
  vec2 lu=(cf+vec2(uOff))/float(uD)/vec2(textureSize(uLight,0));
  vec3 L=texture(uLight,lu).rgb*ENC, S=texture(uSky,lu).rgb*ENC;
  bool solidCell=!openCell(m)&&!liquidCell(m)&&m!=205;
  if(solidCell){
    // No sólido, a luz é a da própria célula (pixel nítido, como na pixel art): o contorno não
    // borra. Com a luz em 2 ou 4 células por amostra, ela vem do acabamento da parede, por célula.
    if(uD==1){L=texelFetch(uLight,c+uOff,0).rgb*ENC;S=texelFetch(uSky,c+uOff,0).rgb*ENC;}
    // Com 2 ou 4 células por amostra, o acabamento da parede dá a luz por célula.
    else if(uCell==1){L=texelFetch(uCellL,c,0).rgb*ENC;S=texelFetch(uCellS,c,0).rgb*ENC;}
    // Relevo pela pintura: o claro do pixel é a altura. O grão acende do lado que encara a fonte
    // (a luz vem de onde ela é mais forte; a do céu, de cima) e escurece do lado oposto.
    vec2 h=vec2(lumAt(c+ivec2(1,0))-lumAt(c-ivec2(1,0)),lumAt(c+ivec2(0,1))-lumAt(c-ivec2(0,1)));
    vec2 slope=-h*2.;
    float l0=dot(L,vec3(.3,.59,.11));
    vec2 g=vec2(dot(lightAt(c+ivec2(1,0))-lightAt(c-ivec2(1,0)),vec3(.3,.59,.11)),
                dot(lightAt(c+ivec2(0,1))-lightAt(c-ivec2(0,1)),vec3(.3,.59,.11)));
    float gs=length(g);
    vec2 dir=gs>1e-5?g/gs:vec2(0.);
    float str=clamp(gs/(l0+.02),0.,1.);
    // No miolo a luz é quase igual em volta e não dá direção: vale a de reserva (de cima, um pouco
    // da esquerda), para o grão ter volume também longe da borda.
    dir=normalize(mix(vec2(-.5,-.85),dir,str)+1e-5);
    L*=clamp(1.+uRelief*max(str,.6)*dot(slope,dir),.25,2.);
    S*=clamp(1.+uRelief*dot(slope,vec2(0.,-1.)),.25,2.);
  }
  // Detalhe: o contraste local da pintura reforçado no sólido (o miolo do grão não fica liso).
  if(solidCell){
    float l=lumAt(c), avg=.25*(lumAt(c+ivec2(1,0))+lumAt(c-ivec2(1,0))+lumAt(c+ivec2(0,1))+lumAt(c-ivec2(0,1)));
    albedo*=clamp(1.+uDetail*(l-avg)/(avg+.06),.4,1.8);
  }
  // Aura do colêmbolo: luz ambiente a mais em volta dele (sem bloqueio), plena até uAura.w e
  // sumindo suave até a borda (uAura.z de raio).
  vec3 aura=vec3(0.);
  if(uAura.z>0.)aura=uAuraCor*(1.-smoothstep(uAura.w,1.,distance(cf,uAura.xy)/uAura.z));
  // Lote 24: a poça da vegetação acesa (render/luzveg.js), como na prévia: luz somada à da cena, sem
  // relevo, macia (amostras de 2 × 2 células alinhadas ao mundo, filtradas).
  vec3 Pv=uPocaOn==1?texture(uPoca,(cf+uPocaOff)*.5/vec2(textureSize(uPoca,0))).rgb:vec3(0.);
  L+=Pv;
  vec3 col;
  // Fundo (visto pelos poros): mais escuro que a frente. O feixe do céu aparece na poeira do ar.
  // O céu ilumina o fundo por inteiro (acima da superfície é dia; no poro, o feixe bate na parede
  // do fundo); a luz das fontes chega ao fundo enfraquecida.
  if(openCell(m)&&m<200)col=albedo*(uAmbBg+aura*(uAmbBg/max(uAmb,1e-3))+uTint*.5+L*uBgLight+Pv*(1.-uBgLight)+S)+S*uHaze;
  else if(liquidCell(m))col=albedo*(uAmb+aura+uTint+L+S)+S*uHazeWater*vec3(.45,.85,.9);
  // O corpo do colêmbolo: a luz que ele recebe tem teto (a própria aura não o estoura no branco).
  else if(m==${DRAW.CORPO})col=albedo*min(uAmb+aura+uTint+L+S,vec3(${LUZ.AURA_CORPO.toFixed(3)}));
  else col=albedo*(uAmb+aura+uTint+L+S);
  // Hora do dia (C1): a cor iluminada da cena escurece e esfria à noite e esquenta no nascer e no pôr
  // do sol; no corpo do colêmbolo, só parte (ele continua legível). A emissão fica fora.
  col*=m==${DRAW.CORPO}?mix(vec3(1.),uHora,uCorpoHora):uHora;
  col+=em+bloom;
  // Vegetação do Lote 24: acesa pela própria luz e pela do céu, o pixel não estoura no branco; se
  // passar de 1, a cor desce inteira (o matiz fica).
  if(m==${DRAW.VEG}){float mx=max(col.r,max(col.g,col.b));if(mx>${LUZ.VEG.TETO.toFixed(3)})col*=${LUZ.VEG.TETO.toFixed(3)}/mx;}
  // Clarão da explosão (fria: ar comprimido, bolsão de gás): branco, curto, some no cinza (só desenho).
  for(int k=0;k<uFlashN;k++){
    float d=distance(cf,uFlash[k].xy)/max(uFlash[k].z,1.);
    float a=exp(-d*d*2.5)*uFlash[k].w;
    // Onda de choque: anel fino que se abre a 3 raios da bola e some junto.
    float ring=(d-3.)/.35;a+=exp(-ring*ring)*uFlash[k].w*.6;
    col+=a*mix(vec3(1.,.98,.94),uFlashCor[k],clamp(d,0.,1.));
  }
  color=vec4(tone(col),1.);
}`;
