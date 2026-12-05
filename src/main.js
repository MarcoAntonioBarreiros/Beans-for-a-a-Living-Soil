import { World } from './sim/world.js';
import { P } from './sim/params.js';
import { controls } from './input/pointer.js';
import { Simulation,Clock } from './sim/step.js';
import { View } from './render/view.js';
import { Renderer } from './render/gl.js';

function start() {
  const query=new URLSearchParams(location.search);
  const canvas=document.querySelector('#solo');
  const w=new World(Number(query.get('seed')??1));
  const renderer=new Renderer(canvas,w), view=new View(canvas,w,renderer.limit);
  const sim=new Simulation(w), clock=new Clock(()=>sim.step());
  controls(view,sim,clock,P);
  let previous;
  function frame(now) {
    const us=Math.round(now*1000);
    if(previous!==undefined && canvas.width>=canvas.height) clock.advance(us-previous);
    previous=us;
    view.snapshot(); renderer.draw(view);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
try { start(); }
catch(error) { document.querySelector('#diagnostico').textContent=error.message; }
