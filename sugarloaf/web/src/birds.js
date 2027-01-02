// How birds are made: a small body with wings that beat, or fold against it. All of one kind are drawn at once.
import { BufferAttribute, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { GLSL, U } from './light.js';
const { sin, cos, abs, max, min, PI } = Math;

/**
 * Metres. `paint` gives a colour for a place: on the body, `u` from breast to rump and `v` from -1 underneath to 1 on top;
 * on the head the same from bill to nape; on a wing `u` from shoulder to tip and `v` from front to back edge; on the tail `u` from root to end.
 */
export const BIRDS = {
  raven: { long: .60, span: 1.25, chord: .24, tail: .24, fan: .15, girth: .085, head: .062, bill: [.075, .020], beat: 4.2, paint: () => '#0d0e12', beak: '#15151a' },
  eagle: { long: .80, span: 2.10, chord: .42, tail: .28, fan: .20, girth: .120, head: .075, bill: [.075, .026], beat: 2.6, paint: p => p === 'head' || p === 'tail' ? '#f1efe8' : '#33261c', beak: '#e0a92e' },
  chickadee: { long: .125, span: .20, chord: .058, tail: .060, fan: .016, girth: .031, head: .026, bill: [.010, .004], beat: 16, paint: (p, u, v) => p === 'head' ? v > .25 || v < -.45 ? '#15161a' : '#f4f3ef' : p === 'body' ? v > .1 ? '#7d7f7c' : u > .55 ? '#c9a987' : '#eeeae0' : '#5d6063', beak: '#1a1a1c' },
  jay: { long: .27, span: .42, chord: .11, tail: .125, fan: .042, girth: .046, head: .035, crest: .042, bill: [.026, .008], beat: 6.5, paint: (p, u, v) => p === 'head' ? v > .2 ? '#4f78bd' : '#eceef0' : p === 'body' ? v > .05 ? '#4a73ba' : u < .16 ? '#1d2230' : '#d6d8da' : p === 'tail' ? u > .88 ? '#f2f4f6' : '#2f6bc4' : v > .72 ? '#f0f2f4' : u * 9 % 1 > .72 ? '#1a2740' : '#2f6bc4', beak: '#17181c' },
  canada: { long: .28, span: .44, chord: .11, tail: .135, fan: .036, girth: .050, head: .037, bill: [.016, .007], beat: 5.5, paint: (p, u, v) => p === 'head' ? u > .5 && v > -.1 ? '#3c3f45' : '#eceae4' : p === 'body' ? v > .0 ? '#6c7077' : '#b3b0aa' : p === 'tail' ? u > .9 ? '#d9dadb' : '#5f636a' : '#5a5e65', beak: '#1b1c20' },
  bunting: { long: .16, span: .32, chord: .07, tail: .060, fan: .022, girth: .032, head: .024, bill: [.010, .005], beat: 10, paint: (p, u, v) => p === 'wing' ? u > .68 ? '#1b1b1d' : '#f6f6f4' : p === 'tail' ? '#26262a' : p === 'head' ? v > .4 ? '#c89a63' : '#f3eee4' : v > .5 ? '#a98e6c' : '#f7f6f2', beak: '#c8943c' },
  grouse: { long: .42, span: .58, chord: .16, tail: .15, fan: .10, girth: .088, head: .040, crest: .024, bill: [.018, .009], beat: 13, paint: (p, u, v) => p === 'tail' ? u > .78 && u < .92 ? '#201a16' : '#8c7a66' : p === 'body' && v < .1 ? (u * 11 % 1 > .5 ? '#d8cbb4' : '#8d7458') : (u * 13 + v * 5) % 1 > .5 ? '#7b5f45' : '#54402f', beak: '#3a332c' },
  owl: { long: .48, span: 1.05, chord: .28, tail: .18, fan: .10, girth: .105, head: .098, bill: [.022, .012], beat: 2.8, paint: (p, u, v) => p === 'head' ? u < .42 ? '#b9ab98' : u * 9 % 1 > .5 ? '#d9cdb9' : '#6e5a47' : p === 'body' && v < .2 ? (abs(v * 31) % 1 > .62 ? '#5d4736' : '#dccfba') : (p === 'wing' ? v * 6 : u * 7) % 1 > .55 ? '#c9b9a1' : '#604b3a', beak: '#d8b24a' },
};

/** `position` is with wings out and `aF` with them folded. aB: 1 wing, 2 head, 3 leg, then how far out along the wing. */
export function hatch(k) {
  const P = [], F = [], N = [], C = [], B = [], I = [], colour = new Color(), L = k.long - k.tail, zb = -L * .28, ze = L * .5;
  const add = (p, n, c, b = 0, s = 0, f = p) => { P.push(...p); F.push(...f); N.push(...n); colour.set(c); C.push(colour.r, colour.g, colour.b); B.push(b, s); return P.length / 3 - 1; };
  const sheet = (rows, cols, at) => { const id = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) id.push(at(j / rows, i / cols)); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i; I.push(id[a], id[a + cols + 1], id[a + 1], id[a + 1], id[a + cols + 1], id[a + cols + 2]); } };
  const blob = (part, [x, y, z], [a, b, c], rows, cols, b2 = 0) => sheet(rows, cols, (u, w) => { const t = u * PI, q = w * 2 * PI, n = [sin(t) * sin(q), sin(t) * cos(q), -cos(t)], l = Math.hypot(n[0] / a, n[1] / b, n[2] / c); return add([x + n[0] * a, y + n[1] * b, z + n[2] * c], [n[0] / a / l, n[1] / b / l, n[2] / c / l], k.paint(part, u, n[1]), b2); });
  blob('body', [0, 0, (zb + ze) / 2], [k.girth, k.girth * .96, (ze - zb) / 2 + k.girth * .3], 14, 14);
  const h = k.at = [0, k.girth * .55, zb - k.head * .55]; blob('head', h, [k.head * .94, k.head, k.head * 1.10], 10, 12, 2);
  const rod = (a, b, r0, r1, c, part) => sheet(1, 6, (u, w) => { const q = w * 2 * PI, r = r0 + (r1 - r0) * u; return add([a[0] + (b[0] - a[0]) * u + cos(q) * r, a[1] + (b[1] - a[1]) * u + (part === 3 ? 0 : sin(q) * r), a[2] + (b[2] - a[2]) * u + (part === 3 ? sin(q) * r : 0)], part === 3 ? [cos(q), 0, sin(q)] : [cos(q), sin(q), 0], c, part, 0); });
  rod([0, h[1] - k.head * .12, h[2] - k.head * .85], [0, h[1] - k.head * .30, h[2] - k.head * .85 - k.bill[0]], k.bill[1], k.bill[1] * .15, k.beak, 2);
  for (const s of [-1, 1]) blob('eye', [s * k.head * (k === BIRDS.owl ? .42 : .80), h[1] + k.head * .18, h[2] - k.head * (k === BIRDS.owl ? .92 : .48)], Array(3).fill(k.head * (k === BIRDS.owl ? .20 : .17)), 4, 6, 2); // painted below
  if (k.crest) rod([0, h[1] + k.head * .6, h[2] + k.head * .1], [0, h[1] + k.head * .8 + k.crest * .7, h[2] + k.head * .6 + k.crest], k.head * .5, k.head * .05, k.paint('head', .7, 1), 2);
  sheet(4, 4, (u, w) => { const x = (w - .5) * 2, r = k.girth * .45 + (k.fan - k.girth * .45) * u, f = k.girth * .45 + (k.fan * .5 - k.girth * .45) * u, z = ze - k.girth * .2 + (k.tail + k.girth * .2) * u * (1 - .10 * x * x), c = k.paint('tail', u, x); return add([x * r, k.girth * .15, z], [0, 1, 0], c, 0, 0, [x * f, k.girth * .15, z]); });
  for (const s of [-1, 1]) {
    sheet(9, 4, (u, w) => {
      const half = k.span / 2 - k.girth * .5, x = k.girth * .5 + half * u, c = k.chord * (1 - .25 * u) * (u > .72 ? 1 - ((u - .72) / .28) ** 2 * .75 : 1), lead = zb * .5 - k.chord * .22 * sin(min(1, u * 1.9) * PI * .5) + k.chord * .55 * max(0, u - .45) ** 1.3;
      // Folded, the wing lies along the side with its tip to the back
      const ang = .25 + w * 1.25, out = k.girth * (1.07 - .22 * u), fz = zb * .55 + (L * .78 + k.tail * .25) * (u * .72 + w * .28);
      return add([s * x, k.girth * .35, lead + c * w], [0, 1, 0], k.paint('wing', u, w), 1, u, [s * out * cos(ang - .55) * (1 - .35 * u), k.girth * (.72 - w * .85 * (1 - u * .6)), fz]);
    });
    sheet(1, 5, (u, w) => { const q = w * 2 * PI, r = k.girth * .07; return add([s * k.girth * .35, -k.girth * .7, L * .1], [cos(q), 0, sin(q)], '#2a2624', 3, 0, [s * k.girth * .38 + cos(q) * r, -k.girth * (.7 + u * 1.0), L * .1 + sin(q) * r]); });
  }
  return { P, F, N, C, B, I };
}

const VERT = `attribute vec3 aF,aC;attribute vec2 aB;attribute vec4 aAt,aTurn;attribute vec3 aMove;uniform vec3 uHead;varying vec3 vP,vN,vC;varying float vWing;
vec3 tx(vec3 p,float a){float s=sin(a),c=cos(a);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}vec3 ty(vec3 p,float a){float s=sin(a),c=cos(a);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}vec3 tz(vec3 p,float a){float s=sin(a),c=cos(a);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}
// aAt: where, and how large. aTurn: yaw, pitch, roll, how folded. aMove: how far up the wings are, which way it looks, up and down
void main(){vec3 p=mix(position,aF,aTurn.w),n=normal;vWing=step(.5,aB.x)*step(aB.x,1.5);if(vWing>.5){float s=sign(position.x),a=aMove.x*(.55+.6*aB.y)*(1.-aTurn.w),x=abs(p.x);p.x=s*x*cos(a);p.y+=x*sin(a);n=mix(vec3(-s*sin(a),cos(a),0.),vec3(s,.45,0.),aTurn.w);}
 if(aB.x>1.5&&aB.x<2.5){vec3 q=p-uHead;q=ty(tx(q,-aTurn.y*.95+aMove.z),aMove.y);n=ty(tx(n,-aTurn.y*.95+aMove.z),aMove.y);p=uHead+q;}
 p=ty(tx(tz(p,aTurn.z),aTurn.y),aTurn.x)*aAt.w;vN=ty(tx(tz(n,aTurn.z),aTurn.y),aTurn.x);vC=aC;vP=p+aAt.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const FRAG = `precision highp float;varying vec3 vP,vN,vC;varying float vWing;${GLSL}
void main(){vec3 v=vP-cameraPosition;float d=length(v);vec3 e=v/d,n=normalize(vN);if(dot(n,e)>0.&&vWing>.5)n=-n;float nl=dot(n,uSun),w=max((nl+.25)/1.25,0.),rim=pow(1.-max(dot(n,-e),0.),3.);
 vec3 c=vC*(uKey*w*sunlit(vP,.04)+uAmb*(.70+.34*n.y)+bounce(n)+lamp(vP,n)*.7);c+=(vC*.6+.03)*rim*uAmb*.7;c+=uKey*pow(max(dot(reflect(e,n),uSun),0.),18.)*.05;gl_FragColor=vec4(show(air(c,v,d)),1.);}`;

/** Every bird of one kind */
export class Flock extends Mesh {
  constructor(name, most) {
    const k = BIRDS[name], paint = k.paint; k.paint = (p, u, v) => p === 'eye' ? '#050505' : paint(p, u, v); const { P, F, N, C, B, I } = hatch(k); k.paint = paint; const g = new InstancedBufferGeometry();
    for (const [key, a, n] of [['position', P, 3], ['aF', F, 3], ['normal', N, 3], ['aC', C, 3], ['aB', B, 2]]) g.setAttribute(key, new BufferAttribute(new Float32Array(a), n)); g.setIndex(I); for (const [key, n] of [['aAt', 4], ['aTurn', 4], ['aMove', 3]]) g.setAttribute(key, new InstancedBufferAttribute(new Float32Array(most * n), n)); g.instanceCount = 0;
    super(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: 2, uniforms: { ...U, uHead: { value: new Vector3(...k.at) } } })); Object.assign(this, { name, k, most, frustumCulled: false, visible: false });
  }
  begin() { this.n = 0; }
  put(b) { if (this.n >= this.most) return; const { aAt, aTurn, aMove } = this.geometry.attributes, i = this.n++; aAt.setXYZW(i, b.x, b.y, b.z, b.size ?? 1); aTurn.setXYZW(i, -b.yaw, b.pitch, b.roll, b.fold); aMove.setXYZ(i, b.flap, b.look ?? 0, b.nod ?? 0); }
  end() { this.geometry.instanceCount = this.n; this.visible = this.n > 0; if (this.n) for (const a of ['aAt', 'aTurn', 'aMove']) this.geometry.attributes[a].needsUpdate = true; }
}
