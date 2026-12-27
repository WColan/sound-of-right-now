// Gathers what is known about a place, using Sound of Now's sources, and says how it feels.
import { loadAtlas, placeFacts } from '../../../now/web/src/atlas.js';
import { gather, nameOf, search } from '../../../now/web/src/data.js';
import { fromClock, fromDevice, remember } from '../../../now/web/src/place.js';
import { peeker } from '../../../now/web/src/audio.js';
export { search, remember };
const ATLAS = new URL(import.meta.env.MODE === 'artifact' ? 'world.json' : 'world.bin.gz', document.baseURI);
export const first = async () => { try { if ((await navigator.permissions.query({ name: 'geolocation' })).state === 'granted') return await fromDevice(); } catch {} return fromClock(); };
export const device = async () => { try { return await fromDevice(); } catch { return fromClock(); } };
export class Here {
  constructor(on) { this.on = on; this.world = {}; this.n = 0; setInterval(() => this.place && !document.hidden && this.live(), 6e5); setInterval(() => this.look(), 2e4); }
  look() { if (this.peek && this.place) this.on.state?.(this.peek(this.world)); }
  async go(p) {
    const me = ++this.n; this.place = p; const r = v => Math.round(v * 10) / 10; this.world = { lat: r(p.lat), lon: r(p.lon) }; this.peek ??= await peeker();
    try { await loadAtlas(ATLAS); if (me === this.n) Object.assign(this.world, placeFacts(p.lat, p.lon, new Date())); } catch (e) { console.warn('No atlas:', e.message); }
    if (me !== this.n) return false; this.look(); this.on.name?.(); if (!p.name) nameOf(p.lat, p.lon).then(n => { if (me === this.n) { p.name = n; this.on.name?.(); } }).catch(() => {});
    this.live(); return true;
  }
  async live() {
    const me = this.n; const { failed } = await gather(this.world.lat, this.world.lon, { ...this.world }, got => { if (me !== this.n) return; if (got._tz) this.place.tz = got._tz; for (const k in got) if (k[0] !== '_') this.world[k] = got[k]; this.look(); this.on.world?.(this.world); });
    if (me === this.n) this.failed = failed;
  }
}
