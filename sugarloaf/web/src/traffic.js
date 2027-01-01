// Everybody else on the mountain: down the runs between the lifts, into the line, up on the chairs and off at the top.
// They keep to the few hundred metres around you, and the rest are found somewhere else out of sight. They give way to you and never change how you ride.
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Points, ShaderMaterial, Vector4 } from 'three';
import { figure } from './figure.js';
import { colours } from './group.js';
import { Rider } from './rider.js';
import { SHORT, slot, worth } from './view.js';
const { abs, atan2, cos, exp, floor, hypot, max, min, sin } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), TAU = Math.PI * 2, turn = a => a - Math.round(a / TAU) * TAU;
/** At most this many on the slopes, those with a body of their own, and how far off the others are drawn */
export const MOST = 190, BODIES = 8, NEAR = 48, FAR = 650, GONE = 1150, DRAWN = 420, LINE = 14;
/** A number from 0 to 1 for a few whole ones, always the same */
export function chance(a, b = 0, c = 0, d = 0) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647) ^ Math.imul(d | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
const MANY = i => i >> 1 === 1 ? 1 : DRAWN;
/** How busy it is, 0 to 1, by the hour there. The lifts never stop for you, so nor does everybody else. */
export function busyness(h) { const at = [[0, .18], [6, .15], [7.5, .3], [9, .9], [10.5, 1], [14.5, 1], [16, .8], [17.5, .6], [21, .5], [23, .22], [24, .18]]; let i = 0; while (i < at.length - 2 && h > at[i + 1][0]) i++; const [a, b] = [at[i], at[i + 1]]; return a[1] + (b[1] - a[1]) * clamp((h - a[0]) / (b[0] - a[0])); }
/** A place on a line of [x, z, half width] every 4 m, as in mountain.rs */
export function along(t, d, o = {}) {
  const n = t.length / 3, q = clamp(d / 4, 0, n - 1.001), i = floor(q), f = q - i, f2 = f * f, f3 = f2 * f, k = [-.5 * f + f2 - .5 * f3, 1 - 2.5 * f2 + 1.5 * f3, .5 * f + 2 * f2 - 1.5 * f3, -.5 * f2 + .5 * f3]; o.x = o.z = o.half = 0;
  for (let j = 0; j < 4; j++) { const p = clamp(i + j - 1, 0, n - 1) * 3; o.x += k[j] * t[p]; o.z += k[j] * t[p + 1]; o.half += k[j] * t[p + 2]; } return o;
}
/** What a body needs to know to ride down a slope at a place (see STATE in core.js) */
export function riding(core, x, z, wx, wz, v, lean, more) {
  const y = core.height(x, z), e = .8, sx = (core.height(x + e, z) - core.height(x - e, z)) / 2 / e, sz = (core.height(x, z + e) - core.height(x, z - e)) / 2 / e, n = hypot(sx, 1, sz), fy = wx * sx + wz * sz, l = hypot(1, fy);
  return { kit: 1, x, y, z, vx: wx * v, vy: fy * v, vz: wz * v, speed: v, fx: wx / l, fy: fy / l, fz: wz / l, ux: -sx / n, uy: 1 / n, uz: -sz / n, lean, slip: 0, down: 0, rise: 0, air: 0, airTime: 0, rail: 0, flip: 0, spin: 0, foot: 0, skins: 0, fit: 0, crouch: .3, landed: 0, grab: 0, tuck: 0, skid: 0, cross: 1, windx: 0, windy: 0, skate: 0, stride: 0, snow: core.snow(x, z), wet: 0, deep: 0, bumpy: 0, ...more };
}
/** The figure in the crowd with something on its feet, held by the bones of the feet */
function kitted(fine, kit) {
  const g = figure(fine, true), long = kit ? 1.74 : 1.56, parts = kit ? [[-.115, 11], [.115, 14]] : [[0, 11]], P = [...g.attributes.position.array], N = [...g.attributes.normal.array], W = [...g.attributes.aW.array], I = [...g.index.array];
  for (const [x, bone] of parts) { const b = new BoxGeometry(kit ? .085 : long, .022, kit ? long : .27), k = P.length / 3; b.translate(x, -.022, kit ? -.06 : -.03); P.push(...b.attributes.position.array); N.push(...b.attributes.normal.array); for (let i = 0; i < b.attributes.position.count; i++) W.push(bone, kit ? bone : 14, kit ? 0 : b.attributes.position.getX(i) / long + .5); I.push(...[...b.index.array].map(i => i + k)); }
  const o = new BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['aW', W, 3]]) o.setAttribute(k, new BufferAttribute(new Float32Array(a), s)); o.setIndex(I); return o;
}

export class Traffic extends Group {
  /** `sees`: whether a place is in the picture. `mine`: whether a chair is taken by you and those with you. */
  constructor(core, lifts, folk, glow, { sees = () => false, mine = () => false } = {}) {
    super(); Object.assign(this, { core, lifts, sees, mine }); this.all = []; this.full = new Map(); this.lines = new Map(); this.queues = new Map(); this.close = []; this.level = 0; this.due = 0; this.at = null;
    // Runs by the lift they start from. Not the glades: too many trees to be sure of.
    this.runs = core.map.trails.map((t, i) => ({ i, ...t.run, rate: t.rate, bumps: t.bumps, no: t.glade || t.back || t.park > 1 || !t.run?.up || !t.run?.down })).filter(r => !r.no); for (const r of this.runs) { r.foot = lifts.all.find(l => l.name === r.down); r.odds = [1, 1.1, .6, .25][r.rate] * (r.bumps ? .5 : 1); } this.from = Map.groupBy(this.runs, r => r.up);
    // The last two are one person each, drawn finely: whoever is beside you on the lift
    // and then the first two again, for those too far off to tell
    this.crowd = [0, 1, 2, 3, 4, 5].map(i => { const kit = i % 2, most = MANY(i), g = kitted([.062, .026, .092][i >> 1], kit), mat = new ShaderMaterial({ vertexShader: folk.vertexShader, fragmentShader: folk.fragmentShader, uniforms: { ...folk.uniforms, uRider: { value: new Vector4(0, -9999, 0, 0) }, uKit: { value: kit } } }); for (const k of ['aQ', 'aR']) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(most * 4), 4)); const m = new InstancedMesh(g, mat, most); m.frustumCulled = false; m.count = 0; this.add(m); return m; });
    this.bodies = Array.from({ length: BODIES }, () => { const b = new Rider(1); b.visible = false; this.add(b); return b; });
    { const g = new BufferGeometry(), a = new Float32Array(MOST * 4); for (let i = 0; i < MOST; i++) a.set([.86, .93, 1, 2.6], i * 4); g.setAttribute('position', new BufferAttribute(new Float32Array(MOST * 3), 3)); g.setAttribute('aG', new BufferAttribute(a, 4)); this.lamps = new Points(g, glow); this.lamps.frustumCulled = false; this.lamps.renderOrder = 11; this.add(this.lamps); }
  }
  line(i) { let l = this.lines.get(i); if (!l) this.lines.set(i, l = this.core.line(i)); return l; }
  /** Nobody about: a timed run, or a new day */
  clear() { for (const s of this.all) this.free(s); this.all = []; this.full.clear(); this.queues.clear(); this.spots = {}; this.close = []; this.at = null; this.visible = false; }
  free(s) { if (s.body) { s.body.visible = false; s.body.who = null; s.body = null; } s.on = ''; const q = s.L && this.queues.get(s.L); if (q) q.splice(q.indexOf(s) >>> 0, 1); s.L = null; }
  /** Somebody at a place on a run. How they ride goes by who they are. */
  send(s, r, d, v = Math.random()) {
    const h = k => chance(v * 1e9, k), t = this.line(r.i); this.free(s); Object.assign(s, { on: 'run', v, r, t, len: (t.length / 3 - 1) * 4, d, kit: +(h(1) < .62), size: .88 + .15 * h(2), pace: (6.5 + 8.5 * h(3) ** 1.3) * (r.bumps ? .68 : 1) * [.86, 1, 1.06, .95][r.rate], wide: r.bumps ? 1.3 : 1.2 + 5 * h(4), beat: r.bumps ? 4.5 : 8.5 + 10 * h(5), ph: h(6) * TAU, side: h(7) * 1.1 - .55, o: 0, to: 0, look: h(8) * .2, slow: 1, sx: 0, sz: 0, fade: 1, stop: 25 + 140 * h(9), rest: 0, x: 0, z: 0, wx: 0, wz: -1, lean: 0 }); s.go = s.pace * .7; if (s.beat < s.wide * 1.9) s.beat = s.wide * 1.9; this.place(s); return s;
  }
  aside(s, d, half) { const room = max(.3, half - 1.3); return clamp(sin(d / s.beat + s.ph) * min(s.wide, half * .42) * (1 - .8 * clamp(s.rest)) + s.side * half * (1 + .7 * clamp(s.rest)) + s.o, -room, room); }
  /** Where they are, and which way they are going */
  place(s) {
    const a = along(s.t, s.d - .5, this.a ??= {}), b = along(s.t, s.d + .5, this.b ??= {}); let wx = b.x - a.x, wz = b.z - a.z, l = hypot(wx, wz) || 1; wx /= l; wz /= l; const ua = this.aside(s, s.d - .5, a.half), ub = this.aside(s, s.d + .5, b.half), ax = a.x - wz * ua, az = a.z + wx * ua, bx = b.x - wz * ub, bz = b.z + wx * ub;
    s.x = (ax + bx) / 2 + s.sx; s.z = (az + bz) / 2 + s.sz; l = hypot(bx - ax, bz - az) || 1; s.wx = (bx - ax) / l; s.wz = (bz - az) / l; s.long = max(1, l); s.half = (a.half + b.half) / 2; s.rx = -wz; s.rz = wx;
  }
  /** A run to start down, the easier ones more often */
  pick(list, r = Math.random()) { let sum = 0; for (const q of list) sum += q.odds; r *= sum; for (const q of list) if ((r -= q.odds) <= 0) return q; return list[list.length - 1]; }
  /** Put somebody back on the mountain where you won't see them arrive. `first`: when it has only just come into view, anywhere will do. */
  again(s, S, first) {
    const [L, far] = this.lifts.nearest(S.x, S.z), here = far < 260 && this.queue(L).length < 7 ? this.runs.filter(r => r.foot === L) : []; /* the line you are looking at wants filling */
    for (let k = 0; k < 14; k++) { const down = here.length && k < 7 && !first, r = this.pick(down ? here : this.runs), t = this.line(r.i), most = (t.length / 3 - 1) * 4 - 60, d = down ? max(0, most - Math.random() * 260) : Math.random() * most, p = along(t, d, this.a ??= {}), l = hypot(p.x - S.x, p.z - S.z); if (l > GONE * .8 || l < (first ? 45 : 110) || !first && l < 430 && this.sees({ x: p.x, y: this.core.height(p.x, p.z), z: p.z })) continue; return this.send(s, r, d); } return null;
  }
  spare(S) { let far = 500, best = null; for (const s of this.all) { if (!s.on) return s; const l = hypot(s.x - S.x, s.z - S.z); if (s.on === 'run' && l > far) { far = l; best = s; } } return best; }
  /** Clear of trees, people, each other and above all you: how far to the side of their own line to be */
  mind(s, S, folks) {
    const { core } = this, near = this.all.filter(q => q !== s && q.on && hypot(q.x - s.x, q.z - s.z) < 26), had = s.o; let best = 1e9, to = had, worst = 0;
    for (const o of [had, 0, had - 1.6, had + 1.6, had - 3.4, had + 3.4, had - 6, had + 6]) { if (abs(o) > s.half) continue; s.o = o; let bad = 0; for (const t of [.35, .8, 1.4, 2.1]) { const d = s.d + s.go * t / s.long, p = along(s.t, d, this.b), u = this.aside(s, d, p.half), x = p.x + s.rx * u + s.sx, z = p.z + s.rz * u + s.sz, k = 1.5 - t * .5, hit = (X, Z, r) => { const l = hypot(X - x, Z - z); if (l < r) bad += (r - l) / r * 3 * k; }; bad += max(0, 1.3 - core.room(x, z)) * 3 * k; hit(S.x + S.vx * t, S.z + S.vz * t, 3.2); for (const f of folks) hit(f.x, f.z, 1.9); for (const q of near) hit(q.x + q.wx * q.go * t, q.z + q.wz * q.go * t, 2); }
      const c = bad + abs(o) * .05 + abs(o - had) * .06; if (c < best) { best = c; to = o; worst = bad; } } s.o = had; s.to = to; s.slow = worst > 2.2 ? .35 : worst > 1 ? .7 : 1;
  }
  /** `h`: the hour. `folks`: those standing about. */
  tick(dt, S, h, folks = [], on = true) {
    if (!on) { if (this.visible) this.clear(); return; } this.visible = true; const { core } = this, first = !this.at || hypot(S.x - this.at.x, S.z - this.at.z) > 60; this.at = { x: S.x, z: S.z }; this.level = busyness(h); const want = Math.round(MOST * this.level); while (this.all.length < want) this.all.push({ on: '' });
    if (first) for (const s of this.all) if (s.on && hypot(s.x - S.x, s.z - S.z) > GONE * .8) this.free(s); let n = first ? MOST : 2; const round = folks.filter(f => !f.left && hypot(f.x - S.x, f.z - S.z) < 110);
    for (let i = 0; i < this.all.length; i++) { const s = this.all[i]; if (!s.on) { if (i >= want) { this.all.splice(i--, 1); continue; } if (n-- > 0) this.again(s, S, first); continue; } s.far = hypot(s.x - S.x, s.z - S.z); if (s.far > GONE) { this.free(s); continue; } s.on === 'run' ? this.ride(s, dt, S, round) : this.wait(s, dt); }
    this.chairs(dt, S, first); const list = this.all.filter(s => s.on && s.far < NEAR + (s.body ? 8 : 0)).sort((a, b) => a.far - b.far).slice(0, BODIES); for (const s of this.all) if (s.body && !list.includes(s)) { s.body.visible = false; s.body.who = null; s.body = null; } this.close = [];
    for (const s of list) { if (!s.body) { const b = s.body = this.bodies.find(q => !q.who); b.who = s; b.size = s.size; b.seat = ''; colours(s.v).forEach((c, i) => b.wear[i].setRGB(...c)); s.new = true; } const go = s.go * (s.on === 'run' ? 1 : .8), st = riding(core, s.x, s.z, s.wx, s.wz, go, s.lean, { kit: s.kit, slip: abs(s.lean) * 4, skid: s.on === 'run' ? clamp((s.was - s.go) / max(dt, .001) / 7 - .15, 0, .8) : 0, parked: +(go < .15), tuck: s.pace > 13 && s.half > 8 && abs(s.lean) < .1 && go > 11 ? .6 : 0, skate: s.on === 'line' && s.go > .4 && s.kit ? .6 : 0, stride: s.steps ?? 0, crouch: go < .5 ? .05 : .32 }); s.body.pose(st, s.new ? 1 : dt); s.new = false; s.body.visible = true; s.y = st.y; this.close.push(st); }
  }
  ride(s, dt, S, folks) {
    s.was = s.go; if (s.far < 95) { if ((s.look -= dt) < 0) { s.look = .16; this.mind(s, S, folks); } } else { s.to = 0; s.slow = 1; } s.o += (s.to - s.o) * (1 - exp(-dt / .55));
    // Now and then a stop at the side
    s.stop -= dt; const left = s.len - s.d; if (s.stop < 0 && left > 90) { if (s.stop < -(9 + 18 * chance(s.v * 1e9, 11))) s.stop = 60 + 120 * Math.random(); s.rest = min(1, s.rest + dt / 2.2); } else s.rest = max(0, s.rest - dt / 2);
    if (s.far < 300 && (s.dip = (s.dip ?? 0) - dt) < 0) { s.dip = .4; const p = along(s.t, s.d + 6, this.a); s.grade = (this.core.height(s.x, s.z) - this.core.height(p.x, p.z)) / 6; } let to = s.pace * clamp(.42 + (s.grade ?? .2) * 2.6, .45, 1.15) * s.slow; if (s.rest > .3) to = 0; to = min(to, max(1.8, left * .38)); s.go += clamp(to - s.go, -6.5 * dt, 2.6 * dt);
    const step = s.go * dt; s.d += step / s.long; const f = exp(-step / s.fade); s.sx *= f; s.sz *= f; this.place(s); const w = s.go / s.long / s.beat, a = -sin(s.d / s.beat + s.ph) * min(s.wide, s.half * .42) * w * w; s.lean += (clamp(atan2(a * 1.35, 9.8), -.62, .62) - s.lean) * (1 - exp(-dt / .12));
    const gx = s.x - S.x, gz = s.z - S.z, l = hypot(gx, gz); if (l < 1.25 && !(abs(this.core.height(s.x, s.z) - S.y) > 1.7)) { const k = (1.25 - l) / max(l, .05); s.sx += gx * k; s.sz += gz * k; s.x += gx * k; s.z += gz * k; s.fade = 5; }
    if (left < 1.5) { const L = s.r.foot, q = L.R && !L.hold && s.far < 320 && hypot(s.x - L.ax, s.z - L.az) < 95 ? this.queue(L) : null; if (q && q.length < LINE) { s.on = 'line'; s.L = L; q.push(s); s.o = 0; } else if (s.far > 260 || !this.sees({ x: s.x, y: this.core.height(s.x, s.z), z: s.z })) this.free(s); else { s.d = min(s.d, s.len); s.go = 0; } }
  }
  queue(L) { let q = this.queues.get(L); if (!q) this.queues.set(L, q = []); return q; }
  /** Two abreast behind where the chairs are met */
  spot(L, i) { const id = L.i * 100 + i, had = (this.spots ??= {})[id]; if (had) return had; const b = 3.2 + 1.9 * floor(i / 2), a = L.W + (i % 2 ? .65 : -.65); let x = L.ax - L.fz * a - L.fx * b, z = L.az + L.fx * a - L.fz * b; for (let k = 1; k < 9 && this.core.room(x, z) < .8; k++) { x -= L.fz * -.7; z += L.fx * -.7; } return this.spots[id] = [x, z]; }
  wait(s, dt) {
    const L = s.L, i = this.queue(L).indexOf(s), [x, z] = this.spot(L, i), gx = x - s.x, gz = z - s.z, l = hypot(gx, gz), to = l > .25 ? min(2.6, .5 + l * .6) : 0; s.go += clamp(to - s.go, -4 * dt, 2 * dt); s.lean *= exp(-dt / .2); const step = min(l, s.go * dt); if (l > .02) { // round the corner of a building, on whichever side was begun
      let a = atan2(gz, gx); if (l > 2) { const room = q => this.core.room(s.x + cos(q) * 1.6, s.z + sin(q) * 1.6), way = s.way ||= chance(s.v * 1e9, 12) < .5 ? 1 : -1; let k = 0; while (k < 8 && room(a + way * k * .35) < .9) k++; if (k === 8) { s.way = -way; k = 0; } a += way * k * .35; } s.x += cos(a) * step; s.z += sin(a) * step; } s.steps = (s.steps ?? 0) + step / 3.2;
    const a = atan2(s.wx, -s.wz), b = l > 1 ? atan2(gx, -gz) : atan2(L.fx, -L.fz), y = a + turn(b - a) * (1 - exp(-dt / .35)); s.wx = sin(y); s.wz = -cos(y); s.ready = l < 1.2; if (L.hold || s.far > 420) this.free(s);
  }
  lap(L, k) { return (L.laps ?? 0) + floor((k * L.gap + L.run) / L.loop); }
  /** Who is on a chair going up: known people if you could have seen them get on, and otherwise as chance has it */
  riders(L, k) {
    if (L.hold || !L.R || this.mine(L, k)) return []; const lap = this.lap(L, k), id = `${L.i}:${k}:${lap}`, had = this.full.get(id); if (had) return had; if (chance(L.i, k, lap) > .2 + .55 * this.level) return []; const n = 1 + floor(chance(L.i, k, lap, 1) * min(L.seats, 4)); return Array.from({ length: n }, (_, j) => chance(L.i, k, lap, 2 + j));
  }
  chairs(dt, S, first) {
    for (const L of this.lifts.all) {
      if (!L.R || L.hold) continue; const foot = hypot(L.ax - S.x, L.az - S.z), top = hypot(L.bx - S.x, L.bz - S.z), cross = s => { const k = ((Math.ceil((s - L.run) / L.gap) % L.n) + L.n) % L.n, at = ((k * L.gap + L.run - s) % L.loop + L.loop) % L.loop; return at < L.rate * dt ? k : -1; };
      if (foot < 260) { const q = this.queue(L); if (first) for (let i = 0, n = Math.round(9 * this.level * Math.random()); i < n && q.length < LINE; i++) { const s = this.spare(S), r = this.runs.find(r => r.foot === L); if (!s || !r) break; this.send(s, r, 0); s.on = 'line'; s.L = L; q.push(s); [s.x, s.z] = this.spot(L, q.length - 1); s.wx = L.fx; s.wz = L.fz; s.go = 0; s.far = hypot(s.x - S.x, s.z - S.z); }
        const k = cross(0); if (k >= 0 && foot < 120 && !this.mine(L, k)) { const chanced = foot > 45 ? this.riders(L, k) : [], go = q.filter(s => s.ready).slice(0, min(L.seats, 1 + floor(Math.random() * L.seats))); this.full.set(`${L.i}:${k}:${this.lap(L, k)}`, go.length ? go.map(s => s.v) : chanced); for (const s of go) this.free(s); if (this.full.size > 600) this.full.delete(this.full.keys().next().value); } }
      if (top < 260) { const k = cross(L.len), runs = this.from.get(L.name); if (k >= 0 && runs) { const c = this.lifts.chair(L, k); this.riders(L, k).forEach((v, j, l) => { const s = this.spare(S); if (!s) return; this.send(s, this.pick(runs), 1, v); const e = (j - (l.length - 1) / 2) * .56, x = c.x + e * cos(c.turn), z = c.z - e * sin(c.turn); s.sx = x - s.x; s.sz = z - s.z; s.fade = 7 + hypot(s.sx, s.sz) * .55; s.go = 2.5; s.far = top; s.d += j * .4; this.place(s); }); } }
    }
  }
  /** Fill in those too far for a body, and everyone on the chairs. `cam`: where from. */
  begin(cam) {
    this.n = this.crowd.map(() => ({ n: 0, near: 0 })); this.cam = cam.position; const night = this.lamps.geometry.attributes.position; let m = 0; for (const s of this.all) { if (!s.on) continue; const l = hypot(s.x - this.cam.x, s.z - this.cam.z); if (l > GONE) continue; const y = s.body ? s.y : this.core.height(s.x, s.z); if (s.on === 'run' || s.go > .3) night.setXYZ(m++, s.x + s.wx * .14, y + 1.62 * s.size, s.z + s.wz * .14); if (s.body || l > FAR) continue;
      const e = .9, up = atan2(this.core.height(s.x + s.wx * e, s.z + s.wz * e) - this.core.height(s.x - s.wx * e, s.z - s.wz * e), 2 * e), still = s.go < .4 || s.on === 'line'; this.put(s.kit, s.x, y, s.z, s.kit ? atan2(-s.wx, -s.wz) : atan2(s.wz, -s.wx), s.v, still ? 0 : s.kit ? up : -s.lean, still ? 0 : 5.5 + (s.kit ? s.lean : up), s.size); } this.lamps.geometry.setDrawRange(0, m); night.needsUpdate = true;
  }
  put(kit, x, y, z, a, v, sit, act, size) { if (kit < 2 && hypot(x - this.cam.x, z - this.cam.z) > 110) kit += 4; if (this.n[kit].n >= MANY(kit)) return; const how = worth(x, y + 1, z, 2.5, 1e9, SHORT); if (!how) return; const g = this.crowd[kit].geometry.attributes, i = slot(this.n[kit], how > 1, [[g.aQ.array, 4], [g.aR.array, 4]]); g.aQ.array.set([x, y + .033, z, a], i * 4); g.aR.array.set([v, sit, act, size], i * 4); }
  /** One chair, as the lift puts it where it is */
  seat(L, k, c) { if (!this.visible || c.f >= 1 || hypot(c.x - this.cam.x, c.z - this.cam.z) > FAR) return; const l = this.riders(L, k), n = l.length, tbar = L.kind === 'tbar'; for (let j = 0; j < n; j++) { const v = l[j], e = (j - (n - 1) / 2) * .56, x = c.x + e * cos(c.turn), z = c.z - e * sin(c.turn), size = .88 + .15 * chance(v * 1e9, 2); this.put(+(chance(v * 1e9, 1) < .62), x, tbar ? this.core.height(x, z) : c.y - 2.5 - .42 * size, z, c.turn, v, tbar ? 0 : 1, 0, size); } }
  /** Whoever is beside you on the lift, with what they ride on their feet */
  beside(f) { if (f && !f.own) this.put(2 + f.kit, f.x, f.y, f.z, f.a, f.v, f.sit, f.act, f.size); }
  end() { this.crowd.forEach((m, i) => { m.count = this.visible ? this.n[i].n : 0; m.userData.near = this.visible ? this.n[i].near : 0; for (const k of ['aQ', 'aR']) { const a = m.geometry.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n[i].n * 4); a.needsUpdate = true; } }); }
}
