// Wild animals and birds on the mountain. There are never many: a few at a time, somewhere ahead, where and when their kind would be.
import { Group, Vector3 } from 'three';
import { Animal } from './animals.js';
import { BIRDS, Flock } from './birds.js';
import { clear } from './resort.js';
const { sin, cos, abs, min, max, hypot, atan2, exp, PI, random } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), wrap = a => a - Math.round(a / (2 * PI)) * 2 * PI, some = ([a, b]) => a + (b - a) * random();

/**
 * `often`: how likely by day, in the half light, and at night. `high`: metres it keeps between. `n`: how many together. `shy`: metres from the village.
 * `wary`, `flight`: how near someone is when it looks up, and when it goes. `run`: metres a second. `tall`: metres, for how far off it can be made out.
 */
export const BEASTS = {
  deer: { name: 'Deer', often: [.9, 1.5, .8], high: [0, 900], n: [2, 4], shy: 140, wary: 52, flight: 27, run: 9.5, size: [.9, 1.08], tall: 1.3 },
  moose: { name: 'Moose', often: [.75, 1, .6], high: [0, 1080], n: [1, 2], shy: 260, wary: 42, flight: 15, run: 6, size: [.9, 1.06], tall: 2 },
  hare: { name: 'Hare', often: [.45, 1, 1], high: [0, 1250], n: [1, 1], shy: 60, wary: 16, flight: 9, run: 8, size: [.95, 1.15], tall: .45 },
  fox: { name: 'Fox', often: [.55, .9, .9], high: [0, 1250], n: [1, 1], shy: 60, wary: 42, flight: 21, run: 8.5, size: [.95, 1.1], tall: .6 },
  coyote: { name: 'Coyote', often: [.2, .6, .7], high: [0, 1100], n: [1, 2], shy: 300, wary: 62, flight: 34, run: 9, size: [1.32, 1.5], tall: .85, as: 'fox' },
  bear: { name: 'Black bear', often: [.8, .9, .5], high: [0, 1100], n: [1, 1], shy: 350, wary: 60, flight: 30, run: 7, size: [.95, 1.2], tall: 1 },
};
export const FLYERS = {
  raven: { name: 'Raven', often: [1.3, .6, 0], high: [450, 1400], n: [1, 2], way: 'soar', up: [14, 34], wide: [22, 42], speed: 9.5, tall: 1.1 },
  eagle: { name: 'Bald eagle', often: [.35, .1, 0], high: [300, 1100], n: [1, 1], way: 'soar', up: [30, 58], wide: [45, 75], speed: 12, tall: 1.8 },
  bunting: { name: 'Snow buntings', often: [.6, .2, 0], high: [1000, 1400], n: [12, 20], way: 'flock', up: [3, 9], wide: [22, 36], speed: 11, tall: .5 },
  chickadee: { name: 'Chickadees', often: [1.5, .5, 0], high: [0, 1100], n: [4, 7], way: 'perch', stay: [1.5, 6], flight: 3.5, at: [.35, .8], speed: 6, tall: .22 },
  jay: { name: 'Blue jay', often: [.9, .4, 0], high: [0, 850], n: [1, 2], way: 'perch', stay: [8, 24], flight: 13, at: [.93, .99], speed: 9, tall: .36 },
  canada: { name: 'Canada jay', often: [.8, .4, 0], high: [700, 1200], n: [1, 3], way: 'perch', stay: [5, 15], flight: 2.5, at: [.45, .95], speed: 7, tall: .36, bold: true },
  grouse: { name: 'Ruffed grouse', often: [.5, .7, .1], high: [0, 1000], n: [1, 1], way: 'ground', flight: 9, speed: 14, tall: .45 },
  owl: { name: 'Barred owl', often: [0, .6, 1.4], high: [0, 950], n: [1, 1], way: 'perch', stay: [40, 90], flight: 11, at: [.55, .75], speed: 8, tall: .6 },
};
/** Black bears in Maine sleep from about December to early April. A few days' thaw can bring one out, and now and then one just gets up. */
export const awake = (month, temp) => month >= 3 && month <= 10 ? 1 : temp > 3 ? .22 : .07;
/** Young bulls may keep their antlers into January, older ones drop them in December. New ones are full grown by September. */
export const antlers = month => month >= 8 && month <= 10 ? .5 : month === 11 ? .35 : month === 0 ? .18 : 0;
/** How likely each kind is here and now. c: alt (the Sun, degrees), high (metres), month (0 to 11), temp, wind (metres a second), wet (rain or snow falling, 0 to 1), base (metres from the village) */
export function odds(kinds, c) {
  const day = clamp((c.alt + 1) / 8), night = clamp((-c.alt - 5) / 5), dusk = (1 - day) * (1 - night), o = {};
  for (const [k, b] of Object.entries(kinds)) { let w = b.often[0] * day + b.often[1] * dusk + b.often[2] * night; if (c.high < b.high[0] || c.high > b.high[1] || c.base < (b.shy ?? 0)) w = 0; if (k === 'bear') w *= awake(c.month, c.temp); if (b.way === 'soar') w *= clamp(1.5 - c.wet * 2) * clamp((22 - c.wind) / 8); else if (b.way) w *= clamp((18 - c.wind) / 8) * (1 - .5 * c.wet); if (k === 'chickadee' && c.temp < -22) w *= .5; if (w > 0) o[k] = w; } return o;
}
/** One of them, by how likely each is. r: 0 to 1 */
export function pick(o, r) { let s = Object.values(o).reduce((a, b) => a + b, 0) * r; for (const [k, w] of Object.entries(o)) if ((s -= w) < 0) return k; return Object.keys(o).at(-1); }

/** Most at once, and seconds between one leaving and the next */
const HERDS = 2, FLIGHTS = 3, REST = [10, 34], GAP = [5, 16], LOST = 300, BASE = [384, -2306];
export class Wild extends Group {
  constructor(core, gl, cam, scene) {
    super(); this.core = core; this.herds = []; this.flights = []; this.wait = 5; this.pause = 2; this.last = []; this.lately = []; this.birds = Object.fromEntries(Object.entries(FLYERS).map(([k, b]) => [k, new Flock(k, b.n[1] + 4)])); this.add(...Object.values(this.birds));
    const shapes = ['moose', 'bull', 'bear'].map(k => new Animal(k, 'snow')); for (const x of [...shapes, ...Object.values(this.birds)]) { x.visible = true; this.add(x); } gl.compile(this, cam, scene); shapes.forEach(x => this.remove(x)); for (const f of Object.values(this.birds)) f.visible = false; this.kept = shapes[0].material; this.built = core.map.buildings.map(b => [b[2][0], b[2][1]]);
  }
  clear() { for (const h of this.herds) this.drop(h); this.herds = []; this.flights = []; this.wait = 5; this.pause = 2; }
  drop(h) { for (const a of h.all) { this.remove(a); a.material.dispose(); } }
  /** What it is like at a place */
  here(x, z, c) { return { ...c, high: this.core.height(x, z), base: hypot(x - BASE[0], z - BASE[1]) }; }
  /** Somewhere ahead, mostly beside a trail where it can be seen from */
  site(S, way, near, far) {
    const { core } = this, v = hypot(S.vx, S.vz), to = v > 3 ? atan2(S.vx, -S.vz) : way, a = to + (random() + random() - 1) * (v > 3 ? 1 : 1.5), l = near + (far - near) * random(); let x = S.x + sin(a) * l, z = S.z - cos(a) * l;
    const t = core.near(x, z); if (t.out < 70 && random() < .85) { const m = core.spot(t.lane, t.d, 0), side = (t.u < 0 ? -1 : 1) * (m.half + 1 + 5 * random()); x = m.x - m.wz * side; z = m.z + m.wx * side; t.half = m.half; } return { x, z, lane: t.lane, d: t.d, u: t.u };
  }
  /** Is there room to walk from one place to another? Metres to whatever is nearest on the way. */
  room(x, z, X, Z) { const l = hypot(X - x, Z - z), n = max(1, Math.ceil(l / 1.6)); let least = 9; for (let i = 1; i <= n && least > .4; i++) least = min(least, this.core.room(x + (X - x) * i / n, z + (Z - z) * i / n)); return least; }
  open(x, z, folks) { return this.core.room(x, z) > .9 && !this.built.some(b => hypot(b[0] - x, b[1] - z) < 32) && !folks.some(f => hypot(f.x - x, f.z - z) < 24); }

  // ---- On foot
  herd(S, way, eye, c, folks) {
    const at = this.site(S, way, 85 + min(70, S.speed * 4), 210), far = hypot(at.x - S.x, at.z - S.z); if (far < 80 || far > LOST - 40 || !this.open(at.x, at.z, folks)) return false; const y = this.core.height(at.x, at.z), o = odds(BEASTS, this.here(at.x, at.z, c)); for (const k of this.last) if (o[k]) o[k] *= .3; const kind = pick(o, random()); if (!kind) return false;
    if (!clear(this.core.height, [eye.x, eye.y, eye.z], [at.x, y + 1, at.z]) && random() < .8) return false; this.bring(kind, at, c); return true;
  }
  /** Puts some down at a place */
  bring(kind, at, c) {
    const b = BEASTS[kind], n = Math.round(some([b.n[0] - .49, b.n[1] + .49])), h = { kind, b, all: [], age: 0, lane: at.lane, d: at.d }, yaw = random() * 6.28; this.last = [kind, ...this.last].slice(0, 2);
    for (let i = 0; i < n; i++) {
      let x = at.x, z = at.z; if (i) for (let j = 0; j < 8; j++) { const q = random() * 6.28, r = 2.5 + 5 * random(), X = at.x + sin(q) * r * b.tall, Z = at.z - cos(q) * r * b.tall; if (this.core.room(X, Z) > .7 && h.all.every(o => hypot(o.position.x - X, o.position.z - Z) > 1.6 * b.tall)) { x = X; z = Z; break; } } if (i && x === at.x) continue;
      const young = i && (kind === 'moose' || kind === 'deer' && i > 1 && random() < .6), size = some(b.size) * (young ? kind === 'moose' ? .66 : .74 : 1), rig = kind === 'moose' && !young && n === 1 && random() < antlers(c.month) * 1.6 ? 'bull' : b.as ?? kind, a = new Animal(rig, 'snow', rig === 'bull' ? 'bull' : kind, kind === 'bear' ? .5 : 1); a.scale.setScalar(size);
      Object.assign(a, { size, turn: yaw + (random() - .5) * 2, mood: 'stay', wait: some([2, 9]), want: { sit: 0, lie: 0, down: +(random() < .6) }, show: 0, way: [], visible: true }); a.position.set(x, 0, z); h.all.push(a); this.add(a);
    } this.herds.push(h); return h;
  }
  /** Away from someone, by whichever way has room to run, and into the woods if they are near */
  bolt(a, S) { const P = a.position, o = atan2(P.x - S.x, -(P.z - S.z)); let best = o, most = -9; for (const q of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.5, -1.5]) { const r = min(1.6, this.room(P.x, P.z, P.x + sin(o + q) * 18, P.z - cos(o + q) * 18)) - abs(q) * .45 + .9 * (this.core.near(P.x + sin(o + q) * 34, P.z - cos(o + q) * 34).out > 3); if (r > most) { most = r; best = o + q; } } return best; }
  alarm(h, S) { for (const a of h.all) if (a.mood !== 'flee') { a.mood = 'flee'; a.hold = random() * .35; a.head = this.bolt(a, S); a.again = .8; a.want = { sit: 0, lie: 0, down: 0 }; } h.fled = 0; }
  /** What one does next when nobody is near: mostly eat and look about, sometimes go on, and now and then cross the trail */
  next(h, a, calm) {
    const r = random(), P = a.position, k = h.kind; a.mood = 'stay'; a.wait = some([5, 16]); a.want = { sit: 0, lie: 0, down: 0 };
    if (r < .42) { let X, Z; if (calm && r < .20) { const t = this.core.near(P.x, P.z); if (t.out < 12) { const m = this.core.spot(t.lane, t.d, 0), side = (t.u < 0 ? 1 : -1) * (m.half + 3); X = m.x - m.wz * side; Z = m.z + m.wx * side; } } if (X === undefined) { const q = a.turn + (random() - .5) * 2.4, l = some([3, 11]); X = P.x + sin(q) * l; Z = P.z - cos(q) * l; } if (hypot(X - P.x, Z - P.z) < 70 && this.room(P.x, P.z, X, Z) > .45) { a.way = [[X, Z]]; a.mood = 'walk'; return; } }
    if (k === 'fox' || k === 'coyote') r < .7 ? a.want.sit = 1 : a.want.down = 1; else if (k === 'hare') r < .7 ? a.want.down = 1 : a.want.sit = 1; else if (r < .85) a.want.down = 1;
  }
  walkers(dt, t, S, heading) {
    for (const h of [...this.herds]) {
      h.age += dt; let near = 1e9, seen = false; for (const a of h.all) { const P = a.position; near = min(near, hypot(P.x - S.x, P.z - S.z, (P.y - S.y) * 1.6)); } const { b } = h, calm = near > 62, rush = clamp(S.speed / 14, .75, 1.25);
      if (h.fled === undefined && near < b.flight * rush) this.alarm(h, S); else if (h.fled !== undefined) { h.fled += dt; if (h.fled > 3 && near > b.wary * 1.5) { h.fled = undefined; for (const a of h.all) { a.mood = 'stay'; a.wait = some([3, 8]); } } } const alert = h.fled === undefined && near < b.wary * rush;
      for (const a of h.all) {
        const { k, size } = a, P = a.position, w = a.want, flee = a.mood === 'flee', hare = a.name === 'hare', to = (key, x, s) => { a[key] += (x - a[key]) * (1 - exp(-dt / s)); }; let speed = 0, go = null;
        if (alert) { if (a.mood === 'walk' && near < b.wary * .8) a.mood = 'stay'; w.down = 0; w.sit = 0; a.wait = max(a.wait, 2.5); } else if (a.mood === 'stay' && (a.wait -= dt) < 0) this.next(h, a, calm);
        if (flee && (a.hold -= dt) < 0) { if ((a.again -= dt) < 0) { a.again = .7; if (this.room(P.x, P.z, P.x + sin(a.head) * 9, P.z - cos(a.head) * 9) < .6 || near < 14) a.head = this.bolt(a, S); } go = a.head; speed = b.run; }
        else if (a.mood === 'walk' && a.way.length) { const [x, z] = a.way[0], l = hypot(x - P.x, z - P.z); go = atan2(x - P.x, -(z - P.z)); speed = k.pace * size * clamp(l / .6, .3, 1); if (l < .3) { a.way = []; this.next(h, a, calm); } }
        if (go !== null) { const d = wrap(go - a.turn), m = (flee ? 5 : 1.7) * dt; a.turn += clamp(d, -m, m); speed *= max(.15, cos(d)) * clamp(1 - max(a.sit, a.lie) * 1.6); } a.speed = (a.speed ?? 0) + (speed - (a.speed ?? 0)) * (1 - exp(-dt / (flee ? .45 : .2)));
        const v = a.speed, push = hare ? v * (max(0, sin(a.phase)) * PI * .5 * .9 + .1) : v, fx = sin(a.turn), fz = -cos(a.turn); P.x += fx * push * dt; P.z += fz * push * dt; to('go', v > .08 ? 1 : 0, .16); const beat = min(v / (k.stride * size) * (hare ? .7 : 1), hare ? 2.8 : 2.3 / size ** .5); a.phase = v > .08 ? (a.phase + dt * beat * 6.28) % (2 * PI) : a.phase * exp(-dt / .12);
        // Galloping: up and forward, down and forward
        const leap = hare ? 0 : clamp((v - k.pace * size * 2) / 4) * (a.name === 'deer' ? 1 : a.name === 'moose' || a.name === 'bull' ? .25 : .45), air = leap * max(0, sin(a.phase)) * .42 * size;
        to('sit', w.sit, .45); to('lie', w.lie, .9); to('down', w.down, .55); const g = Math.floor(t / 3.3 + a.seed), look = sin(g * 12.9898) * 43758.5 % 1, face = wrap(atan2(S.x - P.x, -(S.z - P.z)) - a.turn); to('yaw', a.down > .5 || flee ? 0 : alert ? clamp(face, -1.3, 1.3) : look * .85 * (1 - a.go * .7), .3); to('nod', a.down > .5 ? .05 * sin(t * 6 + a.seed) : alert ? -.05 : .06 * look, .3); to('tail', flee ? 6 : alert ? 1 : 0, .3); if (alert && abs(face) > 1.3 && a.mood === 'stay') a.turn += clamp(face, -.5, .5) * dt;
        const L = (k.body[0][2] - k.body[1][2]) * size, h0 = this.core.height(P.x + fx * L * .5, P.z + fz * L * .5), h1 = this.core.height(P.x - fx * L * .5, P.z - fz * L * .5), sink = min(this.core.deep(P.x, P.z) * .5, k.legs[0][0][1] * size * .28); P.y = (h0 + h1) / 2 - .008 - sink * (1 - .5 * leap) + air; a.rotation.set(atan2(h0 - h1, L) + leap * .22 * cos(a.phase), -a.turn, 0);
        const far = hypot(P.x - S.x, P.z - S.z), hid = flee && far > 70 && this.core.room(P.x, P.z) < 2.2; a.gone ||= hid && random() < dt * .5; a.show = clamp(a.show + (a.gone ? -dt / .8 : dt / 2.2)); a.material.uniforms.uShow.value = a.show; if (far < 220) a.pose(t); const ahead = abs(wrap(atan2(P.x - S.x, -(P.z - S.z)) - heading)) < 1.9; seen ||= far < LOST && !(a.gone && a.show <= 0) && (ahead || far < 140);
      }
      if (!seen || h.age > 240 && near > 150) { this.drop(h); this.herds.splice(this.herds.indexOf(h), 1); this.wait = max(this.wait, some(REST)); }
    }
  }

  // ---- In the air
  /** A tree to sit in near a place: where its foot is, and how tall */
  tree(x, z, r, not) { const a = this.core.trees(x, z, r); let best = null, most = -1; for (let i = 0; i < a.length; i += 7) { if (a[i + 5] >= 2 || a[i + 3] < 4.5) continue; if (not && hypot(a[i] - not.x, a[i + 2] - not.z) < 3) continue; const q = random(); if (q > most) { most = q; best = { x: a[i], y: a[i + 1], z: a[i + 2], h: a[i + 3], wide: a[i + 3] * (.85 + a[i + 4] * .4) * (a[i + 3] < 5 ? 1.7 : 1), bare: a[i + 5] === 1 }; } } return best; }
  /** A twig on it: near the top, or part way down and out along a bough, as wide as plants.js draws them. On a bare tree, close to the trunk, where the limbs are. */
  twig(b, T, S) { const u = some(b.at) * (T.bare ? .72 : 1), q = atan2(S.x - T.x, -(S.z - T.z)) + (random() - .5) * 2.6, r = T.bare ? .16 : .15 * max(0, 1 - u) ** .8 * T.wide + .03; return { x: T.x + sin(q) * r, y: T.y + T.h * u, z: T.z - cos(q) * r, tree: T }; }
  flight(S, way, eye, c, folks) {
    const v = hypot(S.vx, S.vz), to = v > 3 ? atan2(S.vx, -S.vz) : way, at = this.site(S, way, 28 + v * 2.5, 75 + v * 4), o = odds(FLYERS, this.here(at.x, at.z, c)); for (const f of this.flights) delete o[f.kind]; for (const k of this.lately) if (o[k]) o[k] *= .35; const kind = pick(o, random()); if (!kind) return false; const b = FLYERS[kind];
    if (b.way === 'soar' || b.way === 'flock') { const l = some([140, 260]), q = to + (random() - .5) * 1.5; at.x = S.x + sin(q) * l; at.z = S.z - cos(q) * l; if (b.way === 'flock' && this.core.height(at.x, at.z) < b.high[0] - 40) return false; } else if (b.way === 'ground' && (!this.open(at.x, at.z, folks) || hypot(at.x - S.x, at.z - S.z) < 30)) return false; return !!this.launch(kind, at, S);
  }
  launch(kind, at, S) {
    const b = FLYERS[kind], n = Math.round(some([b.n[0] - .49, b.n[1] + .49])), f = { kind, b, all: [], age: 0, x: at.x, z: at.z, life: some([70, 150]) }, blank = () => ({ yaw: random() * 6.28, pitch: 0, roll: 0, fold: 0, flap: 0, look: 0, nod: 0, seed: random() * 99, size: some([.94, 1.06]) });
    if (b.way === 'soar' || b.way === 'flock') { f.wide = some(b.wide); f.turn = random() < .5 ? 1 : -1; f.ang = random() * 6.28; f.up = some(b.up); f.y = this.core.height(at.x, at.z) + f.up; for (let i = 0; i < n; i++) f.all.push({ ...blank(), off: b.way === 'soar' ? i * 2.2 : (random() - .5) * .5, rise: b.way === 'soar' ? i * 7 : (random() - .5) * 3, side: (random() - .5) * 7 }); }
    else if (b.way === 'ground') f.all.push({ ...blank(), x: at.x, z: at.z, y: this.core.height(at.x, at.z) + BIRDS[kind].girth * 1.3, fold: 1, pitch: .25, mood: 'sit' });
    else { const T = this.tree(at.x, at.z, 16); if (!T) return null; for (let i = 0; i < n; i++) { const p = this.twig(b, i ? this.tree(T.x, T.z, 9) ?? T : T, S), q = { ...blank(), ...p, fold: 1, pitch: kind === 'owl' ? 1.15 : .65, mood: 'sit', wait: some(b.stay) }; q.yaw = atan2(S.x - p.x, -(S.z - p.z)) + (random() - .5) * 2; f.all.push(q); } }
    this.lately = [kind, ...this.lately].slice(0, 2); this.flights.push(f); return f;
  }
  /** From one place to another, in an arc */
  off(q, p, speed, drop = 0) { const l = hypot(p.x - q.x, p.y - q.y, p.z - q.z); Object.assign(q, { mood: 'fly', from: { x: q.x, y: q.y, z: q.z }, to: p, u: 0, time: l / speed + .25, arc: drop ? -drop : min(2.2, l * .10), long: l }); }
  flyers(dt, t, S) {
    for (const f of Object.values(this.birds)) f.begin();
    for (const f of [...this.flights]) {
      const { b, kind } = f, k = BIRDS[kind]; f.age += dt; let near = 1e9;
      if (b.way === 'soar' || b.way === 'flock') {
        const flock = b.way === 'flock', done = f.age > f.life; if (done) { f.x += sin(f.out ??= random() * 6.28) * b.speed * dt; f.z -= cos(f.out) * b.speed * dt; } else if (flock) { f.x += sin(f.age * .05 + f.ang) * 3 * dt; f.z += cos(f.age * .05 + f.ang) * 3 * dt; } if (!done && kind !== 'eagle') { const X = S.x - f.x, Z = S.z - f.z, l = hypot(X, Z) || 1, v = clamp((l - f.wide * .8) / 30) * 4 * dt; f.x += X / l * v; f.z += Z / l * v; } /* come over for a look */ f.ang += f.turn * b.speed / f.wide * dt; const ground = this.core.height(f.x, f.z); f.y += (ground + f.up + (flock ? 2.5 * sin(f.age * .5) : 6 * sin(f.age * .07)) - f.y) * (1 - exp(-dt / 3));
        for (const q of f.all) {
          const a = f.ang + q.off, r = f.wide * (1 + .12 * sin(f.age * .31 + q.seed)) + q.side, x = f.x + sin(a) * r, z = f.z - cos(a) * r; let y = f.y + q.rise + (flock ? sin(t * 1.7 + q.seed) * .7 : 2 * sin(t * .2 + q.seed)); y = max(y, this.core.height(x, z) + (flock ? 1.2 : 14)); if (q.x !== undefined && dt > 0) q.climb = (q.climb ?? 0) + (clamp((y - q.y) / dt / b.speed, -.5, .5) - (q.climb ?? 0)) * (1 - exp(-dt / .4)); q.x = x; q.y = y; q.z = z; q.yaw = a + f.turn * PI / 2; q.roll = -f.turn * (flock ? .5 : .32); q.pitch = q.climb ?? 0;
          const burst = flock ? .5 + .5 * sin(t * 3 + q.seed * 7) > .3 : sin(t * (kind === 'raven' ? .9 : .35) + q.seed) > .55; q.beat = (q.beat ?? 0) + ((burst ? 1 : 0) - (q.beat ?? 0)) * (1 - exp(-dt / .25)); q.flap = .10 + q.beat * .62 * sin(t * k.beat * 6.28 + q.seed); q.fold = flock ? .55 * (1 - q.beat) : 0; near = min(near, hypot(x - S.x, z - S.z));
        } if (near > (done ? 420 : 620)) f.over = true;
      } else {
        for (const q of f.all) {
          const d = hypot(q.x - S.x, (q.y - S.y) * .6, q.z - S.z); near = min(near, d);
          if (q.mood === 'sit') {
            const g = Math.floor(t * (kind === 'owl' ? .22 : .8) + q.seed), look = sin(g * 12.9898) * 43758.5 % 1; q.fold = min(1, q.fold + dt * 5); q.flap *= exp(-dt / .1); q.look += (look * (kind === 'owl' ? 1.6 : .8) - q.look) * (1 - exp(-dt / (kind === 'owl' ? .35 : .07))); q.nod = b.way === 'ground' ? .25 * max(0, sin(t * 2 + q.seed)) : .10 * look; q.wait -= dt; const scared = d < b.flight * clamp(S.speed / 6, .8, 1.7);
            if (b.way === 'ground') { if (scared) { const a = this.bolt({ position: q }, S), l = 65; this.off(q, { x: q.x + sin(a) * l, y: this.core.height(q.x + sin(a) * l, q.z - cos(a) * l) + 5, z: q.z - cos(a) * l }, b.speed); q.arc = 3.5; f.fled = true; } }
            else if (scared || q.wait < 0) { const bold = b.bold && S.speed < 1.2 && S.still > 4 && d > 12, a = scared ? atan2(q.x - S.x, -(q.z - S.z)) + (random() - .5) : random() * 6.28, l = scared ? some([18, 34]) : some([4, 14]), T = bold ? this.tree(S.x, S.z, 12) : this.tree(q.x + sin(a) * l, q.z - cos(a) * l, 9, q.tree), held = f.all.every(o => o === q || !T || hypot((o.to ?? o).x - T.x, (o.to ?? o).z - T.z) > 1 || kind === 'chickadee'); if (T && held) this.off(q, this.twig(b, T, S), b.speed * (scared ? 1.3 : 1)); q.wait = some(b.stay); }
          } else {
            q.u = min(1, q.u + dt / q.time); const u = q.u, e = u * u * (3 - 2 * u) * .45 + u * .55, { from: A, to: B } = q, y = A.y + (B.y - A.y) * e + 4 * q.arc * u * (1 - u), X = A.x + (B.x - A.x) * e, Z = A.z + (B.z - A.z) * e, go = atan2(B.x - A.x, -(B.z - A.z)), climb = atan2(y - q.y, hypot(X - q.x, Z - q.z) || .01); q.yaw += wrap(go - q.yaw) * (1 - exp(-dt / .08)); q.pitch += ((u > .9 ? .6 : clamp(climb, -.6, .8)) - q.pitch) * (1 - exp(-dt / .12)); q.x = X; q.y = b.way === 'ground' ? max(y, this.core.height(X, Z) + .5) : y; q.z = Z; q.fold = max(0, q.fold - dt * 8); q.look *= .9;
            // Small birds go in bounds, with their wings shut between bursts. Grouse beat hard and then glide, owls row slowly.
            const bound = kind === 'chickadee' ? sin(t * 11 + q.seed) > -.2 : kind === 'grouse' ? u < .6 : true; q.flap = bound ? .12 + (kind === 'owl' ? .55 : .85) * sin(t * k.beat * 6.28 + q.seed) : .12; if (kind === 'chickadee' && !bound) q.fold = .7; if (u >= 1) { if (b.way === 'ground') f.over = true; else { q.mood = 'sit'; q.pitch = kind === 'owl' ? 1.15 : .65; q.tree = B.tree; q.roll = 0; } }
          }
        } if (near > 190 || f.age > f.life && near > 70) f.over = true;
      }
      if (f.over) { this.flights.splice(this.flights.indexOf(f), 1); this.pause = max(this.pause, some(GAP)); continue; } for (const q of f.all) this.birds[kind].put(q);
    }
    for (const f of Object.values(this.birds)) f.end();
  }
  /** S: the rider. way: where they look. eye: the camera. c: as in `odds`. beasts: whether there may be any on foot, which there are not in timed runs. */
  tick(dt, t, S, way, eye, c, { folks = [], beasts = true } = {}) {
    S.still = this.still = S.speed < .6 ? (this.still ?? 0) + dt : 0; if (!beasts && this.herds.length) { this.herds.forEach(h => this.drop(h)); this.herds = []; } this.wait -= dt; this.pause -= dt;
    // Busy trails in the middle of the day are quieter than the half light. A site that will not do is tried again shortly.
    if (beasts && this.wait < 0 && this.herds.length < HERDS) this.wait = this.herd(S, way, eye, c, folks) ? some(REST) * (c.alt > 8 ? 1.25 : .9) : .35; if (this.pause < 0 && this.flights.length < FLIGHTS) this.pause = this.flight(S, way, eye, c, folks) ? some(GAP) : .6;
    const v = hypot(S.vx, S.vz); this.walkers(dt, t, S, v > 3 ? atan2(S.vx, -S.vz) : way); this.flyers(dt, t, S);
  }
  /** Those near enough to be made out: what, its name, and where */
  *near(eye) { for (const h of this.herds) for (const a of h.all) { const P = a.position, d = hypot(P.x - eye.x, P.y - eye.y, P.z - eye.z); if (a.show > .9 && d < h.b.tall * 42) { yield { kind: h.kind, name: h.b.name, at: P, up: h.b.tall * .6 }; break; } } for (const f of this.flights) for (const q of f.all) { const d = hypot(q.x - eye.x, q.y - eye.y, q.z - eye.z); if (d < f.b.tall * 48) { yield { kind: f.kind, name: f.b.name, at: q, up: 0 }; break; } } }
  /** Nothing in the way between an eye and a place */
  plain(e, { at, up }) { if (!clear(this.core.height, [e.x, e.y, e.z], [at.x, at.y + up, at.z])) return false; const l = hypot(at.x - e.x, at.z - e.z); for (let d = 2; d < l - 1.5; d += 1.2) { const u = d / l, x = e.x + (at.x - e.x) * u, z = e.z + (at.z - e.z) * u; if (e.y + (at.y + up - e.y) * u < this.core.height(x, z) + 7 && this.core.room(x, z) < .25) return false; } return true; }
}
