import { World } from './sim/world.js';
import { P } from './sim/params.js';
import { controls } from './input/pointer.js';
import { Simulation,Clock } from './sim/step.js';
import { View } from './render/view.js';
import { Renderer } from './render/gl.js';
import { setupBenchmark,setupScene,sceneBlocks } from './sim/bench.js';
import { Panel } from './ui/panel.js';
import { showcase } from './render/showcase.js';
import { drawUnits,drawSwarm } from './render/bacteria.js';
import { drawWorm } from './render/worm.js';
import { drawFungus } from './render/fungus.js';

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
    const blocks=sceneBlocks(w);
    view.follow=false;view.center={x:(blocks.inoculado.x0+blocks.controle.x1+1)>>1,y:0};view.position();
  }
  const arte=query.get('cena')==='arte';
  if(arte){view.follow=false;view.center={x:w.width>>1,y:0};view.position();}
  // ?unidade=LxA muda o ladrilho das unidades bacterianas, para o teste de densidade.
  const tile=/^(\d+)x(\d+)$/.exec(query.get('unidade')??'');
  if(tile){view.unitW=Math.max(2,Number(tile[1]));view.unitH=Math.max(2,Number(tile[2]));}
  // ?bacterias=enxame|sprite|pontos escolhe como a colônia aparece; o padrão é o enxame simulado.
  const bacteria=['sprite','pontos'].includes(query.get('bacterias'))?query.get('bacterias'):'enxame';
  renderer.specks=bacteria==='pontos';view.unitMode=bacteria==='sprite';
  // ?cena=minhoca solta uma minhoca perto da raiz e a câmera a acompanha, até ser arrastada
  // ou até "Seguir raiz".
  const wormScene=query.get('cena')==='minhoca';
  if(wormScene) {
    sim.actions.enqueue({tique:1,ferramenta:'MINHOCA',x:(w.width>>1)+44,y:P.SURFACE+34,raio:0});
    view.follow=false;view.center={x:(w.width>>1)+44,y:0};
  }
  // Para inspeção no console e em testes de navegador; o jogo não depende disto.
  globalThis.deepRoots={sim,view,renderer};
  // ?cena=fungo deixa dois esporos no solo de cima, um de cada lado da raiz, com a câmera parada.
  if(query.get('cena')==='fungo') {
    for(const dx of [-46,52]) sim.actions.enqueue({tique:1,ferramenta:'FUNGO',x:(w.width>>1)+dx,y:P.SURFACE+14,raio:0});
    view.follow=false;view.center={x:w.width>>1,y:0};
  }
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
    if(wormScene && view.center && sim.worms.list.length) {
      view.center.x=sim.worms.list[0].x;view.center.y=sim.worms.list[0].y-(view.height>>1);
    }
    view.snapshot(sim.root);
    const sprites=renderer.sprites;
    sprites.clear();
    if(bacteria==='enxame')drawSwarm(sprites,view,sim.swarm);
    else if(bacteria==='sprite')drawUnits(sprites,view,bacteria,w.tick);
    drawFungus(sprites,view,sim.fungus);
    for(const worm of sim.worms.list)drawWorm(sprites,view,worm,w.tick);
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
