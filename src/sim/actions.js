const UM_SO = new Set(['AMEBA', 'CILIADO', 'TESTACEA', 'RABDITIDEO', 'CLIMA', 'HORA', 'UMIDADE', 'ENDOGICA', 'MINHOCA_TESTE', 'LENCOL', 'SECA', 'P1']);
export class Actions {
  constructor() { this.byTick = new Map(); }
  enqueue(action) {
    const batch = this.byTick.get(action.tique);
    if (batch) batch.push({ ...action });
    else this.byTick.set(action.tique, [{ ...action }]);
  }
  apply(world, visit) {
    const batch = this.byTick.get(world.tick);
    if (!batch) return;
    for (const action of batch) {
      const { ferramenta, x, y, raio } = action;
      // Chuva, lançador, foco e região chegam uma vez por ação (o lançador leva velocidade e carga na
      // ação; o foco leva a região ativa para (x, y) na fase gerada; a região muda o tamanho dela
      // para x × y). As entradas do colêmbolo (COL, J1) também, e os pincéis do E1 que põem um bicho.
      if (ferramenta === 'CHUVA' || ferramenta === 'LANCAR' || ferramenta === 'FOCO' || ferramenta === 'REGIAO' || ferramenta === 'COL' || UM_SO.has(ferramenta)) { visit(world, ferramenta, x, y, raio, action); continue; }
      for (let cy = Math.max(world.ay, y-raio); cy <= Math.min(world.ay+world.ah-1, y+raio); cy++)
        for (let cx = Math.max(world.ax, x-raio); cx <= Math.min(world.ax+world.aw-1, x+raio); cx++)
          if ((cx-x)**2 + (cy-y)**2 <= raio**2) visit(world, ferramenta, cx, cy);
    }
    this.byTick.delete(world.tick);
  }
}
