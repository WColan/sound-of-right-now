// Getting on a lift and off it again: where somebody is, from waiting in line to sitting down, and from standing up to being clear of the chairs.
// Places are metres to the right of the lift's own line and metres up it, from the foot when getting on and from the top when getting off.
const { abs, exp, log, max, min, PI, sin, cos } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = u => (u = clamp(u), u * u * (3 - 2 * u));
/** How fast people slide up to where they get on, how fast a chair goes by there where it comes off the rope, and how fast people leave at the top */
export const WALK = 1.7, CRAWL = 1.3, LEAVE = 3.4, GLIDE = 3;
/** Half the width of what people sit on */
export const wide = seats => .12 + .24 * seats;
/** What a lift asks of them: the line waited behind, clear of the chairs coming round, where the chair is met, how long before it does they set off, and how far short of the end they stand up */
export function plan({ W, seats, kind, fast, speed }) { const half = kind === 'chair' ? wide(seats) : .6, line = W + half + .6, load = fast ? 2.5 : 1.2, walk = (line + load) / WALK, wait = max(1.2, 8.6 / (fast ? CRAWL : speed) - walk); return { W, half, line, load, walk, start: -walk - wait, leave: kind === 'chair' ? 1.6 : 1, clear: W + half + .7 }; }
/** Getting on. `t`: seconds until the chair is met, less than nothing before. `s`: how far up its chair is. `e`: their place on it, right of its middle. `lane`: where they wait, and `row` how many are in front. Gives a, s and how much they are sitting. */
export function on(p, t, s, e, lane = p.W + e, row = 0) {
  const from = -p.line - 1.9 * row, u = ease((t - p.start + row) / (p.walk + row)), d = s - p.load, k = .2, past = d / k > 30 ? d : k * log(1 + exp(d / k));
  return { a: lane + (p.W + e - lane) * ease(u * 1.5), s: from + (p.load - from) * u + past * u, sit: ease((t + .14) / .5) };
}
/** Getting off: stands up, goes straight on faster than the chair does, and turns to `o.to` once clear of it. `o`: a, s, v, h (which way, 0 straight on), sit. True when they are on their own. */
export function off(p, o, dt) {
  const clear = o.s > p.clear; o.sit = max(0, (o.sit ?? 1) - dt / .55); o.v += clamp((clear ? GLIDE : LEAVE) - o.v, -2.5 * dt, 4.2 * dt); if (o.s > p.clear - 1.2) { const d = (o.to ?? 0) - (o.h ?? 0); o.h = (o.h ?? 0) + clamp(d * 3, -1.3, 1.3) * dt; } else o.h ??= 0;
  o.a += sin(o.h) * o.v * dt; o.s += cos(o.h) * o.v * dt; o.t = (o.t ?? 0) + dt; return clear && abs((o.to ?? 0) - o.h) < .12 && o.v < GLIDE + .15 || o.t > 9;
}
/** How a lift whose chairs come off the rope really goes: `V` on the rope, slow through both ends, and from the one to the other in `secs`. Turns an even count into how far round a chair is, so that everything can go on counting evenly. */
export class Pace {
  constructor(len, arc, secs, ends = 12) {
    const all = 2 * (len + arc), N = Math.ceil(all), step = all / N, slow = p => { p %= all; const a = max(0, min(p - ends, all - arc - ends - p)), b = max(0, abs(p - len - arc / 2) - arc / 2 - ends); return min(a, b); }, go = (p, V) => min(V, Math.sqrt(CRAWL * CRAWL + 2 * 1.2 * slow(p))), time = (V, n) => { let t = 0; for (let i = 0; i < n; i++) t += step / go((i + .5) * step, V); return t; };
    let V = len / secs; for (let i = 0; i < 30; i++) V *= time(V, Math.round(len / step)) / secs; this.V = V; this.all = all; this.step = step; this.T = new Float64Array(N + 1); for (let i = 0; i < N; i++) this.T[i + 1] = this.T[i] + V * step / go((i + .5) * step, V); this.loop = this.T[N];
  }
  /** How far round, from an even count, and the other way */
  at(h) { const { T, step } = this; let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] > h) b = m; else a = m; } return (a + (h - T[a]) / (T[b] - T[a])) * step; }
  of(p) { const q = clamp(p / this.step, 0, this.T.length - 1.001), i = Math.floor(q); return this.T[i] + (this.T[i + 1] - this.T[i]) * (q - i); }
}
/** How far outside a box a place is, less than nothing inside it */
export const outside = (x, z, [cx, cz, hx, hz]) => { const a = abs(x - cx) - hx, b = abs(z - cz) - hz; return a > 0 && b > 0 ? Math.hypot(a, b) : max(a, b); };
export const turned = a => a - Math.round(a / (2 * PI)) * 2 * PI;
