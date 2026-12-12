// Lote 27 (aprovado pelo Marco em 11/12/2026; lote27-bacterias/scripts/bacterias.js, a mesma conta) —
// as cinco bactérias do arsenal como colônia de placa, não crosta. gera(especie, semente, 'dep'|'mae')
// monta a colônia em coordenadas locais (u ao longo da superfície, v <= 0 para fora dela): 'dep' é a
// depositada (20 a 40 células), 'mae' a colônia-mãe (240 ou mais). colocar(col, x, y, giro, solido, put,
// {halo}) gira com o apoio (0 chão, 1 parede à direita, 2 teto, 3 parede à esquerda; não é o giro de
// plantas.js), assenta cada coluna na superfície (até 8 células), pendura os fios do rizóbio para baixo
// e faz o halo da solubilizadora no mineral em volta. As peças e as cores são as do lote (pecas27.py).

export const PECAS27 = {"solubilizadora-gota-p":{"w":3,"h":2,"enc":[1,1],"px":[[0,-1,"#f4b276"],[-1,0,"#d88446"],[0,0,"#a8582a"],[1,0,"#d88446"]]},"solubilizadora-gota-m":{"w":5,"h":3,"enc":[2,2],"px":[[-1,-2,"#f4b276"],[0,-2,"#f4b276"],[1,-2,"#d88446"],[-2,-1,"#d88446"],[-1,-1,"#f4b276"],[0,-1,"#d88446"],[1,-1,"#d88446"],[2,-1,"#a8582a"],[-2,0,"#a8582a"],[-1,0,"#a8582a"],[0,0,"#a8582a"],[1,0,"#a8582a"],[2,0,"#a8582a"]]},"solubilizadora-gota-g":{"w":7,"h":4,"enc":[3,3],"px":[[-1,-3,"#d88446"],[0,-3,"#d88446"],[1,-3,"#d88446"],[-2,-2,"#d88446"],[-1,-2,"#f4b276"],[0,-2,"#f4b276"],[1,-2,"#d88446"],[2,-2,"#d88446"],[-3,-1,"#d88446"],[-2,-1,"#d88446"],[-1,-1,"#f4b276"],[0,-1,"#d88446"],[1,-1,"#d88446"],[2,-1,"#d88446"],[3,-1,"#a8582a"],[-3,0,"#a8582a"],[-2,0,"#a8582a"],[-1,0,"#a8582a"],[0,0,"#d88446"],[1,0,"#a8582a"],[2,0,"#a8582a"],[3,0,"#a8582a"]]},"pseudomonas-torre-a":{"w":4,"h":3,"enc":[1,2],"px":[[-1,-2,"#36b84c"],[0,-2,"#9cf08a"],[1,-2,"#9cf08a"],[2,-2,"#36b84c"],[0,-1,"#36b84c"],[1,-1,"#1c7a30"],[0,0,"#1c7a30"]]},"pseudomonas-torre-b":{"w":6,"h":4,"enc":[2,3],"px":[[-1,-3,"#36b84c"],[0,-3,"#9cf08a"],[1,-3,"#9cf08a"],[2,-3,"#36b84c"],[-2,-2,"#36b84c"],[-1,-2,"#36b84c"],[0,-2,"#9cf08a"],[1,-2,"#9cf08a"],[2,-2,"#36b84c"],[3,-2,"#36b84c"],[0,-1,"#36b84c"],[1,-1,"#1c7a30"],[0,0,"#1c7a30"]]},"pseudomonas-lamina":{"w":8,"h":2,"enc":[3,1],"px":[[-2,-1,"#36b84c"],[-1,-1,"#36b84c"],[0,-1,"#36b84c"],[1,-1,"#36b84c"],[2,-1,"#36b84c"],[3,-1,"#36b84c"],[-3,0,"#1c7a30"],[-2,0,"#1c7a30"],[-1,0,"#1c7a30"],[0,0,"#1c7a30"],[1,0,"#1c7a30"],[2,0,"#1c7a30"],[3,0,"#1c7a30"],[4,0,"#1c7a30"]]},"bacillus-dobra-a":{"w":4,"h":3,"enc":[1,2],"px":[[1,-2,"#4a3a1a"],[2,-2,"#c6a86a"],[0,-1,"#4a3a1a"],[1,-1,"#c6a86a"],[2,-1,"#9a7e46"],[-1,0,"#4a3a1a"],[0,0,"#c6a86a"],[1,0,"#9a7e46"]]},"bacillus-dobra-b":{"w":5,"h":2,"enc":[2,1],"px":[[-2,-1,"#c6a86a"],[-1,-1,"#4a3a1a"],[1,-1,"#4a3a1a"],[2,-1,"#c6a86a"],[-2,0,"#9a7e46"],[-1,0,"#4a3a1a"],[0,0,"#c6a86a"],[1,0,"#4a3a1a"]]},"bacillus-lobo-a":{"w":4,"h":2,"enc":[1,1],"px":[[0,-1,"#c6a86a"],[1,-1,"#9a7e46"],[-1,0,"#c6a86a"],[0,0,"#c6a86a"],[1,0,"#9a7e46"],[2,0,"#9a7e46"]]},"bacillus-lobo-b":{"w":5,"h":2,"enc":[2,1],"px":[[-1,-1,"#c6a86a"],[2,-1,"#c6a86a"],[-2,0,"#c6a86a"],[-1,0,"#9a7e46"],[0,0,"#9a7e46"],[1,0,"#c6a86a"],[2,0,"#9a7e46"]]},"rizobio-goma-p":{"w":3,"h":3,"enc":[1,2],"px":[[0,-2,"#c89888"],[1,-2,"#c89888"],[-1,-1,"#c89888"],[0,-1,"#f6e6de"],[1,-1,"#a87a70"],[0,0,"#a87a70"],[1,0,"#a87a70"]]},"rizobio-goma-g":{"w":4,"h":4,"enc":[2,3],"px":[[-1,-3,"#c89888"],[0,-3,"#c89888"],[-2,-2,"#c89888"],[-1,-2,"#dcb2a2"],[0,-2,"#f6e6de"],[1,-2,"#c89888"],[-2,-1,"#c89888"],[-1,-1,"#c89888"],[0,-1,"#c89888"],[1,-1,"#a87a70"],[-1,0,"#a87a70"],[0,0,"#a87a70"]]},"rizobio-fio":{"w":3,"h":6,"enc":[1,0],"px":[[0,0,"#c89888"],[0,1,"#c89888"],[0,2,"#dcb2a2"],[-1,3,"#c89888"],[0,3,"#c89888"],[-1,4,"#c89888"],[0,4,"#f6e6de"],[1,4,"#a87a70"],[0,5,"#a87a70"]]},"desnitrificante-bolha-p":{"w":4,"h":3,"enc":[1,2],"px":[[0,-2,"#6272b2"],[1,-2,"#3c4c92"],[-1,-1,"#6272b2"],[2,-1,"#3c4c92"],[0,0,"#3c4c92"],[1,0,"#3c4c92"]]},"desnitrificante-bolha-g":{"w":4,"h":5,"enc":[2,4],"px":[[-1,-4,"#6272b2"],[0,-4,"#6272b2"],[-2,-3,"#6272b2"],[1,-3,"#3c4c92"],[-2,-2,"#6272b2"],[1,-2,"#3c4c92"],[-1,-1,"#3c4c92"],[0,-1,"#3c4c92"],[0,0,"#28346e"]]},"desnitrificante-pelicula":{"w":7,"h":1,"enc":[3,0],"px":[[-3,0,"#28346e"],[-2,0,"#3c4c92"],[-1,0,"#28346e"],[0,0,"#28346e"],[1,0,"#28346e"],[2,0,"#3c4c92"],[3,0,"#28346e"]]}};
export const FAM27 = {"solubilizadora": ["#4c2410", "#a8582a", "#d88446", "#f4b276"], "pseudomonas": ["#0c3818", "#1c7a30", "#36b84c", "#9cf08a"], "bacillus": ["#4a3a1a", "#9a7e46", "#c6a86a", "#e8d29a"], "rizobio": ["#5a3a36", "#a87a70", "#c89888", "#dcb2a2"], "desnitrificante": ["#12183a", "#28346e", "#3c4c92", "#6272b2"]};
export const EXTRA27 = {"p": "#f6e6de", "halo": "#cdb48c"};
const PEC = PECAS27, FAM = FAM27;

const mexe = s => (Math.imul(s >>> 0, 2654435761) ^ 0x5bd1e995) >>> 0;
function rng(s) { s = mexe(s) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

function nova() {
  const m = new Map();
  return {
    m, set(u, v, c, tag) { m.set(u + ',' + v, [u, v, c, tag]); },
    has(u, v) { return m.has(u + ',' + v); },
    del(u, v) { m.delete(u + ',' + v); },
    stamp(nome, u, v, esp, tag, soVazio) { for (const [x, y, c] of PEC[nome].px) { const a = u + (esp ? -x : x), b = v + y; if (!soVazio || !this.has(a, b)) this.set(a, b, c, tag); } },
    topo(u) { let t = 1; for (const [a, b] of m.values()) if (a === u && b < t) t = b; return t; }, // menor v na coluna (1 = vazia)
    get n() { return m.size; },
  };
}
const F = (e, k) => FAM[e][k];

const GERA = {
  // gotas convexas agrupadas; a mãe é um monte de gotas, as de cima atrás das de baixo
  solubilizadora(r, mae) {
    const C = nova();
    if (!mae) {
      const comb = [['g', 'm'], ['g', 'p', 'm'], ['m', 'm', 'p'], ['g', 'p']][Math.floor(r() * 4)];
      let u = 0;
      for (const t of comb) { const P = PEC['solubilizadora-gota-' + t]; u += Math.ceil(P.w / 2); C.stamp('solubilizadora-gota-' + t, u, 0, r() < .5); u += Math.floor(P.w / 2) - 1; }
      return C;
    }
    const W = 42 + Math.floor(r() * 8), cam = [];
    // camada de trás (mais alta, no meio) e a da frente, no chão
    for (let k = 0; k < 2; k++) {
      let u = k ? 0 : 5 + Math.floor(r() * 3);
      while (u < (k ? W : W - 6)) {
        const t = r() < .55 ? 'g' : r() < .7 ? 'm' : 'p', P = PEC['solubilizadora-gota-' + t];
        const v = k ? 0 : -2 - Math.floor(r() * 2) - (Math.abs(u - W / 2) < W / 4 ? 1 : 0);
        cam.push([k, t, u + Math.floor(P.w / 2), v, r() < .5]); u += P.w - 1 - Math.floor(r() * 2);
      }
    }
    for (const [k, t, u, v, esp] of cam) if (!k) C.stamp('solubilizadora-gota-' + t, u, v, esp);
    // preenche por baixo das gotas de trás (o monte não fica oco)
    for (const [k, t, u, v] of cam) if (!k) { const P = PEC['solubilizadora-gota-' + t]; for (let du = -1; du <= 1; du++) for (let vv = v + 1; vv <= 0; vv++) if (!C.has(u + du, vv)) C.set(u + du, vv, F('solubilizadora', 1)); }
    for (const [k, t, u, v, esp] of cam) if (k) C.stamp('solubilizadora-gota-' + t, u, v, esp);
    return C;
  },
  // biofilme liso e baixo, espalhado, com torres em cogumelo; tudo emite luz fraca
  pseudomonas(r, mae) {
    const C = nova(), W = mae ? 74 + Math.floor(r() * 12) : 12 + Math.floor(r() * 4), esp = mae ? 2 : 1;
    for (let u = 0; u < W; u++) {
      const borda = Math.min(u, W - 1 - u), e = borda < 3 ? 1 : esp;
      for (let v = 0; v > -e; v--) C.set(u, v, v === -e + 1 && e > 1 ? F('pseudomonas', 2) : F('pseudomonas', 1), 'luz');
      if (e === 1 && borda >= 1 && (u * 7) % 5 === 0) C.set(u, 0, F('pseudomonas', 2), 'luz');
    }
    const nT = mae ? 8 + Math.floor(r() * 4) : 1 + (r() < .6);
    for (let k = 0; k < nT; k++) {
      const u = Math.round((k + .5 + (r() - .5) * .6) * W / nT), t = r() < (mae ? .55 : .4) ? 'b' : 'a';
      C.stamp('pseudomonas-torre-' + t, u, C.topo(u), r() < .5, 'luz');
    }
    return C;
  },
  // monte rugoso e seco, margem lobada irregular, dobras escuras com crista clara; fosco (sem brilho)
  bacillus(r, mae) {
    const C = nova(), W = mae ? 42 + Math.floor(r() * 8) : 9 + Math.floor(r() * 3), H = mae ? 8 + Math.floor(r() * 2) : 3;
    const f1 = r() * 6, f2 = r() * 6;
    for (let u = 0; u < W; u++) {
      const x = 2 * u / (W - 1) - 1;
      let h = H * Math.pow(Math.max(0, 1 - x * x), .55) + (mae ? 1.1 * Math.sin(u * .9 + f1) + .7 * Math.sin(u * .37 + f2) : .6 * Math.sin(u * 1.7 + f1));
      if (Math.abs(x) > .75 && Math.sin(u * 2.3 + f2) > .55) h = Math.min(h, 1); // recorte entre lobos da margem
      h = Math.max(1, Math.round(h));
      for (let v = 0; v > -h; v--) C.set(u, v, v === -h + 1 ? F('bacillus', 2) : F('bacillus', 1));
    }
    // lobos na margem (para fora) e dobras por dentro do corpo
    C.stamp('bacillus-lobo-' + (r() < .5 ? 'a' : 'b'), -2, 0, true, null, true);
    C.stamp('bacillus-lobo-' + (r() < .5 ? 'a' : 'b'), W + 1, 0, false, null, true);
    const nD = mae ? 9 + Math.floor(r() * 4) : 1;
    for (let k = 0; k < nD; k++) {
      const u = 2 + Math.floor(r() * (W - 4)), top = C.topo(u), v = Math.min(0, top + 1 + Math.floor(r() * Math.max(1, -top - 1)));
      for (const [x, y, c] of PEC['bacillus-dobra-' + (r() < .5 ? 'a' : 'b')].px) { const a = u + x, b = v + y; if (C.has(a, b)) C.set(a, b, c); }
    }
    for (const [a, b, c] of [...C.m.values()]) if (c === F('bacillus', 1) && ((a * 31 + b * 17) % 11) === 0) C.set(a, b, F('bacillus', 2)); // seco: pontos claros
    return C;
  },
  // gotas de goma peroladas que se juntam num bolo mole (as de cima afundam nas de baixo) e escorrem de lado
  rizobio(r, mae) {
    const C = nova();
    const n = mae ? 19 + Math.floor(r() * 4) : 2 + (r() < .5);
    let u = 0; const pos = [];
    for (let k = 0; k < n; k++) {
      const t = mae ? (r() < .55 ? 'g' : 'p') : (k ? 'p' : 'g'), P = PEC['rizobio-goma-' + t];
      C.stamp('rizobio-goma-' + t, u + P.enc[0], 0, r() < .5); pos.push(u + P.enc[0]);
      u += P.w - (r() < .5 ? 1 : 0);
    }
    if (mae) { // segunda e terceira fiadas, por cima, mais no meio (bolo)
      for (let k = 0; k < 13; k++) {
        const a = pos[2 + Math.floor(r() * (pos.length - 4))] + Math.floor(r() * 3) - 1, t = r() < .5 ? 'g' : 'p';
        C.stamp('rizobio-goma-' + t, a, C.topo(a) + 1 + (t === 'g' ? 1 : 0), r() < .5);
      }
      for (const [a, b] of [...C.m.values()]) for (let vv = b + 1; vv <= 0; vv++) if (!C.has(a, vv)) C.set(a, vv, F('rizobio', 1)); // sem buraco por baixo
    }
    // escorridos: línguas baixas que saem dos dois lados e terminam em gota
    for (const lado of mae ? [-1, 1] : [1]) {
      const L = mae ? 4 + Math.floor(r() * 5) : 3, u0 = lado > 0 ? u : -1;
      for (let k = 0; k < L; k++) C.set(u0 + lado * k, 0, F('rizobio', 1 + (k % 3 === 0)));
      C.stamp('rizobio-goma-p', u0 + lado * (L + 1), 0, lado < 0);
    }
    return C;
  },
  // película fina (1 célula, 2 na mãe aos trechos) com bolhas presas: anel claro, miolo vazio
  desnitrificante(r, mae) {
    const C = nova(), W = mae ? 94 + Math.floor(r() * 10) : 14 + Math.floor(r() * 4);
    for (let u = 0; u < W; u++) {
      C.set(u, 0, F('desnitrificante', (u * 5 + 3) % 7 < 2 ? 2 : 1));
      if (mae && Math.sin(u * .21) > .3) C.set(u, -1, F('desnitrificante', 1));
    }
    const nB = mae ? 15 + Math.floor(r() * 5) : 2 + (r() < .5);
    let u = 2;
    for (let k = 0; k < nB && u < W - 2; k++) {
      const t = r() < (mae ? .5 : .4) ? 'g' : 'p', P = PEC['desnitrificante-bolha-' + t];
      const top = C.topo(u + 1);
      C.stamp('desnitrificante-bolha-' + t, u + P.enc[0], top - 1 + (t === 'g' ? 1 : 0), r() < .5);
      // às vezes uma bolha presa em cima da outra
      if (mae && r() < .3) C.stamp('desnitrificante-bolha-p', u + 1 + Math.floor(r() * 2), C.topo(u + 1) - 1, r() < .5);
      u += P.w + (mae ? Math.floor(r() * 4) : 2 + Math.floor(r() * 3));
    }
    return C;
  },
};

export function gera(esp, sem, tam) {
  // a mãe precisa de 240 células ou mais; a depositada, de 20 a 40 (sorteia de novo, sempre igual por semente)
  let C;
  for (let k = 0; k < 30; k++) {
    C = GERA[esp](rng(sem * 131 + esp.length * 7 + (tam === 'mae' ? 999 : 0) + k * 7919), tam === 'mae');
    if (tam === 'mae' ? C.n >= 240 : C.n >= 20 && C.n <= 40) break;
  }
  // normaliza: u começa em 0
  let u0 = 1e9; for (const [u] of C.m.values()) u0 = Math.min(u0, u);
  const px = [...C.m.values()].map(([u, v, c, tag]) => [u - u0, v, c, tag]);
  let w = 0, h = 0; for (const [u, v] of px) { w = Math.max(w, u + 1); h = Math.max(h, 1 - v); }
  return { esp, tam, px, w, h };
}

// giro: 0 = chão (cresce para cima), 1 = parede à direita (cresce para a esquerda), 2 = teto, 3 = parede à esquerda
const GIRA = [(x, y) => [x, y], (x, y) => [y, -x], (x, y) => [-x, -y], (x, y) => [-y, x]];
// No recife o branco é só do micélio (decisão do Marco): o brilho quase branco do rizóbio (#f6e6de)
// sai no tom seguinte da paleta dele (#dcb2a2). O desenho do Lote 27 fica igual.
const BRILHO27 = '#f6e6de', BRILHO_RECIFE = '#dcb2a2';
export function colocar(col, x, y, giro, solido, put0, op = {}) {
  const put = (a, b, c, t) => put0(a, b, c === BRILHO27 ? BRILHO_RECIFE : c, t);
  const G = GIRA[giro], [sx, sy] = G(0, 1), desl = new Map(), mundo = [];
  for (let u = 0; u < col.w; u++) { // assenta cada coluna (sobe ou desce até 8 células)
    let [bx, by] = G(u, 0); bx += x; by += y; let d = 0;
    if (solido(bx, by)) { let k = 1; while (k <= 8 && solido(bx - sx * k, by - sy * k)) k++; if (k > 8) continue; d = -k; }
    else { while (d < 8 && !solido(bx + sx * (d + 1), by + sy * (d + 1))) d++; if (d >= 8) continue; }
    desl.set(u, d);
  }
  for (const [u, v, c, tag] of col.px) {
    if (!desl.has(u)) continue;
    const [a, b] = G(u, v + desl.get(u)), wx = x + a, wy = y + b;
    if (solido(wx, wy)) continue;
    put(wx, wy, c, tag); mundo.push([wx, wy]);
  }
  const ocupado = new Set(mundo.map(([a, b]) => a + ',' + b));
  // rizóbio em parede e teto: fios de goma pendurados, sempre para baixo
  if (col.esp === 'rizobio' && giro !== 0) {
    const r = rng(x * 31 + y * 17 + 5), P = PEC['rizobio-fio'];
    const baixo = mundo.filter(([a, b]) => !ocupado.has(a + ',' + (b + 1)) && !solido(a, b + 1)).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const feitos = [];
    for (const [a, b] of baixo) {
      if (feitos.some(([x2, y2]) => Math.abs(a - x2) + Math.abs(b - y2) < 4) || r() > (giro === 2 ? .35 : .6)) continue;
      const L = 1 + Math.floor(r() * (giro === 2 ? 5 : 3)); // fio mais comprido no teto
      let ok = true; for (let k = 1; k <= L + 4; k++) if (solido(a, b + k)) ok = false;
      if (!ok) continue;
      for (let k = 1; k <= L; k++) put(a, b + k, F('rizobio', 2));
      for (const [px, py, c] of P.px) put(a + px, b + L + 1 + py, c);
      feitos.push([a, b]);
    }
  }
  // solubilizadora: halo claro de 2 a 3 células no mineral em volta
  if (col.esp === 'solubilizadora' && op.halo) {
    const feito = new Set();
    for (const [a, b] of mundo) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy), k = (a + dx) + ',' + (b + dy);
      if (d > 2.9 || feito.has(k) || !solido(a + dx, b + dy)) continue;
      feito.add(k); op.halo(a + dx, b + dy, d <= 1.5 ? .55 : .35);
    }
  }
  return mundo;
}

export const ESPECIES27 = Object.keys(GERA);
