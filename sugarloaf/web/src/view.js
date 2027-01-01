// What is in the picture, and which copies of a thing are worth drawing.
import { Frustum, Matrix4 } from 'three';
const f = new Frustum(), m = new Matrix4(), at = { x: 0, y: 0, z: 0 };
/** Something this near can lay a shadow in the picture from outside it, even with the Sun low */
export const CAST = 180;
/** The same for something no taller than a person */
export const SHORT = 85;
/** Once a frame, when the camera has settled */
export function aim(cam) { cam.updateMatrixWorld(); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); at.x = cam.position.x; at.y = cam.position.y; at.z = cam.position.z; }
/** 2: close enough for its shadow to matter. 1: only in the picture. 0: neither. `r`: metres across, from its middle. `cast`: how near its shadow matters. */
export function worth(x, y, z, r, far = 1e9, cast = CAST) {
  const d = Math.hypot(x - at.x, z - at.z); if (d < cast) return 2; if (d > far) return 0; for (const p of f.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r) return 0; return 1;
}
/** Room for one more in a list whose near ones come first. `o`: { n, near }. `lists`: [array, how many numbers each]. Returns where to write. */
export function slot(o, near, lists) {
  const n = o.n++; if (!near) return n; const k = o.near++; if (k < n) for (const [a, w] of lists) a.copyWithin(n * w, k * w, k * w + w); return k;
}
