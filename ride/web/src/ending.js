// How an invitation ends. You stand side by side, looking at what it was about, while the place's own tune plays. They say something, you can say something back, and a picture is taken.
// Nothing here has to be waited for: any move ends it, and it counts all the same.
import { Vector3 } from 'three';
const { sin, cos, atan2, asin, hypot, max, PI } = Math, clamp = (v, a, b) => Math.min(b, max(a, v)), D = 180 / PI;
/** How long a line needs, how long an answer is waited for, how long the picture stays up, and how far apart you stand */
const read = w => 1.5 + w.length * .056, WAIT = 11, HOLD = 4.6, MORE = 1.4, APART = 1.55;

export class Ending {
  constructor(life) { this.life = life; this.on = false; this.to = new Vector3(); this.v = new Vector3(); this.at = ''; }
  /** What it was about: a direction from where you are */
  toward(p, S) {
    const { on, core, sky } = this.life, e = on.env(), to = this.to, { view } = p.of, down = () => { const a = this.open(S, Math.atan2(core.route(S.d + 70) - S.x, 70)); to.set(sin(a), 0, -cos(a)); };
    if (view === 'line') { const x = core.route(e.info.len), z = -e.info.len; to.set(x - S.x, core.height(x, z) + 3 - S.y - 1.3, z - S.z); }
    else if (view === 'sun') to.copy(sky.u.uSunAt.value); else if (view === 'planet') { const b = e.sky?.planets.find(b => b.name === p.m.planet); b ? sky.toward(b.az, b.alt, to) : down(); }
    else if (view === 'up') { const a = this.open(S, atan2(core.route(S.d - 70) - S.x, -70)); to.set(sin(a), 0, -cos(a)); } else down();
    return to.normalize();
  }
  /** The way with the furthest to see, not too far round from straight down, and level enough for two to stand across it */
  open(S, way) {
    const { core } = this.life, y = core.height(S.x, S.z) + 1.6, far = [6, 12, 20, 32, 50, 80, 130, 210, 340]; let best = way, least = 1e9;
    for (let k = -6; k <= 6; k++) { const a = way + k * .22, s = sin(a), c = cos(a), rise = max(...far.map(r => Math.atan((core.height(S.x + s * r, S.z - c * r) - y) / r))), tip = Math.abs(core.height(S.x + c * APART, S.z + s * APART) - core.height(S.x - c * APART, S.z - s * APART)), cost = max(rise, -.12) + tip * .16 + Math.abs(k) * .035; if (cost < least) { least = cost; best = a; } }
    return best;
  }
  /** Behind a closed curtain: both on your feet, side by side, facing it */
  begin() {
    const { life } = this, { core, company: c, on } = life, p = c.pact; if (!p?.done || p.ended || !c.on) return; if (life.busy) life.leave(); life.asked = life.owed = null; life.talk.clear();
    let S = on.fresh(); this.p = p; this.note = on.jot(c.name, p.words(p.of.kept)); this.first = c.witness(); on.met(c.had, c.seen); on.round(); const to = this.toward(p, S), yaw = atan2(to.x, -to.z), rx = cos(yaw), rz = sin(yaw), rel = (c.f.x - S.x) * rx + (c.f.z - S.z) * rz;
    c.hide(f => this.between(f, S, yaw)); // before anywhere is chosen to stand
    if (Math.abs(S.y - core.height(S.x, S.z)) < .7) { // not on a roof or a bridge, where there may be no room to move
      const x = S.x, z = S.z, here = rel < 0 ? -1 : 1, spot = (s, turn) => { const X = x + cos(yaw + turn) * s * APART, Z = z + sin(yaw + turn) * s * APART; return [X, Z, Math.abs(core.height(X, Z) - S.y) + (on.taken(X, Z, .75) ? 9 : 0) + (s === here ? 0 : .3) + Math.abs(turn) * .5]; }, [X, Z] = [here, -here].flatMap(s => [0, .3, -.3, .6, -.6].map(t => spot(s, t))).sort((a, b) => a[2] - b[2])[0];
      core.sit(x, core.height(x, z), z, yaw); core.step(.02); core.stand(x, z); S = on.fresh(); c.join(X, Z, yaw, true); c.tick(0, S); c.hide(f => this.between(f, S, yaw));
    }
    Object.assign(this, { on: true, t: 0, at: 'open', due: 1.5, asks: null, kept: false, face: false, cut: true, push: 0 }); p.ended = true; c.wish = c.name; c.pact.m.t = 0; if (p.of.view === 'sun' || p.of.view === 'planet') c.body.hail = { to: to.clone(), arm: rel < 0 ? 1 : 0 };
    this.wide = innerWidth > innerHeight; this.side = this.clear(S, 1); life.sound.hit(20, p.of.band ? 1 : 0); on.staged(yaw);
  }
  /** Anyone right beside you, or standing in the view, has moved on by the time it opens. They are back on the next run. */
  between(f, S, yaw) { const x = f.x - S.x, z = f.z - S.z, ahead = x * sin(yaw) - z * cos(yaw), off = Math.abs(x * cos(yaw) + z * sin(yaw)); return hypot(x, z) < 8.5 || ahead > 0 && ahead < 60 && off < 2.6 + ahead * .16; }
  mid(S) { const f = this.life.company.f ?? S; return this.v.set((S.x + f.x) / 2, (S.y + f.y) / 2, (S.z + f.z) / 2); }
  /** Where the camera would be, looking the way you both do (1) or back at you (-1), and round to one side */
  place(S, way, turn, wide, out) {
    const m = this.mid(S), { core } = this.life, a = atan2(this.to.x, -this.to.z) + turn, R = (way > 0 ? wide ? 4.7 : 6.6 : wide ? 4.5 : 6.6) * (this.near ?? 1) * (1 - this.push * .10), x = m.x - way * sin(a) * R, z = m.z + way * cos(a) * R, tall = asin(clamp(this.to.y, -1, 1));
    out.set(x, max(core.height(x, z) + (way > 0 ? .75 : .8), m.y + (way > 0 ? tall > .3 ? .75 : 1.5 : .35)), z); return a;
  }
  /** The way round, and how close, with the least in between you and the camera: a tree in front of either of you counts */
  clear(S, way) {
    const o = new Vector3(), f = this.life.company.f ?? S, see = this.life.on.open; let best = 0, least = 1e9; this.near = 1;
    for (const near of [1, .72]) for (const a of way > 0 ? [0, .22, -.22, .45, -.45, .7, -.7] : [.38, -.38, .1, -.1, .7, -.7, 1, -1]) { this.near = near; this.place(S, way, a, this.wide ?? true, o); const m = this.mid(S), cost = [[S.x, S.y, S.z], [f.x, f.y, f.z], [m.x, m.y, m.z]].reduce((n, [x, y, z]) => n + (see(o, x, y + 1.2, z) ? 0 : 1), 0) + Math.abs(Math.abs(a) - (way > 0 ? 0 : .38)) * .4 + (near < 1 ? .3 : 0); if (cost < least - 1e-6) { least = cost; best = [a, near]; } }
    this.near = best[1]; return best[0];
  }
  /** Fills in where to look from and at. Gives back the lens in degrees, and whether this is a new shot. */
  shoot(S, dt, wide, eye, aim) {
    this.wide = wide; this.push = Math.min(1, this.push + dt / 16); const cut = this.cut; this.cut = false; const way = this.face ? -1 : 1, a = this.place(S, way, this.side, wide, eye), m = this.mid(S);
    if (way < 0) { aim.set(m.x, m.y + (wide ? 1.12 : 1.25), m.z); return { cut, lens: wide ? 38 : 46 }; }
    // Enough of the sky for what is up there, enough of the ground for the two of you
    const el = asin(clamp(this.to.y, -1, 1)), you = atan2(m.y + 1 - eye.y, hypot(m.x - eye.x, m.z - eye.z)); let lens = this.p.of.view === 'line' ? wide ? 40 : 52 : 44, look = Math.min(clamp(el * .5, -.22, .2) - .03, you + lens / D * (wide ? .23 : .25));
    if (el > .2) { lens = clamp((el - you) * D / .72, 44, 88); look = max(you + .30 * lens / D, el - .42 * lens / D); }
    aim.set(eye.x + sin(a) * 10, eye.y + Math.tan(look) * 10, eye.z - cos(a) * 10); return { cut, lens };
  }
  get band() { return this.p?.of.band; }
  /** Which of the lights it is: its name, and the way to it */
  get light() { return this.on && this.p.of.view === 'planet' && this.p.m.planet ? { name: this.p.m.planet, to: this.to } : null; }
  say(f, words, stay) { this.life.utter(f, words, { stay }); }
  tick(dt) {
    if (!this.on) return; this.t += dt; if (this.t < this.due) return; const { life, p } = this, f = life.company.f, of = p.of; if (!f) return this.end(); const next = (at, secs) => { this.at = at; this.due = this.t + secs; };
    if (this.at === 'open') { const w = p.words(of.done); this.say(f, w, read(w) + WAIT); return next('said', read(w) * .62); }
    if (this.at === 'said') { this.asks = [of.ends[0], of.ends[2]]; return next('asked', WAIT); }
    if (this.at === 'asked') { this.asks = null; life.talk.clear(); return this.pose(next); }
    if (this.at === 'heard') { this.say(f, this.last, read(this.last) + .4); return next('last', read(this.last)); }
    if (this.at === 'last') return this.pose(next); if (this.at === 'posed') { this.keep(); return next('held', HOLD + (this.first ? MORE : 0)); } this.end();
  }
  /** Arms up, and for some of them the other way round */
  pose(next) {
    const { life } = this, c = life.company, S = life.S, up = new Vector3(0, 1, 0), rel = (c.f.x - S.x) * cos(atan2(this.to.x, -this.to.z)) + (c.f.z - S.z) * sin(atan2(this.to.x, -this.to.z)) < 0 ? 0 : 1; if (!c.body.hail) c.body.hail = { to: up, arm: rel, wave: true }; life.me.hail = { to: up, arm: 1 - rel, wave: true };
    if (this.p.of.front) { this.face = true; this.cut = true; this.push = .4; this.side = this.clear(S, -1); } next('posed', .85);
  }
  answer(i) { if (!this.on || this.at !== 'asked' || !this.asks?.[i]) return false; const r = this.asks[i], { life } = this, S = life.S; this.asks = null; this.last = this.p.of.ends[i ? 3 : 1]; life.talk.say('you', () => ({ x: S.x, y: S.y + 2.06, z: S.z }), r, { name: 'You', stay: 3 }); life.voice(.31, r, S.x, S.z); this.at = 'heard'; this.due = this.t + 1.1 + r.length * .035; return true; }
  /** The picture, and what it adds up to */
  keep(seen = true) { if (this.kept) return; this.kept = true; if (seen) this.life.sound.hit(20, 2); this.life.on.together(this.note, this.life.company.name || this.p.name, this.first, seen); }
  end() { if (!this.on) return; const { life } = this; this.keep(); this.on = false; this.asks = null; life.me.hail = life.company.body.hail = null; life.talk.clear(); life.mute = true; life.on.resumed(this.face); }
  /** The run was started again, or left, in the middle of it */
  cancel() { if (!this.on) return; this.keep(false); this.on = false; this.asks = null; this.life.me.hail = this.life.company.body.hail = null; }
}
