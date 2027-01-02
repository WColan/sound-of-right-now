// The trail map: the measured mountain seen from the north, as skiers see it from the base, with every trail and lift on it.
import { RATE } from './core.js';
import { mark } from './signs.js';
const $ = i => document.getElementById(i), INK = ['#2fc46b', '#4aa0ff', '#0b0d12', '#0b0d12'], FONT = 'ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif';
// What it shows, in metres east and south of the summit, and how much ground and height each go up the page
const WEST = -2290, EAST = 1660, NORTH = -3960, SOUTH = 330, AWAY = .52, TALL = .92, LOW = 380;
/** Lifts are chosen by this much more than their place in the list */
export const LIFT = 1000;
/** What a lift is */
export const sort = l => ({ chair: `${l.seats}-seat chair`, tbar: 'T-bar', carpet: 'Carpet' })[l.kind];
export const RATES = { green: 'Easier', blue: 'More difficult', black: 'Most difficult', double: 'Extremely difficult' };

export class TrailMap {
  /** `ridden`: the day a trail was first ridden, by name, if it has been. `tally`: how many of them, in words. */
  constructor(core, ridden = () => undefined, tally = () => '') {
    this.core = core; this.ridden = ridden; this.tally = tally; this.at = 0; this.box = $('map-view'); this.c = $('map-draw'); this.back = null; const h = (x, z) => core.height(x, z);
    this.high = Math.round((SOUTH - NORTH) * AWAY + (1310 - LOW) * TALL) + 90; this.wide = EAST - WEST;
    this.lines = core.map.trails.map((t, i) => { const n = Math.max(2, Math.ceil(t.len / 14)), p = []; for (let k = 0; k <= n; k++) { const q = core.spot(i + 1, Math.min(t.len - .5, t.len * k / n)); p.push(this.spot(q.x, h(q.x, q.z), q.z)); } return p; });
    this.ropes = core.map.lifts.map(l => { const n = 24, p = []; for (let k = 0; k <= n; k++) { const x = l.a[0] + (l.b[0] - l.a[0]) * k / n, z = l.a[1] + (l.b[1] - l.a[1]) * k / n; p.push(this.spot(x, h(x, z) + (k % n ? 8 : 0), z)); } return p; });
    this.c.onclick = e => { const i = this.near(e); if (i >= 0) this.choose(i); }; this.c.onpointermove = e => { if (e.pointerType !== 'mouse') return; const i = this.near(e); if (i !== this.over) { this.over = i; this.c.style.cursor = i < 0 ? '' : 'pointer'; this.draw(); } }; this.c.onpointerleave = () => { if (this.over >= 0) { this.over = -1; this.draw(); } }; this.over = -1;
  }
  /** Where a point is on the page, in metres from its top left */
  spot(x, y, z) { return [EAST - x, this.high - ((z - NORTH) * AWAY + (y - LOW) * TALL)]; }
  get on() { return !$('map').hidden; }
  /** A controller moves a ring over the map, and whatever is under it is chosen. It starts on what is chosen already. */
  point([x, y], dt) {
    const e = $('map-ring'); if (!this.on || !(x || y) && !this.ring) { e.hidden = true; return; } if (!this.ring) { const p = this.path(this.at), m = p[p.length >> 1]; this.ring = [m[0], m[1]]; } if (x || y) {
      const v = this.wide / this.c.clientWidth * 620 * dt * Math.hypot(x, y), { box, c, ring } = this; ring[0] = Math.min(this.wide - 20, Math.max(20, ring[0] + x * v)); ring[1] = Math.min(this.high - 20, Math.max(20, ring[1] + y * v)); const k = c.clientWidth / this.wide, r = c.getBoundingClientRect(), i = this.near({ clientX: r.left + ring[0] * k, clientY: r.top + ring[1] * k }); if (i >= 0 && i !== this.at) this.choose(i);
      const X = ring[0] * k, Y = ring[1] * k, w = box.clientWidth, h = box.clientHeight, edge = 90; box.scrollLeft = Math.min(Math.max(box.scrollLeft, X + edge - w), Math.max(0, X - edge)); box.scrollTop = Math.min(Math.max(box.scrollTop, Y + edge - h), Math.max(0, Y - edge));
    } const k = this.c.clientWidth / this.wide, r = this.c.getBoundingClientRect(), b = this.box.getBoundingClientRect(); e.hidden = false; e.style.transform = `translate(${r.left - b.left + this.ring[0] * k}px,${r.top - b.top + this.ring[1] * k}px)`;
  }
  open(i) { $('map').hidden = false; this.ring = null; this.choose(i); this.show(); $('map-go').focus({ focusVisible: false }); }
  close() { $('map').hidden = true; }
  choose(i) { this.at = i; this.draw(); }
  near(e) { const r = this.c.getBoundingClientRect(), k = this.wide / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; let best = -1, least = Math.max(26, 15 * k); const look = (p, i, less) => { for (let j = 1; j < p.length; j++) { const [a, b] = p[j - 1], dx = p[j][0] - a, dy = p[j][1] - b, t = Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1))), l = Math.hypot(a + dx * t - x, b + dy * t - y); if (l - less < least) { least = l - less; best = i; } } }; this.lines.forEach((p, i) => this.core.map.trails[i].name && look(p, i, 0)); this.ropes.forEach((p, i) => look(p, LIFT + i, 0)); for (const [i, a, b, w, h] of this.tags ?? []) if (x >= a * k && x <= (a + w) * k && y >= b * k && y <= (b + h) * k) return i; return best; }
  get lift() { return this.at >= LIFT; }
  path(i) { return i >= LIFT ? this.ropes[i - LIFT] : this.lines[i]; }
  /** Bring the chosen trail into view where the map is bigger than the page */
  show() { const p = this.path(this.at), m = p[p.length >> 1], k = this.c.clientWidth / this.wide; this.box.scrollTo({ left: m[0] * k - this.box.clientWidth / 2, top: m[1] * k - this.box.clientHeight / 2 }); }
  /** Snow, woods and light, painted once from the measured ground: column by column, from the front to the back */
  paint() {
    const { core } = this, S = 3, W = Math.round(this.wide / S), H = Math.round(this.high / S), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; const im = g.createImageData(W, H), d = im.data, near = core.cover[0], rnd = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let y = 0; y < H; y++) { const u = y / H, r = 128 + 70 * u, gg = 164 + 48 * u, b = 206 + 26 * u; for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255; } }
    const step = 4; for (let i = 0; i < W; i++) {
      const x = EAST - (i + .5) * S; let top = H, hz = core.height(x, NORTH - step); for (let z = NORTH; z < SOUTH && top > 0; z += step) {
        const y = core.height(x, z), sy = Math.max(0, Math.round((this.high - ((z - NORTH) * AWAY + (y - LOW) * TALL)) / S)); if (sy < top) {
          const e = core.height(x + 6, z), gx = (e - y) / 6, gz = (y - hz) / step, l = 1 / Math.hypot(gx, 1, gz), lit = Math.max(0, (gx * -.55 + .62 - gz * -.12) * l), a = Math.floor((z - near.z0) / near.step) * near.n + Math.floor((x - near.x0) / near.step), w = near.wood[a] ?? 0, trees = (w >> 4) / 15, fir = (w & 15) / 15, kind = near.kind[a] ?? 0, shade = .46 + .78 * lit;
          for (let s = sy; s < top; s++) { const o = (s * W + i) * 4, dot = rnd(i, s), f = trees > .28 ? Math.min(1, .52 + trees * .5) * (.72 + .5 * dot) : trees * .4, F = Math.min(1, f), dark = [96 - 62 * fir + 20 * dot, 94 - 34 * fir + 20 * dot, 96 - 42 * fir + 14 * dot]; let R = 248, G = 250, B = 255; if (kind === 1) R = G = B = 118; if (kind === 2) [R, G, B] = [168, 192, 214]; if (kind === 4) [R, G, B] = [120, 78, 60]; d[o] = (R + (dark[0] - R) * F) * shade; d[o + 1] = (G + (dark[1] - G) * F) * shade; d[o + 2] = Math.min(255, (B + (dark[2] - B) * F) * (shade + .05)); } top = sy;
        } hz = y; }
    }
    g.putImageData(im, 0, 0); return c;
  }
  draw() {
    if ($('map').hidden) return; const wide = Math.max(this.box.clientWidth, Math.min(1500, this.box.clientHeight * this.wide / this.high), 1040), k = wide / this.wide, r = Math.min(2, devicePixelRatio || 1), { c, core } = this, tall = Math.round(this.high * k); if (c.width !== Math.round(wide * r)) { c.width = Math.round(wide * r); c.height = Math.round(tall * r); c.style.width = wide + 'px'; c.style.height = tall + 'px'; }
    this.back ??= this.paint(); const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(this.back, 0, 0, c.width, c.height); g.setTransform(r, 0, 0, r, 0, 0); g.lineCap = g.lineJoin = 'round'; const line = p => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); }, { trails, lifts } = core.map;
    this.lines.forEach((p, i) => { const t = trails[i], been = this.ridden(t.name) !== undefined; line(p); g.globalAlpha = been ? 1 : .62; g.strokeStyle = '#ffffffd0'; g.lineWidth = been ? 5.6 : 3.2; g.setLineDash(t.glade ? [3, 5] : []); g.stroke(); g.strokeStyle = INK[t.rate]; g.lineWidth = been ? 3.2 : 1.5; g.stroke(); }); g.globalAlpha = 1; g.setLineDash([]);
    this.ropes.forEach(p => { line(p); g.strokeStyle = '#ffffffc0'; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#c01f2e'; g.lineWidth = 2; g.stroke(); for (const [x, y] of [p[0], p[p.length - 1]]) { g.fillStyle = '#c01f2e'; g.beginPath(); g.arc(x * k, y * k, 3.4, 0, 7); g.fill(); } });
    for (const i of [this.over, this.at]) if (i >= 0) { line(this.path(i)); g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(); g.strokeStyle = i === this.at ? '#ff7a1a' : i >= LIFT ? '#c01f2e' : INK[trails[i].rate]; g.lineWidth = 5; g.stroke(); }
    // Names, the chosen one first and then the longest, each only where there is room for it
    this.tags = []; const taken = [], free = (x, y, w, h) => x > 4 && y > 2 && x + w < wide - 4 && y + h < tall - 2 && taken.every(b => x > b[0] + b[2] || x + w < b[0] || y > b[1] + b[3] || y + h < b[1]), put = (id, text, p, size, ink, back, rate = -1, must) => { g.font = `${must ? 600 : 500} ${size}px ${FONT}`; const m = rate < 0 ? 0 : size * (rate === 3 ? 1.75 : 1.15), w = g.measureText(text).width + m + 8, h = size + 5; for (const u of [.5, .36, .64, .22, .8, .1]) { const [a, b] = p[Math.floor((p.length - 1) * u)]; for (const [dx, dy] of [[8, -h / 2], [-w - 8, -h / 2], [-w / 2, -h - 6], [-w / 2, 6]]) { const x = a * k + dx, y = b * k + dy; if (!free(x, y, w, h)) continue; taken.push([x, y, w, h]); this.tags.push([id, x, y, w, h]); g.fillStyle = back; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); if (m) { g.lineWidth = 1; mark(g, rate, x + 4 + m / 2 - 1, y + h / 2, size * .38); } g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, x + 4 + m, y + h / 2 + .5); return; } } };
    const names = new Set(), order = trails.map((t, i) => i).filter(i => trails[i].name).sort((a, b) => trails[b].len - trails[a].len); for (const i of [this.at, this.over]) { const t = i >= LIFT ? lifts[i - LIFT] : trails[i]; if (!t || names.has(t.name)) continue; names.add(t.name); if (i >= LIFT) put(i, t.name, this.path(i), 16, '#fff', '#c01f2e', -1, true); else put(i, t.name, this.path(i), 16, '#14161c', '#ffffff', t.rate, true); }
    lifts.forEach((l, i) => names.has(l.name) || put(LIFT + i, l.name, this.ropes[i], 12, '#fff', '#a81a28')); for (const i of order) if (!names.has(trails[i].name)) { names.add(trails[i].name); put(i, trails[i].name, this.lines[i], 12, '#14161c', '#ffffffc8', trails[i].rate); }
    if (this.me) { const [x, y] = this.spot(this.me.x, core.height(this.me.x, this.me.z), this.me.z); g.beginPath(); g.arc(x * k, y * k, 8, 0, 7); g.fillStyle = '#ff7a1a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    const l = this.lift && lifts[this.at - LIFT]; $('map-name').textContent = l ? l.name : trails[this.at].name || 'Unnamed trail'; const been = !l && this.ridden(trails[this.at].name); $('map-count').textContent = this.tally(); $('map-more').textContent = l ? [sort(l), `${Math.round(l.length).toLocaleString()} m, ↑ ${l.rise} m`, `${l.minutes} min`].join(' · ') : about(core.map, this.at) + (been === undefined || been === false ? '' : ` · ridden ${date(been)}`); $('map-go').textContent = l ? 'Board' : 'Ride';
  }
}
/** A day by its number, such as 31 Dec 2026 */
export const date = day => new Date(day * 864e5).toLocaleDateString([], { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
/** The facts about a trail and the run it is part of */
export const about = (map, i) => { const t = map.trails[i], n = x => Math.round(x).toLocaleString(); return [RATES[RATE[t.rate]] + (t.glade ? ', glade' : t.park ? ', park' : t.bumps ? ', moguls' : ''), `${n(t.len)} m, ↓ ${n(t.drop)} m`, `run ${(t.run.len / 1000).toFixed(1)} km, ↓ ${n(t.run.drop)} m`, t.run.up].filter(Boolean).join(' · '); };
