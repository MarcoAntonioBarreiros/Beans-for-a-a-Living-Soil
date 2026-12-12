import { P, COLEMBOLO as K, CLIMA } from '../sim/params.js';
import { NOME_CHUVA } from '../sim/clima.js';
import { COLOFORO, PLASTRAO, C_AGUA, C_AR, C_VIDA, C_ACIDO, C_METANO, C_FOSFINA, C_CO2, MORTO, PAREDE, TETO, trajetoria, nomeCarga } from '../sim/colembolo.js';
import { ESPECIE } from '../sim/recife.js';
import { faixaPrevisao } from './previsao.js';

// J1 — controles do colêmbolo, câmera que o segue e painel dos órgãos. E1, B2 (07/12/2026): os tubos
// de hidratação e integridade saíram da tela; as três medidas (energia, hidratação, integridade)
// aparecem no próprio colêmbolo (render/colembolo.js). A arte dos tubos e o desenho deles
// (carregarTubos, desenharTubos) ficam no repositório. Só entrada e desenho: o que o jogador faz entra na simulação como ação 'COL' no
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
// R (segurado) esfrega a carga biológica na superfície encostada; G deixa uma gota-mina. Fase da água:
// V (segurado) limpa os caçadores grudados; X é a muda de emergência. Toque (paisagem): metade esquerda, joystick; metade direita, estilingue (puxar e soltar)
// para saltar, ou para disparar o órgão escolhido nos botões.
// O salto sempre sai do apoio: no chão, pelo menos SAIDA graus acima da horizontal; na parede, pelo
// menos SAIDA graus para fora dela; embaixo do beiral, pelo menos SAIDA graus abaixo da horizontal. Um toque curto no espaço já dá um pulinho visível (MINIMO).
//
// Depuração sem sair do jogo (07/12/2026): "Kit de teste" enche um órgão na hora com a carga escolhida
// (ação COL tipo KIT) e "Pincéis" abre os mesmos pincéis da depuração (pinceis: o que controls()
// devolve). Com um pincel escolhido, tocar ou clicar na tela pinta, como na depuração; o teclado
// continua andando com o colêmbolo; "—" (ou fechar) devolve o joystick e o estilingue. O painel fica
// na metade esquerda, no alto (embaixo dos botões dos órgãos, se eles descem até ali): não cobre
// os órgãos nem a metade direita, que é do estilingue.
//
// Câmera para observar (E1, 07/12/2026): no jogo ela segue o colêmbolo, mas o jogador a arrasta para
// olhar em volta: no toque, com dois dedos (o segundo dedo na mesma metade da tela que o primeiro, ou
// dos dois lados do meio, juntos e quase ao mesmo tempo; só o dedo parceiro perde o papel, então o
// joystick segue se os dois dedos estão à direita); no mouse, com o botão do meio. O desvio vai até o
// colêmbolo chegar perto da borda da tela (OLHAR_MAX): ele não sai da região ativa, que acompanha a
// tela e fora da qual o mundo para. "Centralizar" (ou C) e qualquer movimento dele (andar, ou ser
// levado VOLTA_CELULAS) trazem a câmera de volta suavemente (VOLTA por quadro).
const CARGA_MS = 700, MINIMO = 0.45, MORTA = 14, PUXAO = 0.22, SAIDA = 25 * Math.PI / 180;
const PAR_MS = 150, PAR_PX = 160, OLHAR_MAX = [0.42, 0.38], VOLTA = 0.12, VOLTA_CELULAS = 2;
const KIT_COLOFORO = [['Água', C_AGUA, 0], ['Rizóbio', C_VIDA, ESPECIE.RIZOBIO], ['Solubilizadora', C_VIDA, ESPECIE.SOLUBILIZADORA],
  ['Pseudomonas', C_VIDA, ESPECIE.PSEUDOMONAS], ['Bacillus', C_VIDA, ESPECIE.BACILLUS], ['Desnitrificante', C_VIDA, ESPECIE.DESNITRIFICANTE],
  ['Trichoderma', C_VIDA, ESPECIE.TRICHODERMA]];
const KIT_PLASTRAO = [['Ar', C_AR], ['Metano', C_METANO], ['Fosfina', C_FOSFINA], ['CO₂', C_CO2]];

export function jogoColembolo({ canvas, view, sim, bar, pinceis = null }) {
  const w = sim.world, col = sim.colembolo;
  if (!col) return null;
  const debug = { down: canvas.onpointerdown, move: canvas.onpointermove, up: canvas.onpointerup, lost: canvas.onlostpointercapture, cancel: canvas.onpointercancel };
  let jogo = true;
  const enviar = (tipo, extra) => sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'COL', x: 0, y: 0, raio: 0, tipo, ...extra });

  // ---------- Interface ----------
  const hud = document.createElement('div'); hud.className = 'col-hud';
  const orgaos = document.createElement('div'); orgaos.className = 'col-orgaos';
  const botao = (texto, titulo, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.innerHTML = texto; b.title = titulo;
    b.addEventListener('pointerdown', e => { e.stopPropagation(); fn(e, b, true); });
    b.addEventListener('pointerup', e => { e.stopPropagation(); fn(e, b, false); });
    b.addEventListener('pointercancel', e => fn(e, b, false));
    b.addEventListener('contextmenu', e => e.preventDefault());
    orgaos.append(b); return b;
  };
  let escolhido = 0, aspirarToque = false, esfregarToque = false, descarga = false, limparToque = false;
  const bColoforo = botao('', 'Colóforo: tocar escolhe; o próximo arrasto à direita dispara', (e, b, d) => { if (d) escolher(COLOFORO); });
  const bPlastrao = botao('', 'Plastrão: tocar escolhe; o próximo arrasto à direita dispara', (e, b, d) => { if (d) escolher(PLASTRAO); });
  const bAspirar = botao('Aspirar', 'Aspirar (E): o colóforo puxa a colônia do arsenal ou a água que encosta; o plastrão, o gás do bolsão; encostado em outra colônia (ou na do arsenal, com o colóforo cheio), a boca come', (e, b, d) => { aspirarToque = d; });
  const bEsfregar = botao('Esfregar', 'Esfregar (R, segurado): a carga do colóforo sai célula a célula na superfície encostada (a raiz primeiro)', (e, b, d) => { esfregarToque = d; });
  const bMina = botao('Mina', 'Gota-mina (G): uma dose da carga fica parada aos pés e age depois de um tempo', (e, b, d) => { if (d) enviar('MINA', {}); });
  const bEsvaziar = botao('Esvaziar', 'Esvaziar o colóforo (Q); Shift+Q esvazia o plastrão', (e, b, d) => { if (d) enviar('ESVAZIA', { orgao: e.shiftKey ? PLASTRAO : COLOFORO }); });
  const bDescarga = botao('Descarga', 'Salto com descarga (F): no ápice, solta o colóforo em nuvem', (e, b, d) => { if (d) descarga = !descarga; });
  // Lago vivo (Defesa): limpar (V, segurado, fora d'água: a perninha derruba os caçadores grudados) e a
  // muda de emergência (X: a pele fica com os grudados; esvazia o plastrão; de novo só depois de 20 s).
  // Só na fase que tem caçadores.
  if (sim.cacadores) {
    botao('Limpar', 'Limpar (V, segurado, fora d\'água): a perninha derruba um caçador grudado a cada ~0,4 s', (e, b, d) => { limparToque = d; });
    botao('Muda', 'Muda de emergência (X): a pele fica com os caçadores grudados; esvazia o ar do plastrão; de novo só depois de 20 s', (e, b, d) => { if (d) enviar('MUDA', {}); });
  }
  const escolher = o => { escolhido = escolhido === o ? 0 : o; };
  const avisarVazio = b => { b.classList.remove('vazio'); void b.offsetWidth; b.classList.add('vazio'); };
  hud.append(orgaos);
  // C1 (B1): a previsão dos próximos dias (o roteiro de safra), no canto de cima, à esquerda.
  const previsao = sim.clima?.roteiro ? faixaPrevisao(sim) : null;
  if (previsao) hud.prepend(previsao.el);
  const joy = document.createElement('div'); joy.className = 'col-joy'; joy.hidden = true;
  const pino = document.createElement('div'); joy.append(pino);
  document.body.append(hud, joy);

  // Barra: o botão do modo; no jogo, só ficam tela cheia, zoom, pausa e ele.
  // Na depuração ele vira "Voltar ao jogo", fixo na ponta direita da barra e em destaque (solo.css).
  const bModo = document.createElement('button'); bModo.type = 'button'; bModo.className = 'sempre modo';
  bModo.onclick = () => modo(!jogo);
  const bCentro = document.createElement('button'); bCentro.type = 'button'; bCentro.className = 'sempre so-jogo';
  bCentro.textContent = 'Centralizar'; bCentro.disabled = true;
  bCentro.title = 'Traz a câmera de volta ao colêmbolo (C). Para olhar em volta: arrastar com dois dedos, ou com o botão do meio do mouse';
  bCentro.onclick = () => centralizar();
  bar.append(bCentro, bModo);
  for (const b of bar.querySelectorAll(':scope > button')) if (/^(Pausar|Retomar|Passo)$/.test(b.textContent)) b.classList.add('sempre');

  // ---------- Kit de teste e pincéis (só no modo jogo) ----------
  const caixa = document.createElement('div'); caixa.className = 'jogo-painel'; caixa.hidden = true;
  const kit = document.createElement('div'), pinc = document.createElement('div');
  caixa.append(kit, pinc);
  document.body.append(caixa);
  let aberto = null, pincel = null, pintando = null;
  const abrir = qual => {
    aberto = aberto === qual ? null : qual;
    caixa.hidden = !aberto; kit.hidden = aberto !== 'kit'; pinc.hidden = aberto !== 'pinceis';
    bKit.setAttribute('aria-pressed', String(aberto === 'kit'));
    bPinceis?.setAttribute('aria-pressed', String(aberto === 'pinceis'));
    if (aberto !== 'pinceis') escolherPincel('');
    encaixar();
  };
  const bKit = document.createElement('button'); bKit.type = 'button'; bKit.className = 'sempre so-jogo';
  bKit.textContent = 'Kit de teste'; bKit.title = 'Enche o colóforo ou o plastrão na hora com a carga escolhida';
  bKit.onclick = () => abrir('kit');
  bar.append(bKit);
  {
    const titulo = document.createElement('p'); titulo.className = 'titulo';
    titulo.textContent = 'Kit de teste: enche o órgão na hora (o que ele tinha de outro tipo sai)';
    kit.append(titulo);
    const linha = (nome, lista, orgao) => {
      const d = document.createElement('div'); d.className = 'linha';
      const r = document.createElement('span'); r.textContent = nome; d.append(r);
      for (const [texto, carga, especie] of lista) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = texto;
        b.onclick = () => enviar('KIT', { orgao, carga, especie: especie ?? 0 });
        d.append(b);
      }
      kit.append(d);
    };
    linha('Colóforo', KIT_COLOFORO, COLOFORO);
    linha('Plastrão', KIT_PLASTRAO, PLASTRAO);
    // C1: a chuva sem sair do jogo (a duração do tipo; a mesma ação CLIMA do painel da fase).
    if (sim.clima) {
      const d = document.createElement('div'); d.className = 'linha';
      const r = document.createElement('span'); r.textContent = 'Chuva'; d.append(r);
      const chuva = (tipo, texto) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = texto;
        b.onclick = () => sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'CLIMA', x: 0, y: 0, raio: 0, tipo, duracao: CLIMA.CHUVAS[tipo]?.duracao ?? 0 });
        d.append(b);
      };
      for (let t = 1; t < CLIMA.CHUVAS.length; t++) chuva(t, NOME_CHUVA[t]);
      chuva(0, 'parar');
      kit.append(d);
    }
  }
  let bPinceis = null, escolha = null, raio = null;
  function escolherPincel(id) {
    pincel = id || null;
    if (escolha) escolha.value = id || '';
    if (pincel) pinceis.select(pincel);
    if (pintando !== null) { debug.cancel?.({ pointerId: pintando }); pintando = null; }
  }
  if (pinceis?.pinceis) {
    bPinceis = document.createElement('button'); bPinceis.type = 'button'; bPinceis.className = 'sempre so-jogo';
    bPinceis.textContent = 'Pincéis'; bPinceis.title = 'Os pincéis da depuração sem sair do colêmbolo';
    bPinceis.onclick = () => abrir('pinceis');
    bar.append(bPinceis);
    const titulo = document.createElement('p'); titulo.className = 'titulo';
    titulo.textContent = 'Pincéis: com um escolhido, tocar na tela pinta; "—" devolve o joystick e o estilingue';
    const d = document.createElement('div'); d.className = 'linha';
    const l1 = document.createElement('label'); l1.textContent = 'Pincel ';
    escolha = document.createElement('select');
    const opcao = (pai, id, texto) => { const o = document.createElement('option'); o.value = id; o.textContent = texto; pai.append(o); };
    opcao(escolha, '', '—');
    const grupos = { 'Básicos': Object.fromEntries(Object.entries(pinceis.pinceis.basicos).filter(([id]) => id !== 'LANCAR')), ...pinceis.pinceis.grupos };
    for (const [g, lista] of Object.entries(grupos)) {
      const og = document.createElement('optgroup'); og.label = g; escolha.append(og);
      for (const [id, texto] of Object.entries(lista)) opcao(og, id, texto);
    }
    escolha.onchange = () => { escolherPincel(escolha.value); escolha.blur(); };
    l1.append(escolha);
    const l2 = document.createElement('label'); l2.textContent = 'Raio ';
    raio = document.createElement('input'); raio.type = 'range'; raio.min = 1; raio.max = P.BRUSH_MAX; raio.value = pinceis.raio();
    const out = document.createElement('output'); out.value = raio.value;
    raio.oninput = () => { out.value = pinceis.raio(Number(raio.value)); };
    raio.onchange = () => raio.blur();
    l2.append(raio, out);
    d.append(l1, l2);
    pinc.append(titulo, d);
  }
  // Na metade esquerda, no alto (embaixo dos botões dos órgãos e do painel da bancada, se descem até a
  // coluna dele), acima da barra de baixo.
  function encaixar() {
    if (caixa.hidden) return;
    const st = caixa.style, t = hud.getBoundingClientRect(), b = bar.getBoundingClientRect();
    const esq = Math.round(t.left), larg = Math.max(150, Math.min(440, Math.floor(innerWidth / 2 - esq - 6)));
    let topo = t.top;
    for (const el of [orgaos, document.querySelector('.bancada')]) {
      const r = el?.getBoundingClientRect();
      if (r?.width && r.left < esq + larg && r.right > esq) topo = Math.max(topo, r.bottom + 6);
    }
    st.left = `${esq}px`; st.top = `${Math.round(topo)}px`; st.maxWidth = `${larg}px`;
    st.maxHeight = `${Math.max(60, Math.floor(b.top - 6 - topo))}px`;
  }
  addEventListener('resize', encaixar);

  function modo(j) {
    jogo = j;
    document.body.classList.toggle('jogo', jogo);
    bModo.textContent = jogo ? 'Depuração' : 'Voltar ao jogo';
    bModo.title = jogo ? 'Modo depuração: pincéis, lançador, chuva e mapa da fase (Tab)' : 'Volta ao modo jogo: a câmera volta ao colêmbolo (Tab)';
    bModo.setAttribute('aria-pressed', String(!jogo));
    soltar();
    olhar.dx = olhar.dy = 0; olhar.volta = false;
    if (aberto) abrir(aberto);
    if (jogo) {
      canvas.onpointerdown = baixo; canvas.onpointermove = move; canvas.onpointerup = cima;
      canvas.onlostpointercapture = canvas.onpointercancel = cancela;
      // A câmera volta direto ao colêmbolo (o "ir" da depuração pode tê-lo levado para longe).
      view.follow = false; view.center = null; seguir.ativa = true; seguir.x = seguir.y = null;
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
    if (e.code === 'KeyX' && sim.cacadores) enviar('MUDA', {});
    if (e.code === 'KeyC' && jogo) centralizar();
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
  // Câmera para observar: os dedos na tela (id → posição, início, metade) e o arrasto em curso
  // ({ ids, x, y, dx, dy }: os ponteiros, o centro deles e o desvio da câmera quando começou).
  const dedos = new Map();
  let arrasto = null;
  const centro = ids => { let x = 0, y = 0; for (const id of ids) { const d = dedos.get(id); x += d.x; y += d.y; } return [x / ids.length, y / ids.length]; };
  function arrastar(ids) { const [x, y] = centro(ids); arrasto = { ids, x, y, dx: olhar.dx, dy: olhar.dy }; olhar.volta = false; }
  function arrastando() {
    // Como quem puxa o solo com a mão: o dedo vai para a direita, a vista vai para a esquerda.
    const r = canvas.getBoundingClientRect(), [x, y] = centro(arrasto.ids);
    olhar.dx = arrasto.dx - (x - arrasto.x) * canvas.width / r.width / view.scale;
    olhar.dy = arrasto.dy - (y - arrasto.y) * canvas.height / r.height / view.scale;
  }
  function fimArrasto(id) {
    if (!arrasto?.ids.includes(id)) return false;
    arrasto = null; olhar.ancora = [col.cx, col.cy];
    return true;
  }
  // Tira o papel de um dedo (joystick ou estilingue) sem efeito: ele passa a arrastar a câmera.
  function largar(id) {
    if (toque.joy?.id === id) { toque.joy = null; joy.hidden = true; }
    if (toque.estilingue?.id === id) { toque.estilingue = null; mira = null; view.aim = null; }
  }
  // A captura falha se o ponteiro já sumiu (o gesto segue sem ela).
  const capturar = e => { try { canvas.setPointerCapture(e.pointerId); } catch { /* sem captura */ } };
  // O botão do meio não abre a rolagem automática do navegador sobre a tela.
  canvas.addEventListener('mousedown', e => { if (jogo && e.button === 1) e.preventDefault(); });
  canvas.addEventListener('auxclick', e => { if (jogo && e.button === 1) e.preventDefault(); });
  function baixo(e) {
    mouse = { clientX: e.clientX, clientY: e.clientY };
    // Pincel escolhido no painel: o toque (ou o clique) pinta, pelo mesmo caminho da depuração.
    if (pincel) { if (pintando === null) { pintando = e.pointerId; debug.down?.(e); } return; }
    const r = canvas.getBoundingClientRect();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      const metade = e.clientX - r.left < r.width / 2 ? 0 : 1, agora = performance.now();
      // Dois dedos: o novo e o parceiro (o mais recente na mesma metade; ou, do outro lado do meio, um
      // que pousou junto e quase ao mesmo tempo). Com um arrasto em curso, o terceiro dedo não faz nada.
      let par = null;
      if (!arrasto) for (const [id, d] of dedos) {
        const junto = agora - d.t < PAR_MS && Math.hypot(e.clientX - d.x, e.clientY - d.y) < PAR_PX;
        if ((d.metade === metade || junto) && (par === null || d.t > dedos.get(par).t)) par = id;
      }
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, t: agora, metade });
      capturar(e);
      if (arrasto) return;
      if (par !== null) { largar(par); arrastar([par, e.pointerId]); return; }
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
    // Botão do meio: arrasta a câmera.
    if (e.button === 1) {
      e.preventDefault();
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), metade: -1 });
      capturar(e);
      if (!arrasto) arrastar([e.pointerId]);
      return;
    }
    if (mira) return;
    capturar(e);
    mira = { tipo: e.button === 2 ? COLOFORO : PLASTRAO, inicio: performance.now(), ponteiro: e.pointerId, mouse: true };
  }
  function move(e) {
    mouse = { clientX: e.clientX, clientY: e.clientY };
    if (pintando === e.pointerId) { debug.move?.(e); return; }
    const dedo = dedos.get(e.pointerId);
    if (dedo) {
      dedo.x = e.clientX; dedo.y = e.clientY;
      if (arrasto?.ids.includes(e.pointerId)) { arrastando(); return; }
    }
    if (toque.joy?.id === e.pointerId) {
      const dx = e.clientX - toque.joy.x, dy = e.clientY - toque.joy.y, d = Math.hypot(dx, dy), m = 48;
      toque.joy.dx = dx; toque.joy.dy = dy;
      const k = d > m ? m / d : 1;
      pino.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    }
    if (toque.estilingue?.id === e.pointerId && mira) mira.puxao = [toque.estilingue.x - e.clientX, toque.estilingue.y - e.clientY];
  }
  function cima(e) {
    if (pintando === e.pointerId) { pintando = null; debug.up?.(e); return; }
    dedos.delete(e.pointerId);
    if (fimArrasto(e.pointerId)) return;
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
    if (pintando === e.pointerId) { pintando = null; debug.cancel?.(e); }
    dedos.delete(e.pointerId);
    if (fimArrasto(e.pointerId)) return;
    if (toque.joy?.id === e.pointerId) { toque.joy = null; joy.hidden = true; }
    if (toque.estilingue?.id === e.pointerId) { toque.estilingue = null; mira = null; view.aim = null; }
    if (mira?.ponteiro === e.pointerId && mira.mouse) { mira = null; view.aim = null; }
  }
  function soltar() { mira = null; view.aim = null; toque.joy = toque.estilingue = null; joy.hidden = true; arrasto = null; dedos.clear(); }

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
  let ultima = '', andando = false;
  function entradas() {
    let mx = (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0);
    let my = (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0) - (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0);
    if (toque.joy) {
      const { dx, dy } = toque.joy;
      if (Math.abs(dx) > MORTA && Math.abs(dx) >= Math.abs(dy) * 0.5) mx = Math.sign(dx);
      if (Math.abs(dy) > MORTA && Math.abs(dy) >= Math.abs(dx) * 0.5) my = Math.sign(dy);
    }
    const aspira = teclas.has('KeyE') || aspirarToque, esfrega = teclas.has('KeyR') || esfregarToque, limpa = teclas.has('KeyV') || limparToque;
    andando = mx !== 0 || my !== 0;
    const chave = `${mx},${my},${aspira},${esfrega},${limpa}`;
    if (chave !== ultima) { ultima = chave; enviar('ENTRADA', { mx, my, aspira, esfrega, limpa }); }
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
    olharEmVolta(W, H);
    if (bCentro.disabled !== !(olhar.dx || olhar.dy)) bCentro.disabled = !(olhar.dx || olhar.dy);
  }
  // Câmera para observar: o desvio (em células) que o jogador deu à vista, por cima do seguir.
  const olhar = { dx: 0, dy: 0, volta: false, ancora: null };
  function centralizar() { if (olhar.dx || olhar.dy) olhar.volta = true; }
  function olharEmVolta(W, H) {
    if (!olhar.dx && !olhar.dy) return;
    // Volta suave: pelo botão (ou C), ou quando ele anda ou é levado para longe de onde estava.
    if (!arrasto) {
      const a = olhar.ancora;
      if (andando || !a || Math.max(Math.abs(col.cx - a[0]), Math.abs(col.cy - a[1])) >= VOLTA_CELULAS) olhar.volta = true;
      if (olhar.volta) {
        olhar.dx *= 1 - VOLTA; olhar.dy *= 1 - VOLTA;
        if (Math.hypot(olhar.dx, olhar.dy) < 0.5) { olhar.dx = olhar.dy = 0; olhar.volta = false; return; }
      }
    }
    // Até ele chegar perto da borda da tela (e nunca além da fase). O que passa do limite sai do
    // desvio e do começo do arrasto: puxar de volta responde na hora.
    const lim = (v, m) => Math.max(-m, Math.min(m, v));
    let dx = lim(olhar.dx, W * OLHAR_MAX[0]), dy = lim(olhar.dy, H * OLHAR_MAX[1]);
    const x0 = view.x, y0 = view.y;
    view.x = x0 + Math.round(dx); view.y = y0 + Math.round(dy);
    view.position();
    if (view.x - x0 !== Math.round(dx)) dx = view.x - x0;
    if (view.y - y0 !== Math.round(dy)) dy = view.y - y0;
    if (arrasto) { arrasto.dx += dx - olhar.dx; arrasto.dy += dy - olhar.dy; }
    olhar.dx = dx; olhar.dy = dy;
  }

  // ---------- Painel ----------
  const pips = (n, max, cheio) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? cheio : ''}"></i>`).join('');
  let painelAntes = '';
  function painel() {
    const c = col.coloforo, p = col.plastrao, dc = col.doses(COLOFORO), dp = col.doses(PLASTRAO);
    const chave = [dc, dp, c.carga, c.especie, p.carga, escolhido, descarga, aspirarToque, esfregarToque, col.come, col.modo === MORTO].join();
    if (chave === painelAntes) return;
    painelAntes = chave;
    const gas = { [C_METANO]: 'metano', [C_FOSFINA]: 'fosfina', [C_CO2]: 'co2' }[p.carga] ?? 'ar';
    bColoforo.innerHTML = `Colóforo <small>${nomeCarga(col, COLOFORO)}</small><span class="doses">${pips(dc, col.maxDoses(COLOFORO), c.carga === C_VIDA ? 'vida' : c.carga === C_ACIDO ? 'acido' : 'agua')}</span>`;
    bPlastrao.innerHTML = `Plastrão <small>${nomeCarga(col, PLASTRAO)}</small><span class="doses">${pips(dp, col.maxDoses(PLASTRAO), gas)}</span>`;
    bEsfregar.hidden = bMina.hidden = c.carga !== C_VIDA;
    bColoforo.setAttribute('aria-pressed', String(escolhido === COLOFORO));
    bPlastrao.setAttribute('aria-pressed', String(escolhido === PLASTRAO));
    bAspirar.setAttribute('aria-pressed', String(aspirarToque));
    // B2: o mesmo botão (E) vira "Comer" quando a boca encosta em colônia que ela come.
    bAspirar.textContent = col.come ? 'Comer' : 'Aspirar';
    bEsfregar.setAttribute('aria-pressed', String(esfregarToque));
    bDescarga.setAttribute('aria-pressed', String(descarga));
  }

  modo(new URLSearchParams(location.search).get('depurar') !== '1');
  // A cada quadro (main.js): entradas, mira, câmera e painel.
  let quadro = 0;
  return () => {
    entradas();
    if (mira) previa();
    camera();
    painel();
    previsao?.atualizar();
    if (aberto && ++quadro % 15 === 0) encaixar();
  };
}

// Tubos pequenos do lote 15b: hidratação (gota) e integridade (o tubo "energia", com a cruz). Fora da
// tela desde o B2 (07/12/2026); ficam aqui, sem uso, para voltar se for o caso.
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
