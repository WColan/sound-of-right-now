// Only what can be seen is named through a telescope. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { built, clear, look, open, through } from '../src/scope.js';
const e = { x: 0, y: 101.5, z: 0 }, flat = () => 100, none = { blocks: [], trees: [] }, DAY = { alt: 30, cloud: .1, haze: 0 }, NIGHT = { alt: -40, cloud: .1, haze: 0 };
// A peak 6 km north, on a plain
const hill = (x, z) => 100 + Math.max(0, 700 - Math.hypot(x, z + 6000) * .5), PEAK = [['Peak', 0, -6000]], see = (o = {}) => look({ world: { height: hill, ...none, grove: () => [], ...o.world }, e, s: o.s ?? DAY, bodies: o.bodies, peaks: o.peaks ?? PEAK, marks: o.marks ?? [], air: o.air ?? 4e-5 }).map(l => l.name);
const tree = (x, z, h = 14) => [x, 100, z, h, .5, 0, 0], house = { kind: 'house', x: 0, z: -12, y: 100, dx: 0, dz: -1, w: 5, l: 4, h: 30 };
test('an open peak is named, and not one behind a ridge', () => { assert.deepEqual(see(), ['Peak']); assert.deepEqual(see({ world: { height: (x, z) => Math.abs(z + 2500) < 200 ? 700 : hill(x, z) } }), []); });
test('not one behind a building, a flag or trees', () => {
  assert.deepEqual(see({ world: { blocks: built(hill, [], [house], []) } }), []); assert.deepEqual(see({ world: { blocks: built(hill, [], [{ ...house, z: 12 }], []) } }), ['Peak'], 'behind you'); assert.deepEqual(see({ world: { blocks: built(hill, [], [{ ...house, kind: 'flag', z: -5, h: 3.4 }], []) } }), []);
  assert.deepEqual(see({ world: { trees: Float32Array.from(Array.from({ length: 21 }, (_, i) => tree(i * 2 - 20, -40)).flat()) } }), []); assert.deepEqual(see({ world: { trees: Float32Array.from(tree(30, -40)) } }), ['Peak'], 'beside it');
});
test('a building among its own trees is not named', () => { const marks = [['Lodge', 0, -2000, 80]], height = (x, z) => z > -10 ? 100 : z > -1700 ? 20 : 30; assert.deepEqual(see({ peaks: [], marks, world: { height } }), ['Lodge']); const grove = () => Float32Array.from(Array.from({ length: 61 }, (_, i) => [i * 4 - 120, 20, -1880, 40, .5, 0, 0]).flat()); assert.deepEqual(see({ peaks: [], marks, world: { height, grove } }), []); });
test('not in the dark, nor through thick air', () => { assert.deepEqual(see({ s: NIGHT }), []); assert.deepEqual(see({ air: 1e-3 }), []); assert.ok(through(1000, 1e-4) > through(9000, 1e-4)); });
test('planets only when it is dark and clear, and nothing is before them', () => {
  const mars = { name: 'Mars', alt: 20, az: 0 }, bodies = { moon: { alt: -10, az: 0, lit: .5 }, planets: [mars] }; assert.deepEqual(see({ s: NIGHT, bodies }), ['Mars']); assert.deepEqual(see({ bodies, peaks: [] }), []); assert.deepEqual(see({ s: { ...NIGHT, cloud: .9 }, bodies }), []); assert.deepEqual(see({ s: NIGHT, bodies, world: { blocks: built(hill, [], [house], []) } }), []); assert.deepEqual(see({ s: NIGHT, bodies, world: { height: (x, z) => z < -300 ? 400 : 100 } }), []);
});
test('snow close by that fills half the glass counts against it', () => { const at = { az: 0, alt: .1, half: .07 }; assert.ok(open({ height: flat, ...none }, e, at) > .9); assert.ok(open({ height: (x, z) => 100 - z * .025 + (z < -60 ? -9 : 0), ...none }, { ...e, y: 101.5 }, { ...at, alt: 0 }) < .8); assert.ok(clear({ height: flat, ...none }, e, { az: 0, alt: .1, wide: .01 })); });
