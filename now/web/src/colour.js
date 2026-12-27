// Colour from sunlight. Mixed in OKLab so every blend stays luminous.
const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const lab = ([r, g, b]) => { const l = Math.cbrt(.4122 * r + .5363 * g + .0815 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
export const rgb = ([L, a, b]) => { const l = (L + .3963 * a + .2158 * b) ** 3, m = (L - .1056 * a - .0639 * b) ** 3, s = (L - .0895 * a - 1.2915 * b) ** 3; return [4.0767 * l - 3.3077 * m + .231 * s, -1.2685 * l + 2.6098 * m - .3413 * s, -.0042 * l - .7034 * m + 1.7076 * s].map(v => Math.max(0, v)); };
const hex = h => lab(lin(h));
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Sun altitude: high, middle, low, light
const KEYS = [
  [-30, '#04060f', '#0a0f26', '#151a3e', '#a9b8ff'], [-14, '#070c22', '#141a47', '#2c2a5e', '#b8bdff'], [-7, '#0e1c4a', '#3a3579', '#7a4f86', '#e2c4f2'],
  [-1.5, '#1c3a73', '#84568a', '#e37d6c', '#ffd2a0'], [4, '#3a6ea8', '#e39a86', '#ffc27a', '#fff0c2'], [14, '#3a8ac6', '#8cc3d2', '#ffdca0', '#fff8dc'], [35, '#2a83c8', '#6cc1dc', '#e6f0cf', '#ffffff'], [90, '#1f78c4', '#5cb9de', '#e4f2dc', '#ffffff'],
].map(k => [k[0], k.slice(1).map(hex)]);
const clamp = v => Math.min(1, Math.max(0, v));

/** Four colours in OKLab: high, middle, low and light */
export function palette(s) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < s.alt) i++;
  const [a, A] = KEYS[i], [b, C] = KEYS[i + 1], t = clamp((s.alt - a) / (b - a)); let c = A.map((x, k) => mix(x, C[k], t));
  const L = c.map(x => x[0]), day = clamp(s.light * 1.2 + s.golden * .5);
  const lean = (h, w, keep = .75) => { const q = hex(h); c = c.map((x, k) => { const y = mix(x, q, clamp(w[k])); y[0] = y[0] * (1 - keep) + L[k] * keep; return y; }); };
  const cold = clamp((.46 - s.warmth) * 2.2), hot = clamp((s.warmth - .74) * 3.6), lush = s.green * clamp((s.warmth - .42) * 2.4) * day * (.5 + .5 * Math.max(0, s.season));
  lean('#a9cbe8', [.35 * cold, .6 * cold, .5 * cold, .5 * cold]); lean('#ea8a55', [.2 * hot, .42 * hot, .4 * hot, .2 * hot]);
  lean('#3f9f78', [.1 * lush, .5 * lush, .2 * lush, 0], .9); lean('#d9a066', [0, .35 * s.arid * day, .5 * s.arid * day, .1 * s.arid], .85);
  // Turning one hue into another passes through grey, so hold the strength of the colour on the way.
  const tint = (h, w, keep) => { const was = c, q = hex(h); lean(h, w, keep); c = c.map((x, k) => { const want = Math.hypot(was[k][1], was[k][2]) * (1 - clamp(w[k])) + Math.hypot(q[1], q[2]) * clamp(w[k]), got = Math.hypot(x[1], x[2]), g = Math.min(3, want / Math.max(got, .004)) * .85 + .15; return [x[0], x[1] * g, x[2] * g]; }); };
  // Nights take their colour from the same things that choose their music.
  const n = s.night, grove = n * s.green * clamp((s.warmth - .4) * 2.2) * (1 - s.sea * .5), city = n * s.human ** 2 * (1 - grove * .55), shore = n * s.sea * (1 - city * .4), ice = n * cold, bare = n * s.open * (1 - s.sea) * (1 - cold) * (1 - s.green);
  tint('#0f5f7a', [.5 * shore, .75 * shore, .65 * shore, .5 * shore], .94); tint('#1d7a52', [.45 * grove, .8 * grove, .7 * grove, .45 * grove], .92); tint('#3f8fd0', [.45 * ice, .75 * ice, .6 * ice, .6 * ice], .9);
  tint('#a8506a', [0, .12 * bare, .7 * bare, .3 * bare], .86); tint('#c8743a', [0, .12 * city, .85 * city, .7 * city], .8);
  lean('#c98f58', [.5 * s.haze, .55 * s.haze, .45 * s.haze, .3 * s.haze], .68); lean('#1f7f8f', [.15 * s.sea, .25 * s.sea, 0, 0], .95);
  lean('#8b9cab', [.4 * s.cloud, .4 * s.cloud, .32 * s.cloud, 0], .72); lean('#3c5f6c', [.75 * s.storm, .6 * s.storm, .5 * s.storm, .1 * s.storm], .3); lean('#dfe8f2', [.3 * s.snow, .55 * s.snow, .7 * s.snow, .6 * s.snow], .5);
  return c;
}
