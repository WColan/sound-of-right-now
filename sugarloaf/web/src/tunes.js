// Which tune is heard where. The mountain's trails are grouped by the lift that serves them, and each group has its own
// tune (see core/src/tunes.rs): the same opening everywhere, then its own middle and ending. The first is the place's own.
// A trail's difficulty colours its area's tune: narrower and held for greens, wider and cut short for blacks.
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
/** One number for an area's tune and the rating (0 green to 3 double black) that colours it. 1 is the tune as it is. */
export const tuneKey = (area, rate = 1) => area * 4 + rate;
export const areaOf = k => k >> 2, rateOf = k => k & 3;
/** The tune of each trail: its area's, coloured by how hard it is */
export const trailKeys = trails => trails.map(t => tuneKey(liftArea(t.run?.up), Math.min(3, Math.max(0, t.rate ?? 1))));
/** Seconds on another trail's tune before it takes over, so crossing a corner of one changes nothing */
export const SETTLE = 4;

/** Follows the rider: on a lift its area's tune as it is, from the moment of sitting down; on a trail its own, once it has been
 * ridden a while; and at once on catching one of its lights. */
export class Tuning {
  /** `keys`: the tune of each trail, as `trailKeys` gives */
  constructor(keys) { this.keys = keys; this.on = tuneKey(0); this.want = -1; this.held = 0; this.lift = false; }
  /** `lift`: the name of the lift being ridden, or none. `trail` and `out`: the nearest trail and metres outside it. Gives back the tune when it changes. */
  step(dt, lift, trail, out) {
    if (lift) return this.set(tuneKey(liftArea(lift)), true);
    const k = trail >= 0 && out < 9 ? this.keys[trail] ?? -1 : -1; if (k < 0 || k === this.on) { this.want = -1; return null; }
    if (k !== this.want) { this.want = k; this.held = 0; } return (this.held += dt) >= SETTLE ? this.set(k) : null;
  }
  /** Straight away, as when a light is caught */
  set(k, lift = false) { this.want = -1; if (k === this.on) return null; this.on = k; this.lift = lift; return k; }
}
