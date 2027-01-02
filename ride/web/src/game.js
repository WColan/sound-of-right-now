import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { RideSound } from './sound.js';
import { core } from './core.js';
import { U, feel } from './light.js';
import { Ground } from './ground.js';
import { Trees } from './plants.js';
import { Built } from './built.js';
import { Scenery } from './scenery.js';
import { Falling, Notes, Spray, Track } from './effects.js';
import { Sky, lights } from './sky.js';
import { Life } from './life.js';
import { names } from './group.js';
import { MOST } from './people.js';
import { Animals } from './animals.js';
import { Talk, context } from './talk.js';
import { mountain } from './names.js';
import { ELSEWHERE } from '../../../now/web/src/elsewhere.js';
import { GRABS, Rider } from './rider.js';
import { GUIDE, Input, WALK } from './input.js';
import { Here, device, first, remember, search } from './here.js';
import { Ghost, PLACE, Tape } from './store.js';
import { Save } from './save.js';
import { Pages } from './pages.js';
import { Slots } from './slots.js';
import { Watch, corner } from './moments.js';
import { Album } from './album.js';
import { Film } from './film.js';
import { ALL, INVITES } from './invite.js';

const $ = i => document.getElementById(i), body = document.body, params = new URLSearchParams(location.search), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (dt, t) => 1 - Math.exp(-dt / t);
// Opened from a Home Screen rather than in a browser tab
if (self === top && (navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches)) document.documentElement.classList.add('app');
const canvas = $('view'), gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); gl.info.autoReset = false; gl.autoClear = true;
const scene = new Scene(), cam = new PerspectiveCamera(62, 1, .3, 12000), sky = new Sky(), input = new Input($('view'), $('t-boost')), sound = new RideSound();
const MODES = { free: 'Free ride', trial: 'Time trial', race: 'Race', tricks: 'Tricks' }, KITS = ['Snowboard', 'Skis'];
let G, life, skyNow = null, aurora = 0, fake = null, press = false, menuOpen = false, dirty = false, ground, trees, built, scenery, animals, lanes = [], notes, track, spray, falling, me, ghost, rivals = [], S = null, state = null, mode = 'free', face = 0, kit = 0, day = 0, info = null, infos = [], phase = 'door', paused = false, opened = null, q = 1, last = 0, ready = false, run = null, now = 0; const talk = new Talk($('talk'));
const save = new Save(); face = save.get('face', Math.floor(Math.random() * 12)); kit = save.get('kit', 0);
const slots = new Slots(save, PLACE), pages = new Pages($('stop'), () => input.last !== 'Touch');
/** Which location comes up next time: the one after the last one finished */
function chose(next = face) { save.put('face', next); save.put('kit', kit); }

const here = new Here({ state(s) { light(s, state ? .35 : 1); }, name: line, world(w) { heavens(); line(); if (sound.node) sound.update(w); } });
/** Where the planets and stars are now */
function heavens() { if (!G || !isFinite(here.world.lat)) return; skyNow = G.sky(here.world, Date.now() / 1000); if (state) sky.feel(state, skyNow, here.world.lat, here.world.lon, aurora); }
setInterval(heavens, 3e4);
function light(s, k) { feel(s, k); aurora = lights(s, here.world, day || today()); sky.feel(s, null, here.world.lat, here.world.lon, aurora); state = s; if (info) U.uEarth.value.set(+(info.earth === 1), +(info.earth === 2), s.green, 0); if (info) { const [much, line] = WOODS[face]; U.uWood.value.set(info.earth ? 0 : much * clamp(.35 + s.green), info.drop * line); } light.lamp = U.uLamp.value.w = clamp((3 - s.alt) / 7) * 1.15; body.style.setProperty('--tint', '#' + U.uTint.value.getHexString()); }
/** The mountain has a name of its own. The place it takes its time, weather, sky and tune from is named separately. */
const hill = () => here.place && info?.of === here.world ? mountain(here.world.lat, here.world.lon, info.earth) : '';
const named = () => { const p = here.place; return p ? p.name || `${Math.abs(p.lat).toFixed(1)}° ${p.lat < 0 ? 'S' : 'N'}, ${Math.abs(p.lon).toFixed(1)}° ${p.lon < 0 ? 'W' : 'E'}` : ''; };
const COUNT = 12, SPOTS = ['Summit', 'Ridge', 'Chute', 'Cliffs', 'Glacier', 'Forest', 'Canyon', 'Quarry', 'Park', 'Village', 'Lake', 'Bay'];
/** Where nothing grows, the forest is boulders, and where there is never ice, the glacier is open sand or rock */
// The colour of each location's rock
/** How wooded each location is in the distance, and how far up its mountain trees grow */
const WOODS = [[1, .56], [1, .24], [1, .38], [.9, 1.1], [.5, .3], [1, 1.25], [.5, 1.1], [.8, 1.1], [.9, 1.05], [.9, 1.05], [1, 1.1], [1, 1.1]];
const ROCK = [[.92, .98, 1.12], [.62, .65, .72], [.55, .56, .62], [1.75, 1.62, 1.36], [1, 1, 1], [.80, .86, .72], [1, 1, 1], [1, 1, 1], [1.05, .98, .90], [1.10, 1.04, 1], [1.65, 1.20, 1.02], [.74, .82, .92]];
const faceName = i => { const f = infos[i]; return i === 5 && f?.earth ? 'Boulders' : i === 4 && f && f.line <= 0 ? ['Moraine', 'Dunes', 'Lava field'][f.earth] : SPOTS[i]; };
const laneName = l => { const bare = info.earth > 0 || (face === 4 && info.line <= 0); return { main: 'Main run', glade: face === 4 && info.line > 0 ? 'Ice towers' : bare ? 'Boulders' : 'Glade', cliff: `Cliff, ${Math.round(l.tall)} m`, rest: { 1: 'Camp', 4: 'Camp', 6: 'Camp', 9: 'Square', 10: 'Lakeside', 11: 'Harbour' }[face] ?? 'Lodge', gully: 'Gully', tunnel: 'Tunnel', pipe: 'Halfpipe', bowl: 'Bowl', rails: 'Rails', rim: `Rim, ${Math.round(l.tall)} m`, roofs: 'Rooftops', alley: 'Alley' }[l.way]; };
const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`, count = n => Math.round(n).toLocaleString();
const key = (f = face, m = mode) => `${here.world.lat},${here.world.lon}:${day}:${f}:${m}:3`, timed = m => m === 'trial' || m === 'race';
const signed = t => `${t < -.5 ? '−' : ''}${Math.abs(Math.round(t))} °C`;
/** The weather there, or what this month is usually like */
function weather() { const w = here.world, s = state, a = []; let month = ''; try { month = new Date().toLocaleDateString([], { timeZone: here.place?.tz, month: 'long' }); } catch {} if (isFinite(w.temp)) { a.push(signed(w.temp)); if (s) a.push(s.snow > .1 ? 'Snow' : s.rain > .1 ? 'Rain' : s.haze > .6 ? 'Fog' : s.cloud > .7 ? 'Cloudy' : s.cloud > .3 ? 'Partly cloudy' : 'Clear'); } else if (isFinite(w.temp_month)) a.push(`${month} average ${signed(w.temp_month)}`); return a; }
/** The place, and what it is like there */
function line() {
  const tz = here.place?.tz, a = weather(); let time = ''; try { time = new Date().toLocaleTimeString([], { timeZone: tz, hour: 'numeric', minute: '2-digit' }); } catch {}
  if (tz && time) a.unshift(time);
  try { const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).split(':').map(Number); if (scenery) scenery.time.value = { x: (h % 12 + m / 60) / 12 * 6.2832, y: m / 60 * 6.2832 }; } catch {}
  $('line').textContent = $('s-place').textContent = hill() || ' '; $('s-from').textContent = `Conditions from ${named()}`; $('more').textContent = $('s-now').textContent = a.join(', ') || ' ';
}
setInterval(() => here.place && line(), 2e4);
function today() { const tz = here.place?.tz; let d; try { d = new Date().toLocaleDateString('en-CA', { timeZone: tz }); } catch { d = new Date().toLocaleDateString('en-CA'); } return Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5); }

// ---- Choosing
function picks() {
  const fill = (id, list, at, set) => { const box = $(id); while (box.children.length < list.length) { const b = document.createElement('button'), i = box.children.length; b.onclick = () => set(i); box.append(b); } list.forEach((t, i) => { const b = box.children[i]; b.textContent = t; b.setAttribute('aria-pressed', i === at); }); }, M = Object.keys(MODES), b = save.best(key());
  fill('modes', M.map(m => MODES[m]), M.indexOf(mode), i => { mode = M[i]; dirty = true; picks(); }); fill('kits', KITS, kit, i => { swap(i); picks(); }); fill('views', VIEWS.map(v => v.name), view, i => { see(i); picks(); });
  $('f-name').textContent = faceName(face); $('f-more').textContent = info ? `${(info.len / 1000).toFixed(1)} km, ↓ ${count(info.drop)} m` + (mode === 'free' || !b ? '' : `, best ${timed(mode) ? clock(b.v) : count(b.v)}`) : ''; $('b-on').textContent = $('r-on').textContent = phase === 'door' || dirty ? 'Ride' : 'Resume'; $('b-again').hidden = phase === 'door' || dirty; $('b-menu').textContent = phase === 'door' ? 'Close' : 'Quit to title'; const w = phase === 'door' ? '' : life?.company.label ?? ''; $('s-with').hidden = !w; $('s-with').firstChild.textContent = w; $('b-alone').hidden = life?.busy?.kind === 'lift'; people(); group(); { const any = ['s-with', 'group-set', 's-people'].some(i => !$(i).hidden); $('i-group').hidden = !any; if (!any && pages.at === 'group') pages.up(); $('i-people').textContent = $('s-people').hidden ? '' : `${life.company.friends.length} of ${ALL}`; } hints();
}
/** Everyone there has been an ending with. Any of them can be asked along. */
/** Whoever else has come along */
function group() { const g = life?.group.rows ?? []; $('group-set').hidden = !g.length; $('group-n').textContent = `Group, ${life?.number ?? 0} of ${MOST}`; $('group-list').replaceChildren(...g.map(({ m, name, how }) => { const d = document.createElement('div'), t = document.createElement('b'), s = document.createElement('small'), b = document.createElement('button'); t.textContent = name; s.textContent = how; b.textContent = 'Say goodbye'; b.hidden = life.busy?.kind === 'lift'; b.onclick = () => { life.farewell(m); picks(); }; d.append(t, s, b); return d; })); }
function people() {
  const c = life?.company, all = c?.friends ?? [], box = $('people'); $('s-people').hidden = !all.length || mode !== 'free'; $('s-count').textContent = `People, ${all.length} of ${ALL}`; if (box.sign !== all.join()) { box.sign = all.join(); box.replaceChildren(...all.map(n => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { const on = c.on && c.name === n; if (on) life.part(); c.wish = on || c.wish === n ? '' : n; picks(); }; return b; })); }
  for (const b of box.children) { b.setAttribute('aria-pressed', c.wish ? c.wish === b.textContent : c.on && c.name === b.textContent); b.disabled = life.busy?.kind === 'lift' || !life.room && !life.group.with.some(m => m.p.name === b.textContent); }
}
/** What the first page says beside each choice, and the Save page */
function hints() {
  const n = save.moments.length, s = slots.state(); $('i-ride').textContent = `${MODES[mode]}, ${faceName(face)}`; $('i-rider').textContent = KITS[kit]; $('i-moments').textContent = n || '';
  $('i-save').textContent = s.ok ? '' : 'Not saving'; $('v-state').textContent = s.text; slots.draw($('v-slots'), { riding: phase !== 'door', go: changeSlot, done() { hints(); pages.focus(); } });
}
/** Over to another slot. What is owed to this one is written first, and the page opens again on the other. */
async function changeSlot(n) { await Promise.race([save.sync(), new Promise(r => setTimeout(r, 2500))]); if (slots.use(n)) location.reload(); else $('v-state').textContent = 'Not changed. This browser is out of space, or blocks saving.'; }
function swap(k) { kit = k; G?.kit(k); if (S) S.kit = k; chose(); }
/** Another location of this place */
function move(by) { face = (face + by + COUNT) % COUNT; chose(); dirty = true; load(); }
function load() {
  life?.company.drop(); life?.reset(); watch.reset(); day = today(); info = G.open(here.world, day, face); info.of = here.world; infos[face] = info; line(); lanes = G.lanes(info); U.uRock.value.set(...ROCK[face]); U.uSpot.value.set(+(face === 6), +(face === 4 && info.line > 0), +(face === 7), 0); if (state) light(state, 1); ground.reset(); trees.reset(info.drop / info.len); built.build(info); built.fly(life?.company.friends ?? []); furnish(); notes.lay(G.notes(info), G, info.tones); heavens(); show.on ? show.stage() : attract(); picks(); line();
}
/** Buildings and people, with everyone at the last fire once there is an everyone */
function furnish() { scenery.build(info, face, state?.human ?? .5, laneName, life?.company.party, day); trees.also = scenery.shadows; }
function round() { if (!!life.company.party !== scenery.full) furnish(); }
async function settle(p) {
  ready = false; if (!await here.go(p)) return false; infos = []; load(); ready = true; const mine = here.n;
  return mine === here.n;
}

// ---- Runs
function clear() { body.classList.remove('ending'); $('kept').hidden = true; track.reset(); notes.again(); scenery.again(); boost.reset(); fork.at = null; fork.on = 0; $('fork').className = ''; $('calls').replaceChildren(); $('count').textContent = ''; $('done').hidden = $('stop').hidden = true; menuOpen = false; album.close(); body.classList.remove('still'); life.reset(); talk.clear(); fake = null; me.seat = ''; me.visible = true; $('sight').hidden = true; }
const dress = c => { body.className = `${c} ${mode}` + (input.last === 'Touch' ? ' touch' : '') + (show.on ? ' watch' : ''); };
function field(n) { while (rivals.length < n) { const r = new Rider(rivals.length + 1); rivals.push(r); scene.add(r); } rivals.forEach((r, i) => { r.visible = i < n; U.uOthers.value[i].set(0, -1e4, 0, 0); }); field.n = n; }
/** The slope behind the menu: a rider following today's line */
function attract() { const open = menuOpen || !$('stop').hidden; if (phase !== 'door' || !show.since) show.since = performance.now(); phase = 'door'; paused = false; dress('door'); life.company.drop(); clear(); field(0); ghost.visible = false; run = null; G.restart(kit, 0, 0); G.go(); G.auto(); for (let i = 0; i < 90; i++) S = G.step(.1); G.events(); look(1, true); ground.fill(cam.position, U.uSun.value); if (!body.contains(document.activeElement) || document.activeElement === body) $('go').focus({ focusVisible: false }); if (open) menu(true, true); }
function begin() {
  if (!ready) return; document.activeElement?.blur?.(); paused = dirty = false; clear(); if (day !== today()) load(); else round(); phase = 'ride'; dress('on');
  const b = save.best(key()); G.restart(kit, mode === 'race' ? 5 : 0, mode === 'free'); field(mode === 'race' ? 5 : 0); run = { tape: new Tape(), splits: [], best: b, top: null, air: 0, start: null, ways: [], over: false }; run.ghost = mode === 'trial' && b?.run ? new Ghost(b.run, b.kit) : null; ghost.visible = !!run.ghost; if (ghost.visible) ghost.ghost(.42);
  tips(); S = G.step(0); if (mode === 'free') { life.company.again(S); life.group.again(S); } else life.company.drop(); look(1, true); ground.fill(cam.position, U.uSun.value); input.clear(); if (opened) sound.wake()?.catch(() => {}); if (timed(mode)) { phase = 'count'; run.n = 3; run.wait = 1.1; run.prev = null; } else { phase = 'ride'; G.go(); }
}
// The controls, beside the first few starts
const seen = { ride: 0, walk: 0, ...save.get('seen') };
function tips(kind = 'ride') { const show = seen[kind] < 3; $('tips').classList.toggle('gone', !show); clearTimeout(tips.wait); if (!show) return; list($('tips'), Object.fromEntries(Object.entries((kind === 'ride' ? GUIDE : WALK)[input.kind]).filter(([k]) => !/Restart|Pause|view|Look|off/.test(k)))); tips.wait = setTimeout(() => $('tips').classList.add('gone'), 14000); seen[kind]++; save.put('seen', seen); }
function finish() {
  chose((face + 1) % COUNT); if (mode === 'free') { run.over = true; call(clock(S.t).replace(/\.\d+/, ''), `${(info.len / 1000).toFixed(1)} km, ↓ ${count(info.drop)} m`); return; }
  phase = 'done'; const t = S.t, score = S.score, race = mode === 'race', rows = {}; let medal = '';
  if (mode === 'trial') medal = t <= info.par * .93 ? 'Gold' : t <= info.par ? 'Silver' : t <= info.par * 1.12 ? 'Bronze' : 'None'; if (mode === 'tricks') { const p = clamp(info.points, 12000, 50000); medal = score >= p ? 'Gold' : score >= p * .5 ? 'Silver' : score >= p * .25 ? 'Bronze' : 'None'; } if (race) medal = ['Gold', 'Silver', 'Bronze'][S.place - 1] || 'None';
  const v = timed(mode) ? t : score, old = run.best, better = !old || (timed(mode) ? v < old.v : v > old.v); run.tape.add(S); if (better) save.keep(key(), day, { v, kit, splits: run.splits, ...(mode === 'trial' ? { run: run.tape.pack() } : {}) });
  if (race) rows.Place = `${S.place} of 6`; rows.Time = clock(t); { rows[old && !better ? 'Best' : 'Previous best'] = old ? timed(mode) ? clock(old.v) : count(old.v) : '–'; rows.Medal = medal; }
  if (mode === 'trial') rows['Gold, silver, bronze'] = [.93, 1, 1.12].map(k => clock(info.par * k).replace(/\.\d+/, '')).join(', '); if (mode === 'tricks') { const p = clamp(info.points, 12000, 50000); rows['Gold, silver, bronze'] = [1, .5, .25].map(k => count(p * k)).join(', '); }
  rows.Score = count(score); if (run.top) rows['Top trick'] = `${run.top.name}, ${count(run.top.v)}`; rows.Notes = `${S.got} of ${info.notes}`; rows['Top speed'] = `${Math.round(S.top * 3.6)} km/h`; rows['Time in the air'] = run.air.toFixed(1) + ' s'; rows.Trails = run.ways.join(', ') || laneName(lanes[0]); rows.Falls = S.falls;
  setTimeout(() => { if (phase !== 'done') return; $('done').querySelector('h2').textContent = race ? `${S.place}${['st', 'nd', 'rd'][S.place - 1] || 'th'}` : mode === 'tricks' ? count(score) : clock(t); list($('done').querySelector('dl'), rows); $('done').hidden = false; body.classList.add('still'); $('e-again').focus({ focusVisible: input.last !== 'Touch' }); }, 1700);
}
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
/** Names of the ways ahead, from a little before they part until they have, and then the one taken */
const fork = { at: null, on: 0, tick() {
  const d = S.d, open = lanes.slice(1).filter(l => d > l.d0 - 110 && d < l.d0 + 70), side = s => { const l = open.find(x => Math.sign(x.side) === s); if (!l) return ''; const far = Math.max(0, Math.round((l.d0 + 40 - d) / 10) * 10), n = laneName(l); return (s < 0 ? `← ${n}` : `${n} →`) + (far ? `\n${far} m` : ''); }, box = $('fork'), put = (e, x) => { if (e.textContent !== x) e.textContent = x; };
  if (open.length) { put(box.children[0], side(-1)); put(box.children[1], side(1)); } box.classList.toggle('show', open.length > 0);
  let on = 0, least = 1e9; for (const l of lanes) { if (l.i && (d < l.d0 || d > l.d1)) continue; const q = G.lane(l.i, d), o = l.i ? G.lane(0, d) : q; if (l.i && Math.abs(q.x - o.x) < q.w + o.w) continue; const off = Math.abs(S.x - q.x) - q.w; if (off < least) { least = off; on = l.i; } }
  if (on !== this.on) { this.on = on; if (on && least < 6) { const n = laneName(lanes[on]); if (!run.ways.includes(n)) run.ways.push(n); call(n, `${(( lanes[on].d1 - lanes[on].d0) / 1000).toFixed(1)} km`, true); } }
} };
const plus = n => mode === 'free' ? '' : ` +${n}`;
function happen([what, a, b, c, d, e, f, g, h]) {
  const mine = phase === 'ride'; if (what === 'land') { spray.burst(S, a, now); jolt = Math.max(jolt, a); } if (what === 'crash') { spray.burst(S, 1, now); jolt = 1.3; life.crash = now; } if (what === 'brush') { if (S.snow > .3 && e < 2) spray.shed(a, b, c, d, S.snow, now); if (mine) sound.hit(15, clamp(f / 25)); } if (!mine) { if (what === 'note') notes.take(a); if (phase === 'door') { if (what === 'land') sound.hit(2, a); if (what === 'crash') sound.hit(4); } if (show.on) show.hear(what, a, b, c, d, f, g, h); return; }
  if (what === 'note') { sound.hit(0, b, c, d); notes.take(a); input.rumble(0, .25, 40); }
  if (what === 'jump') sound.hit(1, a); if (what === 'land') { sound.hit(2, a, c, +(Math.abs(d) < .11)); input.rumble(a, a * .6, 90 + 120 * a); }
  if (what === 'trick') { const name = trickName(a, b, c, d); if (!run.top || g * h > run.top.v) run.top = { name, v: g * h }; life.trick = [name, now]; if (b) life.flip(); call(name, mode === 'free' ? (f ? 'On the beat' : '') : `+${count(g)}${h > 1 ? ` × ${h}` : ''}${f ? ', on the beat' : ''}${e < .5 ? ', rough landing' : ''}`); sound.hit(3, g, h, f); }
  if (what === 'smash') { const o = life.broke(a); if (o) { sound.hit(15, .9); input.rumble(.4, .4, 80); call(`${G.snow(o.x, o.z) > .5 ? 'Snowman' : 'Hay bale'}${plus(b)}`, '', true); } }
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
function change() { if (phase !== 'ride' && phase !== 'count' || paused || calm()) return; see((view + 1) % VIEWS.length); call(`${VIEWS[view].name} view`, '', true); }
const eye = new Vector3(), aim = new Vector3(), v = new Vector3(), t = new Vector3(), w = new Vector3(), to = new Vector3(), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI; let jolt = 0, fov = 60, orbit = 0, way = 0, near = 0, idle = 0;
/** Stopped, on foot, sitting or being carried: the view is the player's to turn */
const calm = () => phase === 'ride' && (S.foot > .5 || S.parked > .5 || !!life.busy);
function look(dt, jump) {
  v.set(S.vx, S.vy, S.vz); const sp = v.length(), free = calm(), flat = Math.hypot(S.vx, S.vz), scope = life.busy?.kind === 'scope' ? life.busy : null; input.gaze(dt); near += ((free ? 1 : 0) - near) * (jump ? 1 : ease(dt, .45)); me.visible = !scope;
  if (jump && life.busy?.kind !== 'lift') way = flat > 1 ? Math.atan2(S.vx, -S.vz) : Math.atan2(S.fx, -S.fz); else if (!free && flat > 2 && !(S.down > 0)) way += wrap(Math.atan2(S.vx, -S.vz) - way) * ease(dt, .20);
  if (free) { // turning the view turns which way is forward, and walking slowly brings it round behind
    way = wrap(way + input.turn); input.turn = 0; const still = performance.now() - input.looked, f = life.eyes; if (f && (!talk.speaking(f) || Math.hypot(f.x - S.x, f.z - S.z) > 6)) life.eyes = null; if (life.eyes && still > 900 && sp < .5 && !scope) { const a = wrap(Math.atan2(f.x - S.x, -(f.z - S.z)) - way); way += wrap(a + (a > 0 ? -.62 : .62)) * ease(dt, .55); } else if (S.foot > .5 && sp > .6 && still > 900) { const d = wrap(Math.atan2(S.vx, -S.vz) - way); way += d * ease(dt, 1.5) * Math.max(0, Math.cos(d * .5) - .25); } else if (life.busy?.kind === 'still') { if (still > 9000 && !sky.gentle) way += wrap(life.busy.yaw + .34 * Math.sin(life.busy.ran * .042) - way) * ease(dt, 7); } else if (!scope && life.busy?.kind !== 'lift' && !life.company.looks && sp < .3 && still > 7000 && idle > 7) way += dt * .045; }
  idle = free && sp < .3 ? idle + dt : 0; const wide = canvas.clientWidth / canvas.clientHeight, end = life.scene.on ? life.scene.shoot(S, dt, wide > 1, w, t) : null, cine = phase === 'door' || phase === 'done', reel = show.on && show.staged ? film.shoot(S, way, dt, wide > 1, w, t) : null, land = (a, b) => G.height(a, b);
  if (end) {
    jump ||= end.cut; eye.lerp(w, jump ? 1 : ease(dt, .5)); w.copy(t);
  } else if (reel) { // watching
    jump ||= reel.cut; if (!jump && !reel.fixed) eye.addScaledVector(v, dt); eye.lerp(w, jump || reel.fixed ? 1 : ease(dt, .22)); eye.y = Math.max(eye.y, land(eye.x, eye.z) + .55); w.copy(t);
  } else if (scope) {
    const b = scope; w.set(b.at.x, b.at.y, b.at.z).addScaledVector(b.dir, .75); eye.lerp(w, jump ? 1 : ease(dt, .08)); w.copy(eye).addScaledVector(b.dir, 60);
  } else if (free) {
    const pair = life.busy?.kind === 'lift' && scenery.guest, px = pair ? (S.x + pair.x) / 2 : S.x, pz = pair ? (S.z + pair.z) / 2 : S.z;
    // Round whoever has stopped, near or low enough to look up past them at the sky
    const k = input.tilt, f = .20 + (k > 0 ? k * 1.0 : k * 1.15), sat = life.busy?.kind === 'still' ? life.busy : null, R = pair ? wide > 1 ? 3.9 : 5 : sat ? 4.4 + 1.1 * life.deep : 4.3, c = Math.cos(f), side = !pair ? .55 : wide > 1 ? .7 : 0; to.set(Math.sin(way), 0, -Math.cos(way)); const cx = px - to.z * side, cz = pz + to.x * side, cy = S.y + (life.busy?.kind === 'sit' ? 1.05 : sat ? .72 : 1.45); w.set(cx - to.x * c * R, cy + Math.sin(f) * R, cz - to.z * c * R);
    const low = Math.max(land(w.x, w.z), land((w.x + cx) / 2, (w.z + cz) / 2) - .2) + .42; w.y = Math.max(w.y, low); if (!jump) eye.addScaledVector(v, dt); eye.lerp(w, jump || pair ? 1 : ease(dt, .05 + .22 * (1 - near))); eye.y = Math.max(eye.y, land(eye.x, eye.z) + .35); w.set(eye.x + to.x * c * R, eye.y - Math.sin(f) * R, eye.z + to.z * c * R);
  } else if (cine) {
    orbit += dt * .10; const a = phase === 'door' ? 2.5 + Math.sin(orbit * .9) * .55 : orbit * 2 + 2.6, r = (phase === 'door' ? 5.2 : 7) * (wide > 1 ? 1 : 1.15); w.set(S.x + Math.sin(a) * r, 0, S.z + Math.cos(a) * r); w.y = Math.max(land(w.x, w.z) + .75, S.y - .6);
    if (!jump) eye.addScaledVector(v, dt); eye.lerp(w, jump ? 1 : ease(dt, .5)); eye.y = Math.max(eye.y, land(eye.x, eye.z) + .7);
    w.set(S.x, S.y + 1, S.z); if (wide > 1) { v.set(eye.x - S.x, 0, eye.z - S.z).normalize(); w.x += v.z * -1.7; w.z += v.x * 1.7; } else w.y -= 1.75;
  } else {
    const V = VIEWS[view], a = way + input.turn, k = input.tilt, back = V.back + sp * .028 + (S.air ? .7 : 0), up = V.up * (1 + Math.max(0, k) * 1.9 + Math.min(0, k) * .45) - S.crouch * .2 - S.tuck * .12; to.set(Math.sin(a), 0, -Math.cos(a));
    w.set(S.x - to.x * back, 0, S.z - to.z * back); w.y = Math.max((land(w.x, w.z) + land(w.x + to.x * 1.6, w.z + to.z * 1.6) - (S.air ? 9 : 0)) / 2 + up, S.y + up * (S.air ? 1 : .55));
    if (!jump) eye.addScaledVector(v, dt); eye.lerp(w, jump ? 1 : ease(dt, .13));
    // Over anything between here and the rider
    const chest = S.y + 1; eye.y = Math.max(eye.y, land(eye.x, eye.z) + 1.1, chest + (land((eye.x + S.x) / 2, (eye.z + S.z) / 2) + .5 - chest) * 2);
    // Look at the ground some way ahead, averaged so bumps don't nod the view
    const A = Math.min(22, 11 + sp * .32) * V.ahead; let y = 0; for (const m of [.6, 1, 1.4]) y += land(S.x + to.x * A * m, S.z + to.z * A * m) / 3; const rise = Math.atan2(S.y + 1 - eye.y, back) - .13; w.set(S.x + to.x * A, Math.max(y + 1.1, eye.y + Math.tan(rise) * (back + A)) - Math.min(0, k) * A * .42 - Math.max(0, k) * A * .25, S.z + to.z * A); // and keep the rider below the upper third
  }
  v.set(S.vx, S.vy, S.vz); if (!jump) aim.addScaledVector(v, dt); aim.lerp(w, jump ? 1 : ease(dt, end ? .5 : reel ? .10 : scope ? .02 : free ? .04 + .16 * (1 - near) : cine ? .09 : .15));
  jolt *= Math.exp(-dt / .16); const shake = (jolt * .10 + clamp((sp - 24) / 40) * .018 + S.boost * .016) * (cine || scope ? 0 : 1), n = (a, b) => Math.sin(now * a) * Math.sin(now * b + a); cam.position.set(eye.x + n(47, 31) * shake, eye.y + n(53, 37) * shake - jolt * .10 * (cine ? 0 : 1), eye.z + n(41, 29) * shake);
  cam.up.set(0, 1, 0); cam.lookAt(aim); if (!cine && !free) cam.rotateZ(-S.lean * .05); const lens = end ? end.lens : reel ? reel.lens : scope ? 48 + ((scope.list[scope.i].land ? 9 : scope.list[scope.i].k ? 2.4 : 3) - 48) * (1 - (1 - scope.zoom) ** 3) : cine ? 44 : free ? 56 - 5 * life.deep : 58 + Math.min(15, sp * .40) + S.boost * 8 + S.tuck * 2; fov += (lens - fov) * (jump ? 1 : ease(dt, scope ? .10 : .28)); cam.fov = wide > 1 || scope || end ? fov : Math.min(86, fov * 1.14); cam.aspect = wide; cam.updateProjectionMatrix();
  { const l = life.scene.light, e = $('light'); e.hidden = !l; sky.shine(l?.name); if (l) { cam.updateMatrixWorld(); v.copy(eye).addScaledVector(l.to, 1000).project(cam); e.style.transform = `translate(${((v.x + 1) / 2 * canvas.clientWidth).toFixed(1)}px,${((1 - v.y) / 2 * canvas.clientHeight).toFixed(1)}px)`; if (e.lastChild.textContent !== l.name) e.lastChild.textContent = l.name; } }
}

// ---- Every frame
const log = { t: [], make: 0, js: 0 };
function size() { const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2) * q; if (gl.getPixelRatio() !== d || gl.w !== w || gl.h !== h) { gl.setPixelRatio(d); gl.setSize(gl.w = w, gl.h = h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } }
let slow = 0, good = 0;
function adapt(ms) { if (ms > 100) return; if (ms > 21) { slow++; good = 0; } else { slow = Math.max(0, slow - .4); good++; } if (slow > 30 && q > .5) { q = Math.max(.5, q * .87); slow = 0; adapt.wait = Math.min(7200, (adapt.wait || 1200) * 2); } if (good > (adapt.wait || 1200) && q < 1) { q = Math.min(1, q / .87); good = 0; } }
let told = 0, boosting = 0; const BASE = { free: 0, trial: .24, race: .34, tricks: .16 };
function tell() {
  if (now - told < .03 || !sound.node) return; told = now; const title = phase === 'door' && !show.on, on = (title || show.on || phase === 'ride' || phase === 'count' || (phase === 'done' && $('done').hidden)) && !paused, s = clamp(S.speed / 33), k = clamp(S.speed / 26) ** 1.5; const flow = phase === 'count' ? .2 : clamp(BASE[mode] + k * .44 + Math.min(.22, S.chain * .055) + S.boost * .18 + Math.min(.12, S.streak * .012)) * (1 - .8 * clamp(S.calm) * clamp(1.3 - S.speed / 14)), end = life.scene.on && life.scene.band ? .5 : 0;
  sound.tell([on ? s : 0, on && !title ? Math.max(flow, end) : 0, S.air && S.airTime > .12 ? 1 : 0, clamp(S.slip / 6), S.rail, S.boost, S.down > 0 ? 1 : 0, 1 - S.snow, S.lean, on ? 1 : 0, title || life.company.silent && !life.circle.on ? 0 : 1, life.hush]); if (S.boost && !boosting && on && !title) sound.hit(10); boosting = S.boost;
}
/** Everything on screen fades while someone sits, and comes back when they touch anything */
let touched = 0; for (const n of ['pointerdown', 'pointermove', 'keydown', 'touchstart']) addEventListener(n, () => { touched = performance.now(); }, { passive: true, capture: true });
function stillness() { const x = life.timer, e = $('timer'), b = life.busy; if (e.textContent !== x) e.textContent = x; e.classList.toggle('on', !!x && phase === 'ride' && !paused); if (input.pushed) touched = performance.now(); body.classList.toggle('hush', b?.kind === 'still' && b.on && !paused && performance.now() - Math.max(touched, b.over ? b.mark - (b.ran - b.long) * 1000 : 0) > 4000); body.classList.toggle('sat', b?.kind === 'still'); }
let awake = null; const lock = async () => { try { awake = await navigator.wakeLock?.request('screen') ?? null; } catch {} };
function hud(dt, asked) {
  $('speed').firstChild.textContent = Math.round(S.speed * 3.6); if (!paused) { boost.tick(S.meter, dt, S.boost > 0, asked); if (phase === 'ride' && !calm() && S.d < info.len) fork.tick(); else $('fork').classList.remove('show'); } { const o = phase === 'ride' ? life.goal : null, e = $('aim'); e.classList.toggle('show', !!o?.on); if (o) for (const [k, x] of [[0, o.what], [1, o.now]]) if (e.children[k].textContent !== x) e.children[k].textContent = x; } const T = $('tally').children, left = `${count(Math.max(0, info.len - S.d) / 10) * 1 ? (Math.max(0, info.len - S.d) / 1000).toFixed(1) : '0.0'} km to go`, chain = S.chain > 1 ? ` × ${S.chain}` : '', set = (e, x) => { if (e.textContent !== x) e.textContent = x; };
  if (mode === 'race') { set(T[0], `${S.place} / 6`); set(T[1], clock(S.t)); } else if (mode === 'trial') { set(T[0], clock(S.t)); set(T[1], run?.best ? `Best ${clock(run.best.v)}` : `Gold ${clock(info.par * .93)}`); } else { set(T[0], count(S.score)); set(T[1], 'Score' + chain); }
  set(T[2], `${left}\nNotes ${S.got} of ${info.notes}`);
}
/** What the hands are doing while stopped, and presses made for the player by a button on screen */
function hands(i, dt) {
  if (life.scene.on) { const e = life.scene, k = Math.hypot(i.steer, i.pitch) > .6 || i.jump > .5; e.pushed = k ? (e.pushed || 0) + dt : 0; if (e.t > 1 && (e.pushed > .35 || i.jump > .5 && !press)) e.end(); press = i.jump > .5; Object.assign(i, { steer: 0, pitch: 0, jump: 0, brake: 0, boost: 0, grab: 0 }); input.turn = 0; return; }
  if (fake) { Object.assign(i, fake.with); if ((fake.left -= dt) <= 0) fake = null; } const jump = i.jump > .5; if (life.busy) { if (jump && !press) life.leave(); i.jump = 0; } else if (life.mute) { if (!jump) life.mute = false; i.jump = 0; } press = jump; if (off && i.pitch < .2) off = false; if (off) i.pitch = 0;
}
/** Buttons for what can be done right here */
function chips() {
  const box = $('chips'), on = phase === 'ride' && !paused, c = on ? life.chips(S, run.over) : []; if (on && run.over && !life.busy && !life.scene.on && S.speed < 8) { if (!scenery.lift) c.push({ key: 'R', pad: '⧉', label: 'Back to top', act: () => fade(begin) }); c.push({ key: 'N', pad: 'LB', label: 'Next location', act: next }); }
  const how = input.kind, sign = how + c.map(x => x.key + x.label).join(); if (chips.sign === sign) return; chips.sign = sign; body.classList.toggle('choice', c.length > 0); box.classList.toggle('aloft', life.busy?.kind === 'lift'); box.replaceChildren(...c.map(x => { const b = document.createElement('button'); if (how !== 'Touch') { const k = document.createElement('kbd'); k.textContent = how === 'Keyboard' ? x.key : input.mark(x.pad); b.append(k); } b.append(x.label); b.onpointerdown = e => e.stopPropagation(); b.onclick = () => { b.blur(); x.act(); }; return b; }));
}
const next = () => fade(() => { face = (face + 1) % COUNT; chose(); load(); begin(); });
let fading = false, off = false; function fade(f) { if (fading) return false; fading = true; $('veil').classList.add('on'); setTimeout(() => { try { f(); } finally { $('veil').classList.remove('on'); fading = false; } }, params.has('still') ? 0 : 420); return true; }
const act = {
  env: () => ({ s: state, w: here.world, info, S, hill: hill(), tz: here.place?.tz, sky: skyNow, kit, aurora, face }), call, fade, jolt: k => { jolt = Math.max(jolt, k); }, kit: swap, ride: () => { fake = { with: { jump: 1 }, left: .15 }; }, off: () => { fake = { with: { pitch: 1 }, left: 1.3 }; }, heard: h => save.put('heard', h), rival: id => { const r = field.at?.[id - 1] ?? S; return { x: r.x, y: r.y + 2.15, z: r.z }; },
  /** Off the lift: at the top, on foot, with a new run ready */
  top() { begin(); const x = G.route(-5) + 3.5, z = 5; G.sit(x, G.height(x, z), z, 0); G.step(0); G.stand(x, z); S = G.step(0); life.company.again(S, true); life.group.again(S); way = 0; look(1, true); ground.fill(cam.position, U.uSun.value); },
  /** On the lift, partway up, seen from in front with the valley behind */
  aloft() { S = G.step(.02); way = wrap(life.busy.yaw + Math.PI - .42); input.tilt = 0; input.looked = -1e9; life.eyes = null; look(1, true); ground.fill(cam.position, U.uSun.value); },
  /** For whoever has come along: the day, whether there is music to turn off, whether somewhere is in the picture, how far outside every trail this is, and what to do once something has happened */
  day: today, music: () => sound.ctx?.state === 'running' && !!sound.node, sees(o) { p3.set(o.x, o.y + 1, o.z).project(cam); return p3.z < 1 && Math.abs(p3.x) < 1.1 && Math.abs(p3.y) < 1.1; }, outside: () => Math.min(...lanes.filter(l => !l.i || S.d > l.d0 && S.d < l.d1).map(l => { const q = G.lane(l.i, S.d); return Math.abs(S.x - q.x) - q.w; })), 
  /** It has happened, whatever comes next */
  met(had, looks) { save.put('with', had); save.put('looks', looks); built.fly(life.company.friends); },
  /** Here and now, for a Moment kept a little later */
  jot(who, name) { const k = `with-${who.toLowerCase()}`; return record(`${k}_${here.world.lat}_${here.world.lon}_${today()}`, k, name); },
  /** The end of an ending: the picture, and how many that makes */
  async together(m, who, first, seen) { const { p } = life.ending, jpg = seen ? await snap() : null; save.add(m, jpg); if (!seen) return; if (life.ending.on && life.ending.p === p) card(jpg, m.name, who, first); else call(m.name, `People ${life.company.friends.length} of ${ALL}`, true, 3600); },
  /** The same, with everyone in it */
  async gathered(m, first) { const jpg = await snap(); save.add(m, jpg); if (life.circle.on) card(jpg, m.name, null, first); }, round,
  fresh: () => S = G.step(0), staged(yaw) { way = yaw; input.tilt = 0; life.eyes = null; touched = 0; $('kept').hidden = true; body.classList.add('ending'); look(1, true); }, resumed(turned) { body.classList.remove('ending'); card.away(); input.clear(); idle = 0; input.looked = performance.now(); if (turned) look(1, true); },
  /** Whether somewhere is taken, and whether one place can be seen from another */
  taken: (x, z, r) => film.on.blocks().some(([a, b, k]) => Math.hypot(a - x, b - z) < k + r) || scenery.folks.some(f => !f.left && Math.hypot(f.x - x, f.z - z) < r + .3),
  open: (e, x, y, z, folk = true) => !film.hidden(e.x, e.z, x, z, [...film.on.blocks(true), ...!folk ? [] : scenery.folks.filter(f => !f.left && Math.abs(f.z - z) < 12).map(f => [f.x, f.z, .4])]) && !film.over(e.x, e.y, e.z, x, y, z),
  /** What animals have to walk round, and what kind of country it is */
  around: () => ({ trees: trees.list.slice(0, (trees.count || 0) * 4), folks: scenery.folks, earth: info.earth, high: face === 4 || face === 1 }), settled() { way = life.busy.yaw; input.tilt = -.02; input.looked = performance.now(); lock(); },
  shown(o) { const box = $('sight'); box.hidden = !o; if (o) { box.querySelector('b').textContent = o.name; list(box.querySelector('dl'), o.rows); } },
};
// A phone that starts to put the page away and then doesn't can leave it without frames, or without its graphics
let turn = 0, drawn = 0, gone = 0; const lapses = { frames: 0, graphics: 0 };
function frame(ms) { turn = requestAnimationFrame(frame); drawn = performance.now(); if (!params.has('still')) tick(ms); }
setInterval(() => { if (document.hidden || !drawn || performance.now() - drawn < 900) return; lapses.frames++; cancelAnimationFrame(turn); frame(performance.now()); }, 450);
canvas.addEventListener('webglcontextlost', () => { gone = ++lapses.graphics; setTimeout(() => { $('lost').hidden = !gone; }, 2500); }); canvas.addEventListener('webglcontextrestored', () => { gone = 0; $('lost').hidden = true; trees.shaded = null; });
$('b-lost').onclick = () => location.reload();
function tick(ms, draw = true) {
  const raw = ms - (last || ms), dt = clamp(raw / 1000, 0, .05); last = ms; input.playing = (phase === 'ride' || phase === 'count') && !paused && !$('find').open; const quiet = ready && S && calm(); input.walk = ready && S && phase === 'ride' && (S.foot > .5 || !!life.busy); input.stay = !!quiet; input.air = !!S?.air; input.speed = S?.speed ?? 0; input.eta = S?.eta ?? 9; input.over = !!run?.over && phase === 'ride'; const i = input.read(dt); if (!ready || !S) return; const t0 = performance.now(); now = ms / 1000 % 3600;
  if (raw > 0 && raw < 1000) { log.t.push(raw); if (log.t.length > 600) log.t.shift(); if (!document.hidden) adapt(raw); } size(); U.uT.value = now; spray.material.uniforms.uNow.value = now; spray.material.uniforms.uH.value = gl.domElement.height * 1.0; const b = sound.beat; U.uBeat.value = b === 9 ? .3 : Math.exp(-3.2 * (b < 0 ? b + sound.len : b) / sound.len);
  if (!paused && !gone) {
    if (phase === 'count') counting(dt); scenery.move(dt); life.carry(dt); if (phase === 'ride' && (!params.has('auto') || quiet)) { hands(i, dt); i.beat = b; i.view = way + input.turn; G.input(i); } else if (!show.on) G.auto(); S = G.step(dt); const ev = G.events(); if (phase === 'ride') { run.tape.add(S); if (S.air) run.air += dt; } ev.forEach(happen);
    if (phase === 'door' && S.finished && !show.on) attract(); show.tick(dt); look(dt); me.pose(S, dt, true); notes.lean(S); track.add(S, now); spray.from(S, dt, now);
    const others = []; for (let k = 0; k < field.n; k++) { const r = G.rival(k); others.push(Object.assign(r, { id: k + 1 })); rivals[k].pose(r, dt); U.uOthers.value[k].set(r.x, r.y, r.z, 1); if (Math.hypot(r.x - S.x, r.z - S.z) < 60) spray.from(r, dt, now, .35); }
    if (run?.ghost && phase === 'ride') { const o = run.ghost.at(S.t); ghost.visible = !!o && !o.over && Math.hypot(o.x - S.x, o.z - S.z) > 1.2; if (o) ghost.pose(o, dt); }
    const along = life.company.tick(dt, S); if (along) spray.from(along, dt, now, .35); const pals = life.group.tick(dt, S); if (life.ending.on) { pals.length = 0; for (const m of life.group.with) m.body.visible = false; } else for (const m of life.group.list) if (m.here) m.body.visible = true; for (const r of pals) if (Math.hypot(r.x - S.x, r.z - S.z) < 60) spray.from(r, dt, now, .35); life.tick(dt, now, S, { live: phase === 'ride', over: !!run?.over, mode, rivals: others, view: way, tilt: input.tilt, glance }); life.breathe(dt, i); if (life.scene.on) { U.uLamp.value.x = eye.x; U.uLamp.value.y = eye.y + .5; U.uLamp.value.z = eye.z; U.uLampDir.value.copy(aim).sub(eye).normalize(); } U.uLamp.value.w = (light.lamp || 0) * (1 - .9 * life.hush); if (!field.n) U.uOthers.value.forEach((o, k) => { const r = k < 4 && pals[k], a = animals.list[k]; if (r) o.set(r.x, r.y, r.z, 1); else if (a) o.set(a.position.x, a.position.y - .8 + a.k.body[0][1] * (1 - .6 * a.lie), a.position.z, 0); else o.set(0, -9999, 0, 0); }); if (along) U.uOthers.value[4].set(along.x, along.y, along.z, 1); field.at = others; if (state) falling.update(cam, state, dt);
  }
  tell(); const t1 = performance.now(); log.left = ground.update(cam.position, U.uSun.value, phase === 'ride' ? 2.5 : 6); trees.update(gl, t.set(S.x, S.y, S.z)); log.make = Math.max(log.make * .98, performance.now() - t1);
  scenery.update(now, gl.domElement.height); sky.update(gl.domElement.height); talk.update(paused ? 0 : dt, cam, v, gl.w, gl.h); chips(); stillness(); body.classList.toggle('calm', calm()); body.classList.toggle('walk', !!input.walk); gl.info.reset(); if (phase === 'ride' && !paused) outlook(); if (draw) { gl.render(scene, cam); if (shot) { const { ok } = shot; shot = null; photo(gl.domElement).then(ok, () => ok(null)); } } log.js = log.js * .95 + (performance.now() - t0) * .05; if (phase !== 'door') hud(dt, i.boost > .5);
}
function data() {
  if ($('data').hidden) return; const s = [...log.t].sort((a, b) => a - b), at = p => s[Math.min(s.length - 1, s.length * p | 0)] || 0, mean = s.reduce((a, b) => a + b, 0) / (s.length || 1);
  list($('data').firstChild, { Mountain: hill(), 'Conditions from': named(), Ground: info ? (info.line > info.len ? 'Snow' : (info.line > 0 ? `Snow to ${count(info.line)} m, then ` : '') + ['grass', 'sand', 'volcanic ash'][info.earth]) : '', Jumps: info?.jumps, Rails: info?.rails, Trails: lanes.length, Objects: info?.things, People: scenery.people, 'Frames per second': (1000 / mean).toFixed(0), 'Frame time, median': at(.5).toFixed(1) + ' ms', 'Frame time, slowest 1%': at(.99).toFixed(1) + ' ms', 'Script per frame': log.js.toFixed(1) + ' ms', 'Terrain, longest': log.make.toFixed(1) + ' ms', Resolution: `${gl.domElement.width} × ${gl.domElement.height} (${Math.round(q * 100)}%)`, Triangles: gl.info.render.triangles.toLocaleString(), 'Draw calls': gl.info.render.calls, Input: input.last, Touches: input.fingers, 'Touches cancelled': input.lost, 'Graphics restarts': lapses.graphics, 'Frame restarts': lapses.frames, Controller: input.barred ? `Blocked (${input.barred})` : input.pad || 'None detected', Sound: sound.ctx?.state || 'Off', 'Sound delay': sound.ctx ? Math.round(sound.latency * 1000) + ' ms' : '–', Graphics: data.gpu ??= (() => { const g = gl.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL).replace(/^ANGLE \(|\)$/g, '') : 'Unknown'; })() });
}
setInterval(data, 500);

// ---- Moments: what was there to be met, kept with a picture of it
const watch = new Watch(), p3 = new Vector3(), d3 = new Vector3(), keeping = new Set(), glance = {}; let shot = null, looked = 0;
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
function doing() { const b = life.busy?.kind, g = scenery.guest, c = life.company, all = [...c.on ? [c.name] : [], ...life.group.with.map(m => m.p.name)], w = all.length && (b !== 'lift' || g?.own) ? ` with ${names(all)}` : ''; return alone(b, g).replace(/(,|$)/, `${w}$1`); }
function alone(b, g) { return b === 'lift' ? 'On the lift' + (g && !g.own ? ` with ${talk.who(g.v).name}` : '') : b === 'still' ? 'Meditating' : b === 'sit' ? 'Sitting' : b === 'scope' ? 'At the telescope' : S.foot > .5 ? S.speed > .3 ? 'Walking' : 'Standing' : S.parked > .5 ? 'Stopped' : phase === 'count' ? 'At the start' : `Riding, ${Math.round(S.speed * 3.6)} km/h`; }
/** Where, when, and what it was like */
function record(id, kind, name) { const c = context({ ...act.env(), trick: null, crash: false }), m = skyNow?.moon; return { id, kind, name, at: Date.now(), hill: hill(), spot: faceName(face), from: named(), lat: here.world.lat, lon: here.world.lon, face, tz: here.place?.tz, weather: weather().join(', '), moon: m ? m.alt > 0 ? `${Math.round(m.lit * 100)}% lit` : 'Below the horizon' : '', music: state?.beat ? `${c.key}, ${c.bpm} beats a minute` : '', doing: doing() }; }
/** What was just kept, for a few seconds: the picture, its name, and how many people that makes */
const FIRE = ['#b5492c', 'M12 3c1 4 5 6 5 10.500a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500 .5 1.500 1.500 2 2 2 .5-3-.5-5.500 1-8'];
function card(jpg, name, who, first) {
  const box = $('kept'), n = life.company.friends.length, [dye, d] = who ? INVITES[who].flag : FIRE; $('k-pic').hidden = !jpg; if (jpg) $('k-pic').src = jpg; $('k-name').textContent = name; $('k-flag').style.background = dye; $('k-flag').querySelector('path').setAttribute('d', d); $('k-count').textContent = `People ${n} of ${ALL}`; $('k-more').textContent = !first ? '' : !who ? 'At the fire past every finish' : n === ALL ? 'Everyone is at the fire past the finish' : `${who} can join any free ride`; $('k-more').hidden = !first;
  box.hidden = false; box.classList.remove('gone'); box.style.animation = 'none'; box.offsetWidth; box.style.animation = ''; clearTimeout(card.off);
}
/** It goes when the ending does, so it is never over the slope while you ride */
card.away = () => { const box = $('kept'); if (box.hidden) return; box.classList.add('gone'); clearTimeout(card.off); card.off = setTimeout(() => { box.hidden = true; }, 700); };
async function met(kind, name) { const id = `${kind}_${here.world.lat}_${here.world.lon}_${today()}`; if (save.has(id) || keeping.has(id)) return; keeping.add(id); try { const m = record(id, kind, name); if (await save.add(m, await snap())) call(name, 'Kept in Moments', true, 3600); } finally { keeping.delete(id); } }
/** Twice a second. Lights in the sky count only where readings say so, not on the nights the game puts them on by itself. */
function outlook() {
  const t = performance.now(), dt = Math.min(1, (t - looked) / 1000); if (dt < .5 || !state || !here.peek) return; looked = t; const w = here.world, s = state, unix = Date.now() / 1000, a = here.peek(w, unix), b = here.peek(w, unix + 120); if (outlook.day !== today() || outlook.of !== w) { outlook.day = today(); outlook.of = w; let off = w.lon / 15 * 36e5; try { off = Date.parse(new Date().toLocaleString('sv', { timeZone: here.place?.tz }).replace(' ', 'T') + 'Z') - Date.now(); } catch {} outlook.corner = corner(outlook.day * 864e5 - off, (outlook.day + 1) * 864e5 - off, w.lat); }
  for (const o of watch.look(dt, { alt: a.alt, sunaz: a.sunaz, rising: b.alt > a.alt, climbs: b.moonalt > a.moonalt, moon: skyNow && { ...skyNow.moon, name: 'Moon' }, planets: skyNow?.planets, clear: s.cloud < .6 && s.haze < .6, aurora: isFinite(w.kp) ? s.aurora : 0, began: isFinite(w.temp) ? watch.weather(t / 1000, s) : null, corner: outlook.corner }, insight)) met(o.kind, o.name);
  for (const a of animals.list) { a.seen = close(a) ? (a.seen || 0) + dt : 0; if (a.seen > 2) met(a.name, a.name[0].toUpperCase() + a.name.slice(1)); }
  if (life.company.on) { const calm = s.cloud < .6 && s.haze < .6; glance.animal = animals.list.some(a => a.seen > 2); glance.sun = life.company.looks && a.alt > 0 && calm && facing(sky.u.uSunAt.value); glance.planet = life.company.looks && a.alt < -5 && calm && skyNow?.planets.find(p => p.alt > 3 && insight(p.az, p.alt))?.name || ''; } else glance.animal = glance.sun = glance.planet = false;
}
const album = new Album({
  save, rows: (dl, rows) => list(dl, rows), shut() { $('stop').hidden = !(paused || menuOpen); $('b-moments').focus({ focusVisible: input.last !== 'Touch' }); },
  /** The one in front of the player, chosen by them */
  async keep() { const m = record(`kept_${here.world.lat}_${here.world.lon}_${Date.now()}`, 'kept', faceName(face)); await save.add(m, await snap()); },
  /** To the same mountain as it is now */
  go(m) { opened ??= sound.open(); fade(() => { face = m.face >= 0 && m.face < COUNT ? m.face : face; chose(); start({ lat: m.lat, lon: m.lon, name: m.from, tz: m.tz }); }); },
});
$('b-moments').onclick = () => { $('stop').hidden = true; album.open(phase === 'ride'); };
/** The last place chosen, where the page has to be told. It lives where Sound of Now's own code looks for it. */
const home = { up() { try { const h = JSON.parse(localStorage.getItem('now-home')); if (h) save.put('home', h); } catch {} }, down() { const h = save.get('home'); try { if (h) localStorage.setItem('now-home', JSON.stringify(h)); } catch {} } };
/** What another device has chosen or done since */
function resume() { kit = save.get('kit', kit); view = Math.max(0, VIEWS.findIndex(x => x.name === save.get('view'))); for (const k in seen) seen[k] = Math.max(seen[k], save.get('seen')?.[k] || 0); if (life) { life.heard = { ...save.get('heard') }; life.company.had = { ...save.get('with') }; life.company.seen = { ...save.get('looks') }; if (info) built.fly(life.company.friends); } }

// ---- Watching. Left alone for a while, the title clears, the music comes in, and someone on their best day rides one location after another until anything is touched.
const LEFT = 15e3, AWAKE = 18e5, film = new Film({
  height: (a, b) => G.height(a, b), blocks: bare => { /* after the trees, the list has a shadow for everyone standing about */ const o = []; for (let i = 0, l = trees.list; i < ((bare ? trees.wood : trees.count) || 0) * 4; i += 4) if (Math.abs(l[i] - S.x) < 75 && Math.abs(l[i + 1] - S.z) < 95) o.push([l[i], l[i + 1], .9]); for (const k of scenery.all) if (['house', 'cabin', 'hut', 'tent', 'machine', 'tower', 'crate', 'block', 'logs', 'stall'].includes(k.kind) && Math.abs(k.z - S.z) < 95) o.push([k.x, k.z, Math.max(k.w, k.l) + .7]); return o; },
  line(d) { let on = 0, least = 1e9; for (const l of lanes) { if (l.i && (S.d < l.d0 || S.d > l.d1)) continue; const o = Math.abs(G.lane(l.i, S.d).line - S.x); if (o < least) { least = o; on = l.i; } } const l = lanes[on], q = G.lane(on && d > l.d0 && d < l.d1 ? on : 0, d); return { x: q.line, mid: q.x, w: q.w }; },
});
const show = {
  on: false, staged: false, since: 0, n: Math.floor(Math.random() * 9999), get heard() { return sound.ctx?.state === 'running' && !!sound.node; },
  tick(dt) {
    const t = performance.now(); if (phase !== 'door' || fading) return; if (!this.on) { if (ready && !menuOpen && !album.on && !$('find').open && !document.hidden && t - Math.max(touched, this.since) > LEFT) this.start(); return; }
    $('watch').classList.toggle('mute', !this.heard && !this.asked); if (awake && t - this.at > AWAKE) { awake.release?.().catch(() => {}); awake = null; } if (this.staged && S.finished && (this.over += dt) > 4.5) fade(() => { if (!this.on) return; face = (face + 1) % COUNT; load(); });
  },
  start() { this.on = true; this.staged = this.asked = false; this.at = performance.now(); document.activeElement?.blur?.(); $('watch').lastChild.textContent = input.last === 'Touch' ? 'Tap for sound' : 'Press any key for sound'; body.classList.add('watch'); lock(); setTimeout(() => this.on && fade(() => this.on && this.stage()), 1500); },
  /** From the top. A few runs are tried out first, unseen, and the best of them is this one. */
  stage() { phase = 'door'; paused = false; dress('door'); clear(); field(0); ghost.visible = false; run = null; this.staged = true; this.over = 0; G.restart(kit, 0, 0); this.falls = G.ace(this.n++); G.go(); S = G.step(0); G.events(); film.begin(G.built(info).jumps); look(0, true); ground.fill(cam.position, U.uSun.value); },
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
async function start(p) {
  opened ??= sound.open(); sound.wake()?.catch(() => {}); let ok = true; try { await opened; } catch (e) { opened = null; ok = false; console.error(e); }
  if (p) await settle(p); if (ok && !sound.node) sound.play(here.world); else if (ok && p) sound.play(here.world); begin(); log.t.length = 0; lock();
}
function pause(on = !paused) { if (phase !== 'ride' && phase !== 'count') return; if (!on && dirty) return start(); paused = on; $('stop').hidden = !on; body.classList.toggle('still', on); if (on) { sound.volume(0); pages.home(); picks(); list($('keys'), { ...GUIDE[input.kind], ...Object.fromEntries(Object.entries(WALK[input.kind]).filter(([k]) => !/Pause|Look/.test(k))) }); $('b-on').focus({ focusVisible: input.last !== 'Touch' }); } else { document.activeElement?.blur?.(); input.clear(); sound.wake()?.catch(() => {}); } }
/** The same panel, from the title */
function menu(on = !menuOpen, same = false) { menuOpen = on; $('stop').hidden = !on; $('door').classList.toggle('under', on); if (on) { if (!same) pages.home(); picks(); list($('keys'), GUIDE[input.kind]); pages.focus(same ? null : $('b-on')); } else $('go').focus({ focusVisible: false }); }
const again = () => { if (phase === 'door' || $('find').open) return; begin(); }, title = () => { sound.wake()?.catch(() => {}); $('stop').hidden = $('done').hidden = true; menuOpen = dirty = false; $('door').classList.remove('under'); mode = 'free'; life.group.clear(); attract(); picks(); };
async function away(p) { if (!await settle(p) || !opened) return; try { await opened; } catch { opened = null; return; } sound.wake()?.catch(() => {}); sound.play(here.world); }
/** Taken to another place in the world, and to any of its locations */
const elsewhere = () => { const from = ELSEWHERE.filter(p => p.name !== here.place?.name), to = from[Math.floor(Math.random() * from.length)]; opened ??= sound.open(); fade(async () => { face = Math.floor(Math.random() * COUNT); if (phase !== 'door') dirty = true; await away({ ...to }); }); };
// A guess from the time zone is replaced by the device's own answer, if it will give one
async function set() { if (!ready) return; $('door').classList.remove('under'); const g = here.place?.guess; opened ??= sound.open(); const p = g ? await device() : null; start(p && !p.guess ? p : null); }
$('go').onclick = set; $('door').onclick = e => { if (!e.target.closest('button')) set(); }; $('d-else').onclick = $('b-else').onclick = elsewhere; $('d-menu').onclick = () => menu(true); $('b-here').onclick = async () => { if (phase !== 'door') dirty = true; away(await device()); };
$('b-stop').onclick = () => pause(true); $('b-alone').onclick = () => { life.part(); picks(); if (pages.at === 'group') pages.focus(); }; $('b-on').onclick = $('r-on').onclick = () => phase === 'door' ? set() : pause(false); $('b-again').onclick = $('e-again').onclick = () => begin(); $('e-menu').onclick = title; $('b-data').onclick = () => { $('data').hidden = !$('data').hidden; data(); }; $('e-next').onclick = next; $('f-prev').onclick = () => move(-1); $('f-next').onclick = () => move(1); $('b-menu').onclick = () => phase === 'door' ? menu(false) : title();
/** Move between buttons in the direction pressed */
function nav(dx, dy) {
  if (input.playing) return; const box = $('find').open ? $('find') : !$('moment').hidden ? $('moment') : !$('moments').hidden ? $('moments') : !$('stop').hidden ? $('stop') : !$('done').hidden ? $('done') : $('door'), all = [...box.querySelectorAll('button')].filter(b => b.offsetParent), from = document.activeElement; if (!all.includes(from)) return all[0]?.focus({ focusVisible: true }); const mid = e => { const r = e.getBoundingClientRect(); return [r.left + (dy ? 0 : r.width / 2), r.top + r.height / 2]; }, [x, y] = mid(from); let win = null, least = 1e9;
  for (const b of all) { if (b === from) continue; const [u, w] = mid(b), a = (u - x) * dx + (w - y) * dy, c = Math.abs((u - x) * dy) + Math.abs((w - y) * dx); if (a > 6 && a + c * (dy ? .4 : 4) < least) { least = a + c * (dy ? .4 : 4); win = b; } } win?.focus({ focusVisible: true });
}
$('b-view').onclick = change;
input.on = { invite: () => phase === 'ride' && !paused && (life.busy?.kind === 'still' ? life.pick(3) : life.invite()), view: change, pause: () => album.on ? album.back() : !$('stop').hidden && pages.up() ? 0 : phase === 'door' ? menu() : phase === 'done' ? 0 : pause(), again, any: () => phase === 'door' && !menuOpen && set(), act: k => phase === 'ride' && !paused && (life.act(k) || S.foot > .5 || !!life.busy), toss: () => { if (phase === 'ride' && !paused) life.toss(); }, pick: i => phase === 'ride' && !paused && life.pick(i), next: () => { if (phase === 'ride' && !paused && run.over && !life.busy) next(); }, nav, press: () => { if (!input.playing) { const f = document.activeElement; f?.matches?.('button') ? f.click() : nav(0, 1); } }, back: () => { if ($('find').open) $('find').close(); else if (album.on) album.back(); else if (!$('stop').hidden && pages.up()) return; else if (menuOpen) menu(false); else if (paused) pause(false); else if (phase === 'done') title(); } };
// A controller's buttons bring the title back too, and do nothing else that time
for (const k in input.on) { const f = input.on[k]; input.on[k] = (...a) => { touched = performance.now(); return show.on ? (show.stop(), true) : f(...a); }; }
$('b-find').onclick = () => { $('find').showModal(); $('q').value = ''; $('hits').replaceChildren(); $('q').focus(); }; $('find').onclick = e => e.target === $('find') && $('find').close();
let qt; $('q').oninput = () => { clearTimeout(qt); qt = setTimeout(async () => { const w = $('q').value.trim(); if (w.length < 2) return $('hits').replaceChildren(); let r; try { r = await search(w); } catch { $('hits').textContent = 'Search unavailable'; return; } if ($('q').value.trim() !== w) return; $('hits').replaceChildren(...r.map(p => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = p.label || p.name; s.textContent = p.label ? p.name || '' : p.area; b.append(s); b.onclick = async () => { $('find').close(); Promise.resolve(remember(p)).then(home.up); if (phase !== 'door') dirty = true; await away(p); }; return b; })); if (!r.length) $('hits').textContent = 'No results'; }, 260); };
$('find').querySelector('form').onsubmit = e => { e.preventDefault(); $('hits').querySelector('button')?.click(); };
document.addEventListener('visibilitychange', () => { if (params.has('still')) return; if (document.hidden && !paused) { if (phase === 'ride' || phase === 'count') pause(true); else sound.volume(0); } else if (!document.hidden) { save.back(); if (sound.node) lock(); if (!paused && sound.node) sound.wake()?.catch(() => {}); } });
sound.onNote = e => sky.note(e, sound.latency); sound.onState = s => { state = s; };
setInterval(() => { if (paused || !sound.node || !opened || document.hidden) return; if (sound.ctx.state !== 'running') { sound.ctx.resume().catch(() => {}); return; } if (performance.now() - sound.heard > 6000 || Math.abs(Date.now() / 1000 - sound.clock) > 3) sound.play(here.world); }, 4000);

window.ride = { show, film, save, album, watch, met, insight, get scenery() { return scenery; }, get lanes() { return lanes; }, boost, laneName, log, input, sound, here, gl, cam, U, scene, get S() { return S; }, get G() { return G; }, get info() { return info; }, get phase() { return phase; }, get life() { return life; }, talk, sky, act, chips, heavens, get way() { return way; }, set way(a) { way = a; }, get state() { return state; }, set mode(m) { mode = m; picks(); }, set aurora(a) { aurora = a; sky.u.uSee.value.z = a; }, set view(i) { view = i; }, set face(f) { face = f; load(); }, set kit(k) { kit = k; attract(); }, light, tick, settle, start, begin, pause, me: () => me, look };
(async () => {
  const joined = save.join(globalThis.claude); G = await core(); ground = new Ground(G); trees = new Trees(G); built = new Built(G); scenery = new Scenery(G); life = new Life({ animals: animals = new Animals(G, gl, cam, scene), core: G, scenery, talk, sound, spray: spray = new Spray(), me: me = new Rider(0), sky, scene, on: act }); me.land = (x, z) => G.height(x, z); notes = new Notes(); track = new Track(G); falling = new Falling(); ghost = new Rider(5); ghost.visible = false; scene.add(ground, trees, built, scenery, track, notes, me, ghost, sky, spray, falling, animals); field(0); picks(); requestAnimationFrame(frame);
  // Another device may have moved on since this one was last used. Not worth a long wait.
  if (globalThis.claude?.use) { await Promise.race([joined, new Promise(r => setTimeout(r, 2500))]); face = save.get('face', face); home.down(); } resume(); joined.then(ok => { if (ok && phase === 'door') { resume(); picks(); } });
  const at = params.get('at')?.split(',').map(Number); if (params.has('mode')) mode = params.get('mode'); if (params.has('face')) face = +params.get('face'); if (!(face >= 0 && face < COUNT)) face = 0; if (params.has('auto')) mode = 'free'; await settle(at?.length === 2 && at.every(isFinite) ? { lat: at[0], lon: at[1], name: params.get('name') } : await first()); early();
})().catch(e => { console.error(e); $('more').textContent = `Failed to start (${e.message})`; });
