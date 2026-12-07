// Depuração do J2 (Parte A) no painel da fase: onde estão os bolsões anóxicos e as colônias do
// arsenal (o botão "ir" leva a câmera a um de cada vez; tocar de novo vai para o próximo) e o que já
// aconteceu na partida (gás dos bolsões, fogo-fátuo, P preso no óxido, Fe capturado). Só mede.

const ARSENAL = [['rizobio', 'rizóbio (sulco)'], ['solubilizadora', 'solubilizadora'], ['pseudomonas', 'Pseudomonas'],
  ['bacillus', 'Bacillus'], ['desnitrificante', 'desnitrificante']];

export function painelJ2(fase, sim, aside, ir) {
  const caixa = document.createElement('details');
  caixa.open = true; caixa.className = 'g4';
  caixa.innerHTML = `<summary>J2: insumos, gases e arsenal (${fase.manejo === 'convencional' ? 'convencional' : 'plantio direto'})</summary>`;
  const linhas = document.createElement('div');
  caixa.append(linhas);
  aside.append(caixa);
  const itens = {};
  const item = (chave, rotulo, alvos) => {
    const p = document.createElement('p'), b = document.createElement('button'), s = document.createElement('span');
    const it = { s, b, alvos, k: 0 };
    b.type = 'button'; b.textContent = 'ir'; b.disabled = !alvos?.length;
    b.onclick = () => { const a = it.alvos[it.k++ % it.alvos.length]; ir(a[0], a[1]); };
    p.append(b, ` ${rotulo}: `, s); linhas.append(p);
    itens[chave] = it;
  };
  const bolsoes = fase.anoxicos ?? [];
  item('bolsao', 'bolsões anóxicos', bolsoes.map(b => [b.x, b.y]));
  const ars = fase.recife?.colonias.filter(c => c.estrato === 'arsenal') ?? [];
  for (const [tipo, rotulo] of ARSENAL) {
    const de = ars.filter(c => c.tipo === tipo);
    item(tipo, rotulo, de.map(c => [c.x, c.y]));
    itens[tipo].s.textContent = `${de.length} colônias`;
  }
  item('fogo', 'fogo e gases', null);
  item('p', 'P e Fe', null);
  let quadro = 0;
  function estado(w) {
    const an = sim.anoxia?.counts ?? { metano: 0, co2: 0, fosfina: 0 }, R = sim.reactions, g = w.gasLedger;
    itens.bolsao.s.textContent = `${bolsoes.length} (${bolsoes.filter(b => b.fosfina).length} com fosfina); gás novo na partida: `
      + `${an.metano} metano, ${an.co2} CO₂, ${an.fosfina} fosfina`;
    itens.fogo.s.textContent = `${R?.counts.fatuo ?? 0} fogos-fátuos; ${g.queimado} células de gás queimadas`
      + `${g.queimadoAr ? `, ${g.queimadoAr} de gás do ar` : ''}${g.n2o ? `; ${g.n2o} de N₂O gasto pelo fogo` : ''}`;
    itens.p.s.textContent = `${R?.counts.fixacao ?? 0} fixações de P no óxido, ${R?.counts.ferro ?? 0} dissoluções de óxido; `
      + `${w.solutos?.feCapturado ?? 0} de Fe capturado pela pioverdina`;
  }
  return function atualizar(w) { if (caixa.open && ++quadro % 15 === 0) estado(w); };
}
