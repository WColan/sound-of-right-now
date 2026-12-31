// Everything there is to do on the mountain besides ride it: people to talk to, fires to sit at, things to ring, knock on, throw at and look through.
import { InstancedMesh, Matrix4, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { GLSL, U } from './light.js';
import { BELL, DOORS, FOLK, GARY, HIT, HORN, LOCAL, RIVALS, SELLER, SHOUTS, TENT, context } from './talk.js';
import { TALES } from './tales.js';
import { chat } from './chats.js';
import { COMMON, MOST, SAYS, named, person, stranger } from './people.js';
import { Group } from './group.js';
import { Company } from './company.js';
import { PARTING } from './invite.js';
import { Ending } from './ending.js';
import { Circle } from './gather.js';
const HOME = new Set(['house', 'cabin', 'hut', 'tent']), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, WINDS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const bearing = az => WINDS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16], BALLS = 12;
// The lift: metres a second, seconds from getting on to getting off, how long a question waits, and how much there is to say once a conversation is over
const FAST = 30, RIDE = 50, ASK = 13, MORE = 3;

// How much any one person, door or bell has to say, and how long the mountain keeps quiet between remarks to someone riding
const SITS = [3, 10, 20, 0], LINES = 2, /** What one person has to say before they come round to the last of it again, how many people it is since you last sat by someone, and how often it is one of the ten */ TOLD = 6, LATELY = 40, KNOWN = .3, HUSH = [45, 35], NEWS = 22, STILL = [28, 24];

export class Life {
  /** `on`: what the game does when asked to: env, call, top, fade, kit, jolt */
  constructor({ core, scenery, talk, sound, spray, me, sky, scene, animals, on }) {
    Object.assign(this, { core, scenery, talk, sound, spray, me, sky, animals, on }); this.group = new Group({ core, scenery, talk, scene, room: () => MOST - +!!(this.company?.on || this.company?.next), sees: on.sees }); this.hush = this.deep = 0; this.m = new Matrix4(); this.v = new Vector3();
    this.balls = Array.from({ length: BALLS }, () => ({ live: 0, p: new Vector3(), v: new Vector3(), from: null }));
    this.mesh = new InstancedMesh(new SphereGeometry(.085, 12, 9), new ShaderMaterial({ uniforms: { ...U, uSnow: { value: 1 } }, vertexShader: `varying vec3 vP,vN;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `precision highp float;varying vec3 vP,vN;uniform float uSnow;uniform vec4 uEarth;${GLSL}void main(){vec3 n=normalize(vN),a=mix(mix(vec3(.16,.12,.06),vec3(.66,.46,.28),uEarth.x)*(1.-.6*uEarth.y),vec3(.94,.96,.98),uSnow);gl_FragColor=vec4(show(a*(uKey*max(dot(n,uSun)*.8+.2,0.)+uAmb*(.7+.3*n.y)+lamp(vP,n)*.5)),1.);}` }), BALLS); this.mesh.frustumCulled = false; scene.add(this.mesh); this.company = new Company({ core, scenery, talk, game: on }); this.company.others = f => this.group.absent(f); scene.add(this.company.body); this.ending = new Ending(this); this.circle = new Circle(this); this.reset(); this.draw();
  }
  /** Whether there is room for one more. Someone you do something with takes the place of whoever you did the last thing with. */
  get room() { return this.group.with.length < MOST || this.company.on; }
  get number() { return this.group.with.length + +this.company.on; }
  /** What has the screen to itself, if anything has */
  get scene() { return this.circle.on ? this.circle : this.ending; }
  reset() { this.ending.cancel(); this.circle.cancel(); this.goal = null; this.till = 9; this.stood = 0; this.leave(true); this.hush = this.deep = 0; this.animals.gone(); this.queue = []; this.target = null; this.quiet = 18; this.hum = 9; this.jeer = 14; this.jeered = new Set(); this.balls.forEach(b => b.live = 0); this.trick = this.crash = null; this.trod = 0; this.now = 0; this.eyes = null; this.view = 0; if (this.scenery.folks) for (const f of this.scenery.folks) { f.act = f.till = 0; f.fived = f.passed = false; f.a = f.home; } this.asked = this.owed = null; this.before = null; this.invited = null; this.group.rest(); this.company.hide(); }
  later(secs, f) { this.queue.push([this.now + secs, f]); }
  about() { const o = this.on.env(); return context({ ...o, trick: this.trick && this.now - this.trick[1] < 4 ? this.trick[0] : '', crash: this.crash && this.now - this.crash < 5 }); }
  head(f) { return () => ({ x: f.x, y: f.y + (f.sit ? 1.52 : 2.06) * f.size, z: f.z }); }
  side(x, z) { return clamp(-wrap(Math.atan2(x - this.S.x, -(z - this.S.z)) - this.view), -1.4, 1.4); }
  voice(v, words, x, z) { this.sound.hit(18, v * 13.7 % 1, words.split(' ').length, this.side(x, z)); }
  /** Says it, moves as if saying it, and is heard saying it */
  utter(f, words, o = {}) { this.talk.say(f, this.head(f), words, { name: this.talk.who(f.v).name, ...o }); f.act = f.act === 2 || f.act === 3 ? f.act : 1; f.till = this.now + .7 + words.length * .045; this.voice(f.v, words, f.x, f.z); }
  /** Something with two answers. They can be given for as long as it is up, or not at all. */
  put(f, words, replies, then) { this.utter(f, words, { stay: ASK }); this.asked = { f, replies, then, from: this.now + Math.min(2, .5 + words.length * .016) }; }
  /** What an invitation may depend on */
  chance(lift = false) { const e = this.on.env(), s = e.s ?? {}, clear = (s.cloud ?? 1) < .55 && (s.haze ?? 1) < .6; return { lift, sun: clear && s.alt > 4, planets: clear && s.alt < -5 && !!e.sky?.planets.some(p => p.alt > 6), seats: !!this.scenery.all?.some(t => t.kind === 'seat'), jumps: e.info?.jumps > 0, music: this.on.music() }; }
  /** Whoever has come along says again what you are both doing, and can be left */
  mine(f) { const c = this.company, p = c.pact, up = this.on.env().sky?.planets.filter(p => p.alt > 6) ?? [], words = p.done ? this.remark(f) : p.words(p.of.now, up[0]?.name);
    if (p.ended && c.may(c.name, this.chance())) { const q = c.ask(c.name); return this.put(f, q.ask, q.replies, i => { if (i) c.refuse(c.name); else { c.renew(); this.till = this.now + 9; } this.utter(f, i ? q.no : q.yes); }); } this.put(f, words, PARTING, i => { if (!i) return; this.utter(f, p.of.bye); this.owed = null; this.later(1 + p.of.bye.length * .04, () => c.leave()); }); }
  /** Going on alone, from the pause menu */
  part() { const c = this.company; if (!c.on || this.busy?.kind === 'lift') return; this.asked = this.owed = null; if (this.close && c.far < 9) this.utter(c.f, c.pact.of.bye); c.leave(); }
  /** One more thing they have to say, up to as many as anyone has, then the last again */
  remark(f) { const told = f.told ??= []; if (told.length < TOLD) { const words = this.thought(f, told); if (words) told.push(words); } return told[told.length - 1]; }
  /** Their own lines first, then what someone like them would say, or anyone, or anyone here */
  thought(f, told) {
    const p = person(f.v), c = this.about(), from = l => l?.length ? this.talk.deck(l).draw(c) : '', other = [SAYS[p.manner].says, LOCAL, COMMON].sort(() => Math.random() - .5); for (const l of p.lines?.length && (told.length < 3 || Math.random() < .4) ? [p.lines, ...other] : other) for (let k = 0; k < 4; k++) { const w = from(l); if (w && !told.includes(w)) return w; } return '';
  }
  // ---- Asking someone along
  /** Whoever could be asked right now: the person in reach, or beside you on the lift */
  get guest() { const b = this.busy, f = b?.kind === 'lift' ? this.scenery.guest : b && b.kind !== 'sit' ? null : this.target?.find(t => t.kind === 'talk')?.o; return f && !f.own && !f.party && f !== this.invited && f !== this.company.next && !b?.joins && !this.asked && !this.company.next ? f : null; }
  /** The ten have something of their own in mind, if it can be done now. Anyone else just comes, or doesn't. */
  invite() {
    const f = this.guest, g = this.group; if (!f || !this.live) return false; const p = person(f.v), b = this.busy, lift = b?.kind === 'lift'; if (this.number >= MOST) { this.on.call('Group', `${this.number} of ${MOST}`, true); return true; } if (lift && (b.asks || b.inviting)) return false;
    if (this.company.may(p.name, this.chance(lift))) { if (lift) { b.invited = b.inviting = true; b.at = ''; b.due = this.now + .1; } else { this.eyes = f; this.propose(f, p.name); } return true; }
    const yes = g.asked.ask(p.name, performance.now() / 1000), words = this.talk.deck(SAYS[p.manner][yes ? 'yes' : 'no']).draw(this.about()); this.eyes = lift ? null : f; this.utter(f, words, { aside: lift }); if (lift) { b.asks = null; b.at = ''; b.due = 0; } if (!yes) return true;
    if (lift) { b.joins = p; this.on.call(p.name, 'Joins at the top', true); return true; } this.invited = f;
    this.later(1 + words.length * .035, () => { if (this.invited !== f) return; this.invited = null; const S = this.S; if (!g.add(p, { x: f.x, z: f.z, yaw: Math.atan2(S.x - f.x, -(S.z - f.z)), foot: S.foot > .5 || !!this.busy })) return; this.eyes = null; this.on.call(p.name, `Group, ${this.number} of ${MOST}`, true); if (g.with.length > 1) this.later(2.4, () => g.word('meet', this.say, g.with[Math.floor(Math.random() * (g.with.length - 1))])); }); return true;
  }
  /** Going separate ways, from beside them or from the menu */
  farewell(m) { if (!m || m.away || this.busy?.kind === 'lift') return; if (m.here && m.far < 20) this.group.word('bye', this.say, m); if (this.eyes === m.f) this.eyes = null; this.group.leave(m); }
  /** Said by someone who is along: over their head when you have stopped, small at the edge when you haven't */
  say = (f, words) => this.utter(f, words, { aside: !this.close || this.busy?.kind === 'lift' });
  /** Sets off with you, once they have said so */
  bring(f, words) {
    const c = this.company, go = () => { const S = this.S; if (c.next !== f) return; c.agree(f); this.till = this.now + 9; c.join(f.x, f.z, Math.atan2(S.x - f.x, -(S.z - f.z)), S.foot > .5 || Math.hypot(f.x - S.x, f.z - S.z) < 12); }, off = () => { if (c.next !== f) return; if (this.busy) return this.later(1, off); this.on.fade(go) || go(); };
    c.next = f; this.later(1.1 + words.length * .04, off);
  }
  /** One person says one thing */
  speak(f, list, o = {}) { const words = this.talk.deck(list).draw(this.about()); if (!words) return; this.talk.say(f, this.head(f), words, o); f.act = f.act === 2 || f.act === 3 ? f.act : 1; f.till = this.now + .7 + words.length * .045; this.voice(f.v, words, f.x, f.z); }
  /** Something one of the ten would like to do, and your answer */
  propose(f, name) { const c = this.company, q = c.ask(name); this.put(f, q.ask, q.replies, i => { if (i) c.refuse(name); else this.bring(f, q.yes); this.utter(f, i ? q.no : q.yes); }); }
  /** A person has a few things to say, then says the last one again. In between, there may be something they would like to do. */
  chat(f) {
    const c = this.company, { name } = this.talk.who(f.v); this.eyes = f; this.asked = null; if (f === c.f) return this.mine(f);
    if (f.told?.length === 1 && this.live && !f.own && this.room && c.may(name, this.chance())) return this.propose(f, name);
    const words = this.remark(f); if (words) this.utter(f, words);
  }
  /** On the lift you can answer. Two replies follow what the person beside you says, and what they say next depends on which. Saying nothing is fine too: it fades, and Talk brings it back. Small text, so the view stays. */
  line(f) {
    const b = this.busy, who = this.talk.who(f.v), c = this.company; if (!b.at && b.inviting) { const q = c.ask(who.name); b.inviting = false; b.tale = { a: [q.ask, q.replies[0], 'yes', q.replies[1], 'no'], yes: q.yes, no: q.no }; b.at = 'a'; }
    if (!b.at && b.next && b.t < RIDE - 18) { b.tale = b.next(); b.next = null; b.at = 'a'; this.on.heard(this.heard); } const at = b.at && b.tale[b.at], words = at ? typeof at === 'string' ? at : at[0] : b.more-- > 0 ? this.thought(f, f.told ??= []) : ''; if (!words) return; if (!at) f.told.push(words);
    const asks = Array.isArray(at); this.talk.say(f, this.head(f), words, { name: who.name, aside: true, stay: asks ? ASK : 2.4 + words.length * .055 }); f.act = 1; f.till = this.now + .7 + words.length * .045; this.voice(f.v, words, f.x, f.z);
    b.due = 0; b.asks = asks ? at : null; b.from = this.now + Math.min(2, .5 + words.length * .016); if (asks) return; b.at = ''; if (b.t < RIDE - 20 && !b.invited && !b.joins && !f.own && this.room && c.may(who.name, this.chance(true))) { b.invited = b.inviting = true; b.due = this.now + 4 + words.length * .055; }
  }
  get replies() { const b = this.busy, g = this.scenery.guest; return b?.kind === 'lift' && b.asks && !b.due && g && this.now > b.from && this.talk.speaking(g) ? [b.asks[1], b.asks[3]] : null; }
  answer(i) { if (this.scene.on) return this.scene.answer(i); const q = this.asked; if (q) { if (!(i in q.replies) || this.now < q.from) return false; this.asked = null; q.then(i); return true; } const b = this.busy, r = this.replies?.[i]; if (!r) return false; const S = this.S; this.talk.say('you', () => S, r, { name: 'You', aside: true, stay: 3 }); this.voice(.31, r, S.x, S.z); b.at = b.asks[i ? 4 : 2]; b.asks = null; if (b.at === 'yes') this.company.agree(this.scenery.guest); if (b.at === 'no') this.company.refuse(this.talk.who(this.scenery.guest.v).name); b.due = this.now + .9 + r.length * .022; return true; }
  /** Whether `o` still has a word for this. Counts it. */
  spare(o, what = 'words') { const n = o[what] || 0; o[what] = n + 1; return n < LINES; }

  // ---- What is within reach
  find(S, over) {
    let best = null, least = 1e9, chat = null, close = 1e9; const foot = S.foot > .5, seat = this.busy?.kind === 'sit', try_ = (kind, label, x, z, reach, o, less = 0) => { const dx = x - S.x, dz = z - S.z, l = Math.hypot(dx, dz); if (l > reach) return; const score = l - (foot && l > .1 ? (dx * S.fx + dz * S.fz) / l * .9 : 0) + less; if (kind === 'talk') { if (score < close) { close = score; chat = { kind, label, x, z, o }; } } else if (score < least) { least = score; best = { kind, label, x, z, o }; } };
    if (this.busy?.kind === 'still') return []; 
    if (this.busy?.kind === 'lift') { const g = this.scenery.guest, b = this.busy, r = this.replies; if (r) return r.map((label, i) => ({ kind: 'reply', label, i })); return g && !b.due && !this.talk.now.length && (b.at || b.more > 0) ? [{ kind: 'talk', label: 'Talk', o: g }] : []; }
    const q = this.asked, c = this.company; if (q) { if (!this.talk.speaking(q.f) || Math.hypot(q.f.x - S.x, q.f.z - S.z) > 9) this.asked = null; else return this.now > q.from ? q.replies.map((label, i) => ({ kind: 'reply', label, i })) : []; }
    for (const [f] of this.scenery.near ?? []) try_('talk', 'Talk', f.x, f.z, foot ? 3.2 : 4.4, f); if (c.on && !(c.f.down > 0)) try_('talk', 'Talk', c.f.x, c.f.z, seat ? 6 : 4.6, c.f, .5); for (const m of this.group.with) if (m.here && !(m.f.down > 0)) try_('talk', 'Talk', m.f.x, m.f.z, foot ? 3 : 4.4, m.f, 1.2); if (seat) return chat ? [chat] : [];
    if (foot) for (const t of this.scenery.all ?? []) {
      if (Math.abs(t.z - S.z) > 16 || Math.abs(t.x - S.x) > 16) continue; const k = t.kind;
      if (k === 'fire' || k === 'table') try_('sit', 'Sit', t.x, t.z, t.seats ? 5.4 : k === 'fire' ? 4 : 2.6, t); else if (k === 'stall') try_('drink', 'Drink', t.x + t.dx * t.l, t.z + t.dz * t.l, 3, t); else if (k === 'rack') try_('swap', S.kit > .5 ? 'Swap to snowboard' : 'Swap to skis', t.x, t.z, 2.6, t); else if (k === 'scope') try_('look', 'Look', t.x, t.z, 2.2, t); else if (k === 'seat') try_('still', 'Meditate', t.x, t.z, 2.6, t);
      else if (HOME.has(k) && !t.top) try_('knock', 'Knock', t.x + t.dx * (t.l + .1), t.z + t.dz * (t.l + .1), 2.6, t); else if (k === 'machine') try_('horn', 'Horn', t.x, t.z, Math.max(t.w, t.l) + 1.8, t); else if (k === 'tower') try_('ring', 'Ring', t.x, t.z, t.w + 2.4, t);
    }
    const L = this.scenery.lift; if (L) { const p = L.P[0]; if (foot) try_('lift', 'Lift up', p.x + L.fz * L.W, p.z - L.fx * L.W, 10, L); if (!best && chat && this.group.has(chat.o)) best = { kind: 'part', label: 'Say goodbye', o: chat.o }; if (!best && over) best = { kind: 'lift', label: 'Lift up', o: L }; } else if (!best && chat && this.group.has(chat.o)) best = { kind: 'part', label: 'Say goodbye', o: chat.o }; return [chat, best].filter(Boolean);
  }
  /** Buttons for right now: key, controller button, words, what it does */
  chips(S, over) {
    if (this.scene.on) return (this.scene.asks ?? []).map((label, i) => ({ key: i ? 'F' : 'E', pad: i ? 'B' : 'A', label, act: () => this.scene.answer(i), reply: true }));
    const b = this.busy, c = [], add = (key, pad, label, act, reply) => c.push({ key, pad, label, act, reply }), t = this.target; (t || []).forEach((q, i) => add(i ? 'F' : 'E', i ? 'B' : 'A', q.label, () => this.act(i), q.kind === 'reply')); if (this.live && this.guest && !this.replies && !b?.inviting && !(b?.kind === 'lift' && (b.done || b.asks))) add('G', 'RB', 'Invite', () => this.invite());
    if (b?.kind === 'still' && !b.on) SITS.forEach((m, i) => add(String(i + 1), ['A', 'X', 'B', 'RB'][i], m ? `${m} min` : 'Open', () => this.pick(i)));
    if (b?.kind === 'scope') { if (b.list.length > 1) add('E', 'A', 'Next', () => this.act()); add('Space', 'Y', 'Close', () => this.leave()); } else if (b) add('Space', 'Y', b.kind === 'lift' ? 'Skip' : 'Stand', () => this.leave());
    else if (S.foot > .5) { add('Space', 'Y', 'Ride', () => this.on.ride()); add('J', 'X', 'Throw', () => this.toss()); } else if (S.parked > .5) add('S', '↓', 'Get off', () => this.on.off()); return c;
  }
  act(i = 0) {
    if (this.scene.on) { this.scene.answer(i); return true; }
    const b = this.busy; if (b?.kind === 'scope') { b.i = (b.i + 1) % b.list.length; this.aim(); return true; } if (b?.kind === 'still') return !b.on && this.pick(i ? 2 : 0); const t = this.target?.[i]; if (!t) return false; const o = t.o, S = this.S;
    if (t.kind === 'talk') { if (b?.kind === 'lift') this.line(o); else this.chat(o); }
    if (t.kind === 'part') this.farewell(this.group.of(o));
    if (t.kind === 'reply') return this.answer(t.i);
    if (t.kind === 'sit') this.sit(o);
    if (t.kind === 'drink') { this.core.treat(1); this.sound.hit(17); this.on.call('Hot chocolate', 'Boost 100%'); if (this.spare(o)) this.later(.5, () => this.from(o, SELLER, o.v, 1.9)); }
    if (t.kind === 'swap') { this.on.kit(S.kit > .5 ? 0 : 1); this.sound.hit(14, this.side(o.x, o.z)); }
    if (t.kind === 'knock') { if (o.kind === 'tent') this.sound.hit(15, .1); else this.sound.hit(14, this.side(o.x, o.z)); if (this.spare(o)) this.later(1.1, () => this.from(o, o.kind === 'tent' ? TENT : DOORS, o.v, o.kind === 'tent' ? 1.5 : 1.8)); }
    if (t.kind === 'horn') { this.sound.hit(13, this.side(o.x, o.z)); this.stir(o, HORN); } if (t.kind === 'ring') this.ring(o); if (t.kind === 'look') this.scope(o); if (t.kind === 'still') this.settle(o); if (t.kind === 'lift') this.board(); return true;
  }
  /** Words from a doorway or a counter rather than from someone you can see */
  from(o, list, v, up) { const at = { x: o.x + o.dx * (o.l + .15), y: o.y + up, z: o.z + o.dz * (o.l + .15) }, words = this.talk.deck(list).draw(this.about()); this.talk.say(o, () => at, words); this.voice(v, words, at.x, at.z); }
  /** Whoever is nearest has something to say about it */
  stir(o, list, reach = 34) { if (!this.spare(o, 'stirred')) return; let f = null, least = reach; for (const [q] of this.scenery.near ?? []) { const l = Math.hypot(q.x - o.x, q.z - o.z); if (l < least) { least = l; f = q; } } if (f) this.later(.8 + Math.random() * .5, () => this.speak(f, list, { aside: !this.close })); }
  ring(o) { this.sound.hit(this.on.env().face === 11 ? 13 : 12, this.side(o.x, o.z)); this.stir(o, BELL, 60); }

  // ---- Sitting, the lift, the telescope
  /** With everyone there it is more than somewhere to sit */
  sit(t) { if (t.seats && this.live) this.on.fade(() => this.circle.begin(t)); else { this.take(t); this.later(.8, () => this.beside(t)); } }
  take(t) {
    const at = this.place(t, this.S); if (!at) return; const [x, z] = at, { core, scenery } = this, yaw = Math.atan2(t.x - x, -(t.z - z)), y = core.height(x, z) - (t.kind === 'fire' ? .10 : .02); core.sit(x, y, z, yaw); this.me.seat = 'ground'; this.busy = { kind: 'sit', x, y, z, yaw }; this.log(scenery.stool, t, x, y, z, yaw); this.hum = 2.5;
  }
  /** Whoever came with you */
  beside(t) {
    const { core, scenery } = this, c = this.company, b = this.busy; if (b?.kind !== 'sit' || Math.hypot(b.x - t.x, b.z - t.z) > 4) return; const had = [b], next = f => { const at = this.place(t, f, had); if (at) had.push({ x: at[0], z: at[1] }); return at; }, p = c.on && next(b); this.group.gather(t, next); if (!p) return; const [X, Z] = p, a = Math.atan2(t.x - X, -(t.z - Z)), Y = core.height(X, Z) - (t.kind === 'fire' ? .10 : .02) * c.f.size; c.sit('ground', X, Y, Z, a); this.log(scenery.stool2, t, X, Y, Z, a);
  }
  log(o, t, x, y, z, yaw) { o.visible = t.kind === 'fire' && !t.seats; o.position.set(x, y + .10, z); o.rotation.y = -yaw; }
  /** The nearest free place at a fire or a table */
  place(t, S, had = []) {
    const { scenery } = this, free = (x, z, r) => scenery.folks.every(f => f.left || Math.hypot(f.x - x, f.z - z) > r) && had.every(f => Math.hypot(f.x - x, f.z - z) > r); let at = null, least = 1e9; if (t.seats) { const s = t.seats.find(s => free(s.x, s.z, .6)); return s ? [s.x, s.z] : null; }
    if (t.kind === 'fire') for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, x = t.x + Math.sin(a) * 2.5, z = t.z + Math.cos(a) * 2.5, l = Math.hypot(x - S.x, z - S.z); if (l < least && free(x, z, 1.05)) { least = l; at = [x, z]; } } else for (const e of [-.45, .45]) for (const s of [-1, 1]) { const x = t.x - t.dz * e + t.dx * s * .72, z = t.z + t.dx * e + t.dz * s * .72, l = Math.hypot(x - S.x, z - S.z); if (l < least && free(x, z, .8)) { least = l; at = [x, z]; } } return at;
  }
  // ---- Meditation: a flat stone, a length of time or none, and a bell at each end. Getting up early is only getting up.
  settle(t) { const { core } = this, yaw = Math.atan2(t.dx, -t.dz), y = core.height(t.x, t.z) + (t.h > .5 ? .235 : .16); core.sit(t.x, y, t.z, yaw); const e = t.h > .5 ? 1.02 : -1.02; this.me.lay = this.lay(t.x, y, t.z, yaw, e); // beside the seat, on the side with no cairn
    this.later(1, () => { const c = this.company; if (this.busy?.x === t.x) this.group.settle(t.x, y, t.z, yaw, (x, z) => (!c.on || Math.hypot(c.f.x - x, c.f.z - z) > 1.3) && this.scenery.folks.every(f => f.left || Math.hypot(f.x - x, f.z - z) > 1.1)); });
    this.later(.8, () => { const c = this.company, b = this.busy; if (!c.on || b?.x !== t.x) return; const a = Math.cos(yaw), s = Math.sin(yaw), p = [[-2.5, .2], [2.7, .2], [-2.2, -1.2], [2.4, 1.4], [0, 2.3]].map(([u, w]) => [t.x + a * u * Math.sign(e) - s * w, t.z + s * u * Math.sign(e) + a * w]).find(([x, z]) => Math.abs(core.height(x, z) - y) < .9 && this.scenery.folks.every(f => f.left || Math.hypot(f.x - x, f.z - z) > 1.1)); if (!p) return; const [x, z] = p, Y = core.height(x, z) + .03, side = -Math.sign(e) * .95; c.sit('floor', x, Y, z, yaw, this.lay(x, Y, z, yaw, side, c.f.size)); });
    this.me.seat = 'floor'; this.busy = { kind: 'still', x: t.x, y, z: t.z, yaw, v: t.v, on: false, over: false, ran: 0, mark: performance.now(), moved: 0 }; this.target = null; this.talk.clear(); this.on.settled(); }
  /** How a board lies on the ground beside someone: how far off, how high and which way it tips */
  lay(x, y, z, yaw, e, k = 1) { const c = Math.cos(yaw), s = Math.sin(yaw), h = (a, b) => this.core.height(x + (c * a - s * b) * k, z + (s * a + c * b) * k); return { x: e, y: (h(e, .05) - y) / k, n: new Vector3((h(e - .42, .05) - h(e + .42, .05)) / .84 / k, 1, (h(e, -.8) - h(e, .9)) / 1.7 / k).normalize() }; }
  pick(i) { const b = this.busy; if (b?.kind === 'lift' || this.asked || this.scene.on) return this.answer(i); if (b?.kind !== 'still' || b.on || !(i in SITS)) return false; Object.assign(b, { on: true, long: SITS[i] * 60, ran: 0, mark: performance.now() }); this.sound.hit(19, 1); this.animals.begin(b, this.on.around()); return true; }
  /** Time by the clock, not by frames. It stops while the game is paused. */
  breathe(dt, i) {
    const b = this.busy, sat = b?.kind === 'still' && b.on, at = performance.now(), to = (k, x, s) => { this[k] += (x - this[k]) * (1 - Math.exp(-dt / s)); if (Math.abs(this[k] - x) < .001) this[k] = x; };
    if (b?.kind === 'still') { if (b.on) b.ran += Math.min(2000, at - b.mark) / 1000; b.mark = at; if (b.on && b.long && b.ran >= b.long && !b.over) { b.over = true; this.sound.hit(19, 3); } b.moved = Math.hypot(i.steer, i.pitch) > .6 ? b.moved + dt : 0; if (b.moved > .7) this.leave(); }
    to('hush', sat && !b.over ? Math.min(1, .35 + b.ran / 30) : 0, sat && b.over ? 9 : sat ? 4 : 1.8); to('deep', sat ? clamp((b.ran - 20) / 220) : 0, sat ? 6 : 3); this.sky.still = .45 * this.hush + .55 * this.deep; this.animals.tick(dt, this.now);
  }
  get timer() { const b = this.busy; if (b?.kind !== 'still' || !b.on) return ''; const s = b.long ? Math.max(0, Math.ceil(b.long - b.ran)) : Math.floor(b.ran), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; }
  board() {
    const L = this.scenery.lift; if (!L || this.busy) return; this.target = null; this.on.fade(() => { // Far enough up that it takes as long on every mountain
      const from = Math.max(.004, .975 - FAST * (RIDE - 2) / (L.P[0].d - L.P[L.P.length - 1].d)); let k = 1, f = 9; for (let i = 1; i < L.n; i += 2) { const c = this.scenery.chair(i); if (c.f > from && c.f < f) { f = c.f; k = i; } } // Whoever has come along sits with you. Otherwise it is someone new each time, and now and then one of the ten.
      const mate = this.company.on, mine = mate ? named(this.company.name) : this.group.with[0]?.p, met = this.met ??= [], heard = this.heard ??= {}, away = new Set([...met, ...(this.scenery.near ?? []).map(q => this.talk.who(q[0].v).name)]), known = FOLK.map(f => named(f.name)).filter(p => !met.slice(-6).includes(p.name)), p = mine ?? (Math.random() < KNOWN && known.length ? known[Math.floor(Math.random() * known.length)] : stranger(away)), who = p.name; if (!mine) met.push(who); if (met.length > LATELY) met.shift();
      // Each of the ten has two conversations of their own. The rest are anybody's, in order.
      const tell = () => { if (!TALES[who]) return chat(heard, p.few); const n = heard[who] = (heard[who] ?? Math.floor(Math.random() * 2)) + 1; return TALES[who][n % 2]; }; this.group.lifted = true;
       this.scenery.guest = mate ? this.company.f : mine ? this.group.with[0].f : { x: 0, y: 0, z: 0, a: 0, home: 0, v: TALES[who] ? this.company.like(who) : p.v, sit: 1, act: 0, till: 0, size: p.size }; if (mate) this.company.body.seat = 'lift'; this.busy = { kind: 'lift', k, t: 0, tale: tell(), next: tell, at: 'a', due: this.now + 3.5, more: MORE }; this.on.heard(heard); this.me.seat = 'lift'; this.talk.clear(); L.rate = FAST * .6; this.carry(0); this.scenery.gather(this.busy); this.on.aloft(); });
  }
  /** Keep whoever is on the lift in the chair */
  carry(dt) {
    const b = this.busy; if (b?.kind !== 'lift') return; b.t += dt; const L = this.scenery.lift; L.rate = (L.rate ?? 2.3) + (FAST - (L.rate ?? 2.3)) * (1 - Math.exp(-dt / 2.2)); const c = this.scenery.chair(b.k), s = Math.sin(c.turn), k = Math.cos(c.turn), g = this.scenery.guest, put = x => ({ x: c.x + x * k, z: c.z - x * s });
    Object.assign(b, put(-.42), { y: c.y - 3.02, yaw: -c.turn, f: c.f }); if (g) Object.assign(g, put(.42), { y: c.y - 2.5 - .42 * g.size, home: c.turn }); if (g?.own) g.y = c.y - 2.57 - .45 * g.size; const mate = this.company.on && g === this.company.f; if (mate) this.core.mateSit(g.x, g.y, g.z, -c.turn);
    // The rest of the group on the chairs behind, two to each
    this.group.carry((i, m) => { if (!mate && !i) return { x: g.x, y: g.y, z: g.z, yaw: -c.turn, sits: true }; const j = mate ? i : i - 1, n = Math.floor(j / 2) + 1, q = this.scenery.chair((b.k - 2 * n + L.n * 2) % L.n), e = j % 2 ? .42 : -.42; return { x: q.x + e * Math.cos(q.turn), z: q.z - e * Math.sin(q.turn), y: q.y - 2.57 - .45 * m.p.size, yaw: -q.turn, sits: true }; });
    if (!b.was) { g.a = c.turn; b.was = true; } this.core.sit(b.x, b.y, b.z, b.yaw); if (c.f > .975 && !b.done) this.leave();
  }
  scope(t) {
    const { moon, planets } = this.on.env().sky ?? { planets: [] }, env = this.on.env(), dark = env.s.alt < -4, list = [], up = b => ({ 'Above horizon': `${Math.round(b.alt)}°`, Direction: bearing(b.az) }); if (moon?.alt > 1) list.push({ name: 'Moon', k: 0, body: moon, rows: { Lit: `${Math.round(moon.lit * 100)}%`, ...up(moon) } });
    if (dark) planets.forEach((p, i) => { if (p.alt > 2) list.push({ name: p.name, k: i + 1, body: p, rows: up(p) }); }); const { info, S } = env, top = S.d < info.len / 2, d = top ? info.len : 6, x = this.core.route(d), y = this.core.height(x, -d) + 4, gap = Math.hypot(x - S.x, -d - S.z);
    list.push({ name: top ? 'Finish' : 'Start', land: { x, y, z: -d }, rows: { Distance: `${(gap / 1000).toFixed(1)} km`, Height: `${y > S.y ? '+' : '−'}${Math.round(Math.abs(y - S.y))} m` } }); this.busy = { kind: 'scope', list, i: 0, at: { x: t.x, y: t.y + 1.55, z: t.z }, zoom: 0 }; this.aim();
  }
  aim() { const b = this.busy, o = b.list[b.i], v = this.v; if (o.land) v.set(o.land.x - b.at.x, o.land.y - b.at.y, o.land.z - b.at.z).normalize(); else this.sky.toward(o.body.az, o.body.alt, v); b.dir = v.clone(); b.zoom = Math.min(b.zoom, .35); if (!o.land) this.sky.focus(v, o.k); else this.sky.focus(v, 0); this.on.shown(o); }
  /** Back on your feet. Off the lift means at the top. */
  leave(quiet) {
    const b = this.busy; if (!b) return; if (b.kind === 'lift') { if (b.done && !quiet) return; b.done = true; const end = () => { this.busy = null; this.me.seat = ''; this.scenery.guest = null; this.scenery.lift && (this.scenery.lift.rate = 2.3); this.scenery.seen = 1e9; this.group.lifted = false; if (b.joins && !quiet) this.group.add(b.joins); }; if (quiet) return end(); return this.on.fade(() => { end(); this.on.top(); if (this.group.with.length) this.later(3, () => this.group.word('top', this.say)); }); }
    this.busy = null; this.me.seat = ''; if (!quiet) { this.company.rise(); this.group.rise(); } if (b.kind === 'still') { this.animals.end(this.S); if (!quiet) this.core.stand(b.x + Math.sin(b.yaw) * .85, b.z - Math.cos(b.yaw) * .85); } if (b.kind === 'sit') { this.scenery.stool.visible = this.scenery.stool2.visible = false; if (!quiet) this.core.stand(b.x - Math.sin(b.yaw) * .9, b.z + Math.cos(b.yaw) * .9); } if (b.kind === 'scope') { this.sky.zoom = 0; this.on.shown(null); } if (!quiet) this.mute = true;
  }

  // ---- Snowballs
  toss() {
    if (this.busy?.kind === 'still') return this.pick(1);
    const S = this.S; if (!S || this.busy || S.foot < .5 || this.now - (this.threw || -9) < .28) return; this.threw = this.now; const a = this.view, lift = clamp(.22 - this.tilt * .9, -.2, 1); const b = this.balls.find(b => !b.live) ?? this.balls[0], p = b.p.set(S.x + Math.sin(a) * .35 + Math.cos(a) * .25, S.y + 1.5, S.z - Math.cos(a) * .35 + Math.sin(a) * .25); b.live = 3; b.from = null; b.snow = S.snow;
    // A little help toward someone roughly in the way
    const v = b.v.set(Math.sin(a) * Math.cos(lift), Math.sin(lift), -Math.cos(a) * Math.cos(lift)).multiplyScalar(17); let win = .20, f = null; for (const [q] of this.scenery.near ?? []) { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(dx, -dz) - a)); if (l > 2 && l < 24 && off < win) { win = off; f = q; } } for (const h of this.scenery.hits?.values() ?? []) { const q = h[3], l = Math.hypot(q.x - p.x, q.z - p.z), off = Math.abs(wrap(Math.atan2(q.x - p.x, -(q.z - p.z)) - a)); if (!h.gone && l > 2 && l < 24 && off < win) { win = off; f = { x: q.x, y: q.y - .5, z: q.z, size: 1 }; } } if (f) this.lob(b, f.x, f.y + (f.sit ? .85 : 1.25) * f.size, f.z);
    this.me.threw = this.now; this.sound.hit(16, .5, 0);
  }
  lob(b, x, y, z) { const dx = x - b.p.x, dz = z - b.p.z, l = Math.hypot(dx, dz), t = Math.max(.12, l / 16); b.v.set(dx / t, (y - b.p.y) / t + .5 * 9.8 * t, dz / t); }
  flight(dt) {
    const { core, scenery } = this, S = this.S; let any = false; for (const b of this.balls) {
      if (b.live <= 0) continue; any = true; b.live -= dt; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const p = b.p, puff = k => { this.spray.burst({ x: p.x, y: p.y - .05, z: p.z, vx: b.v.x * .2, vz: b.v.z * .2, snow: b.snow }, k, this.now); this.sound.hit(15, .1); b.live = 0; };
      if (b.from) { if (Math.hypot(p.x - S.x, p.z - S.z) < .5 && p.y < S.y + 2) { puff(.25); this.on.jolt(.5); continue; } } else {
        let done = false; for (const [f] of scenery.near ?? []) if (Math.hypot(p.x - f.x, p.z - f.z) < .5 && p.y > f.y && p.y < f.y + (f.sit ? 1.5 : 2) * f.size) { puff(.25); f.act = 3; f.till = this.now + .55; const back = Math.random() < .5; if (this.spare(f, 'hit')) this.later(.55, () => this.speak(f, HIT)); if (back) this.later(1.5, () => { const c = this.balls.find(b => !b.live); if (!c || this.busy) return; c.live = 3; c.from = f; c.snow = b.snow; c.p.set(f.x, f.y + 1.6 * f.size, f.z); this.lob(c, this.S.x, this.S.y + 1.2, this.S.z); }); done = true; break; }
        if (!done) for (const [i, h] of scenery.hits ?? []) { const q = h[3]; if (h.gone || Math.hypot(p.x - q.x, p.z - q.z) > .55 || p.y > q.y + 1.45) continue; puff(.3); this.broke(i); done = true; break; }
        if (!done) for (const t of scenery.all) if (t.kind === 'tower' && Math.hypot(p.x - t.x, p.z - t.z) < t.w + .4 && p.y < t.y + t.h) { puff(.2); this.ring(t); done = true; break; } if (done) continue; }
      if (p.y < core.height(p.x, p.z) + .04) puff(.12);
    }
    if (any || this.drawn) this.draw(); this.drawn = any;
  }
  draw() { this.balls.forEach((b, i) => { b.live > 0 ? this.m.makeTranslation(b.p.x, b.p.y, b.p.z) : this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); }); this.mesh.instanceMatrix.needsUpdate = true; if (this.S) this.mesh.material.uniforms.uSnow.value = this.S.snow; }
  /** A snowman or a hay bale has come to grief */
  broke(i, mute) { const o = this.scenery.smash(i); if (!o) return null; this.spray.burst({ x: o.x, y: o.y + .5, z: o.z, vx: 0, vz: 0, snow: this.core.snow(o.x, o.z) }, .6, this.now); if (!mute && this.core.snow(o.x, o.z) > .5 && (this.close || this.quiet < HUSH[0] - NEWS)) { this.stir(o, GARY, 40); this.rest(); } return o; }
  rest() { this.quiet = HUSH[0] + HUSH[1] * Math.random(); }

  // ---- People and passers-by
  tick(dt, now, S, { live, over, mode, rivals = [], view, tilt, glance = {} }) {
    this.now = now; this.S = S; this.view = view; this.tilt = tilt; this.live = live && mode === 'free'; const foot = S.foot > .5, close = this.close = foot || S.parked > .5 || !!this.busy, sp = S.speed; if (!close && sp > 3) this.talk.hush(); this.scenery.mind(now, dt, S, close && !(this.busy?.kind === 'lift'));
    const due = this.queue.filter(q => q[0] <= now); this.queue = this.queue.filter(q => q[0] > now); due.forEach(q => q[1]()); if (live && !this.scene.on) this.call(S); this.ending.tick(live ? dt : 0); this.circle.tick(live ? dt : 0); if (this.scene.on) { this.target = null; this.flight(dt); return; } this.target = live && close && this.busy?.kind !== 'scope' ? this.find(S, over && !foot) : live && over && sp < 6 && !this.busy ? this.find(S, true) : null; this.flight(dt);
    if (this.busy?.kind === 'scope') { const b = this.busy; b.zoom += (1 - b.zoom) * (1 - Math.exp(-dt / .5)); this.sky.zoom = b.list[b.i].land ? 0 : clamp(b.zoom * 1.6 - .5); }
    if (!live) return; this.along(dt, S, glance, over); if (!this.busy && this.live) { if (this.group.with.length) this.group.now = this.about(); this.group.chatter(this.talk.now.length || this.owed || this.asked ? 0 : dt, S, { trick: this.trick?.[1], say: this.say }); } if (!this.company.on || this.company.pact.ended) this.goal = this.circle.aim(S, this.on.env().info, over); if (foot && sp > .4) { this.trod += sp * dt; const step = (.9 + .4 * Math.min(sp, 8)) / 2; if (this.trod > step) { this.trod -= step; this.sound.hit(16, clamp(sp / 7), S.snow); } }
    if (close) this.murmur(dt, S); else if (sp > 3 && !(S.down > 0)) this.shout(dt, S); if (mode === 'race' && !close && (this.jeer -= dt) < 0) {
      // Each of the others once at most
      const q = rivals.find(r => !this.jeered.has(r.id) && Math.hypot(r.x - S.x, r.z - S.z) < 10 && !(r.down > 0)); if (!q) { this.jeer = .6; return; } this.jeered.add(q.id); const words = this.talk.deck(RIVALS).draw(this.about()); this.talk.say(q.id, () => this.on.rival(q.id), words, { stay: 2.4, aside: true }); this.voice(q.id / 6, words, q.x, q.z); this.jeer = 32 + 20 * Math.random(); this.rest(); }
  }
  /** Someone asked along from the menu turns up as soon as nothing else is going on */
  call(S) { const c = this.company; if (this.live && c.wish && c.name !== c.wish && !c.next && !this.busy && !S.air && !(S.down > 0)) this.on.fade(() => { const m = this.group.list.find(m => m.p.name === c.wish); if (m) { this.group.drop(m); this.group.gone.delete(c.wish); } if (c.wish && c.name !== c.wish) c.summon(this.on.fresh(), S.foot > .5); }); }
  /** What there is to do with whoever has come along, what they say on the way, and the ending once you have both stopped */
  along(dt, S, g, over) {
    const c = this.company, p = c.pact, b = this.busy, was = this.before; this.before = { d: S.d, y: S.y, falls: S.falls }; if (!c.on || !was) return; const foot = S.foot > .5, off = S.speed < .4 && p.name === 'Carol' ? this.on.outside() : 0;
    const at = { near: c.far < 45, on: !foot && !b, foot: foot && !b, speed: b ? 0 : S.speed, gain: Math.max(0, Math.min(3, S.d - was.d)), up: S.y - was.y < 1 ? Math.max(0, S.y - was.y) : 0, left: this.on.env().info.len - S.d, over, brake: S.skid, down: S.down > 0 || S.falls > was.falls, still: b?.kind === 'still' && b.on, animal: g.animal, sun: g.sun, planet: b?.kind === 'scope' && b.zoom > .8 && b.list[b.i].k ? b.list[b.i].name : g.planet, off, x: S.x, z: S.z }, still = at.speed < .4 && !S.air && !(S.down > 0);
    if (p.step(dt, at)) { c.mark(); this.on.met(c.had, c.seen); if (!still || b) this.owed = { at: this.now + .5, words: p.words(p.of.stop) }; } if (p.says) { this.owed = { at: this.now + .4, words: p.says }; p.says = ''; }
    // At rest, with nothing going on that would be a pity to interrupt
    const done = p.done && !p.ended; this.stood = done && still && b?.kind !== 'still' && b?.kind !== 'lift' ? this.stood + dt : 0; if (this.stood > (b ? 2.8 : .5)) this.on.fade(() => this.ending.begin());
    if (p.ended) this.goal = null; else { if (p.name === 'Anselm') { const q = this.on.env().sky?.planets.filter(q => q.alt > 6).sort((a, b) => b.alt - a.alt)[0]; at.up = q ? `${q.name}, ${Math.round(q.alt)}° up, ${bearing(q.az)}` : ''; } const now = p.figure(at); if (now !== this.goal?.now) this.till = Math.max(this.till, this.now + 4); this.goal = { what: p.of.plain[0].toUpperCase() + p.of.plain.slice(1), now, on: !(b && b.kind !== 'sit') && !(done && still) && (p.done || over || still || this.close || this.now < this.till) }; }
    const o = this.owed; if (!o || this.now < o.at || S.air || S.down > 0 || b?.kind === 'lift') return; if (this.talk.now.length && !done) return; this.owed = null; const near = this.close && !b && c.far < 12; this.utter(c.f, o.words, { aside: !near, stay: 3 + o.words.length * .055 }); if (near) this.eyes = c.f;
  }
  /** Landed a flip */
  flip() { const c = this.company, words = c.on && c.pact.flip(); if (words) this.owed = { at: this.now + 1.2, words }; }
  /** Stopped among people: now and then someone says something unasked, once each */
  murmur(dt, S) {
    if (this.busy?.kind === 'lift') { const g = this.scenery.guest; if (g && this.busy.due && this.now > this.busy.due) this.line(g); return; }
    if (this.talk.now.length) { this.hum = Math.max(this.hum, 14); return; } if ((this.hum -= dt) > 0 || this.busy?.kind === 'scope' || this.busy?.kind === 'still') return; this.hum = STILL[0] + STILL[1] * Math.random();
    const near = (this.scenery.near ?? []).map(q => q[0]).filter(f => { const l = Math.hypot(f.x - S.x, f.z - S.z); return l > 1.5 && l < 11 && !f.told?.length; }); if (near.length) { const f = near[Math.random() * near.length | 0], eyes = this.eyes; this.chat(f); this.eyes = eyes; }
  }
  /** Going past: hands held out to be slapped, and once in a while a remark, sooner if there is something to remark on */
  shout(dt, S) {
    this.quiet -= dt; const down = -S.vz, sp = S.speed; if (down < 2) return; const news = this.trick && this.now - this.trick[1] < 1.6 || this.crash && this.now - this.crash < 2.5; let who = null;
    for (const [f] of this.scenery.near ?? []) {
      const a = S.z - f.z, off = Math.abs(f.x - S.x - S.vx * a / down); if (!f.sit && f.v * 13 % 1 > .52 && !f.fived) { if (a > 0 && a < sp * 1.6 + 6 && off < 3.6) { if (!f.act) { f.act = 2; f.till = this.now + 3; } } }
      if (a > 0 && a < 26 && off < 14) who ??= f; if (a < .9 && a > -1.6 && !f.passed) { const l = Math.hypot(f.x - S.x, f.z - S.z); if (f.act === 2 && l < 2.5 && !S.air) { f.fived = f.passed = true; this.sound.hit(11, this.side(f.x, f.z)); this.core.treat(.07); this.on.call('High five', '+7% boost', true); this.on.jolt(.15); f.act = 0; } else if (l < 2 && sp > 15) f.passed = true; }
    }
    if (!who || S.air || this.quiet > (news ? HUSH[0] - NEWS : 0)) return; this.speak(who, SHOUTS, { aside: true, stay: 2.4 }); this.rest();
  }
}
