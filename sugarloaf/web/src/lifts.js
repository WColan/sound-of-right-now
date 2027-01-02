// The fifteen lifts, on their real lines and towers, turning at their real speeds.
import { CAST, slot, worth } from './view.js';
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { GLSL, U, LEAN } from './light.js';
import { DARK, Mold, STEEL, WARM, WOOD, col, solid } from './mold.js';

const STEP = 5, HIGH = 10.5, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), UP = new Vector3(0, 1, 0);
// A flat ribbon turned to face the camera, in the world and not on the screen, so it holds its shape where it passes close by or behind. Thinner than a pixel, it is drawn a pixel wide and fainter, and right beside the camera, where the line comes down behind a chair, it is gone.
const ROPE = () => new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...U, uSee: { value: new Vector3(1, 1, 1) } }, vertexShader: `attribute vec4 aD;uniform vec3 uSee;varying vec3 vP;varying float vA;void main(){vP=position;vec4 m=viewMatrix*vec4(position,1.);vec3 d=mat3(viewMatrix)*aD.xyz,o=cross(d,m.xyz);float l=length(o),far=length(m.xyz),thin=.62*far/uSee.z,w=max(.030,thin);vA=min(1.,.030/thin);m.xyz+=o/max(l,1e-4)*aD.w*w;gl_Position=projectionMatrix*m;}`,
  fragmentShader: `precision highp float;varying vec3 vP;varying float vA;${GLSL}void main(){vec3 v=vP-cameraPosition;float d=length(v);gl_FragColor=vec4(show(air(vec3(.055,.058,.062)*(uKey*.6+uAmb),v,d)),vA*.92*smoothstep(1.6,4.2,d));}` });
/** Something to sit in or hold, hanging from nothing at 0, 0, 0 and facing away */
const HANG = { chair(m, w) { m.tube([0, .1, 0], [0, -1.35, .06], .035, .035, STEEL, { sides: 6 }); m.box([0, .06, 0], [.07, .10, .22], DARK); m.tube([-w, -1.42, .10], [w, -1.42, .10], .032, .032, STEEL, { sides: 6 }); m.tube([0, -1.35, .06], [0, -1.42, .10], .035, .035, STEEL, { sides: 6 }); for (const e of [-w, w]) { m.tube([e, -1.42, .10], [e, -2.52, .22], .028, .028, STEEL, { sides: 5 }); m.tube([e, -2.52, .22], [e, -2.58, -.26], .026, .026, STEEL, { sides: 5 }); } m.box([0, -2.55, 0], [w, .045, .24], DARK); m.box([0, -2.18, .25], [w, .24, .035], col('#23303c')); m.tube([-w, -2.05, -.20], [w, -2.05, -.20], .02, .02, STEEL, { sides: 5 }); for (const e of [-w * .9, w * .9]) m.tube([e, -2.05, -.20], [e, -1.95, .20], .018, .018, STEEL, { sides: 4 }); },
  bar(m) { m.box([0, 0, 0], [.10, .22, .16], DARK); m.tube([0, -.2, 0], [0, -3.7, .35], .010, .010, DARK, { sides: 4 }); m.tube([0, -3.7, .35], [0, -5.0, .42], .022, .022, WOOD, { sides: 5 }); m.tube([-.55, -5.05, .42], [.55, -5.05, .42], .03, .03, WOOD, { sides: 6 }); } };

export class Lifts extends Group {
  /** Where to stand on getting off, and which way to face: snow with room round it, looking down the slope */
  off(L) {
    const g = this.core.cover[0], free = (x, z) => { for (let a = 0; a < 9; a++) { const r = a ? 4.5 : 0, k = (Math.round((z + Math.cos(a * .785) * r - g.z0) / g.step)) * g.n + Math.round((x + Math.sin(a * .785) * r - g.x0) / g.step); if (g.kind[k] || (g.wood[k] >> 4) > 2) return false; } return true; }, to = Math.atan2(L.fx, -L.fz), h = (x, z) => this.core.height(x, z), down = (x, z) => Math.atan2(h(x - 25, z) - h(x + 25, z), h(x, z + 25) - h(x, z - 25));
    for (const l of [9, 13, 18, 24, 32, 42]) for (const t of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6]) { const x = L.bx + Math.sin(to + t) * l, z = L.bz - Math.cos(to + t) * l; if (free(x, z)) return [x, z, down(x, z)]; } return [L.bx + L.fx * 9, L.bz + L.fz * 9, to];
  }
  constructor(core) {
    super(); this.core = core; this.solid = solid(); this.many = solid(true); this.rope = ROPE(); this.shadows = []; const h = (x, z) => core.height(x, z), rope = { p: [], d: [], ix: [] }, posts = [], heads = [], m4 = new Matrix4(), q = new Quaternion();
    this.all = core.map.lifts.map((l, i) => {
      const [ax, az] = l.a, [bx, bz] = l.b, flat = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / flat, fz = (bz - az) / flat, along = ([x, z]) => (x - ax) * fx + (z - az) * fz, fast = /Super|Express/.test(l.name), W = l.kind === 'tbar' ? 1.5 : fast ? 3 : l.seats > 3 ? 2.6 : 2.1, end = l.kind === 'tbar' ? 4.6 : fast ? 5.2 : 3.35, o = { ...l, i, ax, az, bx, bz, fx, fz, W, fast };
      if (l.kind === 'carpet') { o.len = flat; o.speed = flat / (l.minutes * 60); this.carpet(o); return o; }
      const tall = l.kind === 'tbar' ? 6.6 : HIGH, P = [{ x: ax, z: az, y: h(ax, az), top: h(ax, az) + end }, ...l.towers.map(t => [along(t), t]).filter(([d]) => d > 7 && d < flat - 7).sort((a, b) => a[0] - b[0]).map(([d, [x, z]]) => ({ x, z, y: h(x, z), top: h(x, z) + (d < 45 || d > flat - 45 ? Math.min(tall, end + 2) : tall), tower: true })), { x: bx, z: bz, y: h(bx, bz), top: h(bx, bz) + end }];
      for (let k = 0; k < 4; k++) for (let j = 1; j < P.length - 1; j++) { const u = Math.hypot(P[j].x - P[j - 1].x, P[j].z - P[j - 1].z), v = Math.hypot(P[j + 1].x - P[j].x, P[j + 1].z - P[j].z), line = P[j - 1].top + (P[j + 1].top - P[j - 1].top) * u / (u + v); P[j].top = clamp(line - .5, P[j].top, P[j].y + 19); }
      // The way of the rope, every few metres, hanging a little between towers but never near the ground
      const R = []; let len = 0; for (let j = 0; j + 1 < P.length; j++) { const a = P[j], b = P[j + 1], L = Math.hypot(b.x - a.x, b.top - a.top, b.z - a.z), n = Math.max(1, Math.round(L / STEP)); for (let k = j ? 1 : 0; k <= n; k++) { const u = k / n, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, y = Math.max(a.top + (b.top - a.top) * u - L * .06 * u * (1 - u), h(x, z) + (l.kind === 'tbar' ? 4.4 : 3.3)); if (R.length) { const c = R[R.length - 1]; len += Math.hypot(x - c.x, y - c.y, z - c.z); } R.push({ x, y, z, s: len }); } }
      Object.assign(o, { P, R, len, arc: Math.PI * W, speed: len / (l.minutes * 60), run: 0 }); o.loop = 2 * (len + o.arc); o.n = Math.round(o.loop / (fast ? 27 : l.kind === 'tbar' ? 19 : 15)); o.gap = o.loop / o.n; o.rate = o.speed;
      for (const e of [-1, 1]) { const k0 = rope.p.length / 3; R.forEach((r, k) => { const a = R[Math.max(0, k - 1)], b = R[Math.min(R.length - 1, k + 1)], g = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), x = r.x - fz * W * e, z = r.z + fx * W * e; for (const s of [-1, 1]) { rope.p.push(x, r.y, z); rope.d.push((b.x - a.x) / g, (b.y - a.y) / g, (b.z - a.z) / g, s); } if (k) { const t = k0 + k * 2; rope.ix.push(t - 2, t - 1, t, t - 1, t + 1, t); } }); }
      const turn = Math.atan2(-fx, -fz); for (const p of P) if (p.tower) { q.setFromAxisAngle(UP, turn); posts.push(m4.compose(new Vector3(p.x, p.y - 1, p.z), q, new Vector3(l.kind === 'tbar' ? .7 : 1, p.top - p.y + 1, l.kind === 'tbar' ? .7 : 1)).clone()); heads.push(m4.compose(new Vector3(p.x, p.top, p.z), q, new Vector3(W / 2.6, 1, 1)).clone()); this.shadows.push([p.x, p.z, p.top - p.y, 0]); }
      this.ends(o); return o;
    });
    { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(rope.p), 3)); g.setAttribute('aD', new BufferAttribute(new Float32Array(rope.d), 4)); g.setIndex(rope.ix); const m = new Mesh(g, this.rope); m.frustumCulled = false; m.renderOrder = 3; this.add(m); }
    const make = f => { const m = new Mold().at({ x: 0, y: 0, z: 0, dx: 0, dz: 1, v: 0, cap: .8 }); f(m); return m.done(); }, put = (g, list) => { const m = new InstancedMesh(g, this.many, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.frustumCulled = false; this.add(m); (this.fixed ??= []).push({ m, list }); };
    put(make(m => m.tube([0, 0, 0], [0, 1, 0], .36, .25, STEEL, { sides: 12, cap: 0 })), posts); put(make(m => { m.box([0, .28, 0], [2.95, .15, .17], STEEL); for (const e of [-2.6, 2.6]) { m.box([e, .06, 0], [.08, .10, 1.15], DARK); for (const z of [-.95, -.55, -.15, .25, .65, 1.0]) m.tube([e - .05, -.06, z], [e + .05, -.06, z], .13, .13, DARK, { sides: 8, cap: 0 }); m.box([e * 1.12, .42, 0], [.18, .02, 1.1], STEEL); } }), heads);
    // Chairs of each width, and T-bars, wherever they are on their ropes
    this.sets = new Map(); for (const o of this.all) if (o.R) { const k = o.kind === 'tbar' ? 0 : o.seats; if (!this.sets.has(k)) this.sets.set(k, { most: 0, list: [] }); const s = this.sets.get(k); s.most += o.n; s.list.push(o); }
    for (const [k, s] of this.sets) { s.mesh = new InstancedMesh(make(m => k ? HANG.chair(m, this.wide(k)) : HANG.bar(m)), this.many, s.most); s.mesh.instanceMatrix.setUsage(DynamicDrawUsage); s.mesh.frustumCulled = false; this.add(s.mesh); }
  }
  wide(seats) { return .12 + .24 * seats; }
  ends(o) {
    const { fx, fz, W } = o; for (const [x, z, s] of [[o.ax, o.az, -1], [o.bx, o.bz, 1]]) {
      const y = this.core.height(x, z), top = o.R[s < 0 ? 0 : o.R.length - 1].y - y, m = new Mold().at({ x, y, z, dx: fx * s, dz: fz * s, v: .4, cap: 1 }); // along is away from the lift
      if (o.fast) { const c = col('#d9dcdd', 10); m.box([0, top + .75, -4], [W + 1.2, 1.05, 8.5], c); m.box([0, top + .25, -4], [W + 1.24, .28, 8.55], col('#20435f', 10)); m.box([0, top + 1.9, -4], [W + .7, .14, 8.1], c, { cap: 1 }); for (const b of [-9.5, 1.2]) m.box([0, (top - 2) / 2 - .5, b], [.45, (top + 1) / 2, .6], STEEL); }
      else { m.tube([0, top + .05, 0], [0, top + .22, 0], W + .08, W + .08, STEEL, { sides: 26 }); m.box([0, top / 2 - .6, 0], [.32, top / 2 + .9, .32], STEEL); m.box([0, top + .55, -1.4], [.22, .22, 2.4], STEEL); m.box([0, top / 2 - .6, -3.6], [.22, top / 2 + 1.1, .22], STEEL); }
      if (o.kind !== 'tbar') { const e = -(W + 4.2), b = -3; m.box([e, 1.05, b], [1.35, 1.35, 1.6], col('#6a5442', 6)); m.box([e, 2.5, b], [1.65, .12, 1.95], DARK, { cap: 1 }); m.quilt([e - 1.6, 2.62, b - 1.9], [e + 1.6, 2.62, b - 1.9], [e + 1.6, 2.62, b + 1.9], [e - 1.6, 2.62, b + 1.9], .28); m.quad([e + 1.37, .95, b - 1], [e + 1.37, .95, b + 1], [e + 1.37, 1.95, b + 1], [e + 1.37, 1.95, b - 1], WARM, { cap: 0, e: .5, f: 4 }); }
      const g = new Mesh(m.done(), this.solid); this.add(g); this.shadows.push([x, z, top + 1, 2]);
    }
  }
  /** A moving belt on the snow */
  carpet(o) { const m = new Mold(), n = Math.max(2, Math.round(o.len / 4)); for (let k = 0; k < n; k++) { const p = u => { const x = o.ax + (o.bx - o.ax) * u, z = o.az + (o.bz - o.az) * u; return [x, this.core.height(x, z), z]; }, a = p(k / n), b = p((k + 1) / n); m.at({ x: a[0], y: a[1], z: a[2], dx: o.fx, dz: o.fz, v: .2, cap: 0 }); const l = o.len / n, r = b[1] - a[1]; m.quad([-.42, .10, 0], [.42, .10, 0], [.42, .10 + r, l], [-.42, .10 + r, l], [.035, .037, .04], { foot: 3 }); for (const e of [-.52, .52]) m.quad([e, -.1, 0], [e, -.1 + r, l], [e, .16 + r, l], [e, .16, 0], STEEL, { foot: 2 }); } this.add(new Mesh(m.done(), this.solid)); }
  /** Where the rope is `s` metres up from the bottom */
  at(o, s) { const R = o.R; let a = 0, b = R.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (R[m].s > s) b = m; else a = m; } const p = R[a], q = R[b], u = clamp((s - p.s) / (q.s - p.s || 1), 0, 1), t = this.t ??= {}, o0 = R[a - 1] ?? p, o1 = R[b + 1] ?? q, u2 = u * u, u3 = u2 * u, l = q.s - p.s, m0 = l / (q.s - o0.s || 1), m1 = l / (o1.s - p.s || 1); for (const k of ['x', 'y', 'z']) t[k] = p[k] * (2 * u3 - 3 * u2 + 1) + (q[k] - o0[k]) * m0 * (u3 - 2 * u2 + u) + q[k] * (3 * u2 - 2 * u3) + (o1[k] - p[k]) * m1 * (u3 - u2); return t; }
  /** A chair by its number: where, which way it faces, and how far up it is, 0 to 1. Those going down count from 1 to 2. */
  chair(o, k) {
    let s = (k * o.gap + o.run) % o.loop, { len, arc, W, fx, fz } = o, side = 1, on = 0, turn = 0, f; if (s < len) f = s / len; else if ((s -= len) < arc) { turn = s / W; f = 1; } else if ((s -= arc) < len) { side = -1; f = 1 + s / len; s = len - s; } else { turn = Math.PI + (s - len) / W; s = 0; f = 2; }
    if (turn) { s = turn > Math.PI ? 0 : len; side = Math.cos(turn); on = Math.sin(turn) * W; } const p = this.at(o, clamp(s, 0, len)), a = Math.atan2(-fx, -fz) + (turn || (side < 0 ? Math.PI : 0)); return { x: p.x - fz * W * side + fx * on, y: p.y - .1, z: p.z + fx * W * side + fz * on, turn: a, f };
  }
  /** The chair nearest the bottom that is about to go up */
  next(o) { const k = Math.ceil((o.loop - o.run) / o.gap) % o.n; return k; }
  /** The lift whose foot is closest */
  nearest(x, z) { let best = null, least = 1e9; for (const o of this.all) { const l = Math.hypot(o.ax - x, o.az - z); if (l < least) { least = l; best = o; } } return [best, least]; }
  /** Which are stopped for wind. `on`: the one being ridden, which finishes first. */
  wind(gust, stop, exposed, on) { for (const o of this.all) { o.hold = gust >= stop && exposed(o); if (o !== on) o.rate = o.hold ? 0 : o.speed; } }
  move(dt) { for (const o of this.all) if (o.R) { o.run += o.rate * dt; if (o.run >= o.loop) { o.run -= o.loop; o.laps = (o.laps ?? 0) + 1; } } }
  /** `seat`: told where each chair is as it is drawn */
  update(cam, w, h, seat) {
    this.rope.uniforms.uSee.value.set(w, h, h / (2 * Math.tan(cam.fov * Math.PI / 360)));
    // Towers stand still, so those near enough for a shadow are only put first again after a while on the way
    if (!this.by || Math.hypot(this.by.x - cam.position.x, this.by.z - cam.position.z) > 30) { this.by = { x: cam.position.x, z: cam.position.z }; for (const { m, list } of this.fixed) { const e = m.instanceMatrix.array, had = { n: 0, near: 0 }; for (const x of list) x.toArray(e, slot(had, Math.hypot(x.elements[12] - this.by.x, x.elements[14] - this.by.z) < CAST + 30, [[e, 16]]) * 16); m.userData.near = had.near; m.instanceMatrix.needsUpdate = true; } }
    for (const { mesh, list } of this.sets.values()) { const e = mesh.instanceMatrix.array, had = { n: 0, near: 0 }, lists = [[e, 16]]; for (const o of list) { if (Math.min(Math.hypot(o.ax - cam.position.x, o.az - cam.position.z), Math.hypot(o.bx - cam.position.x, o.bz - cam.position.z)) - o.len / 2 > 2600) continue; for (let k = 0; k < o.n; k++) { const c = this.chair(o, k); seat?.(o, k, c); const how = worth(c.x, c.y - 1.5, c.z, 4, LEAN ? 1000 : 1700); if (!how) continue; const a = Math.cos(c.turn), s = Math.sin(c.turn), i = slot(had, how > 1, lists) * 16; e[i] = a; e[i + 1] = 0; e[i + 2] = -s; e[i + 3] = 0; e[i + 4] = 0; e[i + 5] = 1; e[i + 6] = 0; e[i + 7] = 0; e[i + 8] = s; e[i + 9] = 0; e[i + 10] = a; e[i + 11] = 0; e[i + 12] = c.x; e[i + 13] = c.y; e[i + 14] = c.z; e[i + 15] = 1; } } const { n } = had; mesh.count = n; mesh.userData.near = had.near; mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true; }
  }
}
