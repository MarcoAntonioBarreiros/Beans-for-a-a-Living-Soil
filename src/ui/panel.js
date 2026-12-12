import { balance } from '../sim/water.js';

const duration=60000;
const effects=['Paleta dos horizontes','Grão','Umidade','Relevo','Fundo dos poros','Luz por profundidade','Emissivos','Bloom'];
const fmt=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const scenarios={B1:'Repouso',B2:'Pulso de água',B3:'Inundação e avalanche'};

function metrics() {
  return {frames:0,ticks:0,sim:0,max:0,prep:0,send:0,time:0};
}
export class Panel {
  constructor(sim,clock,view,renderer,controls,bench) {
    this.sim=sim;this.clock=clock;this.view=view;this.renderer=renderer;this.controls=controls;
    this.bench=bench;this.total=metrics();this.window=metrics();this.done=false;this.trial=-1;
    this.summary=document.querySelector('#resumo');
    this.heading=document.querySelector('#cenario');
    this.button=document.querySelector('#medir');
    this.results=document.querySelector('#comparacao');
    this.heading.textContent=bench?bench+' · '+scenarios[bench]:'Diagnóstico';
    const gl=renderer.gl, ext=gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu=(ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'indisponível';
    document.querySelector('#painel').hidden=false;
    this.button.disabled=!!bench;
    this.button.onclick=()=>this.compare();
    this.prev=undefined;
  }
  // Milissegundos de CPU medidos ao redor de um tique individual.
  step(ms) {
    const a=this.window,b=this.total;
    a.sim+=ms;a.max=Math.max(a.max,ms);a.ticks++;
    b.sim+=ms;b.max=Math.max(b.max,ms);b.ticks++;
  }
  update(now,prep,send) {
    const dt=this.prev===undefined?0:now-this.prev;
    this.prev=now;
    if(this.trial>=0){this.measure(dt,prep,send);return;}
    if(this.done) return;
    const a=this.total,b=this.window;
    a.frames++;b.frames++;a.time+=dt;b.time+=dt;
    a.prep+=prep;b.prep+=prep;a.send+=send;b.send+=send;
    const finish=this.bench && a.time>=duration;
    if(b.time>=500 || finish) {
      this.show(this.bench?a:b);
      this.window=metrics();
    }
    if(finish) {
      this.done=true;this.controls.pause(true);
      this.heading.textContent=this.bench+' · '+scenarios[this.bench]+' · concluído';
      this.button.disabled=false;
    }
  }
  // Custo de GPU da luz (M5), pelo temporizador de GPU quando o navegador oferece.
  gpuLine() {
    const l=this.renderer.lighting, g=l.readGpu();
    const res='luz em '+l.res+' célula'+(l.res>1?'s':'')+(l.hdr?' · HDR':' · 8 bits');
    if(!l.timer) return 'GPU luz  sem temporizador   ·   '+res;
    if(g) this.lastGpu=g;
    const t=this.lastGpu;
    return t?'GPU luz / bloom / comp.  '+fmt(t.luz)+' / '+fmt(t.bloom)+' / '+fmt(t.comp)+' ms   ·   '+res:'GPU luz  medindo…   ·   '+res;
  }
  show(m) {
    const w=this.sim.world,v=this.view;
    let awake=0;
    for(let cy=w.ay;cy<w.ay+w.ah;cy+=w.chunk)
      for(let cx=w.ax;cx<w.ax+w.aw;cx+=w.chunk) awake+=Number(w.awake(w.chunkAt(cx,cy)));
    // Por célula: material, sinais, água, três da biologia e três da cor do grão.
    const mb=(w.mat.length+w.cold.size*w.width*w.pageH)*9/1048576;
    this.summary.textContent=[
      fmt(m.frames*1000/m.time)+' fps   '+fmt(m.ticks*1000/m.time)+' Hz',
      'Sim. média / máx.  '+fmt(m.sim/(m.ticks||1))+' / '+fmt(m.max)+' ms',
      'Preparo / envio  '+fmt(m.prep/m.frames)+' / '+fmt(m.send/m.frames)+' ms',
      'Chunks acordados  '+awake+'/'+(w.aw*w.ah/(w.chunk*w.chunk)),
      'Janela  '+v.width+' × '+v.height+' células   ·   '+v.scale+' px/célula',
      'Canvas  '+v.canvas.width+' × '+v.canvas.height+' px   ·   DPR '+window.devicePixelRatio,
      'GPU  '+this.gpu,
      ...(this.renderer.lighting?[this.gpuLine()]:[]),
      'Descartados  '+this.clock.dropped+'   ·   páginas frias '+w.cold.size,
      'Memória da grade  '+fmt(mb)+' MiB   ·   saldo de água '+balance(w),
      ...(w.parts?['Partículas  '+w.parts.n+' (pico '+w.parts.peak+' / teto '+w.parts.max+')']:[]),
      ...(w.desenho?['Desenho  '+w.desenho.n+' (pico '+w.desenho.peak+' / teto '+w.desenho.max+')']:[]),
      'Semente  '+w.seed+'   ·   tique '+w.tick+(this.bench?'   ·   '+Math.floor(this.total.time/1000)+' s':''),
    ].join('\n');
  }
  compare() {
    this.wasPaused=this.clock.paused;this.previousBloom=this.renderer.bloom;
    this.controls.pause(true);
    this.view.canvas.style.pointerEvents='none';
    document.querySelector('#ferramentas').inert=true;
    this.rows=[];this.trial=0;this.button.disabled=true;this.results.textContent='';
    this.configureTrial();
  }
  configureTrial(){
    const effect=this.trial>>1, on=!!(this.trial&1);
    this.renderer.effects=effect===7 || on ? 127 : 127^(1<<effect);
    this.renderer.bloom=effect!==7 || on;
    this.samples=this.frameMs=this.prepMs=this.sendMs=0;
    this.button.textContent=effects[effect]+' · '+(on?'ligado':'desligado');
  }
  measure(dt,prep,send){
    // Despreza a transição. A cena, a posição e os outros efeitos são iguais em cada par.
    if(++this.samples<=8)return;
    this.frameMs+=dt;this.prepMs+=prep;this.sendMs+=send;
    const n=this.samples-8;
    if(n<48)return;
    const sample=[fmt(this.frameMs/n),fmt(this.prepMs/n),fmt(this.sendMs/n)].join(' / ');
    if(this.trial&1)this.rows.push(effects[this.trial>>1]+'   '+this.before+' → '+sample);
    else this.before=sample;
    if(++this.trial<effects.length*2){this.configureTrial();return;}
    this.results.textContent='Desligado → ligado · quadro / preparo / envio (ms)\n'+this.rows.join('\n');
    this.trial=-1;this.renderer.effects=127;this.renderer.bloom=this.previousBloom;
    this.view.canvas.style.pointerEvents='';document.querySelector('#ferramentas').inert=false;
    this.controls.pause(this.wasPaused);
    this.button.disabled=false;this.button.textContent='Medir efeitos';
  }
}
