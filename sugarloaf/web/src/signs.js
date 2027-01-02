// A board at the top of every trail with its name and difficulty, and one at the foot of every lift.
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, ShaderMaterial } from 'three';
import { GLSL, U } from './light.js';
import { Mold, WOOD, solid } from './mold.js';
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', W = 408, H = 80, COLS = 5;
/** The marks used on trail signs in North America. `s`: half their height */
export function mark(g, rate, x, y, s, edge = '') {
  const diamond = cx => { g.beginPath(); g.moveTo(cx, y - s * 1.12); g.lineTo(cx + s * .92, y); g.lineTo(cx, y + s * 1.12); g.lineTo(cx - s * .92, y); g.closePath(); }, done = () => { g.fill(); if (edge) { g.strokeStyle = edge; g.stroke(); } };
  g.fillStyle = ['#1f9a4c', '#1f66c2', '#0c0d0f', '#0c0d0f'][rate]; if (rate === 0) { g.beginPath(); g.arc(x, y, s, 0, 7); done(); } else if (rate === 1) { g.beginPath(); g.rect(x - s * .88, y - s * .88, s * 1.76, s * 1.76); done(); } else if (rate === 2) { diamond(x); done(); } else for (const e of [-.62, .62]) { diamond(x + e * s); done(); }
}
/** Whether a place is where people get on or off a lift */
const end = (l, x, z) => { const fx = l.b[0] - l.a[0], fz = l.b[1] - l.a[1], n = Math.hypot(fx, fz); return [l.a, l.b].some(([X, Z]) => { const dx = x - X, dz = z - Z; return Math.abs(dz * fx - dx * fz) / n < 7.5 && Math.abs(dx * fx + dz * fz) / n < 15; }); };
export class Signs extends Group {
  constructor(core) {
    super(); const { trails, lifts } = core.map, list = trails.map((t, i) => [t.name, t.rate, i]).filter(t => t[0]).concat(lifts.map((l, i) => [l.name, -1, i])), names = [...new Map(list.map(l => [l[0] + l[1], l])).values()], rows = Math.ceil(names.length / COLS), c = document.createElement('canvas'), g = c.getContext('2d'), cell = new Map(); c.width = W * COLS; c.height = H * rows;
    names.forEach(([text, rate], k) => { const x = k % COLS * W, y = Math.floor(k / COLS) * H, left = rate < 0 ? 24 : rate === 3 ? 92 : 78; cell.set(text + rate, [x / c.width, y / c.height, W / c.width, H / c.height]); g.fillStyle = rate < 0 ? '#1d3b55' : '#f2efe6'; g.fillRect(x, y, W, H); g.lineWidth = 3; if (rate >= 0) mark(g, rate, x + (rate === 3 ? 46 : 42), y + H / 2, 21); g.fillStyle = rate < 0 ? '#fff' : '#1b1a18'; g.textBaseline = 'middle'; g.textAlign = 'left'; let size = 38; do g.font = `600 ${size--}px ${FONT}`; while (g.measureText(text).width > W - left - 18 && size > 18); g.fillText(text, x + left, y + H / 2 + 2); });
    const map = new CanvasTexture(c); map.flipY = false; map.anisotropy = 8; const p = [], uv = [], n = [], ix = [], wood = new Mold();
    for (const [text, rate, i] of list) {
      let x, z, fx, fz, wide = 2.9; if (rate < 0) { const l = lifts[i], L = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]); fx = (l.b[0] - l.a[0]) / L; fz = (l.b[1] - l.a[1]) / L; x = l.a[0] + fz * 8 - fx * 6; z = l.a[1] - fx * 8 - fz * 6; wide = 3.6; } else { const t = trails[i], d = Math.min(12, t.len * .2), m = core.spot(i + 1, d), q = core.spot(i + 1, d, Math.max(2.6, m.half - 1.7)); ({ x, z } = q); fx = m.wx; fz = m.wz; for (let k = 1; k < 7 && lifts.some(l => end(l, x, z)); k++) ({ x, z } = core.spot(i + 1, d + 4 * k, Math.max(2.6, m.half - 1.7))); }
      const y = core.height(x, z), h = wide * H / W, [u, v, a, b] = cell.get(text + rate), rx = -fz, rz = fx, k = p.length / 3; for (const [e, f] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x + rx * e * wide / 2, y + 1.9 + f * h, z + rz * e * wide / 2); n.push(-fx, 0, -fz); uv.push(u + (e + 1) / 2 * a, v + (1 - f) * b); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
      wood.at({ x, y, z, dx: fx, dz: fz, v: 0, cap: 1 }); for (const e of [-1, 1]) wood.tube([e * wide * .36, -1.2, .07], [e * wide * .36, 1.95 + h, .07], .055, .055, WOOD, { sides: 6, thin: true }); wood.box([0, 1.9 + h / 2, .035], [wide / 2 + .03, h / 2 + .03, .02], WOOD);
    }
    const s = new BufferGeometry(); s.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); s.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); s.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); s.setIndex(ix);
    this.add(new Mesh(s, new ShaderMaterial({ side: 2, uniforms: { ...U, map: { value: map } }, vertexShader: `varying vec2 vU;varying vec3 vP,vN;void main(){vU=uv;vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: `precision highp float;uniform sampler2D map;varying vec2 vU;varying vec3 vP,vN;${GLSL}void main(){vec3 v=vP-cameraPosition;float d=length(v);if(dot(vN,v)>0.)discard;vec3 c=pow(texture2D(map,vU).rgb,vec3(2.2))*(uKey*(.35+.55*max(dot(vN,uSun),0.))+uAmb+lamp(vP,vN)+uAir.z*.18);gl_FragColor=vec4(show(air(c,v,d*.7)),1.);}` })), new Mesh(wood.done(), solid())); this.children.forEach(c => c.frustumCulled = false);
  }
}
