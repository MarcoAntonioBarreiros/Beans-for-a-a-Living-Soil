// O restante do motor trata a ocupação como uma única camada lógica.
export class Biology {
  constructor(size) {
    this.bioOrg = new Uint8Array(size);
    this.bioInt = new Uint8Array(size);
  }
  organismo(i) { return this.bioOrg[i]; }
  intensidade(i) { return this.bioInt[i]; }
  definir(i, org, intensity) {
    this.bioOrg[i] = org;
    this.bioInt[i] = intensity;
  }
  swap(a, b) {
    const org = this.organismo(a), intensity = this.intensidade(a);
    this.definir(a, this.organismo(b), this.intensidade(b));
    this.definir(b, org, intensity);
  }
  freeze(start, end) {
    return { org: this.bioOrg.slice(start, end), intensity: this.bioInt.slice(start, end) };
  }
  restore(offset, data) {
    this.bioOrg.set(data.org, offset);
    this.bioInt.set(data.intensity, offset);
  }
  shift(target, start, end, blank, length) {
    for (const layer of [this.bioOrg, this.bioInt]) {
      layer.copyWithin(target, start, end);
      layer.fill(0, blank, blank + length);
    }
  }
}
