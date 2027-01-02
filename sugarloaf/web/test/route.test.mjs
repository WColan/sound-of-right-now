// The marks along a timed run, and which notes are laid there. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict';
const { STEP, sides } = await import('../src/route.js'), { Notes } = await import('../src/effects.js');
/** A run straight down -z, whose width and day's line change along it. Right is +x. */
const slope = (half, line = () => 0) => ({ height: () => 0, spot(lane, d, u = 0) { assert.equal(lane, 0); return { x: u, z: -d, wx: 0, wz: -1, half: half(d), lx: line(d), lz: -d }; } });
test('the marks follow the day’s line on a wide slope', () => { const s = sides(slope(() => 40, () => 15), 400, false); assert.equal(s.length, 400 / STEP + 1); for (const p of s) { assert.ok(Math.abs(p.l - 4) < .01); assert.ok(Math.abs(p.r - 26) < .01); } });
test('and never leave the trail, even where a wide one runs into a narrow one', () => { const half = d => d < 200 ? 40 : 5; sides(slope(half, () => 2), 400, false).forEach((p, i) => { assert.ok(p.l >= -half(i * STEP) && p.r <= half(i * STEP)); assert.ok(p.r - p.l > 4); }); });
test('among trees they keep close', () => { for (const p of sides(slope(() => 20), 200, true)) assert.ok(p.r - p.l < 7); });
test('in a timed run only the notes on the way are drawn', () => {
  const n = new Notes(), core = { height: () => 0 }, a = []; for (let i = 0; i < 12; i++) a.push(i * 5, 1, 0, i % 3, 0, i, i < 6 ? 0 : 4); n.lay(new Float32Array(a), core, 3); const g = n.dots.geometry, t = n.thread.geometry; assert.equal(g.instanceCount, 12); const all = t.index.count;
  n.only(6); assert.equal(g.instanceCount, 6); assert.equal(t.drawRange.count, all / 2); n.only(0); assert.equal(g.instanceCount, 12); assert.equal(t.drawRange.count, Infinity);
});
