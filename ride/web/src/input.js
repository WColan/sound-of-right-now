// Keyboard, touch and controller, read as one.
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'b', ShiftRight: 'b', KeyE: 'x' };
const dead = v => Math.abs(v) < .14 ? 0 : Math.sign(v) * (Math.abs(v) - .14) / .86;
export class Input {
  constructor(el) {
    this.keys = new Set(); this.on = {}; this.pad = ''; this.last = 'Keyboard'; this.was = {}; this.steer = 0; this.stick = null; this.right = new Map(); this.seen = 0;
    addEventListener('keydown', e => { if (e.target.closest?.('input,dialog') || e.metaKey || e.ctrlKey) return; const k = KEYS[e.code]; if (k) { if (e.target.closest?.('button')) e.target.blur(); this.keys.add(k); this.last = 'Keyboard'; e.preventDefault(); } if (!e.repeat) { if (e.code === 'KeyR') this.on.again?.(); if (e.code === 'Escape' || e.code === 'KeyP') this.on.pause?.(); } });
    addEventListener('keyup', e => this.keys.delete(KEYS[e.code])); addEventListener('blur', () => { this.keys.clear(); this.stick = null; this.right.clear(); });
    const down = e => { if (e.pointerType === 'mouse') return; e.preventDefault(); this.last = 'Touch'; if (e.clientX < innerWidth / 2 && !this.stick) this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; else this.right.set(e.pointerId, e.clientX); };
    const move = e => { const s = this.stick; if (s?.id !== e.pointerId) return; const R = 58; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; if (Math.abs(s.dx) > R) s.x += s.dx - Math.sign(s.dx) * R; }; // the centre follows a thumb that wanders
    const up = e => { if (this.stick?.id === e.pointerId) this.stick = null; this.right.delete(e.pointerId); };
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    for (const n of ['touchstart', 'touchmove']) el.addEventListener(n, e => e.preventDefault(), { passive: false });
    addEventListener('gamepadconnected', e => { this.pad = e.gamepad.id; });
  }
  read(dt) {
    const k = c => this.keys.has(c) ? 1 : 0, i = { steer: k('r') - k('l'), pitch: k('d') - k('u'), jump: k('j'), brake: k('b'), boost: k('x') };
    // Keys are all or nothing, so ease them into something like a thumb
    this.steer += (i.steer - this.steer) * (1 - Math.exp(-dt / (i.steer ? .09 : .05))); i.steer = this.steer;
    if (this.stick) { const c = v => Math.max(-1, Math.min(1, v / 58)), x = c(this.stick.dx); i.steer = Math.sign(x) * Math.abs(x) ** 1.3; i.pitch = c(this.stick.dy); }
    if (this.right.size > 1) i.brake = 1; else if (this.right.size) i.jump = 1;
    let pads = []; try { pads = [...navigator.getGamepads?.() || []].filter(Boolean); this.barred = ''; } catch (e) { this.barred = e.name; }
    this.pad = pads[0]?.id || '';
    for (const p of pads) {
      const b = n => p.buttons[n]?.value || (p.buttons[n]?.pressed ? 1 : 0), x = dead(p.axes[0] || 0) + b(15) - b(14), y = dead(p.axes[1] || 0) + b(13) - b(12);
      if (x || y || p.buttons.some(q => q.pressed)) { this.last = 'Controller'; this.seen++; }
      if (x) i.steer = Math.sign(x) * Math.abs(x) ** 1.25; if (y) i.pitch = y; i.jump = Math.max(i.jump, b(0)); i.brake = Math.max(i.brake, b(6)); i.boost = Math.max(i.boost, b(7));
      const hit = (n, f) => { const v = b(n) > .5, id = p.index + '/' + n; if (v && !this.was[id]) this.on[f]?.(); this.was[id] = v; }; hit(0, 'start'); hit(9, 'pause'); hit(8, 'again');
    }
    return i;
  }
}
