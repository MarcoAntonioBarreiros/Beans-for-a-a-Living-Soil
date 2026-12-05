import test from 'node:test';
import assert from 'node:assert/strict';
import { box,put } from './box.js';
import { Root } from '../src/sim/root.js';
import { Colony,inoculate } from '../src/sim/bio.js';
import { P,M } from '../src/sim/params.js';
import { Simulation } from '../src/sim/step.js';
import { balance } from '../src/sim/water.js';
test('T7 — colônia coexiste com raiz e matéria orgânica, agrega e perde biomassa no seco',()=>{
  const w=box();w.mat.fill(M.PEDRA);
  const root=new Root(w,10,10), colony=new Colony(w);
  const base=w.index(10,10);w.wat[base]=30;
  const sand=put(w,10,11,M.AREIA,20),organic=put(w,11,10,M.ORGANICA,80);
  const control=put(w,11,12,M.AREIA,20);
  inoculate(w,root,10,10);inoculate(w,root,11,12);
  assert.equal(w.bio.organismo(control),0);
  const water=w.totalWater();
  const run=n=>{for(let t=0;t<n;t++){w.tick++;colony.run(w,root);w.account();}};
  run(P.BIO_PERIOD);assert.equal(w.mat[sand],M.AREIA);
  run(230);
  assert.equal(w.mat[sand],M.AGREGADO);assert.equal(w.mat[control],M.AREIA);
  assert.ok(w.bio.intensidade(organic)>0 && w.bio.intensidade(base)>0);
  assert.equal(w.mat[organic],M.ORGANICA);assert.equal(w.mat[base],M.RAIZ);
  assert.equal(w.totalWater(),water);
  w.wat[sand]=0;w.touch(10,11);run(500);
  assert.equal(w.bio.organismo(sand),0);assert.equal(w.mat[sand],M.AREIA);
});

test('T7 — a areia inoculada vira agregado e sustenta o vão cavado; sem colônia, desaba',()=>{
  for(const inoculated of [false,true]){
    const w=box(); w.mat.fill(M.PEDRA);
    put(w,12,17,M.AREIA,7);put(w,12,16,M.ARGILA,4);
    const sim=new Simulation(w), start=balance(w);
    const action=(tique,ferramenta,x,y)=>sim.actions.enqueue({tique,ferramenta,x,y,raio:0});
    if(inoculated) action(1,'INOCULAR',12,17);
    action(81,'CAVAR',12,18);action(81,'CAVAR',12,19);
    for(let t=1;t<=83;t++){
      sim.step();assert.equal(balance(w),start);
      if(t===80)assert.equal(w.mat[w.index(12,17)],inoculated?M.AGREGADO:M.AREIA);
    }
    assert.equal(w.mat[w.index(12,17)]===M.AGREGADO,inoculated);
    assert.equal(w.mat[w.index(12,19)]===M.AREIA,!inoculated);
  }
});

test('T7 — a raiz lê a mesma água do mesmo jeito na areia e no agregado',()=>{
  const depth=(m,water)=>{
    const w=box(); w.mat.fill(m); w.wat.fill(water);
    const root=new Root(w,12,1);
    for(w.tick=1;w.tick<=120;w.tick++) root.run(w);
    return Math.max(...root.y);
  };
  assert.ok(depth(M.AREIA,10)>8);
  assert.equal(depth(M.AGREGADO,10),depth(M.AREIA,10));
  // Seca de verdade continua parando a raiz nos dois.
  assert.equal(depth(M.AGREGADO,6),1);assert.equal(depth(M.AREIA,6),1);
});
