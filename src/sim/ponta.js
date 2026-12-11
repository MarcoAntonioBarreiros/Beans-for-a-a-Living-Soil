import { M, CAP, SOL, CLIMA, CARGAS as CG, PONTA as K } from './params.js';
import { transform } from './water.js';

// Fase da água (docs/fase-agua.md): a ponta da raiz que se salva. Ela não cresce; tem sede (bebe da
// água que chega à zona dela) e saúde (o ácido forte a fere). A podridão é a do Fusarium, pela ferida
// do J2 (raizviva.js): o ramo morto é a ponta perdida.
// Estados: com sede → bebendo → salva (sede cheia por K.SALVA tiques) ou perdida (o ramo morreu, ou a
// saúde zerou). Salva e perdida não mudam mais.
export const COM_SEDE = 0, BEBENDO = 1, SALVA = 2, PERDIDA = 3;
export const NOME_ESTADO_PONTA = ['com sede', 'bebendo', 'salva', 'perdida'];
const solo = m => CAP[m] > 0 && m !== M.RAIZ;

export class Ponta {
  // raizes: o Raizes da simulação; id: o ramo da ponta.
  constructor(w, raizes, id) {
    this.raizes = raizes; this.id = id;
    this.sede = 0; this.saude = K.SAUDE; this.estado = COM_SEDE;
    this.ultimoGole = -1e9; this.cheiaDesde = -1; this.fim = -1; this.causa = '';
    this.bebida = 0; this.pulso = -1;
    this.zona = this.fazerZona(w);
    // A zona com a folga do ácido (CARGAS.ACIDO_R), para procurar o ácido forte.
    this.perto = this.fazerZona(w, CG.ACIDO_R);
  }
  get ramo() { return this.raizes.ramos[this.id]; }
  // A ponta: o fim do eixo do ramo (célula).
  get x() { const e = this.ramo.eixo; return e[e.length - 2]; }
  get y() { const e = this.ramo.eixo; return e[e.length - 1]; }
  // Células da zona da ponta (as últimas CARGAS.ZONA do eixo, até 2 + folga além do raio) que não são
  // raiz. A raiz não cresce: a lista é feita uma vez.
  fazerZona(w, folga = 0) {
    const r = this.ramo, e = r.eixo, n = e.length >> 1, d = r.raio + 2 + folga, visto = new Set(), lista = [], W = w.width;
    for (let k = Math.max(0, n - CG.ZONA); k < n; k++) {
      const cx = e[2 * k], cy = e[2 * k + 1];
      for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 1 || y < w.top || x >= W - 1 || y >= w.top + w.height) continue;
        const j = (y - w.top) * W + x;
        if (visto.has(j) || w.mat[j] === M.RAIZ) continue;
        visto.add(j); lista.push(j);
      }
    }
    return Int32Array.from(lista);
  }
  // A ponta só vive enquanto está na região ativa (fora dela nada anda).
  ativa(w) { return w.inside(this.x, this.y); }
  run(w) {
    if (this.estado === SALVA || this.estado === PERDIDA) return;
    if (!this.ativa(w)) return;
    if (!this.raizes.viva(this.id)) return this.perder(w, 'apodreceu');
    if (w.tick % CLIMA.BEBE_PERIODO === 0) {
      this.beber(w);
      if (this.acidoForte(w)) this.saude = Math.max(0, this.saude - K.ACIDO * CLIMA.BEBE_PERIODO);
      if (!this.saude) return this.perder(w, 'ácido');
    }
    if (this.sede >= K.CHEIA) {
      if (this.cheiaDesde < 0) this.cheiaDesde = w.tick;
      if (w.tick - this.cheiaDesde >= K.SALVA) return this.salvar(w);
    } else this.cheiaDesde = -1;
    this.estado = w.tick - this.ultimoGole <= K.BEBENDO ? BEBENDO : COM_SEDE;
  }
  beber(w) {
    let n = 0;
    for (const j of this.zona) {
      const m = w.mat[j];
      if (!(m === M.AGUA || solo(m)) || !w.wat[j]) continue;
      if (m !== M.AGUA && w.wat[j] * 256 <= CAP[m] * CLIMA.MURCHA) continue;
      w.wat[j]--; n++;
      const x = j % w.width, y = w.top + Math.floor(j / w.width);
      w.touch(x, y);
      if (m === M.AGUA && !w.wat[j]) { w.vx[j] = w.vy[j] = 0; transform(w, x, y, M.AR); }
    }
    if (!n) return;
    w.ledger.bebida += n; this.bebida += n;
    this.sede = Math.min(K.CHEIA, this.sede + n);
    this.ultimoGole = w.tick;
  }
  acidoForte(w) {
    for (const j of this.perto) if (w.mat[j] === M.AGUA && w.solk[j] === SOL.ACIDO && w.sol[j] >= CG.ACIDO_FORTE) return true;
    return false;
  }
  salvar(w) {
    this.estado = SALVA; this.fim = w.tick; this.pulso = w.tick;
    // O pulso de exsudato: a ponta salva solta exsudato na água em volta.
    const B = w.bio;
    for (const j of this.zona) if (w.mat[j] === M.AGUA) B.exs[j] = Math.max(B.exs[j], K.EXSUDATO);
  }
  perder(w, causa) { this.estado = PERDIDA; this.fim = w.tick; this.causa = causa; }
  // Para o painel e a tela: 0 a 1.
  get fracaoSede() { return this.sede / K.CHEIA; }
  get fracaoSaude() { return this.saude / K.SAUDE; }
  get podre() { return !!this.ramo.podre; }
}
