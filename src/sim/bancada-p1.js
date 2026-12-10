import { M, P, CAP, CLIMA, RAIZ_P1 as R, CARGAS as CG } from './params.js';
import { gerarFase, epsDaFase } from './fase.js';
import { cena, caixa, colar, deFase, conta } from './bancada-j2.js';
import { EIXO, BASAL, ADVENTICIA, LATERAL, FINA, NOME_TIPO, planoDoColo } from './raiz-forma.js';
import { ESPECIE as E, recolorir } from './recife.js';
import { NOME_ESTADO_RAIZ } from './raizviva.js';
import { MORTO } from './cargas.js';

// Bancada da P1 (?cena=p1&exp=<id>): a raiz na fase (docs/raiz-p1.md, seção 6). Um experimento por
// tela, no formato das bancadas do J2, E1 e C1: um recorte da fase da semente 3 em volta do colo (do
// céu até 840 linhas de fundo, mais largo à direita, onde a semente pende do gancho), com a planta que cresce (Raizes com { plano }); os botões enfileiram
// ações P1 (acaoP1, aplicada dentro da simulação: reproduzível) e a medição só lê.
// A minhoca quebrando as finas fica na fase (item 6 da seção 6).

// ceu: linhas de céu a mais no alto (o painel da bancada cobre o alto da tela; a superfície fica abaixo
// dele); cx: a coluna do colo no recorte (a semente pende à direita dele).
const REC = { semente: 3, w: 640, h: 840, ceu: 64, cx: 240 };
const DIA = CLIMA.DIA;
const s = t => Math.round(t / 30);
// O estágio da safra no dia d (RAIZ_P1.DIA_SAFRA).
export function estagio(d) {
  let e = 'V0';
  for (const [k, v] of Object.entries(R.DIA_SAFRA)) if (d >= v) e = k;
  return e;
}
const p1 = (t, tipo, x = 0, y = 0) => ({ tique: t, ferramenta: 'P1', x, y, raio: 0, tipo });

// O recorte da fase em volta do colo (com `ceu` linhas de céu por cima): a cena, a superfície e o fundo
// por coluna e o plano do colo (o da fase refeito no lugar da cena: os trechos têm o mesmo comprimento).
function recorte(op = {}) {
  const F = REC, f = gerarFase(F.semente), p = f.raizesVivas.plano, sup = f.faixas.superficie, dy = F.ceu;
  const x0 = Math.max(0, Math.min(f.width - F.w, p.cx - F.cx));
  const c = cena(F.w, F.h); caixa(c, 0, F.w - 1, 0, F.h - 1, M.PEDRA);
  caixa(c, 2, F.w - 3, 0, dy - 1, M.AR);
  colar(c, f, epsDaFase(f), x0 + 2, 0, 2, F.w - 4, F.h - 2 - dy, dy);
  const supCena = new Int16Array(F.w), fundo = new Int16Array(F.w).fill(F.h - 2);
  for (let x = 0; x < F.w; x++) supCena[x] = sup[Math.min(f.width - 1, x0 + x)] + dy;
  if (op.no3) for (let y = 0; y < F.h - 2; y++) for (let x = 2; x < F.w - 2; x++) {
    const i = y * F.w + x;
    if (CAP[c.mat[i]] && y > supCena[x] && y < supCena[x] + op.no3[1]) c.no3[i] = op.no3[0];
  }
  return { scene: deFase(c, f), plano: planoDoColo(p.cx - x0, p.ySolo + dy, R), sup: supCena, fundo };
}
// A planta da bancada: o plano da fase, aberta no dia `dia`, com o relógio `acel` vezes mais rápido.
function planta(rc, dia, acel = 1) {
  return { raizes: { plano: rc.plano }, raizOp: { dia, acel, sup: rc.sup, fundo: rc.fundo } };
}

// ---- Medição (só lê; o painel da fase usa as mesmas: ui/p1.js) ----
export const contarRamos = rz => {
  const n = [0, 0, 0, 0, 0];
  for (const r of rz.ramos) if (r.estado === 0 && !(r.colo && r.L <= r.colo.sTrans)) n[r.tipo]++;
  const plural = ['principais', 'basais', 'adventícias', 'laterais', 'finas'];
  return [BASAL, ADVENTICIA, LATERAL, FINA].map(t => `${n[t]} ${n[t] === 1 ? NOME_TIPO[t] : plural[t]}`).join(', ');
};
export const relogioPlanta = rz => { const d = rz.dia(); return `dia ${d < 10 ? d.toFixed(1) : Math.round(d)} (${estagio(d)})`; };
export function resumoPlanta(rz) {
  const e = rz.ramos[0], c = e.colo;
  const sup = c.ySolo - c.topo, g = rz.pl?.g, S = c.semente;
  // Com a semente (P1): onde está o arco do gancho e a semente.
  const sem = !rz.pl ? '' : rz.pl.fora ? 'a semente saiu pelo alto (os cotilédones e o tegumento são da P2); '
    : !g ? '' : g.ys - g.hh > c.ySolo ? `a semente a ${Math.round((g.ys - c.ySolo) / 33)} mm de profundidade (centro); `
    : g.ys + g.hh > c.ySolo ? 'a semente saindo do solo; ' : 'a semente acima do solo; ';
  const arco = S && g?.arco ? g.yA - S.GANCHO - g.m : 0;
  const hipo = S ? (e.sIni < c.sTrans ? (arco <= c.ySolo ? 'o gancho rompeu a superfície' : `o gancho subindo (a ${arco - c.ySolo} linhas da superfície)`)
    : e.L > c.sTrans ? 'o hipocótilo ainda não começou a subir' : 'a semente inchando (ainda sem radícula)')
    : e.sIni <= sup ? 'o hipocótilo rompeu a superfície' : e.sIni < c.sTrans ? `o hipocótilo subindo (a ${e.sIni - sup} linhas da superfície)`
    : e.L > c.sTrans ? 'o hipocótilo ainda não começou a subir' : 'a semente inchando (ainda sem radícula)';
  const rad = e.L <= c.sTrans ? 'a radícula ainda não saiu' : e.L < c.sPrinc ? `a radícula desceu ${e.L - c.sTrans} células pela transição` : `a principal tem ${e.L - c.sPrinc} células abaixo da transição`;
  return `${sem}${hipo}; ${rad}; grossura do colo ${Math.round(100 * (e.K[c.sTrans - 1] || 0))}% da cheia`;
}
// Umidade média (% da capacidade) em volta dos ramos vivos e quantos estão secos.
function secura(rz, w) {
  let u = 0, n = 0, secos = 0, vivos = 0, fresta = 0;
  for (const r of rz.ramos) {
    if (r.estado !== 0 || !r.novo || r.L < 8) continue;
    vivos++; if (r.seco) secos++;
    fresta += r.fresta?.length ?? 0;
    const v = rz.umidade(w, r); if (v >= 0) { u += v; n++; }
  }
  return `umidade em volta das raízes ${n ? Math.round(u * 100 / n / 256) : 0}% (encolhe abaixo de ${Math.round(R.ENCOLHE * 100 / 256)}%, volta acima de ${Math.round(R.INCHA * 100 / 256)}%); `
    + `${secos} de ${vivos} ramos secos (fresta de ${fresta} células)`;
}

// 1. Crescendo: a planta desde a semeadura, com o relógio 4 vezes mais rápido (um dia em 15 s). A
// semente enterrada a 1 cm; a radícula sai junto do hilo e desce; o hipocótilo sobe em gancho, leva a
// semente pelo solo e o arco rompe a superfície no V1; as basais saem do verticilo, as adventícias do
// colo enterrado e as laterais e finas pela ponta; o colo engrossa. A câmera abre com a superfície no
// alto e a semente embaixo.
const ACEL = 4;
function crescendo() {
  const rc = recorte();
  return {
    scene: rc.scene, ...planta(rc, 0, ACEL), acoes: [], camera: [rc.plano.cx + 110, rc.plano.ySolo - 40],
    medir(sim, w) { const rz = sim.raizes; return `${relogioPlanta(rz)} — ${resumoPlanta(rz)} — ${contarRamos(rz)}`; },
  };
}

// 2. Úmido × seco: a planta no dia 8; "Secar o solo" tira a água do recorte (fica 8% da capacidade) e
// "Molhar" devolve (85%). No seco cada ramo encolhe (a borda vira ar: a fresta em volta) e os pelos
// murcham; molhado, volta.
function umidoSeco() {
  const rc = recorte();
  return {
    scene: rc.scene, ...planta(rc, 8),
    acoes: [
      { rotulo: 'Secar o solo', gerar: t => [p1(t, 'AGUA', 20)] },
      { rotulo: 'Molhar', gerar: t => [p1(t, 'AGUA', 218)] },
    ],
    medir(sim, w) { return `${relogioPlanta(sim.raizes)} — ${secura(sim.raizes, w)}`; },
  };
}

// 3. Nódulos: a planta no dia 2 (as basais ainda crescem perto do colo; mais tarde as pontas já passaram
// das paredes do recorte). "Rizóbio na zona jovem" põe uma pitada de rizóbio (como o colêmbolo
// depositaria) encostada na zona dos pelos do ramo mais perto do colo que ainda cresce; o rizóbio
// infecta e o nódulo séssil brota ali, com a bainha, e amadurece (primórdio, jovem, maduro). A câmera
// abre na base da transição (camera: o alto da tela).
function nodulos() {
  const rc = recorte(), alvo = [rc.plano.cx, rc.plano.topo + rc.plano.sPrinc + 60];
  return {
    scene: rc.scene, ...planta(rc, 2), camera: [rc.plano.cx, alvo[1] - 190],
    acoes: [{ rotulo: 'Rizóbio na zona jovem', gerar: t => [p1(t, 'RIZOBIO', alvo[0], alvo[1])] }],
    medir(sim, w) {
      const nd = w.cargas?.nodulos ?? [], est = ['primórdio', 'jovem', 'maduro'];
      const por = nd.map(n => n.estado === MORTO ? 'morto' : n.estagio < 0 ? 'infectando' : est[n.estagio]);
      return `${relogioPlanta(sim.raizes)} — ${nd.length} nódulo${nd.length === 1 ? '' : 's'}${nd.length ? `: ${por.join(', ')}` : ''}; rizóbio depositado ${w.cargas?.contas.depositadas ?? 0} células`;
    },
  };
}

// 4. Feridas e Fusarium: a planta no dia 2 (como nos nódulos). "Ferir a raiz" abre uma ferida na borda do
// ramo mais perto do colo (como o J2 fixado); "Fusarium na ferida" encosta o Fusarium nela. A podridão corre
// pela tira; com 45% do ramo podre ele morre (e os que brotaram dele), escurece e vira canal.
function feridas() {
  const rc = recorte(), alvo = [rc.plano.cx, rc.plano.topo + rc.plano.sPrinc + 60];
  return {
    scene: rc.scene, ...planta(rc, 2), camera: [rc.plano.cx, alvo[1] - 190],
    acoes: [
      { rotulo: 'Ferir a raiz', gerar: t => [p1(t, 'FERIR', alvo[0], alvo[1])] },
      { rotulo: 'Fusarium na ferida', gerar: t => [p1(t, 'FUSARIUM')] },
    ],
    medir(sim, w) {
      const rz = sim.raizes, alvos = [...rz.feridas].map(i => rz.ramos[rz.dono[i] - 1]).filter(Boolean);
      const desc = alvos.map(r => {
        const p = r.podre ? Math.round(100 * r.podre.n / Math.max(1, r.celulas.length)) : 0;
        return `${NOME_TIPO[r.tipo]} ${r.id}: ${r.estado ? NOME_ESTADO_RAIZ[r.estado] : r.podre ? `apodrecendo (${p}%; morre com ${CG.PODRE_FRACAO}%)` : 'viva, ferida'}`;
      });
      return `${relogioPlanta(rz)} — ${rz.feridas.size} ferida${rz.feridas.size === 1 ? '' : 's'}${desc.length ? ': ' + desc.join('; ') : ''}; canais abertos ${rz.canais}`;
    },
  };
}

// 5. Bebe e absorve: a planta no dia 10, de manhã (o sol anda), com nitrato no solo das 640 linhas de
// cima (até a principal, abaixo da transição). De dia a raiz bebe pela zona dos pelos (o solo clareia em volta das pontas) e absorve o nitrato
// em volta; à noite quase para.
function bebe() {
  const rc = recorte({ no3: [24, 640] });
  const total = w => conta(w, 0, REC.w - 1, 0, REC.h - 1, i => w.bio.no3[i]);
  let n0 = -1;
  return {
    scene: rc.scene, ...planta(rc, 10),
    clima: { sup: rc.sup, hora: Math.round(8 * DIA / 24) },
    acoes: [
      { rotulo: 'Noite', gerar: t => [{ tique: t, ferramenta: 'HORA', x: Math.round(21 * DIA / 24), y: 0, raio: 0 }] },
      { rotulo: 'Dia', gerar: t => [{ tique: t, ferramenta: 'HORA', x: Math.round(9 * DIA / 24), y: 0, raio: 0 }] },
    ],
    medir(sim, w) {
      const cl = sim.clima, sol = cl.sol(w), no3 = total(w);
      if (n0 < 0) n0 = no3 + (w.nitro?.absorvido ?? 0);
      return `${relogioPlanta(sim.raizes)}, ${sol ? `dia (sol ${Math.round(sol * 100 / 256)}%)` : 'noite'} — a raiz bebeu ${Math.round(cl.contas.bebida / P.W_AGUA)} gotas; `
        + `nitrato no solo ${no3} (começou com ${n0}), a raiz absorveu ${w.nitro?.absorvido ?? 0}`;
    },
  };
}

export const EXPERIMENTOS = [
  { id: 'crescendo', nome: 'Crescendo (da semeadura)', montar: crescendo,
    observar: `A semente carioca enterrada a 1 cm, no dia 0 (a semeadura), com o tempo da planta ${ACEL} vezes mais rápido (um dia em ${s(DIA / ACEL)} s). No dia ${R.PRINCIPAL.t0} o eixo do embrião aparece em gancho junto do hilo e a radícula sai dele e desce reta pela transição; depois vira a principal e escolhe o caminho, com a ponta oscilando. A partir do dia ${R.HIPOCOTILO.t0} o hipocótilo cresce e sobe em gancho, levando a semente pendurada pelo solo (o solo passa para trás dela); o arco rompe a superfície no V1 (dia ${R.HIPOCOTILO.emerge}) e a semente sai pelo alto no dia ${R.HIPOCOTILO.fora}. As basais saem em leque da base da transição (dia ${R.BASAL.t0}), as laterais e as finas pela ponta de cada ramo, e as adventícias do colo enterrado (a partir do dia ${R.ADVENTICIA.t0[0]}). O colo e a principal engrossam com a idade. Arraste com o botão direito (ou "Câmera") para descer atrás da ponta.` },
  { id: 'umido-seco', nome: 'Úmido × seco', montar: umidoSeco,
    observar: 'A planta no dia 8. Toque em "Secar o solo": em uns 3 s cada ramo sente a secura e encolhe (a borda vira ar: uma fresta escura em volta da raiz) e os pelos murcham. "Molhar": a raiz incha de volta e a fresta fecha. A medição mostra a umidade em volta das raízes e quantos ramos estão secos.' },
  { id: 'nodulos', nome: 'Nódulos', montar: nodulos,
    observar: 'A planta no dia 2, a tela na base da transição, de onde saem as basais. Toque em "Rizóbio na zona jovem": uma pitada de rizóbio (rosado) encosta na zona dos pelos da raiz mais perto do colo que ainda cresce. Ele infecta e o nódulo séssil brota ali, na pele da raiz, com a bainha dobrada ao longo dela e sem linha escura; cresce de primórdio a jovem e a maduro (uns 60 s). Toque de novo para outro nódulo, em outra raiz.' },
  { id: 'feridas', nome: 'Feridas e Fusarium', montar: feridas,
    observar: 'A planta no dia 2, a tela na base da transição. "Ferir a raiz": uma ferida (mancha marrom-avermelhada) na borda da raiz mais perto do colo (uma basal). "Fusarium na ferida": o tapete roxo encosta nela, entra e a podridão corre pela tira (arroxeada). Com 45% do ramo podre (uns 40 s) ele morre (e as finas que brotaram dele) e escurece; 50 s depois vira canal (o miolo abre e o vão fica no solo).' },
  { id: 'bebe', nome: 'Bebe e absorve', montar: bebe,
    observar: 'A planta no dia 10, de manhã, com nitrato no solo de cima. De dia a raiz bebe pela zona dos pelos: o solo clareia em volta das pontas e "a raiz bebeu" sobe; o nitrato em volta delas some ("a raiz absorveu" sobe). "Noite": quase para. "Dia": volta.' },
];
export const experimento = id => EXPERIMENTOS.find(e => e.id === id) ?? EXPERIMENTOS[0];

// ---- As ações da bancada (ferramenta P1; aplicadas na simulação) ----
// Os ramos vivos dos tipos `tipos` que ainda crescem, com ao menos `min` células (sem os de `fora`), do que
// tem a zona jovem mais perto de (x, y) para o mais longe.
function maisPerto(rz, x, y, min, tipos, fora = null) {
  const lista = [];
  for (const r of rz.ramos) {
    if (r.tipo === EIXO || !tipos.includes(r.tipo) || !rz.viva(r.id) || r.L < min || fora?.has(r.id)) continue;
    const n = r.px.length, k = Math.max(0, n - 1 - (CG.ZONA >> 1));
    // Só os que ainda crescem e com a zona jovem longe das paredes do recorte (à vista).
    if (r.parou || r.saiu || r.px[k] < 30 || r.px[k] > REC.w - 30 || r.py[k] > REC.h - 30) continue;
    lista.push([(r.px[k] - x) ** 2 + (r.py[k] - y) ** 2, r]);
  }
  return lista.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).map(e => e[1]);
}
const livre = m => m !== M.RAIZ && m !== M.PEDRA && m !== M.QUARTZO && m !== M.CALCARIO && m !== M.VIDA;
// A célula da borda do ramo r no nó k (do eixo para fora, pelo lado `lado`) e a primeira de fora, se
// ela estiver livre (não é raiz, mineral duro nem colônia).
function borda(w, rz, r, k, lado) {
  const a = Math.atan2(r.py[k + 1] - r.py[k - 1], r.px[k + 1] - r.px[k - 1]), nx = -Math.sin(a) * lado, ny = Math.cos(a) * lado;
  let dentro = -1;
  for (let d = 0; d < 40; d += 0.5) {
    const x = Math.floor(r.px[k] + nx * d), y = Math.floor(r.py[k] + ny * d);
    if (!w.inside(x, y)) return null;
    const i = w.index(x, y);
    if (w.mat[i] === M.RAIZ && rz.dono[i] === r.id + 1) { dentro = i; continue; }
    return dentro >= 0 && livre(w.mat[i]) ? { dentro, fora: i, x, y, nx, ny } : null;
  }
  return null;
}
// A primeira borda livre dos ramos (na ordem) nos nós de k0 para os lados (passo 3, até `meia` nós).
function bordaLivre(w, rz, ramos, k0, meia) {
  for (const r of ramos) {
    const n = r.px.length, c = k0(r);
    for (let d = 0; d <= meia; d += 3) for (const k of d ? [c - d, c + d] : [c]) {
      if (k < 1 || k > n - 3) continue;
      for (const lado of [1, -1]) { const b = borda(w, rz, r, k, lado); if (b) return { r, ...b }; }
    }
  }
  return null;
}
// Uma célula de colônia (espécie e) em (x, y), no lugar do que houver ali (a água que estava lá sai pelo
// livro: removida).
function semeia(w, x, y, e, sol, carga, cargas) {
  const i = w.index(x, y), m = w.mat[i];
  if (!livre(m)) return false;
  w.ledger.removida += w.wat[i]; w.wat[i] = 0;
  if (carga) { cargas.por(w, carga, x, y); w.anchor[i] = 1; return true; }
  w.mat[i] = M.VIDA; w.sol[i] = sol; w.solk[i] = e; w.anchor[i] = 1; w.vx[i] = w.vy[i] = 0;
  recolorir(w.mat, w.sol, w.solk, w.cr, w.cg, w.cb, w.width, w.height, i);
  w.poreVersion++; w.touch(x, y);
  return true;
}
export function acaoP1(sim, w, a) {
  const rz = sim.raizes;
  if (!rz) return false;
  if (a.tipo === 'AGUA') {
    // A umidade do solo inteiro vai para x/256 da capacidade; a água solta (poça, poro alagado) sai no
    // seco. Pelo livro: o que sai é removida, o que entra é adicionada.
    for (let i = 0; i < w.mat.length; i++) {
      const m = w.mat[i];
      if (m === M.AGUA && !w.anchor[i] && a.x < 128) { w.ledger.removida += w.wat[i]; w.wat[i] = 0; w.mat[i] = M.AR; w.poreVersion++; continue; }
      if (!CAP[m] || m === M.RAIZ || m === M.VIDA) continue;
      const alvo = (CAP[m] * a.x) >> 8, d = alvo - w.wat[i];
      if (d > 0) w.ledger.adicionada += d; else w.ledger.removida -= d;
      w.wat[i] = alvo;
    }
    w.touch(0, w.top); w.touch(w.width - 1, w.top + w.height - 1);
    for (let y = w.top; y < w.top + w.height; y += 16) for (let x = 0; x < w.width; x += 16) w.touch(x, y);
    return true;
  }
  if (a.tipo === 'RIZOBIO') {
    // A lateral (ou basal, ou adventícia) mais perto, sem nódulo ainda; a pitada encosta na zona jovem,
    // do lado de fora, onde houver lugar.
    const com = new Set((w.cargas?.nodulos ?? []).map(n => n.ramo));
    const zona = CG.ZONA >> 1;
    const b = bordaLivre(w, rz, maisPerto(rz, a.x, a.y, CG.ZONA + 20, [LATERAL, BASAL, ADVENTICIA], com), r => r.px.length - 1 - zona, zona - 6);
    if (!b || !sim.cargas) return false;
    const c = sim.cargas.nova(w, E.RIZOBIO, 255, 'descarga');
    for (let d = 0; d < 3; d++) for (let o = -1; o <= 1; o++) {
      const x = Math.floor(b.x + b.nx * d - b.ny * o), y = Math.floor(b.y + b.ny * d + b.nx * o);
      if (w.inside(x, y)) semeia(w, x, y, E.RIZOBIO, 255, c, sim.cargas);
    }
    return true;
  }
  if (a.tipo === 'FERIR') {
    // A ferida na borda da lateral mais perto, no meio dela (do lado que encosta em solo ou poro).
    const b = bordaLivre(w, rz, maisPerto(rz, a.x, a.y, 60, [LATERAL, BASAL, ADVENTICIA]), r => r.px.length >> 1, 60);
    if (!b) return false;
    rz.feridas.add(b.dentro);
    return true;
  }
  if (a.tipo === 'FUSARIUM') {
    // Um tapete de Fusarium encostado em cada ferida (do lado de fora da raiz).
    for (const i of rz.feridas) {
      const r = rz.ramos[rz.dono[i] - 1];
      if (!r || !rz.viva(r.id)) continue;
      const x0 = i % w.width, y0 = w.top + Math.floor(i / w.width);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = x0 + dx, y = y0 + dy;
        if (w.inside(x, y) && w.mat[w.index(x, y)] !== M.RAIZ) semeia(w, x, y, E.FUSARIUM, 200);
      }
    }
    return true;
  }
  return false;
}
