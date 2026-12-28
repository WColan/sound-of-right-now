// The rider's body: one smooth surface grown from rounded shapes, with bones to bend it.
import { BufferAttribute, BufferGeometry } from 'three';
const { sqrt, min, max, abs, hypot } = Math, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
/** Pelvis, chest, head, then left and right: upper arm, forearm, hand; then left and right: thigh, shin, foot. Facing -z, left is -x. */
const arm = s => [[[s * .185, 1.405, .01], [s * .39, 1.215, .01], .075], [[s * .39, 1.215, .01], [s * .585, 1.03, .01], .062], [[s * .585, 1.03, .01], [s * .68, .94, .01], .055]], leg = s => [[[s * .095, .94, 0], [s * .115, .52, -.01], .10], [[s * .115, .52, -.01], [s * .115, .12, .02], .085], [[s * .115, .07, .08], [s * .115, .06, -.17], .06]];
export const BONES = [[[0, .90, 0], [0, 1.14, 0], .15], [[0, 1.14, 0], [0, 1.47, .01], .16], [[0, 1.50, .01], [0, 1.80, .01], .13], ...arm(-1), ...arm(1), ...leg(-1), ...leg(1)];
const KIN = [[1, 9, 12], [0, 2, 3, 6], [1], [1, 4], [3, 5], [4], [1, 7], [6, 8], [7], [0, 10], [9, 11], [10], [0, 13], [12, 14], [13]];
/** Distance to a line that swells from one end to the other */
export function cone(x, y, z, a, b, r0, r1) { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * t, py - by * t, pz - bz * t) - r0 - (r1 - r0) * t; }
export const egg = (x, y, z, cx, cy, cz, a, b, c) => { const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / c, k = hypot(X, Y, Z); return (k - 1) * min(a, b, c); };
export const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
let folk = false;
function body(X, y, z) {
  const x = abs(X), W = z * 1.22; // the trunk is wider than it is deep
  let t = cone(x, y, W, [0, .90, 0], [.075, .90, 0], .145, .140); t = join(t, cone(x, y, W, [0, 1.12, 0], [.06, 1.12, 0], .140, .132), .12); t = join(t, cone(x, y, W, [0, 1.32, .012], [.09, 1.33, .012], .150, .140), .12); t = join(t, cone(x, y, z, [.0, 1.425, .012], [.165, 1.415, .012], .085, .078), .08);
  t = join(t, cone(x, y, z, [0, 1.43, .03], [0, 1.535, .015], .092, .078), .05); t = join(t, egg(x, y, z, 0, 1.46, .085, .12, .075, .065), .05); // collar and hood
  const a0 = [.185, 1.405, .01], a1 = [.39, 1.215, .01], a2 = [.585, 1.03, .01]; let a = join(cone(x, y, z, a0, a1, .082, .066), cone(x, y, z, a1, a2, .068, .064), .03);
  a = join(a, min(cone(x, y, z, a2, [.655, .965, .0], .050, .050), cone(x, y, z, [.60, 1.0, -.015], [.63, .985, -.065], .026, .022)), .02); t = join(t, a, .045);
  let l = join(cone(x, y, z, [.095, .90, 0], [.115, .52, -.01], .115, .084), cone(x, y, z, [.115, .52, -.01], [.115, .19, .015], .085, .095), .04); t = join(t, l, .035);
  const b = join(cone(x, y, z, [.115, .20, .03], [.115, .09, .04], .078, .070), cone(x, y, z, [.115, .055, .075], [.115, .050, -.16], .058, .052), .04); t = join(t, max(b, .012 - y), .012);
  if (folk) { let h = egg(x, y, z, 0, 1.655, .0, .108, .130, .118); h = join(h, egg(x, y, z, 0, 1.715, .012, .124, .098, .132), .010); h = join(h, egg(x, y, z, 0, 1.838, .02, .046, .044, .046), .012); h = join(h, egg(x, y, z, 0, 1.640, -.118, .022, .028, .030), .016); t = join(t, egg(x, y, z, 0, 1.515, -.005, .118, .048, .112), .02); return join(t, h, .018); }
  let h = egg(x, y, z, 0, 1.672, .012, .128, .135, .150); h = join(h, egg(x, y, z, 0, 1.60, -.035, .088, .10, .10), .03); h = join(h, egg(x, y, z, 0, 1.652, -.098, .100, .052, .058), .012); h = join(h, egg(x, y, z, 0, 1.722, -.10, .105, .018, .055), .012); h = join(h, egg(x, y, z, 0, 1.758, -.125, .026, .020, .024), .008); // goggles, brim, lamp
  return join(t, h, .02);
}
/** Surface nets: walk a grid, put one point in each cell the surface passes through, and join neighbours */
export function nets(f, lo, hi, h) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [X, Y, Z] = n, S = [1, X, X * Y], v = new Float32Array(X * Y * Z).fill(1), id = new Int32Array(X * Y * Z).fill(-1), P = [], I = [], B = 4;
  for (let z = 0; z < Z; z += B) for (let y = 0; y < Y; y += B) for (let x = 0; x < X; x += B) { const d = f(lo[0] + (x + 1.5) * h, lo[1] + (y + 1.5) * h, lo[2] + (z + 1.5) * h), far = abs(d) > h * 5.5; for (let c = z; c < min(z + B, Z); c++) for (let b = y; b < min(y + B, Y); b++) for (let a = x; a < min(x + B, X); a++) v[a + b * X + c * S[2]] = far ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h); }
  const C = [...Array(8)].map((_, i) => (i & 1) + (i >> 1 & 1) * X + (i >> 2) * S[2]), E = []; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) E.push([i, i | b]);
  for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
    const o = x + y * X + z * S[2]; let m = 0; for (let i = 0; i < 8; i++) if (v[o + C[i]] < 0) m |= 1 << i; if (!m || m === 255) continue; let c = 0, px = 0, py = 0, pz = 0;
    for (const [a, b] of E) { if ((m >> a & 1) === (m >> b & 1)) continue; const p = v[o + C[a]], q = v[o + C[b]], t = p / (p - q); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; } id[o] = P.length / 3; P.push(lo[0] + (x + px / c) * h, lo[1] + (y + py / c) * h, lo[2] + (z + pz / c) * h);
  }
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) { const o = x + y * X + z * S[2], a = v[o] < 0; for (let k = 0; k < 3; k++) { if (v[o + S[k]] < 0 === a) continue; const u = S[(k + 1) % 3], w = S[(k + 2) % 3], q = [id[o], id[o - u], id[o - u - w], id[o - w]]; if (q.some(i => i < 0)) continue; a ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return [P, I];
}
const made = {};
export function figure(size = .0175, plain = false) {
  const id = size + '/' + plain; if (made[id]) return made[id]; folk = plain; const [P, I] = nets(body, [-.76, -.03, -.27], [.76, 1.86, .24], size), n = P.length / 3, N = new Float32Array(n * 3), W = new Float32Array(n * 3), e = .006;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = P.slice(i * 3, i * 3 + 3), g = [body(x + e, y, z) - body(x - e, y, z), body(x, y + e, z) - body(x, y - e, z), body(x, y, z + e) - body(x, y, z - e)], l = sqrt(g[0] ** 2 + g[1] ** 2 + g[2] ** 2) || 1; N.set(g.map(q => q / l), i * 3);
    const d = BONES.map(([a, b, r]) => (cone(x, y, z, a, b, 0, 0)) / r); let b = 0; d.forEach((q, k) => { if (q < d[b]) b = k; }); if (y > 1.545 && abs(x) < .2) b = 2; let c = KIN[b][0]; for (const k of KIN[b]) if (d[k] < d[c]) c = k; W.set([b, c, b === 2 ? 0 : .5 * clamp(1 - (d[c] - d[b]) / .75) ** 1.5], i * 3);
  }
  folk = false; const g = made[id] = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('aW', new BufferAttribute(W, 3)); g.setIndex(I); return g;
}
