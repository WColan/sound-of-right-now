// "What am I hearing?" Everything here is read back from the engine: the numbers shown
// are the very terms the composer added up, not a description written alongside.
import { DRIVES, INSTS } from './fields.js';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const MODES = [['Lydian', 'major with a raised fourth: open and floating', 5], ['Ionian', 'the plain major scale: settled and bright', 0], ['Mixolydian', 'major with a lowered seventh: warm and easy', 7], ['Dorian', 'minor with a raised sixth: dark but hopeful', 2], ['Aeolian', 'the natural minor scale: shadowed and inward', 9], ['Phrygian', 'minor with a lowered second: the darkest of the six', 4]];
const DRIVE = {
  chance: ['Chance', ''], daylight: ['Daylight', 'for the daylight'], comfort: ['Pleasant weather', 'for the pleasant weather'], lowsun: ['Low sun', 'for the low sun'], season: ['Season', 'for the season'], warmth: ['Warmth', 'for the warmth'], cold: ['Cold', 'for the cold'], heat: ['Extreme heat', 'for the heat'],
  storm: ['Storm', 'for the storm'], falling: ['Falling pressure', ''], night: ['Night', 'for the night'], haze: ['Haze', 'for the haze'], rain: ['Rain', 'for the rain'], snow: ['Snow', 'for the snow'], wind: ['Wind', 'for the wind'], people: ['People nearby', 'for the people nearby'], green: ['', 'for the green land'], dry: ['', 'for the dry land'],
  open: ['', 'for the open land'], humid: ['', 'for the damp air'], aurora: ['', 'for the aurora'], high: ['', 'for the altitude'], sea: ['', 'for the sea'], rarity: ['', ''],
};
const INST = { Felt: 'felt piano', Harp: 'harp', Steel: 'steel-string guitar', Marimba: 'marimba', Kalimba: 'thumb piano', Vibes: 'vibraphone', Glass: 'glass bells', Bowl: 'singing bowl', Tine: 'electric piano', Strings: 'strings', Choir: 'wordless choir', Breath: 'breathy flute', BowedGlass: 'bowed glass', Reed: 'reed organ', Warm: 'soft synth', Sub: 'deep bass', Upright: 'upright bass', Skin: 'hand drums' };
const ROLE = ['Drone', 'Chords', 'Pattern', 'Second pattern', 'Melody', 'Reply', 'Bass', 'Drums', null, 'Raindrops'], ORDER = [4, 5, 1, 2, 3, 6, 7, 9, 0];
const BODY = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'The Moon'];
const FORM = { threads: 'threads', rings: 'rings', terrain: 'contours', veils: 'veils', grain: 'grains', silk: 'silk', water: 'water', light: 'light' };
const WIND = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'], compass = d => WIND[Math.round(((d % 360) + 360) % 360 / 45) % 8];
const F = /-(US|LR|MM)$/.test(navigator.language), temp = c => F ? `${Math.round(c * 1.8 + 32)}°F` : `${Math.round(c)}°C`, speed = v => F ? `${Math.round(v * 2.237)} mph` : `${Math.round(v * 3.6)} km/h`;
const known = v => typeof v === 'number' && isFinite(v);

export function chordName(root, mask, names) {
  const has = i => mask >> i & 1, minor = has(3) && !has(4), sev = has(10) ? '7' : has(11) ? 'maj7' : '', nine = has(2);
  let q = has(6) && !has(7) && minor ? (sev ? 'm7♭5' : '°') : (minor ? 'm' : '') + (sev && has(5) && minor ? '11' : sev && nine ? sev.replace('7', '9') : sev || (has(9) ? '6' : nine ? '(add9)' : ''));
  return names[root] + q;
}
export function read(w) { // unpack what `now_why` reports
  const n = DRIVES.length, h = n * 2, r = h + 8, b = r + 30, terms = o => DRIVES.map((d, i) => [d, w[o + i]]).filter(x => x[1]);
  return { tempo: terms(0), mode: terms(n), home: w[h], root: w[h + 2], mask: w[h + 3], next: w[h + 4], nextMask: w[h + 5], secs: w[h + 6], foreign: !!w[h + 7],
    parts: ROLE.map((name, i) => ({ name, inst: INSTS[w[r + i * 3]], drive: DRIVES[w[r + i * 3 + 1]], on: !!w[r + i * 3 + 2] })), sky: BODY.map((name, i) => ({ name, alt: w[b + i * 3], az: w[b + i * 3 + 2] })) };
}
const bars = (t, unit, floor) => { const x = t.filter(([d, v]) => d !== 'base' && Math.abs(v) >= floor).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), m = Math.max(...x.map(v => Math.abs(v[1])), 1e-6);
  return `<ul class="bars">${x.map(([d, v]) => `<li><span>${DRIVE[d][0]}</span><i class="${v < 0 ? 'neg' : 'pos'}" style="--w:${(Math.abs(v) / m * 50).toFixed(1)}%"></i><b>${unit(v)}</b></li>`).join('')}</ul>`; };

/** Sections of HTML, keyed so that only what changed is redrawn. */
export function explain({ w, st, world, place, sources, form, clock }) {
  const x = read(w), [mode, feel, up] = MODES[st.mode], rel = ((st.key - up) % 12 + 12) % 12, N = [7, 2, 9, 4, 11, 6].includes(rel) ? SHARP : FLAT, bpm = Math.round(60 / st.beat), out = {};
  const ends = new Date(clock + (1 - st.pos) * 432e3).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: place.tz || undefined });
  const steps = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5].indexOf(((st.key - x.home) % 12 + 12) % 12), away = Math.min(steps, 12 - steps);
  out.head = `<h2>${N[st.key]} ${mode}</h2><p>${bpm} beats a minute, ${st.bpb} to the bar. ${mode} is ${feel}.</p>`;
  out.chord = `<p class="chord"><strong>${chordName(x.root, x.mask, N)}</strong><span>${x.next === x.root && x.nextMask === x.mask ? 'holding' : `then ${chordName(x.next, x.nextMask, N)}`}</span></p>${x.foreign ? '<p>This chord comes from outside the key, which happens when a moment is unusual for its place.</p>' : ''}`;
  const lit = x.mode.find(t => t[0] === 'daylight')?.[1] || 0, scale = [...MODES].reverse();
  out.mode = `<h3>Why it sounds ${st.mode < 3 ? 'bright' : 'dark'}</h3><ol class="scale" aria-label="The six modes from dark to bright">${scale.map(m => `<li${m[0] === mode ? ' aria-current="true"' : ''}>${m[0]}</li>`).join('')}</ol>${bars(x.mode, v => v > 0 ? 'brighter' : 'darker', .012)}${lit < .02 ? '<p>Daylight lifts the mood most, and there is none just now.</p>' : ''}`;
  const push = x.tempo.filter(t => t[0] !== 'chance').reduce((a, t) => a + t[1], 0);
  out.tempo = `<h3>Why this speed</h3>${bars(x.tempo, v => `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 2 ? 1 : 0)}`, .3)}<p>Beats a minute, from a resting pace of 58, then nudged so whole phrases fit the chapter.${push < 0 ? ' So much is slowing it that it sits near its slowest.' : ''}</p>`;
  out.parts = `<h3>Who is playing</h3><ul class="parts">${ORDER.map(i => x.parts[i]).filter(p => p.inst).map(p => `<li class="${p.on ? 'on' : ''}"><span>${p.name}</span><b>${INST[p.inst] || p.inst}</b><em>${p.on ? DRIVE[p.drive]?.[1] || '' : 'resting'}</em></li>`).join('')}</ul><p>Every sound is synthesised as you listen.</p>`;
  const sky = x.sky.filter(b => b.alt >= 2), high = a => a > 60 ? 'nearly overhead' : a > 35 ? 'high' : a > 15 ? 'partway up' : 'low';
  out.sky = `<h3>Bells from the sky</h3><p>${sky.length ? sky.map(b => `${b.name}, ${high(b.alt)}${b.alt > 75 ? '' : ` in the ${compass(b.az)}`}`).join('; ') + '. Each rings from its true direction, at a pace set by its orbit.' : 'No bright planet or Moon is above the horizon, so the bells are silent.'}</p>`;
  const air = [st.wind > .12 && known(world.wind) && `wind from the ${compass(world.wind_dir ?? 270)}, ${speed(world.wind)}`, st.rain > 0 && 'rain', st.snow > 0 && 'snow, which softens the echo', st.sea > .1 && 'surf', st.storm > .4 && 'distant thunder', st.birds > .06 && 'birds', st.insects > .06 && 'crickets, chirping at the rate this temperature sets'].filter(Boolean);
  out.air = `<h3>In the air</h3><p>${air.length ? air.join('; ').replace(/^./, c => c.toUpperCase()) + '.' : 'Almost nothing. It is still.'}</p>`;
  const z = world.temp_z, odd = [known(z) && Math.abs(z) > .9 && `${Math.abs(z) > 2 ? 'much ' : ''}${z > 0 ? 'warmer' : 'colder'} than usual for the date`, st.rain > 0 && world.dry_days > 8 && `the first rain in ${world.dry_days} days`, st.aurora > .2 && 'aurora is possible overhead', st.quake > .15 && 'the ground has shaken recently'].filter(Boolean);
  out.rare = `<h3>How unusual this is</h3><p>${odd.length ? odd.join('; ').replace(/^./, c => c.toUpperCase()) + '.' : st.rarity > .3 ? 'The sky is doing something it seldom does.' : 'An ordinary moment for this place.'} ${st.rarity > .3 ? 'Rarer moments bring odder metres and stranger chords.' : ''}</p>`;
  out.tune = `<h3>The tune</h3><p>The melody belongs to this place. Its opening is shared across the region and its ending only with the neighbourhood, and its rhythm leans on the languages spoken here. ${away ? `The key has wandered ${away} ${away === 1 ? 'step' : 'steps'} from the home note, ${N[x.home]}.` : 'The key is on its home note.'}</p>`;
  out.form = `<h3>The picture</h3><p>${form ? form.t > .02 && form.t < .98 && form.from !== form.to ? `${FORM[form.from]} becoming ${FORM[form.to]}`.replace(/^./, c => c.toUpperCase()) : FORM[form.t >= .98 ? form.to : form.from].replace(/^./, c => c.toUpperCase()) : 'Light'}. Like the music, it is chosen by the place and the clock, and moves with every note.</p>`;
  const facts = [known(world.temp) && ['Temperature', temp(world.temp) + (known(world.feels) && Math.abs(world.feels - world.temp) > 1.5 ? `, feels like ${temp(world.feels)}` : '')], known(world.temp_month) && ['Usual this month', temp(world.temp_month)], known(world.cloud) && ['Cloud', `${Math.round(world.cloud)}%`], known(world.humidity) && ['Humidity', `${Math.round(world.humidity)}%`],
    known(world.pressure_trend) && ['Air pressure', Math.abs(world.pressure_trend) < .8 ? 'steady' : world.pressure_trend < 0 ? 'falling' : 'rising'], known(world.pm25) && ['Fine dust', `${Math.round(world.pm25)} µg/m³`], ['Moon', `${Math.round(st.lit * 100)}% lit`], known(world.wave_height) && ['Waves', F ? `${(world.wave_height * 3.281).toFixed(1)} ft` : `${world.wave_height.toFixed(1)} m`],
    known(world.pop_density) && ['People', `${Math.round(world.pop_density).toLocaleString()} per km²`]].filter(Boolean);
  out.facts = `<h3>What it is reading</h3><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${known(world.temp) ? '' : '<p>Live weather is out of reach, so this is played from the usual climate here and the real sky.</p>'}${sources?.failed?.length ? `<p>Not answering just now: ${sources.failed.map(esc).join(', ')}.</p>` : ''}`;
  out.end = `<p>Key, speed and players are chosen afresh at ${esc(ends)}.</p>`;
  return out;
}

export class Why {
  constructor(el, ask) { this.el = el; this.ask = ask; this.was = {}; el.querySelector('#w-close').onclick = () => this.close(); addEventListener('keydown', e => e.key === 'Escape' && this.open && this.close()); }
  get open() { return !this.el.hidden; }
  toggle() { this.open ? this.close() : this.show(); }
  show() { this.back = document.activeElement; this.el.hidden = false; this.ask(); this.t = setInterval(this.ask, 400); this.el.querySelector('#w-close').focus({ preventScroll: true }); this.onchange?.(); }
  close() { this.el.hidden = true; clearInterval(this.t); this.back?.focus?.({ preventScroll: true }); this.onchange?.(); }
  draw(data) {
    const s = explain(data), body = this.el.querySelector('#w-body');
    for (const k in s) { let n = body.querySelector(`[data-k=${k}]`); if (!n) { n = document.createElement('section'); n.dataset.k = k; body.append(n); } if (this.was[k] !== s[k]) { n.innerHTML = s[k]; this.was[k] = s[k]; } }
  }
}
