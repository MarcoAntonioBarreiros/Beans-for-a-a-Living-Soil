import { CAP, P, M, LUZ, SOL, LAGO_VIVO } from '../../sim/params.js';
import { ESPECIE } from '../../sim/recife.js';
import { DRAW } from '../../sim/snapshot.js';
const f = v => Number(v).toFixed(4);

// Cena pintada (?cena=teste). Cada sólido mostra a cor do seu grão (a que viaja com ele); a umidade
// só escurece e dá um brilho leve, sem pontos; o ar mostra o fundo pintado; a água livre é um
// líquido: cor contínua pela profundidade a partir da superfície, uma linha clara na superfície e
// alguma transparência sobre o fundo. Nada de ruído por célula: o padrão vem da pintura.
// Saída 0: a cor (o albedo, que a luz do M5 multiplica). Saída 1: a emissão em alta faixa, dividida
// por 8 (cabe também num alvo de 8 bits): faíscas incandescentes, brilho frio das reações e a
// luminescência da pluma de fósforo. Só o que tem causa emite.
export const paintedSurface = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uState,uTint,uPaint,uBg,uAir,uExtra;
uniform vec4 uAirRect;
uniform ivec2 uOrigin,uSize,uBgSize;
uniform int uViaja,uFundo,uEffects,uSpecks;
uniform float uTime;
layout(location=0) out vec4 color;
layout(location=1) out vec4 emission;
const float cap[${CAP.length}]=float[${CAP.length}](${Array.from(CAP, (v, i) => (i === M.AGUA ? P.W_AGUA : Math.max(1, v)) + '.0').join(',')});
const float rest=${P.PINTURA_UMIDO}.0/256.0;
const float ENC=8.;
// Brilho frio das reações (efervescência, jato): branco-ciano.
const vec3 COLD=vec3(.55,.95,1.);
int material(ivec2 p){
  if(p.x<0||p.y<0||p.x>=uSize.x||p.y>=uSize.y)return -1;
  return int(texelFetch(uState,p,0).r*255.0+.5);
}
// A pele da raiz (205, P1) é sólida: faz sombra e borda como o solo.
bool open(int m){return m==${M.AR}||m==${M.GAS}||(m>=200&&m!=205);}
// Fundo visto pelos poros: paralaxe leve (0,8) e sombra perto das paredes (oclusão simples).
vec3 behind(ivec2 p,ivec2 world){
  if(uFundo==0)return vec3(.035,.03,.028);
  ivec2 q=clamp(world-uOrigin/5,ivec2(0),uBgSize-1);
  vec3 bg=texelFetch(uBg,q,0).rgb;
  // Fundo nítido (M5): a pintura escurecida e com menos contraste, sem o desfoque do fundo derivado
  // (aceso pela luz, o desfoque virava borrão).
  vec3 pt=texelFetch(uPaint,clamp(q,ivec2(0),textureSize(uPaint,0)-1),0).rgb;
  bg=mix(bg,(vec3(.32)+(pt-vec3(.32))*.75)*.5,${f(LUZ.FUNDO_NITIDO)});
  float solid=0.;
  for(int k=0;k<8;k++){
    ivec2 d=ivec2(k==0?3:k==1?-3:k==2?0:k==3?0:k==4?2:k==5?-2:k==6?2:-2,
                  k==0?0:k==1?0:k==2?3:k==3?-3:k==4?2:k==5?2:k==6?-2:-2);
    int m=material(p+d);
    solid+=(m>0 && m!=${M.AGUA})?1.:0.;
  }
  return bg*(1.-.5*solid/8.);
}
// Gás no ar simulado: véu transparente só pela densidade (textura grossa, filtrada), sem realce de
// borda; o miolo denso continua deixando ver o fundo, sem virar pasta, e os fios dos redemoinhos
// aparecem pela própria variação da densidade. Poucos níveis com pontilhado ordenado (pixel art).
// J2: três densidades (R: gás leve, metano e ar preso; G: CO₂; B: N₂O), cada uma com o seu tom: o
// CO₂ cinza-azulado, mais denso (névoa baixa que escorre); o N₂O rosado e ralo.
vec3 airAt(vec2 w){return texture(uAir,(w-uAirRect.zw+.5)/uAirRect.xy).rgb*1.6;}
vec4 gasHaze(ivec2 world){
  if(uAirRect.x<=0.)return vec4(0.);
  vec3 g=airAt(vec2(world));
  float tot=g.r+g.g*1.5+g.b;
  if(tot<=0.003)return vec4(0.);
  // Opacidade cresce com a densidade e satura devagar (máx. ~42%): borda e miolo no mesmo véu.
  float a=.42*(1.-exp(-tot*1.1));
  int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  float t=(float(b[(world.y&3)*4+(world.x&3)])+.5)/16.;
  vec3 tint=(vec3(.74,.84,.82)*g.r+vec3(.50,.56,.68)*g.g*1.5+vec3(.88,.70,.80)*g.b)/tot;
  return vec4(tint,floor(a*8.+t)/8.);
}
vec3 withGas(vec3 c,ivec2 world){
  vec4 h=gasHaze(world);
  return h.a>0.?mix(c,h.rgb,h.a):c;
}
// Tom do gás pelo tipo (solk na camada extra): fosfina amarelo-pálida, CO₂ cinza-azulado, N₂O rosado.
vec3 gasTom(int k,vec3 c){
  return k==${SOL.FOSFINA}?mix(c,vec3(.96,.93,.58),.55):k==${SOL.CO2}?mix(c,vec3(.52,.58,.70),.55):k==${SOL.N2O}?mix(c,vec3(.88,.70,.80),.5):c;
}
vec3 grainColor(ivec2 p,ivec2 world){
  return uViaja==1?texelFetch(uTint,p,0).rgb:texelFetch(uPaint,clamp(world,ivec2(0),textureSize(uPaint,0)-1),0).rgb;
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), world=uOrigin+p;
  vec4 data=texelFetch(uState,p,0);
  int m=int(data.r*255.0+.5);
  emission=vec4(0.);
  // Partículas livres, rastro e mira (códigos de desenho 200 a 202): a cor vem pronta na camada de
  // cor; a emissão (faíscas), na camada extra.
  // Fogo (203): a cor do calor sobre o que está atrás, com a opacidade no alfa.
  if(m==203){
    vec4 t=texelFetch(uTint,p,0);
    float g=texelFetch(uExtra,p,0).r;
    color=vec4(mix(behind(p,world),t.rgb,t.a),1.);emission=vec4(t.rgb*g*${f(LUZ.EMISSAO)}/ENC,1.);return;
  }
  // Vegetação do Lote 24 (render/luzveg.js): a cor do desenho, chapada (sem relevo nem umidade; a
  // seca e o ácido já estão na cor da célula; a mancha do ácido por cima, como no grão). A que dá luz
  // fica acesa: o brilho sobe mantendo o matiz (até VEG.QUENTE_MAX vezes, sem lavar para o branco) e
  // emite essa cor, com a força que veio no R da camada extra (0 a 1 = 0 a 2).
  if(m==${DRAW.VEG}){
    vec4 x=texelFetch(uExtra,p,0);
    vec3 c=texelFetch(uTint,p,0).rgb;
    if(x.a>0.)c=mix(c,c*vec3(.75,.45,1.3)+vec3(.10,.02,.22),x.a);
    color=vec4(c,1.);
    if(x.r>0.){
      float k=min(${f(LUZ.VEG.QUENTE_MAX)},${f(LUZ.VEG.QUENTE_ALVO / 255)}/max(max(c.r,max(c.g,c.b)),.01));
      emission=vec4(min(c*k,vec3(1.))*x.r*2.*${f(LUZ.VEG.EMISSAO)}/ENC,1.);
    }
    return;
  }
  if(m>=200){
    vec3 c=texelFetch(uTint,p,0).rgb;
    float g=texelFetch(uExtra,p,0).r;
    color=vec4(c,1.);emission=vec4(c*g*${f(LUZ.EMISSAO)}/ENC,1.);return;
  }
  // Água pintada e ainda parada (ancorada): é a pintura, pixel a pixel.
  if(m==${M.AGUA} && texelFetch(uTint,p,0).a>.995){color=vec4(grainColor(p,world),1.);return;}
  // Gás: dentro d'água é bolha (miolo claro, borda brilhante); no ar, um véu quase invisível.
  if(m==${M.GAS}){
    int water=0;
    for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++)water+=int(material(p+ivec2(dx,dy))==${M.AGUA});
    if(water>0){
      bool rim=material(p+ivec2(1,0))==${M.AGUA}||material(p-ivec2(1,0))==${M.AGUA}||material(p+ivec2(0,1))==${M.AGUA}||material(p-ivec2(0,1))==${M.AGUA};
      vec3 c=mix(vec3(.30,.56,.60),vec3(.80,.93,.92),.45);
      int gk=int(texelFetch(uExtra,p,0).g*255.+.5);
      c=gasTom(gk,c);
      if(rim)c=mix(c,vec3(.93,.99,.98),.55);
      float gl=texelFetch(uExtra,p,0).r;
      color=vec4(c,1.);emission=vec4(COLD*gl*${f(LUZ.EMISSAO_REACAO)}/ENC,1.);return;
    }
    int gk=int(texelFetch(uExtra,p,0).g*255.+.5);
    color=vec4(withGas(gasTom(gk,mix(behind(p,world),vec3(.62,.74,.76),.22)),world),1.);return;
  }
  // Mucilagem: gel translúcido com a cor da paleta, brilho na face de cima.
  if(m==${M.MUCILAGEM}){
    vec3 c=mix(behind(p,world),texelFetch(uTint,p,0).rgb,.78);
    int up=material(p-ivec2(0,1));
    if(open(up)||up==${M.AGUA})c=mix(c,vec3(.95,.97,.80),.35);
    color=vec4(c,1.);return;
  }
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
      // Profundidade hidrostática: linhas abaixo da superfície livre do corpo d'água a que a célula
      // pertence (calculada no retrato, no alfa da camada de cor). Assim o fundo de um U, sob um
      // teto, é tão fundo quanto o fundo dos braços. Ar entre gotas usa a água vizinha mais funda.
      float depth=0.;
      if(m==${M.AGUA})depth=texelFetch(uTint,p,0).a*255.;
      else for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++)
        if(material(p+ivec2(dx,dy))==${M.AGUA})depth=max(depth,texelFetch(uTint,p+ivec2(dx,dy),0).a*255.);
      float t=clamp(depth/40.,0.,1.);
      vec3 c=mix(behind(p,world),mix(vec3(.30,.56,.60),vec3(.07,.21,.33),t),mix(.55,.88,t));
      // Soluto (M4): ácido lilás, ferro cor de ferrugem, P laranja-claro com brilho fraco (convenção
      // de cores do plano v2, seção 8). Mistura pela quantidade dissolvida.
      vec4 ex=texelFetch(uExtra,p,0);
      int sk=int(ex.g*255.+.5);
      if(m!=${M.AGUA})for(int dy=-1;dy<=1&&sk==0;dy++)for(int dx=-1;dx<=1&&sk==0;dx++){vec4 e=texelFetch(uExtra,p+ivec2(dx,dy),0);if(e.g>0.&&material(p+ivec2(dx,dy))==${M.AGUA}){ex=e;sk=int(e.g*255.+.5);}}
      if(sk>0){
        // Ácido: roxo escuro quando frio, lilás quando acabou de chegar (calor no alfa, só desenho).
        float heat=ex.a;
        // Pioverdina (J2): verde-amarelado vivo, luminoso.
        // E1: nitrato verde-limão (lavado, sem brilho), amônio amarelo-limão, exsudato âmbar fraco.
        // Sangue (Lago vivo, Parte 3; render/sangue.js): nuvem vermelha (caçador, brilho fraco) ou âmbar
        // (ácaro), só desenho (códigos 20 e 21).
        vec3 sc=sk==20?vec3(.62,.05,.06):sk==21?vec3(.78,.48,.12):sk==1?mix(vec3(.26,.13,.40),vec3(.70,.55,.92),heat):sk==2?vec3(.52,.20,.07):sk==${SOL.PIOVERDINA}?vec3(.42,.92,.40)
          :sk==${SOL.NITRATO}?vec3(.62,.92,.30):sk==${SOL.AMONIO}?vec3(.86,.94,.36):sk==${SOL.EXSUDATO}?vec3(.92,.70,.32):vec3(1.,.80,.46);
        float a=sk>=20?clamp(ex.b*255./90.,0.,1.)*.82:sk>=${SOL.AMONIO}?clamp(ex.b*255./(sk==${SOL.EXSUDATO}?220.:50.),0.,1.)*(sk==${SOL.EXSUDATO}?.35:.6):clamp(ex.b*255./(sk==2?90.:120.),0.,1.)*.85;
        c=mix(c,sc,a);
        // Luminescência da pluma de P: brilho vivo que pulsa devagar, sem esfriar.
        // Fluorescência do ácido: lilás vivo, estável (convenção do jogo para o reagente).
        if(sk==1)emission=vec4(mix(vec3(.40,.16,.72)*${f(LUZ.ACIDO_FRIO)},vec3(.80,.52,1.)*${f(LUZ.EMISSAO_ACIDO)},heat*heat)*a/ENC,1.);
        if(sk==20)emission=vec4(vec3(.85,.10,.08)*a*${f(LUZ.EMISSAO_PLUMA * LAGO_VIVO.SANGUE.BRILHO)}/ENC,1.);
        if(sk==3)emission=vec4(sc*a*${f(LUZ.EMISSAO_PLUMA)}*(1.+${f(LUZ.PULSO_PLUMA)}*sin(uTime*1.3+float(world.x)*.07+float(world.y)*.05))/ENC,1.);
        if(sk==${SOL.PIOVERDINA})emission=vec4(sc*a*${f(LUZ.EMISSAO_PIOVERDINA)}*(1.+${f(LUZ.PULSO_PLUMA)}*sin(uTime*.9+float(world.x)*.05-float(world.y)*.06))/ENC,1.);
      }
      // Linha clara só na superfície livre (ar ou gás logo acima).
      if(m==${M.AGUA}&&open(material(p-ivec2(0,1))))c=mix(c,vec3(.74,.88,.86),.4);
      float gl=texelFetch(uExtra,p,0).r;
      if(gl>0.)emission=max(emission,vec4(COLD*gl*${f(LUZ.EMISSAO_REACAO)}/ENC,1.));
      color=vec4(c,1.);return;
    }
    if(open(m)){color=vec4(withGas(behind(p,world),world),1.);return;}
    // Água entre grãos: o grão vizinho molhado, sem ponto claro. Gota solta no ar: azul escuro.
    ivec2 s=ivec2(-1);
    for(int k=0;k<8&&s.x<0;k++){
      ivec2 o=k==0?ivec2(0,1):k==1?ivec2(-1,0):k==2?ivec2(1,0):k==3?ivec2(0,-1):k==4?ivec2(-1,1):k==5?ivec2(1,1):k==6?ivec2(-1,-1):ivec2(1,-1);
      int q=material(p+o);
      if(q>0&&q!=${M.AGUA}&&!open(q))s=p+o;
    }
    // A gota no ar (filete, jato, respingo) é clara, para se ver contra o fundo escuro.
    vec3 c=s.x<0?mix(behind(p,world),vec3(.40,.68,.72),.8):grainColor(s,uOrigin+s)*.66;
    color=vec4(c,1.);return;
  }
  // Lama solta (argila encharcada que já se mexeu): corpo contínuo, sem grão. Uma cor só,
  // escurecendo com a lama que tem em cima, e brilho molhado na face de cima.
  if(m==${M.ARGILA} && data.g*255.>=${P.MUD_WATER}.0-.5 && texelFetch(uTint,p,0).a<.995){
    int deep=0;
    for(int k=1;k<=6;k++){if(material(p-ivec2(0,k))!=${M.ARGILA})break;deep=k;}
    vec3 c=mix(vec3(.40,.28,.19),vec3(.25,.17,.11),float(deep)/6.);
    int up=material(p-ivec2(0,1));
    if(open(up)||up==${M.AGUA})c=mix(c,vec3(.62,.50,.40),.45);
    else{int l=material(p-ivec2(1,0)),r=material(p+ivec2(1,0));if(open(l)||open(r))c*=.82;}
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
  // Óxido com P preso (J2): clareia para um bege pálido, pelo P que guarda.
  vec4 exs=texelFetch(uExtra,p,0);
  if(m==${M.OXIDO}&&exs.b>0.)base=mix(base,vec3(.80,.74,.58),clamp(exs.b*255./${P.P_FIXA_MAX}.,0.,1.)*${f(LUZ.OXIDO_P)});
  // E1, no solo: amônio preso em pontinhos amarelo-limão (mais, quanto mais amônio); nitrato num véu
  // verde-limão; exsudato num âmbar fraco.
  int ek=int(exs.g*255.+.5);
  if(ek>=${SOL.AMONIO}&&ek<=${SOL.EXSUDATO}&&m!=${M.VIDA}){
    float q=exs.b*255.;
    if(ek==${SOL.AMONIO}){
      float h=fract(sin(dot(vec2(world),vec2(12.9898,78.233)))*43758.5453);
      if(h<clamp(q/40.,.12,.7))base=mix(base,vec3(.86,.94,.36),.55);
    }
    else if(ek==${SOL.NITRATO})base=mix(base,vec3(.50,.90,.30),clamp(q/24.,0.,1.)*.5);
    else base=mix(base,vec3(.92,.70,.32),clamp(q/200.,0.,1.)*.28);
  }
  // Brilho de reação no sólido (calcário que efervesce, por exemplo).
  float gl=exs.r;
  if(gl>0.)emission=vec4(COLD*gl*${f(LUZ.EMISSAO_REACAO)}/ENC,1.);
  // Pseudomonas fluorescente (J2): a única colônia que brilha, verde.
  if(m==${M.VIDA}&&int(exs.g*255.+.5)==${ESPECIE.PSEUDOMONAS})emission=vec4(emission.rgb+vec3(.30,1.,.42)*${f(LUZ.BRILHO_PSEUDOMONAS / 255 * LUZ.EMISSAO_REACAO)}/ENC,1.);
  // Mancha de ácido: tinge o grão de roxo sem apagar a textura (como luz roxa batendo) e
  // fluoresce de leve.
  float st=texelFetch(uExtra,p,0).a;
  if(st>0.){
    base=mix(base,base*vec3(.75,.45,1.3)+vec3(.10,.02,.22),st);
    emission=vec4(emission.rgb+vec3(.55,.25,.95)*st*${f(LUZ.MANCHA_BRILHO)}/ENC,1.);
  }
  color=vec4(base,1.);
}`;
