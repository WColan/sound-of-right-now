// A plain building near the base with one door on its west side, and a room inside laid out east to west.
import { Group, Mesh, ShaderMaterial, Vector3, Vector4 } from 'three';
import { U } from './light.js';
import { Mold, col, solid } from './mold.js';

/** Which building: the one standing nearest here (metres east and south of the summit) */
const SPOT = [552, -2567];
/** How far a building's outline, as in mountain.json, stands from that spot */
const far = f => { let x = 0, z = 0; const n = f.length / 2; for (let i = 0; i < f.length; i += 2) { x += f[i]; z += f[i + 1]; } return Math.hypot(x / n - SPOT[0], z / n - SPOT[1]); };
/** Whether this is the one: it has no windows */
export const blind = f => far(f) < 12;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

// Inside it is lit by candles and a few lamps, not by the sky. aC: colour and glow, aK.z: what it is (3 cloth, 6 wood)
const VERT = `attribute vec4 aC;attribute vec3 aK;varying vec3 vP,vN;varying vec4 vC;varying float vM;void main(){vP=position;vN=normal;vC=aC;vM=aK.z;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const FRAG = `precision highp float;varying vec3 vP,vN;varying vec4 vC;varying float vM;uniform vec4 uL[6];uniform vec3 uK[6];uniform vec3 uO;uniform float uT;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){vec3 v=vP-cameraPosition,n=normalize(vN);if(dot(n,v)>0.)n=-n;if(vC.a>0.){gl_FragColor=vec4(vC.rgb*vC.a,1.);return;}
 vec3 a=vC.rgb;vec2 q=abs(n.y)>.8?vP.xz:vec2(vP.x*abs(n.z)+vP.z*abs(n.x),vP.y);
 if(vM>5.5&&vM<6.5)a*=.78+.34*n2(vec2(q.x*1.7,q.y*26.))+.08*n2(q*vec2(40.,3.));else if(vM>2.5&&vM<3.5)a*=.88+.16*n2(q*55.);else a*=.95+.07*n2(q*2.3);
 vec3 l=uO*(.75+.25*n.y);for(int i=0;i<6;i++){vec3 d=uL[i].xyz-vP;float r=length(d);d/=r;float f=1.+.06*sin(uT*11.+float(i)*5.)*sin(uT*17.3+float(i));l+=uK[i]*uL[i].w*f*(.2+.8*max(dot(n,d),0.))/(1.+r*r*.09);}
 gl_FragColor=vec4(a*l,1.);}`;

const OAK = col('#5a3b24', 6), WAL = col('#3d271a', 6), BLUE = col('#1d3566', 3), NAVY = col('#0d1630'), SKYBLUE = col('#7f93b3'), GOLD = col('#b08a3e'), CREAM = col('#e9e2cf'), BLACK = col('#151515'), WHITE = col('#d9d6cc'), RED = col('#8e2229', 3), STONE = col('#8d877c', 9);

export class Hall extends Group {
  constructor(core) {
    super(); this.core = core; const b = this.find(core.map.buildings); if (!b) return; Object.assign(this, b); this.make();
  }
  /** The building, and its own frame: middle, the way east along its length, how long and wide inside, and how high the floor and ceiling are */
  find(list) {
    let best = null, least = 12; for (const [, tall, f] of list) { const d = far(f); if (d < least) { least = d; best = { tall, f }; } } if (!best) return null;
    const { f, tall } = best, P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]); let dx = 1, dz = 0, long = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > long) { long = l; dx = (q[0] - p[0]) / l; dz = (q[1] - p[1]) / l; } }); if (dx < 0) { dx = -dx; dz = -dz; }
    // a: across, south positive. b: along, east positive
    const A = P.map(p => p[0] * -dz + p[1] * dx), B = P.map(p => p[0] * dx + p[1] * dz), a0 = Math.min(...A), a1 = Math.max(...A), b0 = Math.min(...B), b1 = Math.max(...B), am = (a0 + a1) / 2, bm = (b0 + b1) / 2, x = -dz * am + dx * bm, z = dx * am + dz * bm;
    const ys = []; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const a = a0 + (a1 - a0) * i / 6, b = b0 + (b1 - b0) * j / 6; ys.push(this.core.height(-dz * a + dx * b, dx * a + dz * b)); } const low = Math.min(...ys), top = Math.max(...ys);
    const size = (a1 - a0) * (b1 - b0), rise = Math.min(tall * .42, size > 1500 ? 5 : 4.2), eave = Math.max(low + tall - rise * .85, top + 2.2), floor = top + .12;
    return { x, z, dx, dz, hl: (b1 - b0) / 2 - .3, hw: (a1 - a0) / 2 - .3, out: (b1 - b0) / 2, across: (a1 - a0) / 2, floor, eave: eave - floor, rise };
  }
  /** How high the ceiling is: under the roof, which rises from the eaves as it does outside (see village.js) */
  top(a, b) { const e = Math.max(.3, Math.min(this.across - Math.abs(a), this.out - Math.abs(b))); return this.eave + Math.min(this.rise, e * .72) - .02; }
  /** World place of a point across, up and along */
  w(a, y, b) { return [this.x - this.dz * a + this.dx * b, this.floor + y, this.z + this.dx * a + this.dz * b]; }

  make() {
    const { hl, hw } = this, H = this.top(0, 0), Hw = this.top(-hw, 0), door = this.door = { a: clamp(-hw + 1.5, -hw + .9, 0) };
    // ---- Outside: a door, a lamp over it, a letter over that, and a step up to it
    const o = new Mold().at({ x: this.x, y: this.floor, z: this.z, dx: this.dx, dz: this.dz, v: .3, cap: 1 }), B = -this.out - .04, A = door.a, ground = Math.min(this.core.height(...this.ground(A, B - 1)), this.floor);
    o.box([A, -.08, B - .35], [.75, .08, .35], col('#8a857c', 9)); if (this.floor - ground > .25) for (let y = this.floor - .08 - .17; y > ground - .1; y -= .17) { const k = (this.floor - y) / .17; o.box([A, y - this.floor - .04, B - .35 - k * .28], [.75, .08, .18], col('#8a857c', 9)); }
    const D = Math.min(2.0, this.eave - .3); o.box([A, D / 2, B], [.5, D / 2, .03], col('#35281f', 6), { cap: 0 }); for (const s of [-1, 1]) o.box([A + s * .55, D / 2 + .03, B - .02], [.05, D / 2 + .03, .05], col('#d8d2c4', 10), { cap: 0 }); o.box([A, D + .08, B - .03], [.62, .05, .07], col('#d8d2c4', 10));
    o.ball([A + .36, 1.0, B - .07], .03, GOLD, { cap: 0 }); o.box([A + .9, 1.85, B - .05], [.06, .09, .05], col('#222'), { cap: 0 }); o.ball([A + .9, 1.8, B - .1], .055, [1, .82, .55], { cap: 0, e: 1 });
    // on the board along the eaves, which stands out from the wall as the roof does (see village.js)
    this.gee(o, A, this.eave - .01, -this.out - .63, .115, GOLD, 0);
    this.add(new Mesh(o.done(), solid()));
    // ---- Inside
    const m = new Mold().at({ x: this.x, y: this.floor, z: this.z, dx: this.dx, dz: this.dz, v: .3, cap: 0 }), q = (p, c, e) => m.quad(...p.map(([a, y, b]) => [a, y, b]), c, e ? { e } : {});
    q([[-hw, 0, -hl], [hw, 0, -hl], [hw, 0, hl], [-hw, 0, hl]], BLUE);
    { const NA = Math.ceil(hw * 2), NB = Math.ceil(hl * 2), at = (i, j) => { const a = -hw + 2 * hw * i / NA, b = -hl + 2 * hl * j / NB; return [a, Math.min(this.top(a, b), H), b]; }; for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) q([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], NAVY); }
    const walls = [[[-hw, -hl], [-hw, hl]], [[hw, hl], [hw, -hl]], [[-hw, hl], [hw, hl]], [[hw, -hl], [-hw, -hl]]];
    for (const [[a0, b0], [a1, b1]] of walls) { const ia = Math.sign(-(a0 + a1)) * .04, ib = Math.sign(-(b0 + b1)) * .04; q([[a0, 0, b0], [a1, 0, b1], [a1, Hw, b1], [a0, Hw, b0]], SKYBLUE); q([[a0 + ia, 0, b0 + ib], [a1 + ia, 0, b1 + ib], [a1 + ia, 1.05, b1 + ib], [a0 + ia, 1.05, b0 + ib]], WAL); q([[a0 + ia * 2, 1.02, b0 + ib * 2], [a1 + ia * 2, 1.02, b1 + ib * 2], [a1 + ia * 2, 1.1, b1 + ib * 2], [a0 + ia * 2, 1.1, b0 + ib * 2]], GOLD); q([[a0 + ia, Hw - .16, b0 + ib], [a1 + ia, Hw - .16, b1 + ib], [a1 + ia, Hw, b1 + ib], [a0 + ia, Hw, b0 + ib]], CREAM); }
    // Stars over all of it
    for (let i = 0; i < 140; i++) { const r = k => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, a = -hw + .3 + r(1) * (2 * hw - .6), b = -hl + .3 + r(2) * (2 * hl - .6), s = .012 + r(3) ** 3 * .03, y = Math.min(this.top(a, b), H) - .03; q([[a - s, y, b - s], [a - s, y, b + s], [a + s, y, b + s], [a + s, y, b - s]], [1, .93, .78], .7 + r(4) * 1.6); }
    // The door in from the west, from this side
    q([[A - .5, .01, -hl + .05], [A + .5, .01, -hl + .05], [A + .5, D, -hl + .05], [A - .5, D, -hl + .05]], col('#35281f', 6)); m.box([A, D + .05, -hl + .06], [.6, .05, .04], OAK); for (const s of [-1, 1]) m.box([A + s * .55, D / 2, -hl + .06], [.05, D / 2, .04], OAK);
    // The floor in the middle, black and white, with a border round it
    const NA = 7, NB = 11, T = .6, pa = NA * T / 2, pb = NB * T / 2; q([[-pa - .14, .006, -pb - .14], [pa + .14, .006, -pb - .14], [pa + .14, .006, pb + .14], [-pa - .14, .006, pb + .14]], GOLD);
    for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) { const a = -pa + i * T, b = -pb + j * T; q([[a, .012, b], [a + T, .012, b], [a + T, .012, b + T], [a, .012, b + T]], (i + j) % 2 ? BLACK : WHITE); }
    // The altar, with an open book, and three lights round it
    m.box([0, .45, 0], [.42, .45, .42], OAK); m.box([0, .91, 0], [.47, .03, .47], WAL); m.box([0, .5, -.43], [.36, .34, .02], BLUE);
    m.box([0, .95, 0], [.2, .012, .15], col('#2a1a12')); for (const s of [-1, 1]) m.quad([0, .975, -.13], [0, .975, .13], [s * .19, .965, .13], [s * .19, .965, -.13], CREAM);
    const bar = (a0, b0, a1, b1) => { const l = Math.hypot(a1 - a0, b1 - b0); m.box([(a0 + a1) / 2, .983, (b0 + b1) / 2], [.006, .003, l / 2], GOLD, { r: Math.atan2(-(a1 - a0), b1 - b0) }); };
    bar(0, -.09, -.1, .01); bar(0, -.09, .1, .01); bar(0, .1, -.085, -.07); bar(0, .1, .085, -.07);
    this.lit = []; for (const [a, b] of [[0, -1.05], [0, 1.05], [1.05, 0]]) { m.box([a, .03, b], [.16, .03, .16], GOLD); m.tube([a, .06, b], [a, 1.12, b], .045, .03, GOLD, { sides: 10 }); m.box([a, 1.14, b], [.08, .02, .08], GOLD); m.tube([a, 1.16, b], [a, 1.38, b], .03, .03, CREAM, { sides: 10 }); m.ball([a, 1.43, b], .028, [1, .72, .34], { flat: 1.9, e: 5 }); this.lit.push([a, 1.5, b, 1.3]); }
    // East: three steps up to a chair under a canopy, and the letter over it
    for (let s = 0; s < 3; s++) m.box([0, .09 + s * .18, hl - 1.3 + s * .25], [2.1 - s * .25, .09 + s * .18, 1.3 - s * .25], s ? BLUE : OAK);
    this.pedestal(m, 0, .54, hl - 1.5, 0); const C = Math.min(2.25, this.top(0, hl - .7) - .12); this.chair(m, 0, .54, hl - .5, 0, -1, Math.min(1.2, C - 1.15)); m.box([0, C, hl - .35], [.75, .05, .35], OAK); m.box([0, C - .09, hl - .69], [.78, .06, .02], GOLD);
    for (const s of [-1, 1]) m.tube([s * .7, .54, hl - .62], [s * .7, C - .05, hl - .62], .05, .05, OAK, { sides: 8 });
    // The letter, hung over the altar and seen from the door
    { const y = Math.min(3.4, H - .7); m.tube([0, H, 0], [0, y + .32, 0], .006, .006, GOLD, { sides: 4 }); m.tube([0, y, .025], [0, y, -.005], .41, .41, NAVY, { sides: 28 }); m.tube([0, y, -.005], [0, y, -.015], .41, .37, GOLD, { sides: 28 }); m.tube([0, y, -.016], [0, y, -.017], .37, .37, NAVY, { sides: 28 }); this.gee(m, 0, y, -.04, .24, [1, .82, .45], 2.6); this.lit.push([0, y - .3, -.6, .8]); }
    for (const s of [-1, 1]) { this.desk(m, s * 3.6, 0, hl - 2.2); this.chair(m, s * 3.6, 0, hl - 1.55, 0, -1, .95); }
    // The flag, to the right of the chair
    { const a = -2.5, b = hl - .4; m.box([a, .04, b], [.2, .04, .2], WAL); const F = Math.min(2.6, this.top(a, b) - .25), Y = F - .1; m.tube([a, .08, b], [a, F, b], .025, .025, GOLD, { sides: 8 }); m.ball([a, F + .06, b], .06, GOLD); m.tube([a, Y + .02, b], [a + 1.0, Y + .02, b], .012, .012, GOLD, { sides: 6 });
      for (let k = 0; k < 13; k++) { const y0 = Y - k * .055; q([[a + .02, y0 - .055, b], [a + 1.0, y0 - .055, b], [a + 1.0, y0, b], [a + .02, y0, b]], k % 2 ? col('#e6e1d6', 3) : RED); } q([[a + .02, Y - 7 * .055, b - .003], [a + .44, Y - 7 * .055, b - .003], [a + .44, Y, b - .003], [a + .02, Y, b - .003]], col('#1c2b5c', 3));
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const sa = a + .06 + i * .07, sy = Y - .03 - j * .085; q([[sa - .008, sy - .008, b - .005], [sa + .008, sy - .008, b - .005], [sa + .008, sy + .008, b - .005], [sa - .008, sy + .008, b - .005]], col('#e6e1d6')); } }
    // Two stones by the steps, one rough and one squared
    for (const s of [-1, 1]) { const a = s * 2.5, b = hl - 2.9; m.tube([a, 0, b], [a, .7, b], .12, .1, OAK, { sides: 10 }); m.box([a, .72, b], [.17, .02, .17], WAL); if (s < 0) m.box([a, .86, b], [.12, .12, .12], col('#b9b3a6')); else m.ball([a, .85, b], .13, STONE, { rough: .22 }); }
    // West: two steps, a chair, and two pillars each with a globe
    for (let s = 0; s < 2; s++) m.box([0, .09 + s * .18, -hl + .8 - s * .25], [1.4 - s * .25, .09 + s * .18, .8 - s * .25], s ? BLUE : OAK);
    this.pedestal(m, 0, .36, -hl + 1.35, Math.PI); this.chair(m, 0, .36, -hl + .45, 0, 1, 1.2);
    for (const s of [-1, 1]) { const a = s * 2.1, b = -hl + 2.3; m.box([a, .12, b], [.32, .12, .32], STONE); m.tube([a, .24, b], [a, 2.35, b], .19, .17, col('#8c6a3a'), { sides: 16 }); m.box([a, 2.42, b], [.27, .07, .27], GOLD); m.ball([a, 2.78, b], .28, s < 0 ? col('#3a5a8a') : col('#6f7f4a')); }
    // South: one step and a chair
    m.box([hw - .6, .09, 0], [.6, .09, 1.2], OAK); this.pedestal(m, hw - 1.35, .18, 0, -Math.PI / 2); this.chair(m, hw - .45, .18, 0, -1, 0, 1.2);
    // Benches along both sides
    for (const s of [-1, 1]) { const runs = s < 0 ? [[-hl + 1.6, hl - 3.1]] : [[-hl + 3.1, -1.5], [1.5, hl - 3.1]]; for (const [b0, b1] of runs) { if (b1 - b0 < 1) continue; const a = s * (hw - .35), bm = (b0 + b1) / 2, hb = (b1 - b0) / 2; m.box([a, .22, bm], [.27, .22, hb], OAK); m.box([a, .46, bm], [.26, .03, hb - .02], BLUE); m.box([a + s * .24, .8, bm], [.04, .36, hb], OAK); m.box([a + s * .21, .72, bm], [.02, .22, hb - .04], BLUE); } }
    // Two lamps hanging from the ceiling
    for (const b of [-hl / 2, hl / 2]) { const t = this.top(0, b); m.tube([0, t, b], [0, t - .6, b], .008, .008, GOLD, { sides: 4 }); m.ball([0, t - .72, b], .14, [1, .86, .62], { e: 1.6 }); this.lit.push([0, t - .9, b, 1.4]); }
    const L = this.lit.map(([a, y, b, k]) => new Vector4(...this.w(a, y, b), k)), K = this.lit.map((l, i) => i < 3 ? new Vector3(1, .62, .3) : i === 3 ? new Vector3(1, .8, .45) : new Vector3(1, .85, .66));
    this.room = new Mesh(m.done(), new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: 2, uniforms: { uT: U.uT, uO: { value: new Vector3(.16, .16, .2) }, uL: { value: L }, uK: { value: K } } }));
    this.add(this.room);
    // What can't be walked through, as circles: across, along, how far
    this.solid = [[0, 0, 1.25], [-2.1, -hl + 2.3, .42], [2.1, -hl + 2.3, .42], [0, hl - 1.5, .5], [0, hl - .5, .5], [-3.6, hl - 2.0, .8], [3.6, hl - 2.0, .8], [-2.5, hl - .4, .3], [-2.5, hl - 2.9, .25], [2.5, hl - 2.9, .25], [0, -hl + 1.35, .5], [hw - 1.35, 0, .5]];
  }
  ground(a, b) { const p = this.w(a, 0, b); return [p[0], p[2]]; }
  /** A letter G, upright and facing west */
  gee(m, a, y, b, r, c, e) {
    const t = r * .16, pts = [], o = e ? { e } : {}; for (let k = 0; k <= 26; k++) { const th = (40 + k * (300 / 26)) * Math.PI / 180; pts.push([Math.cos(th) * r, Math.sin(th) * r]); } pts.push([Math.cos(-20 * Math.PI / 180) * r, 0]); pts.push([r * .25, 0]);
    // Seen from the west, right is south: the open side faces south
    for (let k = 0; k + 1 < pts.length; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1]; m.tube([a + x0, y + y0, b], [a + x1, y + y1, b], t, t, c, { sides: 6, ...o }); }
    m.tube([a + Math.cos(-20 * Math.PI / 180) * r, y + Math.sin(-20 * Math.PI / 180) * r, b], [a + Math.cos(-20 * Math.PI / 180) * r, y, b], t, t, c, { sides: 6, ...o });
  }
  pedestal(m, a, y, b, r) { m.box([a, y + .5, b], [.3, .5, .3], OAK, { r }); m.box([a, y + 1.02, b], [.36, .03, .36], WAL, { r }); m.box([a, y + .62, b], [.31, .3, .31], BLUE, { r }); }
  /** A chair at (a, b) that faces (fa, fb), its back `tall` above the seat */
  chair(m, a, y, b, fa, fb, tall) {
    const r = Math.atan2(-fa, fb), ba = a - fa * .26, bb = b - fb * .26; m.box([a, y + .22, b], [.3, .22, .28], WAL, { r }); m.box([a, y + .47, b], [.29, .04, .27], BLUE, { r }); m.box([ba, y + .45 + tall / 2, bb], [.32, tall / 2, .05], WAL, { r }); m.box([ba + fa * .02, y + .5 + tall * .45, bb + fb * .02], [.24, tall * .38, .03], BLUE, { r });
    for (const s of [-1, 1]) m.box([a + fb * s * .3, y + .62, b - fa * s * .3], [.04, .14, .26], WAL, { r });
  }
  desk(m, a, y, b) { m.box([a, y + .38, b], [.55, .38, .3], OAK); m.box([a, y + .78, b], [.6, .02, .34], WAL); }

  // ---- Being inside
  /** Where the door is from outside, to walk up to */
  get step() { const [x, z] = this.ground(this.door.a, -this.out - .9); return { x, z, yaw: Math.atan2(this.dx, -this.dz) }; }
  /** Just inside the door, facing east */
  enter() { const p = this.w(this.door.a, 1.62, -this.hl + .9); return { kind: 'hall', a: this.door.a, b: -this.hl + .9, x: p[0], y: p[1], z: p[2], lift: 0, way: Math.atan2(this.dx, -this.dz) }; }
  /** How high the floor is stepped up at a place */
  raised(a, b) { const { hl, hw } = this; let y = 0; for (let s = 0; s < 3; s++) if (Math.abs(a) < 2.1 - s * .25 && b > hl - 2.6 + s * .5) y = (s + 1) * .18; for (let s = 0; s < 2; s++) if (Math.abs(a) < 1.4 - s * .25 && b < -hl + 1.6 - s * .5) y = (s + 1) * .18; if (a > hw - 1.2 && Math.abs(b) < 1.2) y = .18; return y; }
  /** One step of walking about: turn with left and right, go with up and down, look round by dragging. Returns the way you face now, and whether you have gone out. */
  walk(s, i, dt, way) {
    way = wrap(way + (i.steer || 0) * 1.9 * dt); const go = -(i.pitch || 0), k = Math.atan2(this.dx, -this.dz), face = way - k, sp = (i.boost > .5 ? 2.4 : 1.35) * go * dt;
    // Facing in the room's own frame: b is along (east), a across (south); facing east is a = 0
    let a = s.a + Math.sin(face) * sp, b = s.b + Math.cos(face) * sp;
    if (b < -this.hl + .7 && Math.abs(a - this.door.a) < .65 && go * Math.cos(face) < -.2) return { way, out: true };
    a = clamp(a, -this.hw + .95, this.hw - .95); b = clamp(b, -this.hl + .55, this.hl - .45);
    for (const [ca, cb, r] of this.solid) { const da = a - ca, db = b - cb, d = Math.hypot(da, db), R = r + .28; if (d < R && d > 1e-4) { a = ca + da / d * R; b = cb + db / d * R; } }
    s.a = a; s.b = b; s.lift += (this.raised(a, b) - s.lift) * (1 - Math.exp(-dt / .12)); const p = this.w(a, 1.62 + s.lift, b); s.x = p[0]; s.y = p[1]; s.z = p[2]; return { way, out: false };
  }
}
