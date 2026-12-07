const tools = {CAVAR:'Cavar',AGUA:'Água',AREIA:'Areia',ORGANICA:'Orgânica',INOCULAR:'Inocular',FUNGO:'Fungo',MINHOCA:'Minhoca'};

// options.tools: os pincéis mostrados (padrão: todos); options.follow: false esconde "Seguir raiz";
// options.inicial: o pincel escolhido ao abrir (padrão: Cavar).
// Devolve {pause, select, raio, pinceis}: select(id) escolhe o pincel (como os botões), raio(r) muda
// o raio (como o controle "Raio") e pinceis = {basicos, grupos} (o modo jogo do colêmbolo mostra os
// mesmos pincéis num painel próprio; ui/colembolo.js).
export function controls(view,sim,clock,params,options={}) {
  const bar=document.querySelector('#ferramentas'), canvas=view.canvas;
  let tool=options.inicial??'CAVAR', radius=params.BRUSH_RADIUS;
  function button(text, action, parent=bar) {
    const b=document.createElement('button');
    b.type='button'; b.textContent=text; b.addEventListener('click',action);
    parent.append(b); return b;
  }
  const brushes=document.createElement('div'); brushes.className='grupo'; bar.append(brushes);
  let list=null;
  const select=id=>{
    tool=id;
    for(const b of brushes.children) b.setAttribute('aria-pressed',String(b.dataset.tool===id));
    if(list) list.value=[...list.options].some(o=>o.value===id)?id:'';
  };
  const basicos=options.tools ?? tools;
  for(const [id,label] of Object.entries(basicos)) {
    const b=button(label,()=>select(id),brushes);
    b.dataset.tool=id;
  }
  const camera=button('Câmera',()=>select('CAMERA'),brushes);
  camera.dataset.tool='CAMERA';
  // options.extra: mais pincéis numa lista (J2: insumos, solutos, gases e colônias do arsenal), com o
  // rótulo options.extraRotulo; options.grupos: {rótulo: {id: nome}}, a mesma lista em grupos (a fase
  // tem os do J2 e os do E1).
  const grupos=options.grupos ?? (options.extra ? {[options.extraRotulo??'Mais']:options.extra} : {});
  const nomes=Object.keys(grupos);
  if(nomes.length){
    const label=document.createElement('label');
    list=document.createElement('select');
    label.textContent=nomes.join(' e ')+' ';
    const none=document.createElement('option');none.value='';none.textContent='—';list.append(none);
    for(const g of nomes){
      const pai=nomes.length>1?document.createElement('optgroup'):list;
      if(pai!==list){pai.label=g;list.append(pai);}
      for(const [id,text] of Object.entries(grupos[g])){const o=document.createElement('option');o.value=id;o.textContent=text;pai.append(o);}
    }
    list.onchange=()=>{if(list.value) select(list.value);};
    label.append(list);bar.append(label);
  }
  select(tool);
  if(options.follow!==false) button('Seguir raiz',()=>{view.follow=true;view.position();select('CAVAR');});
  const size=document.createElement('label');
  size.textContent='Raio ';
  const slider=document.createElement('input'), output=document.createElement('output');
  slider.type='range'; slider.min=1; slider.max=params.BRUSH_MAX; slider.value=radius;
  output.value=radius;
  slider.oninput=()=>{radius=Number(slider.value);output.value=radius;};
  const raio=r=>{if(r!==undefined){radius=Math.max(1,Math.min(params.BRUSH_MAX,r|0));slider.value=radius;output.value=radius;}return radius;};
  size.append(slider,output); bar.append(size);
  const toggle=button('Pausar',()=>pause(!clock.paused));
  const single=button('Passo',()=>clock.single());
  function pause(value) {
    clock.pause(value);toggle.textContent=value?'Retomar':'Pausar';single.disabled=!value;
  }
  pause(false);
  let pointer=null, pan=false, lastX,lastY, originX,originY,startX,startY;
  function stroke(x0,y0,x1,y1,first) {
    const dx=Math.abs(x1-x0), dy=-Math.abs(y1-y0);
    const sx=x0<x1?1:-1, sy=y0<y1?1:-1;
    let error=dx+dy;
    for(;;) {
      if((first || x0!==lastX || y0!==lastY) && sim.world.inside(x0,y0))
        sim.actions.enqueue({tique:sim.world.tick+1,ferramenta:tool,x:x0,y:y0,raio:radius});
      if(x0===x1 && y0===y1) break;
      const twice=error*2;
      if(twice>=dy){error+=dy;x0+=sx;}
      if(twice<=dx){error+=dx;y0+=sy;}
    }
  }
  // Lançador (cena de teste): arrastar a partir do ponto de saída define direção e força; a mira
  // mostra o arco (só desenho); soltar dispara. A velocidade vai na ação: o tiro é reproduzível.
  let aimFrom=null;
  const shot=(x,y)=>{
    const cap=params.PART_VMAX, g=params.LAUNCH_GAIN;
    let vx=(x-aimFrom.x)*g, vy=(y-aimFrom.y)*g;
    const s=Math.max(Math.abs(vx),Math.abs(vy));
    if(s>cap){vx=Math.round(vx*cap/s);vy=Math.round(vy*cap/s);}
    return {vx,vy};
  };
  function aim(x,y) {
    const {vx,vy}=shot(x,y), pts=[];
    let px=aimFrom.x*256+128, py=aimFrom.y*256+128, ux=vx, uy=vy;
    for(let t=0;t<48;t++){
      uy+=params.PROJ_G;ux-=(ux*params.PART_DRAG)>>8;uy-=(uy*params.PART_DRAG)>>8;
      px+=ux;py+=uy;
      if(t%2===0)pts.push(px>>8,py>>8);
    }
    view.aim=pts;
  }
  function point(event,first) {
    const rect=canvas.getBoundingClientRect();
    const px=Math.floor((event.clientX-rect.left)*canvas.width/rect.width/view.scale);
    const py=Math.floor((event.clientY-rect.top)*canvas.height/rect.height/view.scale);
    if(pan) {
      if(first){startX=px;startY=py;originX=view.x;originY=view.y;}
      view.follow=false;view.center=null;view.x=originX+startX-px;view.y=originY+startY-py;view.position();
    } else {
      const x=view.x+Math.max(0,Math.min(view.width-1,px)), y=view.y+Math.max(0,Math.min(view.height-1,py));
      if(tool==='LANCAR'){
        if(first) aimFrom={x,y};
        if(aimFrom) aim(x,y);
        return;
      }
      if(first || x!==lastX || y!==lastY) stroke(first?x:lastX,first?y:lastY,x,y,first);
      lastX=x;lastY=y;
    }
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(pointer!==null) return;
    pointer=e.pointerId;canvas.setPointerCapture(pointer);
    pan=tool==='CAMERA' || e.button===2 || e.shiftKey;
    point(e,true);
  };
  canvas.onpointermove=e=>{if(e.pointerId===pointer)point(e,false);};
  canvas.onpointerup=e=>{
    if(e.pointerId!==pointer) return;
    point(e,false);pointer=null;
    if(tool==='LANCAR' && aimFrom && !pan){
      const rect=canvas.getBoundingClientRect();
      const x=view.x+Math.max(0,Math.min(view.width-1,Math.floor((e.clientX-rect.left)*canvas.width/rect.width/view.scale)));
      const y=view.y+Math.max(0,Math.min(view.height-1,Math.floor((e.clientY-rect.top)*canvas.height/rect.height/view.scale)));
      const {vx,vy}=shot(x,y);
      sim.actions.enqueue({tique:sim.world.tick+1,ferramenta:'LANCAR',x:aimFrom.x,y:aimFrom.y,raio:0,vx,vy,carga:options.charge?.()??1});
    }
    aimFrom=null;view.aim=null;
  };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{pointer=null;aimFrom=null;view.aim=null;};
  return {pause,select,raio,pinceis:{basicos,grupos}};
}
