// Live readings. Every source is optional, independent and allowed to fail.
// Coordinates are rounded to a tenth of a degree (about 10 km) before leaving the device.
const cut = v => Math.round(v * 10) / 10;
const num = v => (typeof v === 'number' && isFinite(v)) ? v : NaN;

async function get(url, ms = 9000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(r.status + ' ' + new URL(url).host);
  return r.json();
}
async function kept(key, hours, make) { // remembered across visits
  const k = 'now:' + key;
  try { const v = JSON.parse(localStorage.getItem(k)); if (v && Date.now() - v.t < hours * 36e5) return v.d; } catch {}
  const d = await make();
  try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch { try { for (const o of Object.keys(localStorage)) if (o.startsWith('now:')) localStorage.removeItem(o); } catch {} } /* out of room: only what is kept here goes, since SNOW and Sugarloaf keep saves beside it */
  return d;
}

const sources = {
  async weather(lat, lon) {
    const j = await get(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code&hourly=pressure_msl,cape,visibility&daily=precipitation_sum&past_days=60&forecast_days=1&wind_speed_unit=ms&timeformat=unixtime&timezone=auto`);
    const c = j.current, h = j.hourly, i = h.time.findLastIndex(t => t <= c.time), per = 3600 / (c.interval || 900), code = c.weather_code;
    const days = j.daily.precipitation_sum.slice(0, -1); let dry = 0; for (let k = days.length - 1; k >= 0 && !(days[k] > 1); k--) dry++;
    return {
      temp: num(c.temperature_2m), feels: num(c.apparent_temperature), humidity: num(c.relative_humidity_2m),
      rain: Math.max(num(c.precipitation) * per - num(c.snowfall) * per, 0), snow: num(c.snowfall) * per, cloud: num(c.cloud_cover), pressure: num(c.pressure_msl),
      pressure_trend: num(h.pressure_msl[i]) - num(h.pressure_msl[i - 3]), wind: num(c.wind_speed_10m), wind_dir: num(c.wind_direction_10m), gust: num(c.wind_gusts_10m),
      visibility: num(h.visibility[i]), cape: num(h.cape[i]), thunder: code >= 95 ? 1 : 0, dry_days: dry, _offset: j.utc_offset_seconds, _tz: j.timezone,
    };
  },
  async air(lat, lon) {
    const c = (await get(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5,dust,aerosol_optical_depth`)).current;
    return { pm25: num(c.pm2_5), dust: num(c.dust), aod: num(c.aerosol_optical_depth) };
  },
  async sea(lat, lon, facts) {
    if (facts.coast_km > 45) return {};
    const c = (await get(`https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}&current=wave_height,wave_period,wave_direction,sea_surface_temperature`)).current;
    return { wave_height: num(c.wave_height), wave_period: num(c.wave_period), wave_dir: num(c.wave_direction), sea_temp: num(c.sea_surface_temperature) };
  },
  async history(lat, lon) { // the same fortnight in the last ten years
    const d = new Date(), y = d.getUTCFullYear(), md = d.toISOString().slice(5, 10), key = `hist:${lat},${lon}:${md}`;
    return kept(key, 24, async () => {
      const j = await get(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${y - 10}-01-01&end_date=${y - 1}-12-31&daily=temperature_2m_mean,precipitation_sum&timezone=UTC`, 20000);
      const doy = t => { const q = new Date(t + 'T00:00Z'); return (q - Date.UTC(q.getUTCFullYear(), 0, 1)) / 864e5; }, me = doy(d.toISOString().slice(0, 10)), T = [], P = [];
      j.daily.time.forEach((t, i) => { let x = Math.abs(doy(t) - me); x = Math.min(x, 365 - x); if (x <= 7) { const a = j.daily.temperature_2m_mean[i], b = j.daily.precipitation_sum[i]; if (a != null) T.push(a); if (b != null) P.push(b); } });
      const mean = a => a.reduce((x, y) => x + y, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
      if (T.length < 40) throw new Error('thin history');
      return { _tm: mean(T), _ts: Math.max(1, sd(T)), _pm: mean(P), _ps: Math.max(1, sd(P)) };
    });
  },
  async magnetic() {
    const j = await kept('kp', 1, () => get('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json')), l = j.at(-1);
    return { kp: num(+(l.Kp ?? l[1])) };
  },
  async quakes(lat, lon) {
    const j = await get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson'); let best = {}, top = -9;
    for (const f of j.features) { const [o, a] = f.geometry.coordinates, r = Math.PI / 180, d = 6371 * Math.acos(Math.min(1, Math.sin(a * r) * Math.sin(lat * r) + Math.cos(a * r) * Math.cos(lat * r) * Math.cos((o - lon) * r))), s = f.properties.mag - 1.6 * Math.log10(d / 100 + 1); if (s > top) { top = s; best = { quake_mag: f.properties.mag, quake_km: d, quake_hours: (Date.now() - f.properties.time) / 36e5 }; } }
    return best;
  },
  async birds(lat, lon) { // how many kinds of bird people have recorded here this month
    const m = new Date().getUTCMonth() + 1, a = Math.max(-90, lat - .5), b = Math.min(90, lat + .5), c = Math.max(-180, lon - .5), d = Math.min(180, lon + .5);
    return kept(`birds:${lat},${lon}:${m}`, 24 * 14, async () => {
      const j = await get(`https://api.gbif.org/v1/occurrence/search?decimalLatitude=${a},${b}&decimalLongitude=${c},${d}&classKey=212&month=${m}&limit=0&facet=speciesKey&facetLimit=400`, 15000);
      const n = j.facets[0]?.counts.length ?? 0; return j.count < 200 ? {} : { birds: Math.min(1, n / 260) };
    });
  },
};

export async function nameOf(lat, lon) {
  const j = await kept(`name:${cut(lat)},${cut(lon)}`, 24 * 90, () => get(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${cut(lat)}&longitude=${cut(lon)}&localityLanguage=en`));
  const sea = j.localityInfo?.informative?.find(x => /ocean|sea|gulf|bay/i.test(x.name))?.name;
  return j.city || j.locality || j.principalSubdivision || j.countryName || sea || null;
}
export async function search(q) {
  const j = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6`);
  return (j.results || []).map(r => ({ name: r.name, area: [r.admin1, r.country].filter((x, i, a) => x && x !== r.name && a.indexOf(x) === i).join(', '), lat: r.latitude, lon: r.longitude }));
}

/** Gather readings, reporting after each source so the music can start at once. */
export function gather(lat, lon, facts, onPart) {
  const a = cut(lat), o = cut(lon), got = {}, ok = [], failed = [];
  return Promise.all(Object.entries(sources).map(async ([k, f]) => {
    try {
      Object.assign(got, await f(a, o, facts)); ok.push(k);
      if (isFinite(got._tm) && isFinite(got.temp)) {
        // Compare like with like: the ten-year figures are daily means.
        const sun = Math.cos(((Date.now() / 36e5 + o / 15) % 24 - 15) / 24 * 2 * Math.PI) * (facts.coast_km > 60 ? 5 : 3);
        got.temp_z = (got.temp - sun - got._tm) / got._ts;
        got.rain_z = got.rain > 0 ? (got.rain * 4 - got._pm) / (got._ps * 2) : 0;
      }
    } catch (e) { failed.push(k); }
    onPart?.(got);
  })).then(() => ({ got, ok, failed }));
}
