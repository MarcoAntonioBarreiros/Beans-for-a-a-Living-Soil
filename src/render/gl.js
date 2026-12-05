import { vertex, cells, compose } from './shaders/cells.js';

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
    this.cell=program(gl,cells); this.compose=program(gl,compose);
    this.uHeight=gl.getUniformLocation(this.compose,'uHeight');
    this.uScale=gl.getUniformLocation(this.compose,'uScale');
    this.state=texture(gl,w.aw,w.ah); this.color=texture(gl,w.aw,w.ah);
    this.fbo=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.color,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('O alvo de células está incompleto.');
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.disable(gl.DITHER);
    gl.bindVertexArray(gl.createVertexArray());
  }
  draw(v) {
    const gl=this.gl;
    gl.bindTexture(gl.TEXTURE_2D,this.state);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,v.pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
    gl.viewport(0,0,v.width,v.height); gl.useProgram(this.cell);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,v.canvas.width,v.canvas.height); gl.useProgram(this.compose);
    gl.uniform1i(this.uHeight,v.canvas.height); gl.uniform1i(this.uScale,v.scale);
    gl.bindTexture(gl.TEXTURE_2D,this.color); gl.drawArrays(gl.TRIANGLES,0,3);
  }
}
