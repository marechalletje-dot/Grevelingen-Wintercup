import test from 'node:test';
import assert from 'node:assert/strict';
import { sheet2Scale } from '../src/core/pdflayout.js';

test('korte baan: blad 2 schaalt op tot het maximum', () => {
  assert.equal(sheet2Scale(z => 60 * z, 260), 1.8);
});
test('schaal vult de beschikbare hoogte als die kleiner is dan het maximum', () => {
  const z = sheet2Scale(z => 180 * z, 260);
  assert.ok(z > 1 && 180 * z <= 260 && 180 * z > 260 * 0.95, String(z));
});
test('lange baan die niet past: schaal 1 (oude opmaak)', () => {
  assert.equal(sheet2Scale(z => 300 * z, 260), 1);
});
test('niet-lineaire hoogte (tekstomloop): resultaat past altijd', () => {
  const m = z => 120 * z + (z > 1.5 ? 60 : 0);
  const z = sheet2Scale(m, 260);
  assert.ok(m(z) <= 260 && z >= 1, String(z));
});
