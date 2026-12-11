import { FUNDOS,cover,ladrilhar } from '../render/fundos.js';
import { P,LUZ } from '../sim/params.js';

// Interruptores da cena de teste: fundo, cor que viaja e sprites de escala; semente e reinício.
// Só desenho e navegação, exceto a chuva, que entra na simulação como ação (reproduzível).
// options.fase: na fase gerada não há pintura (nem "da pintura", nem "Cor viaja"), nem sprites de
// escala; a semente e o "Gerar" ficam no painel da fase (ui/fase.js).
export function teste(renderer,seed,sim,charge,options={}) {
  const bar=document.querySelector('#ferramentas'), state={on:!options.fase};
  // Carga do lançador (ferramenta de teste).
  if(charge){
    const label=document.createElement('label'), select=document.createElement('select');
    label.textContent='Carga ';
    for(const [value,text] of [[1,"Cápsula d'água"],[2,'Ar comprimido'],[3,'Ácido'],[4,'Faísca química']]){
      const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o);
    }
    select.onchange=()=>{charge.value=Number(select.value);};
    label.append(select);bar.append(label);
    state.select=select;
  }
  const check=(text,value,change)=>{
    const label=document.createElement('label'), box=document.createElement('input');
    box.type='checkbox';box.checked=value;box.onchange=()=>change(box.checked);
    label.append(box,text);bar.append(label);
  };
  check('Fundo',renderer.fundo,v=>{renderer.fundo=v;});
  // Qual imagem de fundo (troca na hora; o endereço guarda a escolha para o Reiniciar).
  {
    const label=document.createElement('label'), select=document.createElement('select');
    const now=new URLSearchParams(location.search).get('fundo')??FUNDOS[0];
    for(const name of options.fase?FUNDOS:[...FUNDOS,'pintura']){
      const o=document.createElement('option');o.value=name;o.textContent=name==='pintura'?'da pintura':name;o.selected=name===now;select.append(o);
    }
    select.onchange=async()=>{
      const w=renderer.world, name=select.value;
      const data=name==='pintura'
        ? (await import('../../ferramentas/pintura-core.js')).deriveBackground(renderer.sceneColor,w.aw,w.ah)
        : options.fase ? await ladrilhar(name,renderer.bgW,renderer.bgH,P.ACTIVE_W) : await cover(name,renderer.bgW,renderer.bgH);
      renderer.setBackground(data);
      const q=new URLSearchParams(location.search);q.set('fundo',name);history.replaceState(null,'','?'+q);
    };
    label.append('Imagem ',select);bar.append(label);
  }
  // Luz (M5): desligada, a cena aparece como foi pintada (ambiente de depuração, para ver tudo).
  const light=renderer.lighting;
  if(light){
    check('Luz',light.on,v=>{light.on=v;});
    const label=document.createElement('label'), select=document.createElement('select');
    label.textContent='Luz em ';
    for(const [value,text] of [[1,'1 célula'],[2,'2 células'],[4,'4 células']]){
      const o=document.createElement('option');o.value=value;o.textContent=text;o.selected=value===light.res;select.append(o);
    }
    select.onchange=()=>light.setRes(Number(select.value));
    label.append(select);bar.append(label);
    // Sliders de ajuste (só desenho): luz ambiente e quanto a luz entra no solo, por célula.
    const slider=(text,min,max,step,get,set)=>{
      const l=document.createElement('label'), r=document.createElement('input'), o=document.createElement('output');
      l.textContent=text+' ';r.type='range';r.min=min;r.max=max;r.step=step;r.value=get();o.value=Number(get()).toFixed(2);
      r.oninput=()=>{set(Number(r.value));o.value=Number(r.value).toFixed(2);};
      l.append(r,o);bar.append(l);
    };
    slider('Ambiente',0,0.6,0.01,()=>light.ambient,v=>{light.ambient=v;});
    slider('Luz no solo',0.2,0.95,0.01,()=>light.solo,v=>{light.solo=v;});
    slider('Relevo',0,3,0.05,()=>light.relief,v=>{light.relief=v;});
    slider('Detalhe',0,3,0.05,()=>light.detail,v=>{light.detail=v;});
    // Luz do recife (11/12/2026; docs/recife-luz.md): quanto o recife brilha (0% = como antes) e o
    // tipo de brilho (a luz própria da espécie ou a cor do corpo). O endereço guarda a escolha
    // (?recife=150&brilho=corpo).
    if(renderer.uRecife){
      const q=new URLSearchParams(location.search), l=document.createElement('label');
      const forca=document.createElement('select'), tipo=document.createElement('select');
      const pedida=Number(q.get('recife'));
      if(q.get('recife')!==null&&Number.isFinite(pedida)) renderer.recife=Math.max(0,pedida/100);
      if(q.get('brilho')==='corpo'||q.get('brilho')==='propria') renderer.recifeTipo=q.get('brilho')==='corpo'?0:1;
      const passos=[...LUZ.RECIFE.PASSOS];
      if(!passos.some(v=>Math.abs(v-renderer.recife)<1e-6)) passos.push(renderer.recife);
      for(const v of passos.sort((a,b)=>a-b)){
        const o=document.createElement('option');o.value=v;o.textContent=Math.round(v*100)+'%';o.selected=Math.abs(v-renderer.recife)<1e-6;forca.append(o);
      }
      for(const [v,t] of [[1,'luz própria'],[0,'cor do corpo']]){
        const o=document.createElement('option');o.value=v;o.textContent=t;o.selected=v===renderer.recifeTipo;tipo.append(o);
      }
      tipo.title='Luz própria: cada espécie com a sua cor de luz, viva. Cor do corpo: a luz tem a cor da própria célula.';
      const guardar=()=>{
        const p=new URLSearchParams(location.search);
        p.set('recife',String(Math.round(renderer.recife*100)));p.set('brilho',renderer.recifeTipo?'propria':'corpo');
        history.replaceState(null,'','?'+p);
      };
      forca.onchange=()=>{renderer.recife=Number(forca.value);guardar();};
      tipo.onchange=()=>{renderer.recifeTipo=Number(tipo.value);guardar();};
      l.append('Luz do recife ',forca,' ',tipo);bar.append(l);
    }
  }
  if(!options.fase){
    check('Cor viaja',renderer.viaja,v=>{renderer.viaja=v;});
    check('Escala',state.on,v=>{state.on=v;});
  }
  // C1: na fase, a chuva tem tipo e duração (painel C1 no mapa e o Kit de teste do modo jogo); o
  // controle de gotas fica só nas cenas pintadas.
  if(options.fase && sim.clima) return state;
  const rain=document.createElement('label'), drops=document.createElement('input'), shown=document.createElement('output');
  rain.textContent='Chuva ';drops.type='range';drops.min=0;drops.max=12;drops.value=0;shown.value=0;
  drops.onchange=()=>{shown.value=drops.value;sim.actions.enqueue({tique:sim.world.tick+1,ferramenta:'CHUVA',x:0,y:0,raio:Number(drops.value)});};
  drops.oninput=()=>{shown.value=drops.value;};
  rain.append(drops,shown);bar.append(rain);
  if(options.fase) return state;
  const label=document.createElement('label'), input=document.createElement('input');
  label.textContent='Semente ';input.type='number';input.value=seed;input.style.width='5em';
  label.append(input);bar.append(label);
  const restart=document.createElement('button');restart.type='button';restart.textContent='Reiniciar';
  restart.onclick=()=>{const q=new URLSearchParams(location.search);q.set('seed',String(Number(input.value)|0));location.search=q.toString();};
  bar.append(restart);
  return state;
}
