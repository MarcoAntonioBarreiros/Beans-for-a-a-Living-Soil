import { LUZ, M, EFEITO_QUENTE as EQ } from '../sim/params.js';
import { luzDaHora } from '../sim/clima.js';
import { vertex } from './shaders/cells.js';
import { seed, propagate, shift, wall, bloomDown, bloomBlur, composite } from './shaders/luz.js';

// Luz da cena pintada (M5): emissão → propagação com oclusão (fontes e céu) → bloom em quatro
// escalas → composição em alta faixa com mapeamento de tons. Só desenho: lê o retrato e a lista de
// explosões recentes (para o clarão); não escreve na simulação. Técnica em shaders/luz.js.

const SEM_HORA = { ceu: [1, 1, 1], cena: [1, 1, 1] };
function program(gl, fragment) {
  const id = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(id, sh); gl.deleteShader(sh);
  }
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
  const u = {};
  const n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS);
  for (let k = 0; k < n; k++) {
    const name = gl.getActiveUniform(id, k).name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(id, name);
  }
  return { id, u };
}

export class Lighting {
  // emission: a textura de emissão por célula (saída 1 do shader da cena); hdr: alvo em ponto
  // flutuante disponível.
  constructor(gl, aw, ah) {
    this.gl = gl;
    this.hdr = !!gl.getExtension('EXT_color_buffer_float');
    this.format = this.hdr ? gl.RGBA16F : gl.RGBA8;
    this.aw = aw; this.ah = ah;
    this.on = true; this.bloom = true;
    // Ajustáveis pelos sliders da cena: luz ambiente e quanto a luz entra no solo.
    this.ambient = LUZ.AMBIENTE; this.solo = LUZ.SOLIDO; this.relief = LUZ.RELEVO; this.detail = LUZ.DETALHE;
    this.res = matchMedia('(pointer: coarse)').matches ? LUZ.RES_MOBILE : LUZ.RES;
    this.seedProg = program(gl, seed);
    this.propProg = program(gl, propagate);
    this.shiftProg = program(gl, shift);
    this.wallProg = program(gl, wall);
    // Acabamento da parede por célula (vale com a luz em 2 ou 4 células por amostra).
    this.wallPasses = LUZ.PAREDE;
    this.cell = [0, 1].map(() => ({ L: this.texture(aw, ah, gl.NEAREST), S: this.texture(aw, ah, gl.NEAREST) }));
    for (const s of this.cell) s.f = this.fbo(s.L, s.S);
    this.cellCur = 0; this.cellView = null;
    this.downProg = program(gl, bloomDown);
    this.blurProg = program(gl, bloomBlur);
    this.compProg = program(gl, composite);
    // Bloom: quatro escalas, cada uma com dois alvos (o desfoque vai e volta).
    this.levels = [];
    for (let k = 1; k <= 4; k++) {
      const w = Math.ceil(aw / 2 ** k), h = Math.ceil(ah / 2 ** k);
      this.levels.push({ w, h, a: this.target(w, h, gl.LINEAR), b: this.target(w, h, gl.LINEAR) });
    }
    this.allocate();
    // Clarões em andamento (tempo de tela) e explosões já vistas.
    this.flashes = []; this.seen = new Set();
    this.seedFlash = new Float32Array(32); this.ballFlash = new Float32Array(32);
    this.luzFlash = new Float32Array(24); this.bordaFlash = new Float32Array(24);
    this.shake = [0, 0];
    // Temporizador de GPU, quando o aparelho oferece (custo da luz, do bloom e da composição).
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.pending = []; this.gpu = { luz: 0, bloom: 0, comp: 0, n: 0 };
  }
  texture(w, h, filter) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, this.format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  fbo(...textures) {
    const gl = this.gl, f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    textures.forEach((t, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(textures.map((_, k) => gl.COLOR_ATTACHMENT0 + k));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Alvo da luz incompleto.');
    return f;
  }
  target(w, h, filter) { const t = this.texture(w, h, filter); return { t, f: this.fbo(t) }; }
  // Texturas da luz na resolução escolhida (1, 2 ou 4 células por amostra), com uma amostra de
  // margem: a grade é presa ao mundo e a janela pode começar no meio de uma amostra.
  allocate() {
    const gl = this.gl, D = this.res;
    for (const t of this.lightTextures ?? []) gl.deleteTexture(t);
    const w = Math.ceil(this.aw / D) + 1, h = Math.ceil(this.ah / D) + 1;
    this.lw = w; this.lh = h;
    this.seedT = this.target(w, h, gl.NEAREST);
    this.light = [0, 1].map(() => ({ L: this.texture(w, h, gl.LINEAR), S: this.texture(w, h, gl.LINEAR) }));
    for (const s of this.light) s.f = this.fbo(s.L, s.S);
    this.lightTextures = [this.seedT.t, ...this.light.flatMap(s => [s.L, s.S])];
    for (const s of this.light) { gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    this.cur = 0;
    // Onde a grade estava no quadro anterior (canto em células do mundo e tamanho em amostras).
    this.grid = null;
  }
  setRes(D) { if (D !== this.res) { this.res = D; this.allocate(); } }
  // Amostras da beira da janela: parte das D × D células fica fora da janela (e fora do retrato da
  // simulação). Sem elas, o tipo da amostra (aberta, água, sólida) mudava conforme a câmera andava
  // uma célula e mostrava mais ou menos dela: uma amostra da beira virava parede e voltava, e no
  // poço a sombra dela descia o feixe como uma barra. Aqui se contam, no mundo, as células de fora
  // (quantas, quantas sólidas, de água e de pedra); a semente soma às de dentro e decide o tipo
  // com a amostra inteira, igual em qualquer posição da câmera. Só desenho: só lê o mundo.
  edgeCounts(v, lw, lh, gx, gy) {
    const gl = this.gl, w = v.world, D = this.res, n = lw * lh;
    const out = this.edgeBytes?.length === 4 * n ? this.edgeBytes.fill(0) : (this.edgeBytes = new Uint8Array(4 * n));
    const x0 = v.x, y0 = v.y, x1 = v.x + v.width, y1 = v.y + v.height, mat = w.mat, W = w.width;
    const top = w.top, bottom = w.top + (w.height ?? Infinity);
    const count = (c, r) => {
      const o = 4 * (r * lw + c), xa = gx + c * D, ya = gy + r * D;
      for (let y = ya; y < ya + D; y++) {
        if (y < top || y >= bottom) continue;
        const inY = y >= y0 && y < y1, row = (y - top) * W;
        for (let x = xa; x < xa + D; x++) {
          if (x < 0 || x >= W || (inY && x >= x0 && x < x1)) continue;
          const m = mat[row + x];
          out[o]++;
          if (m === M.AGUA || m === M.MUCILAGEM) out[o + 2]++;
          else if (m !== M.AR && m !== M.GAS) { out[o + 1]++; if (m === M.PEDRA) out[o + 3]++; }
        }
      }
    };
    if (D > 1) {
      for (let c = 0; c < lw; c++) { count(c, 0); if (lh > 1) count(c, lh - 1); }
      for (let r = 1; r < lh - 1; r++) { count(0, r); if (lw > 1) count(lw - 1, r); }
    }
    if (!this.edgeTex) {
      this.edgeTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.edgeTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.edgeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
  }

  // Céu que chega à linha de cima da grade quando ela está abaixo do topo de um mundo finito (fase
  // gerada): desce do topo pelas amostras abertas, com a regra do shader (abre CEU_ABERTURA para os
  // lados e não atravessa sólido); por uma galeria aberta até a superfície a luz entra. Só desenho.
  // As colunas e as linhas são as da grade (presas ao mundo), começando em gx, gy.
  skyColumns(v, lw, gx, gy) {
    const gl = this.gl, w = v.world, D = this.res, G = 24, n = lw + 2 * G, x0 = gx - G * D, sp = LUZ.CEU_ABERTURA;
    // A conta olha todas as células acima da janela (~1,7 ms): refeita quando a grade anda e, parada,
    // a cada 8 quadros (o que está acima muda devagar: raiz, colônia, grão que cai).
    const key = gx + ',' + gy + ',' + lw + ',' + D;
    this.skyAge = (this.skyAge ?? 0) + 1;
    if (key === this.skyKey && this.skyAge < 8) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.skyTex); return; }
    this.skyKey = key; this.skyAge = 0;
    if (!this.skyA || this.skyA.length !== n) { this.skyA = new Float32Array(n); this.skyB = new Float32Array(n); this.skyOpen = new Uint8Array(n); this.skyUp = new Uint8Array(n); }
    let a = this.skyA, b = this.skyB, up = this.skyUp, now = this.skyOpen;
    // O tipo de cada amostra, com a regra da semente (maioria das D × D células): 0 sólida, 1
    // aberta, 2 água (deixa o céu passar, absorvendo). Testar uma célula só fechava a coluna inteira
    // por um pelo de raiz ou um broto, e o céu do poço piscava quando eles mudavam.
    const mat = w.mat, W = w.width;
    const open = (s, y) => {
      let n = 0, solid = 0, water = 0;
      const xa = x0 + s * D;
      for (let dy = 0; dy < D; dy++) {
        const r = (y + dy - w.top) * W;
        for (let dx = 0; dx < D; dx++) {
          const x = xa + dx;
          if (x < 0 || x >= W) continue;
          const m = mat[r + x];
          n++;
          if (m === M.AGUA || m === M.MUCILAGEM) water++;
          else if (m !== M.AR && m !== M.GAS) solid++;
        }
      }
      return !n || solid * 2 >= n ? 0 : water * 2 >= n ? 2 : 1;
    };
    const tw = LUZ.AGUA.reduce((t, a) => t + (a * LUZ.QUEDA) ** D, 0) / 3;
    // A primeira linha é a da grade mais alta que ainda está dentro do mundo.
    const y0 = gy - Math.floor((gy - w.top) / D) * D;
    for (let s = 0; s < n; s++) { up[s] = open(s, y0); a[s] = up[s] ? 1 : 0; }
    // Desce até a linha de cima da grade (gy), inclusive: o que sai é o céu que chega a ela, com a
    // abertura para os lados como no shader. Nela a água e o sólido ficam por conta do shader (que
    // sabe quanto cada amostra deixa entrar); antes, só o céu da linha de cima da grade ia para a
    // coluna, sem o que vinha de lado, e o poço apagava ou acendia quando a grade descia 4 células.
    for (let y = y0 + D; y <= gy; y += D) {
      const last = y === gy;
      for (let s = 0; s < n; s++) now[s] = open(s, y);
      for (let s = 0; s < n; s++) {
        if (!now[s] && !last) { b[s] = 0; continue; }
        let sum = 0, ws = 0;
        for (let dx = -1; dx <= 1; dx++) {
          const t = s + dx;
          if (t < 0 || t >= n || !up[t]) continue;
          const wg = dx ? sp : 1 - 2 * sp;
          sum += a[t] * wg; ws += wg;
        }
        b[s] = !now[s] ? sum * LUZ.FACE : ws > 0 ? sum / ws * (now[s] === 2 && !last ? tw : 1) : 0;
      }
      [a, b] = [b, a]; [up, now] = [now, up];
    }
    this.skyA = a; this.skyB = b; this.skyUp = up; this.skyOpen = now;
    const out = this.skyBytes?.length === lw ? this.skyBytes : (this.skyBytes = new Uint8Array(lw));
    for (let s = 0; s < lw; s++) out[s] = Math.round(255 * a[s + G]);
    if (!this.skyTex) {
      this.skyTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.skyTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.skyTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, lw, 1, 0, gl.RED, gl.UNSIGNED_BYTE, out);
  }
  // Clarões: cada explosão nova (pela lista da simulação) vira um pulso de luz que cresce e some,
  // e um tremor de tela. Tempo de tela, não de simulação: com a simulação pausada o clarão acaba.
  updateFlashes(parts, v, now) {
    // O efeito quente (desenho.js, EFEITO_QUENTE) traz o clarão dele: mais largo, mais longo, na cor dada.
    const listas = [parts?.flashes, v.world?.desenho?.flashes];
    for (const lista of listas) if (lista) for (const f of lista) {
      const key = f.tique + ':' + f.x + ':' + f.y + ':' + (f.efeito || '');
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      const q = f.efeito === 'quente';
      this.flashes.push({ x: f.x, y: f.y, e: f.energia / 200, luz: f.tremor ? 0 : 1, t0: now, ms: q ? EQ.CLARAO_MS : LUZ.CLARAO_MS, r1: q ? EQ.CLARAO_R1 : LUZ.CLARAO_R1,
        bola: q ? EQ.CLARAO_BOLA : LUZ.CLARAO_BOLA, ilum: q ? EQ.CLARAO_LUZ : LUZ.CLARAO_LUZ, cor: q ? f.cor.map(c => c / 255) : null });
    }
    if (this.seen.size > 256) this.seen = new Set([...this.seen].slice(-64));
    this.flashes = this.flashes.filter(f => now - f.t0 < f.ms).slice(-8);
    let shake = 0, burst = 0;
    this.flashN = this.flashes.length;
    this.flashes.forEach((f, k) => {
      const a = (now - f.t0) / f.ms, fade = (1 - a) * (1 - a);
      const r = LUZ.CLARAO_R0 + (f.r1 - LUZ.CLARAO_R0) * Math.sqrt(a);
      const x = f.x - v.x + 0.5, y = f.y - v.y + 0.5;
      this.seedFlash.set([x, y, r * 2.2, f.ilum * f.e * f.luz * fade / 8], k * 4);
      this.ballFlash.set([x, y, r * 0.55, f.bola * f.e * f.luz * fade], k * 4);
      // Cor: a do clarão frio de sempre; a do quente, a que veio (a luz e a borda), miolo claro.
      this.luzFlash.set(f.cor ? f.cor.map(c => (c + 1) / 2) : [1, .95, .88], k * 3);
      this.bordaFlash.set(f.cor || [.78, .74, .68], k * 3);
      burst += f.e * f.luz * fade;
      const s = now - f.t0;
      if (s < LUZ.TREMOR_MS) shake = Math.max(shake, LUZ.TREMOR * f.e * (1 - s / LUZ.TREMOR_MS));
    });
    this.burst = burst;
    this.shake = shake ? [Math.round((Math.random() * 2 - 1) * shake), Math.round((Math.random() * 2 - 1) * shake)] : [0, 0];
  }
  query(name) {
    if (!this.timer) return null;
    const gl = this.gl, q = gl.createQuery();
    gl.beginQuery(this.timer.TIME_ELAPSED_EXT, q);
    return { q, name };
  }
  end(q) { if (q) { this.gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.pending.push(q); } }
  collect() {
    const gl = this.gl;
    if (!this.timer) return;
    const disjoint = gl.getParameter(this.timer.GPU_DISJOINT_EXT);
    while (this.pending.length) {
      const { q, name } = this.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!disjoint) this.gpu[name] += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      if (name === 'comp') this.gpu.n++;
      gl.deleteQuery(q); this.pending.shift();
    }
  }
  // Média de ms de GPU desde a última leitura (painel).
  readGpu() {
    const g = this.gpu, n = g.n || 1, out = g.n ? { luz: g.luz / n, bloom: g.bloom / n, comp: g.comp / n } : null;
    this.gpu = { luz: 0, bloom: 0, comp: 0, n: 0 };
    return out;
  }
  // tex: {color, emission, state} da cena; v: a janela; emissionTotal: soma da emissão da janela.
  // aura: {x, y} (célula do mundo) do personagem, que leva a luz em volta (ou null).
  draw(tex, v, parts, emissionTotal, now, aura = null) {
    // A grade presa ao mundo: o canto (gx, gy) é múltiplo de D; a janela fica (ox, oy) células à
    // frente dele, e a grade cobre a janela inteira (uma amostra a mais quando ela não está alinhada).
    const gl = this.gl, D = this.res, gx = Math.floor(v.x / D) * D, gy = Math.floor(v.y / D) * D, ox = v.x - gx, oy = v.y - gy;
    const lw = Math.ceil((v.width + ox) / D), lh = Math.ceil((v.height + oy) / D);
    const ax = aura ? aura.x - v.x : 0, ay = aura ? aura.y - v.y : 0;
    // C1: a luz da hora (cena sem clima: dia neutro).
    const cl = v.world.clima, hora = cl ? luzDaHora(cl.hora(v.world), cl.dia, v.world.rain > 0) : SEM_HORA;
    this.collect();
    this.updateFlashes(parts, v, now);
    let q = this.query('luz');
    if (this.on) {
      // Semente: emissão e tipo por amostra, mais o clarão.
      const s = this.seedProg;
      gl.useProgram(s.id); gl.bindFramebuffer(gl.FRAMEBUFFER, this.seedT.f); gl.viewport(0, 0, lw, lh);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.emission); gl.uniform1i(s.u.uEmit, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.state); gl.uniform1i(s.u.uState, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.color); gl.uniform1i(s.u.uColor, 2);
      gl.uniform2i(s.u.uView, v.width, v.height); gl.uniform2i(s.u.uOff, ox, oy); gl.uniform1i(s.u.uD, D); gl.uniform1f(s.u.uGain, LUZ.LUZ_FONTE);
      gl.uniform1i(s.u.uFlashN, this.flashN); gl.uniform4fv(s.u.uFlash, this.seedFlash); gl.uniform3fv(s.u.uFlashCor, this.luzFlash);
      gl.uniform4f(s.u.uAura, ax, ay, 6, aura ? LUZ.AURA_LUZ / 8 : 0); gl.uniform3f(s.u.uAuraCor, ...LUZ.AURA_COR);
      this.edgeCounts(v, lw, lh, gx, gy); gl.uniform1i(s.u.uEdge, 7);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // A grade andou: a luz do quadro anterior anda junto (amostras inteiras), para continuar no
      // mesmo lugar do mundo. Se a câmera saltou mais que a grade, recomeça da semente (escuro).
      const g = this.grid;
      const sx = g ? (gx - g.x) / D : 0, sy = g ? (gy - g.y) / D : 0;
      if (!g || sx || sy) {
        const jump = !g || Math.abs(sx) >= Math.min(lw, g.w) || Math.abs(sy) >= Math.min(lh, g.h);
        const h = this.shiftProg, from = this.light[this.cur], to = this.light[1 - this.cur];
        gl.useProgram(h.id); gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, lw, lh);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.seedT.t); gl.uniform1i(h.u.uSeed, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, from.L); gl.uniform1i(h.u.uLight, 1);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, from.S); gl.uniform1i(h.u.uSky, 2);
        gl.uniform2i(h.u.uShift, sx, sy); gl.uniform2i(h.u.uPrev, jump ? 0 : g.w, jump ? 0 : g.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.cur = 1 - this.cur;
      }
      this.grid = { x: gx, y: gy, w: lw, h: lh };
      // Propagação: PASSOS por quadro, partindo do quadro anterior.
      const p = this.propProg;
      gl.useProgram(p.id);
      gl.uniform1i(p.u.uSeed, 0); gl.uniform1i(p.u.uLight, 1); gl.uniform1i(p.u.uSky, 2);
      gl.uniform2i(p.u.uSize, lw, lh);
      const k = LUZ.QUEDA ** D;
      gl.uniform1f(p.u.uK, k); gl.uniform1f(p.u.uKd, k ** Math.SQRT2);
      gl.uniform1f(p.u.uSolid, this.solo ** D); gl.uniform1f(p.u.uSolidHard, LUZ.PEDRA ** D); gl.uniform1f(p.u.uFace, LUZ.FACE); gl.uniform1f(p.u.uSpread, LUZ.CEU_ABERTURA);
      gl.uniform1f(p.u.uBounce, LUZ.CEU_REBATE); gl.uniform1f(p.u.uScatter, LUZ.CEU_ESPALHA);
      gl.uniform3f(p.u.uWater, ...LUZ.AGUA.map(a => (a * LUZ.QUEDA) ** D));
      // C1: a cor do céu segue a hora do dia (noite azulada e fraca, nascer e pôr do sol alaranjados;
      // chovendo, nublado). Só lê o clima.
      gl.uniform3f(p.u.uSkyTop, ...LUZ.CEU.map((c, k) => c * hora.ceu[k] / 8));
      gl.uniform1i(p.u.uTop, Number(gy <= 0));
      const col = !!(v.world.finite && gy > 0);
      gl.uniform1i(p.u.uCol, Number(col));
      if (col) { this.skyColumns(v, lw, gx, gy); gl.uniform1i(p.u.uSkyCol, 3); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.seedT.t);
      const passes = Math.max(2, Math.ceil(Math.max(LUZ.PASSOS, LUZ.PASSOS_CEU) / D));
      for (let n = 0; n < passes; n++) {
        const from = this.light[this.cur], to = this.light[1 - this.cur];
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, lw, lh);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, from.L);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, from.S);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.cur = 1 - this.cur;
      }
      // Acabamento da parede, por célula: parte da luz das células abertas (a da grade) e entra no
      // sólido uma célula por passada, com a mesma regra de perda da propagação (valores por célula).
      this.cellOn = D > 1 && this.wallPasses > 0;
      if (this.cellOn) {
        const wp = this.wallProg, L = this.light[this.cur];
        gl.useProgram(wp.id);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, L.L); gl.uniform1i(wp.u.uLight, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L.S); gl.uniform1i(wp.u.uSky, 1);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.state); gl.uniform1i(wp.u.uState, 2);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.color); gl.uniform1i(wp.u.uColor, 3);
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex.emission); gl.uniform1i(wp.u.uEmit, 4);
        gl.uniform1i(wp.u.uPrevL, 5); gl.uniform1i(wp.u.uPrevS, 6);
        gl.uniform2i(wp.u.uView, v.width, v.height); gl.uniform2i(wp.u.uOff, ox, oy); gl.uniform1i(wp.u.uD, D);
        gl.uniform1f(wp.u.uK, LUZ.QUEDA); gl.uniform1f(wp.u.uKd, LUZ.QUEDA ** Math.SQRT2);
        gl.uniform1f(wp.u.uSolid, this.solo); gl.uniform1f(wp.u.uSolidHard, LUZ.PEDRA); gl.uniform1f(wp.u.uFace, LUZ.FACE);
        gl.uniform1f(wp.u.uSpread, LUZ.CEU_ABERTURA); gl.uniform1f(wp.u.uBounce, LUZ.CEU_REBATE); gl.uniform1f(wp.u.uGain, LUZ.LUZ_FONTE);
        gl.uniform1f(wp.u.uScatter, LUZ.CEU_ESPALHA); gl.uniform3f(wp.u.uWater, ...LUZ.AGUA.map(a => a * LUZ.QUEDA));
        // O sólido parte do quadro anterior, na mesma célula do mundo (a câmera anda em células).
        const pv = this.cellView;
        gl.uniform2i(wp.u.uShift, pv ? v.x - pv.x : 0, pv ? v.y - pv.y : 0);
        gl.uniform2i(wp.u.uPrev, pv ? pv.w : 0, pv ? pv.h : 0);
        gl.viewport(0, 0, v.width, v.height);
        let c = this.cellCur;
        for (let n = 0; n <= this.wallPasses; n++) {
          const from = this.cell[c], to = this.cell[1 - c];
          gl.uniform1i(wp.u.uInit, Number(n === 0));
          gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
          gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, from.L);
          gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, from.S);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          c = 1 - c;
        }
        this.cellCur = c;
        this.cellView = { x: v.x, y: v.y, w: v.width, h: v.height };
      } else this.cellView = null;
    }
    this.end(q);
    q = this.query('bloom');
    if (this.bloom) {
      const d = this.downProg, b = this.blurProg;
      let input = tex.emission, iw = v.width, ih = v.height;
      this.levels.forEach((lv, k) => {
        const w = Math.ceil(iw / 2), h = Math.ceil(ih / 2);
        lv.vw = w; lv.vh = h;
        gl.useProgram(d.id); gl.bindFramebuffer(gl.FRAMEBUFFER, lv.a.f); gl.viewport(0, 0, w, h);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, input);
        gl.uniform1i(d.u.uInput, 0); gl.uniform2i(d.u.uSize, iw, ih); gl.uniform1i(d.u.uFirst, Number(k === 0));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.useProgram(b.id); gl.uniform1i(b.u.uInput, 0); gl.uniform2i(b.u.uSize, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, lv.b.f); gl.bindTexture(gl.TEXTURE_2D, lv.a.t);
        gl.uniform2i(b.u.uAxis, 1, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, lv.a.f); gl.bindTexture(gl.TEXTURE_2D, lv.b.t);
        gl.uniform2i(b.u.uAxis, 0, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
        input = lv.a.t; iw = w; ih = h;
      });
    }
    this.end(q);
    q = this.query('comp');
    // Composição na tela.
    const c = this.compProg, L = this.light[this.cur];
    gl.useProgram(c.id); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, v.canvas.width, v.canvas.height);
    const bind = (unit, t, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(c.u[name], unit); };
    bind(0, tex.color, 'uColor'); bind(1, tex.emission, 'uEmit'); bind(2, tex.state, 'uState');
    bind(3, L.L, 'uLight'); bind(4, L.S, 'uSky');
    const cellOn = this.on && this.cellOn, C = this.cell[this.cellCur];
    bind(9, C.L, 'uCellL'); bind(10, C.S, 'uCellS'); gl.uniform1i(c.u.uCell, Number(cellOn));
    this.levels.forEach((lv, k) => bind(5 + k, lv.a.t, 'uB' + k));
    // Lote 24: a poça da vegetação (render/luzveg.js), uma amostra por 2 × 2 células, filtrada.
    if (v.pocaVeg) {
      if (!this.pocaTex) {
        this.pocaTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.pocaTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.pocaTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, v.pocaW, v.pocaH, 0, gl.RGBA, gl.UNSIGNED_BYTE, v.pocaVeg);
      gl.uniform1i(c.u.uPoca, 11); gl.uniform2f(c.u.uPocaOff, ...v.pocaOff);
    }
    gl.uniform1i(c.u.uPocaOn, Number(!!v.pocaVeg && this.on));
    gl.uniform2i(c.u.uView, v.width, v.height); gl.uniform2i(c.u.uOff, ox, oy); gl.uniform2i(c.u.uShake, ...(this.on ? this.shake : [0, 0]));
    gl.uniform1i(c.u.uHeight, v.canvas.height); gl.uniform1i(c.u.uScale, v.scale); gl.uniform1i(c.u.uD, D);
    gl.uniform1i(c.u.uLit, Number(this.on)); gl.uniform1i(c.u.uBloomOn, Number(this.bloom));
    gl.uniform1f(c.u.uAmb, this.ambient); gl.uniform1f(c.u.uAmbBg, this.ambient * LUZ.AMBIENTE_FUNDO / LUZ.AMBIENTE); gl.uniform1f(c.u.uBgLight, LUZ.FUNDO_LUZ);
    gl.uniform1f(c.u.uHaze, LUZ.POEIRA); gl.uniform1f(c.u.uHazeWater, LUZ.POEIRA_AGUA);
    gl.uniform1f(c.u.uExposure, LUZ.EXPOSICAO); gl.uniform1f(c.u.uKnee, LUZ.JOELHO); gl.uniform1f(c.u.uRelief, this.relief); gl.uniform1f(c.u.uDetail, this.detail);
    // Tinta da cena inteira: a emissão total da janela e os clarões em andamento, em tom quente.
    const tint = LUZ.TINTA_MAX * (1 - Math.exp(-emissionTotal / LUZ.TINTA)) + LUZ.TINTA_CLARAO * (this.burst || 0);
    gl.uniform3f(c.u.uTint, tint, tint * 0.55, tint * 0.28);
    gl.uniform3f(c.u.uHora, ...hora.cena); gl.uniform1f(c.u.uCorpoHora, LUZ.HORA.CORPO_HORA);
    gl.uniform4f(c.u.uBloomW, ...LUZ.BLOOM);
    gl.uniform1i(c.u.uFlashN, this.on ? this.flashN : 0); gl.uniform4fv(c.u.uFlash, this.ballFlash); gl.uniform3fv(c.u.uFlashCor, this.bordaFlash);
    gl.uniform4f(c.u.uAura, ax, ay, aura && this.on ? LUZ.AURA_RAIO : 0, LUZ.AURA_MIOLO);
    gl.uniform3f(c.u.uAuraCor, ...LUZ.AURA_COR.map(k => k * LUZ.AURA_AMB));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.end(q);
    gl.activeTexture(gl.TEXTURE0);
  }
}
