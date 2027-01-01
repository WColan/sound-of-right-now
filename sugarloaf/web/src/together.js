// What one of the ten asks, how it goes while they are along, and how it ends: stopped somewhere, with a word or two about it.
import { INVITES, Pact, can } from './invite.js';
import { named } from './people.js';
export class Together {
  /** `on`: can (what is possible now), now (how things are, see invite.js), call, kept (it has ended), lifts */
  constructor(life, book, on) { Object.assign(this, { life, book, on }); this.reset(); }
  reset() { this.pact = null; this.said = new Set(); this.still = this.wait = 0; this.y = null; this.staged = false; }
  get of() { return this.pact && this.life.group.with.find(m => m.p.name === this.pact.name); }
  get silent() { return !!this.pact?.silent; }
  /** Talking to somebody. True if they had something to ask, or something to say about what was agreed. */
  talk(f) {
    const { life } = this, { name } = life.talk.who(f.v), I = INVITES[name]; if (!I) return false; if (this.pact) { if (this.pact.name !== name || this.pact.done) return false; life.utter(f, this.pact.words(I.now, this.on.can().planet)); return true; }
    if (life.busy || this.said.has(name) || life.group.full && !life.group.has(f) || !can(name, this.on.can())) return false; this.said.add(name); const again = this.book.has(name, 'w');
    life.ask(f, I.ask[+again], I.replies, i => { life.utter(f, i ? I.no : I.yes); if (i) return; const begin = () => { this.pact = new Pact(name); this.still = 0; this.y = null; this.staged = false; this.on.call(I.plain[0].toUpperCase() + I.plain.slice(1), name); }; if (life.group.has(f)) begin(); else life.along(f, named(name), 1 + I.yes.length * .035, begin); }, () => this.said.delete(name)); return true;
  }
  /** What they say when you part. Nothing, if there was nothing agreed. */
  bye(m) { if (this.pact?.name !== m.p.name) return ''; const { bye } = this.pact.of; this.pact = null; return bye; }
  flip() { const m = this.of, w = m && this.pact.flip(); if (w) this.life.say(m.f, w); }
  /** For the corner of the screen: what it is, and where it stands */
  get line() { const m = this.of; if (!m) return null; return [`${this.pact.name}: ${this.pact.of.plain}`, this.pact.ended ? '' : this.pact.figure(this.c ?? {})]; }
  tick(dt, S) {
    const { life, pact } = this, m = this.of; if (!pact) return; if (!m) { this.pact = null; return; } const b = life.busy, foot = S.foot > .5, on = !foot && !b && !(S.parked > .5), dy = this.y === null ? 0 : S.y - this.y; this.y = S.y;
    const c = this.c = { ...this.on.now(), near: m.here && m.far < 34, on, foot, speed: b ? b.kind === 'lift' ? 9 : 0 : S.speed, gain: on ? S.speed * dt : 0, up: foot && !b && dy > 0 && dy < 1 ? dy : 0, down: S.down > 0, off: S.out, x: S.x, z: S.z, still: b?.kind === 'still' && b.on }; if (b?.kind === 'lift') { pact.fresh(); return; }
    if (!pact.done) { if (pact.step(dt, c)) { life.say(m.f, pact.of.stop); this.wait = 0; } else if (pact.says) { life.say(m.f, pact.says); pact.says = ''; } return; }
    if (this.staged || pact.ended) return; this.still = S.speed < .4 && !b && !(S.down > 0) && !life.put ? this.still + dt : 0; if (this.still < 2.2) return; const close = m.here && m.far < 7; if (!close && this.still < 6) return;
    if (!close) life.group.join(m, S.x + S.fz * -2.2 + S.fx * .8, S.z + S.fx * 2.2 + S.fz * .8, Math.atan2(-S.fz, -S.fx) , true); this.staged = true; const I = pact.of, { f } = m;
    life.later(close ? .1 : .8, () => { life.eyes = f; life.ask(f, pact.words(I.done), [I.ends[0], I.ends[2]], i => { life.utter(f, I.ends[i ? 3 : 1]); this.end(); }, () => { if (life.S.speed < 3) this.end(); else { this.staged = false; this.still = 0; } }); });
  }
  end() { const p = this.pact; if (!p || p.ended) return; p.ended = true; this.life.later(2.6, () => { this.on.kept(p.name, p.words(p.of.kept)); if (this.pact === p) this.pact = null; }); }
}
