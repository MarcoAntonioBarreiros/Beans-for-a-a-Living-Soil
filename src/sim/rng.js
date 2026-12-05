// Mistura inteiros em 32 bits. O canal identifica a decisão no mesmo tique.
export function hash(seed, tick, id, channel) {
  let h = seed ^ Math.imul(tick, 0x9e3779b1) ^ Math.imul(id, 0x85ebca77) ^ Math.imul(channel, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
