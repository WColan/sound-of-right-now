import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { Sound } from '../../../now/web/src/audio.js';
import { core } from './core.js';
import { U, feel } from './light.js';
import { Ground } from './ground.js';
import { Trees } from './plants.js';
import { Sky } from './sky.js';
import { Rider } from './rider.js';
import { Input } from './input.js';
import { Here, device, first, remember, search } from './here.js';

const $ = i => document.getElementById(i), body = document.body, params = new URLSearchParams(location.search);
const gl = new WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', stencil: false }); gl.info.autoReset = false;
const scene = new Scene(), cam = new PerspectiveCamera(62, 1, .3, 12000), sky = new Sky(), rider = new Rider(), input = new Input($('view')), sound = new Sound();
let G, ground, trees, S = null, state = null, riding = false, paused = false, opened = null, q = 1, last = 0, ready = false;
const eye = new Vector3(), aim = new Vector3(), v = new Vector3(), t = new Vector3();

const here = new Here({
  state(s) { feel(s, state ? .35 : 1); sky.feel(s); state = s; },
  name: door, world(w) { if (riding) sound.update(w); },
});
const named = () => { const p = here.place; return p ? p.name || `${Math.abs(p.lat).toFixed(1)}° ${p.lat < 0 ? 'S' : 'N'}, ${Math.abs(p.lon).toFixed(1)}° ${p.lon < 0 ? 'W' : 'E'}` : ''; };
function door() { $('line').textContent = named() + (here.place?.guess ? ' (from time zone)' : ''); }
async function settle(p) { const r = c => Math.round(c * 10) / 10; ready = false; if (!await here.go(p)) return; G.open(r(p.lat), r(p.lon)); ground.reset(); trees.reset(); S = G.step(0); view(1, true); ready = true; }

// Camera: behind and above, leaning into speed, never underground
function view(dt, jump) {
  v.set(S[9], S[10], S[11]); const sp = v.length(), dir = t.set(S[9], 0, S[11]); if (dir.lengthSq() < 4) dir.set(S[3], 0, S[5]); dir.normalize();
  const want = new Vector3(S[0], S[1], S[2]).addScaledVector(dir, -(5.4 + sp * .045)); want.y += 2.1 + (S[14] ? .5 : 0); const k = jump ? 1 : 1 - Math.exp(-dt * 7.5);
  if (!jump) eye.addScaledVector(v, dt); eye.lerp(want, k); eye.y = Math.max(eye.y, G.height(eye.x, eye.z) + 1.15);
  const to = new Vector3(S[0], S[1] + 1.15, S[2]).addScaledVector(v, .16); if (!jump) aim.addScaledVector(v, dt); aim.lerp(to, jump ? 1 : 1 - Math.exp(-dt * 11));
  cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(aim); cam.rotateZ(-S[12] * .05);
  const wide = innerWidth / innerHeight, base = 58 + Math.min(18, sp * .5); cam.fov = wide > 1 ? base : Math.min(84, base * 1.12); cam.aspect = wide; cam.updateProjectionMatrix();
}

// Timing, for finding out what each device can do
const log = { t: [], make: 0, js: 0 };
function size() { const d = Math.min(devicePixelRatio || 1, 2) * q; if (gl.getPixelRatio() !== d || gl.w !== innerWidth || gl.h !== innerHeight) { gl.setPixelRatio(d); gl.setSize(gl.w = innerWidth, gl.h = innerHeight, false); } }
let slow = 0, good = 0;
function adapt(ms) { if (ms > 100) return; if (ms > 21) { slow++; good = 0; } else { slow = Math.max(0, slow - .4); good++; } if (slow > 30 && q > .5) { q = Math.max(.5, q * .87); slow = 0; adapt.wait = Math.min(7200, (adapt.wait || 1200) * 2); } if (good > (adapt.wait || 1200) && q < 1) { q = Math.min(1, q / .87); good = 0; } }

function frame(ms) {
  requestAnimationFrame(frame); const raw = ms - (last || ms), dt = Math.min(.05, raw / 1000); last = ms; const i = input.read(dt); if (!ready || !S) return; const t0 = performance.now();
  if (raw > 0 && raw < 1000) { log.t.push(raw); if (log.t.length > 600) log.t.shift(); if (!document.hidden) adapt(raw); }
  size(); U.uT.value = ms / 1000 % 3600;
  if (!paused) { if (riding && !params.has('auto')) G.input(i); else G.auto(); S = G.step(dt).slice(); if (S[20]) { G.restart(); S = G.step(0).slice(); view(1, true); } view(dt); rider.pose(S, dt); }
  const t1 = performance.now(); log.left = ground.update(cam.position, U.uSun.value, riding ? 2.5 : 6); trees.update(t.set(S[0], S[1], S[2])); log.make = Math.max(log.make * .98, performance.now() - t1);
  sky.update(); gl.info.reset(); gl.render(scene, cam); log.js = log.js * .95 + (performance.now() - t0) * .05;
  if (riding) { $('speed').firstChild.textContent = Math.round(Math.hypot(S[9], S[10], S[11]) * 3.6); $('drop').firstChild.textContent = Math.max(0, Math.round((3600 - S[22]) / 10) * 10); }
}
function data() {
  if ($('data').hidden) return; const s = [...log.t].sort((a, b) => a - b), at = p => s[Math.min(s.length - 1, s.length * p | 0)] || 0, mean = s.reduce((a, b) => a + b, 0) / (s.length || 1);
  const rows = { Place: named(), 'Frames per second': (1000 / mean).toFixed(0), 'Frame time, median': at(.5).toFixed(1) + ' ms', 'Frame time, slowest 1%': at(.99).toFixed(1) + ' ms', 'Script per frame': log.js.toFixed(1) + ' ms', 'Terrain, longest': log.make.toFixed(1) + ' ms', Resolution: `${gl.domElement.width} × ${gl.domElement.height} (${Math.round(q * 100)}%)`, Triangles: gl.info.render.triangles.toLocaleString(), 'Draw calls': gl.info.render.calls, Input: input.last, Controller: input.barred ? `Blocked (${input.barred})` : input.pad || 'None detected', Sound: sound.ctx?.state || 'Off', Graphics: data.gpu ??= (() => { const g = gl.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL).replace(/^ANGLE \(|\)$/g, '') : 'Unknown'; })() };
  $('data').firstChild.replaceChildren(...Object.entries(rows).map(([k, x]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = x; d.append(a, b); return d; }));
}
setInterval(data, 500);

async function start(p) {
  opened ??= sound.open(); sound.wake()?.catch(() => {}); body.classList.add('on'); try { await opened; } catch (e) { opened = null; console.error(e); }
  if (p) await settle(p); G.restart(); S = G.step(0).slice(); view(1, true); riding = true; pause(false); if (opened) sound.play(here.world); log.t.length = 0; try { await navigator.wakeLock?.request('screen'); } catch {}
}
function pause(on = !paused) { if (!riding) return; paused = on; $('b-stop').textContent = on ? 'Resume' : 'Pause'; if (on) sound.volume(0); else sound.wake()?.catch(() => {}); }
const again = () => { if (!riding) return; G.restart(); S = G.step(0).slice(); view(1, true); pause(false); };
// A guess from the time zone is replaced by the device's own answer, if it will give one
$('go').onclick = async () => { const g = here.place?.guess; opened ??= sound.open(); body.classList.add('on'); const p = g ? await device() : null; start(p && !p.guess ? p : null); }; $('b-stop').onclick = () => pause(); $('b-again').onclick = again; $('b-data').onclick = () => { $('data').hidden = !$('data').hidden; data(); };
input.on = { pause, again, start: () => { if (!riding && opened) start(); } };
$('b-find').onclick = $('d-find').onclick = () => { if (riding) pause(true); $('find').showModal(); $('q').value = ''; $('hits').replaceChildren(); $('q').focus(); };
$('find').onclick = e => e.target === $('find') && $('find').close();
let qt; $('q').oninput = () => { clearTimeout(qt); qt = setTimeout(async () => { const w = $('q').value.trim(); if (w.length < 2) return $('hits').replaceChildren(); let r; try { r = await search(w); } catch { $('hits').textContent = 'Search unavailable'; return; } if ($('q').value.trim() !== w) return; $('hits').replaceChildren(...r.map(p => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = p.label || p.name; s.textContent = p.label ? p.name || '' : p.area; b.append(s); b.onclick = () => { $('find').close(); remember(p); start(p); }; return b; })); if (!r.length) $('hits').textContent = 'No results'; }, 260); };
$('find').querySelector('form').onsubmit = e => { e.preventDefault(); $('hits').querySelector('button')?.click(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (riding && !paused) pause(true); } });
sound.onNote = e => sky.note(e, sound.latency); sound.onState = s => { state = s; };
setInterval(() => { if (!riding || paused || !sound.node || !opened) return; if (sound.ctx.state !== 'running') { sound.ctx.resume().catch(() => {}); return; } if (performance.now() - sound.heard > 6000 || Math.abs(Date.now() / 1000 - sound.clock) > 3) sound.play(here.world); }, 4000);

window.ride = { log, input, sound, here, gl, cam, U, get S() { return S; }, get q() { return q; }, start, pause };
(async () => {
  G = await core(); ground = new Ground(G); trees = new Trees(G); scene.add(ground, trees, rider, sky); requestAnimationFrame(frame);
  const at = params.get('at')?.split(',').map(Number); await settle(at?.length === 2 && at.every(isFinite) ? { lat: at[0], lon: at[1], name: params.get('name') } : await first());
})().catch(e => { console.error(e); $('line').textContent = `Failed to start (${e.message})`; });
