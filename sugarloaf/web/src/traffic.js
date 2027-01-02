// Everybody else on the mountain: down the runs between the lifts, into the line, up on the chairs and off at the top.
// They keep to the few hundred metres around you, and the rest are found somewhere else out of sight. They give way to you and never change how you ride.
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Points, ShaderMaterial, Vector4 } from 'three';
import { figure } from './figure.js';
import { colours } from './group.js';
import { Rider } from './rider.js';
import { SHORT, slot, worth } from './view.js';
const { abs, atan2, ceil, cos, exp, floor, hypot, max, min, sin } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), TAU = Math.PI * 2, turn = a => a - Math.round(a / TAU) * TAU;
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
    super(); Object.assign(this, { core, lifts, sees, mine }); this.all = []; this.full = new Map(); /** Those on a chair who are for now somebody of their own */ this.held = new Set(); this.goals = new Map(); this.lines = new Map(); this.queues = new Map(); this.close = []; this.level = 0; this.due = 0; this.at = null;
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
  clear() { for (const s of this.all) this.free(s); this.all = []; this.full.clear(); this.held.clear(); this.queues.clear(); this.spots = {}; this.close = []; this.at = null; this.visible = false; }
  free(s) { if (s.body) { s.body.visible = false; s.body.who = null; s.body = null; } s.on = ''; this.held.delete(s.v); s.A = null; s.sit = 0; const q = s.L && this.queues.get(s.L); if (q) q.splice(q.indexOf(s) >>> 0, 1); s.L = null; }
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
  /** How much room there is, with the ends of the lifts in the way too */
  room(x, z) { return min(this.core.room(x, z), this.lifts.room(x, z)); }
  spare(S) { let far = 500, best = null; for (const s of this.all) { if (!s.on) return s; const l = hypot(s.x - S.x, s.z - S.z); if (s.on === 'run' && l > far) { far = l; best = s; } } return best; }
  /** Clear of trees, people, each other and above all you: how far to the side of their own line to be */
  mind(s, S, folks) {
    const { core } = this, near = this.all.filter(q => q !== s && q.on && hypot(q.x - s.x, q.z - s.z) < 26), had = s.o; let best = 1e9, to = had, worst = 0;
    for (const o of [had, 0, had - 1.6, had + 1.6, had - 3.4, had + 3.4, had - 6, had + 6]) { if (abs(o) > s.half) continue; s.o = o; let bad = 0; for (const t of [.35, .8, 1.4, 2.1]) { const d = s.d + s.go * t / s.long, p = along(s.t, d, this.b), u = this.aside(s, d, p.half), x = p.x + s.rx * u + s.sx, z = p.z + s.rz * u + s.sz, k = 1.5 - t * .5, hit = (X, Z, r) => { const l = hypot(X - x, Z - z); if (l < r) bad += (r - l) / r * 3 * k; }; bad += max(0, 1.3 - this.room(x, z)) * 3 * k; hit(S.x + S.vx * t, S.z + S.vz * t, 3.2); for (const f of folks) hit(f.x, f.z, 1.9); for (const q of near) hit(q.x + q.wx * q.go * t, q.z + q.wz * q.go * t, 2); }
      const c = bad + abs(o) * .05 + abs(o - had) * .06; if (c < best) { best = c; to = o; worst = bad; } } s.o = had; s.to = to; s.slow = worst > 2.2 ? .35 : worst > 1 ? .7 : 1;
  }
  /** `h`: the hour. `folks`: those standing about. */
  tick(dt, S, h, folks = [], on = true) {
    if (!on) { if (this.visible) this.clear(); return; } this.visible = true; const { core } = this, first = !this.at || hypot(S.x - this.at.x, S.z - this.at.z) > 60; this.at = { x: S.x, z: S.z }; this.level = busyness(h); const want = Math.round(MOST * this.level); while (this.all.length < want) this.all.push({ on: '' });
    if (first) for (const s of this.all) if (s.on && hypot(s.x - S.x, s.z - S.z) > GONE * .8) this.free(s); let n = first ? MOST : 2; const round = folks.filter(f => !f.left && hypot(f.x - S.x, f.z - S.z) < 110);
    for (let i = 0; i < this.all.length; i++) { const s = this.all[i]; if (!s.on) { if (i >= want) { this.all.splice(i--, 1); continue; } if (n-- > 0) this.again(s, S, first); continue; } s.far = hypot(s.x - S.x, s.z - S.z); if (s.far > GONE) { this.free(s); continue; } s.on === 'run' ? this.ride(s, dt, S, round) : s.on === 'line' ? this.wait(s, dt) : s.on === 'chair' ? this.carry(s, dt) : this.away(s, dt); }
    this.chairs(dt, S, first); const list = this.all.filter(s => s.on && s.far < NEAR + (s.body ? 8 : 0)).sort((a, b) => a.far - b.far).slice(0, BODIES); for (const s of this.all) if (s.body && !list.includes(s)) { s.body.visible = false; s.body.who = null; s.body = null; } this.close = [];
    for (const s of list) { const sat = (s.sit ?? 0) > .5; if (!s.body) { const b = s.body = this.bodies.find(q => !q.who); b.who = s; b.size = s.size; b.seat = ''; colours(s.v).forEach((c, i) => b.wear[i].setRGB(...c)); s.new = true; } s.body.seat = sat ? 'lift' : ''; const go = s.on === 'chair' && sat ? 0 : s.go * (s.on === 'line' ? .8 : 1), st = riding(core, s.x, s.z, s.wx, s.wz, go, s.lean, { kit: s.kit, slip: abs(s.lean) * 4, skid: s.on === 'run' ? clamp((s.was - s.go) / max(dt, .001) / 7 - .15, 0, .8) : 0, parked: +(go < .15), tuck: s.pace > 13 && s.half > 8 && abs(s.lean) < .1 && go > 11 ? .6 : 0, skate: s.on === 'line' && s.go > .4 && s.kit ? .6 : 0, stride: s.steps ?? 0, crouch: go < .5 ? .05 : .32 }); if (s.on === 'chair') { st.y = s.Y; if (s.sit > .02) Object.assign(st, { ux: 0, uy: 1, uz: 0, fx: s.wx, fy: 0, fz: s.wz }); } if (s.on === 'chair' && s.A && s.L.kind === 'tbar' && !s.A.off && this.lifts.due(s.L, s.A.k).t > -.25) s.body.tow = -Math.sign(s.A.e); s.body.pose(st, s.new ? 1 : dt); s.new = false; s.body.visible = true; s.y = st.y; this.close.push(st); }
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
  spot(L, i) { const id = L.i * 100 + i, had = (this.spots ??= {})[id]; if (had) return had; return this.spots[id] = this.lifts.stand(L, L.W + (i % 2 ? .65 : -.65), -L.plan.line - 1.9 * floor(i / 2)); }
  wait(s, dt) {
    const L = s.L, i = this.queue(L).indexOf(s), [x, z] = this.spot(L, i), gx = x - s.x, gz = z - s.z, l = hypot(gx, gz), to = l > .25 ? min(2.6, .5 + l * .6) : 0; s.go += clamp(to - s.go, -4 * dt, 2 * dt); s.lean *= exp(-dt / .2); const step = min(l, s.go * dt); if (l > .02) { // round the corner of a building, on whichever side was begun
      let a = atan2(gz, gx); if (l > 2) { const room = q => this.room(s.x + cos(q) * 1.6, s.z + sin(q) * 1.6) + .45, way = s.way ||= chance(s.v * 1e9, 12) < .5 ? 1 : -1; let k = 0; while (k < 8 && room(a + way * k * .35) < .9) k++; if (k === 8) { s.way = -way; k = 0; } a += way * k * .35; } s.x += cos(a) * step; s.z += sin(a) * step; } s.steps = (s.steps ?? 0) + step / 3.2;
    const a = atan2(s.wx, -s.wz), b = l > 1 ? atan2(gx, -gz) : atan2(L.fx, -L.fz), y = a + turn(b - a) * (1 - exp(-dt / .35)); s.wx = sin(y); s.wz = -cos(y); s.ready = l < 1.2; if (L.hold || s.far > 420) this.free(s);
  }
  /** Onto a chair, up in it and off: as the lift has it. Once on, and too far off to have a body, they are only part of the chair again. */
  carry(s, dt) {
    const { L, A } = s, q = this.lifts.carry(L, A, dt); Object.assign(s, { x: q.x, z: q.z, wx: sin(q.yaw), wz: -cos(q.yaw), sit: q.sit, hang: q.hang, ground: q.ground, go: A.go, lean: 0 }); s.Y = q.ground + (q.hang - 2.57 - .45 * s.size - q.ground) * q.sit; s.steps = (s.steps ?? 0) + s.go * dt / 3.2;
    if (L.hold) return this.free(s); if (A.done) { this.held.delete(s.v); return this.part(s); } if (A.up && !A.off && !A.top && (!s.body || s.far > NEAR)) this.free(s);
  }
  /** Where a run can be joined from the lift: the first of it clear of the chairs */
  goal(r) { let g = this.goals.get(r.i); if (g) return g; const t = this.line(r.i), end = (t.length / 3 - 1) * 4; let d = 2; for (; d < min(70, end - 30); d += 3) { const p = along(t, d); if (this.room(p.x, p.z) > 1.6 && this.room(along(t, d + 5).x, along(t, d + 5).z) > 1.2) break; } this.goals.set(r.i, g = d); return g; }
  toward(s, L) { const p = along(s.t, this.goal(s.r)), [x, z] = this.lifts.spot(L, L.W, L.plan.clear, true), line = atan2(L.fx, -L.fz); return clamp(turn(atan2(p.x - x, -(p.z - z)) - line), -1.25, 1.25); }
  /** On their own from here, over to the run they are going down */
  part(s) { s.on = 'off'; s.A = s.L = null; s.sit = 0; s.t0 = 0; s.d = this.goal(s.r); }
  /** Someone who was beside you, from where you both got off */
  alight(L, v, { x, z, yaw }, S) { const s = this.spare(S), runs = this.from.get(L.name); if (!s || !runs) return; this.send(s, this.pick(runs), 1, v); Object.assign(s, { x, z, wx: sin(yaw), wz: -cos(yaw), go: 3, far: hypot(x - S.x, z - S.z) }); this.part(s); }
  away(s, dt) {
    s.t0 += dt; let p = along(s.t, s.d, this.a); while (hypot(p.x - s.x, p.z - s.z) < 6 && s.d < s.len - 20) p = along(s.t, s.d += .5, this.a); const had = atan2(s.wx, -s.wz), to = atan2(p.x - s.x, -(p.z - s.z)), room = q => this.room(s.x + sin(q) * 2.4, s.z - cos(q) * 2.4); let way = to; for (let k = 0; k < 9; k++) { const a = to + (k % 2 ? 1 : -1) * ceil(k / 2) * .35; if (room(a) > .9) { way = a; break; } }
    const by = clamp(turn(way - had) * 3, -1.5, 1.5), yaw = had + by * dt; s.lean += (clamp(by * s.go / 9.8 * 1.3, -.5, .5) - s.lean) * (1 - exp(-dt / .15)); s.go += clamp((abs(turn(way - had)) > 1 ? 2 : 3.4) - s.go, -2 * dt, 1.5 * dt); s.wx = sin(yaw); s.wz = -cos(yaw); s.x += s.wx * s.go * dt; s.z += s.wz * s.go * dt;
    const n = along(s.t, s.d - 5, this.b), q = along(s.t, s.d, this.a), l = hypot(q.x - n.x, q.z - n.z) || 1, rx = (q.x - n.x) / l, rz = (q.z - n.z) / l, side = abs((s.x - n.x) * -rz + (s.z - n.z) * rx); if (side < 2.5 && hypot(n.x - s.x, n.z - s.z) < 4 && rx * s.wx + rz * s.wz > .9 || s.t0 > 25) { const { x, z } = s; s.on = 'run'; s.d = max(1, s.d - 5); s.o = s.to = s.sx = s.sz = 0; this.place(s); s.sx = x - s.x; s.sz = z - s.z; s.x = x; s.z = z; s.fade = 9 + hypot(s.sx, s.sz); }
  }
  lap(L, k) { return (L.laps ?? 0) + floor((k * L.gap + L.run) / L.loop); }
  /** Who is on a chair going up: known people if you could have seen them get on, and otherwise as chance has it */
  riders(L, k) {
    if (L.hold || !L.R || this.mine(L, k)) return []; const lap = this.lap(L, k), id = `${L.i}:${k}:${lap}`, had = this.full.get(id); if (had) return had; if (chance(L.i, k, lap) > .2 + .55 * this.level) return []; const n = 1 + floor(chance(L.i, k, lap, 1) * min(L.seats, 4)); return Array.from({ length: n }, (_, j) => chance(L.i, k, lap, 2 + j));
  }
  chairs(dt, S, first) {
    for (const L of this.lifts.all) {
      if (!L.R || L.hold) continue; const foot = hypot(L.ax - S.x, L.az - S.z), top = hypot(L.bx - S.x, L.bz - S.z), /* the chair just now this far round, in the lift's even count */ cross = h => { const k = ((Math.ceil((h - L.run) / L.gap) % L.n) + L.n) % L.n, at = ((k * L.gap + L.run - h) % L.loop + L.loop) % L.loop; return at < L.rate * dt ? k : -1; };
      if (foot < 260) { const q = this.queue(L); if (first) for (let i = 0, n = Math.round(9 * this.level * Math.random()); i < n && q.length < LINE; i++) { const s = this.spare(S), r = this.runs.find(r => r.foot === L); if (!s || !r) break; this.send(s, r, 0); s.on = 'line'; s.L = L; q.push(s); [s.x, s.z] = this.spot(L, q.length - 1); s.wx = L.fx; s.wz = L.fz; s.go = 0; s.far = hypot(s.x - S.x, s.z - S.z); }
        // Those in front set off in time for theirs, and are then on their own until they are sitting
        const h = L.met + L.plan.start * L.speed, k = cross(h); if (k >= 0 && foot < 120 && !this.mine(L, k)) {
          const go = q.filter(s => s.ready).slice(0, min(L.seats, 1 + floor(Math.random() * L.seats))), id = `${L.i}:${k}:${this.lap(L, k) + +(h < 0)}`, n = go.length; const spots = go.map(s => q.indexOf(s)), at = go.map((_, j) => this.order(spots.map(i => i % 2), j)); if (n || foot < 45) { const l = []; go.forEach((s, j) => { l[at[j]] = s.v; }); this.full.set(id, l); } if (this.full.size > 600) this.full.delete(this.full.keys().next().value);
          go.forEach((s, j) => { const i = spots[j], row = floor(i / 2), lane = L.W + (i % 2 ? .65 : -.65), [x, z] = this.lifts.spot(L, lane, -L.plan.line - 1.9 * row); q.splice(q.indexOf(s), 1); s.on = 'chair'; s.A = { k, lane, row, e: this.seats(L, n)[at[j]], r: { x: s.x - x, z: s.z - z }, yaw: atan2(s.wx, -s.wz) }; this.held.add(s.v); s.Y = this.core.height(s.x, s.z); s.sit = 0; }); } }
      // Coming up to the top they are somebody again, just before they get off
      if (top < 260) { const k = cross(L.up - 5 * L.speed), runs = this.from.get(L.name); if (k >= 0 && runs) { const l = this.riders(L, k), at = this.seats(L, l.length); l.forEach((v, j) => { if (this.held.has(v)) return; const s = this.spare(S); if (!s) return; this.send(s, this.pick(runs), 1, v); Object.assign(s, { on: 'chair', L, A: { k, e: at[j], up: true, top: true }, far: top }); s.A.to = this.toward(s, L); this.held.add(v); this.carry(s, 0); }); } }
    }
    for (const s of this.all) if (s.on === 'chair' && !s.A.top && s.A.up) { s.A.top = this.lifts.due(s.L, s.A.k).s > s.L.len - 30; if (s.A.top) s.A.to = this.toward(s, s.L); }
  }
  /** Places on a chair for so many, from left to right, and who takes which: those who waited on the left sit on the left */
  seats(L, n) { return Array.from({ length: n }, (_, j) => L.kind === 'tbar' ? (j ? .34 : -.34) /* one alone has half of it */ : (j - (n - 1) / 2) * .56); }
  order(right, j) { return right.filter((r, i) => r < right[j] || r === right[j] && i < j).length; }
  /** Fill in those too far for a body, and everyone on the chairs. `cam`: where from. */
  begin(cam) {
    this.n = this.crowd.map(() => ({ n: 0, near: 0 })); this.cam = cam.position; const night = this.lamps.geometry.attributes.position; let m = 0; for (const s of this.all) { if (!s.on) continue; const l = hypot(s.x - this.cam.x, s.z - this.cam.z); if (l > GONE) continue; const sit = s.on === 'chair' ? s.sit : 0, y = s.body ? s.y : sit ? s.ground + (s.hang - 2.5 - .42 * s.size - s.ground) * sit : this.core.height(s.x, s.z); if (s.on === 'run' || s.on === 'off' || s.go > .3) night.setXYZ(m++, s.x + s.wx * .14, y + 1.62 * s.size, s.z + s.wz * .14); if (s.body || l > FAR) continue;
      const e = .9, up = atan2(this.core.height(s.x + s.wx * e, s.z + s.wz * e) - this.core.height(s.x - s.wx * e, s.z - s.wz * e), 2 * e), still = s.go < .4 || s.on === 'line' || s.on === 'chair'; this.put(s.kit, s.x, y, s.z, atan2(-s.wx, -s.wz) - (s.kit ? 0 : 1.5708 * (1 - sit)), s.v, still ? sit : s.kit ? up : -s.lean, still ? 0 : 5.5 + (s.kit ? s.lean : up), s.size); } this.lamps.geometry.setDrawRange(0, m); night.needsUpdate = true;
  }
  put(kit, x, y, z, a, v, sit, act, size) { if (kit < 2 && hypot(x - this.cam.x, z - this.cam.z) > 110) kit += 4; if (this.n[kit].n >= MANY(kit)) return; const how = worth(x, y + 1, z, 2.5, 1e9, SHORT); if (!how) return; const g = this.crowd[kit].geometry.attributes, i = slot(this.n[kit], how > 1, [[g.aQ.array, 4], [g.aR.array, 4]]); g.aQ.array.set([x, y + .033, z, a], i * 4); g.aR.array.set([v, sit, act, size], i * 4); }
  /** One chair, as the lift puts it where it is */
  seat(L, k, c) { if (!this.visible || c.f >= 1 || hypot(c.x - this.cam.x, c.z - this.cam.z) > FAR) return; const l = this.riders(L, k), n = l.length, at = this.seats(L, n), tbar = L.kind === 'tbar', back = c.back ?? 0; for (let j = 0; j < n; j++) { const v = l[j]; if (this.held.has(v)) continue; const e = at[j], x = c.x + e * cos(c.turn) + back * sin(c.turn), z = c.z - e * sin(c.turn) + back * cos(c.turn), size = .88 + .15 * chance(v * 1e9, 2); const kit = +(chance(v * 1e9, 1) < .62); if (tbar) this.towed(kit, x, this.core.height(x, z), z, c.turn, v, size); else this.put(kit, x, c.y - 2.5 - .42 * size, z, c.turn, v, 1, 0, size); } return n > 0; }
  /** On a T-bar: standing, and tipped as the snow is. `a`: the way their back is turned. */
  towed(kit, x, y, z, a, v, size, at = kit) { const s = sin(a) * .8, c = cos(a) * .8, up = atan2(this.core.height(x - s, z - c) - this.core.height(x + s, z + c), 1.6); this.put(at, x, y, z, a - (kit ? 0 : 1.5708), v, kit ? up : 0, 15.5 + (kit ? 0 : up), size); }
  /** Whoever is beside you on the lift, with what they ride on their feet */
  beside(f) { if (f && !f.own && f.tow) this.towed(f.kit, f.x, f.y, f.z, f.home, f.v, f.size, 2 + f.kit); else if (f && !f.own) this.put(2 + f.kit, f.x, f.y, f.z, f.a, f.v, f.sit, f.act, f.size); }
  end() { this.crowd.forEach((m, i) => { m.count = this.visible ? this.n[i].n : 0; m.userData.near = this.visible ? this.n[i].near : 0; for (const k of ['aQ', 'aR']) { const a = m.geometry.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n[i].n * 4); a.needsUpdate = true; } }); }
}
