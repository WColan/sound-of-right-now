// Terrain in squares: 1 m detail at your feet, 256 m on the horizon, each level melting into the next.
import { BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, ShaderMaterial, Sphere, Vector3 } from 'three';
import { N, POINT } from './core.js';
import { GLSL, LEAN, U } from './light.js';
import { Paths } from './paths.js';

/** Added to the metres along a Nordic trail, to tell it from the others */
export const NORDIC = 1e5;
const TOP = 8192, LEVELS = 9, REACH = LEAN ? 1.9 : 2.4, V = (N + 1) ** 2 + 4 * (N + 1);
// Far ground sinks away as the Earth curves
const VERT = `attribute vec4 aN;attribute vec3 aC;attribute vec2 aT;uniform vec2 uReach;varying vec3 vP;varying vec4 vN;varying vec2 vG,vT;
void main(){vec4 w=modelMatrix*vec4(position,1.);float d=distance(w.xz,cameraPosition.xz);w.y+=(aC.x-position.y)*smoothstep(uReach.x,uReach.y,d)-d*d*6.8e-8;vP=w.xyz;vN=aN;vG=aC.yz;vT=aT;gl_Position=projectionMatrix*viewMatrix*w;}`;
/** How much snow the trees hold, by height in metres: the ones drawn singly, and the forest painted on the ground beyond them */
export const LADEN = { from: 780, to: 1180, least: .68 };
/** What the ground is made of. Shared with anything built out of it. */
export const SURFACE = `uniform vec4 uPack,uGrove;uniform sampler2D uCover[3];
float laden(float y){return mix(${LADEN.least.toFixed(2)},1.,smoothstep(${LADEN.from}.,${LADEN.to}.,y));}
float shade(vec3 at){return sunlit(at,.07);}
float fbr(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vm(p);p=mat2(1.62,1.18,-1.18,1.62)*p+17.3;a*=.5;}return s;}
// Metres right of the middle of the nearest trail, and along it, where that is known
vec2 groom=vec2(1e6,0.);
// As measured: how wooded, how evergreen, road, lake
vec4 cover(vec2 p){vec2 a=(p-vec2(-2304.,-5856.))/3.,b=(p+9216.)/16.,c=(p+34560.)/64.;float ia=min(min(a.x,2207.-a.x),min(a.y,2207.-a.y)),ib=min(min(b.x,1152.-b.x),min(b.y,1152.-b.y));vec4 f=texture2D(uCover[2],(c+.5)/1081.),m=texture2D(uCover[1],(b+.5)/1153.),n=texture2D(uCover[0],(a+.5)/2208.);return mix(mix(f,m,smoothstep(0.,20.,ib)),n,smoothstep(0.,20.,ia));}
// n: rough normal, k: light from the terrain, how groomed, how snowy, how much ice (or, below nothing, bare rock)
vec3 surface(vec3 P,vec3 n0,vec4 k,float dist,vec3 e){vec2 p=P.xz;float near=exp(-dist/42.),mid=exp(-dist/260.);vec4 cov=vec4(0.);float wood=0.;
 if(dist>90.){cov=cover(p);wood=smoothstep(.70,.97,distance(p,uGrove.xy)/uGrove.z);float far=smoothstep(150.,400.,dist);k.z=mix(k.z,1.-cov.b*.8,far);k.w=mix(k.w,cov.a,far*step(0.,k.w));}
 bool known=groom.x<9e5;vec2 t=known?groom:p;bool nordic=known&&t.y>${NORDIC / 2}.;if(nordic)t.y-=${NORDIC}.;float rock_=max(-k.w,0.);k.w=max(k.w,0.);
 float w=smoothstep(.34,.66,k.z+((vm(p*.42)-.5)*.62+(vm(p*2.3)-.5)*.34)*step(.001,k.z)*step(k.z,.999));
 float rough=1.-.85*k.y,wide=exp(-dist/700.);mat2 turn=mat2(.8,.6,-.6,.8);
 // Drifts, then lumps, then the crust and grain that only show close by
 vec2 lump=vd(p*.9+7.)*.35;vec2 g=-(vd(p*.23+3.)*.10*wide+turn*vd(turn*p*.61)*.085*exp(-dist/420.)+vd(p*1.55+11.)*.075*mid)*rough;
 // Ridges the wind has cut, along the way it blows
 {vec2 q=vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)*vec2(.55,2.3);q.y+=vm(q*.5)*2.2;float where=smoothstep(.42,.70,vm(p*.07+31.));g-=vd(q).y*vec2(-.6,.8)*.19*where*rough*exp(-dist/130.);}
 if(dist<70.){float fine=exp(-dist/13.);g-=(turn*vd(turn*p*5.7)*.075+vd(p*17.)*.055+vd(p*61.)*.05)*(fine*.75+.25)*(1.-.45*k.y);}
 // Which way is across the trail, on the ground
 vec2 gx=vec2(1.,0.);float even=1.;if(known){vec2 a=vec2(dFdx(P.x),dFdx(P.z)),b=vec2(dFdy(P.x),dFdy(P.z));float de=a.x*b.y-a.y*b.x;gx=vec2(dFdx(t.x)*b.y-dFdy(t.x)*a.y,dFdy(t.x)*a.x-dFdx(t.x)*b.x)/(abs(de)<1e-9?1e-9:de);float r=length(gx);even=smoothstep(.55,.8,r)*smoothstep(1.45,1.15,r);gx/=max(r,1.);} // between two trails the distance jumps from one to the other, and nothing is combed
 float combed=k.y*even*(1.-smoothstep(.015,.09,uPack.x)),cord=t.x*26.,cw=fwidth(cord);g+=gx*cos(cord)*.155*combed*smoothstep(1.7,.4,cw)*near*w*(nordic?smoothstep(1.75,1.55,abs(t.x)):1.);
 // Seams where one pass of the groomer meets the next
 float pass=abs(fract(t.x/5.6)-.5)*5.6;g+=gx*(smoothstep(.14,.0,abs(pass-2.72))-.5*smoothstep(.10,.0,abs(pass-2.55)))*.26*combed*exp(-dist/90.)*w*(known&&!nordic?1.:0.);
 // A Nordic trail: the skate lane down the middle, a classic track each side of it, two grooves a ski apart, and a low ridge where the groomer's edge stops.
 // Fresh snow softens the tracks but never quite fills them, and they are seen much further off than the corduroy, so the way on stays plain.
 float track=0.;if(nordic&&dist<140.){float u=abs(t.x),fw=max(fwidth(t.x),.004),keep=k.y*even*w*(1.-.45*smoothstep(.02,.12,uPack.x)),see=exp(-dist/75.);
  for(int m=0;m<2;m++){float q=u-2.25-(float(m)*2.-1.)*.11,gr=smoothstep(.065+fw,.03,abs(q));track+=gr*min(1.,.05/fw);g+=gx*sign(t.x)*clamp(q*22.,-1.,1.)*gr*.5*keep*see;}
  float lip=u-3.05;g-=gx*sign(t.x)*clamp(lip*5.,-1.,1.)*smoothstep(.35,.1,abs(lip))*.22*keep*see;track*=keep*see;}
 // Where others have been: one winding line to each strip of slope, fading in and out
 float past=0.;if(dist<150.){float c=floor(t.x/5.),r=hash(vec2(c,3.)),q=(fract(t.x/5.)-.5)*5.-sin(t.y*(.055+.07*r)+r*40.)*(1.+1.1*r)-sin(t.y*.021+r*9.)*.8,fw=fwidth(q);past=smoothstep(.17+fw,.07,abs(q))*smoothstep(.38,.56,vn(vec2(c*7.3,t.y*.011)))*(.30+.70*k.y)*min(1.,.12/max(fw,.02))*exp(-dist/70.)*(1.-k.w)*even;g+=gx*past*clamp(q*9.,-1.,1.)*.55;}
 float far=smoothstep(60.,260.,dist),crag=0.;
 // Ribs, gullies and ledges too fine for the terrain's own shape
 if(far>0.){vec2 q=p*.021;float c0=fbr(q),c1=fbr(q+vec2(.12,0.)),c2=fbr(q+vec2(0.,.12));crag=c0-.47;g+=vec2(c0-c1,c0-c2)*far*(1.-k.y)*mix(.5,3.6,smoothstep(.90,.62,n0.y));}
 vec3 n=normalize(n0+vec3(g.x,0.,g.y));
 float ledge=mix((vm(p*.11)-.5)*.16+(vm(p*.6)-.5)*.10,crag*.40+(vm(p*.16+P.y*.05)-.5)*.10,far);float steep=max(smoothstep(.66,.52,n0.y+ledge),smoothstep(.30,.62,rock_*.9+ledge*1.6-.20*smoothstep(.80,.98,n0.y)))*(1.-.55*smoothstep(.45,.7,vm(p*.5+3.)));
 float a=mix(mix(.5,vm(p*.13+P.y*.09),.8),vm(p*1.7),exp(-dist/220.)),f=vm(p*.07);float ndl=dot(n,uSun),sh=k.x*shade(P),lit=max(ndl,0.)*sh;vec3 lp=lamp(P,n);
 vec3 h=normalize(uSun-e);float spec=pow(max(dot(n,h),0.),38.)*.16*sh;
 // A cleared road: tar whitened by salt, with packed snow left between the wheel lines
 vec3 ground=vec3(0.);if(w<.999){float left=smoothstep(.46,.72,vm(p*.33)*.6+vm(p*1.7)*.4);vec3 tar=mix(vec3(.105,.105,.112),vec3(.26,.262,.27),a*.5+vm(p*19.)*.25*near+.25*f);tar=mix(tar,vec3(.70,.715,.73),left*.75);ground=tar*(uKey*lit+uAmb*(.70+.30*n.y)+lp)+uKey*spec*.5;}
 // Light enters snow and comes out again a little further on, bluer
 float wrap=max((ndl+.32)/1.32,0.)*mix(.35,1.,sh);
 vec3 toward=normalize(vec3(uSun.x,.25,uSun.z)+1e-4);vec3 snow=vec3(.93,.945,.96)*(uKey*(lit*.80+wrap*.17)+uAmb*(.66+.26*n.y+.42*dot(n,toward))*(.80+.20*sh)+lp)+uB*.05*(1.-sh);
 snow+=uKey*spec*(1.+3.5*uPack.y)*(1.-.6*smoothstep(.05,.25,uPack.w));
 // Hard snow has a blue glaze in patches where the edges have worn it. Wet snow is greyer.
 float glaze=uPack.y*smoothstep(.40,.72,vm(p*.19+5.)*.65+vm(p*.9)*.35)*(.35+.65*k.y);snow=mix(snow,snow*vec3(.74,.87,.98)+skyBase(reflect(e,vec3(0.,1.,0.)))*.10,glaze*exp(-dist/500.));snow*=1.-.10*uPack.z;
 // Crystals facing just the right way
 if(dist<55.){vec2 c=floor(p*34.);float r=hash(c),tw=fract(r*37.+dot(e,vec3(19.,31.,23.))*(.6+r));vec2 q=fract(p*34.)-.5;float gl=step(.972,r)*smoothstep(.93,1.,tw)*smoothstep(.4,.05,length(q))*2.2*exp(-dist/20.);snow+=(uKey*sh+lp*1.2)*gl;}
 float iced=k.w*w;
 if(iced>.01){vec3 m=normalize(n0+vec3(lump.x,0.,lump.y)*.10),r=reflect(e,m);float cr=smoothstep(.030,.0,abs(vm(p*.30+vm(p*.9)*.5)-.5))+.6*smoothstep(.025,.0,abs(vm(p*.85+4.)-.5));float fr=.06+.72*pow(1.-max(dot(m,-e),0.),4.);vec3 ice=mix(vec3(.13,.31,.40),vec3(.42,.62,.70),a*.45+f*.4)+cr*.30*mid;ice=ice*(uKey*lit*.75+uAmb*.95+lp)*(1.-fr)+skyBase(normalize(vec3(r.x,abs(r.y)+.02,r.z)))*fr+uKey*pow(max(dot(r,uSun),0.),220.)*2.*sh;float dust=smoothstep(.30,.60,vm(p*.22+3.)*.7+vm(p*1.3)*.3+.10);snow=mix(snow,ice,iced*(1.-dust*.92)*exp(-dist/900.));}
 vec3 c=mix(ground,snow,w)*(1.-.13*past)*(1.-.24*track);float bare=steep*(1.-k.y);
 if(bare>.002){float b=mix(.5,vm(p*6.),exp(-dist/70.));vec3 rock=mix(vec3(.085,.085,.095),vec3(.27,.26,.25),a*.6+b*.4)*(.86+.30*vm(vec2(P.y*.31+f*4.,f*9.)));rock=mix(rock,vec3(.20,.22,.13),smoothstep(.62,.80,vm(p*1.3+9.))*.45);c=mix(c,rock*(uKey*lit+uAmb*1.1+lp),bare);}
 // Forest too far away to be drawn tree by tree: dark spruce, and bare birch and maple with the snow showing through
 if(wood>.01&&cov.r>.02){float fine=exp(-dist/1500.),cr=vm(p*.21)*.5+vm(p*.47+5.)*.5,big=vm(p*.055+2.)*.6+vm(p*.016+9.)*.4,up=P.y+dist*dist*6.8e-8,high=smoothstep(960.,1230.,up);cr=mix(.5,cr,fine);cr=clamp((cr-.5)*1.7+(big-.5)*.9*exp(-dist/6000.)+.5,0.,1.);float den=smoothstep(.10,.62,cov.r+(cr-.5)*.5*fine),fir=smoothstep(.30,.70,max(cov.g,high)+(vm(p*.034+8.)-.5)*.30+(vm(p*.15)-.5)*.34*fine);
  // Lit as standing trees are, by the side of them that is seen, and as white as the nearest ones at the same height
  float load=laden(up),ts=mix(.60,1.,sh),white=clamp(smoothstep(.34,1.06,load)*(.62+.50*cr),0.,.88);vec3 tn=normalize(vec3(-e.x,.55,-e.z)),sn=normalize(tn+vec3(0.,.5,0.));float td=dot(tn,uSun),sd=dot(sn,uSun);
  vec3 tl=uKey*(max(td*.70+.30,0.)+.5*pow(max(dot(e,uSun),0.),4.))*ts+uAmb*.80+bounce(tn)*.7,sl=vec3(.93,.945,.96)*(uKey*max(sd*.68+.24,0.)*ts+uAmb*.80+bounce(sn)*.28);
  vec3 fc=mix(mix(vec3(.010,.024,.016),vec3(.040,.072,.036),cr)*tl,sl*(.70+.30*cr),white),bc=mix(mix(vec3(.070,.058,.053),vec3(.160,.135,.124),cr)*tl,sl*.85,load*(.16+.22*cr));
  c=mix(c,fc,den*fir*wood*.96);c=mix(c,bc,den*(1.-fir)*wood*min(.96,.66+.6*(1.-n0.y)));}
 return c;}
`;
const FRAG = `precision highp float;uniform float uMag;varying vec3 vP;varying vec4 vN;varying vec2 vG,vT;${GLSL}${SURFACE}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);vec3 n=vec3(vN.x,0.,vN.y);n.y=sqrt(max(1.-dot(n,n),.01));groom=vT;gl_FragColor=vec4(show(air(surface(vP,n,vec4(vN.z,vN.w,vG),dist*uMag,v/dist),v,dist)),1.);}`;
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
    // The Nordic trails, and the ground they cover with a little to spare
    this.paths = new Paths(core.map.paths); this.nordic = this.paths.pieces.reduce((b, o) => { for (const [x, z] of o.p) { b[0] = Math.min(b[0], x - 20); b[1] = Math.max(b[1], x + 20); b[2] = Math.min(b[2], z - 20); b[3] = Math.max(b[3], z + 20); } return b; }, [1e9, -1e9, 1e9, -1e9]);
    this.mag = { value: 1 }; this.lens = null; this.mats = Array.from({ length: LEVELS }, (_, l) => { const r = (TOP >> l) * REACH; return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uMag: this.mag, uReach: { value: { x: r * .72, y: l ? r * .98 : 1e9 } } } }); });
  }
  /** Through a telescope, far ground is drawn as if it were as near as it looks. `o`: which way it points and how much it takes in, or nothing. `fov`: of the camera now. */
  glass(o, fov) { const k = Math.tan(Math.PI / 360 * (o?.fov ?? 0)) / Math.tan(29 * Math.PI / 180); this.lens = o ? { dx: o.dx / Math.hypot(o.dx, o.dz), dz: o.dz / Math.hypot(o.dx, o.dz), k: Math.min(1, k), tan: Math.tan(Math.PI / 360 * o.fov) * Math.max(1, o.wide) * 1.15 } : null; this.mag.value = o ? Math.min(1, Math.tan(Math.PI / 360 * fov) / Math.tan(29 * Math.PI / 180)) : 1; this.mats.forEach((m, l) => { const r = (TOP >> l) * REACH / (o ? Math.min(1, k) : 1); m.uniforms.uReach.value.x = r * .72; m.uniforms.uReach.value.y = l ? r * .98 : 1e9; }); }
  reset() { for (const t of this.tiles.values()) this.drop(t); this.tiles.clear(); }
  drop(t) { this.remove(t.mesh); t.mesh.geometry.dispose(); }
  make(l, i, j, old) {
    const size = TOP >> l, step = size / N, x0 = i * size, z0 = j * size, p = this.core.tile(x0, z0, size, this.sun), W = N + 1;
    const pos = new Float32Array(V * 3), nor = new Float32Array(V * 4), co = new Float32Array(V * 3), tr = new Float32Array(V * 2); let lo = 1e9, hi = -1e9;
    this.comb(p, x0, z0, size, step);
    const put = (k, a, b, drop) => { const q = (b * W + a) * POINT, y = p[q]; pos[k * 3] = a * step; pos[k * 3 + 1] = y - drop; pos[k * 3 + 2] = b * step; co[k * 3] = p[q + 1] - drop; co[k * 3 + 1] = p[q + 6]; co[k * 3 + 2] = p[q + 7]; tr[k * 2] = p[q + 8]; tr[k * 2 + 1] = p[q + 9]; nor.set([p[q + 2], p[q + 3], p[q + 4], p[q + 5]], k * 4); if (y < lo) lo = y; if (y > hi) hi = y; };
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) put(b * W + a, a, b, 0);
    index.edge.forEach((e, s) => { for (let k = 0; k < W; k++) { const c = e(k); put(W * W + s * W + k, c % W, c / W | 0, step * 1.5); } });
    const g = new BufferGeometry(); g.setIndex(index.tri); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aN', new BufferAttribute(nor, 4)); g.setAttribute('aC', new BufferAttribute(co, 3)); g.setAttribute('aT', new BufferAttribute(tr, 2));
    g.boundingSphere = new Sphere(new Vector3(size / 2, (lo + hi) / 2, size / 2), Math.hypot(size * .71, (hi - lo) / 2 + step * 2));
    if (old) { old.mesh.geometry.dispose(); old.mesh.geometry = g; old.sun = this.sun.clone(); return old; }
    const mesh = new Mesh(g, this.mats[l]); mesh.position.set(x0, 0, z0); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.visible = false; mesh.renderOrder = 5; /* after what hides it */ this.add(mesh); return { mesh, sun: this.sun.clone(), used: 0 };
  }
  /**
   * Within 9 m of a Nordic trail, unless it is on one of the others, the ground is told how far right of its middle it is and how far along,
   * so that it is groomed as one: a skate lane down the middle and a classic track each side. `NORDIC` is added to the way along, so the ground knows which kind it is.
   */
  comb(p, x0, z0, size, step) {
    const b = this.nordic, W = N + 1; if (step > 4 || x0 > b[1] || x0 + size < b[0] || z0 > b[3] || z0 + size < b[2]) return;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const q = (j * W + i) * POINT, x = x0 + i * step, z = z0 + j * step, n = this.paths.near(x, z, 9); if (!n) continue; const a = Math.abs(p[q + 8]) > 9e5 ? null : this.core.near(x, z); if (!a || a.out > n.out + 1) { p[q + 8] = n.u; p[q + 9] = n.at + NORDIC; } }
  }
  /** Finish the ground here before it is seen, or the rider would stand in a coarser version of it */
  fill(cam, sun, ms = 140) { const t = performance.now(); do this.update(cam, sun, 12); while (this.wanted && performance.now() - t < ms); }
  /** Choose squares for this viewpoint, making new ones for at most `ms`. Returns how many are still wanted. */
  update(cam, sun, ms = 2.5) {
    this.sun.copy(sun); this.age++; const want = [], show = [], key = (l, i, j) => l * 1e8 + (i + 4000) * 1e4 + j + 4000;
    const near = (l, i, j) => { const s = TOP >> l, dx = Math.max(i * s - cam.x, 0, cam.x - (i + 1) * s), dz = Math.max(j * s - cam.z, 0, cam.z - (j + 1) * s); const d = Math.hypot(dx, dz), { lens } = this; if (!lens) return d; const x = (i + .5) * s - cam.x, z = (j + .5) * s - cam.z, a = x * lens.dx + z * lens.dz, r = s * .71; return a > -r && Math.abs(x * lens.dz - z * lens.dx) < Math.max(0, a + r) * lens.tan + r ? d * lens.k : d; };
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
    if (!want.length && this.age % 3 === 0) for (const [k, t] of this.tiles) if (t.sun.dot(this.sun) < .9998) { const l = Math.floor(k / 1e8), r = k - l * 1e8; this.make(l, Math.floor(r / 1e4) - 4000, r % 1e4 - 4000, t); break; } // follow the Sun, a square now and then
    if (this.tiles.size > 760) for (const [k, t] of this.tiles) if (this.age - t.used > 240) { this.drop(t); this.tiles.delete(k); }
    return want.length - made;
  }
}
