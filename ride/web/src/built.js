// What has been put on the mountain for today: ramps, rails, markers, the gate and the finish.
import { BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { INVITES } from './invite.js';
import { GLSL, U } from './light.js';
import { SURFACE } from './ground.js';
const Y = new Vector3(0, 1, 0);
// aR: metres from the lip, across, wall
const RAMP = { v: `attribute vec4 aR;varying vec3 vP,vN;varying vec4 vR;void main(){vP=position;vN=normal;vR=aR;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  f: `precision highp float;varying vec3 vP,vN;varying vec4 vR;uniform vec3 uTint;uniform float uBeat;${GLSL}${SURFACE}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);vec3 e=v/dist,n=normalize(vN);if(dot(n,e)>0.)n=-n;vec3 c;float sh=shade(vP);
 if(vR.w>.5)c=surface(vP,n,vec4(1.,.8*(1.-vR.z),1.,0.),dist,e)*mix(vec3(.93,.96,1.),vec3(.62,.70,.84),vR.z);
 else{float b=vR.x*4.6,g=fract(b),fw=fwidth(b);float w=hash(vec2(floor(b),3.));vec3 a=mix(vec3(.30,.19,.10),vec3(.46,.32,.19),w)*(.8+.4*vn(vec2(vR.y*2.,floor(b)*7.+vR.x*20.)))*(1.-.75*smoothstep(.05+fw,.0,min(g,1.-g))*smoothstep(.9,.2,fw))*(1.-.45*vR.z);c=a*(uKey*max(dot(n,uSun),0.)*sh+uAmb*(.7+.3*n.y)+lamp(vP,n));}
 // Dye along the lip and up both sides, so the take-off reads from far away
 float line=max(smoothstep(.20,.17,abs(vR.x-.34)),max(smoothstep(.06,.04,abs(abs(vR.y)-.96)),smoothstep(.07,.04,abs(vR.x-1.6-abs(vR.y)*.9))*step(abs(vR.y),.45)))*(1.-vR.z);vec3 t=uTint*(uKey*.7+uAmb*.8+uAir.z*(.5+.6*uBeat))+lamp(vP,n)*uTint*.5;c=mix(c,t,line*.88);
 gl_FragColor=vec4(show(air(c,v,dist)),1.);}` };
const plain = (body, extra = {}) => new ShaderMaterial({ uniforms: { ...U, ...extra }, vertexShader: `varying vec3 vP,vN,vL;varying float vR;void main(){mat4 m=modelMatrix;
#ifdef USE_INSTANCING
 m=m*instanceMatrix;
#endif
 vec4 w=m*vec4(position,1.);vL=position;vP=w.xyz;vR=fract(m[3].x*.37+m[3].z*.13);vN=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `precision highp float;varying vec3 vP,vN,vL;varying float vR;uniform vec3 uTint;uniform float uBeat;${GLSL}void main(){vec3 v=vP-cameraPosition,n=normalize(vN);float d=length(v);vec3 e=v/d,c;${body}gl_FragColor=vec4(show(air(c,v,d*.8)),1.);}` });
const metal = () => plain(`vec3 r=reflect(e,n);c=skyBase(vec3(r.x,abs(r.y),r.z))*.55+uKey*pow(max(dot(r,uSun),0.),60.)*2.+vec3(.12)*(uKey*max(dot(n,uSun),0.)+uAmb)+lamp(vP,n)*.4;`);
const bark = () => plain(`float g=vn(vec2(atan(vL.x,vL.z)*9.,vL.y*22.));vec3 a=mix(vec3(.10,.065,.04),vec3(.30,.21,.13),g);c=a*(uKey*max(dot(n,uSun),0.)+uAmb*(.6+.4*n.y)+lamp(vP,n));`);
const pole = () => plain(`float t=vL.y+.5;vec3 a=mix(vec3(.05),uTint,smoothstep(.62,.63,t));c=a*(uKey*(.35+.65*max(dot(n,uSun),0.))+uAmb+lamp(vP,n))+uTint*smoothstep(.93,.94,t)*(.25+uAir.z*1.1+uBeat*(.5+uAir.z));`);
const inflated = () => new ShaderMaterial({ side: 2, uniforms: { ...U }, vertexShader: `attribute vec2 aQ;varying vec3 vP,vN;varying vec2 vQ;void main(){vP=position;vN=normal;vQ=aQ;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: `precision highp float;varying vec3 vP,vN;varying vec2 vQ;uniform vec3 uTint;uniform float uBeat;${GLSL}${SURFACE}void main(){vec3 v=vP-cameraPosition,n=normalize(vN);float d=length(v);vec3 e=v/d;float k=vQ.x/1.5,seam=smoothstep(.10,.0,abs(fract(k)-.5)*-1.+.5),s=step(.5,fract(k*.5));n=normalize(n+vec3(0.,(vn(vQ*vec2(3.,2.))-.5)*.25,0.));vec3 a=mix(vec3(.90,.90,.88),mix(uTint,vec3(.5),.12),s)*(1.-.42*seam);float nl=max((dot(n,uSun)+.25)/1.25,0.),sp=pow(max(dot(reflect(e,n),uSun),0.),24.);vec3 c=a*(uKey*nl+uAmb*(.68+.32*n.y)+lamp(vP,n))+uKey*sp*.22+mix(vec3(.9,.8,.6),uTint,s)*uAir.z*(.10+.14*uBeat)*a;c+=skyBase(reflect(e,n)*vec3(1.,sign(reflect(e,n).y),1.))*pow(1.-max(dot(n,-e),0.),4.)*.35;gl_FragColor=vec4(show(air(c,v,d*.8)),1.);}` });
/** A flag for each of the ten, side by side in one picture: their colour, and what is drawn on it */
const CELL = 128, TALL = 150, flags = () => { const all = Object.values(INVITES), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = CELL * all.length; c.height = TALL; all.forEach(({ flag: [dye, d] }, i) => { g.fillStyle = dye; g.fillRect(i * CELL, 0, CELL, TALL); g.save(); g.translate(i * CELL + 25, 26); g.scale(3.25, 3.25); g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); g.restore(); }); const t = new CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t; };
const cloth = map => new ShaderMaterial({ side: 2, uniforms: { ...U, uMap: { value: map } }, vertexShader: `attribute vec3 aF;uniform float uT;varying vec3 vP,vN;varying vec2 vF;void main(){vec3 p=position;float v=aF.y,s=aF.z*2.4,a=uT*2.3+s,b=uT*5.7+s+aF.x*30.;p.z+=v*(.16*sin(a)+.05)+v*v*.07*sin(b);p.y+=v*v*.05*(1.-cos(a));vP=p;vN=normalize(vec3(-v*v*.5*cos(b),.18*sin(a),1.));vF=aF.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader: `precision highp float;varying vec3 vP,vN;varying vec2 vF;uniform sampler2D uMap;${GLSL}void main(){vec3 v=vP-cameraPosition,n=normalize(vN);float d=length(v);vec3 e=v/d,a=pow(texture2D(uMap,vF).rgb,vec3(2.2));if(dot(n,e)>0.)n=-n;float l=dot(n,uSun);vec3 c=a*(uKey*(max(l,0.)*.8+max(-l,0.)*.45+.12)+uAmb*.9+lamp(vP,n)+uAir.z*.22);gl_FragColor=vec4(show(air(c,v,d*.8)),1.);}` });
const bar = (a, b, r, m, sides = 10) => { const d = new Vector3().subVectors(b, a), l = d.length(), x = new Mesh(new CylinderGeometry(r, r, l, sides, 1), m); x.position.copy(a).addScaledVector(d, .5); x.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); return x; };

export class Built extends Group {
  constructor(core) { super(); this.core = core; this.ramp = new ShaderMaterial({ vertexShader: RAMP.v, fragmentShader: RAMP.f, uniforms: { ...U }, side: 2 }); this.m = { metal: metal(), bark: bark(), pole: pole(), air: inflated() }; }
  /** One flag at the start for everyone there has been an ending with. Each keeps its own place on the line. */
  fly(names) {
    for (const m of this.line ?? []) { this.remove(m); m.geometry.dispose(); } this.line = []; if (!names.length) return; this.m.cloth ??= cloth(flags()); const all = Object.keys(INVITES), n = all.length, x = this.core.route(6), z = -6.05, half = 6.75, base = Math.max(this.core.height(x - half, z), this.core.height(x + half, z)) + 5.35, at = u => new Vector3(x + u * half, base - .42 * (1 - u * u), z), W = .92, H = 1.08, p = [], f = [], ix = [];
    for (const name of names) { const i = all.indexOf(name), mid = (i + .5) / n * 2 - 1, I = 6, J = 8, k = p.length / 3; for (let j = 0; j <= J; j++) for (let q = 0; q <= I; q++) { const u = q / I, v = j / J * (1 - .18 * (1 - Math.abs(2 * u - 1))), o = at(mid + (u - .5) * W / half); p.push(o.x, o.y - v * H, o.z); f.push((i + .02 + u * .96) / n, v, i); } for (let j = 0; j < J; j++) for (let q = 0; q < I; q++) { const a = k + j * (I + 1) + q; ix.push(a, a + I + 1, a + 1, a + 1, a + I + 1, a + I + 2); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aF', new BufferAttribute(new Float32Array(f), 3)); g.setIndex(ix); this.line = [new Mesh(g, this.m.cloth), new Mesh(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 6 - 1))), 40, .016, 5), this.m.metal)]; this.line.forEach(m => { m.frustumCulled = false; this.add(m); });
  }
  clear() { this.line = []; for (const c of [...this.children]) { this.remove(c); c.geometry?.dispose(); c.dispose?.(); } }
  /** One ramp: the riding surface, then its walls */
  jump(k, snowy) {
    const S = 24, W = 18, p = [], r = [], ix = [], push = (s, l, y, wall) => { const x = k.x + k.dx * s - k.dz * l, z = k.z + k.dz * s + k.dx * l; p.push(x, y ?? this.core.height(x, z) + .015, z); r.push(k.len - s, l / k.w, wall ? 1 : 0, snowy ? 1 : 0); return p.length / 3 - 1; };
    const half = k.w + .8, top = []; for (let j = 0; j <= S; j++) for (let i = 0; i <= W; i++) top.push(push(Math.min(j / S * k.len, k.len - .004), (i / W * 2 - 1) * half)); const w = W + 1;
    for (let j = 0; j < S; j++) for (let i = 0; i < W; i++) { const a = j * w + i; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    const wall = []; for (let i = 0; i <= W; i++) { const l = (i / W * 2 - 1) * half, q = top[S * w + i], x = k.x + k.dx * (k.len + .12) - k.dz * l, z = k.z + k.dz * (k.len + .12) + k.dx * l; wall.push([push(k.len - .004, l, p[q * 3 + 1], true), push(k.len + .12, l, this.core.height(x, z) - .5, true)]); }
    for (let i = 0; i < W; i++) ix.push(wall[i][0], wall[i + 1][0], wall[i][1], wall[i + 1][0], wall[i + 1][1], wall[i][1]);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aR', new BufferAttribute(new Float32Array(r), 4)); g.setIndex(ix); g.computeVertexNormals(); this.add(new Mesh(g, this.ramp));
  }
  build(info) {
    this.clear(); const { core } = this, b = core.built(info), M = new Matrix4(), q = new Quaternion(), poles = [], at = (x, z, h = 1.7) => poles.push([x, core.height(x, z), z, h]);
    for (const k of b.jumps) { this.jump(k, core.snow(k.x, k.z) > .5); if (k.w > 1.5) for (const s of [-1, 1]) at(k.x + k.dx * k.len - k.dz * s * (k.w + 1.1), k.z + k.dz * k.len + k.dx * s * (k.w + 1.1), 2.2); }
    for (const r of b.rails) {
      const a = new Vector3(...r.a), c = new Vector3(...r.b), n = Math.max(2, Math.round(a.distanceTo(c) / 4.5)), side = new Vector3().subVectors(c, a).cross(Y).normalize();
      if (r.log) this.add(bar(a.clone().setY(a.y - .2), c.clone().setY(c.y - .2), .2, this.m.bark, 14)); else for (const s of [-.09, .09]) this.add(bar(a.clone().addScaledVector(side, s).setY(a.y - .035), c.clone().addScaledVector(side, s).setY(c.y - .035), .035, this.m.metal));
      for (let i = 0; i <= n; i++) { const p = a.clone().lerp(c, (i + .15) / (n + .3)), y = core.height(p.x, p.z); this.add(bar(new Vector3(p.x, y - .3, p.z), p.clone().setY(p.y - (r.log ? .3 : .06)), r.log ? .09 : .04, r.log ? this.m.bark : this.m.metal, 8)); }
    }
    for (let d = 60, s = 1; d < info.len - 30; d += 46, s = -s) { const x = core.route(d) + s * Math.min(core.width(d) * .55, 13); at(x, -d); }
    for (const l of core.lanes(info).slice(1)) if (l.way !== 'tunnel') for (let d = l.d0 + 70, s = 1; d < l.d1 - 70; d += 52, s = -s) { const q = core.lane(l.i, d), o = core.lane(0, d); if (Math.abs(q.x - o.x) > q.w + o.w) at(q.line + s * Math.min(q.w * .55, 11), -d); }
    this.arch(6, 7.5); this.arch(info.len, 13);
    const m = new InstancedMesh(new CylinderGeometry(.028, .034, 1, 7), this.m.pole, poles.length); poles.forEach(([x, y, z, h], i) => m.setMatrixAt(i, M.compose(new Vector3(x, y + h / 2 - .15, z), q, new Vector3(1.3, h, 1.3)))); m.frustumCulled = false; this.add(m); this.count = poles.length;
  }
  /** An inflated arch across the way */
  arch(d, half) {
    const x = this.core.route(d), z = -d, L = this.core.height(x - half, z), R = this.core.height(x + half, z), N = 56, S = 18, rise = 6.4, thick = .52, P = t => { const a = t * Math.PI, c = Math.cos(a), k = Math.sin(a), u = -Math.sign(c) * Math.abs(c) ** .55, h = Math.abs(k) ** .55; return new Vector3(x + u * half, L + (R - L) * (u + 1) / 2 - .25 + h * rise, z); }, p = [], n = [], q = [], ix = []; let far = 0;
    for (let i = 0; i <= N; i++) { const t = i / N, c = P(t), f = P(Math.min(1, t + .004)).sub(P(Math.max(0, t - .004))).normalize(), out = new Vector3(-f.y, f.x, 0); if (i) far += c.distanceTo(P((i - 1) / N)); for (let j = 0; j <= S; j++) { const b = j / S * 6.2832, o = out.clone().multiplyScalar(Math.cos(b)); o.z = Math.sin(b); p.push(c.x + o.x * thick, c.y + o.y * thick, c.z + o.z * thick); n.push(o.x, o.y, o.z); q.push(far, b); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const k = i * (S + 1) + j; ix.push(k, k + S + 1, k + 1, k + 1, k + S + 1, k + S + 2); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('aQ', new BufferAttribute(new Float32Array(q), 2)); g.setIndex(ix); this.add(new Mesh(g, this.m.air));
  }
}
