// Sound of Now's player, told about the riding.
import { Sound } from '../../../now/web/src/audio.js';
export class RideSound extends Sound {
  async open() { // a game answers to your hands, so ask for a shorter delay than music needs
    const Wide = window.AudioContext; window.AudioContext = class extends Wide { constructor(o) { super({ ...o, latencyHint: .03 }); } };
    try { const p = super.open(); window.AudioContext = Wide; await p; } finally { window.AudioContext = Wide; }
  }
  play(world, unix) { super.play(world, unix); this.area(this.k ?? 0, this.r ?? 1); this.node.port.addEventListener('message', ({ data: m }) => { if (m.beat >= 0) this.mark = { at: m.t, beat: m.beat }; if (m.st) this.len = m.st[28]; }); }
  /** Seconds from the nearest beat as heard: negative early, positive late */
  get beat() { if (!this.mark || !this.len) return 9; const b = this.mark.beat + this.ctx.currentTime - this.mark.at - this.latency + .02, f = ((b % this.len) + this.len) % this.len; return f > this.len / 2 ? f - this.len : f; }
  tell(v) { this.node?.port.postMessage({ type: 'ride', v }); }
  /** Which area's tune to play, and the rating (0 green to 3 double black) that colours it (see tunes.js). Kept for when the player starts again. */
  area(k, r = 1) { this.k = k; this.r = r; this.node?.port.postMessage({ type: 'area', k, r }); }
  hit(k, a, b, c) { this.node?.port.postMessage({ type: 'hit', k, a, b, c }); }
}
