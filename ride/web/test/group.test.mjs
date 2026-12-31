import { test } from 'node:test'; import assert from 'node:assert/strict'; import { Scene } from 'three';
import { Asked, Group, colours, names } from '../src/group.js'; import { MOST, PEOPLE, SAYS, WAYS, person } from '../src/people.js'; import { Deck } from '../src/talk.js';
const S = { x: 0, y: 0, z: 0, fx: 0, fz: -1, foot: 1, parked: 0, speed: 0, falls: 0 };
const make = room => {
  const at = new Map(), core = { pal: (k, x, z, yaw, kit, foot, way) => at.set(k, { x, y: 0, z, yaw, kit, foot, way, falls: 0, down: 0 }), palOff: k => at.delete(k), palAway: k => { at.get(k).away = true; }, palSit: (k, x, y, z) => Object.assign(at.get(k), { x, y, z }), palStand: (k, x, z) => Object.assign(at.get(k), { x, y: 0, z }), palState: k => at.has(k) ? { ...at.get(k) } : null, height: () => 0 }, decks = new Map();
  const g = new Group({ core, scenery: { folks: PEOPLE.slice(20, 60).map(p => ({ v: p.v })) }, talk: { deck: l => decks.get(l) ?? decks.set(l, new Deck(l)).get(l) }, scene: new Scene(), room, sees: () => false }); g.build = () => ({ wear: Array.from({ length: 12 }, () => ({ setRGB() {} })), pose() {}, visible: false, seat: '' }); return { g, at };
};
test('most people say yes, and a no is meant for a while', () => {
  const a = new Asked(); let yes = 0; for (let i = 0; i < 2000; i++) yes += a.ask('p' + i, 0); assert.ok(yes > 1600 && yes < 1900, `${yes}`);
  let r = 0; const b = new Asked(() => r); assert.equal(b.ask('Ana', 0), false); r = .9; assert.equal(b.ask('Ana', 60), false); assert.equal(b.ask('Ana', 700), true);
});
test('up to four come, each only once, and each rides their own way', () => {
  const { g, at } = make(), f = g.scenery.folks; for (let i = 0; i < MOST; i++) { assert.ok(!g.full); g.add(person(f[i].v), { x: i, z: 1, yaw: 0, foot: true }); } assert.ok(g.full && at.size === 4 && MOST === 4);
  assert.deepEqual(f.map(q => q.left).slice(0, 6), [true, true, true, true, false, false]); for (const m of g.with) assert.equal(at.get(m.slot).way, m.p.style); assert.equal(new Set(g.with.map(m => m.slot)).size, 4); assert.ok(g.rows.every(r => /^(Skis|Snowboard), /.test(r.how)));
});
test('they stay together from one ride to the next, and sit out a timed run', () => {
  const { g, at } = make(), l = g.scenery.folks.slice(0, 3).map(f => g.add(person(f.v), { x: 0, z: 0, yaw: 0, foot: true }).p.name); g.rest(); assert.equal(at.size, 0); assert.equal(g.with.length, 3); assert.equal(g.tick(.02, S).length, 0);
  g.again(S); assert.equal(at.size, 3); assert.deepEqual(g.with.map(m => m.p.name), l); const p = [...at.values()]; for (const a of p) for (const b of p) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1); assert.equal(g.tick(.02, S).length, 3);
});
test('someone asked on the lift is there at the top', () => { const { g, at } = make(); g.add(PEOPLE[30]); assert.equal(at.size, 0); g.again(S); assert.equal(at.size, 1); });
test('saying goodbye makes room, and they are gone for the day', () => {
  const { g, at } = make(), f = g.scenery.folks; for (let i = 0; i < 4; i++) g.add(person(f[i].v), { x: 0, z: 0, yaw: 0, foot: true }); g.leave(g.list[1]); assert.equal(g.with.length, 3); assert.ok(!g.full); g.add(person(f[7].v), { x: 0, z: 0, yaw: 0, foot: true }); assert.equal(g.with.length, 4); assert.equal(at.size, 4); assert.ok(f[1].left, 'not back in the crowd'); g.clear(); assert.equal(at.size, 0); assert.ok(f.every(q => !q.left));
});
test('with someone else along already there is room for fewer', () => { const { g } = make(() => 3); for (let i = 0; i < 3; i++) g.add(PEOPLE[20 + i], { x: 0, z: 0, yaw: 0, foot: true }); assert.ok(g.full); });
test('they say little, and never on top of one another', () => {
  const { g } = make(); for (let i = 0; i < 4; i++) g.add(PEOPLE[20 + i], { x: 0, z: 0, yaw: 0, foot: true }); g.tick(.1, S); const said = []; let t = 0; for (; t < 600; t += .1) g.chatter(.1, { ...S, foot: 0, speed: 15 }, { say: () => said.push(t) }); assert.ok(said.length > 10 && said.length < 26, `${said.length}`); said.forEach((x, i) => i && assert.ok(x - said[i - 1] > 20));
});
test('everybody has words for every moment, and clothes', () => { for (const [n, k] of Object.entries(SAYS)) for (const w of ['yes', 'no', 'bye', 'hello', 'fall', 'trick', 'fast', 'stop', 'top', 'oops', 'meet']) assert.ok(k[w]?.length, `${n} ${w}`); assert.ok(Object.keys(WAYS).length > 4); assert.ok(colours(.37).flat().every(x => x >= 0 && x < 1.2)); assert.equal(names(['Ana', 'Bo', 'Cy']), 'Ana, Bo and Cy'); assert.equal(names(['Ana']), 'Ana'); });
