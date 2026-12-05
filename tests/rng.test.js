import test from 'node:test';
import assert from 'node:assert/strict';
import { hash } from '../src/sim/rng.js';
test('O hash é inteiro, reproduzível e distingue os canais', () => {
  const value = hash(3, 7, 11, 1);
  assert.equal(value, value >>> 0);
  assert.equal(value, hash(3, 7, 11, 1));
  assert.notEqual(value, hash(3, 7, 11, 2));
});
