import { vertex, compose } from './shaders/cells.js';
import { surface,blur } from './shaders/light.js';
import { Sprites } from './sprites.js';
import { paintedSurface } from './shaders/pintura.js';
import { Lighting } from './luz.js';
import { LUZ } from '../sim/params.js';

function program(gl,fragment) {
  const id=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source); gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(id,sh); gl.deleteShader(sh);
  }
  gl.linkProgram(id);
  if(!gl.getProgramParameter(id,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
  return id;
}
function texture(gl,width,height,filter=gl.NEAREST,format=gl.RGBA8) {
  const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texStorage2D(gl.TEXTURE_2D,1,format,width,height);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return t;
}

export class Renderer {
  // options.scene = {cor, fundo} (RGBA do tamanho da região ativa): com eles o render usa o shader
  // da cena pintada. As texturas da janela têm o tamanho da maior região ativa do mundo
  // (w.maxAw × w.maxAh): a janela nunca passa dela, e na fase a região cresce com o zoom.
  constructor(canvas,w,options={}) {
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false});
    if(!gl) throw Error('Este navegador precisa de WebGL 2 para mostrar o solo. Confira a aceleração gráfica do navegador.');
    this.gl=gl;
    const dims=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    this.limit=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),dims[0],dims[1]);
    const W=w.maxAw, H=w.maxAh;
    if(Math.max(W,H)>gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw Error('A textura da região ativa excede o limite desta GPU.');
    this.scene=!!options.scene;
    this.cell=program(gl,this.scene?paintedSurface:surface); this.compose=program(gl,compose);
    this.blur=program(gl,blur);this.effects=127;this.bloom=true;this.specks=false;
    this.origin=gl.getUniformLocation(this.cell,'uOrigin');
    this.size=gl.getUniformLocation(this.cell,'uSize');
    this.effectMask=gl.getUniformLocation(this.cell,'uEffects');
    this.speckFlag=gl.getUniformLocation(this.cell,'uSpecks');
    this.blurSize=gl.getUniformLocation(this.blur,'uSize');
    this.axis=gl.getUniformLocation(this.blur,'uAxis');
    this.down=gl.getUniformLocation(this.blur,'uDown');
    this.useBloom=gl.getUniformLocation(this.compose,'uBloom');
    this.smallSize=gl.getUniformLocation(this.compose,'uSmall');
    gl.useProgram(this.compose);gl.uniform1i(gl.getUniformLocation(this.compose,'uGlow'),1);
    this.uHeight=gl.getUniformLocation(this.compose,'uHeight');
    this.uScale=gl.getUniformLocation(this.compose,'uScale');
    this.state=texture(gl,W,H); this.color=texture(gl,W,H);
    if(this.scene) this.setupScene(w,options.scene);
    // Na cena pintada, a emissão é de alta faixa (M5) e a luz cuida do bloom e da composição.
    this.lighting=this.scene?new Lighting(gl,W,H):null;
    this.emission=texture(gl,W,H,gl.NEAREST,this.lighting?.format??gl.RGBA8);
    this.fbo=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.color,0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,this.emission,0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('O alvo de células está incompleto.');
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    this.glow=[];this.targets=[];
    for(let n=0;n<2;n++){
      this.glow[n]=texture(gl,Math.ceil(W/4),Math.ceil(H/4),gl.LINEAR);
      this.targets[n]=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[n]);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.glow[n],0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('O alvo de bloom está incompleto.');
    }
    gl.disable(gl.DITHER);
    this.sprites=new Sprites(gl);
    this.vao=gl.createVertexArray();
    gl.bindVertexArray(this.vao);
  }
  // Troca a imagem de fundo (RGBA do tamanho do fundo: a região ativa, ou a fase inteira), sem reiniciar.
  setBackground(data) {
    const gl=this.gl;
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.background);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,this.bgW,this.bgH,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.activeTexture(gl.TEXTURE0);
  }
  // Texturas da cena pintada: cor dos grãos (unidade 2), pintura original (3) e fundo (4).
  setupScene(w,scene) {
    const gl=this.gl, use=name=>gl.getUniformLocation(this.cell,name);
    this.viaja=true;this.fundo=true;this.world=w;this.sceneColor=scene.cor;
    this.tint=texture(gl,w.maxAw,w.maxAh);
    this.paint=texture(gl,w.maxAw,w.maxAh);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w.maxAw,w.maxAh,gl.RGBA,gl.UNSIGNED_BYTE,scene.cor);
    // Fundo: do tamanho da região ativa na cena de teste; na fase gerada (scene.bgW × bgH), da fase
    // inteira, porque a câmera anda por ela.
    this.bgW=scene.bgW??w.aw;this.bgH=scene.bgH??w.ah;
    this.background=texture(gl,this.bgW,this.bgH);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,this.bgW,this.bgH,gl.RGBA,gl.UNSIGNED_BYTE,scene.fundo);
    gl.useProgram(this.cell);
    gl.uniform1i(use('uTint'),2);gl.uniform1i(use('uPaint'),3);gl.uniform1i(use('uBg'),4);
    gl.uniform2i(use('uBgSize'),this.bgW,this.bgH);
    this.uViaja=use('uViaja');this.uFundo=use('uFundo');this.uTime=use('uTime');
    // Luz do recife (11/12/2026): o seletor (1 = 100%) e o tipo de brilho (0 cor do corpo, 1 luz própria).
    this.uRecife=use('uRecife');this.uRecifeTipo=use('uRecifeTipo');
    this.recife=LUZ.RECIFE.INICIO;this.recifeTipo=LUZ.RECIFE.TIPO==='corpo'?0:1;
    gl.uniform1i(use('uAir'),5);
    // Emissão e solutos (unidade 6): partículas emissivas e reações.
    this.extraTexture=texture(gl,w.maxAw,w.maxAh);gl.uniform1i(use('uExtra'),6);
    this.uAirRect=use('uAirRect');
    // Densidade do gás no ar simulado (unidade 5), com filtro linear: a névoa sai contínua.
    this.airTexture=null;this.air=null;
  }
  // O ar simulado da cena (src/sim/air.js): só leitura.
  setAir(air) {
    const gl=this.gl;
    this.air=air;
    if(!air) return;
    gl.activeTexture(gl.TEXTURE5);
    if(this.airTexture) gl.deleteTexture(this.airTexture);
    this.airTexture=texture(gl,air.gw,air.gh,gl.LINEAR);
    this.airPixels=new Uint8Array(air.gw*air.gh*4);
    this.airW=air.gw;this.airH=air.gh;
    gl.activeTexture(gl.TEXTURE0);
  }
  draw(v) {
    const gl=this.gl;
    gl.bindTexture(gl.TEXTURE_2D,this.state);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,v.pixels);
    if(this.scene){
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.tint);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,v.tints);
      gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,this.extraTexture);
      if(v.extra)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,v.extra);
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.paint);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.background);
      if(this.air){
        // A grade do ar muda de tamanho com a região ativa (fase gerada, zoom da câmera).
        if(this.air.gw!==this.airW || this.air.gh!==this.airH) this.setAir(this.air);
        const air=this.air, px=this.airPixels;
        // R: gás leve; G: CO₂; B: N₂O (J2).
        for(let i=0;i<air.d.length;i++){px[i*4]=Math.min(255,air.d[i]>>4);px[i*4+1]=Math.min(255,air.k[i]>>4);px[i*4+2]=Math.min(255,air.n[i]>>4);}
        gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,this.airTexture);
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,air.gw,air.gh,gl.RGBA,gl.UNSIGNED_BYTE,px);
      }
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.state);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.viewport(0,0,v.width,v.height); gl.useProgram(this.cell);
    if(this.scene){
      gl.uniform1i(this.uViaja,Number(this.viaja));gl.uniform1i(this.uFundo,Number(this.fundo));
      gl.uniform1f(this.uTime,(performance.now()/1000)%3600);
      gl.uniform1f(this.uRecife,this.recife);gl.uniform1i(this.uRecifeTipo,this.recifeTipo);
      const air=this.air;
      // zw: canto da região ativa (a grade do ar é relativa a ela).
      gl.uniform4f(this.uAirRect,air?air.gw*air.c:0,air?air.gh*air.c:0,v.world.ax,v.world.ay);
    }
    gl.uniform2i(this.origin,v.x,v.y);gl.uniform2i(this.size,v.width,v.height);
    gl.uniform1i(this.effectMask,this.effects);
    // Com os sprites carregados, as unidades substituem os pontos provisórios da colônia.
    gl.uniform1i(this.speckFlag,Number(this.specks || !this.sprites.ready));
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES,0,3);
    this.sprites.draw(v);
    gl.bindVertexArray(this.vao);
    if(this.lighting){
      this.lighting.bloom=this.bloom;this.lighting.recife=this.recife;
      this.lighting.draw({color:this.color,emission:this.emission,state:this.state},v,v.world.parts,v.emissionTotal??0,performance.now(),v.aura);
      return;
    }
    const bw=Math.ceil(v.width/4), bh=Math.ceil(v.height/4);
    if(this.bloom) {
      gl.useProgram(this.blur);gl.viewport(0,0,bw,bh);
      gl.uniform2i(this.blurSize,v.width,v.height);gl.uniform1i(this.down,1);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[0]);gl.bindTexture(gl.TEXTURE_2D,this.emission);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.uniform2i(this.blurSize,bw,bh);gl.uniform1i(this.down,0);
      for(let n=0;n<2;n++){
        gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[1-n]);gl.bindTexture(gl.TEXTURE_2D,this.glow[n]);
        gl.uniform2i(this.axis,1-n,n);gl.drawArrays(gl.TRIANGLES,0,3);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,v.canvas.width,v.canvas.height); gl.useProgram(this.compose);
    gl.uniform1i(this.uHeight,v.canvas.height); gl.uniform1i(this.uScale,v.scale);
    gl.uniform1i(this.useBloom,Number(this.bloom));gl.uniform2i(this.smallSize,bw,bh);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.glow[0]);gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,this.color); gl.drawArrays(gl.TRIANGLES,0,3);
  }
}
