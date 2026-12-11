import { M, LUZ_PONTA as LP, PONTA as KP } from '../sim/params.js';
import { SEDE } from '../sim/regiao-sede.js';
import { SALVA, PERDIDA, BEBENDO, NOME_ESTADO_PONTA } from '../sim/ponta.js';
import { NOME_ESTADO_NEMATOIDE } from '../sim/nematoide.js';
import { NOME_ESTADO_ACARO } from '../sim/acaro.js';
import { NOME_ESTADO_PROTOZOARIO } from '../sim/protozoarios.js';
import { ESPECIE } from '../sim/recife.js';

// Fase da água, etapa 1 (?cena=sede; docs/fase-agua.md). Duas partes, só desenho e leitura:
// - a tela do jogo (sempre visível): as barras de sede e de saúde da ponta, o aviso de "ponta salva"
//   e o de fim de jogo (com o recomeçar);
// - o painel de depuração (some no modo jogo, como o mapa da fase): o "ir" para cada peça da região,
//   o que cada uma está fazendo, a goteira (ligar e desligar) e o recomeçar.
// O "ir" leva a câmera e o colêmbolo (ação COL tipo IR, como no painel da fase).

// A luz da ponta para o render (render/luz.js): posição, cor e força pelo estado (só desenho).
export function luzDaPonta(p, agora) {
  if (!p) return null;
  const onda = 0.5 + 0.5 * Math.sin(agora * 2 * Math.PI / LP.PULSO);
  let e = p.estado === SALVA ? LP.SALVA : p.estado === BEBENDO ? LP.BEBENDO : LP.SEDE, k = onda;
  let cor = e.cor, forca = e.forca[0] + (e.forca[1] - e.forca[0]) * k;
  // Apodrecendo: do âmbar ao violeta, apagando com a podridão; perdida, violeta fraco.
  const podre = p.ramo.podre, frac = podre ? Math.min(1, podre.n / Math.max(1, p.ramo.celulas.length * 0.45)) : 0;
  if (p.estado === PERDIDA || frac > 0) {
    const t = p.estado === PERDIDA ? 1 : frac;
    cor = cor.map((c, j) => c + (LP.PODRE.cor[j] - c) * t);
    forca = forca + (LP.PODRE.forca[1] - forca) * t;
  }
  return { x: p.x, y: p.y, cor, forca };
}

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

// A tela do jogo: barras e avisos. Devolve a função de cada quadro.
export function telaSede(sim) {
  const hud = el('div', 'sede-hud sempre');
  hud.setAttribute('aria-label', 'A ponta da raiz');
  const barra = (rotulo, classe) => {
    const linha = el('div', 'sede-barra ' + classe), nome = el('span', 'nome', rotulo), trilho = el('span', 'trilho'), cheio = el('i');
    trilho.append(cheio); linha.append(nome, trilho); hud.append(linha);
    return cheio;
  };
  const sede = barra('Sede', 'agua'), saude = barra('Saúde', 'vida');
  const estado = el('p', 'sede-estado');
  hud.append(estado);
  const aviso = el('div', 'sede-aviso');
  aviso.hidden = true;
  const titulo = el('p', 'titulo'), sub = el('p', 'sub');
  const recomecar = el('button', null, 'Recomeçar a região');
  recomecar.type = 'button'; recomecar.onclick = () => location.reload();
  aviso.append(titulo, sub, recomecar);
  document.body.append(hud, aviso);
  let visto = -1;
  return function quadro() {
    const p = sim.ponta;
    if (!p) return;
    // A barra de sede enche com o que a ponta bebeu (cheia = a sede passou).
    sede.style.width = `${(p.fracaoSede * 100).toFixed(1)}%`;
    saude.style.width = `${(p.fracaoSaude * 100).toFixed(1)}%`;
    hud.classList.toggle('podre', p.podre);
    estado.textContent = p.estado === PERDIDA ? 'perdida' : p.podre ? 'apodrecendo!' : NOME_ESTADO_PONTA[p.estado];
    if (p.fim >= 0 && p.fim !== visto) {
      visto = p.fim;
      aviso.hidden = false;
      aviso.classList.toggle('salva', p.estado === SALVA);
      if (p.estado === SALVA) {
        titulo.textContent = 'Ponta salva!';
        sub.textContent = 'A sede passou. A raiz solta exsudato.';
        // O aviso de vitória some sozinho; o recomeçar fica no painel.
        setTimeout(() => { aviso.hidden = true; }, 6000);
      } else {
        titulo.textContent = 'Fim de jogo';
        sub.textContent = p.causa === 'ácido' ? 'O ácido forte queimou a ponta.' : 'A ponta apodreceu: o Fusarium entrou pela ferida.';
      }
    }
  };
}

// Painel de depuração da região: as peças com o "ir" e o que cada uma está fazendo.
export function painelSede(sim, view, custo = null) {
  const S = SEDE, w = sim.world;
  const aside = el('aside', 'mapa-fase sede-painel');
  aside.append(el('p', null, 'Região de prova: a sede (fase da água, etapa 1)'));
  const caixa = el('details', 'g4');
  caixa.open = true;
  caixa.append(el('summary', null, 'Peças da região'));
  const linhas = el('div');
  caixa.append(linhas);
  aside.append(caixa);
  const nota = el('p', 'nota-ir');
  aside.append(nota);
  document.body.append(aside);

  const ir = (x, y) => {
    view.follow = false; view.center = null;
    view.x = Math.round(x - view.width / 2); view.y = Math.round(y - view.height / 2); view.position();
  };
  const levar = (x, y) => {
    ir(x, y);
    if (sim.colembolo) sim.actions.enqueue({ tique: w.tick + 1, ferramenta: 'COL', x: Math.round(x), y: Math.round(y), raio: 0, tipo: 'IR' });
  };
  const itens = {};
  const item = (chave, rotulo, alvo, so = false) => {
    const p = el('p'), b = el('button', null, 'ir'), s = el('span');
    b.type = 'button'; b.title = so ? 'Leva a câmera' : 'Leva a câmera e o colêmbolo';
    b.onclick = () => (so ? ir : levar)(alvo[0], alvo[1]);
    p.append(b, ` ${rotulo}: `, s); linhas.append(p);
    itens[chave] = s;
  };
  const b = S.bacia, L = S.lago, B = S.barragem, N = S.ninho, T = S.toca, C = S.camara;
  item('entrada', 'entrada', [S.entrada[0], S.entrada[1]]);
  item('lago', 'lago e goteira', [(L.x0 + L.x1) >> 1, L.agua - 10], true);
  item('barragem', 'pé da barragem', [C.x1 - 10, C.y1 - 4]);
  item('calha', 'calha (poço)', [(S.poco.x0 + S.poco.x1) >> 1, 330], true);
  item('ninho', 'ninho', [(N.x0 + N.x1) >> 1, N.y1 - 6]);
  item('toca', 'toca dos ácaros', [(T.x0 + T.x1) >> 1, T.y1 - 4], true);
  item('ponta', 'ponta (bacia)', [SEDE.lateral[4][0] - 20, SEDE.lateral[4][1] - 12]);
  item('fusario', 'Fusarium', [S.fusario.x, S.fusario.y], true);
  item('proto', 'protozoários', [b.x0 + 40, b.y1 - 4], true);

  // Botões: a goteira (a fonte de sempre e a da marca) e o recomeçar.
  const linha = el('p');
  const bGot = el('button', null, 'Desligar a goteira');
  bGot.type = 'button';
  bGot.onclick = () => {
    const on = !sim.fontes.fontes[0].ligada;
    sim.fontes.fontes.forEach((f, k) => sim.fontes.ligar(k, on));
    bGot.textContent = on ? 'Desligar a goteira' : 'Ligar a goteira';
  };
  const bRe = el('button', null, 'Recomeçar');
  bRe.type = 'button'; bRe.onclick = () => location.reload();
  linha.append(bGot, ' ', bRe);
  caixa.append(linha);
  const contas = el('p', 'nota');
  caixa.append(contas);

  const conta = (x0, x1, y0, y1, f) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) n += f(w.mat[w.index(x, y)], w.index(x, y)) | 0; return n; };
  const agrupa = nomes => { const m = new Map(); for (const n of nomes) m.set(n, (m.get(n) ?? 0) + 1); return [...m].map(([k, v]) => `${v} ${k}`).join(', ') || 'nenhum'; };
  let quadro = 0;
  return function desenhar() {
    if (aside.hidden || (quadro++ & 7)) return;
    const p = sim.ponta, f = sim.fontes;
    itens.entrada.textContent = sim.colembolo ? `colêmbolo em (${sim.colembolo.cx}, ${sim.colembolo.cy})` : '';
    itens.lago.textContent = `${conta(L.x0, L.x1, L.y0, L.y1, m => m === M.AGUA)} células de água · gotas ${f.fontes[0].n} + ${f.fontes[1].n} (marca)`;
    itens.barragem.textContent = `${conta(B.x0, B.x1, B.y0, B.y1, m => m === M.AGREGADO)} de ${(B.x1 - B.x0 + 1) * (B.y1 - B.y0 + 1)} células de pé`;
    itens.calha.textContent = `${conta(S.calha.x0, S.poco.x1, S.calha.y0, S.poco.y1, m => m === M.AGUA)} de água na calha e no poço`;
    const nm = sim.nematoides?.lista ?? [];
    itens.ninho.textContent = `J2: ${agrupa(nm.map(n => NOME_ESTADO_NEMATOIDE[n.estado]))} · feridas ${sim.raizes?.feridas.size ?? 0}`;
    const ac = sim.acaros;
    itens.toca.textContent = ac ? `${agrupa(ac.lista.map(a => NOME_ESTADO_ACARO[a.estado]))} · J2 comidos ${ac.contas.nematoides}` : '';
    itens.ponta.textContent = p ? `${NOME_ESTADO_PONTA[p.estado]}${p.podre ? ' (apodrecendo)' : ''} · sede ${p.sede} de ${KP.CHEIA} · saúde ${p.saude} · ${conta(b.x0, b.x1, b.y0, b.y1, m => m === M.AGUA)} de água na bacia` : '';
    const fus = sim.recife?.colonias.find(c => c.especie === ESPECIE.FUSARIUM);
    itens.fusario.textContent = fus ? `${fus.n} células${p?.podre ? ` · podridão ${p.ramo.podre.n} de ${Math.ceil(p.ramo.celulas.length * 0.45)}` : ''}` : '';
    itens.proto.textContent = agrupa((sim.protozoarios?.lista ?? []).map(o => NOME_ESTADO_PROTOZOARIO[o.estado]));
    contas.textContent = `Livro-caixa: entrou ${f.contas.adicionada} · saiu pelos ladrões ${f.contas.drenada} · a ponta bebeu ${p?.bebida ?? 0}`
      + (custo ? ` · tique ${custo.ms.toFixed(1)} ms` : '');
  };
}
