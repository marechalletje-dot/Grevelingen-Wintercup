import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discards, standings } from '../src/core/standings.js';
import { GROUPS, RACES } from '../src/data/results.js';

test('aftrek volgens WB 17.6', () => {
  assert.deepEqual([1, 5, 6, 9, 10, 14, 15, 20].map(discards), [0, 0, 1, 1, 2, 2, 3, 3]);
});
test('na race 1: Toer-S groep 1, Dream Machine 2e', () => {
  const s = standings({ races: { r1: GROUPS.TS1.races.r1 } }, RACES.map(r => r.id));
  assert.equal(s.sailed.length, 1); assert.equal(s.discards, 0);
  assert.equal(s.rows[0].boat, 'A Boen!!');
  const dm = s.rows.find(r => r.boat === 'Dream Machine'); assert.equal(dm.rank, 2); assert.equal(dm.net, 2);
  assert.equal(s.rows.length, 14); // X-Perience staat sinds GC 3 niet meer in de officiële lijst
});
test('ORC 1: X-C Pole DNF = 9 punten', () => {
  const s = standings(GROUPS.ORC1, ['r1']);
  const x = s.rows.find(r => r.boat === 'X-C Pole'); assert.equal(x.net, 9); assert.equal(x.pts.r1.code, 'DNF');
});
test('ontbrekende boot krijgt DNC en aftrek bij 6 races', () => {
  const mk = (a, b) => [{ pl: 1, boat: 'A', pts: a }, { pl: 2, boat: 'B', pts: b }];
  const g = { races: { r1: mk(1, 2), r2: mk(2, 1), r3: [{ pl: 1, boat: 'A', pts: 1 }, { pl: 2, boat: 'C', pts: 2 }], r4: mk(1, 2), r5: mk(1, 2), r6: mk(1, 2) } };
  const s = standings(g, ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']);
  assert.equal(s.discards, 1);
  const b = s.rows.find(r => r.boat === 'B'); assert.equal(b.pts.r3.code, 'DNC'); assert.equal(b.pts.r3.p, 2); assert.equal(b.gross, 11); assert.equal(b.net, 9);
  assert.equal(s.rows[0].boat, 'A'); assert.equal(s.rows[0].net, 5);
});
test('na GC 2: Toer-S groep 1 volgens overall grevelingencup.nl (8 nov 2026)', () => {
  const s = standings(GROUPS.TS1, ['r1', 'r2']);
  assert.equal(s.sailed.length, 2);
  assert.deepEqual(s.rows.slice(0, 5).map(r => r.boat), ['A Boen!!', 'Bierkaai', 'Dream Machine', 'SEELIG', 'Bruiser']);
  assert.equal(s.rows.find(r => r.boat === 'Dream Machine').net, 8);
});
test('na GC 2: Toer-S groep 2, gelijke stand 21 punten volgens A8', () => {
  const s = standings(GROUPS.TS2, ['r1', 'r2']);
  assert.deepEqual(s.rows.slice(9, 12).map(r => r.boat), ['FF Niks', 'X-Challenge', 'Sushi']);
});
test('na GC 3: tussenstand gelijk aan grevelingencup.nl (13 dec 2026)', () => {
  const ids = RACES.map(r => r.id);
  const top = (g, n) => standings(GROUPS[g], ids).rows.slice(0, n).map(r => [r.boat, r.net]);
  assert.deepEqual(top('TS1', 6), [['A Boen!!', 5], ['Bierkaai', 10], ['SEELIG', 14], ['Dream Machine', 15], ['Bruiser', 15], ['ZARAFA', 17]]);
  assert.deepEqual(top('ORC1', 8).map(x => x[1]), [4, 10, 10, 12, 19, 20, 21, 27]);
  assert.deepEqual(top('ORC1', 3).map(x => x[0]), ['Boerderij', 'Natural High', 'SJamaan']);
  assert.deepEqual(top('TS2', 14).map(x => x[1]), [4, 12, 13, 19, 20, 21, 25, 25, 27, 32, 33, 34, 35, 37]);
  assert.deepEqual(top('TS3', 10).map(x => x[1]), [5, 9, 12, 13, 15, 17, 22, 22, 27, 33]);
  assert.equal(standings(GROUPS.TS1, ids).sailed.length, 3);
});
