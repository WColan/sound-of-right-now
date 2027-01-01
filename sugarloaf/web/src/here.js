// Gathers what is known about Sugarloaf, using Sound of Now's sources, and says how it feels.
import { loadAtlas, placeFacts } from '../../../now/web/src/atlas.js';
import { gather } from '../../../now/web/src/data.js';
import { peeker } from '../../../now/web/src/audio.js';
import { pack } from './snow.js';
const ATLAS = new URL('world.bin.gz', document.baseURI);
/** Where this is: the summit. Weather, sky, time and tune are always those there now, never those where the player is. */
export const HOME = Object.freeze({ lat: 45.0318, lon: -70.3131, name: 'Sugarloaf', tz: 'America/New_York' });
// Sound of Now rounds a place to about 10 km, as it is the player's own. This is a public summit, so its weather is asked for exactly.
const num = v => typeof v === 'number' && isFinite(v) ? v : NaN;
export const FORECAST = `https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code&hourly=visibility,cape,snowfall,rain,temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_days=2&past_days=3&wind_speed_unit=ms&timeformat=unixtime&timezone=${encodeURIComponent(HOME.tz)}`;
export function read(j) {
  const c = j.current, h = j.hourly, i = h.time.findLastIndex(t => t <= c.time), per = 3600 / (c.interval || 900), snow = num(c.snowfall) * per;
  return { temp: num(c.temperature_2m), feels: num(c.apparent_temperature), humidity: num(c.relative_humidity_2m), rain: Math.max(num(c.precipitation) * per - snow, 0), snow, cloud: num(c.cloud_cover), pressure: num(c.pressure_msl), wind: num(c.wind_speed_10m), wind_dir: num(c.wind_direction_10m), gust: num(c.wind_gusts_10m), visibility: num(h.visibility[i]), cape: num(h.cape[i]), thunder: c.weather_code >= 95 ? 1 : 0, pack: pack(h, c.time, j.utc_offset_seconds || 0) };
}
const summit = async () => { const r = await fetch(FORECAST, { signal: AbortSignal.timeout(9000), referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return read(await r.json()); };
export class Here {
  constructor(on) { this.on = on; this.world = {}; this.n = 0; setInterval(() => this.place && !document.hidden && this.live(), 6e5); setInterval(() => this.look(), 2e4); }
  look() { if (this.peek && this.place) this.on.state?.(this.peek(this.world)); }
  async go(p) {
    const me = ++this.n; this.place = p; this.world = { lat: p.lat, lon: p.lon }; this.peek ??= await peeker();
    try { await loadAtlas(ATLAS); if (me === this.n) Object.assign(this.world, placeFacts(p.lat, p.lon, new Date())); } catch (e) { console.warn('No atlas:', e.message); }
    if (me !== this.n) return false; this.look(); this.on.name?.();
    this.live(); return true;
  }
  async live() {
    const me = this.n, top = summit().catch(e => { console.warn('No summit weather:', e.message); return null; }); const { failed } = await gather(this.world.lat, this.world.lon, { ...this.world }, async got => { got = { ...got, ...('temp' in got ? await top : null) }; if (me !== this.n) return; for (const k in got) if (k[0] !== '_') this.world[k] = got[k]; this.look(); this.on.world?.(this.world); });
    if (me === this.n) this.failed = failed;
  }
}
