// What you have ridden here, and how the last run went. Kept with the rest of the save, and put together with another device's in any order: the first day of each thing, and the higher of two counts.
const thing = v => !!v && typeof v === 'object' && !Array.isArray(v), num = (v, most = 1e9) => Number.isFinite(v) && v >= 0 && v <= most, key = /^[^<>]{1,60}$/;
/** t: trails by name, f: things found, D: days out, k: days Amos was helped all he asked, w: people there has been an ending with, g: what Amos gave (all with the first day). m: metres down, r: runs (each by device). d: today's requests. */
const FIRST = ['t', 'f', 'D', 'k', 'w', 'g'], MOST = ['m', 'r'];
const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
const together = (a, b, pick) => { const o = {}; for (const s of [a, b]) if (thing(s)) for (const [k, v] of Object.entries(s).slice(0, 4000)) if (key.test(k) && num(v)) o[k] = Object.hasOwn(o, k) ? pick(o[k], v) : v; return sorted(o); };
/** Two of the same day's requests: the same three on every device, whichever chose first, and all that has been done of them on either */
function today(a, b) {
  const ok = d => thing(d) && num(d.day) && Array.isArray(d.a) && d.a.length <= 3 && d.a.every(q => thing(q) && typeof q.k === 'string' && key.test(q.k) && (q.p === undefined || num(q.p, 1e4))); a = ok(a) ? a : null; b = ok(b) ? b : null; if (!a || !b) return a || b || null; if (a.day !== b.day) return a.day > b.day ? a : b;
  const [x, y] = [a, b].map(d => JSON.stringify(d.a)), p = x <= y ? a : b; return { day: p.day, a: p.a, n: x === y ? together(a.n, b.n, Math.max) : p.n };
}
export function merge(a, b) { const o = {}; for (const k of FIRST) o[k] = together(a?.[k], b?.[k], Math.min); for (const k of MOST) o[k] = together(a?.[k], b?.[k], Math.max); const d = today(a?.d, b?.d); if (d) o.d = { day: d.day, a: d.a, n: together(d.n, null, Math.max) }; return o; }

const device = () => { try { let d = localStorage.getItem('sugarloaf:device'); if (!d) localStorage.setItem('sugarloaf:device', d = Math.random().toString(36).slice(2, 10)); return d; } catch { return 'here'; } }, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
/** How much of a trail has to have been ridden for it to count: this many of its tenths */
export const ENOUGH = 6;

export class Log {
  /** `trails`, `areas`: as in mountain.json. Trails with the same name are one trail. Areas, and `paths`, the Nordic trails, are kept with them and counted apart. */
  constructor(save, trails, areas = [], paths = []) { this.save = save; this.areas = areas.map(a => a.name); this.paths = paths.map(p => p.name); this.trails = trails; this.names = new Set(trails.map(t => t.name).filter(Boolean)); this.tenths = new Map(); }
  get all() { return merge(this.save.get('log'), null); }
  change(f) { const o = this.all; f(o); this.save.put('log', merge(o, null)); }
  /** Whether a trail has been ridden, and the first day it was */
  ridden(name) { return this.save.get('log')?.t?.[name]; }
  get count() { const t = this.all.t; return [...this.names].filter(n => t[n] !== undefined).length; }
  get roamed() { const t = this.all.t; return this.areas.filter(n => t[n] !== undefined).length; }
  get skied() { const t = this.all.t; return this.paths.filter(n => t[n] !== undefined).length; }
  /** Riding, on a trail and this far along it. Gives back its name the first time it counts. */
  on(i, at, day) {
    const t = this.trails[i]; if (!t?.name || this.ridden(t.name) !== undefined) return ''; const had = this.tenths.get(i) ?? new Set(); this.tenths.set(i, had); had.add(Math.max(0, Math.min(9, Math.floor(at / t.len * 10)))); if (had.size < ENOUGH) return ''; this.change(o => { o.t[t.name] = day; o.D[day] = day; }); return t.name;
  }
  /** Metres down and runs since the last time this was called */
  bank(down, runs, day) { if (down < 1 && !runs) return; const d = device(); this.change(o => { o.m[d] = Math.round((o.m[d] || 0) + down); o.r[d] = (o.r[d] || 0) + runs; o.D[day] = day; }); }
  /** Something found. True the first time. */
  find(id, day, box = 'f') { if (this.save.get('log')?.[box]?.[id] !== undefined) return false; this.change(o => { o[box][id] = day; }); return true; }
  has(id, box = 'f') { return this.save.get('log')?.[box]?.[id] !== undefined; }
  rows() { const o = this.all, n = x => Math.round(x).toLocaleString(), r = { Trails: `${this.count} of ${this.names.size}`, ...(this.areas.length ? { Areas: `${this.roamed} of ${this.areas.length}` } : {}), ...(this.paths.length ? { 'Nordic trails': `${this.skied} of ${this.paths.length}` } : {}), Vertical: `${n(sum(o.m))} m`, Runs: n(sum(o.r)), Days: Object.keys(o.D).length }, f = Object.keys(o.f).length, w = Object.keys(o.w).length; if (f) r.Found = f; if (w) r['Rode with'] = `${w} of 10`; return r; }
}

/** One run in a free ride: from the top of a lift, or wherever you set off, to where you stop at the bottom */
export class Outing {
  constructor() { this.start(); }
  start() { Object.assign(this, { down: 0, banked: 0, far: 0, time: 0, top: 0, air: 0, powder: 0, bumps: 0, falls: 0, trick: null, ways: [], fresh: [], rest: 0, y: null }); }
  /** near: whether this is the foot of a lift. True once the run is over. */
  tick(dt, S, near) {
    const riding = !(S.foot > .5) && !(S.parked > .5), y = this.y; this.y = S.y; if (S.falls < this.had) this.had = 0; if (riding) {
      const m = S.speed * dt; if (y !== null && y > S.y && y - S.y < 5) this.down += y - S.y; this.far += m; this.time += dt; this.top = Math.max(this.top, S.speed); if (S.deep > .12 && !S.air) this.powder += m; if (S.air) this.air = Math.max(this.air, S.airTime || 0); this.falls += Math.max(0, S.falls - (this.had ?? S.falls)); this.rest = 0;
    } else this.rest += dt; this.had = S.falls; return near && this.rest > .9 && this.worth;
  }
  get worth() { return this.down >= 80; }
  /** What has not been put in the log yet */
  owed() { const d = this.down - this.banked; this.banked = this.down; return Math.max(0, d); }
  /** The whole of it, as labels and values. Only what there was. */
  rows() {
    const n = x => Math.round(x).toLocaleString(), r = { Vertical: `${n(this.down)} m`, Distance: this.far < 950 ? `${n(this.far / 10) * 10} m` : `${(this.far / 1000).toFixed(1)} km`, Time: `${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')}`, 'Top speed': `${n(this.top * 3.6)} km/h` };
    if (this.powder > 60) r.Powder = `${n(this.powder / 10) * 10} m`; if (this.bumps) r.Moguls = `${this.bumps} turns`; if (this.trick) r['Best trick'] = this.trick; else if (this.air > .8) r['Longest jump'] = `${this.air.toFixed(1)} s`; r.Falls = this.falls || 'None'; return r;
  }
  get title() { const w = this.ways; return w.length ? w.slice(0, 3).join(', ') + (w.length > 3 ? ` +${w.length - 3}` : '') : 'Off the trails'; }
}
