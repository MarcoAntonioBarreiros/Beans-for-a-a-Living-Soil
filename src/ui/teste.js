// Interruptores da cena de teste: fundo, cor que viaja e sprites de escala; semente e reinício.
// Só desenho e navegação: nada aqui muda a simulação em andamento.
export function teste(renderer,seed) {
  const bar=document.querySelector('#ferramentas'), state={on:true};
  const check=(text,value,change)=>{
    const label=document.createElement('label'), box=document.createElement('input');
    box.type='checkbox';box.checked=value;box.onchange=()=>change(box.checked);
    label.append(box,text);bar.append(label);
  };
  check('Fundo',renderer.fundo,v=>{renderer.fundo=v;});
  check('Cor viaja',renderer.viaja,v=>{renderer.viaja=v;});
  check('Escala',state.on,v=>{state.on=v;});
  const label=document.createElement('label'), input=document.createElement('input');
  label.textContent='Semente ';input.type='number';input.value=seed;input.style.width='5em';
  label.append(input);bar.append(label);
  const restart=document.createElement('button');restart.type='button';restart.textContent='Reiniciar';
  restart.onclick=()=>{const q=new URLSearchParams(location.search);q.set('seed',String(Number(input.value)|0));location.search=q.toString();};
  bar.append(restart);
  return state;
}
