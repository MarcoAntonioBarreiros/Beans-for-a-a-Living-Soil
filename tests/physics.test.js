import test from 'node:test';
import assert from 'node:assert/strict';
import { Physics } from '../src/sim/materials.js';
import { M,P } from '../src/sim/params.js';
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
test('T4 — o agregado cai sem apoio, e uma ponte só aguenta até o vão limite',()=>{
  const settle=w=>{const p=new Physics(w);for(w.tick=1;w.tick<=80;w.tick++){p.run(w);w.account();}};
  const air=()=>{const w=box();for(let y=1;y<23;y++)for(let x=1;x<23;x++)put(w,x,y,M.AR);return w;};
  // Um torrão solto no ar cai até o chão; apoiado em areia, fica.
  const loose=air();
  put(loose,12,10,M.AGREGADO,20);put(loose,6,22,M.AREIA);put(loose,6,21,M.AGREGADO);
  settle(loose);
  assert.equal(loose.mat[loose.index(12,22)],M.AGREGADO);assert.equal(loose.mat[loose.index(12,10)],M.AR);
  assert.equal(loose.mat[loose.index(6,21)],M.AGREGADO);
  // Ponte entre dois pilares de pedra: cada célula aguenta a até SUPPORT_SPAN-1 do apoio.
  const reach=P.SUPPORT_SPAN-1;
  for(const [length,held] of [[2*reach,2*reach],[2*reach+2,2*reach]]) {
    const w=air();
    for(let y=10;y<23;y++){put(w,2,y,M.PEDRA);put(w,3+length,y,M.PEDRA);}
    for(let x=3;x<3+length;x++)put(w,x,10,M.AGREGADO,20);
    settle(w);
    let standing=0;
    for(let x=3;x<3+length;x++)if(w.mat[w.index(x,10)]===M.AGREGADO)standing++;
    assert.equal(standing,held);
  }
});
