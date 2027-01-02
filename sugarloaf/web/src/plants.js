// Trees and rocks, and the shadows they lay on the ground.
import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { COLS, CRISP, STAND, TALL, WIDE, card, shoot, twigs } from './cards.js';
import { LADEN } from './ground.js';
import { GLSL, LEAN, U } from './light.js';
// aS: 0 on the trunk, else how open to the sky. aE: along the branches, and out from the trunk. aW: how much snow lies here
/* Each way of drawing a tree has a span of distance. Where two meet, one gives way to the other a few points at a time, by how far off the tree is now. uSpan: from, to, half the width of each meeting. */
const SPAN = `uniform vec3 uEye;uniform vec4 uSpan;`, GIVE = `float speck(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}`;
const VERT = `varying float vT;attribute float aS,aW;attribute vec2 aE;varying vec3 vP,vN;varying float vS,vR,vW;varying vec2 vE;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vR=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);vT=0.;
#ifndef BAKE
 {float d=distance(instanceMatrix[3].xz,uEye.xz);if(d<uSpan.x-uSpan.z||d>uSpan.y+uSpan.w){gl_Position=vec4(2.,2.,2.,1.);return;}vT=d<uSpan.x+uSpan.z?smoothstep(uSpan.x-uSpan.z,uSpan.x+uSpan.z,d)-1.:smoothstep(uSpan.y-uSpan.w,uSpan.y+uSpan.w,d);}
#endif

#if KIND<2 && !defined(BAKE)
 float s=position.y*position.y;w.x+=(sin(uT*.9+instanceMatrix[3].x*.3)*.5+sin(uT*2.3+instanceMatrix[3].z+position.y*4.)*.16)*.05*s*length(instanceMatrix[1].xyz)*.12*(KIND==1?.8:1.);
#endif
 vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vS=aS;vE=aE;vW=aW;gl_Position=projectionMatrix*viewMatrix*w;}`;
// Where a bough is needles and where it is gaps. x: how far inside, y: how near the middle of a twig
// Twigs are mostly gaps. Sharp where they can be told apart, and a thin haze where they cannot.
const SPRAY = `float twig(float a){return clamp(a*1.55-.02,0.,1.);}vec2 spray(float S,vec2 E,float r){float u=(S-.5)/.45,id=E.x-u*.5,h=fract(id*3.71+r*5.3);return vec2(((h<.5?-u:u)*.48+.5+step(.5,fract(h*7.3)))*.5,E.y*.99+.005);}`;
const BOUGH = `vec3 bough(vec2 E,float px,float r,float dist){float s=(fract(E.x)-.5)*2.,arm=abs(s),q=E.y,id=floor(E.x),w=smoothstep(-.12,.26,q)*pow(max(1.-q,0.),.62)*1.18;float k=q*8.5-arm*2.7+id*.37+r*3.,t=1.-abs(fract(k)-.5)*2.;float open=smoothstep(1.4,.35,px*8.);float e=min(w,.98)*(1.-.50*(1.-t)*open*smoothstep(.05,.5,arm+q*.3))-arm+(vn(vec2(E.x*37.+r*40.,q*29.))-.5)*.16*open;return vec3(e,t,0.);}`;
// What the Sun, the sky and the snow around do to it. a: colour, n: facing, ao: how open, snowy, thin: how much light comes through
const LIT = ` float nl=dot(n,uSun),l=max(nl*.82+.18,0.);
 vec3 c=a*ao*(uKey*l*sh+uAmb*(.58+.42*n.y)+bounce(n)*.7+lamp(vP,n))+a*uKey*pow(max(dot(e,uSun),0.),4.)*thin*2.4*sh;
 if(snowy>.01){vec3 sn=normalize(n+vec3(0.,.5,0.));float w=max((dot(sn,uSun)+.32)/1.32,0.);vec3 s=vec3(.93,.945,.96)*(uKey*(max(dot(sn,uSun),0.)*.62*sh+w*.32*mix(.35,1.,sh))+(uAmb*(.74+.28*sn.y)+bounce(sn)*.35)*(.25+.75*ao)+lamp(vP,sn));c=mix(c,s,snowy);}
`;
const FRAG = `precision highp float;varying vec3 vP,vN;varying float vS,vR,vW;varying vec2 vE;varying float vT;uniform sampler2D uTwig;${GLSL}${BOUGH}${GIVE}${CRISP}${SPRAY}
#ifdef BAKE
uniform float uOut;
#endif
void main(){vec3 v=vP-cameraPosition;float dist=length(v),cover=1.,tone=0.,little=0.;
#ifdef BAKE
 dist=120.;v*=dist/length(v);
#else
 if(vT>0.?speck()<vT:speck()>=vT+1.)discard;
#endif
 if(dist<7.&&hash(gl_FragCoord.xy)>dist*.28-.9)discard;vec3 n=normalize(vN),e=v/dist;float near=exp(-dist/45.),k=vn(vP.xz*3.+vP.y*2.),thin=.35,snowy=0.,ao=1.;vec3 a;
#if KIND==0
 bool wood=vS<.01;if(!wood){vec3 f=bough(vE,fwidth(vE.x),vR,dist);cover=clamp(f.x/max(fwidth(f.x),.02)+.5,0.,1.);if(cover<.05)discard;
  float q=vE.y,arm=abs(fract(vE.x)-.5)*2.,fine=vn(vec2(vE.x*61.+vR*9.,q*47.))-.5;bool top=n.y>0.==gl_FrontFacing||n.y>0.;if(dot(n,e)>0.&&n.y<.2)n=-n;
  tone=clamp(q*.55+f.y*.45+fine*.7*near+vR*.22-.1,0.,1.);a=mix(vec3(.010,.026,.017),vec3(.046,.078,.043),tone);ao=mix(.26,1.,smoothstep(.0,.85,q+arm*.2))*mix(.62,1.,vS);if(!gl_FrontFacing)ao*=.5;
  // Snow lies along the middle of a bough, in pillows, and slides from its edges
  float lump=vn(vec2(vE.x*3.1+vR*50.,q*4.3+vS*19.))*.7+vn(vec2(vE.x*9.+vR*20.,q*11.))*.3;float lie=vW*.94-arm*.60+(lump-.5)*1.15-.30*smoothstep(.80,1.,q)-.5*smoothstep(.22,.0,q)+f.y*.16+(vn(vec2(vE.x*43.,q*37.))-.5)*.34*near;float soft_=mix(.11,.05,near);/* from below, what hangs over the edges */snowy=smoothstep(.41-soft_,.41+soft_,gl_FrontFacing?lie:lie-.22+.34*q)*step(.05,vW)*(gl_FrontFacing?1.:.85);little=smoothstep(.41-soft_,.41+soft_,(gl_FrontFacing?lie:lie-.22+.34*q)-.94*(vW-LEAST))*(gl_FrontFacing?1.:.85);ao=mix(ao,mix(.50,1.,smoothstep(.05,.7,q))*mix(.8,1.,vS),snowy);ao*=mix(1.,.80+.20*smoothstep(.41,.75,lie),snowy);n=normalize(n+vec3(fine*.5*near,0.,(f.y-.5)*.35)*(1.-snowy)+vec3((lump-.5)*.6,.35,0.)*snowy);/* snow on top keeps the Sun from shining through, and so do other trees, out where their shadows are not worked out */thin=.5*(1.-snowy)*(1.-.5*vW)*mix(.3,1.,exp(-dist/110.));}
 else{tone=vn(vec2(atan(vN.x,vN.z)*5.,vP.y*2.2));a=vec3(.060,.049,.042)*(.5+tone);thin=0.;}
#elif KIND==1
 // Bare birch and maple: white or grey bark, and twigs too fine to draw one by one
 bool wood=vS<.01;float birch=step(.58,vR);if(!wood){vec2 uv=spray(vS,vE,vR);cover=twig(texture2D(uTwig,uv).r);
#ifdef BAKE
 cover=step(hash(gl_FragCoord.xy*1.37+uv*91.),texture2D(uTwig,uv).r); // as many points as there is twig, and the smaller pictures even them out
#endif
 if(cover<.03)discard;}
 vec3 bark=mix(vec3(.155,.140,.130),mix(vec3(.62,.60,.56),vec3(.07,.06,.055),tone=smoothstep(.62,.72,vn(vec2(vP.x*3.+vP.z*3.,vP.y*7.)))),birch);a=wood?bark*(.75+.5*k):mix(vec3(.095,.080,.074),vec3(.150,.124,.115),vR);ao=.85;snowy=smoothstep(.45,.8,n.y*.8+vW*.45-.25+(k-.5)*.5)*(wood?.7:.5);little=smoothstep(.45,.8,n.y*.8+LEAST*.45-.25+(k-.5)*.5)*(wood?.7:.5);thin=wood?0.:.5;
#else
 vec3 g=vec3(vn(vP.xy*2.1+vP.z),vn(vP.yz*2.1),vn(vP.zx*2.1))-.5,g2=vec3(vn(vP.xy*9.+vP.z*4.),vn(vP.yz*9.),vn(vP.zx*9.))-.5;float grit=vn(vP.xz*17.+vP.y*13.),m=vn(vP.xz*.9+vP.y*1.4+vR*30.);float up=n.y;n=normalize(n+g*.55+g2*.42*near);
 a=mix(vec3(.105,.105,.115),vec3(.31,.29,.275),m*.65+grit*.35);
 ao=mix(.5,1.,smoothstep(-.55,.5,up));snowy=smoothstep(.40,.60,up+(k-.5)*.35+(grit-.5)*.18*near-.24*(1.-vW))*step(.2,vW);thin=0.;
#endif
#ifdef BAKE
 if(cover<.5)discard;vec3 A=normalize(vec3(-v.z,0.,v.x));gl_FragColor=uOut<.5?vec4(tone,little,snowy,1.):vec4(dot(n,A)*.5+.5,n.y*.5+.5,ao,vS<.01?1.:0.);if(uOut>.5)gl_FragColor.a=max(gl_FragColor.a,.004);return;
#endif
 float sh=sunlit(vP,dist<60.?.28:.9);
#if KIND==0
 if(!gl_FrontFacing)sh*=.5;
#endif
${LIT} gl_FragColor=vec4(show(air(c,v,dist)),cover);}`;
const LEAF = `precision highp float;varying vec3 vP;varying float vS,vR;varying vec2 vE;${GLSL}${BOUGH}void main(){if(vS>.01&&bough(vE,.02,vR,0.).x<0.)discard;gl_FragColor=vec4(1.);}`;
const TWIG = `precision highp float;varying float vS,vR;varying vec2 vE;uniform sampler2D uTwig;${SPRAY}void main(){if(vS>.01&&texture2D(uTwig,spray(vS,vE,vR)).r<.45)discard;gl_FragColor=vec4(1.);}`;
// The same trees from their pictures
const FLAT = `precision highp float;varying vec3 vP,vA,vF,vK;varying vec4 vU;varying float vR,vW,vT;uniform sampler2D uPicA,uPicB;uniform vec2 uPic;${GLSL}${GIVE}${CRISP}${SPRAY}
void main(){if(speck()>=vT)discard;vec4 A=mix(texture2D(uPicA,vU.xy,-.5),texture2D(uPicA,vU.zw,-.5),vK.x);
#if KIND==0
 float cover=crisp(A.a,vU.xy,uPic);
#else
 float cover=mix(clamp(A.a*.95,0.,1.),crisp(A.a,vU.xy,uPic),clamp(texture2D(uPicB,vU.xy).a/max(A.a,.02)*1.5-.5,0.,1.));
#endif
 if(cover<.03)discard;vec4 B=mix(texture2D(uPicB,vU.xy,-.5),texture2D(uPicB,vU.zw,-.5),vK.x);A.rgb/=max(A.a,.02);B/=max(A.a,.02);
 vec3 v=vP-cameraPosition;float dist=length(v);vec3 e=v/dist,a;vec2 m=B.xy*2.-1.;m.x*=vK.y;vec3 n=normalize(vA*m.x+vec3(0.,m.y,0.)+vF*sqrt(max(1.-dot(m,m),.02)));float wood=clamp(B.a,0.,1.),ao=min(B.z,1.),snowy=clamp(mix(A.g,A.b,(vW-LEAST)/(1.-LEAST)),0.,1.)*smoothstep(0.,.5,vW),thin;
#if KIND==0
 a=mix(mix(vec3(.010,.026,.017),vec3(.046,.078,.043),clamp(A.r+(vR-.5)*.22,0.,1.)),vec3(.060,.049,.042)*(.5+A.r),wood);thin=.15*(1.-snowy)*(1.-.5*vW)*(1.-wood);
#else
 a=mix(mix(vec3(.095,.080,.074),vec3(.150,.124,.115),vR),mix(vec3(.155,.140,.130),mix(vec3(.62,.60,.56),vec3(.07,.06,.055),A.r),step(.58,vR)),wood);thin=.5*(1.-wood);
#endif
 // A tree stands in its own shade, which a flat one cannot
 float sh=sunlit(vP,vK.z*.30)*mix(.58,1.,wood);ao*=.80;
${LIT} gl_FragColor=vec4(show(air(c,v,dist)),cover);}`;
const FLATCAST = `precision highp float;varying vec4 vU;uniform sampler2D uPicA;void main(){if(texture2D(uPicA,vU.xy).a<.5)discard;gl_FragColor=vec4(1.);}`;
/** `push` takes a point, how open it is, where it is on its branch, and which way it faces */
function shape(build) {
  const p = [], s = [], e = [], n = [], ix = []; let faced = true; const push = (x, y, z, w, u = 0, q = 0, d = null) => { p.push(x, y, z); s.push(w); e.push(u, q); if (d) n.push(...d); else faced = false; return p.length / 3 - 1; }; build(push, ix);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aS', new BufferAttribute(new Float32Array(s), 1)); g.setAttribute('aE', new BufferAttribute(new Float32Array(e), 2)); g.setIndex(ix); if (faced) g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); else g.computeVertexNormals(); return g;
}
const rnd = k => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
const post = (push, ix, r, h, N = 7) => { const at = (i, y, k) => { const a = i / N * 6.2832, c = Math.cos(a), d = Math.sin(a); return push(c * r * k, y, d * r * k, 0, 0, 0, [c, 0, d]); }, b = [], t = []; for (let i = 0; i <= N; i++) { b.push(at(i, -.04, 1.25)); t.push(at(i, h, .55)); } for (let i = 0; i < N; i++) ix.push(b[i], t[i], b[i + 1], b[i + 1], t[i], t[i + 1]); };
/** Boughs set round a trunk in loose tiers, each bent down by its own weight and up again at the tip. Unit height. `aE`: which bough and how far across it, then how far along. */
const fir = (layers, most, segs, wide = .2) => shape((push, ix) => {
  let id = 0; for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1), R = wide * (1 - t) ** .80 + .018, count = Math.max(3, Math.round(most * (1 - .5 * t))), y0 = .075 + .87 * t, turn = l * 2.4 + rnd(l * 7 + 1) * .6;
    for (let i = 0; i < count; i++, id++) {
      const a = (i + (rnd(id * 3 + 2) - .5) * .5) / count * 6.2832 + turn, c = Math.cos(a), d = Math.sin(a), L = R * (.80 + .36 * rnd(id + 5)), y1 = y0 + (rnd(id * 5 + 3) - .5) * .5 / layers, rise = (.085 + .035 * rnd(id + 9)) * (1 - .55 * t), w = Math.min(L * .62, 3.6 * L / count + .010), row = [];
      for (let j = 0; j <= segs; j++) { const q = j / segs, r = L * (.03 + .97 * q), h = y1 + rise * (1 - q) ** 1.5 - .012 * Math.sin(q * 3.1416) + .012 * q * q * (1 - t), out = 1.5 * rise * (1 - q) ** .5 / L; row.push([-1, 0, 1].map(s => { const side = s * w, n = [c * out * .8 - d * s * .55, 1, d * out * .8 + c * s * .55], m = Math.hypot(...n); return push(c * r - d * side, Math.min(1, h - Math.abs(s) * w * .42), d * r + c * side, .35 + .6 * t, id + .5 + s * .495, q, n.map(k => k / m)); })); }
      for (let j = 0; j < segs; j++) for (const k of [0, 1]) { const [p, u, v, x] = [row[j][k], row[j][k + 1], row[j + 1][k], row[j + 1][k + 1]]; ix.push(p, u, v, u, x, v); }
    }
  }
  const b = push(0, 1.012, 0, .95, id + .5, .3, [0, 1, 0]), k = [-1, 1].map(s => push(s * .010, .90, 0, .95, id + .5 + s * .3, .5, [0, .5, .8])), e = [-1, 1].map(s => push(0, .90, s * .010, .95, id + .5 + s * .3, .5, [.8, .5, 0])); ix.push(b, k[0], k[1], b, e[0], e[1]);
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
/** A bare hardwood: trunk, limbs rising from it, and fans of twigs at their ends */
const bare = (limbs, sides, fans) => shape((push, ix) => {
  const limb = (A, B, r0, r1) => { const d = new Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize(), u = new Vector3(1, 0, .3).cross(d).normalize(), v = new Vector3().crossVectors(d, u), at = (P, r, i) => { const a = i / sides * 6.2832, c = Math.cos(a), s = Math.sin(a), n = [u.x * c + v.x * s, u.y * c + v.y * s, u.z * c + v.z * s]; return push(P[0] + n[0] * r, P[1] + n[1] * r, P[2] + n[2] * r, 0, 0, 0, n); }; for (let i = 0; i < sides; i++) { const a = at(A, r0, i), b = at(A, r0, i + 1), c = at(B, r1, i + 1), e = at(B, r1, i); ix.push(a, e, b, b, e, c); } };
  limb([0, -.04, 0], [.01, .46, .008], .0135, .0085); limb([.01, .46, .008], [-.006, .90, .01], .0085, .002);
  const tips = [limbs ? [-.006, .74, .01, .15, .27] : [-.006, .66, .01, .21, .46]]; for (let i = 0; i < limbs; i++) { const a = i * 2.4 + .6, y = .30 + .42 * i / limbs, l = .20 * (1 - .45 * i / limbs) * (.8 + .4 * rnd(i + 3)), c = Math.cos(a), s = Math.sin(a), B = [c * l * .75, y + l * 1.15, s * l * .75]; limb([.008, y, .006], B, .0062, .0022); tips.push([B[0] * .8, B[1] - .02, B[2] * .8, .11 + .05 * rnd(i + 9), .19 + .06 * rnd(i + 5)]); }
  // Each fan is a card cut into twigs by the shader
  tips.forEach(([x, y, z, w, h], i) => { for (let f = 0; f < fans; f++) { const a = i * 1.3 + f * Math.PI / fans, c = Math.cos(a), s = Math.sin(a), n = [-s, .35, c], m = Math.hypot(...n), q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, v]) => push(x + c * u * w * (.45 + .55 * v), y - h * .45 + v * h, z + s * u * w * (.45 + .55 * v), .5 + .45 * u, u * .5 + i * 1.7 + f * .37, v, n.map(k => k / m))); ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); } });
});
const rock = (rows, cols) => shape((push, ix) => ball(push, ix, [0, .28, 0], [.56, .50, .54], rows, cols, hewn(41, 15, .74, 13), y => .5 + .5 * y));
// How many of each, by how finely they are drawn, and how far out each goes. Past the last of CLOSE they are pictures.
const MOST = [900, 5200, 17000], CLOSE = LEAN ? [30, 68] : [54, 165], MEET = [CLOSE[0] * .08, CLOSE[1] * .13], REACH = 470, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// How far you can go before the trees are chosen again, and a little more. And the same for the near ones, which are sorted more often.
const SLACK = 32, STEP = 4, HOLD = 6500, CELL = LEAN ? 128 : 192;
export class Trees extends Group {
  constructor(core) {
    super(); this.core = core; this.at = new Vector3(1e9, 0, 0); this.sorted = new Vector3(1e9, 0, 0); this.turn = 0; this.list = new Float32Array(2600 * 4); this.spare = new Float32Array(2600 * 4); this.near = new Float32Array(HOLD * 18); this.next = new Float32Array(HOLD * 18); this.up = this.job = null; this.eye = { value: new Vector3() };
    const twig = { value: twigs(LEAN ? 384 : 512) }, LEAST = LADEN.least.toFixed(3), cast = [LEAF, TWIG], ends = [[-1e6, CLOSE[0], 1, MEET[0]], [CLOSE[0], CLOSE[1], MEET[0], MEET[1]], [CLOSE[1], 1e6, MEET[1], 1]].map(a => new Vector4(...a)), any = new Vector4(-1e6, 1e6, 1, 1); this.pics = [0, 1].map(() => ({ uPicA: { value: null }, uPicB: { value: null }, uPic: { value: new Vector2() } }));
    const paint = this.paint = (KIND, span, more = {}) => new ShaderMaterial({ defines: { KIND, LEAST, ...more }, vertexShader: 'uniform float uT;' + SPAN + VERT, fragmentShader: FRAG, uniforms: { ...U, uEye: this.eye, uSpan: { value: span }, uTwig: twig, uOut: { value: 0 } }, side: KIND === 2 ? 0 : 2, alphaToCoverage: KIND < 2 && !('BAKE' in more) });
    const flat = (KIND, span = ends[2]) => { const m = new ShaderMaterial({ defines: { KIND, LEAST }, vertexShader: SPAN + 'attribute float aW;' + STAND, fragmentShader: FLAT, uniforms: { ...U, uEye: this.eye, uSpan: { value: span }, ...this.pics[KIND] }, side: 2, alphaToCoverage: true }); m.userData.cast = FLATCAST; return m; };
    const many = (g, k, j, n) => { g.setAttribute('aW', new InstancedBufferAttribute(new Float32Array(n), 1)); const m = k < 2 && j === 2 ? flat(k) : paint(k, k < 2 ? ends[j] : any); if (k < 2 && j < 2) m.userData.cast = cast[k]; const i = new InstancedMesh(g, m, n); i.frustumCulled = false; i.count = 0; this.add(i); return i; };
    this.sets = [/* the same boughs in both, so that nothing shows where one gives way to the other */ [fir(17, 11, 3, .19), fir(17, 11, 1, .19), card()], [bare(9, 5, 3), bare(9, 3, 2), card()], [rock(14, 20), rock(6, 9), rock(3, 5)]].map((l, k) => l.map((g, j) => many(g, k, j, k === 2 ? 600 : MOST[j]))); this.also = [];
    // On a phone the near trees cast the shadows of their pictures. These are never in the picture themselves: only sunmap.js lets them be seen.
    this.shades = LEAN ? [0, 1].map(k => { const g = card(); g.setAttribute('aW', new InstancedBufferAttribute(new Float32Array(MOST[1]), 1)); const i = new InstancedMesh(g, flat(k, any), MOST[1]); i.frustumCulled = false; i.count = 0; i.layers.disableAll(); this.add(i); return i; }) : null;
  }
  /** What lays their shadows: near you, and all that do */
  get casters() { const two = this.sets.slice(0, 2), rocks = this.sets[2].slice(0, 2), near = this.shades ? [...this.shades, ...rocks] : [...two.flatMap(l => l.slice(0, 2)), ...rocks]; return { near, all: [...near, ...two.map(l => l[2])] }; }
  reset(slope) { this.at.set(1e9, 0, 0); this.up = null; this.job = null; this.slope = slope; }
  /** Pictures of the near trees, for the far ones. Once, before the first are shown. */
  shoot(gl) { this.pics.forEach((o, k) => { const size = k ? 256 : CELL; /* twigs are fine */ [o.uPicA.value, o.uPicB.value] = shoot(gl, this.sets[k][0].geometry, out => { const m = this.paint(k, new Vector4(), { BAKE: '' }); m.uniforms.uOut.value = out; return m; }, size); o.uPic.value.set(size * COLS, Math.round(size * TALL / WIDE) * 3); }); this.shot = true; }
  /** `way`: where the camera looks. Most trees are drawn on that side. Choosing them takes a few pictures, `ms` in each, and the last choice
      stands until it is done. Only when that no longer covers what is in sight is it done at once. */
  update(gl, p, way, ms = 1.5) {
    if (!this.shot) this.shoot(gl); this.eye.value.copy(p); this.choose(p, way, ms); if (this.up && this.sorted.distanceTo(p) > STEP) this.sort(p);
  }
  choose(p, way, ms) {
    const l = Math.hypot(way.x, way.z) || 1, wx = way.x / l, wz = way.z / l, fits = (o, far, dot) => o && o.p.distanceTo(p) < far && o.wx * wx + o.wz * wz > dot, now = !fits(this.up, SLACK - 2, .80);
    if (now ? !fits(this.job, 14, .80) : !this.job && !fits(this.up, 15, .90)) this.job = this.begin(p, wx, wz); const J = this.job; if (!J) return;
    for (const t0 = performance.now(); ;) { if (this.some(J)) { this.show(J); return; } if (!now && performance.now() - t0 >= ms) return; }
  }
  begin(p, wx, wz) { return { p: p.clone(), wx, wz, gx: p.x + wx * REACH * .42, gz: p.z + wz * REACH * .42, row: 0, n: this.sets.map(() => [0, 0, 0]), all: 0, c: 0, close: 0, list: this.spare, near: this.next }; }
  /** A few rows more. True when that was the last of them. */
  some(J) {
    if (!J.sown) { J.sown = !this.core.sow(J.gx, J.gz, REACH, 2); return false; } // new ground takes longest
    const { p, wx, wz, n, list, near } = J, t = this.core.treeRows(J.gx, J.gz, REACH, J.row, 8), cx = p.x + wx * 70, cz = p.z + wz * 70, end = Math.min(t.length, (26000 - J.all) * 7); let c = J.c; J.row += 8; J.all += end / 7;
    for (let i = 0; i < end; i += 7) {
      const x = t[i], y = t[i + 1], z = t[i + 2], h = t[i + 3], r = t[i + 4], k = t[i + 5], wide = k === 2 ? h * (1 + r * .5) : h * (.85 + r * .4) * (h < 5 ? 1.7 : 1), tall = k === 2 ? h * (.8 + r * .5) : h, d = Math.hypot(x - p.x, z - p.z), w = t[i + 6] * (k === 2 ? 1 : LADEN.least + (1 - LADEN.least) * smooth(LADEN.from, LADEN.to, y)), a = r * 6.283, co = Math.cos(a) * wide, si = Math.sin(a) * wide;
      const put = (e, o) => { e[o] = co; e[o + 1] = 0; e[o + 2] = -si; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = tall; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = si; e[o + 9] = 0; e[o + 10] = co; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1; };
      if (k < 2 && d < CLOSE[1] + MEET[1] + SLACK && J.close < HOLD) { const o = J.close++ * 18; put(near, o); near[o + 16] = w; near[o + 17] = k; } // which of the near ones is settled as you go
      if (k === 2 || d > CLOSE[1] - MEET[1] - SLACK) { let j = k < 2 ? 2 : d < CLOSE[0] ? 0 : d < CLOSE[1] ? 1 : 2; const back = j === 2 && (x - p.x) * wx + (z - p.z) * wz < -40; /* behind, and it stays so until they are chosen again */ while (j < 2 && n[k][j] >= this.sets[k][j].instanceMatrix.count) j++; const set = this.sets[k][j], at = n[k][j]; if (!back && at < set.instanceMatrix.count) { put(set.instanceMatrix.array, at * 16); set.geometry.attributes.aW.array[at] = w; n[k][j]++; } }
      if (c < 2600 && Math.abs(x - cx) < 140 && Math.abs(z - cz) < 140) { const o = c++ * 4; list[o] = x; list[o + 1] = z; list[o + 2] = h; list[o + 3] = k; }
    }
    J.c = c; return J.row > 2 * Math.floor(REACH / 6) || J.all >= 26000;
  }
  send(x, n) { x.count = n; x.visible = n > 0; for (const [a, w] of [[x.instanceMatrix, 16], [x.geometry.attributes.aW, 1]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * w); a.needsUpdate = true; } }
  /** Shares the near trees out between the two finer shapes, by where you are now */
  sort(p) {
    this.sorted.copy(p); const n = [[0, 0], [0, 0]], near = this.near, far = [0, 1].map(j => (CLOSE[j] + MEET[j] + STEP + 1) ** 2), from = (CLOSE[0] - MEET[0] - STEP - 1) ** 2;
    for (let i = 0, o = 0; i < this.close; i++, o += 18) { const d = (near[o + 12] - p.x) ** 2 + (near[o + 14] - p.z) ** 2, l = this.sets[near[o + 17]], c = n[near[o + 17]]; for (let j = 0; j < 2; j++) if (d < far[j] && (!j || d > from) && c[j] < l[j].instanceMatrix.count) { const e = l[j].instanceMatrix.array, a = c[j]++; for (let q = 0; q < 16; q++) e[a * 16 + q] = near[o + q]; l[j].geometry.attributes.aW.array[a] = near[o + 16]; } }
    n.forEach((c, k) => c.forEach((m, j) => this.send(this.sets[k][j], m)));
    if (this.shades && this.cast !== this.up) { this.cast = this.up; const m = [0, 0]; for (let i = 0, o = 0; i < this.close; i++, o += 18) { const k = near[o + 17]; if (m[k] >= MOST[1]) continue; const e = this.shades[k].instanceMatrix.array, a = m[k]++; for (let q = 0; q < 16; q++) e[a * 16 + q] = near[o + q]; } m.forEach((c, k) => this.send(this.shades[k], c)); }
  }
  show(J) {
    const { p, wx, wz, n } = J, cx = p.x + wx * 70, cz = p.z + wz * 70; let c = J.c; this.spare = this.list; this.list = J.list; this.next = this.near; this.near = J.near; this.close = J.close; this.up = J; this.job = null; this.at.copy(p); this.sorted.x = 1e9; U.uGrove.value.set(J.gx, J.gz, REACH, 0);
    this.wood = c; for (const o of this.also) if (c < 2600 && Math.abs(o[0] - cx) < 140 && Math.abs(o[1] - cz) < 140) this.list.set(o, c++ * 4);
    this.sets.forEach((l, k) => l.forEach((x, j) => { if (k === 2 || j === 2) this.send(x, n[k][j]); })); this.count = c; this.turn++;
  }
}
