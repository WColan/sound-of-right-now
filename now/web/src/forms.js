// What the picture is made of, and when it changes. One field of lines, bands and grains
// is always present; a form is a set of proportions, so moving between two forms bends
// one thing into another. Which forms come, and when, is decided by the place and the
// world's clock, just as the music's chapters are: same place, same moment, same picture.
export const CHAPTER = 432, SPAN = CHAPTER / 3;
const KEYS = ['strata', 'rings', 'terrain', 'lines', 'bands', 'dots', 'sheen', 'weave', 'glow', 'gap', 'layers', 'warp', 'poles', 'agate'];
//            strata rings terrain lines bands dots sheen weave glow  gap layers warp poles agate
export const FORMS = {
  threads: { v: [1,   0,   0,      1,    0,    0,   0,    0,    .10,  1,  9,    1, 0, 0],    w: s => 1.5 + s.wind * .5 },
  rings:   { v: [.06, 1,   .10,    .85,  .10,  0,   0,    0,    .15,  1.5, 8,   .8, 0, 0],   w: s => .5 + .8 * s.rain + .7 * s.night * s.lit + .4 * s.sea },
  terrain: { v: [.10, 0,   1,      .85,  .22,  0,   0,    0,    .10,  1.15, 11, 1, 0, 0],    w: s => .35 + .9 * s.open * (1 - .5 * s.sea) + .4 * s.green },
  veils:   { v: [.75, .10, .55,    .10,  1,    0,   0,    0,    .30,  2,  8,    1.5, 0, 0],  w: s => .5 + .9 * s.golden + .5 * s.haze + .4 * s.cloud },
  grain:   { v: [.45, .15, .75,    0,    .12,  1,   0,    0,    .20,  1.6, 7,   1.2, 0, 0],  w: s => .35 + .8 * s.arid + .9 * s.snow + .7 * s.night * (1 - s.cloud) + .4 * s.haze },
  silk:    { v: [1,   0,   .12,    .85,  .05,  0,   0,    1,    .15,  1.25, 9,  1.6, 0, 0],   w: s => .2 + 1.1 * s.human },
  water:   { v: [.80, .12, .15,    .10,  0,    0,   1,    0,    .20,  2.4, 7,   1.6, 0, 0],  w: s => .15 + 1.1 * s.sea + .6 * s.rain + .3 * s.wet },
  light:   { v: [.40, .30, .40,    0,    .20,  .10, .10,  0,    1,    2,  5,    1.4, 0, 0],  w: s => .3 + .5 * s.night + .5 * s.golden + .4 * s.cloud },
  poles:   { v: [.10, 0,   .08,    .85,  .12,  0,   0,    0,    .20,  1.3, 9,   .9, 1, 0],   w: s => .3 + .7 * s.night * (1 - s.cloud) + .6 * s.aurora + .3 * s.sea },
  agate:   { v: [.15, 0,   0,      .75,  .45,  0,   0,    0,    .12,  1.35, 9,  1,  0, 1],   w: s => .3 + .5 * s.arid + .5 * s.green + .4 * s.wet },
};
export const NAMES = Object.keys(FORMS);

const mixer = h => { h = Math.imul(h ^ h >>> 16, 0x7feb352d); h = Math.imul(h ^ h >>> 15, 0x846ca68b); return (h ^ h >>> 16) >>> 0; };
export const roll = (...k) => k.reduce((h, x) => mixer((h ^ x | 0) + 0x9e3779b9 | 0), 0x51ed27) / 2 ** 32;
export const cellOf = (lat, lon) => { const r = v => Math.round(v * 10); let o = r(lon); if (o >= 1800) o -= 3600; return Math.abs(lat) > 89.9 ? [r(lat), 0] : [r(lat), o]; };

function draw(r, s, not) {
  const w = NAMES.map(n => n === not ? 0 : FORMS[n].w(s) ** 1.6); let x = r * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]) <= 0 && w[i]) return NAMES[i];
  return 'threads';
}
/** The form for one third of a chapter. Usually a change from the last; now and then it stays. */
export function formAt([a, b], k, s) {
  const raw = j => draw(roll(a, b, j, 1), s), now = raw(k), before = raw(k - 1);
  return now === before ? draw(roll(a, b, k, 2), s, before) : now;
}
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10); };

/** Everything the painter needs for this instant. */
export function formNow(cell, unix, s, hold, kept = new Map()) {
  const k = Math.floor(unix / SPAN), u = unix / SPAN - k, t = hold ? 0 : ease((u - .55) / .45);
  // A choice once made is kept, so fresh weather steers what comes next, not what is here.
  const get = j => { const id = cell + '/' + j; if (!kept.has(id)) { if (kept.size > 8) kept.delete(kept.keys().next().value); kept.set(id, formAt(cell, j, s)); } return kept.get(id); };
  const A = hold || get(k), B = hold || get(k + 1), a = FORMS[A].v, b = FORMS[B].v, out = { from: A, to: B, t };
  KEYS.forEach((n, i) => out[n] = a[i] + (b[i] - a[i]) * t);
  // Each stretch leans its own way; threads stay close to level.
  const lean = (j, n) => (roll(...cell, j, 3) - .5) * (n === 'threads' || n === 'water' ? .18 : 1.5);
  out.tilt = lean(k, A) + (lean(k + 1, B) - lean(k, A)) * t;
  out.home = [roll(...cell, 5) - .5, roll(...cell, 6) - .5];
  return out;
}
