import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generate } from '../src/sim/gen.js';
import { Water } from '../src/sim/water.js';
import { M,P } from '../src/sim/params.js';
test('T1/T9 — geração por coordenada independe dos cortes e da ordem', () => {
  const w = 64, h = 320;
  const layers = () => [new Uint8Array(w*h), new Uint8Array(w*h)];
  const a = layers(), b = layers();
  generate(6, w, 0, h, ...a);
  for (let y = h-16; y >= 0; y -= 16) generate(6, w, y, 16, ...b, y*w);
  assert.deepEqual(a,b);
});
test('T1 — o terreno nasce em repouso: sem lama, sem solo solto encostado em poro ou em água',()=>{
  const width=256, rows=420, mat=new Uint8Array(width*rows), wat=new Uint8Array(width*rows);
  generate(3,width,0,rows,mat,wat);
  const loose=m=>m===M.AREIA || m===M.ORGANICA;
  let water=0, pores=0, packed=0;
  for(let y=P.SURFACE;y<rows-1;y++) for(let x=1;x<width-1;x++) {
    const i=y*width+x, m=mat[i];
    if(m===M.ARGILA) assert.ok(wat[i]<P.MUD_WATER);
    if(m===M.COMPACTADO) packed++;
    if(m!==M.AGUA && m!==M.AR) continue;
    if(m===M.AGUA) water++; else pores++;
    for(const j of [i-1,i+1,i-width,i+width]) assert.ok(!loose(mat[j]),`solo solto junto a ${m} em ${x},${y}`);
  }
  assert.ok(water>0 && pores>0 && packed>0);
});
test('T3 — a borda que ficou ativa desperta quando ganha um vizinho descongelado',()=>{
  const w=new World(1,{width:32,pageH:16,pages:4,aw:16,ah:16,chunk:4,generator:()=>0});
  w.place(12,4,true);w.mat.fill(M.PEDRA);
  const old=w.ax+w.aw-1, i=w.index(old,6);
  w.mat[i]=M.ARGILA;w.wat[i]=100;w.mat[i+1]=M.AREIA;
  w.quiet.fill(P.SLEEP_TICKS);w.place(16,4);
  new Water(w).run(w);assert.ok(w.wat[i+1]>0);
});
test('T9 — ida e volta conserva as cinco camadas e os totais da página', () => {
  const w = new World(7, {width:32,pageH:16,pages:4,aw:32,ah:16,chunk:8});
  w.place(16,0);
  const i = w.index(4,3);
  w.mat[i]=2; w.wat[i]=83; w.flags[i]=18; w.bio.definir(i,1,44);
  w.tick=9; w.place(16,140);
  assert.equal(w.cold.get(0).tiqueCongelada,9);
  assert.equal(w.cold.get(0).biomassa,44);
  w.place(16,0);
  assert.deepEqual([w.mat[i],w.wat[i],w.flags[i],w.bio.organismo(i),w.bio.intensidade(i)], [2,83,18,1,44]);
  assert.equal(w.totalWater(), w.ledger.gerada+83);
});
