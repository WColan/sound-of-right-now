// Watching someone else ride: where to see it from, and when to look from somewhere else.
const SECS = { high: [7, 11], chase: [8, 13], low: [6, 9], front: [6, 9], side: [6, 9], post: [16, 16] }, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), { hypot, sin, cos, atan, PI } = Math;

export class Film {
  /** `height(x, z)`, `line(d)`: how far right of the run's middle the rider will be there, and half its width, `at(d, u)`: where that is, `blocks()`: what can't be seen through, as [x, z, radius]. Jumps are given as `d` along the run, `u` right of its middle and `len`. */
  constructor(on, dice = Math.random) { this.on = on; this.dice = dice; this.begin([]); }
  begin(jumps) { this.jumps = jumps; this.kind = ''; this.left = this.hid = this.flat = 0; this.last = []; }
  /** Whether something stands between two points, or on the first of them */
  hidden(x, z, X, Z, list = this.on.blocks()) {
    const dx = X - x, dz = Z - z, l = hypot(dx, dz) || 1; for (const [a, b, r] of list) { const s = clamp(((a - x) * dx + (b - z) * dz) / l, 0, l - 1.2); if (hypot(x + dx / l * s - a, z + dz / l * s - b) < r) return true; } return false;
  }
  over(x, y, z, X, Y, Z) { for (const k of [.25, .5, .75]) if (this.on.height(x + (X - x) * k, z + (Z - z) * k) > y + (Y - y) * k + .15) return true; return false; }
  /** Somewhere beside the way ahead to watch them come past, next to a jump if there is one */
  post(S) {
    const v = S.speed, { on } = this; if (v < 7) return null; const jump = this.jumps.find(k => { const d = k.d - S.d; return d > v * 1.1 + 4 && d < v * 3.4 && Math.abs(k.u - on.line(k.d).u) < 3; }), d = jump ? jump.d + jump.len + 9 : S.d + clamp(v * 2.1, 24, 58), list = on.blocks();
    for (let i = 0; i < 12; i++) {
      const D = d + (this.dice() - .4) * 9, q = on.line(D), s = i % 2 ? 1 : -1, u = q.u + s * (jump ? 8 + this.dice() * 3 : 5 + this.dice() * 2.5), { x, z } = on.at(D, u), y = on.height(x, z) + (jump ? 1.2 : 1) + this.dice() * .8; if (Math.abs(u) > q.w + 1.5) continue;
      const way = d => on.at(d, on.line(d).u), a = way(S.d + (D - S.d) * .45), b = way(D + 12); if (this.hidden(x, z, S.x, S.z, list) || this.hidden(x, z, b.x, b.z, list) || this.over(x, y, z, a.x, on.height(a.x, a.z) + 1.2, a.z)) continue; return { x, y, z, D };
    } return null;
  }
  /** Which one next: never the last two again, and a jump worth waiting for before anything else */
  choose(S) {
    const at = this.last.length ? this.post(S) : null, may = ['chase', 'low', 'front', 'side', 'high'].filter(k => !this.last.slice(-2).includes(k)); let kind = !this.last.length ? 'high' : at && !this.last.slice(-1).includes('post') && this.dice() < .62 ? 'post' : may[Math.floor(this.dice() * may.length)];
    this.at = at; this.kind = kind; this.last = [...this.last, kind].slice(-3); this.hand = this.dice() < .5 ? 1 : -1; const [a, b] = SECS[kind]; this.left = a + (b - a) * this.dice(); this.hid = 0;
  }
  /** Fills in `eye` and `aim` and says how: `cut` for a new place, `lens` in degrees, `fixed` for one that stays put. `way`: the direction they are heading. */
  shoot(S, way, dt, wide, eye, aim) {
    let cut = false; this.left -= dt; this.flat = S.air || S.rail > 0 ? 0 : this.flat + dt; const past = this.kind === 'post' && S.d - this.at.D > 10 + S.speed * .75, settled = this.flat > .6, away = this.kind === 'post' ? past || this.left < 0 : this.left < 0 && settled || this.hid > .25;
    if (!this.kind || away) { this.choose(S); cut = true; } const { on } = this, fx = sin(way), fz = -cos(way), h = this.hand, near = wide ? 1 : 1.12, chest = S.y + 1, put = (x, z, up, floor) => { eye.set(x, Math.max(on.height(x, z) + up, floor), z); };
    if (this.kind === 'post') { eye.copy(this.at); aim.set(S.x, chest, S.z); const l = eye.distanceTo(aim); return { cut, fixed: true, lens: clamp(2 * atan((wide ? 3.6 : 4.6) / l) * 180 / PI, 15, 56) }; }
    if (this.kind === 'front') { const r = (7 + S.speed * .05) * near; put(S.x + fx * r - fz * h * 1.9, S.z + fz * r + fx * h * 1.9, .95, S.y - 7); aim.set(S.x, chest, S.z); }
    else if (this.kind === 'side') { const r = 6 * near; put(S.x - fz * h * r + fx * 1.6, S.z + fx * h * r + fz * 1.6, 1, S.y + .5); aim.set(S.x + fx * 1.2, S.y + .95, S.z + fz * 1.2); }
    else { const [back, up, A] = this.kind === 'high' ? [14, 7.5, 13] : this.kind === 'low' ? [4.3, 1.05, 14] : [6.2, 2.6, 15], b = back * near + S.speed * .03; put(S.x - fx * b, S.z - fz * b, up, S.y + up * (S.air ? .8 : .5)); const rise = Math.max(on.height(S.x + fx * A, S.z + fz * A) + 1, eye.y + (chest - .55 - eye.y) / b * (b + A)); aim.set(S.x + fx * A, rise, S.z + fz * A); }
    this.hid = (this.kind === 'front' || this.kind === 'side') && this.hidden(eye.x, eye.z, S.x, S.z) ? this.hid + dt : 0; return { cut, fixed: false, lens: { high: 46, chase: 56, low: 64, front: 46, side: 48 }[this.kind] + (this.kind === 'front' || this.kind === 'side' ? 0 : Math.min(10, S.speed * .3)) };
  }
}
