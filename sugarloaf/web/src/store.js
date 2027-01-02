// Best results, and the run that set each best time, kept on this device. Courses last a day, and so do their ghosts.
import { inUse, named } from './slots.js';
/** Where the save is: what its names start with, the first of them also its pictures' database, what belongs to the device and not to a slot, and the slot in use */
export const PLACE = { app: 'sugarloaf', boxes: ['sugarloaf'], spare: ['sugarloaf:device', 'sugarloaf:sharp'], n: inUse('sugarloaf') };
const P = `${named('sugarloaf', PLACE.n)}:`, get = k => { try { return JSON.parse(localStorage.getItem(P + k)); } catch { return null; } };
export const best = key => get(key);
/** Courses last a day. One from the day before may still be going somewhere. */
const today = () => Math.floor(Date.now() / 864e5); export const old = key => +key.split(':')[1] < today() - 2;
export const better = (key, r, than) => !than || (/:(trial|race):/.test(key) ? r.v < than.v : r.v > than.v);
export function keep(key, day, r) {
  try { if (day) for (const k of Object.keys(localStorage)) { const d = /^sugarloaf(@\d)?:/.test(k) && +k.split(':')[2]; if (d && d < day - 1) localStorage.removeItem(k); } localStorage.setItem(P + key, JSON.stringify(r)); } catch { try { localStorage.setItem(P + key, JSON.stringify({ ...r, run: undefined })); } catch {} }
}
const KEYS = ['x', 'y', 'z', 'fx', 'fy', 'fz', 'ux', 'uy', 'uz', 'lean', 'crouch', 'flip', 'grab', 'rise', 'fell', 'snow', 'tuck', 'skid'], BIG = 8, HZ = 15;
/** Writes down a run fifteen times a second */
export class Tape {
  constructor() { this.a = []; this.n = 0; }
  add(s) { while (s.t * HZ >= this.n) { this.a.push(KEYS.map((k, i) => Math.round(s[k] * (i < 3 ? BIG : 100))).concat((s.air > .5 ? 1 : 0) + (s.rail > .5 ? 2 : 0) + (s.down > 0 ? 4 : 0) + (s.switch > .5 ? 8 : 0))); this.n++; } }
  pack() { const b = new Uint8Array(new Int16Array(this.a.flat()).buffer); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }
}
export class Ghost {
  constructor(run, kit) { const b = atob(run); this.a = new Int16Array(Uint8Array.from(b, c => c.charCodeAt(0)).buffer); this.w = KEYS.length + 1; this.n = this.a.length / this.w; this.kit = kit; }
  at(t) {
    const q = Math.min(Math.max(t * HZ, 0), this.n - 1.001), i = q | 0, f = q - i, o = {}; if (this.n < 2) return null; /* the other end leads from the next one on */ const ends = ['fx', 'fy', 'fz'].reduce((n, k) => n + this.a[i * this.w + KEYS.indexOf(k)] * this.a[(i + 1) * this.w + KEYS.indexOf(k)], 0) < 0; KEYS.forEach((k, j) => { const d = j < 3 ? BIG : 100, a = this.a[i * this.w + j] / d, b = this.a[(i + 1) * this.w + j] / d; o[k] = k === 'grab' || ends && /^f[xyz]$/.test(k) ? a : k === 'flip' && Math.abs(b - a) > 2 ? b : a + (b - a) * f; });
    const m = this.a[i * this.w + KEYS.length], j = i * this.w, v = k => (this.a[j + this.w + k] - this.a[j + k]) / BIG * HZ; return Object.assign(o, { air: m & 1, rail: m >> 1 & 1, down: m >> 2 & 1, switch: m >> 3 & 1, vx: v(0), vy: v(1), vz: v(2), speed: Math.hypot(v(0), v(1), v(2)), spin: 0, slip: 0, landed: 0, airTime: 1, kit: this.kit, over: q >= this.n - 1.01 });
  }
}
