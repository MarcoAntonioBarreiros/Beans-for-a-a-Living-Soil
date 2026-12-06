import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Simulation } from '../src/sim/step.js';
import { snapshot } from '../src/sim/snapshot.js';
import { M } from '../src/sim/params.js';
import { balance } from '../src/sim/water.js';
import { box,put } from './box.js';

function digest(sim) {
  const w=sim.world, hash=createHash('sha256');
  for(let y=w.ay;y<w.ay+w.ah;y++) {
    const i=w.index(w.ax,y);
    for(const layer of [w.mat,w.flags,w.wat,w.cr,w.cg,w.cb,w.anchor]) hash.update(layer.subarray(i,i+w.aw));
    const bio=w.bio.freeze(i,i+w.aw);hash.update(bio.org);hash.update(bio.intensity);hash.update(bio.eps);
  }
  const root=sim.root;
  hash.update(JSON.stringify([w.seed,w.tick,w.ax,w.ay,w.fx,w.fy,w.ledger,
    root.x,root.y,root.pai,root.segmento,root.ordem,root.tiqueNascimento,
    root.estado,root.due,root.nextSegment,root.tips,Array.from(root.at),
    sim.swarm.count,Array.from(sim.swarm.x.subarray(0,sim.swarm.count)),Array.from(sim.swarm.y.subarray(0,sim.swarm.count)),
    sim.worms.list.map(o=>[o.x,o.y,o.dir,o.steps]),
    sim.fungus.count,Array.from(sim.fungus.x.subarray(0,sim.fungus.count)),Array.from(sim.fungus.y.subarray(0,sim.fungus.count)),sim.fungus.tips]));
  return hash.digest('hex');
}
function replay(sleep, viewport) {
  const w=box(sleep);
  for(let y=1;y<23;y++) for(let x=1;x<23;x++)
    put(w,x,y,y<6?M.AR:y===20?M.COMPACTADO:x<10?M.ORGANICA:M.ARGILA,y<6?0:49);
  w.ledger.gerada=w.totalWater();
  const sim=new Simulation(w);
  const actions=[[2,'INOCULAR',11,16,3],[40,'MINHOCA',14,12,0],[6,'FUNGO',6,12,0],[15,'AGUA',12,5,2],[24,'CAVAR',10,20,1],[35,'AREIA',5,3,1],[92,'ORGANICA',8,4,1]];
  for(const [tique,ferramenta,x,y,raio] of actions) sim.actions.enqueue({tique,ferramenta,x,y,raio});
  const pixels=new Uint8Array(viewport*viewport*4), checkpoints=[];
  for(let n=0;n<260;n++){
    sim.step();
    if(viewport) snapshot(w,sim.root,w.ax,w.ay,viewport,viewport,pixels);
    assert.equal(balance(w),0);
    if(n%13===0 || n===259)checkpoints.push(digest(sim));
  }
  return checkpoints;
}
test('T1/T3 — reprodução integral, sono exato e retratos de tamanhos distintos',()=>{
  const expected=replay(true,0);
  for(const [sleep,size] of [[true,0],[true,8],[true,19],[false,12]])
    assert.deepEqual(replay(sleep,size),expected);
});
