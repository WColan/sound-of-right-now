// The weather is always Sugarloaf's, wherever the player is. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
const src = new URL('../src/', import.meta.url), map = JSON.parse(readFileSync(new URL('../public/mountain.json', import.meta.url), 'utf8')), all = readdirSync(src).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(new URL(f, src), 'utf8')]);
test('the place is the summit in the measured data', () => { const [, lat, lon] = /HOME = Object\.freeze\(\{ lat: ([\d.-]+), lon: ([\d.-]+)/.exec(all.find(([f]) => f === 'here.js')[1]); assert.ok(Math.abs(lat - map.lat) < .001 && Math.abs(lon - map.lon) < .001); });
test('nothing asks where the player is, or looks a place up', () => { for (const [f, text] of all) assert.doesNotMatch(text, /geolocation|fromDevice|fromClock|now-home|web\/src\/place\.js|params\.get\('at'\)/, f); });
test('the weather asked for is the summit\'s, not rounded', () => { const text = all.find(([f]) => f === 'here.js')[1]; assert.match(text, /forecast\?latitude=\$\{HOME\.lat\}&longitude=\$\{HOME\.lon\}/); assert.match(text, /await top/); });
test('one place is ever gone to', () => { const calls = all.flatMap(([, text]) => text.match(/here\.go\([^)]*\)/g) ?? []); assert.deepEqual(calls, ['here.go({ ...HOME })']); });
