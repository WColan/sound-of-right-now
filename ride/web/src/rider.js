// A rider: where every joint is, and what they are wearing.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { GLSL, U } from './light.js';
import { BONES, figure } from './figure.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
export const GRABS = [['', 'Indy', 'Melon', 'Nose', 'Tail', 'Method', 'Stalefish'], ['', 'Safety', 'Mute', 'Tip', 'Tail', 'Japan', 'Cuban']];
/** Which hand (0 left, 1 right), where on the board, how it tips and where it goes */
const HOLD = [null, [1, V(.13, .05, .07), .0, .18, V(.05, .10, 0)], [0, V(-.13, .05, -.05), .0, -.25, V(-.05, .12, 0)], [0, V(0, .07, -.66), .30, 0, V(0, .12, .12)], [1, V(0, .07, .66), -.30, 0, V(0, .12, -.12)], [0, V(-.13, .05, -.08), .10, -.80, V(-.30, .20, .04)], [1, V(-.13, .05, .08), -.1, -.38, V(-.12, .14, 0)]];
/** A bone's own axes: along it, and which way its front faces */
const _y = V(), _z = V(), _x = V();
function axes(m, a, b, front, len) { _y.subVectors(b, a); const l = _y.length(); _y.divideScalar(l); _z.copy(front).addScaledVector(_y, -front.dot(_y)); if (_z.lengthSq() < 1e-6) _z.set(.3, .1, 1); _z.normalize(); _x.crossVectors(_y, _z); const k = len ? l / len : 1; m.set(_x.x, _y.x * k, _z.x, a.x, _x.y, _y.y * k, _z.y, a.y, _x.z, _y.z * k, _z.z, a.z, 0, 0, 0, 1); return m; }
const FOOT = k => k === 11 || k === 14, REST = BONES.map(([a, b], k) => axes(new Matrix4(), V(...a), V(...b), FOOT(k) ? UP : V(0, 0, -1), 0).invert()), LEN = BONES.map(([a, b]) => V(...a).distanceTo(V(...b)));
const LIT = `uniform float uGhost;varying vec3 vP,vN;`, FADE = `if(uGhost>0.&&hash(gl_FragCoord.xy+floor(uT*30.))>uGhost)discard;`;
const cloth = c => new ShaderMaterial({ uniforms: { ...U, uBone: { value: BONES.map(() => new Matrix4()) }, uWear: { value: c }, uGhost: { value: 0 } },
  vertexShader: `attribute vec3 aW;uniform mat4 uBone[15];varying vec3 vP,vN,vR,vS;void main(){mat4 b=uBone[int(aW.x+.5)]*(1.-aW.z)+uBone[int(aW.y+.5)]*aW.z;vec4 w=modelMatrix*b*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*mat3(b)*normal;vR=position;vS=normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `precision highp float;varying vec3 vR,vS;uniform vec3 uWear[4];${LIT}${GLSL}
void main(){${FADE}vec3 v=vP-cameraPosition;float d=length(v);vec3 e=v/d,n=normalize(vN),r=vR,m=normalize(vS);float x=abs(r.x),near=smoothstep(26.,5.,d);vec3 a;float fab=1.,gloss=0.;
 float lens=step(1.55,r.y)*step(x,.2)*step(r.z,-.062)*smoothstep(1.,.93,length(vec2(x/.098,(r.y-1.652)/.044)));
 if(r.y>1.545&&x<.2){float shell=step(1.60-.45*r.z,r.y+.0)+step(-.03,r.z)*step(1.575,r.y);a=mix(vec3(.030,.032,.036),uWear[3],clamp(shell,0.,1.));fab=1.-clamp(shell,0.,1.);gloss=.6*clamp(shell,0.,1.);
  float frame=step(r.z,-.05)*smoothstep(1.35,1.25,length(vec2(x/.098,(r.y-1.652)/.044)));a=mix(a,vec3(.022),frame);float strap=step(-.05,r.z)*smoothstep(.024,.018,abs(r.y-1.652));a=mix(a,uWear[1],strap);}
 else if(x>.578&&r.y<1.10){a=vec3(.028,.029,.032);fab=.6;a=mix(a,uWear[1]*.8,smoothstep(.006,.002,abs(x-.592)));}
 else if(r.y<.185){a=mix(vec3(.030,.031,.034),vec3(.12),step(r.y,.035));fab=.3;gloss=.15;a=mix(a,uWear[1]*.6,smoothstep(.006,.003,abs(r.y-.150)));}
 else if(r.y<.835||(r.y<.90&&x>.24)){a=uWear[2];float knee=smoothstep(.10,.08,abs(r.y-.52))*step(r.z,-.02);a*=1.-.22*knee;a*=1.-.5*smoothstep(.005,.0,abs(abs(m.x)-.03))*step(.2,r.y)*near;}
 else{float yoke=step(1.275+.16*r.z+.05*x,r.y);a=mix(uWear[1],uWear[0],yoke);if(x>.215&&r.y>.98){float band=step(.36,x)*step(x,.41);a=mix(uWear[0],uWear[1],band);}
  a*=1.-.55*smoothstep(.007,.002,abs(r.y-(1.275+.16*r.z+.05*x)))*step(x,.215)*near;float zip=smoothstep(.006,.003,x)*step(r.z,-.02)*step(r.y,1.52);a=mix(a,vec3(.02),zip*.85);a*=1.-.6*smoothstep(.006,.002,abs(r.y-.853))*near;
  float pk=smoothstep(.004,.001,abs(r.y-1.02-.35*(x-.10)))*step(.06,x)*step(x,.135)*step(r.z,-.04);a*=1.-.7*pk;if(r.y>1.47)a=mix(a,uWear[1]*.6,step(1.505,r.y));}
 // Cloth creases, finer where the body bends
 vec3 q=r*vec3(17.,26.,17.);vec3 cr=vec3(vn(q.xy+q.z),vn(q.yz+3.),vn(q.zx+q.y*.7+7.))-.5;q*=2.7;cr+=(vec3(vn(q.xy+q.z),vn(q.yz+3.),vn(q.zx+q.y*.7+7.))-.5)*.45;n=normalize(n+cr*fab*.62*near);
 float nl=dot(n,uSun),wrap=max((nl+.18)/1.18,0.),rim=pow(1.-max(dot(n,-e),0.),3.5),under=.62+.38*smoothstep(-.5,.7,n.y);
 vec3 L=uKey*wrap+uAmb*under*1.05+uAmb*vec3(.9,.95,1.)*max(-n.y,0.)*.35+lamp(vP,n)*.12;vec3 c=a*L+(a*.6+.05)*rim*(uAmb+uB*.35+uKey*.5*max(dot(e,uSun),0.));
 vec3 rf=reflect(e,n);if(gloss>0.)c+=gloss*(skyBase(vec3(rf.x,abs(rf.y),rf.z))*(.05+.35*rim)+uKey*pow(max(dot(rf,uSun),0.),70.)*1.2);
 if(lens>0.){vec3 g=skyBase(normalize(vec3(rf.x,abs(rf.y)+.05,rf.z)));vec3 t=mix(uWear[1],uWear[0],smoothstep(1.62,1.69,r.y));c=mix(c,g*(.30+t*1.1)+uKey*pow(max(dot(rf,uSun),0.),140.)*3.+vec3(.01),lens);}
 if(r.y>1.735&&r.z<-.135&&uLamp.w>.01)c=vec3(3.);
 gl_FragColor=vec4(show(air(c,v,d)),1.);}` });
const gear = (c, body, more = {}) => new ShaderMaterial({ uniforms: { ...U, uWear: { value: c }, uGhost: { value: 0 }, ...more }, vertexShader: `varying vec3 vP,vN,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vL=position;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `precision highp float;varying vec3 vL;uniform vec3 uWear[4];uniform float uR;${LIT}${GLSL}void main(){${FADE}vec3 v=vP-cameraPosition,n=normalize(vN);float d=length(v);vec3 e=v/d,a;${body}vec3 rf=reflect(e,n);float rim=pow(1.-max(dot(n,-e),0.),4.);vec3 c=a*(uKey*max(dot(n,uSun)*.9+.1,0.)+uAmb*(.7+.3*n.y)+lamp(vP,n)*.3)+skyBase(vec3(rf.x,abs(rf.y),rf.z))*(.04+.4*rim)+uKey*pow(max(dot(rf,uSun),0.),90.)*.9;gl_FragColor=vec4(show(air(c,v,d)),1.);}` });
/** A plank with turned-up ends and a waist */
function plank(len, wide, tip) {
  const S = 40, W = 6, p = [], ix = []; for (const top of [1, 0]) for (let j = 0; j <= S; j++) for (let i = 0; i <= W; i++) { const t = j / S * 2 - 1, u = i / W * 2 - 1, end = Math.max(0, Math.abs(t) - .80) / .20, w = wide * (1 - .10 * Math.cos(t * 1.7)) * Math.sqrt(Math.max(.0, 1 - end ** 2.6)); p.push(u * w, (top ? .034 : .020) + tip * end * end + .012 * (1 - t * t) * 0, t * len / 2); }
  const w = W + 1, o = (S + 1) * w; for (let j = 0; j < S; j++) for (let i = 0; i < W; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1, o + a, o + a + 1, o + a + w, o + a + 1, o + a + w + 1, o + a + w); } for (let j = 0; j < S; j++) for (const i of [0, W]) { const a = j * w + i, b = a + w; i ? ix.push(a, b, o + a, b, o + b, o + a) : ix.push(a, o + a, b, b, o + a, o + b); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const TOP = `float s=vL.z*3.+vL.x*5.;a=vL.y<.026&&n.y<.2?vec3(.05):mix(uWear[0],uWear[1],smoothstep(-.02,.02,sin(s*2.1+sin(vL.z*7.)*.8)));a=mix(a,uWear[3],smoothstep(.02,.012,abs(fract(vL.z*1.6+.5)-.5)));`;
/** A wheel on its side: dark tyre, spokes that show it turning */
const WHEEL = `float r=length(vL.yz)/uR,g=atan(vL.y,vL.z);a=r>.66?vec3(.022)+.03*step(.5,fract(g*3.5+vL.x*18.)):mix(uWear[1],vec3(.05),step(.42,fract(g*.7958))*step(.24,r));`;
const wheel = (r, w, m) => { const g = new CylinderGeometry(r, r, w, 20); g.rotateZ(Math.PI / 2); return new Mesh(g, m); };
const LOOKS = [['#e0451f', '#f3b23a', '#1c2531', '#f2efe6'], ['#1f7f8c', '#f0e6cf', '#3a3129', '#17191d'], ['#d9a514', '#26292f', '#4c5a4a', '#d9a514'], ['#6a3fa0', '#ef6f8e', '#20222b', '#eeeeee'], ['#2f6b3c', '#e9e2cf', '#22303f', '#d3542b'], ['#c8d3da', '#cf3b32', '#262a31', '#c8d3da']];

export class Rider extends Group {
  constructor(look = 0) {
    super(); this.matrixAutoUpdate = false; const c = LOOKS[look % LOOKS.length].map(h => new Color(h)); this.coat = cloth(c); this.deck = gear(c, TOP); this.dark = gear(c, 'a=vec3(.035);'); this.body = new Mesh(figure(look ? .028 : undefined), this.coat); this.body.frustumCulled = false; this.add(this.body);
    this.board = new Mesh(plank(1.56, .148, .085), this.deck); this.bind = [-.26, .26].map(z => { const m = new Mesh(new BoxGeometry(.17, .03, .13), this.dark); m.position.set(0, .048, z); this.board.add(m); const h = new Mesh(new BoxGeometry(.035, .17, .11), this.dark); h.position.set(-.115, .13, z); h.rotation.z = -.18; this.board.add(h); return m; });
    this.skis = [0, 1].map(() => { const s = new Mesh(plank(1.74, .050, .12), this.deck), b = new Mesh(new BoxGeometry(.075, .04, .30), this.dark); b.position.set(0, .05, .02); s.add(b); return s; }); this.poles = [0, 1].map(() => { const g = new CylinderGeometry(.007, .010, 1.12, 6); g.translate(0, .40, 0); const m = new Mesh(g, this.dark), k = new Mesh(new CylinderGeometry(.035, .03, .012, 8), this.dark); k.position.y = .90; m.add(k); return m; });
    // Wheels for bare ground. They fold up beside the deck when there is snow.
    this.tyre = gear(c, WHEEL, { uR: { value: .115 } }); this.small = gear(c, WHEEL, { uR: { value: .078 } }); this.trucks = [-.60, .60].map(z => { const t = new Group(), axle = new Mesh(new CylinderGeometry(.016, .016, .40, 8), this.dark), hang = new Mesh(new BoxGeometry(.09, .06, .10), this.dark); axle.rotation.z = Math.PI / 2; hang.position.y = .045; t.add(axle, hang); t.wheels = [-.225, .225].map(x => { const w = wheel(.115, .075, this.tyre); w.position.x = x; t.add(w); return w; }); t.at = z; this.board.add(t); return t; });
    this.lines = this.skis.map(s => [-.80, -.42, .50, .78].map(z => { const w = wheel(.078, .038, this.small); w.at = z; s.add(w); return w; })); this.turn = 0;
    this.add(this.board, ...this.skis, ...this.poles); this.v = { low: .3, lean: 0, spin: 0, air: 0, grab: 0, sway: 0, pop: 0, wheel: -1, sit: 0, tuck: 0, pivot: .85, egg: 0, skid: 0, wx: 0, wy: 0, foot: 0, seat: 0, go: 0 }; this.phase = 0; this.seat = ''; this.j = BONES.map(() => [V(), V(), V()]); this.pick = 0; this.kit = -1;
  }
  ghost(a) { for (const m of [this.coat, this.deck, this.dark, this.tyre, this.small]) m.uniforms.uGhost.value = a; }
  /** Two bones of a limb between two points, bending toward `way` */
  limb(k, a, b, l1, l2, way) {
    const d = V().subVectors(b, a); let l = d.length(); const most = (l1 + l2) * .998; if (l > most) { b = a.clone().addScaledVector(d, most / l); l = most; } d.normalize(); const s = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - s * s)), w = way.clone().addScaledVector(d, -way.dot(d)).normalize(), m = a.clone().addScaledVector(d, s).addScaledVector(w, h); return [m, b, w];
  }
  bone(k, a, b, front) { axes(this.coat.uniforms.uBone.value[k], a, b, front, LEN[k]).multiply(REST[k]); }
  pose(s, dt, me) {
    const v = this.v, to = (k, x, t) => v[k] += (x - v[k]) * (1 - Math.exp(-dt / t)), ski = s.kit > .5, sp = s.speed ?? 0, fall = s.down > 0, air = s.air > .5 && !fall, rise = fall ? s.rise || 0 : 0, over = fall && Math.abs(s.flip) > .02 && Math.abs(s.flip) < 5.2, step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, t = U.uT.value + this.id;
    const foot = s.foot > .5, seat = me && this.seat ? 1 : 0; to('egg', s.tuck || 0, .06); to('skid', s.skid || 0, .06); to('wx', s.windx || 0, .05); to('wy', s.windy || 0, .05); to('foot', foot || seat ? 1 : 0, .13); to('seat', seat, .16); to('go', foot && !seat ? Math.min(1, sp / 1.2) : 0, .10); const still = v.skid * (1 - Math.min(1, sp / 5));
    if (this.kit !== +ski) { this.kit = +ski; this.board.visible = !ski; for (const x of [...this.skis, ...this.poles]) x.visible = ski; }
    to('lean', s.lean, .05); to('spin', Math.max(-1, Math.min(1, s.spin / 6)), .10); to('air', air ? 1 : 0, .10); to('grab', s.grab > 0 ? 1 : 0, .09); to('pop', air && s.airTime < .3 ? 1 : 0, .07); to('low', Math.min(1.35, .22 + s.crouch * .72 + s.landed * .85 + Math.min(.25, sp * .007) + Math.abs(v.lean) * .16 + (air ? .30 : 0) + v.grab * .55 + (Math.abs(s.flip) > .3 ? .35 : 0) + (over ? .7 : 0) + v.egg * .62 + v.skid * .30 * Math.min(1, sp / 6) - still * .16), s.landed > .3 ? .045 : .085); if (s.grab > 0) this.pick = s.grab;
    const dry = s.snow !== undefined && s.snow < .5 && !(s.wet > .5 && s.snow > .4) ? 1 : 0; if (v.wheel < 0) v.wheel = dry; to('wheel', dry, .14); to('tuck', over ? 1 : 0, .08); to('sit', fall && !over ? 1 : 0, .17); if (!fall) v.sit = 0; to('pivot', fall ? .50 : .85, .10); const W = v.wheel, lift = (ski ? .125 : .15) * W * (1 - v.foot); this.turn = (this.turn - (sp * (s.vx * s.fx + s.vz * s.fz < 0 ? -1 : 1)) * dt / (ski ? .078 : .115)) % 6.2832;
    const L = v.lean, low = v.low - v.pop * .25, bump = Math.sin(t * 9) * Math.min(1, sp / 25) * .010 * (1 - v.air), P = this.coat.uniforms.uBone.value;
    // Body frame: board flat on the ground, tipped onto its edge
    const f = V(s.fx, s.fy, s.fz), u = V(s.ux, s.uy, s.uz), edge = L * Math.min(.82, .12 + sp * .032) * (1 - v.air * .7) * (1 - .35 * W) - v.skid * (.05 + .42 * Math.min(1, sp / 9)) * (1 - .6 * W), up = u.clone().applyAxisAngle(f, edge), right = V().crossVectors(f, up).normalize(), M = new Matrix4().makeBasis(right, up, f.clone().negate()); M.setPosition(s.x + u.x * lift, s.y + u.y * lift, s.z + u.z * lift);
    // In a fall the roll follows the way they are going, whichever way the board points
    if (s.flip) { const c = V(0, v.pivot, 0), ax = X.clone(); if (fall && sp > 1) { const w = V(s.vx, 0, s.vz).normalize().cross(UP); ax.set(w.dot(right), w.dot(up), -w.dot(f)).normalize(); } M.multiply(new Matrix4().makeTranslation(c.clone().setY(c.y + (fall ? .22 * Math.abs(Math.sin(s.flip / 2)) : 0)))).multiply(new Matrix4().makeRotationAxis(ax, s.flip)).multiply(new Matrix4().makeTranslation(c.negate())); }
    this.matrix.copy(M); this.matrixWorldNeedsUpdate = true;
    const hold = HOLD[this.pick], g = hold ? v.grab : 0, bq = new Quaternion(), bp = V(); if (hold && !ski) { bq.setFromAxisAngle(Z, hold[3] * g).multiply(new Quaternion().setFromAxisAngle(X, hold[2] * g)); bp.copy(hold[4]).multiplyScalar(g); } bp.y += .05 * v.air; const on = p => p.clone().applyQuaternion(bq).add(bp);
    this.board.position.copy(bp); this.board.quaternion.copy(bq);
    if (ski) this.lines.forEach(l => l.forEach(w => { w.visible = W > .03; w.position.set(0, .078 - .125 * W + .05 * (1 - W), w.at); w.scale.setScalar(.35 + .65 * W); w.rotation.x = this.turn; })); else for (const k of this.trucks) { k.visible = W > .03; k.position.set(0, .115 - .15 * W + .02 * (1 - W), k.at); k.scale.set(.35 + .65 * W, .5 + .5 * W, .5 + .5 * W); k.rotation.set(0, (1 - W) * 1.2, edge * W); for (const w of k.wheels) w.rotation.x = this.turn; }
    const h = Math.max(.42, 1.0 - .40 * low + bump); let front, hip, feet, toes, T, chestF, look;
    if (!ski) {
      const turn = .42 + .25 * L - v.spin * .30 + v.wx * .42 + v.egg * .35 - v.skid * .30; front = V(Math.cos(turn), 0, -Math.sin(turn)); hip = V(-.03 - .13 * low + (L > 0 ? .15 : .17) * L, h, .02 + .03 * Math.sin(t * .7)); feet = [V(0, .155, -.26), V(0, .155, .26)].map(on); toes = [V(.96, 0, -.26), V(.995, 0, .10)].map(p => p.applyQuaternion(bq));
      T = V(front.x * (.16 + .38 * low) - L * .16, 1, front.z * (.16 + .38 * low) - .05).normalize(); const st = turn + .28 - v.spin * .45 + v.wx * .75 - L * .12 - v.skid * .25; hip.z += v.wy * .10; T.z += v.wy * .34; T.x -= v.wx * .05; T.lerp(V(.46 * front.x, .66, -.62), v.egg * .8).normalize(); chestF = V(Math.cos(st), -.12 - .1 * low, -Math.sin(st)).normalize(); look = V(.25 + .5 * L + v.spin * .7 + v.wx * .5 + v.skid * 1.6, -.10 - .10 * v.air + v.wy * .25 + v.egg * .22, -1 + v.skid * .75).normalize();
    } else {
      front = V(v.spin * .4 + L * .12 - v.wx * .30 + v.skid * .55, 0, -1).normalize(); hip = V(L * .17, h, .05 + .15 * low + v.egg * .06 + v.wy * .08); const w = .125, a = Math.abs(L) * .10, cross = this.pick === 5 || this.pick === 2 ? g * .28 : 0; feet = [V(-w, .155 + (L < 0 ? -L * .10 : 0) + .05 * v.air + g * .10, -(L < 0 ? a : -a) + v.air * .05), V(w, .155 + (L > 0 ? L * .10 : 0) + .05 * v.air + g * .10, -(L > 0 ? a : -a) - v.air * .05)]; toes = [V(0, 0, -1), V(0, 0, -1)];
      this.skis.forEach((k, i) => { k.position.set(feet[i].x, feet[i].y - .125, feet[i].z + .02); k.quaternion.setFromAxisAngle(Y1, (i ? -1 : 1) * cross).multiply(new Quaternion().setFromAxisAngle(X, .10 * v.air + (this.pick === 3 ? .5 : this.pick === 4 ? -.4 : 0) * g)); });
      T = V(-L * .10, 1, -(.24 + .52 * low) + v.wy * .30).lerp(V(0, .34, -.94), v.egg * .82).normalize(); chestF = V(v.spin * .5 - L * .10 - v.wx * .85 + v.skid * 1.1, -.25 - .2 * low - .5 * v.egg, -1).normalize(); look = V(.45 * L + v.spin * .7 + v.wx * .5 + v.skid * 1.2, -.12 + v.egg * .10 + v.wy * .2, -1).normalize();
    }
    // Sitting on the uphill side with the board across the slope, then hands down, hips over the board, and up
    const sit = v.sit * (1 - step(.60, 1, rise)), push = step(.24, .62, rise), plumb = V(right.y, up.y, -f.y).normalize(), palms = sit * (1 - step(.42, .66, rise));
    if (sit > .01) {
      const seat = V(-.52, .17 - lift, .03).lerp(V(-.20, .44, .01), push), rest = plumb.clone().addScaledVector(X, .10 + .55 * push - Math.min(.35, sp * .05)).normalize(); hip.lerp(seat, sit); T.lerp(rest, sit).normalize(); front.lerp(V(1, 0, ski ? -.5 : -.12), sit).normalize(); chestF.lerp(V(1, -.1 - .3 * push, ski ? -.4 : -.15), sit).normalize(); look.lerp(V(1, -.35 + .3 * step(.1, .5, rise), -.35).normalize(), sit).normalize();
    }
    if (still > .01) { hip.lerp(plumb.clone().multiplyScalar(h + .02).add(V(-.02, 0, ski ? .02 : 0)), still * .9); T.lerp(plumb.clone().add(V(.05, 0, 0)).normalize(), still * .85).normalize(); }
    const F = v.foot * (1 - v.seat), Q = v.seat, pace = Math.min(sp, 8), A = (.20 + .036 * pace) * v.go, strides = []; if (foot && !seat) this.phase = (this.phase + sp * dt * 6.2832 / (.9 + .40 * pace)) % 6.2832;
    if (v.foot > .01) {
      const bob = .022 * Math.cos(this.phase * 2) * v.go, ease = .012 * Math.sin(t * .8) * (1 - v.go), climb = this.land && F > .2 ? Math.max(-.4, Math.min(.6, this.land(s.x + s.fx * .5, s.z + s.fz * .5) - s.y)) : 0;
      for (const i of [0, 1]) { const a = this.phase + i * Math.PI, x = (i ? .10 : -.10) + ease, z = -A * Math.cos(a) + (1 - v.go) * (i ? .05 : -.05), up = Math.max(0, -Math.sin(a)) * (.09 + .022 * pace) * v.go, y = this.land && F > .2 ? Math.max(-.35, Math.min(.5, this.land(s.x + right.x * x - f.x * z, s.z + right.z * x - f.z * z) - s.y)) : 0; strides.push(V(x, .125 + up + y, z)); feet[i].lerp(strides[i], v.foot * (1 - Q)); feet[i].lerp(V(i ? .12 : -.12, .125, -.46), Q); toes[i].lerp(V((i ? 1 : -1) * .12, .15 * up * 6 - .5 * Math.max(0, Math.sin(a)) * Math.max(0, -Math.cos(a)) * v.go, -1), v.foot).normalize(); }
      hip.lerp(V(ease * 1.6, .925 - .02 * pace * v.go + bob + Math.min(0, climb) * .3, 0), v.foot * (1 - Q)); hip.lerp(V(0, .53, .04), Q); T.lerp(V(0, 1, -.05 - .030 * pace * v.go - Math.max(0, climb) * .35), v.foot * (1 - Q)).lerp(V(0, 1, .06), Q).normalize(); front.lerp(V(.10 * Math.cos(this.phase) * v.go, 0, -1), v.foot).normalize(); chestF.lerp(V(-.16 * Math.cos(this.phase) * v.go, -.05, -1), v.foot).normalize(); look.lerp(V(.25 * Math.sin(t * .23) * (1 - v.go), -.05, -1), v.foot).normalize();
    }
    if (v.tuck > .01) { hip.lerp(V(-.10, .50, .02), v.tuck); T.lerp(V(.62, .78, -.10).normalize(), v.tuck).normalize(); look.lerp(V(.7, -.7, -.2).normalize(), v.tuck).normalize(); }
    if (hold) T.addScaledVector(V(hold[1].x > 0 ? .5 : -.05, 0, hold[1].z * 1.2), g * .8).normalize();
    const mid = hip.clone().addScaledVector(T, .20), neck = mid.clone().addScaledVector(T, .335), left = V().crossVectors(front, UP).negate().normalize(), cl = V().crossVectors(chestF, T).negate().normalize(), cf = V().crossVectors(T, cl).negate().normalize(); if (cf.dot(chestF) < 0) cf.negate();
    this.bone(0, hip.clone().addScaledVector(T, -.04), mid, front); this.bone(1, mid, neck, cf); const hd = T.clone().lerp(UP, .7).normalize(); this.bone(2, neck.clone().addScaledVector(T, .03), neck.clone().addScaledVector(T, .03).addScaledVector(hd, .30), look);
    for (const i of [0, 1]) {
      const side = i ? -1 : 1, q = hip.clone().addScaledVector(left, side * .095).addScaledVector(UP, .0), toe = toes[i], ank = feet[i], kneeWay = toe.clone().addScaledVector(left, side * (ski ? .10 : .38)).addScaledVector(UP, .25 + 1.3 * sit + .5 * Q), [kn, an, w] = this.limb(9, q, ank, .421, .402, kneeWay); this.bone(9 + i * 3, q, kn, w); this.bone(10 + i * 3, kn, an, w); const dn = UP.clone().applyQuaternion(ski ? this.skis[i].quaternion : bq).lerp(UP, v.foot).addScaledVector(toe, -toe.y * v.foot).normalize(); this.bone(11 + i * 3, an.clone().addScaledVector(toe, -.06).addScaledVector(dn, -.055), an.clone().addScaledVector(toe, .19).addScaledVector(dn, -.063), dn);
      const sh = mid.clone().addScaledVector(T, .265).addScaledVector(cl, side * .185).addScaledVector(cf, -.01), out = V().copy(cl).multiplyScalar(side), wob = Math.sin(t * 1.9 + i * 2) * .02; let hand;
      if (ski) hand = sh.clone().addScaledVector(out, .16 + .22 * v.air * (1 - g)).addScaledVector(V(0, 0, -1), .34 - .10 * low).addScaledVector(UP, -.24 + .16 * v.air + side * L * .10 + wob);
      else { hand = sh.clone().addScaledVector(out, .30 + .10 * v.air).addScaledVector(cf, .20 - .10 * v.spin * side).addScaledVector(UP, -.32 + .30 * v.air + .14 * Math.abs(L) + side * L * .10 + v.pop * .18 - s.crouch * .06 * (1 - v.air) + wob); }
      // Coiled: both arms drawn back against the way they will be thrown. Low: folded in out of the wind.
      if (Math.abs(v.wx) + Math.abs(v.wy) > .02 && !v.air) { const k = Math.min(1, Math.abs(v.wx) + Math.abs(v.wy)) * .7; hand.lerp(sh.clone().addScaledVector(out, .26).addScaledVector(cf, .22 - .20 * v.wx * side).addScaledVector(UP, -.30 - .10 * v.wy), k); }
      if (v.egg > .01) hand.lerp(ski ? sh.clone().addScaledVector(out, -.12).addScaledVector(T, .10).addScaledVector(V(0, -.55, -1).normalize(), .40) : sh.clone().addScaledVector(out, .10).addScaledVector(V(.25, -.62, i ? .55 : -.75).normalize(), .46), v.egg * .85);
      if (still > .01) hand.lerp(sh.clone().addScaledVector(out, .13).addScaledVector(cf, .10).addScaledVector(plumb, -.47), still * .8);
      if (v.foot > .01) { const sw = -Math.cos(this.phase + i * Math.PI) * v.go, bend = Math.min(1, pace / 6) * v.go, rest = sh.clone().addScaledVector(out, .10 + .03 * bend).add(V(0, -.50 + .20 * bend + .06 * Math.abs(sw), -.06 - .16 * bend - .20 * sw)); if (ski && F > .5) rest.add(V(0, .12, -.10)); hand.lerp(rest.lerp(V(side * -.13, .66, -.26), Q), v.foot); }
      if (palms > .01) hand.lerp(V(hip.x - .20 + .10 * push, .035 - lift, hip.z + (i ? 1 : -1) * (.36 - .10 * push)), palms); if (v.tuck > .01) hand.lerp(mid.clone().addScaledVector(cf, .34).addScaledVector(out, .20 + .12 * Math.sin(t * 9 + i * 2)).addScaledVector(T, .06), v.tuck);
      if (hold && hold[0] === i) { const at = ski ? V(hold[1].z < -.3 ? (i ? .13 : -.13) : hold[0] === 1 && this.pick === 1 ? .20 : .02, .16 + g * .10, hold[1].z * 1.05).add(V(0, .02, 0)) : on(hold[1]); hand.lerp(at, g); } else if (g > 0) hand.lerp(sh.clone().addScaledVector(out, .42).addScaledVector(UP, .24), g * .85);
      const back = out.clone().multiplyScalar(.55).addScaledVector(cf, -.6).addScaledVector(UP, -.55), [el, wr, ew] = this.limb(3, sh, hand, .283, .269, back), k = 3 + i * 3; const fr = ew.clone().negate(); this.bone(k, sh, el, fr); this.bone(k + 1, el, wr, fr); const hw = V().subVectors(wr, el).normalize(); this.bone(k + 2, wr, wr.clone().addScaledVector(hw, .13), fr);
      if (ski) { const pl = this.poles[i], d = V(side * -.10 * 0 + out.x * .18, -.62 + .45 * v.air, .75 + .2 * low).normalize(); pl.position.copy(wr).addScaledVector(hw, .06); d.lerp(V(out.x * .10, -.12 * -1, 1), v.egg * .9).lerp(V(out.x * .05, -1, .30 + .30 * Math.cos(this.phase + i * Math.PI) * v.go), v.foot).normalize(); pl.quaternion.setFromUnitVectors(UP, d); pl.visible = ski && Q < .5; }
    }
    // On foot the board or skis go on the back. On a lift they stay on the feet; by a fire they stand in the snow.
    if (v.foot > .01) {
      const back = cf.clone().negate(), side = V().crossVectors(T, back).normalize(), on = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, back, V().crossVectors(side, back))), at = mid.clone().addScaledVector(T, .08).addScaledVector(back, .205), chair = this.seat === 'lift' || this.was === 'lift' && Q > .02, k = v.foot * v.foot * (3 - 2 * v.foot); if (this.seat) this.was = this.seat;
      const put = (o, x, tilt) => { const a = at.clone().addScaledVector(side, x), q = on.clone().multiply(new Quaternion().setFromAxisAngle(Y1, tilt)); if (Q > .01) { const lift = ski ? [V(x * 2, .0, -.52), new Quaternion()] : [V(0, .02, -.46), new Quaternion().setFromAxisAngle(Y1, 1.45)], stand = [V(.62 + x * 1.5, .66, .30), new Quaternion().setFromAxisAngle(X, 1.42)]; const [sp, sq] = chair ? lift : stand; a.lerp(sp, Q); q.slerp(sq, Q); } o.position.lerp(a, k); o.quaternion.slerp(q, k); };
      if (ski) this.skis.forEach((o, i) => put(o, i ? .062 : -.062, 0)); else put(this.board, 0, .12);
    }
    if (me) { U.uRider.value.set(s.x, s.y, s.z, foot || seat ? 0 : Math.min(1, sp / 5)); U.uRiderUp.value.copy(up); const at = neck.clone().addScaledVector(hd, .28).applyMatrix4(M); U.uLamp.value.x = at.x; U.uLamp.value.y = at.y; U.uLamp.value.z = at.z; const go = V(s.vx, s.vy, s.vz); if (go.lengthSq() < 9) go.copy(f); U.uLampDir.value.lerp(go.normalize().add(V(0, -.10, 0)).normalize(), 1 - Math.exp(-dt / .12)).normalize(); }
  }
}
const Y1 = V(0, 1, 0);
