// The wall beside Skyline. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { GAP, LIFT, PARTS, out, poles } from '../src/grater.js';
const map = JSON.parse(readFileSync(new URL('../public/mountain.json', import.meta.url))), rust = readFileSync(new URL('../../core/src/course.rs', import.meta.url), 'utf8');
test('it is drawn where it is solid', () => { const list = [...rust.match(/const GRATER[^=]*= \[(.*)\];/)[1].matchAll(/\((-?[\d.]+), (-?[\d.]+)\)/g)].map(m => [+m[1], +m[2]]); assert.deepEqual(list, PARTS); assert.equal(map.lifts[+rust.match(/const SKYLINE: usize = (\d+)/)[1]].name, LIFT); assert.ok(rust.includes('(to - from) / 2.4') && GAP === 2.4); });
test('it is clear of the chairs and of the hut', () => { for (const [a, s] of poles().flat()) { assert.ok(a > 2.6 + 1.5 + 1.5, [a, s]); if (s > -5.5) assert.ok(a > 6.8 + 1.5 + .5, [a, s]); } assert.ok(out(-100) < 7); });
test('there is a way through where Sluice Headwall comes under the lift', () => { assert.ok(PARTS[1][0] - PARTS[0][1] > 40); });
