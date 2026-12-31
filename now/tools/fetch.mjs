// Downloads climate and elevation for pack.mjs, about 90 MB, into RAW/x_chelsa and RAW/x_etopo.
// CHELSA 2.1 (CC0) keeps smaller copies of each map inside its files, so only one of those is asked for.
// ETOPO 2022 (NOAA, free to use and pass on) is read every 5 minutes of arc.
import fs from 'node:fs'; import path from 'node:path';
const RAW = process.argv[2], WIDE = 2700, C = 'https://zhc-c.s3.cloud.switch.ch/chelsa02/chelsa/global/climatologies';
const part = async (u, a, b) => { for (let i = 0; ; i++) { try { const r = await fetch(u, { headers: { Range: `bytes=${a}-${b}` } }); if (r.status !== 206) throw new Error(`${r.status} ${u}`); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i > 2) throw e; await new Promise(ok => setTimeout(ok, 3000 * (i + 1))); } } };
let sum = 0; fs.mkdirSync(path.join(RAW, 'x_chelsa'), { recursive: true }); fs.mkdirSync(path.join(RAW, 'x_etopo'), { recursive: true });
for (const v of ['tas', 'pr']) for (let m = 1; m <= 12; m++) {
  const name = `${v}_${String(m).padStart(2, '0')}`, to = path.join(RAW, 'x_chelsa', name); if (fs.existsSync(to + '.json')) continue;
  const u = `${C}/${v}/1981-2010/CHELSA_${name}_1981-2010_V.2.1.tif`, h = await part(u, 0, 262143); sum += h.length; let at = h.readUInt32LE(4), T;
  for (; at;) { const n = h.readUInt16LE(at); T = {}; for (let i = 0; i < n; i++) { const e = at + 2 + i * 12, tag = h.readUInt16LE(e), ty = h.readUInt16LE(e + 2), c = h.readUInt32LE(e + 4), z = { 2: 1, 3: 2, 4: 4 }[ty]; if (!z) continue; const o = z * c > 4 ? h.readUInt32LE(e + 8) : e + 8; if (o + z * c > h.length) { T[tag] = null; continue; } T[tag] = ty === 2 ? h.toString('latin1', o, o + c - 1) : Array.from({ length: c }, (_, k) => ty === 3 ? h.readUInt16LE(o + k * 2) : h.readUInt32LE(o + k * 4)); } if (T[256][0] === WIDE) break; at = h.readUInt32LE(at + 2 + n * 12); }
  if (!at || !T[324] || !T[325]) throw new Error('No smaller copy in ' + name);
  const a = Math.min(...T[324]), b = Math.max(...T[324].map((o, i) => o + T[325][i])), d = await part(u, a, b - 1); sum += d.length; fs.writeFileSync(to + '.bin', d);
  fs.writeFileSync(to + '.json', JSON.stringify({ W: T[256][0], H: T[257][0], tw: T[322][0], th: T[323][0], bits: T[258][0], comp: T[259][0], pred: T[317][0], fmt: (T[339] || [1])[0], nodata: parseFloat(T[42113]), off: T[324].map(o => o - a), len: T[325] })); console.log(name, d.length);
}
const z = path.join(RAW, 'x_etopo', 'etopo5.nc'); if (!fs.existsSync(z)) { const r = await fetch('https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.nc?z%5B2:5:10799%5D%5B2:5:21599%5D', { signal: AbortSignal.timeout(500000) }); if (!r.ok) throw new Error('ETOPO ' + r.status); const b = Buffer.from(await r.arrayBuffer()); sum += b.length; fs.writeFileSync(z, b); }
console.log('downloaded', (sum / 1e6).toFixed(1), 'MB; elevation', fs.statSync(z).size, 'bytes', fs.readFileSync(z).toString('latin1', 0, 4));
