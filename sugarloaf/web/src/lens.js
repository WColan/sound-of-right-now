// What part of the trail map is in view, and how big. Kept apart from the drawing, so it can be tested without a page.
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
/** The closest it goes, in points on the page for each metre */
const CLOSE = 1.6;
export class Lens {
  /** `wide`, `high`: the whole map, in metres. `x`, `y`: what is in the middle of the view. `k`: points for each metre. `top`: how many points of the view buttons stand over, so the map can be moved that much further down. */
  constructor(wide, high, top = 0) { Object.assign(this, { wide, high, top, x: wide / 2, y: high / 2, k: 0, w: 1, h: 1 }); }
  /** All of the map just fits */
  get whole() { return Math.min(this.w / this.wide, Math.max(this.h / 2, this.h - this.top) / this.high); }
  /** The map just fills the view */
  get full() { return Math.max(this.w / this.wide, this.h / this.high); }
  get most() { return Math.max(CLOSE, this.whole * 4); }
  size(w, h) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.set(this.x, this.y, this.k || this.full); }
  /** A view as near to this one as there is: never past an edge of the map, and in the middle where the map is smaller than the view */
  fit(x, y, k) {
    k = clamp(k, this.whole, this.most); const mid = (v, all, view, spare) => { const low = (view / 2 - spare) / k, top = all - view / 2 / k; return low >= top ? (low + top) / 2 : clamp(v, low, top); };
    return { x: mid(x, this.wide, this.w, 0), y: mid(y, this.high, this.h, this.top), k };
  }
  set(x, y, k = this.k) { Object.assign(this, this.fit(x, y, k)); }
  /** From metres on the map to points in the view, and back */
  to(x, y) { return [(x - this.x) * this.k + this.w / 2, (y - this.y) * this.k + this.h / 2]; }
  from(X, Y) { return [(X - this.w / 2) / this.k + this.x, (Y - this.h / 2) / this.k + this.y]; }
  /** What is under the hand goes with it */
  pan(dx, dy) { this.set(this.x - dx / this.k, this.y - dy / this.k); }
  /** Closer by `f`, or further below 1. What is at X, Y stays there. */
  zoom(f, X = this.w / 2, Y = this.h / 2) { const o = this.about(f, X, Y); this.set(o.x, o.y, o.k); }
  about(f, X = this.w / 2, Y = this.h / 2) { const [x, y] = this.from(X, Y), k = clamp(this.k * f, this.whole, this.most); return this.fit(x - (X - this.w / 2) / k, y - (Y - this.h / 2) / k, k); }
  /** The view that has all these points in it, clear of what stands over its edges: left, top, right, bottom */
  frame(points, [l, t, r, b] = [40, 40, 40, 40], most = 1) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = clamp(Math.min(Math.max(40, this.w - l - r) / Math.max(1, x1 - x0), Math.max(40, this.h - t - b) / Math.max(1, y1 - y0)), this.whole, Math.min(most, this.most));
    return this.fit((x0 + x1) / 2 - (l - r) / 2 / k, (y0 + y1) / 2 - (t - b) / 2 / k, k);
  }
}
/** Part way from one view to another, `u` from 0 to 1. Closeness goes by ratio, so it looks even all the way. */
export function between(a, b, u) { const s = u * u * (3 - 2 * u), k = a.k * (b.k / a.k) ** s, q = Math.abs(b.k / a.k - 1) < .01 ? s : (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k); return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, k }; }
/** What of the list is shown: everything, or only what has or hasn't been ridden. Trails with no name are never counted. */
export const SHOW = ['All', 'Not ridden', 'Ridden'];
export const shows = (show, been) => show === 0 || (show === 2) === been;
/** Whether a name has what was typed in it, whatever the capitals, accents and apostrophes */
export const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().trim();
