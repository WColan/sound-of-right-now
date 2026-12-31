// The game half of the engine, on the page's own thread.
import { engineBytes, pack } from '../../../now/web/src/audio.js';
export const N = 32, POINT = 8;
const STATE = ['x', 'y', 'z', 'fx', 'fy', 'fz', 'ux', 'uy', 'uz', 'vx', 'vy', 'vz', 'lean', 'crouch', 'air', 'airTime', 'spin', 'slip', 'load', 'landed', 'finished', 'turned', 'd', 'above', 'flip', 'grab', 'rail', 'down', 'meter', 'boost', 'score', 'chain', 'chainLeft', 'kit', 't', 'top', 'best', 'falls', 'snow', 'eta', 'got', 'streak', 'whole', 'place', 'rise', 'calm', 'wet', 'fell', 'tuck', 'skid', 'windx', 'windy', 'parked', 'foot', 'gait', 'hold', 'aim', 'cross'];
const INFO = ['len', 'drop', 'earth', 'line', 'par', 'points', 'notes', 'jumps', 'rails', 'tones', 'lanes', 'things', 'marks'];
/** What each lane can be, and what can stand on the mountain, in the order of `Way` and `Kit` in mountain.rs */
export const WAY = ['main', 'glade', 'cliff', 'rest', 'gully', 'tunnel', 'pipe', 'bowl', 'rails', 'rim', 'roofs', 'alley'], KIT = ['house', 'cabin', 'logs', 'person', 'sitter', 'fire', 'table', 'lamp', 'flag', 'dummy', 'machine', 'tent', 'crate', 'fence', 'arch', 'boat', 'tower', 'stall', 'rack', 'lights', 'block', 'hut', 'scope', 'calm', 'seat', 'cairn'];
export const EVENT = ['jump', 'land', 'trick', 'crash', 'up', 'railOn', 'railOff', 'near', 'note', 'phrase', 'finish', 'split', 'missed', 'smash', 'stop', 'foot', 'brush'];
const named = (keys, a) => { const o = {}; for (let i = 0; i < keys.length; i++) o[keys[i]] = a[i]; o.speed = Math.hypot(o.vx, o.vy, o.vz); return o; };
export async function core() {
  const x = (await WebAssembly.instantiate(await engineBytes(), {})).instance.exports, n = x.now_new(48000); let g = 0; const f = (p, k) => new Float32Array(x.memory.buffer, p, k);
  const make = (world, day, face) => { new Float64Array(x.memory.buffer, x.now_world(n), pack(world).length).set(pack(world)); return x.ride_new(x.now_world(n), Date.now() / 1000, day, face); }, info = h => named(INFO, f(x.ride_info(h), INFO.length));
  return {
    /** Length, drop, ground and snow line of one location */
    survey(world, k) { new Float64Array(x.memory.buffer, x.now_world(n), pack(world).length).set(pack(world)); return named(['len', 'drop', 'earth', 'line'], f(x.ride_survey(x.now_world(n), Date.now() / 1000, k), 4)); },
    open(world, day, face) { if (g) x.ride_free(g); g = make(world, day, face); return info(g); },
    restart: (kit, rivals, open) => x.ride_restart(g, kit, rivals, +!!open), go: () => x.ride_go(g), input: i => x.ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost, i.grab, i.beat, i.view || 0, i.edge || 0), auto: () => x.ride_auto(g), /** On their best day, from the top. Gives back how often they will fall. */ ace: seed => x.ride_ace(g, seed), recover: () => x.ride_recover(g),
    /** Someone alongside: where they start, sat down somewhere, up again, off by themself, and gone */
    mate: (a, b, yaw, kit, foot, pace) => x.ride_mate(g, a, b, yaw, kit, foot, pace), mateSit: (a, b, c, yaw) => x.ride_mate_sit(g, a, b, c, yaw), mateStand: (a, b) => x.ride_mate_stand(g, a, b), mateAway: () => x.ride_mate_away(g), mateOff: () => x.ride_mate_off(g), mateState() { const p = x.ride_mate_state(g); return p ? named(STATE, f(p, STATE.length)) : null; },
    /** A group, in places 1 to 4: how they ride is a style from people.js */
    pal: (k, a, b, yaw, kit, foot, w) => x.ride_pal(g, k, a, b, yaw, kit, foot, w.side, w.ahead, w.swing, w.beat, w.most, w.flair, w.hop, w.tuck, w.seed), palAway: k => x.ride_pal_away(g, k), palOff: k => x.ride_pal_off(g, k), palSit: (k, a, b, c, yaw) => x.ride_pal_sit(g, k, a, b, c, yaw), palStand: (k, a, b) => x.ride_pal_stand(g, k, a, b), palState(k) { const p = x.ride_pal_state(g, k); return p ? named(STATE, f(p, STATE.length)) : null; },
    /** Carried on something, set down on foot, and boost given */
    sit: (a, b, c, yaw) => x.ride_sit(g, a, b, c, yaw), stand: (a, b) => x.ride_stand(g, a, b), treat: k => x.ride_treat(g, k), kit: k => x.ride_kit(g, k),
    step: s => named(STATE, f(x.ride_step(g, s), STATE.length)), rival: k => named(STATE, f(x.ride_rival(g, k), STATE.length)),
    events() { const c = x.ride_events(g), a = f(x.ride_out(g), c * 9), o = []; for (let i = 0; i < c; i++) o.push([EVENT[a[i * 9]], ...a.slice(i * 9 + 1, i * 9 + 9)]); return o; },
    height: (a, b) => x.ride_height(g, a, b), route: d => x.ride_route(g, d), centre: d => x.ride_centre(g, d), width: d => x.ride_width(g, d),
    built(i) { const a = f(x.ride_built(g), (i.jumps + i.rails) * 7).slice(), cut = k => a.slice(k * 7, k * 7 + 7); return { jumps: Array.from({ length: i.jumps }, (_, k) => { const [px, pz, dx, dz, len, h, w] = cut(k); return { x: px, z: pz, dx, dz, len, h, w }; }), rails: Array.from({ length: i.rails }, (_, k) => { const r = cut(i.jumps + k); return { a: r.slice(0, 3), b: r.slice(3, 6), log: !!r[6] }; }) }; },
    notes: i => f(x.ride_notes(g), i.marks * 7).slice(), snow: (a, b) => x.ride_snow(g, a, b),
    /** Middle, half width, height, wall, and today's line of one lane at a distance down */
    lane: (i, d) => { const [mid, wide, y, wall, line] = f(x.ride_lane(g, i, d), 5); return { x: mid, w: wide, y, wall, line }; },
    lanes: i => { const a = f(x.ride_lanes(g), i.lanes * 8); return Array.from({ length: i.lanes }, (_, k) => { const [way, d0, d1, side, mark, tall, w, off] = a.slice(k * 8, k * 8 + 8); return { i: k, way: WAY[way], d0, d1, side, mark, tall, w, off }; }); },
    things: i => { const a = f(x.ride_things(g), i.things * 12).slice(); return Array.from({ length: i.things }, (_, k) => { const [kind, px, y, z, dx, dz, w, l, h, tilt, v, top] = a.subarray(k * 12, k * 12 + 12); return { i: k, kind: KIT[kind], x: px, y, z, dx, dz, w, l, h, tilt, v, top }; }); },
    pool() { const [px, z, rx, rz, y] = f(x.ride_pool(g), 5); return rx ? { x: px, z, rx, rz, y } : null; },
    tile: (a, b, size, s) => f(x.ride_tile(g, a, b, size, s.x, s.y, s.z), (N + 1) ** 2 * POINT),
    trees: (a, b, r) => { const c = x.ride_trees(g, a, b, r); return f(x.ride_list(g), c * 7); },
    /** Where the planets and the Moon are, and how far round the stars have turned */
    sky(world, unix) { new Float64Array(x.memory.buffer, x.now_world(n), pack(world).length).set(pack(world)); const a = f(x.ride_sky(x.now_world(n), unix), 14); return { planets: ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].map((name, k) => ({ name, alt: a[k * 2], az: a[k * 2 + 1] })), moon: { alt: a[10], az: a[11], lit: a[12] }, turn: a[13] }; },
  };
}
