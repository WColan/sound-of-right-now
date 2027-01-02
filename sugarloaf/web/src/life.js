// Everything there is to do on the mountain besides ride it: people to talk to, lifts to ride, fires to sit at, things to throw at and look through.
import { InstancedMesh, Matrix4, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { GLSL, U } from './light.js';
import { GARY, HIT, LOCAL, RIVALS, SHOUTS, context } from './talk.js';
import { COMMON, MOST, SAYS, person, stranger } from './people.js';
import { Group } from './group.js';
import { chat } from './chats.js';
import { TALES } from './tales.js';
import { WTOS, between } from './radio.js';
import { built, look } from './scope.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, WINDS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const bearing = az => WINDS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16], BALLS = 12;
// How long a question waits, and how much there is to say once a conversation is over, with one more for each minute up
const ASK = 13, MORE = 3;

// How much any one person, door or bell has to say, and how long the mountain keeps quiet between remarks to someone riding
const SITS = [3, 10, 20, 0], LINES = 2, /** What one person has to say before they come round to the last of it again, and how many people it is since you last sat by someone */ TOLD = 6, LATELY = 40, /** How much faster a lift goes while it is hurried */ HASTE = 6, HUSH = [45, 35], NEWS = 22, STILL = [28, 24];
/** Metres a second at which someone gliding past can still stop to talk */
const SLOW = 4;

export class Life {
  /** `on`: what the game does when asked to: env, call, top, fade, kit, jolt */
  constructor({ core, scenery, lifts, talk, sound, spray, me, sky, scene, animals, on }) {
    Object.assign(this, { core, scenery, lifts, talk, sound, spray, me, sky, animals, on }); this.hush = this.deep = 0; this.m = new Matrix4(); this.v = new Vector3();
    this.balls = Array.from({ length: BALLS }, () => ({ live: 0, p: new Vector3(), v: new Vector3(), from: null }));
    this.mesh = new InstancedMesh(new SphereGeometry(.085, 12, 9), new ShaderMaterial({ uniforms: { ...U, uSnow: { value: 1 } }, vertexShader: `varying vec3 vP,vN;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `precision highp float;varying vec3 vP,vN;uniform float uSnow;${GLSL}void main(){vec3 n=normalize(vN),a=mix(vec3(.16,.12,.06),vec3(.94,.96,.98),uSnow);gl_FragColor=vec4(show(a*(uKey*max(dot(n,uSun)*.8+.2,0.)+uAmb*(.7+.3*n.y)+lamp(vP,n)*.5)),1.);}` }), BALLS); this.mesh.frustumCulled = false; scene.add(this.mesh); this.group = new Group({ core, scenery, talk, scene, sees: on.sees }); this.reset(); this.draw();
  }
  reset() { this.put = null; this.leave(true); this.late = null; this.group.lifted = false; this.group.rest(); this.invited = null; this.hush = this.deep = 0; this.animals.gone(); this.queue = []; this.target = null; this.quiet = 18; this.hum = 9; this.jeer = 14; this.jeered = new Set(); this.balls.forEach(b => b.live = 0); this.trick = this.crash = null; this.trod = 0; this.now = 0; this.eyes = null; this.view = 0; if (this.scenery.folks) for (const f of this.scenery.folks) { f.act = f.till = 0; f.fived = f.passed = false; f.a = f.home; } this.asked = null; }
  later(secs, f) { this.queue.push([this.now + secs, f]); }
  about() { const o = this.on.env(); return context({ ...o, trick: this.trick && this.now - this.trick[1] < 4 ? this.trick[0] : '', crash: this.crash && this.now - this.crash < 5 }); }
  head(f) { return () => ({ x: f.x, y: f.y + (f.sit ? 1.52 : 2.06) * f.size, z: f.z }); }
  side(x, z) { return clamp(-wrap(Math.atan2(x - this.S.x, -(z - this.S.z)) - this.view), -1.4, 1.4); }
  voice(v, words, x, z) { this.sound.hit(18, v === 'amos' ? .04 : v * 13.7 % 1, words.split(' ').length, this.side(x, z)); }
  /** Says it, moves as if saying it, and is heard saying it */
  utter(f, words, o = {}) { this.talk.say(f, this.head(f), words, { name: this.talk.who(f.v).name, ...o }); f.act = f.act === 2 || f.act === 3 ? f.act : 1; f.till = this.now + .7 + words.length * .045; this.voice(f.v, words, f.x, f.z); }
  /** One more of a person's own lines, up to as many as anyone has, then the last again */
  remark(f) { const told = f.told ??= []; if (told.length < (f.most ?? TOLD)) { const words = this.thought(f, told); if (words) told.push(words); } return told[told.length - 1]; }
  /** Something this person hasn't said yet: what only they would say first, then what someone like them might, or anyone here. Nobody else says it until everything else has been said. */
  thought(f, told) {
    const p = this.talk.who(f.v), n = told.length, kind = SAYS[p.manner]?.says, rest = kind ? [[kind, LOCAL, COMMON], [LOCAL, COMMON, kind], [COMMON, kind, LOCAL]][(n + Math.floor(f.v * 97)) % 3] : [], c = this.about();
    for (const list of [...(p.lines && (n < 3 || !kind) ? [p.lines] : []), ...rest]) { const words = this.talk.deck(list).draw(c); if (words && !told.includes(words)) return words; } return '';
  }
  /** One person says one thing */
  speak(f, list, o = {}) { if (this.put) return; const words = this.talk.deck(list).draw(this.about()); if (!words) return; this.talk.say(f, this.head(f), words, o); f.act = f.act === 2 || f.act === 3 ? f.act : 1; f.till = this.now + .7 + words.length * .045; this.voice(f.v, words, f.x, f.z); }
  /** A person has a couple of things to say, then says the last one again */
  chat(f) { this.eyes = f; if (f.v !== 'amos' && !f.told?.length && !f.met) { f.met = true; this.on.did('talk'); } if (f.v !== 'amos' && this.on.offer(f)) return; const words = f.v === 'amos' && this.on.amos() || this.remark(f); if (words) this.utter(f, words); }
  // ---- Asking someone along
  /** Whoever could be asked right now: the person in reach, or beside you on the lift */
  get guest() { const b = this.busy, f = b?.kind === 'lift' ? this.scenery.guest : b && b.kind !== 'sit' ? null : this.target?.find(t => t.kind === 'talk')?.o; return f && f.v !== 'amos' && !f.own && f !== this.invited && !b?.joins ? f : null; }
  invite() {
    const f = this.guest, g = this.group; if (!f || !this.live) return false; if (g.full) { this.on.call('Group', `${g.with.length} of ${MOST}`, true); return true; } const p = person(f.v), yes = g.asked.ask(p.name, performance.now() / 1000), words = this.talk.deck(SAYS[p.manner][yes ? 'yes' : 'no']).draw(this.about()), b = this.busy, lift = b?.kind === 'lift'; this.eyes = lift ? null : f; this.utter(f, words, { aside: lift }); if (lift) { b.asks = null; b.at = ''; b.due = 0; } if (!yes) return true;
    if (lift) { b.joins = p; this.on.call(p.name, 'Joins at the top', true); return true; } this.along(f, p, 1 + words.length * .035); return true;
  }
  /** Someone standing about comes too, once they have said so */
  along(f, p, secs, then) {
    const g = this.group; this.invited = f; this.later(secs, () => { if (this.invited !== f) return; this.invited = null; const S = this.S; if (!g.add(p, { x: f.x, z: f.z, yaw: Math.atan2(S.x - f.x, -(S.z - f.z)), foot: S.foot > .5 || !!this.busy })) return; this.eyes = null; this.on.call(p.name, `Group, ${g.with.length} of ${MOST}`, true); if (g.with.length > 1) this.later(2.4, () => g.word('meet', this.say, g.with[Math.floor(Math.random() * (g.with.length - 1))])); then?.(); });
  }
  /** A question to someone who has stopped, with two things to say back. `then` gets which, and `lost` hears if it goes unanswered. */
  ask(f, words, replies, then, lost) { this.utter(f, words, { stay: ASK + 5 }); this.put = { f, replies, then, lost, from: this.now + Math.min(1.6, .4 + words.length * .012) }; }
  /** Going separate ways, from beside them or from the menu */
  part(m) { if (!m || m.away || this.busy?.kind === 'lift' || this.late?.all.some(A => A.m === m)) return; const bye = this.on.bye(m); if (m.here && m.far < 20) bye ? this.say(m.f, bye) : this.group.word('bye', this.say, m); if (this.eyes === m.f) this.eyes = null; this.group.leave(m); }
  /** Said by someone who is along: over their head when you have stopped, small at the edge when you haven't */
  say = (f, words) => !this.put && this.utter(f, words, { aside: !this.close || this.busy?.kind === 'lift' });
  /** On the lift you can answer. Two replies follow what the person beside you says, and what they say next depends on which. Saying nothing is fine too: it fades, and Talk brings it back. Small text, so the view stays. */
  line(f) {
    const b = this.busy, who = this.talk.who(f.v); if (!b.at && b.left > 26 && (b.turn = !b.turn)) { b.tale = b.next(); b.at = 'a'; this.on.heard(this.heard); } const at = b.at && b.tale[b.at], words = at ? typeof at === 'string' ? at : at[0] : b.more-- > 0 ? this.thought(f, f.told ??= []) : ''; if (!words) return; if (!at) f.told.push(words);
    const asks = Array.isArray(at); this.talk.say(f, this.head(f), words, { name: who.name, aside: true, stay: asks ? ASK : 2.4 + words.length * .055 }); f.act = 1; f.till = this.now + .7 + words.length * .045; this.voice(f.v, words, f.x, f.z);
    b.due = 0; b.asks = asks ? at : null; b.from = this.now + Math.min(2, .5 + words.length * .016); if (asks) return; b.at = '';
  }
  get replies() { if (this.put) return this.now > this.put.from && this.talk.speaking(this.put.f) ? this.put.replies : null; const b = this.busy, g = this.scenery.guest; return b?.kind === 'lift' && b.asks && !b.due && g && this.now > b.from && this.talk.speaking(g) ? [b.asks[1], b.asks[3]] : null; }
  answer(i) { const b = this.busy, r = this.replies?.[i]; if (!r) return false; const S = this.S, p = this.put; if (p) { this.put = null; this.talk.say('you', () => S, r, { name: 'You', aside: true, stay: 2 }); this.voice(.31, r, S.x, S.z); this.later(.7 + r.length * .02, () => p.then(i)); return true; } this.talk.say('you', () => S, r, { name: 'You', aside: true, stay: 3 }); this.voice(.31, r, S.x, S.z); b.at = b.asks[i ? 4 : 2]; b.asks = null; b.due = this.now + .9 + r.length * .022; return true; }
  /** Whether `o` still has a word for this. Counts it. */
  spare(o, what = 'words') { const n = o[what] || 0; o[what] = n + 1; return n < LINES; }

  // ---- What is within reach
  find(S, over) {
    let best = null, least = 1e9, chat = null, close = 1e9; const foot = S.foot > .5, seat = this.busy?.kind === 'sit', try_ = (kind, label, x, z, reach, o, less = 0) => { const dx = x - S.x, dz = z - S.z, l = Math.hypot(dx, dz); if (l > reach) return; const score = l - (foot && l > .1 ? (dx * S.fx + dz * S.fz) / l * .9 : 0) + less; if (kind === 'talk') { if (score < close) { close = score; chat = { kind, label, x, z, o }; } } else if (score < least) { least = score; best = { kind, label, x, z, o }; } };
    if (this.put) return (this.replies ?? []).map((label, i) => ({ kind: 'reply', label, i })); if (this.busy?.kind === 'still' || this.busy?.kind === 'hall') return [];
    if (this.busy?.kind === 'lift') { const g = this.scenery.guest, b = this.busy, r = this.replies; if (r) return r.map((label, i) => ({ kind: 'reply', label, i })); return g && !b.due && !this.talk.now.length && (b.at || b.more > 0 || b.left > 26) ? [{ kind: 'talk', label: 'Talk', o: g }] : []; }
    for (const [f] of this.scenery.near ?? []) try_('talk', 'Talk', f.x, f.z, foot ? 3.2 : 4.4, f); if (this.amos?.visible) try_('talk', 'Talk to Amos', this.amos.x, this.amos.z, 5, this.amos, -1); for (const m of this.group.with) if (m.here && !(m.f.down > 0)) try_('talk', 'Talk', m.f.x, m.f.z, foot ? 3 : 4.4, m.f, 1.2); if (seat) return chat ? [chat] : [];
    if (foot) for (const t of this.scenery.all ?? []) {
      if (Math.abs(t.z - S.z) > 16 || Math.abs(t.x - S.x) > 16) continue; const k = t.kind;
      if (k === 'fire' || k === 'table') try_('sit', 'Sit', t.x, t.z, k === 'fire' ? 4 : 2.6, t); else if (k === 'rack') try_('swap', S.kit > .5 ? 'Swap to snowboard' : 'Swap to skis', t.x, t.z, 2.6, t); else if (k === 'scope') try_('look', 'Look', t.x, t.z, 2.2, t); else if (k === 'seat') try_('still', 'Meditate', t.x, t.z, 2.6, t);
    }
    // The ground next to a building is kept clear a few metres out, so the door is in reach from there
    if (foot && this.hall?.door) { const d = this.hall.step; try_('hall', 'Door', d.x, d.z, 4.6, this.hall); }
    if (foot && !this.on.radio.on && between(S.x, S.z)) try_('radio', `Listen to ${WTOS.name}`, S.x, S.z, 1, this.on.radio, 3);
    // Any lift can be boarded from its foot, and once a run is over the nearest one can be from anywhere
    const [L, far] = this.lifts.nearest(S.x, S.z); if (far < 24) try_('lift', L.name, L.ax - L.fz * L.W, L.az + L.fx * L.W, 30, L); if (!best && chat && this.group.has(chat.o)) best = { kind: 'part', label: 'Say goodbye', o: chat.o }; if (!best && over) best = { kind: 'lift', label: L.name, o: L }; return [chat, best].filter(Boolean);
  }
  /** Buttons for right now: key, controller button, words, what it does */
  chips(S, over) {
    const b = this.busy, c = [], add = (key, pad, label, act, reply) => c.push({ key, pad, label, act, reply }), t = this.target; (t || []).forEach((q, i) => add(i ? 'F' : 'E', i ? 'B' : 'A', q.label, () => this.act(i), q.kind === 'reply')); if (this.guest && !this.replies && (!b || b.kind !== 'lift' || !b.done)) add('G', 'RB', 'Invite', () => this.invite());
    if (b?.kind === 'still' && !b.on) SITS.forEach((m, i) => add(String(i + 1), ['A', 'X', 'B', 'RB'][i], m ? `${m} min` : 'Open', () => this.pick(i)));
    if (b?.kind === 'scope') { if (b.list.length > 1) add('E', 'A', 'Next', () => this.act()); add('Space', 'Y', 'Close', () => this.leave()); } else if (b) { if (b.kind === 'lift' && !b.done && b.s > 18 && b.left > 9) c.push({ key: 'Shift', pad: 'LT', label: 'Hold for speed', hold: on => { this.held = on; } }); if (b.kind !== 'lift' || !b.done && b.left > 9) add('Space', 'Y', b.kind === 'lift' ? 'Skip' : b.kind === 'hall' ? 'Leave' : 'Stand', () => this.leave()); }
    else if (S.foot > .5) { add('Space', 'Y', 'Ride', () => this.on.ride()); if (S.skins < .5) add('J', 'X', 'Throw', () => this.toss()); if (this.climbs(S) && !(t?.length > 1)) add('T', 'B', S.skins > .5 ? 'Take off skins' : 'Put on skins', () => this.on.skins()); } else if (S.parked > .5) { add('S', '↓', 'Get off', () => this.on.off()); if (this.climbs(S)) add('T', 'X', 'Put on skins', () => this.on.skins()); } return c;
  }
  /** Whether skins are any use here: on snow, with nothing else going on */
  climbs(S) { return !this.busy && S.snow > .3 && !S.air && !(S.down > 0) && (S.foot > .5 || S.parked > .5); }
  act(i = 0) {
    const b = this.busy; if (b?.kind === 'scope') { b.i = (b.i + 1) % b.list.length; this.aim(); return true; } if (b?.kind === 'still') return !b.on && this.pick(i ? 2 : 0); const t = this.target?.[i]; if (!t) { if (i !== 1 || b || !(this.S?.foot > .5) || !this.climbs(this.S)) return false; this.on.skins(); return true; } const o = t.o, S = this.S;
    if (t.kind === 'talk') { if (b?.kind === 'lift') this.line(o); else this.chat(o); }
    if (t.kind === 'part') this.part(this.group.of(o));
    if (t.kind === 'reply') return this.answer(t.i);
    if (t.kind === 'sit') this.sit(o); if (t.kind === 'radio') o.start();
    if (t.kind === 'swap') { this.on.kit(S.kit > .5 ? 0 : 1); this.sound.hit(14, this.side(o.x, o.z)); }
    if (t.kind === 'hall') this.in(o); if (t.kind === 'look') this.scope(o); if (t.kind === 'still') this.settle(o); if (t.kind === 'lift') this.board(o); return true;
  }
  /** Whoever is nearest has something to say about it */
  stir(o, list, reach = 34) { if (!this.spare(o, 'stirred')) return; let f = null, least = reach; for (const [q] of this.scenery.near ?? []) { const l = Math.hypot(q.x - o.x, q.z - o.z); if (l < least) { least = l; f = q; } } if (f) this.later(.8 + Math.random() * .5, () => this.speak(f, list, { aside: !this.close })); }

  // ---- Sitting, the lift, the telescope
  sit(t) {
    const at = this.place(t, this.S); if (!at) return; const [x, z] = at, { core, scenery } = this, yaw = Math.atan2(t.x - x, -(t.z - z)), y = core.height(x, z) - (t.kind === 'fire' ? .10 : .02); core.sit(x, y, z, yaw); this.me.seat = 'ground'; this.busy = { kind: 'sit', x, y, z, yaw }; this.log(scenery.stool, t, x, y, z, yaw); this.hum = 2.5; if (t.kind === 'fire') this.on.did('fire'); this.later(.8, () => { const b = this.busy; if (b?.kind !== 'sit' || b.x !== x) return; const had = [b]; this.group.gather(t, f => { const at = this.place(t, f, had); if (at) had.push({ x: at[0], z: at[1] }); return at; }); });
  }
  log(o, t, x, y, z, yaw) { o.visible = t.kind === 'fire'; o.position.set(x, y + .10, z); o.rotation.y = -yaw; }
  /** The nearest free place at a fire or a table */
  place(t, S, had = []) {
    const { scenery } = this, free = (x, z, r) => scenery.folks.every(f => f.left || Math.hypot(f.x - x, f.z - z) > r) && had.every(f => Math.hypot(f.x - x, f.z - z) > r); let at = null, least = 1e9;
    if (t.kind === 'fire') for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, x = t.x + Math.sin(a) * 2.5, z = t.z + Math.cos(a) * 2.5, l = Math.hypot(x - S.x, z - S.z); if (l < least && free(x, z, 1.05)) { least = l; at = [x, z]; } } else for (const e of [-.45, .45]) for (const s of [-1, 1]) { const x = t.x - t.dz * e + t.dx * s * .72, z = t.z + t.dx * e + t.dz * s * .72, l = Math.hypot(x - S.x, z - S.z); if (l < least && free(x, z, .8)) { least = l; at = [x, z]; } } return at;
  }
  // ---- Meditation: a flat stone, a length of time or none, and a bell at each end. Getting up early is only getting up.
  settle(t) { const { core } = this, yaw = Math.atan2(t.dx, -t.dz), y = core.height(t.x, t.z) + (t.h > .5 ? .235 : .16); core.sit(t.x, y, t.z, yaw); const e = t.h > .5 ? 1.02 : -1.02; this.me.lay = this.lay(t.x, y, t.z, yaw, e); // beside the seat, on the side with no cairn
    this.me.seat = 'floor'; this.busy = { kind: 'still', x: t.x, y, z: t.z, yaw, v: t.v, on: false, over: false, ran: 0, mark: performance.now(), moved: 0 }; this.target = null; this.talk.clear(); this.on.settled(); this.later(.8, () => { if (this.busy?.x === t.x) this.group.settle(t.x, y, t.z, yaw, (x, z) => this.scenery.folks.every(f => f.left || Math.hypot(f.x - x, f.z - z) > 1.1)); }); }
  /** How a board lies on the ground beside someone: how far off, how high and which way it tips */
  lay(x, y, z, yaw, e, k = 1) { const c = Math.cos(yaw), s = Math.sin(yaw), h = (a, b) => this.core.height(x + (c * a - s * b) * k, z + (s * a + c * b) * k); return { x: e, y: (h(e, .05) - y) / k, n: new Vector3((h(e - .42, .05) - h(e + .42, .05)) / .84 / k, 1, (h(e, -.8) - h(e, .9)) / 1.7 / k).normalize() }; }
  pick(i) { const b = this.busy; if (b?.kind === 'lift' || this.put) return this.answer(i); if (b?.kind !== 'still' || b.on || !(i in SITS)) return false; Object.assign(b, { on: true, long: SITS[i] * 60, ran: 0, mark: performance.now() }); this.sound.hit(19, 1); this.animals.begin(b, this.on.around()); return true; }
  /** Time by the clock, not by frames. It stops while the game is paused. */
  breathe(dt, i) {
    const b = this.busy, sat = b?.kind === 'still' && b.on, at = performance.now(), to = (k, x, s) => { this[k] += (x - this[k]) * (1 - Math.exp(-dt / s)); if (Math.abs(this[k] - x) < .001) this[k] = x; };
    if (b?.kind === 'still') { if (b.on) b.ran += Math.min(2000, at - b.mark) / 1000; b.mark = at; if (b.on && b.long && b.ran >= b.long && !b.over) { b.over = true; this.sound.hit(19, 3); } b.moved = Math.hypot(i.steer, i.pitch) > .6 ? b.moved + dt : 0; if (b.moved > .7) this.leave(); }
    to('hush', sat && !b.over ? Math.min(1, .35 + b.ran / 30) : 0, sat && b.over ? 9 : sat ? 4 : 1.8); to('deep', sat ? clamp((b.ran - 20) / 220) : 0, sat ? 6 : 3); this.sky.still = .45 * this.hush + .55 * this.deep; this.animals.tick(dt, this.now);
  }
  get timer() { const b = this.busy; if (b?.kind !== 'still' || !b.on) return ''; const s = b.long ? Math.max(0, Math.ceil(b.long - b.ran)) : Math.floor(b.ran), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; }
  /** Up to the line and onto a chair, beside someone going the same way. It takes as long as it really does. From close by you slide there. From further off, or round the back, you are put behind the line first. */
  board(L) {
    if (!L || this.busy) return; if (L.hold) { this.on.call(L.name, 'Wind hold', true); return; } this.target = null; const { lifts, core } = this, { S } = this.on.env(), p = L.plan, [x, z] = lifts.spot(L, L.R ? L.W + 1.75 : 0, -p.line), dx = S.x - x, dz = S.z - z, l = Math.hypot(dx, dz);
    let near = l < 17 && (S.x - L.ax) * L.fx + (S.z - L.az) * L.fz < -1 && !this.late; for (let k = 1; near && k < l; k++) near = Math.min(core.room(x + dx * k / l, z + dz * k / l), lifts.room(x + dx * k / l, z + dz * k / l) + .5) > .45; if (near) this.mount(L, true); else this.on.fade(() => this.mount(L, false));
  }
  mount(L, near) {
    if (this.busy) return; this.settled(); const { lifts, core, group } = this, { S } = this.on.env(), p = L.plan, SIDE = L.kind === 'tbar' ? .34 : .42, pair = L.kind === 'chair', belt = !L.R; /* Whoever has come along sits with you */ const mine = !belt && group.with[0], met = this.met ??= [], q = mine ? mine.p : stranger(new Set([...met, ...(this.scenery.near ?? []).map(q => this.talk.who(q[0].v).name)])), { v, name } = q, heard = this.heard ??= {}; if (!mine) met.push(name); if (met.length > LATELY) met.shift();
    // The first ten have two of their own to tell. Anyone may tell the rest.
    let own = TALES[name] ? 2 : 0; const next = () => { if (!own--) { own = 0; return chat(heard, q.few); } const n = heard[name] = (heard[name] ?? Math.floor(Math.random() * 2)) + 1; return TALES[name][n % 2]; }, tale = next(); this.on.heard(heard);
    // Where each of them waits: you on the left, the other to your right, and the rest two by two behind
    const back = (A, far, right = 0) => { const [X, Z] = lifts.spot(L, A.lane, -p.line - 1.9 * A.row), [x, z] = belt ? lifts.spot(L, 0, -p.line - 1.9 * A.row - far) : lifts.stand(L, A.lane + right, -p.line - 1.9 * A.row - far, .5); A.r = { x: x - X, z: z - Z }; }, at = (A, x, z, yaw) => { const [X, Z] = lifts.spot(L, A.lane, -p.line - 1.9 * A.row); A.r = { x: x - X, z: z - Z }; A.yaw = yaw; }, place = (right, row) => belt ? { e: 0, lane: 0, row } : { e: right ? SIDE : -SIDE, lane: L.W + (right ? 2.65 : 1.75), row };
    const me = place(false, 0), all = [me]; near ? at(me, S.x, S.z, Math.atan2(S.fx, -S.fz)) : back(me, 4); let guest = null; if (!belt && !mine) { guest = place(true, 0); let far = 6; while (far < 14) { const [x, z] = lifts.spot(L, guest.lane, -p.line - far); if (!near || !this.on.sees({ x, y: core.height(x, z), z })) break; far += 2; } back(guest, near ? far : 5, near ? 2.2 : 0); /* wide of the view */ all.push(guest); }
    group.with.forEach((m, i) => { const j = i + 1, A = belt ? place(false, j) : place(j % 2 === 1, Math.floor(j / 2)); A.m = m; const f = m.f; near && m.here && Math.hypot(f.x - S.x, f.z - S.z) < 16 ? at(A, f.x, f.z, m.s ? Math.atan2(m.s.fx, -m.s.fz) : undefined) : back(A, near ? 9 + i : 5 + i % 2); all.push(A); });
    const secs = Math.max(...all.map(A => Math.hypot(A.r.x, A.r.z) / 2 + 1.4 + (A.row ? -A.row * (L.gap ?? 0) / L.speed : 0))) - p.start, k = belt ? 0 : lifts.next(L, secs); for (const A of all) { A.k = belt ? 0 : (k - A.row + L.n) % L.n; A.rate = L.speed; }
    group.lifted = true; this.scenery.guest = belt ? null : mine ? mine.f : { x: S.x, y: -99, z: S.z, a: 0, home: 0, v, kit: q.kit, sit: 0, act: 0, till: 0, size: q.size };
    this.busy = { kind: 'lift', L, k, me, guest, all, line: Math.atan2(L.fx, -L.fz), set: 0, haste: 1, left: 999, f: 0, began: performance.now(), tale, next, turn: true, at: 'a', due: 1e9, more: MORE + Math.round(L.minutes) }; this.core.wear(); this.talk.clear(); this.carry(0); this.scenery.gather(this.busy); this.on.aloft(near);
  }
  /** Held down, the lift hurries, and everything on it. Let go, it eases back. Near either end, where people are getting on and off, it goes as it always does. */
  hurry(on, dt) { const b = this.busy; if (b?.kind !== 'lift' || b.done) return; const k = clamp((Math.min(b.s ?? 0, b.L.len - (b.s ?? 0)) - 18) / 70), most = 1 + (HASTE - 1) * k * k * (3 - 2 * k); b.haste = Math.min(most, b.haste + ((on || this.held ? HASTE : 1) - b.haste) * (1 - Math.exp(-dt / .7))); b.L.rate = b.L.speed * b.haste; }
  /** Everyone on their way up, wherever they have got to */
  carry(dt) {
    const late = this.late; if (late) { this.bring(late.L, late.all, dt); late.all = late.all.filter(A => !this.arrive(late.L, A)); if (!late.all.length) this.settled(); }
    const b = this.busy; if (b?.kind !== 'lift') return; const { L, me } = b, g = this.scenery.guest, chair = L.kind === 'chair'; for (const A of b.all) { A.rate = L.speed * b.haste; if (!A.off && A.to === undefined && b.s > L.len - 12) A.to = this.out(L, b); }
    const q = this.lifts.carry(L, me, dt); b.s = q.s ?? L.len; b.f = clamp(b.s / L.len); b.left = (L.R ? (L.up - L.met) / L.speed - this.lifts.due(L, me.k).t : (L.len - b.s) / L.speed) / b.haste; if (me.off) { b.done = true; b.left = 0; } Object.assign(b, { x: q.x, z: q.z, y: q.ground + (q.hang - 3.02 - q.ground) * q.sit, yaw: q.yaw }); this.me.seat = q.sit > .5 ? 'lift' : ''; this.stance(L, me, this.me, q);
    { const on = (me.up || !L.R) && !me.off ? 1 : 0; b.set = clamp(b.set + clamp(on - b.set, -dt / .9, dt / 1.6)); if (on && b.due === 1e9) b.due = this.now + 3.5; }
    if (b.guest) { const q = this.lifts.carry(L, b.guest, dt); Object.assign(g, { x: q.x, z: q.z, y: q.ground + (q.hang - 2.5 - .42 * g.size - q.ground) * q.sit, sit: q.sit, home: -q.yaw, tow: L.kind === 'tbar' }); if (!b.was || !b.guest.up) { g.a = b.was ? g.a + wrap(-q.yaw - g.a) * (1 - Math.exp(-dt / .12)) : -q.yaw; b.was = true; } }
    this.bring(L, b.all.filter(A => A.m), dt); this.core.sit(b.x, b.y, b.z, b.yaw); if (me.done) this.top();
  }
  /** Whoever isn't sitting has the snow under them, and tips as it does. On a T-bar they lean back, with the hand on that side round the stick. */
  stance(L, A, body, q) { body.even = 1 - q.sit; body.tow = L.kind === 'tbar' && !A.off && this.lifts.due(L, A.k).t > -.25 ? -Math.sign(A.e) : 0; }
  /** Pushing along on the flat, up to the line */
  slide(S, dt) { const b = this.busy; if (b?.kind !== 'lift' || b.me.off || b.me.up) return; const { go = 0 } = b.me; b.steps = (b.steps ?? 0) + go * dt / 3.2; if (go > .5 && !(this.me.seat)) { S.skate = .5; S.stride = b.steps; } }
  /** Which way someone goes from the top: you where there is most room, and those with you beside you */
  out(L, b) { return b.to ??= this.lifts.leave(L, L.W, this.scenery.folks.filter(f => !f.left && Math.hypot(f.x - L.bx, f.z - L.bz) < 30)).to; }
  /** Those who have come along. What they are doing is the group's to draw. */
  bring(L, all, dt) { this.group.carry((i, m) => { const A = all.find(A => A.m === m); if (!A) return null; const q = A.q = this.lifts.carry(L, A, dt), { size } = m.p; this.stance(L, A, m.body, q); return { x: q.x, z: q.z, y: q.ground + (q.hang - 2.57 - .45 * size - q.ground) * q.sit, yaw: q.yaw, sits: q.sit > .5 }; }); }
  /** Off and clear: riding for themself again */
  arrive(L, A) { if (A.m.away || !A.m.here) return true; if (!A.done) return false; this.group.join(A.m, A.q.x, A.q.z, A.q.yaw, false); return true; }
  /** Nobody is left on the lift. Anyone still on it is put down at the top. */
  settled() { const l = this.late; if (l) for (const A of l.all) if (A.m.here && !A.m.away && !A.done) { const [x, z] = this.lifts.spot(l.L, l.L.W + A.e, l.L.plan.clear + 2, true); this.group.join(A.m, x, z, Math.atan2(l.L.fx, -l.L.fz), false); } this.late = null; this.group.lifted = false; }
  /** Clear of the chairs, and the ride goes on from there at the same speed */
  top() {
    const b = this.busy, { L } = b, g = this.scenery.guest; this.free(b); const at = { x: b.x, z: b.z, yaw: b.yaw }, rest = b.all.filter(A => A.m && !this.arrive(L, A)); if (rest.length) this.late = { L, all: rest }; else this.group.lifted = false;
    this.on.top(L, at); if (b.guest) b.joins ? this.group.add(b.joins, { x: g.x, z: g.z, yaw: -g.home, foot: false }) : this.on.alight(L, g.v, { x: g.x, z: g.z, yaw: -g.home }); this.mute = true; if (this.group.with.length) this.later(3, () => this.group.word('top', this.say));
  }
  free(b) { b.L.rate = b.L.hold ? 0 : b.L.speed; this.held = false; this.busy = null; this.me.seat = ''; this.scenery.guest = null; this.scenery.seen = 1e9; }
  /** Nearly there: everyone on the chair that gets off in a few seconds */
  skip() {
    const b = this.busy, { L } = b; if (b.done || b.left < 9) return; this.on.fade(() => { if (this.busy !== b || b.done) return; b.haste = 1; L.rate = L.speed; if (L.R) { const k = Math.floor((L.up - 4.5 * L.speed - L.run) / L.gap) % L.n; b.k = (k + L.n) % L.n; } for (const A of b.all) { A.r = null; A.up = true; A.yaw = undefined; if (L.R) A.k = (b.k - A.row + L.n) % L.n; else A.s = L.len - 3 - 1.9 * A.row; } b.set = 1; b.due = 1e9 + 1; this.carry(0); this.on.aloft(false); });
  }
  /** Only what can be seen from here, as scope.js works it out */
  scope(t) {
    const env = this.on.env(), { core } = this, { map } = core, e = { x: t.x, y: t.y + 1.55, z: t.z }, up = b => ({ 'Above horizon': `${Math.round(b.alt)}°`, Direction: bearing(b.az) }); this.blocks ??= new Map(); if (this.blocks.of !== this.scenery.all) { this.blocks.of = this.scenery.all; this.blocks.list = built(core.height, map.buildings, this.scenery.all, this.lifts.all); }
    const list = look({ world: { height: core.height, blocks: this.blocks.list, trees: core.trees(t.x, t.z, 620).slice(), grove: core.trees }, e, s: env.s, bodies: env.sky, peaks: map.peaks, air: U.uAir.value.x }); for (const o of list) o.rows = o.body ? { ...(o.k ? {} : { Lit: `${Math.round(o.body.lit * 100)}%` }), ...up(o.body) } : { Elevation: `${Math.round(o.high).toLocaleString()} m`, Distance: `${(o.dist / 1000).toFixed(1)} km`, Direction: bearing(o.az * 180 / Math.PI) };
    if (!list.length) { const a = Math.atan2(t.dx, -t.dz); list.push({ name: 'Nothing in view', rows: {}, fov: 24, none: true, dist: 1e4, land: { x: e.x + Math.sin(a) * 1e4, y: e.y + 900, z: e.z - Math.cos(a) * 1e4 } }); }
    this.busy = { kind: 'scope', list, i: 0, at: e, zoom: 0 }; this.on.did('sky'); this.aim();
  }
  aim() { const b = this.busy, o = b.list[b.i], v = this.v; if (o.land) v.set(o.land.x - b.at.x, o.land.y - b.at.y, o.land.z - b.at.z).normalize(); else this.sky.toward(o.body.az, o.body.alt, v); b.dir = v.clone(); b.zoom = Math.min(b.zoom, .35); this.sky.focus(v, o.land ? 0 : o.k); this.on.shown(o); }
  /** Up again, on foot. On the lift, on to just before the top. */
  leave(quiet) {
    const b = this.busy; if (!b) return; if (b.kind === 'lift') { if (!quiet) return this.skip(); this.late = null; this.group.lifted = false; return this.free(b); }
    if (b.kind === 'hall') { const out = () => { this.busy = null; this.me.seat = ''; const d = b.L.step; this.core.stand(d.x, d.z); this.mute = true; }; if (quiet) return out(); return this.on.fade(out); }
    if (!quiet) this.group.rise();
    this.busy = null; this.me.seat = ''; if (b.kind === 'still') { this.animals.end(this.S); if (!quiet) this.core.stand(b.x + Math.sin(b.yaw) * .85, b.z - Math.cos(b.yaw) * .85); } if (b.kind === 'sit') { this.scenery.stool.visible = false; if (!quiet) this.core.stand(b.x - Math.sin(b.yaw) * .9, b.z + Math.cos(b.yaw) * .9); } if (b.kind === 'scope') { this.sky.zoom = 0; this.on.shown(null); } if (!quiet) this.mute = true;
  }

  /** Through the door, and the rider waits on the step */
  in(L) { if (this.busy) return; this.on.fade(() => { const d = L.step; this.core.sit(d.x, this.core.height(d.x, d.z), d.z, d.yaw); this.me.seat = ''; this.busy = { ...L.enter(), L }; this.target = null; this.talk.clear(); this.on.inside?.(this.busy); }); }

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
        if (!done) for (const [i, h] of scenery.hits ?? []) { const q = h[3]; if (h.gone || Math.hypot(p.x - q.x, p.z - q.z) > .55 || p.y > q.y + 1.45) continue; puff(.3); if (this.broke(i) && core.snow(q.x, q.z) > .5) this.on.did('snowman'); done = true; break; }
        if (done) continue; }
      if (p.y < core.height(p.x, p.z) + .04) puff(.12);
    }
    if (any || this.drawn) this.draw(); this.drawn = any;
  }
  draw() { this.balls.forEach((b, i) => { b.live > 0 ? this.m.makeTranslation(b.p.x, b.p.y, b.p.z) : this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); }); this.mesh.instanceMatrix.needsUpdate = true; if (this.S) this.mesh.material.uniforms.uSnow.value = this.S.snow; }
  /** A snowman or a hay bale has come to grief */
  broke(i, mute) { const o = this.scenery.smash(i); if (!o) return null; this.spray.burst({ x: o.x, y: o.y + .5, z: o.z, vx: 0, vz: 0, snow: this.core.snow(o.x, o.z) }, .6, this.now); if (!mute && this.core.snow(o.x, o.z) > .5 && (this.close || this.quiet < HUSH[0] - NEWS)) { this.stir(o, GARY, 40); this.rest(); } return o; }
  rest() { this.quiet = HUSH[0] + HUSH[1] * Math.random(); }

  // ---- People and passers-by
  tick(dt, now, S, { live, over, mode, rivals = [], view, tilt }) {
    this.live = live && mode === 'free';
    this.now = now; this.S = S; this.view = view; this.tilt = tilt; const foot = S.foot > .5, sp = S.speed, slow = !(S.air > .5) && !(S.down > 0) && sp < SLOW, close = this.close = foot || S.parked > .5 || !!this.busy || this.live && slow; if (!close && sp > 3) this.talk.hush(); this.scenery.mind(now, dt, S, close && !(this.busy?.kind === 'lift'));
    { const p = this.put; if (p && now > p.from && !this.talk.speaking(p.f)) { this.put = null; p.lost?.(); } }
    const due = this.queue.filter(q => q[0] <= now); this.queue = this.queue.filter(q => q[0] > now); due.forEach(q => q[1]()); this.target = live && close && this.busy?.kind !== 'scope' ? this.find(S, over && !foot) : live && mode === 'free' && sp < 6 && !S.air && !(S.down > 0) && !this.busy ? this.find(S, over) : null; this.flight(dt);
    if (this.busy?.kind === 'scope') { const b = this.busy; b.zoom += (1 - b.zoom) * (1 - Math.exp(-dt / .5)); this.sky.zoom = b.list[b.i].land ? 0 : clamp(b.zoom * 1.6 - .5); }
    if (!live) return; if (!this.busy) { if (this.group.with.length) this.group.now = this.about(); this.group.chatter(this.talk.now.length ? 0 : dt, S, { trick: this.trick?.[1], say: this.say }); } if (foot && sp > .4) { this.trod += sp * dt; const skins = S.skins > .5, step = skins ? (.62 + .42 * Math.min(sp, 3.2)) / 2 : (.9 + .4 * Math.min(sp, 8)) / 2; if (this.trod > step) { this.trod -= step; this.sound.hit(16, skins ? .05 : clamp(sp / 7), S.snow); } }
    if (S.skate > .5) { const k = Math.floor(S.stride * 2 + .25); if (k !== this.strode) { this.strode = k; this.sound.hit(16, .12, S.snow); } }
    if (this.busy?.kind === 'hall') {} else if (close) this.murmur(dt, S); else if (sp > 3 && !(S.down > 0)) this.shout(dt, S); if (mode === 'race' && !close && (this.jeer -= dt) < 0) {
      // Each of the others once at most
      const q = rivals.find(r => !this.jeered.has(r.id) && Math.hypot(r.x - S.x, r.z - S.z) < 10 && !(r.down > 0)); if (!q) { this.jeer = .6; return; } this.jeered.add(q.id); const words = this.talk.deck(RIVALS).draw(this.about()); this.talk.say(q.id, () => this.on.rival(q.id), words, { stay: 2.4, aside: true }); this.voice(q.id / 6, words, q.x, q.z); this.jeer = 32 + 20 * Math.random(); this.rest(); }
  }
  /** Stopped among people: now and then someone says something unasked, once each */
  murmur(dt, S) {
    if (this.busy?.kind === 'lift') { const g = this.scenery.guest; if (g && this.busy.due && this.now > this.busy.due) this.line(g); return; }
    if (this.talk.now.length) { this.hum = Math.max(this.hum, 14); return; } if ((this.hum -= dt) > 0 || this.busy?.kind === 'scope' || this.busy?.kind === 'still') return; this.hum = STILL[0] + STILL[1] * Math.random();
    const near = (this.scenery.near ?? []).map(q => q[0]).filter(f => { const l = Math.hypot(f.x - S.x, f.z - S.z); return l > 1.5 && l < 11 && !f.told?.length; }); if (near.length) { const f = near[Math.random() * near.length | 0], eyes = this.eyes; this.chat(f); this.eyes = eyes; }
  }
  /** Going past: hands held out to be slapped, and once in a while a remark, sooner if there is something to remark on */
  shout(dt, S) {
    this.quiet -= dt; const sp = S.speed, flat = Math.hypot(S.vx, S.vz); if (flat < 2) return; const news = this.trick && this.now - this.trick[1] < 1.6 || this.crash && this.now - this.crash < 2.5; let who = null;
    for (const [f] of this.scenery.near ?? []) {
      const dx = f.x - S.x, dz = f.z - S.z, a = (dx * S.vx + dz * S.vz) / flat, off = Math.abs(dx * S.vz - dz * S.vx) / flat; if (!f.sit && f.v * 13 % 1 > .52 && !f.fived) { if (a > 0 && a < sp * 1.6 + 6 && off < 3.6) { if (!f.act) { f.act = 2; f.till = this.now + 3; } } }
      if (a > 0 && a < 26 && off < 14) who ??= f; if (a < .9 && a > -1.6 && !f.passed) { const l = Math.hypot(f.x - S.x, f.z - S.z); if (f.act === 2 && l < 2.5 && !S.air) { f.fived = f.passed = true; this.sound.hit(11, this.side(f.x, f.z)); this.core.treat(.07); this.on.call('High five', '+7% boost', true); this.on.did('fives'); this.on.jolt(.15); f.act = 0; } else if (l < 2 && sp > 15) f.passed = true; }
    }
    if (!who || S.air || this.quiet > (news ? HUSH[0] - NEWS : 0)) return; this.speak(who, SHOUTS, { aside: true, stay: 2.4 }); this.rest();
  }
}
