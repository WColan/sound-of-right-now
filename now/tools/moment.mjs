// Captures a place as it is right now and records the engine playing it.
// node tools/moment.mjs <lat> <lon> <id> <seconds> <outdir> [name]
import fs from 'fs'; import { pathToFileURL } from 'url'; import path from 'path';
const [lat, lon] = process.argv.slice(2, 4).map(Number), [id, secs, out] = [process.argv[4], +process.argv[5], process.argv[6]];
const web = path.resolve(import.meta.dirname, '../web'), mod = f => import(pathToFileURL(`${web}/src/${f}`));
const real = globalThis.fetch, atlasUrl = 'http://atlas/'; globalThis.document = { baseURI: atlasUrl };
globalThis.fetch = (u, o) => String(u).startsWith(atlasUrl) ? Promise.resolve(new Response(fs.readFileSync(`${web}/public/world.bin.gz`))) : real(u, o);
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), clear: () => mem.clear() };
const { FIELDS, STATE, WHY } = await mod('fields.js'), { loadAtlas, placeFacts } = await mod('atlas.js'), { gather } = await mod('data.js');
await loadAtlas(); const unix = Date.now() / 1000;
const world = { lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10, ...placeFacts(lat, lon, new Date()) };
const { got, ok, failed } = await gather(lat, lon, world); for (const k in got) if (k[0] !== '_') world[k] = got[k];
const x = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(`${web}/public/now.wasm`)), {}).exports, n = x.now_new(48000), B = 128, N = Math.floor(secs * 48000 / B);
new Float64Array(x.memory.buffer, x.now_world(n), FIELDS.length).set(FIELDS.map(k => typeof world[k] === 'number' ? world[k] : NaN)); x.now_output(n, 1); x.now_start(n, unix);
const pcm = Buffer.alloc(44 + N * B * 8), notes = [], states = [], whys = []; let s, voices = 0;
pcm.write('RIFF', 0); pcm.writeUInt32LE(pcm.length - 8, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(3, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(48000, 24); pcm.writeUInt32LE(384000, 28); pcm.writeUInt16LE(8, 32); pcm.writeUInt16LE(32, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * B * 8, 40);
const r = (v, d) => +v.toFixed(d);
for (let i = 0; i < N; i++) {
  x.now_render(n); const m = x.memory.buffer, L = new Float32Array(m, x.now_left(n), B), R = new Float32Array(m, x.now_right(n), B);
  for (let k = 0; k < B; k++) { const t = i * B + k, g = Math.min(1, t / 24000, (N * B - t) / 240000); pcm.writeFloatLE(L[k] * g, 44 + t * 8); pcm.writeFloatLE(R[k] * g, 48 + t * 8); }
  const c = x.now_events(n); if (c) { const e = new Float32Array(m, x.now_events_ptr(n), c * 9); for (let j = 0; j < c * 9; j += 9) notes.push([r(i * B / 48000, 2), e[j], r(e[j + 2], 1), r(e[j + 3], 2), r(e[j + 4], 2), r(e[j + 5], 2), r(e[j + 6], 1), e[j + 7]]); }
  if (i % 750 === 0) { states.push([...new Float32Array(x.memory.buffer, x.now_state(n), STATE.length)].map(v => r(v, 3))); whys.push([...new Float32Array(x.memory.buffer, x.now_why(n), WHY)].map(v => r(v, 3))); }
  if (i % 400 === 0) { const st = new Float32Array(m, x.now_state(n), STATE.length); const o = Object.fromEntries(STATE.map((k, q) => [k, r(st[q], 3)])); voices = Math.max(voices, o.voices); if (i === 4000 || !s) s = o; }
}
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/${id}.wav`, pcm); fs.writeFileSync(`${out}/${id}.json`, JSON.stringify({ id, name: process.argv[7] || id, tz: got._tz, unix, every: 2, world: Object.fromEntries(Object.entries(world).map(([k, v]) => [k, typeof v === 'number' ? r(v, 3) : v])), sources: { ok, failed }, states, whys, notes }));
console.log({ ok, failed, temp: world.temp, feels: world.feels, cloud: world.cloud, wind: world.wind, rain: world.rain, snow: world.snow, birds: world.birds, coast: world.coast_km, bpm: 60 / s.beat, energy: s.energy, moon: [s.moonalt, s.lit], notesPerSec: r(notes.length / secs, 2), voices });
