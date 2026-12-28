// Keyboard, touch and controller, read as one.
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'b', ShiftRight: 'b', KeyE: 'x', KeyF: 'f', KeyJ: 1, KeyK: 2, KeyL: 3, KeyU: 4, KeyI: 5, KeyO: 6 };
export const GUIDE = {
  Keyboard: { Steer: 'A D or ← →', 'Tuck for speed': 'W or ↑', 'Slow, stop': 'S or ↓', Jump: 'Hold Space, let go', 'Spin, flip': 'A D W S while holding Space', Grab: 'J K L U I O', Boost: 'E', 'Get off': 'Stop, then hold S', 'Look around': 'Drag, or two fingers', 'Change view': 'V', Restart: 'R', Pause: 'Esc' },
  Controller: { Steer: 'Left stick', 'Tuck for speed': 'Stick up', 'Slow, stop': 'Stick down', Jump: 'Hold A / ✕, let go', 'Spin, flip': 'Left stick while holding A / ✕', Grab: 'X Y B, with LB / L1 for more', Boost: 'Right trigger', 'Get off': 'Stop, then hold stick down', 'Look around': 'Right stick', 'Change view': 'Click right stick', Restart: 'View / Create', Pause: 'Menu / Options' },
  Touch: { Steer: 'Left thumb', 'Tuck for speed': 'Left thumb up', 'Slow, stop': 'Left thumb down', Jump: 'Hold right side, let go', 'Spin, flip': 'Left thumb while holding', Grab: 'Swipe while holding', Boost: 'Button', 'Get off': 'Stop, then keep thumb down', 'Look around': 'Drag, top of screen' },
};
export const WALK = {
  Keyboard: { Walk: 'W A S D', Run: 'Shift', 'Talk, use': 'E', 'Throw a snowball': 'J', 'Look around': 'Drag, or two fingers', Ride: 'Space', Pause: 'Esc' },
  Controller: { Walk: 'Left stick', Run: 'Right trigger', 'Talk, use': 'A / ✕', 'Throw a snowball': 'X / □', 'Look around': 'Right stick', Ride: 'Y / △', Pause: 'Menu / Options' },
  Touch: { Walk: 'Left thumb', Run: 'Thumb further', 'Look around': 'Drag, right side' },
};
const dead = v => Math.abs(v) < .12 ? 0 : Math.sign(v) * (Math.abs(v) - .12) / .88, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Finer near the middle, more so at speed. `f`: 0 slow, 1 fast
const soft = (x, f) => { const k = .74 - .10 * f; return x * (k + (1 - k) * x * x); };
const clamp = v => Math.max(-1, Math.min(1, v)), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
// Thumb travel for a full turn when slow, how much more when fast, and for a full wind-up
const LONG = 62, MORE = 12, SHORT = 54;
export class Input {
  constructor(el, boost) {
    this.keys = new Set(); this.on = {}; this.pad = ''; this.last = matchMedia('(pointer:coarse)').matches ? 'Touch' : 'Keyboard'; this.was = {}; this.stick = null; this.right = new Map(); this.thumb = false; this.drag = null; this.rs = [0, 0]; this.walk = this.air = this.stay = false; this.eta = 9; this.clear();
    addEventListener('keydown', e => {
      if (e.target.closest?.('input,dialog') || e.metaKey || e.ctrlKey) return; const k = KEYS[e.code];
      if (k && this.playing) { if (e.target.closest?.('button')) e.target.blur(); this.last = 'Keyboard'; e.preventDefault(); if (k === 'x' && !e.repeat && this.on.act?.(0)) return; if (k === 'f') { if (!e.repeat) this.on.act?.(1); return; } if (k > 0 && this.walk) { if (!e.repeat) this.on.toss?.(); return; } this.keys.add(k); }
      if (!e.repeat) { if (e.code === 'KeyR') this.on.again?.(); if (e.code === 'KeyV') this.on.view?.(); if (e.code === 'KeyN') this.on.next?.(); if (e.code === 'Escape' || e.code === 'KeyP') this.on.pause?.(); if (!this.playing && (e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button')) { this.last = 'Keyboard'; this.on.any?.(); e.preventDefault(); } }
      if (!this.playing && /^Arrow/.test(e.code)) { this.on.nav?.((k === 'r') - (k === 'l'), (k === 'd') - (k === 'u')); e.preventDefault(); }
    });
    addEventListener('keyup', e => this.keys.delete(KEYS[e.code])); for (const n of ['blur', 'orientationchange']) addEventListener(n, () => this.clear());
    const grip = e => { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, at: e.clientX, q: 0 }; };
    // Where a drag looks around instead of steering: the top of the screen. Held sideways that is where a left thumb rests, so less of it there.
    const above = e => e.clientY < (innerWidth > innerHeight && e.clientX < innerWidth * .4 ? Math.min(60, innerHeight * .3) : innerHeight * .3);
    const down = e => { const mouse = e.pointerType === 'mouse'; if (mouse && (e.button || !this.playing)) return; e.preventDefault(); if (!mouse) this.last = 'Touch';
      if (mouse || (above(e) && !this.drag) || (this.walk && e.clientX >= innerWidth / 2 && !this.drag)) { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, far: 0, mouse }; return; }
      // The newest touch on the left always steers
      if (e.clientX < innerWidth / 2) grip(e); else this.right.set(e.pointerId, { x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, grab: 0 }); };
    const move = e => {
      const g = this.drag; if (g?.id === e.pointerId) { const x = e.clientX - g.x, y = e.clientY - g.y; g.far += Math.hypot(x, y); this.swing(-x, y); g.x = g.cx = e.clientX; g.y = g.cy = e.clientY; return; }
      const s = this.stick, f = this.right.get(e.pointerId); if (f) { const x = e.clientX - f.x, y = e.clientY - f.y; f.cx = e.clientX; f.cy = e.clientY; if (Math.hypot(x, y) > 28) f.grab = this.kept = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 2) : y < 0 ? (x > 12 ? 5 : 3) : 4; } if (s?.id === e.pointerId) { s.cx = e.clientX; s.cy = e.clientY; return; }
      // A thumb that was already down when its hold was lost takes the steering up again
      if (!s && !f && e.pointerType === 'touch' && e.target === el && this.playing && e.clientX < innerWidth / 2 && !above(e)) grip(e);
    };
    const up = e => { const g = this.drag; if (g?.id === e.pointerId) { this.drag = null; if (g.mouse && g.far < 5 && this.walk) this.on.toss?.(); } if (this.stick?.id === e.pointerId) this.stick = null; this.right.delete(e.pointerId); if (this.thumb === e.pointerId) { this.thumb = false; boost.classList.remove('held'); } };
    el.addEventListener('pointerdown', down); boost.addEventListener('pointerdown', e => { e.preventDefault(); this.last = 'Touch'; this.thumb = e.pointerId; boost.classList.add('held'); }); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // A lift can go unreported. Touch events list every finger still down, so forget any that are not there.
    const count = e => {
      const down = [...e.touches], there = o => { let k = -1, least = 70; down.forEach((t, i) => { const l = Math.hypot(t.clientX - o.cx, t.clientY - o.cy); if (l < least) { least = l; k = i; } }); if (k >= 0) down.splice(k, 1); return k >= 0; };
      if (this.stick && !there(this.stick)) this.stick = null; for (const [id, o] of this.right) if (!there(o)) this.right.delete(id); if (this.drag && !this.drag.mouse && !there(this.drag)) this.drag = null; if (this.thumb !== false && !e.touches.length) { this.thumb = false; boost.classList.remove('held'); }
    };
    for (const n of ['touchstart', 'touchend', 'touchcancel']) addEventListener(n, count, { passive: true });
    // Two fingers on a trackpad, without a click
    el.addEventListener('wheel', e => { e.preventDefault(); if (!this.playing || e.ctrlKey) return; const k = e.deltaMode ? 16 : 1; this.swing(e.deltaX * k * .8, -e.deltaY * k * .8); this.held = .7; }, { passive: false });
    for (const x of [el, boost]) for (const n of ['touchstart', 'touchmove']) x.addEventListener(n, e => e.preventDefault(), { passive: false });
    addEventListener('gamepadconnected', e => { this.pad = e.gamepad.id; });
  }
  clear() { this.drag = null; this.turn = this.tilt = this.held = 0; this.rs = [0, 0]; this.keys.clear(); this.stick = null; this.right.clear(); this.thumb = false; this.kx = this.ky = this.tx = this.ty = this.px = this.kept = this.flown = 0; this.winding = this.tall = false; this.looked = 0; }
  swing(x, y) { const k = 3.4 / Math.min(innerWidth, 700); this.turn = wrap(this.turn + x * k); this.tilt = clamp(this.tilt + y * k * .8); this.looked = performance.now(); }
  /** Where the player is looking: turn in radians, tilt -1 (up) to 1 (from above). Lets go by itself soon after they do, unless they have stopped to look. */
  gaze(dt) {
    const [x, y] = this.rs, ease = s => 1 - Math.exp(-dt / s); if (x || y) this.looked = performance.now();
    if (this.stay) { this.turn += x * 2.3 * dt; this.tilt = clamp(this.tilt + y * 1.5 * dt); this.held = .5; return; }
    if (x || y) { this.turn += wrap(x * 2.6 - this.turn) * ease(.10); this.tilt += (y - this.tilt) * ease(.10); this.held = 0; } else if (this.drag) this.held = .5; else if ((this.held -= dt) < 0) { this.turn -= this.turn * ease(.22); this.tilt -= this.tilt * ease(.22); }
  }
  /** The thumb as a stick. Riding: steady for a still hand, quick for a quick one, up and down only when meant. Winding up or in the air: short, from wherever it was. */
  touch(dt, trick) {
    const s = this.stick, ease = t => 1 - Math.exp(-dt / t), f = this.pace, long = this.walk ? 104 : LONG + MORE * f; let x = 0, y = 0, quick = 0;
    const follow = (c, a, l) => Math.abs(c - a) > l ? c - Math.sign(c - a) * l : a; // the centre follows a thumb that wanders
    if (s) {
      if (dt > 0) { const v = (s.cx - s.at) / dt; s.at = s.cx; s.q += (v - s.q) * ease(.03); quick = smooth(250, 900, Math.abs(s.q)); if (!trick && !this.walk && (s.cx - s.x) * s.q < 0) s.x -= v * dt * .8 * quick; } // coming back fast, the centre comes to meet it
      s.x = follow(s.cx, s.x, long); s.y = follow(s.cy, s.y, long); const dx = s.cx - s.x, dy = s.cy - s.y;
      if (trick && !this.winding) { s.ox = s.cx; s.oy = s.cy; } this.winding = trick;
      this.run = this.walk && Math.hypot(dx, dy) > 90; if (this.walk) { x = clamp(dx / 60); y = clamp(dy / 60); } else if (trick) { s.ox = follow(s.cx, s.ox, SHORT); s.oy = follow(s.cy, s.oy, SHORT); x = (s.cx - s.ox) / SHORT; y = (s.cy - s.oy) / SHORT; } else {
        x = soft(clamp(dx / long), f); const a = Math.abs(dx), b = Math.abs(dy); this.tall = this.tall ? b > 14 && b > a * .5 : b > 28 && b > a * 1.1; if (this.tall) y = Math.sign(dy) * clamp((b - 10) / 38); }
    } else { this.winding = trick; this.tall = this.run = false; }
    const t = trick || this.walk ? .045 : (.045 + .015 * f) * (1 - .75 * quick); this.tx += (x - this.tx) * ease(s ? t : .07); this.ty += (y - this.ty) * ease(.045); if (Math.abs(this.tx) < .004) this.tx = 0; if (Math.abs(this.ty) < .004) this.ty = 0;
  }
  read(dt) {
    this.pace = smooth(6, 30, this.speed || 0);
    const k = c => this.keys.has(c) ? 1 : 0, ease = t => 1 - Math.exp(-dt / t), i = { steer: 0, pitch: k('d') - k('u'), jump: k('j'), brake: k('b'), boost: k('x'), grab: [1, 2, 3, 4, 5, 6].find(n => this.keys.has(n)) || 0 }, f = [...this.right.values()];
    if (f.length > 1) i.brake = 1; else if (f.length && !this.walk) i.jump = 1; if (this.thumb !== false) i.boost = 1;
    // Keys are all or nothing, so ease them into something like a thumb: gently into a turn, sooner out of it
    const trick = this.air || i.jump > 0, x = k('r') - k('l'); this.kx += (x - this.kx) * ease(trick || this.walk ? .05 : x && Math.abs(x) >= Math.abs(this.kx) && x * this.kx >= 0 ? .13 + .05 * this.pace : .09); i.steer = Math.abs(this.kx) < .01 ? 0 : this.kx;
    this.touch(dt, trick); if (this.run) i.boost = 1; if (this.tx || this.ty) { if (this.tx) i.steer = this.tx; if (this.ty) i.pitch = this.ty; }
    // A grab chosen before letting go is carried through the jump, until it is time to land
    if (f[0]?.grab && this.air) i.grab = f[0].grab; else if (this.kept) { if (this.air) { this.flown = 1; if (this.eta > .32) i.grab = this.kept; else this.kept = 0; } else if (this.flown || !f.length && (this.idle = (this.idle || 0) + dt) > .5) this.kept = this.flown = this.idle = 0; if (f.length) this.idle = 0; }
    let pads = []; try { pads = [...navigator.getGamepads?.() || []].filter(Boolean); this.barred = ''; } catch (e) { this.barred = e.name; }
    this.pad = pads[0]?.id || ''; this.rs = [0, 0]; let px = 0;
    for (const p of pads) {
      const b = n => p.buttons[n]?.value || (p.buttons[n]?.pressed ? 1 : 0), x = clamp(dead(p.axes[0] || 0) + b(15) - b(14)), y = clamp(dead(p.axes[1] || 0) + b(13) - b(12));
      if (x || y || p.buttons.some(q => q.pressed)) { this.last = 'Controller'; this.live = p; }
      const u = dead(p.axes[2] || 0), w = dead(p.axes[3] || 0); if (u || w) { this.rs = [u, w]; this.last = 'Controller'; this.live = p; }
      if (x) px = x; if (y) i.pitch = y; i.jump = Math.max(i.jump, this.walk ? b(3) : b(0)); i.brake = Math.max(i.brake, b(6)); i.boost = Math.max(i.boost, b(7)); const g = this.walk ? 0 : b(2) > .5 ? 1 : b(3) > .5 ? 2 : b(1) > .5 ? 5 : 0; if (g) i.grab = b(4) > .5 || b(5) > .5 ? { 1: 3, 2: 4, 5: 6 }[g] : g;
      const hit = (id, v, f, ...a) => { id = p.index + '/' + id; if (v && !this.was[id]) this.on[f]?.(...a); this.was[id] = v; }; hit(0, b(0) > .5, this.playing && this.walk ? 'act' : 'press', 0); hit(2, b(2) > .5 && this.walk, 'toss'); hit(1, b(1) > .5, this.playing && this.walk ? 'act' : 'back', 1); hit(9, b(9) > .5, 'pause'); hit(8, b(8) > .5, 'again'); hit(4, b(4) > .5 && this.over, 'next'); hit(11, b(11) > .5, 'view'); hit('l', x < -.6, 'nav', -1, 0); hit('r', x > .6, 'nav', 1, 0); hit('u', y < -.6, 'nav', 0, -1); hit('d', y > .6, 'nav', 0, 1);
    }
    const quick = this.air || i.jump > 0 || this.walk; this.px += ((quick ? px : soft(px, this.pace)) - this.px) * ease(quick ? .03 : .045); if (Math.abs(this.px) > .01) i.steer = this.px; if (this.walk) { i.boost = Math.max(i.boost, i.brake); i.brake = 0; }
    return i;
  }
  rumble(strong, weak, ms) { if (this.last !== 'Controller') return; try { this.live?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch {} }
}
