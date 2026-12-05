import test from 'node:test';
import assert from 'node:assert/strict';
import { box,put } from './box.js';
import { Root } from '../src/sim/root.js';
import { Colony,inoculate } from '../src/sim/bio.js';
import { P,M } from '../src/sim/params.js';
import { Simulation } from '../src/sim/step.js';
import { World } from '../src/sim/world.js';
import { Physics } from '../src/sim/materials.js';
import { setupScene,sceneBlocks } from '../src/sim/bench.js';
import { units,UNIT } from '../src/sim/snapshot.js';
import { balance,paint } from '../src/sim/water.js';
test('T7 — colônia coexiste com raiz e matéria orgânica, agrega e perde biomassa no seco',()=>{
  const w=box();w.mat.fill(M.PEDRA);
  const root=new Root(w,10,10), colony=new Colony(w);
  const base=w.index(10,10);w.wat[base]=30;
  const sand=put(w,10,11,M.AREIA,20),organic=put(w,11,10,M.ORGANICA,80);
  // Controle longe da raiz e fora do alcance da matéria orgânica: ali o inóculo não pega.
  const control=put(w,14,14,M.AREIA,20);
  inoculate(w,root,10,10);inoculate(w,root,14,14);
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
test('T7 — o EPS acompanha o grão que cai e some com a ferramenta',()=>{
  const w=box();w.mat.fill(M.PEDRA);
  const grain=put(w,8,8,M.AREIA,30);put(w,8,9,M.AR);
  w.bio.definirEps(grain,77);w.tick=1;new Physics(w).run(w);
  assert.equal(w.bio.eps(w.index(8,9)),77);assert.equal(w.bio.eps(grain),0);
  paint(w,'CAVAR',8,9);assert.equal(w.bio.eps(w.index(8,9)),0);
});

test('T7 — sem matéria orgânica nem raiz o inóculo não pega; com ela, cola a areia úmida',()=>{
  const agg=organic=>{
    const w=box();
    for(let y=1;y<23;y++)for(let x=1;x<23;x++)put(w,x,y,y<4?M.AR:M.AREIA,y<4?0:40);
    if(organic)for(let y=10;y<=16;y+=3)for(let x=8;x<=16;x+=4)put(w,x,y,M.ORGANICA,150);
    const sim=new Simulation(w,false),start=balance(w);
    sim.actions.enqueue({tique:1,ferramenta:'INOCULAR',x:12,y:13,raio:5});
    for(let t=1;t<=200;t++){sim.step();assert.equal(balance(w),start);}
    return w.mat.filter(m=>m===M.AGREGADO).length;
  };
  assert.equal(agg(false),0);assert.ok(agg(true)>30);
});

test('E1c — na cena comparativa o túnel do bloco inoculado fica aberto e o do controle desaba',()=>{
  const w=new World(1),sim=new Simulation(w);
  setupScene(sim,'eps');
  for(let t=1;t<=P.SCENE_DIG_TICK+60;t++)sim.step();
  assert.equal(balance(w),0);
  const open=b=>{
    let n=0;const dig=b.y0+P.SCENE_DIG_DEPTH;
    for(let y=dig-P.BRUSH_RADIUS;y<=dig+P.BRUSH_RADIUS;y++)for(let x=b.x0;x<=b.x1;x++)if(w.mat[w.index(x,y)]===M.AR)n++;
    return n;
  };
  const blocks=sceneBlocks(w);
  assert.ok(open(blocks.inoculado)>40);assert.ok(open(blocks.controle)<10);
});
test('E1c — as unidades saem do estado da simulação e não dependem da janela',()=>{
  const w=box();
  for(let y=1;y<23;y++)for(let x=1;x<23;x++)put(w,x,y,y<4?M.AR:M.AREIA,y<4?0:40);
  for(let y=7;y<=19;y+=3)for(let x=4;x<=20;x+=4)put(w,x,y,M.ORGANICA,150);
  const sim=new Simulation(w,false);
  sim.actions.enqueue({tique:1,ferramenta:'INOCULAR',x:12,y:13,raio:9});
  const seen=()=>{
    const out=new Int16Array(600),n=units(w,null,0,0,24,24,out,6,4),states=new Set();
    for(let k=0;k<n;k++)states.add(out[k*6+2]);
    return {n,states,out};
  };
  assert.equal(seen().n,0);
  for(let t=1;t<=20;t++)sim.step();
  assert.ok(seen().states.has(UNIT.DIVIDINDO));
  for(let t=21;t<=240;t++)sim.step();
  const grown=seen();
  assert.ok(grown.n>6 && grown.states.has(UNIT.EPS) && !grown.states.has(UNIT.DIVIDINDO));
  // Outra janela sobre o mesmo mundo mostra as mesmas unidades, nas mesmas células.
  const key=(out,n,x0,y0)=>{const s=new Set();for(let k=0;k<n;k++)s.add(Array.from(out.subarray(k*6,k*6+6),(v,j)=>v+(j===0?x0:j===1?y0:0)).join());return s;};
  const small=new Int16Array(600),m=units(w,null,6,4,12,12,small,6,4),all=key(grown.out,grown.n,0,0);
  assert.ok(m>0);
  for(const unit of key(small,m,6,4))assert.ok(all.has(unit));
  // No seco a colônia vira esporo antes de sumir.
  const before=w.mat.slice(),water=w.wat.slice();
  for(let i=0;i<w.wat.length;i++)if(w.mat[i]!==M.AGUA)w.wat[i]=0;
  assert.deepEqual([...seen().states],[UNIT.ESPORO]);
  assert.deepEqual(w.mat,before);w.wat.set(water);
});
