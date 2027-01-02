// Which tune is heard where. The mountain's trails are grouped by the lift that serves them, and each group has its own
// tune (see core/src/tunes.rs): the same opening everywhere, then its own middle and ending. The first is the place's own.
export const AREAS = Object.freeze([
  { name: 'Skyline', lifts: ['Skyline', 'Bateau T-Bar'] },
  { name: 'SuperQuad', lifts: ['SuperQuad'] },
  { name: 'King Pine', lifts: ['King Pine'] },
  { name: 'Timberline', lifts: ['Timberline'] },
  { name: 'Bucksaw', lifts: ['Bucksaw Express', 'West Mountain'] },
  { name: 'Whiffletree', lifts: ['Whiffletree SuperQuad', 'Skidway', 'Sawduster', 'Snubber', 'Snubber Lower', 'Moosecalator'] },
  { name: 'Double Runner', lifts: ['Double Runner East', 'Double Runner West'] },
]);
/** The area of a lift, by name. Any lift not listed has the mountain's own. */
export const liftArea = name => Math.max(0, AREAS.findIndex(a => a.lifts.includes(name)));
/** The area of each trail, as in mountain.json: that of the lift it is reached by */
export const trailAreas = trails => trails.map(t => liftArea(t.run?.up));
/** Seconds on another area's trail before its tune takes over, so crossing a corner of one changes nothing */
export const SETTLE = 4;

/** Follows the rider: a lift's tune from the moment of sitting down, a trail's once it has been ridden for a while, and at once on catching one of its lights. */
export class Tuning {
  constructor(areas) { this.areas = areas; this.area = 0; this.want = -1; this.held = 0; }
  /** `lift`: the lift being ridden, or none. `trail` and `out`: the nearest trail and metres outside it. Gives back the area when it changes. */
  step(dt, lift, trail, out) {
    if (lift) return this.set(liftArea(lift));
    const k = trail >= 0 && out < 9 ? this.areas[trail] ?? -1 : -1; if (k < 0 || k === this.area) { this.want = -1; return null; }
    if (k !== this.want) { this.want = k; this.held = 0; } return (this.held += dt) >= SETTLE ? this.set(k) : null;
  }
  /** Straight away, as when a light is caught */
  set(k) { this.want = -1; if (k === this.area) return null; this.area = k; return k; }
}
