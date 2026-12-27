import { search } from './data.js';
/** Where to listen when the device will not say: guessed from its clock. */
export async function fromClock() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '', city = tz.split('/').pop().replaceAll('_', ' ');
  if (tz.includes('/') && !tz.startsWith('Etc')) { try { const r = (await search(city))[0]; if (r) return { lat: r.lat, lon: r.lon, name: r.name, guess: true }; } catch {} }
  return { lat: 40, lon: -new Date().getTimezoneOffset() / 4, name: null, guess: true };
}
export const fromDevice = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude, device: true }), no, { maximumAge: 36e5, timeout: 12000 }) : no());
export const ELSEWHERE = [
  ['Tromsø', 69.65, 18.96], ['Varanasi', 25.32, 83.01], ['Swakopmund', -22.68, 14.53], ['Kyoto', 35.01, 135.77], ['Ushuaia', -54.8, -68.3], ['Timbuktu', 16.77, -3.0], ['Reykjavík', 64.15, -21.94], ['Manaus', -3.12, -60.02],
  ['La Paz', -16.5, -68.15], ['Ulaanbaatar', 47.92, 106.92], ['Honolulu', 21.31, -157.86], ['Lagos', 6.45, 3.39], ['Edinburgh', 55.95, -3.19], ['Alice Springs', -23.7, 133.88], ['Longyearbyen', 78.22, 15.65], ['Mexico City', 19.43, -99.13],
  ['Kathmandu', 27.72, 85.32], ['Zanzibar', -6.16, 39.19], ['New Orleans', 29.95, -90.07], ['Papeete', -17.54, -149.57], ['Cairo', 30.04, 31.24], ['Nuuk', 64.18, -51.72], ['Hanoi', 21.03, 105.85], ['McMurdo Station', -77.85, 166.67],
  ['Point Nemo', -48.88, -123.39], ['Lisbon', 38.72, -9.14], ['Samarkand', 39.65, 66.96], ['Valparaíso', -33.05, -71.62], ['Addis Ababa', 9.03, 38.74], ['Seoul', 37.57, 126.98],
].map(([name, lat, lon]) => ({ name, lat, lon }));
