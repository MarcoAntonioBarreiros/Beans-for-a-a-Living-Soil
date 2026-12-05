import { World } from './sim/world.js';
import { P } from './sim/params.js';
import { controls } from './input/pointer.js';
import { Simulation,Clock } from './sim/step.js';
import { View } from './render/view.js';
import { Renderer } from './render/gl.js';
import { setupBenchmark,setupScene,sceneBlocks } from './sim/bench.js';
import { Panel } from './ui/panel.js';
import { showcase } from './render/showcase.js';
import { drawUnits } from './render/bacteria.js';

function start() {
  const query=new URLSearchParams(location.search);
  const canvas=document.querySelector('#solo');
  const w=new World(Number(query.get('seed')??1));
  const renderer=new Renderer(canvas,w), view=new View(canvas,w,renderer.limit);
  const id=query.get('bench'), bench=['B1','B2','B3'].includes(id)?id:null;
  // A prova de arte não tem raiz: nada ali é simulado.
  const sim=new Simulation(w,bench!=='B1' && query.get('cena')!=='arte');
  setupBenchmark(sim,bench);
  setupScene(sim,query.get('cena'));
  if(query.get('cena')==='eps') {
    // A cena fica parada sobre os dois blocos; "Seguir raiz" devolve a câmera ao foco.
    const blocks=sceneBlocks(w), span=blocks.controle.x1-blocks.inoculado.x0+1;
    view.follow=false;view.x=blocks.inoculado.x0-Math.max(0,(view.width-span)>>1);view.y=0;view.position();
  }
  const arte=query.get('cena')==='arte';
  if(arte){view.follow=false;view.x=(w.width>>1)-(view.width>>1);view.y=0;view.position();}
  // ?unidade=LxA muda o ladrilho das unidades bacterianas, para o teste de densidade.
  const tile=/^(\d+)x(\d+)$/.exec(query.get('unidade')??'');
  if(tile){view.unitW=Math.max(2,Number(tile[1]));view.unitH=Math.max(2,Number(tile[2]));}
  // ?bacterias=sprite|micro|pontos escolhe como a colônia aparece.
  const bacteria=['micro','pontos'].includes(query.get('bacterias'))?query.get('bacterias'):'sprite';
  renderer.specks=bacteria==='pontos';
  let panel;
  const clock=new Clock(()=>{
    if(!panel){sim.step();return;}
    const start=performance.now();sim.step();panel.step(performance.now()-start);
  });
  const input=controls(view,sim,clock,P);
  if(bench || query.get('painel')==='1') panel=new Panel(sim,clock,view,renderer,input,bench);
  const bloom=document.querySelector('#bloom');
  bloom.onchange=()=>{renderer.bloom=bloom.checked;};
  let previous;
  function frame(now) {
    const us=Math.round(now*1000);
    if(canvas.width<canvas.height){
      previous=us;
      if(panel) panel.prev=now;
      requestAnimationFrame(frame);return;
    }
    if(previous!==undefined) clock.advance(us-previous);
    previous=us;
    const start=panel?performance.now():0;
    view.snapshot(sim.root);
    const sprites=renderer.sprites;
    sprites.clear();
    if(bacteria!=='pontos')drawUnits(sprites,view,bacteria,w.tick);
    if(arte)showcase(sprites,view,w.tick);
    const prepared=panel?performance.now():0;
    renderer.draw(view);
    if(panel)panel.update(now,prepared-start,performance.now()-prepared);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
try { start(); }
catch(error) { document.querySelector('#diagnostico').textContent=error.message; }
