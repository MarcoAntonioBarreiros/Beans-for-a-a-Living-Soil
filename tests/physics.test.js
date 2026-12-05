import test from 'node:test';
import assert from 'node:assert/strict';
import { Physics } from '../src/sim/materials.js';
import { M } from '../src/sim/params.js';
import { box,put } from './box.js';
test('T4 — a troca leva as camadas e nenhum dos dois conteúdos anda duas vezes',()=>{
  for (const floating of [true,false]) {
    const w=box(), physics=new Physics(w);
    w.mat.fill(M.PEDRA);
    const a=put(w,12,8,floating?M.ORGANICA:M.AGUA,73);
    const b=floating ? put(w,12,7,M.AGUA,150) : put(w,13,8,M.AR);
    if (floating) put(w,12,6,M.AGUA,200); else put(w,14,8,M.AR);
    w.bio.definir(a,1,21); w.tick=1; physics.run(w);
    assert.equal(w.wat[b],73); assert.equal(w.bio.intensidade(b),21);
    assert.equal(w.wat[a], floating?150:0);
  }
});
test('T3 — partículas atravessam bordas de chunk e página com sono exato',()=>{
  const worlds=[box(),box(false)];
  for(const w of worlds){
    const p=new Physics(w);
    for(w.tick=1;w.tick<=75;w.tick++){
      if(w.tick===25) put(w,8,5,M.AREIA,17);
      p.run(w); w.account();
    }
    assert.equal(w.mat[w.index(8,22)],M.AREIA);
  }
  for(const k of ['mat','flags','wat']) assert.deepEqual(worlds[0][k],worlds[1][k]);
});
