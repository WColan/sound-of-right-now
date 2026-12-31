import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Film } from '../src/film.js';

/** A straight slope, trees either side of it, and someone going down it who jumps at `jumps` */
function ride({ secs = 150, jumps = [], blocks = [], seed = 1, wide = true } = {}) {
  let n = seed; const dice = () => (n = n * 16807 % 2147483647) / 2147483647, height = (x, z) => z * .3 + Math.sin(x * .1) * .4, film = new Film({ height, line: () => ({ u: 0, w: 14 }), at: (d, u) => ({ x: u, z: -d }), blocks: () => blocks }, dice), eye = new Vector3(), aim = new Vector3(), S = { x: 0, y: 0, z: 0, d: 0, speed: 0, air: 0, airTime: 0, rail: 0 }, cuts = []; film.begin(jumps);
  for (let t = 0, dt = 1 / 60; t < secs; t += dt) {
    S.speed = Math.min(22, S.speed + 4 * dt); S.d += S.speed * dt; S.z = -S.d; const j = jumps.find(k => S.d > k.d + k.len && S.d < k.d + k.len + 28); S.air = j ? 1 : 0; if (j) S.airTime = 1.2; S.y = height(0, S.z) + (j ? 3 : 0);
    const o = film.shoot(S, 0, dt, wide, eye, aim); if (o.cut) cuts.push({ t, kind: film.kind, air: S.air, at: eye.clone() }); assert.ok([eye.x, eye.y, eye.z, aim.x, aim.y, aim.z, o.lens].every(Number.isFinite)); assert.ok(eye.y > height(eye.x, eye.z) + .5, `${film.kind}: under the snow`); assert.ok(o.lens >= 15 && o.lens < 80);
    if (o.fixed && !o.cut) assert.ok(eye.distanceTo(film.at) < 1e-6);
  } return cuts;
}
const RAMPS = [120, 330, 560, 800, 1100, 1500, 1900, 2400].map(d => ({ d, u: 0, len: 10, h: 2, w: 4 }));

test('no view is held for long, and none comes back straight away', () => {
  for (let seed = 1; seed < 30; seed++) for (const wide of [true, false]) { const c = ride({ jumps: RAMPS, seed, wide }); assert.equal(c[0].kind, 'high'); assert.ok(c.length > 9 && c.length < 40, `${c.length} cuts`); for (let i = 1; i < c.length; i++) { assert.notEqual(c[i].kind, c[i - 1].kind); assert.ok(c[i].t - c[i - 1].t < 19, `${c[i - 1].kind} held for ${c[i].t - c[i - 1].t} s`); } }
});
test('jumps are watched from beside them, and nothing cuts away in the middle of one', () => {
  let posts = 0; for (let seed = 1; seed < 30; seed++) for (const c of ride({ jumps: RAMPS, seed })) { if (c.kind === 'post') posts++; assert.ok(!c.air || c.kind === 'post' || c.t < 1, `cut to ${c.kind} in the air`); } assert.ok(posts > 60, `${posts}`);
});
test('it never watches from inside a tree or behind one for long', () => {
  const blocks = []; for (let d = 0; d < 3400; d += 5) blocks.push([6 + d % 3, -d, .9], [-6 - d % 4, -d, .9]); for (let seed = 1; seed < 12; seed++) for (const c of ride({ blocks, seed })) if (c.kind === 'post') assert.ok(blocks.every(b => Math.hypot(b[0] - c.at.x, b[1] - c.at.z) > .9));
});
