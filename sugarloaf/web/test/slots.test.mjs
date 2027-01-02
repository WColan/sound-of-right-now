// Three saves on one device, kept apart. This page is open on the second. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const app = /app: '(\w+)'/.exec(readFileSync(new URL('../src/store.js', import.meta.url), 'utf8'))[1], m = {}, gone = []; let full = false;
Object.defineProperties(m, { getItem: { value: k => k in m ? m[k] : null }, setItem: { value: (k, v) => { if (full) throw new Error('full'); m[k] = String(v); } }, removeItem: { value: k => { delete m[k]; } } }); globalThis.localStorage = m;
globalThis.indexedDB = { deleteDatabase(n) { gone.push(n); const r = {}; queueMicrotask(() => r.onsuccess()); return r; } };
const first = JSON.stringify({ kit: { v: 1, at: 5 } }), today = Math.floor(Date.now() / 864e5); m[`${app}:set`] = first; m[`${app}:moments`] = JSON.stringify({ a: { id: 'a', at: 9, name: 'Fox' }, b: { id: 'b', gone: 1, n: 1 } }); m[`${app}-slot`] = '2';
const { PLACE, best, keep } = await import('../src/store.js'), { Save } = await import('../src/save.js'), { Slots, inUse } = await import('../src/slots.js'), pics = { get: async () => null, set: async () => {}, del: async () => {} }, runs = PLACE.boxes.at(-1);

test('the second slot starts with nothing from the first, and writes nothing to it', async () => {
  assert.equal(PLACE.n, 2); const s = new Save(pics); assert.equal(s.get('kit', 0), 0); assert.equal(s.moments.length, 0);
  s.put('kit', 1); await s.add({ id: 'c', at: 20, name: 'Hare' }); s.keep(`1:${today}:trial`, today, { v: 60 }); assert.equal(m[`${app}:set`], first); assert.equal(Object.keys(JSON.parse(m[`${app}:moments`])).length, 2);
  assert.ok(m[`${app}@2:set`] && m[`${app}@2:moments`] && m[`${runs}@2:1:${today}:trial`]); assert.equal(m[`${runs}:1:${today}:trial`], undefined); assert.equal(best(`1:${today}:trial`).v, 60);
});
test('only the first slot goes to other devices', async () => { let asked = 0; assert.equal(await new Save(pics).join({ use: async () => { asked++; } }), false); assert.equal(asked, 0); });
test('the list says what is in each', () => { const l = new Slots(new Save(pics), PLACE, false).list(); assert.deepEqual(l.map(x => [x.used, x.empty, x.drop]), [[false, false, true], [true, false, false], [false, true, false]]); assert.match(l[0].text, /^1 Moment, .*\d/); assert.equal(l[1].text, 'In use, 1 Moment'); });
test('changing over is for the next time the page opens', () => {
  const s = new Slots(new Save(pics), PLACE, false); for (const n of [2, 0, 4, 1.5, '1']) assert.equal(s.use(n), false); assert.equal(s.use(3), true); assert.equal(inUse(app), 3); assert.equal(PLACE.n, 2); full = true; assert.equal(s.use(1), false); full = false; assert.equal(inUse(app), 3);
  m[`${app}-slot`] = 'x'; assert.equal(inUse(app), 1); m[`${app}-slot`] = '9'; assert.equal(inUse(app), 1); m[`${app}-slot`] = '2';
});
test('deleting one leaves the others, and what belongs to the device', async () => {
  for (const k of PLACE.spare ?? []) m[k] = 'x'; m[`${app}@3:set`] = first; m[`${runs}@3:1:${today}:trial`] = '{}'; const s = new Slots(new Save(pics), PLACE, false), mine = m[`${app}@2:set`];
  await assert.rejects(s.drop(2)); await s.drop(3); assert.deepEqual(gone, [`${app}@3`]); assert.ok(!Object.keys(m).some(k => k.includes('@3:'))); assert.equal(m[`${app}:set`], first);
  await assert.rejects(new Slots(new Save(pics), PLACE, true).drop(1), /can't/); await s.drop(1); assert.deepEqual(gone, [`${app}@3`, app]); assert.equal(m[`${app}:set`], undefined); assert.equal(m[`${app}@2:set`], mine); for (const k of PLACE.spare ?? []) assert.equal(m[k], 'x');
});
test('old runs are cleared out of every slot', () => { m[`${runs}@3:1:${today - 5}:trial`] = '{}'; m[`${runs}:1:${today - 5}:trial`] = '{}'; keep(`1:${today}:race`, today, { v: 1 }); assert.ok(!Object.keys(m).some(k => k.includes(`:${today - 5}:`))); });
test('a store that is full from the start is said to be, before anything has failed', () => { const s = new Slots(new Save(pics), PLACE, false); assert.equal(s.state().ok, true); full = true; try { assert.equal(s.state().ok, false); } finally { full = false; } assert.equal(s.state().ok, true); assert.ok(!Object.keys(m).some(k => k.endsWith(':try'))); });
test('a full store never takes the saves with it', () => { const data = readFileSync(new URL('../../../now/web/src/data.js', import.meta.url), 'utf8'); assert.doesNotMatch(data, /localStorage\.clear/); });
