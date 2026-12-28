// The sky, with the music in it. Each note lights the part of the sky it is heard from.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Matrix3, Mesh, Points, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from 'three';
import { GLSL, U, toward } from './light.js';
const MAX = 20, D = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// The brightest stars: right ascension in hours, declination in degrees, magnitude, warmth from blue (-1) to red (1)
const STARS = [6.752, -16.72, -1.46, -.5, 6.399, -52.7, -.74, 0, 14.261, 19.18, -.05, .7, 14.66, -60.83, -.27, .2, 18.616, 38.78, .03, -.5, 5.278, 46, .08, .3, 5.242, -8.2, .13, -.8, 7.655, 5.22, .34, 0, 1.629, -57.24, .46, -.8, 5.919, 7.41, .5, 1, 14.064, -60.37, .61, -.8, 19.846, 8.87, .76, -.3, 12.443, -63.1, .76, -.9, 4.599, 16.51, .86, .9, 16.49, -26.43, .96, 1, 13.42, -11.16, .97, -.9, 7.755, 28.03, 1.14, .5, 22.961, -29.62, 1.16, -.4, 20.69, 45.28, 1.25, -.4, 12.795, -59.69, 1.25, -.9, 10.139, 11.97, 1.35, -.7, 6.977, -28.97, 1.5, -.9, 7.577, 31.89, 1.58, -.4, 12.519, -57.11, 1.63, 1, 17.56, -37.1, 1.62, -.9, 5.419, 6.35, 1.64, -.9, 5.438, 28.61, 1.65, -.7, 9.22, -69.72, 1.69, -.3, 5.604, -1.2, 1.69, -.9, 5.679, -1.94, 1.77, -.9, 5.533, -.3, 2.23, -.9, 5.796, -9.67, 2.09, -.9, 22.137, -46.96, 1.74, -.6, 11.062, 61.75, 1.79, .5, 11.031, 56.38, 2.37, -.3, 11.897, 53.69, 2.44, -.3, 12.257, 57.03, 3.31, -.3, 12.9, 55.96, 1.77, -.3, 13.399, 54.93, 2.27, -.3, 13.792, 49.31, 1.86, -.8, 2.53, 89.26, 1.98, .2, 14.845, 74.16, 2.08, .8, .675, 56.54, 2.23, .6, .153, 59.15, 2.27, 0, .945, 60.72, 2.47, -.9, 1.43, 60.24, 2.68, -.2, 1.907, 63.67, 3.37, -.7, 20.371, 40.26, 2.2, .1, 20.77, 33.97, 2.46, .6, 19.749, 45.13, 2.87, -.5, 19.512, 27.96, 3.08, .7, 11.818, 14.57, 2.14, -.3, 10.333, 19.84, 2.28, .6, 11.235, 20.52, 2.56, -.2, 6.629, 16.4, 1.93, -.4, 23.079, 15.21, 2.49, -.5, 23.063, 28.08, 2.42, 1, .22, 15.18, 2.83, -.9, .14, 29.09, 2.06, -.6, 21.736, 9.88, 2.39, .8, 1.162, 35.62, 2.05, 1, 2.065, 42.33, 2.26, .7, 3.405, 49.86, 1.79, .1, 3.136, 40.96, 2.12, -.6, 5.992, 44.95, 1.9, -.4, 16.006, -22.62, 2.32, -.9, 17.622, -43, 1.87, .1, 16.836, -34.29, 2.29, .7, 16.091, -19.81, 2.62, -.9, 17.708, -39.03, 2.41, -.9, 17.513, -37.3, 2.69, -.9, 18.403, -34.38, 1.85, -.5, 18.921, -26.3, 2.02, -.7, 19.044, -29.88, 2.59, -.3, 18.35, -29.83, 2.7, .7, 18.466, -25.42, 2.81, .6, 7.14, -26.39, 1.84, .2, 6.378, -17.96, 1.98, -.9, 7.402, -29.3, 2.45, -.7, 8.159, -47.34, 1.78, -.9, 8.375, -59.51, 1.86, .7, 8.745, -54.71, 1.96, -.4, 9.133, -43.43, 2.21, .9, 16.811, -69.03, 1.92, .7, 20.427, -56.74, 1.94, -.8, 2.12, 23.46, 2, .6, .727, -17.99, 2.02, .6, 3.038, 4.09, 2.53, 1, 9.46, -8.66, 1.98, .8, 17.582, 12.56, 2.08, -.3, 15.578, 26.71, 2.23, -.4, 17.943, 51.49, 2.23, .8, .438, -42.31, 2.38, .6, 3.791, 24.11, 2.87, -.8, 3.819, 24.05, 3.63, -.8, 3.748, 24.11, 3.7, -.8, 3.763, 24.37, 3.87, -.8, 3.772, 23.95, 4.18, -.8, 12.252, -58.75, 2.8, -.9, 14.111, -36.37, 2.06, .6];
const BODY = { Mercury: [-.2, .1], Venus: [-4.2, .1], Mars: [.4, 1], Jupiter: [-2.3, .3], Saturn: [.6, .4] };
const FRAG = `precision highp float;varying vec3 vD;uniform vec4 uN[${MAX}];uniform vec4 uK[${MAX}];uniform int uQ;uniform vec3 uSunAt,uMoonAt;uniform vec3 uSee;uniform mat3 uEq;uniform vec4 uFocus;uniform float uZoom;${GLSL}
// uSee: sun up, moon lit, aurora. uEq: from here to the stars' own frame. uFocus: what a telescope is on, and which
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
// Small stars, laid on the six faces of a cube so they are even all over
vec3 dust(vec3 e,float n,float odds,float size){vec3 a=abs(e);vec2 p;float f;if(a.z>=a.x&&a.z>=a.y){p=e.xy/a.z;f=e.z>0.?1.:2.;}else if(a.y>=a.x){p=e.xz/a.y;f=e.y>0.?3.:4.;}else{p=e.yz/a.x;f=e.x>0.?5.:6.;}
 vec2 g=p*n,i=floor(g);float r=hash(i+f*37.);if(r<odds)return vec3(0.);float b=hash(i+f*11.+5.);vec2 o=fract(g)-.5-(vec2(hash(i+3.+f),hash(i+7.+f))-.5)*.7;float w=max(size*(.5+b*b*1.1),fwidth(g.x)*.9);float tw=.78+.22*sin(uT*(1.5+r*4.)+r*90.);return mix(vec3(1.,.86,.70),vec3(.74,.85,1.),hash(i+f*5.+2.))*smoothstep(w,w*.15,length(o))*(.22+.95*b*b*b)*tw*min(1.,size*size/(w*w)*2.2+.35);}
float crater(vec2 p,float n){vec2 i=floor(p*n),f=fract(p*n);float s=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(float(x),float(y));float r=hash(i+c+n);if(r<.45)continue;float d=length(f-c-vec2(hash(i+c+3.),hash(i+c+9.)))/(.16+.30*r*r);s+=smoothstep(1.25,.95,d)*smoothstep(.62,.95,d)-.55*smoothstep(.85,.3,d);}return s;}
vec3 moonFace(vec2 p,vec3 sun,bool fine){float r2=dot(p,p);vec3 n=vec3(p,sqrt(max(1.-r2,0.)));vec2 q=p/(.55+.45*n.z);float sea=smoothstep(.46,.66,vn(q*1.9+vec2(4.3,1.2))*.65+vn(q*4.4+2.)*.35);float a=mix(.86,.46,sea)*(.88+.24*vn(q*13.));float b=0.;if(fine){b=crater(q,3.3)*.55+crater(q+3.,7.)*.5+crater(q+7.,15.)*.35;a*=1.+.16*b;}
 float l=smoothstep(-.04,.30,dot(n,sun)+b*.09*(1.-n.z*.5));return uD*mix(vec3(1.),vec3(1.02,.99,.94),.7)*a*(.028+1.25*l);}
vec3 globe(vec2 p,vec3 sun){float k=uFocus.w,r=length(p),ed=smoothstep(1.,.95,r);vec3 n=vec3(p,sqrt(max(1.-r*r,0.))),c;float l=smoothstep(-.08,.5,dot(n,sun));
 if(k>4.5){float t=p.x*.24+p.y*.97;vec2 w=vec2(p.x*.97-p.y*.24,t);float y=w.y+.012*vn(vec2(w.x*7.,w.y*22.));c=mix(vec3(.78,.66,.46),vec3(.93,.84,.64),smoothstep(-.3,.3,sin(y*17.)*.6+sin(y*31.)*.4))*l*ed;float q=length(vec2(w.x,w.y*3.3)),ring=smoothstep(1.28,1.32,q)*smoothstep(2.32,2.26,q)*(.55+.45*vn(vec2(q*22.,1.)))*(1.-.85*smoothstep(.05,.02,abs(q-1.98)));float front=step(w.y,0.);float shadow=1.-.8*step(0.,w.x)*step(abs(w.y*3.3),.9)*(1.-front)*step(q,2.);return mix(c,vec3(.86,.77,.60)*shadow,ring*max(front,1.-ed)*.95);}
 if(k>3.5){float y=p.y+.03*vn(vec2(p.x*5.+3.,p.y*14.))+.012*vn(p*24.);float b=sin(y*13.+.6)*.5+sin(y*23.)*.35+vn(vec2(p.x*3.,y*26.))*.4;c=mix(vec3(.60,.38,.25),vec3(.95,.87,.74),smoothstep(-.45,.55,b));float s=length((p-vec2(.28,-.34))*vec2(1.,1.9));c=mix(c,vec3(.74,.30,.18),smoothstep(.22,.12,s));}
 else if(k>2.5){c=mix(vec3(.42,.18,.09),vec3(.86,.47,.25),smoothstep(.3,.65,vn(p*2.3+4.)*.7+vn(p*6.)*.3));c=mix(c,vec3(.95),smoothstep(.84,.90,p.y+.05*vn(p*9.)));}
 else if(k>1.5)c=vec3(.98,.93,.80)*(.90+.12*vn(vec2(p.x*2.,p.y*7.)));else c=vec3(.52,.48,.44)*(.7+.5*vn(p*6.));return c*l*ed*(.75+.25*n.z)*1.15;}
void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);float up=smoothstep(-.02,.12,d.y),dark=uAir.z;
 vec2 q=d.xz/(max(d.y,0.)+.22);
 float push=0.,lit=0.;for(int i=0;i<uQ;i++){float a=uK[i].x,r=acos(clamp(dot(d,uN[i].xyz),-1.,1.)),l=uN[i].w*exp(-a*uK[i].y);push+=l*cos(r*uK[i].z-a*4.)*exp(-r*r*3.5)*(1.-exp(-a*12.));lit+=l*exp(-r*r*uK[i].w/(1.+a*.7))*(1.-exp(-a*7.));}
 // High cloud drawn out in strata, moved by the notes
 float s=q.y*.55+q.x*.12+push*.16,f=fb(vec2(q.x*.55+uT*.006,s*2.2-uT*.004)),w=fb(vec2(q.x*1.9-uT*.01,s*7.)+f*1.6);
 float cl=smoothstep(.62-.34*uAir.w,.95-.25*uAir.w,f*.75+w*.42+lit*.10)*up,veil=cl*(.40+.45*uAir.w),open=(1.-veil*(1.-uZoom))*(1.-.5*uAir.w*uAir.w*(1.-uZoom));
 vec3 mr=d-uMoonAt*dot(d,uMoonAt);float md=length(mr),ahead=step(0.,dot(d,uMoonAt)),moon=uSee.y>0.?1.:0.;
 if(dark>.02){vec3 e=uEq*d;float b=dot(e,vec3(-.8676,-.1981,.4560)),mid=dot(e,vec3(-.0549,-.8734,-.4838)),br=fb(e.xy*3.1+e.z*2.7+1.),br2=fb(e.yz*6.3-e.x*4.);
  float way=exp(-b*b*(26.-10.*max(mid,0.)))*(.40+.60*smoothstep(-.5,1.,mid))*(.45+1.1*br),lane=smoothstep(.42,.66,br2*.7+br*.45)*exp(-b*b*240./(1.+2.*max(mid,0.)));way*=1.-.75*lane;
  float seen=dark*open*smoothstep(.0,.22,d.y),wash=1.-.55*moon*uSee.y*exp(-md*1.6)*ahead;
  vec3 st=dust(e,46.,.80-.10*way,.085)*1.15+dust(e+.01,104.,.72-.34*way,.12)*.62;c+=(st*1.25+way*mix(vec3(.10,.12,.20),vec3(.20,.16,.15),smoothstep(.0,.9,mid))*.62)*seen*wash;}
 // Aurora: one curtain, seen at several heights at once, its folds sliding along it
 if(uSee.z>.02&&d.y>.02){vec3 g=vec3(0.);float j=hash(gl_FragCoord.xy);for(int i=0;i<12;i++){float h=(float(i)+j)/12.,k=(1.+h*.85)/(d.y+.10);vec2 p=d.xz*k*.55+vec2(uT*.010,uT*.004);float fold=vn(p*vec2(.9,1.3)+3.)*2.2+vn(p*2.3+uT*.05)*.7,u=p.y*1.25+fold+p.x*.28;float sheet=pow(max(1.-abs(fract(u)-.5)*2.6,0.),3.2),ray=.45+.75*vn(vec2(p.x*13.+fold*4.,uT*.35));g+=sheet*ray*mix(mix(vec3(.10,.95,.42),vec3(.16,.80,.62),h*2.),vec3(.52,.16,.72),smoothstep(.35,1.,h))*exp(-h*2.1);}
  float rim=smoothstep(.02,.16,d.y)*smoothstep(1.05,.45,d.y);c+=g*.21*uSee.z*rim*open*(1.+.5*lit);}
 vec3 cc=mix(mix(uC,uD,.45),uD,w)*(.55+.45*clamp(uKey.g+uAmb.g,0.,1.))+uKey*pow(max(dot(d,uSun),0.),9.)*.5;c=mix(c,cc,veil*(1.-uZoom)*(1.-.35*dark));
 float bb=(s*9.+f*2.4+w*.5),e2=abs(fract(bb)-.5)*2.,fw=fwidth(bb);c+=(mix(uD,uB,.35)*smoothstep(1.-.10-fw*2.,1.,e2)*(.035+.30*min(lit,1.))*up*smoothstep(.8,.2,fw)+mix(uD,uC,.4)*min(lit,1.4)*.17*up)*(1.-uZoom);
 float sd=dot(d,uSunAt);c+=uD*uSee.x*(smoothstep(.99989,.99996,sd)*3.+pow(max(sd,0.),900.)*.5)*(1.-.85*uAir.w);
 if(moon>.5&&ahead>.5){float R=.0165,vis=(1.-.45*uAir.w*(1.-uZoom))*(.35+.65*dark);c+=uD*uSee.y*(exp(-md*26.)*.30+exp(-md*7.)*.11+exp(-md*2.2)*.035)*vis*(.25+.75*dark)*(1.-uZoom*.8);
  if(md<R*1.02){vec3 ax=normalize(cross(vec3(0.,1.,0.),uMoonAt)),ay=cross(uMoonAt,ax);vec2 p=vec2(dot(mr,ax),dot(mr,ay))/R;vec3 t=uSunAt-uMoonAt*dot(uSunAt,uMoonAt);vec2 tt=normalize(vec2(dot(t,ax),dot(t,ay))+1e-5);float co=2.*uSee.y-1.,si=sqrt(max(1.-co*co,0.));vec3 face=moonFace(p,vec3(tt*si,co),uZoom>.3||fwidth(p.x)<.05);float edge=smoothstep(1.,1.-max(fwidth(p.x)*1.5,.01),length(p));float shown=mix(max(face.g*1.6,.0),1.,max(dark,uZoom));c=mix(c,face*mix(1.,1.15,dark)+c*(1.-max(dark,uZoom))*.55,edge*min(shown,1.)*mix(vis,1.,uZoom));}}
 if(uZoom>.01&&uFocus.w>.5){vec3 pr=d-uFocus.xyz*dot(d,uFocus.xyz);float R=uFocus.w>4.5?.0068:.0092;vec3 ax=normalize(cross(vec3(0.,1.,0.),uFocus.xyz)),ay=cross(uFocus.xyz,ax);vec2 p=vec2(dot(pr,ax),dot(pr,ay))/R;if(length(p)<2.6&&dot(d,uFocus.xyz)>0.){vec3 t=uSunAt-uFocus.xyz*dot(uSunAt,uFocus.xyz);vec2 tt=normalize(vec2(dot(t,ax),dot(t,ay))+1e-5);float co=uFocus.w<2.5?.05:.93;c+=globe(p,vec3(tt*sqrt(1.-co*co),co))*uZoom*uD;}}
 gl_FragColor=vec4(show(c),1.);}`;
/** Turns a direction among the stars into one seen from here */
function frame(lat, lon, turn) { const L = (turn + lon) * D, p = lat * D, [c, s, C, S] = [Math.cos(L), Math.sin(L), Math.cos(p), Math.sin(p)], k = lat >= 0 ? 1 : -1; return new Matrix3().set(k * s, -k * c, 0, C * c, C * s, S, -k * S * c, -k * S * s, k * C); }
export class Sky extends Group {
  constructor() {
    super(); const u = { ...U, uN: { value: Array.from({ length: MAX }, () => new Vector4()) }, uK: { value: Array.from({ length: MAX }, () => new Vector4()) }, uQ: { value: 0 }, uSunAt: { value: new Vector3(0, -1, 0) }, uMoonAt: { value: new Vector3(0, -1, 0) }, uSee: { value: new Vector3() }, uEq: { value: new Matrix3() }, uFocus: { value: new Vector4() }, uZoom: { value: 0 } };
    const dome = new Mesh(new SphereGeometry(1, 24, 16), new ShaderMaterial({ uniforms: u, depthWrite: false, side: 1, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`, fragmentShader: FRAG })); dome.frustumCulled = false; dome.renderOrder = 9;
    const n = STARS.length / 4 + 5, g = new BufferGeometry(); g.setAttribute('position', this.at = new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aM', this.mag = new BufferAttribute(new Float32Array(n * 2), 2)); for (let i = 0; i < n - 5; i++) this.mag.setXY(i, STARS[i * 4 + 2], STARS[i * 4 + 3]);
    this.stars = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...u, uH: { value: 800 } }, vertexShader: `attribute vec2 aM;uniform float uH,uT,uZoom;uniform vec4 uAir,uFocus;varying vec3 vC;varying float vS;void main(){vec3 d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);gl_Position=p.xyww;float b=pow(2.512,-.62*aM.x),low=smoothstep(0.,.13,d.y),k=floor(aM.y*50.)+aM.x*17.;float tw=1.+(.05+.25*(1.-low))*sin(uT*(5.+mod(k,7.))+k);float on=low*smoothstep(.05,.55,uAir.z+b*.05)*(1.-.75*uAir.w*uAir.w)*tw;vC=mix(mix(vec3(.62,.76,1.),vec3(1.),aM.y+1.),vec3(1.,.66,.40),max(aM.y,0.))*on*clamp(.55+b*.45,0.,2.2);if(uZoom>.05&&uFocus.w>.5&&distance(d,uFocus.xyz)<.03)vC*=1.-uZoom;gl_PointSize=uH*.0085*(1.+min(b,7.)*.62);vS=min(b,6.);if(on<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `precision highp float;varying vec3 vC;varying float vS;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q),core=smoothstep(.26,.04,r),halo=pow(max(1.-r,0.),3.)*(.22+.05*vS),ray=(exp(-abs(q.x)*26.)*max(1.-abs(q.y),0.)+exp(-abs(q.y)*26.)*max(1.-abs(q.x),0.))*.10*smoothstep(1.2,3.,vS);gl_FragColor=vec4(vC*(core+halo+ray*max(1.-r,0.)),1.);}` })); this.stars.frustumCulled = false; this.stars.renderOrder = 10;
    this.add(dome, this.stars); this.u = u; this.notes = []; this.way = new Vector3(); this.bodies = [];
  }
  /** Direction of a compass bearing and height, both in degrees */
  toward(az, alt, v = new Vector3()) { return toward(((this.lat >= 0 ? 180 : 0) - az) * D, alt * D, v); }
  /** `more`: the planets now, and how far round the stars have turned */
  feel(s, more, lat = 45, lon = 0, aurora = s.aurora) {
    this.lat = lat; toward(s.sunaz, s.alt * D, this.u.uSunAt.value); toward(s.moonaz, s.moonalt * D, this.u.uMoonAt.value); this.u.uSee.value.set(s.alt > -1 ? 1 : 0, s.moonalt > -1 ? Math.max(.02, s.lit) : 0, aurora); if (!more) return;
    const m = frame(lat, lon, more.turn), v = new Vector3(), n = STARS.length / 4; this.u.uEq.value.copy(m).transpose(); for (let i = 0; i < n; i++) { const a = STARS[i * 4] * 15 * D, b = STARS[i * 4 + 1] * D; v.set(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)).applyMatrix3(m); this.at.setXYZ(i, v.x, v.y, v.z); }
    more.planets.forEach((p, i) => { this.toward(p.az, p.alt, v); this.at.setXYZ(n + i, v.x, v.y, v.z); this.mag.setXY(n + i, ...BODY[p.name]); }); this.at.needsUpdate = this.mag.needsUpdate = true; this.bodies = more.planets;
  }
  /** Point a telescope: `k` 0 for the Moon, 1 to 5 for the planets in order */
  focus(v, k) { this.u.uFocus.value.set(v.x, v.y, v.z, k); }
  set zoom(k) { this.u.uZoom.value = k; }
  note(e, delay = 0) { if (e.role) { this.notes.push({ ...e, at: performance.now() / 1000 + delay }); if (this.notes.length > 60) this.notes.shift(); } }
  update(h = 800) {
    const now = performance.now() / 1000, { uN, uK, uQ } = this.u, v = this.way; let j = 0; this.stars.material.uniforms.uH.value = h; this.notes = this.notes.filter(e => now - e.at < (e.role === 1 ? 12 : 6));
    for (let i = this.notes.length - 1; i >= 0 && j < MAX; i--) {
      const e = this.notes[i], a = now - e.at; if (a < 0) continue; const pt = clamp((e.midi - 34) / 62), bed = e.role === 1, low = e.role === 6;
      toward(e.az * .75, .10 + .75 * pt + .08 * Math.sin(e.id), v); uN.value[j].set(v.x, v.y, v.z, Math.min(1, e.level * (bed ? .7 : low ? 1 : 1.8))); uK.value[j++].set(a, bed ? .3 : low ? .9 : .9 + .5 * pt, 14 + 26 * pt, bed ? 4 : low ? 6 : 26 + 60 * pt);
    }
    uQ.value = j;
  }
}
/** How strong the northern or southern lights are tonight. Real readings decide it near the poles; elsewhere they turn up on some nights. */
export function lights(s, w, day) {
  const lat = w.lat ?? 45, lon = w.lon ?? 0, mag = Math.abs(Math.asin(clamp(Math.sin(lat * D) * Math.sin(80.7 * D) + Math.cos(lat * D) * Math.cos(80.7 * D) * Math.cos((lon + 72.7) * D), -1, 1)) / D), kp = isFinite(w.kp) ? w.kp : 2, dark = clamp((-s.alt - 5) / 7) * (1 - .6 * s.cloud); let h = Math.sin(day * 12.9898 + Math.round(lat) * 78.233 + Math.round(lon) * 37.719) * 43758.5453; h -= Math.floor(h);
  const odds = clamp(.10 + .05 * kp + (mag - 35) / 70, 0, .95); return Math.max(s.aurora, h < odds && mag > 28 ? dark * clamp(.45 + (mag - 40) / 50 + kp * .05, .35, 1) : 0);
}
