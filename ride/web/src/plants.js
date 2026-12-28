// Trees and rocks, and the shadows they lay on the ground.
import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, Matrix4, Mesh, OrthographicCamera, Quaternion, RGBAFormat, CustomBlending, MaxEquation, OneFactor, Scene, ShaderMaterial, Vector3, WebGLRenderTarget } from 'three';
import { GLSL, U } from './light.js';
const VERT = `attribute float aS;varying vec3 vP,vN;varying float vS,vR;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vR=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);
#if KIND==1
 w.x+=sin(uT*1.3+instanceMatrix[3].x+position.y*3.)*.05*position.y;
#endif
 vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vS=aS;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec3 vP,vN;varying float vS,vR;uniform vec4 uEarth;${GLSL}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);if(dist<7.&&hash(gl_FragCoord.xy)>dist*.28-.9)discard;vec3 n=normalize(vN),e=v/dist;float k=vn(vP.xz*3.+vP.y*2.);vec3 a;float thin=.35;
#if KIND==0
 float w=smoothstep(.38,.62,vS+(k-.5)*.7+n.y*.22-.12+vR*.12);a=mix(mix(vec3(.018,.045,.035),vec3(.05,.085,.05),k*.6+vR*.4),vec3(.90,.925,.95),w);thin*=1.-w;
#elif KIND==1
 vec3 r=vec3(vn(vP.xy*4.+vP.z),vn(vP.yz*4.),vn(vP.zx*4.))-.5;n=normalize(n+r*1.3);float leaf=vn(vP.xz*8.+vP.y*7.);vec3 lush=mix(vec3(.030,.075,.016),vec3(.115,.185,.040),leaf*.6+vR*.5),dry=mix(vec3(.17,.10,.03),vec3(.32,.22,.07),leaf);
 a=mix(vec3(.07,.05,.035)*(.6+k),mix(dry,lush,smoothstep(.05,.45,uEarth.z+vR*.2))*(.35+.75*vS),step(.01,vS));thin=.9*step(.01,vS);
#elif KIND==3
 vec3 q=(vec3(vn(vP.xy*1.3),vn(vP.yz*1.3),vn(vP.zx*1.3))-.5);n=normalize(n+q*.6);a=mix(vec3(.16,.42,.56),vec3(.66,.84,.90),smoothstep(.2,.8,vn(vec2(vP.x+vP.z,vP.y*1.4))));a=mix(a,vec3(.93,.95,.97),smoothstep(.45,.75,n.y+(k-.5)*.3));thin=.5;
#else
 n=normalize(n+(vec3(vn(vP.xy*5.),vn(vP.yz*5.),vn(vP.zx*5.))-.5)*.7);a=mix(mix(vec3(.13,.125,.12),mix(vec3(.38,.20,.11),vec3(.62,.40,.24),vn(vec2(vP.y*3.+vR*9.,2.))),uEarth.x),vec3(.040,.038,.042),uEarth.y)*(.7+.6*k);thin=0.;
#endif
 float l=max(dot(n,uSun)*.8+.2,0.);vec3 c=a*(uKey*l+uAmb*(.55+.45*n.y)+lamp(vP,n))+a*uKey*pow(max(dot(e,uSun),0.),5.)*thin;gl_FragColor=vec4(show(air(c,v,dist)),1.);}`;
function shape(build) {
  const p = [], s = [], ix = [], push = (x, y, z, w) => (p.push(x, y, z), s.push(w), p.length / 3 - 1); build(push, ix);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aS', new BufferAttribute(new Float32Array(s), 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const post = (push, ix, r, h) => { const b = [0, 1, 2, 3, 4].map(i => push(Math.cos(i * 1.257) * r, -.03, Math.sin(i * 1.257) * r, 0)), t = [0, 1, 2, 3, 4].map(i => push(Math.cos(i * 1.257) * r * .6, h, Math.sin(i * 1.257) * r * .6, 0)); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; ix.push(b[i], t[i], b[j], b[j], t[i], t[j]); } };
/** Drooping skirts of branches, unit height */
const fir = (layers, sides) => shape((push, ix) => {
  for (let l = 0; l < layers; l++) {
    const t = l / layers, r = (layers < 6 ? .27 : .235) * (1 - t) ** .85 + .02, y = .10 + .86 * t, top = push(0, Math.min(1, y + .30 * (1 - t * .5)), 0, .85), ring = [];
    for (let i = 0; i < sides * 2; i++) { const a = (i + l * .7) / (sides * 2) * Math.PI * 2, out = i & 1; ring.push(push(Math.cos(a) * r * (out ? 1 : .60), y - (out ? .045 : -.012), Math.sin(a) * r * (out ? 1 : .60), out ? .52 : .22)); }
    for (let i = 0; i < ring.length; i++) ix.push(top, ring[(i + 1) % ring.length], ring[i]);
  }
  post(push, ix, .022, .3);
});
const rnd = k => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
/** A lumpy ball added to a shape */
function ball(push, ix, cx, cy, cz, r, rows, cols, rough, seed, shadeOf) {
  const at = []; for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) { const a = i / cols * 6.2832, b = j / rows * Math.PI, q = r * (1 + (rnd(seed + (j === 0 || j === rows ? j : j * 31 + i)) - .5) * rough), y = Math.cos(b); at.push(push(cx + Math.sin(b) * Math.cos(a) * q, cy + y * q * .86, cz + Math.sin(b) * Math.sin(a) * q, shadeOf(y))); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * cols + i, b = j * cols + (i + 1) % cols; ix.push(at[a], at[b], at[a + cols], at[b], at[b + cols], at[a + cols]); }
}
const leafy = (rows, cols, n) => shape((push, ix) => { post(push, ix, .028, .5); ball(push, ix, 0, .70, 0, .27, rows, cols, .35, 3, y => .62 + .38 * y); for (let k = 0; k < n; k++) { const a = k * 2.4 + .5, r = .15 + .05 * rnd(k); ball(push, ix, Math.cos(a) * r, .55 + .28 * rnd(k + 9), Math.sin(a) * r, .15 + .05 * rnd(k + 4), rows, cols, .4, k * 97 + 11, y => .55 + .4 * y); } });
const rock = () => shape((push, ix) => ball(push, ix, 0, .32, 0, .5, 5, 8, .55, 41, y => .5 + .5 * y));
/** A leaning tower of ice, flat-faced */
const serac = () => { const g = shape((push, ix) => { const S = 6, rows = [[-.1, .46], [.35, .42], [.72, .33], [1, .22]], at = rows.map(([y, r], j) => Array.from({ length: S }, (_, i) => { const a = i / S * 6.283 + j * .14, q = r * (.8 + .45 * rnd(i * 7 + j)); return push(Math.cos(a) * q + y * .12, y + (j === 3 ? .16 * rnd(i + 3) : 0), Math.sin(a) * q, .5); })), top = push(.14, 1.08, 0, .5); for (let j = 0; j < 3; j++) for (let i = 0; i < S; i++) { const k = (i + 1) % S; ix.push(at[j][i], at[j + 1][i], at[j][k], at[j][k], at[j + 1][i], at[j + 1][k]); } for (let i = 0; i < S; i++) ix.push(at[3][i], top, at[3][(i + 1) % S]); }).toNonIndexed(); g.computeVertexNormals(); return g; };

/** Shadows drawn from above into one picture, which the ground looks up */
class Shade {
  constructor(max) {
    this.t = new WebGLRenderTarget(1024, 1024, { format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }); U.uShade.value = this.t.texture;
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aT', this.a); this.g = g;
    this.m = new ShaderMaterial({ depthTest: false, depthWrite: false, side: 2, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uAt: U.uShadeAt, uWay: { value: new Vector3() } },
      vertexShader: `attribute vec4 aT;uniform vec4 uAt;uniform vec3 uWay;varying vec2 vQ;varying vec2 vK;void main(){float L=min(aT.z*uWay.z,60.),r=aT.z*(aT.w>1.5?.55:aT.w>.5?.34:.25);vec2 d=uWay.xy,s=vec2(-d.y,d.x);vec2 q=aT.xy+s*position.x*r+d*(position.y*(L+r)-r);vQ=vec2(position.x,position.y*(L+r)/r-1.);vK=vec2(L/r,aT.w);gl_Position=vec4((q-uAt.xy)/uAt.z*2.,0.,1.);}`,
      fragmentShader: `varying vec2 vQ;varying vec2 vK;void main(){float t=clamp(vQ.y/max(vK.x,.01),0.,1.),w=vK.y>.5?(vK.y>1.5?1.-.4*t:mix(.18,1.,smoothstep(.28,.55,t))*sqrt(max(1.-pow(max(t-.6,0.)/.4,2.),0.))):1.-t*.96;float soft=.10+.35*t,a=smoothstep(w+soft*.5,max(w-soft,0.),abs(vQ.x))*(1.-.35*t)*step(0.,vQ.y);a=max(a,.55*smoothstep(1.,.1,length(vQ)));gl_FragColor=vec4(a);}` });
    const mesh = new Mesh(g, this.m); mesh.frustumCulled = false; this.s = new Scene(); this.s.add(mesh); this.c = new OrthographicCamera();
  }
  draw(gl, list, n, x, z, slope) {
    const s = U.uSun.value, flat = Math.hypot(s.x, s.z) || 1e-3, dx = -s.x / flat, dz = -s.z / flat; this.m.uniforms.uWay.value.set(dx, dz, Math.min(9, 1 / Math.max(.10, s.y / flat + dz * slope)));
    U.uShadeAt.value.set(x, z, 260, s.y > .02 ? .92 : .3); this.a.array.set(list.subarray(0, n * 4)); this.a.needsUpdate = true; this.g.instanceCount = n; const old = gl.getRenderTarget(); gl.setRenderTarget(this.t); gl.setClearColor(0, 0); gl.clear(); gl.render(this.s, this.c); gl.setRenderTarget(old);
  }
}
const NEAR = 900, FAR = 5000;
export class Trees extends Group {
  constructor(core) {
    super(); this.core = core; this.at = new Vector3(1e9, 0, 0); this.shade = new Shade(1400); this.list = new Float32Array(1400 * 4); const m = KIND => new ShaderMaterial({ defines: { KIND }, vertexShader: 'uniform float uT;' + VERT, fragmentShader: FRAG, uniforms: { ...U } }), many = (g, k, n) => { const i = new InstancedMesh(g, k, n); i.frustumCulled = false; i.count = 0; this.add(i); return i; };
    const M = [0, 1, 2, 3].map(m); this.sets = [[many(fir(6, 7), M[0], NEAR), many(fir(5, 4), M[0], FAR)], [many(leafy(5, 8, 5), M[1], NEAR), many(leafy(3, 5, 2), M[1], FAR)], [many(rock(), M[2], NEAR), many(rock(), M[2], FAR)], [many(serac(), M[3], NEAR), many(serac(), M[3], FAR)]]; this.also = [];
  }
  reset(slope) { this.at.set(1e9, 0, 0); this.slope = slope; }
  update(gl, p, reach = 520) {
    if (this.at.distanceTo(p) < 24) return; this.at.copy(p); const t = this.core.trees(p.x, p.z - reach * .35, reach), m = new Matrix4(), q = new Quaternion(), s = new Vector3(), o = new Vector3(), up = new Vector3(0, 1, 0), n = [0, 0, 0, 0, 0, 0, 0, 0], cx = p.x, cz = p.z - 70; let c = 0;
    for (let i = 0; i < t.length; i += 7) {
      const h = t[i + 3], r = t[i + 4], k = t[i + 5], wide = k >= 2 ? h * (1 + r * .5) * (k === 3 ? .8 : 1) : h * (.85 + r * .4); m.compose(o.set(t[i], t[i + 1], t[i + 2]), q.setFromAxisAngle(up, r * 6.28), s.set(wide, k === 2 ? h * (.8 + r * .5) : h, wide));
      const far = Math.hypot(t[i] - p.x, t[i + 2] - p.z) < 105 && n[k * 2] < NEAR ? 0 : 1, j = k * 2 + far; if (n[j] < (far ? FAR : NEAR)) this.sets[k][far].setMatrixAt(n[j]++, m);
      if (c < 1400 && Math.abs(t[i] - cx) < 175 && Math.abs(t[i + 2] - cz) < 175) this.list.set([t[i], t[i + 2], h, k], c++ * 4);
    }
    for (const o of this.also) if (c < 1400 && Math.abs(o[0] - cx) < 175 && Math.abs(o[1] - cz) < 175) this.list.set(o, c++ * 4);
    this.sets.flat().forEach((x, i) => { x.count = n[i]; x.visible = n[i] > 0; x.instanceMatrix.needsUpdate = true; }); this.shade.draw(gl, this.list, c, cx, cz, this.slope || .35);
  }
}
