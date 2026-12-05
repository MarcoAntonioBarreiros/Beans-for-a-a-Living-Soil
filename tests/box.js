import { World } from '../src/sim/world.js';
import { M } from '../src/sim/params.js';
export function box(sleep = true) {
  const w = new World(1,{width:24,pageH:8,pages:4,aw:24,ah:24,chunk:4,sleep,generator:()=>0});
  w.place(12,0,true);
  w.fx=12; w.fy=8;
  for (let y=0; y<24; y++) for (let x=0; x<24; x++) {
    if (!x || !y || x===23 || y===23) w.mat[w.index(x,y)]=M.PEDRA;
  }
  return w;
}
export function put(w,x,y,m,water=0) {
  const i=w.index(x,y);
  w.mat[i]=m; w.wat[i]=water; w.touch(x,y);
  return i;
}
