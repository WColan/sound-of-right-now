// The game half of the engine, on the page's own thread.
import { engineBytes } from '../../../now/web/src/audio.js';
export const N = 32, POINT = 6;
export async function core() {
  const x = (await WebAssembly.instantiate(await engineBytes(), {})).instance.exports; let g = 0;
  const f = (p, n) => new Float32Array(x.memory.buffer, p, n);
  return {
    open(lat, lon) { if (g) x.ride_free(g); g = x.ride_new(lat, lon); },
    restart: () => x.ride_restart(g), input: i => x.ride_input(g, i.steer, i.pitch, i.jump, i.brake, i.boost), auto: () => x.ride_auto(g),
    step: s => f(x.ride_step(g, s), 24), height: (a, b) => x.ride_height(g, a, b), centre: d => x.ride_centre(g, d),
    tile: (a, b, size, s) => f(x.ride_tile(g, a, b, size, s.x, s.y, s.z), (N + 1) ** 2 * POINT),
    trees: (a, b, r) => { const n = x.ride_trees(g, a, b, r); return f(x.ride_list(g), n * 5); },
  };
}
