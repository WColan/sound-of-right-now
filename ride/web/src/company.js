// Whoever has come along: what they look like, where they are, and what was agreed. How they ride and walk is in the core (mate.rs).
import { Vector3 } from 'three';
import { INVITES, Pact, can } from './invite.js';
import { Rider } from './rider.js';
const frac = x => x - Math.floor(x), mix = (a, b, t) => a + (b - a) * t, hue = h => { const q = [0, .33, .67].map(o => .5 + .5 * Math.cos(6.2832 * (h + o))), m = q.reduce((a, b) => a + b * .33, 0); return q.map(x => mix(m, x, .8)); };
/** The same colours as in the crowd, where the graphics chip works them out (scenery.js) */
const colours = v => [hue(frac(v * 17)).map(x => x * mix(.10, .62, frac(v * 31))), hue(frac(v * 23 + .4)).map(x => x * .55), [[.05, .20], [.06, .17], [.08, .14]].map(([a, b]) => mix(a, b, frac(v * 53))), hue(frac(v * 71)).map(x => x * .55)];

export class Company {
  /** `game`: day, sees (is this place in the picture), and what to do once something has been kept */
  constructor({ core, scenery, talk, game }) { Object.assign(this, { core, scenery, talk, game }); this.body = new Rider(1); this.body.visible = false; this.body.land = (x, z) => core.height(x, z); this.had = {}; this.refused = new Set(); this.slip = new Vector3(); this.f = this.pact = null; this.here = this.away = false; }
  get name() { return this.pact?.name ?? ''; }
  /** With you now, rather than about to be or on their way */
  get on() { return this.here && !this.away; }
  get silent() { return !!this.pact?.silent && !this.away; }
  get looks() { return this.on && this.pact.looks; }
  /** For the pause menu */
  get label() { return this.on ? `With ${this.name}${this.pact.done ? '' : `: ${this.pact.of.plain}`}` : ''; }
  /** One person at a time, once a day each, and only what could be done right now */
  may(name, c) { return (!this.pact || this.away) && INVITES[name] && !this.refused.has(name) && this.had[name] !== this.game.day() && can(name, c); }
  ask(name) { const o = INVITES[name]; return { ...o, ask: o.ask[this.had[name] ? 1 : 0] }; }
  refuse(name) { this.refused.add(name); }
  agree(f) { if (this.here) this.drop(); this.pact = new Pact(this.talk.who(f.v).name); this.away = false; this.f = { x: f.x, y: f.y, z: f.z, a: f.a, home: f.a, v: f.v, size: this.name === 'Pip' ? .64 : .90 + .16 * frac(f.v * 7), sit: 0, act: 0, till: 0, own: true }; }
  /** There can't be two of anybody */
  hide() { for (const f of this.scenery.folks ?? []) f.left = this.here && this.talk.who(f.v).name === this.name; this.scenery.seen = 1e9; }
  join(x, z, yaw, foot) {
    if (!this.pact) return; const { of } = this.pact, b = this.body; this.core.mate(x, z, yaw, of.kit, +foot, of.pace ?? 0); colours(this.f.v).forEach((c, i) => b.wear[i].setRGB(...c)); b.size = this.f.size; b.seat = b.was = ''; b.visible = true; this.here = true; this.last = null; this.slip.set(0, 0, 0); this.hide();
  }
  /** Beside you at the start of a run */
  again(S, foot) { if (!this.pact) return; if (this.away) return this.drop(); this.pact.fresh(); const c = Math.cos(Math.atan2(S.fx, -S.fz)), s = Math.sin(Math.atan2(S.fx, -S.fz)); this.join(S.x - c * 2.4 - s * .5, S.z - s * 2.4 + c * .5, Math.atan2(S.fx, -S.fz), foot); }
  drop() { if (this.here) this.core.mateOff(); this.here = this.away = false; this.body.visible = false; this.body.seat = ''; this.f = this.pact = null; }
  /** Off by themself. The places they stood in stay empty until the next run. */
  leave() { if (!this.here) return this.drop(); this.away = true; this.gone = 0; this.body.seat = ''; this.core.mateAway(); }
  sit(kind, x, y, z, yaw, lay) { this.core.mateSit(x, y, z, yaw); this.body.seat = kind; this.body.lay = lay; this.spot = { x, z, yaw, kind }; }
  rise() { const p = this.spot; if (!this.here || !this.body.seat || !p) return; const k = p.kind === 'floor' ? .85 : -.9; this.body.seat = ''; this.spot = null; this.core.mateStand(p.x + Math.sin(p.yaw) * k, p.z - Math.cos(p.yaw) * k); }
  tick(dt, S) {
    const s = this.here && this.core.mateState(); if (!s) return null; const b = this.body, o = this.last, seat = b.seat !== this.sat; this.sat = b.seat;
    // Sitting down and getting up are a step or two, not a jump
    if (o && seat && b.seat !== 'lift' && o.seat !== 'lift') { this.slip.set(o.x - s.x, o.y - s.y, o.z - s.z); if (this.slip.length() > 6) this.slip.set(0, 0, 0); } this.slip.multiplyScalar(Math.exp(-dt / .16)); s.x += this.slip.x; s.y += this.slip.y; s.z += this.slip.z; this.last = { x: s.x, y: s.y, z: s.z, seat: b.seat };
    b.pose(s, dt); Object.assign(this.f, { x: s.x, y: s.y, z: s.z, sit: +!!b.seat, down: s.down }); this.far = Math.hypot(s.x - S.x, s.z - S.z); if (this.away) { this.gone += dt; if (this.far > 140 || this.gone > 12 && !this.game.sees(s)) this.drop(); } return s;
  }
}
