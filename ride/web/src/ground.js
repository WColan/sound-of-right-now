// Terrain in squares: 1 m detail at your feet, 64 m on the horizon, each level melting into the next.
import { BufferAttribute, BufferGeometry, Group, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import { N, POINT } from './core.js';
import { GLSL, U } from './light.js';

const TOP = 2048, LEVELS = 7, REACH = 2.4, V = (N + 1) ** 2 + 4 * (N + 1);
const VERT = `attribute vec4 aN;attribute float aC;uniform vec2 uReach;varying vec3 vP;varying vec4 vN;
void main(){vec4 w=modelMatrix*vec4(position,1.);float d=distance(w.xz,cameraPosition.xz);w.y+=(aC-position.y)*smoothstep(uReach.x,uReach.y,d);vP=w.xyz;vN=aN;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec3 vP;varying vec4 vN;uniform vec4 uRider;uniform vec3 uRiderUp;${GLSL}
// Shadow of the rider: how close the way to the light passes to three points on the body
float shade(){vec3 a=uRider.xyz-vP;if(dot(a,a)>900.||uSun.y<.02)return 1.;float s=1.;for(int i=0;i<4;i++){vec3 q=a+uRiderUp*(.08+.5*float(i));float t=max(dot(q,uSun),0.);vec3 r=q-uSun*t;if(i==0)r*=.62;s*=smoothstep(.12,.34+t*.045,length(r));}return s;}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);vec3 e=v/dist;
 vec3 n=vec3(vN.x,0.,vN.y);n.y=sqrt(max(1.-dot(n,n),.01));
 float near=exp(-dist/42.),mid=exp(-dist/260.);vec2 p=vP.xz;
 // Wind ripples and soft lumps too small for the mesh
 vec2 g=vec2(vn(p*.9+7.)-vn(p*.9+vec2(7.35,7.)),vn(p*.9+7.)-vn(p*.9+vec2(7.,7.35)))*.55*mid+vec2(vn(p*4.3)-vn(p*4.3+vec2(.4,0.)),vn(p*4.3)-vn(p*4.3+vec2(0.,.4)))*.34*near*(1.-.6*vN.w);
 float cord=p.x*26.,cw=fwidth(cord);g.x+=cos(cord)*.20*vN.w*smoothstep(2.4,.5,cw)*near;
 n=normalize(n+vec3(g.x,0.,g.y));
 float steep=smoothstep(.80,.66,sqrt(max(1.-dot(vN.xy,vN.xy),0.))+(vn(p*.11)-.5)*.16+(vn(p*.6)-.5)*.10);
 float rough=vn(p*1.7)*.6+vn(p*6.)*.4;vec3 rock=mix(vec3(.10,.10,.115),vec3(.27,.25,.24),rough);
 float ndl=dot(n,uSun),sh=vN.z*shade(),lit=max(ndl,0.)*sh;
 // Light enters snow and comes out again a little further on, bluer
 float wrap=max((ndl+.32)/1.32,0.)*mix(.35,1.,sh);
 vec3 snow=vec3(.93,.945,.96)*(uKey*(lit*.80+wrap*.17)+uAmb*(.72+.28*n.y)*(.80+.20*sh))+uB*.05*(1.-sh);
 vec3 h=normalize(uSun-e);float spec=pow(max(dot(n,h),0.),38.)*.16*sh;snow+=uKey*spec;
 // Crystals facing just the right way
 if(dist<55.){vec2 c=floor(p*34.);float r=hash(c),tw=fract(r*37.+dot(e,vec3(19.,31.,23.))*(.6+r));vec2 q=fract(p*34.)-.5;snow+=uKey*step(.972,r)*smoothstep(.93,1.,tw)*smoothstep(.4,.05,length(q))*sh*2.2*exp(-dist/20.);}
 vec3 c=mix(snow,rock*(uKey*lit+uAmb*1.1),steep*(1.-vN.w));
 gl_FragColor=vec4(show(air(c,v,dist)),1.);}`;

const index = (() => {
  const W = N + 1, a = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * W + i; (i + j) & 1 ? a.push(k, k + W, k + 1, k + 1, k + W, k + W + 1) : a.push(k, k + W, k + W + 1, k, k + W + 1, k + 1); }
  // Skirts hang from each edge so neighbours of different detail never show a gap
  const edge = [i => i, i => i * W + N, i => N * W + N - i, i => (N - i) * W];
  edge.forEach((e, s) => { for (let i = 0; i < N; i++) { const t = W * W + s * W + i; a.push(e(i), e(i + 1), t, e(i + 1), t + 1, t); } });
  return { edge, tri: new BufferAttribute(new Uint16Array(a), 1) };
})();

export class Ground extends Group {
  constructor(core) {
    super(); this.core = core; this.tiles = new Map(); this.sun = new Vector3(); this.age = 0;
    this.mats = Array.from({ length: LEVELS }, (_, l) => { const r = (TOP >> l) * REACH; return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uReach: { value: { x: r * .72, y: r * .98 } } } }); });
  }
  reset() { for (const t of this.tiles.values()) this.drop(t); this.tiles.clear(); }
  drop(t) { this.remove(t.mesh); t.mesh.geometry.dispose(); }
  make(l, i, j, old) {
    const size = TOP >> l, step = size / N, x0 = i * size, z0 = j * size, p = this.core.tile(x0, z0, size, this.sun), W = N + 1;
    const pos = new Float32Array(V * 3), nor = new Float32Array(V * 4), co = new Float32Array(V); let lo = 1e9, hi = -1e9;
    const put = (k, a, b, drop) => { const q = (b * W + a) * POINT, y = p[q]; pos[k * 3] = a * step; pos[k * 3 + 1] = y - drop; pos[k * 3 + 2] = b * step; co[k] = p[q + 1] - drop; nor.set([p[q + 2], p[q + 3], p[q + 4], p[q + 5]], k * 4); if (y < lo) lo = y; if (y > hi) hi = y; };
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) put(b * W + a, a, b, 0);
    index.edge.forEach((e, s) => { for (let k = 0; k < W; k++) { const c = e(k); put(W * W + s * W + k, c % W, c / W | 0, step * 1.5); } });
    const g = new BufferGeometry(); g.setIndex(index.tri); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aN', new BufferAttribute(nor, 4)); g.setAttribute('aC', new BufferAttribute(co, 1));
    g.boundingSphere = new Sphere(new Vector3(size / 2, (lo + hi) / 2, size / 2), Math.hypot(size * .71, (hi - lo) / 2 + step * 2));
    if (old) { old.mesh.geometry.dispose(); old.mesh.geometry = g; old.sun = this.sun.clone(); return old; }
    const mesh = new Mesh(g, this.mats[l]); mesh.position.set(x0, 0, z0); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.visible = false; this.add(mesh); return { mesh, sun: this.sun.clone(), used: 0 };
  }
  /** Choose squares for this viewpoint, making new ones for at most `ms`. Returns how many are still wanted. */
  update(cam, sun, ms = 2.5) {
    this.sun.copy(sun); this.age++; const want = [], show = [], key = (l, i, j) => l * 1e8 + (i + 4000) * 1e4 + j + 4000;
    const near = (l, i, j) => { const s = TOP >> l, dx = Math.max(i * s - cam.x, 0, cam.x - (i + 1) * s), dz = Math.max(j * s - cam.z, 0, cam.z - (j + 1) * s); return Math.hypot(dx, dz); };
    const have = (l, i, j) => { const t = this.tiles.get(key(l, i, j)); if (t) t.used = this.age; return t; };
    const visit = (l, i, j) => {
      const t = have(l, i, j); if (!t) { want.push([l - 100 + near(l, i, j) * 1e-5, l, i, j]); return; }
      if (l < LEVELS - 1 && near(l, i, j) < (TOP >> (l + 1)) * REACH) {
        const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [l + 1, i * 2 + a, j * 2 + b]), missing = kids.filter(k => !have(...k));
        if (!missing.length) return kids.forEach(k => visit(...k)); missing.forEach(k => want.push([near(...k) / (TOP >> k[0]), ...k]));
      }
      show.push(t);
    };
    for (let j = -4; j <= 1; j++) for (let i = -3; i < 3; i++) if (near(0, i, j) < 7200) visit(0, i, j);
    for (const t of this.tiles.values()) t.mesh.visible = false; for (const t of show) t.mesh.visible = true;
    want.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let made = 0;
    for (const [, l, i, j] of want) { if (made && performance.now() - t0 > ms) break; const t = this.make(l, i, j); t.used = this.age; this.tiles.set(key(l, i, j), t); made++; }
    if (!want.length) for (const [k, t] of this.tiles) if (t.sun.dot(this.sun) < .99996) { const l = Math.floor(k / 1e8), r = k - l * 1e8; this.make(l, Math.floor(r / 1e4) - 4000, r % 1e4 - 4000, t); break; } // follow the Sun, a square at a time
    if (this.tiles.size > 460) for (const [k, t] of this.tiles) if (this.age - t.used > 240) { this.drop(t); this.tiles.delete(k); }
    return want.length - made;
  }
}
