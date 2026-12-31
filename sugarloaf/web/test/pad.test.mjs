// A Nintendo Pro Controller as the browser reports it, and an Xbox one beside it. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict';
let pads = []; Object.assign(globalThis, { addEventListener() {}, matchMedia: () => ({ matches: false }), innerWidth: 1000, innerHeight: 700, document: { addEventListener() {} } }); Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { GUIDE, Input, WALK } = await import('../src/input.js');
const PRO = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', XBOX = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)';
const B = 0, A = 1, Y = 2, X = 3, L = 4, R = 5, ZL = 6, ZR = 7, MINUS = 8, PLUS = 9, CLICK = 11, UP = 12, RIGHT = 15;
function pad(id = PRO) {
  const i = new Input({ addEventListener() {} }, { addEventListener() {}, classList: { remove() {} } }), said = []; i.on = new Proxy({}, { get: (_, k) => (...a) => { said.push([k, ...a].join(' ')); } });
  const now = (down = [], axes = [0, 0, 0, 0]) => { pads = [{ index: 0, id, buttons: [...Array(18)].map((_, n) => ({ pressed: down.includes(n), value: +down.includes(n) })), axes }]; let r; for (let k = 0; k < 30; k++) r = i.read(1 / 60); return r; };
  return { i, now, tap(...b) { now(); said.length = 0; now(b); now(); return said.join(','); } };
}
test('riding: jump at the bottom, boost and brake on the triggers', () => { const p = pad(); p.i.playing = true; assert.equal(p.now([B]).jump, 1); assert.equal(p.now([A]).jump, 0); assert.equal(p.now([ZR]).boost, 1); assert.equal(p.now([ZL]).brake, 1); assert.ok(p.now([], [1, 0, 0, 0]).steer > .9); assert.ok(p.now([], [0, -1, 0, 0]).pitch < -.9); assert.ok(p.now([RIGHT]).steer > .9); assert.ok(p.now([UP]).pitch < -.9); });
test('riding: every grab', () => { const p = pad(); p.i.playing = true; assert.deepEqual([[Y], [X], [A], [Y, L], [X, L], [A, R]].map(b => p.now(b).grab), [1, 2, 5, 3, 4, 6]); });
test('menus: A chooses and B goes back', () => { const p = pad(); assert.equal(p.tap(A), 'press 0'); assert.equal(p.tap(B), 'back 1'); });
test('on foot: A talks, B is the second choice, Y throws, X rides', () => { const p = pad(); p.i.playing = p.i.walk = true; assert.equal(p.tap(A), 'act 0'); assert.equal(p.tap(B), 'act 1'); assert.equal(p.tap(Y), 'toss'); assert.equal(p.now([X]).jump, 1); assert.equal(p.now([B]).jump, 0); });
test('lifts, map, pause and view', () => { const p = pad(); p.i.playing = p.i.over = true; assert.equal(p.tap(L), 'next'); assert.equal(p.tap(MINUS), 'chart'); assert.equal(p.tap(PLUS), 'pause'); assert.equal(p.tap(CLICK), 'view'); });
test('the names on screen are the ones on the controller', () => { const p = pad(); p.now([A]); assert.equal(p.i.kind, 'Nintendo'); assert.deepEqual(['A', 'B', 'X', 'Y', 'LB', 'RB', '⧉'].map(b => p.i.mark(b)), ['A', 'B', 'Y', 'X', 'L', 'R', '−']); for (const g of [GUIDE, WALK]) assert.doesNotMatch(Object.values(g.Nintendo).join(), /✕|LB|trigger|Options/); });
test('an Xbox controller is as it was', () => { const p = pad(XBOX); assert.equal(p.tap(B), 'press 0'); assert.equal(p.tap(A), 'back 1'); p.now([A]); assert.equal(p.i.kind, 'Controller'); assert.equal(p.i.mark('X'), 'X'); });
test('a stick at rest that is slightly off does nothing', () => { const p = pad(); p.i.playing = true; assert.equal(p.now([], [.08, -.09, .05, .1]).steer, 0); assert.equal(p.i.last, 'Keyboard'); });
