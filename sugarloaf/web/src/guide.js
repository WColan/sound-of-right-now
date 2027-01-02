// The compass and the mini map: which way you are looking, and the trails round you with their names, seen from above with the way you look at the top.
// x is metres east and z metres south, as everywhere else in the game. Bearings are degrees clockwise from north.
import { CENTER, Paths } from './paths.js';

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], TAU = Math.PI * 2;
/** Colours as on the trail signs and the trail map: green, blue, black, double black */
const INK = ['#1f9d55', '#2f7fe0', '#11141a', '#11141a'], NORDIC = '#00838a', ROPE = '#c01f2e', BED = '#d3dae3', GROUND = '#f3f6f9', YOU = '#ff2e88';
const FONT = 'ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif';
/** How much ground each setting shows, as metres from the middle to the edge. 0 is off. */
export const RANGES = [0, 150, 300, 600];

/** Degrees clockwise from north of a direction on the ground */
export const bearing = (dx, dz) => ((Math.atan2(dx, -dz) * 180 / Math.PI) % 360 + 360) % 360;
/** The nearest of the eight points of the compass */
export const point = deg => POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
/** A place relative to you, turned so that the way you look is up: pixels right and down from the middle, at `k` pixels a metre. `h`: your bearing in radians. */
export const turn = (dx, dz, h, k) => { const c = Math.cos(h), s = Math.sin(h); return [(dx * c + dz * s) * k, (-dx * s + dz * c) * k]; };
/** The angle to write along a line going from (ax, ay) to (bx, by) on screen, never upside down */
export const upright = (ax, ay, bx, by) => { let a = Math.atan2(by - ay, bx - ax); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; return a; };

/** Whether two turned boxes overlap. Each: middle x, y, cos and sin of its turn, half width w and half height h. */
export const overlap = (a, b) => { for (const [c, s] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) { const reach = o => Math.abs(o.w * (o.c * c + o.s * s)) + Math.abs(o.h * (-o.s * c + o.c * s)); if (Math.abs((b.x - a.x) * c + (b.y - a.y) * s) > reach(a) + reach(b)) return false; } return true; };

/** The strip at the top of the screen: the points of the compass going by, and the bearing you look along */
export class Compass {
  constructor(box) { this.box = box; this.c = box.querySelector('canvas'); this.g = this.c.getContext('2d'); this.text = box.querySelector('b'); this.was = null; this.said = ''; }
  /** `h`: bearing in degrees */
  draw(h) {
    const { c, g } = this, r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, t = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(t * r); this.was = null; }
    const said = `${point(h)} ${Math.round(h) % 360}°`; if (said !== this.said) this.text.textContent = this.said = said;
    if (this.was !== null && Math.abs(((h - this.was + 540) % 360) - 180) < .25) return; this.was = h;
    const span = 110, k = w / span; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, t); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineCap = 'round';
    for (let d = Math.ceil((h - span / 2) / 5) * 5; d <= h + span / 2; d += 5) {
      const x = w / 2 + (d - h) * k, n = ((d % 360) + 360) % 360, big = n % 45 === 0, fade = 1 - Math.abs(x - w / 2) / (w / 2); g.globalAlpha = Math.max(0, Math.min(1, fade * 1.6));
      g.strokeStyle = '#fff'; g.lineWidth = big ? 2 : 1.2; g.beginPath(); g.moveTo(x, t - 2); g.lineTo(x, t - (big ? 11 : n % 15 === 0 ? 8 : 5)); g.stroke();
      if (big) { g.fillStyle = n === 0 ? '#ff6b6b' : '#fff'; g.font = `${n % 90 === 0 ? 700 : 500} ${n % 90 === 0 ? 15 : 12}px ${FONT}`; g.fillText(POINTS[n / 45], x, t - 14); }
    }
    g.globalAlpha = 1;
  }
}

/** Every trail, lift and Nordic trail as lines on the ground, drawn round you */
export class MiniMap {
  /** `core`: the mountain, as from core.js */
  constructor(box, core) {
    Object.assign(this, { box, c: box.querySelector('canvas'), range: 0, at: 0 }); this.g = this.c.getContext('2d'); this.scale = box.querySelector('small');
    const { trails, lifts } = core.map, fit = p => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, x1, z0, z1]; };
    /** Down the middle of each trail every 12 m, with half its width */
    this.trails = trails.map((t, i) => { const n = Math.max(2, Math.ceil(t.len / 12)), p = [], half = []; for (let k = 0; k <= n; k++) { const q = core.spot(i + 1, Math.min(t.len - .5, t.len * k / n)); p.push([q.x, q.z]); half.push(q.half); } return { i, name: t.name, rate: t.rate, glade: !!t.glade, p, half: half.reduce((a, b) => a + b, 0) / half.length, box: fit(p) }; });
    this.lifts = lifts.map(l => ({ name: l.name, p: [l.a, l.b], box: fit([l.a, l.b]) }));
    this.ways = new Paths(core.map.paths).pieces.map(o => ({ name: o.name, p: o.p, box: fit(o.p) }));
  }
  get on() { return this.range > 0; }
  /** Which of RANGES to show */
  set(n) { this.at = (n + RANGES.length) % RANGES.length; this.range = RANGES[this.at]; this.box.hidden = !this.range; if (this.range) this.scale.textContent = `${this.range} m`; this.last = 0; }
  /**
   * `me`: x, z and the bearing the rider faces, in radians. `h`: the bearing you look along, in radians, which is up.
   * `here`: the trail underfoot, as an index into the trails, or -1. `way`: the name of the Nordic trail underfoot, or ''.
   */
  draw(me, h, here = -1, way = '', now = performance.now()) {
    if (!this.range || now - this.last < 60) return; this.last = now; const { c, g } = this, r = Math.min(2, devicePixelRatio || 1), size = c.clientWidth; if (!size) return; if (c.width !== Math.round(size * r)) c.width = c.height = Math.round(size * r);
    const R = size / 2, k = R / this.range, reach = this.range * 1.45, { x, z } = me, near = b => b[1] > x - reach && b[0] < x + reach && b[3] > z - reach && b[2] < z + reach, at = ([px, pz]) => { const [sx, sy] = turn(px - x, pz - z, h, k); return [R + sx, R + sy]; };
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, size, size); g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, TAU); g.fillStyle = GROUND; g.globalAlpha = .9; g.fill(); g.globalAlpha = 1; g.clip(); g.lineCap = g.lineJoin = 'round';
    const trails = this.trails.filter(t => near(t.box)), ways = this.ways.filter(t => near(t.box)), lifts = this.lifts.filter(t => near(t.box)), path = p => { g.beginPath(); p.forEach((q, n) => { const [sx, sy] = at(q); n ? g.lineTo(sx, sy) : g.moveTo(sx, sy); }); };
    // The snow of each trail as wide as it is, then the line down the middle in its colour
    g.strokeStyle = BED; for (const t of trails) { g.lineWidth = Math.max(4, t.half * 2 * k); path(t.p); g.stroke(); }
    for (const t of ways) { g.strokeStyle = NORDIC; g.lineWidth = t.name === way && way ? 3.4 : 2.2; g.setLineDash(t.name ? [] : [3, 4]); path(t.p); g.stroke(); } g.setLineDash([]);
    for (const t of trails) { const mine = t.i === here; g.strokeStyle = INK[t.rate] ?? INK[0]; g.lineWidth = mine ? 3.6 : 2.2; g.setLineDash(t.glade ? [4, 4] : []); path(t.p); g.stroke(); } g.setLineDash([]);
    g.strokeStyle = ROPE; g.lineWidth = 1.6; for (const l of lifts) { path(l.p); g.stroke(); const [ax, ay] = at(l.p[0]); g.fillStyle = ROPE; g.fillRect(ax - 2.5, ay - 2.5, 5, 5); }
    { const [sx, sy] = at([CENTER.x, CENTER.z]); if (Math.hypot(sx - R, sy - R) < R) { g.fillStyle = NORDIC; g.fillRect(sx - 5, sy - 5, 10, 10); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(sx - 5, sy - 5, 10, 10); } }
    this.names(trails, ways, lifts, at, R, here, way);
    // The one underfoot again, over the names, so that nothing hides it
    for (const t of ways) if (way && t.name === way) { g.strokeStyle = NORDIC; g.lineWidth = 3.4; path(t.p); g.stroke(); }
    for (const t of trails) if (t.i === here) { g.strokeStyle = INK[t.rate] ?? INK[0]; g.lineWidth = 3.6; g.setLineDash(t.glade ? [4, 4] : []); path(t.p); g.stroke(); g.setLineDash([]); }
    // You, facing the way you ride. The way you look is always up.
    g.save(); g.translate(R, R); g.rotate(me.face - h); g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fillStyle = YOU; g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fill(); g.restore();
    g.restore();
    // North on the rim
    { const [sx, sy] = turn(0, -1, h, R - 11); g.font = `700 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.beginPath(); g.arc(R + sx, R + sy, 9, 0, TAU); g.fillStyle = '#0b1020'; g.fill(); g.fillStyle = '#ff6b6b'; g.fillText('N', R + sx, R + sy + .5); }
    g.beginPath(); g.arc(R, R, R - 1, 0, TAU); g.strokeStyle = '#ffffffcc'; g.lineWidth = 2; g.stroke();
  }
  /** Names along their lines: the one underfoot first, then the nearest. None on top of another, over you, or past the rim. */
  names(trails, ways, lifts, at, R, here, way) {
    const { g } = this, put = [{ x: R, y: R, c: 1, s: 0, w: 10, h: 10 }], items = new Map(), add = (t, kind) => {
      // Places it could go along each line. The best are a little way out from the middle, clear of you.
      const k = kind + t.name, first = kind === 0 && t.i === here || kind === 1 && t.name === way, o = items.get(k) ?? { name: t.name, kind, first: false, d: 1e9, spots: [] }; o.first ||= first;
      for (let n = 0; n < t.p.length - 1; n++) { const a = at(t.p[n]), b = at(t.p[n + 1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .5) continue; const turned = upright(...a, ...b), many = Math.ceil(l / 8); for (let m = 0; m < many; m++) { const f = (m + .5) / many, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, d = Math.hypot(x - R, y - R); if (d > R * .86) continue; o.d = Math.min(o.d, d); o.spots.push({ x, y, a: turned, d }); } }
      if (o.spots.length) items.set(k, o);
    };
    for (const t of trails) if (t.name) add(t, 0); for (const t of ways) if (t.name) add(t, 1); for (const l of lifts) add(l, 2);
    const order = [...items.values()].sort((a, b) => b.first - a.first || a.kind - b.kind || a.d - b.d); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let shown = 0; const write = (o, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.strokeText(o.name, 0, 0); g.fillStyle = o.kind === 1 ? NORDIC : o.kind === 2 ? ROPE : '#0b1020'; g.fillText(o.name, 0, 0); g.restore(); };
    for (const o of order) {
      if (shown >= (R < 75 ? 5 : 10)) break; g.font = `${o.first ? 700 : 600} ${o.first ? 12.5 : 11}px ${FONT}`; const w = g.measureText(o.name).width + 4, hgt = o.first ? 15 : 13;
      const aim = R * .42, far = p => Math.abs(p.d - aim); for (const p of o.spots.sort((a, b) => far(a) - far(b)).slice(0, 240)) {
        const c = Math.cos(p.a), s = Math.sin(p.a), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p.x + u * w / 2 * c - v * hgt / 2 * s, p.y + u * w / 2 * s + v * hgt / 2 * c]);
        if (corners.some(([x, y]) => Math.hypot(x - R, y - R) > R - 4)) continue; const box = { x: p.x, y: p.y, c, s, w: w / 2, h: hgt / 2 };
        if (put.some(q => overlap(box, q))) continue; put.push(box); shown++;
        write(o, p.x, p.y, p.a); o.put = true; break;
      }
      // The one underfoot is always named: level, just below you, if it would not fit along its line
      if (o.first && !o.put) { const box = { x: R, y: R + 20, c: 1, s: 0, w: w / 2, h: hgt / 2 }; put.push(box); shown++; write(o, R, R + 20, 0); }
    }
  }
}
