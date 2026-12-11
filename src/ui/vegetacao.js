import { NOME_ZONA_RECIFE } from '../sim/recife.js';

// Lote 24 no painel da fase (docs/tarefa.md): botões "ir" que levam a câmera e o colêmbolo até a
// vegetação nova (o jardim mais denso de chão, uma parede com teto, um tapete de Fusarium e uma poça
// com alga) e a conta de plantas por tipo e por zona. Só lê a lista de plantas da fase.
const ROTULO = { liquen: 'líquen (Cladonia)', conidios: 'conídios', esporangios: 'esporângios', chapeu: 'chapéu (Pilobolus)',
  musgo: 'musgo', plantula: 'plântula', alga: 'alga', rasteira_musgo: 'tapete de musgo', rasteira_fusarium: 'Fusarium',
  rasteira_serratia: 'Serratia', rasteira_micelio: 'micélio', rasteira_xanthoria: 'Xanthoria' };

// Onde há mais plantas que passam no filtro num raio (o centro é uma delas).
function maisDensa(plantas, filtro, raio) {
  const l = plantas.filter(filtro);
  let melhor = null;
  for (const p of l) {
    const n = l.filter(q => Math.abs(q.x - p.x) <= raio && Math.abs(q.y - p.y) <= raio).length;
    if (!melhor || n > melhor.n) melhor = { n, x: p.x, y: p.y };
  }
  return melhor;
}

export function painelVegetacao(fase, aside, ir) {
  const plantas = fase.recife.plantas ?? [];
  const caixa = document.createElement('details');
  caixa.open = true; caixa.className = 'g4';
  caixa.innerHTML = '<summary>Lote 24: vegetação</summary>';
  const linha = (rotulo, alvo, texto) => {
    const p = document.createElement('p'), b = document.createElement('button');
    b.type = 'button'; b.textContent = 'ir'; b.disabled = !alvo;
    if (alvo) b.onclick = () => ir(alvo.x, alvo.y);
    p.append(b, ` ${rotulo}: ${texto}`); caixa.append(p);
  };
  const haste = p => !p.rasteira;
  const jardim = maisDensa(plantas, p => haste(p) && p.giro === 0, 30);
  linha('jardim denso', jardim, jardim ? `${jardim.n} plantas com haste em 60 × 60 células` : 'nenhum');
  // Parede com teto: o teto com mais plantas de parede e de teto em volta (45 células).
  let pt = null;
  for (const p of plantas) {
    if (!haste(p) || p.giro !== 2) continue;
    const t = plantas.filter(q => haste(q) && q.giro === 2 && Math.hypot(q.x - p.x, q.y - p.y) < 45).length;
    const pa = plantas.filter(q => haste(q) && (q.giro & 1) && Math.hypot(q.x - p.x, q.y - p.y) < 45).length;
    if (pa && (!pt || t + pa > pt.n)) pt = { n: t + pa, t, pa, x: p.x, y: p.y };
  }
  linha('parede e teto', pt, pt ? `${pt.pa} na parede e ${pt.t} no teto` : 'nenhum');
  const fus = maisDensa(plantas, p => p.tipo === 'rasteira_fusarium', 25);
  linha('tapete de Fusarium', fus, fus ? `${fus.n} peças juntas` : 'nenhum');
  const alga = plantas.find(p => p.tipo === 'alga');
  linha('poça com alga', alga, alga ? 'alga na água' : 'nenhuma: a fase gerada não tem água parada');
  // Contas por tipo e zona.
  const tipos = Object.keys(ROTULO), zonas = NOME_ZONA_RECIFE.map((_, z) => z);
  const tabela = document.createElement('details');
  tabela.innerHTML = '<summary>Plantas por tipo e zona</summary>';
  const pre = document.createElement('pre');
  const n = (t, z) => plantas.filter(p => p.tipo === t && (z === undefined || p.zona === z)).length;
  pre.textContent = ['tipo'.padEnd(20) + zonas.map(z => NOME_ZONA_RECIFE[z].slice(0, 9).padStart(10)).join('') + 'total'.padStart(7),
    ...tipos.map(t => ROTULO[t].padEnd(20) + zonas.map(z => String(n(t, z)).padStart(10)).join('') + String(n(t)).padStart(7))].join('\n');
  tabela.append(pre); caixa.append(tabela);
  aside.append(caixa);
}
