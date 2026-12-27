// Stands in for web/src/data.js where a page may not contact other services: place names and time zones only.
let towns = null, zones = [];
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const country = c => { try { return new Intl.DisplayNames(undefined, { type: 'region' }).of(c); } catch { return c; } };
const load = () => towns ??= fetch(new URL('places.json', document.baseURI)).then(r => { if (!r.ok) throw new Error('places ' + r.status); return r.json(); }).then(j => {
  zones = j.zones; return j.rows.map(r => { const [name, state, cc, lat, lon, z] = r.split('|'); return { name, state, cc, lat: +lat, lon: +lon, z: +z }; });
}).catch(e => { towns = null; throw e; });
const out = t => ({ name: t.name, area: [t.state, country(t.cc)].filter(Boolean).join(', '), lat: t.lat, lon: t.lon });

const proper = z => { try { return new Intl.DateTimeFormat('en', { timeZone: z }).resolvedOptions().timeZone; } catch { return z; } };
/** Zones go by several names; browsers settle on one of them. */
export const same = (a, b) => a === b || proper(a) === proper(b);
export async function zoneAt(lat, lon) { const { town, km } = await nearest(lat, lon); return km < 600 ? zones[town.z] : null; }

async function nearest(lat, lon) {
  const r = Math.PI / 180, x = Math.cos(lat * r); let best = null, top = 1e9, main = null; // main: the largest within about 20 km
  for (const t of await load()) { const a = t.lat - lat, b = (((t.lon - lon) % 360 + 540) % 360 - 180) * x, d = a * a + b * b; if (d < top) { top = d; best = t; } if (!main && d < .032) main = t; }
  return { town: best, main, km: Math.sqrt(top) * 111 };
}
/** The largest town in a time zone. */
export async function townIn(tz) { const all = await load(), z = zones.includes(tz) ? zones.indexOf(tz) : zones.findIndex(q => same(q, tz)), t = z < 0 ? null : all.find(t => t.z === z); return t && out(t); }
export async function nameOf(lat, lon) { const { town, main, km } = await nearest(lat, lon); return main?.name ?? (km < 30 ? town.name : null); }

export async function search(q) {
  const at = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (at && Math.abs(at[1]) <= 90 && Math.abs(at[2]) <= 180) { const lat = +at[1], lon = +at[2], near = await nameOf(lat, lon); return [{ name: near, area: '', lat, lon, label: `${lat}, ${lon}` }]; }
  const want = plain(q), hits = [[], [], []]; if (!want) return [];
  for (const t of await load()) {
    t.key ??= plain(t.name); let s = t.key === want ? 0 : t.key.startsWith(want) ? 1 : -1;
    if (s < 0 && want.startsWith(t.key + ' ')) { const rest = want.slice(t.key.length + 1); if (t.state.toLowerCase() === rest || plain(country(t.cc)).startsWith(rest) || t.cc.toLowerCase() === rest) s = 0; }
    if (s < 0 && t.key.includes(' ' + want)) s = 2;
    if (s >= 0 && hits[s].length < 6) hits[s].push(t);
  }
  return hits.flat().slice(0, 6).map(out);
}

/** No live readings here; only the clock of the nearest town. The engine uses climate and astronomy for the rest. */
export async function gather(lat, lon, facts, onPart) {
  const got = {}; try { const z = await zoneAt(lat, lon); if (z) got._tz = z; } catch {}
  onPart?.(got); return { got, ok: [], failed: ['Weather', 'Air quality', 'Waves', 'Birds', 'Earthquakes', 'Geomagnetic'] };
}
