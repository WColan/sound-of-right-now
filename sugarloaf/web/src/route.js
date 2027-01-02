// The way down in a timed run: blue dye on the snow along both sides, as at a real race, orange poles, and after dark a lamp on each.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, Points, ShaderMaterial } from 'three';
import { GLSL, U } from './light.js';
import { Mold, col, solid } from './mold.js';

export const STEP = 2, GAP = 24; const WIDE = 11, GLADE = 3.4, EVEN = 8, TALL = 1.9, POOL = 6, CELLS = 6;
/** Both sides of the way down, every `STEP` metres: `l` and `r` are metres right of the middle of the run. They keep to the day's line on a wide slope, and never leave the trail. */
export function sides(core, len, glade) {
  const n = Math.max(2, Math.floor(len / STEP) + 1), at = Array.from({ length: n }, (_, i) => { const p = core.spot(0, i * STEP, 0), line = (p.z - p.lz) * -p.wx + (p.x - p.lx) * p.wz, room = Math.max(1.5, p.half - .8), w = glade ? GLADE : WIDE; return { x: p.x, z: p.z, wx: p.wx, wz: p.wz, room, l: Math.max(-room, line - w), r: Math.min(room, line + w) }; });
  // Trails of different widths join: ease from one to the next
  const even = (k, i) => { let s = 0, m = 0; for (let j = Math.max(0, i - EVEN); j <= Math.min(n - 1, i + EVEN); j++) { s += at[j][k]; m++; } return s / m; };
  return at.map((p, i) => ({ ...p, l: Math.max(-p.room, even('l', i)), r: Math.min(p.room, even('r', i)) }));
}
const spot = (p, u) => [p.x - p.wz * u, p.z + p.wx * u];

// Far snow is drawn coarser than it is measured, so what lies on it counts as a little nearer than it is
const NEARER = `{vec4 q=projectionMatrix*vec4(0.,0.,-vD*.988,1.);gl_Position.z=q.z/q.w*gl_Position.w;}`;
// aW: which way is across, and which edge of the line this is. It never gets too thin to see.
const dye = () => new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...U }, vertexShader: `attribute vec3 aW;varying vec3 vP;varying float vE,vD;void main(){vec4 m=viewMatrix*vec4(position,1.);float w=max(.20,-m.z*.0026);vE=aW.z;vP=position+vec3(aW.x,0.,aW.y)*aW.z*w;m=viewMatrix*vec4(vP,1.);vD=max(-m.z,.3);gl_Position=projectionMatrix*m;${NEARER}}`,
  fragmentShader: `precision highp float;varying vec3 vP;varying float vE,vD;${GLSL}void main(){vec3 v=vP-cameraPosition;float d=length(v);vec3 c=vec3(.03,.20,.78)*(uAmb*.9+uKey*.45+lamp(vP,vec3(0.,1.,0.)));float a=smoothstep(1.,.55,abs(vE))*(.70+.25*vn(vP.xz*5.))*smoothstep(520.,300.,d);gl_FragColor=vec4(show(air(c,v,d)),a);}` });
const pools = () => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...U }, vertexShader: `attribute vec2 aQ;varying vec2 vQ;varying float vD;void main(){vQ=aQ;vec4 p=viewMatrix*vec4(position,1.);vD=max(-p.z,.3);gl_Position=projectionMatrix*p;${NEARER}}`,
  fragmentShader: `precision highp float;varying vec2 vQ;varying float vD;${GLSL}void main(){gl_FragColor=vec4(vec3(1.,.55,.20)*.42*pow(max(1.-length(vQ),0.),1.7)*uAir.z*exp(-vD*uAir.x*.8),1.);}` });
function pole() { const m = new Mold().at({ x: 0, y: 0, z: 0, dx: 0, dz: 1, v: .5, cap: 0 }), o = col('#ff5a14'); m.tube([0, -.4, 0], [0, TALL, 0], .045, .04, o, { sides: 6, thin: true }); m.box([0, TALL - .52, 0], [.30, .34, .02], o); m.ball([0, TALL + .06, 0], .085, [1, .58, .22], { e: 1.3, cap: 0 }); return m.done(); }
const geometry = (index, attrs) => { const g = new BufferGeometry(); for (const [k, a, n] of attrs) g.setAttribute(k, new BufferAttribute(new Float32Array(a), n)); if (index) g.setIndex(index); return g; };

export class Route extends Group {
  /** `glow`: what lamps everywhere are drawn with. They come on by themselves as it gets dark. */
  constructor(core, glow) { super(); this.core = core; this.pole = pole(); this.look = [solid(true), dye(), pools(), glow]; this.visible = false; this.made = null; }
  /** `info`: the run, as opened, or null for no marks. Made the first time it is wanted. */
  mark(info, glade) { this.visible = !!info; if (info && this.made !== info) { this.made = info; this.lay(info.len, glade); } }
  lay(len, glade) {
    for (const o of this.children) { if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); } this.clear();
    const { core } = this, way = sides(core, len, glade), P = [], W = [], I = [], at = [], lamps = [], L = [], Q = [], J = [];
    for (const s of ['l', 'r']) way.forEach((p, i) => { const [x, z] = spot(p, p[s]), y = core.height(x, z) + .05, k = P.length / 3; for (const e of [-1, 1]) { P.push(x, y, z); W.push(-p.wz, p.wx, e); } if (i) I.push(k - 2, k - 1, k, k - 1, k + 1, k); });
    for (let i = 0; i < way.length; i += GAP / STEP) for (const s of ['l', 'r']) {
      const p = way[i], [x, z] = spot(p, p[s]), y = core.height(x, z); at.push(new Matrix4().makeRotationY(Math.atan2(p.wx, p.wz)).setPosition(x, y, z)); lamps.push(x, y + TALL + .06, z);
      // Light on the snow under each, a little to the inside, following the ground
      const [X, Z] = spot(p, p[s] + (s === 'l' ? 1.5 : -1.5)), k = L.length / 3, N = CELLS + 1; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const u = a / CELLS * 2 - 1, v = b / CELLS * 2 - 1, q = X + u * POOL, w = Z + v * POOL; L.push(q, core.height(q, w) + .06, w); Q.push(u, v); if (a < CELLS && b < CELLS) { const j = k + b * N + a; J.push(j, j + N, j + 1, j + 1, j + N, j + N + 1); } }
    }
    const [wood, blue, pool, glow] = this.look, poles = new InstancedMesh(this.pole, wood, at.length); at.forEach((m, i) => poles.setMatrixAt(i, m));
    const line = new Mesh(geometry(I, [['position', P, 3], ['aW', W, 3]]), blue), light = new Mesh(geometry(J, [['position', L, 3], ['aQ', Q, 2]]), pool), dots = new Points(geometry(null, [['position', lamps, 3], ['aG', at.flatMap(() => [1, .55, .20, 2.6]), 4]]), glow);
    light.renderOrder = 9; dots.renderOrder = 11; this.add(poles, line, light, dots); for (const o of this.children) o.frustumCulled = false;
  }
}
