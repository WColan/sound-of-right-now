// Shadows from the Sun or the Moon: what the light can see, drawn twice. Once finely around you, once out to where trees run together.
import { DepthTexture, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, ShaderMaterial, UnsignedIntType, Vector3, WebGLRenderTarget } from 'three';
import { LEAN, U } from './light.js';

/** Half the width of each, in metres, and how many points across */
export const NEAR = 34, FAR = 150, BACK = 500;
const HALF = new Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), right = new Vector3(), up = new Vector3(), UP = new Vector3(0, 1, 0);
/** The middle of a picture, moved to a whole number of points so that edges hold still as you move */
export function snap(at, sun, half, n, out = new Vector3()) {
  right.crossVectors(UP, sun).normalize(); up.crossVectors(sun, right); const s = 2 * half / n, a = at.dot(right), b = at.dot(up);
  return out.copy(at).addScaledVector(right, Math.round(a / s) * s - a).addScaledVector(up, Math.round(b / s) * s - b);
}
class Side {
  constructor(half, n, tex, mat, layer) {
    this.half = half; this.n = n; this.mat = mat; const d = new DepthTexture(n, n, UnsignedIntType); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter;
    this.t = new WebGLRenderTarget(n, n, { depthTexture: d }); this.cam = new OrthographicCamera(-half, half, half, -half, 1, BACK * 2); this.cam.layers.set(layer); this.tex = tex; this.at = new Vector3(1e9, 0, 0); this.sun = new Vector3();
  }
  draw(gl, scene, at, sun) {
    const c = snap(at, sun, this.half, this.n), k = this.cam; k.position.copy(c).addScaledVector(sun, BACK); k.up.copy(UP); k.lookAt(c); k.updateMatrixWorld(); this.at.copy(at); this.sun.copy(sun);
    gl.setRenderTarget(this.t); gl.clear(); gl.render(scene, k); this.mat.value.multiplyMatrices(HALF, k.projectionMatrix).multiply(k.matrixWorldInverse); this.tex.value = this.t.depthTexture;
  }
}
const twins = new WeakMap(), mid = new Vector3();
/** The same shape in the same pose, with nothing painted on it. `userData.cast` cuts holes. */
function twin(m) {
  let t = twins.get(m); if (!t) twins.set(m, t = new ShaderMaterial({ defines: m.defines, vertexShader: m.vertexShader, fragmentShader: m.userData.cast || 'void main(){gl_FragColor=vec4(1.);}', uniforms: m.uniforms, side: 2, colorWrite: false })); return t;
}
const casts = o => o.isMesh && o.material.isShaderMaterial && !o.material.transparent && !(o.material.uniforms.uGhost?.value > 0);
export class SunMap {
  /** Both give a list. `all`: what moves or is close by. `still`: what stands where it is, for the wide picture. */
  constructor(gl, scene, all, still) { Object.assign(this, { gl, scene, all, still }); this.near = new Side(NEAR, LEAN ? 1536 : 2048, U.uSunA, U.uSunAm, 1); this.far = new Side(FAR, LEAN ? 1024 : 2048, U.uSunB, U.uSunBm, 2); this.age = 0; }
  reset() { this.far.at.set(1e9, 0, 0); }
  /** `stamp` changes when the trees have been chosen again */
  update(eye, way, stamp) {
    const sun = U.uSun.value, on = sun.y > .015 && U.uKey.value.g > .004; U.uSunOn.value = on ? 1 : 0; if (!on) return; const { gl } = this, old = gl.getRenderTarget(), at = mid.copy(eye);
    this.age++; at.addScaledVector(way, FAR * .55); const fresh = this.seen !== stamp && this.far.at.x < 1e8; this.seen = stamp; // choosing trees is work enough for one frame
    if (!fresh && (this.far.at.distanceTo(at) > 26 || this.far.sun.dot(sun) < .99999 || this.stamp !== stamp || this.age % 90 === 0)) { this.pass(this.still, 2, this.far, at, sun); this.stamp = stamp; }
    at.copy(eye).addScaledVector(way, NEAR * .62); this.pass(this.all, 1, this.near, at, sun); gl.setRenderTarget(old);
  }
  pass(from, layer, side, at, sun) {
    const list = []; for (const g of from()) g.traverseVisible(o => { if (casts(o)) { list.push([o, o.material, o.count]); if (layer === 1 && o.userData.near >= 0) o.count = o.userData.near; /* see view.js */ o.layers.enable(layer); o.material = twin(o.material); } });
    const { scene } = this, hold = this.gl.autoClear; this.gl.autoClear = false; side.draw(this.gl, scene, at, sun); this.gl.autoClear = hold; for (const [o, m, n] of list) { o.material = m; if (n !== undefined) o.count = n; o.layers.disable(layer); }
  }
}
