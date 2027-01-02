// The open ground on the east side, which has an outline instead of trails: whether you are in it, how much of it has been ridden, and where to begin.
/** Metres down inside one before it counts as ridden */
export const DOWN = 150;
/** Whether a point is inside an outline of [x, y] points */
export function inside(p, x, y) { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; }
/** Metres from a point to the nearest edge of an outline */
export function edge(p, x, y) { let least = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[j], dx = p[i][0] - a, dy = p[i][1] - b, t = Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1))); least = Math.min(least, Math.hypot(a + dx * t - x, b + dy * t - y)); } return least; }
/** Points no more than `step` apart all the way round */
export const round = (p, step = 15) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
/** The point furthest from any edge, looked for every `step` */
export function middle(p, step = 40) { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); let best = p[0], most = 0; for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let y = Math.min(...ys); y < Math.max(...ys); y += step) if (inside(p, x, y)) { const d = edge(p, x, y); if (d > most) { most = d; best = [x, y]; } } return best; }

export class Areas {
  /** `list`: as in mountain.json */
  constructor(list = []) { this.list = list.map(a => ({ ...a, p: Array.from({ length: a.pts.length / 2 }, (_, i) => [a.pts[i * 2], a.pts[i * 2 + 1]]) })); this.reset(); }
  reset() { this.down = this.list.map(() => 0); this.y = null; }
  /** Those a place is in, the smallest first. Two can share the same ground. */
  at(x, z) { return this.list.filter(a => inside(a.p, x, z)).sort((a, b) => a.size - b.size); }
  /** Riding, or not, at a place. Gives back the names of those there has just been enough of. A long way down at once is a lift or a new start, and is not counted. */
  ride(x, y, z, riding) {
    const fell = this.y === null ? 0 : this.y - y, done = []; this.y = riding ? y : null; if (!riding || fell <= 0 || fell > 5) return done;
    this.list.forEach((a, i) => { if (!inside(a.p, x, z)) return; const was = this.down[i]; this.down[i] += fell; if (was < DOWN && this.down[i] >= DOWN) done.push(a.name); }); return done;
  }
  /** Where a ride in one begins: as high as there is, a little way in, with room to stand, and facing down the hill. `room`: metres clear at a place. */
  top(a, height, room = () => 9) {
    const xs = a.p.map(q => q[0]), zs = a.p.map(q => q[1]); let best = null, high = -1e9; for (let x = Math.min(...xs); x < Math.max(...xs); x += 12) for (let z = Math.min(...zs); z < Math.max(...zs); z += 12) { const y = height(x, z); if (y > high && inside(a.p, x, z) && edge(a.p, x, z) > 25 && room(x, z) > 2.5) { high = y; best = [x, z]; } }
    const [x, z] = best ?? middle(a.p), [mx, mz] = middle(a.p), d = 20, gx = height(x - d, z) - height(x + d, z), gz = height(x, z - d) - height(x, z + d), n = Math.hypot(gx, gz) || 1, m = Math.hypot(mx - x, mz - z) || 1, wx = gx / n + (mx - x) / m, wz = gz / n + (mz - z) / m; return { x, z, yaw: Math.atan2(wx, -wz) };
  }
}
