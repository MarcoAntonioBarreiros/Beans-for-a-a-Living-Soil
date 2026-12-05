import { vertex, compose } from './shaders/cells.js';
import { surface,blur } from './shaders/light.js';
import { Sprites } from './sprites.js';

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
function texture(gl,width,height,filter=gl.NEAREST) {
  const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return t;
}

export class Renderer {
  constructor(canvas,w) {
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false});
    if(!gl) throw Error('Este navegador precisa de WebGL 2 para mostrar o solo. Confira a aceleração gráfica do navegador.');
    this.gl=gl;
    const dims=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    this.limit=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),dims[0],dims[1]);
    if(Math.max(w.aw,w.ah)>gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw Error('A textura da região ativa excede o limite desta GPU.');
    this.cell=program(gl,surface); this.compose=program(gl,compose);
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
    this.state=texture(gl,w.aw,w.ah); this.color=texture(gl,w.aw,w.ah);
    this.emission=texture(gl,w.aw,w.ah);
    this.fbo=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.color,0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,this.emission,0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('O alvo de células está incompleto.');
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    this.glow=[];this.targets=[];
    for(let n=0;n<2;n++){
      this.glow[n]=texture(gl,Math.ceil(w.aw/4),Math.ceil(w.ah/4),gl.LINEAR);
      this.targets[n]=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[n]);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.glow[n],0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('O alvo de bloom está incompleto.');
    }
    gl.disable(gl.DITHER);
    this.sprites=new Sprites(gl);
    this.vao=gl.createVertexArray();
    gl.bindVertexArray(this.vao);
  }
  draw(v) {
    const gl=this.gl;
    gl.bindTexture(gl.TEXTURE_2D,this.state);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,v.pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.viewport(0,0,v.width,v.height); gl.useProgram(this.cell);
    gl.uniform2i(this.origin,v.x,v.y);gl.uniform2i(this.size,v.width,v.height);
    gl.uniform1i(this.effectMask,this.effects);
    // Com os sprites carregados, as unidades substituem os pontos provisórios da colônia.
    gl.uniform1i(this.speckFlag,Number(this.specks || !this.sprites.ready));
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES,0,3);
    this.sprites.draw(v);
    gl.bindVertexArray(this.vao);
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
