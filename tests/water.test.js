import test from 'node:test';
import assert from 'node:assert/strict';
import { box,put } from './box.js';
import { P,M } from '../src/sim/params.js';
import { Physics } from '../src/sim/materials.js';
import { Water,transform,paint,balance } from '../src/sim/water.js';

test('T8 — um reservatório acima da capacidade difunde o excedente sem truncar',()=>{
  const w=box();w.mat.fill(M.PEDRA);
  const source=put(w,9,10,M.ORGANICA,255), target=put(w,10,10,M.AREIA,59);
  const initial=balance(w), water=new Water(w);
  transform(w,9,10,M.RAIZ);
  water.run(w);
  assert.equal(w.wat[target],60);assert.equal(w.wat[source],254);
  for(let n=0;n<10;n++)water.run(w);
  assert.equal(w.wat[source],254);assert.equal(balance(w),initial);
});

function verify(w,start) {
  assert.equal(balance(w),start);
  for(let i=0;i<w.mat.length;i++) {
    assert.ok(w.mat[i]<=M.COPROLITO && w.wat[i]<=P.W_AGUA);
    if(w.mat[i]===M.AGUA) assert.ok(w.wat[i]>0);
    assert.ok(w.bio.intensidade(i)<=255 && w.bio.organismo(i)<=1);
  }
}
test('T2/T8 — infiltração, empoçamento, fusão, transformações e ferramentas',()=>{
  const w=box(), water=new Water(w); w.mat.fill(M.PEDRA);
  const liquid=put(w,8,7,M.AGUA,240), sand=put(w,8,8,M.AREIA,50);
  const start=balance(w);
  water.run(w); assert.equal(w.wat[sand],60); assert.equal(w.wat[liquid],230); verify(w,start);
  transform(w,8,8,M.ARGILA);
  while(w.wat[sand]<150){ w.tick++; water.run(w); verify(w,start); }
  assert.equal(w.wat[liquid],140);
  transform(w,8,8,M.AREIA); transform(w,8,8,M.AGREGADO);
  assert.equal(w.wat[sand],150); transform(w,8,8,M.RAIZ); assert.equal(w.wat[sand],150);
  paint(w,'CAVAR',8,7); paint(w,'AGUA',9,5); paint(w,'AREIA',9,5);
  assert.equal(w.ledger.removida,380); assert.equal(w.ledger.adicionada,240); verify(w,start);
  paint(w,'AGUA',10,4); paint(w,'AGUA',10,5);
  const lower=w.index(10,5);
  transform(w,11,5,M.AREIA); water.run(w); const before=w.wat[lower];
  water.run(w); assert.ok(w.wat[w.index(10,4)]<240 && before<240); verify(w,start);
});
test('T2/T8/T3 — troca úmida, evaporação apenas em poro aberto e difusão pelas fronteiras',()=>{
  const worlds=[box(),box(false)];
  for(const w of worlds) {
    const water=new Water(w), phys=new Physics(w);
    w.mat.fill(M.PEDRA);
    for(let y=0;y<8;y++) put(w,8,y,M.AR);
    put(w,8,8,M.AREIA,60); put(w,8,9,M.AR); put(w,9,9,M.ARGILA);
    put(w,16,7,M.AGUA,220); put(w,16,8,M.ORGANICA,73);
    put(w,7,7,M.ARGILA,145); put(w,7,8,M.ARGILA);
    put(w,3,4,M.ORGANICA,50); put(w,3,3,M.AR);
    const start=balance(w);
    for(w.tick=1;w.tick<=180;w.tick++) {
      phys.run(w); water.run(w); w.account(); verify(w,start);
    }
    assert.equal(w.wat[w.index(3,4)],50);
    assert.ok(w.ledger.evaporada>0 && w.wat[w.index(7,8)]>0);
  }
  assert.deepEqual(worlds[0].wat,worlds[1].wat);
});
