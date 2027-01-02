// The game half of the engine, on the page's own thread, and the measured mountain it rides on.
import { engineBytes, pack } from '../../../now/web/src/audio.js';
export const N = 32, POINT = 10;
const STATE = ['x', 'y', 'z', 'fx', 'fy', 'fz', 'ux', 'uy', 'uz', 'vx', 'vy', 'vz', 'lean', 'crouch', 'air', 'airTime', 'spin', 'slip', 'load', 'landed', 'finished', 'turned', 'd', 'above', 'flip', 'grab', 'rail', 'down', 'meter', 'boost', 'score', 'chain', 'chainLeft', 'kit', 't', 'top', 'best', 'falls', 'snow', 'eta', 'got', 'streak', 'whole', 'place', 'rise', 'calm', 'wet', 'fell', 'tuck', 'skid', 'windx', 'windy', 'parked', 'foot', 'gait', 'hold', 'aim', /** Trail underfoot, metres outside it, metres outside the run, metres along that trail */ 'trail', 'out', 'off', 'at', /** Climbing on skins, and seconds left of putting them on or off */ 'skins', 'fit', /** Which way the board is thrown across to stop: 1 right, -1 left */ 'cross', /** Skating, 0 to 1, and strides so far: a whole one is a push to each side */ 'skate', 'stride', /** Metres of loose snow underfoot, how far speed has lifted the board out of it, how bumped the ground is, and how well the turns fall in with it */ 'deep', 'float', 'bumpy', 'rhythm', /** Riding backwards, the tail leading */ 'switch'];
const INFO = ['len', 'drop', 'par', 'points', 'notes', 'jumps', 'rails', 'tones', 'lanes', 'things', 'marks'];
/** What can stand on the mountain, in the order of `Kit` in mountain.rs */
export const KIT = ['house', 'cabin', 'logs', 'person', 'sitter', 'fire', 'table', 'lamp', 'flag', 'dummy', 'machine', 'tent', 'crate', 'fence', 'arch', 'boat', 'tower', 'stall', 'rack', 'lights', 'block', 'hut', 'scope', 'calm', 'seat', 'cairn', 'pylon', 'mast'];
export const EVENT = ['jump', 'land', 'trick', 'crash', 'up', 'railOn', 'railOff', 'near', 'note', 'phrase', 'finish', 'split', 'missed', 'smash', 'stop', 'foot', 'brush', 'bump', 'bumps'];
export const RATE = ['green', 'blue', 'black', 'double'];
const named = (keys, a) => { const o = {}; for (let i = 0; i < keys.length; i++) o[keys[i]] = a[i]; o.speed = Math.hypot(o.vx, o.vy, o.vz); return o; };
const file = async name => { const r = await fetch(new URL(name, document.baseURI)); if (!r.ok) throw new Error(`${name}: ${r.status}`); return r; };
/** Some servers unpack a .gz on the way, some don't */
const unpacked = async r => { const b = new Uint8Array(await r.arrayBuffer()); return b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b; };
/** The parts of mountain.bin, whose layout is at the end of data/bake.py */
const parts = b => { const v = new DataView(b.buffer, b.byteOffset), o = []; for (let at = 0; at < b.length;) { const n = v.getUint32(at, true); o.push(b.subarray(at + 4, at + 4 + n)); at += 4 + n + (4 - n % 4) % 4; } return o; };

export async function core() {
  const [code, map, raw] = await Promise.all([engineBytes(), file('mountain.json').then(r => r.json()), file('mountain.bin.gz').then(unpacked)]);
  const x = (await WebAssembly.instantiate(code, {})).instance.exports, n = x.now_new(48000); let g = 0; const f = (p, k) => new Float32Array(x.memory.buffer, p, k), place = world => { const a = pack(world); new Float64Array(x.memory.buffer, x.now_world(n), a.length).set(a); return x.now_world(n); };
  { const p = x.ride_room(raw.length); new Uint8Array(x.memory.buffer, p, raw.length).set(raw); x.ride_world(p, raw.length); }
  const bits = parts(raw), info = h => named(INFO, f(x.ride_info(h), INFO.length));
  return {
    /** Names, lifts, peaks and buildings, as in mountain.json */
    map,
    /** Cover near, further and far: wooded and evergreen in half a byte each, kind of ground (near only), and lakes */
    cover: [{ ...grid(map.core), wood: bits[1], kind: bits[3] }, { ...grid(map.mid), wood: bits[5], lake: bits[6] }, { ...grid(map.far), wood: bits[8], lake: bits[9] }],
    open(world, day, run) { const p = place(world); if (g) x.ride_free(g); g = x.ride_new(p, Date.now() / 1000, day, run); return info(g); },
    restart: (kit, rivals, open) => x.ride_restart(g, kit, rivals, +!!open), go: () => x.ride_go(g), /** Only the notes along the run, until the next restart */ only: () => x.ride_only(g), input: i => x.ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost, i.grab, i.beat, i.view || 0, i.edge || 0), auto: () => x.ride_auto(g), /** On their best day, from the top. Gives back how often they will fall. */ ace: seed => x.ride_ace(g, seed), recover: () => x.ride_recover(g),
    /** Carried on something, set down on foot, everything ahead again, and boost given */
    sit: (a, b, c, yaw) => x.ride_sit(g, a, b, c, yaw), stand: (a, b) => x.ride_stand(g, a, b), wear: () => x.ride_wear(g), glide: (a, b) => x.ride_glide(g, a, b), skins: on => x.ride_skins(g, +on), renew: () => x.ride_renew(g), treat: k => x.ride_treat(g, k), kit: k => x.ride_kit(g, k),
    step: s => named(STATE, f(x.ride_step(g, s), STATE.length)), rival: k => named(STATE, f(x.ride_rival(g, k), STATE.length)),
    /** Those who have come along, in places 1 to 4: how they ride is a style from people.js */
    pal: (k, a, b, yaw, kit, foot, w) => x.ride_mate(g, k, a, b, yaw, kit, foot, w.side, w.ahead, w.swing, w.beat, w.most, w.flair, w.hop, w.tuck, w.seed), palAway: k => x.ride_mate_away(g, k), palOff: k => x.ride_mate_off(g, k), palSit: (k, a, b, c, yaw) => x.ride_mate_sit(g, k, a, b, c, yaw), palStand: (k, a, b) => x.ride_mate_stand(g, k, a, b), palState(k) { const p = x.ride_mate_state(g, k); return p ? named(STATE, f(p, STATE.length)) : null; },
    events() { const c = x.ride_events(g), a = f(x.ride_out(g), c * 9), o = []; for (let i = 0; i < c; i++) o.push([EVENT[a[i * 9]], ...a.slice(i * 9 + 1, i * 9 + 9)]); return o; },
    /** Today's snow and wind (see snow.js) */
    pack: p => x.ride_pack(g, p.fresh, p.since, p.hard, p.wet, p.blown, p.wx, p.wz), deep: (a, b) => x.ride_deep(g, a, b),
    /** The way down from a trail to a lift, [x, z, half width] every 4 m, and how much room there is at a place */
    line: i => { const c = x.ride_line(g, i); return f(x.ride_list(g), c * 3).slice(); }, room: (a, b) => x.ride_room_at(g, a, b),
    height: (a, b) => x.ride_height(g, a, b), snow: (a, b) => x.ride_snow(g, a, b),
    /** A point `u` metres right of the middle of a trail, the way it goes there, half its width, and the day's line. Lane 0 is the run; lane i + 1 is trail i. */
    spot(lane, d, u = 0) { const [px, y, z, wx, wz, half, lx, lz] = f(x.ride_spot(g, lane, d, u), 8); return { x: px, y, z, wx, wz, half, lx, lz }; },
    /** The nearest trail: metres along it, right of its middle, and outside it */
    near(a, b) { const [lane, d, u, out] = f(x.ride_near(g, a, b), 4); return { lane, d, u, out }; },
    built(i) { const a = f(x.ride_built(g), (i.jumps + i.rails) * 7).slice(), cut = k => a.slice(k * 7, k * 7 + 7); return { jumps: Array.from({ length: i.jumps }, (_, k) => { const [px, pz, dx, dz, len, h, w] = cut(k); return { x: px, z: pz, dx, dz, len, h, w }; }), rails: Array.from({ length: i.rails }, (_, k) => { const r = cut(i.jumps + k); return { a: r.slice(0, 3), b: r.slice(3, 6), log: !!r[6] }; }) }; },
    notes: i => f(x.ride_notes(g), i.marks * 7).slice(),
    things: i => { const a = f(x.ride_things(g), i.things * 12).slice(); return Array.from({ length: i.things }, (_, k) => { const [kind, px, y, z, dx, dz, w, l, h, tilt, v, top] = a.subarray(k * 12, k * 12 + 12); return { i: k, kind: KIT[kind], x: px, y, z, dx, dz, w, l, h, tilt, v, top }; }); },
    tile: (a, b, size, s) => f(x.ride_tile(g, a, b, size, s.x, s.y, s.z), (N + 1) ** 2 * POINT),
    sow: (a, b, r, most) => x.ride_sow(g, a, b, r, most),
    treeRows: (a, b, r, from, many) => { const c = x.ride_trees_rows(g, a, b, r, from, many); return f(x.ride_list(g), c * 7); },
    trees: (a, b, r) => { const c = x.ride_trees(g, a, b, r); return f(x.ride_list(g), c * 7); },
    /** Where the planets and the Moon are, and how far round the stars have turned */
    sky(world, unix) { const a = f(x.ride_sky(place(world), unix), 14); return { planets: ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].map((name, k) => ({ name, alt: a[k * 2], az: a[k * 2 + 1] })), moon: { alt: a[10], az: a[11], lit: a[12] }, turn: a[13] }; },
  };
}
const grid = g => ({ x0: g[0], z0: g[1], step: g[2], n: g[3] });
