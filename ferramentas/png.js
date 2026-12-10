// PNG mínimo para as ferramentas em Node (capturas do gerador de fase): grava RGB ou RGBA de 8 bits e
// lê RGB ou RGBA de 8 bits sem entrelaçamento (as peças da arte, para ferramentas/raiz-pecas.js).
// Só usa o zlib do próprio Node; não entra no jogo.
import { deflateSync, inflateSync } from 'node:zlib';
import { writeFileSync, readFileSync } from 'node:fs';

const table = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  table[n] = c >>> 0;
}
function crc(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  Buffer.from(data.buffer, data.byteOffset, data.length).copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

// pixels: Uint8Array com width × height × canais (3 = RGB, 4 = RGBA).
export function encodePNG(width, height, pixels, channels = 4) {
  const row = width * channels, raw = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (row + 1)] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + y * row, row).copy(raw, y * (row + 1) + 1);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4);
  head[8] = 8; head[9] = channels === 4 ? 6 : 2; head[10] = head[11] = head[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))]);
}
export function writePNG(path, width, height, pixels, channels = 4) {
  writeFileSync(path, encodePNG(width, height, pixels, channels));
}

// Lê um PNG RGB ou RGBA de 8 bits (sem entrelaçamento): { width, height, data } com data em RGBA.
export function readPNG(path) {
  const buf = readFileSync(path);
  let p = 8, width = 0, height = 0, tipo = 0;
  const idat = [];
  while (p < buf.length) {
    const n = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + n);
    if (type === 'IHDR') {
      width = d.readUInt32BE(0); height = d.readUInt32BE(4); tipo = d[9];
      if (d[8] !== 8 || (tipo !== 6 && tipo !== 2) || d[12]) throw Error(`${path}: só RGB/RGBA de 8 bits sem entrelaçamento`);
    } else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + n;
  }
  const raw = inflateSync(Buffer.concat(idat)), c = tipo === 6 ? 4 : 3, row = width * c;
  const lin = Buffer.alloc(row * height), data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (row + 1)], src = y * (row + 1) + 1, dst = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= c ? lin[dst + x - c] : 0, b = y ? lin[dst - row + x] : 0, cc = x >= c && y ? lin[dst - row + x - c] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const q = a + b - cc, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - cc); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : cc; }
      lin[dst + x] = v & 255;
    }
  }
  for (let i = 0, k = 0; i < width * height; i++, k += c) {
    data[i * 4] = lin[k]; data[i * 4 + 1] = lin[k + 1]; data[i * 4 + 2] = lin[k + 2]; data[i * 4 + 3] = c === 4 ? lin[k + 3] : 255;
  }
  return { width, height, data };
}
