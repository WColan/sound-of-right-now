// WTOS, "Top of Sugarloaf", 105.1 FM. Its transmitter is the big tower on the summit, and it can be tuned in from beside it.
export const WTOS = Object.freeze({ name: 'WTOS 105.1 FM', x: -3.7, z: 14.6,
  /** The station's own public stream, as its player on wtosfm.com uses. Nothing is asked of it until someone turns the radio on. */
  url: 'https://live.amperwave.net/direct/blueberry-wtosfmmp3-ibc1' });
/** How near the tower counts as beside it, and how near is worth a mention, in metres. How long a silent radio stays tuned, in seconds. */
export const REACH = 60, NOTICE = 160; const IDLE = 60, LOUD = .8;
export class Radio {
  /** `say` tells the player something short */
  constructor(say, make = () => new Audio()) { this.say = say; this.make = make; this.on = false; this.quiet = false; this.idle = 0; this.near = false; }
  /** From a press, as browsers want one before they play anything */
  toggle() { this.on ? this.stop() : this.start(); }
  start() { this.on = true; this.quiet = false; this.tune(true); }
  stop() { this.on = false; this.drop(); }
  tune(told) {
    this.drop(); const a = this.a = this.make(), lost = () => { if (this.a !== a) return; this.on = false; this.drop(); this.say('No signal', WTOS.name); }; a.preload = 'none'; a.volume = this.quiet ? 0 : LOUD; a.src = WTOS.url; a.addEventListener('error', lost); a.addEventListener('ended', lost);
    if (told) a.addEventListener('playing', () => this.a === a && this.say(WTOS.name, 'Radio on'), { once: true }); a.play().catch(lost);
  }
  /** Live radio can't be paused: let go of the stream, and pick it up again where it has got to */
  drop() { const a = this.a; this.a = null; this.idle = 0; if (a) { a.pause(); a.removeAttribute('src'); a.load(); } }
  /** Silent while the game is, and let go if that lasts */
  hush(quiet, dt) { if (!this.on) return; if (quiet !== this.quiet) { this.quiet = quiet; if (!quiet && !this.a) this.tune(); if (this.a) this.a.volume = quiet ? 0 : LOUD; } if (quiet && this.a && (this.idle += dt) > IDLE) this.drop(); if (!quiet) this.idle = 0; }
  /** The page has been put away */
  away() { if (this.on) { this.quiet = true; this.drop(); } }
  /** True once each time the tower comes near */
  passing(S) { const l = Math.hypot(S.x - WTOS.x, S.z - WTOS.z), was = this.near; this.near = l < (was ? NOTICE * 1.6 : NOTICE); return this.near && !was; }
}
