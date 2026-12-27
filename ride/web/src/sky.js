// The sky, with the music in it. Each note lights the part of the sky it is heard from.
import { Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from 'three';
import { GLSL, U, toward } from './light.js';
const MAX = 20;
const FRAG = `precision highp float;varying vec3 vD;uniform vec4 uN[${MAX}];uniform vec4 uK[${MAX}];uniform int uQ;uniform vec3 uSunAt,uMoonAt;uniform vec3 uSee;${GLSL}
// uSee: sun up, moon lit, aurora
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);float up=smoothstep(-.02,.12,d.y);
 vec2 q=d.xz/(max(d.y,0.)+.22);
 float push=0.,lit=0.;for(int i=0;i<uQ;i++){float a=uK[i].x,r=acos(clamp(dot(d,uN[i].xyz),-1.,1.)),l=uN[i].w*exp(-a*uK[i].y);push+=l*cos(r*uK[i].z-a*4.)*exp(-r*r*3.5)*(1.-exp(-a*12.));lit+=l*exp(-r*r*uK[i].w/(1.+a*.7))*(1.-exp(-a*7.));}
 float st=uAir.z*(1.-uAir.w);if(st>.02){vec2 g=vec2(atan(d.x,-d.z)*90.,d.y*110.);vec2 i=floor(g);float r=hash(i);vec2 o=fract(g)-.5-(vec2(hash(i+3.),hash(i+7.))-.5)*.7;c+=uD*step(.955,r)*smoothstep(.10,.02,length(o))*(.35+.65*hash(i+11.))*(.8+.2*sin(uT*(1.+r*3.)+r*90.))*st*up;}
 // High cloud drawn out in strata, moved by the notes
 float s=q.y*.55+q.x*.12+push*.16,f=fb(vec2(q.x*.55+uT*.006,s*2.2-uT*.004)),w=fb(vec2(q.x*1.9-uT*.01,s*7.)+f*1.6);
 float cl=smoothstep(.62-.34*uAir.w,.95-.25*uAir.w,f*.75+w*.42+lit*.10)*up;vec3 cc=mix(mix(uC,uD,.45),uD,w)*(.55+.45*clamp(uKey.g+uAmb.g,0.,1.))+uKey*pow(max(dot(d,uSun),0.),9.)*.5;c=mix(c,cc,cl*(.40+.45*uAir.w));
 float b=(s*9.+f*2.4+w*.5),e=abs(fract(b)-.5)*2.,fw=fwidth(b);c+=mix(uD,uB,.35)*smoothstep(1.-.10-fw*2.,1.,e)*(.035+.30*min(lit,1.))*up*smoothstep(.8,.2,fw);
 c+=mix(uD,uC,.4)*min(lit,1.4)*.17*up;
 if(uSee.z>.02){float x=atan(d.x,-d.z)*2.4,a=vn(vec2(x*3.+uT*.08,uT*.05))*exp(-pow((d.y-.38-.12*sin(x+uT*.07))*4.,2.));c+=(vec3(.10,.72,.42)*a+vec3(.35,.10,.55)*a*a)*uSee.z*.8*(1.-uAir.w);}
 float sd=dot(d,uSunAt);c+=uD*uSee.x*(smoothstep(.99989,.99996,sd)*3.+pow(max(sd,0.),900.)*.5)*(1.-.85*uAir.w);
 vec3 mr=d-uMoonAt*dot(d,uMoonAt);float md=length(mr);if(uSee.y>.0&&dot(d,uMoonAt)>0.&&md<.05){float R=.011,ds=smoothstep(R,R*.86,md);vec3 mn=normalize(mr/R+uMoonAt*-sqrt(max(1.-dot(mr,mr)/(R*R),0.)));vec3 t=normalize(uSunAt-uMoonAt*dot(uSunAt,uMoonAt)*.999);float ph=acos(clamp(1.-2.*uSee.y,-1.,1.));float l=smoothstep(-.05,.15,dot(mn,normalize(t*sin(ph)+uMoonAt*cos(ph))));c=mix(c,mix(c,uD*(.8+.2*vn(mr.xy*500.)),.15+.85*l),ds*(1.-.85*uAir.w)*(.45+.55*uAir.z));}
 gl_FragColor=vec4(show(c),1.);}`;
export class Sky extends Mesh {
  constructor() {
    const u = { ...U, uN: { value: Array.from({ length: MAX }, () => new Vector4()) }, uK: { value: Array.from({ length: MAX }, () => new Vector4()) }, uQ: { value: 0 }, uSunAt: { value: new Vector3(0, -1, 0) }, uMoonAt: { value: new Vector3(0, -1, 0) }, uSee: { value: new Vector3() } };
    super(new SphereGeometry(1, 24, 16), new ShaderMaterial({ uniforms: u, depthWrite: false, side: 1, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`, fragmentShader: FRAG }));
    this.u = u; this.notes = []; this.frustumCulled = false; this.renderOrder = 9;
  }
  feel(s) { const r = Math.PI / 180; toward(s.sunaz, s.alt * r, this.u.uSunAt.value); toward(s.moonaz, s.moonalt * r, this.u.uMoonAt.value); this.u.uSee.value.set(s.alt > -1 ? 1 : 0, s.moonalt > -1 ? Math.max(.02, s.lit) : 0, s.aurora); }
  note(e, delay = 0) { if (e.role) { this.notes.push({ ...e, at: performance.now() / 1000 + delay }); if (this.notes.length > 60) this.notes.shift(); } }
  update() {
    const now = performance.now() / 1000, { uN, uK, uQ } = this.u, v = new Vector3(); let j = 0; this.notes = this.notes.filter(e => now - e.at < (e.role === 1 ? 12 : 6));
    for (let i = this.notes.length - 1; i >= 0 && j < MAX; i--) {
      const e = this.notes[i], a = now - e.at; if (a < 0) continue; const pt = Math.min(1, Math.max(0, (e.midi - 34) / 62)), bed = e.role === 1, low = e.role === 6;
      toward(e.az * .75, .10 + .75 * pt + .08 * Math.sin(e.id), v); uN.value[j].set(v.x, v.y, v.z, Math.min(1, e.level * (bed ? .7 : low ? 1 : 1.8))); uK.value[j++].set(a, bed ? .3 : low ? .9 : .9 + .5 * pt, 14 + 26 * pt, bed ? 4 : low ? 6 : 26 + 60 * pt);
    }
    uQ.value = j;
  }
}
