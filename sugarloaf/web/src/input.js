// Keyboard, touch and controller, read as one.
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'b', ShiftRight: 'b', KeyE: 'x', KeyF: 'f', KeyJ: 1, KeyK: 2, KeyL: 3, KeyU: 4, KeyI: 5, KeyO: 6 }, DIGIT = /^(?:Digit|Numpad)([1-4])$/;
export const GUIDE = {
  Keyboard: { Steer: 'A D or ← →', 'Tuck, or skate uphill': 'W or ↑', 'Slow, stop': 'S or ↓', Jump: 'Hold Space, let go', 'Spin, flip': 'A D W S while holding Space', Grab: 'J K L U I O', Boost: 'E', 'Get off': 'Stop, then hold S', 'Look around': 'Drag, or two fingers', 'Change view': 'V', 'Trail map': 'M', 'Mini map': 'H', Restart: 'R', Pause: 'Esc' },
  Controller: { Steer: 'Left stick', 'Tuck, or skate uphill': 'Stick up', 'Slow, stop': 'Stick down', Jump: 'Hold A / ✕, let go', 'Spin, flip': 'Left stick while holding A / ✕', 'Stop left, right': 'Left trigger, right trigger', Grab: 'X Y B, with LB / L1 for more', Boost: 'RB / R1', 'Get off': 'Stop, then hold stick down', 'Look around': 'Right stick', 'Change view': 'Click right stick', 'Trail map': 'View / Create', 'Mini map': 'Click left stick', 'Restart a timed run': 'View / Create', Pause: 'Menu / Options' },
  Nintendo: { Steer: 'Left stick', 'Tuck, or skate uphill': 'Stick up', 'Slow, stop': 'Stick down', Jump: 'Hold B, let go', 'Spin, flip': 'Left stick while holding B', 'Stop left, right': 'ZL, ZR', Grab: 'Y X A, with L for more', Boost: 'R', 'Get off': 'Stop, then hold stick down', 'Look around': 'Right stick', 'Change view': 'Click right stick', 'Trail map': '−', 'Mini map': 'Click left stick', 'Restart a timed run': '−', Pause: '+' },
  Touch: { Steer: 'Left thumb', 'Tuck, or skate uphill': 'Left thumb up', 'Slow, stop': 'Left thumb down', Jump: 'Hold right side, let go', 'Spin, flip': 'Left thumb while holding', Grab: 'Swipe while holding', Boost: 'Button', 'Get off': 'Stop, then keep thumb down', 'Look around': 'Drag, top of screen' },
};
export const WALK = {
  Keyboard: { Walk: 'W A S D', Run: 'Shift', 'Faster lift': 'Hold Shift', 'Talk, use': 'E', Invite: 'G', 'Throw a snowball': 'J', 'Look around': 'Drag, or two fingers', Ride: 'Space', 'Skins on, off': 'T', Lifts: 'C', 'Trail map': 'M', 'Mini map': 'H', Pause: 'Esc' },
  Controller: { Walk: 'Left stick', Run: 'Either trigger', 'Faster lift': 'Hold a trigger', 'Talk, use': 'A / ✕', Invite: 'RB / R1', 'Throw a snowball': 'X / □', 'Look around': 'Right stick', Ride: 'Y / △', 'Skins on, off': 'B / ○, or X / □ when stopped', Lifts: 'LB / L1', 'Trail map': 'View / Create', 'Mini map': 'Click left stick', Pause: 'Menu / Options' },
  Nintendo: { Walk: 'Left stick', Run: 'ZL or ZR', 'Faster lift': 'Hold ZL or ZR', 'Talk, use': 'A', Invite: 'R', 'Throw a snowball': 'Y', 'Look around': 'Right stick', Ride: 'X', 'Skins on, off': 'B, or Y when stopped', Lifts: 'L', 'Trail map': '−', 'Mini map': 'Click left stick', Pause: '+' },
  Touch: { Walk: 'Left thumb', Run: 'Thumb further', 'Look around': 'Drag, right side' },
};
// Nintendo's letters sit the other way round: A is on the right and B at the bottom, X at the top and Y on the left
const NINTENDO = /Vendor: 057e|^0?57e-|Nintendo|Joy-?Con|^Pro Controller|Switch/i, MARKS = { X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', '⧉': '−' };
/** Safari, and everything on an iPhone, gives Nintendo's four buttons by the letters on them, where other browsers give them by where they are. Apple's own names end this way. One Joy-Con alone is held sideways, and is left as it comes. */
const lettered = id => / Extended Gamepad$/.test(id) && NINTENDO.test(id) && !/Joy-?Con \((L|R)\)/i.test(id);
const dead = v => Math.abs(v) < .12 ? 0 : Math.sign(v) * (Math.abs(v) - .12) / .88, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Finer near the middle, more so at speed. `f`: 0 slow, 1 fast
const soft = (x, f) => { const k = .74 - .10 * f; return x * (k + (1 - k) * x * x); };
const clamp = v => Math.max(-1, Math.min(1, v)), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
// Thumb travel for a full turn when slow, how much more when fast, and for a full wind-up
const LONG = 62, MORE = 12, SHORT = 54;
/** Looking round: how far a stick or a drag goes, for each choice of speed, and how many seconds until the view comes back round behind */
const SENSE = [.62, 1, 1.5], BACK = [2, 4, Infinity];
/** Walking: how far over the stick is and which way, never one axis and then the other. `a`: still, `b`: all the way */
const lean = (x, y, a, b) => { const l = Math.hypot(x, y); if (l <= a) return [0, 0]; const k = Math.min(1, .15 + .85 * ((l - a) / (b - a)) ** 1.15); return [x / l * k, y / l * k]; };
// A stick pushed any way at all, not one way or the other: gentle near the middle, for small looks aside, and quick at the rim
const round = (x, y) => { const l = Math.hypot(x, y); if (l < .17) return [0, 0]; const k = Math.min(1, (l - .17) / .79); return [x / l * (.30 * k + .70 * k ** 2.4), y / l * (.30 * k + .70 * k ** 2.4)]; };
export class Input {
  constructor(el, boost) {
    this.keys = new Set(); this.on = {}; this.pad = ''; this.last = matchMedia('(pointer:coarse)').matches ? 'Touch' : 'Keyboard'; this.was = {}; this.stick = null; this.right = new Map(); this.thumb = false; this.drag = null; this.rs = [0, 0]; this.push = [0, 0]; this.walk = this.air = this.stay = false; /* How many things are within reach while riding slowly: those buttons choose them, and do not jump */ this.near = 0; this.mine = {}; this.eta = 9; this.lost = this.fingers = 0; this.sense = 1; this.back = 0; this.clear();
    addEventListener('keydown', e => {
      if (e.target.closest?.('input,dialog') || e.metaKey || e.ctrlKey) return; const k = KEYS[e.code];
      if (k && this.playing) { if (e.target.closest?.('button')) e.target.blur(); this.last = 'Keyboard'; e.preventDefault(); if (k === 'x' && !e.repeat && this.on.act?.(0)) return; if (k === 'f') { if (!e.repeat) this.on.act?.(1); return; } if (k > 0 && this.walk) { if (!e.repeat) this.on.toss?.(); return; } this.keys.add(k); }
      if (this.playing && !e.repeat && DIGIT.test(e.code)) this.on.pick?.(e.code.slice(-1) - 1);
      if (!e.repeat) { if (e.code === 'KeyR') this.on.again?.(); if (e.code === 'KeyV') this.on.view?.(); if (e.code === 'KeyN') this.on.next?.(); if (this.playing && e.code === 'KeyT') this.on.skins?.(); if (this.playing && e.code === 'KeyG') this.on.invite?.(); if (this.playing && e.code === 'KeyQ') this.on.quiet?.(); if (e.code === 'Escape' || e.code === 'KeyP') this.on.pause?.(); if (!this.playing && (e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button')) { this.last = 'Keyboard'; this.on.any?.(); e.preventDefault(); } }
      if (!this.playing && /^Arrow/.test(e.code)) { this.on.nav?.((k === 'r') - (k === 'l'), (k === 'd') - (k === 'u')); e.preventDefault(); }
    });
    addEventListener('keyup', e => this.keys.delete(KEYS[e.code])); for (const n of ['blur', 'orientationchange']) addEventListener(n, () => this.clear());
    // ---- Mouse
    addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.target !== el || e.button || !this.playing) return; e.preventDefault(); this.drag = { id: 'mouse', x: e.clientX, y: e.clientY, far: 0 }; });
    boost.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { this.thumb = 'mouse'; boost.classList.add('held'); } });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && this.drag?.id === 'mouse') this.look(e); });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType !== 'mouse') return; const g = this.drag; if (g?.id === 'mouse') { this.drag = null; if (n === 'pointerup' && g.far < 5 && this.walk) this.on.toss?.(); } if (this.thumb === 'mouse') this.lift('mouse'); });

    // ---- Touch. The phone can take fingers away without saying so, for a pinch or a swipe of its own. But every touch event lists
    // every finger on the glass, so each one starts from that list: whatever is not on it is let go, whatever is new on it is taken up.
    this.boost = boost; const ours = t => t.target === el || boost.contains(t.target);
    // Where a drag looks around instead of steering: the top of the screen. Held sideways that is where a left thumb rests, so less of it there.
    const above = t => t.clientY < (innerWidth > innerHeight && t.clientX < innerWidth * .4 ? Math.min(60, innerHeight * .3) : innerHeight * .3);
    const land = t => {
      const o = { id: t.identifier, x: t.clientX, y: t.clientY, cx: t.clientX, cy: t.clientY }, right = o.x >= innerWidth / 2; this.last = 'Touch';
      if (boost.contains(t.target)) { this.thumb = o.id; boost.classList.add('held'); } else if (!this.drag && (above(t) || this.walk && right)) { this.drag = { ...o, far: 0 }; this.fx = this.fy = 0; }
      else if (right) this.right.set(o.id, { ...o, grab: 0 }); else hold(t);
    };
    // The newest finger on the left steers. One it takes over from waits, and steers again from where it is once the newer one lifts.
    const hold = t => { if (this.stick) this.old.add(this.stick.id); this.old.delete(t.identifier); this.stick = { id: t.identifier, x: t.clientX, y: t.clientY, cx: t.clientX, cy: t.clientY, at: t.clientX, q: 0 }; };
    const touch = e => {
      const down = new Set([...e.touches].map(t => t.identifier)); this.fingers = down.size; if (e.type === 'touchcancel') this.lost++;
      for (const id of [this.stick?.id, this.drag?.id, this.thumb, ...this.right.keys(), ...this.old]) if (typeof id === 'number' && !down.has(id)) this.lift(id);
      if (!this.stick && this.old.size) { const t = [...e.touches].filter(t => this.old.has(t.identifier)).pop(); if (t) hold(t); }
      if (this.playing) for (const t of e.changedTouches) {
        const id = t.identifier, s = this.stick, f = this.right.get(id); if (!down.has(id) || !ours(t) || this.old.has(id)) continue;
        if (this.drag?.id === id) this.look(t); else if (s?.id === id) { s.cx = t.clientX; s.cy = t.clientY; } else if (f) { const x = t.clientX - f.x, y = t.clientY - f.y; f.cx = t.clientX; f.cy = t.clientY; if (Math.hypot(x, y) > 28) f.grab = this.kept = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 2) : y < 0 ? (x > 12 ? 5 : 3) : 4; } else if (this.thumb !== id) land(t);
      }
      // Keep the page still. Buttons need their taps, and panels scroll.
      if (e.cancelable && (ours(e.changedTouches[0] ?? e) || e.type === 'touchmove' && (this.playing || e.touches.length > 1))) e.preventDefault();
    };
    for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(n, touch, { passive: false, capture: true });
    // Safari's own pinch shrinks the page into its tabs, and two thumbs coming together look like one
    for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
    addEventListener('pagehide', () => this.clear()); document.addEventListener('visibilitychange', () => this.clear());
    // Two fingers on a trackpad, without a click
    el.addEventListener('wheel', e => { e.preventDefault(); if (!this.playing || e.ctrlKey) return; const k = e.deltaMode ? 16 : 1; this.swing(e.deltaX * k * .8, e.deltaY * k * .8); }, { passive: false });
    addEventListener('gamepadconnected', e => { this.pad = e.gamepad.id; });
  }
  /** What is being played with, by the names on it */
  get kind() { return this.last === 'Controller' && NINTENDO.test(this.live?.id ?? this.pad) ? 'Nintendo' : this.last; }
  mark(b) { return this.kind === 'Nintendo' ? MARKS[b] ?? b : b; }
  /** What is under the finger goes with it, up and down as much as sideways */
  look(e) { const g = this.drag, x = e.clientX - g.x, y = e.clientY - g.y, t = performance.now(), s = Math.max(.004, (t - (g.t ?? t - 16)) / 1000), k = 1 - Math.exp(-s / .035); g.far += Math.hypot(x, y); this.swing(-x, -y); g.x = e.clientX; g.y = e.clientY; g.t = t; g.vx = (g.vx ?? 0) + (x / s - (g.vx ?? 0)) * k; g.vy = (g.vy ?? 0) + (y / s - (g.vy ?? 0)) * k; }
  /** A finger that leaves the glass still moving lets the view run on a little */
  flick(g) { if (typeof g.id !== 'number' || performance.now() - (g.t ?? 0) > 50) return; const k = -.5 * this.reach; this.fx = Math.max(-4, Math.min(4, g.vx * k)); this.fy = Math.max(-2.5, Math.min(2.5, g.vy * k * .8)); }
  /** One finger, or the mouse button, is no longer down */
  lift(id) { if (this.stick?.id === id) this.stick = null; if (this.drag?.id === id) { this.flick(this.drag); this.drag = null; } this.right.delete(id); this.old.delete(id); if (this.thumb === id) { this.thumb = false; this.boost?.classList.remove('held'); } }
  clear() { this.fx = this.fy = this.py = 0; this.old = new Set(); this.boost?.classList.remove('held'); this.drag = null; this.turn = this.tilt = this.held = this.dx = this.dy = this.wx = this.wy = this.home = 0; this.rs = [0, 0]; this.keys.clear(); this.stick = null; this.right.clear(); this.thumb = false; this.kx = this.ky = this.tx = this.ty = this.px = this.kept = this.flown = 0; this.winding = this.tall = false; this.looked = 0; }
  get reach() { return 3.4 / Math.min(innerWidth, 700) * SENSE[this.sense]; }
  swing(x, y) { const k = this.reach; this.dx += x * k; this.dy += y * k * .8; this.looked = performance.now(); }
  /** Being turned right now, or only just let go */
  get looking() { return this.held > 0 || !!this.drag; }
  /** Where the player is looking: turn in radians, tilt -1 (up) to 1 (from above). The stick sets how fast the view goes round, not where it ends up, and a drag is followed a moment behind the hand, so neither ever jerks.
   * It stays where it was put for a while and then comes back round, slowly at first, unless they have stopped to look or have asked it not to. */
  gaze(dt) {
    const [x, y] = this.rs, ease = s => 1 - Math.exp(-dt / s), k = SENSE[this.sense], gone = Math.exp(-dt / .14), run = .14 * (1 - gone), sx = this.dx * ease(.04), sy = this.dy * ease(.04), px = sx + this.fx * run, py = sy + this.fy * run; this.dx -= sx; this.dy -= sy; this.fx *= gone; this.fy *= gone;
    this.wx += (x * 3.3 * k - this.wx) * ease(x ? .09 : .07); this.wy += (y * 1.9 * k - this.wy) * ease(y ? .09 : .07); this.turn = wrap(this.turn + this.wx * dt + px); this.tilt = clamp(this.tilt + this.wy * dt + py);
    if (x || y || Math.abs(px) + Math.abs(py) > 2e-4) this.looked = performance.now(); if (x || y || this.drag || Math.abs(this.dx) + Math.abs(this.dy) > .004) { this.held = this.stay ? .5 : BACK[this.back]; this.home = 0; } else if (this.stay) { this.held = .5; this.home = 0; }
    else if ((this.held -= dt) < 0) { this.home = Math.min(1, this.home + dt); const h = ease(.38) * this.home * this.home; this.turn -= this.turn * h; this.tilt -= this.tilt * h; }
  }
  /** The thumb as a stick. Riding: steady for a still hand, quick for a quick one, up and down only when meant. Winding up or in the air: short, from wherever it was. */
  touch(dt, trick) {
    const s = this.stick, ease = t => 1 - Math.exp(-dt / t), f = this.pace, long = this.walk ? 104 : LONG + MORE * f; let x = 0, y = 0, quick = 0;
    const follow = (c, a, l) => Math.abs(c - a) > l ? c - Math.sign(c - a) * l : a; // the centre follows a thumb that wanders
    if (s) {
      if (dt > 0) { const v = (s.cx - s.at) / dt; s.at = s.cx; s.q += (v - s.q) * ease(.03); quick = smooth(250, 900, Math.abs(s.q)); if (!trick && !this.walk && (s.cx - s.x) * s.q < 0) s.x -= v * dt * .8 * quick; } // coming back fast, the centre comes to meet it
      if (this.walk) { const a = s.cx - s.x, b = s.cy - s.y, l = Math.hypot(a, b); if (l > long) { s.x = s.cx - a / l * long; s.y = s.cy - b / l * long; } } else { s.x = follow(s.cx, s.x, long); s.y = follow(s.cy, s.y, long); } const dx = s.cx - s.x, dy = s.cy - s.y;
      if (trick && (!this.winding || s.ox === undefined)) { s.ox = s.cx; s.oy = s.cy; } this.winding = trick; // also for a thumb that lands part way through a jump
      this.run = this.walk && Math.hypot(dx, dy) > 90; if (this.walk) [x, y] = lean(dx, dy, 7, 58); else if (trick) { s.ox = follow(s.cx, s.ox, SHORT); s.oy = follow(s.cy, s.oy, SHORT); x = (s.cx - s.ox) / SHORT; y = (s.cy - s.oy) / SHORT; } else {
        x = soft(clamp(dx / long), f); const a = Math.abs(dx), b = Math.abs(dy); this.tall = this.tall ? b > 14 && b > a * .5 : b > 28 && b > a * 1.1; if (this.tall) y = Math.sign(dy) * clamp((b - 10) / 38); }
    } else { this.winding = trick; this.tall = this.run = false; }
    const t = trick || this.walk ? .045 : (.045 + .015 * f) * (1 - .75 * quick); this.tx += (x - this.tx) * ease(s ? t : .07); this.ty += (y - this.ty) * ease(.045); if (!isFinite(this.tx + this.ty)) this.tx = this.ty = 0; if (Math.abs(this.tx) < .004) this.tx = 0; if (Math.abs(this.ty) < .004) this.ty = 0;
  }
  read(dt) {
    this.pace = smooth(6, 30, this.speed || 0);
    const k = c => this.keys.has(c) ? 1 : 0, ease = t => 1 - Math.exp(-dt / t), i = { steer: 0, pitch: k('d') - k('u'), jump: k('j'), brake: k('b'), edge: 0, boost: k('x'), grab: [1, 2, 3, 4, 5, 6].find(n => this.keys.has(n)) || 0 }, f = [...this.right.values()];
    if (f.length && !this.walk) i.jump = 1; if (this.thumb !== false) i.boost = 1;
    // Keys are all or nothing, so ease them into something like a thumb: gently into a turn, sooner out of it
    const trick = this.air || i.jump > 0, x = k('r') - k('l'); this.kx += (x - this.kx) * ease(trick || this.walk ? .05 : x && Math.abs(x) >= Math.abs(this.kx) && x * this.kx >= 0 ? .13 + .05 * this.pace : .09); i.steer = Math.abs(this.kx) < .01 ? 0 : this.kx; if (this.walk) { this.ky += (i.pitch - this.ky) * ease(.05); i.pitch = Math.abs(this.ky) < .01 ? 0 : this.ky; } else this.ky = 0;
    this.touch(dt, trick); if (this.run) i.boost = 1; if (this.tx || this.ty) { if (this.tx) i.steer = this.tx; if (this.ty) i.pitch = this.ty; }
    // A grab chosen before letting go is carried through the jump, until it is time to land
    if (f.at(-1)?.grab && this.air) i.grab = f.at(-1).grab; else if (this.kept) { if (this.air) { this.flown = 1; if (this.eta > .32) i.grab = this.kept; else this.kept = 0; } else if (this.flown || !f.length && (this.idle = (this.idle || 0) + dt) > .5) this.kept = this.flown = this.idle = 0; if (f.length) this.idle = 0; }
    let pads = []; try { pads = [...navigator.getGamepads?.() || []].filter(Boolean); this.barred = ''; } catch (e) { this.barred = e.name; }
    this.pad = pads[0]?.id || ''; this.rs = [0, 0]; this.push = [0, 0]; this.pull = 0; /* the triggers: -1 left, 1 right */ let px = 0, py = 0;
    for (const p of pads) {
      const swap = lettered(p.id), b = n => { const q = p.buttons[swap && n < 4 ? n ^ 1 : n]; return q?.value || (q?.pressed ? 1 : 0); }, [ax, ay] = this.walk ? lean(p.axes[0] || 0, p.axes[1] || 0, .14, .94) : [dead(p.axes[0] || 0), dead(p.axes[1] || 0)], x = clamp(ax + b(15) - b(14)), y = clamp(ay + b(13) - b(12));
      if (x || y || p.buttons.some(q => q.pressed)) { this.last = 'Controller'; this.live = p; }
      const [u, w] = round(p.axes[2] || 0, p.axes[3] || 0); if (u || w) { this.rs = [u, w]; this.last = 'Controller'; this.live = p; }
      if (x) px = x; if (y) { py = y; if (!this.walk) i.pitch = y; } if (x || y || u || w) this.push = [x || u, y || w];  { const l = b(6), r = b(7); if (l || r) this.pull = r - l; i.brake = Math.max(i.brake, l, r); if (Math.abs(r - l) > .06) i.edge = Math.sign(r - l); } const g = this.walk ? 0 : b(2) > .5 ? 1 : b(3) > .5 ? 2 : b(1) > .5 ? 5 : 0; if (g) i.grab = b(4) > .5 || b(5) > .5 ? { 1: 3, 2: 4, 5: 6 }[g] : g;
      const [yes, no] = NINTENDO.test(p.id) ? [1, 0] : [0, 1], hit = (id, v, f, ...a) => { id = p.index + '/' + id; if (v && !this.was[id]) this.on[f]?.(...a); this.was[id] = v; }; const mine = (n, id) => { const v = b(n) > .5; if (!v) this.mine[n] = false; else if (!this.was[p.index + '/' + id]) this.mine[n] = this.playing && !this.walk && this.near > id; return this.mine[n]; }, first = mine(yes, 0), second = mine(no, 1); i.jump = Math.max(i.jump, this.walk ? b(3) : this.mine[0] ? 0 : b(0)); if (this.mine[1] && i.grab === 5) i.grab = 0; hit(0, b(yes) > .5, this.playing && (this.walk || first) ? 'act' : 'press', 0); hit(2, b(2) > .5 && this.walk, 'toss'); hit('s', b(2) > .5 && this.playing && this.stay && !this.walk, 'skins'); hit(1, b(no) > .5, this.playing && (this.walk || second) ? 'act' : 'back', 1); hit('m', b(3) > .5 && !this.playing, 'show'); hit('y', b(2) > .5 && !this.playing, 'here'); hit(9, b(9) > .5, 'pause'); hit(8, b(8) > .5, 'chart'); hit(4, b(4) > .5 && this.over, 'next'); { const id = p.index + '/5', v = b(5) > .5; if (v && !this.was[id]) this.taken = this.playing && (this.walk || this.stay || this.near > 0) && !!this.on.invite?.(); this.was[id] = v; if (v && !this.walk && !g && !this.taken) i.boost = 1; } // R asks someone along if there is anyone to ask, picks a grab with another button, and otherwise is boost
      hit(10, b(10) > .5, 'mini'); hit(11, b(11) > .5, 'view'); hit('l', x < -.6, 'nav', -1, 0); hit('r', x > .6, 'nav', 1, 0); hit('u', y < -.6, 'nav', 0, -1); hit('d', y > .6, 'nav', 0, 1);
    }
    const quick = this.air || i.jump > 0 || this.walk; this.px += ((quick ? px : soft(px, this.pace)) - this.px) * ease(quick ? .03 : .045); if (Math.abs(this.px) > .01) i.steer = this.px; this.py += (py - this.py) * ease(.03); if (this.walk) { if (Math.abs(this.py) > .01) i.pitch = this.py; i.boost = Math.max(i.boost, i.brake); i.brake = i.edge = 0; }
    this.pushed = !!(i.steer || i.pitch || i.jump || this.rs[0] || this.rs[1]); return i;
  }
  rumble(strong, weak, ms) { if (this.last !== 'Controller') return; try { this.live?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch {} }
}
