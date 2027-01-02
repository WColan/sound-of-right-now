// From light to picture: shade where things meet, glow around what is bright, rays from a low Sun, and one curve that fits it all to the screen.
import { DepthTexture, HalfFloatType, LinearFilter, Mesh, NearestFilter, OrthographicCamera, BufferGeometry, BufferAttribute, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { U } from './light.js';

const VERT = `varying vec2 vQ;void main(){vQ=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`, HEAD = `precision highp float;varying vec2 vQ;`;
const DEPTH = `uniform highp sampler2D tZ;uniform vec4 uLens;float far(vec2 q){float z=texture2D(tZ,q).r*2.-1.;return 2.*uLens.x*uLens.y/(uLens.y+uLens.x-z*(uLens.y-uLens.x));}vec3 place(vec2 q){float z=far(q);return vec3((q*2.-1.)*uLens.zw*z,-z);}`;
// How much of the sky each point is hidden from by what is around it
const SHUT = `${HEAD}${DEPTH}uniform vec2 uPx;void main(){float z=far(vQ);if(z>240.){gl_FragColor=vec4(1.,z,0.,1.);return;}vec3 p=place(vQ),a=place(vQ+vec2(uPx.x,0.))-p,b=p-place(vQ-vec2(uPx.x,0.)),c=place(vQ+vec2(0.,uPx.y))-p,d=p-place(vQ-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float R=.55+z*.022,r=min(R/(z*uLens.w)*.5,.16),t=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;for(int i=0;i<12;i++){float k=(float(i)+.5)/12.,g=t+float(i)*2.39996;vec2 o=vec2(cos(g)*uLens.w/uLens.z,sin(g))*r*sqrt(k);vec3 v=place(vQ+o)-p;float l=length(v);s+=max(dot(n,v)/max(l,1e-3)-.12,0.)*smoothstep(R*1.6,R*.3,l);}
 gl_FragColor=vec4(mix(clamp(1.-s/12.*2.1,0.,1.),1.,smoothstep(120.,240.,z)),z,0.,1.);}`;
const SMOOTH = `${HEAD}uniform sampler2D tA;uniform vec2 uPx;void main(){vec2 c=texture2D(tA,vQ).rg;float s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(tA,vQ+(vec2(float(x),float(y))+.5)*uPx).rg;float k=exp(-abs(q.g-c.g)/(c.g*.02+.05));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4),c.g,0.,1.);}`;
// 13 taps down, 9 up, so that small bright points neither flicker nor turn square
const DOWN = `${HEAD}uniform sampler2D tA;uniform vec2 uPx;uniform float uKnee;vec3 g(float x,float y){vec3 c=min(texture2D(tA,vQ+vec2(x,y)*uPx).rgb,vec3(24.));if(uKnee>0.){float b=max(c.r,max(c.g,c.b));c*=max(b-uKnee,0.)/max(b,1e-4);c/=1.+.12*b;}return c;}void main(){vec3 c=g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125;gl_FragColor=vec4(c,1.);}`;
const RISE = `${HEAD}uniform sampler2D tA,tB;uniform vec2 uPx;uniform float uMix;void main(){vec3 c=texture2D(tA,vQ).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?1.:-1.,i%2==0?1.:-1.);c+=texture2D(tA,vQ+o*uPx).rgb+texture2D(tA,vQ+vec2(o.x*float(i%2),o.y*float(1-i%2))*uPx).rgb*2.;}gl_FragColor=vec4(texture2D(tB,vQ).rgb+c/16.*uMix,1.);}`;
// Light that reaches here from the Sun past whatever stands in between
const RAYS = `${HEAD}${DEPTH}uniform vec2 uAt;uniform float uWide;void main(){vec2 d=uAt-vQ;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;for(int i=0;i<20;i++){float k=(float(i)+j)/20.;vec2 q=vQ+d*k*.92;s+=step(9000.,far(clamp(q,.001,.999)))*(1.-k*.35);}float r=length(d*vec2(uWide,1.));gl_FragColor=vec4(vec3(s/16.5*exp(-r*2.3)),1.);}`;
const LAST = `${HEAD}${DEPTH}uniform sampler2D tC,tA,tB,tR;uniform vec3 uRay,uKey;uniform vec4 uAir;uniform vec2 uPx;uniform float uShut,uT;float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Colours hold up to near white, and only then give way to it
vec3 fit(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float d=1.-.72,n=1.-d*d/(p+d-.72);c*=n/p;return mix(vec3(n),c,1./(.12*(p-n)+1.));}
void main(){vec3 c=texture2D(tC,vQ).rgb;
 // Bring back the edge that smoothing takes away
 vec3 m=(texture2D(tC,vQ+vec2(uPx.x,0.)).rgb+texture2D(tC,vQ-vec2(uPx.x,0.)).rgb+texture2D(tC,vQ+vec2(0.,uPx.y)).rgb+texture2D(tC,vQ-vec2(0.,uPx.y)).rgb)*.25;c=max(c+clamp((c-m)*.28,-.06,.06),0.);
 if(uShut>0.){float z=far(vQ),s=1.,w=0.;s=texture2D(tA,vQ).r;c*=mix(vec3(1.),mix(vec3(.30,.36,.48),vec3(1.),s),uShut*exp(-z*uAir.x*.7));}
 c+=texture2D(tR,vQ).r*uRay;vec3 b=texture2D(tB,vQ).rgb;c+=b*.085;
 c=mix(c,c*c*(3.-2.*min(c,1.)),.22*step(max(c.r,max(c.g,c.b)),1.)*(1.-uAir.z));
 vec2 q=vQ-.5;c*=1.-dot(q,q)*.30;c=clamp(fit(c),0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(hash(gl_FragCoord.xy+fract(uT)*61.)-.5)*(1.6/255.),1.);}`;

const LEVELS = 6, at = new Vector3();
export class Picture {
  constructor(gl) {
    this.gl = gl; this.cam = new OrthographicCamera(); this.s = new Scene(); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.m = new Mesh(g); this.m.frustumCulled = false; this.s.add(this.m); this.w = this.h = 0;
    const px = () => ({ value: new Vector2() }), t = () => ({ value: null }), lens = this.lens = { value: new Float32Array(4) }, z = this.z = t(), mat = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.shut = mat(SHUT, { tZ: z, uLens: lens, uPx: px() }); this.smooth = mat(SMOOTH, { tA: t(), uPx: px() }); this.down = mat(DOWN, { tA: t(), uPx: px(), uKnee: { value: 0 } }); this.rise = mat(RISE, { tA: t(), tB: t(), uPx: px(), uMix: { value: 1 } }); this.rays = mat(RAYS, { tZ: z, uLens: lens, uAt: px(), uWide: { value: 1 } });
    this.last = mat(LAST, { tZ: z, uLens: lens, tC: t(), tA: t(), tB: t(), tR: t(), uRay: { value: new Vector3() }, uKey: U.uKey, uAir: U.uAir, uPx: px(), uShut: { value: 1 }, uT: U.uT });
  }
  size(w, h, fine) {
    if (this.w === w && this.h === h && this.fine === fine) return; this.drop(); Object.assign(this, { w, h, fine }); const depthTexture = new DepthTexture(w, h, UnsignedIntType); depthTexture.minFilter = depthTexture.magFilter = NearestFilter;
    const make = (k, o = {}) => new WebGLRenderTarget(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k)), { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...o });
    // Half the size of the others. Too few shades for the picture itself, but plenty for glow and rays, which are faint and soft
    const SMALL = { format: RGBFormat, type: UnsignedInt101111Type };
    this.main = make(1, { depthBuffer: true, depthTexture, samples: fine }); this.a = make(2); this.b = make(2); this.r = make(4, SMALL); this.d = Array.from({ length: LEVELS }, (_, i) => make(2 << i, SMALL)); this.u = Array.from({ length: LEVELS - 1 }, (_, i) => make(2 << i, SMALL)); this.z.value = depthTexture;
  }
  drop() { for (const t of [this.main, this.a, this.b, this.r, ...(this.d || []), ...(this.u || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } }
  pass(m, to) { this.m.material = m; this.gl.setRenderTarget(to); this.gl.render(this.s, this.cam); }
  /** `q`: how much the graphics chip can manage. The first things to go are those least missed. */
  draw(scene, cam, q = 1, fine = false) {
    const { gl } = this, el = gl.domElement; this.size(el.width, el.height, !fine && (devicePixelRatio > 1.6 || q < .99) ? 2 : 4); const { w, h } = this, tan = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; this.lens.value.set([cam.near, cam.far, tan * cam.aspect, tan]);
    gl.setRenderTarget(this.main); gl.render(scene, cam); const L = this.last.uniforms, auto = gl.autoClear; gl.autoClear = false;
    L.uShut.value = q > .7 ? 1 : 0; if (q > .7) { this.shut.uniforms.uPx.value.set(1 / w, 1 / h); this.pass(this.shut, this.a); this.smooth.uniforms.tA.value = this.a.texture; this.smooth.uniforms.uPx.value.set(2 / w, 2 / h); this.pass(this.smooth, this.b); }
    let from = this.main; for (const [i, to] of this.d.entries()) { const u = this.down.uniforms; u.tA.value = from.texture; u.uPx.value.set(1 / from.width, 1 / from.height); u.uKnee.value = i ? 0 : .92 - .5 * U.uAir.value.z; this.pass(this.down, to); from = to; }
    for (let i = LEVELS - 2; i >= 0; i--) { const u = this.rise.uniforms; u.tA.value = from.texture; u.tB.value = this.d[i].texture; u.uPx.value.set(1 / from.width, 1 / from.height); this.pass(this.rise, this.u[i]); from = this.u[i]; }
    // Rays, while the Sun is in front and not too far off the edge
    const sun = U.uSun.value, day = 1 - U.uAir.value.z; at.copy(cam.position).addScaledVector(sun, 1e4).applyMatrix4(cam.matrixWorldInverse); const ahead = at.z < 0; at.applyMatrix4(cam.projectionMatrix); const off = Math.max(Math.abs(at.x), Math.abs(at.y)), k = ahead && q > .6 ? Math.min(1, Math.max(0, (1.7 - off) / .7)) * day * (1 - .8 * U.uAir.value.w) : 0;
    if (k > .01) { this.rays.uniforms.uAt.value.set(at.x * .5 + .5, at.y * .5 + .5); this.rays.uniforms.uWide.value = w / h; this.pass(this.rays, this.r); } const K = U.uKey.value; L.uRay.value.set(K.r, K.g, K.b).multiplyScalar(.11 * k);
    L.tC.value = this.main.texture; L.tA.value = this.b.texture; L.tB.value = this.u[0].texture; L.tR.value = this.r.texture; L.uPx.value.set(1 / w, 1 / h); this.pass(this.last, null); gl.autoClear = auto;
  }
}
