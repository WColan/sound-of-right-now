// Moving about the trail map, and which trails it shows. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict';
const { Lens, between, plain, shows } = await import('../src/lens.js');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`), lens = (w = 1000, h = 700, top = 0) => { const l = new Lens(4500, 3200, top); l.size(w, h); return l; };
test('it opens filling the view, and a point goes to the page and back', () => { const l = lens(); near(l.k, l.full); const [x, y] = l.from(...l.to(1234, 987)); near(x, 1234); near(y, 987); });
test('going closer keeps what is under the hand where it is', () => { const l = lens(); l.zoom(3, 400, 300); const a = l.from(700, 200); l.zoom(1.3, 700, 200); const b = l.from(700, 200); near(a[0], b[0]); near(a[1], b[1]); });
test('never closer or further than it goes, and never past an edge', () => {
  const l = lens(); l.zoom(1e6); near(l.k, l.most); l.pan(1e7, 1e7); near(l.from(0, 0)[0], 0); near(l.from(0, 0)[1], 0); l.pan(-1e7, -1e7); near(l.from(1000, 700)[0], 4500); near(l.from(1000, 700)[1], 3200); l.zoom(1e-6); near(l.k, l.whole);
});
test('all of it can be seen at once, on a screen of any shape, clear of the buttons', () => { for (const [w, h] of [[1000, 700], [375, 560], [844, 250], [2560, 1300]]) { const l = lens(w, h, 72); l.zoom(0); const a = l.to(0, 0), b = l.to(4500, 3200); assert.ok(a[0] > -1e-6 && b[0] < w + 1e-6 && b[1] < h + 1e-6, `${w} ${h} ${a} ${b}`); assert.ok(a[1] >= Math.min(72, h / 2) - 1e-6, `${a}`); } });
test('a trail is brought into view clear of what stands over the edges', () => { const l = lens(), p = [[2000, 500], [2300, 1400]]; Object.assign(l, l.frame(p, [370, 90, 80, 50])); for (const q of p) { const [x, y] = l.to(...q); assert.ok(x >= 370 - 1 && x <= 921 && y >= 89 && y <= 651, `${x} ${y}`); } });
test('a new size keeps the middle and the closeness', () => { const l = lens(); l.set(2000, 1500, 1); l.size(600, 900); near(l.x, 2000); near(l.y, 1500); near(l.k, 1); });
test('on the way from one view to another it starts and ends right', () => { const a = { x: 100, y: 200, k: .2 }, b = { x: 900, y: 300, k: 1 }; for (const [u, e] of [[0, a], [1, b]]) for (const k of 'xyk') near(between(a, b, u)[k], e[k]); const c = between(a, { ...b, k: .2 }, .5); near(c.x, 500); near(c.k, .2); });
test('ridden and not ridden are the two halves of all', () => { for (const been of [true, false]) { assert.equal(shows(0, been), true); assert.notEqual(shows(1, been), shows(2, been)); } assert.equal(shows(2, true), true); });
test('a name is found without its capitals or apostrophes', () => { assert.ok(plain('Old Winter\'s Way').includes(plain('winters'))); assert.ok(plain('Can’t Dog 1').includes(plain('CANT'))); });
