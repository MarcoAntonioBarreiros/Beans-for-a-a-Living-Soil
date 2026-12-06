import { snapshot,units,glyphs,overlay } from '../sim/snapshot.js';
import { P } from '../sim/params.js';

export class View {
  constructor(canvas, w, limit) {
    this.canvas=canvas; this.world=w; this.limit=limit;
    this.x=this.y=0; this.follow=true;
    // Câmera livre na fase gerada: anda pelo mundo inteiro (a região ativa vai atrás dela, por ação).
    // `margin` (câmera presa): quanto a janela fica menor que a região ativa.
    this.free=false;this.margin=0;
    // Zoom escolhido (pixels da tela por célula, inteiro); 0 = automático. Na câmera presa à região
    // ativa (cena de teste) só aproxima; na livre (fase) vale dentro da faixa de largura (faixa), e a
    // região ativa acompanha a janela (ação REGIAO, ver main.js).
    this.zoom=0;
    // Centro fixo de uma cena (célula do mundo no meio da largura, e a linha do topo); vale
    // enquanto a câmera não segue a raiz nem foi arrastada.
    this.center=null;
    this.pixels=new Uint8Array(w.maxAw*w.maxAh*4);
    // Cor dos grãos (só nas cenas pintadas). A regra antiga de 190 linhas no mínimo (da época do
    // Miguelito) foi descartada: a câmera presa abre na menor escala em que a janela cabe na região.
    this.tints=null;
    // Pontos da mira do lançador (pares x, y em células do mundo), só desenho.
    this.aim=null;this.extra=null;
    // Unidades de população visíveis: 6 valores por unidade (ver `units`).
    this.units=new Int16Array(4096*6);this.unitCount=0;this.unitW=P.UNIT_W;this.unitH=P.UNIT_H;
    // Bastonetes do biofilme: 4 valores por bastonete (ver `glyphs`). `unitMode` liga as unidades.
    this.glyphs=new Int16Array(8192*4);this.glyphCount=0;this.unitMode=false;
    const host=canvas.parentElement;
    const resize=entry=>{
      const dpr=window.devicePixelRatio || 1;
      const box=entry?.devicePixelContentBoxSize?.[0];
      const width=Math.round((entry?.contentRect.width ?? host.clientWidth)*dpr);
      const height=Math.round((entry?.contentRect.height ?? host.clientHeight)*dpr);
      // Alguns modos de emulação informam o tamanho físico do monitor anfitrião.
      const pw=box && Math.abs(box.inlineSize-width)<=1 ? box.inlineSize : width;
      const ph=box && Math.abs(box.blockSize-height)<=1 ? box.blockSize : height;
      canvas.width=Math.max(1,Math.min(limit,pw));
      canvas.height=Math.max(1,Math.min(limit,ph));
      canvas.style.width=canvas.width/dpr+'px';
      canvas.style.height=canvas.height/dpr+'px';
      this.scale=this.escala(canvas.width,canvas.height);
      this.width=Math.ceil(canvas.width/this.scale); this.height=Math.ceil(canvas.height/this.scale);
      this.position();
    };
    resize();
    this.resize=resize;
    this.observer=new ResizeObserver(entries=>resize(entries[0]));
    try { this.observer.observe(host,{box:'device-pixel-content-box'}); }
    catch { this.observer.observe(host); }
    window.addEventListener('resize',()=>resize());
  }
  // Escala (pixels da tela por célula) para uma tela de cw × ch. Na câmera presa (cena de teste), a
  // menor é a que ainda cabe a janela dentro da região ativa, e o zoom só aproxima. Na livre (fase),
  // a distância padrão (ver padrao) e o zoom dentro da faixa de largura CAMERA_MIN a CAMERA_MAX.
  escala(cw,ch) {
    const w=this.world;
    if(!this.free){
      const menor=Math.max(1,Math.ceil(cw/(w.aw-this.margin)),Math.ceil(ch/(w.ah-this.margin)));
      return Math.max(menor,Math.min(P.ZOOM_MAX,this.zoom||menor));
    }
    const [longe,perto]=this.faixa(cw,ch), auto=this.padrao(cw,ch);
    return this.zoom ? Math.max(longe,Math.min(perto,this.zoom)) : auto;
  }
  // Escalas permitidas na fase: [mais longe, mais perto]. A janela fica entre CAMERA_MIN e
  // CAMERA_MAX células de largura e nunca maior que a fase; a distância padrão está sempre dentro.
  faixa(cw,ch) {
    const w=this.world, auto=this.padrao(cw,ch);
    const longe=Math.max(1,Math.ceil(cw/P.CAMERA_MAX),Math.ceil(cw/w.width),Math.ceil(ch/w.height));
    const perto=Math.max(longe,Math.floor(cw/P.CAMERA_MIN));
    return [Math.min(longe,auto),Math.max(perto,auto)];
  }
  // Distância padrão da câmera livre, em todo aparelho: a escala inteira que deixa a janela com a
  // largura mais perto de P.CAMERA_LARGURA (sem passar da fase).
  padrao(cw,ch) {
    const w=this.world, s=Math.max(1,Math.floor(cw/P.CAMERA_LARGURA));
    const melhor=Math.abs(cw/(s+1)-P.CAMERA_LARGURA)<Math.abs(cw/s-P.CAMERA_LARGURA) ? s+1 : s;
    return Math.max(melhor,Math.ceil(cw/w.width),Math.ceil(ch/w.height));
  }
  // Região ativa de que a janela precisa na câmera livre: a janela mais REGIAO_MARGEM de cada lado,
  // arredondada aos pedaços; nunca maior que a fase.
  regiao() {
    const w=this.world, s=w.chunk, m=2*P.REGIAO_MARGEM, f=(n,lim)=>Math.min(lim,Math.ceil((n+m)/s)*s);
    return [f(this.width,Math.min(w.width,w.maxAw)),f(this.height,Math.min(w.height,w.maxAh))];
  }
  position() {
    const w=this.world;
    if(this.follow) {
      this.x=w.fx-(this.width>>1);
      this.y=w.fy-Math.floor(this.height/3);
    } else if(this.center) {
      this.x=this.center.x-(this.width>>1);
      this.y=this.center.y;
    }
    if(this.free){
      this.x=Math.max(0,Math.min(w.width-this.width,this.x));
      this.y=Math.max(w.top,Math.min(w.top+w.height-this.height,this.y));
      return;
    }
    this.x=Math.max(w.ax,Math.min(w.ax+w.aw-this.width,this.x));
    this.y=Math.max(w.ay,Math.min(w.ay+w.ah-this.height,this.y));
  }
  snapshot(root) {
    this.position();
    snapshot(this.world,root,this.x,this.y,this.width,this.height,this.pixels,this.tints);
    if(this.tints){
      // Emissão e solutos (camada extra) e, por cima, as partículas livres e a mira do lançador.
      this.extra??=new Uint8Array(this.tints.length);
      this.extra.fill(0);
      this.emissionTotal=overlay(this.world,this.x,this.y,this.width,this.height,this.pixels,this.tints,this.extra,this.aim);
    }
    if(this.unitMode) this.unitCount=units(this.world,root,this.x,this.y,this.width,this.height,this.units,this.unitW,this.unitH);
    else this.glyphCount=glyphs(this.world,this.x,this.y,this.width,this.height,this.glyphs);
  }
}
