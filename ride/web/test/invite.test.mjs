import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL, INVITES, PARTING, Pact, can, friends } from '../src/invite.js';
import { FOLK } from '../src/talk.js';
const REST = { near: true, on: true, foot: false, speed: 0, gain: 0, up: 0, left: 1500, over: false, brake: 0, down: false, still: false, animal: false, sun: false, planet: '', off: -5, x: 0, z: 0 };
/** Runs one for a while, and gives back the second it came about, or null */
const run = (p, secs, c = {}, dt = .05) => { for (let t = 0; t < secs; t += dt) if (p.step(dt, { ...REST, ...c, ...(c.speed ? { gain: c.speed * dt } : {}) })) return t; return null; };
const fast = { speed: 20 }, slow = { speed: 8 };

test('everyone on the mountain has one thing to ask', () => {
  assert.deepEqual(Object.keys(INVITES).sort(), FOLK.map(f => f.name).sort());
  for (const [name, o] of Object.entries(INVITES)) {
    assert.equal(o.ask.length, 2, name); assert.equal(o.replies.length, 2, name); for (const k of ['yes', 'no', 'now', 'done', 'stop', 'bye', 'plain', 'kept', 'view']) assert.ok(o[k], `${name} ${k}`); assert.equal(o.ends.length, 4, name); assert.match(o.flag[0], /^#[0-9a-f]{6}$/); assert.match(o.flag[1], /^M[\d\s.,a-zA-Z-]+$/);
    for (const w of [...o.ask, o.yes, o.no, o.now, o.done, o.bye, o.stop, o.ends[1], o.ends[3], o.here ?? '', o.miss ?? '']) assert.ok(w.length <= 105, `${name}: ${w.length} letters, “${w}”`); for (const w of [...o.replies, ...PARTING, o.ends[0], o.ends[2]]) assert.ok(w.length <= 24, w); assert.ok(!/['"]/.test(JSON.stringify(Object.values(o).flat()).replace(/"/g, '')), name);
  }
});
test('nobody asks for what can’t be done', () => {
  const none = { lift: false, sun: false, planets: false, seats: false, jumps: false, music: false }; assert.deepEqual(Object.keys(INVITES).filter(n => can(n, none)).sort(), ['Bo', 'Carol', 'Ines', 'Juno', 'Marguerite']); assert.equal(can('Ines', { ...none, lift: true }), false); assert.ok(can('Otto', { ...none, sun: true }) && can('Anselm', { ...none, planets: true }));
});
test('slowly, to the finish, together', () => {
  const p = new Pact('Bo'); run(p, 80, slow); assert.equal(p.done, false); assert.ok(run(p, 1, { over: true }) !== null); const q = new Pact('Bo'); run(q, 80, fast); assert.equal(run(q, 5, { over: true }), null, 'too fast'); const r = new Pact('Bo'); run(r, 80, { ...slow, near: false }); assert.equal(run(r, 5, { over: true }), null, 'alone');
});
test('still until an animal comes, or three minutes', () => {
  assert.ok(run(new Pact('Wren'), 200, { still: true }) >= 179); assert.ok(run(new Pact('Wren'), 200, { still: true, animal: true }) < 6); const p = new Pact('Wren'); run(p, 170, { still: true }); run(p, 1); assert.equal(run(p, 100, { still: true }), null, 'got up');
});
test('without music', () => { const p = new Pact('Dev'); assert.ok(p.silent); const t = run(p, 60, fast); assert.ok(t > 39 && t < 41); assert.ok(p.silent, 'until the ending'); p.ended = true; assert.ok(!p.silent); const q = new Pact('Dev'); run(q, 20, fast); assert.ok(run(q, 1, { over: true }) !== null, 'or the finish'); });
test('uphill on foot', () => { const p = new Pact('Ines'); assert.equal(run(p, 60, { foot: true, up: .02 }), null); assert.ok(run(p, 60, { foot: true, up: .02 }) < 41); });
test('a planet held in view', () => { const p = new Pact('Anselm'); run(p, 3, { planet: 'Saturn' }); run(p, 1); assert.equal(run(p, 3, { planet: 'Jupiter' }), null); assert.ok(run(p, 3, { planet: 'Jupiter' }) !== null); assert.equal(p.words(p.of.kept), 'Jupiter with Anselm'); assert.ok(p.words(p.of.done).startsWith('That’s Jupiter')); assert.ok(p.words(p.of.now, 'Venus').startsWith('Venus is up')); assert.ok(new Pact('Anselm').words(INVITES.Anselm.now).startsWith('A planet is up')); });
test('stopped just short of the line', () => { const p = new Pact('Marguerite'); assert.equal(run(p, 20, { left: 900 }), null, 'too far up'); assert.equal(run(p, 20, { left: 60, over: true }), null, 'over it'); const t = run(p, 20, { left: 60 }); assert.ok(t > 1.3 && t < 1.7); });
test('no brakes, and starting again if there were', () => { const p = new Pact('Juno'); run(p, 30, fast); run(p, .1, { ...fast, brake: 1 }); assert.equal(run(p, 34, fast), null); assert.ok(run(p, 2, fast) !== null); const q = new Pact('Juno'); run(q, 30, fast); run(q, .1, { down: true }); assert.equal(run(q, 30, fast), null, 'fell'); });
test('two minutes of Sun, not all at once', () => { const p = new Pact('Otto'); assert.ok(p.looks); run(p, 70, { sun: true }); run(p, 30); const t = run(p, 60, { sun: true }); assert.ok(t > 49 && t < 51); });
test('staying where it went wrong', () => {
  const p = new Pact('Carol'); assert.equal(run(p, 60), null, 'on the trail'); run(p, 1, { down: true, x: 5 }); const t = run(p, 30, { x: 9 }); assert.ok(t > 19 && t < 21); assert.ok(run(new Pact('Carol'), 30, { off: 9 }) !== null, 'off the side'); const q = new Pact('Carol'); run(q, 1, { down: true }); run(q, 1, { ...fast, x: 60 }); assert.equal(run(q, 60, { x: 60 }), null, 'rode on');
});
test('a flip nobody asked for', () => { const p = new Pact('Pip'); run(p, 5, fast); assert.ok(p.flip()); assert.equal(run(p, 1, fast), null, 'too soon'); assert.equal(p.flip(), '', 'said once'); run(p, 20, fast); assert.equal(p.flip(), ''); assert.ok(run(p, 1, fast) !== null); assert.equal(p.flip(), ''); });
test('it happens once, and from the top again nothing is held against you', () => { const p = new Pact('Juno'); run(p, 30, fast); p.fresh(); assert.equal(run(p, 34, fast), null); assert.ok(run(p, 2, fast) !== null); assert.equal(run(p, 60, fast), null); });

test('where it stands can always be read', () => {
  const at = (p, c) => p.figure({ ...REST, ...c }), m = new Pact('Marguerite'); assert.equal(at(m, { left: 1234 }), '1,230 m to the finish'); assert.equal(at(m, { left: 62 }), '60 m to the finish'); assert.equal(at(m, { left: -5, over: true }), 'Past the finish'); run(m, 3, { left: 60 }); assert.ok(m.done); assert.equal(at(m, {}), 'Stop anywhere');
  const i = new Pact('Ines'); run(i, 25, { foot: true, up: .02 }); assert.match(at(i, {}), /^\d+ of 40 m up$/); const o = new Pact('Otto'); assert.equal(at(o, {}), '2:00'); run(o, 30, { sun: true }); assert.equal(at(o, { sun: true }), '1:30'); assert.equal(at(o, {}), '1:30, Sun not in view');
  const b = new Pact('Bo'); assert.equal(at(b, { left: 300 }), 'From higher up'); assert.equal(at(b, { left: 900, speed: 14 }), 'Under 40 km/h'); assert.equal(at(b, { left: 900, speed: 6 }), '900 m to the finish'); for (const n of Object.keys(INVITES)) assert.equal(typeof at(new Pact(n), {}), 'string', n);
});
test('something is said on the way, once', () => {
  const m = new Pact('Marguerite'); run(m, 2, fast); assert.equal(m.says, ''); run(m, 1, { over: true }); assert.equal(m.says, INVITES.Marguerite.miss); m.says = ''; run(m, 5, { over: true }); assert.equal(m.says, ''); m.fresh(); run(m, 1, fast); run(m, 1, { over: true }); assert.equal(m.says, INVITES.Marguerite.miss, 'and again on another run'); const q = new Pact('Marguerite'); run(q, 5, { over: true }); assert.equal(q.says, '', 'asked at the bottom');
  const c = new Pact('Carol'); run(c, 1, { off: 9 }); assert.equal(c.says, INVITES.Carol.here); c.says = ''; run(c, 1); run(c, 5, { off: 9 }); assert.equal(c.says, ''); 
});
test('everyone there has been an ending with counts once', () => { assert.equal(ALL, 10); assert.deepEqual(friends({}), []); assert.deepEqual(friends(undefined), []); assert.deepEqual(friends({ Bo: 3, Marguerite: 20815, Nobody: 4 }), ['Marguerite', 'Bo']); const p = new Pact('Bo', true); assert.ok(p.done && p.ended); assert.equal(run(p, 90, { ...slow, over: true }), null); });
