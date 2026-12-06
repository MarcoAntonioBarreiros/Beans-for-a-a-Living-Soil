import { snapshot,units,glyphs,overlay } from '../sim/snapshot.js';
import { P } from '../sim/params.js';

export class View {
  constructor(canvas, w, limit) {
    this.canvas=canvas; this.world=w; this.limit=limit;
    this.x=this.y=0; this.follow=true;
    // Câmera livre na fase gerada: anda pelo mundo inteiro (a região ativa vai atrás dela, por ação).
    // `margin`: quanto a janela fica menor que a região ativa, para caber nela apesar do alinhamento
    // da região aos pedaços (32 células).
    this.free=false;this.margin=0;
    // Zoom escolhido (pixels da tela por célula, inteiro); 0 = automático. Na câmera presa à região
    // ativa (cena de teste) só aproxima; na livre (fase) também afasta, até a fase inteira caber na
    // largura ou na altura, e a região ativa cresce junto (ação REGIAO, ver main.js).
    this.zoom=0;
    // Centro fixo de uma cena (célula do mundo no meio da largura, e a linha do topo); vale
    // enquanto a câmera não segue a raiz nem foi arrastada.
    this.center=null;
    this.pixels=new Uint8Array(w.maxAw*w.maxAh*4);
    // Cor dos grãos (só na cena de teste) e quantas linhas a janela mostra no mínimo: 0 = a cena
    // inteira cabe na tela, com a maior escala inteira que ainda a cobre.
    this.tints=null;this.rows=190;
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
  // Escala (pixels da tela por célula) para uma tela de cw × ch. A menor é a que ainda cabe: na
  // câmera presa, a janela dentro da região ativa; na livre, dentro da fase. Sem zoom escolhido, a
  // livre abre na distância padrão (ver padrao).
  escala(cw,ch) {
    const w=this.world;
    const menor=this.free ? Math.max(1,Math.ceil(cw/w.width),Math.ceil(ch/w.height))
      : Math.max(1,this.rows?Math.floor(ch/this.rows):1,Math.ceil(cw/(w.aw-this.margin)),Math.ceil(ch/(w.ah-this.margin)));
    const auto=this.free ? this.padrao(cw,ch) : menor;
    return Math.max(menor,Math.min(P.ZOOM_MAX,this.zoom||auto));
  }
  // Distância padrão da câmera livre: no computador, a escala inteira que deixa a janela com a
  // largura mais perto de P.CAMERA_LARGURA; no toque (tablet, celular), uma tela da fase.
  padrao(cw,ch) {
    if(View.toque) return Math.max(Math.ceil(cw/P.ACTIVE_W),Math.ceil(ch/P.ACTIVE_H));
    const s=Math.max(1,Math.floor(cw/P.CAMERA_LARGURA));
    return Math.abs(cw/(s+1)-P.CAMERA_LARGURA)<Math.abs(cw/s-P.CAMERA_LARGURA) ? s+1 : s;
  }
  // Região ativa de que a janela precisa na câmera livre (cabe a janela com a folga; nunca menor
  // que a tela padrão nem maior que a fase).
  regiao() {
    const w=this.world, s=w.chunk, f=(n,padrao,lim)=>Math.min(lim,Math.max(padrao,Math.ceil((n+this.margin)/s)*s));
    return [f(this.width,P.ACTIVE_W,Math.min(w.width,w.maxAw)),f(this.height,P.ACTIVE_H,Math.min(w.height,w.maxAh))];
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
// Aparelho de toque (o ponteiro principal é o dedo): tablet e celular.
View.toque=typeof matchMedia==='function' && matchMedia('(pointer: coarse)').matches;
