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
import { units,UNIT,glyphs } from '../src/sim/snapshot.js';
import { Swarm } from '../src/sim/swarm.js';
import { Worms } from '../src/sim/worm.js';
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
  assert.ok(w.bio.intensidade(sand)<=P.BIO_DORMANT);assert.equal(w.mat[sand],M.AREIA);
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
  for(let t=1;t<=50;t++)sim.step();
  assert.ok(seen().states.has(UNIT.DIVIDINDO));
  for(let t=51;t<=300;t++)sim.step();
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
test('E1c — o enxame nada no solo úmido, adere perto da matéria orgânica e vira esporo sem alimento',()=>{
  const field=organic=>{
    const w=box();
    for(let y=1;y<23;y++)for(let x=1;x<23;x++)put(w,x,y,M.AREIA,40);
    if(organic)for(let y=4;y<=20;y+=4)for(let x=14;x<=20;x+=3)put(w,x,y,M.ORGANICA,150);
    const sim=new Simulation(w,false),start=balance(w);
    for(let y=10;y<=14;y++)for(let x=3;x<=6;x++)sim.actions.enqueue({tique:1,ferramenta:'INOCULAR',x,y,raio:0});
    return {w,sim,start};
  };
  // Sem alimento: as células saem do lugar, a energia acaba e ficam esporos, sem colar nada.
  const bare=field(false);
  bare.sim.step();
  assert.equal(bare.sim.swarm.count,20);
  for(let t=2;t<=30;t++)bare.sim.step();
  let moved=0;
  for(let a=0;a<bare.sim.swarm.count;a++)if(bare.sim.swarm.x[a]>6 || bare.sim.swarm.y[a]<10 || bare.sim.swarm.y[a]>14)moved++;
  assert.ok(moved>5);
  for(let t=31;t<=400;t++)bare.sim.step();
  assert.equal(bare.sim.swarm.count,0);
  assert.ok(bare.w.bio.bioInt.some(v=>v>0) && bare.w.bio.bioInt.every(v=>v<=P.BIO_SEED));
  assert.equal(bare.w.mat.filter(m=>m===M.AGREGADO).length,0);
  assert.equal(balance(bare.w),bare.start);
  // Com matéria orgânica do outro lado da caixa, parte do enxame chega lá, adere e cola a areia.
  const fed=field(true);
  for(let t=1;t<=600;t++)fed.sim.step();
  let bound=0,reached=0;
  for(let y=1;y<23;y++)for(let x=1;x<23;x++){
    const i=fed.w.index(x,y);
    if(fed.w.mat[i]===M.AGREGADO)bound++;
    if(x>=12 && fed.w.bio.intensidade(i)>P.BIO_SEED)reached++;
  }
  assert.ok(bound>10 && reached>5);
  // O biofilme aparece em bastonetes, tantos quanto a biomassa.
  const out=new Int16Array(4000),few=glyphs(fed.w,0,0,24,24,out);
  for(let y=2;y<22;y++)for(let x=2;x<22;x++)fed.w.bio.definir(fed.w.index(x,y),1,240);
  assert.ok(glyphs(fed.w,0,0,24,24,out)>few+10);
  // No seco ninguém nada: a célula solta vira esporo onde está.
  const dry=box();
  for(let y=1;y<23;y++)for(let x=1;x<23;x++)put(dry,x,y,M.AREIA,4);
  const swarm=new Swarm(dry);dry.tick=3;
  assert.ok(swarm.release(dry,12,12) && !swarm.release(dry,12,12));
  swarm.run(dry,null);
  assert.equal(swarm.count,0);assert.equal(dry.bio.intensidade(dry.index(12,12)),P.BIO_SEED);
});

test('E1c — a minhoca abre galeria de verdade, reveste a parede e respeita pedra, raiz e água',()=>{
  const w=new World(1,{width:96,pageH:32,pages:8,aw:96,ah:128,chunk:8,generator:()=>0});
  for(let y=0;y<w.height;y++)for(let x=0;x<w.width;x++){
    const i=w.index(x,y);
    w.mat[i]=!x || x===w.width-1 ? M.PEDRA : y<P.SURFACE ? M.AR : M.AREIA;
    w.wat[i]=w.mat[i]===M.AREIA ? 40 : 0;
  }
  // Uma pedra, uma poça e um trecho de raiz no caminho. Sem raiz crescendo, a região fica parada.
  for(let y=70;y<80;y++)for(let x=20;x<40;x++)w.mat[w.index(x,y)]=M.PEDRA;
  for(let y=60;y<66;y++)for(let x=60;x<72;x++){w.mat[w.index(x,y)]=M.AGUA;w.wat[w.index(x,y)]=P.W_AGUA;}
  for(let y=30;y<70;y++)w.mat[w.index(30,y)]=M.RAIZ;
  w.ledger.gerada=w.totalWater();
  const count=m=>w.mat.filter(v=>v===m).length;
  const sim=new Simulation(w,false),stone=count(M.PEDRA),air=count(M.AR),root=count(M.RAIZ);
  assert.ok(!sim.worms.spawn(w,48,P.SURFACE+2));
  sim.actions.enqueue({tique:1,ferramenta:'MINHOCA',x:48,y:50,raio:2});
  for(let t=1;t<=900;t++){
    sim.step();assert.equal(balance(w),0);
    // A cabeça nunca entra na pedra nem na poça.
    const head=sim.worms.list[0];
    assert.ok(!(head.x>=20 && head.x<40 && head.y>=70 && head.y<80) && !(head.x>=60 && head.x<72 && head.y>=60 && head.y<66));
  }
  assert.equal(sim.worms.list.length,1);
  const worm=sim.worms.list[0];
  assert.ok(worm.steps>60);
  assert.ok(count(M.AR)>air+300 && count(M.COPROLITO)>100);
  assert.equal(count(M.PEDRA),stone);
  assert.equal(count(M.RAIZ),root);
  // A galeria recente está aberta: o caminho do corpo passa por poro ou por raiz.
  const n=Math.min(worm.steps,P.WORM_LENGTH);
  let open=0;
  for(let k=0;k<n;k++){const m=w.mat[w.index(worm.pathX[k],worm.pathY[k])];if(m===M.AR || m===M.RAIZ)open++;}
  assert.ok(open*4>=n*3,`galeria aberta em ${open} de ${n} células do corpo`);
});
test('E1c — a rede de hifas sai do alimento, entra na areia seca, cola o grão e leva água',()=>{
  const field=fungus=>{
    const w=new World(1,{width:64,pageH:16,pages:4,aw:64,ah:48,chunk:8,generator:()=>0});
    for(let y=0;y<w.height;y++)for(let x=0;x<w.width;x++){
      const i=w.index(x,y),edge=!x || x===63 || y===47;
      w.mat[i]=edge ? M.PEDRA : y<P.SURFACE ? M.AR : x<20 ? M.ORGANICA : M.AREIA;
      w.wat[i]=edge || y<P.SURFACE ? 0 : x<20 ? 190 : 4;
    }
    w.ledger.gerada=w.totalWater();
    const sim=new Simulation(w,false);
    if(fungus)sim.actions.enqueue({tique:1,ferramenta:'FUNGO',x:17,y:30,raio:0});
    for(let t=1;t<=1200;t++){sim.step();assert.equal(balance(w),0);}
    let water=0,bound=0;
    for(let y=P.SURFACE;y<47;y++)for(let x=30;x<63;x++){water+=w.wat[w.index(x,y)];if(w.mat[w.index(x,y)]===M.AGREGADO)bound++;}
    return {w,sim,water,bound};
  };
  const grown=field(true),control=field(false),net=grown.sim.fungus;
  assert.ok(net.count>150 && net.count<900);
  assert.ok(Array.from(net.x.subarray(0,net.count)).some(x=>x>45));
  // Um nó por célula, todos ligados à origem, nenhum em pedra nem acima da superfície.
  assert.equal(net.at.size,net.count);
  for(let id=0;id<net.count;id++){
    assert.ok(net.y[id]>=P.SURFACE && grown.w.mat[grown.w.index(net.x[id],net.y[id])]!==M.PEDRA);
    assert.ok(id ? net.pai[id]>=0 && net.pai[id]<id : net.pai[id]===-1);
  }
  // Longe da matéria orgânica, a areia com hifa está colada e mais úmida do que sem o fungo.
  assert.equal(control.bound,0);assert.ok(grown.bound>50);
  assert.ok(grown.water>control.water+300,`água ${grown.water} com fungo, ${control.water} sem`);
  // Sem alimento por perto o esporo espera, sem germinar.
  const w=box();
  for(let y=1;y<23;y++)for(let x=1;x<23;x++)put(w,x,y,M.AREIA,40);
  const sim=new Simulation(w,false);
  sim.actions.enqueue({tique:1,ferramenta:'FUNGO',x:12,y:18,raio:2});
  for(let t=1;t<=200;t++)sim.step();
  assert.equal(sim.fungus.spores.length,1);assert.equal(sim.fungus.count,0);
  put(w,13,18,M.ORGANICA,150);
  for(let t=201;t<=260;t++)sim.step();
  assert.ok(sim.fungus.count>5);
});
