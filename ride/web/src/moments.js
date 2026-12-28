// Things that can only be met, never made: what is going on in the sky and the weather that someone out on the mountain could be there for.
// Nothing here says what has not been met. There is no list of what is left.
const D = Math.PI / 180, wrap = a => ((a % 360) + 540) % 360 - 180;

/** The Sun's place along its year, in degrees from the March equinox, good to about a hundredth of a degree */
export function season(ms) {
  const n = ms / 864e5 - 10957.5, g = (357.528 + .9856003 * n) * D; return (((280.460 + .9856474 * n + 1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) % 360) + 360) % 360;
}
/** Is one of the year's four corners between these two times? */
export function corner(from, to, lat) {
  const a = season(from), b = a + wrap(season(to) - a); for (const [deg, north, south] of [[90, 'Longest day', 'Shortest day'], [180, 'Equinox', 'Equinox'], [270, 'Shortest day', 'Longest day'], [360, 'Equinox', 'Equinox']]) if (a < deg && b >= deg) return Math.abs(lat) < 5 && deg % 180 ? '' : lat < 0 ? south : north; return '';
}
/** How far apart two things in the sky are, in degrees */
export const apart = (a, b) => Math.acos(Math.min(1, Math.max(-1, Math.sin(a.alt * D) * Math.sin(b.alt * D) + Math.cos(a.alt * D) * Math.cos(b.alt * D) * Math.cos((a.az - b.az) * D)))) / D;

/**
 * What there is to meet right now. `see` lists what has to be in view; without it, being outdoors is enough. `hold` is how many seconds.
 * c: alt (Sun, degrees), sunaz (radians, 0 toward the equator, any number of turns), rising (the Sun), climbs (the Moon), moon and planets { name, alt, az, lit }, clear, aurora, began (weather that has just changed), corner
 */
export function sights(c) {
  const o = [], add = (kind, name, hold = 3, see = null) => o.push({ kind, name, hold, see }), sun = c.alt, dark = sun < -5, m = c.moon, up = (c.planets ?? []).filter(p => p.alt > 3);
  if (c.rising) { if (sun > -6 && sun < -2) add('first-light', 'First light', 6); if (sun > -1 && sun < 1.5) add('sunrise', 'Sunrise', 6); } else { if (sun > -1 && sun < 1.5) add('sunset', 'Sunset', 6); if (sun > -6 && sun < -3.5) add('last-light', 'Last light', 6); }
  // Only near the poles: in the tropics the Sun passes on the far side too, but high overhead at noon and far below at midnight
  const off = Math.abs(Math.atan2(Math.sin(c.sunaz), Math.cos(c.sunaz))); if (sun > -.8 && sun < 25 && off > 2.97) add('midnight-sun', 'Midnight Sun', 6); if (sun < -.9 && sun > -25 && off < .12) add('polar-noon', 'Noon without the Sun', 6);
  if (c.clear && m?.alt > 1) {
    if (m.lit > .985 && m.alt > 3 && sun < -1) add('full-moon', 'Full Moon', 2, [m]); if (m.lit < .07 && m.lit > .004 && sun < -3) add('thin-moon', 'Thin Moon', 2, [m]);
    if (m.alt < 7 && m.lit > .25 && sun < 0) c.climbs ? add('moonrise', 'Moonrise', 2, [m]) : add('moonset', 'Moonset', 2, [m]);
    if (dark) for (const p of up) if (apart(m, p) < 4) add(`moon-${p.name.toLowerCase()}`, `Moon and ${p.name}`, 2, [m, p]);
  }
  if (c.clear && dark) {
    up.forEach((p, i) => { for (const q of up.slice(i + 1)) if (apart(p, q) < 3) add(`${p.name}-${q.name}`.toLowerCase(), `${p.name} and ${q.name}`, 2, [p, q]); if (p.name === 'Mercury') add('mercury', 'Mercury', 2, [p]); });
    if (up.length === 5) add('five-planets', 'Five planets', 6);
  }
  if (c.aurora > .15 && sun < -6) add('aurora', 'Aurora', 8); if (c.corner) add('corner', c.corner, 20);
  for (const [k, name] of [['snow', 'Snow starting'], ['snowed', 'Snow stopping'], ['rained', 'Rain stopping'], ['fog', 'Fog coming in']]) if (c.began?.[k]) add(k, name, 3);
  return o;
}

/** Keeps an eye out. Weather has to have been one way for a while before a change in it counts. */
export class Watch {
  constructor() { this.held = new Map(); this.sky = null; }
  /** Somewhere else: nothing seen there carries over */
  reset() { this.held.clear(); this.sky = null; }
  weather(now, s) {
    const is = { snow: s.snow > .1, rain: s.rain > .1, fog: s.haze > .7 }; this.sky ??= { is, since: { snow: now, rain: now, fog: now }, began: {} }; const { is: was, since, began } = this.sky;
    for (const k in is) if (is[k] !== was[k]) { if (now - since[k] > 60) began[is[k] ? k : { snow: 'snowed', rain: 'rained', fog: '' }[k]] = now; since[k] = now; was[k] = is[k]; } return Object.fromEntries(Object.entries(began).filter(([k, t]) => k && k !== 'rain' && now - t < 180));
  }
  /** Seconds, what is so, and a test for what is in view. Gives back whatever has been met this time. */
  look(dt, c, seen) {
    const met = [], on = new Set(); for (const o of sights(c)) { if (o.see && !o.see.every(b => seen(b.az, b.alt))) continue; on.add(o.kind); const t = (this.held.get(o.kind) || 0) + dt; this.held.set(o.kind, t); if (t >= o.hold) met.push(o); } for (const k of this.held.keys()) if (!on.has(k)) this.held.delete(k); return met;
  }
}
