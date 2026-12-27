// The game half of the engine, on the page's own thread.
import { engineBytes, pack } from '../../../now/web/src/audio.js';
export const N = 32, POINT = 7;
const STATE = ['x', 'y', 'z', 'fx', 'fy', 'fz', 'ux', 'uy', 'uz', 'vx', 'vy', 'vz', 'lean', 'crouch', 'air', 'airTime', 'spin', 'slip', 'load', 'landed', 'finished', 'turned', 'd', 'above', 'flip', 'grab', 'rail', 'down', 'meter', 'boost', 'score', 'chain', 'chainLeft', 'kit', 't', 'top', 'best', 'falls', 'snow', 'eta', 'got', 'streak', 'whole', 'place'];
const INFO = ['len', 'drop', 'earth', 'line', 'par', 'points', 'notes', 'jumps', 'rails', 'tones'];
export const EVENT = ['jump', 'land', 'trick', 'crash', 'up', 'railOn', 'railOff', 'near', 'note', 'phrase', 'finish', 'split', 'missed'];
const named = (keys, a) => { const o = {}; for (let i = 0; i < keys.length; i++) o[keys[i]] = a[i]; o.speed = Math.hypot(o.vx, o.vy, o.vz); return o; };
export async function core() {
  const x = (await WebAssembly.instantiate(await engineBytes(), {})).instance.exports, n = x.now_new(48000); let g = 0; const f = (p, k) => new Float32Array(x.memory.buffer, p, k);
  const make = (world, day, face) => { new Float64Array(x.memory.buffer, x.now_world(n), pack(world).length).set(pack(world)); return x.ride_new(x.now_world(n), Date.now() / 1000, day, face); }, info = h => named(INFO, f(x.ride_info(h), INFO.length));
  return {
    /** Length, drop and so on for one of today's four */
    survey(world, day, k) { const h = make(world, day, k), i = info(h); x.ride_free(h); return i; },
    open(world, day, face) { if (g) x.ride_free(g); g = make(world, day, face); return info(g); },
    restart: (kit, rivals) => x.ride_restart(g, kit, rivals), go: () => x.ride_go(g), input: i => x.ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost, i.grab, i.beat), auto: () => x.ride_auto(g), recover: () => x.ride_recover(g),
    step: s => named(STATE, f(x.ride_step(g, s), STATE.length)), rival: k => named(STATE, f(x.ride_rival(g, k), 40)),
    events() { const c = x.ride_events(g), a = f(x.ride_out(g), c * 9), o = []; for (let i = 0; i < c; i++) o.push([EVENT[a[i * 9]], ...a.slice(i * 9 + 1, i * 9 + 9)]); return o; },
    height: (a, b) => x.ride_height(g, a, b), route: d => x.ride_route(g, d), centre: d => x.ride_centre(g, d), width: d => x.ride_width(g, d),
    built(i) { const a = f(x.ride_built(g), (i.jumps + i.rails) * 7).slice(), cut = k => a.slice(k * 7, k * 7 + 7); return { jumps: Array.from({ length: i.jumps }, (_, k) => { const [px, pz, dx, dz, len, h, w] = cut(k); return { x: px, z: pz, dx, dz, len, h, w }; }), rails: Array.from({ length: i.rails }, (_, k) => { const r = cut(i.jumps + k); return { a: r.slice(0, 3), b: r.slice(3, 6), log: !!r[6] }; }) }; },
    notes: i => f(x.ride_notes(g), i.notes * 5).slice(),
    tile: (a, b, size, s) => f(x.ride_tile(g, a, b, size, s.x, s.y, s.z), (N + 1) ** 2 * POINT),
    trees: (a, b, r) => { const c = x.ride_trees(g, a, b, r); return f(x.ride_list(g), c * 6); },
  };
}
