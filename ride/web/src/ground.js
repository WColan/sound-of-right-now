// Terrain in squares: 1 m detail at your feet, 64 m on the horizon, each level melting into the next.
import { BufferAttribute, BufferGeometry, Group, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import { N, POINT } from './core.js';
import { GLSL, U } from './light.js';

const TOP = 2048, LEVELS = 7, REACH = 2.4, V = (N + 1) ** 2 + 4 * (N + 1);
const VERT = `attribute vec4 aN;attribute vec3 aC;uniform vec2 uReach;varying vec3 vP;varying vec4 vN;varying vec2 vG;
void main(){vec4 w=modelMatrix*vec4(position,1.);float d=distance(w.xz,cameraPosition.xz);w.y+=(aC.x-position.y)*smoothstep(uReach.x,uReach.y,d);vP=w.xyz;vN=aN;vG=aC.yz;gl_Position=projectionMatrix*viewMatrix*w;}`;
/** What the ground is made of. Shared with anything built out of it. uEarth: sand, ash, how green. uSpot: layered rock, glacier, cut stone */
export const SURFACE = `uniform vec4 uRider,uOthers[5],uEarth,uShadeAt,uSpot;uniform vec3 uRiderUp,uRock;uniform sampler2D uShade;
// Shadow of the rider: how close the way to the light passes to a few points on the body
float shade(vec3 at){if(uSun.y<.02)return 1.;float s=1.;vec3 a=uRider.xyz-at;if(dot(a,a)<900.)for(int i=0;i<4;i++){vec3 q=a+uRiderUp*(.08+.5*float(i));float t=max(dot(q,uSun),0.);vec3 r=q-uSun*t;if(i==0)r*=.62;s*=smoothstep(.12,.34+t*.045,length(r));}
 for(int i=0;i<5;i++){vec3 q=uOthers[i].xyz-at+vec3(0.,.8,0.);if(dot(q,q)>400.)continue;float t=max(dot(q,uSun),0.);vec3 r=q-uSun*t;r.y*=.45;s*=smoothstep(.10,.55+t*.05,length(r));}
 vec2 q=(at.xz-uShadeAt.xy)/uShadeAt.z+.5;vec2 b=min(q,1.-q);float k=smoothstep(0.,.08,min(b.x,b.y));return s*(1.-k*texture2D(uShade,q).r*uShadeAt.w);}
float fbr(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.62,1.18,-1.18,1.62)*p+17.3;a*=.5;}return s;}
// n: rough normal, k: light from the terrain, how groomed, how snowy, how much ice
uniform vec2 uWood; // how wooded, and how high trees grow
vec3 surface(vec3 P,vec3 n0,vec4 k,float dist,vec3 e){vec2 p=P.xz;float near=exp(-dist/42.),mid=exp(-dist/260.);
 float w=smoothstep(.34,.66,k.z+(vn(p*.42)-.5)*.62*step(.001,k.z)*step(k.z,.999)+(vn(p*2.3)-.5)*.34*step(.001,k.z)*step(k.z,.999));
 vec2 lump=vec2(vn(p*.9+7.)-vn(p*.9+vec2(7.35,7.)),vn(p*.9+7.)-vn(p*.9+vec2(7.,7.35)));
 vec2 g=lump*.80*mid+vec2(vn(p*.21+3.)-vn(p*.21+vec2(3.3,3.)),vn(p*.21+3.)-vn(p*.21+vec2(3.,3.3)))*.55*(1.-.7*k.y)*exp(-dist/700.)+vec2(vn(p*4.3)-vn(p*4.3+vec2(.4,0.)),vn(p*4.3)-vn(p*4.3+vec2(0.,.4)))*.34*near*(1.-.6*k.y);
 float cord=p.x*26.,cw=fwidth(cord);g.x+=cos(cord)*.20*k.y*smoothstep(1.7,.4,cw)*near*w;
 // Where others have been: one winding line to each strip of slope, fading in and out
 float past=0.;if(dist<150.){float c=floor(p.x/8.),r=hash(vec2(c,3.)),q=(fract(p.x/8.)-.5)*8.-sin(p.y*(.055+.07*r)+r*40.)*(1.1+1.4*r)-sin(p.y*.021+r*9.)*1.2,fw=fwidth(q);past=smoothstep(.17+fw,.07,abs(q))*smoothstep(.42,.60,vn(vec2(c*7.3,p.y*.011)))*(.35+.65*k.y)*min(1.,.12/max(fw,.02))*exp(-dist/70.)*(1.-k.w);g.x+=past*clamp(q*9.,-1.,1.)*.55;}
 // Bare ground: wind ripples on sand, grit on ash, tufts of grass
 if(w<.999){float rp=p.y*7.+vn(p*.55)*9.+p.x*1.3,rw=fwidth(rp);vec2 bare=uEarth.x*vec2(.12,1.)*cos(rp)*.30*smoothstep(2.4,.4,rw)*(.4+.6*vn(p*.2))+(1.-uEarth.x)*(vec2(vn(p*9.)-vn(p*9.+vec2(.5,0.)),vn(p*9.)-vn(p*9.+vec2(0.,.5)))*1.25*near+lump*.4*mid);
 g+=bare*(1.-w);}
 float far=smoothstep(60.,260.,dist),crag=0.;
 // Ribs, gullies and ledges too fine for the terrain's own shape
 if(far>0.){vec2 q=p*.021;float c0=fbr(q),c1=fbr(q+vec2(.12,0.)),c2=fbr(q+vec2(0.,.12));crag=c0-.47;g+=vec2(c0-c1,c0-c2)*far*(1.-k.y)*mix(1.1,4.6,smoothstep(.97,.72,n0.y));}
 vec3 n=normalize(n0+vec3(g.x,0.,g.y));
 float ledge=mix((vn(p*.11)-.5)*.16+(vn(p*.6)-.5)*.10,crag*.62+(vn(p*.16+P.y*.05)-.5)*.10,far);float steep=smoothstep(.80,.67,n0.y+ledge);if(uEarth.x>.5)steep*=smoothstep(.60,.44,n0.y+(vn(p*.05)-.5)*.2);
 float a=mix(mix(.5,vn(p*.13+P.y*.09),.8),vn(p*1.7),exp(-dist/220.)),b=mix(.5,vn(p*6.),exp(-dist/70.)),f=vn(p*.07);float ndl=dot(n,uSun),sh=k.x*shade(P),lit=max(ndl,0.)*sh;vec3 lp=lamp(P,n);
 vec3 rock=mix(vec3(.10,.10,.115),vec3(.29,.27,.26),a*.6+b*.4)*(.86+.30*vn(vec2(P.y*.31+f*4.,f*9.)))*uRock;rock=mix(rock,mix(vec3(.36,.17,.09),vec3(.66,.42,.25),smoothstep(.2,.8,vn(vec2(P.y*.55+f*3.,3.))*.7+b*.3)),uEarth.x);rock=mix(rock,vec3(.045,.043,.048)*(.7+.9*a),uEarth.y);
 if(uSpot.x>0.){float y=P.y+f*2.2+vn(p*.011)*9.;vec3 bed=mix(vec3(.30,.115,.060),vec3(.60,.34,.19),smoothstep(.25,.75,vn(vec2(y*.42,1.))));bed=mix(bed,vec3(.72,.56,.42),smoothstep(.62,.80,vn(vec2(y*1.1,7.)))*.7);bed*=.72+.5*vn(vec2(y*3.1,p.x*.05+p.y*.05))*(.6+.8*b);rock=mix(rock,bed,uSpot.x*(1.-.7*uEarth.y));}
 if(uSpot.z>0.){vec3 cut=mix(vec3(.34,.335,.32),vec3(.60,.585,.55),a*.4+vn(vec2(p.x*.7+p.y*.7,P.y*.25))*.6)*(1.-.35*smoothstep(.46,.5,abs(fract((p.x+p.y)*.42)-.5))*near);rock=mix(rock,cut,uSpot.z*(1.-.6*uEarth.y));}
 vec3 deep=mix(vec3(.10,.30,.42),vec3(.50,.72,.80),smoothstep(.15,.85,vn(vec2(p.x*.35+p.y*.35,P.y*.55))*.6+b*.3));rock=mix(rock,deep,uSpot.y);
 vec3 ground=vec3(0.);vec3 h=normalize(uSun-e);float spec=pow(max(dot(n,h),0.),38.)*.16*sh;
 if(w<.999){float h2=vn(p*21.),bl=vn(p*vec2(31.,13.))*.6+vn(p*vec2(17.,43.)+5.)*.4;vec3 earth=mix(vec3(.066,.118,.026),vec3(.205,.270,.072),clamp(a*.50+b*.30+(bl-.32)*.75*near,0.,1.));earth=mix(mix(vec3(.21,.165,.06),vec3(.36,.29,.12),a*.6+b*.4),earth,smoothstep(.12,.55,uEarth.z+(f-.5)*.5));
 earth*=1.+.13*k.y*(smoothstep(-.25,.25,sin(p.x*.62+f*1.3))*2.-1.)*mid;earth=mix(earth,vec3(.052,.043,.022)*(.7+.8*b),(1.-k.y)*smoothstep(.35,.75,vn(p*.16)+.15*b)*.85);
 if(dist<48.){vec2 c=floor(p*2.6);float r=hash(c);vec2 q=fract(p*2.6)-.5-(vec2(hash(c+3.),hash(c+8.))-.5)*.6;earth=mix(earth,mix(vec3(.75,.70,.62),mix(vec3(.80,.52,.06),vec3(.46,.20,.55),step(.5,fract(r*57.))),step(.5,fract(r*91.))),step(.965-.03*vn(p*.12),r)*smoothstep(.10,.055,length(q))*(1.-.8*k.y)*uEarth.z*near);}
 earth=mix(earth,mix(vec3(.50,.315,.165),vec3(.76,.545,.335),clamp(a*.35+f*.5+b*.2,0.,1.)),uEarth.x);earth=mix(earth,mix(vec3(.030,.028,.031),vec3(.098,.092,.094),a*.45+b*.35+h2*.3*near)+vec3(.13,.028,.010)*smoothstep(.55,.85,vn(p*.028+4.)),uEarth.y);
 vec3 bw=uKey*lit+uAmb*(.70+.30*n.y)*(.78+.22*sh);ground=earth*(bw+lp+uKey*pow(max(dot(e,uSun),0.),4.)*.45*sh*(1.-uEarth.y))+uKey*spec*(uEarth.x*.25+uEarth.y*.7);}
 // Light enters snow and comes out again a little further on, bluer
 float wrap=max((ndl+.32)/1.32,0.)*mix(.35,1.,sh);
 vec3 toward=normalize(vec3(uSun.x,.25,uSun.z)+1e-4);vec3 snow=vec3(.93,.945,.96)*(uKey*(lit*.80+wrap*.17)+uAmb*(.66+.26*n.y+.42*dot(n,toward))*(.80+.20*sh)+lp)+uB*.05*(1.-sh);
 snow+=uKey*spec;
 // Crystals facing just the right way
 if(dist<55.){vec2 c=floor(p*34.);float r=hash(c),tw=fract(r*37.+dot(e,vec3(19.,31.,23.))*(.6+r));vec2 q=fract(p*34.)-.5;float gl=step(.972,r)*smoothstep(.93,1.,tw)*smoothstep(.4,.05,length(q))*2.2*exp(-dist/20.);snow+=(uKey*sh+lp*1.2)*gl;ground+=(uKey*sh+lp)*gl*.35*max(uEarth.x,uEarth.y);}
 float iced=max(k.w,uSpot.y*.85*smoothstep(.56,.70,vn(p*.040)+.22*(vn(p*.35)-.5))*(1.-steep))*w;
 if(iced>.01){vec3 m=normalize(n0+vec3(lump.x,0.,lump.y)*.10),r=reflect(e,m);float cr=smoothstep(.030,.0,abs(vn(p*.30+vn(p*.9)*.5)-.5))+.6*smoothstep(.025,.0,abs(vn(p*.85+4.)-.5));float fr=.06+.72*pow(1.-max(dot(m,-e),0.),4.);vec3 ice=mix(vec3(.13,.31,.40),vec3(.42,.62,.70),a*.45+f*.4)+cr*.30*mid;ice=ice*(uKey*lit*.75+uAmb*.95+lp)*(1.-fr)+skyBase(normalize(vec3(r.x,abs(r.y)+.02,r.z)))*fr+uKey*pow(max(dot(r,uSun),0.),220.)*2.*sh;float dust=smoothstep(.50,.72,vn(p*.22+3.)*.7+vn(p*1.3)*.3+.25*k.y*(1.-k.w)-.10*k.w);snow=mix(snow,ice,iced*(1.-dust*(.85-.45*k.w)));}
 vec3 c=mix(ground,snow,w)*(1.-.13*past);
 // Forest too far away to be drawn as trees: thick in the valleys and hollows, thinning out with height
 float wood=smoothstep(430.,900.,dist)*uWood.x*(1.-uEarth.x);if(wood>.01){float t=fbr(p*.0035+3.)*.62+fbr(p*.016)*.38,line=smoothstep(uWood.y+130.,uWood.y-260.,P.y+(t-.5)*260.),den=smoothstep(.56-.20*line,.66-.12*line,t)*line*smoothstep(.62,.80,n0.y);float grain=vn(p*.12)*.6+vn(p*.31)*.4;grain=mix(grain,.5,smoothstep(1500.,5000.,dist));vec3 tr=mix(vec3(.028,.050,.036),vec3(.30,.34,.36),w*(.18+.42*smoothstep(.35,.75,grain)))*(uKey*(.35+.65*lit)*1.1+uAmb*1.1);c=mix(c,tr,den*wood*(.70+.25*smoothstep(.62,.30,grain)));}
 return mix(c,rock*(uKey*lit+uAmb*1.1+lp),steep*(1.-k.y));}
`;
const FRAG = `precision highp float;varying vec3 vP;varying vec4 vN;varying vec2 vG;${GLSL}${SURFACE}
void main(){vec3 v=vP-cameraPosition;float dist=length(v);vec3 n=vec3(vN.x,0.,vN.y);n.y=sqrt(max(1.-dot(n,n),.01));gl_FragColor=vec4(show(air(surface(vP,n,vec4(vN.z,vN.w,vG),dist,v/dist),v,dist)),1.);}`;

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
    super(); this.core = core; this.tiles = new Map(); this.sun = new Vector3(); this.age = 0;
    this.mats = Array.from({ length: LEVELS }, (_, l) => { const r = (TOP >> l) * REACH; return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uReach: { value: { x: r * .72, y: r * .98 } } } }); });
  }
  reset() { for (const t of this.tiles.values()) this.drop(t); this.tiles.clear(); }
  drop(t) { this.remove(t.mesh); t.mesh.geometry.dispose(); }
  make(l, i, j, old) {
    const size = TOP >> l, step = size / N, x0 = i * size, z0 = j * size, p = this.core.tile(x0, z0, size, this.sun), W = N + 1;
    const pos = new Float32Array(V * 3), nor = new Float32Array(V * 4), co = new Float32Array(V * 3); let lo = 1e9, hi = -1e9;
    const put = (k, a, b, drop) => { const q = (b * W + a) * POINT, y = p[q]; pos[k * 3] = a * step; pos[k * 3 + 1] = y - drop; pos[k * 3 + 2] = b * step; co[k * 3] = p[q + 1] - drop; co[k * 3 + 1] = p[q + 6]; co[k * 3 + 2] = p[q + 7]; nor.set([p[q + 2], p[q + 3], p[q + 4], p[q + 5]], k * 4); if (y < lo) lo = y; if (y > hi) hi = y; };
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) put(b * W + a, a, b, 0);
    index.edge.forEach((e, s) => { for (let k = 0; k < W; k++) { const c = e(k); put(W * W + s * W + k, c % W, c / W | 0, step * 1.5); } });
    const g = new BufferGeometry(); g.setIndex(index.tri); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aN', new BufferAttribute(nor, 4)); g.setAttribute('aC', new BufferAttribute(co, 3));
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
    for (let j = -4; j <= 1; j++) for (let i = -3; i < 3; i++) if (near(0, i, j) < 7200) visit(0, i, j);
    for (const t of this.tiles.values()) t.mesh.visible = false; for (const t of show) t.mesh.visible = true;
    this.wanted = want.length; want.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let made = 0;
    for (const [, l, i, j] of want) { if (made && performance.now() - t0 > ms) break; const t = this.make(l, i, j); t.used = this.age; this.tiles.set(key(l, i, j), t); made++; }
    if (!want.length) for (const [k, t] of this.tiles) if (t.sun.dot(this.sun) < .99996) { const l = Math.floor(k / 1e8), r = k - l * 1e8; this.make(l, Math.floor(r / 1e4) - 4000, r % 1e4 - 4000, t); break; } // follow the Sun, a square at a time
    if (this.tiles.size > 460) for (const [k, t] of this.tiles) if (this.age - t.used > 240) { this.drop(t); this.tiles.delete(k); }
    return want.length - made;
  }
}
