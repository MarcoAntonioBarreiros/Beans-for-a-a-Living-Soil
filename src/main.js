import { World } from './sim/world.js';
import { P,LUZ } from './sim/params.js';
import { controls } from './input/pointer.js';
import { Simulation,Clock } from './sim/step.js';
import { View } from './render/view.js';
import { Renderer } from './render/gl.js';
import { setupBenchmark,setupScene,sceneBlocks } from './sim/bench.js';
import { Panel } from './ui/panel.js';
import { showcase } from './render/showcase.js';
import { drawUnits,drawSwarm } from './render/bacteria.js';
import { drawWorm } from './render/worm.js';
import { drawFungus } from './render/fungus.js';
import { pintarNematoides,carregarNematoides } from './render/nematoide.js';
import { pintarCacadores } from './render/cacador.js';
import { pintarSangue } from './render/sangue.js';
import { pintarRaizes,carregarRaiz } from './render/raiz.js';
import { pintarColembolo,carregarColembolo,contatoColembolo } from './render/colembolo.js';
import { Dobra } from './render/plantas.js';
import { LuzVegetacao } from './render/luzveg.js';
import { jogoColembolo } from './ui/colembolo.js';
import { readLegend,paintedScene,paintedOptions } from './sim/pintura.js';
import { teste } from './ui/teste.js';
import { stampTrials } from './sim/ensaios.js';
import { FUNDOS,cover,ladrilhar } from './render/fundos.js';
import { gerarFase,faseOptions } from './sim/fase.js';
import { painelFase } from './ui/fase.js';
import { gerarFaseAgua,faseAguaOptions } from './sim/fase-agua.js';
import { painelAgua } from './ui/agua.js';
import { controleZoom } from './ui/zoom.js';
import { experimento,EXPERIMENTOS } from './sim/bancada-j2.js';
import { experimento as experimentoE1,EXPERIMENTOS as EXPERIMENTOS_E1 } from './sim/bancada-e1.js';
import { experimento as experimentoC1,EXPERIMENTOS as EXPERIMENTOS_C1 } from './sim/bancada-c1.js';
import { experimento as experimentoP1,EXPERIMENTOS as EXPERIMENTOS_P1 } from './sim/bancada-p1.js';
import { painelBancada } from './ui/bancada-j2.js';
import { pintarAlca,carregarProtozoarios } from './render/alca.js';
import { pintarAcaros,carregarAcaro } from './render/acaro.js';

// Lê um PNG como RGBA cru (sem conversão de cor nem pré-multiplicação: o pixel é o dado).
async function pixels(url) {
  const response=await fetch(url);
  if(!response.ok) throw Error('Não encontrei '+url);
  const bitmap=await createImageBitmap(await response.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const canvas=new OffscreenCanvas(bitmap.width,bitmap.height), ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0);
  return {width:bitmap.width,height:bitmap.height,data:ctx.getImageData(0,0,bitmap.width,bitmap.height).data};
}
// Recorta para W × H a partir do canto de cima à esquerda.
function crop(image,W,H) {
  if(image.width===W && image.height===H) return image.data;
  const out=new Uint8ClampedArray(W*H*4);
  for(let y=0;y<H;y++) out.set(image.data.subarray(y*image.width*4,(y*image.width+W)*4),y*W*4);
  return out;
}
// ?cena=teste&pintura=<nome>: assets/cenas/<nome>/cor.png, material.png e fundo.png (opcional).
async function loadPainting(name,trials) {
  if(!/^[\w-]+$/.test(name)) throw Error('Nome de pintura inválido: '+name);
  const base='./assets/cenas/'+name+'/';
  const [cor,material,legend]=await Promise.all([pixels(base+'cor.png'),pixels(base+'material.png'),fetch('./assets/cenas/legenda.json').then(r=>r.json())]);
  if(cor.width!==material.width || cor.height!==material.height) throw Error('cor.png e material.png precisam ter o mesmo tamanho.');
  const W=Math.floor(cor.width/32)*32, H=Math.floor(cor.height/32)*32;
  const corData=crop(cor,W,H), matData=crop(material,W,H);
  let fundo;
  // Fundo: imagem de assets/fundos/ (?fundo=<nome>; padrão o primeiro da lista); a pintura continua
  // colorindo os pixels. ?fundo=pintura usa o fundo derivado antigo.
  const chosen=new URLSearchParams(location.search).get('fundo')??FUNDOS[0];
  if(chosen!=='pintura') fundo=await cover(chosen,W,H).catch(e=>{console.warn(e);});
  if(!fundo) try { fundo=crop(await pixels(base+'fundo.png'),W,H); }
  catch { const core=await import('../ferramentas/pintura-core.js'); fundo=core.deriveBackground(corData,W,H); }
  const scene=paintedScene(W,H,matData,corData,readLegend(legend));
  // Bancadas de ensaio do M2 (bioporo, bolsão, U, bolhas); ?ensaios=0 mostra só a pintura.
  if(trials) stampTrials(scene);
  return {scene,cor:corData,fundo};
}

// Bancada do J2: a cor das células vira a "pintura" (RGBA) e o fundo é escuro e liso.
function bancadaImagens(scene) {
  const n=scene.width*scene.height, cor=new Uint8Array(n*4), fundo=new Uint8Array(n*4);
  for(let i=0;i<n;i++){
    cor[i*4]=scene.rgb[i*3];cor[i*4+1]=scene.rgb[i*3+1];cor[i*4+2]=scene.rgb[i*3+2];cor[i*4+3]=255;
    fundo[i*4]=18;fundo[i*4+1]=15;fundo[i*4+2]=13;fundo[i*4+3]=255;
  }
  return {cor,fundo};
}

async function start() {
  const query=new URLSearchParams(location.search);
  const canvas=document.querySelector('#solo');
  // ?cena=teste: a cena pintada (cor, material e fundo), uma tela só.
  const testScene=query.get('cena')==='teste';
  // ?cena=fase&semente=N: a fase gerada da semente N (gerador de fase, etapa G1), com o motor da cena
  // de teste. A câmera anda pela fase inteira e a região ativa vai atrás dela.
  const faseScene=query.get('cena')==='fase';
  // ?cena=agua&semente=N: a fase da água (Etapa A, docs/tarefa.md; sim/fase-agua.js), 12 blocos.
  const aguaScene=query.get('cena')==='agua';
  // ?cena=j2&exp=<id>: a bancada do J2 (Parte A), um experimento por tela (sim/bancada-j2.js).
  const bancadaJ2=query.get('cena')==='j2';
  // ?cena=e1&exp=<id>: a bancada do E1 (alça microbiana, Parte A; sim/bancada-e1.js), no mesmo formato.
  const bancadaE1=query.get('cena')==='e1';
  // ?cena=c1&exp=<id>: a bancada do C1 (clima, Parte A; sim/bancada-c1.js).
  const bancadaC1=query.get('cena')==='c1';
  // ?cena=p1&exp=<id>: a bancada da P1 (a raiz na fase; sim/bancada-p1.js).
  const bancadaP1=query.get('cena')==='p1';
  const bancadaCena=bancadaJ2 || bancadaE1 || bancadaC1 || bancadaP1;
  const painted=testScene || faseScene || aguaScene || bancadaCena;
  const seed=Number(query.get('seed')??1)|0;
  const painting=testScene ? await loadPainting(query.get('pintura')??'inspiracao2',query.get('ensaios')!=='0') : null;
  // ?manejo=direto|convencional (J2): plantio direto (padrão) ou convencional.
  let fase=faseScene ? gerarFase(Number(query.get('semente')??query.get('seed')??1)|0,{manejo:query.get('manejo')??'direto'}) : null;
  if(aguaScene){
    // A fase da água leva um ou dois segundos para gerar (a raiz cresce antes da bacia): aviso antes.
    const aviso=document.querySelector('#diagnostico');
    aviso.textContent='Montando a fase…';
    await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
    fase=gerarFaseAgua(Number(query.get('semente')??query.get('seed')??1)|0,{veg:query.get('veg')??'novo'});
    if(fase.falhou) throw new Error('A fase da água não fechou com esta semente: '+fase.registro.slice(-3).join(' '));
    aviso.textContent='';
  }
  // ?safra=V0…R9 (C1): a umidade inicial da fase pelo ponto da safra (CLIMA.SAFRA).
  let banc=null, exp=null;
  if(bancadaCena){
    // Os recortes da fase levam um ou dois segundos para gerar: o aviso aparece antes.
    exp=(bancadaE1?experimentoE1:bancadaC1?experimentoC1:bancadaP1?experimentoP1:experimento)(query.get('exp'));
    const aviso=document.querySelector('#diagnostico');
    aviso.textContent='Montando a bancada…';
    await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
    banc=exp.montar();
    aviso.textContent='';
  }
  let faseFundo=null;
  if(fase){
    faseFundo=await ladrilhar(query.get('fundo')??FUNDOS[0],fase.width,fase.height,P.ACTIVE_W).catch(e=>{console.warn(e);return null;});
    if(!faseFundo){faseFundo=new Uint8ClampedArray(fase.width*fase.height*4);for(let i=0;i<faseFundo.length;i+=4){faseFundo[i]=18;faseFundo[i+1]=15;faseFundo[i+2]=13;faseFundo[i+3]=255;}}
  }
  const w=testScene ? new World(seed,paintedOptions(painting.scene)) : fase ? new World(fase.semente,aguaScene?faseAguaOptions(fase):faseOptions(fase,{safra:query.get('safra')})) : banc ? new World(seed,paintedOptions(banc.scene)) : new World(seed);
  const sceneOptions=testScene ? {scene:{cor:painting.cor,fundo:painting.fundo}}
    : banc ? {scene:bancadaImagens(banc.scene)}
    : fase ? {scene:{cor:new Uint8Array(w.maxAw*w.maxAh*4),fundo:faseFundo,bgW:fase.width,bgH:fase.height}} : {};
  const renderer=new Renderer(canvas,w,sceneOptions), view=new View(canvas,w,renderer.limit);
  // Zoom das cenas pintadas: botões na barra (ui/zoom.js); ?px=N abre com N pixels da tela por
  // célula e ?zoom=N aproxima N vezes (arraste com o botão direito, ou "Câmera", para mover).
  if(painted){view.tints=new Uint8Array(w.maxAw*w.maxAh*4);view.follow=false;view.center={x:w.width>>1,y:0};view.resize();}
  // Bancada que pede outro ponto de partida para a câmera (b.camera: x do meio e a linha do alto).
  if(banc?.camera){view.center={x:banc.camera[0],y:banc.camera[1]};view.resize();}
  if(fase){
    // Câmera livre; ?cx=&cy= (células) abre num ponto da fase.
    view.free=true;view.resize();
    // Fase da água: abre na Entrada, onde o colêmbolo começa.
    if(aguaScene && !query.has('cx') && !query.has('cy')){view.center=null;view.x=fase.nos.E.x-(view.width>>1);view.y=fase.nos.E.y-(view.height>>1);view.position();}
    if(query.has('cx')||query.has('cy')){view.center=null;view.x=(Number(query.get('cx')??w.width/2)|0)-(view.width>>1);view.y=(Number(query.get('cy')??0)|0)-(view.height>>1);view.position();}
  }
  const id=query.get('bench'), bench=['B1','B2','B3'].includes(id)?id:null;
  // A prova de arte não tem raiz: nada ali é simulado.
  const sim=new Simulation(w,bench!=='B1' && query.get('cena')!=='arte' && !painted);
  // Bancada do J2: o que o experimento pede além da cena pintada (raiz viva, colêmbolo...).
  if(banc) sim.bancada(banc);
  // Nematoides vivos (G4): a textura reta, deformada pela corrente na hora de pintar.
  if(fase || sim.nematoides || bancadaE1) await carregarNematoides(pixels).catch(e=>console.warn(e));
  // E1: protozoários (lote 23).
  if(fase || sim.protozoarios || bancadaE1) await carregarProtozoarios(pixels).catch(e=>console.warn(e));
  // E1 (Parte B): o ácaro predador (lote 17).
  if(fase || sim.acaros || bancadaE1) await carregarAcaro(pixels).catch(e=>console.warn(e));
  // O colêmbolo do jogador (J1): a textura reta deformada pela corrente, pernas e antenas em linhas.
  if(fase || sim.colembolo) await carregarColembolo(pixels).catch(e=>console.warn(e));
  // P1: a pele da raiz (lote 22) e os nódulos sésseis com bainha (render/raiz.js).
  if(sim.raizes||sim.cargas) await carregarRaiz(pixels).catch(e=>console.warn(e));
  setupBenchmark(sim,bench);
  setupScene(sim,query.get('cena'));
  if(painted) renderer.setAir(sim.fluids?.air??null);
  if(bancadaCena && renderer.lighting) renderer.lighting.ambient=LUZ.AMBIENTE_BANCADA;
  if(query.get('cena')==='eps') {
    // A cena fica parada sobre os dois blocos; "Seguir raiz" devolve a câmera ao foco.
    const blocks=sceneBlocks(w);
    view.follow=false;view.center={x:(blocks.inoculado.x0+blocks.controle.x1+1)>>1,y:0};view.position();
  }
  const arte=query.get('cena')==='arte';
  if(arte){view.follow=false;view.center={x:w.width>>1,y:0};view.position();}
  // ?unidade=LxA muda o ladrilho das unidades bacterianas, para o teste de densidade.
  const tile=/^(\d+)x(\d+)$/.exec(query.get('unidade')??'');
  if(tile){view.unitW=Math.max(2,Number(tile[1]));view.unitH=Math.max(2,Number(tile[2]));}
  // ?bacterias=enxame|sprite|pontos escolhe como a colônia aparece; o padrão é o enxame simulado.
  const bacteria=['sprite','pontos'].includes(query.get('bacterias'))?query.get('bacterias'):'enxame';
  renderer.specks=bacteria==='pontos';view.unitMode=bacteria==='sprite';
  // ?cena=minhoca solta uma minhoca perto da raiz e a câmera a acompanha, até ser arrastada
  // ou até "Seguir raiz".
  const wormScene=query.get('cena')==='minhoca';
  if(wormScene) {
    sim.actions.enqueue({tique:1,ferramenta:'MINHOCA',x:(w.width>>1)+44,y:P.SURFACE+34,raio:0});
    view.follow=false;view.center={x:(w.width>>1)+44,y:0};
  }
  // Para inspeção no console e em testes de navegador; o jogo não depende disto.
  // Lote 24: a dobra das plantas (só desenho; ?dobra=0 desliga).
  const dobra=fase ? new Dobra(fase.recife.plantas) : null;
  if(dobra) dobra.ligada=query.get('dobra')!=='0';
  // Lote 24, Parte 3: a luz própria da vegetação (só desenho; ?luzveg=0 a 200, em %).
  const luzVeg=fase ? new LuzVegetacao(sim.world,fase.recife.plantas) : null;
  let peleCopia=null;
  if(luzVeg&&query.has('luzveg')) luzVeg.nivel=Math.max(0,Number(query.get('luzveg'))||0)/100;
  if(luzVeg) luzVeg.poca=query.get('poca')!=='0';
  globalThis.deepRoots={sim,view,renderer,fase,dobra,luzVeg};
  // ?cena=fungo deixa dois esporos no solo de cima, um de cada lado da raiz, com a câmera parada.
  if(query.get('cena')==='fungo') {
    for(const dx of [-46,52]) sim.actions.enqueue({tique:1,ferramenta:'FUNGO',x:(w.width>>1)+dx,y:P.SURFACE+14,raio:0});
    view.follow=false;view.center={x:w.width>>1,y:0};
  }
  let panel;
  // C1: o tempo de cada tique (média que anda), para os painéis mostrarem o custo. Só medida.
  const custo={ms:0};
  const clock=new Clock(()=>{
    const start=performance.now();sim.step();
    const d=performance.now()-start;custo.ms+=(d-custo.ms)*0.05;
    if(panel)panel.step(d);
  });
  const charge={value:1};
  // J2 (Parte A): pincéis de depuração para pôr cada coisa nova.
  const j2={ACIDO:'Água ácida',FOSFATO:'Água com P',FERRO:'Água com Fe',PIOVERDINA:'Pioverdina',METANO:'Metano',FOSFINA:'Fosfina',CO2:'CO₂',N2O:'N₂O',
    ANOXICO:'Orgânica encharcada',CALCARIO:'Calcário',SUPERFOSFATO:'Superfosfato',OXIDO:'Óxido de ferro',OXIDO_P:'Óxido com P',
    SOLUBILIZADORA:'Solubilizadora',PSEUDOMONAS:'Pseudomonas',BACILLUS:'Bacillus',DESNITRIFICANTE:'Desnitrificante',RIZOBIO:'Rizóbio'};
  // E1 (Parte A): solutos, bactérias e os pastadores.
  const e1={AMONIO:'Água com amônio',NITRATO:'Água com nitrato',EXSUDATO:'Água com exsudato',BACTERIAS:'Bactérias',AMEBA:'Ameba',CILIADO:'Ciliado',TESTACEA:'Testácea',RABDITIDEO:'Rabditídeo',ACARO:'Ácaro'};
  // Na bancada, poucos pincéis, e abre com "Câmera" (tocar na tela não cava sem querer).
  const input=bancadaP1 ? controls(view,sim,clock,P,{tools:{CAVAR:'Cavar',AGUA:'Água'},follow:false,inicial:'CAMERA'})
    : bancadaC1 ? controls(view,sim,clock,P,{tools:{CAVAR:'Cavar',AGUA:'Água',PALHA:'Palha'},extra:{NITRATO:'Água com nitrato',AMONIO:'Água com amônio'},extraRotulo:'E1',follow:false,inicial:'CAMERA'})
    : bancadaE1 ? controls(view,sim,clock,P,{tools:{CAVAR:'Cavar',AGUA:'Água'},extra:e1,extraRotulo:'E1',follow:false,inicial:'CAMERA'})
    : bancadaJ2 ? controls(view,sim,clock,P,{tools:{CAVAR:'Cavar',AGUA:'Água',FOGO:'Fogo'},extra:j2,extraRotulo:'J2',follow:false,inicial:'CAMERA'})
    // Cena de teste e fase: os pincéis do J2 e os do E1 (regra de 07/12/2026: cada etapa também na fase).
    : painted ? controls(view,sim,clock,P,{tools:{CAVAR:'Cavar',AGUA:'Água',AREIA:'Areia',GAS:'Gás',MUCILAGEM:'Mucilagem',LAMA:'Lama',PALHA:'Palha',FOGO:'Fogo',LANCAR:'Lançador'},grupos:{J2:j2,E1:e1},follow:false,charge:()=>charge.value})
    : controls(view,sim,clock,P);
  const scale=testScene ? teste(renderer,seed,sim,charge) : fase ? teste(renderer,fase.semente,sim,charge,{fase:true,luzVeg}) : null;
  if(painted) controleZoom(view,document.querySelector('#ferramentas'));
  const depurar=aguaScene ? painelAgua(fase,view,document.querySelector('#ferramentas'),sim,custo)
    : fase ? painelFase(fase,view,document.querySelector('#ferramentas'),sim,custo)
    : banc ? painelBancada(exp,banc,sim,bancadaE1?{lista:EXPERIMENTOS_E1,cena:'e1',rotulo:'Bancada do E1'}
      : bancadaC1?{lista:EXPERIMENTOS_C1,cena:'c1',rotulo:'Bancada do C1',custo}
      : bancadaP1?{lista:EXPERIMENTOS_P1,cena:'p1',rotulo:'Bancada da P1',custo}:{lista:EXPERIMENTOS,cena:'j2',rotulo:'Bancada do J2'}) : null;
  // J1: o colêmbolo jogável (modo jogo, padrão, e modo depuração; ?depurar=1 abre na depuração). No
  // modo jogo, o kit de teste e os mesmos pincéis da depuração, num painel que abre e fecha.
  const jogo=fase || sim.colembolo ? jogoColembolo({canvas,view,sim,bar:document.querySelector('#ferramentas'),pinceis:input}) : null;
  // A região ativa segue a câmera e tem o tamanho de que a janela precisa (ações REGIAO e FOCO, que
  // entram na simulação: reproduzível). O tamanho vem primeiro; o foco, já com o tamanho novo.
  let focoPendente=-1;
  const seguirCamera=()=>{
    if(!fase || w.tick<focoPendente) return;
    view.position();
    const [rw,rh]=view.regiao();
    if(rw!==w.aw || rh!==w.ah){
      focoPendente=w.tick+1;
      sim.actions.enqueue({tique:focoPendente,ferramenta:'REGIAO',x:rw,y:rh,raio:0});
      return;
    }
    // Foco que deixa a região ativa centrada na janela (o +16 centra o arredondamento da região
    // aos pedaços de 32); com a margem (REGIAO_MARGEM de cada lado), a janela fica dentro da região.
    const fx=view.x+(view.width>>1)+16, fy=view.y+(view.height>>1)-(w.ah>>1)+Math.floor(w.ah/3)+16;
    if(Math.abs(fx-w.fx)<8 && Math.abs(fy-w.fy)<8) return;
    focoPendente=w.tick+1;
    sim.actions.enqueue({tique:focoPendente,ferramenta:'FOCO',x:fx,y:fy,raio:0});
  };
  if(bench || query.get('painel')==='1') panel=new Panel(sim,clock,view,renderer,input,bench);
  const bloom=document.querySelector('#bloom');
  bloom.onchange=()=>{renderer.bloom=bloom.checked;};
  let previous;
  // Um erro no desenho não pode parar o laço em silêncio: a mensagem vai para #diagnostico (e uma vez
  // para o console) e o próximo quadro é pedido mesmo assim. O quadro normal pede o seguinte no fim.
  let ultimoErro='';
  function frame(now) {
    try { quadro(now); }
    catch(erro) {
      const msg=`Erro no quadro: ${erro?.message??erro}`;
      document.querySelector('#diagnostico').textContent=msg;
      if(msg!==ultimoErro){ultimoErro=msg;console.error(erro);}
      requestAnimationFrame(frame);
    }
  }
  function quadro(now) {
    const us=Math.round(now*1000);
    if(canvas.width<canvas.height){
      previous=us;
      if(panel) panel.prev=now;
      requestAnimationFrame(frame);return;
    }
    if(previous!==undefined) clock.advance(us-previous);
    previous=us;
    const start=panel?performance.now():0;
    if(wormScene && view.center && sim.worms.list.length) {
      view.center.x=sim.worms.list[0].x;view.center.y=sim.worms.list[0].y-(view.height>>1);
    }
    jogo?.();
    seguirCamera();
    view.snapshot(sim.root);
    if(sim.raizes)pintarRaizes(view,sim);
    if(sim.sangue)pintarSangue(view,w,sim.sangue,w.tick);
    if(sim.nematoides)pintarNematoides(view,sim.nematoides.lista,w.tick);
    // Lago vivo: os nematoides caçadores (Lote 28); o intestino vira poça de luz que anda.
    // Lago vivo (Defesa): a pele da muda (uma cópia do colêmbolo daquela hora, pálida) fica no lugar.
    const pele=sim.colembolo?.pele;
    if(pele){if(!peleCopia||peleCopia.serial!==pele.serial){const c=Object.assign(Object.create(Object.getPrototypeOf(sim.colembolo)),sim.colembolo,{pontos:[],sacode:0,ferido:0});peleCopia={serial:pele.serial,c};}
      peleCopia.c.x=pele.x;peleCopia.c.y=pele.y;pintarColembolo(view,peleCopia.c,w,w.tick,{pele:true});}
    if(sim.cacadores){const fc=pintarCacadores(view,w,sim.cacadores.lista,w.tick,performance.now()/1000);if(luzVeg)luzVeg.moveis=fc;}
    if(sim.alca)pintarAlca(view,sim,w.tick);
    if(sim.acaros)pintarAcaros(view,sim.acaros,w,w.tick);
    // As plantas tocadas no quadro anterior dobram (desenho); o colêmbolo vai por cima.
    // As formas que a dose pôs durante a partida entram na dobra e na luz.
    if(dobra)dobra.sincronizar(w.cargas);
    if(luzVeg)luzVeg.sincronizar(w.cargas);
    if(luzVeg)luzVeg.sincronizarFusario(sim.fusario);
    if(dobra){dobra.passo(w,sim.colembolo&&contatoColembolo.pontos.length?contatoColembolo:null);view.dobradas=dobra.pintar(view,w);}
    if(luzVeg)luzVeg.pintar(view,w,view.dobradas,performance.now()/1000);
    if(sim.colembolo)pintarColembolo(view,sim.colembolo,w,w.tick);
    // A área em volta do colêmbolo fica iluminada (luz.js).
    view.aura=sim.colembolo?{x:sim.colembolo.x/256,y:sim.colembolo.y/256}:null;
    const sprites=renderer.sprites;
    sprites.clear();
    if(bacteria==='enxame')drawSwarm(sprites,view,sim.swarm);
    else if(bacteria==='sprite')drawUnits(sprites,view,bacteria,w.tick);
    drawFungus(sprites,view,sim.fungus);
    for(const worm of sim.worms.list)drawWorm(sprites,view,worm,w.tick);
    if(arte)showcase(sprites,view,w.tick);
    if(scale?.on){sprites.add('colembolo',0,w.width-110-view.x,6-view.y);sprites.add('nematoideJ2',0,w.width-70-view.x,10-view.y);}
    const prepared=panel?performance.now():0;
    renderer.draw(view);
    depurar?.(w,view);
    if(panel)panel.update(now,prepared-start,performance.now()-prepared);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch(error=>{document.querySelector('#diagnostico').textContent=error.message;});
