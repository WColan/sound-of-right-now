// The compass and the mini map: bearings, points and turning the ground so the way you look is up. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bearing, point, turn, upright } from '../src/guide.js';
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('bearings go clockwise from north, with z to the south', () => { near(bearing(0, -1), 0); near(bearing(1, 0), 90); near(bearing(0, 1), 180); near(bearing(-1, 0), 270); near(bearing(1, -1), 45); });
test('points of the compass', () => { assert.equal(point(0), 'N'); assert.equal(point(359), 'N'); assert.equal(point(44), 'NE'); assert.equal(point(100), 'E'); assert.equal(point(225), 'SW'); assert.equal(point(-10), 'N'); });
test('what is ahead is up the map, whichever way you look', () => {
  for (const deg of [0, 37, 90, 180, 251, 330]) { const h = deg * Math.PI / 180, [x, y] = turn(Math.sin(h) * 100, -Math.cos(h) * 100, h, 1); near(x, 0, 1e-9); near(y, -100, 1e-9); const [rx, ry] = turn(Math.cos(h) * 50, Math.sin(h) * 50, h, 2); near(rx, 100, 1e-9); near(ry, 0, 1e-9); }
});
test('names are never written upside down', () => { for (let a = 0; a < 360; a += 15) { const r = a * Math.PI / 180, t = upright(0, 0, Math.cos(r), Math.sin(r)); assert.ok(t >= -Math.PI / 2 - 1e-9 && t <= Math.PI / 2 + 1e-9, String(a)); } });
test('turned names overlap only when they touch', async () => {
  const { overlap } = await import('../src/guide.js'), r = a => ({ c: Math.cos(a), s: Math.sin(a) });
  assert.ok(overlap({ x: 0, y: 0, ...r(0), w: 40, h: 6 }, { x: 30, y: 0, ...r(0), w: 40, h: 6 }));
  assert.ok(!overlap({ x: 0, y: 0, ...r(0), w: 40, h: 6 }, { x: 0, y: 14, ...r(0), w: 40, h: 6 }));
  // Two slanted names side by side: their upright boxes would touch, they do not
  assert.ok(!overlap({ x: 0, y: 0, ...r(Math.PI / 4), w: 40, h: 6 }, { x: 14, y: -14, ...r(Math.PI / 4), w: 40, h: 6 }));
  assert.ok(overlap({ x: 0, y: 0, ...r(Math.PI / 4), w: 40, h: 6 }, { x: 0, y: 0, ...r(-Math.PI / 4), w: 40, h: 6 }));
});
test('Nordic trails say which side of the middle a place is, and how far along', async () => {
  const { Paths } = await import('../src/paths.js'), p = new Paths([{ name: 'Test', rate: 0, len: 100, pts: [0, 0, 0, -100] }]);
  // Going north: east is right
  const r = p.near(3, -40, 9), l = p.near(-2, -70, 9);
  assert.ok(Math.abs(r.u - 3) < 1e-6 && Math.abs(r.at - 40) < 1e-6); assert.ok(Math.abs(l.u + 2) < 1e-6 && Math.abs(l.at - 70) < 1e-6); assert.equal(p.near(20, -40, 9), null);
});
