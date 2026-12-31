// WTOS, "Top of Sugarloaf", 105.1 FM. It is sent out from the summit, and can be tuned in by standing among its towers. Nothing says so: it is there to be found.
export const WTOS = Object.freeze({ name: 'WTOS 105.1 FM',
  /** The station's own public stream, as its player on wtosfm.com uses. Nothing is asked of it until someone turns the radio on. */
  url: 'https://live.amperwave.net/direct/blueberry-wtosfmmp3-ibc1' });
/** The three big towers, as in course.rs, going round */
export const TOWERS = [[-3.7, 14.6], [-39.3, 74.5], [-68.7, 27.6]];
/** Whether a place is between them, or no more than `room` metres outside */
export const between = (x, z, room = 3) => TOWERS.every(([ax, az], i) => { const [bx, bz] = TOWERS[(i + 1) % 3], dx = bx - ax, dz = bz - az; return ((z - az) * dx - (x - ax) * dz) / Math.hypot(dx, dz) > -room; });
/** How long a silent radio stays tuned, in seconds */
const IDLE = 60, LOUD = .8;
export class Radio {
  /** `say` tells the player something short; `changed` hears when it goes on or off */
  constructor(say, changed = () => {}, make = () => new Audio()) { this.say = say; this.changed = changed; this.make = make; this.on = false; this.quiet = false; this.idle = 0; }
  /** From a press, as browsers want one before they play anything */
  start() { if (this.on) return; this.on = true; this.quiet = false; this.tune(true); this.changed(true); }
  /** Off, from anywhere, and the game's own music comes back */
  stop() { if (!this.on) return; this.on = false; this.drop(); this.changed(false); }
  tune(told) {
    this.drop(); const a = this.a = this.make(), lost = () => { if (this.a !== a) return; this.stop(); this.say('No signal', WTOS.name); }; a.preload = 'none'; a.volume = this.quiet ? 0 : LOUD; a.src = WTOS.url; a.addEventListener('error', lost); a.addEventListener('ended', lost);
    if (told) a.addEventListener('playing', () => this.a === a && this.say(WTOS.name, 'Radio on'), { once: true }); a.play().catch(lost);
  }
  /** Live radio can't be paused: let go of the stream, and pick it up again where it has got to */
  drop() { const a = this.a; this.a = null; this.idle = 0; if (a) { a.pause(); a.removeAttribute('src'); a.load(); } }
  /** Silent while the game is, and let go if that lasts */
  hush(quiet, dt) { if (!this.on) return; if (quiet !== this.quiet) { this.quiet = quiet; if (!quiet && !this.a) this.tune(); if (this.a) this.a.volume = quiet ? 0 : LOUD; } if (quiet && this.a && (this.idle += dt) > IDLE) this.drop(); if (!quiet) this.idle = 0; }
  /** The page has been put away */
  away() { if (this.on) { this.quiet = true; this.drop(); } }
}
