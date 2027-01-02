// How animals are made and move: each is one smooth surface with bones. And those that come close to someone sitting still: hares, foxes and deer. The rest are in wild.js.
import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three';
import { cone, egg, join, nets } from './figure.js';
import { GLSL, U } from './light.js';
const { sin, cos, abs, min, max, hypot, atan2, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), wrap = a => a - Math.round(a / (2 * PI)) * 2 * PI, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/** Facing -z, standing on 0. Lines are [from, to, how thick at each end]. `legs`: front then back, upper then lower. */
const KINDS = {
  hare: { size: .0125, body: [[0, .185, .10], [0, .185, -.09], .112, .078], neck: [[0, .22, -.12], [0, .285, -.175], .058, .045], head: [[0, .305, -.205], [.045, .048, .062]], nose: [[0, .297, -.235], [0, .288, -.262], .028, .020], ears: [[.020, .345, -.185], [.036, .50, -.135], .017, .009], legs: [[[.036, .155, -.10], [.036, .075, -.095], [.036, .014, -.125], .034, .017, .015], [[.066, .145, .09], [.082, .050, .150], [.082, .017, .015], .070, .030, .020]], tail: [[0, .20, .205], [0, .215, .235], .034, .026], eye: [.040, .315, -.222, .0075], pace: 1.5, stride: .62, near: 3.3 },
  fox: { size: .0165, body: [[0, .335, .19], [0, .335, -.15], .082, .092], neck: [[0, .36, -.18], [0, .455, -.27], .072, .055], head: [[0, .490, -.325], [.062, .054, .070]], nose: [[0, .475, -.375], [0, .462, -.462], .032, .013], ears: [[.036, .520, -.298], [.052, .594, -.290], .036, .010], legs: [[[.052, .295, -.145], [.052, .165, -.135], [.052, .018, -.155], .042, .021, .018], [[.056, .300, .175], [.058, .150, .235], [.058, .018, .195], .060, .023, .018]], tail: [[0, .335, .25], [0, .235, .56], .036, .066], tip: [[0, .235, .56], [0, .205, .70], .062, .014], eye: [.034, .507, -.374, .0070], pace: .95, stride: .56, near: 4.0 },
  deer: { size: .030, body: [[0, .73, .34], [0, .71, -.26], .150, .162], neck: [[0, .80, -.34], [0, 1.09, -.54], .098, .062], head: [[0, 1.145, -.60], [.060, .064, .090]], nose: [[0, 1.125, -.665], [0, 1.085, -.785], .044, .028], ears: [[.045, 1.195, -.575], [.135, 1.275, -.545], .024, .012], legs: [[[.085, .60, -.24], [.080, .34, -.23], [.080, .020, -.25], .072, .029, .019], [[.095, .64, .31], [.088, .36, .405], [.088, .020, .345], .108, .032, .020]], tail: [[0, .79, .46], [0, .70, .525], .034, .022], eye: [.052, 1.160, -.640, .0125], pace: .85, stride: 1.25, near: 7.2 },
  moose: { size: .050, body: [[0, 1.42, .62], [0, 1.48, -.46], .31, .37], more: [[[0, 1.72, -.20], [0, 1.76, -.56], .20, .21]], neck: [[0, 1.68, -.72], [0, 1.84, -1.12], .22, .16], head: [[0, 1.88, -1.24], [.125, .135, .18]], nose: [[0, 1.84, -1.36], [0, 1.66, -1.72], .100, .108], bell: [[0, 1.66, -1.12], [0, 1.38, -1.15], .060, .042], ears: [[.10, 2.00, -1.15], [.25, 2.15, -1.08], .050, .028], legs: [[[.17, 1.25, -.48], [.16, .68, -.46], [.16, .045, -.50], .150, .062, .046], [[.18, 1.30, .56], [.17, .72, .74], [.17, .045, .64], .205, .068, .046]], tail: [[0, 1.52, .90], [0, 1.40, .96], .05, .032], eye: [.108, 1.915, -1.345, .020], pace: 1.1, stride: 2.1, near: 11 },
  bear: { size: .034, body: [[0, .60, .34], [0, .58, -.28], .255, .240], neck: [[0, .66, -.42], [0, .71, -.60], .175, .135], head: [[0, .745, -.72], [.118, .112, .130]], nose: [[0, .715, -.82], [0, .685, -.97], .064, .046], ears: [[.078, .840, -.69], [.098, .885, -.68], .036, .030], legs: [[[.14, .46, -.31], [.14, .25, -.31], [.14, .045, -.37], .115, .078, .064], [[.14, .48, .35], [.14, .26, .41], [.14, .045, .32], .145, .085, .064]], tail: [[0, .68, .58], [0, .63, .64], .035, .030], eye: [.056, .772, -.828, .0110], pace: 1.0, stride: 1.05, near: 14 },
};
// A young bull, before he drops his antlers for the winter: a beam, a flat palm and its points, on each side
KINDS.bull = { ...KINDS.moose, rack: { beam: [[.08, 2.00, -1.18], [.36, 2.07, -1.16], .042, .046], palm: [[.58, 2.22, -1.12], [.25, .19, .062]], points: [[[.42, 2.10, -1.16], [.46, 2.20, -1.46]], [[.50, 2.34, -1.12], [.48, 2.58, -1.14]], [[.64, 2.36, -1.12], [.68, 2.60, -1.12]], [[.76, 2.28, -1.12], [.90, 2.46, -1.10]]] } };
const FUR = ['hare', 'fox', 'deer', 'moose', 'bear'];
// back, underneath, legs, tips
const COATS = { moose: { snow: ['#33251c', '#2a1f18', '#8d8175', '#b39a78'] }, bull: { snow: ['#2b201a', '#231a15', '#857a6e', '#b39a78'] }, bear: { snow: ['#1e1916', '#1b1714', '#171310', '#8a6a48'] }, coyote: { snow: ['#8b7a66', '#d3c8b6', '#a08463', '#2a2420'] }, hare: { snow: ['#eef0f2', '#ffffff', '#e6e8ea', '#17181a'], sand: ['#b08d62', '#e6d6bb', '#a8845a', '#2a211a'], green: ['#8a6a48', '#dccdb4', '#7d6044', '#1d1814'], ash: ['#8d8f93', '#d9dadb', '#7c7e82', '#17181a'] }, fox: { snow: ['#c4571f', '#f3ede2', '#2a1d18', '#fbf8f2'], sand: ['#c9a06a', '#f2e4c8', '#b48c5a', '#3a2c20'], green: ['#b84f1c', '#efe6d8', '#231814', '#f6f1e8'], ash: ['#5b534e', '#8d857d', '#2b2624', '#4a4340'] }, deer: { snow: ['#7d6754', '#c7b6a0', '#63503f', '#f4efe6'], sand: ['#bd8f5c', '#efe0c6', '#a67d50', '#fbf4e6'], green: ['#9a5f34', '#d9bd98', '#7e4f2d', '#f6efe2'], ash: ['#6f6660', '#b1a79d', '#57504b', '#ece6dc'] } };

const mirror = ([x, y, z], s) => [x * s, y, z];
/** Bones: hips, chest, neck, head, then each leg's upper and lower (front left, front right, back left, back right), then the tail */
function bones(k) {
  const [h, c, r0, r1] = k.body, mid = h.map((x, i) => (x + c[i]) / 2), o = [[h, mid, r0], [mid, c, r1], [k.neck[0], k.neck[1], k.neck[2]], [k.head[0], k.nose[1], k.head[1][0]]];
  for (const [a, b, e, p, q, s] of k.legs) for (const x of [-1, 1]) o.push([mirror(a, x), mirror(b, x), p], [mirror(b, x), mirror(e, x), (q + s) / 2]); const t = k.tip || k.tail; o.push([k.tail[0], t[1], k.tail[3]]); return o;
}
const KIN = [[1, 8, 10, 12], [0, 2, 4, 6], [1, 3], [2], [1, 5], [4], [1, 7], [6], [0, 9], [8], [0, 11], [10], [0]], made = {};
function grow(name) {
  if (made[name]) return made[name]; const k = KINDS[name], line = (x, y, z, [a, b, r0, r1]) => cone(x, y, z, a, b, r0, r1), soft = k.size * 2.2;
  const f = (X, y, z) => {
    const x = abs(X); let t = line(x, y, z, k.body); for (const m of k.more ?? []) t = join(t, line(x, y, z, m), soft * 3); t = join(t, line(x, y, z, k.neck), soft * 2.4); const [c, r] = k.head; let h = join(egg(x, y, z, ...c, ...r), line(x, y, z, k.nose), soft); h = join(h, line(x, y, z, k.ears), soft * .5); if (k.bell) h = join(h, line(x, y, z, k.bell), soft * .8); if (k.rack) { const { beam, palm: [q, w], points } = k.rack; let a = join(line(x, y, z, beam), egg(x, y, z, ...q, ...w), .08); for (const [u, v] of points) a = join(a, cone(x, y, z, u, v, .042, .026), .05); h = join(h, a, .04); } t = join(t, h, soft * 1.2);
    for (const [a, b, e, p, q, s] of k.legs) t = join(t, join(cone(x, y, z, a, b, p, q), cone(x, y, z, b, [e[0], e[1], e[2]], q, s), soft * .6), soft * 1.6); let l = line(x, y, z, k.tail); if (k.tip) l = join(l, line(x, y, z, k.tip), soft); return join(t, l, soft);
  };
  const B = bones(k), all = B.flatMap(b => [b[0], b[1]]), pad = max(...B.map(b => b[2])) + .04, lo = [0, 1, 2].map(i => min(...all.map(p => p[i])) - pad), hi = [0, 1, 2].map(i => max(...all.map(p => p[i])) + pad); hi[1] = max(hi[1], k.ears[1][1] + .04); hi[0] = max(hi[0], k.ears[1][0] + .04); if (k.rack) { hi[0] = 1; hi[1] = 2.72; } lo[0] = -hi[0]; lo[1] = -.03;
  const [P, I] = nets(f, lo, hi, k.size), n = P.length / 3, N = new Float32Array(n * 3), W = new Float32Array(n * 3), e = k.size * .4;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = P.slice(i * 3, i * 3 + 3), g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1; N.set(g.map(q => q / l), i * 3);
    const d = B.map(([a, b, r]) => cone(x, y, z, a, b, 0, 0) / r); if (y > k.head[0][1] - k.head[1][1] * .4 && z < k.neck[1][2] + .02 + .1 * k.head[0][1] * .3) d[3] = min(d[3], .2); if (y > k.head[0][1] + k.head[1][1] * .75) d[3] = 0; let b = 0; d.forEach((q, j) => { if (q < d[b]) b = j; }); let c = KIN[b][0]; for (const j of KIN[b]) if (d[j] < d[c]) c = j; W.set([b, c, .5 * clamp(1 - (d[c] - d[b]) / .9) ** 1.4], i * 3);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('aW', new BufferAttribute(W, 3)); g.setIndex(I); return made[name] = { g, B, k };
}
const VERT = `attribute vec3 aW;uniform mat4 uJoint[13];varying vec3 vP,vN,vO;void main(){int a=int(aW.x+.5),b=int(aW.y+.5);vec4 p=mix(uJoint[a]*vec4(position,1.),uJoint[b]*vec4(position,1.),aW.z);vec3 n=mix(mat3(uJoint[a])*normal,mat3(uJoint[b])*normal,aW.z);vO=position;vec4 w=modelMatrix*vec4(p.xyz,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec3 vP,vN,vO;uniform vec3 uBack,uUnder,uLeg,uTip;uniform vec4 uEye,uMark;uniform vec2 uSpan;uniform vec3 uNose;uniform float uKind,uShow,uShine;${GLSL}
// uMark: height of the back, of the belly, of the knees, and where the tail starts
void main(){if(uShow<.999&&hash(gl_FragCoord.xy)>uShow)discard;vec3 v=vP-cameraPosition;float d=length(v);vec3 e=v/d,n=normalize(vN),o=vO;float x=abs(o.x),near=smoothstep(14.,3.,d);
 vec3 q=o*(uKind>1.5?34.:62.);float fur=vn(vec2(q.x*2.2+q.y*.6,q.z*.55+q.y*1.6))*.6+vn(vec2(q.z*1.7,q.y*3.1+q.x))*.4;
 float low=smoothstep(uMark.x,uMark.y,o.y+(uKind>1.5?.008:.02)*(fur-.5));float belly=max(smoothstep(uSpan.x-.03,uSpan.x+.03,o.z)*smoothstep(uSpan.y+.03,uSpan.y-.03,o.z),smoothstep(uEye.x*1.1,uEye.x*.5,x));vec3 a=mix(uBack,uUnder,low*step(uMark.z,o.y)*belly);a=mix(a,uLeg,smoothstep(uMark.z*1.25,uMark.z*.75,o.y));
 float snout=smoothstep(uEye.z+.015,uEye.z-.03,o.z);
 if(uKind<.5){a=mix(a,uTip,smoothstep(uEye.y+.125,uEye.y+.165,o.y));a=mix(a,uUnder,smoothstep(uMark.w-.01,uMark.w+.01,o.z));}
 else if(uKind<1.5){a=mix(a,uUnder,snout*smoothstep(uEye.y+.0,uEye.y-.022,o.y));a=mix(a,uUnder,smoothstep(-.10,-.20,o.z)*smoothstep(.40,.34,o.y)*step(.20,o.y));a=mix(a,uTip,smoothstep(.55,.61,o.z+.03*fur));a=mix(a,uLeg*.9,smoothstep(uEye.y+.040,uEye.y+.066,o.y));}
 else if(uKind<2.5){a=mix(a,uUnder,smoothstep(uMark.w-.07,uMark.w+.02,o.z)*step(.55,o.y)*.75);a=mix(a,uTip,smoothstep(uMark.w+.03,uMark.w+.05,o.z));a=mix(a,uUnder,snout*smoothstep(uEye.y-.03,uEye.y-.075,o.y)*.45);}
 else if(uKind<3.5)a=mix(a,uTip,smoothstep(.27,.33,x)*step(uEye.y+.04,o.y));
 else a=mix(a,uTip,snout*smoothstep(uEye.y+.01,uEye.y-.03,o.y)*.85);
 a*=.80+.40*fur*mix(.5,1.,near);float gloss=0.;float nose=length((o-uNose)*vec3(1.,1.2,1.));if(nose<uEye.w*1.7){a=vec3(.02);gloss=.4;}
 float eye=length(vec3(x,o.y,o.z)-uEye.xyz);float glint=0.;if(eye<uEye.w*1.5&&d<30.){float r=eye/uEye.w;vec3 iris=uKind<.5?vec3(.075,.035,.012):uKind<1.5?vec3(.15,.062,.010):vec3(.045,.022,.010);a=mix(vec3(.004),iris,smoothstep(.55,.75,r)*smoothstep(1.45,1.1,r));gloss=1.;glint=smoothstep(.55,.30,length(vec3(x,o.y,o.z)-uEye.xyz-vec3(.4,.52,-.30)*uEye.w)/uEye.w);}else a*=1.-.35*smoothstep(uEye.w*2.6,uEye.w*1.5,eye);
 float far=max(uEye.w,d*.0013),back=uShine*smoothstep(5.,12.,d)*smoothstep(far*1.3,far*.8,eye);
 n=normalize(n+(vec3(vn(q.xy*1.7),vn(q.yz*1.7),vn(q.zx*1.7))-.5)*.55*near*(1.-gloss));float nl=dot(n,uSun),w=max((nl+.35)/1.35,0.),rim=pow(1.-max(dot(n,-e),0.),2.6);
 vec3 c=a*(uKey*w*sunlit(vP,.05)+uAmb*(.70+.34*n.y)+bounce(n)+lamp(vP,n)*.6);c+=(a*.8+.04)*rim*(uAmb*.9+uKey*.5*max(dot(e,uSun)+.2,0.));c+=glint*(uAmb*.9+uKey*.25+.02);if(gloss>0.){vec3 r=reflect(e,n);c+=skyBase(vec3(r.x,abs(r.y)+.1,r.z))*gloss*(.035+.45*pow(1.-max(dot(n,-e),0.),4.))+uKey*pow(max(dot(r,uSun),0.),60.)*.6*gloss+lamp(vP,n)*pow(max(dot(n,-e),0.),40.)*.7;}
 c+=vec3(.75,1.,.55)*back*lamp(vP,-e)*5.; // eyes throw a headlamp's light straight back
 gl_FragColor=vec4(show(air(c,v,d)),1.);}`;
const M = () => new Matrix4(), R = M(), A = M(), C = M();

/** `as`: whose coat it has, when that is not its own. `shine`: whether its eyes light up at night. */
export class Animal extends Mesh {
  constructor(name, ground, as = name, shine = 0) {
    const { g, B, k } = grow(name), coat = (COATS[as][ground] ?? COATS[as].snow).map(x => new Color(x)), h = k.body[0], [nx, ny, nz] = k.nose[1];
    super(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uJoint: { value: B.map(M) }, uShow: { value: 0 }, uShine: { value: shine }, uKind: { value: FUR.indexOf(name === 'bull' ? 'moose' : name) }, uBack: { value: coat[0] }, uUnder: { value: coat[1] }, uLeg: { value: coat[2] }, uTip: { value: coat[3] }, uEye: { value: k.eye }, uNose: { value: new Vector3(nx, ny + k.nose[3] * .3, nz - k.nose[3] * .8) }, uSpan: { value: [k.legs[0][0][2] + k.legs[0][3] * .9, k.legs[1][0][2] - k.legs[1][3] * .9] }, uMark: { value: [h[1] + h[2] * -.05, h[1] - h[2] * .72, k.legs[0][1][1], k.tail[0][2]] } } }));
    Object.assign(this, { name, k, B, frustumCulled: false, visible: false, phase: 0, go: 0, sit: 0, lie: 0, down: 0, yaw: 0, nod: 0, tilt: 0, tail: 0, seed: Math.random() * 99 }); this.rotation.order = 'YXZ'; this.way = [];
  }
  /** Turn bone `i` about where it starts, after whatever it hangs from */
  bone(i, from, x, y = 0, z = 0, at = this.B[i][0]) { const m = this.material.uniforms.uJoint.value[i]; C.makeTranslation(...at); m.copy(C); R.makeRotationY(y); m.multiply(R); R.makeRotationX(x); m.multiply(R); if (z) { R.makeRotationZ(z); m.multiply(R); } C.makeTranslation(-at[0], -at[1], -at[2]); m.multiply(C); if (from !== null) { A.copy(from); m.premultiply(A); } return m; }
  pose(t) {
    const { k, name, go, sit, lie, down, phase: p } = this, steep = this.rotation.x * (1 - lie), B = this.B, hare = name === 'hare', deer = name === 'deer' || name === 'moose' || name === 'bull', chest = k.body[1], s = this.seed;
    // Sitting turns the whole body about its chest, so the haunches go down and the front legs stay where they are
    const hop = hare ? go * max(0, sin(p)) : 0, up = sit * (hare ? .42 : .70), root = this.bone(0, null, up - steep * .35 * sit + (hare ? go * .30 * cos(p) : go * .025 * sin(p * 2)) + .012 * sin(t * 1.7 + s), 0, 0, [chest[0], chest[1], chest[2]]), drop = lie * (k.body[0][1] - k.body[0][2] * .92); root.elements[13] += hop * .13 - drop + (hare ? 0 : go * .012 * sin(p * 2));
    const front = this.bone(1, root, -down * (deer ? .16 : .10) + (hare ? -go * .22 * cos(p) : 0), 0, 0, B[1][0]), neck = this.bone(2, front, -up * .7 - down * (deer ? 1.62 : hare ? .85 : 1.15) + lie * .05 + .03 * go * sin(p * 2), this.yaw * .45);
    this.bone(3, neck, -up * .25 + down * (deer ? .55 : .35) + this.nod, this.yaw * .55, this.tilt);
    for (let i = 0; i < 4; i++) {
      const back = i > 1, side = i % 2, off = hare ? (back ? 0 : PI * .85) : deer ? [0, PI, PI * 1.5, PI * .5][i] : [0, PI, PI, 0][i], a = p + off + (hare ? side * .25 : 0), swing = go * (deer ? .40 : hare ? .62 : .48) * sin(a), lift = go * max(0, cos(a)) * (deer ? 1.0 : .85);
      let u = swing + (back ? 0 : lift * .35), l = back ? lift * .8 : -lift; if (back) { u += sit * (hare ? .10 : 1.05) - up * sit * .2 + lie * 1.25; l += -sit * (hare ? .25 : 1.55) - lie * 2.35; } else { u += -up + lie * 1.30; l += -lie * 2.65; }
      u -= steep * .62 * (1 - sit * (back ? 1 : .4)); const hang = this.bone(4 + i * 2, back ? root : front, u); this.bone(5 + i * 2, hang, l);
    }
    this.bone(12, root, (name === 'fox' ? -up * .55 - go * .22 + .05 * sin(t * .9 + s) : -up) + (deer ? -.25 * this.tail : 0), name === 'fox' ? sit * 1.0 + .16 * sin(t * .7 + s) + .10 * go * sin(p) : 0);
  }
}

export class Animals extends Group {
  /** Shaped and made ready before anything starts, so nobody sitting quietly gets a hitch when one arrives */
  constructor(core, gl, cam, scene) { super(); this.core = core; this.on = false; this.due = []; this.list = []; const a = ['hare', 'fox', 'deer'].map(k => new Animal(k, 'snow')); a.forEach(x => { x.visible = true; this.add(x); }); gl.compile(this, cam, scene); a.forEach(x => this.remove(x)); this.kept = a[0].material; }
  /** Someone has sat down. `trees`: what to walk round, four numbers each. */
  begin(b, { trees, folks, high }) {
    this.gone(); this.b = b; this.trees = trees; this.folks = folks; this.t = 0; this.on = true; const ground = this.core.snow(b.x, b.z) > .5 ? 'snow' : 'green', who = high ? ['hare', 'fox'] : ['hare', 'deer', 'fox']; const r = b.v * 7.3 % 1; if (r > .5) who.push(who.shift());
    this.due = who.map((name, i) => ({ name, ground, at: [70, 205, 430][i] + 20 * Math.random(), side: (i % 2 ? -1 : 1) * (r * 40 % 1 > .5 ? 1 : -1) }));
  }
  /** Clear ground between two places? Metres to the nearest trunk. */
  room(x0, z0, x1, z1) { let least = 9; const dx = x1 - x0, dz = z1 - z0, q = dx * dx + dz * dz || 1; for (let i = 0; i < this.trees.length; i += 4) { const x = this.trees[i], z = this.trees[i + 1]; if (!x && !z) continue; const u = clamp(((x - x0) * dx + (z - z0) * dz) / q); least = min(least, hypot(x0 + dx * u - x, z0 + dz * u - z)); } return least; }
  /** From where the player looks on, is anyone in front of this place? */
  veiled(x, z, X = this.b.x - sin(this.b.yaw) * 5.2 + cos(this.b.yaw) * .55, Z = this.b.z + cos(this.b.yaw) * 5.2 + sin(this.b.yaw) * .55) { const { b } = this, a = atan2(x - X, -(z - Z)), l = hypot(x - X, z - Z); return [b, ...this.folks].some(f => { const m = hypot(f.x - X, f.z - Z); return m < l && abs(wrap(atan2(f.x - X, -(f.z - Z)) - a)) < .55 / m; }); }
  enter({ name, ground, side }) {
    const a = new Animal(name, ground), { b, core } = this, k = a.k; let best = null, most = -1e9;
    for (let i = 0; i < 40; i++) { const w = b.yaw + side * (.30 + Math.random() * .60), far = k.near * (.92 + .3 * Math.random()), out = b.yaw + side * (.5 + Math.random() * 1.3), l = 30 + 12 * Math.random(), x = b.x + sin(w) * far, z = b.z - cos(w) * far, X = b.x + sin(out) * l, Z = b.z - cos(out) * l, rise = abs(core.height(X, Z) - core.height(x, z)) / l, crowd = min(...this.folks.map(f => hypot(f.x - x, f.z - z)), ...this.list.map(o => hypot(o.at.x - x, o.at.z - z)), 9), score = min(this.room(X, Z, x, z), 1.6) - rise * 2.2 - (crowd < 2 ? 4 : 0) - (this.veiled(x, z) ? 1.5 : 0) - Math.random() * .2; if (score > most) { most = score; best = { x, z, X, Z }; } }
    a.at = { x: best.x, z: best.z }; a.position.set(best.X, 0, best.Z); a.turn = atan2(best.x - best.X, -(best.z - best.Z)); const n = 3; for (let i = 1; i <= n; i++) { const u = 1 - (1 - i / n) ** 1.5; a.way.push([best.X + (best.x - best.X) * u + (i < n ? (Math.random() - .5) * 3 : 0), best.Z + (best.z - best.Z) * u + (i < n ? (Math.random() - .5) * 3 : 0)]); } a.wait = 0; a.mood = 'walk'; a.show = 0; a.visible = true; this.list.push(a); this.add(a);
  }
  /** They have got up. Everyone looks, then goes. */
  end(S) { if (!this.on) return; this.on = false; this.due = []; for (const a of this.list) { a.mood = 'look'; a.wait = .5 + Math.random() * .9; a.from = S; a.left = 9; a.way = []; } }
  gone() { for (const a of this.list) { this.remove(a); a.material.dispose(); } this.list = []; this.due = []; this.on = false; }
  /** What they do once they are close: mostly not much */
  settle(a) {
    const r = Math.random(), { b } = this; a.wait = 9 + 13 * Math.random(); a.want = { sit: 0, lie: 0, down: 0 }; if (a.name === 'fox') { if (r < .7) a.want.sit = 1; else a.want.down = 1; } else if (a.name === 'hare') { if (r < .45) a.want.down = 1; else if (r < .75) a.want.sit = 1; } else if (r < .5) a.want.down = 1; else if (r < .85 && this.t > 240) { a.want.lie = 1; a.wait += 60; } a.mood = 'stay';
    if (Math.random() < .28 && a.stayed) { const w = atan2(a.at.x - b.x, -(a.at.z - b.z)) + (Math.random() - .5) * .5, far = a.k.near * (.85 + .4 * Math.random()), x = b.x + sin(w) * far, z = b.z - cos(w) * far; if (!this.veiled(x, z) && this.room(a.position.x, a.position.z, x, z) > .7 && this.folks.every(f => hypot(f.x - x, f.z - z) > 1.6) && this.list.every(o => o === a || hypot(o.at.x - x, o.at.z - z) > 1.8)) { a.at = { x, z }; a.way = [[x, z]]; a.want = { sit: 0, lie: 0, down: 0 }; a.mood = 'walk'; } } a.stayed = true;
  }
  tick(dt, t) {
    if (!this.on && !this.list.length) return; this.t = (this.t || 0) + dt; while (this.due.length && this.t > this.due[0].at) this.enter(this.due.shift()); const { core, b } = this;
    for (const a of [...this.list]) {
      const k = a.k, P = a.position, flee = a.mood === 'flee', w = a.want ??= { sit: 0, lie: 0, down: 0 }, to = (key, x, s) => { a[key] += (x - a[key]) * (1 - Math.exp(-dt / s)); }; let speed = 0;
      if (a.mood === 'look') { w.sit = w.lie = w.down = 0; if ((a.wait -= dt) < 0) { a.mood = 'flee'; const o = atan2(P.x - a.from.x, -(P.z - a.from.z)); let best = o, most = -1; for (const q of [0, .4, -.4, .8, -.8]) { const r = this.room(P.x, P.z, P.x + sin(o + q) * 40, P.z - cos(o + q) * 40) - abs(q) * .3; if (r > most) { most = r; best = o + q; } } a.way = [[P.x + sin(best) * 60, P.z - cos(best) * 60]]; } }
      if ((a.mood === 'walk' || flee) && a.way.length && (a.wait -= dt) < 0) {
        const [x, z] = a.way[0], dx = x - P.x, dz = z - P.z, l = hypot(dx, dz), stand = 1 - max(a.sit, a.lie); w.sit = w.lie = w.down = 0; const d = wrap(atan2(dx, -dz) - a.turn); a.turn += clamp(d, -2.4 * dt * (flee ? 2 : 1), 2.4 * dt * (flee ? 2 : 1)); speed = k.pace * (flee ? 3.4 : 1) * step(.6, 1, stand) * max(.15, cos(d)) * (flee ? 1 : clamp(l / .5, .3, 1));
        if (l < .14 || flee && l < 1) { a.way.shift(); if (!a.way.length) flee ? a.left = 0 : this.settle(a); else { a.wait = 3 + 6 * Math.random(); w.down = +(Math.random() < .45); } }
      } else if (a.mood === 'stay' && (a.wait -= dt) < 0) this.settle(a);
      // Hares cover ground only while they are off it
      const hare = a.name === 'hare', push = hare ? speed * max(0, sin(a.phase)) * PI * .5 + speed * .1 : speed; P.x += sin(a.turn) * push * dt; P.z -= cos(a.turn) * push * dt; to('go', speed > .05 ? 1 : 0, .16); a.phase = speed > .05 ? (a.phase + dt * speed / k.stride * (hare ? 4.4 : 6.28) * (flee ? .62 : 1)) % (2 * PI) : a.phase * Math.exp(-dt / .12);
      to('sit', w.sit, .45); to('lie', w.lie, .9); to('down', w.down, .55); const g = Math.floor(t / 3.1 + a.seed), look = sin(g * 12.9898) * 43758.5 % 1, at = wrap(atan2(b.x - P.x, -(b.z - P.z)) - a.turn), attend = a.mood === 'look' || abs(look) > .62 && abs(at) < 1.5; to('yaw', a.down > .5 ? 0 : attend ? clamp(at, -1.25, 1.25) : look * .9 * (1 - a.go * .7), .35); to('nod', a.down > .5 ? .05 * sin(t * 7 + a.seed) : attend ? -.04 : .06 * look, .3); to('tilt', attend && a.name === 'fox' && look > .8 ? .22 : 0, .3); to('tail', attend ? 1 : 0, .4);
      const L = k.body[0][2] - k.body[1][2], fx = sin(a.turn), fz = -cos(a.turn), h0 = core.height(P.x + fx * L * .5, P.z + fz * L * .5), h1 = core.height(P.x - fx * L * .5, P.z - fz * L * .5); P.y = (h0 + h1) / 2 - .008; a.rotation.set(atan2(h0 - h1, L), -a.turn, 0); a.show = clamp((a.show ?? 0) + (a.mood === 'flee' && (a.left -= dt) < 1.5 ? -dt / 1.5 : dt / 2.5)); a.material.uniforms.uShow.value = a.show; a.pose(t); if (a.left !== undefined && a.left <= 0) { this.remove(a); a.material.dispose(); this.list.splice(this.list.indexOf(a), 1); }
    }
  }
}
