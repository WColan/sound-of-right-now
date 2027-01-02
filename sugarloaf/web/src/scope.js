// What can really be seen through a telescope: nothing named is behind the mountain, a tree, a building or a lift.
import { PARTS, out } from './grater.js';
/** How fast far ground sinks away as the Earth curves, as in ground.js */
export const SINK = 6.8e-8;
const DEG = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Besides the peaks: what, where, and metres across */
export const MARKS = [['Base Lodge', 422, -2417, 110], ['Outdoor Center', 1352, -5122, 70]];
/** An upright block standing on a shape: its corners, x and z in turn, from and to what height */
const block = (P, y0, y1) => { let x = 0, z = 0, r = 0; for (let i = 0; i < P.length; i += 2) { x += P[i] * 2 / P.length; z += P[i + 1] * 2 / P.length; } for (let i = 0; i < P.length; i += 2) r = Math.max(r, Math.hypot(P[i] - x, P[i + 1] - z)); return { P, y0, y1, x, z, r }; };
/** The same, by its middle, which way it faces, and half its size across and along */
const box = (x, z, dx, dz, w, l, y0, y1) => block([[-w, -l], [w, -l], [w, l], [-w, l]].flatMap(([a, b]) => [x - dz * a + dx * b, z + dx * a + dz * b]), y0, y1);
const SOLID = new Set(['house', 'cabin', 'logs', 'machine', 'tent', 'crate', 'tower', 'stall', 'block', 'hut', 'mast', 'arch', 'rack']);
/** A flag may stand out any way: the cloth, and room for it to turn */
const cloth = t => box(t.x, t.z, 1, 0, .9, .9, t.y + t.h - (t.h > 3 ? 2.2 : .5), t.y + t.h);
/** Everything built that could be in the way: buildings, what stands about on the snow, and the lifts. `height`: of the snow. */
export function built(height, buildings, things, lifts) {
  const all = []; for (const [, tall, P] of buildings) { let y = -1e9, low = 1e9; for (let i = 0; i < P.length; i += 2) { const h = height(P[i], P[i + 1]); y = Math.max(y, h); low = Math.min(low, h); } all.push(block(P, low - 2, y + tall + 2)); }
  for (const t of things) if (SOLID.has(t.kind)) all.push(box(t.x, t.z, t.dx, t.dz, t.w + .2, t.l + .2, t.y - 1, t.y + t.h + (t.kind === 'mast' ? 4 : .6))); else if (t.kind === 'flag') all.push(cloth(t));
  for (const o of lifts) if (o.P) {
    for (const [x, z, s] of [[o.ax, o.az, -1], [o.bx, o.bz, 1]]) { const y = height(x, z), top = y + 3.3, at = (a, b) => [x - o.fz * s * a + o.fx * s * b, z + o.fx * s * a + o.fz * s * b]; if (o.fast) all.push(box(...at(0, -4), o.fx, o.fz, o.W + 1.3, 8.6, top, top + 2.5)); else all.push(box(...at(0, -1.5), o.fx, o.fz, o.W + .2, o.W + 1.5, top - .2, top + .8)); all.push(box(...at(0, -2), o.fx, o.fz, .5, 2, y - 1, top)); }
    for (const p of o.P) if (p.tower) { all.push(box(p.x, p.z, o.fx, o.fz, .4, .4, p.y - 1, p.top)); all.push(box(p.x, p.z, o.fx, o.fz, o.W + .4, 1.1, p.top - .3, p.top + .6)); }
    if (o.name === 'Skyline') for (const [a, b] of PARTS) for (let s = a; s < b; s += 8) { const e = Math.min(b, s + 8), mid = (s + e) / 2, w = out(mid), x = o.bx - o.fz * w + o.fx * mid, z = o.bz + o.fx * w + o.fz * mid, y = height(x, z); all.push(box(x, z, o.fx, o.fz, .3, (e - s) / 2, y + 1.5, y + 7.5)); }
  }
  return all;
}
/** How far along a ray something stands in it, or Infinity. `d`: across the ground, 1 long. `up`: metres risen for each along. */
export function hit(o, e, dx, dz, up) {
  const x = o.x - e.x, z = o.z - e.z, along = x * dx + z * dz; if (along < -o.r || Math.abs(x * dz - z * dx) > o.r) return Infinity; const { P } = o; let a = Infinity, b = -Infinity, inside = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const x0 = P[j] - e.x, z0 = P[j + 1] - e.z, x1 = P[i] - e.x, z1 = P[i + 1] - e.z, s0 = x0 * dz - z0 * dx, s1 = x1 * dz - z1 * dx; if ((s0 > 0) === (s1 > 0)) continue; const u = s0 / (s0 - s1), t = (x0 + (x1 - x0) * u) * dx + (z0 + (z1 - z0) * u) * dz; if (t > 0) { inside = !inside; a = Math.min(a, t); b = Math.max(b, t); } }
  if (b < 0) return Infinity; if (inside) a = 0; const y0 = e.y + up * a, y1 = e.y + up * b; return Math.max(y0, y1) > o.y0 && Math.min(y0, y1) < o.y1 ? a : Infinity;
}
/** The same for a tree, which narrows to its tip: x, y, z, height, what is left over, kind. 0 is spruce, 1 bare, 2 a rock. */
export function leaf(t, i, e, dx, dz, up) {
  const x = t[i] - e.x, z = t[i + 2] - e.z, a = x * dx + z * dz; if (a < .5) return Infinity; const h = t[i + 3], k = t[i + 5], y = (e.y + up * a - t[i + 1]) / h; if (y < 0 || y > 1) return Infinity; const wide = k === 0 ? .23 * h * (1.08 - y) : k === 1 ? .24 * h * Math.sin(Math.PI * clamp(y * .9 + .08)) : .6 * h; return Math.abs(x * dz - z * dx) < wide ? a : Infinity;
}
/** How far a ray goes before it meets the ground, up to `far`. From where trees are no longer looked at one by one until `bare`, it must clear the woods too. Ground stops mattering above `top`, the highest there is. */
export function ground(height, e, dx, dz, up, far, bare = 0, top = 1330) {
  let d = 2, last = 0; while (d < far) { const y = e.y + up * d; if (up > 0 && y > top) return Infinity; const wood = d > NEAR && d < bare ? CANOPY : 0; if (height(e.x + dx * d, e.z + dz * d) + wood - d * d * SINK > y) { let a = last, b = d; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; height(e.x + dx * m, e.z + dz * m) + wood - m * m * SINK > e.y + up * m ? b = m : a = m; } return b; } last = d; d += Math.max(3, d * .011); } return Infinity;
}
/** Rays to look along: the middle, then two rings about it */
const CANOPY = 8, NEAR = 620, RAYS = [[0, 0], ...[.5, 1].flatMap(r => Array.from({ length: 6 }, (_, i) => [r * Math.cos(i * 1.0472 + r), r * Math.sin(i * 1.0472 + r)]))];
/** All over the glass, evenly */
const LENS = Array.from({ length: 37 }, (_, i) => { const r = Math.sqrt((i + .5) / 37), t = i * 2.39996; return [r * Math.cos(t), r * Math.sin(t)]; });
/**
 * Whether something can be seen from `e`. `az`, `alt`: where it is, in radians, 0 north. `wide`, `tall`: the half angles of it that count. `dist`: how far, or Infinity in the sky.
 * `own`: metres round it that are it. Of land, the middle and most of what is round it must be open, and what is met must be it or beyond.
 */
export function clear({ height, blocks, trees }, e, { az, alt, wide, tall = wide, dist = Infinity, own = 0 }) {
  const sky = dist === Infinity, far = sky ? 30000 : dist, near = sky ? Infinity : own < 200 ? dist - own : Math.min(dist * .93, dist - own), cos = Math.cos(alt), spread = wide * 1.3 + .004, toward = o => { const x = o.x - e.x, z = o.z - e.z, l = Math.hypot(x, z); return l < o.r + 1 || Math.abs(Math.atan2(x * Math.cos(az) + z * Math.sin(az), x * Math.sin(az) - z * Math.cos(az))) < spread / Math.max(cos, .2) + Math.asin(Math.min(1, o.r / l)); };
  const some = blocks.filter(o => (sky || Math.hypot(o.x - e.x, o.z - e.z) + o.r < near) && toward(o)); let open = 0;
  for (const [i, [a, b]] of RAYS.entries()) {
    const A = az + a * wide / Math.max(cos, .2), B = alt + b * tall, dx = Math.sin(A), dz = -Math.cos(A), up = Math.tan(B); let free = true;
    for (const o of some) if (hit(o, e, dx, dz, up) < near) { free = false; break; }
    if (free) for (let k = 0; k < trees.length; k += 7) if (leaf(trees, k, e, dx, dz, up) < near) { free = false; break; }
    if (free && ground(height, e, dx, dz, up, far, sky ? far : near - 200) < near) free = false;
    if (!free && !i) return false; open += free; if (RAYS.length - i - 1 + open < RAYS.length * (sky ? .9 : .7)) return false;
  }
  return true;
}
/** How much of what the glass takes in, 0 to 1, is open for the first `far` metres. `half`: the half angle of it. */
export function open({ height, blocks, trees }, e, { az, alt, half }, far = 250) {
  const some = blocks.filter(o => Math.hypot(o.x - e.x, o.z - e.z) - o.r < far); let n = 0;
  for (const [a, b] of LENS) { const A = az + a * half / Math.max(Math.cos(alt), .2), up = Math.tan(alt + b * half), dx = Math.sin(A), dz = -Math.cos(A); let free = !some.some(o => hit(o, e, dx, dz, up) < far) && ground(height, e, dx, dz, up, far) === Infinity; for (let k = 0; free && k < trees.length; k += 7) if (leaf(trees, k, e, dx, dz, up) < far) free = false; n += free; }
  return n / LENS.length;
}
/** How much of a thing's own colour comes through the air from `dist` metres, as in light.js */
export const through = (dist, thick) => Math.exp(-((dist * thick) ** 1.25));
/**
 * What there is to look at from `e`: Moon and planets if it is clear, then the peaks and buildings in sight, from north round by east.
 * `air`: how thick the air is, as in light.js. `bodies`: from core.sky. `s`: the sky now.
 */
export function look({ world, e, s, bodies, peaks, marks = MARKS, air = 1e-4 }) {
  const list = [], lit = s.alt > -6 || (bodies?.moon?.alt > 5 && bodies.moon.lit > .35 && s.cloud < .6), sky = (b, wide) => clear(world, e, { az: b.az * DEG, alt: b.alt * DEG, wide }), round = (az, alt, fov) => open(world, e, { az, alt, half: fov * DEG * .44 }) >= .66;
  if (bodies && s.haze < .7) { const { moon, planets } = bodies; if (moon?.alt > 1 && s.cloud < .8 && moon.lit > (s.alt > -4 ? .08 : .01) && sky(moon, .017)) list.push({ name: 'Moon', k: 0, body: moon, fov: 2.6 }); if (s.alt < -4 && s.cloud < .6) planets.forEach((p, i) => { if (p.alt > 2 && sky(p, i === 4 ? .016 : .0095)) list.push({ name: p.name, k: i + 1, body: p, fov: i === 4 ? 2.3 : 1.7 }); }); }
  const land = []; if (lit) for (const [name, x, z, size] of [...peaks, ...marks]) {
    const dx = x - e.x, dz = z - e.z, dist = Math.hypot(dx, dz); if (dist < 350 || through(dist, air) < .07) continue; const y = world.height(x, z), seen = y + (size ? 5 : 2) - dist * dist * SINK, fov = size ? clamp(2 * Math.atan(size / 2 / dist) / DEG * 2.2, 2, 9) : clamp(1600 / dist / DEG, 5, 9), az = Math.atan2(dx, -dz), alt = Math.atan2(seen - e.y, dist);
    const at = { az, alt, wide: fov * DEG * (size ? .12 : .13), tall: size ? 4 / dist : undefined, dist, own: size ? size * .6 : 250 }; if (round(az, alt, fov) && clear(world, e, at) && (!size || clear({ height: world.height, blocks: [], trees: world.grove(x, z, 260) }, e, at))) land.push({ name, az, fov, dist, land: { x, y: seen, z }, high: y, own: !!size });
  }
  // Two names for what is one place through the glass: the nearer is kept
  land.sort((a, b) => a.dist - b.dist); const kept = []; for (const o of land) if (!kept.some(q => Math.abs(Math.atan2(Math.sin(q.az - o.az), Math.cos(q.az - o.az))) < .008 && Math.abs(q.dist - o.dist) < 900)) kept.push(o);
  return list.concat(kept.sort((a, b) => (a.az + 2 * Math.PI) % (2 * Math.PI) - (b.az + 2 * Math.PI) % (2 * Math.PI)));
}
