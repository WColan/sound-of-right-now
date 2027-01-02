// Every building at the resort, on its measured outline. Windows and boards are painted on by the graphics chip.
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, ShaderMaterial, ShapeUtils, Vector2 } from 'three';
import { GLSL, LEAN, U } from './light.js';
import { SURFACE } from './ground.js';
import { DARK, Mold, STEEL, col, solid } from './mold.js';
import { blind } from './hall.js';

// aW: metres along the wall, metres up it, how long and how tall the wall is. aB: colour, and what it is (0 roof, 1 boards, 2 brick, 3 concrete). aV: a number of its own, below zero for a building without windows
const VERT = `attribute vec4 aW,aB;attribute float aV;varying vec3 vP,vN;varying vec4 vW,vB;varying float vV;void main(){vP=position;vN=normal;vW=aW;vB=aB;vV=aV;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const FRAG = `precision highp float;varying vec3 vP,vN;varying vec4 vW,vB;varying float vV;${GLSL}${SURFACE}
void main(){vec3 v=vP-cameraPosition;float d=length(v);vec3 e=v/d,n=normalize(vN);if(dot(n,e)>0.)n=-n;
 if(vB.w<.5&&n.y>.3){gl_FragColor=vec4(show(air(surface(vP,n,vec4(1.,0.,1.,0.),d,e),v,d)),1.);return;}
 float near=exp(-d/30.),sh=shade(vP);vec2 q=vW.xy;vec3 a=vB.rgb,l=uKey*max(dot(n,uSun),0.)*sh+(uAmb*(.60+.40*n.y)+bounce(n))*(.60+.40*smoothstep(0.,2.4,q.y))+lamp(vP,n),c;
 if(vB.w<.5)a*=.8;
 else if(vB.w<1.5){float b=q.y/.19,f=fract(b),w=fwidth(b);a*=(.86+.22*hash(vec2(floor(b),floor(q.x/3.1+vV*9.))))*(1.-.42*smoothstep(.16+w,.02,min(f,1.-f))*smoothstep(1.1,.3,w))*(.92+.16*vn(vec2(q.x*2.,q.y*24.)));}
 else if(vB.w<2.5){vec2 b=vec2(q.x/.42,q.y/.13);b.x+=mod(floor(b.y),2.)*.5;vec2 w=fwidth(b),f=abs(fract(b)-.5)*2.;float m=max(smoothstep(.93-w.x*2.,1.,f.x),smoothstep(.80-w.y*2.,1.,f.y))*smoothstep(1.,.3,max(w.x,w.y));a*=.82+.34*hash(floor(b));a=mix(a,vec3(.42,.40,.38),m*.6);}
 else{a*=.82+.30*vn(q*vec2(.7,.25))-.20*smoothstep(.55,.8,vn(vec2(q.x*2.3,q.y*.2)));vec2 f=abs(fract(q/vec2(2.4,2.8))-.5)*2.;a*=1.-.25*smoothstep(.975,1.,max(f.x,f.y));}
 c=a*l;
 // A window to each bay and storey, where the wall has room for one
 float bays=max(floor(vW.z/2.7),1.),wide=vW.z/bays,rows=floor((vW.w-.2)/2.85);vec2 cell=vec2(q.x/wide,(q.y-.15)/2.85),i=floor(cell),p=(fract(cell)-.5)*vec2(wide,2.85);bool room=vW.z>2.2&&vB.w>.5&&i.y>=0.&&i.y<rows&&vV>=0.;float r=hash(i+vV*71.);
 if(room&&r>(vB.w>2.5?.55:.10)){float big=step(.62,hash(vec2(i.x,vV*33.)));vec2 h=vec2(mix(.46,min(.86,wide*.34),big),mix(.60,.92,big)),o=abs(p-vec2(0.,.12*(1.-big)))-h;float m=max(o.x,o.y),w=fwidth(m);
  if(m<.07+w){float pane=smoothstep(w,-w,m)*(1.-smoothstep(.03+w,.0,min(abs(p.x),mix(9.,abs(p.y-.3),1.-big)))*smoothstep(.2,.02,w));vec3 rf=reflect(e,n);vec3 glass=vec3(.02,.026,.034)*l+skyBase(normalize(vec3(rf.x,abs(rf.y)+.02,rf.z)))*(.12+.5*pow(1.-max(dot(n,-e),0.),4.));float lit=step(.45,fract(r*17.3))*(uAir.z*1.05+.10*uAir.w);glass+=vec3(1.,.66,.32)*(.75+.5*fract(r*31.))*lit;c=mix((vB.w>1.5?vec3(.30,.29,.28):vec3(.52,.50,.46))*l,glass,pane);}}
 gl_FragColor=vec4(show(air(c,v,d)),1.);}`;
const tone = h => { const c = new Color(h); return [c.r, c.g, c.b]; }, HOMES = ['#6b5444', '#7a6a58', '#5a5048', '#8a7a66', '#6e4a38', '#4f5a52', '#77716a', '#5c4636'].map(tone), rnd = k => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
/** Colour and make of those that can be told apart in photographs */
const KNOWN = { 'Sugarloaf Mountain Hotel': ['#7c5140', 2], 'Sugarloaf Base Lodge': ['#5d4a3c', 1], 'Gondola Village': ['#6d5a49', 1], 'Sugarloaf Inn': ['#8d8272', 1], 'Bell Chapel': ['#6f5a45', 1], 'Sugarloaf Outdoor Center': ['#6b5138', 1], Bullwinkles: ['#6a4c36', 1] };

export class Village extends Group {
  constructor(core) { super(); this.core = core; this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U }, side: 2 }); this.solid = solid(); this.homes = core.map.buildings; this.left = core.map.buildings.map((b, i) => [b, i]); this.part = []; this.shadows = []; }
  /** How much of the way from someone to the eye behind them is clear of walls */
  clear(s, e) {
    if (!this.walls || Math.hypot(s.x - this.walls.x, s.z - this.walls.z) > 12) { this.walls = { x: s.x, z: s.z, list: [] }; for (const [, tall, f] of this.homes) { let near = false; for (let i = 0; i < f.length && !near; i += 2) near = Math.hypot(f[i] - s.x, f[i + 1] - s.z) < 70; if (!near) continue; const top = this.core.height(f[0], f[1]) + tall + 1; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length; this.walls.list.push([f[i], f[i + 1], f[j] - f[i], f[j + 1] - f[i + 1], top]); } } }
    const dx = e.x - s.x, dz = e.z - s.z, l = Math.hypot(dx, dz); let k = 1; if (l < .01) return k; for (const [x, z, a, b, top] of this.walls.list) { if (s.y > top) continue; const d = dx * b - dz * a; if (Math.abs(d) < 1e-6) continue; const t = ((x - s.x) * b - (z - s.z) * a) / d, u = ((x - s.x) * dz - (z - s.z) * dx) / d, w = .6 / Math.max(.2, Math.abs(d) / (l * Math.hypot(a, b) || 1)) / l; if (t > 0 && u > -.02 && u < 1.02 && t - w < k) k = Math.max(.12, t - w); } return k;
  }
  /** Puts up some more, starting with those nearest, for at most `ms`. They stay up. */
  raise(at, ms = 4) {
    if (!this.left.length) return; const t0 = performance.now(); if (!this.sorted) { this.sorted = true; const far = b => Math.hypot(b[2][0] - at.x, b[2][1] - at.z); this.left.sort((a, b) => far(b[0]) - far(a[0])); }
    while (this.left.length && performance.now() - t0 < ms) { this.house(...this.left.pop()); if (this.part.length > 26 || !this.left.length) this.close(); }
  }
  close() {
    const n = this.part.reduce((a, p) => a + p.p.length / 3, 0), g = new BufferGeometry(); for (const [name, k, size] of [['position', 'p', 3], ['normal', 'n', 3], ['aW', 'w', 4], ['aB', 'b', 4], ['aV', 'v', 1]]) { const a = new Float32Array(n * size); let o = 0; for (const p of this.part) { a.set(p[k], o); o += p[k].length; } g.setAttribute(name, new BufferAttribute(a, size)); } g.computeBoundingSphere(); this.add(new Mesh(g, this.mat)); this.part = [];
  }
  house([name, tall, flat], id) {
    const { core } = this, P = []; for (let i = 0; i < flat.length; i += 2) P.push(new Vector2(flat[i], flat[i + 1])); if (P.length > 3 && P[0].distanceTo(P[P.length - 1]) < .1) P.pop(); if (P.length < 3) return; if (ShapeUtils.area(P) < 0) P.reverse();
    const o = { p: [], n: [], w: [], b: [], v: [] }, size = Math.abs(ShapeUtils.area(P)), ys = P.map(p => core.height(p.x, p.y)), low = Math.min(...ys), top = Math.max(...ys), summit = id === 0, small = size < 60; const [hue, make] = summit ? ['#8b8b88', 3] : KNOWN[name] ?? [null, 1], c = hue ? tone(hue) : HOMES[Math.floor(rnd(id + 3) * HOMES.length)], v = blind(flat) ? -1 - rnd(id + 11) : rnd(id + 11);
    const pitch = summit ? .03 : size > 1500 ? .42 : .72, rise = Math.min(summit ? .3 : tall * .42, size > 1500 ? 5 : 4.2), eave = Math.max(low + tall - rise * (summit ? 1 : .85), top + 2.2), tri = (A, B, C, N, W, mat) => { [A, B, C].forEach((q, i) => { o.p.push(...q); o.n.push(...(Array.isArray(N[0]) ? N[i] : N)); o.w.push(...W[i]); o.b.push(...c, mat); o.v.push(v); }); };
    const n = P.length, foot = low - 1.5; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], l = a.distanceTo(b); if (l < .05) continue; const N = [(b.y - a.y) / l, 0, -(b.x - a.x) / l], h = eave + .35, q = [[a.x, foot, a.y], [b.x, foot, b.y], [b.x, h, b.y], [a.x, h, a.y]], base = Math.min(core.height(a.x, a.y), core.height(b.x, b.y)), W = [[0, foot - base, l, eave - base], [l, foot - base, l, eave - base], [l, h - base, l, eave - base], [0, h - base, l, eave - base]]; tri(q[0], q[1], q[2], N, [W[0], W[1], W[2]], make); tri(q[0], q[2], q[3], N, [W[0], W[2], W[3]], make); }
    // The roof: as high at each point as it is far in from the edge, which makes ridges and hips of any outline
    const over = summit ? .15 : small ? .35 : .6, R = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = p.clone().sub(a).normalize(), w = b.clone().sub(p).normalize(), m = new Vector2(u.y + w.y, -u.x - w.x), k = m.length(); if (k < .2) return p.clone(); m.divideScalar(k); return p.clone().addScaledVector(m, over / Math.max(.45, m.x * u.y - m.y * u.x)); });
    const edge = q => { let m = 1e9; for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, t = Math.min(1, Math.max(0, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t)); } return m; }, lift = q => eave + .12 + Math.min(rise, edge(q) * pitch);
    let T = ShapeUtils.triangulateShape(R, []).map(t => t.map(i => R[i])); const step = summit ? 99 : Math.min(3.2, Math.max(1.3, Math.sqrt(size) / 11)) * (LEAN ? 2 : 1), mid = (a, b) => a.clone().add(b).multiplyScalar(.5);
    for (let k = 0; k < 7; k++) { let split = false; const next = []; for (const [a, b, e] of T) { const L = [a.distanceTo(b) > step, b.distanceTo(e) > step, e.distanceTo(a) > step], s = L[0] + L[1] + L[2]; if (!s) { next.push([a, b, e]); continue; } split = true; const ab = mid(a, b), be = mid(b, e), ea = mid(e, a); if (s === 3) next.push([a, ab, ea], [ab, b, be], [ea, be, e], [ab, be, ea]); else { const [A, B, C, m, l] = L[0] ? L[1] ? [a, b, e, ab, be] : L[2] ? [e, a, b, ea, ab] : [a, b, e, ab] : L[1] ? L[2] ? [b, e, a, be, ea] : [b, e, a, be] : [e, a, b, ea]; if (l) next.push([m, B, l], [A, m, l], [A, l, C]); else next.push([A, m, C], [m, B, C]); } } T = next; if (!split) break; }
    const seen = new Map(), at = q => { const k = `${q.x.toFixed(2)},${q.y.toFixed(2)}`; let r = seen.get(k); if (!r) { const e = .5, y = lift(q), g = [lift(new Vector2(q.x - e, q.y)) - lift(new Vector2(q.x + e, q.y)), 2 * e, lift(new Vector2(q.x, q.y - e)) - lift(new Vector2(q.x, q.y + e))], l = Math.hypot(...g); seen.set(k, r = [[q.x, y, q.y], g.map(x => x / l)]); } return r; }, O = [0, 9, 0, 0];
    for (const t of T) { const [a, b, e] = t.map(at); tri(a[0], b[0], e[0], [a[1], b[1], e[1]], [O, O, O], 0); }
    for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n], l = a.distanceTo(b) || 1, N = [(b.y - a.y) / l, 0, -(b.x - a.x) / l], y0 = eave - .16, y1 = eave + .14, q = [[a.x, y0, a.y], [b.x, y0, b.y], [b.x, y1, b.y], [a.x, y1, a.y]]; tri(q[0], q[1], q[2], N, [O, O, O], 0); tri(q[0], q[2], q[3], N, [O, O, O], 0); }
    this.part.push(o); const mx = P.reduce((s, p) => s + p.x, 0) / n, mz = P.reduce((s, p) => s + p.y, 0) / n; if (size < 400) this.shadows.push([mx, mz, Math.max(eave - low + rise, Math.sqrt(size) * .8), 2]);
    if (summit) this.mast(mx, eave, mz);
  }
  /** What stands on the old gondola station: masts and dishes, thick with rime */
  mast(x, y, z) { const m = new Mold().at({ x, y, z, dx: 0, dz: -1, v: .4, cap: 1 }), rime = col('#c9ced3'); m.tube([1, -1, 0], [1, 15, 0], .16, .10, rime, { sides: 8 }); for (let i = 0; i < 5; i++) m.box([1, 4 + i * 2.6, 0], [.9 - i * .1, .06, .06], rime, { r: i * .8 }); for (const [a, b, h] of [[-4, 2, 7], [4.5, -2, 5.5], [-3, -3, 4]]) { m.tube([a, -1, b], [a, h, b], .08, .05, STEEL, { sides: 6 }); m.box([a, h - .8, b], [.35, .5, .10], rime); } m.box([-1.5, .8, 2.5], [1.6, 1.1, 1.3], col('#77787a', 10)); m.box([0, .3, -3.4], [.5, .4, .5], DARK); this.add(new Mesh(m.done(), this.solid)); }
}
