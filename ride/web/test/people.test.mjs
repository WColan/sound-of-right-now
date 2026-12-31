import { test } from 'node:test'; import assert from 'node:assert/strict';
import { COMMON, PEOPLE, SAYS, WAYS, deal, person, stranger } from '../src/people.js'; import { Deck, FOLK, GARY, HIT, LOCAL, RIVALS, SHOUTS, fill } from '../src/talk.js'; import { CHATS, FEW, chat } from '../src/chats.js'; import { TALES } from '../src/tales.js';
const words = l => typeof l === 'string' ? l : l[1], everything = [...COMMON, ...LOCAL, ...SHOUTS, ...RIVALS, ...HIT, ...GARY, ...PEOPLE.flatMap(p => p.lines ?? []), ...Object.values(SAYS).flatMap(k => Object.values(k).flat())].map(words);
test('everybody is somebody', () => {
  assert.ok(PEOPLE.length > 1000 && PEOPLE.written > 100); assert.equal(new Set(PEOPLE.map(p => p.name)).size, PEOPLE.length); assert.equal(new Set(PEOPLE.map(p => p.v.toFixed(6))).size, PEOPLE.length);
  for (const p of PEOPLE) { assert.equal(person(p.v), p); assert.ok(SAYS[p.manner] && WAYS[p.way] && (p.kit === 0 || p.kit === 1), p.name); }
  const skis = PEOPLE.filter(p => p.kit).length / PEOPLE.length; assert.ok(skis > .4 && skis < .7, `${skis}`); FOLK.forEach((f, i) => assert.equal(PEOPLE[i].name, f.name));
});
test('no two people on the mountain are the same, nor the same ones every day', () => {
  const crowd = () => Array.from({ length: 300 }, (_, i) => ({ v: i / 300, calm: i % 29 === 0 })), a = crowd(), b = crowd(); deal(a, 20814); deal(b, 20815); const names = l => l.map(f => person(f.v).name); assert.equal(new Set(names(a)).size, 300); assert.ok(names(a).slice(0, 40).filter(n => names(b).slice(0, 40).includes(n)).length < 25); assert.ok(a.filter(f => f.calm).every(f => person(f.v).size > .8));
  const met = new Set(); for (let i = 0; i < 60; i++) { const p = stranger(met); assert.ok(!met.has(p.name)); met.add(p.name); }
});
test('every line reads properly', () => { const c = new Proxy({}, { get: (_, k) => k === 'temp' ? 3 : 'x', has: () => true }); for (const w of everything) { assert.ok(w.length < 140, w); assert.ok(!/['"]/.test(w), w); assert.ok(!/[{}]/.test(fill(w, c)), w); } for (const w of SHOUTS.map(words)) assert.ok(w.length < 48, w); });
test('the things people say are not said twice until all have been', () => { const d = new Deck(COMMON.filter(l => typeof l === 'string')), n = d.list.length, had = new Set(); for (let i = 0; i < n; i++) had.add(d.draw({})); assert.equal(had.size, n); });
test('every conversation leads somewhere, whichever way it goes', () => {
  assert.ok(CHATS.length > 40); for (const [i, t] of [...CHATS, ...FEW, ...Object.values(TALES).flat()].entries()) { const seen = new Set(), go = (k, way) => { assert.ok(!way.includes(k), `${i}: round and round at ${k}`); assert.ok(t[k], `${i}: no ${k}`); seen.add(k); if (Array.isArray(t[k])) { assert.equal(t[k].length, 5); go(t[k][2], [...way, k]); go(t[k][4], [...way, k]); } }; go('a', []); assert.deepEqual([...seen].sort(), Object.keys(t).sort(), `${i}`); for (const w of Object.values(t).flat()) assert.ok(w.length < 150 && !/['"]/.test(w), w); }
  const heard = {}, l = CHATS.map(() => chat(heard)); assert.equal(new Set(l).size, CHATS.length); assert.equal(chat(heard), l[0]); const some = {}; assert.deepEqual(FEW.map(() => chat(some, true)), FEW); assert.equal(chat(some, true), CHATS[0]); assert.equal(chat({}, false), CHATS[0]);
});
test('some things are only said by some people', () => { const few = PEOPLE.filter(p => p.few), own = new Set(few.flatMap(p => p.lines).map(words)); assert.ok(few.length > 60 && few.length < PEOPLE.length / 12, `${few.length}`); for (const l of [...COMMON, ...LOCAL, ...Object.values(SAYS).flatMap(k => Object.values(k).flat()), ...PEOPLE.filter(p => !p.few).flatMap(p => p.lines ?? [])]) assert.ok(!own.has(words(l)), words(l)); });
