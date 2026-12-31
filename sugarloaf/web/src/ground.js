// Terrain in squares: 1 m detail at your feet, 256 m on the horizon, each level melting into the next.
import { BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, ShaderMaterial, Sphere, Vector3 } from 'three';
import { N, POINT } from './core.js';
import { GLSL, U } from './light.js';

const TOP = 8192, LEVELS = 9, REACH = 2.4, V = (N + 1) ** 2 + 4 * (N + 1);
// Far ground sinks away as the Earth curves
const VERT = `attribute vec4 aN;attribute vec3 aC;attribute vec2 aT;uniform vec2 uReach;varying vec3 vP;varying vec4 vN;varying vec2 vG,vT;
void main(){vec4 w=modelMatrix*vec4(position,1.);float d=distance(w.xz,cameraPosition.xz);w.y+=(aC.x-position.y)*smoothstep(uReach.x,uReach.y,d)-d*d*6.8e-8;vP=w.xyz;vN=aN;vG=aC.yz;vT=aT;gl_Position=projectionMatrix*viewMatrix*w;}`;
/** What the ground is made of. Shared with anything built out of it. */
export const SURFACE = `uniform vec4 uRider,uOthers[5],uShadeAt,uGrove;uniform vec3 uRiderUp;uniform sampler2D uShade,uCover[3];
// Shadow of the rider: how close the way to the light passes to a few points on the body
float shade(vec3 at){if(uSun.y<.02)return 1.;float s=1.;vec3 a=uRider.xyz-at;if(dot(a,a)<900.)for(int i=0;i<4;i++){vec3 q=a+uRiderUp*(.08+.5*float(i));float t=max(dot(q,uSun),0.);vec3 r=q-uSun*t;if(i==0)r*=.62;s*=smoothstep(.12,.34+t*.045,length(r));}
 for(int i=0;i<5;i++){vec3 q=uOthers[i].xyz-at+vec3(0.,.8,0.);if(dot(q,q)>400.)continue;float t=max(dot(q,uSun),0.);vec3 r=q-uSun*t;r.y*=.45;s*=smoothstep(.10,.55+t*.05,length(r));}
 vec2 q=(at.xz-uShadeAt.xy)/uShadeAt.z+.5;vec2 b=min(q,1.-q);float k=smoothstep(0.,.08,min(b.x,b.y));return s*(1.-k*texture2D(uShade,q).r*uShadeAt.w);}
float fbr(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.62,1.18,-1.18,1.62)*p+17.3;a*=.5;}return s;}
// Metres right of the middle of the nearest trail, and along it, where that is known
vec2 groom=vec2(1e6,0.);
// As measured: how wooded, how evergreen, road, lake
vec4 cover(vec2 p){vec2 a=(p-vec2(-2304.,-4512.))/3.,b=(p+9216.)/16.,c=(p+34560.)/64.;float ia=min(min(a.x,1759.-a.x),min(a.y,1759.-a.y)),ib=min(min(b.x,1152.-b.x),min(b.y,1152.-b.y));vec4 f=texture2D(uCover[2],(c+.5)/1081.),m=texture2D(uCover[1],(b+.5)/1153.),n=texture2D(uCover[0],(a+.5)/1760.);return mix(mix(f,m,smoothstep(0.,20.,ib)),n,smoothstep(0.,20.,ia));}
// n: rough normal, k: light from the terrain, how groomed, how snowy, how much ice (or, below nothing, bare rock)
vec3 surface(vec3 P,vec3 n0,vec4 k,float dist,vec3 e){vec2 p=P.xz;float near=exp(-dist/42.),mid=exp(-dist/260.);vec4 cov=vec4(0.);float wood=0.;
 if(dist>90.){cov=cover(p);wood=smoothstep(.70,.97,distance(p,uGrove.xy)/uGrove.z);float far=smoothstep(150.,400.,dist);k.z=mix(k.z,1.-cov.b*.8,far);k.w=mix(k.w,cov.a,far*step(0.,k.w));}
 bool known=groom.x<9e5;vec2 t=known?groom:p;float rock_=max(-k.w,0.);k.w=max(k.w,0.);
 float w=smoothstep(.34,.66,k.z+((vn(p*.42)-.5)*.62+(vn(p*2.3)-.5)*.34)*step(.001,k.z)*step(k.z,.999));
 vec2 lump=vec2(vn(p*.9+7.)-vn(p*.9+vec2(7.35,7.)),vn(p*.9+7.)-vn(p*.9+vec2(7.,7.35)));
 vec2 g=lump*.80*mid*(1.-.72*k.y)+vec2(vn(p*.21+3.)-vn(p*.21+vec2(3.3,3.)),vn(p*.21+3.)-vn(p*.21+vec2(3.,3.3)))*.55*(1.-.78*k.y)*exp(-dist/700.)+vec2(vn(p*4.3)-vn(p*4.3+vec2(.4,0.)),vn(p*4.3)-vn(p*4.3+vec2(0.,.4)))*.34*near*(1.-.6*k.y);
 // Which way is across the trail, on the ground
 vec2 gx=vec2(1.,0.);if(known){vec2 a=vec2(dFdx(P.x),dFdx(P.z)),b=vec2(dFdy(P.x),dFdy(P.z));float de=a.x*b.y-a.y*b.x;gx=vec2(dFdx(t.x)*b.y-dFdy(t.x)*a.y,dFdy(t.x)*a.x-dFdx(t.x)*b.x)/(abs(de)<1e-9?1e-9:de);gx/=max(length(gx),1.);}
 float cord=t.x*26.,cw=fwidth(cord);g+=gx*cos(cord)*.20*k.y*smoothstep(1.7,.4,cw)*near*w;
 // Seams where one pass of the groomer meets the next
 float pass=abs(fract(t.x/5.6)-.5)*5.6;g+=gx*(smoothstep(.14,.0,abs(pass-2.72))-.5*smoothstep(.10,.0,abs(pass-2.55)))*.26*k.y*exp(-dist/90.)*w*(known?1.:0.);
 // Where others have been: one winding line to each strip of slope, fading in and out
 float past=0.;if(dist<150.){float c=floor(t.x/5.),r=hash(vec2(c,3.)),q=(fract(t.x/5.)-.5)*5.-sin(t.y*(.055+.07*r)+r*40.)*(1.+1.1*r)-sin(t.y*.021+r*9.)*.8,fw=fwidth(q);past=smoothstep(.17+fw,.07,abs(q))*smoothstep(.38,.56,vn(vec2(c*7.3,t.y*.011)))*(.30+.70*k.y)*min(1.,.12/max(fw,.02))*exp(-dist/70.)*(1.-k.w);g+=gx*past*clamp(q*9.,-1.,1.)*.55;}
 float far=smoothstep(60.,260.,dist),crag=0.;
 // Ribs, gullies and ledges too fine for the terrain's own shape
 if(far>0.){vec2 q=p*.021;float c0=fbr(q),c1=fbr(q+vec2(.12,0.)),c2=fbr(q+vec2(0.,.12));crag=c0-.47;g+=vec2(c0-c1,c0-c2)*far*(1.-k.y)*mix(.5,3.6,smoothstep(.90,.62,n0.y));}
 vec3 n=normalize(n0+vec3(g.x,0.,g.y));
 float ledge=mix((vn(p*.11)-.5)*.16+(vn(p*.6)-.5)*.10,crag*.40+(vn(p*.16+P.y*.05)-.5)*.10,far);float steep=max(smoothstep(.66,.52,n0.y+ledge),smoothstep(.30,.62,rock_*.9+ledge*1.6-.20*smoothstep(.80,.98,n0.y)))*(1.-.55*smoothstep(.45,.7,vn(p*.5+3.)));
 float a=mix(mix(.5,vn(p*.13+P.y*.09),.8),vn(p*1.7),exp(-dist/220.)),b=mix(.5,vn(p*6.),exp(-dist/70.)),f=vn(p*.07);float ndl=dot(n,uSun),sh=k.x*shade(P),lit=max(ndl,0.)*sh;vec3 lp=lamp(P,n);
 vec3 rock=mix(vec3(.085,.085,.095),vec3(.27,.26,.25),a*.6+b*.4)*(.86+.30*vn(vec2(P.y*.31+f*4.,f*9.)));rock=mix(rock,vec3(.20,.22,.13),smoothstep(.62,.80,vn(p*1.3+9.))*.45);
 vec3 h=normalize(uSun-e);float spec=pow(max(dot(n,h),0.),38.)*.16*sh;
 // A cleared road: tar whitened by salt, with packed snow left between the wheel lines
 vec3 ground=vec3(0.);if(w<.999){float left=smoothstep(.46,.72,vn(p*.33)*.6+vn(p*1.7)*.4);vec3 tar=mix(vec3(.105,.105,.112),vec3(.26,.262,.27),a*.5+vn(p*19.)*.25*near+.25*f);tar=mix(tar,vec3(.70,.715,.73),left*.75);ground=tar*(uKey*lit+uAmb*(.70+.30*n.y)+lp)+uKey*spec*.5;}
 // Light enters snow and comes out again a little further on, bluer
 float wrap=max((ndl+.32)/1.32,0.)*mix(.35,1.,sh);
 vec3 toward=normalize(vec3(uSun.x,.25,uSun.z)+1e-4);vec3 snow=vec3(.93,.945,.96)*(uKey*(lit*.80+wrap*.17)+uAmb*(.66+.26*n.y+.42*dot(n,toward))*(.80+.20*sh)+lp)+uB*.05*(1.-sh);
 snow+=uKey*spec;
 // Crystals facing just the right way
 if(dist<55.){vec2 c=floor(p*34.);float r=hash(c),tw=fract(r*37.+dot(e,vec3(19.,31.,23.))*(.6+r));vec2 q=fract(p*34.)-.5;float gl=step(.972,r)*smoothstep(.93,1.,tw)*smoothstep(.4,.05,length(q))*2.2*exp(-dist/20.);snow+=(uKey*sh+lp*1.2)*gl;}
 float iced=k.w*w;
 if(iced>.01){vec3 m=normalize(n0+vec3(lump.x,0.,lump.y)*.10),r=reflect(e,m);float cr=smoothstep(.030,.0,abs(vn(p*.30+vn(p*.9)*.5)-.5))+.6*smoothstep(.025,.0,abs(vn(p*.85+4.)-.5));float fr=.06+.72*pow(1.-max(dot(m,-e),0.),4.);vec3 ice=mix(vec3(.13,.31,.40),vec3(.42,.62,.70),a*.45+f*.4)+cr*.30*mid;ice=ice*(uKey*lit*.75+uAmb*.95+lp)*(1.-fr)+skyBase(normalize(vec3(r.x,abs(r.y)+.02,r.z)))*fr+uKey*pow(max(dot(r,uSun),0.),220.)*2.*sh;float dust=smoothstep(.30,.60,vn(p*.22+3.)*.7+vn(p*1.3)*.3+.10);snow=mix(snow,ice,iced*(1.-dust*.92)*exp(-dist/900.));}
 vec3 c=mix(ground,snow,w)*(1.-.13*past);c=mix(c,rock*(uKey*lit+uAmb*1.1+lp),steep*(1.-k.y));
 // Forest too far away to be drawn tree by tree: dark spruce, and bare birch and maple with the snow showing through
 if(wood>.01&&cov.r>.02){float fine=exp(-dist/1500.),cr=vn(p*.21)*.5+vn(p*.47+5.)*.5,big=vn(p*.055+2.)*.6+vn(p*.016+9.)*.4,up=P.y+dist*dist*6.8e-8,high=smoothstep(960.,1230.,up);cr=mix(.5,cr,fine);cr=clamp((cr-.5)*1.7+(big-.5)*.9*exp(-dist/6000.)+.5,0.,1.);float den=smoothstep(.10,.62,cov.r+(cr-.5)*.5*fine),fir=smoothstep(.30,.70,max(cov.g,high)+(vn(p*.034+8.)-.5)*.30+(vn(p*.15)-.5)*.34*fine);
  float side=max(ndl*.55+.45,0.)*mix(.4,1.,sh);vec3 l=uKey*side*.92+uAmb*.86;vec3 fc=mix(vec3(.010,.020,.016),vec3(.070,.100,.070),cr);fc=mix(fc,vec3(.66,.69,.73),(.09+.10*cr)+high*(.42+.34*cr));vec3 bc=mix(vec3(.058,.047,.044),vec3(.195,.165,.155),cr);
  c=mix(c,fc*l,den*fir*wood*.96);c=mix(c,bc*l,den*(1.-fir)*wood*(.72+.6*(1.-n0.y)));}
 return c;}
`;
const FRAG = `precision highp float;varying vec3 vP;varying vec4 vN;varying vec2 vG,vT;${GLSL}${SURFACE}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);vec3 n=vec3(vN.x,0.,vN.y);n.y=sqrt(max(1.-dot(n,n),.01));groom=vT;gl_FragColor=vec4(show(air(surface(vP,n,vec4(vN.z,vN.w,vG),dist,v/dist),v,dist)),1.);}`;
/** The measured cover as pictures the ground can look things up in */
function covers(core) {
  U.uCover.value = core.cover.map(g => { const a = new Uint8Array(g.n * g.n * 4); for (let i = 0; i < g.n * g.n; i++) { const w = g.wood[i]; a[i * 4] = (w >> 4) * 17; a[i * 4 + 1] = (w & 15) * 17; a[i * 4 + 2] = g.kind?.[i] === 1 ? 255 : 0; a[i * 4 + 3] = g.kind ? g.kind[i] === 2 ? 255 : 0 : g.lake[i] ? 255 : 0; }
    const t = new DataTexture(a, g.n, g.n, RGBAFormat); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; });
}

const index = (() => {
  const W = N + 1, a = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * W + i; (i + j) & 1 ? a.push(k, k + W, k + 1, k + 1, k + W, k + W + 1) : a.push(k, k + W, k + W + 1, k, k + W + 1, k + 1); }
  // Skirts hang from each edge so neighbours of different detail never show a gap
  const edge = [i => i, i => i * W + N, i => N * W + N - i, i => (N - i) * W];
  edge.forEach((e, s) => { for (let i = 0; i < N; i++) { const t = W * W + s * W + i; a.push(e(i), e(i + 1), t, e(i + 1), t + 1, t); } });
  return { edge, tri: new BufferAttribute(new Uint16Array(a), 1) };
})();

export class Ground extends Group {
  constructor(core) {
    super(); covers(core); this.core = core; this.tiles = new Map(); this.sun = new Vector3(); this.age = 0;
    this.mats = Array.from({ length: LEVELS }, (_, l) => { const r = (TOP >> l) * REACH; return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uReach: { value: { x: r * .72, y: l ? r * .98 : 1e9 } } } }); });
  }
  reset() { for (const t of this.tiles.values()) this.drop(t); this.tiles.clear(); }
  drop(t) { this.remove(t.mesh); t.mesh.geometry.dispose(); }
  make(l, i, j, old) {
    const size = TOP >> l, step = size / N, x0 = i * size, z0 = j * size, p = this.core.tile(x0, z0, size, this.sun), W = N + 1;
    const pos = new Float32Array(V * 3), nor = new Float32Array(V * 4), co = new Float32Array(V * 3), tr = new Float32Array(V * 2); let lo = 1e9, hi = -1e9;
    const put = (k, a, b, drop) => { const q = (b * W + a) * POINT, y = p[q]; pos[k * 3] = a * step; pos[k * 3 + 1] = y - drop; pos[k * 3 + 2] = b * step; co[k * 3] = p[q + 1] - drop; co[k * 3 + 1] = p[q + 6]; co[k * 3 + 2] = p[q + 7]; tr[k * 2] = p[q + 8]; tr[k * 2 + 1] = p[q + 9]; nor.set([p[q + 2], p[q + 3], p[q + 4], p[q + 5]], k * 4); if (y < lo) lo = y; if (y > hi) hi = y; };
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) put(b * W + a, a, b, 0);
    index.edge.forEach((e, s) => { for (let k = 0; k < W; k++) { const c = e(k); put(W * W + s * W + k, c % W, c / W | 0, step * 1.5); } });
    const g = new BufferGeometry(); g.setIndex(index.tri); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aN', new BufferAttribute(nor, 4)); g.setAttribute('aC', new BufferAttribute(co, 3)); g.setAttribute('aT', new BufferAttribute(tr, 2));
    g.boundingSphere = new Sphere(new Vector3(size / 2, (lo + hi) / 2, size / 2), Math.hypot(size * .71, (hi - lo) / 2 + step * 2));
    if (old) { old.mesh.geometry.dispose(); old.mesh.geometry = g; old.sun = this.sun.clone(); return old; }
    const mesh = new Mesh(g, this.mats[l]); mesh.position.set(x0, 0, z0); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.visible = false; this.add(mesh); return { mesh, sun: this.sun.clone(), used: 0 };
  }
  /** Finish the ground here before it is seen, or the rider would stand in a coarser version of it */
  fill(cam, sun, ms = 140) { const t = performance.now(); do this.update(cam, sun, 12); while (this.wanted && performance.now() - t < ms); }
  /** Choose squares for this viewpoint, making new ones for at most `ms`. Returns how many are still wanted. */
  update(cam, sun, ms = 2.5) {
    this.sun.copy(sun); this.age++; const want = [], show = [], key = (l, i, j) => l * 1e8 + (i + 4000) * 1e4 + j + 4000;
    const near = (l, i, j) => { const s = TOP >> l, dx = Math.max(i * s - cam.x, 0, cam.x - (i + 1) * s), dz = Math.max(j * s - cam.z, 0, cam.z - (j + 1) * s); return Math.hypot(dx, dz); };
    const have = (l, i, j) => { const t = this.tiles.get(key(l, i, j)); if (t) t.used = this.age; return t; };
    const visit = (l, i, j) => {
      const t = have(l, i, j); if (!t) { want.push([l - 100 + near(l, i, j) * 1e-5, l, i, j]); return; }
      if (l < LEVELS - 1 && near(l, i, j) < (TOP >> (l + 1)) * REACH) {
        const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [l + 1, i * 2 + a, j * 2 + b]), missing = kids.filter(k => !have(...k));
        if (!missing.length) return kids.forEach(k => visit(...k)); missing.forEach(k => want.push([near(...k) / (TOP >> k[0]), ...k]));
      }
      show.push(t);
    };
    for (let j = -4; j < 4; j++) for (let i = -4; i < 4; i++) visit(0, i, j);
    for (const t of this.tiles.values()) t.mesh.visible = false; for (const t of show) t.mesh.visible = true;
    this.wanted = want.length; want.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let made = 0;
    for (const [, l, i, j] of want) { if (made && performance.now() - t0 > ms) break; const t = this.make(l, i, j); t.used = this.age; this.tiles.set(key(l, i, j), t); made++; }
    if (!want.length) for (const [k, t] of this.tiles) if (t.sun.dot(this.sun) < .99996) { const l = Math.floor(k / 1e8), r = k - l * 1e8; this.make(l, Math.floor(r / 1e4) - 4000, r % 1e4 - 4000, t); break; } // follow the Sun, a square at a time
    if (this.tiles.size > 760) for (const [k, t] of this.tiles) if (this.age - t.used > 240) { this.drop(t); this.tiles.delete(k); }
    return want.length - made;
  }
}
