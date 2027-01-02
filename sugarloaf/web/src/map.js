// The trail map: the measured mountain seen from the north, as skiers see it from the base, with every trail and lift on it.
import { Areas, inside, middle, round } from './areas.js';
import { RATE } from './core.js';
import { Lens, SHOW, between, plain, shows } from './lens.js';
import { CENTER, Paths } from './paths.js';
import { mark } from './signs.js';
const $ = i => document.getElementById(i), INK = ['#2fc46b', '#4aa0ff', '#0b0d12', '#0b0d12'], FONT = 'ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",sans-serif';
// What it shows, in metres east and south of the summit, and how much ground and height each go up the page
const WEST = -1960, EAST = 3880, NORTH = -5790, SOUTH = 330, AWAY = .52, TALL = .92, LOW = 380;
/** Lifts are chosen by this much more than their place in the list */
export const LIFT = 1000;
/** And areas by this much */
export const AREA = 2000;
/** And the Nordic trails by this much, with the Outdoor Center after the last of them */
export const PATH = 3000;
/** What a lift is */
export const sort = l => ({ chair: `${l.seats}-seat chair`, tbar: 'T-bar', carpet: 'Carpet' })[l.kind];
export const RATES = { green: 'Easier', blue: 'More difficult', black: 'Most difficult', double: 'Extremely difficult' };

const CHOSEN = '#ff7a1a', OPEN = '#6b3fd4', NORDIC = '#00838a', ROPE = '#c01f2e', TICK = '#0f7a3c', still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
/** A trail's difficulty, as on its signs */
const badge = rate => { const c = document.createElement('canvas'); c.width = rate === 3 ? 76 : 44; c.height = 48; c.className = 'mark'; c.style.aspectRatio = `${c.width}/48`; const g = c.getContext('2d'); g.lineWidth = 3; mark(g, rate, c.width / 2, 24, 18, '#fff'); return c; };
const tick = (g, x, y, s) => { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * .25, y + s * .75); g.lineTo(x + s, y - s * .8); g.stroke(); };

export class TrailMap {
  /** `ridden`: the day a trail was first ridden in the save in use, by name, if it has been. `tally`: how many of them, in words. */
  constructor(core, ridden = () => undefined, tally = () => '') {
    Object.assign(this, { core, ridden, tally, at: 0, over: -1, showing: 0, me: null, ring: null, back: null, patch: null, box: $('map-view'), c: $('map-draw'), keys: new Set(), hands: new Map(), sizes: new Map(), tags: [] }); const h = (x, z) => core.height(x, z), { trails, lifts } = core.map;
    this.high = Math.round((SOUTH - NORTH) * AWAY + (1310 - LOW) * TALL) + 90; this.wide = EAST - WEST; this.lens = new Lens(this.wide, this.high, 72);
    this.lines = trails.map((t, i) => { const n = Math.max(2, Math.ceil(t.len / 14)), p = []; for (let k = 0; k <= n; k++) { const q = core.spot(i + 1, Math.min(t.len - .5, t.len * k / n)); p.push(this.spot(q.x, h(q.x, q.z), q.z)); } return p; });
    this.ropes = lifts.map(l => { const n = 24, p = []; for (let k = 0; k <= n; k++) { const x = l.a[0] + (l.b[0] - l.a[0]) * k / n, z = l.a[1] + (l.b[1] - l.a[1]) * k / n; p.push(this.spot(x, h(x, z) + (k % n ? 8 : 0), z)); } return p; });
    this.areas = new Areas(core.map.areas).list; this.rims = this.areas.map(a => { const p = round(a.p).map(([x, z]) => this.spot(x, h(x, z), z)); return [...p, p[0]]; }); this.mids = this.rims.map(p => middle(p));
    const ski = new Paths(core.map.paths), lay = o => o.p.map(([x, z]) => this.spot(x, h(x, z), z)); this.ways = [...ski.list, { ...CENTER, place: true }]; this.tracks = ski.list.map(t => t.pieces.map(lay)); this.loose = ski.pieces.filter(o => !o.name).map(lay); const door = [this.spot(CENTER.x, h(CENTER.x, CENTER.z), CENTER.z)];
    const trace = p => { const o = new Path2D(); p.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); return o; }, long = p => p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
    this.drawn = [this.lines, this.ropes, this.rims].map(a => a.map(trace)); this.longs = [this.lines, this.ropes].map(a => a.map(long)); this.longest = [...this.tracks.map(a => a.reduce((m, p) => long(p) > long(m) ? p : m)), door]; this.longs[3] = this.longest.map(long); const join = a => { const o = new Path2D(); for (const p of a) o.addPath(trace(p)); return o; }; this.drawn[3] = [...this.tracks.map(join), trace(door)]; this.stray = join(this.loose); this.order = trails.map((t, i) => i).filter(i => trails[i].name).sort((a, b) => trails[b].len - trails[a].len);
    this.hand(); this.controls();
  }
  /** Where a point is on the map, in metres from its top left */
  spot(x, y, z) { return [EAST - x, this.high - ((z - NORTH) * AWAY + (y - LOW) * TALL)]; }
  get on() { return !$('map').hidden; }
  get lift() { return this.at >= LIFT && this.at < AREA; }
  get area() { return this.areas[this.at - AREA]; }
  get way() { return this.ways[this.at - PATH]; }
  path(i) { return [this.lines, this.ropes, this.rims, this.longest][Math.floor(i / LIFT)][i % LIFT]; }
  /** The trail, lift, area or Nordic trail it stands for */
  thing(i) { return [this.core.map.trails, this.core.map.lifts, this.areas, this.ways][Math.floor(i / LIFT)]?.[i % LIFT]; }
  been(i) { const t = this.thing(i), n = (i < LIFT || i >= AREA) && !t?.place && t?.name; return !!n && this.ridden(n) !== undefined; }
  /** Whether a trail, a lift or an area is among those asked for. Lifts always are. */
  shown(i) { return i >= LIFT && i < AREA || !!this.thing(i)?.place || shows(this.showing, this.been(i)); }

  // ---- Opening, choosing and moving about
  /** `me`: where the player is, if they are out there */
  open(i, me = null) {
    $('map').hidden = false; this.me = me; this.ring = null; this.over = -1; this.goal = null; this.find(false); this.size(); this.refresh(); const { lens } = this, [x, y] = me ? this.here() : this.path(i)[this.path(i).length >> 1]; lens.set(x, y, Math.max(lens.full, me ? .42 : .26)); $('map-here').hidden = !me; this.choose(i); this.draw(); this.settle(); $('map-go').focus({ focusVisible: false });
  }
  close() { $('map').hidden = true; this.goal = this.slide = this.job = null; this.keys.clear(); this.hands.clear(); clearTimeout(this.later); }
  /** Closes the list if it is open. False if there was nothing to close but the map itself. */
  up() { if ($('map-list').hidden) return false; this.find(false); $('map-find').focus({ focusVisible: false }); return true; }
  choose(i) { this.at = i; this.say(); this.ask(); }
  here() { const { x, y, z } = this.me; return this.spot(x, Math.max(y, this.core.height(x, z)), z); }
  locate() { if (!this.me) return; const [x, y] = this.here(); this.fly(this.lens.fit(x, y, Math.max(this.lens.k, .6))); }
  fly(to) { this.slide = null; if (still()) { this.lens.set(to.x, to.y, to.k); this.goal = null; this.settle(); return this.ask(); } this.goal = { from: { x: this.lens.x, y: this.lens.y, k: this.lens.k }, to, t: 0 }; this.ask(); }
  /** Several presses in a row add up, each from where the last one was going */
  step(f) { const { lens } = this, g = this.goal?.to; if (!g) return this.fly(lens.about(f)); this.fly(lens.fit(g.x, g.y, g.k * f)); }
  /** 0: every trail, 1: not ridden, 2: ridden */
  show(n) { this.showing = (n + SHOW.length) % SHOW.length; this.refresh(); this.ask(); }
  find(on) { $('map-list').hidden = !on; $('map-find').setAttribute('aria-expanded', on); if (on) { this.sift(); $('map-search').focus(); } else $('map-search').value = ''; }

  // ---- Hands on it
  hand() {
    const { c, lens, hands } = this, at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, pair = () => { const [a, b] = [...hands.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
    c.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = at(e); this.goal = this.slide = null; if (!hands.size) this.far = 0; hands.set(e.pointerId, { x, y, vx: 0, vy: 0, t: e.timeStamp }); if (hands.size > 1) this.far = 99; try { c.setPointerCapture(e.pointerId); } catch {} });
    c.addEventListener('pointermove', e => {
      const [x, y] = at(e), p = hands.get(e.pointerId); if (!p) { if (e.pointerType !== 'mouse') return; const i = this.near(x, y); if (i !== this.over) { this.over = i; c.style.cursor = i < 0 ? '' : 'pointer'; this.ask(); } return; }
      const was = hands.size === 2 && pair(), dx = x - p.x, dy = y - p.y, dt = Math.max(4, e.timeStamp - p.t) / 1000; this.far += Math.hypot(dx, dy); p.x = x; p.y = y; p.t = e.timeStamp; if (this.far < 7) { lens.pan(dx, dy); return this.ask(); }
      c.style.cursor = 'grabbing'; if (was) { const q = pair(); lens.pan(q.x - was.x, q.y - was.y); lens.zoom(q.d / was.d, q.x, q.y); } else if (hands.size === 1) { lens.pan(dx, dy); p.vx += (dx / dt - p.vx) * .4; p.vy += (dy / dt - p.vy) * .4; } this.ask();
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => {
      const p = hands.get(e.pointerId); if (!p) return; hands.delete(e.pointerId); if (hands.size) { for (const q of hands.values()) q.vx = q.vy = 0; return; } c.style.cursor = ''; if (n === 'pointerup' && this.far < 7) {
        const last = this.tapped; this.tapped = { x: p.x, y: p.y, t: e.timeStamp }; if (last && e.timeStamp - last.t < 320 && Math.hypot(p.x - last.x, p.y - last.y) < 30) { this.tapped = null; return this.fly(lens.about(2, p.x, p.y)); } const i = this.near(p.x, p.y, e.pointerType === 'mouse' ? 12 : 20); if (i >= 0) this.choose(i);
      } else if (e.timeStamp - p.t < 60 && Math.hypot(p.vx, p.vy) > 80 && !still()) { this.slide = [p.vx, p.vy]; this.ask(); } this.settle();
    });
    c.addEventListener('pointerleave', () => { if (this.over >= 0) { this.over = -1; this.ask(); } });
    // A wheel and two fingers go closer and further, as on other maps. A pinch on a trackpad comes as a wheel too, in smaller steps.
    c.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaY * (e.deltaMode ? 30 : 1), [x, y] = at(e); this.goal = this.slide = null; lens.zoom(Math.exp(-Math.max(-120, Math.min(120, d)) * (e.ctrlKey ? .01 : .0025)), x, y); this.ask(); this.settle(); }, { passive: false });
    addEventListener('keydown', e => {
      if (!this.on || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,dialog')) return; const k = e.code; if (/^Key[WASD]$/.test(k)) { this.keys.add(k); this.goal = this.slide = null; this.ask(); } else if (e.key === '+' || e.key === '=') this.step(1.5); else if (e.key === '-' || e.key === '_') this.step(1 / 1.5); else if (e.repeat) return; else if (e.key === '0') this.fly(lens.fit(0, 0, 0)); else if (k === 'KeyL') this.locate(); else if (k === 'KeyF') this.find(true); else return; e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
  }
  controls() {
    const { trails, lifts } = this.core.map, { lens } = this; $('map-in').onclick = () => this.step(1.6); $('map-out').onclick = () => this.step(1 / 1.6); $('map-all').onclick = () => this.fly(lens.fit(0, 0, 0)); $('map-here').onclick = () => this.locate(); $('map-find').onclick = () => this.find($('map-list').hidden);
    // The lines on these buttons are what the lines on the map mean
    $('map-show').replaceChildren(...SHOW.map((s, n) => { const b = el('button'); if (n) b.append(el('i', '', n === 1 ? 'open' : 'been')); b.append(s, el('small')); b.onclick = () => this.show(n); return b; }));
    const seen = new Set(), row = (i, name, kids, more) => { const b = el('button'), t = el('span'), d = el('em'); t.append(el('b', name), el('small', more)); b.append(...kids, t, d); b.onclick = () => this.pick(i); return { i, b, d, key: plain(name) }; };
    this.rows = [...this.order.filter(i => !seen.has(trails[i].name) && seen.add(trails[i].name)).sort((a, b) => trails[a].name.localeCompare(trails[b].name)).map(i => row(i, trails[i].name, [badge(trails[i].rate)], `${RATES[RATE[trails[i].rate]]}, ${Math.round(trails[i].len).toLocaleString()} m`)), ...lifts.map((l, i) => row(LIFT + i, l.name, [el('i', '', 'rope')], sort(l))), ...this.areas.map((a, i) => row(AREA + i, a.name, [el('i', '', 'area')], `${RATES[RATE[a.rate]]}, ${acres(a)}`)), ...this.ways.map((t, i) => row(PATH + i, t.name, [el('i', '', 'way')], t.place ? 'Nordic trails start here' : nordic(t)))];
    $('map-rows').replaceChildren(...this.rows.map(r => r.b), this.none = el('p', 'None')); $('map-search').oninput = () => this.sift(); $('map-search').onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); this.up(); } if (e.key === 'Enter') { const r = this.rows.find(r => !r.b.hidden); if (r) { e.preventDefault(); this.pick(r.i); } } };
  }
  /** From the list: chosen, and brought into view */
  pick(i) { const narrow = this.lens.w < 700, side = narrow ? 40 : $('map-list').offsetWidth + 50; if (narrow) this.find(false); this.choose(i); this.fly(this.lens.frame(i >= PATH ? this.tracks[i - PATH]?.flat() ?? this.path(i) : this.path(i), [side, 90, 80, 50])); if (narrow) $('map-go').focus({ focusVisible: false }); }
  sift() { const q = plain($('map-search').value); let any = false; for (const r of this.rows) { const on = r.key.includes(q) && (r.i < LIFT || r.i >= AREA ? this.shown(r.i) : !this.showing); r.b.hidden = !on; any ||= on; } this.none.hidden = any; }
  /** What has been ridden, where it is said in words */
  refresh() {
    const names = this.rows.filter(r => r.i < LIFT), n = names.filter(r => this.been(r.i)).length, many = [names.length, names.length - n, n]; [...$('map-show').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === this.showing); b.lastChild.textContent = many[i]; });
    for (const r of this.rows) if ((r.i < LIFT || r.i >= AREA) && !this.thing(r.i).place) { const been = this.been(r.i); r.d.textContent = been ? '✓' : ''; r.d.title = been ? 'Ridden' : ''; r.b.setAttribute('aria-label', `${r.b.querySelector('b').textContent}, ${been ? 'ridden' : 'not ridden'}`); } this.sift(); $('map-count').textContent = this.tally();
  }
  /** The chosen one, in words */
  say() {
    const { trails, lifts } = this.core.map, l = this.lift && lifts[this.at - LIFT], t = this.thing(this.at), { area, way } = this, been = !l && this.been(this.at), e = $('map-been'); $('map-name').replaceChildren(...l ? [l.name] : t.place ? [t.name] : [badge(t.rate), t.name || 'Unnamed trail']); $('map-more').textContent = l ? [sort(l), `${Math.round(l.length).toLocaleString()} m, ↑ ${l.rise} m`, `${l.minutes} min`].join(' · ') : way ? t.place ? 'Nordic trails start here' : nordic(t) : area ? `${RATES[RATE[t.rate]]} · ${acres(t)} · woods to ride on and off the trails` : about(this.core.map, this.at); e.hidden = !!l || !t.name || !!t.place; e.classList.toggle('yes', been); e.textContent = been ? `✓ Ridden ${date(this.ridden(t.name))}` : 'Not ridden'; $('map-go').textContent = l ? 'Board' : t.place ? 'Go' : way ? 'Ski' : 'Ride';
  }
  /** A controller moves a ring over the map, and whatever is under it is chosen. It starts on what is chosen already. `closer`: -1 to 1, by the triggers. */
  point([x, y], dt, closer = 0) {
    if (!this.on || !(x || y || closer)) return; const { lens } = this; this.goal = this.slide = null; if (!this.ring) { const p = this.path(this.at); this.ring = [...p[p.length >> 1]]; const [X, Y] = lens.to(...this.ring); if (X < 0 || Y < 0 || X > lens.w || Y > lens.h) lens.set(...this.ring); }
    const { ring } = this, v = 480 * dt * Math.hypot(x, y) / lens.k; ring[0] = Math.min(this.wide - 20, Math.max(20, ring[0] + x * v)); ring[1] = Math.min(this.high - 20, Math.max(20, ring[1] + y * v)); if (closer) lens.zoom(Math.exp(closer * 1.8 * dt), ...lens.to(...ring));
    const [X, Y] = lens.to(...ring), edge = Math.min(90, lens.w / 4, lens.h / 4), push = (v, all) => Math.max(0, edge - v) - Math.max(0, v - (all - edge)); lens.pan(push(X, lens.w), push(Y, lens.h)); if (x || y) { const i = this.near(...lens.to(...ring)); if (i >= 0 && i !== this.at) this.choose(i); } this.ask(); this.settle();
  }
  /** What is at a point of the view: a name, or else the nearest line within `reach` */
  near(X, Y, reach = 14) {
    const { lens } = this, [x, y] = lens.from(X, Y); for (const [i, a, b, w, h] of this.tags) { const [u, v] = lens.to(a, b); if (X >= u && X <= u + w && Y >= v && Y <= v + h) return i; } let best = -1, least = reach / lens.k;
    const look = (p, i) => { for (let j = 1; j < p.length; j++) { const [a, b] = p[j - 1], dx = p[j][0] - a, dy = p[j][1] - b, t = Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1))), l = Math.hypot(a + dx * t - x, b + dy * t - y); if (l < least) { least = l; best = i; } } }; this.lines.forEach((p, i) => this.core.map.trails[i].name && this.shown(i) && look(p, i)); this.ropes.forEach((p, i) => look(p, LIFT + i)); this.tracks.forEach((a, i) => this.shown(PATH + i) && a.forEach(p => look(p, PATH + i))); { const [a, b] = this.longest.at(-1); if (Math.hypot(a - x, b - y) < reach / lens.k) return PATH + this.ways.length - 1; } if (best >= 0) return best;
    let size = 1e12; this.areas.forEach((a, i) => { if (a.size < size && this.shown(AREA + i) && inside(this.rims[i], x, y)) { size = a.size; best = AREA + i; } }); return best;
  }

  // ---- Drawing
  ask() { if (this.asked || !this.on) return; this.asked = true; requestAnimationFrame(t => { this.asked = false; this.move(t); }); }
  /** One frame: whatever is under way goes on a little */
  move(t) {
    if (!this.on) return; const dt = Math.min(.05, (t - (this.last ?? t)) / 1000 || .016), { lens, keys } = this; this.last = t; let more = false; const g = this.goal; if (g) { g.t = Math.min(1, g.t + dt / .38); const v = between(g.from, g.to, g.t); lens.set(v.x, v.y, v.k); if (g.t < 1) more = true; else { this.goal = null; this.settle(); } }
    if (this.slide) { const s = this.slide, k = Math.exp(-dt / .22); lens.pan(s[0] * dt, s[1] * dt); s[0] *= k; s[1] *= k; if (Math.hypot(...s) > 12) more = true; else { this.slide = null; this.settle(); } } if (keys.size) { const on = c => keys.has(c) ? 1 : 0, v = 700 * dt; lens.pan((on('KeyA') - on('KeyD')) * v, (on('KeyW') - on('KeyS')) * v); more = true; this.settle(); }
    this.draw(); if (more) this.ask(); else this.last = undefined;
  }
  size() { const w = this.box.clientWidth, h = this.box.clientHeight, r = Math.min(2, devicePixelRatio || 1), { c, lens } = this; if (lens.w === w && lens.h === h && this.r === r || !w || !h) return; this.r = r; c.width = Math.round(w * r); c.height = Math.round(h * r); lens.size(w, h); }
  /** Once the view has been still a moment, the ground in it is painted again as finely as it was measured, a few columns at a time */
  settle() { clearTimeout(this.later); this.job = null; this.later = setTimeout(() => {
    const { lens, patch: q } = this, fine = Math.max(1, 1 / (lens.k * this.r), lens.w / lens.k / 1400); if (!this.on || fine > 2.2) return; const [x0, y0] = lens.from(0, 0), [x1, y1] = lens.from(lens.w, lens.h); if (q && q.fine <= fine * 1.1 && q.x0 <= x0 && q.y0 <= y0 && q.x1 >= x1 && q.y1 >= y1) return;
    const job = this.job = this.paint(fine, Math.max(0, x0), Math.max(0, y0), Math.min(this.wide, x1), Math.min(this.high, y1)), go = () => { if (this.job !== job || !this.on) return; const t = performance.now(); let s; do s = job.next(); while (!s.done && performance.now() - t < 7); if (!s.done) return requestAnimationFrame(go); this.job = null; this.patch = s.value; this.ask(); }; go();
  }, 180); }
  /** Snow, woods and light, painted from the measured ground: column by column, from in front of the map to the back. `S`: metres to a dot. Stops after every column, so it can be spread out. */
  *paint(S = 3, x0 = 0, y0 = 0, x1 = this.wide, y1 = this.high) {
    const { core } = this, W = Math.max(1, Math.round((x1 - x0) / S)), H = Math.max(1, Math.round((y1 - y0) / S)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; const im = g.createImageData(W, H), d = im.data, near = core.cover[0], mid = core.cover[1], left = Math.round(x0 / S), over = Math.round(y0 / S), rnd = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let y = 0; y < H; y++) { const u = (y0 + y * S) / this.high, r = 128 + 70 * u, gg = 164 + 48 * u, b = 206 + 26 * u; for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255; } }
    const step = S < 2.2 ? 2 : 4; for (let i = 0; i < W; i++) {
      const x = EAST - x0 - (i + .5) * S; let top = H, from = NORTH - 260, hz = core.height(x, from - step); for (let z = from; z < SOUTH && top > 0; z += step) {
        const y = core.height(x, z), sy = Math.max(0, Math.round((this.high - ((z - NORTH) * AWAY + (y - LOW) * TALL) - y0) / S)); if (sy < top) {
          const e = core.height(x + 6, z), gx = (e - y) / 6, gz = (y - hz) / step, l = 1 / Math.hypot(gx, 1, gz), lit = Math.max(0, (gx * -.55 + .62 - gz * -.12) * l), n = z > near.z0 ? near : mid, a = Math.floor((z - n.z0) / n.step) * n.n + Math.floor((x - n.x0) / n.step), w = n.wood[a] ?? 0, trees = (w >> 4) / 15, fir = (w & 15) / 15, kind = n.kind?.[a] ?? 0, shade = .46 + .78 * lit;
          for (let s = sy; s < top; s++) { const o = (s * W + i) * 4, dot = rnd(i + left, s + over), f = trees > .28 ? Math.min(1, .52 + trees * .5) * (.72 + .5 * dot) : trees * .4, F = Math.min(1, f), dark = [96 - 62 * fir + 20 * dot, 94 - 34 * fir + 20 * dot, 96 - 42 * fir + 14 * dot]; let R = 248, G = 250, B = 255; if (kind === 1) R = G = B = 118; if (kind === 2) [R, G, B] = [168, 192, 214]; if (kind === 4) [R, G, B] = [120, 78, 60]; d[o] = (R + (dark[0] - R) * F) * shade; d[o + 1] = (G + (dark[1] - G) * F) * shade; d[o + 2] = Math.min(255, (B + (dark[2] - B) * F) * (shade + .05)); } top = sy;
        } hz = y; } yield;
    }
    g.putImageData(im, 0, 0); return { c, fine: S, x0, y0, x1, y1 };
  }
  draw() {
    if (!this.on) return; this.size(); if (!this.back) { const p = this.paint(); let s; do s = p.next(); while (!s.done); this.back = s.value; }
    const { c, lens, r, core } = this, { k } = lens, { trails, lifts } = core.map, g = c.getContext('2d'), [ox, oy] = lens.to(0, 0), ground = q => g.drawImage(q.c, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(r * k, 0, 0, r * k, r * ox, r * oy); g.imageSmoothingQuality = 'high'; ground(this.back); if (this.patch && this.patch.fine < 2.4 && k * r * 3 > 1.2) ground(this.patch);
    // Lines. Full of colour: ridden. White inside: not yet. The colour is always how hard it is.
    const s = Math.min(2, Math.max(.8, (k / .26) ** .45)) / k, line = (i, ink, w, dash) => { g.setLineDash(dash ? [5 * s, 6.5 * s] : []); g.strokeStyle = ink; g.lineWidth = w * s; g.stroke(this.drawn[Math.floor(i / LIFT)][i % LIFT]); }, trail = i => { const t = trails[i], been = this.been(i), ink = INK[t.rate]; if (!t.name) { g.globalAlpha = .7; line(i, '#fff', 3, t.glade); line(i, ink, 1.2, t.glade); } else if (been) { line(i, '#ffffffe0', 6, t.glade); line(i, ink, 3.8, t.glade); } else { line(i, ink, 4.6, t.glade); line(i, '#fff', 2.2, t.glade); } g.globalAlpha = 1; };
    g.lineCap = g.lineJoin = 'round'; this.areas.forEach((a, n) => { const i = AREA + n, mine = i === this.at, been = this.been(i); if (!this.shown(i) && !mine) return; g.globalAlpha = mine || i === this.over ? .34 : been ? .28 : .16; g.fillStyle = OPEN; g.fill(this.drawn[2][n]); g.globalAlpha = 1; line(i, '#ffffffd0', mine ? 7 : 4); line(i, mine ? CHOSEN : OPEN, mine ? 4 : 2, !been && !mine); }); const rest = []; trails.forEach((t, i) => { if (t.name && this.shown(i) || !this.showing) return rest.push(i); g.globalAlpha = .3; line(i, '#fff', 1.6, t.glade); g.globalAlpha = 1; }); rest.forEach(trail);
    g.setLineDash([]); g.lineWidth = 1.3 * s; g.strokeStyle = NORDIC; g.stroke(this.stray); this.tracks.forEach((a, n) => { const i = PATH + n; if (!this.shown(i)) return; if (this.been(i)) { line(i, '#ffffffe0', 4.6); line(i, NORDIC, 3); } else { line(i, NORDIC, 3.8); line(i, '#fff', 1.7); } });
    lifts.forEach((l, i) => { line(LIFT + i, '#ffffffc0', 4); line(LIFT + i, ROPE, 2); for (const [x, y] of [this.ropes[i][0], this.ropes[i].at(-1)]) { g.fillStyle = ROPE; g.beginPath(); g.arc(x, y, 3.4 * s, 0, 7); g.fill(); } });
    for (const i of [this.over, this.at]) if (i >= 0 && (i < AREA || i >= PATH)) { const mine = i === this.at; line(i, '#fff', 14); line(i, mine ? CHOSEN : '#14161c', 10.5); line(i, i >= PATH ? this.been(i) ? NORDIC : '#fff' : i >= LIFT ? ROPE : this.been(i) ? INK[trails[i].rate] : '#fff', 3.6); }
    { const [x, y] = this.longest.at(-1)[0]; g.setLineDash([]); g.fillStyle = NORDIC; g.strokeStyle = '#fff'; g.lineWidth = 2 * s; g.beginPath(); g.rect(x - 5 * s, y - 5 * s, 10 * s, 10 * s); g.fill(); g.stroke(); }
    g.setTransform(r, 0, 0, r, 0, 0); g.setLineDash([]); this.label(); for (const t of this.tags) this.tag(g, t); this.place();
  }
  /** Names, where there is room for them: the chosen one first, then lifts, then the longest trails. A line shorter than its name waits until the map is closer. They are laid out over the whole map, so they stay where they are as it is moved. */
  label() {
    const { lens, core } = this, { k } = lens, { trails, lifts } = core.map, key = [k.toFixed(4), this.at, this.over, this.showing, this.tally(), this.me && this.here().map(Math.round)].join(); if (this.laid === key) return; this.laid = key; this.tags = []; const g = this.c.getContext('2d'), me = this.me && this.here(), taken = me ? [[me[0] * k - 20, me[1] * k - 20, 40, 60]] : [], W = this.wide * k, H = this.high * k, gap = k < .5 ? 5 : 3, size = k < .5 ? 12 : 13;
    const wide = (text, size, bold) => { const id = text + size + bold; let w = this.sizes.get(id); if (w === undefined) { g.font = `${bold ? 600 : 500} ${size}px ${FONT}`; this.sizes.set(id, w = g.measureText(text).width); } return w; }, free = (x, y, w, h) => x > 2 && y > 2 && x + w < W - 2 && y + h < H - 2 && taken.every(b => x - gap > b[0] + b[2] || x + w + gap < b[0] || y - gap > b[1] + b[3] || y + h + gap < b[1]);
    const put = (i, size, must) => {
      const rope = i >= LIFT, t = this.thing(i), p = this.path(i), long = this.longs[Math.floor(i / LIFT)][i % LIFT] * k, been = this.been(i), m = rope ? 0 : size * (t.rate === 3 ? 1.75 : 1.15), w = wide(t.name, size, must) + m + 10 + (been ? size + 2 : 0), h = size + 7; if (!must && !t.place && long < w * (k < .4 ? 1.7 : .9) && k < 1) return; const times = must ? 1 : Math.max(1, Math.floor(long / 800)), low = this.tags.length;
      for (let n = 0; n < times; n++) next: for (const u of [.5, .36, .64, .22, .8, .1]) { const [a, b] = p[Math.floor((p.length - 1) * (n + u) / times)]; for (const [dx, dy] of [[9, -h / 2], [-w - 9, -h / 2], [-w / 2, -h - 8], [-w / 2, 8]]) { const x = a * k + dx, y = b * k + dy; if (!free(x, y, w, h)) continue; taken.push([x, y, w, h]); this.tags.push([i, x / k, y / k, w, h, size, m, been, must]); break next; } }
      if (must && this.tags.length === low) { const [a, b] = p[p.length >> 1], x = Math.min(W - w, a * k + 9), y = Math.max(0, b * k - h / 2); taken.push([x, y, w, h]); this.tags.push([i, x / k, y / k, w, h, size, m, been, must]); }
    };
    // An area's name is over its middle, or as near as there is room
    const over = (i, size, must) => { const been = this.been(i), w = wide(this.thing(i).name, size, must) + 12 + (been ? size + 2 : 0), h = size + 8, [a, b] = this.mids[i - AREA]; for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const x = a * k - w / 2, y = b * k - h / 2 + d * (h + 4); if (!free(x, y, w, h) && !(must && d === -4)) continue; taken.push([x, y, w, h]); this.tags.push([i, x / k, y / k, w, h, size, 0, been, must]); return; } };
    const names = new Set(), last = PATH + this.ways.length - 1, once = (i, size, must) => { const n = i >= 0 && this.thing(i).name, id = n + Math.floor(i / LIFT); if (!n || names.has(id)) return; names.add(id); i >= AREA && i < PATH ? over(i, size + 1, must) : put(i, size, must); }; once(this.at, 15, true); once(this.over, 15, true); lifts.forEach((l, i) => once(LIFT + i, size)); this.areas.forEach((a, i) => this.shown(AREA + i) && once(AREA + i, size)); once(last, size + 1); for (const i of this.order) if (this.shown(i)) once(i, size); this.ways.map((t, i) => i).sort((a, b) => this.longs[3][b] - this.longs[3][a]).forEach(i => this.shown(PATH + i) && once(PATH + i, size));
  }
  tag(g, [i, a, b, w, h, size, m, been, must]) {
    const { lens } = this, [x, y] = lens.to(a, b), rope = i >= LIFT && i < AREA, area = i >= AREA, way = i >= PATH, t = this.thing(i); if (x > lens.w || y > lens.h || x + w < 0 || y + h < 0) return; g.font = `${must ? 600 : 500} ${size}px ${FONT}`; g.fillStyle = rope ? must ? ROPE : '#a81a28' : way ? NORDIC : area ? OPEN : must ? '#fff' : '#ffffffdd'; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill(); if (i === this.at) { g.strokeStyle = CHOSEN; g.lineWidth = 2; g.stroke(); }
    g.lineWidth = 1; if (!rope && !area) mark(g, t.rate, x + 5 + m / 2 - 1, y + h / 2, size * .38); g.fillStyle = rope || area ? '#fff' : '#14161c'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(t.name, x + 5 + m, y + h / 2 + .5); if (been) { g.strokeStyle = area ? '#fff' : TICK; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; tick(g, x + w - 5 - size * .36, y + h / 2, size * .34); }
  }
  /** The player and the controller's ring stand over the map, and are moved with it */
  place() {
    const { lens, me } = this, put = (e, p) => { e.hidden = !p; if (p) { const [x, y] = lens.to(...p); e.style.transform = `translate(${x}px,${y}px)`; } }; put($('map-ring'), this.ring); put($('map-me'), me && this.here());
    if (me) { const x = me.x + me.fx * 20, z = me.z + me.fz * 20, b = this.spot(x, this.core.height(x, z), z), o = this.spot(me.x, this.core.height(me.x, me.z), me.z); $('map-me').firstElementChild.style.transform = `rotate(${Math.atan2(b[0] - o[0], o[1] - b[1])}rad)`; }
    $('map-in').disabled = lens.k >= lens.most * .999; $('map-out').disabled = $('map-all').disabled = lens.k <= lens.whole * 1.001;
  }
}
const nordic = t => `Nordic, ${RATES[RATE[t.rate]].toLowerCase()} · ${(t.len / 1000).toFixed(1)} km`;
const acres = a => `${Math.round(a.size / 4046.86)} acres`;
/** A day by its number, such as 31 Dec 2026 */
export const date = day => new Date(day * 864e5).toLocaleDateString([], { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
/** The facts about a trail and the run it is part of */
export const about = (map, i) => { const t = map.trails[i], n = x => Math.round(x).toLocaleString(); return [RATES[RATE[t.rate]] + (t.glade ? ', glade' : t.park ? ', park' : t.bumps ? ', moguls' : ''), `${n(t.len)} m, ↓ ${n(t.drop)} m`, `run ${(t.run.len / 1000).toFixed(1)} km, ↓ ${n(t.run.drop)} m`, t.run.up].filter(Boolean).join(' · '); };
