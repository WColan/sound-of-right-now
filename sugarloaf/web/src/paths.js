// The Outdoor Center's ski trails. They are kept apart from the lift-served ones: no run goes down them, and they are counted by themselves.
/** Where the Outdoor Center is, and what it is called on the map */
export const CENTER = { name: 'Outdoor Center', x: 1352, z: -5122 };
/** Metres to each side that are still on one, how finely it is followed, and how much of it has to be skied to count */
const WIDE = 6, BIT = 25, ENOUGH = .6, CELL = 64;
export class Paths {
  /** `pieces`: as in mountain.json. Those with the same name are one trail. */
  constructor(pieces = []) {
    this.pieces = pieces.map(p => ({ ...p, p: Array.from({ length: p.pts.length / 2 }, (_, i) => [p.pts[i * 2], p.pts[i * 2 + 1]]) })); const by = Map.groupBy(this.pieces.filter(p => p.name), p => p.name);
    /** By name: the pieces of each, its length, and the difficulty of most of it */
    this.list = [...by].map(([name, pieces]) => { const of = [0, 0, 0, 0]; for (const p of pieces) of[p.rate] += p.len; return { name, pieces, len: pieces.reduce((a, p) => a + p.len, 0), rate: of.indexOf(Math.max(...of)) }; }).sort((a, b) => a.name.localeCompare(b.name));
    this.cells = new Map(); this.done = new Map(this.list.map(t => [t.name, new Set()])); this.all = new Map(this.list.map(t => [t.name, new Set()]));
    this.pieces.forEach((o, n) => { let d = 0; for (let i = 1; i < o.p.length; i++) { const [a, b] = o.p[i - 1], [c, e] = o.p[i], s = { o, a, b, dx: c - a, dz: e - b, len: Math.hypot(c - a, e - b), d0: d, bit: `${n}/${Math.floor(d / BIT)}` }; d += s.len; this.all.get(o.name)?.add(s.bit); const k = `${Math.floor((a + c) / 2 / CELL)},${Math.floor((b + e) / 2 / CELL)}`; this.cells.has(k) ? this.cells.get(k).push(s) : this.cells.set(k, [s]); } });
  }
  /** The nearest one within `far`: its piece, metres from the middle, the nearest point, the way it goes, metres right of the middle (`u`) and along the piece (`at`). Null if there is none. */
  near(x, z, far = 50) {
    const r = Math.ceil((far + 8) / CELL), i = Math.floor(x / CELL), j = Math.floor(z / CELL); let best = null, least = far; for (let a = i - r; a <= i + r; a++) for (let b = j - r; b <= j + r; b++) for (const s of this.cells.get(`${a},${b}`) ?? []) {
      const t = Math.min(1, Math.max(0, ((x - s.a) * s.dx + (z - s.b) * s.dz) / (s.len * s.len || 1))), px = s.a + s.dx * t, pz = s.b + s.dz * t, out = Math.hypot(px - x, pz - z); if (out < least) { least = out; best = { piece: s.o, out, x: px, z: pz, wx: s.dx / (s.len || 1), wz: s.dz / (s.len || 1), bit: s.bit, at: s.d0 + t * s.len, u: Math.sign(((x - px) * -s.dz + (z - pz) * s.dx) / (s.len || 1) || 1) * out }; }
    } return best;
  }
  /** Skiing at a place. Gives back the name of a trail the moment enough of it has been covered. */
  ski(x, z) { const n = this.near(x, z, WIDE), name = n?.piece.name; if (!name) return ''; const got = this.done.get(name), need = this.all.get(name).size * ENOUGH; if (got.has(n.bit)) return ''; const before = got.size; got.add(n.bit); return before < need && got.size >= need ? name : ''; }
  /** Where to set off along one: the end nearest the Outdoor Center, a little way in, looking along it */
  start(t) { let best = null, least = 1e9; for (const { p } of t.pieces) if (p.length > 2) for (const q of [p, [...p].reverse()]) { const d = Math.hypot(q[0][0] - CENTER.x, q[0][1] - CENTER.z); if (d < least) { least = d; best = q; } } const [[a, b], [x, z]] = best; return { x, z, yaw: Math.atan2(x - a, -(z - b)) }; }
}
