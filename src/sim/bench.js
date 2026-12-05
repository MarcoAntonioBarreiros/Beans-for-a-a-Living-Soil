import { P } from './params.js';
import { paint } from './water.js';

export function setupBenchmark(sim,bench) {
  const w=sim.world;
  if(bench==='B1'){
    for(let i=0;i<P.BENCH_REST_TICKS;i++) sim.step();
  }else if(bench==='B2'){
    const x=w.width>>1, radius=P.BENCH_PULSE_RADIUS;
    sim.actions.enqueue({tique:1,ferramenta:'AGUA',x:x+P.BENCH_PULSE_OFFSET,y:P.SURFACE-radius,raio:radius});
    sim.actions.enqueue({tique:1,ferramenta:'INOCULAR',x,y:P.SURFACE,raio:radius});
  }else if(bench==='B3'){
    w.sleep=false;
    for(let x=w.ax;x<w.ax+w.aw;x++){
      for(let y=P.SURFACE-P.BENCH_FLOOD_HEIGHT;y<P.SURFACE;y++) paint(w,'AGUA',x,y);
    }
    // Um depósito suspenso se desfaz no canal escavado, ainda dentro da faixa inundada.
    const mid=w.fx-P.BENCH_PILE_HALF*2;
    for(let dx=-P.BENCH_PILE_HALF;dx<=P.BENCH_PILE_HALF;dx++) {
      const depth=P.BENCH_PILE_HALF-Math.abs(dx);
      for(let y=P.SURFACE;y<P.SURFACE+P.BENCH_PILE_HALF;y++) paint(w,'CAVAR',mid+dx,y);
      for(let y=0;y<Math.min(P.SURFACE,depth);y++) paint(w,'AREIA',mid+dx,y);
    }
  }
}
