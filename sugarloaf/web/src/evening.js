// Evenings at the base: a big fire with lights strung round it, people who come down when the lifts slow, and somebody with a guitar.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, Points, ShaderMaterial } from 'three';
import { GLSL, U } from './light.js';
import { DARK, Mold, WARM, WOOD, solid } from './mold.js';
export const PIT = { x: 398, z: -2325 }; const POLES = 8, WIDE = 9.5, HIGH = 3.9;
const ring = (a, r) => [PIT.x + Math.sin(a) * r, PIT.z - Math.cos(a) * r];
/** For scenery.js: the fire, which is always there, and who comes to it */
export function things(core) {
  const o = [{ kind: 'fire', big: 1.75, x: PIT.x, z: PIT.z, dx: 0, dz: 1, v: .4, w: 1, l: 1, h: 1 }], put = (kind, a, r) => { const [x, z] = ring(a, r); o.push({ kind, evening: true, x, z, dx: (PIT.x - x) / r, dz: (PIT.z - z) / r, v: .5, w: .3, l: .3, h: 1 }); };
  for (const a of [.35, 1.05, 1.75, 3.5, 4.2]) put('sitter', a, 2.75); for (const [a, r] of [[2.4, 4.3], [2.65, 4.7], [5.0, 4.4], [5.3, 4.1], [5.62, 4.9], [.05, 5.2], [1.4, 5.6], [3.0, 6.2], [3.85, 5.4], [4.6, 6.6], [.75, 6.8]]) put('person', a, r); return o.map(t => ({ ...t, y: core.height(t.x, t.z) }));
}
/** 0 to 1: from a little before the Sun goes down until people go in. `hour`: at the mountain. */
export const evening = (alt, hour) => hour < 12 || hour >= 22.5 ? 0 : Math.min(1, Math.max(0, (3 - alt) / 4)) * Math.min(1, (22.5 - hour) * 2);

export class Evening extends Group {
  constructor(core, glow) {
    super(); const m = new Mold(), lit = [], top = i => { const [x, z] = ring((i + .5) / POLES * 6.2832, WIDE); return [x, core.height(x, z) + HIGH, z]; }, at = { x: 0, y: 0, z: 0, dx: 0, dz: 1, v: .3, cap: 0 }; m.at(at); const w = ([x, y, z]) => [-x, y, z]; // the Mold counts across the other way
    const string = (a, b, sag) => { const n = 15; let was = a; for (let i = 1; i <= n; i++) { const u = i / n, p = a.map((v, k) => v + (b[k] - v) * u); p[1] -= sag * 4 * u * (1 - u); m.tube(w(was), w(p), .008, .008, DARK, { sides: 4, thin: 1 }); if (i < n) { const q = [p[0], p[1] - .09, p[2]]; m.ball(w(q), .045, WARM, { e: 1.25, cap: 0 }); lit.push(q); } was = p; } };
    for (let i = 0; i < POLES; i++) { const a = top(i), y = a[1] - HIGH; m.tube(w([a[0], y - .5, a[2]]), w([a[0], a[1] + .08, a[2]]), .06, .045, WOOD); string(a, top((i + 1) % POLES), .42); if (i < POLES / 2) string(a, top(i + POLES / 2), 1.0); }
    this.add(new Mesh(m.done(), solid())); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(lit.flat()), 3)); g.setAttribute('aG', new BufferAttribute(new Float32Array(lit.flatMap(() => [1, .62, .28, .75])), 4)); const p = new Points(g, glow); p.frustumCulled = false; p.renderOrder = 11; this.add(p); this.shadows = [];
    // Firelight on the snow, following the ground
    const N = 24, R = 13, P = [], Q = [], I = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const a = i / N * 2 - 1, b = j / N * 2 - 1, x = PIT.x + a * R, z = PIT.z + b * R; P.push(x, core.height(x, z) + .05, z); Q.push(a, b); if (i < N && j < N) { const k = j * (N + 1) + i; I.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } }
    const f = new BufferGeometry(); f.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); f.setAttribute('aQ', new BufferAttribute(new Float32Array(Q), 2)); f.setIndex(I); const warm = new Mesh(f, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...U }, vertexShader: `attribute vec2 aQ;varying vec2 vQ;varying float vD;void main(){vQ=aQ;vec4 p=modelViewMatrix*vec4(position,1.);vD=-p.z;gl_Position=projectionMatrix*p;}`, fragmentShader: `precision highp float;varying vec2 vQ;varying float vD;${GLSL}void main(){float r=length(vQ),t=uT*2.6,k=.86+.22*(vn(vec2(t,3.))-.5)+.14*(vn(vec2(t*3.1,9.))-.5);gl_FragColor=vec4(vec3(1.,.46,.15)*k*.50*pow(max(1.-r,0.),1.7)*uAir.z*exp(-vD*uAir.x*.8),1.);}` })); warm.renderOrder = 9; this.add(warm);
  }
}

const SCALES = { minor: [0, 3, 5, 7, 10], major: [0, 2, 4, 7, 9] }, FLAT = new Set([1, 2, 3, 5, 6]);
/** Plucked strings, in the key and time of whatever is playing. `sound`: see sound.js. */
export class Guitar {
  constructor(sound) { this.sound = sound; this.at = 0; this.n = 0; this.bufs = new Map(); this.on = 0; }
  /** A string, by the usual trick: a burst of noise going round a loop as long as the note, a little duller each time */
  string(ctx, midi) {
    if (this.bufs.has(midi)) return this.bufs.get(midi); const R = ctx.sampleRate, n = Math.round(R / (440 * 2 ** ((midi - 69) / 12))), b = ctx.createBuffer(1, R * 2.4, R), d = b.getChannelData(0), loop = new Float32Array(n); let s = midi * 7919 % 2147483647, low = 0; for (let i = 0; i < n; i++) { s = s * 48271 % 2147483647; low += ((s / 1073741823 - 1) - low) * .55; loop[i] = low; }
    for (let i = 0, k = 0; i < d.length; i++) { const j = (k + 1) % n; d[i] = loop[k] * Math.min(1, (d.length - i) / R / .4); loop[k] = (loop[k] * .5 + loop[j] * .5) * .9965; k = j; } this.bufs.set(midi, b); return b;
  }
  /** loud: 0 to 1. s: the sky, with its key and mode. */
  tick(loud, s) {
    const { sound } = this, ctx = sound.ctx; if (!ctx || ctx.state !== 'running' || !sound.len || !sound.mark) return; this.gain ??= (() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination); return g; })(); if (Math.abs(loud - this.on) > .005) { this.on = loud; this.gain.gain.setTargetAtTime(loud * .20, ctx.currentTime, .3); } if (loud < .01) return;
    const step = sound.len / 2, beat = sound.mark.at + (step - sound.mark.beat % step); let next = Math.max(this.at, beat); while (next < ctx.currentTime + .02) next += step;
    while (next < ctx.currentTime + .18) {
      const k = this.n++, bar = k % 8, turn = Math.floor(k / 16), S = SCALES[FLAT.has(s.mode) ? 'minor' : 'major'], root = 45 + (((s.key ?? 0) + 3) % 12), hit = (midi, v, late = 0) => { const q = ctx.createBufferSource(), g = ctx.createGain(); q.buffer = this.string(ctx, midi); g.gain.value = v; q.connect(g); g.connect(this.gain); q.start(next + late); };
      if (bar === 0) hit(root, .9); if (bar === 4) hit(root + 7, .7); if (bar % 2 || (k * 7 + turn) % 5 < 2) hit(root + 12 + S[(k * 3 + turn * 2) % 5], .6 + .2 * (bar === 3), .008); if (bar === 0 && turn % 2) hit(root + 24 + S[turn % 3], .45, .016); next += step;
    } this.at = next;
  }
}
