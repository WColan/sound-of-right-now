// Trees seen from far enough off to be flat: pictures of the near ones, taken once at the start, from three heights.
import { BufferAttribute, BufferGeometry, CanvasTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, OrthographicCamera, Scene, Vector3, WebGLRenderTarget } from 'three';

/** How far up or down each row of pictures looks, and how many trees of each kind there are in a row */
export const ROWS = [-.26, .17, .61], COLS = 3;
/** What one picture takes in, where a tree is 1 high */
export const WIDE = .76, TALL = 1.2;
/** The two rows nearest to how steeply a tree is seen, how much of the second, and where each has the point that is `y` up the picture */
export function rows(el, y = 0) { const e = Math.min(ROWS[2], Math.max(ROWS[0], el)), i = e < ROWS[1] ? 0 : 1, m = (e - ROWS[i]) / (ROWS[i + 1] - ROWS[i]); return { i, m, v: [0, 1].map(k => y * Math.cos(ROWS[i + k]) / Math.cos(el)) }; }
const f = x => x.toFixed(4);
/** Small pictures of a tree thin out. This gives back what they lose, and keeps the edge clean. */
export const CRISP = `float crisp(float a,vec2 uv,vec2 size){vec2 x=dFdx(uv)*size,y=dFdy(uv)*size;a*=1.+.10*max(.5*log2(max(dot(x,x),dot(y,y))),0.);return clamp((a-.42)/max(fwidth(a),.30)+.5,0.,1.);}`;
// Stands upright facing the eye, or the Sun when it is the Sun that looks
export const STAND = `varying vec3 vP,vA,vF;varying vec4 vU;varying vec3 vK;varying float vR,vW,vT;
void main(){vec3 P=instanceMatrix[3].xyz;float tall=instanceMatrix[1].y,wide=length(instanceMatrix[0].xyz);vR=fract(P.x*.37+P.z*.71);vW=aW;vec3 mid=P+vec3(0.,tall*.5,0.),V=cameraPosition-mid;float h=max(length(V.xz),1e-3);vF=vec3(V.x,0.,V.z)/h;vA=vec3(vF.z,0.,-vF.x);
 float el=clamp(atan(V.y,h),-.5,1.05),e=clamp(el,${f(ROWS[0])},${f(ROWS[2])}),i=step(${f(ROWS[1])},e),a=mix(${f(ROWS[0])},${f(ROWS[1])},i),b=mix(${f(ROWS[1])},${f(ROWS[2])},i);vec3 up=vec3(-vF.x*sin(el),cos(el),-vF.z*sin(el));vec2 p=position.xy*vec2(${f(WIDE)},${f(TALL)});
 vec3 w=mid+vA*p.x*wide+vec3(up.x*wide,up.y*tall,up.z*wide)*p.y+normalize(V)*wide*.14;float r=fract(vR*7.13),side=r<.5?-1.:1.,u=(floor(fract(vR*13.7)*${COLS}.)+.5+position.x*side)/${COLS}.;
 vec2 v=position.y*cos(vec2(a,b))/cos(el);vU=vec4(u,(i+.5+v.x)/3.,u,(i+1.5+v.y)/3.);vK=vec3((e-a)/(b-a),side,wide);vP=w;
 vT=distance(P.xz,uEye.xz);if(vT<uSpan.x-uSpan.z){gl_Position=vec4(2.,2.,2.,1.);return;}vT=smoothstep(uSpan.x-uSpan.z,uSpan.x+uSpan.z,vT);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
export const card = n => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); return g; };
/** Takes the pictures. `make(out, kind)`: paint for the near tree that gives, 0: shade, a little snow, all its snow; 1: which way it faces, how open, wood */
export function shoot(gl, shape, make, cell) {
  const w = cell, h = Math.round(cell * TALL / WIDE), scene = new Scene(), cam = new OrthographicCamera(-WIDE / 2, WIDE / 2, TALL / 2, -TALL / 2, .1, 8), mid = new Vector3(), g = shape.clone(); g.setAttribute('aW', new InstancedBufferAttribute(new Float32Array([1]), 1)); const m = new InstancedMesh(g, null, 1); m.frustumCulled = false; scene.add(m);
  const old = gl.getRenderTarget(), auto = gl.autoClear, from = gl.getClearColor(mid.clone()), alpha = gl.getClearAlpha(); gl.autoClear = false;
  const out = [0, 1].map(k => {
    const t = new WebGLRenderTarget(w * COLS, h * 3, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }); t.texture.anisotropy = 2; gl.setClearColor(0, 0); gl.setRenderTarget(t); gl.clear(); m.material = make(k);
    for (let j = 0; j < 3; j++) for (let i = 0; i < COLS; i++) { const x = i * 3.1, z = i * 1.7, a = i * 2.1 + .4, c = Math.cos(ROWS[j]); m.instanceMatrix.array.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1]); m.instanceMatrix.needsUpdate = true; mid.set(x, .5, z); cam.position.set(x + Math.sin(a) * c * 4, .5 + Math.sin(ROWS[j]) * 4, z + Math.cos(a) * c * 4); cam.lookAt(mid); t.viewport.set(i * w, j * h, w, h); t.scissor.set(i * w, j * h, w, h); t.scissorTest = true; gl.setRenderTarget(t); gl.render(scene, cam); }
    m.material.dispose(); return t.texture;
  });
  gl.setClearColor(from, alpha); gl.autoClear = auto; gl.setRenderTarget(old); g.dispose(); return out;
}
/** Two sprays of bare twigs side by side, white on black */
export function twigs(n = 512) {
  const c = document.createElement('canvas'); c.width = n * 2; c.height = n; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, n * 2, n); x.strokeStyle = '#fff'; x.lineCap = 'round'; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grow = (a, b, way, len, wide, deep, k) => {
    let p = a, q = b, d = way; const parts = 5; for (let i = 0; i < parts; i++) {
      d += (r() - .5) * .20 - d * .05; const u = p + Math.sin(d) * len / parts, v = q - Math.cos(d) * len / parts, W = wide * (1 - .7 * i / parts); if (u < k * n + 4 || u > (k + 1) * n - 4 || v < 4) return; x.lineWidth = Math.max(W, n / 420); x.beginPath(); x.moveTo(p, q); x.lineTo(u, v); x.stroke(); p = u; q = v;
      if (deep > 0 && i < parts - 1) grow(p, q, d + (i % 2 ? 1 : -1) * (.34 + .26 * r()), len * (.62 - .07 * i) * (.8 + .4 * r()), W * .5, deep - 1, k);
    }
  };
  for (const k of [0, 1]) for (const [d, l] of [[.05, .92], [-.50, .72], [.48, .74]]) grow((k + .5) * n, n - 1, d + (r() - .5) * .1, n * l, n / 64, 2, k);
  const t = new CanvasTexture(c); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; return t;
}
