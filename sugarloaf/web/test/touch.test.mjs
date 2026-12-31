// Fingers on the glass, in the orders that have gone wrong. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict';
const L = {}, on = (n, f) => (L[n] ??= []).push(f), W = 844, H = 390;
Object.assign(globalThis, { addEventListener: on, matchMedia: () => ({ matches: true }), innerWidth: W, innerHeight: H, document: { addEventListener: on } }); Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [] }, configurable: true });
const { Input } = await import('../src/input.js');

function phone() {
  for (const k in L) delete L[k]; const el = { addEventListener() {} }, button = { addEventListener() {}, classList: { add() {}, remove() {} }, contains: t => t === button }, i = new Input(el, button), down = new Map(); i.playing = true; i.speed = 15;
  const send = (type, ids) => { const all = [...down.values()], e = { type, touches: all.filter(t => !t.up), changedTouches: ids.map(n => down.get(n)), target: el, cancelable: true, preventDefault() {} }; for (const f of L[type]) f(e); };
  return { i, put(id, x, y, target = el) { down.set(id, { identifier: id, clientX: x, clientY: y, target }); send('touchstart', [id]); }, move(id, x, y = 300) { Object.assign(down.get(id), { clientX: x, clientY: y }); send('touchmove', [id]); }, lift(id, type = 'touchend') { down.get(id).up = true; send(type, [id]); down.delete(id); }, vanish(id) { down.delete(id); }, run(n = 60) { let r; for (let k = 0; k < n; k++) r = i.read(1 / 60); return r; } };
}
const right = r => assert.ok(r.steer > .8, `steer ${r.steer}`), straight = r => assert.ok(Math.abs(r.steer) < .05, `steer ${r.steer}`);

test('a left thumb that lands while a jump is held steers', () => { const p = phone(); p.put(2, 700, 300); p.run(10); p.put(1, 200, 300); p.run(5); assert.ok(isFinite(p.i.tx)); p.lift(2); p.move(1, 270); right(p.run()); });
test('the same in the air', () => { const p = phone(); p.i.air = true; p.run(5); p.put(1, 200, 300); p.run(5); p.i.air = false; p.move(1, 270); right(p.run()); });
test('fingers the phone cancels are let go, and the next one steers', () => { const p = phone(); p.put(1, 200, 300); p.put(2, 700, 300); p.move(1, 270); assert.equal(p.run().jump, 1); p.lift(1, 'touchcancel'); p.lift(2, 'touchcancel'); const r = p.run(); straight(r); assert.equal(r.jump, 0); p.put(3, 150, 300); p.move(3, 220); right(p.run()); });
test('fingers that vanish without a word are let go at the next touch', () => { const p = phone(); p.put(1, 200, 300); p.put(2, 700, 300); p.run(5); p.vanish(1); p.vanish(2); p.put(3, 150, 300); p.move(3, 220); const r = p.run(); right(r); assert.equal(r.jump, 0); });
test('a second finger on the left takes over, then gives back', () => { const p = phone(); p.put(1, 200, 300); p.move(1, 270); right(p.run()); p.put(2, 120, 320); straight(p.run()); p.lift(2); p.run(5); p.move(1, 340); right(p.run()); });
test('a jump is held until the last right finger lifts', () => { const p = phone(); p.put(1, 700, 300); p.put(2, 760, 300); p.lift(1); assert.equal(p.run(2).jump, 1); p.lift(2); assert.equal(p.run(2).jump, 0); });
test('no order of touches leaves steering stuck', () => {
  let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 400; round++) { const p = phone(); let id = 0; const live = [];
    for (let k = 0; k < 30; k++) { const a = rnd(6); if (a < 2 && live.length < 4) { p.put(++id, rnd(W), rnd(H)); live.push(id); } else if (live.length && a === 2) p.lift(live.splice(rnd(live.length), 1)[0], rnd(2) ? 'touchend' : 'touchcancel'); else if (live.length && a === 3) p.vanish(live.splice(rnd(live.length), 1)[0]); else if (live.length) p.move(live[rnd(live.length)], rnd(W), rnd(H)); p.i.air = rnd(3) === 0; p.run(1 + rnd(12)); }
    p.i.air = false; for (const n of live) p.vanish(n); p.put(++id, 200, 300); p.move(id, 270); right(p.run()); p.lift(id); const r = p.run(); straight(r); assert.equal(r.jump, 0); }
});
