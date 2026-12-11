import { M, P, CAP } from './params.js';

// Cena pintada, como as "pixel scenes" do Noita: duas imagens do mesmo tamanho, já decodificadas
// em RGBA (quem lê o PNG é o navegador; aqui só chegam números). `material` traz as cores chapadas
// da legenda (assets/cenas/legenda.json); `cor`, a pintura. 1 pixel = 1 célula.

const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

// Legenda → lista de {rgb, material, solta}. O material é o nome em M.
export function readLegend(json) {
  return json.materiais.map(e => ({ rgb: hex(e.cor), m: M[e.material], loose: !!e.solta, key: e.chave }));
}
// Entrada da legenda mais próxima da cor (tolera PNG salvo com pequenas diferenças).
export function nearest(legend, r, g, b) {
  let best = legend[0], score = Infinity;
  for (const e of legend) {
    const d = (e.rgb[0] - r) ** 2 + (e.rgb[1] - g) ** 2 + (e.rgb[2] - b) ** 2;
    if (d < score) { score = d; best = e; }
  }
  return best;
}

// Paleta de cada material (cores vistas, ordenadas) e as cores padrão dos materiais que a cena pode
// não ter, mas que as ferramentas e as reações criam. `seen`: Map material → Map(cor → 1).
export function paletaDe(seen) {
  const palette = {};
  for (const [m, list] of seen) {
    const out = new Uint8Array(list.size * 3);
    let k = 0;
    for (const c of [...list.keys()].sort((a, b) => a - b)) { out[k++] = c >> 16; out[k++] = (c >> 8) & 255; out[k++] = c & 255; }
    palette[m] = out;
  }
  // Agregado solto vira areia e areia colada vira agregado: os dois usam as cores um do outro.
  palette[M.AREIA] ??= palette[M.AGREGADO]; palette[M.AGREGADO] ??= palette[M.AREIA];
  palette[M.AGUA] ??= Uint8Array.of(40, 110, 130);
  palette[M.ARGILA] ??= Uint8Array.of(150, 108, 76, 138, 98, 70, 162, 120, 86, 126, 90, 66);
  palette[M.GAS] ??= Uint8Array.of(176, 206, 210, 160, 192, 198, 190, 216, 218);
  palette[M.CALCARIO] ??= Uint8Array.of(214, 208, 192, 198, 192, 178, 226, 222, 208, 188, 184, 170);
  palette[M.OXIDO] ??= Uint8Array.of(150, 52, 26, 132, 44, 22, 168, 66, 32, 118, 40, 20);
  palette[M.SUPERFOSFATO] ??= Uint8Array.of(196, 184, 176, 182, 170, 164, 208, 198, 188);
  palette[M.GESSO] ??= Uint8Array.of(215, 204, 182, 236, 228, 210, 248, 243, 232);
  palette[M.MUCILAGEM] ??= Uint8Array.of(196, 200, 120, 180, 190, 110, 210, 214, 140, 188, 196, 128);
  return palette;
}

// Monta a cena: material, água, cor, ancoragem e a paleta de cada material (até 64 cores por
// material, as da própria pintura, para as células que forem criadas depois).
export function paintedScene(width, height, material, cor, legend) {
  const size = width * height;
  const mat = new Uint8Array(size), wat = new Uint8Array(size), anchor = new Uint8Array(size);
  const rgb = new Uint8Array(size * 3), seen = new Map();
  const cache = new Map();
  for (let i = 0; i < size; i++) {
    const key = (material[i * 4] << 16) | (material[i * 4 + 1] << 8) | material[i * 4 + 2];
    let e = cache.get(key);
    if (!e) { e = nearest(legend, material[i * 4], material[i * 4 + 1], material[i * 4 + 2]); cache.set(key, e); }
    let m = e.m;
    const x = i % width;
    // As bordas laterais e o fundo da cena contêm o mundo.
    if (x === 0 || x === width - 1) m = M.PEDRA;
    mat[i] = m;
    rgb[i * 3] = cor[i * 4]; rgb[i * 3 + 1] = cor[i * 4 + 1]; rgb[i * 3 + 2] = cor[i * 4 + 2];
    // O que foi pintado fica parado até ser perturbado: sólidos e a água (filmes e gotas presos
    // por capilaridade). Só o grão marcado como solto e o ar ficam livres.
    anchor[i] = m !== M.AR && !e.loose ? 1 : 0;
    // Umidade inicial uniforme (a pintura é o solo úmido de referência); argila abaixo da lama.
    if (m === M.AGUA) wat[i] = P.W_AGUA;
    else if (CAP[m]) wat[i] = Math.min((CAP[m] * P.PINTURA_UMIDO) >> 8, m === M.ARGILA ? P.MUD_WATER - 1 : 255);
    if (m !== M.AR) {
      let list = seen.get(m);
      if (!list) seen.set(m, list = new Map());
      const c = (rgb[i * 3] << 16) | (rgb[i * 3 + 1] << 8) | rgb[i * 3 + 2];
      if (list.size < 64) list.set(c, 1);
    }
  }
  const palette = paletaDe(seen);
  // EPS e solutos (M4): a pintura não os tem; as bancadas de ensaio os gravam.
  return { width, height, mat, wat, rgb, anchor, palette, eps: new Uint8Array(size), sol: new Uint8Array(size), solk: new Uint8Array(size) };
}

// Opções do mundo para a cena: uma página só, do tamanho da pintura (múltiplo de 32).
export function paintedOptions(scene) {
  return {
    width: scene.width, pageH: scene.height, pages: 1, aw: scene.width, ah: scene.height,
    span: P.PINTURA_SPAN, crumble: true, evaporate: false, fluid: true, palette: scene.palette,
    generator: (seed, width, y0, rows, mat, wat, offset = 0, world = null) => {
      let total = 0;
      for (let i = y0 * width, end = (y0 + rows) * width; i < end; i++, offset++) {
        mat[offset] = scene.mat[i]; wat[offset] = scene.wat[i]; total += scene.wat[i];
        if (world) {
          world.cr[offset] = scene.rgb[i * 3]; world.cg[offset] = scene.rgb[i * 3 + 1]; world.cb[offset] = scene.rgb[i * 3 + 2];
          world.anchor[offset] = scene.anchor[i];
          if (scene.sol) { world.sol[offset] = scene.sol[i]; world.solk[offset] = scene.solk[i]; world.bio.definirEps(offset, scene.eps[i]); }
          // Lote 24: a cor carimbada da vegetação (recife.js).
          if (scene.vcor) world.vcor[offset] = scene.vcor[i];
          // E1: bactérias já crescidas (bio, org), o N delas e o que está solto (amônio, nitrato,
          // exsudato), quando a bancada os grava.
          if (scene.bio) {
            const B = world.bio;
            if (scene.bio[i]) B.definir(offset, scene.org?.[i] ?? 1, scene.bio[i]);
            B.nit[offset] = scene.nit[i]; B.nh4[offset] = scene.nh4[i]; B.no3[offset] = scene.no3[i]; B.exs[offset] = scene.exs[i];
          }
        }
      }
      return total;
    },
  };
}
