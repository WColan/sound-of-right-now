// How sharp to draw, by how well the frames are keeping up.
export const LEAST = .6, STEP = .87, WINDOW = 48, HASTE = 24;
/** Late frames count by their share of a second's worth, so a steady stutter shows as well as a crawl does. */
export class Pace {
  constructor(q = 1, most = 1) { this.q = Math.min(most, Math.max(LEAST, q)); this.most = most; this.t = []; this.good = 0; this.wait = 1200; this.cap = 1000 / 60; this.tried = []; this.from = null; this.hold = 0; }
  /** `ms`: since the frame before. True when `q` has changed. */
  add(ms) {
    if (ms > 100) return false; const late = ms > this.cap * 1.26; this.good = late ? Math.max(0, this.good - 40) : this.good + 1; this.t.push(ms);
    if (this.t.length >= WINDOW || this.t.length === HASTE && this.t.every(x => x > this.cap * 1.8)) { // plainly too much: no need to wait
      const t = this.t.sort((a, b) => a - b), mid = t[t.length >> 1], share = t.filter(x => x > this.cap * 1.26).length / t.length, even = t[Math.floor(t.length * .9)] - t[Math.floor(t.length * .1)] < 5; this.t = [];
      if (share > .12) {
        // A phone saving power shows 30 pictures a second however little there is to draw. Then there is nothing to gain.
        if (even && mid > 31 && mid < 36) { this.tried.push(this.q); if (this.tried.length > 2) { this.q = this.tried[0]; this.cap = 1000 / 30; this.tried = []; this.good = 0; return true; } } else this.tried = [];
        // Late for some other reason: twice less sharp and no better for it. Put it back, and leave it alone for a while.
        if (this.hold-- > 0) return false; if (this.from && ++this.from.n > 2 && share > this.from.share * .7 && mid > this.from.mid * .92) { this.q = this.from.q; this.from = null; this.hold = 25; this.good = 0; return true; }
        this.from ??= { q: this.q, share, mid, n: 1 }; if (this.q > LEAST) { this.q = Math.max(LEAST, this.q * (share > .6 && mid > this.cap * 1.8 ? STEP * STEP : STEP)); this.good = 0; this.wait = Math.min(5400, this.wait * 2); return true; }
      } else { this.tried = []; this.from = null; this.hold = Math.max(0, this.hold - 1); if (this.cap > 20 && mid < 20) this.cap = 1000 / 60; }
    }
    if (this.good > this.wait && this.q < this.most) { this.q = Math.min(this.most, this.q / STEP); this.good = 0; return true; } return false;
  }
}
