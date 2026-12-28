// One set of light for everything: the sky's colours, the Sun or Moon, and the air between.
import { Vector2, Vector3, Vector4, Color } from 'three';
import { palette, mix, rgb } from '../../../now/web/src/colour.js';

export const U = { uA: { value: new Color() }, uB: { value: new Color() }, uC: { value: new Color() }, uD: { value: new Color() }, uSun: { value: new Vector3(0, 1, 0) }, uKey: { value: new Color() }, uAmb: { value: new Color() }, uAir: { value: new Vector4(1e-4, 0, 0, 0) }, uT: { value: 0 }, uRider: { value: new Vector4() }, uRiderUp: { value: new Vector3(0, 1, 0) },
  uOthers: { value: Array.from({ length: 5 }, () => new Vector4(0, -1e4, 0, 0)) }, uLamp: { value: new Vector4() }, uLampDir: { value: new Vector3(0, 0, -1) }, uBeat: { value: 0 }, uTint: { value: new Color(1, .3, .1) }, uEarth: { value: new Vector4(0, 0, .6, 0) }, uSpot: { value: new Vector4() }, uRock: { value: new Vector3(1, 1, 1) }, uWood: { value: new Vector2(0, 0) }, uShade: { value: null }, uShadeAt: { value: new Vector4(0, 0, 1, 0) } };

export const GLSL = `
uniform vec3 uA,uB,uC,uD,uSun,uKey,uAmb;uniform vec4 uAir,uLamp;uniform vec3 uLampDir;uniform float uT; // uAir: density, haze, night, cloud
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec3 skyBase(vec3 d){float e=clamp(d.y,0.,1.),t=1.-exp(-e*4.2);vec3 c=mix(uC,uB,smoothstep(0.,.45,t));c=mix(c,uA,smoothstep(.35,1.,t));
 float s=max(dot(d,uSun),0.);return c+uKey*(.10*pow(s,6.)+.16*pow(s,48.))*(1.-.6*uAir.w);}
vec3 air(vec3 c,vec3 v,float dist){float f=1.-exp(-pow(dist*uAir.x,1.25));vec3 d=v/dist;return mix(c,skyBase(normalize(vec3(d.x,max(d.y,.03),d.z))),f);}
// The rider's headlamp
vec3 lamp(vec3 p,vec3 n){if(uLamp.w<.01)return vec3(0.);vec3 a=p-uLamp.xyz;float d=length(a);a/=d;float c=smoothstep(.72,.97,dot(a,uLampDir));return vec3(1.,.93,.82)*uLamp.w*(c+.05)*(.30+.70*max(dot(n,-a),0.))/(1.+d*d*.0016);}
vec3 show(vec3 c){vec3 s=.72+.28*(1.-exp(-(c-.72)/.28));c=mix(c,s,step(.72,c));c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c))+(hash(gl_FragCoord.xy)-.5)/255.;}
`;

const D = Math.PI / 180;
/** Engine azimuths run leftward from straight ahead, which is downhill here. */
export const toward = (az, alt, v = new Vector3()) => v.set(-Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));

let pal = null; const tmp = new Vector3(), still = new Color();
/** Light from the aurora, falling on everything */
export const glow = (k, warm) => U.uAmb.value.copy(still).add(tmp2.setRGB(.030 + .07 * warm, .115, .060 + .05 * warm).multiplyScalar(k)); const tmp2 = new Color();
/** Move the light toward how things are now. `k` 1 jumps. */
export function feel(s, k = 1) {
  // Dark colours this strong would dye the whole mountain, so hold them back at night
  const to = palette(s).map(([L, a, b]) => { const c = Math.hypot(a, b), k = Math.min(1, (.010 + .15 * L) / Math.max(c, 1e-4)), n = s.night; const q = .62 * n; return [L, a * (1 - n + n * k) * (1 - q) - .012 * q * (L + .15), (b * (1 - n + n * k)) * (1 - q) - (.03 + .06 * (1 - L)) * q * Math.min(1, L * 3)]; }); pal = pal && k < 1 ? pal.map((x, i) => mix(x, to[i], k)) : to;
  ['uA', 'uB', 'uC', 'uD'].forEach((n, i) => U[n].value.setRGB(...rgb(pal[i])));
  const day = Math.min(1, Math.max(0, (s.alt + 1.5) / 7)), moon = day > 0 ? 0 : Math.max(0, Math.min(1, s.moonalt / 8)) * s.lit;
  if (day > 0) toward(s.sunaz, Math.max(s.alt, 1.2) * D, tmp); else if (moon > 0) toward(s.moonaz, Math.max(s.moonalt, 6) * D, tmp); else tmp.set(-.35, .85, -.4).normalize();
  if (k >= 1 || U.uSun.value.dot(tmp) < .9) U.uSun.value.copy(tmp); else U.uSun.value.lerp(tmp, k).normalize();
  U.uKey.value.copy(U.uD.value).multiplyScalar((day * 1.05 + moon * .20 + (day + moon ? 0 : .05)) * (1 - .66 * s.cloud));
  { const K = U.uKey.value, l = K.g; K.lerp(new Color(l * .74, l * .93, l * 1.34), .8 * (1 - day)); } // moonlight
  const a = U.uAmb.value.copy(U.uA.value).lerp(U.uB.value, .45), D0 = U.uD.value, night = .055 + .05 * (1 - day);
  a.multiplyScalar(.62 + .5 * s.cloud * day).add(new Color(D0.r * night, D0.g * night, D0.b * night));
  const lum = a.r * .25 + a.g * .6 + a.b * .15; a.lerp(new Color(lum * .82, lum * .98, lum * 1.42), .55 * s.night);
  const bright = U.uKey.value.g * .9 + a.g * .92; if (bright > .90) { const x = .90 / bright; U.uKey.value.multiplyScalar(x); a.multiplyScalar(x); }
  still.copy(a);
  U.uTint.value.setHSL((s.key * 7 % 12) / 12, .95, s.mode === undefined ? .5 : .52);
  U.uAir.value.set((1 + 5 * s.snow + 2.2 * s.rain) / (7500 - 5200 * s.haze - 900 * s.cloud), s.haze, s.night, s.cloud);
}
