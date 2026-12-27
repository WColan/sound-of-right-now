import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { RideSound } from './sound.js';
import { core } from './core.js';
import { U, feel } from './light.js';
import { Ground } from './ground.js';
import { Trees } from './plants.js';
import { Built } from './built.js';
import { Falling, Notes, Spray, Track } from './effects.js';
import { Sky } from './sky.js';
import { GRABS, Rider } from './rider.js';
import { GUIDE, Input } from './input.js';
import { Here, device, first, remember, search } from './here.js';
import { Ghost, Tape, best, keep } from './store.js';

const $ = i => document.getElementById(i), body = document.body, params = new URLSearchParams(location.search), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (dt, t) => 1 - Math.exp(-dt / t);
const gl = new WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', stencil: false }); gl.info.autoReset = false; gl.autoClear = true;
const scene = new Scene(), cam = new PerspectiveCamera(62, 1, .3, 12000), sky = new Sky(), input = new Input($('view'), $('t-boost')), sound = new RideSound();
const MODES = { free: 'Free ride', trial: 'Time trial', race: 'Race', tricks: 'Tricks' }, KITS = ['Snowboard', 'Skis'];
let G, ground, trees, built, notes, track, spray, falling, me, ghost, rivals = [], S = null, state = null, mode = 'free', face = 0, kit = 0, day = 0, info = null, infos = [], phase = 'door', paused = false, opened = null, q = 1, last = 0, ready = false, run = null, now = 0;
try { ({ mode, face, kit } = { mode, face, kit, ...JSON.parse(localStorage.getItem('ride-pick')) }); if (!MODES[mode]) mode = 'free'; } catch {}

const here = new Here({ state(s) { light(s, state ? .35 : 1); }, name: line, world(w) { if (sound.node) sound.update(w); } });
function light(s, k) { feel(s, k); sky.feel(s); state = s; if (info) U.uEarth.value.set(+(info.earth === 1), +(info.earth === 2), s.green, 0); U.uLamp.value.w = clamp((3 - s.alt) / 7) * 1.15; body.style.setProperty('--tint', '#' + U.uTint.value.getHexString()); }
const named = () => { const p = here.place; return p ? p.name || `${Math.abs(p.lat).toFixed(1)}° ${p.lat < 0 ? 'S' : 'N'}, ${Math.abs(p.lon).toFixed(1)}° ${p.lon < 0 ? 'W' : 'E'}` : ''; };
const faceName = i => ['Summit', 'Steep', infos[i]?.earth ? 'Rocks' : 'Trees', 'Park'][i], clock = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`, count = n => Math.round(n).toLocaleString();
const key = (f = face, m = mode) => `${here.world.lat},${here.world.lon}:${day}:${f}:${m}`, timed = m => m === 'trial' || m === 'race';
function line() { $('line').textContent = named() + (here.place?.guess ? ' (from time zone)' : ''); }
function today() { const tz = here.place?.tz; let d; try { d = new Date().toLocaleDateString('en-CA', { timeZone: tz }); } catch { d = new Date().toLocaleDateString('en-CA'); } return Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5); }

// ---- Choosing
function picks() {
  const fill = (id, list, at, set) => { const box = $(id); while (box.children.length < list.length) { const b = document.createElement('button'), i = box.children.length; b.onclick = () => set(i); box.append(b); } list.forEach(([t, small], i) => { const b = box.children[i]; b.replaceChildren(t); if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s); } b.setAttribute('aria-pressed', i === at); }); };
  const save = () => { try { localStorage.setItem('ride-pick', JSON.stringify({ mode, face, kit })); } catch {} picks(); }, M = Object.keys(MODES);
  fill('modes', M.map(m => [MODES[m]]), M.indexOf(mode), i => { mode = M[i]; save(); }); fill('kits', KITS.map(k => [k]), kit, i => { kit = i; save(); attract(); });
  fill('faces', [0, 1, 2, 3].map(i => { const f = infos[i], b = best(key(i)); return [faceName(i), f ? `${(f.len / 1000).toFixed(1)} km, ↓ ${count(f.drop)} m` + (mode === 'free' ? '' : `\u00a0\nBest ${b ? timed(mode) ? clock(b.v) : count(b.v) : '–'}`) : '\u00a0']; }), face, i => { if (i !== face) { face = i; save(); load(); } }); for (const s of $('faces').querySelectorAll('small')) s.style.whiteSpace = 'pre-line';
}
function load() {
  day = today(); info = G.open(here.world, day, face); infos[face] = info; if (state) light(state, 1); ground.reset(); trees.reset(info.drop / info.len); built.build(info, d => d < info.line || info.line > info.len); notes.lay(G.notes(info), G, info.tones); attract(); picks();
}
async function settle(p) {
  ready = false; if (!await here.go(p)) return false; infos = []; load(); ready = true; const mine = here.n;
  for (let i = 0; i < 4; i++) if (!infos[i]) { await new Promise(r => setTimeout(r, 120)); if (mine !== here.n) return true; infos[i] = G.survey(here.world, day, i); picks(); } return true;
}

// ---- Runs
function clear() { track.reset(); notes.again(); $('calls').replaceChildren(); $('count').textContent = ''; $('done').hidden = $('stop').hidden = true; body.classList.remove('still'); }
function field(n) { while (rivals.length < n) { const r = new Rider(rivals.length + 1); rivals.push(r); scene.add(r); } rivals.forEach((r, i) => { r.visible = i < n; U.uOthers.value[i].set(0, -1e4, 0, 0); }); field.n = n; }
/** The slope behind the menu: a rider following today's line */
function attract() { phase = 'door'; paused = false; body.className = 'door' + (input.last === 'Touch' ? ' touch' : ''); clear(); field(0); ghost.visible = false; run = null; G.restart(kit, 0); G.go(); G.auto(); for (let i = 0; i < 90; i++) S = G.step(.1); G.events(); look(1, true); ground.fill(cam.position, U.uSun.value); if (!body.contains(document.activeElement) || document.activeElement === body) $('go').focus({ focusVisible: false }); }
function begin() {
  if (!ready) return; document.activeElement?.blur?.(); body.className = 'on' + (input.last === 'Touch' ? ' touch' : ''); paused = false; clear(); if (day !== today()) load(); body.className = 'on' + (input.last === 'Touch' ? ' touch' : '');
  const b = best(key()); G.restart(kit, mode === 'race' ? 5 : 0); field(mode === 'race' ? 5 : 0); run = { tape: new Tape(), splits: [], best: b, top: null, air: 0, start: null }; run.ghost = mode === 'trial' && b?.run ? new Ghost(b.run, b.kit) : null; ghost.visible = !!run.ghost; if (ghost.visible) ghost.ghost(.42);
  tips(); S = G.step(0); look(1, true); ground.fill(cam.position, U.uSun.value); input.clear(); if (opened) sound.wake()?.catch(() => {}); if (timed(mode)) { phase = 'count'; run.n = 3; run.wait = 1.1; run.prev = null; } else { phase = 'ride'; G.go(); }
}
// The controls, beside the first few starts on this device. The key has no day in it, so clearing out old courses leaves it alone.
let seen = 0; try { seen = +localStorage.getItem('ride:starts') || 0; } catch {}
function tips() { const g = GUIDE[input.last], show = seen < 3; $('tips').classList.toggle('gone', !show); if (!show) return; list($('tips'), Object.fromEntries(Object.entries(g).filter(([k]) => !/Restart|Pause|view/.test(k)))); seen++; try { localStorage.setItem('ride:starts', seen); } catch {} }
function finish() {
  phase = 'done'; const t = S.t, score = S.score, race = mode === 'race', rows = {}; let medal = '';
  if (mode === 'trial') medal = t <= info.par * .93 ? 'Gold' : t <= info.par ? 'Silver' : t <= info.par * 1.12 ? 'Bronze' : 'None'; if (mode === 'tricks') { const p = clamp(info.points, 12000, 50000); medal = score >= p ? 'Gold' : score >= p * .5 ? 'Silver' : score >= p * .25 ? 'Bronze' : 'None'; } if (race) medal = ['Gold', 'Silver', 'Bronze'][S.place - 1] || 'None';
  const v = timed(mode) ? t : score, old = run.best, better = !old || (timed(mode) ? v < old.v : v > old.v); run.tape.add(S); if (mode !== 'free' && better) keep(key(), day, { v, kit, splits: run.splits, ...(mode === 'trial' ? { run: run.tape.pack() } : {}) });
  if (race) rows.Place = `${S.place} of 6`; rows.Time = clock(t); if (mode !== 'free') { rows[old && !better ? 'Best' : 'Previous best'] = old ? timed(mode) ? clock(old.v) : count(old.v) : '–'; rows.Medal = medal; }
  if (mode === 'trial') rows['Gold, silver, bronze'] = [.93, 1, 1.12].map(k => clock(info.par * k).replace(/\.\d+/, '')).join(', '); if (mode === 'tricks') { const p = clamp(info.points, 12000, 50000); rows['Gold, silver, bronze'] = [1, .5, .25].map(k => count(p * k)).join(', '); }
  rows.Score = count(score); if (run.top) rows['Top trick'] = `${run.top.name}, ${count(run.top.v)}`; rows.Notes = `${S.got} of ${info.notes}`; rows['Top speed'] = `${Math.round(S.top * 3.6)} km/h`; rows['Time in the air'] = run.air.toFixed(1) + ' s'; rows.Falls = S.falls;
  setTimeout(() => { if (phase !== 'done') return; $('done').querySelector('h2').textContent = race ? `${S.place}${['st', 'nd', 'rd'][S.place - 1] || 'th'}` : mode === 'tricks' ? count(score) : clock(t); list($('done').querySelector('dl'), rows); $('done').hidden = false; body.classList.add('still'); $('e-again').focus({ focusVisible: input.last !== 'Touch' }); }, 1700);
}
const list = (dl, rows) => dl.replaceChildren(...Object.entries(rows).map(([k, x]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = x; d.append(a, b); return d; }));
function call(text, small, minor) { const d = document.createElement('div'), box = $('calls'); d.textContent = text; if (minor) d.className = 'minor'; if (small) { const s = document.createElement('small'); s.textContent = small; d.append(s); } while (box.children.length > 2) box.firstChild.remove(); box.append(d); setTimeout(() => d.remove(), 1900); }
function trickName(spins, flips, grab, rail) {
  const p = [], n = Math.abs(flips); if (n) p.push((n > 1 ? ['', '', 'Double ', 'Triple '][n] || n + '× ' : '') + (flips > 0 ? 'backflip' : 'frontflip')); if (spins) p.push(String(Math.abs(spins) * 180)); if (grab) p.push(GRABS[kit][grab]); if (rail) p.push(`Rail ${rail.toFixed(1)} s`); const s = p.join(' ') || 'Air'; return s[0].toUpperCase() + s.slice(1);
}
function happen([what, a, b, c, d, e, f, g, h]) {
  const mine = phase === 'ride'; if (what === 'land') { spray.burst(S, a, now); jolt = Math.max(jolt, a); } if (what === 'crash') { spray.burst(S, 1, now); jolt = 1.3; } if (!mine) { if (what === 'note') notes.take(a); return; }
  if (what === 'note') { sound.hit(0, b, c, d); notes.take(a); input.rumble(0, .25, 40); }
  if (what === 'jump') sound.hit(1, a); if (what === 'land') { sound.hit(2, a, c, +(Math.abs(d) < .11)); input.rumble(a, a * .6, 90 + 120 * a); }
  if (what === 'trick') { const name = trickName(a, b, c, d); if (!run.top || g * h > run.top.v) run.top = { name, v: g * h }; call(name, `+${count(g)}${h > 1 ? ` × ${h}` : ''}${f ? ', on the beat' : ''}${e < .5 ? ', rough landing' : ''}`); sound.hit(3, g, h, f); }
  if (what === 'crash') { sound.hit(4); call('Crash'); input.rumble(1, 1, 320); } if (what === 'railOn') { sound.hit(5, a); input.rumble(.2, .5, 120); } if (what === 'near') { sound.hit(6, 0, S.lean); call(`Near miss +${a}`, '', true); } if (what === 'phrase') { sound.hit(9); call(`Whole tune +${a}`, '', true); }
  if (what === 'split') { run.splits[a] = b; const o = run.best?.splits?.[a]; if (timed(mode)) call(clock(b), o ? `${b < o ? '−' : '+'}${Math.abs(b - o).toFixed(2)}` : '', true); } if (what === 'finish') { sound.hit(7); finish(); }
}
/** Three, two, one, on the beat when there is one */
function counting(dt) {
  const b = sound.ctx?.state === 'running' ? sound.beat : 9; let tick = false; run.wait -= dt;
  if (b !== 9 && sound.len) { const L = sound.len, y = b + sound.latency + .07, x = y > L / 2 ? y - L : y; tick = run.prev !== null && run.prev < 0 && x >= 0 && x < L / 4 && run.wait < .5; run.prev = x; if (tick) run.wait = .3; } else if (run.wait <= 0) { tick = true; run.wait = .8; }
  if (!tick) return; if (run.n > 0) { $('count').textContent = run.n; sound.hit(8, 0); run.n--; } else { $('count').textContent = ''; sound.hit(8, 1); phase = 'ride'; G.go(); }
}

// ---- Camera: rides along the slope, not at a height above the rider, so the way ahead stays in sight on steep ground
const VIEWS = [{ name: 'Standard', back: 5.4, up: 2.75, ahead: 1 }, { name: 'High', back: 9.5, up: 5.4, ahead: 1.25 }, { name: 'Close', back: 3.7, up: 1.75, ahead: .8 }];
let view = 0; try { view = Math.max(0, VIEWS.findIndex(x => x.name === localStorage.getItem('ride:view'))); } catch {}
function change() { if (phase !== 'ride' && phase !== 'count' || paused) return; view = (view + 1) % VIEWS.length; try { localStorage.setItem('ride:view', VIEWS[view].name); } catch {} call(`${VIEWS[view].name} view`, '', true); }
const eye = new Vector3(), aim = new Vector3(), v = new Vector3(), t = new Vector3(), w = new Vector3(), go = new Vector3(0, 0, -1), to = new Vector3(); let jolt = 0, fov = 60, orbit = 0;
function look(dt, jump) {
  v.set(S.vx, S.vy, S.vz); const sp = v.length(), dir = t.set(S.vx, 0, S.vz); if (dir.lengthSq() < 4 || S.down > 0) dir.copy(go); dir.normalize(); go.lerp(dir, jump ? 1 : ease(dt, .16)).normalize(); const wide = innerWidth / innerHeight, cine = phase === 'door' || phase === 'done', land = (a, b) => G.height(a, b);
  if (cine) {
    orbit += dt * .10; const a = phase === 'door' ? 2.5 + Math.sin(orbit * .9) * .55 : orbit * 2 + 2.6, r = (phase === 'door' ? 5.2 : 7) * (wide > 1 ? 1 : 1.15); w.set(S.x + Math.sin(a) * r, 0, S.z + Math.cos(a) * r); w.y = Math.max(land(w.x, w.z) + .75, S.y - .6);
    if (!jump) eye.addScaledVector(v, dt); eye.lerp(w, jump ? 1 : ease(dt, .5)); eye.y = Math.max(eye.y, land(eye.x, eye.z) + .7);
    w.set(S.x, S.y + 1, S.z); if (wide > 1) { v.set(eye.x - S.x, 0, eye.z - S.z).normalize(); w.x += v.z * -1.7; w.z += v.x * 1.7; } else w.y -= 1.75;
  } else {
    input.gaze(dt); const V = VIEWS[view], c = Math.cos(input.turn), s = Math.sin(input.turn), k = input.tilt, back = V.back + sp * .028 + (S.air ? .7 : 0), up = V.up * (1 + Math.max(0, k) * 1.9 + Math.min(0, k) * .45) - S.crouch * .2; to.set(go.x * c - go.z * s, 0, go.z * c + go.x * s);
    w.set(S.x - to.x * back, 0, S.z - to.z * back); w.y = Math.max((land(w.x, w.z) + land(w.x + to.x * 1.6, w.z + to.z * 1.6) - (S.air ? 9 : 0)) / 2 + up, S.y + up * (S.air ? 1 : .55));
    if (!jump) eye.addScaledVector(v, dt); eye.lerp(w, jump ? 1 : ease(dt, .13));
    // Over anything between here and the rider
    const chest = S.y + 1; eye.y = Math.max(eye.y, land(eye.x, eye.z) + 1.1, chest + (land((eye.x + S.x) / 2, (eye.z + S.z) / 2) + .5 - chest) * 2);
    // Look at the ground some way ahead, averaged so bumps don't nod the view
    const A = Math.min(22, 11 + sp * .32) * V.ahead; let y = 0; for (const m of [.6, 1, 1.4]) y += land(S.x + to.x * A * m, S.z + to.z * A * m) / 3; const rise = Math.atan2(S.y + 1 - eye.y, back) - .13; w.set(S.x + to.x * A, Math.max(y + 1.1, eye.y + Math.tan(rise) * (back + A)) - Math.min(0, k) * A * .42 - Math.max(0, k) * A * .25, S.z + to.z * A); // and keep the rider below the upper third
  }
  v.set(S.vx, S.vy, S.vz); if (!jump) aim.addScaledVector(v, dt); aim.lerp(w, jump ? 1 : ease(dt, cine ? .09 : .15));
  jolt *= Math.exp(-dt / .16); const shake = (jolt * .10 + clamp((sp - 24) / 40) * .018 + S.boost * .016) * (cine ? 0 : 1), n = (a, b) => Math.sin(now * a) * Math.sin(now * b + a); cam.position.set(eye.x + n(47, 31) * shake, eye.y + n(53, 37) * shake - jolt * .10 * (cine ? 0 : 1), eye.z + n(41, 29) * shake);
  cam.up.set(0, 1, 0); cam.lookAt(aim); if (!cine) cam.rotateZ(-S.lean * .05); fov += ((cine ? 44 : 58 + Math.min(15, sp * .40) + S.boost * 8) - fov) * (jump ? 1 : ease(dt, .28)); cam.fov = wide > 1 ? fov : Math.min(86, fov * 1.14); cam.aspect = wide; cam.updateProjectionMatrix();
}

// ---- Every frame
const log = { t: [], make: 0, js: 0 };
function size() { const d = Math.min(devicePixelRatio || 1, 2) * q; if (gl.getPixelRatio() !== d || gl.w !== innerWidth || gl.h !== innerHeight) { gl.setPixelRatio(d); gl.setSize(gl.w = innerWidth, gl.h = innerHeight, false); } }
let slow = 0, good = 0;
function adapt(ms) { if (ms > 100) return; if (ms > 21) { slow++; good = 0; } else { slow = Math.max(0, slow - .4); good++; } if (slow > 30 && q > .5) { q = Math.max(.5, q * .87); slow = 0; adapt.wait = Math.min(7200, (adapt.wait || 1200) * 2); } if (good > (adapt.wait || 1200) && q < 1) { q = Math.min(1, q / .87); good = 0; } }
let told = 0, boosting = 0; const BASE = { free: 0, trial: .24, race: .34, tricks: .16 };
function tell() {
  if (now - told < .03 || !sound.node) return; told = now; const on = (phase === 'ride' || phase === 'count' || (phase === 'done' && $('done').hidden)) && !paused, s = clamp(S.speed / 33), k = clamp(S.speed / 26) ** 1.5; const flow = phase === 'count' ? .2 : clamp(BASE[mode] + k * .44 + Math.min(.22, S.chain * .055) + S.boost * .18 + Math.min(.12, S.streak * .012));
  sound.tell([on ? s : 0, on ? flow : 0, S.air && S.airTime > .12 ? 1 : 0, clamp(S.slip / 6), S.rail, S.boost, S.down > 0 ? 1 : 0, 1 - S.snow, S.lean, on ? 1 : 0]); if (S.boost && !boosting && on) sound.hit(10); boosting = S.boost;
}
function hud() {
  $('speed').firstChild.textContent = Math.round(S.speed * 3.6); const bar = $('boost'); bar.firstChild.style.transform = `scaleX(${S.meter.toFixed(3)})`; bar.classList.toggle('on', S.boost > 0); const T = $('tally').children, left = `${count(Math.max(0, info.len - S.d) / 10) * 1 ? (Math.max(0, info.len - S.d) / 1000).toFixed(1) : '0.0'} km to go`, chain = S.chain > 1 ? ` × ${S.chain}` : '', set = (e, x) => { if (e.textContent !== x) e.textContent = x; };
  if (mode === 'race') { set(T[0], `${S.place} / 6`); set(T[1], clock(S.t)); } else if (mode === 'trial') { set(T[0], clock(S.t)); set(T[1], run?.best ? `Best ${clock(run.best.v)}` : `Gold ${clock(info.par * .93)}`); } else { set(T[0], count(S.score)); set(T[1], 'Score' + chain); }
  set(T[2], `${left}\nNotes ${S.got} of ${info.notes}`);
}
function frame(ms) { requestAnimationFrame(frame); if (!params.has('still')) tick(ms); }
function tick(ms, draw = true) {
  const raw = ms - (last || ms), dt = clamp(raw / 1000, 0, .05); last = ms; input.playing = (phase === 'ride' || phase === 'count') && !paused && !$('find').open; const i = input.read(dt); if (!ready || !S) return; const t0 = performance.now(); now = ms / 1000 % 3600;
  if (raw > 0 && raw < 1000) { log.t.push(raw); if (log.t.length > 600) log.t.shift(); if (!document.hidden) adapt(raw); } size(); U.uT.value = now; spray.material.uniforms.uNow.value = now; spray.material.uniforms.uH.value = gl.domElement.height * 1.0; const b = sound.beat; U.uBeat.value = b === 9 ? .3 : Math.exp(-3.2 * (b < 0 ? b + sound.len : b) / sound.len);
  if (!paused) {
    if (phase === 'count') counting(dt); if (phase === 'ride' && !params.has('auto')) { i.beat = b; G.input(i); } else G.auto(); S = G.step(dt); const ev = G.events(); if (phase === 'ride') { run.tape.add(S); if (S.air) run.air += dt; } ev.forEach(happen);
    if (phase === 'door' && S.finished) attract(); look(dt); me.pose(S, dt, true); track.add(S, now); spray.from(S, dt, now);
    for (let k = 0; k < field.n; k++) { const r = G.rival(k); rivals[k].pose(r, dt); U.uOthers.value[k].set(r.x, r.y, r.z, 1); if (Math.hypot(r.x - S.x, r.z - S.z) < 60) spray.from(r, dt, now, .35); }
    if (run?.ghost && phase === 'ride') { const o = run.ghost.at(S.t); ghost.visible = !!o && !o.over && Math.hypot(o.x - S.x, o.z - S.z) > 1.2; if (o) ghost.pose(o, dt); }
    if (state) falling.update(cam, state, dt); if (S.d > 260 && phase === 'ride') $('tips').classList.add('gone');
  }
  tell(); const t1 = performance.now(); log.left = ground.update(cam.position, U.uSun.value, phase === 'ride' ? 2.5 : 6); trees.update(gl, t.set(S.x, S.y, S.z)); log.make = Math.max(log.make * .98, performance.now() - t1);
  sky.update(); gl.info.reset(); if (draw) gl.render(scene, cam); log.js = log.js * .95 + (performance.now() - t0) * .05; if (phase !== 'door') hud();
}
function data() {
  if ($('data').hidden) return; const s = [...log.t].sort((a, b) => a - b), at = p => s[Math.min(s.length - 1, s.length * p | 0)] || 0, mean = s.reduce((a, b) => a + b, 0) / (s.length || 1);
  list($('data').firstChild, { Place: named(), Ground: info ? (info.line > info.len ? 'Snow' : (info.line > 0 ? `Snow to ${count(info.line)} m, then ` : '') + ['grass', 'sand', 'volcanic ash'][info.earth]) : '', Jumps: info?.jumps, Rails: info?.rails, 'Frames per second': (1000 / mean).toFixed(0), 'Frame time, median': at(.5).toFixed(1) + ' ms', 'Frame time, slowest 1%': at(.99).toFixed(1) + ' ms', 'Script per frame': log.js.toFixed(1) + ' ms', 'Terrain, longest': log.make.toFixed(1) + ' ms', Resolution: `${gl.domElement.width} × ${gl.domElement.height} (${Math.round(q * 100)}%)`, Triangles: gl.info.render.triangles.toLocaleString(), 'Draw calls': gl.info.render.calls, Input: input.last, Controller: input.barred ? `Blocked (${input.barred})` : input.pad || 'None detected', Sound: sound.ctx?.state || 'Off', 'Sound delay': sound.ctx ? Math.round(sound.latency * 1000) + ' ms' : '–', Graphics: data.gpu ??= (() => { const g = gl.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL).replace(/^ANGLE \(|\)$/g, '') : 'Unknown'; })() });
}
setInterval(data, 500);

// ---- Buttons
async function start(p) {
  opened ??= sound.open(); sound.wake()?.catch(() => {}); let ok = true; try { await opened; } catch (e) { opened = null; ok = false; console.error(e); }
  if (p) await settle(p); if (ok && !sound.node) sound.play(here.world); else if (ok && p) sound.play(here.world); begin(); log.t.length = 0; try { await navigator.wakeLock?.request('screen'); } catch {}
}
function pause(on = !paused) { if (phase !== 'ride' && phase !== 'count') return; paused = on; $('stop').hidden = !on; body.classList.toggle('still', on); if (on) { sound.volume(0); list($('keys'), GUIDE[input.last]); $('b-on').focus({ focusVisible: input.last !== 'Touch' }); } else { document.activeElement?.blur?.(); sound.wake()?.catch(() => {}); } }
const again = () => { if (phase === 'door' || $('find').open) return; begin(); }, menu = () => { sound.wake()?.catch(() => {}); $('stop').hidden = $('done').hidden = true; attract(); picks(); };
// A guess from the time zone is replaced by the device's own answer, if it will give one
$('go').onclick = async () => { const g = here.place?.guess; opened ??= sound.open(); const p = g ? await device() : null; start(p && !p.guess ? p : null); };
$('b-stop').onclick = () => pause(true); $('b-on').onclick = () => pause(false); $('b-again').onclick = $('e-again').onclick = () => begin(); $('b-menu').onclick = $('e-menu').onclick = menu; $('b-data').onclick = () => { $('data').hidden = !$('data').hidden; data(); }; $('e-next').onclick = () => { face = (face + 1) % 4; load(); begin(); };
/** Move between buttons in the direction pressed */
function nav(dx, dy) {
  if (input.playing) return; const box = $('find').open ? $('find') : !$('stop').hidden ? $('stop') : !$('done').hidden ? $('done') : $('door'), all = [...box.querySelectorAll('button')].filter(b => b.offsetParent), from = document.activeElement; if (!all.includes(from)) return all[0]?.focus({ focusVisible: true }); const mid = e => { const r = e.getBoundingClientRect(); return [r.left + (dy ? 0 : r.width / 2), r.top + r.height / 2]; }, [x, y] = mid(from); let win = null, least = 1e9;
  for (const b of all) { if (b === from) continue; const [u, w] = mid(b), a = (u - x) * dx + (w - y) * dy, c = Math.abs((u - x) * dy) + Math.abs((w - y) * dx); if (a > 6 && a + c * (dy ? .4 : 4) < least) { least = a + c * (dy ? .4 : 4); win = b; } } win?.focus({ focusVisible: true });
}
$('b-view').onclick = change;
input.on = { view: change, pause: () => phase === 'done' || phase === 'door' ? 0 : pause(), again, nav, press: () => { if (!input.playing) { const f = document.activeElement; f?.matches?.('button') ? f.click() : nav(0, 1); } }, back: () => { if ($('find').open) $('find').close(); else if (paused) pause(false); else if (phase === 'done') menu(); } };
$('b-find').onclick = $('d-find').onclick = () => { $('find').showModal(); $('q').value = ''; $('hits').replaceChildren(); $('q').focus(); }; $('find').onclick = e => e.target === $('find') && $('find').close();
let qt; $('q').oninput = () => { clearTimeout(qt); qt = setTimeout(async () => { const w = $('q').value.trim(); if (w.length < 2) return $('hits').replaceChildren(); let r; try { r = await search(w); } catch { $('hits').textContent = 'Search unavailable'; return; } if ($('q').value.trim() !== w) return; $('hits').replaceChildren(...r.map(p => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = p.label || p.name; s.textContent = p.label ? p.name || '' : p.area; b.append(s); b.onclick = async () => { $('find').close(); remember(p); await settle(p); if (sound.node) { sound.wake()?.catch(() => {}); sound.play(here.world); } }; return b; })); if (!r.length) $('hits').textContent = 'No results'; }, 260); };
$('find').querySelector('form').onsubmit = e => { e.preventDefault(); $('hits').querySelector('button')?.click(); };
document.addEventListener('visibilitychange', () => { if (params.has('still')) return; if (document.hidden && !paused) { if (phase === 'ride' || phase === 'count') pause(true); else sound.volume(0); } else if (!document.hidden && !paused && sound.node) sound.wake()?.catch(() => {}); });
sound.onNote = e => sky.note(e, sound.latency); sound.onState = s => { state = s; };
setInterval(() => { if (paused || !sound.node || !opened || document.hidden) return; if (sound.ctx.state !== 'running') { sound.ctx.resume().catch(() => {}); return; } if (performance.now() - sound.heard > 6000 || Math.abs(Date.now() / 1000 - sound.clock) > 3) sound.play(here.world); }, 4000);

window.ride = { log, input, sound, here, gl, cam, U, scene, get S() { return S; }, get G() { return G; }, get info() { return info; }, get phase() { return phase; }, get state() { return state; }, set mode(m) { mode = m; picks(); }, set view(i) { view = i; }, set face(f) { face = f; load(); }, set kit(k) { kit = k; attract(); }, light, tick, settle, start, begin, pause, me: () => me, look };
(async () => {
  G = await core(); ground = new Ground(G); trees = new Trees(G); built = new Built(G); notes = new Notes(); track = new Track(G); spray = new Spray(); falling = new Falling(); me = new Rider(0); ghost = new Rider(5); ghost.visible = false; scene.add(ground, trees, built, track, notes, me, ghost, sky, spray, falling); field(0); picks(); requestAnimationFrame(frame);
  const at = params.get('at')?.split(',').map(Number); if (params.has('mode')) mode = params.get('mode'); if (params.has('face')) face = +params.get('face'); await settle(at?.length === 2 && at.every(isFinite) ? { lat: at[0], lon: at[1], name: params.get('name') } : await first());
})().catch(e => { console.error(e); $('line').textContent = `Failed to start (${e.message})`; });
