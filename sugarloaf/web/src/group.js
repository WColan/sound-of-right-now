// Those you have asked along: who they are, where they are, and what they say on the way. How each of them rides and walks is in the core (mate.rs).
// The same file is in ride/ and sugarloaf/.
import { Mesh, Vector3 } from 'three';
import { MOST, NO, SAYS, WAYS, person } from './people.js';
import { Rider } from './rider.js';
const frac = x => x - Math.floor(x), mix = (a, b, t) => a + (b - a) * t, hue = h => { const q = [0, .33, .67].map(o => .5 + .5 * Math.cos(6.2832 * (h + o))), m = q.reduce((a, b) => a + b * .33, 0); return q.map(x => mix(m, x, .8)); };
/** The same colours as in the crowd, where the graphics chip works them out (scenery.js) */
export const colours = v => [hue(frac(v * 17)).map(x => x * mix(.10, .62, frac(v * 31))), hue(frac(v * 23 + .4)).map(x => x * .55), [[.05, .20], [.06, .17], [.08, .14]].map(([a, b]) => mix(a, b, frac(v * 53))), hue(frac(v * 71)).map(x => x * .55)];
/** Where each stands when a ride begins: metres to the right and behind */
const BESIDE = [[-1.9, .9], [1.9, .9], [-3.4, 1.8], [3.4, 1.8]];
/** Seconds between one remark and the next, how long a no is meant for, and how fast is worth a remark */
const QUIET = [24, 26], LATER = 600, FAST = 23;

/** What someone says when asked. The same answer again if it was no a little while ago. */
export class Asked {
  constructor(random = Math.random) { this.no = new Map(); this.random = random; }
  ask(name, now) { if (now - (this.no.get(name) ?? -1e9) < LATER) return false; if (this.random() < NO) { this.no.set(name, now); return false; } this.no.delete(name); return true; }
}

export class Group {
  /** `room`: how many places are free, if anyone else is along. `sees`: whether a place is in the picture. */
  constructor({ core, scenery, talk, scene, room = () => MOST, sees = () => true }) { Object.assign(this, { core, scenery, talk, scene, room, sees }); this.list = []; this.asked = new Asked(); this.gone = new Set(); this.bodies = []; this.quiet = 12; this.was = null; this.out = 0; }
  /** With you, not those on their way off */
  get with() { return this.list.filter(m => !m.away); }
  get full() { return this.with.length >= Math.min(MOST, this.room()); }
  has(f) { return this.list.some(m => m.f === f && !m.away); }
  of(f) { return this.list.find(m => m.f === f); }
  /** For the menu */
  get rows() { return this.with.map(m => ({ m, name: m.p.name, how: `${m.p.kit ? 'Skis' : 'Snowboard'}, ${WAYS[m.p.way].name.toLowerCase()}` })); }
  /** Someone new. Their place on the mountain is empty from now on. Without somewhere to be, they turn up when the next ride begins, such as at the top of a lift. */
  add(p, at) {
    let slot = [1, 2, 3, 4].find(k => !this.list.some(m => m.slot === k)); if (!slot) { const old = this.list.find(m => m.away); if (!old) return null; slot = old.slot; this.drop(old); }
    const body = this.bodies[slot] ??= this.build(), m = { p, slot, body, f: { x: 0, y: 0, z: 0, a: 0, home: 0, v: p.v, size: p.size, sit: 0, act: 0, till: 0, own: true }, here: false, away: false, gone: 0, slip: new Vector3(), last: null, spot: null, falls: 0 }; colours(p.v).forEach((c, i) => body.wear[i].setRGB(...c)); body.size = p.size; body.hail = null; this.list.push(m); this.hide(); if (at) this.join(m, at.x, at.z, at.yaw, at.foot); return m;
  }
  build() { const b = new Rider(1); b.visible = false; b.land = (x, z) => this.core.height(x, z); this.scene.add(b); return b; }
  join(m, x, z, yaw, foot) { this.core.pal(m.slot, x, z, yaw, m.p.kit, +foot, m.p.style); m.here = true; m.last = null; m.falls = 0; m.slip.set(0, 0, 0); m.body.seat = m.body.was = ''; m.body.visible = true; Object.assign(m.f, { x, z, y: this.core.height(x, z) }); }
  /** Whether someone in the crowd is really with you, or has been today */
  absent(f) { const { name } = person(f.v); return this.gone.has(name) || this.list.some(m => m.p.name === name); }
  /** There can't be two of anybody. `taken` is for those missing for another reason. */
  hide() { for (const f of this.scenery.folks ?? []) f.left = !!f.taken || this.absent(f); this.scenery.seen = 1e9; }
  /** Out of the way: a timed run, or between one ride and the next */
  rest() { for (const m of [...this.list]) { if (m.away) { this.drop(m); continue; } if (m.here) this.core.palOff(m.slot); m.here = false; m.body.visible = false; m.body.seat = ''; m.spot = null; } }
  /** Beside you as a ride begins */
  again(S) { this.rest(); const a = Math.atan2(S.fx, -S.fz), c = Math.cos(a), s = Math.sin(a), k = +(this.room() < MOST); this.list.forEach((m, i) => { const [r, b] = BESIDE[i + k] ?? [0, 3]; this.join(m, S.x + c * r - s * b, S.z + s * r + c * b, a, S.foot > .5); }); this.hide(); this.was = null; }
  /** Off by themself */
  leave(m) { if (!m.here) return this.drop(m); m.away = true; m.gone = 0; m.body.seat = ''; m.spot = null; this.core.palAway(m.slot); }
  drop(m) { if (m.here) this.core.palOff(m.slot); m.body.visible = false; m.body.seat = ''; if (m.stool) { this.scene.remove(m.stool); m.stool.geometry.dispose(); m.stool = null; } this.gone.add(m.p.name); this.list = this.list.filter(q => q !== m); }
  /** Back to how it was before anyone was asked */
  clear() { for (const m of [...this.list]) this.drop(m); this.gone.clear(); this.hide(); }
  sit(m, kind, x, y, z, yaw) { this.core.palSit(m.slot, x, y, z, yaw); m.body.seat = kind; m.spot = { x, z, yaw, kind }; }
  /** Those who can find a place sit down too, on a log of their own if it is a fire */
  gather(t, place) {
    for (const m of this.with) { const at = m.here && place(m.f); if (!at) continue; const [x, z] = at, yaw = Math.atan2(t.x - x, -(t.z - z)), y = this.core.height(x, z) - (t.kind === 'fire' ? .10 : .02) * m.p.size; this.sit(m, 'ground', x, y, z, yaw); Object.assign(m.f, { x, z }); if (t.kind !== 'fire') continue; m.stool ??= this.log(); m.stool.position.set(x, y + .10, z); m.stool.rotation.y = -yaw; m.stool.visible = true; }
  }
  /** Round someone meditating, facing the same way */
  settle(x, y, z, yaw, free) {
    const c = Math.cos(yaw), s = Math.sin(yaw), had = []; for (const m of this.with) { const at = m.here && [[-2.6, 1], [2.8, 1], [-1.5, 2.7], [1.7, 2.7], [-4.1, 1.6], [4.3, 1.6], [0, 4.2]].map(([r, b]) => [x + c * r - s * b, z + s * r + c * b]).find(([X, Z]) => Math.abs(this.core.height(X, Z) - y) < 1.1 && free(X, Z) && had.every(q => Math.hypot(q[0] - X, q[1] - Z) > 1)); if (!at) continue; had.push(at); this.sit(m, 'ground', at[0], this.core.height(...at) - .02 * m.p.size, at[1], yaw); Object.assign(m.f, { x: at[0], z: at[1] }); }
  }
  log() { const o = new Mesh(this.scenery.stool.geometry.clone(), this.scenery.stool.material); this.scene.add(o); return o; }
  rise() { for (const m of this.list) { const p = m.spot; if (m.stool) m.stool.visible = false; if (!p) continue; m.spot = null; m.body.seat = ''; this.core.palStand(m.slot, p.x - Math.sin(p.yaw) * .9, p.z + Math.cos(p.yaw) * .9); } }
  /** Carried up, in places given by `spot(i)`: where, and sitting or standing */
  carry(spot) { this.with.forEach((m, i) => { const q = spot(i, m); if (!q || !m.here) return; this.core.palSit(m.slot, q.x, q.y, q.z, q.yaw); m.body.seat = q.sits ? 'lift' : ''; m.up = !q.sits; Object.assign(m.f, { home: q.yaw }); }); }
  /** A line for the moment, by someone near enough to be heard. `say(f, words)` says it. */
  word(kind, say, m) { const near = this.with.filter(q => q.here && q.far < 34 && q !== m), who = m ?? near[Math.floor(Math.random() * near.length)]; if (!who) return false; const words = this.talk.deck(SAYS[who.p.manner][kind]).draw(this.about()); if (!words) return false; say(who.f, words); this.quiet = QUIET[0] + QUIET[1] * Math.random(); return true; }
  about() { return this.now ?? {}; }
  /** Every frame. Gives back those to be drawn, for shadows and spray. */
  tick(dt, S) {
    const seen = []; for (const m of [...this.list]) {
      const s = m.here && this.core.palState(m.slot); if (!s) continue; const b = m.body, o = m.last, moved = b.seat !== m.sat; m.sat = b.seat; if (m.up && this.lifted) Object.assign(s, { foot: 0, parked: 0, air: 0, skid: 0, skate: 0 });
      // Sitting down and getting up are a step or two, not a jump
      if (o && moved && b.seat !== 'lift' && o.seat !== 'lift') { m.slip.set(o.x - s.x, o.y - s.y, o.z - s.z); if (m.slip.length() > 6) m.slip.set(0, 0, 0); } m.slip.multiplyScalar(Math.exp(-dt / .16)); s.x += m.slip.x; s.y += m.slip.y; s.z += m.slip.z; m.last = { x: s.x, y: s.y, z: s.z, seat: b.seat };
      b.pose(s, dt); m.s = s; Object.assign(m.f, { x: s.x, y: s.y, z: s.z, sit: +!!b.seat, down: s.down }); m.far = Math.hypot(s.x - S.x, s.z - S.z); if (m.away) { m.gone += dt; if (m.far > 150 || m.gone > 14 && !this.sees(s)) { this.drop(m); continue; } } seen.push(s);
    } return seen;
  }
  /** What there is to say about how it is going. Little enough that it is never in the way. */
  chatter(dt, S, { trick, say }) {
    const was = this.was; this.was = { falls: S.falls, rode: S.foot > .5 || S.parked > .5 ? 0 : (was?.rode ?? 0) + dt, trick }; this.quiet -= dt; if (!was || !this.with.length) return; const soon = f => this.quiet < QUIET[0] * f, halt = was.rode > 9 && this.was.rode === 0;
    for (const m of this.with) if (m.s && m.s.falls > m.falls) { const first = m.falls === 0 && m.s.falls > 1; m.falls = m.s.falls; if (!first && m.far < 34 && soon(.6)) return void this.word('oops', say, m); }
    if (S.falls > was.falls && soon(.7)) return void this.word('fall', say); if (trick && trick !== was.trick && soon(.5)) return void this.word('trick', say); if (halt && soon(.3)) return void this.word('stop', say); if (this.quiet > 0) return; if (S.speed > FAST) return void this.word('fast', say); if (!this.word('hello', say)) this.quiet = 5;
  }
}
/** Ana, Bo and Cy */
export const names = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
