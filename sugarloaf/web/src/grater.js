// The Cheese Grater: the slatted timber wall on poles that keeps the west wind off the top of Skyline, as photographs have it.
import { col } from './mold.js';
/** Each part, from and to so many metres past the top, the gap between poles, and the lift it belongs to. Sluice Headwall comes under the lift between them. The same is in course.rs, where the poles are solid. */
export const PARTS = [[-158, -141.2], [-96, 4.8]], GAP = 2.4, LIFT = 'Skyline';
/** Boards to a bay, metres from one to the next, half a board's width, and how high the lowest is over the snow */
const BOARDS = 9, PITCH = .41, HALF = .1, FOOT = 2.7;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), luck = n => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };
/** How far right of the line it stands: closest beside the chairs, and out round the hut at the top */
export const out = s => { const u = clamp((s + 26) / 14, 0, 1); return 6.3 + 3.5 * u * u * (3 - 2 * u); };
/** Where the poles are in each part: metres right of the line, and past the top */
export const poles = () => PARTS.map(([a, b]) => Array.from({ length: Math.floor((b - a) / GAP + .5) + 1 }, (_, i) => { const s = a + i * GAP; return [out(s), s]; }));
/** `m`: a mold set down at the top of the lift, along the way up. `y`: how high the snow is at a place right of the line and past the top, from there. */
export function grater(m, y) {
  const pole = [col('#94836d'), col('#7f6f5c'), col('#a39078')], board = [col('#c0a987'), col('#ab977b'), col('#ccb592'), col('#9c8b74')], stub = col('#2e2721'), cable = col('#3a3d40'), sleeve = col('#d8b02a');
  poles().forEach((row, part) => {
    const n = row.length, h = row.map(([a, s]) => y(a, s)), base = h.map((_, i) => { let t = 0, w = 0; for (let k = -3; k <= 3; k++) { const j = clamp(i + k, 0, n - 1), q = 4 - Math.abs(k); t += h[j] * q; w += q; } return Math.max(t / w, h[i] - .3); });
    row.forEach(([a, s], i) => {
      const id = part * 100 + i, tall = Math.max(6.5, base[i] - h[i] + FOOT + PITCH * (BOARDS - 1) + .35) + 1.1 * luck(id) ** 2, lean = (luck(id + .3) - .5) * .22;
      m.tube([a, h[i] - .6, s], [a + lean * .4, h[i] + tall, s + lean], .15, .105, pole[id % 3], { sides: 10, cap: .5 });
      m.tube([a - .24, h[i] - .6, s + .06], [a - .22, h[i] + 1.5 + .5 * luck(id + .6), s + .06], .14, .13, stub, { sides: 10, cap: .8 }); // what each is lashed to
      // Held down on the side the chairs are, where the ground is steep
      if (s > -66 && s < -14 && i % 2) { const A = [a - .1, h[i] + 5, s], B = [a - 2.7, y(a - 2.7, s - .5), s - .5], at = u => A.map((v, k) => v + (B[k] - v) * u); m.tube(A, B, .012, .012, cable, { sides: 4, cap: 0 }); m.tube(at(.6), at(1), .035, .035, sleeve, { sides: 6, cap: 0 }); }
    });
    // Boards nailed across the windward side, each as long as two bays, their ends past the last pole not cut to match
    for (let b = 0; b < BOARDS; b++) for (let i = b % 2 - 1; i < n - 1; i += 2) {
      const A = Math.max(0, i), B = Math.min(n - 1, i + 2), id = part * 1000 + b * 50 + A, c = board[luck(id) * 4 | 0], sag = (luck(id + .4) - .5) * .07;
      for (let j = A; j < B; j++) {
        const ends = [j, j + 1].map(k => { const [a, s] = row[k], over = k === 0 ? -(.15 + .5 * luck(b + .2)) : k === n - 1 ? .15 + .5 * luck(b + .7) : 0; return [a + .17, base[k] + FOOT + b * PITCH + sag, s + over]; }), [[a0, y0, s0], [a1, y1, s1]] = ends, W = .05, o = { foot: 2 }, side = (d, w) => m.quad([a0 + d, y0 - HALF, s0], [a1 + d, y1 - HALF, s1], [a1 + d, y1 + HALF, s1], [a0 + d, y0 + HALF, s0], c, { ...o, n: [0, 1, 2, 3].map(() => [w, 0, 0]), cap: 0 });
        side(0, -1); side(W, 1); m.quad([a0, y0 + HALF, s0], [a1, y1 + HALF, s1], [a1 + W, y1 + HALF, s1], [a0 + W, y0 + HALF, s0], c, { ...o, cap: .9 }); m.quad([a0, y0 - HALF, s0], [a1, y1 - HALF, s1], [a1 + W, y1 - HALF, s1], [a0 + W, y0 - HALF, s0], c, { ...o, under: true, cap: 0 });
        for (const [k, [a, yy, s]] of ends.entries()) if (k ? j + 1 === n - 1 : j === 0) m.quad([a, yy - HALF, s], [a + W, yy - HALF, s], [a + W, yy + HALF, s], [a, yy + HALF, s], c, { ...o, cap: 0 });
      }
    }
  });
}
