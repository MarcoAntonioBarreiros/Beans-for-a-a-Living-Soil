import { P, COLEMBOLO as K } from '../sim/params.js';
import { COLOFORO, PLASTRAO, C_VIDA, C_METANO, C_FOSFINA, C_CO2, MORTO, PAREDE, TETO, trajetoria, nomeCarga } from '../sim/colembolo.js';

// J1 — controles do colêmbolo, câmera que o segue, painel dos órgãos e os tubos de hidratação e
// integridade. Só entrada e desenho: o que o jogador faz entra na simulação como ação 'COL' no
// próximo tique (reproduzível); a mira e a câmera não mudam nada na simulação.
//
// Modo jogo (padrão) e modo depuração (botão "Depuração" ou tecla Tab): no jogo, a tela é do
// colêmbolo e a barra mostra só tela cheia, zoom, pausa e o próprio botão; na depuração voltam os
// pincéis, o lançador, a chuva e o mapa da fase (como no G4), e a câmera fica livre.
//
// Teclado e mouse: A/D anda; W/S sobe e desce na parede; espaço segurado mira o salto pelo mouse
// (a força cresce com o tempo; sem mouse, para cima e para a frente) e soltar salta; o clique
// esquerdo mira e dispara o plastrão (o tiro de ar, que começa cheio), o direito o colóforo; E (segurado) aspira; Q esvazia o colóforo (Shift+Q, o plastrão); F arma o salto com
// descarga. J2: E aspira também a colônia (para o colóforo) e o gás do bolsão (para o plastrão);
// R (segurado) esfrega a carga biológica na superfície encostada; G deixa uma gota-mina. Toque (paisagem): metade esquerda, joystick; metade direita, estilingue (puxar e soltar)
// para saltar, ou para disparar o órgão escolhido nos botões.
// O salto sempre sai do apoio: no chão, pelo menos SAIDA graus acima da horizontal; na parede, pelo
// menos SAIDA graus para fora dela; embaixo do beiral, pelo menos SAIDA graus abaixo da horizontal. Um toque curto no espaço já dá um pulinho visível (MINIMO).
const CARGA_MS = 700, MINIMO = 0.45, MORTA = 14, PUXAO = 0.22, SAIDA = 25 * Math.PI / 180;

export function jogoColembolo({ canvas, view, sim, bar }) {
  const w = sim.world, col = sim.colembolo;
  if (!col) return null;
  const debug = { down: canvas.onpointerdown, move: canvas.onpointermove, up: canvas.onpointerup, lost: canvas.onlostpointercapture, cancel: canvas.onpointercancel };
  let jogo = true;
  const enviar = (tipo, extra) => sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });

  // ---------- Interface ----------
  const hud = document.createElement('div'); hud.className = 'col-hud';
  const tubos = document.createElement('canvas'); tubos.className = 'col-tubos'; tubos.width = 26; tubos.height = 32;
  tubos.title = 'Hidratação e integridade';
  hud.append(tubos);
  const orgaos = document.createElement('div'); orgaos.className = 'col-orgaos';
  const botao = (texto, titulo, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.innerHTML = texto; b.title = titulo;
    b.addEventListener('pointerdown', e => { e.stopPropagation(); fn(e, b, true); });
    b.addEventListener('pointerup', e => { e.stopPropagation(); fn(e, b, false); });
    b.addEventListener('pointercancel', e => fn(e, b, false));
    b.addEventListener('contextmenu', e => e.preventDefault());
    orgaos.append(b); return b;
  };
  let escolhido = 0, aspirarToque = false, esfregarToque = false, descarga = false;
  const bColoforo = botao('', 'Colóforo: tocar escolhe; o próximo arrasto à direita dispara', (e, b, d) => { if (d) escolher(COLOFORO); });
  const bPlastrao = botao('', 'Plastrão: tocar escolhe; o próximo arrasto à direita dispara', (e, b, d) => { if (d) escolher(PLASTRAO); });
  const bAspirar = botao('Aspirar', 'Aspirar (E): o colóforo puxa a colônia ou a água que encosta; o plastrão, o gás do bolsão', (e, b, d) => { aspirarToque = d; });
  const bEsfregar = botao('Esfregar', 'Esfregar (R, segurado): a carga do colóforo sai célula a célula na superfície encostada (a raiz primeiro)', (e, b, d) => { esfregarToque = d; });
  const bMina = botao('Mina', 'Gota-mina (G): uma dose da carga fica parada aos pés e age depois de um tempo', (e, b, d) => { if (d) enviar('MINA', {}); });
  const bEsvaziar = botao('Esvaziar', 'Esvaziar o colóforo (Q); Shift+Q esvazia o plastrão', (e, b, d) => { if (d) enviar('ESVAZIA', { orgao: e.shiftKey ? PLASTRAO : COLOFORO }); });
  const bDescarga = botao('Descarga', 'Salto com descarga (F): no ápice, solta o colóforo em nuvem', (e, b, d) => { if (d) descarga = !descarga; });
  const escolher = o => { escolhido = escolhido === o ? 0 : o; };
  const avisarVazio = b => { b.classList.remove('vazio'); void b.offsetWidth; b.classList.add('vazio'); };
  hud.append(orgaos);
  const joy = document.createElement('div'); joy.className = 'col-joy'; joy.hidden = true;
  const pino = document.createElement('div'); joy.append(pino);
  document.body.append(hud, joy);

  // Barra: o botão do modo; no jogo, só ficam tela cheia, zoom, pausa e ele.
  const bModo = document.createElement('button'); bModo.type = 'button'; bModo.className = 'sempre';
  bModo.title = 'Modo depuração: pincéis, lançador, chuva e mapa da fase (Tab)';
  bModo.onclick = () => modo(!jogo);
  bar.append(bModo);
  for (const b of bar.querySelectorAll(':scope > button')) if (/^(Pausar|Retomar|Passo)$/.test(b.textContent)) b.classList.add('sempre');
  function modo(j) {
    jogo = j;
    document.body.classList.toggle('jogo', jogo);
    bModo.textContent = jogo ? 'Depuração' : 'Voltar ao jogo';
    bModo.setAttribute('aria-pressed', String(!jogo));
    soltar();
    if (jogo) {
      canvas.onpointerdown = baixo; canvas.onpointermove = move; canvas.onpointerup = cima;
      canvas.onlostpointercapture = canvas.onpointercancel = cancela;
      view.follow = false; view.center = null; seguir.ativa = true;
    } else {
      canvas.onpointerdown = debug.down; canvas.onpointermove = debug.move; canvas.onpointerup = debug.up;
      canvas.onlostpointercapture = debug.lost; canvas.onpointercancel = debug.cancel;
      seguir.ativa = false;
    }
  }

  // ---------- Entrada ----------
  const teclas = new Set();
  let mouse = null; // posição do mouse na tela (a célula sob ele muda quando a câmera anda)
  let mira = null;  // { tipo: 'SALTO' | orgao, inicio, origem (toque), ponteiro }
  const editando = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName);
  addEventListener('keydown', e => {
    if (editando(e)) return;
    if (e.code === 'Tab') { e.preventDefault(); modo(!jogo); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    teclas.add(e.code);
    if (e.code === 'Space' && !mira) mira = { tipo: 'SALTO', inicio: performance.now() };
    if (e.code === 'KeyQ') enviar('ESVAZIA', { orgao: e.shiftKey ? PLASTRAO : COLOFORO });
    if (e.code === 'KeyF') descarga = !descarga;
    if (e.code === 'KeyG') enviar('MINA', {});
  });
  addEventListener('keyup', e => {
    teclas.delete(e.code);
    if (e.code === 'Space' && mira?.tipo === 'SALTO' && !mira.ponteiro) disparar();
  });
  addEventListener('blur', () => { teclas.clear(); soltar(); });
  const celula = e => {
    const r = canvas.getBoundingClientRect();
    return { x: view.x + (e.clientX - r.left) * canvas.width / r.width / view.scale, y: view.y + (e.clientY - r.top) * canvas.height / r.height / view.scale };
  };
  const toque = { joy: null, estilingue: null };
  // A captura falha se o ponteiro já sumiu (o gesto segue sem ela).
  const capturar = e => { try { canvas.setPointerCapture(e.pointerId); } catch { /* sem captura */ } };
  function baixo(e) {
    mouse = { clientX: e.clientX, clientY: e.clientY };
    const r = canvas.getBoundingClientRect();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (e.clientX - r.left < r.width / 2) {
        if (toque.joy) return;
        toque.joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
        joy.hidden = false; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; pino.style.transform = '';
      } else {
        if (toque.estilingue) return;
        toque.estilingue = { id: e.pointerId, x: e.clientX, y: e.clientY };
        mira = { tipo: escolhido || 'SALTO', inicio: performance.now(), ponteiro: e.pointerId, puxao: [0, 0] };
      }
      capturar(e);
      return;
    }
    if (mira) return;
    capturar(e);
    mira = { tipo: e.button === 2 ? COLOFORO : PLASTRAO, inicio: performance.now(), ponteiro: e.pointerId, mouse: true };
  }
  function move(e) {
    mouse = { clientX: e.clientX, clientY: e.clientY };
    if (toque.joy?.id === e.pointerId) {
      const dx = e.clientX - toque.joy.x, dy = e.clientY - toque.joy.y, d = Math.hypot(dx, dy), m = 48;
      toque.joy.dx = dx; toque.joy.dy = dy;
      const k = d > m ? m / d : 1;
      pino.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    }
    if (toque.estilingue?.id === e.pointerId && mira) mira.puxao = [toque.estilingue.x - e.clientX, toque.estilingue.y - e.clientY];
  }
  function cima(e) {
    if (toque.joy?.id === e.pointerId) { toque.joy = null; joy.hidden = true; return; }
    if (toque.estilingue?.id === e.pointerId) {
      const [px, py] = mira?.puxao ?? [0, 0];
      toque.estilingue = null;
      if (Math.hypot(px, py) < 12) { mira = null; view.aim = null; return; }
      disparar();
      return;
    }
    if (mira?.ponteiro === e.pointerId) disparar();
  }
  function cancela(e) {
    if (toque.joy?.id === e.pointerId) { toque.joy = null; joy.hidden = true; }
    if (toque.estilingue?.id === e.pointerId) { toque.estilingue = null; mira = null; view.aim = null; }
    if (mira?.ponteiro === e.pointerId && mira.mouse) { mira = null; view.aim = null; }
  }
  function soltar() { mira = null; view.aim = null; toque.joy = toque.estilingue = null; joy.hidden = true; }

  // Direção e força da mira (velocidade em 1/256 de célula por tique).
  function vetor() {
    if (!mira) return null;
    const cx = col.x / 256, cy = col.y / 256;
    let ux, uy, forca;
    if (mira.puxao) {
      // Estilingue: puxar para trás lança para a frente; a força vem do tamanho do puxão.
      const r = canvas.getBoundingClientRect(), [px, py] = mira.puxao, d = Math.hypot(px, py);
      if (d < 1) return null;
      ux = px / d; uy = py / d; forca = Math.min(1, d / (PUXAO * r.height));
    } else {
      // Mouse: a direção até ele; sem mouse na tela, o salto vai para cima e para a frente.
      const m = mouse && celula(mouse), dx = m ? m.x - cx : col.face, dy = m ? m.y - cy : -1.7, d = Math.hypot(dx, dy);
      if (d < 0.5) return null;
      ux = dx / d; uy = dy / d;
      forca = mira.tipo === 'SALTO' ? Math.min(1, (performance.now() - mira.inicio) / CARGA_MS) : 1;
    }
    if (mira.tipo === 'SALTO') [ux, uy] = sair(ux, uy);
    forca = Math.max(MINIMO, forca);
    const v = mira.tipo === 'SALTO' ? K.SALTO_V : mira.tipo === COLOFORO ? K.JATO_V : K.AR_V;
    return { vx: Math.round(ux * v * forca), vy: Math.round(uy * v * forca), forca };
  }
  // Mira de salto que entraria no apoio vira a mais próxima que sai dele (chão: para cima; parede:
  // para fora; embaixo do beiral: para baixo; boiando: para cima, como no chão).
  function sair(ux, uy) {
    const s = Math.sin(SAIDA), c = Math.cos(SAIDA);
    if (col.modo === PAREDE) {
      const fora = -col.lado;
      if (ux * fora < s) { ux = fora * s; uy = (uy > 0 ? 1 : -1) * c; }
    } else if (col.modo === TETO) {
      if (uy < s) { uy = s; ux = (ux > 0 ? 1 : ux < 0 ? -1 : col.face) * c; }
    } else if (uy > -s) { uy = -s; ux = (ux > 0 ? 1 : ux < 0 ? -1 : col.face) * c; }
    return [ux, uy];
  }
  function disparar() {
    const v = vetor(), tipo = mira?.tipo;
    mira = null; view.aim = null;
    if (!v || col.modo === MORTO) return;
    if (tipo === 'SALTO') { enviar('SALTO', { vx: v.vx, vy: v.vy, descarga }); descarga = false; return; }
    // Órgão vazio: o botão dele pisca (o colóforo começa vazio: aspire água com E).
    if (!col.doses(tipo)) avisarVazio(tipo === COLOFORO ? bColoforo : bPlastrao);
    else enviar('DISPARO', { orgao: tipo, vx: v.vx, vy: v.vy });
    if (escolhido === tipo) escolhido = 0;
  }
  // Prévia: a parábola do salto (a mesma conta da simulação) ou o arco do tiro.
  function previa() {
    const v = vetor();
    if (!v || col.modo === MORTO) { view.aim = null; return; }
    if (mira.tipo === 'SALTO') { view.aim = trajetoria(w, col, v.vx, v.vy); return; }
    const g = mira.tipo === COLOFORO ? P.PART_G : P.PROJ_G, pts = [];
    let x = col.x, y = col.y, ux = v.vx, uy = v.vy;
    for (let t = 0; t < (mira.tipo === COLOFORO ? 14 : 48); t++) {
      uy += g; ux -= (ux * P.PART_DRAG) >> 8; uy -= (uy * P.PART_DRAG) >> 8;
      x += ux; y += uy;
      if (t % 2 === 0) pts.push(x >> 8, y >> 8);
    }
    view.aim = pts;
  }

  // Estado das entradas contínuas (andar, parede, aspirar): manda só quando muda.
  let ultima = '';
  function entradas() {
    let mx = (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0);
    let my = (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0) - (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0);
    if (toque.joy) {
      const { dx, dy } = toque.joy;
      if (Math.abs(dx) > MORTA && Math.abs(dx) >= Math.abs(dy) * 0.5) mx = Math.sign(dx);
      if (Math.abs(dy) > MORTA && Math.abs(dy) >= Math.abs(dx) * 0.5) my = Math.sign(dy);
    }
    const aspira = teclas.has('KeyE') || aspirarToque, esfrega = teclas.has('KeyR') || esfregarToque;
    const chave = `${mx},${my},${aspira},${esfrega}`;
    if (chave !== ultima) { ultima = chave; enviar('ENTRADA', { mx, my, aspira, esfrega }); }
  }

  // ---------- Câmera ----------
  // Segue com folga (zona morta) e olha à frente: na direção da mira, ou para onde ele anda.
  const seguir = { ativa: true, x: null, y: null };
  function camera() {
    if (!seguir.ativa) return;
    const cx = col.x / 256, cy = col.y / 256, W = view.width, H = view.height;
    let ax = col.face * W * 0.06, ay = 0;
    const v = vetor();
    if (v) { const n = Math.hypot(v.vx, v.vy) || 1; ax = v.vx / n * W * 0.16; ay = v.vy / n * H * 0.16; }
    const tx = cx + ax, ty = cy + ay;
    if (seguir.x === null) { seguir.x = tx; seguir.y = ty; }
    const zx = W * 0.1, zy = H * 0.12;
    let gx = seguir.x, gy = seguir.y;
    if (tx > gx + zx) gx = tx - zx; else if (tx < gx - zx) gx = tx + zx;
    if (ty > gy + zy) gy = ty - zy; else if (ty < gy - zy) gy = ty + zy;
    seguir.x += (gx - seguir.x) * 0.2; seguir.y += (gy - seguir.y) * 0.2;
    view.follow = false; view.center = null;
    view.x = Math.round(seguir.x - W / 2); view.y = Math.round(seguir.y - H / 2);
    view.position();
  }

  // ---------- Painel ----------
  let tub = null;
  carregarTubos().then(t => { tub = t; }).catch(e => console.warn(e));
  const pips = (n, max, cheio) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? cheio : ''}"></i>`).join('');
  let painelAntes = '';
  function painel() {
    const c = col.coloforo, p = col.plastrao, dc = col.doses(COLOFORO), dp = col.doses(PLASTRAO);
    const chave = [!!tub, dc, dp, c.carga, c.especie, p.carga, escolhido, descarga, aspirarToque, esfregarToque, col.hid >> 6, col.integ >> 6, col.modo === MORTO].join();
    if (chave === painelAntes) return;
    painelAntes = chave;
    const gas = { [C_METANO]: 'metano', [C_FOSFINA]: 'fosfina', [C_CO2]: 'co2' }[p.carga] ?? 'ar';
    bColoforo.innerHTML = `Colóforo <small>${nomeCarga(col, COLOFORO)}</small><span class="doses">${pips(dc, col.maxDoses(COLOFORO), c.carga === C_VIDA ? 'vida' : 'agua')}</span>`;
    bPlastrao.innerHTML = `Plastrão <small>${nomeCarga(col, PLASTRAO)}</small><span class="doses">${pips(dp, col.maxDoses(PLASTRAO), gas)}</span>`;
    bEsfregar.hidden = bMina.hidden = c.carga !== C_VIDA;
    bColoforo.setAttribute('aria-pressed', String(escolhido === COLOFORO));
    bPlastrao.setAttribute('aria-pressed', String(escolhido === PLASTRAO));
    bAspirar.setAttribute('aria-pressed', String(aspirarToque));
    bEsfregar.setAttribute('aria-pressed', String(esfregarToque));
    bDescarga.setAttribute('aria-pressed', String(descarga));
    tubos.title = `Hidratação ${Math.round(col.hid / 100)}%, integridade ${Math.round(col.integ / 100)}%`;
    if (tub) desenharTubos(tubos, tub, col.hid / K.VIDA_MAX, col.integ / K.VIDA_MAX);
  }

  modo(new URLSearchParams(location.search).get('depurar') !== '1');
  // A cada quadro (main.js): entradas, mira, câmera e painel.
  return () => {
    entradas();
    if (mira) previa();
    camera();
    painel();
  };
}

// Tubos pequenos do lote 15b: hidratação (gota) e integridade (o tubo "energia", com a cruz).
// Moldura, depois as linhas da máscara cheias de baixo para cima (topo claro, coluna da direita e
// fundo escuros, resto médio), depois o brilho.
async function carregarTubos() {
  const base = './assets/sprites/interface/';
  const img = n => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(Error('Não encontrei ' + base + n)); i.src = base + n; });
  const [hid, ene, mascara, brilho, json] = await Promise.all([img('tubo-hidratacao-moldura.png'), img('tubo-energia-moldura.png'),
    img('tubo-pequeno-mascara.png'), img('tubo-pequeno-brilho.png'), fetch(base + 'tubos.json').then(r => r.json())]);
  const c = document.createElement('canvas'); c.width = 11; c.height = 32;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(mascara, 0, 0);
  const m = g.getImageData(0, 0, 11, 32).data, linhas = [];
  for (let y = 0; y < 32; y++) { const xs = []; for (let x = 0; x < 11; x++) if (m[(y * 11 + x) * 4 + 3]) xs.push(x); if (xs.length) linhas.push([y, xs]); }
  return { hid, ene, brilho, linhas, cores: [json.tubos.hidratacao.cores_escura_media_clara, json.tubos.energia.cores_escura_media_clara] };
}
function desenharTubos(canvas, t, hid, integ) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  [[t.hid, hid, t.cores[0], 0], [t.ene, integ, t.cores[1], 14]].forEach(([moldura, f, [escura, media, clara], x0]) => {
    g.drawImage(moldura, x0, 0);
    const n = Math.round(t.linhas.length * Math.max(0, Math.min(1, f)));
    const fundo = t.linhas[t.linhas.length - 1][0];
    for (let i = t.linhas.length - n; i < t.linhas.length; i++) {
      const [y, xs] = t.linhas[i], topo = i === t.linhas.length - n;
      for (const x of xs) { g.fillStyle = topo ? clara : (x === xs[xs.length - 1] || y === fundo) ? escura : media; g.fillRect(x0 + x, y, 1, 1); }
    }
    g.drawImage(t.brilho, x0, 0);
  });
}
