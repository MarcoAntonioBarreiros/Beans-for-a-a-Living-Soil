import { spriteVertex, spriteFragment } from './shaders/sprites.js';

// Arquivo, largura do quadro e número de quadros de cada sprite. A altura vem da imagem.
const SHEETS = {
  bacillus: ['organismos/bacillus-sheet-5x12.png', 12, 5],
  minhocaCabeca: ['organismos/minhoca-cabeca.png', 14, 1],
  minhocaSegmento: ['organismos/minhoca-segmento.png', 12, 1],
  minhocaClitelo: ['organismos/minhoca-clitelo.png', 12, 1],
  minhocaCauda: ['organismos/minhoca-cauda.png', 14, 1],
  fungoPonta: ['organismos/fungo-ponta-hifa.png', 7, 1],
  fungoRamo: ['organismos/fungo-ponta-hifa-ramo.png', 7, 1],
  fungoEsporo: ['organismos/fungo-esporo.png', 5, 1],
  miguelitoParado: ['miguelito/parado-sheet-16x32.png', 32, 16],
  miguelitoAndar: ['miguelito/andar-sheet-8x32.png', 32, 8],
  planta: ['cenario/planta-2-folhas-primarias.png', 26, 1],
  // Escala da cena de teste (trilha A2): colêmbolo de ~1 mm e nematoide J2, parados.
  colembolo: ['escala/colembolo-reto.png', 28, 1],
  nematoideJ2: ['escala/nematoide-j2-reto.png', 56, 1],
};
const MAX = 16384, ATLAS = 512, STRIDE = 12;

function shader(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source); gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
  return sh;
}

export class Sprites {
  constructor(gl, base = './assets/sprites/') {
    this.gl = gl; this.ready = false; this.count = 0; this.at = {};
    this.data = new Int16Array(MAX * STRIDE);
    const program = this.program = gl.createProgram();
    gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, spriteVertex));
    gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, spriteFragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    this.size = gl.getUniformLocation(program, 'uSize');
    this.originY = gl.getUniformLocation(program, 'uOriginY');
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let n = 0; n < 3; n++) {
      gl.enableVertexAttribArray(n);
      gl.vertexAttribIPointer(n, 4, gl.SHORT, STRIDE * 2, n * 8);
      gl.vertexAttribDivisor(n, 1);
    }
    gl.bindVertexArray(null);
    this.texture = gl.createTexture();
    this.load(base).catch(error => { console.warn('Sprites indisponíveis: ' + error.message); });
  }
  async load(base) {
    const names = Object.keys(SHEETS);
    const images = await Promise.all(names.map(name => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Error(SHEETS[name][0]));
      image.src = base + SHEETS[name][0];
    })));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ATLAS;
    const ctx = canvas.getContext('2d');
    let x = 0, y = 0, row = 0;
    names.forEach((name, n) => {
      const image = images[n];
      if (x + image.width > ATLAS) { x = 0; y += row; row = 0; }
      ctx.drawImage(image, x, y);
      this.at[name] = { x, y, width: SHEETS[name][1], height: image.height, frames: SHEETS[name][2] };
      x += image.width; row = Math.max(row, image.height);
    });
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
    this.ready = true;
  }
  clear() { this.count = 0; }
  // x, y: canto do recorte, sem girar, em células da janela. `column`/`columns` e `row`/`rows`
  // recortam o quadro (0 = quadro inteiro). `turn`: 0 = como desenhado, 1 = 90°, 2 = 45°,
  // 3 = 135°; o giro é em torno do centro do recorte.
  add(name, frame, x, y, flip = 0, column = 0, columns = 0, turn = 0, row = 0, rows = 0) {
    const sheet = this.at[name];
    if (!sheet || this.count >= MAX) return;
    const o = this.count++ * STRIDE, data = this.data;
    const width = columns || sheet.width, height = rows || sheet.height;
    const side = Math.ceil(Math.max(width, height) * 1.4143) + 1;
    const boxW = turn === 0 ? width : turn === 1 ? height : side;
    const boxH = turn === 0 ? height : turn === 1 ? width : side;
    data[o] = x + ((width - boxW) >> 1); data[o + 1] = y + ((height - boxH) >> 1);
    data[o + 2] = boxW; data[o + 3] = boxH;
    data[o + 4] = sheet.x + (frame % sheet.frames) * sheet.width + column; data[o + 5] = sheet.y + row;
    data[o + 6] = width; data[o + 7] = height;
    data[o + 8] = flip; data[o + 9] = turn; data[o + 10] = 0; data[o + 11] = 0;
  }
  draw(view) {
    if (!this.ready || !this.count) return;
    const gl = this.gl;
    gl.useProgram(this.program);
    gl.uniform2i(this.size, view.width, view.height); gl.uniform1i(this.originY, view.y);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * STRIDE);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.count);
  }
}
