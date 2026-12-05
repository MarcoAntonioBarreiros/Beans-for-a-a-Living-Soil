import test from 'node:test';
import assert from 'node:assert/strict';
import { Clock } from '../src/sim/step.js';
import { Actions } from '../src/sim/actions.js';
test('T10 — acumulador, descarte, pausa e passo único', () => {
  let n=0;
  const clock=new Clock(()=>n++);
  assert.deepEqual([10000,23334,66666,200000].map(t=>clock.advance(t)),[0,1,2,3]);
  assert.equal(clock.dropped,3);
  clock.pause(true); clock.advance(1000000); assert.equal(n,6);
  clock.single(); assert.equal(n,7);
  clock.pause(false); assert.equal(clock.advance(10000),0);
});
test('T10 — ações do mesmo tique mantêm a ordem, o círculo e o recorte', () => {
  const actions=new Actions(), cells=[];
  for (const ferramenta of ['AREIA','AGUA']) actions.enqueue({tique:2,ferramenta,x:0,y:0,raio:1});
  const w={tick:1,ax:0,ay:0,aw:4,ah:4};
  const visit=(_,tool,x,y)=>cells.push([tool,x,y]);
  actions.apply(w,visit); assert.equal(cells.length,0);
  w.tick++; actions.apply(w,visit); actions.apply(w,visit);
  assert.deepEqual(cells,['AREIA','AGUA'].flatMap(t=>[[t,0,0],[t,1,0],[t,0,1]]));
});
