import { loadAtlas, placeFacts } from './atlas.js';
import { gather, nameOf, search } from './data.js';
import { fromClock, fromDevice, remember, ELSEWHERE } from './place.js';
import { Sound, peeker, engineBytes } from './audio.js';
import { View } from './view.js';
import { cellOf } from './forms.js';
import { Why } from './why.js';

const $ = i => document.getElementById(i), body = document.body, params = new URLSearchParams(location.search);
const view = new View($('view')), sound = new Sound();
sound.ring = +params.get('speakers') || 0;
let place = null, world = {}, tz = null, playing = false, opened = null, token = 0, peek = null;
const now = () => Date.now(); // This piece is only ever about now. There is deliberately no way to ask for another time.

const look = () => { if (peek && place) { const s = peek(world, now() / 1000); view.feel({ ...s, intensity: view.s?.intensity || 0 }); ink(); } };
const ink = () => body.classList.toggle('ink', view.light > (body.classList.contains('ink') ? .60 : .63)); // about where dark and white read equally well
setInterval(ink, 150);

/** Work out everything we can about a place, best effort. Resolves once the weather is in, or soon after if it is slow. */
async function settle(p) {
  const me = ++token; place = p; view.at(p.lat, p.lon); tz = null; world = { lat: Math.round(p.lat * 10) / 10, lon: Math.round(p.lon * 10) / 10 }; window.now.sources = null;
  try { await loadAtlas(); if (me !== token) return; Object.assign(world, placeFacts(p.lat, p.lon, new Date(now()))); } catch (e) { console.warn('No atlas; using latitude alone.', e.message); }
  if (me !== token) return;
  look(); if (!p.name) nameOf(p.lat, p.lon).then(n => { if (me === token) { p.name = n; playing ? caption() : door(); } }).catch(() => {});
  let arrived; const weather = new Promise(r => arrived = r); live(me, arrived).then(arrived);
  await Promise.race([weather, new Promise(r => setTimeout(r, 4000))]);
}
let lastGood = 0, guessed = false; // guessed: this chapter was composed before the weather came in
async function live(me = token, arrived) {
  const facts = { ...world };
  const { ok, failed } = await gather(world.lat, world.lon, facts, got => {
    if (me !== token) return; const { _offset, _tz, ...rest } = got;
    if (_tz && tz !== _tz) { tz = place.tz = _tz; if (playing && $('caption').classList.contains('show')) caption(); }
    for (const k in rest) if (k[0] !== '_') world[k] = rest[k];
    look();
    if ('temp' in rest) { arrived?.(); if (playing && guessed) { guessed = false; sound.play(world, now() / 1000); return; } }
    if (playing) sound.update(world);
  });
  if (me !== token) return;
  if (ok.includes('weather')) lastGood = Date.now(); else if (Date.now() - lastGood > 3 * 36e5) { for (const k of ['temp', 'feels', 'humidity', 'rain', 'snow', 'cloud', 'wind', 'gust', 'thunder', 'cape', 'visibility', 'pressure_trend', 'temp_z', 'rain_z']) delete world[k]; }
  window.now.sources = { ok, failed }; if (failed.length) console.info('Playing without:', failed.join(', '));
}
async function refresh() {
  if (!place || document.hidden) return; refresh.at = Date.now();
  try { Object.assign(world, placeFacts(place.lat, place.lon, new Date(now()))); } catch {} // the month may have turned
  if (place.device && playing) { try { const p = await fromDevice(); if (String(cellOf(p.lat, p.lon)) !== String(cellOf(place.lat, place.lon))) return begin(async () => p); } catch {} } // the listener has travelled
  live();
}
setInterval(refresh, 10 * 60e3);
addEventListener('online', () => place && live());

const named = () => place.name || `${Math.abs(place.lat).toFixed(1)}° ${place.lat < 0 ? 'S' : 'N'}, ${Math.abs(place.lon).toFixed(1)}° ${place.lon < 0 ? 'W' : 'E'}`;
const door = () => { if (!opened) $('line').textContent = named() + (place.guess ? ' (from time zone)' : ''); };
function caption() {
  $('where').textContent = named();
  let t; try { t = new Date(now()).toLocaleString(undefined, { timeZone: tz || undefined, weekday: 'long', hour: 'numeric', minute: '2-digit' }); } catch { t = ''; }
  $('when').textContent = tz || !place.away ? t : ''; $('note').textContent = place.guess ? 'Approximate location, from your time zone' : ''; $('caption').classList.add('show'); clearTimeout(caption.t); caption.t = setTimeout(() => $('caption').classList.remove('show'), 7500);
}
async function begin(find) {
  opened ??= sound.open(); body.classList.add('on'); wake();
  sound.wake()?.catch(() => {}); // it may have been paused
  try { await opened; } catch (e) { opened = null; body.classList.remove('on'); $('line').textContent = `Audio failed to start (${e.message}). Requires a current version of Safari, Chrome, Edge or Firefox.`; console.error(e); return; }
  $('b-out').hidden = sound.outs > 2;
  if (!playing) { $('where').textContent = 'Listening'; $('when').textContent = $('note').textContent = ''; $('caption').classList.add('show'); }
  const p = await find(), mine = settle(p), me = token; await mine; if (me !== token) return; // a newer choice has taken over
  guessed = !('temp' in world); sound.play(world, now() / 1000); playing = true; $('b-stop').textContent = 'Pause'; caption(); lock();
}
const here = () => begin(async () => { try { return await fromDevice(); } catch { return fromClock(); } });
/** True only if location was already allowed, so opening the page never raises a prompt. */
const allowed = async () => { try { return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch { return false; } };
let deck = [];
const away = () => begin(async () => { if (!deck.length) deck = [...ELSEWHERE].sort(() => Math.random() - .5); return { ...deck.pop(), away: true }; });
sound.onNote = e => view.note(e, sound.latency);
sound.onState = s => { view.feel(s); window.now.state = s; };
const why = new Why($('why'), () => sound.ask()); why.onchange = () => { body.classList.toggle('asking', why.open); wake(); };
sound.onWhy = w => why.open && window.now.state && why.draw({ w, st: window.now.state, world, place, sources: window.now.sources, form: view.form, clock: now() });
$('b-why').onclick = () => why.toggle();

$('here').onclick = $('b-here').onclick = here; $('away').onclick = $('b-away').onclick = away;
$('b-out').onclick = () => { const m = (sound.mode ?? 1) ? 0 : 1; sound.output(m); $('b-out').textContent = m ? 'Headphones' : 'Speakers'; try { localStorage.setItem('now-out', m); } catch {} };
try { if (localStorage.getItem('now-out') === '0') { sound.mode = 0; $('b-out').textContent = 'Speakers'; } } catch {}
$('b-full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : body.requestFullscreen?.().catch(() => {});
if (!document.fullscreenEnabled) $('b-full').hidden = true;
$('b-stop').onclick = async () => { if (playing) { playing = false; sound.volume(0); setTimeout(() => !playing && sound.sleep(), 500); $('b-stop').textContent = 'Play'; } else { await sound.wake(); playing = true; tend(); $('b-stop').textContent = 'Pause'; } };
$('b-find').onclick = () => { $('find').showModal(); $('q').value = ''; $('hits').replaceChildren(); $('q').focus(); };
$('find').onclick = e => e.target === $('find') && $('find').close();
let qt; $('q').oninput = () => { clearTimeout(qt); qt = setTimeout(async () => { const q = $('q').value.trim(); if (q.length < 2) return $('hits').replaceChildren(); let r = []; try { r = await search(q); } catch { $('hits').textContent = 'Search unavailable'; return; } if ($('q').value.trim() !== q) return; $('hits').replaceChildren(...r.map(p => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = p.label || p.name; s.textContent = p.label ? p.name || '' : p.area; b.append(s); b.onclick = () => { $('find').close(); remember(p); begin(async () => ({ ...p, away: true })); }; return b; })); if (!r.length) $('hits').textContent = 'Nothing by that name.'; }, 260); };
$('find').querySelector('form').onsubmit = e => { e.preventDefault(); $('hits').querySelector('button')?.click(); };
let wt; function wake() { body.classList.add('awake'); clearTimeout(wt); wt = setTimeout(() => { if (!$('find').open && !$('bar').contains(document.querySelector(':focus-visible'))) body.classList.remove('awake'); }, 3800); }
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake, { passive: true });
let wl; async function lock() { try { wl = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) { lock(); sound.ctx?.state !== 'running' && sound.ctx?.resume(); } if (!document.hidden && Date.now() - (refresh.at || 0) > 10 * 60e3) refresh(); });

// Keep it alive and keep it now, for days if need be.
let fails = 0, dark = 0;
function tend() {
  if (!playing || !sound.node) return;
  if (sound.ctx.state !== 'running') { sound.ctx.resume().catch(() => {}); return; }
  const silent = performance.now() - sound.heard > 6000, late = Math.abs(now() / 1000 - sound.clock) > 3;
  if (silent) { console.warn('The engine went quiet; starting it again.'); if (++fails > 3 && gallery) return location.reload(); } else if (!late) fails = 0;
  if (silent || late) sound.play(world, now() / 1000); // after a pause or a sleep, rejoin the present
  dark = view.gl ? 0 : dark + 1; if (dark > 3 && gallery) location.reload();
}
setInterval(tend, 4000);

// Gallery: nothing but the picture and the place's name. ?gallery, or the G key.
let gallery = params.has('gallery'); const show = on => { gallery = on; body.classList.toggle('gallery', on); if (on) why.open && why.close(); }; show(gallery);
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'g' && !e.metaKey && !e.ctrlKey && !e.altKey && !$('find').open) show(!gallery); });
if (gallery && params.has('travel')) setInterval(() => playing && away(), Math.max(3, +params.get('travel') || 22) * 60e3);

window.now = { view, sound, tend, get world() { return world; }, get place() { return place; }, begin, sources: null };
engineBytes().catch(() => {}); loadAtlas().catch(() => {});
(async () => {
  try { peek = await peeker(); } catch (e) { console.error(e); }
  const at = params.get('at')?.split(',').map(Number);
  const p = at?.length === 2 && at.every(isFinite) ? { lat: at[0], lon: at[1], name: params.get('name'), away: true } : await (await allowed() ? fromDevice().catch(fromClock) : fromClock());
  if (gallery) { // kiosks may start by themselves; elsewhere the browser wants one tap
    if (localStorage.getItem('now-out') === null) { sound.mode = 0; $('b-out').textContent = 'Speakers'; }
    const test = new AudioContext(), free = await Promise.race([test.resume().then(() => true, () => false), new Promise(r => setTimeout(r, 900, false))]); test.close();
    if (free && !opened) return begin(async () => p);
  }
  if (!opened) { settle(p); door(); } if (at && params.has('name')) $('here').textContent = 'Listen', $('here').onclick = () => begin(async () => p);
})();
