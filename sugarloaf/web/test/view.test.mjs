// Looking round with the right stick, a drag or a trackpad
import { test } from 'node:test'; import assert from 'node:assert/strict';
let pads = []; Object.assign(globalThis, { addEventListener() {}, matchMedia: () => ({ matches: false }), innerWidth: 1000, innerHeight: 700, document: { addEventListener() {} } }); Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { Input } = await import('../src/input.js');
function view(set = {}) { const i = Object.assign(new Input({ addEventListener() {} }, { addEventListener() {}, classList: { remove() {} } }), { on: {}, playing: true }, set); return { i, run(secs, x = 0, y = 0, hz = 60) { const turns = []; for (let k = 0; k < secs * hz; k++) { pads = [{ index: 0, id: 'pad', buttons: [], axes: [0, 0, x, y] }]; i.read(1 / hz); i.gaze(1 / hz); turns.push(i.turn); } return turns; } }; }
const jerk = t => Math.max(...t.slice(2).map((a, k) => Math.abs(a - 2 * t[k + 1] + t[k])));
test('the stick turns the view steadily for as long as it is held, and never with a jump', () => { const v = view(), t = v.run(.8, 1); assert.ok(t.at(-1) > 1.8 && t.at(-1) < 3.1, t.at(-1)); assert.ok(jerk(t) < .012, jerk(t)); });
test('a small push is a small look', () => { const a = view(), b = view(); const s = a.run(.6, .35).at(-1), f = b.run(.6, 1).at(-1); assert.ok(s > .02 && s < f * .2, `${s} ${f}`); });
test('any direction is as good as another: a stick pushed nearly sideways still tilts a little', () => { const v = view(); v.run(.6, .95, .15); assert.ok(v.i.tilt > .02); });
test('let go, it stays a moment, then comes back without a jump', () => { const v = view(), t = v.run(.5, 1), at = v.i.turn; const after = v.run(1, 0); assert.ok(after.at(-1) >= at * .95, 'stays'); const back = v.run(3.5, 0); assert.ok(Math.abs(back.at(-1)) < .02, `${back.at(-1)}`); assert.ok(jerk([...t, ...after, ...back]) < .02, jerk([...t, ...after, ...back])); });
test('it stays for good when asked to', () => { const v = view({ back: 2 }); v.run(.5, 1); const at = v.i.turn; assert.ok(v.run(9, 0).at(-1) >= at * .95 && at > .5); });
test('a drag arrives whole, a moment later', () => { const v = view(); v.i.swing(100, 0); const t = v.run(.4); assert.ok(t[0] < t.at(-1) * .5); const whole = 100 * 3.4 / 700; assert.ok(Math.abs(t.at(-1) - whole) < .01, `${t.at(-1)} ${whole}`); });
test('the same at any frame rate', () => { const [a, b] = [60, 144].map(hz => view().run(.7, 1, 0, hz).at(-1)); assert.ok(Math.abs(a - b) < .06, `${a} ${b}`); });
test('three speeds', () => { const [a, b, c] = [0, 1, 2].map(sense => view({ sense }).run(.4, 1).at(-1)); assert.ok(a < b && b < c); });
