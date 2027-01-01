// Amos the Moose, who meets people at the base and walks about there. One smooth surface to each part, turned at its joint.
import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three';
import { cone, egg, join, nets } from './figure.js';
import { col, Mold, solid } from './mold.js';
const { abs, sin, cos, PI, hypot, atan2, min, max } = Math, wrap = a => a - Math.round(a / (2 * PI)) * 2 * PI, ease = (dt, s) => 1 - Math.exp(-dt / s), mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), step = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const FUR = col('#7a5232'), PALE = col('#c09a70'), HOOF = col('#1c1613'), HORN = col('#cdb288'), BLUE = col('#1f55a8'), WHITE = col('#eef1f4');
const UP = 1.52, SHOULDER = [.29, 1.40, 0], HIP = [.15, .80, 0];

// Facing -z, standing on 0, in metres
const torso = (X, y, z) => { const x = abs(X); let t = egg(x, y, z, 0, 1.06, -.01, .36, .44, .32); t = join(t, egg(x, y, z, 0, 1.38, .01, .31, .20, .24), .14); t = join(t, egg(x, y, z, 0, 1.47, .08, .20, .14, .17), .10); t = join(t, egg(x, y, z, .10, .80, .01, .20, .18, .22), .12); return join(t, egg(x, y, z, 0, .93, .33, .06, .09, .06), .04); };
const head = (X, y, z) => { const x = abs(X); let t = cone(x, y, z, [0, 1.44, .02], [0, 1.72, -.02], .165, .150); t = join(t, egg(x, y, z, 0, 1.81, -.04, .185, .185, .205), .08); t = join(t, cone(x, y, z, [0, 1.76, -.18], [0, 1.67, -.42], .120, .128), .10); t = join(t, egg(x, y, z, .05, 1.655, -.47, .095, .100, .105), .06); t = join(t, egg(x, y, z, 0, 1.565, -.40, .085, .045, .11), .03); t = join(t, cone(x, y, z, [0, 1.55, -.19], [0, 1.40, -.215], .050, .026), .05); return join(t, max(cone(x, y, z, [.15, 1.92, .03], [.34, 1.965, .05], .055, .018), -.4), .03); };
const TINES = [[.33, 2.26, .31, 2.42], [.43, 2.32, .42, 2.50], [.53, 2.31, .56, 2.49], [.61, 2.25, .69, 2.39], [.63, 2.15, .755, 2.22]];
const horns = (X, y, z) => { const x = abs(X), k = z - .05 + (x - .3) * .16; let t = cone(x, y, z, [.09, 1.94, .02], [.31, 2.10, .04], .036, .044); t = join(t, egg(x, y, k, .47, 2.19, 0, .195, .145, .036), .05); for (const [a, b, c, d] of TINES) t = join(t, cone(x, y, k, [a, b, 0], [c, d, -.02], .034, .013), .03); return t; };
const arm = (x, y, z) => { let t = cone(x, y, z, SHOULDER, [.44, 1.12, -.01], .108, .090); t = join(t, cone(x, y, z, [.44, 1.12, -.01], [.49, .90, -.06], .090, .078), .04); return join(t, egg(x, y, z, .50, .80, -.08, .088, .098, .100), .015); };
const leg = (x, y, z) => { let t = cone(x, y, z, HIP, [.17, .44, -.01], .155, .118); t = join(t, cone(x, y, z, [.17, .44, -.01], [.17, .16, .01], .112, .118), .04); return max(join(t, egg(x, y, z, .17, .065, -.05, .130, .095, .200), .015), .008 - y); };
const scarf = (x, y, z) => { const t = hypot(hypot(x, z * 1.04) - .200, (y - 1.535 - z * .10) * .8) - .056; return join(t, cone(x, y, z, [.09, 1.51, -.235], [.13, 1.16, -.345], .050, .058), .03); };

function part(f, lo, hi, size, paint, at = [0, 0, 0]) {
  const [P, I] = nets(f, lo, hi, size), n = P.length / 3, N = [], C = [], K = [], e = .006; for (let i = 0; i < n; i++) { const [x, y, z] = P.slice(i * 3, i * 3 + 3), g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1; N.push(...g.map(q => q / l)); C.push(...paint(x, y, z), 0); K.push(0, y, 0); P[i * 3] -= at[0]; P[i * 3 + 1] -= at[1]; P[i * 3 + 2] -= at[2]; }
  const o = new BufferGeometry(); for (const [k, a, m] of [['position', P, 3], ['normal', N, 3], ['aC', C, 4], ['aK', K, 3]]) o.setAttribute(k, new BufferAttribute(new Float32Array(a), m)); o.setIndex(I); return o;
}
/** His antlers, for somebody else's head: over 0, with the middle of the head at 1.81 */
export const antlers = () => new Mesh(part(horns, [-.84, 1.86, -.14], [.84, 2.58, .22], .022, (x, y) => mix(HORN, WHITE, .35 * step(2.25, 2.5, y))), solid());
export const HELLO = ['Welcome to Sugarloaf! I’m Amos.', 'You’re back! The snow missed you.', 'There you are. Ready for another?', 'Hello again! Same mountain. I checked.'];
const cold = c => c.temp !== null && c.temp < -5;
export const AMOS = { name: 'Amos', lines: [
  'Fifteen lifts. Pick any one you like.', 'The snowfields are up above the trees. Timberline goes there.', 'That’s the Bigelow Range across the valley. I have cousins there.', 'Tote Road starts by the summit and takes its time. So do I.', 'Haywire has the big ramps. I just watch.',
  'A moose can run 55 kilometres an hour. I’m pacing myself.', 'I’d ride the chair, but the bar won’t close over the antlers.', 'I fit through the lodge door if I go in sideways.', 'If you get lost, ski down. That’s where I am.',
  [cold, '{temp} at the summit. I came dressed for it.'], [c => c.snowing, 'It’s snowing! On my antlers! Again!'], [c => c.night, 'Dark out. Moose are very good at dark.'], [c => c.stars || c.night && c.clear, 'Look up. Then look where you’re going.'], [c => c.wind > 35, '{wind} kilometres an hour of wind. Good thing I’m heavy.'], [c => c.falls > 3, 'I saw a few of those falls. Very snowy. Well done.'],
] };

export class Amos extends Group {
  /** `core`: the ground. `home`: the middle of where he walks. */
  constructor(core, home, lifts) {
    super(); this.core = core; this.home = home; this.lifts = lifts; const mat = solid(), put = (g, at, into = this) => { const o = new Group(); o.position.set(...at); o.add(new Mesh(g, mat)); into.add(o); return o; };
    this.body = new Group(); this.add(this.body);
    put(part(torso, [-.42, .55, -.40], [.42, 1.68, .44], .026, (x, y, z) => mix(FUR, PALE, .55 * step(-.12, -.26, z) * step(1.38, 1.15, y) * step(.26, .12, abs(x)))), [0, 0, 0], this.body);
    this.head = put(part(head, [-.42, 1.30, -.64], [.42, 2.06, .24], .020, (x, y, z) => mix(FUR, PALE, .85 * step(-.26, -.40, z)), [0, UP, 0]), [0, UP, 0], this.body); this.head.add(new Mesh(part(horns, [-.84, 1.86, -.14], [.84, 2.58, .22], .018, (x, y) => mix(HORN, WHITE, .35 * step(2.25, 2.5, y)), [0, UP, 0]), mat));
    put(part(scarf, [-.34, 1.04, -.46], [.34, 1.68, .34], .018, (x, y, z) => (y < 1.44 ? (y * 9 % 1 + 1) % 1 : (atan2(x, z) / PI * 4 % 1 + 1) % 1) > .5 ? BLUE : WHITE), [0, 0, 0], this.body);
    const m = new Mold().at({ x: 0, y: 0, z: 0, dx: 0, dz: 1, v: 0, cap: 0 }); for (const s of [-1, 1]) { m.ball([s * .092, 1.868 - UP, -.196], .046, WHITE); m.ball([s * .096, 1.868 - UP, -.226], .026, HOOF); m.ball([s * .060, 1.700 - UP, -.565], .021, HOOF); } this.head.add(new Mesh(m.done(), mat));
    const A = part(arm, [.14, .66, -.22], [.64, 1.56, .16], .022, (x, y) => mix(HOOF, FUR, step(.855, .885, y)), SHOULDER), L = part(leg, [-.04, -.03, -.30], [.36, 1.0, .20], .024, (x, y) => mix(HOOF, FUR, step(.135, .165, y)), HIP);
    this.arms = [-1, 1].map(s => { const o = put(A, [s * SHOULDER[0], SHOULDER[1], 0], this.body); o.scale.x = s; return o; }); this.legs = [-1, 1].map(s => { const o = put(L, [s * HIP[0], HIP[1], 0], this.body); o.scale.x = s; return o; });
    this.traverse(o => { o.frustumCulled = false; }); Object.assign(this, { x: home.x + 6, z: home.z + 4, y: 0, v: 'amos', size: 1.27, sit: 0, act: 0, till: 0, most: 5, yaw: 0, go: 0, gait: 0, wave: 0, waving: 0, wait: 2, to: null, met: 0, greeted: -99 }); this.y = core.height(this.x, this.z); this.seed = .37; this.visible = false;
  }
  rnd() { this.seed = (this.seed * 16807.13 + .1731) % 1; return this.seed; }
  /** Snow with room to stand on: no building, road, woods or lift */
  open(x, z) { const g = this.core.cover[0], at = (Math.round((z - g.z0) / g.step)) * g.n + Math.round((x - g.x0) / g.step); if (g.kind[at] || (g.wood[at] >> 4) > 3 || this.core.snow(x, z) < .6 || hypot(x - this.home.x, z - this.home.z) > 58) return false; return !this.core.map.lifts.some(l => hypot(l.a[0] - x, l.a[1] - z) < 7) && !this.lifts.all.some(l => l.P?.some(p => hypot(p[0] - x, p[2] - z) < 1.6)); }
  clear(x, z, X, Z) { const l = hypot(X - x, Z - z), n = Math.ceil(l / 1.5); for (let i = 1; i <= n; i++) if (!this.open(x + (X - x) * i / n, z + (Z - z) * i / n)) return false; return true; }
  /** Comes up to someone who has just arrived, a little to one side of where they are looking */
  meet(S, way) { let best = null; for (const [a, l] of [[.34, 4.4], [-.34, 4.4], [.6, 4], [-.6, 4], [0, 5], [1, 4], [-1, 4], [2, 4], [-2, 4]]) { const x = S.x + sin(way + a) * l, z = S.z - cos(way + a) * l; if (this.open(x, z)) { best = [x, z]; break; } } if (best) [this.x, this.z] = best; this.to = null; this.wait = 9; this.go = 0; this.yaw = atan2(S.x - this.x, -(S.z - this.z)); this.waving = 3.4; this.greeted = 0; this.told = []; return HELLO[this.met++ % HELLO.length]; }
  tick(dt, t, S) {
    const far = hypot(S.x - this.x, S.z - this.z); this.visible = far < 700; if (!this.visible) return; if (this.till && t > this.till) this.act = this.till = 0; this.greeted += dt; const near = far < 7 && abs(S.y - this.y) < 3, still = near && S.speed < 4 || this.act === 1 || this.waving > 0;
    if (far < 14 && far > 2 && S.speed > 1 && this.greeted > 30) { this.waving = 2.2; this.greeted = 0; }
    // Out of the way of anyone coming through
    if (far < 1.25 && far > .01) { const k = (1.25 - far) * ease(dt, .08), x = this.x + (this.x - S.x) / far * k, z = this.z + (this.z - S.z) / far * k; if (this.open(x, z)) { this.x = x; this.z = z; } }
    let want = 0, turn = this.yaw; if (still) turn = atan2(S.x - this.x, -(S.z - this.z)); else if (this.to) { const dx = this.to[0] - this.x, dz = this.to[1] - this.z, l = hypot(dx, dz); turn = atan2(dx, -dz); if (l < .5) { this.to = null; this.wait = 3 + 7 * this.rnd(); } else want = abs(wrap(turn - this.yaw)) < .7 ? 1 : .15; } else if ((this.wait -= dt) < 0) { for (let i = 0; i < 12 && !this.to; i++) { const a = this.rnd() * 2 * PI, l = 8 + 26 * this.rnd(), x = this.x + sin(a) * l, z = this.z - cos(a) * l; if (this.clear(this.x, this.z, x, z)) this.to = [x, z]; } if (!this.to) this.wait = 2; }
    this.waving = max(0, this.waving - dt); this.wave += ((this.waving > 0) - this.wave) * ease(dt, .16); this.go += (want - this.go) * ease(dt, .25); this.yaw += wrap(turn - this.yaw) * ease(dt, still ? .22 : .5); const v = 1.15 * this.go; this.x += sin(this.yaw) * v * dt; this.z -= cos(this.yaw) * v * dt; this.gait += v * dt * 2 * PI / 1.35; this.y = this.core.height(this.x, this.z);
    const p = this.gait, g = this.go, b = sin(t * 1.6) * (1 - g), look = still ? .10 * sin(t * .8) : .35 * sin(t * .45) * (1 - .6 * g); this.position.set(this.x, this.y, this.z); this.rotation.y = -this.yaw; this.body.position.y = -.02 + .028 * abs(cos(p)) * g + .006 * b; this.body.rotation.z = .055 * sin(p) * g + .03 * this.wave * sin(t * 4.5); this.body.rotation.x = -.04 * g; this.head.rotation.set((this.act === 1 ? .07 * sin(t * 9) : .02 * b) + .05 * g, look, .05 * sin(t * .7));
    this.legs.forEach((o, i) => { o.rotation.x = .50 * sin(p + i * PI) * g; }); this.arms.forEach((o, i) => { const s = i ? 1 : -1, w = i ? this.wave : 0, say = this.act === 1 && !w ? .30 + .22 * sin(t * 5 + i * 2) : 0; o.rotation.set(-.42 * sin(p + i * PI) * g * (1 - w) + say, 0, s * (.05 + .03 * b + w * (2.25 + .34 * sin(t * 9)))); });
  }
}
