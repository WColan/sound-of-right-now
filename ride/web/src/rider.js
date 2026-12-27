// First figure, for judging scale and movement only.
import { BoxGeometry, CapsuleGeometry, Color, Group, Matrix4, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { GLSL, U } from './light.js';
const mat = c => new ShaderMaterial({ uniforms: { ...U, uCol: { value: new Color(c) } }, vertexShader: `varying vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `precision highp float;varying vec3 vP,vN;uniform vec3 uCol;${GLSL}void main(){vec3 v=vP-cameraPosition,n=normalize(vN);float d=length(v),r=pow(1.-max(dot(n,-v/d),0.),4.);vec3 c=uCol*(uKey*max(dot(n,uSun),0.)+uAmb*(.65+.35*n.y)+uKey*.12)+uB*r*.25;gl_FragColor=vec4(show(air(c,v,d)),1.);}` });
export class Rider extends Group {
  constructor() {
    super(); const coat = mat('#d9552b'), legs = mat('#26303f'), dark = mat('#11151d'), deck = mat('#e8c84a'); const add = (g, m, p = this) => { const x = new Mesh(g, m); p.add(x); return x; };
    this.board = add(new BoxGeometry(.27, .025, 1.56, 1, 1, 12), deck); const p = this.board.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.abs(p.getZ(i)) - .58); p.setY(i, p.getY(i) + t * t * 3.2 + .04); p.setX(i, p.getX(i) * (1 - t * 1.6)); } this.board.geometry.computeVertexNormals();
    this.legs = [-1, 1].map(() => [add(new CapsuleGeometry(.085, .36, 4, 10), legs), add(new CapsuleGeometry(.105, .34, 4, 10), legs)]);
    this.body = add(new CapsuleGeometry(.2, .36, 6, 14), coat); this.arms = [-1, 1].map(() => [add(new CapsuleGeometry(.065, .24, 4, 8), coat), add(new CapsuleGeometry(.055, .24, 4, 8), coat)]); this.head = add(new SphereGeometry(.15, 18, 14), dark);
  }
  limb([a, b], from, to, len, bend) { // two bones between two points, bending one way
    const d = to.clone().sub(from), l = Math.min(d.length(), len * 1.98), k = from.clone().addScaledVector(d, .5).addScaledVector(bend, Math.sqrt(Math.max(0, len * len - l * l / 4))); const lay = (m, p, q) => { m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), q.clone().sub(p).normalize()); }; lay(a, from, k); lay(b, k, to);
  }
  pose(s, dt) {
    const p = new Vector3(s[0], s[1], s[2]), f = new Vector3(s[3], s[4], s[5]), u = new Vector3(s[6], s[7], s[8]), lean = s[12], low = Math.min(1, s[13] * .75 + s[19] * .8 + (s[14] ? .35 : 0) + Math.abs(lean) * .2);
    const r = f.clone().cross(u).normalize(), edge = lean * Math.min(.75, .15 + Math.hypot(s[9], s[11]) * .03), up = u.clone().applyAxisAngle(f, edge), right = f.clone().cross(up);
    this.matrixAutoUpdate = true; this.position.copy(p); this.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right.clone(), up, f.clone().negate()));
    this.low = (this.low ?? 0) + (low - (this.low ?? 0)) * (1 - Math.exp(-dt * 14)); const h = .92 - .36 * this.low, hip = new Vector3(-.10, h, .02);
    this.limb(this.legs[0], new Vector3(-.09, h, -.10), new Vector3(0, .10, -.26), .45, new Vector3(1, 0, -.35).normalize()); this.limb(this.legs[1], new Vector3(-.09, h, .12), new Vector3(0, .10, .26), .45, new Vector3(1, 0, .35).normalize());
    const chest = hip.clone().add(new Vector3(.12 + .20 * this.low, .42 - .08 * this.low, -.05)); this.body.position.copy(hip).add(chest).multiplyScalar(.5); this.body.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), chest.clone().sub(hip).normalize());
    this.head.position.copy(chest).add(new Vector3(.06, .27, -.07)); const air = s[14] ? .22 : 0; this.arms.forEach((a, i) => { const z = i ? 1 : -1, sh = chest.clone().add(new Vector3(0, .06, z * .2)); this.limb(a, sh, sh.clone().add(new Vector3(.16 + lean * .1, -.28 + air + Math.abs(lean) * .12, z * .34)), .3, new Vector3(-.4, -.5, z * .5).normalize()); });
    U.uRider.value.set(p.x, p.y, p.z, 1); U.uRiderUp.value.copy(up);
  }
}
