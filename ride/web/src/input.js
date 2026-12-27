// Keyboard, touch and controller, read as one.
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'b', ShiftRight: 'b', KeyE: 'x', KeyJ: 1, KeyK: 2, KeyL: 3, KeyU: 4, KeyI: 5, KeyO: 6 };
export const GUIDE = { Keyboard: { Steer: 'A D or ← →', Flip: 'W S or ↑ ↓', Jump: 'Hold and release Space', Grab: 'J K L U I O', Boost: 'E', Brake: 'Shift', 'Look around': 'Drag with the mouse', 'Change view': 'V', Restart: 'R', Pause: 'Esc' }, Controller: { 'Steer, spin, flip': 'Left stick', Jump: 'Hold and release A / ✕', Grab: 'X Y B, with LB / L1 for more', Boost: 'Right trigger', Brake: 'Left trigger', 'Look around': 'Right stick', 'Change view': 'Click right stick', Restart: 'View / Create', Pause: 'Menu / Options' }, Touch: { 'Steer, spin, flip': 'Left thumb', Jump: 'Hold and release, right side', Grab: 'Swipe and hold, right side', Boost: 'Button', Brake: 'Two fingers, right side', 'Look around': 'Drag, top of screen' } };
const dead = v => Math.abs(v) < .14 ? 0 : Math.sign(v) * (Math.abs(v) - .14) / .86;
const clamp = v => Math.max(-1, Math.min(1, v)), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
export class Input {
  constructor(el, boost) {
    this.keys = new Set(); this.on = {}; this.pad = ''; this.last = matchMedia('(pointer:coarse)').matches ? 'Touch' : 'Keyboard'; this.was = {}; this.steer = this.pitch = 0; this.stick = null; this.right = new Map(); this.thumb = false; this.drag = null; this.turn = this.tilt = this.held = 0; this.rs = [0, 0];
    addEventListener('keydown', e => { if (e.target.closest?.('input,dialog') || e.metaKey || e.ctrlKey) return; const k = KEYS[e.code]; if (k && this.playing) { if (e.target.closest?.('button')) e.target.blur(); this.keys.add(k); this.last = 'Keyboard'; e.preventDefault(); } if (!e.repeat) { if (e.code === 'KeyR') this.on.again?.(); if (e.code === 'KeyV') this.on.view?.(); if (e.code === 'Escape' || e.code === 'KeyP') this.on.pause?.(); } if (!this.playing && /^Arrow/.test(e.code)) { this.on.nav?.((k === 'r') - (k === 'l'), (k === 'd') - (k === 'u')); e.preventDefault(); } });
    addEventListener('keyup', e => this.keys.delete(KEYS[e.code])); addEventListener('blur', () => this.clear());
    const down = e => { const mouse = e.pointerType === 'mouse'; if (mouse && (e.button || !this.playing)) return; e.preventDefault(); if (!mouse) this.last = 'Touch';
      if (mouse || (e.clientY < innerHeight * .3 && !this.drag)) { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
      if (e.clientX < innerWidth / 2 && !this.stick) this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; else this.right.set(e.pointerId, { x: e.clientX, y: e.clientY, grab: 0 }); };
    const move = e => {
      const g = this.drag; if (g?.id === e.pointerId) { const k = 3.4 / Math.min(innerWidth, 700); this.turn = wrap(this.turn - (e.clientX - g.x) * k); this.tilt = clamp(this.tilt + (e.clientY - g.y) * k * .8); g.x = e.clientX; g.y = e.clientY; return; }
      const s = this.stick, f = this.right.get(e.pointerId); if (f) { const x = e.clientX - f.x, y = e.clientY - f.y; if (Math.hypot(x, y) > 28) f.grab = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 2) : y < 0 ? (x > 12 ? 5 : 3) : 4; } if (s?.id !== e.pointerId) return;
      const R = 58; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; for (const k of ['x', 'y']) if (Math.abs(s['d' + k]) > R) s[k] += s['d' + k] - Math.sign(s['d' + k]) * R; // the centre follows a thumb that wanders
    };
    const up = e => { if (this.drag?.id === e.pointerId) this.drag = null; if (this.stick?.id === e.pointerId) this.stick = null; this.right.delete(e.pointerId); if (this.thumb === e.pointerId) { this.thumb = false; boost.classList.remove('held'); } };
    el.addEventListener('pointerdown', down); boost.addEventListener('pointerdown', e => { e.preventDefault(); this.last = 'Touch'; this.thumb = e.pointerId; boost.classList.add('held'); }); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    for (const x of [el, boost]) for (const n of ['touchstart', 'touchmove']) x.addEventListener(n, e => e.preventDefault(), { passive: false });
    addEventListener('gamepadconnected', e => { this.pad = e.gamepad.id; });
  }
  clear() { this.drag = null; this.turn = this.tilt = this.held = 0; this.rs = [0, 0]; this.keys.clear(); this.stick = null; this.right.clear(); this.thumb = false; }
  /** Where the player is looking: turn in radians, tilt -1 (up) to 1 (from above). Lets go by itself soon after they do. */
  gaze(dt) {
    const [x, y] = this.rs, ease = s => 1 - Math.exp(-dt / s);
    if (x || y) { this.turn += wrap(x * 2.6 - this.turn) * ease(.10); this.tilt += (y - this.tilt) * ease(.10); this.held = 0; } else if (this.drag) this.held = .5; else if ((this.held -= dt) < 0) { this.turn -= this.turn * ease(.22); this.tilt -= this.tilt * ease(.22); }
  }
  read(dt) {
    const k = c => this.keys.has(c) ? 1 : 0, i = { steer: k('r') - k('l'), pitch: k('d') - k('u'), jump: k('j'), brake: k('b'), boost: k('x'), grab: [1, 2, 3, 4, 5, 6].find(n => this.keys.has(n)) || 0 };
    // Keys are all or nothing, so ease them into something like a thumb
    this.steer += (i.steer - this.steer) * (1 - Math.exp(-dt / (i.steer ? .09 : .05))); i.steer = this.steer;
    if (this.stick) { const c = v => Math.max(-1, Math.min(1, v / 58)), x = c(this.stick.dx); i.steer = Math.sign(x) * Math.abs(x) ** 1.3; i.pitch = c(this.stick.dy); }
    const f = [...this.right.values()]; if (f.length > 1) i.brake = 1; else if (f.length) { if (f[0].grab) i.grab = f[0].grab; else i.jump = 1; } if (this.thumb !== false) i.boost = 1;
    let pads = []; try { pads = [...navigator.getGamepads?.() || []].filter(Boolean); this.barred = ''; } catch (e) { this.barred = e.name; }
    this.pad = pads[0]?.id || ''; this.rs = [0, 0];
    for (const p of pads) {
      const b = n => p.buttons[n]?.value || (p.buttons[n]?.pressed ? 1 : 0), x = Math.max(-1, Math.min(1, dead(p.axes[0] || 0) + b(15) - b(14))), y = Math.max(-1, Math.min(1, dead(p.axes[1] || 0) + b(13) - b(12)));
      if (x || y || p.buttons.some(q => q.pressed)) { this.last = 'Controller'; this.live = p; }
      const u = dead(p.axes[2] || 0), w = dead(p.axes[3] || 0); if (u || w) { this.rs = [u, w]; this.last = 'Controller'; this.live = p; }
      if (x) i.steer = Math.sign(x) * Math.abs(x) ** 1.25; if (y) i.pitch = y; i.jump = Math.max(i.jump, b(0)); i.brake = Math.max(i.brake, b(6)); i.boost = Math.max(i.boost, b(7)); const g = b(2) > .5 ? 1 : b(3) > .5 ? 2 : b(1) > .5 ? 5 : 0; if (g) i.grab = b(4) > .5 || b(5) > .5 ? { 1: 3, 2: 4, 5: 6 }[g] : g;
      const hit = (id, v, f, ...a) => { id = p.index + '/' + id; if (v && !this.was[id]) this.on[f]?.(...a); this.was[id] = v; }; hit(0, b(0) > .5, 'press'); hit(1, b(1) > .5, 'back'); hit(9, b(9) > .5, 'pause'); hit(8, b(8) > .5, 'again'); hit(11, b(11) > .5, 'view'); hit('l', x < -.6, 'nav', -1, 0); hit('r', x > .6, 'nav', 1, 0); hit('u', y < -.6, 'nav', 0, -1); hit('d', y > .6, 'nav', 0, 1);
    }
    return i;
  }
  rumble(strong, weak, ms) { if (this.last !== 'Controller') return; try { this.live?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch {} }
}
