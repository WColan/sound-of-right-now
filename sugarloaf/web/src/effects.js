// Tracks, spray, falling weather, and the tune laid along the slope.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, ShaderMaterial, Vector3 } from 'three';
import { GLSL, U } from './light.js';
const loose = m => { m.frustumCulled = false; return m; }, attr = (n, k) => { const a = new BufferAttribute(new Float32Array(n * k), k); a.setUsage(DynamicDrawUsage); return a; };
const quad = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** The line left behind. One long strip, written over from its oldest end. */
export class Track extends Mesh {
  constructor(core, n = 1100) {
    const g = new BufferGeometry(), ix = []; g.setAttribute('position', attr(n * 2, 3)); g.setAttribute('aK', attr(n * 2, 4)); for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    // aK: across, depth, how loose the snow is, snow
    super(g, new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: 2, uniforms: { ...U }, vertexShader: `attribute vec4 aK;varying vec4 vK;varying vec3 vP;void main(){vK=aK;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `precision highp float;varying vec4 vK;varying vec3 vP;${GLSL}void main(){vec3 v=vP-cameraPosition;float d=length(v),x=abs(vK.x),p=vK.z,groove=smoothstep(mix(.72,.86,p),mix(.35,.62,p),x),rim=smoothstep(.62,.80,x)*smoothstep(1.,.86,x),rough=vn(vP.xz*17.);float side=sign(vK.x);vec3 l=uAmb*.74+uKey*.30;vec3 cut=mix(vec3(.10,.10,.11),mix(vec3(.72,.80,.95),vec3(.86,.91,.98),p),vK.w)*(l+lamp(vP,vec3(0.,1.,0.))*.5);float wall=smoothstep(.12,.72,x);cut*=1.-p*(.16*vn(vP.xz*6.)+wall*(.20+.16*side));vec3 lip=mix(vec3(.3),vec3(.95,.96,.98),vK.w)*(uKey*.85+uAmb+lamp(vP,vec3(0.,1.,0.)));vec3 c=mix(cut,lip,rim/(rim+groove+.001));float two=smoothstep(.13,.07,abs(x-.80))*(.45+.4*step(.45,fract(vP.z*3.1+vP.x*2.))+.3*rough);float bare=step(vK.w,.5);groove=mix(groove,two,bare);rim*=1.-bare;c=mix(c,cut,bare);float a=(groove*mix(.50+.35*rough,.95,p)*mix(.55,1.,vK.w)+rim*.75*rough*mix(.12,1.,vK.w))*vK.y*smoothstep(260.,120.,d);gl_FragColor=vec4(show(air(c,v,d)),a);}` }));
    this.core = core; this.n = n; loose(this); this.reset();
  }
  reset() { this.i = 0; this.on = false; this.geometry.attributes.aK.array.fill(0); this.geometry.attributes.aK.needsUpdate = true; this.last = new Vector3(1e9, 0, 0); }
  add(s, t) {
    const down = !s.air && !s.rail && !(s.down > 0); if (!down) { if (this.on) { this.put(s, 0, t); this.on = false; } return; }
    if (this.last.distanceToSquared(s) < .16) return; if (s.wet > .5 && s.snow < .5) { if (this.on) { this.put(s, 0, t); this.on = false; } return; } if (!this.on || this.last.distanceToSquared(s) > 9) { this.put(s, 0, t); this.on = true; } this.put(s, Math.min(1, .5 + s.slip * .12 + s.load * .1), t); this.last.set(s.x, s.y, s.z);
  }
  put(s, depth, t) {
    if (this.i >= this.n) { this.i = 0; } const { position: P, aK: K } = this.geometry.attributes, l = Math.hypot(s.vx, s.vz) || 1, p = s.snow < .5 ? 0 : Math.min(1, Math.max(0, ((s.deep || 0) - .03) / .2)), w = s.snow < .5 ? .27 : .13 + .20 * p + Math.min(.34, s.slip * .045), rx = -s.vz / l * w, rz = s.vx / l * w, k = this.i * 2;
    [-1, 1].forEach((e, j) => { const x = s.x + rx * e, z = s.z + rz * e; P.setXYZ(k + j, x, this.core.height(x, z) + .022, z); K.setXYZW(k + j, e, depth, p, s.snow); });
    // The next two pieces are blank, the first of them here, so nothing joins the newest to the oldest
    const next = (this.i + 1) % this.n * 2, after = (this.i + 2) % this.n * 2; for (const j of [0, 1]) { P.setXYZ(next + j, P.getX(k + j), P.getY(k + j), P.getZ(k + j)); K.setY(next + j, 0); K.setY(after + j, 0); } this.i++; if (this.i === this.n) { K.setY(k, 0); K.setY(k + 1, 0); } P.needsUpdate = K.needsUpdate = true;
  }
}

/** Snow or road grit thrown up. Each grain knows where and when it began; the graphics chip does the rest. */
export class Spray extends Points {
  constructor(n = 2200) {
    const g = new BufferGeometry(); g.setAttribute('position', attr(n, 3)); g.setAttribute('aV', attr(n, 4)); g.setAttribute('aK', attr(n, 4)); g.attributes.aV.array.fill(-99); // aV: velocity, birth. aK: size, life, snow, seed
    super(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uH: { value: 800 }, uNow: { value: 0 } },
      vertexShader: `attribute vec4 aV,aK;uniform float uH,uNow;varying vec4 vK;varying vec3 vP;void main(){float a=uNow-aV.w,k=a/aK.y;vK=vec4(k,aK.z,aK.w,aK.x);float drag=mix(2.6,1.,step(aK.x,.05));vec3 p=position+aV.xyz*(1.-exp(-a*drag))/drag-vec3(0.,4.9*a*a*mix(.45,1.,step(aK.x,.05)),0.);vP=p;vec4 m=viewMatrix*vec4(p,1.);gl_Position=k<0.||k>1.?vec4(2.,2.,2.,1.):projectionMatrix*m;gl_PointSize=clamp(aK.x*(1.+k*2.4)*uH/-m.z,1.,220.);}`,
      fragmentShader: `precision highp float;varying vec4 vK;varying vec3 vP;${GLSL}void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q),soft=step(.05,vK.w);float n=vn(q*2.6+vK.z*50.);float a=soft>.5?smoothstep(1.,.0,r+n*.55-.15)*.46:smoothstep(1.,.55,r);if(a<.01)discard;vec3 v=vP-cameraPosition,e=normalize(v);vec3 earth=vec3(.42,.42,.44);vec3 c=mix(earth,vec3(.95,.965,.985),vK.y)*(uKey*(.80+.9*pow(max(dot(e,uSun),0.),3.))+uAmb*1.30+lamp(vP,vec3(0.,1.,0.)));gl_FragColor=vec4(show(c),a*(1.-vK.x)*(1.-vK.x*.4)*smoothstep(.5,2.2,length(v)));}` }));
    this.n = n; this.i = 0; loose(this); this.owe = 0;
  }
  one(p, v, size, life, snow, now) { const a = this.geometry.attributes, k = this.i = (this.i + 1) % this.n; a.position.setXYZ(k, p.x, p.y, p.z); a.aV.setXYZW(k, v.x, v.y, v.z, now); a.aK.setXYZW(k, size, life, snow, Math.random()); a.position.needsUpdate = a.aV.needsUpdate = a.aK.needsUpdate = true; }
  /** What a rider throws up this frame */
  from(s, dt, now, rate = 1) {
    if (s.air || s.rail || s.rise > 0) return; const sp = s.speed, fall = s.down > 0, wet = s.wet > .5 && s.snow < .5, white = wet ? 1 : s.snow, bare = white < .5 ? .6 : 1, loose = wet || white < .5 ? 0 : Math.min(1, Math.max(0, ((s.deep || 0) - .03) / .2)), cut = Math.min(1, s.slip / 5 + loose * (.22 + .6 * Math.abs(s.lean || 0))) * Math.min(1, sp / 9) * bare, want = (loose * 300 * Math.min(1, sp / 11) + fall ? 170 * Math.min(1, sp / 6) : (wet ? 170 : 26) * Math.min(1, sp / 12) + 520 * cut * cut) * rate * dt; this.owe = Math.min(60, this.owe + want);
    const l = Math.hypot(s.vx, s.vz) || 1, rx = -s.vz / l, rz = s.vx / l, side = -Math.sign(s.lean || 1), r = () => Math.random() - .5, p = this.a ??= new Vector3(), v = this.b ??= new Vector3();
    for (; this.owe >= 1; this.owe--) { const t = r() * 1.3, big = Math.random() < .55 + .25 * loose, out = side * (1.2 + cut * 5 * Math.random()) + r() * 1.6; p.set(s.x + s.fx * t + rx * side * .12, s.y + .06, s.z + s.fz * t + rz * side * .12); v.set(s.vx * .72 + rx * out + r(), .8 + (1 + 5.2 * cut) * Math.random() + (fall ? 2 : 0) + s.vy * .72, s.vz * .72 + rz * out + r()); this.one(p, v, big ? .12 + .34 * cut * Math.random() : .018 + .03 * Math.random(), big ? .45 + .6 * Math.random() : .5 + .5 * Math.random(), white, now); }
  }
  /** Snow let go by the branches of a tree somebody has brushed past */
  shed(x, y, z, h, snow, now) { const p = new Vector3(), v = new Vector3(); for (let i = 0; i < 70; i++) { const t = .12 + .8 * Math.random() ** 1.4, a = Math.random() * 6.283, r = .24 * h * (1 - t) * (.5 + .6 * Math.random()); p.set(x + Math.cos(a) * r, y + h * t, z + Math.sin(a) * r); v.set(Math.cos(a) * .8 + Math.random() - .5, -.6 - 1.2 * Math.random(), Math.sin(a) * .8 + Math.random() - .5); this.one(p, v, i % 4 ? .16 + .26 * Math.random() : .035, .7 + 1.1 * Math.random(), snow, now); } }
  burst(s, k, now) { const p = new Vector3(), v = new Vector3(); for (let i = 0, n = 30 + 170 * k; i < n; i++) { const a = Math.random() * 6.283, o = (1 + 5 * k) * Math.sqrt(Math.random()), big = i % 3; p.set(s.x + Math.cos(a) * .3, s.y + .05, s.z + Math.sin(a) * .5); v.set(s.vx * .5 + Math.cos(a) * o, (1 + 3.5 * k) * Math.random(), s.vz * .5 + Math.sin(a) * o); this.one(p, v, big ? .12 + .3 * k * Math.random() : .03, .5 + .7 * Math.random(), s.snow, now); } }
}

/** Snow or rain around the viewer, and a few motes on clear days to show speed. Each is stretched by how fast it goes by. */
export class Falling extends Mesh {
  constructor(n = 3600) {
    const g = quad(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('aR', new InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    super(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uW: { value: new Vector3() }, uGo: { value: new Vector3() }, uDrift: { value: new Vector3() }, uAsp: { value: 1 } },
      // uW: rain, snow, motes. uGo: camera velocity. uDrift: how far the air has carried them
      vertexShader: `attribute vec4 aR;uniform vec3 uW,uGo,uDrift;uniform float uAsp;varying vec2 vQ;varying vec3 vC;void main(){vec3 B=vec3(27.,16.,27.);float rain=step(aR.w,uW.x/(uW.x+uW.y+.001)),amt=clamp(uW.x+uW.y,0.,1.);vec3 fall=mix(vec3(0.),uDrift,1.)*vec3(1.,mix(1.,8.,rain),1.);vec3 p=mod(aR.xyz*B+fall-cameraPosition,B)-B*.5;p+=.4*sin(aR.wxy*40.+cameraPosition.y*.2)*(1.-rain);
 float keep=step(fract(aR.w*7.3+aR.x),max(amt,uW.z*.45)),wet=step(.02,amt);vec3 rel=mix(vec3(0.),vec3(0.,-9.,0.),rain)-uGo;vec4 a=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.),b=projectionMatrix*viewMatrix*vec4(cameraPosition+p-rel*mix(.010,.022,rain),1.);
 vec2 s=vec2(uAsp,1.),A=a.xy/a.w*s,D=b.xy/b.w*s-A;float l=length(D);D=l>1e-4?D/l:vec2(0.,1.);float r=mix(mix(.012,.030,aR.x*aR.x),.0060,rain)*mix(.45,1.,wet)/a.w*1.9;r=clamp(r,mix(.0011,.0019,wet),mix(.0032,mix(.0125,.0045,rain),wet));vec2 o=(vec2(D.y,-D.x)*position.x*r+D*(position.y*(l*.5+r)+l*.5))/s;gl_Position=keep<.5||a.w<.5||b.w<.3?vec4(2.,2.,2.,1.):vec4(a.xy+o*a.w,a.zw);vQ=position.xy;float fade=(1.-smoothstep(7.,13.5,length(p)))*smoothstep(1.,3.4,a.w);vC=vec3(fade*mix(mix(.30,.95,wet),.62,rain)/(1.+l*mix(4.,1.6,rain)),rain,wet*fract(aR.y*13.7));}`,
      fragmentShader: `precision highp float;varying vec2 vQ;varying vec3 vC;${GLSL}void main(){float a=smoothstep(1.,.3,length(vec2(vQ.x,vQ.y)))*vC.x;vec3 c=mix(vec3(.96,.97,1.)*(uKey*1.1+uAmb*1.5)*(1.-.40*vC.z),(uB*.35+uAmb*.45)*(.55+.9*vC.z),vC.y)+uLamp.w*.25;gl_FragColor=vec4(show(c),a);}` }));
    loose(this); this.renderOrder = 12; this.was = null; this.go = new Vector3();
  }
  update(cam, s, dt) { const u = this.material.uniforms; if (!this.was) this.was = cam.position.clone(); if (dt > 0) { this.go.lerp(new Vector3().subVectors(cam.position, this.was).divideScalar(dt).clampLength(0, 45), .3); this.was.copy(cam.position); } u.uGo.value.copy(this.go); const w = .6 + 6 * s.wind; u.uDrift.value.x += w * dt * Math.sin(s.windaz || 1); u.uDrift.value.y -= 1.3 * dt; u.uDrift.value.z += w * .5 * dt; u.uDrift.value.y %= 16 * 8; u.uW.value.set(Math.min(1, s.rain * 1.5), Math.min(1, s.snow * 1.6), .05); u.uAsp.value = cam.aspect; }
}

/** The place's tune as lights along the way down. Each is one note. */
export class Notes extends Group {
  constructor() {
    super(); this.pull = { value: new Vector3() }; const look = (vert, frag, blend) => new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, ...(blend ? { blending: blend } : {}), uniforms: { ...U, uHit: { value: 0 }, uPull: this.pull }, vertexShader: vert, fragmentShader: `precision highp float;uniform vec3 uTint;uniform float uBeat;${GLSL}vec3 tone(float k){vec3 h=.5+.5*cos(6.2832*(k+vec3(0.,.33,.67)));return normalize(mix(uTint,h,.45)+.02);}${frag}` });
    // aN: where, tone 0..1. aS: time taken, missed
    this.dots = loose(new Mesh(quad(), look(`attribute vec4 aN;attribute vec2 aS;varying vec2 vQ;varying vec4 vK;varying vec3 vP;uniform float uBeat;uniform vec4 uRider;uniform vec3 uPull;void main(){float a=aS.x<0.?-1.:uT-aS.x;vec3 at=aN.xyz;if(a<0.){vec3 w=uRider.xyz+vec3(0.,.9,0.)-at;float side=abs(w.x*uPull.y-w.z*uPull.x);at+=w*.85*smoothstep(8.5,1.6,length(w))*smoothstep(uPull.z+.4,uPull.z-.7,side)*step(abs(w.y),3.4);}float gone=a<0.?0.:clamp(a/.55,0.,1.);float d=distance(at,cameraPosition),R=(.62+.10*uBeat+gone*.8)*(1.+smoothstep(30.,170.,d)*1.1)*(gone>0.?min(1.,d/11.):1.);vec4 m=viewMatrix*vec4(at+vec3(0.,gone*.8+.07*sin(uT*1.7+aN.x),0.),1.);m.xy+=position.xy*R;vQ=position.xy;vK=vec4(aN.w,gone,aS.y,d);vP=at;gl_Position=gone>=1.?vec4(2.,2.,2.,1.):projectionMatrix*m;}`.replace('void main', 'uniform float uT;void main'),
      `varying vec2 vQ;varying vec4 vK;varying vec3 vP;void main(){float r=length(vQ),g=vK.y,far=smoothstep(320.,210.,vK.w)*smoothstep(2.,5.5,vK.w);vec3 t=tone(vK.x);float core=smoothstep(.40,.34,r),ring=smoothstep(.06,.0,abs(r-(.52+.10*uBeat))),halo=pow(max(1.-r,0.),2.2);vec3 n=vec3(vQ/.38,sqrt(max(1.-dot(vQ,vQ)/.1444,0.)));vec3 ball=t*(.55+.65*n.z)+pow(max(dot(n,normalize(vec3(-.4,.6,.7))),0.),18.)*.9+uAir.z*t*.4;float a=max(core,max(ring*.75,halo*(.28+.45*uAir.z)));vec3 c=mix(t*(.85+uAir.z*.6),ball,core);if(g>0.){a=(smoothstep(.10,.0,abs(r-.80))+halo*.7)*(1.-g);c=mix(t*1.3,vec3(1.),.35*(1.-g));}a*=far*(1.-.75*vK.z);gl_FragColor=vec4(show(c),a);}`)));
    this.thread = loose(new Mesh(new BufferGeometry(), look(`attribute vec4 aN;varying vec4 vK;uniform float uHit;void main(){vK=vec4(aN.x,aN.y,distance(position,cameraPosition),step(aN.z,uHit));gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `varying vec4 vK;void main(){float a=smoothstep(1.,.2,abs(vK.y))*smoothstep(240.,130.,vK.z)*smoothstep(3.,9.,vK.z)*(1.-vK.w)*(.40+.2*uBeat);gl_FragColor=vec4(show(tone(vK.x)*(.9+.5*uAir.z)),a);}`))); this.thread.material.polygonOffset = true; this.thread.material.polygonOffsetFactor = -4; this.thread.material.polygonOffsetUnits = -8; this.add(this.thread, this.dots);
  }
  lay(a, core, tones) { // a: x, y, z, tone, taken, which, lane
    const n = a.length / 7, N = new Float32Array(n * 4), S = new Float32Array(n * 2).fill(-1), at = i => ({ x: a[i * 7], y: a[i * 7 + 1], z: a[i * 7 + 2], tone: a[i * 7 + 3], id: a[i * 7 + 5], lane: a[i * 7 + 6] }); this.n = n; this.ids = []; for (let i = 0; i < n; i++) { const q = at(i); N.set([q.x, q.y, q.z, q.tone / Math.max(1, tones)], i * 4); S[i * 2 + 1] = 0; (this.ids[q.id] ??= []).push(i); }
    const g = this.dots.geometry; this.home = N.slice(); g.setAttribute('aN', this.at = new InstancedBufferAttribute(N, 4)); g.setAttribute('aS', this.s = new InstancedBufferAttribute(S, 2)); g.instanceCount = n;
    // A painted line on the ground from each note to the next in its phrase
    const p = [], k = [], ix = [], pairs = []; for (let i = 0; i + 1 < this.ids.length; i++) { const u = (this.ids[i] ?? []).map(at), v = (this.ids[i + 1] ?? []).map(at); if (!u.length || !v.length || v[0].tone <= u[0].tone || u[0].lane !== v[0].lane) continue; pairs.push([u[0], v[0], i]); }
    for (const [q, w, i] of pairs) { const A = [q.x, q.z], B = [w.x, w.z], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1, m = Math.max(2, Math.min(14, l / 1.6 | 0)); for (let j = 0; j <= m; j++) { const t = j / m; for (const e of [-1, 1]) { const x = A[0] + dx * t - dz / l * .13 * e, z = A[1] + dz * t + dx / l * .13 * e; p.push(x, core.height(x, z) + .05, z); k.push((q.tone + t) / tones, e, i + t, 0); } if (j < m) { const b = p.length / 3 - 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } }
    const h = this.thread.geometry; h.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); h.setAttribute('aN', new BufferAttribute(new Float32Array(k), 4)); h.setIndex(ix); this.thread.material.uniforms.uHit.value = -1; this.ends = pairs.map(([, , i]) => i); this.parts = []; { let c = 0; for (const [q, w] of pairs) { c += Math.max(2, Math.min(14, Math.hypot(w.x - q.x, w.z - q.z) / 1.6 | 0)) * 6; this.parts.push(c); } } this.only(0);
  }
  /** Just the first `n`, which are those along the run chosen, or all of them for 0 */
  only(n) { if (!this.s) return; const k = this.ends.filter(i => i < n).length; this.dots.geometry.instanceCount = n || this.n; this.thread.geometry.setDrawRange(0, n ? this.parts[k - 1] ?? 0 : Infinity); }
  /** Which way you are going and how fast: lights within reach lean toward you. `reach` in core/src/ffi.rs decides which are caught. */
  lean(s) { const v = Math.hypot(s.vx, s.vz), t = Math.min(1, Math.max(0, (v - 5) / 19)); this.pull.value.set(s.vx / (v || 1), s.vz / (v || 1), v > .5 ? 2.8 + 1.6 * t * t * (3 - 2 * t) : 0); }
  /** Caught: it goes off where you are, not where it stood */
  take(i) { if (!this.s) return; const r = U.uRider.value, a = this.at.array; for (const j of this.ids[i] ?? []) { this.s.setX(j, U.uT.value); if (Math.hypot(a[j * 4] - r.x, a[j * 4 + 2] - r.z) < 7) { this.at.setXYZ(j, r.x, r.y + .9, r.z); this.at.needsUpdate = true; } } this.s.needsUpdate = true; this.thread.material.uniforms.uHit.value = i; }
  again() { if (!this.s) return; this.at.array.set(this.home); this.at.needsUpdate = true; for (let i = 0; i < this.n; i++) this.s.setXY(i, -1, 0); this.s.needsUpdate = true; this.thread.material.uniforms.uHit.value = -1; }
}
