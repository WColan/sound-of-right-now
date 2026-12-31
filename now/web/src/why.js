// Details: what is playing and the inputs behind it. Labels, values and units only.
// Effects are read back from the engine: the very terms the composer added up.
import { DRIVES, INSTS } from './fields.js';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const MODES = [['Lydian', 5], ['Ionian', 0], ['Mixolydian', 7], ['Dorian', 2], ['Aeolian', 9], ['Phrygian', 4]]; // bright to dark, with steps down to the relative major
const DRIVE = { chance: 'Random', place: 'Location', daylight: 'Daylight', comfort: 'Comfort', lowsun: 'Low sun', season: 'Season', warmth: 'Temperature', cold: 'Cold', heat: 'Heat', storm: 'Storm', falling: 'Pressure change', night: 'Night', haze: 'Haze', rain: 'Rain', snow: 'Snow', wind: 'Wind', people: 'Population', green: 'Vegetation', dry: 'Aridity', open: 'Open land', humid: 'Humidity', aurora: 'Aurora', high: 'Elevation', sea: 'Coast', rarity: 'Rarity' };
const INST = { Felt: 'Felt piano', Harp: 'Harp', Steel: 'Steel-string guitar', Marimba: 'Marimba', Kalimba: 'Kalimba', Vibes: 'Vibraphone', Glass: 'Glass bells', Bowl: 'Singing bowl', Tine: 'Electric piano', Strings: 'Strings', Choir: 'Choir', Breath: 'Flute', BowedGlass: 'Bowed glass', Reed: 'Reed organ', Warm: 'Synth pad', Sub: 'Sub bass', Upright: 'Upright bass', Skin: 'Hand drums' };
const ROLE = ['Drone', 'Chords', 'Arpeggio 1', 'Arpeggio 2', 'Melody', 'Countermelody', 'Bass', 'Percussion', null, 'Rain notes'], ORDER = [4, 5, 1, 2, 3, 6, 7, 9, 0];
const BODY = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Moon'];
const DIR = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], compass = d => DIR[Math.round(((d % 360) + 360) % 360 / 45) % 8];
const US = /-(US|LR|MM)$/.test(navigator.language), known = v => typeof v === 'number' && isFinite(v);
const sign = (v, d) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(d)}`, deg = v => `${v < 0 ? '−' : ''}${Math.abs(Math.round(v))}°`, cap = s => s[0].toUpperCase() + s.slice(1);
const temp = c => US ? `${Math.round(c * 1.8 + 32)}°F` : `${Math.round(c)}°C`, speed = v => US ? `${Math.round(v * 2.237)} mph` : `${Math.round(v * 3.6)} km/h`, height = m => US ? `${(m * 3.281).toFixed(1)} ft` : `${m.toFixed(1)} m`;
const mins = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function chordName(root, mask, names) {
  const has = i => mask >> i & 1, minor = has(3) && !has(4), sev = has(10) ? '7' : has(11) ? 'maj7' : '', nine = has(2);
  const q = has(6) && !has(7) && minor ? (sev ? 'm7♭5' : '°') : (minor ? 'm' : '') + (sev && has(5) && minor ? '11' : sev && nine ? sev.replace('7', '9') : sev || (has(9) ? '6' : nine ? '(add9)' : ''));
  return names[root] + q;
}
export function read(w) { // unpack what `now_why` reports
  const n = DRIVES.length, h = n * 2, r = h + 8, b = r + 30, terms = o => DRIVES.map((d, i) => [d, w[o + i]]).filter(x => x[1]);
  return { tempo: terms(0), mode: terms(n), home: w[h], sub: w[h + 1], root: w[h + 2], mask: w[h + 3], next: w[h + 4], nextMask: w[h + 5], secs: w[h + 6], foreign: !!w[h + 7],
    parts: ROLE.map((name, i) => ({ name, inst: INSTS[w[r + i * 3]], drive: DRIVES[w[r + i * 3 + 1]], on: !!w[r + i * 3 + 2] })), sky: BODY.map((name, i) => ({ name, alt: w[b + i * 3], az: w[b + i * 3 + 2] })) };
}
const rows = r => `<dl>${r.filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

/** Sections of HTML, keyed so that only what changed is redrawn. */
export function explain({ w, st, world, sources, form }) {
  const x = read(w), [mode, up] = MODES[st.mode], rel = ((st.key - up) % 12 + 12) % 12, N = [7, 2, 9, 4, 11, 6].includes(rel) ? SHARP : FLAT, out = {}, g = world, est = !known(g.temp);
  const feels = known(g.feels) ? temp(g.feels) : known(g.temp_month) ? `${temp(g.temp_month)} avg` : '', sun = `Sun ${deg(st.alt)}`;
  const reading = { chance: '', daylight: sun, night: sun, lowsun: sun, comfort: feels, warmth: feels, cold: feels, heat: feels, season: sign(st.season, 2), storm: known(g.gust) ? `Gusts ${speed(g.gust)}` : '', falling: known(g.pressure_trend) ? `${sign(g.pressure_trend, 1)} hPa/3h` : '',
    haze: known(g.pm25) ? `PM2.5 ${Math.round(g.pm25)}` : '', rain: known(g.rain) ? `${g.rain.toFixed(1)} mm/h` : '', snow: known(g.snow) ? `${g.snow.toFixed(1)} cm/h` : '', wind: known(g.wind) ? speed(g.wind) : '', people: known(g.pop_density) ? `${Math.round(g.pop_density).toLocaleString()}/km²` : '' };
  const effects = (t, digits, floor) => { const r = t.filter(([d, v]) => d !== 'base' && Math.abs(v) >= floor).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), m = Math.max(...r.map(v => Math.abs(v[1])), 1e-6);
    return `<ul class="bars">${r.map(([d, v]) => `<li><span>${DRIVE[d]}</span><span>${esc(reading[d] || '')}</span><i class="${v < 0 ? 'neg' : 'pos'}" style="--w:${(Math.abs(v) / m * 50).toFixed(1)}%"></i><b>${sign(v, digits)}</b></li>`).join('')}</ul>`; };
  out.head = `<h2>${N[st.key]} ${mode}</h2>${rows([['Tempo', `${Math.round(60 / st.beat)} BPM`], ['Time signature', x.sub === 3 ? '12/8' : `${st.bpb}/4`], ['Chord', chordName(x.root, x.mask, N) + (x.foreign ? ' (borrowed)' : '')], ['Next chord', `${chordName(x.next, x.nextMask, N)} in ${Math.ceil(x.secs)} s`], ['Home key', N[x.home]], ['Next key and tempo change', mins((1 - st.pos) * 432)]])}`;
  out.mode = `<h3>Mode</h3><ol class="scale">${[...MODES].reverse().map(m => `<li${m[0] === mode ? ' aria-current="true"' : ''}>${m[0]}</li>`).join('')}</ol>${effects(x.mode, 2, .01)}`;
  out.tempo = `<h3>Tempo, BPM</h3>${effects(x.tempo, 1, .3)}`;
  out.parts = `<h3>Instruments</h3><ul class="parts">${ORDER.map(i => x.parts[i]).filter(p => p.inst).map(p => `<li class="${p.on ? 'on' : ''}"><span>${p.name}</span><b>${INST[p.inst] || p.inst}</b><em>${DRIVE[p.drive] || ''}</em></li>`).join('')}</ul>`;
  const sky = x.sky.filter(b => b.alt >= 2);
  if (sky.length) out.sky = `<h3>Bells</h3>${rows(sky.map(b => [b.name, `${deg(b.alt)} up, ${compass(b.az)}`]))}`; else out.sky = '';
  const air = [st.wind > .12 && known(g.wind) && ['Wind', `${speed(g.wind)} ${compass(g.wind_dir ?? 270)}`], st.rain > 0 && ['Rain', reading.rain], st.sea > .1 && ['Surf', known(g.wave_height) ? height(g.wave_height) : 'On'], st.storm > .4 && ['Thunder', 'On'], st.birds > .06 && ['Birds', `${Math.round(st.birds * 100)}%`], st.insects > .06 && ['Crickets', `${Math.round(st.insects * 100)}%`]].filter(Boolean);
  out.air = air.length ? `<h3>Ambient sound</h3>${rows(air)}` : '';
  out.form = form ? `<h3>Visuals</h3>${rows([['Form', cap(form.from)], form.from !== form.to && ['Next form', form.t > .01 ? `${cap(form.to)}, ${Math.round(form.t * 100)}%` : cap(form.to)]])}` : '';
  out.facts = `<h3>Inputs</h3>${rows([!est && ['Temperature', temp(g.temp)], known(g.feels) && ['Feels like', temp(g.feels)], known(g.temp_month) && ['Monthly average', temp(g.temp_month)], known(g.temp_z) && ['Difference from normal', `${sign(g.temp_z, 1)} σ`], known(g.cloud) && ['Cloud cover', `${Math.round(g.cloud)}%`], known(g.humidity) && ['Humidity', `${Math.round(g.humidity)}%`], known(g.rain) && ['Rain', reading.rain], g.snow > 0 && ['Snow', reading.snow], known(g.wind) && ['Wind', `${speed(g.wind)} ${compass(g.wind_dir ?? 270)}`],
    known(g.pressure) && ['Pressure', `${Math.round(g.pressure)} hPa`], known(g.pm25) && ['PM2.5', `${Math.round(g.pm25)} µg/m³`], ['Sun altitude', deg(st.alt)], ['Moon', `${Math.round(st.lit * 100)}% lit, ${deg(st.moonalt)}`], known(g.wave_height) && ['Wave height', height(g.wave_height)], known(g.sea_temp) && ['Sea temperature', temp(g.sea_temp)], known(g.kp) && ['Geomagnetic Kp', g.kp.toFixed(1)], known(g.pop_density) && ['Population density', reading.people], known(g.elevation) && ['Elevation', US ? `${Math.round(g.elevation * 3.281).toLocaleString()} ft` : `${Math.round(g.elevation)} m`], ['Rarity', `${Math.round(st.rarity * 100)}%`],
    sources?.failed?.length && ['Unavailable', sources.failed.map(cap).join(', ')]])}<p><a href="sources.html" target="_blank" rel="noopener">Sources</a></p>`;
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
    for (const k in s) { let n = body.querySelector(`[data-k=${k}]`); if (!n) { n = document.createElement('section'); n.dataset.k = k; body.append(n); } if (this.was[k] !== s[k]) { n.innerHTML = s[k]; n.hidden = !s[k]; this.was[k] = s[k]; } }
  }
}
