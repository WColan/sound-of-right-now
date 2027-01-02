// One set of light for everything: the sky's colours, the Sun or Moon, and the air between.
import { Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, RGBAFormat, RepeatWrapping, Vector3, Vector4 } from 'three';
import { palette, mix, rgb } from '../../../now/web/src/colour.js';

/** A phone or tablet: the same picture, with fewer looks at each shadow */
export const LEAN = !!globalThis.matchMedia?.('(pointer:coarse)').matches || /[?&]lean\b/.test(globalThis.location?.search ?? '');
const TAPS = LEAN ? 5 : 8;
/** Smooth noise worked out once: how high in blue, which way it slopes in red and green. 128 cells across, then it repeats. */
function noise(n = 128, k = 4) {
  let s = 1234567; const v = Float32Array.from({ length: n * n }, () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648), N = n * k, o = new Uint16Array(N * N * 4), h = DataUtils.toHalfFloat, ONE = h(1), at = (x, y) => v[(y % n) * n + x % n];
  const F = Array.from({ length: k }, (_, i) => { const f = (i + .5) / k; return [f * f * (3 - 2 * f), f * f * f * (f * (f * 6 - 15) + 10), 30 * f * f * (f * (f - 2) + 1)]; });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / k | 0, Y = y / k | 0, [sx, ux, dx] = F[x % k], [sy, uy, dy] = F[y % k], a = at(X, Y), b = at(X + 1, Y), c = at(X, Y + 1), d = at(X + 1, Y + 1), q = a - b - c + d, i = (y * N + x) * 4; o[i] = h(dx * (b - a + q * uy)); o[i + 1] = h(dy * (c - a + q * ux)); o[i + 2] = h(a + (b - a) * sx + (c - a) * sy + q * sx * sy); o[i + 3] = ONE; }
  const t = new DataTexture(o, N, N, RGBAFormat, HalfFloatType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LEAN ? 1 : 4; t.needsUpdate = true; return t;
}
export const U = { uNoise: { value: noise() }, uA: { value: new Color() }, uB: { value: new Color() }, uC: { value: new Color() }, uD: { value: new Color() }, uSun: { value: new Vector3(0, 1, 0) }, uKey: { value: new Color() }, uAmb: { value: new Color() }, uAir: { value: new Vector4(1e-4, 0, 0, 0) }, uT: { value: 0 }, uRider: { value: new Vector4() }, 
  uLamp: { value: new Vector4() }, uLampDir: { value: new Vector3(0, 0, -1) }, uBeat: { value: 0 }, uTint: { value: new Color(1, .3, .1) }, /** Today's snow: metres since the groomers, how hard, how wet, metres of new snow */ uPack: { value: new Vector4() }, /** Where trees are drawn one by one: x, z, how far */ uGrove: { value: new Vector4(0, 0, 1, 0) }, uCover: { value: [null, null, null] }, /** Shadows: the fine picture and the wide one, as in sunmap.js */ uSunA: { value: null }, uSunB: { value: null }, uSunAm: { value: new Matrix4() }, uSunBm: { value: new Matrix4() }, uSunOn: { value: 0 } };

export const GLSL = `
uniform vec3 uA,uB,uC,uD,uSun,uKey,uAmb;uniform vec4 uAir,uLamp;uniform vec3 uLampDir;uniform float uT; // uAir: density, haze, night, cloud
uniform sampler2DShadow uSunA,uSunB;uniform mat4 uSunAm,uSunBm;uniform float uSunOn;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
uniform sampler2D uNoise;float vn(vec2 p){return textureLod(uNoise,p*.0078125,0.).b;}
// The same, for places that run on without a break: from far off it settles to its middle
float vm(vec2 p){return texture2D(uNoise,p*.0078125).b;}
vec2 vd(vec2 p){return texture2D(uNoise,p*.0078125).rg;}
vec3 skyBase(vec3 d){float e=clamp(d.y,0.,1.),t=1.-exp(-e*4.2);vec3 c=mix(uC,uB,smoothstep(0.,.45,t));c=mix(c,uA,smoothstep(.35,1.,t));
 float s=max(dot(d,uSun),0.);return c+uKey*(.10*pow(s,6.)+.16*pow(s,48.))*(1.-.6*uAir.w);}
vec3 air(vec3 c,vec3 v,float dist){float f=1.-exp(-pow(dist*uAir.x,1.25));vec3 d=v/dist;return mix(c,skyBase(normalize(vec3(d.x,max(d.y,.03),d.z))),f);}
// Light the snow all round throws back up, onto whatever faces down or sideways
vec3 bounce(vec3 n){return (uKey*max(uSun.y,.0)*.95+uAmb*.35)*vec3(.93,.95,1.)*(.62-.38*n.y)*.72;}
// The rider's headlamp
vec3 lamp(vec3 p,vec3 n){if(uLamp.w<.01)return vec3(0.);vec3 a=p-uLamp.xyz;float d=length(a);a/=d;float c=smoothstep(.72,.97,dot(a,uLampDir));return vec3(1.,.93,.82)*uLamp.w*(c+.05)*(.30+.70*max(dot(n,-a),0.))/(1.+d*d*.0016);}
// How much of the Sun or Moon reaches a point past everything standing near it. b: metres to step clear of itself
float gaps(sampler2DShadow m,vec3 q,float r,float t){float s=0.;for(int i=0;i<${TAPS};i++){float g=t+float(i)*2.39996,k=sqrt((float(i)+.5)/${TAPS}.)*r;s+=texture(m,vec3(q.xy+vec2(cos(g),sin(g))*k,q.z));}return s/${TAPS}.;}
float sunlit(vec3 p,float b){if(uSunOn<.5)return 1.;p+=uSun*b;float t=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;vec3 q=(uSunAm*vec4(p,1.)).xyz;vec2 e=min(q.xy,1.-q.xy);float k=smoothstep(0.,.06,min(e.x,e.y)),s=1.;
 if(k<1.){vec3 w=(uSunBm*vec4(p,1.)).xyz;vec2 f=min(w.xy,1.-w.xy);float j=smoothstep(0.,.08,min(f.x,f.y));if(j>0.)s=mix(1.,gaps(uSunB,w,.0017,t),j);}if(k>0.)s=mix(s,gaps(uSunA,q,.0011,t),k);return s;}
// Light as it is. picture.js fits it to the screen.
vec3 show(vec3 c){return clamp(c,0.,40.);}
`;

const D = Math.PI / 180;
/** Engine azimuths run leftward from the south. Here south is +z and east is +x. */
export const toward = (az, alt, v = new Vector3()) => v.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt));

let pal = null; const tmp = new Vector3(), still = new Color();
/** Light from the aurora, falling on everything */
export const glow = (k, warm) => U.uAmb.value.copy(still).add(tmp2.setRGB(.030 + .07 * warm, .115, .060 + .05 * warm).multiplyScalar(k)); const tmp2 = new Color();
/** Move the light toward how things are now. `k` 1 jumps. */
export function feel(s, k = 1) {
  // Dark colours this strong would dye the whole mountain, so hold them back at night
  const to = palette(s).map(([L, a, b]) => { const c = Math.hypot(a, b), k = Math.min(1, (.010 + .15 * L) / Math.max(c, 1e-4)), n = s.night; const q = .62 * n; return [L, a * (1 - n + n * k) * (1 - q) - .012 * q * (L + .15), (b * (1 - n + n * k)) * (1 - q) - (.03 + .06 * (1 - L)) * q * Math.min(1, L * 3)]; }); pal = pal && k < 1 ? pal.map((x, i) => mix(x, to[i], k)) : to;
  ['uA', 'uB', 'uC', 'uD'].forEach((n, i) => U[n].value.setRGB(...rgb(pal[i])));
  const day = Math.min(1, Math.max(0, (s.alt + 1.5) / 7)), moon = day > 0 ? 0 : Math.max(0, Math.min(1, s.moonalt / 8)) * s.lit;
  if (day > 0) toward(s.sunaz, Math.max(s.alt, 1.2) * D, tmp); else if (moon > 0) toward(s.moonaz, Math.max(s.moonalt, 6) * D, tmp); else tmp.set(-.35, .85, .4).normalize();
  if (k >= 1 || U.uSun.value.dot(tmp) < .9) U.uSun.value.copy(tmp); else U.uSun.value.lerp(tmp, k).normalize();
  U.uKey.value.copy(U.uD.value).multiplyScalar((day * 1.05 + moon * .20 + (day + moon ? 0 : .05)) * (1 - .66 * s.cloud));
  { const K = U.uKey.value, l = K.g; K.lerp(new Color(l * .74, l * .93, l * 1.34), .8 * (1 - day)); } // moonlight
  const a = U.uAmb.value.copy(U.uA.value).lerp(U.uB.value, .45), D0 = U.uD.value, night = .055 + .05 * (1 - day);
  a.multiplyScalar(.62 + .5 * s.cloud * day).add(new Color(D0.r * night, D0.g * night, D0.b * night));
  const lum = a.r * .25 + a.g * .6 + a.b * .15; a.lerp(new Color(lum * .82, lum * .98, lum * 1.42), .55 * s.night);
  // A clear day has hard light and deep shade. Then, as an eye or a camera would, set it all by how bright level snow is: in December the Sun is never high.
  { const K = U.uKey.value, clear = day * (1 - s.cloud); K.multiplyScalar(1 + .75 * clear); K.r *= 1 + .07 * clear; K.b *= 1 - .10 * clear; a.multiplyScalar(1 - .20 * clear); const level = K.g * (Math.max(.24, Math.sin(Math.max(s.alt, 0) * D)) * .82 + .16) + a.g * .90, k = 1 + (Math.min(2.4, Math.max(.6, (.62 + .20 * (1 - s.cloud)) / level)) - 1) * day; K.multiplyScalar(k); a.multiplyScalar(1 + (k - 1) * .62); }
  still.copy(a);
  U.uTint.value.setHSL((s.key * 7 % 12) / 12, .95, s.mode === undefined ? .5 : .52);
  U.uAir.value.set((1 + 17 * s.snow + 8 * s.rain) / (27000 - 21000 * Math.min(1, s.haze) - 3000 * s.cloud), s.haze, s.night, s.cloud);
}
