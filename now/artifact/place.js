// Stands in for web/src/place.js where the page may not ask for the device's location.
import { same, townIn, zoneAt } from './data.js';
export { ELSEWHERE } from './elsewhere.js';
export const fromDevice = () => Promise.reject(new Error('no location here'));
const clock = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
/** The last place chosen in the device's own time zone, or else the largest town in it. */
export async function fromClock() {
  try { const p = JSON.parse(localStorage.getItem('now-home')); if (p && isFinite(p.lat) && isFinite(p.lon) && same(p.zone, clock())) return { lat: p.lat, lon: p.lon, name: p.name }; } catch {}
  try { const t = await townIn(clock()); if (t) return { lat: t.lat, lon: t.lon, name: t.name, guess: true }; } catch {}
  return { lat: 40, lon: -new Date().getTimezoneOffset() / 4, name: null, guess: true };
}
/** Keeps a chosen place as home if its clock agrees with the device's; anywhere else is a visit. */
export const remember = async p => { try { const zone = await zoneAt(p.lat, p.lon); if (zone && same(zone, clock())) localStorage.setItem('now-home', JSON.stringify({ lat: p.lat, lon: p.lon, name: p.name, zone })); } catch {} };
