// Everyone at the fire: who sits where, and that nobody is given a line who isn't there. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { ORDER, TALKS, seats, Circle } from '../src/gather.js'; import { ALL, INVITES } from '../src/invite.js'; import { FOLK } from '../src/talk.js'; import { Company } from '../src/company.js';
globalThis.innerWidth = 800; globalThis.innerHeight = 400;
test('all ten have a seat, one is spare, and nobody is in anybody’s lap', () => {
  assert.equal(ORDER.length, ALL); assert.deepEqual([...ORDER].sort(), Object.keys(INVITES).sort()); const s = seats(5, -900); assert.equal(s.length, 11); assert.equal(s[0].name, ''); assert.ok(s[0].z > -900, 'the spare one has its back to the slope');
  for (const a of s) { assert.ok(Math.hypot(a.x + a.dx * 2.7 - 5, a.z + a.dz * 2.7 + 900) < 1e-6, 'faces the fire'); for (const b of s) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.3); }
});
test('every conversation is between people who are there, short enough to read', () => {
  for (const t of TALKS) { const lines = [...t.a, ...t.to, ...t.b]; for (const [who, words] of lines) { assert.ok(ORDER.includes(who), who); assert.ok(words.length < 80, words); assert.doesNotMatch(words, /'|\{/); } assert.equal(t.ask.length, 2); assert.equal(t.to.length, 2); for (const r of t.ask) assert.ok(r.length < 34, r); }
  assert.ok(new Set(TALKS[0].a.concat(TALKS[0].to, TALKS[0].b).map(l => l[0])).size >= 8, 'nearly everyone speaks the first time');
});
test('nobody gathers until there has been an ending with all ten, and they come as they were', () => {
  const who = v => FOLK[Math.floor(v * 7919) % FOLK.length], c = Object.create(Company.prototype); Object.assign(c, { talk: { who }, had: {}, seen: {} }); for (const n of ORDER.slice(1)) c.had[n] = 20800; assert.equal(c.party, null); c.had.Pip = 20801; c.seen.Pip = (FOLK.findIndex(f => f.name === 'Pip') + 10 * 7 + .5) / 7919;
  assert.equal(c.party.length, 10); for (const { name, v } of c.party) assert.equal(who(v).name, name); assert.equal(c.party.find(p => p.name === 'Pip').v, c.seen.Pip); c.seen.Pip = c.like('Bo'); assert.equal(who(c.like('Pip')).name, 'Pip', 'a look that isn’t theirs is not used');
});
/** A stand-in for the game, which only notes what it was asked for */
function game(fire) {
  const said = [], pics = [], hits = [], folks = ORDER.map((n, i) => ({ party: true, v: (FOLK.findIndex(f => f.name === n) + .5) / 7919, x: i, y: 0, z: 0 })), who = v => FOLK[Math.floor(v * 7919) % FOLK.length];
  const life = { now: 0, S: { x: 0, y: 0, z: 0 }, me: {}, heard: fire === undefined ? {} : { fire }, scenery: { folks }, company: { on: false, body: {}, hide() {} }, core: { height: () => 0 }, sound: { hit: (...a) => hits.push(a) }, talk: { who, clear() {}, say: (id, at, w) => said.push(['You', w]) }, voice() {}, utter: (f, w) => said.push([who(f.v).name, w]), take() { life.busy = { kind: 'sit', yaw: 0 }; }, beside() {}, on: { fresh() {}, heard() {}, jot: (a, name) => ({ name }), staged() {}, resumed() { life.back = true; }, open: () => true, gathered: (m, first) => pics.push(first) } };
  const c = new Circle(life), run = (secs, stop) => { for (let i = 0; i < secs * 20 && !stop?.(); i++) c.tick(.05); }; c.begin({ x: 0, y: 0, z: 0, seats: seats(0, 0) }); return { life, c, said, pics, hits, run };
}
test('the first time runs to a picture, answered or not, and leaves you sitting there', () => {
  for (const i of [0, 1, null]) { const g = game(), t = TALKS[0]; assert.equal(g.life.heard.fire, 0); g.run(60, () => g.c.asks); assert.deepEqual(g.said, t.a); if (i !== null) assert.ok(g.c.answer(i)); assert.equal(g.c.answer(0), i === null); g.run(1); }
  for (const i of [0, 1, null]) { const g = game(), t = TALKS[0]; g.run(60, () => g.c.asks); if (i !== null) g.c.answer(i); g.run(90, () => !g.c.on); assert.deepEqual(g.said, [...t.a, ...i === null ? [] : [['You', t.ask[i]], t.to[i]], ...t.b]); assert.deepEqual(g.pics, [true]); assert.equal(g.life.heard.fire, 1); assert.ok(g.life.back); assert.equal(g.life.busy.kind, 'sit'); assert.equal(g.life.me.hail, null); assert.deepEqual(g.hits.map(h => h[1]), [1, 2]); }
});
test('later on they take turns, and one left early comes round again', () => {
  const next = n => { const g = game(n); return g; }; assert.deepEqual([0, 1, 2, 3, 4, 5].map(n => TALKS.indexOf(next(n).c.talk)), [0, 1, 2, 3, 4, 1]); const g = next(2); g.run(6); g.c.end(); assert.equal(g.life.heard.fire, 2); assert.deepEqual(g.pics, []); assert.equal(g.c.on, false); assert.equal(g.life.scenery.look, null);
});
