// Today's snow, worked out from the last three days at the summit: what has fallen, what has thawed and frozen since, and what the wind has done with it.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), num = v => typeof v === 'number' && isFinite(v) ? v : 0;
/** When the groomers are done for the night, by the clock there */
export const GROOMED = 4;
/** An ordinary packed day, which is also what a day without readings is */
export const PACKED = Object.freeze({ fresh: 0, since: 0, hard: 0, wet: 0, blown: 0, wx: 0, wz: 0 });
/** `h`: hourly readings, `t` seconds and `snowfall` in centimetres. `now`: seconds. `offset`: seconds the clock there is ahead of UTC. */
export function pack(h, now, offset = 0) {
  if (!h?.time?.length || !h.snowfall) return PACKED; let fresh = 0, since = 0, thaw = 0, gust = 0, last = null; const local = now + offset, day = Math.floor(local / 86400) * 86400, groomed = day + GROOMED * 3600 - (local - day < GROOMED * 3600 ? 86400 : 0) - offset;
  h.time.forEach((t, i) => {
    const age = (now - t) / 3600; if (age < 0 || age > 72) return; const temp = h.temperature_2m?.[i], snow = num(h.snowfall[i]) / 100, rain = num(h.rain?.[i]); last = temp ?? last;
    // Warmth and rain take new snow down, and time settles it. What is left of a thaw freezes hard.
    const melt = clamp(num(temp) / 60 + rain / 25, 0, .5); fresh = fresh * (1 - 1 / 60) * (1 - melt) + snow; since = t >= groomed ? since * (1 - 1 / 60) * (1 - melt) + snow : 0; thaw = clamp(thaw + (temp > .5 ? .06 : 0) + rain * .12) * (1 - Math.min(.5, snow * 6)); if (age <= 12) gust = Math.max(gust, num(h.wind_gusts_10m?.[i]));
  });
  const i = h.time.findLastIndex(t => t <= now), w = num(h.wind_speed_10m?.[i]), a = num(h.wind_direction_10m?.[i]) * Math.PI / 180; last = num(last); const cover = 1 - clamp(fresh / .12), hard = clamp(thaw * clamp((-last - .5) / 5) + .35 * clamp((-last - 14) / 12)) * cover;
  return { fresh: clamp(fresh, 0, .6), since: clamp(since, 0, .5), hard, wet: clamp((last - .3) / 5), blown: clamp((gust - 11) / 15), /* The wind is named for where it comes from */ wx: -Math.sin(a) * w, wz: Math.cos(a) * w };
}
/** What a snow report would call it */
export function surface(p) { return p.wet > .3 ? 'Wet snow' : p.fresh > .1 ? 'Powder' : p.hard > .55 ? 'Icy' : p.hard > .25 ? 'Hard packed' : p.blown > .6 ? 'Windblown' : 'Packed powder'; }
export const report = p => [surface(p), p.fresh >= .01 ? `${Math.round(p.fresh * 100)} cm new` : ''].filter(Boolean).join(', ');
