// Trees and rocks, and the shadows they lay on the ground.
import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, Matrix4, Mesh, OrthographicCamera, Quaternion, RGBAFormat, CustomBlending, MaxEquation, OneFactor, Scene, ShaderMaterial, Vector3, WebGLRenderTarget } from 'three';
import { GLSL, U } from './light.js';
// aS: 0 on the trunk, else how open to the sky. aE: along the branches, and out from the trunk. aW: how much snow lies here
const VERT = `attribute float aS,aW;attribute vec2 aE;varying vec3 vP,vN;varying float vS,vR,vW;varying vec2 vE;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vR=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);
#if KIND<2
 float s=position.y*position.y;w.x+=(sin(uT*.9+instanceMatrix[3].x*.3)*.5+sin(uT*2.3+instanceMatrix[3].z+position.y*4.)*.16)*.05*s*length(instanceMatrix[1].xyz)*.12*(KIND==1?2.4:1.);
#endif
 vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vS=aS;vE=aE;vW=aW;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec3 vP,vN;varying float vS,vR,vW;varying vec2 vE;uniform vec4 uEarth;uniform vec3 uRock;uniform vec4 uSpot;${GLSL}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);if(dist<7.&&hash(gl_FragCoord.xy)>dist*.28-.9)discard;vec3 n=normalize(vN),e=v/dist;float near=exp(-dist/45.),k=vn(vP.xz*3.+vP.y*2.),thin=.35,snowy=0.,ao=1.;vec3 a;
#if KIND==0
 bool wood=vS<.01;if(!wood){ // Boughs taper to a tip, and needles fray their edges
  float b=vE.x+vR*7.,q=vE.y,arm=abs(fract(b)-.5)*2.,r=hash(vec2(floor(b),vR*90.));float fray=vn(vec2(b*13.,q*7.+vR*40.))*.6+vn(vec2(b*31.,q*15.))*.4;float edge=(1.-.10*r)-(.64*pow(arm,1.2))*smoothstep(.12,.85,q)-(fray-.35)*.34*smoothstep(.2,.8,q);if(q>edge)discard;
  bool top=gl_FrontFacing;if(!top)n=normalize(vec3(n.x,-.35,n.z));float needle=vn(vec2(b*24.,q*9.))-.5,side=(fract(b)-.5)*2.;vec3 u=normalize(cross(n,vec3(0.,1.,0.))+1e-4);n=normalize(n+u*(side*.55+needle*1.1*near));
  a=mix(vec3(.011,.032,.020),vec3(.046,.098,.040),clamp(q*.75+needle*.8*near+vR*.25,0.,1.));ao=mix(.42,1.,smoothstep(.1,.95,q))*(top?1.:.55);
  float lump=vn(vec2(b*1.7+vR*50.,q*3.1+vS*19.));float lie=vW*.60+(1.-arm)*.20+(lump-.5)*.95+(fray-.5)*.45+(vS-.6)*.18-.34*smoothstep(.72,1.,q)-.30*smoothstep(.32,.05,q);snowy=top?smoothstep(.44,.56,lie)*step(.05,vW):0.;thin*=1.-snowy;}
 else{a=vec3(.075,.052,.036)*(.6+.8*vn(vec2(atan(vN.x,vN.z)*5.,vP.y*2.2)));thin=0.;}
#elif KIND==1
 bool wood=vS<.01;float leaf=vn(vP.xz*8.+vP.y*7.);if(!wood){float rag=vn(vP.xy*5.3+vP.z*3.)*.55+vn(vP.zy*11.+vP.x*5.)*.45;if(abs(dot(n,e))<.62*rag-.02)discard;vec3 r=vec3(vn(vP.xy*6.+vP.z),vn(vP.yz*6.),vn(vP.zx*6.))-.5;n=normalize(n+r*1.5*(.35+.65*near));}
 vec3 lush=mix(vec3(.026,.066,.014),vec3(.120,.195,.042),leaf*.6+vR*.5),dry=mix(vec3(.17,.10,.03),vec3(.34,.22,.06),leaf);ao=.35+.75*vS;a=wood?vec3(.07,.05,.035)*(.6+k):mix(dry,lush,smoothstep(.05,.45,uEarth.z+vR*.2));snowy=wood?0.:smoothstep(.55,.85,n.y*.7+vW*.65+(leaf-.5)*.6-.12)*step(.3,vW);thin=.9*(wood?0.:1.);
#elif KIND==3
 vec3 q=(vec3(vn(vP.xy*1.3),vn(vP.yz*1.3),vn(vP.zx*1.3))-.5);n=normalize(n+q*.5+(vec3(vn(vP.xy*5.),vn(vP.yz*5.),vn(vP.zx*5.))-.5)*.35*near);float band=vn(vec2(vP.x*.5+vP.z*.5,vP.y*1.6+k*.6)),crack=smoothstep(.05,.0,abs(vn(vP.xy*.9+vP.z*.6)-.5));a=mix(vec3(.12,.36,.50),vec3(.62,.82,.90),smoothstep(.2,.8,band))+crack*.18;snowy=smoothstep(.42,.70,n.y+(k-.5)*.4);thin=.6*(1.-snowy);
#else
 vec3 g=vec3(vn(vP.xy*2.1+vP.z),vn(vP.yz*2.1),vn(vP.zx*2.1))-.5,g2=vec3(vn(vP.xy*9.+vP.z*4.),vn(vP.yz*9.),vn(vP.zx*9.))-.5;float grit=vn(vP.xz*17.+vP.y*13.),m=vn(vP.xz*.9+vP.y*1.4+vR*30.);float up=n.y;n=normalize(n+g*.55+g2*.42*near);
 a=mix(vec3(.105,.105,.115),vec3(.31,.29,.275),m*.65+grit*.35)*uRock;a=mix(a,mix(vec3(.38,.20,.11),vec3(.66,.43,.26),vn(vec2(vP.y*2.2+k*.8+vR*9.,2.))),max(uEarth.x,uSpot.x*.8));a=mix(a,vec3(.042,.040,.044)*(.7+.9*m),uEarth.y);a=mix(a,vec3(.10,.13,.045),smoothstep(.60,.78,vn(vP.xz*1.7+vP.y)+up*.12)*uEarth.z*(1.-vW)*.8*(1.-uEarth.x)*(1.-uEarth.y));
 ao=mix(.5,1.,smoothstep(-.55,.5,up));snowy=smoothstep(.40,.60,up+(k-.5)*.35+(grit-.5)*.18*near-.24*(1.-vW))*step(.2,vW);thin=0.;
#endif
 float nl=dot(n,uSun),l=max(nl*.82+.18,0.);vec3 c=a*ao*(uKey*l+uAmb*(.58+.42*n.y)+lamp(vP,n))+a*uKey*pow(max(dot(e,uSun),0.),5.)*thin;
 if(snowy>.01){vec3 sn=normalize(n+vec3(0.,.5,0.));float w=max((dot(sn,uSun)+.32)/1.32,0.);vec3 s=vec3(.93,.945,.96)*(uKey*(max(dot(sn,uSun),0.)*.62+w*.32)+uAmb*(.74+.28*sn.y)*(.6+.4*ao)+lamp(vP,sn));c=mix(c,s,snowy);}
 gl_FragColor=vec4(show(air(c,v,dist)),1.);}`;
/** `push` takes a point, how open it is, where it is on its branch, and which way it faces */
function shape(build) {
  const p = [], s = [], e = [], n = [], ix = []; let faced = true; const push = (x, y, z, w, u = 0, q = 0, d = null) => { p.push(x, y, z); s.push(w); e.push(u, q); if (d) n.push(...d); else faced = false; return p.length / 3 - 1; }; build(push, ix);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aS', new BufferAttribute(new Float32Array(s), 1)); g.setAttribute('aE', new BufferAttribute(new Float32Array(e), 2)); g.setIndex(ix); if (faced) g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); else g.computeVertexNormals(); return g;
}
const rnd = k => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
const post = (push, ix, r, h, N = 7) => { const at = (i, y, k) => { const a = i / N * 6.2832, c = Math.cos(a), d = Math.sin(a); return push(c * r * k, y, d * r * k, 0, 0, 0, [c, 0, d]); }, b = [], t = []; for (let i = 0; i <= N; i++) { b.push(at(i, -.04, 1.25)); t.push(at(i, h, .55)); } for (let i = 0; i < N; i++) ix.push(b[i], t[i], b[i + 1], b[i + 1], t[i], t[i + 1]); };
/** Tiers of boughs on a trunk, each curving down and then up at the tips. Unit height. */
const fir = (layers, sides, rows, wide = .235) => shape((push, ix) => {
  for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1), R = wide * (1 - t) ** .82 * (.90 + .20 * rnd(l + 2)) + .016, y = .085 + .84 * t, rise = (.200 - .085 * t) * (6 / layers) ** .62, arms = Math.round(12 - 6 * t), turn = rnd(l * 7 + 1) * 6.28, tilt = (rnd(l * 3 + 5) - .5) * .05, ring = [];
    for (let j = 0; j <= rows; j++) { const q = j / rows, r = R * (.05 + .95 * q), h = y + rise * (1 - q) ** 1.5 - .018 * Math.sin(q * Math.PI) + .010 * q * q, row = []; for (let i = 0; i <= sides; i++) { const a = i / sides * 6.2832 + turn, c = Math.cos(a), d = Math.sin(a), up = .55 + .55 * q, m = Math.hypot(1, up); row.push(push(c * r, Math.min(1, h + tilt * c * q), d * r, .35 + .6 * t, i / sides * arms, q, [c / m, up / m, d / m])); } ring.push(row); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const [a, b, c, d] = [ring[j][i], ring[j][i + 1], ring[j + 1][i], ring[j + 1][i + 1]]; if (j) ix.push(a, b, c, b, d, c); else ix.push(a, d, c); }
  }
  post(push, ix, .020, .55);
});
/** A rounded ball added to a shape. `form` moves the surface in or out by direction. */
function ball(push, ix, [cx, cy, cz], [rx, ry, rz], rows, cols, form, open) {
  const at = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const a = (i % cols) / cols * 6.2832, b = j / rows * Math.PI, d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], q = form(d); at.push([cx + d[0] * q * rx, cy + d[1] * q * ry, cz + d[2] * q * rz, open(d[1])]); }
  // Even out the facing over each point's neighbours, so no edges show
  const W = cols + 1, P = (j, i) => at[Math.max(0, Math.min(rows, j)) * W + (i + cols) % cols], id = at.map((q, k) => { const j = k / W | 0, i = k % W, u = P(j, i + 1), v = P(j, i - 1), s = P(j + 1, i), t = P(j - 1, i), A = [0, 1, 2].map(m => u[m] - v[m]), B = [0, 1, 2].map(m => t[m] - s[m]); let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const L = Math.hypot(...n); if (L < 1e-7 || j === 0 || j === rows) n = [0, j ? -1 : 1, 0]; else { n = n.map(x => x / L); if (n[0] * (q[0] - cx) + n[1] * (q[1] - cy) + n[2] * (q[2] - cz) < 0) n = n.map(x => -x); } return push(q[0], q[1], q[2], q[3], 0, 0, n); });
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = id[j * W + i], b = id[j * W + i + 1], c = id[(j + 1) * W + i], d = id[(j + 1) * W + i + 1]; ix.push(a, b, c, b, d, c); }
}
/** Cut by planes and then softened: how stone breaks and wears */
const hewn = (seed, planes, keep, soft, flat = 1) => { const N = Array.from({ length: planes }, (_, k) => { const y = 1 - 2 * (k + .5) / planes, a = k * 2.39996 + rnd(seed + k) * .9, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y * flat, r * Math.sin(a), keep + (1 - keep) * rnd(seed + k * 3 + 1)]; }); return d => { let s = 0; for (const n of N) { const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (c > .05) s += (c / n[3]) ** soft; } return Math.min(1.25, s ** (-1 / soft)); }; };
const leafy = (rows, cols, n) => shape((push, ix) => { post(push, ix, .026, .62); const lump = k => d => 1 + .13 * Math.sin(d[0] * 5 + k) * Math.sin(d[1] * 6 + k * 2) + .10 * Math.sin(d[2] * 7 + k * 3); ball(push, ix, [0, .70, 0], [.23, .25, .23], rows, cols, lump(1), y => .60 + .38 * y); for (let k = 0; k < n; k++) { const a = k * 2.4 + .5, r = .13 + .08 * rnd(k), q = .115 + .06 * rnd(k + 4); ball(push, ix, [Math.cos(a) * r, .50 + .34 * rnd(k + 9), Math.sin(a) * r], [q * 1.1, q, q * 1.1], rows, cols, lump(k + 3), y => .52 + .42 * y); } });
const rock = (rows, cols) => shape((push, ix) => ball(push, ix, [0, .28, 0], [.56, .50, .54], rows, cols, hewn(41, 15, .74, 13), y => .5 + .5 * y));
/** A leaning tower of ice */
const serac = (rows, cols) => shape((push, ix) => { const cut = hewn(7, 13, .80, 16, .5); ball(push, ix, [0, .42, 0], [.42, .70, .40], rows, cols, d => cut(d) * (1 - .22 * d[1]), () => .5); });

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
const NEAR = 900, FAR = 5000, CLOSE = 78;
export class Trees extends Group {
  constructor(core) {
    super(); this.core = core; this.at = new Vector3(1e9, 0, 0); this.shade = new Shade(1400); this.list = new Float32Array(1400 * 4); const m = KIND => new ShaderMaterial({ defines: { KIND }, vertexShader: 'uniform float uT;' + VERT, fragmentShader: FRAG, uniforms: { ...U }, side: KIND === 0 ? 2 : 0 }), many = (g, k, n) => { g.setAttribute('aW', new InstancedBufferAttribute(new Float32Array(n), 1)); const i = new InstancedMesh(g, k, n); i.frustumCulled = false; i.count = 0; this.add(i); return i; };
    const M = [0, 1, 2, 3].map(m); this.sets = [[many(fir(11, 10, 2), M[0], NEAR), many(fir(6, 6, 1, .25), M[0], FAR)], [many(leafy(5, 8, 8), M[1], NEAR), many(leafy(3, 5, 3), M[1], FAR)], [many(rock(14, 20), M[2], NEAR), many(rock(5, 8), M[2], FAR)], [many(serac(14, 18), M[3], NEAR), many(serac(6, 9), M[3], FAR)]]; this.also = [];
  }
  reset(slope) { this.at.set(1e9, 0, 0); this.slope = slope; }
  update(gl, p, reach = 520) {
    if (this.at.distanceTo(p) < 18) return; this.at.copy(p); const t = this.core.trees(p.x, p.z - reach * .35, reach), m = new Matrix4(), q = new Quaternion(), s = new Vector3(), o = new Vector3(), up = new Vector3(0, 1, 0), n = [0, 0, 0, 0, 0, 0, 0, 0], cx = p.x, cz = p.z - 70; let c = 0;
    for (let i = 0; i < t.length; i += 7) {
      const h = t[i + 3], r = t[i + 4], k = t[i + 5], wide = k >= 2 ? h * (1 + r * .5) * (k === 3 ? .8 : 1) : h * (.85 + r * .4); m.compose(o.set(t[i], t[i + 1], t[i + 2]), q.setFromAxisAngle(up, r * 6.28), s.set(wide, k === 2 ? h * (.8 + r * .5) : h, wide));
      const far = Math.hypot(t[i] - p.x, t[i + 2] - p.z) < CLOSE && n[k * 2] < NEAR ? 0 : 1, j = k * 2 + far; if (n[j] < (far ? FAR : NEAR)) { this.sets[k][far].geometry.attributes.aW.array[n[j]] = t[i + 6]; this.sets[k][far].setMatrixAt(n[j]++, m); }
      if (c < 1400 && Math.abs(t[i] - cx) < 175 && Math.abs(t[i + 2] - cz) < 175) this.list.set([t[i], t[i + 2], h, k], c++ * 4);
    }
    this.wood = c; for (const o of this.also) if (c < 1400 && Math.abs(o[0] - cx) < 175 && Math.abs(o[1] - cz) < 175) this.list.set(o, c++ * 4);
    this.sets.flat().forEach((x, i) => { x.count = n[i]; x.visible = n[i] > 0; x.instanceMatrix.needsUpdate = x.geometry.attributes.aW.needsUpdate = true; }); this.count = c; this.shade.draw(gl, this.list, c, cx, cz, this.slope || .35);
  }
}
