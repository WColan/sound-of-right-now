// Packs open world datasets into one small file the app ships with.
// Sources: WorldClim 2.1 (climate, elevation), Natural Earth (land, countries),
// GeoNames (cities, country facts), Glottolog and WALS (languages).
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
const [, , RAW, OUT] = process.argv;
const f = (...p) => path.join(RAW, ...p);

function lzw(d) { // TIFF flavour: MSB first, early change
  const out = []; let pre = [], suf = [], len = [], bits = 9, acc = 0, nb = 0, next = 258, prev = -1; const st = [];
  const reset = () => { bits = 9; next = 258; prev = -1; }; const buf = Buffer.alloc(1 << 22); let o = 0;
  const emit = c => { st.length = 0; while (c >= 258) { st.push(suf[c]); c = pre[c]; } st.push(c); const first = c; for (let i = st.length - 1; i >= 0; i--) buf[o++] = st[i]; return first; };
  for (let i = 0; i < d.length;) { while (nb < bits && i < d.length) { acc = ((acc << 8) | d[i++]) & 0xffffff; nb += 8; } if (nb < bits) break; for (;;) { if (nb < bits) break; const c = (acc >> (nb - bits)) & ((1 << bits) - 1); nb -= bits; if (c === 256) { reset(); continue; } if (c === 257) return buf.subarray(0, o);
    if (prev < 0) { buf[o++] = c; prev = c; continue; } let first; if (c < next) first = emit(c); else { first = emit(prev); buf[o++] = first; } pre[next] = prev; suf[next] = first; next++; prev = c; if (next >= (1 << bits) - 1 && bits < 12) bits++; } }
  return buf.subarray(0, o);
}
function tiff(file) { // single-band GeoTIFF, stripped or tiled, deflate or raw
  const b = fs.readFileSync(file); if (b.toString('latin1', 0, 2) !== 'II') throw 'endian';
  const at = b.readUInt32LE(4), n = b.readUInt16LE(at), T = {};
  for (let i = 0; i < n; i++) { const e = at + 2 + i * 12, tag = b.readUInt16LE(e), ty = b.readUInt16LE(e + 2), c = b.readUInt32LE(e + 4); const sz = { 1: 1, 2: 1, 3: 2, 4: 4, 12: 8 }[ty]; if (!sz) continue; const o = sz * c > 4 ? b.readUInt32LE(e + 8) : e + 8; T[tag] = ty === 2 ? b.toString('latin1', o, o + c) : Array.from({ length: c }, (_, k) => ty === 3 ? b.readUInt16LE(o + k * 2) : ty === 4 ? b.readUInt32LE(o + k * 4) : ty === 12 ? b.readDoubleLE(o + k * 8) : b[o + k]); }
  const W = T[256][0], H = T[257][0], bits = T[258][0], comp = T[259][0], pred = (T[317] || [1])[0], fmt = (T[339] || [1])[0];
  const tiled = !!T[324], tw = tiled ? T[322][0] : W, th = tiled ? T[323][0] : T[278][0], off = T[324] || T[273], cnt = T[325] || T[279], by = bits / 8, out = new Float32Array(W * H), across = Math.ceil(W / tw);
  off.forEach((o, i) => {
    let d = b.subarray(o, o + cnt[i]); if (comp === 8 || comp === 32946) d = zlib.inflateSync(d); else if (comp === 5) d = lzw(d); else if (comp !== 1) throw 'compression ' + comp;
    const x0 = (i % across) * tw, y0 = Math.floor(i / across) * th, rows = d.length / (tw * by); const row = Buffer.alloc(tw * by);
    for (let y = 0; y < rows && y0 + y < H; y++) {
      const s = Buffer.from(d.subarray(y * tw * by, (y + 1) * tw * by));
      if (pred === 3) { for (let k = 1; k < s.length; k++) s[k] = (s[k] + s[k - 1]) & 255; for (let x = 0; x < tw; x++) for (let k = 0; k < by; k++) row[x * by + k] = s[(by - 1 - k) * tw + x]; }
      else { s.copy(row); if (pred === 2) for (let x = 1; x < tw; x++) by === 2 ? row.writeInt16LE((row.readInt16LE(x * 2) + row.readInt16LE(x * 2 - 2)) << 16 >> 16, x * 2) : row.writeInt32LE((row.readInt32LE(x * 4) + row.readInt32LE(x * 4 - 4)) | 0, x * 4); }
      for (let x = 0; x < tw && x0 + x < W; x++) { const v = fmt === 3 ? row.readFloatLE(x * 4) : by === 2 ? row.readInt16LE(x * 2) : row.readInt32LE(x * 4); out[(y0 + y) * W + x0 + x] = v; }
    }
  });
  const nd = parseFloat(T[42113] || '-32768'); return { W, H, d: out.map(v => (v === nd || v < -30000 || !isFinite(v)) ? NaN : v) };
}
function shape(file) { // polygons as arrays of rings
  const b = fs.readFileSync(file); let p = 100; const out = [];
  while (p < b.length) { const len = b.readUInt32BE(p + 4) * 2, s = p + 8; if (b.readUInt32LE(s) === 5) { const np = b.readUInt32LE(s + 36), nt = b.readUInt32LE(s + 40), parts = []; for (let i = 0; i < np; i++) parts.push(b.readUInt32LE(s + 44 + i * 4)); parts.push(nt); const q = s + 44 + np * 4; out.push(parts.slice(0, -1).map((a, i) => { const r = []; for (let k = a; k < parts[i + 1]; k++) r.push([b.readDoubleLE(q + k * 16), b.readDoubleLE(q + k * 16 + 8)]); return r; })); } p += 8 + len; }
  return out;
}
function dbf(file, cols) { const b = fs.readFileSync(file), n = b.readUInt32LE(4), hs = b.readUInt16LE(8), rs = b.readUInt16LE(10), F = {}; let o = 1; for (let p = 32; b[p] !== 13; p += 32) { const name = b.toString('latin1', p, p + 11).replace(/\0.*/, ''); F[name] = [o, b[p + 16]]; o += b[p + 16]; } return Array.from({ length: n }, (_, i) => cols.map(c => b.toString('utf8', hs + i * rs + F[c][0], hs + i * rs + F[c][0] + F[c][1]).replace(/\0/g, '').trim())); }
function csv(file) { const t = fs.readFileSync(file, 'utf8'), rows = []; let r = [], c = '', q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === ',') { r.push(c); c = ''; } else if (ch === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += ch; } const h = rows.shift(); return rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); }
const raster = (rings, W, H, fill) => { // even-odd scanline at cell centres
  for (let y = 0; y < H; y++) { const lat = 90 - (y + .5) * 180 / H, xs = []; for (const r of rings) for (let i = 0; i + 1 < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[i + 1]; if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + (lat - y1) / (y2 - y1) * (x2 - x1)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.ceil((xs[i] + 180) * W / 360 - .5), b = Math.floor((xs[i + 1] + 180) * W / 360 - .5); for (let x = Math.max(0, a); x <= Math.min(W - 1, b); x++) fill(y * W + x); } }
};

// ---------- 1 degree climate, holes filled from neighbours so coasts are never blank
const CW = 360, CH = 180;
function coarse(t) { const k = t.W / CW, o = new Float32Array(CW * CH).fill(NaN); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { let s = 0, n = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const v = t.d[(y * k + j) * t.W + x * k + i]; if (!isNaN(v)) { s += v; n++; } } if (n) o[y * CW + x] = s / n; } return o; }
function grow(g, W, H, times) { for (let t = 0; t < times; t++) { const s = g.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!isNaN(s[y * W + x])) continue; let a = 0, n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const yy = y + j; if (yy < 0 || yy >= H) continue; const v = s[yy * W + (x + i + W) % W]; if (!isNaN(v)) { a += v; n++; } } if (n) g[y * W + x] = a / n; } } return g; }
const months = [...Array(12).keys()].map(i => String(i + 1).padStart(2, '0'));
const T = months.map(m => grow(coarse(tiff(f('x_tavg', `wc2.1_10m_tavg_${m}.tif`))), CW, CH, 3)), P = months.map(m => grow(coarse(tiff(f('x_prec', `wc2.1_10m_prec_${m}.tif`))), CW, CH, 3));
console.log('climate ok');

// ---------- quarter degree place facts
const W = 1440, H = 720, area = y => (111.2 * .25) ** 2 * Math.cos((90 - (y + .5) * .25) * Math.PI / 180);
const el = tiff(f('x_elev', 'wc2.1_10m_elev.tif')), elev = new Float32Array(W * H); // bilinear from 1/6 degree
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x + .5) * 1.5 - .5, v = (y + .5) * 1.5 - .5; let s = 0, w = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = (Math.floor(u) + i + el.W) % el.W, Y = Math.min(el.H - 1, Math.max(0, Math.floor(v) + j)), q = el.d[Y * el.W + X], k = Math.abs(1 - i - (u - Math.floor(u))) * Math.abs(1 - j - (v - Math.floor(v))) + 1e-6; if (!isNaN(q)) { s += q * k; w += k; } } elev[y * W + x] = w ? s / w : 0; }
const land = new Uint8Array(W * H), polys = shape(f('x_land', 'ne_50m_land.shp')); for (const p of polys) raster(p, W, H, i => { land[i] ^= 1; });
const bins = new Map(); for (const p of polys) for (const r of p) for (let i = 0; i + 1 < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[i + 1]; if (Math.abs(x1) > 179.99 && Math.abs(x2) > 179.99 || y1 < -89.9 || y2 < -89.9) continue; const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / .05)); for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n, key = Math.floor(y) * 1000 + ((Math.floor(x) + 360) % 360); if (!bins.has(key)) bins.set(key, []); bins.get(key).push(x, y); } }
const coast = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const lat = 90 - (y + .5) * .25, lon = (x + .5) * .25 - 180, c = Math.cos(lat * Math.PI / 180); let best = 1e9; for (let ring = 0; ring < 12; ring++) { if (best < (ring - 1) * 111 * Math.max(.15, c)) break; for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue; const a = bins.get((Math.floor(lat) + j) * 1000 + ((Math.floor(lon) + i + 720) % 360)); if (a) for (let k = 0; k < a.length; k += 2) { let dx = Math.abs(a[k] - lon); if (dx > 180) dx = 360 - dx; const d = Math.hypot(dx * c, a[k + 1] - lat) * 111.2; if (d < best) best = d; } } } coast[y * W + x] = Math.min(best, 1300) * (land[y * W + x] ? 1 : -1); }
console.log('coast ok');

// ---------- people and languages
const info = {}; for (const l of fs.readFileSync(f('countryInfo.txt'), 'utf8').split('\n')) if (l && l[0] !== '#') { const c = l.split('\t'); info[c[0]] = { pop: +c[7], langs: c[15] ? c[15].split(',') : [] }; }
const own = new Int16Array(W * H).fill(-1), codes = []; const cs = shape(f('x_countries', 'ne_50m_admin_0_countries.shp')), at = dbf(f('x_countries', 'ne_50m_admin_0_countries.dbf'), ['ISO_A2_EH', 'NAME']);
cs.forEach((p, i) => { codes.push(at[i][0]); raster(p, W, H, k => { own[k] = i; }); });
const pop = new Float32Array(W * H), urban = {}; let nc = 0;
for (const l of fs.readFileSync(f('x_cities', 'cities5000.txt'), 'utf8').split('\n')) { const c = l.split('\t'); if (c.length < 15) continue; const lat = +c[4], lon = +c[5], n = +c[14]; if (!n || c[7] === 'PPLX') continue; nc++; urban[c[8]] = (urban[c[8]] || 0) + n; const sg = 5 + 9 * Math.min(1, Math.sqrt(n / 8e6)), sd = sg / 111.2, R = 3, cl = Math.max(.1, Math.cos(lat * Math.PI / 180)); const cy = (90 - lat) * 4 - .5, cx = (lon + 180) * 4 - .5; const cell = []; let tot = 0; for (let y = Math.floor(cy) - R; y <= cy + R + 1; y++) for (let x = Math.floor(cx) - R; x <= cx + R + 1; x++) { if (y < 0 || y >= H) continue; const dy = (y - cy) * .25, dx = (x - cx) * .25 * cl, w = Math.exp(-(dx * dx + dy * dy) / (2 * (sd * sd + .012))); cell.push([y * W + (x + W) % W, w]); tot += w; } for (const [k, w] of cell) pop[k] += n * w / tot; }
const cArea = {}; for (let k = 0; k < W * H; k++) if (own[k] >= 0) { const c = codes[own[k]], y = k / W | 0, npp = Math.min(1, Math.max(.02, P.reduce((s, m) => s + (m[Math.min(179, y >> 2) * CW + ((k % W) >> 2)] || 0), 0) / 900)) * Math.min(1, Math.max(.03, ((T.reduce((s, m) => s + (m[Math.min(179, y >> 2) * CW + ((k % W) >> 2)] || 0), 0) / 12) + 6) / 16)); own[k] >= 0 && (cArea[c] = (cArea[c] || 0) + area(y) * npp); }
for (let k = 0; k < W * H; k++) { const y = k / W | 0; pop[k] /= area(y); if (own[k] >= 0) { const c = codes[own[k]], i = info[c], q = Math.min(179, y >> 2) * CW + ((k % W) >> 2); if (i && cArea[c]) { const npp = Math.min(1, Math.max(.02, P.reduce((s, m) => s + (m[q] || 0), 0) / 900)) * Math.min(1, Math.max(.03, ((T.reduce((s, m) => s + (m[q] || 0), 0) / 12) + 6) / 16)); pop[k] += Math.max(i.pop * .08, i.pop - (urban[c] || 0)) / cArea[c] * npp; } } }
console.log('people ok', nc, 'cities');
// Rhythm classes from the phonetics literature: [stress-timed, mora-timed, tonal]
const RH = { en: [.95, 0, 0], de: [.9, 0, 0], nl: [.9, 0, 0], sv: [.8, 0, .3], no: [.8, 0, .3], nb: [.8, 0, .3], da: [.85, 0, 0], is: [.75, .1, 0], ru: [.85, 0, 0], uk: [.75, 0, 0], be: [.75, 0, 0], bg: [.7, 0, 0], pl: [.6, 0, 0], cs: [.45, .1, 0], sk: [.45, .1, 0], sl: [.55, .1, .2], sr: [.5, .1, .3], hr: [.5, .1, .3], bs: [.5, .1, .3], mk: [.55, 0, 0], hu: [.35, .25, 0], fi: [.3, .5, 0], et: [.4, .5, 0], lv: [.5, .3, .3], lt: [.55, .2, .3], pt: [.6, 0, 0], es: [.12, 0, 0], ca: [.4, 0, 0], gl: [.2, 0, 0], fr: [.12, 0, 0], it: [.2, 0, 0], ro: [.3, 0, 0], el: [.25, 0, 0], sq: [.5, 0, 0], tr: [.15, .1, 0], az: [.2, .1, 0], kk: [.25, .1, 0], uz: [.2, .1, 0], ky: [.25, .1, 0], tk: [.25, .1, 0], mn: [.6, .2, 0], ar: [.8, .15, 0], fa: [.7, 0, 0], ps: [.7, 0, 0], tg: [.6, 0, 0], ku: [.5, 0, 0], he: [.65, 0, 0], hi: [.25, .15, 0], ur: [.25, .15, 0], bn: [.2, .1, 0], ne: [.25, .1, 0], pa: [.25, .1, .6], ta: [.2, .55, 0], te: [.15, .6, 0], kn: [.2, .5, 0], ml: [.2, .5, 0], si: [.2, .5, 0], dv: [.2, .4, 0], dz: [.3, .1, .6], my: [.35, .1, .95], th: [.7, 0, .95], lo: [.6, 0, .95], km: [.7, 0, 0], vi: [.2, 0, 1], zh: [.2, 0, 1], yue: [.1, 0, 1], ja: [.05, 1, .3], ko: [.15, .35, 0], id: [.2, 0, 0], ms: [.2, 0, 0], tl: [.25, .1, 0], fil: [.25, .1, 0], jv: [.2, 0, 0], mg: [.4, .1, 0], sw: [.25, .2, 0], yo: [.1, 0, 1], ig: [.15, 0, 1], ha: [.35, .3, .7], am: [.3, .1, 0], ti: [.3, .1, 0], om: [.25, .4, .4], so: [.3, .4, .5], rw: [.15, .5, .8], rn: [.15, .5, .8], lg: [.1, .7, .8], ny: [.2, .3, .7], sn: [.2, .3, .7], zu: [.25, .3, .8], xh: [.25, .3, .8], st: [.2, .2, .8], tn: [.2, .2, .8], af: [.8, 0, .1], ln: [.15, .1, .8], wo: [.3, .2, 0], ff: [.2, .3, 0], bm: [.2, .1, .8], ee: [.15, 0, .9], ak: [.15, .1, .9], hy: [.4, 0, 0], ka: [.25, 0, 0], ga: [.75, 0, 0], cy: [.6, 0, 0], eu: [.2, 0, 0], mt: [.6, .1, 0], qu: [.2, .1, 0], ay: [.2, .1, 0], gn: [.2, 0, .1], ht: [.12, 0, 0], sm: [.15, .7, 0], to: [.15, .7, 0], fj: [.15, .6, 0], mi: [.15, .8, 0], haw: [.15, .7, 0], tpi: [.3, 0, 0], bi: [.3, 0, 0], gil: [.1, .9, 0], kl: [.1, .7, 0], ho: [.3, 0, 0] };
const engl = new Set(['US', 'GB', 'IE', 'AU', 'NZ', 'CA', 'JM', 'BS', 'BB', 'TT', 'GY', 'BM', 'IM', 'JE', 'GG', 'FK', 'GI', 'AG', 'KN', 'LC', 'GD', 'VC', 'DM', 'BZ', 'VI', 'KY', 'TC']);
const fix = { US: ['en'], CA: ['en', 'fr'], CH: ['de', 'fr'], BE: ['nl', 'fr'], NA: ['kj', 'ho', 'af', 'ng'], ZA: ['zu', 'xh', 'af', 'en'], IN: ['hi'], NG: ['ha', 'yo', 'ig'], KE: ['sw'], TZ: ['sw'], UG: ['lg'], GH: ['ak', 'ee'], ZW: ['sn'], ZM: ['ny'], MW: ['ny'], BW: ['tn'], PH: ['fil'], SG: ['zh', 'en'], HK: ['yue'], PK: ['pa', 'ur'], CD: ['ln', 'sw'], CM: ['ff', 'ln'], CI: ['bm'], ML: ['bm'], SN: ['wo'], RW: ['rw'], BI: ['rn'], MG: ['mg'], PG: ['tpi'], SD: ['ar'], SS: ['ar'], GA: ['ln'], CG: ['ln'], TD: ['ar'], NE: ['ha'], BF: ['bm'], BJ: ['yo'], TG: ['ee'], GN: ['ff'], BO: ['es', 'qu', 'ay'], PE: ['es', 'qu'], GL: ['kl'] };
const wt = {}, wl = {}; for (const l of csv(f('wals_langs.csv'))) wl[l.ID] = l; for (const v of csv(f('wals_values.csv'))) if (v.Parameter_ID === '13A') wt[v.Language_ID] = [0, 0, .7, 1][+v.Value]; const tonePts = Object.entries(wt).map(([k, t]) => [+wl[k]?.Latitude, +wl[k]?.Longitude, t]).filter(p => isFinite(p[0]));
const gl = csv(f('glotto.csv')).filter(l => l.Level === 'language' && l.Latitude).map(l => [+l.Latitude, +l.Longitude]);
const LG = [0, 1, 2, 3].map(() => new Float32Array(CW * CH));
for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const lat = 89.5 - y, lon = x - 179.5, c = Math.cos(lat * Math.PI / 180), k = y * CW + x; const D = (a, o) => { let d = Math.abs(o - lon); if (d > 180) d = 360 - d; return Math.hypot((a - lat), d * c); }; let n = 0; for (const [a, o] of gl) if (Math.abs(a - lat) < 4 && D(a, o) < 3) n++; let ts = 0, tw = .02; for (const [a, o, t] of tonePts) { const d = D(a, o); if (d < 14) { const w = Math.exp(-(d * d) / 18); ts += t * w; tw += w; } } let cc = null; for (let r = 0; r < 60 && !cc; r++) for (let j = -r; j <= r && !cc; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const Y = y * 4 + 2 + j; if (Y < 0 || Y >= H) continue; const o = own[Y * W + (x * 4 + 2 + i + W) % W]; if (o >= 0) { cc = codes[o]; break; } } let L = fix[cc] || (info[cc]?.langs || []).map(s => s.split('-')[0]).filter((s, i, a) => !(s === 'en' && !engl.has(cc) && a.length > 1)); L = L.slice(0, 3); let s = [0, 0, 0], w = 0; L.forEach((g, i) => { const q = RH[g]; if (q) { const k2 = [1, .35, .15][i]; w += k2; q.forEach((v, j) => s[j] += v * k2); } }); const loc = ts / tw; if (!w) { s = [.35, .2, loc]; w = 1; } LG[0][k] = s[0] / w; LG[1][k] = s[1] / w; LG[2][k] = .65 * s[2] / w + .35 * loc; LG[3][k] = Math.min(1, Math.log2(1 + n) / 7.5); }
console.log('languages ok');

// ---------- write: "NOW1", then byte layers, deflated
const q = (a, fn) => Uint8Array.from(a, v => Math.max(0, Math.min(255, Math.round(fn(isNaN(v) ? 0 : v)))));
const isn = a => { for (let i = 0; i < a.length; i++) if (isNaN(a[i])) return true; };
const tq = T.map(g => Uint8Array.from(g, v => isNaN(v) ? 0 : Math.max(1, Math.min(255, Math.round((v + 60) / 105 * 254 + 1))))), pq = P.map((g, m) => Uint8Array.from(g, v => isNaN(v) ? 0 : Math.max(1, Math.min(255, Math.round(Math.sqrt(v / 1600) * 254 + 1)))));
const parts = [...tq, ...pq, ...LG.map(g => q(g, v => v * 255)), q(elev, v => 40 + Math.sign(v) * Math.sqrt(Math.abs(v)) * 2.3), q(pop, v => Math.log10(1 + v) * 56), q(coast, v => 128 + Math.sign(v) * Math.log2(1 + Math.abs(v)) * 12)];
// Horizontal differencing helps the compressor a great deal
const flat = Buffer.concat(parts.map((a, i) => { const w = i < 28 ? CW : W, o = Buffer.alloc(a.length); for (let k = 0; k < a.length; k++) o[k] = k % w ? a[k] - a[k - 1] : a[k]; return o; }));
fs.writeFileSync(OUT, zlib.gzipSync(flat, { level: 9 })); console.log('bytes', flat.length, '->', fs.statSync(OUT).size);
