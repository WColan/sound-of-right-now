import { search } from './data.js';
export { ELSEWHERE } from './elsewhere.js';
/** Where to listen when the device will not say: guessed from its clock. */
export async function fromClock() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '', city = tz.split('/').pop().replaceAll('_', ' ');
  if (tz.includes('/') && !tz.startsWith('Etc')) { try { const r = (await search(city))[0]; if (r) return { lat: r.lat, lon: r.lon, name: r.name, guess: true }; } catch {} }
  return { lat: 40, lon: -new Date().getTimezoneOffset() / 4, name: null, guess: true };
}
export const fromDevice = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude, device: true }), no, { maximumAge: 36e5, timeout: 12000 }) : no());
export const remember = () => {}; // the device is asked each time, so nothing is kept
