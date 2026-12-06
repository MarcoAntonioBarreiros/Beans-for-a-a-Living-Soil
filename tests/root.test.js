import test from 'node:test';
import assert from 'node:assert/strict';
import { box,put } from './box.js';
import { Root,PAUSED } from '../src/sim/root.js';
import { M,P } from '../src/sim/params.js';
import { World } from '../src/sim/world.js';
import { Simulation } from '../src/sim/step.js';
import { Actions } from '../src/sim/actions.js';
import { paint,balance } from '../src/sim/water.js';

test('T5/T6 — a ponta pausa diante do compactado e passa pela abertura cavada',()=>{
  const w=box();w.mat.fill(M.PEDRA);
  for(let y=2;y<22;y++) put(w,12,y,y===9?M.COMPACTADO:M.ARGILA,30);
  const root=new Root(w,12,2), start=balance(w);
  for(;w.tick<150;w.tick++) root.run(w);
  assert.equal(w.fy,8);assert.equal(root.estado[root.tips[0]],PAUSED);
  const ids=Array.from(root.at.entries());
  // O compactado é duro de cavar (G1b): passa o pincel até abrir.
  const queue=new Actions();
  for(let n=0;n<64 && w.mat[w.index(12,9)]!==M.AR;n++,w.tick++){
    queue.enqueue({tique:w.tick,ferramenta:'CAVAR',x:12,y:9,raio:0});
    queue.apply(w,paint);
  }
  assert.equal(w.mat[w.index(12,9)],M.AR);
  for(const end=w.tick+180;w.tick<end;w.tick++) root.run(w);
  assert.ok(w.fy>9);assert.equal(balance(w),start);
  for(const [key,id] of ids) assert.equal(root.at.get(key),id);
  verifyGraph(w,root);
});
function verifyGraph(w,root) {
  assert.equal(root.at.size,root.x.length);
  assert.equal(w.mat.filter(m=>m===M.RAIZ).length,root.at.size);
  for(let id=0;id<root.x.length;id++) {
    const key=root.y[id]*w.width+root.x[id];
    assert.equal(w.mat[w.index(root.x[id],root.y[id])],M.RAIZ);
    assert.equal(root.at.get(key),id);
    let node=id;
    while(node>0){assert.ok(root.pai[node]>=0 && root.pai[node]<node);node=root.pai[node];}
    assert.equal(root.pai[node],-1);
  }
}
test('T5/T6 — o eixo não fica preso nos ramos, os laterais mantêm o rumo e a ramificação continua',()=>{
  const w=new World(1,{width:64,pageH:32,pages:12,aw:64,ah:192,chunk:8,generator:()=>0});
  for(let y=0;y<w.height;y++) for(let x=0;x<w.width;x++) {
    const i=w.index(x,y);
    w.mat[i]=!x || x===w.width-1 ? M.PEDRA : y<P.SURFACE ? M.AR : M.AREIA;
    w.wat[i]=w.mat[i]===M.AREIA ? 40 : 0;
  }
  const sim=new Simulation(w), r=sim.root;
  let half=0;
  for(let t=1;t<=700;t++){sim.step();if(t===350)half=r.nextSegment;}
  const tip=r.tips.find(id=>!r.ordem[id]);
  assert.equal(r.estado[tip],1);assert.ok(r.y[tip]>P.SURFACE+90);
  assert.ok(half>3 && r.nextSegment>half);
  assert.ok(Math.max(...r.ordem)<=P.BRANCH_MAX_ORDER);
  // Um ramo lateral quase nunca dá um passo contra o próprio lado.
  let steps=0,against=0;
  for(let id=1;id<r.x.length;id++) if(r.lado[id] && r.ordem[r.pai[id]]===r.ordem[id]) {
    const dx=r.x[id]-r.x[r.pai[id]];steps++;if(dx && Math.sign(dx)!==r.lado[id]) against++;
  }
  assert.ok(steps>100 && against*20<steps);
  // A raiz engrossa por hierarquia e afina em direção à ponta, e continua sendo um grafo válido.
  const width=(y,order)=>{let n=0;for(let x=1;x<w.width-1;x++){const id=r.at.get(y*w.width+x);if(id!==undefined && r.ordem[id]===order)n++;}return n;};
  assert.ok(width(P.SURFACE+12,0)>=4 && width(P.SURFACE+12,0)<=2*P.ROOT_GIRTH_AXIS+1);
  assert.equal(width(r.y[tip]-2,0),1);
  assert.ok(r.ramo.some(id=>r.at.get(r.y[id]*w.width+r.x[id]+1)!==undefined && r.at.get(r.y[id]*w.width+r.x[id]-1)!==undefined));
  verifyGraph(w,r);
});
test('T6 — ramificações mantêm nós únicos e segmentos estáveis em solo úmido',()=>{
  const w=box();w.mat.fill(M.ORGANICA);w.wat.fill(190);
  const r=new Root(w,12,0);
  for(;w.tick<300;w.tick++) r.run(w);
  assert.ok(r.nextSegment>1);verifyGraph(w,r);
  const n=r.tips[0],i=w.index(r.x[n],r.y[n]);
  paint(w,'CAVAR',r.x[n],r.y[n]);assert.equal(w.mat[i],M.RAIZ);
});
