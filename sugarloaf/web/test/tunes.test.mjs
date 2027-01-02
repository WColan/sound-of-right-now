import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AREAS, SETTLE, Tuning, liftArea, trailAreas } from '../src/tunes.js';
const map = JSON.parse(readFileSync(new URL('../public/mountain.json', import.meta.url), 'utf8'));
test('every lift has an area, and there are as many as the engine has tunes', () => { const rs = readFileSync(new URL('../../core/src/tunes.rs', import.meta.url), 'utf8').match(/pub const AREAS: usize = (\d+);/)[1]; assert.equal(AREAS.length, +rs); const named = AREAS.flatMap(a => a.lifts); for (const l of map.lifts) assert.ok(named.includes(l.name), l.name); assert.equal(new Set(named).size, named.length, 'no lift twice'); });
test('every area has trails, and a trail takes the area of the lift it is reached by', () => { const a = trailAreas(map.trails); assert.equal(a.length, map.trails.length); for (let k = 0; k < AREAS.length; k++) assert.ok(a.filter(x => x === k).length >= 10, AREAS[k].name); map.trails.forEach((t, i) => t.run?.up && assert.equal(a[i], liftArea(t.run.up))); assert.equal(liftArea(undefined), 0); });
test('the tune follows a lift at once, and a trail only once it has been ridden a while', () => {
  const t = new Tuning([0, 3, 3, 5]); assert.equal(t.step(.1, 'King Pine', -1, 0), 2); assert.equal(t.step(.1, 'King Pine', -1, 0), null);
  assert.equal(t.step(SETTLE - .5, null, 1, 1), null); assert.equal(t.step(.1, null, 3, 1), null, 'another area starts the wait again'); assert.equal(t.step(SETTLE - .5, null, 2, 1), null); assert.equal(t.step(1, null, 2, 1), 3, 'trails 1 and 2 share an area'); });
test('a trail far off changes nothing, and neither does coming back before it settles', () => { const t = new Tuning([1, 4]); assert.equal(t.step(99, null, 0, 20), null); t.area = 1; assert.equal(t.step(SETTLE - 1, null, 1, 1), null); assert.equal(t.step(.1, null, 0, 1), null); assert.equal(t.step(SETTLE - .5, null, 1, 1), null); assert.equal(t.step(1, null, 1, 1), 4); assert.equal(t.set(4), null); assert.equal(t.set(1), 1); });
