import test from 'node:test';
import assert from 'node:assert/strict';
import { box,put } from './box.js';
import { Root,PAUSED } from '../src/sim/root.js';
import { M } from '../src/sim/params.js';
import { Actions } from '../src/sim/actions.js';
import { paint,balance } from '../src/sim/water.js';

test('T5/T6 — a ponta pausa diante do compactado e passa pela abertura cavada',()=>{
  const w=box();w.mat.fill(M.PEDRA);
  for(let y=2;y<22;y++) put(w,12,y,y===9?M.COMPACTADO:M.ARGILA,30);
  const root=new Root(w,12,2), start=balance(w);
  for(;w.tick<150;w.tick++) root.run(w);
  assert.equal(w.fy,8);assert.equal(root.estado[root.tips[0]],PAUSED);
  const ids=Array.from(root.at.entries());
  const queue=new Actions();
  queue.enqueue({tique:w.tick,ferramenta:'CAVAR',x:12,y:9,raio:0});
  queue.apply(w,paint);
  for(;w.tick<330;w.tick++) root.run(w);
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
test('T6 — ramificações mantêm nós únicos e segmentos estáveis em solo úmido',()=>{
  const w=box();w.mat.fill(M.ORGANICA);w.wat.fill(190);
  const r=new Root(w,12,0);
  for(;w.tick<300;w.tick++) r.run(w);
  assert.ok(r.nextSegment>1);verifyGraph(w,r);
  const n=r.tips[0],i=w.index(r.x[n],r.y[n]);
  paint(w,'CAVAR',r.x[n],r.y[n]);assert.equal(w.mat[i],M.RAIZ);
});
