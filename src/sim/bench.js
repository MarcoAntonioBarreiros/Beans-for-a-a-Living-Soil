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

// Cena comparativa da E1c (?cena=eps): dois blocos iguais de areia úmida com matéria orgânica,
// um de cada lado da raiz. Só o da esquerda é inoculado; os dois recebem a mesma escavação e a
// mesma água. Devolve os dois retângulos, para quem quiser medir.
export function sceneBlocks(w) {
  const mid=w.width>>1, top=P.SURFACE+P.SCENE_TOP;
  const block=x0=>({x0,x1:x0+P.SCENE_W-1,y0:top,y1:top+P.SCENE_H-1});
  return {inoculado:block(mid-P.SCENE_GAP-P.SCENE_W+1),controle:block(mid+P.SCENE_GAP)};
}
export function setupScene(sim,cena) {
  if(cena!=='eps') return;
  const w=sim.world, blocks=sceneBlocks(w), radius=P.BRUSH_RADIUS;
  const put=(x,y,tool,water)=>{
    paint(w,tool,x,y);
    w.wat[w.index(x,y)]=water;w.ledger.adicionada+=water;
  };
  for(const b of [blocks.inoculado,blocks.controle]) {
    for(let y=b.y0;y<=b.y1;y++) for(let x=b.x0;x<=b.x1;x++) {
      const organic=(x-b.x0)%4===1 && (y-b.y0)%3===1;
      put(x,y,organic?'ORGANICA':'AREIA',organic?P.SCENE_ORGANIC:P.SCENE_SAND);
    }
    const dig=b.y0+P.SCENE_DIG_DEPTH;
    for(let x=b.x0+2*radius;x<=b.x1-2*radius;x+=2)
      sim.actions.enqueue({tique:P.SCENE_DIG_TICK,ferramenta:'CAVAR',x,y:dig,raio:radius});
    for(const x of [b.x0+(P.SCENE_W>>2),(b.x0+b.x1)>>1,b.x1-(P.SCENE_W>>2)])
      sim.actions.enqueue({tique:P.SCENE_WATER_TICK,ferramenta:'AGUA',x,y:P.SURFACE-2*radius,raio:radius});
  }
  const b=blocks.inoculado;
  for(let y=b.y0;y<=b.y1+2*radius;y+=2*radius) for(let x=b.x0;x<=b.x1+2*radius;x+=2*radius)
    sim.actions.enqueue({tique:1,ferramenta:'INOCULAR',x:Math.min(x,b.x1),y:Math.min(y,b.y1),raio:2*radius});
}
