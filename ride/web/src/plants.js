// Trees: full ones nearby, plain ones further off.
import { BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { GLSL, U } from './light.js';
const VERT = `attribute float aS;varying vec3 vP,vN;varying float vS,vR;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vR=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vS=aS;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec3 vP,vN;varying float vS,vR;${GLSL}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);vec3 n=normalize(vN);float k=vn(vP.xz*3.+vP.y*2.),w=smoothstep(.38,.62,vS+(k-.5)*.7+n.y*.22-.12+vR*.12);
 vec3 a=mix(mix(vec3(.018,.045,.035),vec3(.05,.085,.05),k*.6+vR*.4),vec3(.90,.925,.95),w);float l=max(dot(n,uSun)*.8+.2,0.);
 vec3 c=a*(uKey*l+uAmb*(.55+.45*n.y))+a*uKey*pow(max(dot(normalize(v),uSun),0.),5.)*.35*(1.-w);gl_FragColor=vec4(show(air(c,v,dist)),1.);}`;
/** Drooping skirts of branches, unit height */
function fir(layers, sides) {
  const p = [], s = [], ix = []; const push = (x, y, z, w) => (p.push(x, y, z), s.push(w), p.length / 3 - 1);
  for (let l = 0; l < layers; l++) {
    const t = l / layers, r = .235 * (1 - t) ** .85 + .02, y = .10 + .86 * t, top = push(0, Math.min(1, y + .30 * (1 - t * .5)), 0, .85), ring = [];
    for (let i = 0; i < sides * 2; i++) { const a = (i + l * .7) / (sides * 2) * Math.PI * 2, out = i & 1; ring.push(push(Math.cos(a) * r * (out ? 1 : .60), y - (out ? .045 : -.012), Math.sin(a) * r * (out ? 1 : .60), out ? .52 : .22)); }
    for (let i = 0; i < ring.length; i++) ix.push(top, ring[(i + 1) % ring.length], ring[i]);
  }
  const b = [0, 1, 2, 3].map(i => push(Math.cos(i * 1.57) * .022, 0, Math.sin(i * 1.57) * .022, 0)), t = push(0, .3, 0, 0); for (let i = 0; i < 4; i++) ix.push(t, b[(i + 1) % 4], b[i]);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aS', new BufferAttribute(new Float32Array(s), 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export class Trees extends Group {
  constructor(core) {
    super(); this.core = core; this.at = new Vector3(1e9, 0, 0); const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U } });
    this.near = new InstancedMesh(fir(6, 7), m, 1200); this.far = new InstancedMesh(fir(3, 3), m, 6000); for (const i of [this.near, this.far]) { i.frustumCulled = false; i.count = 0; this.add(i); }
  }
  reset() { this.at.set(1e9, 0, 0); }
  update(p, reach = 520) {
    if (this.at.distanceTo(p) < 24) return; this.at.copy(p); const t = this.core.trees(p.x, p.z - reach * .35, reach), m = new Matrix4(), q = new Quaternion(), s = new Vector3(), o = new Vector3(), up = new Vector3(0, 1, 0); let a = 0, b = 0;
    for (let i = 0; i < t.length; i += 5) {
      const h = t[i + 3], r = t[i + 4]; m.compose(o.set(t[i], t[i + 1], t[i + 2]), q.setFromAxisAngle(up, r * 6.28), s.set(h * (.85 + r * .4), h, h * (.85 + r * .4)));
      if (Math.hypot(t[i] - p.x, t[i + 2] - p.z) < 105 && a < 1200) this.near.setMatrixAt(a++, m); else if (b < 6000) this.far.setMatrixAt(b++, m);
    }
    this.near.count = a; this.far.count = b; this.near.instanceMatrix.needsUpdate = this.far.instanceMatrix.needsUpdate = true;
  }
}
