// How sharp to draw, and what is worth drawing. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { PerspectiveCamera } from 'three';
import { LEAST, Pace } from '../src/pace.js'; import { CAST, aim, slot, worth } from '../src/view.js';
const run = (p, secs, ms) => { let t = 0, k = 0; while (t < secs * 1000) { const m = typeof ms === 'function' ? ms(k++) : ms; p.add(m); t += m; } return p.q; };
test('keeping up, it stays as it is', () => assert.equal(run(new Pace(), 60, 16.7), 1));
test('one late frame in four is a stutter, and it is dealt with in seconds', () => assert.ok(run(new Pace(), 2.5, k => k % 4 ? 16.7 : 33.3) < .8));
test('less sharp and no better for it, it is put back', () => assert.equal(run(new Pace(), 12, k => k % 4 ? 16.7 : 50), 1));
test('a slow one goes all the way down', () => { const p = new Pace(); run(p, 20, () => 70 * p.q ** 2 + 2); assert.ok(p.q <= LEAST, p.q); });
test('now and then is nothing', () => assert.equal(run(new Pace(), 30, k => k % 40 ? 16.7 : 33.3), 1));
test('too slow, it goes down as far as it must and no further', () => { const p = new Pace(); run(p, 20, () => 30 * p.q ** 2 + 2 + (p.q > .7 ? 0 : 0)); assert.ok(p.q < .9 && p.q > LEAST, p.q); });
test('a phone saving power is left sharp', () => { const p = new Pace(.87); run(p, 30, 33.3); assert.ok(p.q >= .8, p.q); assert.equal(Math.round(p.cap), 33); run(p, 5, 16.7); assert.equal(Math.round(p.cap), 17); });
test('what was too much is not tried again at once', () => { const p = new Pace(); run(p, 2, k => k % 3 ? 16.7 : 33.3); run(p, 1, 16.7); const q = p.q; run(p, 30, 16.7); assert.equal(p.q, q); run(p, 240, 16.7); assert.ok(p.q > q); });
test('near ones first, and nothing lost', () => { const a = new Float32Array(40), o = { n: 0, near: 0 }; [[1, 0], [2, 1], [3, 0], [4, 1], [5, 1], [6, 0]].forEach(([v, near]) => { const i = slot(o, near, [[a, 2]]) * 2; a[i] = a[i + 1] = v; }); assert.deepEqual([o.n, o.near], [6, 3]); const at = [...a.slice(0, 12)].filter((_, i) => i % 2); assert.deepEqual(at.slice(0, 3).sort(), [2, 4, 5]); assert.deepEqual(at.slice(3).sort(), [1, 3, 6]); });
test('behind and far is not drawn, near is, for its shadow', () => { const c = new PerspectiveCamera(60, 2, .1, 9e4); aim(c); assert.equal(worth(0, 0, -900, 3), 1); assert.equal(worth(0, 0, 900, 3), 0); assert.equal(worth(0, 0, CAST - 5, 3), 2); assert.equal(worth(0, 0, -900, 3, 800), 0); });
