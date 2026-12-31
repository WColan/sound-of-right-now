
// Everyone at once. When there has been an ending with all ten, they are at the fire past every finish, with one log left free.
// Sitting down on it starts a conversation between them, with one place for you to say something, and then a picture. Any move ends it, and you are still sitting there.
import { Vector3 } from 'three';
const { sin, cos, atan, hypot, max, PI } = Math, clamp = (v, a, b) => Math.min(b, max(a, v)), D = 180 / PI;
/** Round from the free log, which has its back to the slope so that whoever sits there looks out over the fire */
export const ORDER = ['Pip', 'Otto', 'Carol', 'Dev', 'Juno', 'Anselm', 'Bo', 'Wren', 'Marguerite', 'Ines'];
const RING = 2.7, read = w => 1.5 + w.length * .056, WAIT = 11, HOLD = 5.2;
export const seats = (x, z) => Array.from({ length: ORDER.length + 1 }, (_, k) => { const a = k / (ORDER.length + 1) * 2 * PI; return { x: x + sin(a) * RING, z: z + cos(a) * RING, dx: -sin(a), dz: -cos(a), name: k ? ORDER[k - 1] : '' }; });

/** a: what is said first. ask: two things to say. to: who answers each, and how. b: how it goes on. The first is for the first time, and the others take turns after that. */
export const TALKS = [
  { a: [['Ines', 'That log’s yours. I’ve checked it’s level.'], ['Pip', 'That’s everyone! That’s ten! I counted twice!'], ['Otto', 'It’s eleven. You’ve not counted the one who just sat down.']], ask: ['Do you all know each other?', 'How long have you been here?'], to: [['Juno', 'We do now. That was mostly you.'], ['Bo', 'I set off yesterday. I was first. I’m still getting over it.']],
    b: [['Carol', 'I was looking for the car park. This is much better.'], ['Dev', 'Hear that? We’ve all gone quiet in the same key.'], ['Marguerite', 'Nobody say anything about the end. We’ve only just sat down.']] },
  { a: [['Carol', 'I’ve brought soup. I don’t know whose.'], ['Otto', 'It’s mine. I put it down two minutes ago. I was counting.']], ask: ['Is there any left?', 'What kind is it?'], to: [['Carol', 'There’s always some left. I don’t ask how.'], ['Carol', 'Warm.']], b: [['Juno', 'Don’t stir it so hard. Let it come round.'], ['Wren', 'A weasel’s had some. It’s on the list.']] },
  { a: [['Wren', 'Something’s watching us.'], ['Pip', 'Is it Gary?'], ['Wren', 'It might be Gary.']], ask: ['Should we wave?', 'Who’s Gary?'], to: [['Pip', 'I already did. He’s shy.'], ['Pip', 'You’ve MET Gary. You might have ridden through Gary.']], b: [['Anselm', 'They always look back once. I would.'], ['Dev', 'It’s gone. It left on the beat.']] },
  { a: [['Ines', 'Twenty years I’ve run that lift, and I’ve never once sat down here.'], ['Otto', 'You’re sitting now.'], ['Ines', 'I’m checking the log.']], ask: ['How is it?', 'Who’s running the lift?'], to: [['Ines', 'Sound. I’ll check it again in a bit. Could take a while.'], ['Ines', 'It knows the way.']], b: [['Marguerite', 'Leave it be. It only goes round.'], ['Bo', 'I’ve never been this early for anything.']] },
  { a: [['Dev', 'Everyone say nothing for a second.'], ['Pip', 'Why?'], ['Dev', 'That was nearly a second.']], ask: ['Try it again.', 'I heard it.'], to: [['Dev', 'No, that was it. That was the good bit. Pip was in it.'], ['Dev', 'Did you? It’s mostly in the middle.']], b: [['Carol', 'I heard soup.'], ['Anselm', 'It’s about that quiet up there. All of it. All the time.']] },
];

export class Circle {
  constructor(life) { this.life = life; this.on = false; this.at = ''; this.v = new Vector3(); this.m = new Vector3(); }
  get band() { return this.first; }
  get light() { return null; }
  /** How often it has been seen through to the picture. Nothing at all until the first time anyone sits down. */
  get times() { return this.life.heard?.fire; }
  /** Behind a closed curtain: you on the free log, whoever came with you on their own */
  begin(t) {
    const { life } = this, { on, company: c } = life; if (life.busy || !t.seats) return; life.asked = life.owed = null; life.talk.clear(); on.fresh(); life.take(t); life.beside(t); on.fresh(); const heard = life.heard ??= {}, n = heard.fire ??= 0; on.heard(heard); c.hide();
    const talk = TALKS[n ? 1 + (n - 1) % (TALKS.length - 1) : 0]; this.note = on.jot('Everyone', 'Everyone at the fire'); Object.assign(this, { on: true, t: 0, at: 'open', due: 1.7, first: !n, talk, lines: [...talk.a], asks: null, kept: false, face: false, cut: true, fire: t, pushed: 0 }); this.m.set(t.x, t.y, t.z);
    this.side = this.clear(0); life.sound.hit(20, +this.first); on.staged(life.busy.yaw);
  }
  /** Whoever that is, at the fire or having come down with you */
  person(name) { const { company: c, scenery, talk, group } = this.life; return c.on && c.name === name ? c.f : group?.with.find(m => m.p.name === name)?.f ?? scenery.folks.find(f => f.party && !f.left && talk.who(f.v).name === name); }
  /** How far away and how high, so that the ring fits across the picture */
  frame() { const k = innerWidth / innerHeight, R = k > 1 ? 6.8 : 9.6; return { R, up: k > 1 ? 2.25 : 4.3, lens: clamp(2 * atan(3.35 / R / k) * D, 44, 74), wide: k > 1 }; }
  place(a, out) { const { R, up } = this.frame(), { core } = this.life, x = this.m.x + sin(a) * R, z = this.m.z + cos(a) * R; return out.set(x, max(core.height(x, z) + .9, this.m.y + up * (this.face ? .9 : 1)), z); }
  /** The way round nearest to `from` with no tree or building in between, at both ends of the turn. `off`: how far to one side it has to be, so the flames aren’t in front of you. */
  clear(from, off = 0) {
    let best = from, least = 1e9; const { m, v } = this, see = this.life.on.open; for (const k of [0, .3, -.3, .6, -.6, .9, -.9, 1.3, -1.3].flatMap(k => !off ? [k] : k < 0 ? [k - off] : k ? [k + off] : [off, -off])) { const cost = [-.26, 0, .26].reduce((n, e) => n + (see(this.place(from + k + e, v), m.x, m.y + .8, m.z, false) ? 0 : 1), 0) + Math.abs(k) * .3; if (cost < least) { least = cost; best = from + k; } } return best;
  }
  shoot(S, dt, wide, eye, aim) {
    const cut = this.cut; this.cut = false; const { lens, wide: w } = this.frame(), u = clamp(this.face ? .5 + (this.t - this.turned) / 40 : this.t / 48, 0, 1); this.place(this.side + (u - .5) * .52, eye); aim.set(this.m.x, this.m.y + (w ? .95 : 1.1), this.m.z); return { cut, lens };
  }
  say(name, words, stay) { const f = this.person(name); if (!f) return; this.life.scenery.look = f; this.life.utter(f, words, { stay }); }
  tick(dt) {
    if (!this.on) return; this.t += dt; if (this.t < this.due) return; const next = (at, secs) => { this.at = at; this.due = this.t + secs; };
    if (this.lines.length) { const [who, words] = this.lines.shift(), last = !this.lines.length && this.at !== 'on'; this.say(who, words, read(words) + (last ? WAIT : .3)); return next(last ? 'said' : this.at === 'on' ? 'on' : 'open', read(words) * (last ? .62 : 1) + (last ? 0 : .3)); }
    if (this.at === 'said') { this.asks = this.talk.ask; return next('asked', WAIT); }
    if (this.at === 'asked') { this.asks = null; this.lines = [...this.talk.b]; return next('on', .1); }
    if (this.at === 'on') { this.pose(); return next('posed', 1.1); }
    if (this.at === 'posed') { this.keep(); return next('held', HOLD); } this.end();
  }
  answer(i) {
    if (!this.on || this.at !== 'asked' || !this.asks?.[i]) return false; const r = this.asks[i], { life } = this, S = life.S; this.asks = null; this.lines = [this.talk.to[i], ...this.talk.b]; life.scenery.look = null;
    life.talk.say('you', () => ({ x: S.x, y: S.y + 1.6, z: S.z }), r, { name: 'You', stay: 3 }); life.voice(.31, r, S.x, S.z); this.at = 'on'; this.due = this.t + 1.2 + r.length * .035; return true;
  }
  /** A hand up from everybody, seen from across the fire with the mountain behind */
  pose() {
    const { life } = this, c = life.company, up = new Vector3(0, 1, 0); life.talk.clear(); life.scenery.look = null; for (const f of life.scenery.folks) if (f.party) { f.act = 4; f.till = life.now + HOLD + 2; } if (c.on) c.body.hail = { to: up, arm: 1, wave: true }; for (const m of life.group?.with ?? []) m.body.hail = { to: up, arm: 1, wave: true }; life.me.hail = { to: up, arm: 1, wave: true };
    this.face = true; this.cut = true; this.turned = this.t; this.side = this.clear(PI, .6);
  }
  keep(seen = true) { if (this.kept) return; this.kept = true; const { life } = this; if (!seen) return; life.heard.fire++; life.on.heard(life.heard); life.sound.hit(20, 2); life.on.gathered(this.note, this.first); }
  /** Over, and everyone stays where they are */
  end() { if (!this.on) return; const { life } = this; this.stop(); life.talk.clear(); life.mute = true; life.on.resumed(true); }
  stop() { const { life } = this; this.kept = true; this.on = false; this.asks = null; this.lines = []; life.scenery.look = life.me.hail = life.company.body.hail = null; for (const m of life.group?.with ?? []) m.body.hail = null; for (const f of life.scenery.folks ?? []) if (f.party && f.act === 4) f.act = f.till = 0; }
  cancel() { if (this.on) this.stop(); }
  /** For the corner, from when everyone is there until you have been */
  aim(S, info, over) { const t = this.life.scenery.party; if (!t || this.times !== undefined || !this.life.live || this.life.busy) return null; const l = hypot(t.x - S.x, t.z - S.z); return { what: 'Everyone is at the fire', now: S.d > info.len ? l < 4 ? 'Here' : `${Math.round(l / 5) * 5} m away` : 'Past the finish', on: over || this.life.close || S.speed < .4 }; }
}
