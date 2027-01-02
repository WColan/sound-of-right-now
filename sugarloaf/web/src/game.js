import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { Areas } from './areas.js';
import { CENTER, Paths } from './paths.js';
import { RideSound } from './sound.js';
import { core, RATE } from './core.js';
import { LEAN, U, feel } from './light.js';
import { Ground } from './ground.js';
import { Trees } from './plants.js';
import { SunMap } from './sunmap.js';
import { Picture } from './picture.js';
import { Pace } from './pace.js';
import { aim as sight } from './view.js';
import { Built } from './built.js';
import { Scenery } from './scenery.js';
import { Village } from './village.js';
import { Hall } from './hall.js';
import { Lifts } from './lifts.js';
import { Signs, mark } from './signs.js';
import { Amos } from './amos.js';
import { AREA, LIFT, PATH, RATES, TrailMap, about, date, sort } from './map.js';
import { Radio } from './radio.js';
import { Falling, Notes, Spray, Track } from './effects.js';
import { Route } from './route.js';
import { Sky, lights } from './sky.js';
import { Life } from './life.js';
import { names } from './group.js';
import { MOST, named } from './people.js';
import { Animals } from './animals.js';
import { Wild } from './wild.js';
import { Talk, context } from './talk.js';
import { COLOURS, GRABS, HATS, PATTERNS, Rider, WEAR } from './rider.js';
import { GUIDE, Input, WALK } from './input.js';
import { HOME, Here } from './here.js';
import { PACKED, report } from './snow.js';
import { Ghost, PLACE, Tape } from './store.js';
import { Save } from './save.js';
import { Pages } from './pages.js';
import { Slots } from './slots.js';
import { ENOUGH, Log, Outing } from './log.js';
import { Asks } from './asks.js';
import { Finds } from './finds.js';
import { Evening, Guitar, PIT, evening, things } from './evening.js';
import { Traffic } from './traffic.js';
import { Resort, STOP, chair as special, exposed, hour } from './resort.js';
import { ALL, INVITES, friends } from './invite.js';
import { Together } from './together.js';
import { Watch, corner } from './moments.js';
import { Album } from './album.js';
import { Film } from './film.js';
import { AREAS, Tuning, areaOf, rateOf, trailKeys, tuneKey } from './tunes.js';
import { Compass, MiniMap, RANGES, bearing } from './guide.js';

const $ = i => document.getElementById(i), body = document.body, params = new URLSearchParams(location.search), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (dt, t) => 1 - Math.exp(-dt / t);
// Opened from a Home Screen rather than in a browser tab
if (self === top && (navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches)) document.documentElement.classList.add('app');
const canvas = $('view'), gl = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); gl.info.autoReset = false; gl.autoClear = true;
const scene = new Scene(), cam = new PerspectiveCamera(62, 1, .3, 52000), sky = new Sky(), input = new Input($('view'), $('t-boost')), sound = new RideSound(), picture = new Picture(gl);
const MODES = { free: 'Free ride', trial: 'Time trial', race: 'Race', tricks: 'Tricks' }, KITS = ['Snowboard', 'Skis'], SKIS = 1;
let compass, mini, G, sunmap, life, skyNow = null, aurora = 0, fake = null, coast = 0, press = false, menuOpen = false, dirty = false, ground, trees, built, scenery, village, hall, lifts, signs, map, amos, animals, wild, trails = [], notes, route, track, spray, falling, me, ghost, rivals = [], S = null, state = null, mode = 'free', face = 0, kit = SKIS, day = 0, info = null, phase = 'door', paused = false, opened = null, q = 1, last = 0, ready = false, run = null, now = 0; const talk = new Talk($('talk'));
const save = new Save(); face = save.get('face', -1); kit = save.get('kit', SKIS);
const slots = new Slots(save, PLACE), pages = new Pages($('stop'), () => input.last !== 'Touch');
/** The trail that comes up next time */
function chose(next = face) { save.put('face', next); }

const here = new Here({ state(s) { light(s, state ? .35 : 1); }, name: line, world(w) { heavens(); snow(); line(); if (sound.node) sound.update(w); } });
/** Today's snow, underfoot and in sight. `?snow=fresh,since,hard,wet,blown` tries another. */
const trying = params.get('snow')?.split(',').map(Number), packed = () => trying ? { ...PACKED, fresh: trying[0] || 0, since: trying[1] || 0, hard: trying[2] || 0, wet: trying[3] || 0, blown: trying[4] || 0 } : here.world.pack ?? PACKED;
function snow() { const p = packed(); if (G && info) G.pack(p); U.uPack.value.set(p.since, p.hard, p.wet, p.fresh); }
/** Where the planets and stars are now */
function heavens() { if (!G || !isFinite(here.world.lat)) return; skyNow = G.sky(here.world, Date.now() / 1000); if (state) sky.feel(state, skyNow, here.world.lat, here.world.lon, aurora); }
setInterval(heavens, 3e4);
function light(s, k) { feel(s, k); aurora = lights(s, here.world, day || today()); sky.feel(s, null, here.world.lat, here.world.lon, aurora); state = s; light.lamp = U.uLamp.value.w = clamp((3 - s.alt) / 7) * 1.15; body.style.setProperty('--tint', '#' + U.uTint.value.getHexString()); }
const hill = () => HOME.name, faceName = i => trails[i]?.name || 'Unnamed trail';
/** Trails by name, and one to go on to: another whose run starts from the same lift */
let order = []; const lately = [];
function after(f = face, up = trails[f].run.up) { const all = trails.map((t, i) => i).filter(i => trails[i].name && i !== f), same = all.filter(i => trails[i].run.up === up), from = same.length ? same : all, fresh = from.filter(i => !lately.includes(i)), list = fresh.length ? fresh : from, n = list[Math.floor(Math.random() * list.length)]; lately.push(n); if (lately.length > 12) lately.shift(); return n; }
const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`, count = n => Math.round(n).toLocaleString();
const key = (f = face, m = mode) => `run:${day}:${f}:${m}:1`, timed = m => m === 'trial' || m === 'race';
const signed = t => `${t < -.5 ? '−' : ''}${Math.abs(Math.round(t))} °C`;
/** The weather there, or what this month is usually like */
function weather() { const w = here.world, s = state, a = []; let month = ''; try { month = new Date().toLocaleDateString([], { timeZone: here.place?.tz, month: 'long' }); } catch {} if (isFinite(w.temp)) { a.push(signed(w.temp)); if (s) a.push(s.snow > .1 ? 'Snow' : s.rain > .1 ? 'Rain' : s.haze > .6 ? 'Fog' : s.cloud > .7 ? 'Cloudy' : s.cloud > .3 ? 'Partly cloudy' : 'Clear'); } else if (isFinite(w.temp_month)) a.push(`${month} average ${signed(w.temp_month)}`); if (w.pack || trying) a.push(report(packed())); return a; }
/** The mark on a trail's sign */
function sign(i, r = trails[i]?.rate ?? 0) { const c = document.createElement('canvas'); c.width = r === 3 ? 76 : 44; c.height = 48; c.className = 'mark'; c.style.aspectRatio = `${c.width}/48`; const g = c.getContext('2d'); g.lineWidth = 3; mark(g, r, c.width / 2, 24, 18, '#fff'); return c; }
/** The place, and what it is like there */
function line() {
  const tz = here.place?.tz, a = weather(); let time = ''; try { time = new Date().toLocaleTimeString([], { timeZone: tz, hour: 'numeric', minute: '2-digit' }); } catch {}
  if (tz && time) a.unshift(time);
  $('s-place').textContent = hill(); $('line').replaceChildren(...atBase() ? [`Base, ${count(G.height(PLAZA.x, PLAZA.z))} m`] : [sign(face), faceName(face)]); $('more').textContent = $('s-now').textContent = a.join(', ') || ' ';
}
setInterval(() => here.place && line(), 2e4);
function today() { const tz = here.place?.tz; let d; try { d = new Date().toLocaleDateString('en-CA', { timeZone: tz }); } catch { d = new Date().toLocaleDateString('en-CA'); } return Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5); }

// ---- Choosing
function picks() {
  const fill = (id, list, at, set) => { const box = $(id); while (box.children.length < list.length) { const b = document.createElement('button'), i = box.children.length; b.onclick = () => set(i); box.append(b); } list.forEach((t, i) => { const b = box.children[i]; b.textContent = t; b.setAttribute('aria-pressed', i === at); }); }, M = Object.keys(MODES), b = save.best(key());
  fill('modes', M.map(m => MODES[m]), M.indexOf(mode), i => { mode = M[i]; if (mode === 'tricks' && !trails[face].park) aimAt(trails.findIndex(t => t.name === 'Haywire')); dirty = true; picks(); }); fill('kits', KITS, kit, i => { swap(i); picks(); }); fill('views', VIEWS.map(v => v.name), view, i => { see(i); picks(); }); fill('minis', RANGES.map(r => r ? `${r} m` : 'Off'), mini?.at ?? 0, i => { tiny(i); picks(); }); fill('senses', ['Slow', 'Normal', 'Fast'], input.sense, i => { save.put('sense', input.sense = i); picks(); }); fill('backs', ['Soon', 'Later', 'Never'], input.back, i => { save.put('back', input.back = i); picks(); });
  { const g = life?.group.rows ?? [], busy = life?.busy?.kind === 'lift'; $('i-group').hidden = !g.length; if (!g.length && pages.at === 'group') pages.up(); $('group-n').textContent = `${g.length} of ${MOST}`; $('group-list').replaceChildren(...g.map(({ m, name, how }) => { const d = document.createElement('div'), t = document.createElement('b'), s = document.createElement('small'), b = document.createElement('button'); t.textContent = name; s.textContent = how; b.textContent = 'Say goodbye'; b.hidden = busy; b.onclick = () => { life.part(m); picks(); }; d.append(t, s, b); return d; })); }
  { const l = asks?.list ?? []; $('asks-set').hidden = mode !== 'free' || !l.length; list($('asks'), Object.fromEntries(l.map(q => [q.plain, q.done ? 'Done' : q.so || '–']))); list($('book'), book?.rows() ?? {}); wardrobe(); hints(); }
  $('start-set').hidden = mode !== 'free'; $('trail-set').hidden = atBase(); fill('starts', ['Base', 'Top of a trail'], +(from !== 'base'), i => { from = i ? 'trail' : 'base'; dirty = true; picks(); line(); });
  $('f-name').replaceChildren(sign(face), document.createTextNode(faceName(face))); $('f-more').textContent = about(G.map, face) + (mode === 'free' || !b ? '' : ` · best ${timed(mode) ? clock(b.v) : count(b.v)}`); $('b-on').textContent = $('r-on').textContent = phase === 'door' || dirty ? 'Ride' : 'Resume'; $('b-again').hidden = phase === 'door' || dirty; $('b-menu').textContent = phase === 'door' ? 'Close' : 'Quit to title';
}
/** What the rider wears, and what is on the board. What Amos gives is there once he has given it. */
function wardrobe() {
  const box = $('wear'), w = wearing(), days = asks?.days ?? 0, rows = [['Jacket', 0], ['Jacket trim', 1], ['Trousers', 2], ['Helmet', 3], [KITS[kit], 4], [`${KITS[kit]} pattern`, 5]], put = (i, n) => { const next = wearing(); next[i] = n; save.put('wear', next); me.put(next); wardrobe(); };
  const row = (label, kids) => { const d = document.createElement('div'), s = document.createElement('span'), p = document.createElement('div'); d.className = 'set'; s.textContent = label; p.className = 'pick'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', label); p.append(...kids); d.append(s, p); return d; }, sign = JSON.stringify([w, kit, days, allowed(6)]); if (box.sign === sign) return; box.sign = sign;
  const at = [...box.querySelectorAll('button')].indexOf(document.activeElement), words = (i, l) => l.flatMap((t, n) => { if (t === null) return []; const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', w[i] === n); b.onclick = () => put(i, n); return b; });
  box.replaceChildren(...rows.map(([label, i]) => { const r = row(label, COLOURS.map(([name, hex], n) => { const b = document.createElement('button'); b.className = 'dye'; b.style.setProperty('--dye', hex); b.setAttribute('aria-label', name); b.title = name; b.setAttribute('aria-pressed', w[i] === n); b.onclick = () => put(i, n); return b; })); if (i === 5) r.append(row('', words(6, PATTERNS.map((p, n) => allowed(n) ? p : null))).lastChild); return r; }), ...(days >= GIFTS.antlers ? [row('On the helmet', words(7, ['Nothing', HATS[1]]))] : [])); if (at >= 0) box.querySelectorAll('button')[at]?.focus({ focusVisible: input.last !== 'Touch' });
}
/** Whether a pattern is to be had yet */
const allowed = n => n < 5 || (n === 5 ? (asks?.days ?? 0) >= GIFTS.scarf : friends(save.get('log')?.w).length >= ALL);
const wearing = () => { const w = [...(save.get('wear') ?? WEAR)], days = asks?.days ?? 0; if (!allowed(w[6])) w[6] = 0; if (days < GIFTS.antlers) w[7] = 0; return w; };
/** What the first page says beside each choice, and the Save page */
function hints() {
  const n = save.moments.length, s = slots.state(); $('i-ride').textContent = `${MODES[mode]}, ${atBase() ? 'Base' : faceName(face)}`; $('i-log').textContent = book ? `${book.count} of ${book.names.size} trails` : ''; $('i-rider').textContent = KITS[kit]; $('i-moments').textContent = n || '';
  $('i-save').textContent = s.ok ? '' : 'Not saving'; $('v-state').textContent = s.text; slots.draw($('v-slots'), { riding: phase !== 'door', go: changeSlot, done() { hints(); pages.focus(); } });
}
/** Over to another slot. What is owed to this one is written first, and the page opens again on the other. */
async function changeSlot(n) { if (phase === 'ride') bank(); await Promise.race([save.sync(), new Promise(r => setTimeout(r, 2500))]); if (slots.use(n)) location.reload(); else $('v-state').textContent = 'Not changed. This browser is out of space, or blocks saving.'; }
function swap(k) { kit = k; G?.kit(k); if (S) S.kit = k; save.put('kit', k); }
/** Another trail, by name */
function aimAt(i) { face = i; chose(); dirty = true; load(); }
const move = by => aimAt(order[(order.indexOf(face) + by + order.length) % order.length]);
function load() {
  life?.reset(); together?.reset(); watch.reset(); day = today(); info = G.open(here.world, day, face); info.of = here.world; snow(); if (state) light(state, 1); plan(); ground.reset(); trees.reset(info.drop / info.len); built.build(info); scenery.build(info, day, things(G), posts()); resort.open(day); wild.clear(); traffic.clear(); busy.eve = null; shade(); notes.lay(laid = G.notes(info), G, info.tones); tuned(tuning().set(tuning.t.keys[face] ?? tuneKey(0))); heavens(); show.on ? show.stage() : attract(); picks(); line();
}
/** Which tune is heard, an area's coloured by a trail's rating (see tunes.js): the lights laid out, and what follows the rider */
let laid = null; const tuning = () => tuning.t ??= new Tuning(trailKeys(trails));
function hear(dt) { const b = life.busy; tuned(tuning().step(dt, b?.kind === 'lift' ? b.L?.name : null, S.trail, S.out)); }
/** Catching a light of another area's tune is arriving in it */
function caught(k) { const lane = laid?.[k * 7 + 6]; if (lane === undefined) return; const a = tuning().keys; tuned(tuning.t.set((lane ? a[lane - 1] : a[face]) ?? tuneKey(0))); }
function tuned(k) { if (k === null || k === undefined) return; sound.area(areaOf(k), rateOf(k)); if (params.has('tunes')) call(AREAS[areaOf(k)].name, tuning.t.lift ? 'Tune' : `Tune, ${RATES[RATE[rateOf(k)]]}`, true, 2500); }
/** Everything besides trees with a shadow */
function shade() { trees.also = [...scenery.shadows, ...lifts.shadows, ...finds.shadows, ...village.shadows]; shade.n = village.shadows.length; }
async function settle() { ready = false; if (!await here.go({ ...HOME })) return false; load(); ready = true; return true; }

// ---- Runs
function clear() { bank(); outing.start(); outing.opened = ''; areas?.reset(); shut(); track.reset(); notes.again(); scenery.again(); boost.reset(); where.reset(); $('calls').replaceChildren(); $('count').textContent = ''; $('done').hidden = $('stop').hidden = $('lifts').hidden = true; menuOpen = false; album.close(); map.close(); body.classList.remove('still'); life.reset(); talk.clear(); fake = null; coast = 0; me.seat = ''; me.visible = true; $('sight').hidden = true; }
const dress = c => { body.className = `${c} ${mode}` + (input.last === 'Touch' ? ' touch' : '') + (show.on ? ' watch' : ''); };
function field(n) { while (rivals.length < n) { const r = new Rider(rivals.length + 1); rivals.push(r); scene.add(r); } rivals.forEach((r, i) => { r.visible = i < n; }); field.n = n; }
/** In a timed run the way down is marked, and the only notes are along it. After every restart, which puts the others back. */
function marks() { const on = timed(mode); if (on) G.only(); notes.only(on ? info.notes : 0); route.mark(on ? info : null, trails[face].glade); }
/** The slope behind the menu: a rider following today's line */
function attract() { const open = menuOpen || !$('stop').hidden; if (phase !== 'door' || !show.since) show.since = performance.now(); phase = 'door'; paused = false; dress('door'); clear(); field(0); ghost.visible = false; run = null; G.restart(kit, 0, 0); marks(); G.go(); G.auto(); for (let i = 0; i < 90; i++) S = G.step(.1); G.events(); look(1, true); ground.fill(cam.position, U.uSun.value); if (!body.contains(document.activeElement) || document.activeElement === body) $('go').focus({ focusVisible: false }); if (open) menu(true, true); }
/** A free ride begins on foot at the base, between the lodge and the lifts, or at the top of the trail chosen */
const PLAZA = { x: 384, z: -2306 }; let from = 'base';
const atBase = () => mode === 'free' && from === 'base';
/** Off a lift: gliding, with skis or board on */
function glide(x, z, yaw) { way = yaw; G.sit(x, G.height(x, z), z, yaw); G.step(0); G.glide(x, z); G.renew(); S = G.step(0); where.reset(); }
/** Set down on foot, facing a way, wherever on the mountain */
function land(x, z, yaw) { way = yaw; G.sit(x, G.height(x, z), z, yaw); G.step(0); G.stand(x, z); G.renew(); S = G.step(0); where.reset(); }
function begin(put) {
  if (!ready) return; document.activeElement?.blur?.(); paused = dirty = false; clear(); if (day !== today()) load(); phase = 'ride'; dress('on');
  const b = save.best(key()); G.restart(kit, mode === 'race' ? 5 : 0, mode === 'free'); marks(); field(mode === 'race' ? 5 : 0); run = { tape: new Tape(), splits: [], best: b, top: null, air: 0, start: null, ways: [], over: false }; run.ghost = mode === 'trial' && b?.run ? new Ghost(b.run, b.kit) : null; ghost.visible = !!run.ghost; if (ghost.visible) ghost.ghost(.42);
  S = G.step(0); if (!timed(mode)) { G.go(); if (typeof put === 'function') put(); else if (atBase()) { land(PLAZA.x, PLAZA.z, Math.atan2(-PLAZA.x, PLAZA.z)); const hello = amos.meet(S, way); life.later(1.1, () => life.utter(amos, hello)); life.later(4.2 + hello.length * .05, () => { if (Math.hypot(amos.x - S.x, amos.z - S.z) > 9 || life.busy || asks.list.some(q => q.done)) return; const w = act.amos(); if (w) life.utter(amos, w); }); } life.group.again(S); } tips(S.foot > .5 ? 'walk' : 'ride'); look(1, true); ground.fill(cam.position, U.uSun.value); input.clear(); if (opened) sound.wake()?.catch(() => {}); if (timed(mode)) { phase = 'count'; run.n = 3; run.wait = 1.1; run.prev = null; } else phase = 'ride';
}
// The controls, beside the first few starts
const seen = { ride: 0, walk: 0, ...save.get('seen') };
function tips(kind = 'ride') { const show = seen[kind] < 3; $('tips').classList.toggle('gone', !show); clearTimeout(tips.wait); if (!show) return; list($('tips'), Object.fromEntries(Object.entries((kind === 'ride' ? GUIDE : WALK)[input.kind]).filter(([k]) => !/Restart|Pause|view|Look|off/.test(k)))); tips.wait = setTimeout(() => $('tips').classList.add('gone'), 14000); seen[kind]++; save.put('seen', seen); }
function finish() {
  if (mode === 'free') return; // The whole mountain is open, so no trail is ever the end of it
  phase = 'done'; const t = S.t, score = S.score, race = mode === 'race', rows = {}; let medal = '';
  if (mode === 'trial') medal = t <= info.par * .93 ? 'Gold' : t <= info.par ? 'Silver' : t <= info.par * 1.12 ? 'Bronze' : 'None'; if (mode === 'tricks') { const p = clamp(info.points, 12000, 50000); medal = score >= p ? 'Gold' : score >= p * .5 ? 'Silver' : score >= p * .25 ? 'Bronze' : 'None'; } if (race) medal = ['Gold', 'Silver', 'Bronze'][S.place - 1] || 'None';
  const v = timed(mode) ? t : score, old = run.best, better = !old || (timed(mode) ? v < old.v : v > old.v); run.tape.add(S); if (better) save.keep(key(), day, { v, kit, splits: run.splits, ...(mode === 'trial' ? { run: run.tape.pack() } : {}) });
  if (race) rows.Place = `${S.place} of 6`; rows.Time = clock(t); { rows[old && !better ? 'Best' : 'Previous best'] = old ? timed(mode) ? clock(old.v) : count(old.v) : '–'; rows.Medal = medal; }
  if (mode === 'trial') rows['Gold, silver, bronze'] = [.93, 1, 1.12].map(k => clock(info.par * k).replace(/\.\d+/, '')).join(', '); if (mode === 'tricks') { const p = clamp(info.points, 12000, 50000); rows['Gold, silver, bronze'] = [1, .5, .25].map(k => count(p * k)).join(', '); }
  rows.Score = count(score); if (run.top) rows['Top trick'] = `${run.top.name}, ${count(run.top.v)}`; rows.Notes = `${S.got} of ${info.notes}`; rows['Top speed'] = `${Math.round(S.top * 3.6)} km/h`; rows['Time in the air'] = run.air.toFixed(1) + ' s'; rows.Trails = run.ways.slice(0, 8).join(', ') || faceName(face); rows.Falls = S.falls;
  setTimeout(() => { if (phase !== 'done') return; $('done').querySelector('h2').textContent = race ? `${S.place}${['st', 'nd', 'rd'][S.place - 1] || 'th'}` : mode === 'tricks' ? count(score) : clock(t); list($('done').querySelector('dl'), rows); $('done').hidden = false; body.classList.add('still'); $('e-again').focus({ focusVisible: input.last !== 'Touch' }); }, 1700);
}
// ---- The mountain's day, and what is out there besides the trails
let finds, resort, guitar, together, traffic; const busy = { eve: null, at: -9, hour: 12 };
/** Where the ten who ask for something are to be found */
function posts() {
  const near = (kind, [x, z]) => G.things(info).filter(t => t.kind === kind).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  return Object.entries(INVITES).flatMap(([name, { at }]) => { let x, z, to; if (at.thing) { const t = near(at.thing, at.near); if (!t) return []; [x, z] = [t.x - t.dz * 2.6, t.z + t.dx * 2.6]; to = [t.x, t.z]; } else { const L = lifts.all[at.foot ?? at.top], [a, b] = at.by; if (at.foot !== undefined) { [x, z] = [L.ax - L.fz * a - L.fx * b, L.az + L.fx * a - L.fz * b]; to = [L.ax, L.az]; } else { const [ox, oz, yaw] = lifts.off(L), c = Math.cos(yaw), s = Math.sin(yaw); [x, z] = [ox + c * a + s * b, oz + s * a - c * b]; to = [ox, oz]; } } const p = named(name); return [{ name, x, z, a: Math.atan2(x - to[0], z - to[1]), v: p.v, size: p.size }]; });
}
const planets = () => (state?.alt ?? 0) < -5 && state.cloud < .6 && state.haze < .6 ? (skyNow?.planets ?? []).filter(p => p.alt > 5) : [];
/** Every frame while playing, with the slower things twice a second */
function around(dt) {
  const live = phase === 'ride' && mode === 'free'; resort.tick(dt, S, state?.alt ?? 0, busy.hour, { live, say: () => talk.say('patrol', () => S, busy.hour < 16.2 ? 'Last run, folks. No hurry.' : 'That’s us closing up behind you. Take your time.', { name: 'Ski patrol', aside: true, stay: 4 }) });
  traffic.tick(dt, S, busy.hour, scenery.folks, mode === 'free' && (phase === 'ride' || phase === 'door')); for (const r of traffic.close) if (r.speed > 2) spray.from(r, dt, now, .3);
  { const w = here.world, s = state ?? {}; busy.month ??= new Date().getMonth(); wild.tick(dt, now, S, way, cam.position, { alt: s.alt ?? 30, month: busy.month, temp: w.temp ?? -5, wind: w.gust ?? 0, wet: clamp(Math.max(s.snow || 0, s.rain || 0)) }, { folks: scenery.folks, beasts: !timed(mode) }); }
  guitar.tick(radio.on || paused || !live && phase !== 'door' ? 0 : (busy.eve ?? 0) * clamp(1.15 - Math.hypot(S.x - PIT.x, S.z - PIT.z) / 60) * (1 - life.hush), state ?? {}); if (live) together.tick(dt, S);
  if (now - busy.at < .5 && now > busy.at) return; busy.at = now; busy.hour = hour(Date.now(), HOME.tz); const e = evening(state?.alt ?? 90, busy.hour); if (busy.eve === null || (e > .25) !== (busy.eve > .25)) { for (const f of scenery.folks) if (f.evening) f.taken = e <= .25; life.group.hide(); } busy.eve = e;
  lifts.wind(here.world.gust, STOP, L => exposed(G.map.lifts[L.i], G.height), life.busy?.L); if (!live) return; const f = finds.near(S); if (f && book.find(f.id, day)) met(`find-${f.id}`, f.name);
  const l = together.line, box = $('pact'); box.hidden = !l; if (l) { const [a, b] = box.children; if (a.textContent !== l[0]) a.textContent = l[0]; if (b.textContent !== l[1]) b.textContent = l[1]; }
}
// ---- What has been ridden, how the last run went, and what Amos asked for
let book, asks, areas, paths; const outing = new Outing(), GIFTS = { scarf: 1, antlers: 3 }, /** What has been said about each request, and the trails covered today */ said = { day: 0, asked: new Set(), thanked: new Set(), trails: new Set() };
/** Once a day, from the weather as it is */
function plan() {
  if (!asks || day !== today()) return; const p = packed(), w = here.world, up = trails.map((t, i) => ({ i, rate: t.rate, fresh: book.ridden(t.name) === undefined })).filter(({ i }) => trails[i].name && !trails[i].back && trails[i].len > 250);
  asks.set(day, { temp: isFinite(w.temp) ? w.temp : null, wind: (w.wind || 0) * 3.6, night: (state?.alt ?? 0) < -4, clear: (state?.cloud ?? 1) < .5, fresh: p.fresh }, up, G.map.lifts.map((l, i) => i).filter(i => G.map.lifts[i].kind !== 'carpet' && !lifts.all[i].hold)); if (said.day !== day) { Object.assign(said, { day, asked: new Set(), thanked: new Set(asks.list.filter(q => q.done).map(q => q.k)), trails: new Set() }); }
}
/** Into the log, a little at a time, so that closing the page loses next to nothing */
function bank(runs = 0) { if (!book || mode !== 'free' && !runs) return; const m = outing.owed(), p = outing.powder - (outing.powdered || 0); outing.powdered = outing.powder; if (m) { book.bank(m, runs, day); asks.add('drop', m); } if (p > 0) asks.add('powder', p); }
function follow(dt) {
  if (life.busy || mode !== 'free') return; const [L, far] = lifts.nearest(S.x, S.z), bottom = far < 90 || far < 280 && S.y < G.height(L.ax, L.az) + 3, i = S.trail, t = trails[i], riding = !(S.foot > .5) && !(S.parked > .5) && S.speed > 1; if (S.boost > 0 || S.speed > 6) shut();
  if (riding && t?.name && S.out < 2) { const name = book.on(i, S.at, day), had = (outing.tenths ??= new Map()).get(i) ?? new Set(); outing.tenths.set(i, had); had.add(Math.floor(S.at / t.len * 10)); if (name) outing.fresh.push(name); if (had.size >= ENOUGH && !had.done) { had.done = true; if (!outing.ways.includes(t.name)) outing.ways.push(t.name); asks.add('trail', 1, t.name); if (t.glade) asks.add('glade'); if (!said.trails.has(t.name)) { said.trails.add(t.name); asks.add('trails'); } } }
  for (const n of areas.ride(S.x, S.y, S.z, riding)) { if (!outing.ways.includes(n)) outing.ways.push(n); if (book.find(n, day, 't')) { outing.opened = n; call(n, 'New area', true, 3000); sound.hit(9); } }
  { const n = riding && paths.ski(S.x, S.z); if (n) { if (!outing.ways.includes(n)) outing.ways.push(n); if (book.find(n, day, 't')) { call(n, `New Nordic trail, ${book.skied} of ${book.paths.length}`, true, 3000); sound.hit(9); } } }
  if (S.foot > .5 && Math.hypot(S.x, S.z) < 25) asks.add('summit'); if (outing.tick(dt, S, bottom)) wrapup(); else if (outing.down - outing.banked > 150) bank();
}
/** The end of a run: what it came to, beside the rider, until they move off or a little while has gone by */
function wrapup() {
  if (!outing.worth) { bank(); return outing.start(); } bank(1); if (life.group.with.length) asks.add('down'); const o = outing, rows = o.rows(); if (o.fresh.length) rows[o.fresh.length > 1 ? 'New trails' : 'New trail'] = o.fresh.length > 2 ? o.fresh.length : o.fresh.join(', '); if (o.fresh.length) rows['Trails ridden'] = `${book.count} of ${book.names.size}`; if (o.opened) { rows['New area'] = o.opened; rows['Areas ridden'] = `${book.roamed} of ${book.areas.length}`; }
  $('run').firstChild.textContent = o.title; list($('run').lastChild, rows); $('run').classList.add('on'); $('tips').classList.add('gone'); sound.hit(9); clearTimeout(shut.wait); shut.wait = setTimeout(shut, 11e3); outing.start(); outing.tenths = null; outing.opened = ''; outing.powdered = 0; areas.reset();
}
function shut() { $('run').classList.remove('on'); }
const list = (dl, rows) => dl.replaceChildren(...Object.entries(rows).map(([k, x]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = x; d.append(a, b); return d; }));
function call(text, small, minor, ms = 1900) { const d = document.createElement('div'), box = $('calls'); d.textContent = text; if (minor) d.className = 'minor'; if (small) { const s = document.createElement('small'); s.textContent = small; d.append(s); } while (box.children.length > 2) box.firstChild.remove(); d.style.animationDuration = `${ms}ms`; box.append(d); setTimeout(() => d.remove(), ms); }
function trickName(spins, flips, grab, rail) {
  const p = [], n = Math.abs(flips); if (n) p.push((n > 1 ? ['', '', 'Double ', 'Triple '][n] || n + '× ' : '') + (flips > 0 ? 'backflip' : 'frontflip')); if (spins) p.push(String(Math.abs(spins) * 180)); if (grab) p.push(GRABS[kit][grab]); if (rail) p.push(`Rail ${Math.round(rail)} m`); const s = p.join(' ') || 'Air'; return s[0].toUpperCase() + s.slice(1);
}
/** Boost saved up: what is there now, what was just added, and what is being spent */
const boost = {
  reset() { this.m = this.white = this.trail = S?.meter ?? 0; this.sum = 0; this.wait = 0; this.draw(false); },
  tick(m, dt, using, asked) {
    const d = m - this.m; this.m = m; if (d > 5e-4) { if (this.wait <= 0) { this.sum = 0; this.white = Math.min(this.white, m - d); } this.sum += d; this.wait = 1.1; } if (d < 0) { this.sum = 0; this.wait = Math.min(this.wait, 0); }
    if ((this.wait -= dt) <= 0) this.white += (m - this.white) * ease(dt, .12); this.white = Math.min(this.white, m); this.trail = Math.max(m, this.trail - Math.max(.10, (this.trail - m) * 2.2) * dt); this.draw(using, asked);
  },
  draw(using, asked) {
    const m = this.m, box = $('boost'), pc = Math.round(m * 100), put = (e, x) => { if (e.textContent !== x) e.textContent = x; }, wide = (id, v) => { $(id).style.transform = `scaleX(${v.toFixed(4)})`; };
    wide('b-was', this.trail); wide('b-new', m); wide('b-now', this.white); put($('b-pct'), `${pc}%`); put($('b-gain'), this.wait > 0 && this.sum >= .005 ? `+${Math.max(1, Math.round(this.sum * 100))}%` : ''); $('t-boost').style.setProperty('--m', m.toFixed(3)); put($('t-pct'), `${pc}%`);
    for (const e of [box, $('t-boost')]) { e.classList.toggle('on', !!using); e.classList.toggle('full', m > .995); e.classList.toggle('none', m < .005); e.classList.toggle('dry', !!asked && m < .005); }
  },
};
/** The mark for a lift: two seats on a rope */
function chair() { const c = document.createElement('canvas'); c.width = 44; c.height = 48; c.className = 'mark'; const g = c.getContext('2d'); g.fillStyle = '#c01f2e'; g.beginPath(); g.roundRect(3, 5, 38, 38, 9); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3.2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(9, 15); g.lineTo(35, 11); g.moveTo(22, 13); g.lineTo(22, 22); g.moveTo(13, 35); g.lineTo(13, 22); g.lineTo(31, 22); g.lineTo(31, 35); g.moveTo(13, 31); g.lineTo(31, 31); g.stroke(); return c; }
/** On a lift, which one, and how long is left. Otherwise the trail underfoot and how hard it is, always in sight. Off the trails, the nearest one and how far. Tapping it opens the map. */
const where = { area: -1, way: -1, on: -2, was: -2, wait: 0, text: '', reset() { this.area = this.way = -1; this.on = this.was = -2; this.wait = 0; this.text = ''; }, tick(dt) {
  const b = life.busy; if (b?.kind === 'lift') { const { L } = b, s = b.left > 90 ? `${Math.round(b.left / 60)} min` : `${Math.max(1, Math.round(b.left / 10)) * 10} s`, more = `${sort(L)} · ${count(G.height(L.ax, L.az))} to ${count(G.height(L.bx, L.bz))} m · ${s} left`; if (b.done || this.text === more) return; this.text = more; this.put(chair(), L.name, more); return; }
  const i = S.trail; if (i < 0 || !trails[i]) return; if (i !== this.was) { this.was = i; this.wait = this.on < 0 ? 0 : .45; } if (i !== this.on && (this.wait -= dt) <= 0) this.on = i; if (i !== this.on) return;
  const off = S.out > (this.off ? 3 : 9), hard = RATES[RATE[trails[i].rate]], more = off ? `${hard} · ${count(Math.max(1, Math.round(S.out / 10)) * 10)} m away` : hard; this.off = off; if (!off && S.out < 2 && trails[i].name && run && !run.ways.includes(trails[i].name)) run.ways.push(trails[i].name);
  const way = off && paths.near(S.x, S.z, Math.min(S.out, 400)); this.way = way && way.out < 9 ? paths.list.findIndex(t => t.name === way.piece.name) : -1; if (way && (way.out < 9 || !areas.at(S.x, S.z).length)) { const { name, rate } = way.piece, far = `Nordic, ${RATES[RATE[rate]].toLowerCase()}${way.out < 9 ? '' : ` · ${Math.round(way.out / 10) * 10} m away`}`; if (this.text !== name + far) { this.text = name + far; this.put(sign(-1, rate), name || 'Nordic trail', far); } return; }
  const open = off && areas.at(S.x, S.z)[0]; this.area = open ? areas.list.indexOf(open) : -1; if (open) { if (this.text !== open.name) { this.text = open.name; this.put(sign(-1, open.rate), open.name, RATES[RATE[open.rate]]); } return; }
  if (this.text === i + more) return; this.text = i + more; this.put(sign(i), faceName(i), more);
}, put(mark, name, more) { const s = document.createElement('small'); s.textContent = more; $('trail').replaceChildren(mark, document.createTextNode(name), s); } };
/** On until it is turned off, which can be done from anywhere */
const radio = new Radio((...a) => call(...a, true), on => { $('tuner').hidden = $('radio-set').hidden = !on; }); $('tuner').onclick = $('b-radio').onclick = () => { document.activeElement?.blur?.(); radio.stop(); if (paused) $('b-on').focus({ focusVisible: false }); };
$('trail').onclick = () => { $('trail').blur(); chart.open(); };
const plus = n => mode === 'free' ? '' : ` +${n}`;
function happen([what, a, b, c, d, e, f, g, h]) {
  const mine = phase === 'ride'; if (what === 'land') { spray.burst(S, a, now); jolt = Math.max(jolt, a); } if (what === 'crash') { spray.burst(S, 1, now); jolt = 1.3; life.crash = now; } if (what === 'brush') { if (S.snow > .3 && e < 2) spray.shed(a, b, c, d, S.snow, now); if (mine) sound.hit(15, clamp(f / 25)); } if (!mine) { if (what === 'note') notes.take(a); if (phase === 'door') { if (what === 'land') sound.hit(2, a); if (what === 'crash') sound.hit(4); } if (show.on) show.hear(what, a, b, c, d, f, g, h); return; }
  if (what === 'note') { caught(a); sound.hit(0, b, c, d); notes.take(a); input.rumble(0, .25, 40); }
  if (what === 'jump') sound.hit(1, a); if (what === 'land') { sound.hit(2, a, c, +(Math.abs(d) < .11)); input.rumble(a, a * .6, 90 + 120 * a); }
  if (what === 'trick') { const name = trickName(a, b, c, d); if (!run.top || g * h > run.top.v) run.top = { name, v: g * h }; life.trick = [name, now]; if (g * h > (outing.best || 0)) { outing.best = g * h; outing.trick = name; } if (Math.abs(b) >= 1) together.flip(); call(name, mode === 'free' ? (f ? 'On the beat' : '') : `+${count(g)}${h > 1 ? ` × ${h}` : ''}${f ? ', on the beat' : ''}${e < .5 ? ', rough landing' : ''}`); sound.hit(3, g, h, f); }
  if (what === 'smash') { const o = life.broke(a); if (o) { sound.hit(15, .9); input.rumble(.4, .4, 80); call(`${G.snow(o.x, o.z) > .5 ? 'Snowman' : 'Hay bale'}${plus(b)}`, '', true); } }
  if (what === 'bump') { sound.hit(16, .10 + .12 * b, 1); input.rumble(.12 + .2 * b, .1, 45); } if (what === 'bumps' && !timed(mode)) { if (a > (run.bumps || 0)) run.bumps = a; outing.bumps = Math.max(outing.bumps, a); asks.add('moguls', a); call('Moguls', `${a} turns`, true); }
  if (what === 'crash') { sound.hit(4); call('Crash'); input.rumble(1, 1, 320); } if (what === 'railOn') { sound.hit(5, a); input.rumble(.2, .5, 120); } if (what === 'near') { sound.hit(6, 0, S.lean); call(`Near miss${plus(a)}`, '', true); } if (what === 'phrase') { sound.hit(9); call(`Whole tune${plus(a)}`, '', true); }
  if (what === 'split') { run.splits[a] = b; const o = run.best?.splits?.[a]; if (timed(mode)) call(clock(b), o ? `${b < o ? '−' : '+'}${Math.abs(b - o).toFixed(2)}` : '', true); } if (what === 'finish') { sound.hit(7); finish(); } if (what === 'foot') { sound.hit(15, .15); if (a) { off = true; tips('walk'); } else $('tips').classList.add('gone'); }
}
/** Three, two, one, on the beat when there is one */
function counting(dt) {
  const b = sound.ctx?.state === 'running' ? sound.beat : 9; let tick = false; run.wait -= dt;
  if (b !== 9 && sound.len) { const L = sound.len, y = b + sound.latency + .07, x = y > L / 2 ? y - L : y; tick = run.prev !== null && run.prev < 0 && x >= 0 && x < L / 4 && run.wait < .5; run.prev = x; if (tick) run.wait = .3; } else if (run.wait <= 0) { tick = true; run.wait = .8; }
  if (!tick) return; if (run.n > 0) { $('count').textContent = run.n; sound.hit(8, 0); run.n--; } else { $('count').textContent = ''; sound.hit(8, 1); phase = 'ride'; G.go(); }
}

// ---- Camera: rides along the slope, not at a height above the rider, so the way ahead stays in sight on steep ground
const VIEWS = [{ name: 'Standard', back: 5.4, up: 2.75, ahead: 1 }, { name: 'High', back: 9.5, up: 5.4, ahead: 1.25 }, { name: 'Close', back: 3.7, up: 1.75, ahead: .8 }];
let view = Math.max(0, VIEWS.findIndex(x => x.name === save.get('view')));
function see(i) { view = i; save.put('view', VIEWS[view].name); }
input.sense = save.get('sense', 1); input.back = save.get('back', 0);
function change() { if (phase !== 'ride' && phase !== 'count' || paused || calm()) return; see((view + 1) % VIEWS.length); call(`${VIEWS[view].name} view`, '', true); }
const eye = new Vector3(), aim = new Vector3(), v = new Vector3(), t = new Vector3(), w = new Vector3(), to = new Vector3(), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI; let jolt = 0, fov = 60, orbit = 0, way = 0, near = 0, idle = 0, /** How fast `way` is turning, how much of the view's turn has been made, and how fast the rider is rising */ wayv = 0, turned = 0, rise = 0; const step = new Vector3(), was = new Vector3(); /** On foot: how far the view trails behind, how much closer it has come to clear the snow, and which way it last faced */ const lag = new Vector3(), lagged = new Vector3(); let arm = 1, faced = 0, duck = 0;
/** Round the rider, by an angle */
const spin = (p, a) => { const s = Math.sin(a), c = Math.cos(a), x = p.x - S.x, z = p.z - S.z; p.x = S.x + x * c - z * s; p.z = S.z + x * s + z * c; };
/** Stopped, on foot, sitting or being carried: the view is the player's to turn */
const calm = () => phase === 'ride' && (S.foot > .5 || S.parked > .5 || !!life.busy);
function look(dt, jump) {
  v.set(S.vx, S.vy, S.vz); const sp = v.length(), free = calm(), flat = Math.hypot(S.vx, S.vz), scope = life.busy?.kind === 'scope' ? life.busy : null, inside = life.busy?.kind === 'hall' ? life.busy : null; input.gaze(dt); const up = life.busy?.kind === 'lift';
  // How far the rider has really been moved since the last picture. The camera goes exactly as far, so nothing shakes between them. Bumps are left out of it.
  step.set(S.x, S.y, S.z).sub(was); was.set(S.x, S.y, S.z); if (jump || step.lengthSq() > 25) { step.set(0, 0, 0); rise = 0; } if (!up && dt > 0) { rise += (step.y / dt - rise) * ease(dt, .10); step.y = rise * dt; } near += ((free ? 1 : 0) - near) * (jump ? 1 : ease(dt, .45)); me.visible = !scope && !inside;
  if (jump && life.busy?.kind !== 'lift') way = flat > 1 ? Math.atan2(S.vx, -S.vz) : Math.atan2(S.fx, -S.fz); else if (!free && flat > 2 && !(S.down > 0)) { const k = input.looking ? 4.5 : 8.5; wayv += (wrap(Math.atan2(S.vx, -S.vz) - way) * k - 2 * wayv) * k * dt; way = wrap(way + wayv * dt); } else if (!up) wayv *= Math.exp(-dt / .15); if (jump) wayv = 0;
  // On a lift the view is behind while getting on and off, and comes round to the front in between, to look back down the mountain. Turned by the player it stays where it is put until the top.
  if (up && !jump) { const b = life.busy, top = b.left < 9 || b.done, still = performance.now() - input.looked, led = top ? still > 2500 : input.looked < b.began, to = top || !(b.s > (b.L.fast ? 30 : 14)) || !b.guest && !scenery.guest ? b.line : b.line + Math.PI - .42, k = top ? 1.5 : .8; led ? wayv += (clamp(wrap(to - way), -1.1, 1.1) * k - 2 * wayv) * k * dt : wayv *= Math.exp(-dt / .15); way = wrap(way + wayv * dt); }
  if (free) { // turning the view turns which way is forward, and walking slowly brings it round behind
    way = wrap(way + input.turn); input.turn = 0; const still = performance.now() - input.looked, f = life.eyes; if (f && (!talk.speaking(f) || Math.hypot(f.x - S.x, f.z - S.z) > 6)) life.eyes = null; if (life.eyes && still > 900 && sp < .5 && !scope) { const a = wrap(Math.atan2(f.x - S.x, -(f.z - S.z)) - way); way += wrap(a + (a > 0 ? -.62 : .62)) * ease(dt, .55); } else if (S.foot > .5 && sp > .6 && still > 900) { const d = wrap(Math.atan2(S.vx, -S.vz) - way); way += d * ease(dt, 1.5) * Math.max(0, Math.cos(d * .5) - .25) * Math.min(1, (still - 900) / 900); } else if (life.busy?.kind === 'still') { if (still > 9000 && !sky.gentle) way += wrap(life.busy.yaw + .34 * Math.sin(life.busy.ran * .042) - way) * ease(dt, 7); } else if (!scope && life.busy?.kind !== 'lift' && sp < .3 && still > 7000 && idle > 7) way += dt * .045; }
  // It sets off and pulls up a little after the walker does, more so up and down
  lagged.copy(lag); if (!free || up || jump || scope) lag.set(0, 0, 0); else { lag.sub(step); lag.x *= Math.exp(-dt / .11); lag.z *= Math.exp(-dt / .11); lag.y *= Math.exp(-dt / .17); lag.clampLength(0, 1.6); } lagged.subVectors(lag, lagged);
  idle = free && sp < .3 ? idle + dt : 0; const wide = canvas.clientWidth / canvas.clientHeight, cine = phase === 'door' || phase === 'done', reel = show.on && show.staged ? film.shoot(S, way, dt, wide > 1, w, t) : null, land = (a, b) => G.height(a, b);
  if (reel) { // watching
    jump ||= reel.cut; if (!jump && !reel.fixed) eye.addScaledVector(v, dt); eye.lerp(w, jump || reel.fixed ? 1 : ease(dt, .22)); eye.y = Math.max(eye.y, land(eye.x, eye.z) + .55); w.copy(t);
  } else if (inside) { // looking about from where you stand
    way = wrap(way + input.turn); input.turn = 0; const f = clamp(-input.tilt * 1.1, -.9, .9); eye.set(inside.x, inside.y, inside.z); w.set(eye.x + Math.sin(way) * Math.cos(f) * 10, eye.y + Math.sin(f) * 10, eye.z - Math.cos(way) * Math.cos(f) * 10); if (jump) aim.copy(w);
  } else if (scope) {
    const b = scope; w.set(b.at.x, b.at.y, b.at.z).addScaledVector(b.dir, .75); eye.lerp(w, jump ? 1 : ease(dt, .08)); w.copy(eye).addScaledVector(b.dir, 60);
  } else if (free) {
    const pair = up && scenery.guest, on = pair ? life.busy.set * life.busy.set * (3 - 2 * life.busy.set) : 0, px = S.x + lag.x + (pair ? (pair.x - S.x) / 2 * on : 0), pz = S.z + lag.z + (pair ? (pair.z - S.z) / 2 * on : 0), mix = (a, b) => a + (b - a) * on; /* `on`: how far the view has gone from one of you to both */
    // Round whoever has stopped, near or low enough to look up past them at the sky
    const k = input.tilt, f = .20 + (k > 0 ? k * 1.0 : k * 1.15), sat = life.busy?.kind === 'still' ? life.busy : null, R = pair ? mix(4.3, wide > 1 ? 3.9 : 5) : sat ? 4.4 + 1.1 * life.deep : 4.3, c = Math.cos(f), side = mix(.55, wide > 1 ? .7 : 0); to.set(Math.sin(way), 0, -Math.cos(way)); const cx = px - to.z * side, cz = pz + to.x * side, cy = S.y + lag.y + (life.busy?.kind === 'sit' ? 1.05 : sat ? .72 : 1.45); w.set(cx - to.x * c * R, cy + Math.sin(f) * R, cz - to.z * c * R);
    // Where the snow is in the way it comes closer, at once, and goes back out in its own time. Lying or sitting to look at the sky it only stays above the snow.
    let room = 1; if (!sat && !up) { const over = k => cy + (w.y - cy) * k - land(cx + (w.x - cx) * k, cz + (w.z - cz) * k) - .38; let k = .5; while (k < 1 && over(k) > 0) k += .1; if (k < 1.05 && over(Math.min(1, k)) < 0) { let a = k - .1, b = k; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (over(m) > 0) a = m; else b = m; } room = Math.max(.45, Math.min(1, a)); } } arm += (room - arm) * (jump ? 1 : ease(dt, room < arm ? .07 : .40)); w.set(cx + (w.x - cx) * arm, cy + (w.y - cy) * arm, cz + (w.z - cz) * arm);
    const low = Math.max(land(w.x, w.z), sat || pair ? land((w.x + cx) / 2, (w.z + cz) / 2) - .2 : -1e9) + .38; w.y = Math.max(w.y, low); if (!jump) { eye.add(step).add(lagged); aim.add(lagged); const by = wrap(way - faced); spin(eye, by); spin(aim, by); }
    eye.lerp(w, jump ? 1 : ease(dt, Math.max(1e-4, (.05 + .22 * (1 - near)) * (1 - on)))); eye.y = Math.max(eye.y, land(eye.x, eye.z) + .35); w.set(eye.x + to.x * c * R, eye.y - Math.sin(f) * R, eye.z + to.z * c * R);
  } else if (cine) {
    orbit += dt * .10; const a = phase === 'door' ? 2.5 + Math.sin(orbit * .9) * .55 : orbit * 2 + 2.6, r = (phase === 'door' ? 5.2 : 7) * (wide > 1 ? 1 : 1.15); w.set(S.x + Math.sin(a) * r, 0, S.z + Math.cos(a) * r); w.y = Math.max(land(w.x, w.z) + .75, S.y - .6);
    if (!jump) eye.addScaledVector(v, dt); eye.lerp(w, jump ? 1 : ease(dt, .5)); eye.y = Math.max(eye.y, land(eye.x, eye.z) + .7);
    w.set(S.x, S.y + 1, S.z); if (wide > 1) { v.set(eye.x - S.x, 0, eye.z - S.z).normalize(); w.x += v.z * -1.7; w.z += v.x * 1.7; } else w.y -= 1.75;
  } else {
    const V = VIEWS[view], a = way + input.turn, k = input.tilt, back = V.back + sp * .028 + (S.air ? .7 : 0), up = V.up * (1 + Math.max(0, k) * 1.9 + Math.min(0, k) * .45) - S.crouch * .2 - S.tuck * .12; to.set(Math.sin(a), 0, -Math.cos(a));
    w.set(S.x - to.x * back, 0, S.z - to.z * back); w.y = Math.max((land(w.x, w.z) + land(w.x + to.x * 1.6, w.z + to.z * 1.6) - (S.air ? 9 : 0)) / 2 + up, S.y + up * (S.air ? 1 : .55));
    // Turned by the player it swings round the rider at once, keeping its distance. Everything else is followed a moment late, up and down latest.
    if (!jump) { const by = wrap(input.turn - turned); eye.add(step); spin(eye, by); spin(aim, by); } const y0 = eye.y; eye.lerp(w, jump ? 1 : ease(dt, .13)); if (!jump) eye.y = y0 + (w.y - y0) * ease(dt, .17);
    // Over anything between here and the rider
    const chest = S.y + 1, low = Math.max(land(eye.x, eye.z) + 1.1, chest + (land((eye.x + S.x) / 2, (eye.z + S.z) / 2) + .5 - chest) * 2); if (eye.y < low) eye.y = Math.max(jump ? low : eye.y + (low - eye.y) * ease(dt, .06), low - .5);
    // Look at the ground some way ahead, averaged so bumps don't nod the view
    const A = Math.min(22, 11 + sp * .32) * V.ahead; let y = 0; for (const m of [.6, 1, 1.4]) y += land(S.x + to.x * A * m, S.z + to.z * A * m) / 3; const rise = Math.atan2(S.y + 1 - eye.y, back) - .13; w.set(S.x + to.x * A, Math.max(y + 1.1, eye.y + Math.tan(rise) * (back + A)) - Math.min(0, k) * A * .42 - Math.max(0, k) * A * .25, S.z + to.z * A); // and keep the rider below the upper third
  }
  if (village && !cine && !reel && !scope && !inside && life.busy?.kind !== 'lift') { const k = village.clear(S, eye); if (k < 1) { eye.x = S.x + (eye.x - S.x) * k; eye.z = S.z + (eye.z - S.z) * k; eye.y = Math.max(eye.y, land(eye.x, eye.z) + .5, S.y + 1.2); } }
  faced = way; turned = input.turn; if (!jump) aim.add(step); aim.lerp(w, jump || inside ? 1 : ease(dt, reel ? .10 : scope ? .02 : free ? .04 + .16 * (1 - near) : cine ? .09 : .15));
  jolt *= Math.exp(-dt / .16); const shake = (jolt * .10 + clamp((sp - 24) / 40) * .018 + S.boost * .016) * (cine || scope ? 0 : 1), n = (a, b) => Math.sin(now * a) * Math.sin(now * b + a); cam.position.set(eye.x + n(47, 31) * shake, eye.y + n(53, 37) * shake - jolt * .10 * (cine ? 0 : 1), eye.z + n(41, 29) * shake);
  { const to = lifts && !cine && !reel && !scope && !inside ? Math.max(0, eye.y - (up ? lifts.over(life.busy.L, eye.x, eye.z) : lifts.roof(eye.x, eye.z)) + .3) : 0; duck += (to - duck) * (jump ? 1 : ease(dt, to > duck ? .06 : .5)); cam.position.y -= duck; } // under the rope, and the house at either end of a lift
  cam.up.set(0, 1, 0); cam.lookAt(aim); if (!cine && !free) cam.rotateZ(-S.lean * .05); const lens = reel ? reel.lens : scope ? 48 + (scope.list[scope.i].fov - 48) * (1 - (1 - scope.zoom) ** 3) : cine ? 44 : free ? 56 - 5 * life.deep : 58 + Math.min(15, sp * .40) + S.boost * 8 + S.tuck * 2; fov += (lens - fov) * (jump ? 1 : ease(dt, scope ? .10 : .28)); cam.fov = wide > 1 || scope ? fov : Math.min(86, fov * 1.14); cam.aspect = wide; cam.updateProjectionMatrix();
}

// ---- Every frame
const log = { t: [], make: 0, js: 0 };
/** What the telescope is on, while someone looks through it. It is a still picture, so it is drawn as sharp as can be, however well the frames keep up. */
const glass = () => life?.busy?.kind === 'scope' ? life.busy : null;
function size() { const w = canvas.clientWidth, h = canvas.clientHeight, d = glass() ? Math.max(Math.min(devicePixelRatio || 1, LEAN ? 2.4 : 2), LEAN ? 1 : 2) : Math.min(devicePixelRatio || 1, 2) * q; if (gl.getPixelRatio() !== d || gl.w !== w || gl.h !== h) { gl.setPixelRatio(d); gl.setSize(gl.w = w, gl.h = h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } }
// A phone starts a step down from its sharpest, where nobody can tell, and remembers what it could keep up with
const pace = new Pace(/* a bad day for the phone is not every day */ Math.max(LEAN ? .74 : .6, Number((() => { try { return localStorage.getItem('sugarloaf:sharp'); } catch { return 0; } })()) || (LEAN ? .8 : 1)), LEAN ? .88 : 1); q = pace.q;
function adapt(ms) { if (pace.add(ms)) { q = pace.q; try { localStorage.setItem('sugarloaf:sharp', q.toFixed(3)); } catch { /* no room, or not allowed */ } } }
/** How much of what is underfoot is loose, as in ride.rs */
const soft = s => { const t = clamp(((s.deep || 0) - .03) / .23); return t * t * (3 - 2 * t); }; let told = 0, boosting = 0; const BASE = { free: 0, trial: .24, race: .34, tricks: .16 };
function tell() {
  if (now - told < .03 || !sound.node) return; told = now; const title = phase === 'door' && !show.on, on = (title || show.on || phase === 'ride' || phase === 'count' || (phase === 'done' && $('done').hidden)) && !paused, s = clamp(S.speed / 33), k = clamp(S.speed / 26) ** 1.5; const flow = phase === 'count' ? .2 : clamp(BASE[mode] + k * .44 + Math.min(.22, S.chain * .055) + S.boost * .18 + Math.min(.12, S.streak * .012)) * (radio.on || together.silent ? 0 : 1) * (1 - .8 * clamp(S.calm) * clamp(1.3 - S.speed / 14));
  sound.tell([on ? s : 0, on && !title ? flow : 0, S.air && S.airTime > .12 ? 1 : 0, clamp(S.slip / 6 * (1 - .7 * soft(S)) * (1 + .7 * packed().hard)), S.rail, S.boost, S.down > 0 ? 1 : 0, 1 - S.snow, S.lean, on ? 1 : 0, title || radio.on || together.silent ? 0 : 1, life.hush]); if (S.boost && !boosting && on && !title) sound.hit(10); boosting = S.boost;
}
/** Everything on screen fades while someone sits, and comes back when they touch anything */
let touched = 0; for (const n of ['pointerdown', 'pointermove', 'keydown', 'touchstart']) addEventListener(n, () => { touched = performance.now(); }, { passive: true, capture: true });
function stillness() { const x = life.timer, e = $('timer'), b = life.busy; if (e.textContent !== x) e.textContent = x; e.classList.toggle('on', !!x && phase === 'ride' && !paused); if (input.pushed) touched = performance.now(); body.classList.toggle('hush', b?.kind === 'still' && b.on && !paused && performance.now() - Math.max(touched, b.over ? b.mark - (b.ran - b.long) * 1000 : 0) > 4000); body.classList.toggle('sat', b?.kind === 'still'); }
let awake = null; const lock = async () => { try { awake = await navigator.wakeLock?.request('screen') ?? null; } catch {} };
/** Which way you look, on the compass, and the trails round you on the mini map, with the way you look at the top */
const gaze = new Vector3();
function guide() { if (!compass || phase !== 'ride' && phase !== 'count') return; cam.getWorldDirection(gaze); const h = Math.atan2(gaze.x, -gaze.z); compass.draw(bearing(gaze.x, gaze.z)); mini.draw({ x: S.x, z: S.z, face: Math.atan2(S.fx, -S.fz) }, h, S.out < 3 ? S.trail : -1, where.way >= 0 ? paths.list[where.way]?.name : ''); }
/** The mini map off, near or further, kept on this device: a phone starts with it off, a computer with it on */
function tiny(n) { mini.set(n); try { localStorage.setItem('sugarloaf:mini', mini.at); } catch {} }
$('mini').onclick = () => { $('mini').blur(); tiny(mini.at % (RANGES.length - 1) + 1); picks(); };
function hud(dt, asked) {
  $('speed').firstChild.textContent = Math.round(S.speed * 3.6); if (!paused) { boost.tick(S.meter, dt, S.boost > 0, asked); if (phase === 'ride' || phase === 'count') where.tick(dt); } guide(); const T = $('tally').children, left = `${count(Math.max(0, info.len - S.d) / 10) * 1 ? (Math.max(0, info.len - S.d) / 1000).toFixed(1) : '0.0'} km to go`, chain = S.chain > 1 ? ` × ${S.chain}` : '', set = (e, x) => { if (e.textContent !== x) e.textContent = x; };
  if (mode === 'race') { set(T[0], `${S.place} / 6`); set(T[1], clock(S.t)); } else if (mode === 'trial') { set(T[0], clock(S.t)); set(T[1], run?.best ? `Best ${clock(run.best.v)}` : `Gold ${clock(info.par * .93)}`); } else { set(T[0], count(S.score)); set(T[1], 'Score' + chain); }
  set(T[2], `${left}\nNotes ${S.got} of ${info.notes}`);
}
/** What the hands are doing while stopped, and presses made for the player by a button on screen */
function hands(i, dt) {
  // Off a lift the rider glides clear and stops, unless asked for something else first
  if (coast) { if (S.parked > .5 || S.foot > .5 || life.busy || Math.abs(i.steer) > .25 || Math.abs(i.pitch) > .25 || i.jump > .5 && !life.mute || i.boost > .5) coast = 0; else if ((coast = Math.max(.01, coast - dt)) < .02) i.brake = 1; }
  if (fake) { Object.assign(i, fake.with); if ((fake.left -= dt) <= 0) fake = null; } const jump = i.jump > .5; if (life.busy) { if (jump && !press) life.leave(); i.jump = 0; } else if (life.mute) { if (!jump) life.mute = false; i.jump = 0; } press = jump; if (off && i.pitch < .2) off = false; if (off) i.pitch = 0;
}
/** Buttons for what can be done right here */
function chips() {
  const box = $('chips'), on = phase === 'ride' && !paused, c = on ? life.chips(S, run.over) : []; if (on && run.over && !life.busy && S.speed < 8) { c.push({ key: 'R', pad: '⧉', label: 'Again', act: () => fade(begin) }); c.push({ key: 'N', pad: 'LB', label: 'Next trail', act: next }); } if (on && board.may) { c.push({ key: 'C', pad: 'LB', label: 'Lifts', act: () => board.open() }); c.push({ key: 'M', pad: '⧉', label: 'Trail map', act: () => chart.open() }); }
  const how = input.kind, sign = how + innerWidth + c.map(x => x.key + x.label).join(); if (chips.sign === sign) return; requestAnimationFrame(() => $('run').style.setProperty('--chips', (how === 'Touch' ? 0 : box.offsetHeight) + 'px')); chips.sign = sign; body.classList.toggle('choice', c.length > 0); box.classList.toggle('aloft', life.busy?.kind === 'lift'); box.replaceChildren(...c.map(x => { const b = document.createElement('button'); if (how !== 'Touch') { const k = document.createElement('kbd'); k.textContent = how === 'Keyboard' ? x.key : input.mark(x.pad); b.append(k); } b.append(x.label); b.onpointerdown = e => { e.stopPropagation(); x.hold?.(true); }; b.onclick = () => { b.blur(); x.act?.(); }; return b; }));
}
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { if (life) life.held = false; });
/** Every lift, nearest first. Choosing one goes to its foot and onto the next chair. */
const board = { get on() { return !$('lifts').hidden; }, get may() { return mode === 'free' && phase === 'ride' && !paused && !life.busy && S.down <= 0 && (S.foot > .5 || S.parked > .5 || S.calm > .3 && S.speed < 6); },
  open() {
    if (!this.may) return; paused = true; body.classList.add('still'); const far = L => Math.hypot(L.ax - S.x, L.az - S.z), d = m => m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
    $('lift-list').replaceChildren(...[...lifts.all].sort((a, b) => far(a) - far(b)).map(L => { const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'); n.textContent = L.name; s.textContent = facts(L, `${d(far(L))} away`, ...(L.hold ? ['Wind hold'] : [])); b.append(n, s); b.onclick = () => this.take(L); return b; }));
    $('lifts').hidden = false; $('lifts').scrollTop = 0; $('lift-list').firstChild.focus({ focusVisible: input.last !== 'Touch' });
  },
  close() { $('lifts').hidden = true; paused = false; body.classList.remove('still'); input.clear(); }, take(L) { this.close(); life.board(L); },
};
const facts = (L, ...more) => [`${count(G.height(L.ax, L.az))} to ${count(G.height(L.bx, L.bz))} m`, `${L.minutes} min`, ...more].join(' · ');
$('lifts-close').onclick = () => board.close();
/** The end of the ground that was measured closely, told a little before it is reached */
const rim = { near: false, tick() { const g = G.cover[0], far = (g.n - 1) * g.step, l = Math.min(S.x - g.x0, g.x0 + far - S.x, S.z - g.z0, g.z0 + far - S.z); if (l < 160 && !this.near) call('Edge of map', `${Math.max(10, Math.round((l - 40) / 10) * 10)} m`); this.near = l < (this.near ? 260 : 160); } };
const next = () => fade(() => { face = after(); chose(); load(); begin(); });
let fading = false, off = false; function fade(f) { if (fading) return false; fading = true; $('veil').classList.add('on'); setTimeout(() => { try { f(); } finally { $('veil').classList.remove('on'); fading = false; } }, params.has('still') ? 0 : 420); return true; }
const act = { radio, inside: b => { way = b.way; }, did: k => { if (mode === 'free' && phase === 'ride') asks.add(k); },
  /** What Amos has to say about today: thanks first, then what is next. Nothing, once it has all been said. */
  amos() {
    plan(); const l = asks.list, done = l.find(q => q.done && !said.thanked.has(q.k)); if (done) { said.thanked.add(done.k); for (const [k, words, name, what] of [['antlers', 'That’s three days you’ve helped me. You’d better have these. They’re spare.', 'Antlers', 'For the helmet'], ['scarf', 'That’s all three. Here. It’s my scarf, but for your board.', 'Scarf', `${KITS[kit]} pattern`]]) if (asks.days >= GIFTS[k] && !book.has(k, 'g')) { book.find(k, day, 'g'); life.later(1.2, () => call(name, what)); sound.hit(9); return words; } return done.thanks; }
    const next = l.find(q => !q.done && !said.asked.has(q.k)); if (!next) return ''; said.asked.add(next.k); return next.say;
  }, skins() { if (S.fit > 0) return; G.skins(S.skins < .5); call(S.skins < .5 ? 'Skins on' : 'Skins off', S.skins < .5 ? 'Grip to 28°' : '', true); sound.hit(14, 0); },
  env: () => ({ s: state, w: here.world, info, S, hill: hill(), tz: HOME.tz, sky: skyNow, kit, aurora, face }), call, fade, sees: p => { d3.set(p.x, p.y + 1, p.z).project(cam); return d3.z < 1 && Math.abs(d3.x) < 1.1 && Math.abs(d3.y) < 1.2; }, jolt: k => { jolt = Math.max(jolt, k); }, kit: swap, ride: () => { fake = { with: { jump: 1 }, left: .15 }; }, off: () => { fake = { with: { pitch: 1 }, left: 1.3 }; }, heard: h => save.put('heard', h), rival: id => { const r = field.at?.[id - 1] ?? S; return { x: r.x, y: r.y + 2.15, z: r.z }; },
  /** Off the lift and clear of it, sliding away with skis or board on. The same ride goes on. */
  top(L, { x, z }) { asks.add('lift', 1, L.name); { const c = special(busy.hour); if (c && Math.abs(busy.hour - (act.boarded ?? 99)) < .6) met(...c); } G.glide(x, z); G.renew(); notes.again(); scenery.again(); where.reset(); if (run) { run.over = false; run.tape = new Tape(); } coast = 1.1; call(L.name, `${count(G.height(L.bx, L.bz))} m`, true); }, alight: (L, v, at) => traffic.alight(L, v, at, S),
  offer: f => mode === 'free' && together.talk(f), bye: m => together.bye(m),
/** On the way to a lift, or already on it. `near`: nothing has jumped, so nor does the view. */
  aloft(near) { if (!life.busy.me.up) { act.boarded = busy.hour; wrapup(); } life.eyes = null; input.looked = -1e9; if (near) return; S = G.step(.02); way = life.busy.line; input.tilt = 0; me.pose(S, 1, true); look(1, true); ground.fill(cam.position, U.uSun.value); },
  /** What animals have to walk round, and what kind of country it is */
  around: () => ({ trees: trees.list.slice(0, (trees.count || 0) * 4), folks: scenery.folks, high: S.y > 1050 }), settled() { way = life.busy.yaw; input.tilt = -.02; input.looked = performance.now(); lock(); },
  shown(o) { const box = $('sight'); box.hidden = !o; if (o) { box.querySelector('b').textContent = o.name; list(box.querySelector('dl'), o.rows); } },
};
// A phone that starts to put the page away and then doesn't can leave it without frames, or without its graphics
let turn = 0, drawn = 0, gone = 0; const lapses = { frames: 0, graphics: 0 };
function frame(ms) { turn = requestAnimationFrame(frame); drawn = performance.now(); if (!params.has('still')) tick(ms); }
setInterval(() => { if (document.hidden || !drawn || performance.now() - drawn < 900) return; lapses.frames++; cancelAnimationFrame(turn); frame(performance.now()); }, 450);
canvas.addEventListener('webglcontextlost', () => { gone = ++lapses.graphics; setTimeout(() => { $('lost').hidden = !gone; }, 2500); }); canvas.addEventListener('webglcontextrestored', () => { gone = 0; $('lost').hidden = true; sunmap?.reset(); });
$('b-lost').onclick = () => location.reload();
function tick(ms, draw = true) {
  const raw = ms - (last || ms), dt = clamp(raw / 1000, 0, .05); last = ms; input.playing = (phase === 'ride' || phase === 'count') && !paused && !map?.on; const quiet = ready && S && calm(); input.walk = ready && S && phase === 'ride' && (S.foot > .5 || !!life.busy); input.stay = !!quiet; input.near = ready && phase === 'ride' && !input.walk ? life?.target?.length || 0 : 0; input.air = !!S?.air; input.speed = S?.speed ?? 0; input.eta = S?.eta ?? 9; input.over = phase === 'ride' && (!!run?.over || board.may); const i = input.read(dt); if (!ready || !S) return; if (map.on && input.last === 'Controller') map.point(input.push, dt, input.pull); const t0 = performance.now(); now = ms / 1000 % 3600;
  if (raw > 0 && raw < 1000) { log.t.push(raw); if (log.t.length > 600) log.t.shift(); if (!document.hidden && !map.on && !glass()) adapt(raw); } size(); U.uT.value = now; spray.material.uniforms.uNow.value = now; spray.material.uniforms.uH.value = gl.domElement.height * 1.0; const b = sound.beat; U.uBeat.value = b === 9 ? .3 : Math.exp(-3.2 * (b < 0 ? b + sound.len : b) / sound.len);
  radio.hush(paused || phase === 'door', dt); if (!paused && !gone) {
    if (phase === 'count') counting(dt); busy.brake = i.brake; life.hurry(i.boost > .5, dt); lifts.move(dt); life.carry(dt); if (phase === 'ride' && (!params.has('auto') || quiet)) { hands(i, dt); i.beat = b; i.view = way + input.turn; G.input(i); } else if (!show.on) G.auto(); S = G.step(dt); life.slide(S, dt); const ev = G.events(); if (phase === 'ride') { run.tape.add(S); if (S.air) run.air += dt; rim.tick(); follow(dt); hear(dt); } ev.forEach(happen);
    if (phase === 'door' && S.finished && !show.on) attract(); show.tick(dt); look(dt); me.pose(S, dt, true); notes.lean(S); track.add(S, now); spray.from(S, dt, now);
    const others = []; for (let k = 0; k < field.n; k++) { const r = G.rival(k); others.push(Object.assign(r, { id: k + 1 })); rivals[k].pose(r, dt); if (Math.hypot(r.x - S.x, r.z - S.z) < 60) spray.from(r, dt, now, .35); }
    if (run?.ghost && phase === 'ride') { const o = run.ghost.at(S.t); ghost.visible = !!o && !o.over && Math.hypot(o.x - S.x, o.z - S.z) > 1.2; if (o) ghost.pose(o, dt); }
    const along = life.group.tick(dt, S); for (const r of along) if (Math.hypot(r.x - S.x, r.z - S.z) < 60) spray.from(r, dt, now, .35);
    around(dt); amos.tick(dt, now, S); life.tick(dt, now, S, { live: phase === 'ride', over: !!run?.over, mode, rivals: others, view: way, tilt: input.tilt }); life.breathe(dt, i); if (life.busy?.kind === 'hall') { const r = hall.walk(life.busy, i, dt, way); way = r.way; if (r.out) life.leave(); } falling.visible = life.busy?.kind !== 'hall'; U.uLamp.value.w = (light.lamp || 0) * (1 - .9 * life.hush); field.at = others; if (state) falling.update(cam, state, dt);
  }
  tell(); const t1 = performance.now(); { const b = glass(), o = b?.list[b.i], far = o?.land && !o.none ? o : null; ground.glass(far && { dx: b.dir.x, dz: b.dir.z, fov: far.fov, wide: cam.aspect }, cam.fov); t.set(S.x, S.y, S.z); /* the trees are those round what is looked at */ if (far && far.dist > 620 && far.dist < 3300 && cam.fov < 20) t.set(b.at.x, b.at.y, b.at.z).addScaledVector(d3.set(b.dir.x, 0, b.dir.z).normalize(), far.dist - 200); } log.left = ground.update(cam.position, U.uSun.value, glass() ? 14 : phase === 'ride' ? 2.5 : 6); village.raise(cam.position, phase === 'ride' ? 2 : 8); if (village.shadows.length !== shade.n) shade(); cam.getWorldDirection(d3); trees.update(gl, t, d3, glass() ? 8 : 1.5); log.make = Math.max(log.make * .98, performance.now() - t1);
  scenery.update(now, gl.domElement.height); sight(cam); traffic.begin(cam); traffic.beside(scenery.guest); lifts.update(cam, gl.domElement.width, gl.domElement.height, (L, k, c) => traffic.seat(L, k, c)); traffic.end(); sky.update(gl.domElement.height); talk.update(paused ? 0 : dt, cam, v, gl.w, gl.h); chips(); stillness(); body.classList.toggle('calm', calm()); body.classList.toggle('walk', !!input.walk); gl.info.reset(); if (phase === 'ride' && !paused) outlook(); if (draw && !map.on) { sunmap.update(t.distanceToSquared(cam.position) > 1e5 ? t : cam.position, d3.setY(0).normalize(), trees.turn); picture.draw(scene, cam, glass() ? 1 : q, !!glass() && !LEAN); if (shot) { const { ok } = shot; shot = null; photo(gl.domElement).then(ok, () => ok(null)); } } log.js = log.js * .95 + (performance.now() - t0) * .05; if (phase !== 'door') hud(dt, i.boost > .5);
}
function data() {
  if ($('data').hidden) return; const s = [...log.t].sort((a, b) => a - b), at = p => s[Math.min(s.length - 1, s.length * p | 0)] || 0, mean = s.reduce((a, b) => a + b, 0) / (s.length || 1);
  list($('data').firstChild, { Trail: faceName(face), Elevation: S ? `${count(S.y)} m` : '', Jumps: info?.jumps, Rails: info?.rails, Trails: trails.length, Lifts: lifts?.all.length, Buildings: G?.map.buildings.length, Objects: info?.things, People: scenery?.people, 'Frames per second': (1000 / mean).toFixed(0), 'Frame time, median': at(.5).toFixed(1) + ' ms', 'Frame time, slowest 1%': at(.99).toFixed(1) + ' ms', 'Script per frame': log.js.toFixed(1) + ' ms', 'Terrain, longest': log.make.toFixed(1) + ' ms', Resolution: `${gl.domElement.width} × ${gl.domElement.height} (${Math.round(q * 100)}%)`, Triangles: gl.info.render.triangles.toLocaleString(), 'Draw calls': gl.info.render.calls, Input: input.last, Touches: input.fingers, 'Touches cancelled': input.lost, 'Graphics restarts': lapses.graphics, 'Frame restarts': lapses.frames, Controller: input.barred ? `Blocked (${input.barred})` : input.pad || 'None detected', Sound: sound.ctx?.state || 'Off', 'Sound delay': sound.ctx ? Math.round(sound.latency * 1000) + ' ms' : '–', Graphics: data.gpu ??= (() => { const g = gl.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL).replace(/^ANGLE \(|\)$/g, '') : 'Unknown'; })() });
}
setInterval(data, 500);

// ---- Moments: what was there to be met, kept with a picture of it
const watch = new Watch(), p3 = new Vector3(), d3 = new Vector3(), keeping = new Set(); let shot = null, looked = 0;
/** The next picture drawn, small enough to keep. Two Moments at once share it. */
function snap() { if (!shot) { shot = {}; shot.p = new Promise(ok => { shot.ok = ok; }); } return shot.p; }
async function photo(c) { const k = Math.min(1, 1000 / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); let b; for (const q of [.8, .66, .5]) { b = await new Promise(r => o.toBlob(r, 'image/jpeg', q)); if (b && b.size < 15e4) break; } return b && await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }); }
/** Whether this part of the sky is in the picture, with no mountain in front of it */
const insight = (az, alt) => facing(sky.toward(az, alt, d3));
function facing(d3) {
  cam.getWorldDirection(p3); if (p3.dot(d3) < .1) return false; p3.copy(cam.position).addScaledVector(d3, 1000).project(cam); if (Math.abs(p3.x) > .9 || Math.abs(p3.y) > .9) return false; const e = cam.position; for (let l = 10; l < 8000; l *= 1.3) if (G.height(e.x + d3.x * l, e.z + d3.z * l) > e.y + d3.y * l) return false; return true;
}
/** An animal that has come close, in the picture, with nobody in front of it */
function close(a) { if (!a.stayed || a.mood === 'flee') return false; p3.copy(a.position); p3.y += .35; p3.project(cam); return p3.z < 1 && Math.abs(p3.x) < .8 && Math.abs(p3.y) < .8 && !animals.veiled(a.position.x, a.position.z, cam.position.x, cam.position.z); }
const doing = () => { const w = life.group.with, own = life.busy?.kind === 'lift' && scenery.guest && !scenery.guest.own ? [] : w.map(m => m.p.name); return alone(!!own.length) + (own.length ? ` with ${names(own)}` : ''); }, alone = own => { const b = life.busy?.kind, g = own ? null : scenery.guest; return b === 'lift' ? `On ${life.busy.L.name}` + (g ? ` with ${talk.who(g.v).name}` : '') : b === 'still' ? 'Meditating' : b === 'sit' ? 'Sitting' : b === 'scope' ? 'At the telescope' : S.skins > .5 ? 'On skins' : S.foot > .5 ? S.speed > .3 ? 'Walking' : 'Standing' : S.parked > .5 ? 'Stopped' : S.skate > .5 ? 'Skating' : phase === 'count' ? 'At the start' : `Riding, ${Math.round(S.speed * 3.6)} km/h`; };
/** Where, when, and what it was like */
function record(id, kind, name) { const c = context({ ...act.env(), trick: null, crash: false }), m = skyNow?.moon; return { id, kind, name, at: Date.now(), hill: hill(), spot: trails[S.trail]?.name && S.out < 9 ? trails[S.trail].name : faceName(face), lat: here.world.lat, lon: here.world.lon, face, tz: HOME.tz, weather: weather().join(', '), moon: m ? m.alt > 0 ? `${Math.round(m.lit * 100)}% lit` : 'Below the horizon' : '', music: state?.beat ? `${c.key}, ${c.bpm} beats a minute` : '', doing: doing() }; }
async function met(kind, name) { const id = `${kind}_${here.world.lat}_${here.world.lon}_${today()}`; if (save.has(id) || keeping.has(id)) return; keeping.add(id); try { const m = record(id, kind, name); if (await save.add(m, await snap())) call(name, 'Kept in Moments', true, 3600); } finally { keeping.delete(id); } }
/** Twice a second. Lights in the sky count only where readings say so, not on the nights the game puts them on by itself. */
function outlook() {
  const t = performance.now(), dt = Math.min(1, (t - looked) / 1000); if (dt < .5 || !state || !here.peek) return; looked = t; const w = here.world, s = state, unix = Date.now() / 1000, a = here.peek(w, unix), b = here.peek(w, unix + 120); if (outlook.day !== today() || outlook.of !== w) { outlook.day = today(); outlook.of = w; let off = w.lon / 15 * 36e5; try { off = Date.parse(new Date().toLocaleString('sv', { timeZone: here.place?.tz }).replace(' ', 'T') + 'Z') - Date.now(); } catch {} outlook.corner = corner(outlook.day * 864e5 - off, (outlook.day + 1) * 864e5 - off, w.lat); }
  for (const o of watch.look(dt, { alt: a.alt, sunaz: a.sunaz, rising: b.alt > a.alt, climbs: b.moonalt > a.moonalt, moon: skyNow && { ...skyNow.moon, name: 'Moon' }, planets: skyNow?.planets, clear: s.cloud < .6 && s.haze < .6, aurora: isFinite(w.kp) ? s.aurora : 0, began: isFinite(w.temp) ? watch.weather(t / 1000, s) : null, corner: outlook.corner }, insight)) met(o.kind, o.name);
  for (const a of animals.list) { a.seen = close(a) ? (a.seen || 0) + dt : 0; if (a.seen > 2) met(a.name, a.name[0].toUpperCase() + a.name.slice(1)); }
  // One met out on the mountain is kept the first time for each kind. They are too common for every day.
  const eyed = new Set(); for (const a of wild.near(cam.position)) { p3.copy(a.at); p3.y += a.up; p3.project(cam); if (p3.z > 1 || Math.abs(p3.x) > .8 || Math.abs(p3.y) > .8 || save.moments.some(m => m.kind === a.kind) || !wild.plain(cam.position, a)) continue; eyed.add(a.kind); const s = (outlook.eyed?.get(a.kind) || 0) + dt; (outlook.eyed ??= new Map()).set(a.kind, s); if (s > 1) met(a.kind, a.name); } for (const k of outlook.eyed?.keys() ?? []) if (!eyed.has(k)) outlook.eyed.delete(k);
}
const album = new Album({
  save, rows: (dl, rows) => list(dl, rows), shut() { $('stop').hidden = !(paused || menuOpen); $('b-moments').focus({ focusVisible: input.last !== 'Touch' }); },
  /** The one in front of the player, chosen by them */
  async keep() { const m = record(`kept_${here.world.lat}_${here.world.lon}_${Date.now()}`, 'kept', faceName(face)); await save.add(m, await snap()); },
  /** Down the same trail as it is now */
  go(m) { opened ??= sound.open(); fade(() => { face = trails[m.face]?.name ? m.face : face; chose(); load(); start(); }); },
});
$('b-moments').onclick = () => { $('stop').hidden = true; album.open(phase === 'ride'); };
/** What another device has chosen or done since */
function resume() { kit = save.get('kit', SKIS); input.sense = save.get('sense', input.sense); input.back = save.get('back', input.back); view = Math.max(0, VIEWS.findIndex(x => x.name === save.get('view'))); for (const k in seen) seen[k] = Math.max(seen[k], save.get('seen')?.[k] || 0); if (life) { life.heard = { ...save.get('heard') }; me.put(wearing()); } }

// ---- Watching. Left alone for a while, the title clears, the music comes in, and someone on their best day rides one location after another until anything is touched.
const LEFT = 15e3, AWAKE = 18e5, film = new Film({
  height: (a, b) => G.height(a, b), blocks: bare => { /* after the trees, the list has a shadow for everyone standing about */ const o = []; for (let i = 0, l = trees.list; i < ((bare ? trees.wood : trees.count) || 0) * 4; i += 4) if (Math.abs(l[i] - S.x) < 75 && Math.abs(l[i + 1] - S.z) < 95) o.push([l[i], l[i + 1], .9]); for (const k of scenery.all) if (['crate', 'block', 'logs'].includes(k.kind) && Math.abs(k.z - S.z) < 95) o.push([k.x, k.z, Math.max(k.w, k.l) + .7]); return o; },
  line(d) { const q = G.spot(0, clamp(d, 0, info.len)); return { u: (q.z - q.lz) * -q.wx + (q.x - q.lx) * q.wz, w: q.half }; }, at: (d, u) => G.spot(0, clamp(d, 0, info.len), u),
});
/** Jumps by how far along the run they are, and how far right of its middle */
const ramps = () => { const way = Array.from({ length: Math.ceil(info.len / 4) }, (_, k) => ({ d: k * 4, ...G.spot(0, k * 4) })); return G.built(info).jumps.map(j => { let b = way[0], l = 1e9; for (const q of way) { const m = Math.hypot(q.x - j.x, q.z - j.z); if (m < l) { l = m; b = q; } } return { d: b.d, u: (j.x - b.x) * -b.wz + (j.z - b.z) * b.wx, len: j.len }; }); };
const show = {
  on: false, staged: false, since: 0, n: Math.floor(Math.random() * 9999), get heard() { return sound.ctx?.state === 'running' && !!sound.node; },
  tick(dt) {
    const t = performance.now(); if (phase !== 'door' || fading) return; if (!this.on) { if (ready && !menuOpen && !album.on && !map.on && !document.hidden && t - Math.max(touched, this.since) > LEFT) this.start(); return; }
    $('watch').classList.toggle('mute', !this.heard && !this.asked); if (awake && t - this.at > AWAKE) { awake.release?.().catch(() => {}); awake = null; } if (this.staged && S.finished && (this.over += dt) > 4.5) fade(() => { if (!this.on) return; face = after(); load(); });
  },
  start() { this.on = true; this.staged = this.asked = false; this.at = performance.now(); document.activeElement?.blur?.(); $('watch').lastChild.textContent = input.last === 'Touch' ? 'Tap for sound' : 'Press any key for sound'; body.classList.add('watch'); lock(); setTimeout(() => this.on && fade(() => this.on && this.stage()), 1500); },
  /** From the top. A few runs are tried out first, unseen, and the best of them is this one. */
  stage() { phase = 'door'; paused = false; dress('door'); clear(); field(0); ghost.visible = false; run = null; this.staged = true; this.over = 0; G.restart(kit, 0, 0); this.falls = G.ace(this.n++); marks(); G.go(); S = G.step(0); G.events(); film.begin(ramps()); look(0, true); ground.fill(cam.position, U.uSun.value); },
  hear(what, a, b, c, d, f, g, h) { if (what === 'note') sound.hit(0, b, c, d); if (what === 'jump') sound.hit(1, a); if (what === 'trick') sound.hit(3, g, h, f); if (what === 'railOn') sound.hit(5, a); if (what === 'phrase') sound.hit(9); if (what === 'finish') sound.hit(7); if (what === 'smash' && life.broke(a, true)) sound.hit(15, .9); },
  /** The first touch may be needed for sound. The next one, or the first if there was sound already, brings the title back. */
  press(heard = this.heard) { touched = performance.now(); if (!heard && !this.asked) { this.asked = true; opened ? sound.wake()?.catch(() => {}) : listen(); } else this.stop(); },
  stop() { if (!this.on) return; this.on = this.staged = false; this.since = touched = performance.now(); body.classList.remove('watch'); awake?.release?.().catch(() => {}); awake = null; look(0, true); picks(); line(); setTimeout(() => phase === 'door' && !menuOpen && $('go').focus({ focusVisible: false }), 80); },
};
$('watch').onpointerdown = () => { show.down = show.heard; }; $('watch').onclick = () => { show.press(show.down); show.down = undefined; };
addEventListener('keydown', e => { if (!show.on || e.metaKey || e.ctrlKey || e.altKey || /^(Shift|Control|Alt|Meta|CapsLock|Fn|F\d+$|Audio|Media|Dead|Unid)/.test(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { input.last = 'Keyboard'; show.press(); } }, true);

// ---- Buttons
/** Snow, wind and weather from the title on, where a browser allows sound that early. Phones wait for the first touch. */
const listen = async () => { if (opened || params.has('still')) return; opened = sound.open(); try { await opened; } catch { opened = null; return; } if (ready && !sound.node) sound.play(here.world); };
for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, listen, { capture: true });
async function early() { let free = false; try { const c = new AudioContext(); free = c.state === 'running' || await Promise.race([c.resume().then(() => true, () => false), new Promise(r => setTimeout(r, 900, false))]); c.close(); } catch {} if (free) listen(); }
async function start() {
  opened ??= sound.open(); sound.wake()?.catch(() => {}); let ok = true; try { await opened; } catch (e) { opened = null; ok = false; console.error(e); }
  if (ok && !sound.node) sound.play(here.world); begin(); log.t.length = 0; lock();
}
function pause(on = !paused) { if (phase !== 'ride' && phase !== 'count') return; if (!on && dirty) return start(); paused = on; $('stop').hidden = !on; body.classList.toggle('still', on); if (on) { sound.volume(0); pages.home(); picks(); list($('keys'), { ...GUIDE[input.kind], ...Object.fromEntries(Object.entries(WALK[input.kind]).filter(([k]) => !/Pause|Look/.test(k))) }); $('b-on').focus({ focusVisible: input.last !== 'Touch' }); } else { document.activeElement?.blur?.(); input.clear(); sound.wake()?.catch(() => {}); } }
/** The same panel, from the title */
function menu(on = !menuOpen, same = false) { menuOpen = on; $('stop').hidden = !on; $('door').classList.toggle('under', on); if (on) { if (!same) pages.home(); picks(); list($('keys'), GUIDE[input.kind]); pages.focus(same ? null : $('b-on')); } else $('go').focus({ focusVisible: false }); }
const again = () => { if (phase === 'door' || map?.on || board.on) return; begin(); }, title = () => { radio.stop(); life.group.clear(); sound.wake()?.catch(() => {}); $('stop').hidden = $('done').hidden = true; menuOpen = dirty = false; $('door').classList.remove('under'); mode = 'free'; from = 'base'; attract(); picks(); line(); };
function set() { if (!ready) return; $('door').classList.remove('under'); start(); }
/** The map, over whatever was there, and back to it */
const chart = {
  /** Opened in the middle of a ride, it pauses it, and shows where you are */
  open() { if (map.on) return; const riding = phase === 'ride' && !paused; this.from = riding ? 'ride' : !$('stop').hidden ? 'stop' : !$('done').hidden ? 'done' : ''; if (phase === 'count') return; if (riding) { paused = true; body.classList.add('still'); } else if (this.from) $(this.from).hidden = true; map.open(phase === 'ride' && life.busy?.kind === 'lift' ? LIFT + life.busy.L.i : phase === 'ride' && where.way >= 0 ? PATH + where.way : phase === 'ride' && where.area >= 0 ? AREA + where.area : phase === 'ride' && trails[where.on] ? where.on : face, phase === 'door' ? null : S); },
  close() { const back = this.from; map.close(); if (back === 'ride') { paused = false; body.classList.remove('still'); input.clear(); return; } if (back === 'stop') phase === 'door' ? menu(true, true) : $('stop').hidden = false; else if (back) $(back).hidden = false; back === 'stop' ? pages.focus($('b-map')) : $(phase === 'done' ? 'e-map' : 'd-map').focus({ focusVisible: false }); },
  /** A lift is boarded at once. A trail begins at its top, and so does an area. */
  async ride() { const L = map.lift && lifts.all[map.at - LIFT], A = areas.list[map.at - AREA], W = map.way; map.close(); menuOpen = false; $('door').classList.remove('under'); if (W) { const went = phase === 'ride'; mode = 'free'; from = 'base'; if (kit !== 1) swap(1); if (!went) await start(); if (W.place) { const n = paths.near(CENTER.x, CENTER.z, 200); return begin(() => land(n.x, n.z, Math.atan2(CENTER.x - n.x, n.z - CENTER.z))); } const { x, z, yaw } = paths.start(paths.list.find(t => t.name === W.name)); return begin(() => glide(x, z, yaw)); } if (A) { const went = phase === 'ride'; mode = 'free'; from = 'base'; if (!went) await start(); const { x, z, yaw } = areas.top(A, G.height, G.room); return begin(() => glide(x, z, yaw)); } if (L) { if (phase !== 'ride' || mode !== 'free') { mode = 'free'; from = 'base'; await start(); } else { paused = false; body.classList.remove('still'); $('stop').hidden = true; sound.wake()?.catch(() => {}); } if (life.busy) life.leave(true); return life.board(L); } if (mode === 'free') from = 'trail'; if (map.at !== face) aimAt(map.at); set(); },
};
$('d-map').onclick = $('b-map').onclick = $('e-map').onclick = () => chart.open(); $('map-close').onclick = () => chart.close(); addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,dialog') || !ready) return; if (e.code === 'KeyM') map.on ? chart.close() : !board.on && !album.on && chart.open(); if (e.code === 'KeyC') board.on ? board.close() : board.open(); if (e.code === 'KeyH' && phase !== 'door') { tiny(mini.at + 1); picks(); } }); $('map-go').onclick = () => chart.ride(); addEventListener('resize', () => map?.draw());
$('go').onclick = set; $('door').onclick = e => { if (!e.target.closest('button')) set(); }; $('d-menu').onclick = () => menu(true);
$('b-stop').onclick = () => pause(true); $('b-on').onclick = $('r-on').onclick = () => phase === 'door' ? set() : pause(false); $('b-again').onclick = $('e-again').onclick = () => begin(); $('e-menu').onclick = title; $('b-data').onclick = () => { $('data').hidden = !$('data').hidden; data(); }; $('e-next').onclick = next; $('f-prev').onclick = () => move(-1); $('f-next').onclick = () => move(1); $('b-menu').onclick = () => phase === 'door' ? menu(false) : title();
/** Move between buttons in the direction pressed */
function nav(dx, dy) {
  if (input.playing || map?.on && input.last === 'Controller') return; const box = map?.on ? $('map') : board.on ? $('lifts') : !$('moment').hidden ? $('moment') : !$('moments').hidden ? $('moments') : !$('stop').hidden ? $('stop') : !$('done').hidden ? $('done') : $('door'), all = [...box.querySelectorAll('button')].filter(b => b.offsetParent), from = document.activeElement; if (!all.includes(from)) return all[0]?.focus({ focusVisible: true }); const mid = e => { const r = e.getBoundingClientRect(); return [r.left + (dy ? 0 : r.width / 2), r.top + r.height / 2]; }, [x, y] = mid(from); let win = null, least = 1e9;
  for (const b of all) { if (b === from) continue; const [u, w] = mid(b), a = (u - x) * dx + (w - y) * dy, c = Math.abs((u - x) * dy) + Math.abs((w - y) * dx); if (a > 6 && a + c * (dy ? .4 : 4) < least) { least = a + c * (dy ? .4 : 4); win = b; } } win?.focus({ focusVisible: true });
}
$('b-view').onclick = change;
/** The button for the map, which begins a timed run again instead */
const middle = () => { if (map?.on) return chart.close(); if (board.on || album.on || phase === 'count') return; mode === 'free' || phase === 'door' || paused ? chart.open() : again(); };
input.on = { mini: () => { if (phase !== 'door' && mini) { tiny(mini.at + 1); picks(); } }, show: () => map?.on && map.show(map.showing + 1), here: () => map?.on && map.locate(), invite: () => phase === 'ride' && !paused && (life.busy?.kind === 'still' ? life.pick(3) : life.invite()), skins: () => phase === 'ride' && !paused && life.climbs(S) && act.skins(), quiet: () => radio.stop(), view: change, chart: middle, pause: () => map?.on ? map.up() || chart.close() : board.on ? board.close() : album.on ? album.back() : !$('stop').hidden && pages.up() ? 0 : phase === 'door' ? menu() : phase === 'done' ? 0 : pause(), again, any: () => phase === 'door' && !menuOpen && !map?.on && set(), act: k => phase === 'ride' && !paused && (life.act(k) || S.foot > .5 || !!life.busy), toss: () => { if (phase === 'ride' && !paused) life.toss(); }, pick: i => phase === 'ride' && !paused && life.pick(i), next: () => { if (board.may) board.open(); else if (phase === 'ride' && !paused && run.over && !life.busy) next(); }, nav, press: () => { if (!input.playing) { const f = document.activeElement; f?.matches?.('button') ? f.click() : nav(0, 1); } }, back: () => { if (map?.on) map.up() || chart.close(); else if (board.on) board.close(); else if (album.on) album.back(); else if (!$('stop').hidden && pages.up()) return; else if (menuOpen) menu(false); else if (paused) pause(false); else if (phase === 'done') title(); } };
// A controller's buttons bring the title back too, and do nothing else that time
for (const k in input.on) { const f = input.on[k]; input.on[k] = (...a) => { touched = performance.now(); return show.on ? (show.stop(), true) : f(...a); }; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { radio.away(); if (phase === 'ride') bank(); } if (params.has('still')) return; if (document.hidden && !paused) { if (phase === 'ride' || phase === 'count') pause(true); else sound.volume(0); } else if (!document.hidden) { save.back(); if (sound.node) lock(); if (!paused && sound.node) sound.wake()?.catch(() => {}); } });
sound.onNote = e => sky.note(e, sound.latency); sound.onState = s => { state = s; };
setInterval(() => { if (paused || !sound.node || !opened || document.hidden) return; if (sound.ctx.state !== 'running') { sound.ctx.resume().catch(() => {}); return; } if (performance.now() - sound.heard > 6000 || Math.abs(Date.now() / 1000 - sound.clock) > 3) sound.play(here.world); }, 4000);

window.ride = { show, film, save, album, watch, met, insight, get scenery() { return scenery; }, get ground() { return ground; }, get trees() { return trees; }, get sunmap() { return sunmap; }, picture, get lifts() { return lifts; }, get village() { return village; }, get map() { return map; }, get amos() { return amos; }, boost, where, log, input, sound, here, gl, cam, U, scene, get S() { return S; }, get G() { return G; }, get info() { return info; }, get book() { return book; }, get asks() { return asks; }, outing, wrapup, get finds() { return finds; }, get resort() { return resort; }, get wild() { return wild; }, get traffic() { return traffic; }, get notes() { return notes; }, get route() { return route; }, get together() { return together; }, busy, posts, guitar: () => guitar, get phase() { return phase; }, get life() { return life; }, talk, sky, act, chips, heavens, get way() { return way; }, set way(a) { way = a; }, get state() { return state; }, set mode(m) { mode = m; picks(); }, set aurora(a) { aurora = a; sky.u.uSee.value.z = a; }, set view(i) { view = i; }, set face(f) { face = f; load(); }, set kit(k) { kit = k; attract(); }, light, tick, settle, start, begin, pause, me: () => me, look };
(async () => {
  const joined = save.join(globalThis.claude); G = await core(); ground = new Ground(G); trees = new Trees(G); built = new Built(G); trails = G.map.trails; order = trails.map((t, i) => i).filter(i => trails[i].name).sort((a, b) => trails[a].name.localeCompare(trails[b].name)); if (!trails[face]?.name) face = trails.findIndex(t => t.name === 'Tote Road'); G.open({ lat: HOME.lat, lon: HOME.lon }, today(), face); /* heights are asked for from here on */ scenery = new Scenery(G); village = new Village(G); lifts = new Lifts(G); signs = new Signs(G); finds = new Finds(G, scenery.glow); resort = new Resort(G, scenery.glow); wild = new Wild(G, gl, cam, scene); guitar = new Guitar(sound); traffic = new Traffic(G, lifts, scenery.folk, scenery.glow, { sees: act.sees, mine: (L, k) => { const b = life?.busy; return b?.kind === 'lift' && b.L === L && (b.k - k + L.n) % L.n < 3; } }); scene.add(finds, traffic, resort, wild, new Evening(G, scenery.glow)); areas = new Areas(G.map.areas); paths = new Paths(G.map.paths); book = new Log(save, trails, areas.list, paths.list); asks = new Asks(book, { trail: i => trails[i]?.name, lift: i => G.map.lifts[i]?.name }, (q, all) => { call(q.plain, all ? 'All three for Amos' : 'Done', true, 3000); sound.hit(9); }); map = new TrailMap(G, name => book.ridden(name), () => `Slot ${PLACE.n}: ${book.count} of ${book.names.size} trails, ${book.roamed} of ${book.areas.length} areas, ${book.skied} of ${book.paths.length} Nordic`); compass = new Compass($('compass')); mini = new MiniMap($('mini'), G); mini.set(Number((() => { try { return localStorage.getItem('sugarloaf:mini'); } catch { return null; } })() ?? (matchMedia('(pointer:coarse)').matches ? 0 : 1))); amos = new Amos(G, PLAZA, lifts); life = new Life({ lifts, animals: animals = new Animals(G, gl, cam, scene), core: G, scenery, talk, sound, spray: spray = new Spray(), me: me = new Rider(0), sky, scene, on: act }); together = new Together(life, book, {
    call: (a, b) => call(a, b, true, 3200), can: () => { const up = planets(); return { sun: (state?.alt ?? 0) > 1 && state.cloud < .6 && state.haze < .6, planets: up.length > 0, planet: up[0]?.name, seats: true, music: !!sound.node && !radio.on }; },
    now() { const up = planets(), b = life.busy, [L, far] = lifts.nearest(S.x, S.z), seen = b?.kind === 'scope' ? up.find(p => p.name === b.list[b.i].name) : up.find(p => insight(p.az, p.alt)); return { sun: (state?.alt ?? 0) > .5 && state.cloud < .7 && facing(d3.copy(U.uSun.value)), planet: seen?.name, up: up[0] ? `${up[0].name}, ${Math.round(up[0].alt)}° up` : '', animal: animals.list.length > 0, brake: Math.max(busy.brake || 0, S.skid || 0), lift: S.y > G.height(L.ax, L.az) + 2 ? far : 1e9 }; },
    kept(name, what) { const had = friends(save.get('log')?.w).length; book.find(name, day, 'w'); met(`with-${name.toLowerCase()}`, what); if (had < ALL && friends(save.get('log')?.w).length === ALL) life.later(4, () => { call('All ten', `${KITS[kit]} pattern: Ten`); sound.hit(7); }); } }); life.amos = amos; me.put(wearing()); me.land = (x, z) => G.height(x, z); notes = new Notes(); route = new Route(G, scenery.glow); track = new Track(G); falling = new Falling(); ghost = new Rider(5); ghost.visible = false; scene.add(amos, ground, trees, built, scenery, village, hall = new Hall(G), lifts, signs, track, notes, route, me, ghost, sky, spray, falling, animals); life.hall = hall; field(0); picks(); { const wood = trees.casters, bare = new Set([ground, sky, notes, route, track, spray, falling, trees, hall]); sunmap = new SunMap(gl, scene, () => [...wood.near, ...scene.children.filter(o => !bare.has(o))], () => [...wood.all, built, village, signs, finds, ...lifts.children.filter(o => !o.isInstancedMesh)]); } requestAnimationFrame(frame);
  // Another device may have moved on since this one was last used. Not worth a long wait.
  if (globalThis.claude?.use) { await Promise.race([joined, new Promise(r => setTimeout(r, 2500))]); face = save.get('face', face); } resume(); joined.then(ok => { if (ok && phase === 'door') { resume(); picks(); } });
  if (params.has('mode')) mode = params.get('mode'); if (params.has('trail')) { const w = params.get('trail').toLowerCase(), i = trails.findIndex((t, k) => t.name?.toLowerCase() === w || String(k) === w); if (i >= 0) { face = i; from = 'trail'; } } if (params.has('auto')) mode = 'free'; await settle(); early();
})().catch(e => { console.error(e); $('more').textContent = `Failed to start (${e.message})`; });
