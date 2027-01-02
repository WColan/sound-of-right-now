// The log, how a run ends, and what Amos asks for. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const disk = {}; globalThis.localStorage = { getItem: k => disk[k] ?? null, setItem: (k, v) => { disk[k] = String(v); }, removeItem: k => { delete disk[k]; } };
const { Log, Outing, merge } = await import('../src/log.js'), { ASKS, Asks, choose } = await import('../src/asks.js'), { Save } = await import('../src/save.js'), map = JSON.parse(readFileSync(new URL('../public/mountain.json', import.meta.url)));
const shelf = { get: async () => {}, set: async () => {}, del: async () => {} }, fresh = () => { for (const k in disk) delete disk[k]; return new Log(new Save(shelf), map.trails); }, tote = map.trails.findIndex(t => t.name === 'Tote Road');
const ride = (l, i, from, to, day = 5) => { const t = map.trails[i]; let got = ''; for (let k = from; k < to; k += .02) got ||= l.on(i, t.len * k, day); return got; };

test('a trail counts once most of it has been ridden, and only once', () => { const l = fresh(); assert.equal(ride(l, tote, 0, .35), ''); assert.equal(l.count, 0); assert.equal(ride(l, tote, .5, .95), 'Tote Road'); assert.equal(l.count, 1); assert.equal(ride(l, tote, 0, 1, 9), ''); assert.equal(l.ridden('Tote Road'), 5); });
test('two logs make the same one in either order, and again changes nothing', () => {
  const a = { t: { A: 3, B: 9 }, m: { x: 100 }, r: { x: 2 }, d: { day: 4, a: [{ k: 'talk' }], n: { talk: 1 } } }, b = { t: { B: 2, C: 5 }, m: { x: 40, y: 7 }, d: { day: 4, a: [{ k: 'talk' }], n: { talk: 3 } } }, o = merge(a, b);
  assert.deepEqual(o, merge(b, a)); assert.equal(JSON.stringify(merge(o, a)), JSON.stringify(o)); assert.deepEqual(o.t, { A: 3, B: 2, C: 5 }); assert.deepEqual(o.m, { x: 100, y: 7 }); assert.equal(o.d.n.talk, 3); assert.equal(merge({ d: { day: 5, a: [], n: {} } }, a).d.day, 5);
});
test('nonsense in a log is left out', () => { const o = merge({ t: { '<b>': 1, ok: 2, bad: 'x' }, m: 5, d: { day: 1, a: 'no' } }, { t: null, r: { a: -4 } }); assert.deepEqual(o.t, { ok: 2 }); assert.deepEqual(o.m, {}); assert.deepEqual(o.r, {}); assert.equal(o.d, undefined); });
test('a newer log from another device adds to this one instead of replacing it', () => { const l = fresh(); ride(l, tote, 0, 1); l.bank(500, 1, 5); l.save.settle({ log: { v: { t: { Ripsaw: 2 }, m: { far: 100 } }, at: Date.now() } }); assert.equal(l.count, 2); assert.equal(l.rows().Vertical, '600 m'); });
test('a run ends when stopped at the foot of a lift, and nowhere else', () => {
  const o = new Outing(), S = { y: 900, speed: 12, deep: .3, falls: 0, foot: 0, parked: 0, air: 0 }; for (let i = 0; i < 1200; i++) { S.y -= .1; assert.equal(o.tick(1 / 60, S, true), false); } Object.assign(S, { speed: 0, parked: 1 }); let over = false; for (let i = 0; i < 90; i++) over ||= o.tick(1 / 60, S, false); assert.equal(over, false); for (let i = 0; i < 2; i++) over ||= o.tick(1 / 60, S, true); assert.equal(over, true); const r = o.rows(); assert.equal(r.Vertical, '120 m'); assert.equal(r.Distance, '240 m'); assert.equal(r.Falls, 'None'); assert.equal(r.Powder, '240 m'); assert.ok(o.owed() > 119); assert.equal(o.owed(), 0);
});
test('a short slide is not a run', () => { const o = new Outing(), S = { y: 900, speed: 5, falls: 0, foot: 0, parked: 0 }; for (let i = 0; i < 100; i++) { S.y -= .3; o.tick(1 / 60, S, true); } S.parked = 1; for (let i = 0; i < 200; i++) assert.equal(o.tick(1 / 60, S, true), false); });

const fair = { temp: -8, wind: 10, night: false, clear: true, fresh: .1 }, trails = map.trails.map((t, i) => ({ i, rate: t.rate, fresh: true })).filter(t => map.trails[t.i].name), lifts = map.lifts.map((l, i) => i);
test('three different things every day, and only what could be done', () => {
  const kinds = new Set(); for (let day = 0; day < 400; day++) { const a = choose(day, fair, trails, lifts); assert.equal(new Set(a.map(q => q.k)).size, 3); assert.deepEqual(a, choose(day, fair, trails, lifts)); a.forEach(q => kinds.add(q.k)); assert.ok(map.trails[a[0].p].rate < 2); for (const q of choose(day, { temp: 3, wind: 90, night: false, clear: false, fresh: 0 }, trails, lifts)) assert.ok(!['powder', 'summit', 'fire', 'sky'].includes(q.k)); } assert.equal(kinds.size, Object.keys(ASKS).length);
});
test('requests add up, finish once, and the third finishes the day', () => {
  const l = fresh(), told = [], a = new Asks(l, { trail: i => map.trails[i].name, lift: i => map.lifts[i].name }, (q, all) => told.push([q.k, all])); l.change(o => { o.d = { day: 5, a: [{ k: 'trail', p: tote }, { k: 'moguls' }, { k: 'talk' }], n: {} }; });
  a.set(5, fair, trails, lifts); assert.equal(a.list[0].plain, 'Ride Tote Road'); a.add('trail', 1, 'Ripsaw'); assert.equal(told.length, 0); a.add('trail', 1, 'Tote Road'); a.add('moguls', 5); a.add('moguls', 6); assert.equal(a.list[1].so, '6 of 8'); a.add('moguls', 9); a.add('moguls', 9); a.add('fives'); for (let i = 0; i < 6; i++) a.add('talk'); assert.deepEqual(told, [['trail', false], ['moguls', false], ['talk', true]]); assert.equal(a.days, 1); a.set(6, fair, trails, lifts); assert.ok(a.list.every(q => !q.done)); assert.equal(a.days, 1);
});
