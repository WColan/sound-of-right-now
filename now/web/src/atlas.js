// The world in one megabyte: climate, people and languages for anywhere, offline.
const CW = 360, CH = 180, W = 1440, H = 720, N1 = CW * CH, N2 = W * H;
let B = null, loading = null;

export function loadAtlas(url = new URL('world.bin.gz', document.baseURI)) {
  return loading ??= (async () => {
    const r = await fetch(url);
    if (!r.ok) throw new Error('atlas ' + r.status);
    let buf = url.pathname.endsWith('.json') ? Uint8Array.from(atob((await r.json()).gz), c => c.charCodeAt()) : new Uint8Array(await r.arrayBuffer());
    // Some servers unpack .gz for us; only unpack if still packed.
    if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const undo = (o, w, h) => { for (let y = 0; y < h; y++) for (let x = 1, k = o + y * w + 1; x < w; x++, k++) buf[k] += buf[k - 1]; };
    for (let i = 0; i < 28; i++) undo(i * N1, CW, CH);
    for (let i = 0; i < 3; i++) undo(28 * N1 + i * N2, W, H);
    B = buf;
  })().catch(e => { loading = null; throw e; });
}

/** One of the fine layers as stored: 0 elevation, 1 people, 2 distance to the coast (128 and up is land). */
export const raster = i => B?.subarray(28 * N1 + i * N2, 28 * N1 + (i + 1) * N2);

const temp = v => v ? (v - 1) / 254 * 105 - 60 : NaN;
const rain = v => v ? ((v - 1) / 254) ** 2 * 1600 : NaN;
function sample(off, w, h, lat, lon, dec) { // bilinear, ignoring blanks
  const x = (lon + 180) * w / 360 - .5, y = (90 - lat) * h / 180 - .5, i = Math.floor(x), j = Math.floor(y); let s = 0, n = 0;
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const v = dec(B[off + Math.min(h - 1, Math.max(0, j + b)) * w + ((i + a) % w + w) % w]), k = Math.abs(1 - a - (x - i)) * Math.abs(1 - b - (y - j));
    if (v === v) { s += v * k; n += k; }
  }
  return n > 1e-6 ? s / n : NaN;
}

export function placeFacts(lat, lon, date = new Date()) {
  if (!B) return {};
  const mf = date.getUTCMonth() + (date.getUTCDate() - 15) / 30, m0 = ((Math.floor(mf) % 12) + 12) % 12, m1 = (m0 + 1) % 12, k = mf - Math.floor(mf);
  const T = [], R = [];
  for (let m = 0; m < 12; m++) { T.push(sample(m * N1, CW, CH, lat, lon, temp)); R.push(sample((12 + m) * N1, CW, CH, lat, lon, rain)); }
  const mean = a => a.reduce((x, y) => x + y) / 12, L = i => sample((24 + i) * N1, CW, CH, lat, lon, v => v / 255), F = (i, d) => sample(28 * N1 + i * N2, W, H, lat, lon, d);
  return {
    elevation: F(0, v => Math.sign(v - 40) * ((v - 40) / 2.3) ** 2), temp_month: T[m0] * (1 - k) + T[m1] * k, temp_year: mean(T), temp_range: Math.max(...T) - Math.min(...T),
    rain_month: R[m0] * (1 - k) + R[m1] * k, rain_year: mean(R) * 12, rain_wettest: Math.max(...R), rain_driest: Math.min(...R),
    pop_density: F(1, v => 10 ** (v / 56) - 1), coast_km: F(2, v => Math.sign(v - 128) * (2 ** (Math.abs(v - 128) / 12) - 1)),
    lang_stress: L(0), lang_mora: L(1), lang_tone: L(2), lang_diversity: L(3),
  };
}
