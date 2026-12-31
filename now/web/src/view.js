import { palette, mix, rgb } from './colour.js';
import { formNow, cellOf } from './forms.js';
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const MAX = 32;
const FS = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 R;uniform float T,U,P,Z;uniform vec3 A,B,C,D;uniform vec4 W,X,Y,F1,F2,F3;uniform vec2 F4;uniform vec2 S,M,H,V;uniform vec4 N[${MAX}],K[${MAX}];uniform int Q;
// W wind,rain,haze,snow  X glow,night,cloud,tide  Y intensity,aurora,lines per unit,moonlit
// F1 strata,rings,terrain,tilt  F2 lines,bands,dots,sheen  F3 weave,glow,layers,warp  F4 poles,agate  H ring centre  V drift
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 ramp(float t){t=clamp(t,0.,1.);return t<.5?mix(C,B,smoothstep(0.,.5,t)):mix(B,A,smoothstep(.5,1.,t));}
// Notes push the field: x how far, y how lit, z bloom
vec3 notes(vec2 p){vec3 q=vec3(0);
 for(int i=0;i<Q;i++){vec2 r=p-N[i].xy;float a=N[i].z,wd=K[i].x*(1.+a*.4),lv=N[i].w*exp(-a*K[i].z),rr=dot(r,r);if(rr>1.8)continue;
  float e=exp(-r.y*r.y*mix(7.,K[i].w,F1.x*F1.x))*exp(-r.x*r.x/(wd*wd)),d=sqrt(mix(rr,r.x*r.x,F1.x)+.004);
  q.x+=lv*e*.105*cos(a*(3.2+4.5*K[i].y)-d*(9.+9.*K[i].y))*(1.-exp(-a*16.));q.y+=lv*e;
  q.z+=lv*exp(-rr*mix(9.,42.,K[i].y)/(1.+a*.5))*(1.-exp(-a*5.));}
 return q;}
// The field itself: level strata, circles about the Moon or Sun, and hills, in any proportion
float field(vec2 p,vec2 q){float w=.2+W.x*1.5,amp=(.018+.05*w)*F3.w;
 float s=q.y+(n(vec2(q.x*1.5+T*.09*w,q.y*5.+T*.03))-.5)*amp*1.5+(n(vec2(q.x*4.5-T*.2*w,q.y*17.))-.5)*amp*.35+sin(T*.11+q.y*5.)*X.w*.018;
 float f=s*F1.x;
 if(F1.y>.01)f+=(length(p-H)+(n(p*2.4+T*.05)-.5)*amp*1.3-T*.006)*F1.y;
 if(F1.z>.01)f+=(fb(p*1.15+V*T*.012+7.)-.47)*1.15*F1.z;
 if(F4.x>.01){float d=0.;for(int i=0;i<3;i++){float a=float(i)*2.094+T*.013,b=.34+.13*sin(T*.021+float(i)*2.4);vec2 r=p-H*.35-vec2(cos(a),sin(a*1.3+1.))*b;d+=log(dot(r,r)+.004);}f+=(d*.085+(n(p*2.1+T*.04)-.5)*amp*1.2)*F4.x;}
 if(F4.y>.01){vec2 w1=vec2(n(q*1.25+V*T*.010+2.),n(q*1.25-T*.012+9.))-.5;f+=(q.y*.42+(n(q*1.7+w1*2.3+T*.008)-.5)*.62+(n(q*4.1+w1*3.)-.5)*.07)*F4.y;}
 return f;}
float line(float v,float g,float w){float d=abs(fract(v)-.5)/max(g,1e-4);return smoothstep(w+.75*U,max(0.,w-.75*U),d)*smoothstep(1.,.4,g);}
void main(){
 float m=min(R.x,R.y);vec2 uv=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/m;
 float ct=cos(F1.w),st=sin(F1.w);vec2 q=mat2(ct,-st,st,ct)*p;
 vec3 nt=notes(p);float g=min(nt.y,1.2),f=field(p,q)+nt.x;
 float cl=fb(p*.8+V*T*.012);
 vec3 col=ramp(uv.y*.82+.09+(cl-.47)*.55+(length(p-H)-.55)*.30*F1.y);
 vec2 sd=p-S;float sun=exp(-dot(sd,sd)*(3.2-1.8*W.z));col=mix(col,D,sun*.62*X.x);
 vec2 md=p-M;col+=D*exp(-dot(md,md)*7.)*.16*Y.w*X.y;
 if(Y.y>.02){float au=n(vec2(p.x*2.2+T*.05,T*.04))*smoothstep(.05,.5,uv.y)*exp(-pow((uv.y-.72-.12*sin(p.x*2.+T*.1))*5.,2.));col+=vec3(.12,.75,.45)*au*Y.y*.55+vec3(.4,.1,.6)*au*au*Y.y*.35;}
 // Veils: broad layers, each catching light along its upper edge
 float vb=f*F3.z,gb=length(vec2(dFdx(vb),dFdy(vb)));
 if(F2.y>.01){float b=fract(vb),r=h(vec2(floor(vb),3.));b*=smoothstep(0.,max(gb*1.6,.002),1.-b);
  vec3 lo=col*(.66+.16*r),hi=mix(col,D,.20+.16*r+.35*g);col=mix(col,mix(lo,hi,b*b),F2.y*.85);}
 // Water: the field read as a surface, lit from the Sun or Moon
 if(F2.w>.01){float hh=fb(vec2(p.x*1.7+T*.03,p.y*5.5-T*.05))*.09+n(vec2(p.x*7.-T*.12,p.y*24.+T*.1))*.010+nt.x*.55;
  vec2 gr=vec2(dFdx(hh),dFdy(hh))*m;vec3 nn=normalize(vec3(-gr*1.9,1.));vec2 ld=mix(M,S,step(X.y,.5))-p;vec3 ll=normalize(vec3(ld*.9,.75));
  float df=dot(nn,ll),sp=pow(max(df,0.),26.);col=mix(col,col*(.62+.55*df)+D*sp*.42,F2.w);}
 // Lines
 float v=f*Y.z,gv=length(vec2(dFdx(v),dFdy(v))),id=floor(v),r0=h(vec2(id,7.));
 float tone=.20+.16*r0+.12*Y.x+.62*g,th=U*(.42+.32*r0+1.15*g),acc=0.,hot=0.;
 if(F2.x>.01){float l=line(v,gv,th)*F2.x;acc=l*tone;hot=l*g;}
 // Silk: a second sheet of thread laid a few degrees across the first
 if(F3.x>.01){float an=.20+.10*sin(T*.021),w=(q.y*cos(an)+q.x*sin(an)+(n(vec2(q.x*1.9-T*.05,q.y*3.+4.))-.5)*.10*F3.w-nt.x*.6)*Y.z,gw=length(vec2(dFdx(w),dFdy(w))),r2=h(vec2(floor(w),9.));
  float l=line(w,gw,U*(.36+.3*r2+.9*g))*F3.x;acc=1.-(1.-acc)*(1.-l*(.17+.15*r2+.5*g));hot=max(hot,l*g*.8);}
 // Grains: a drift of points, gathered along the same contours
 if(F2.z>.01){float dn=Y.z*1.15;mat2 tw0=mat2(.819,.574,-.574,.819);vec2 k=tw0*p*dn;k.x+=.5*mod(floor(k.y),2.);vec2 c=floor(k),jit=vec2(h(c+.5),h(c+9.5))*.64-.32,pk=c+.5+jit;pk.x-=.5*mod(c.y,2.);vec2 pc=pk*tw0/dn;vec3 nc=notes(pc);
  float fc=field(pc,mat2(ct,-st,st,ct)*pc)+nc.x,w=pow(.5+.5*cos(6.2832*fc*F3.z*1.4),2.),gg=min(nc.y,1.2),tw=h(c+31.);
  float rad=min(.17,.03+.11*w*(.25+.75*tw*tw)+.14*gg)*m/dn,ds=length(p-pc)*m,l=smoothstep(rad+.7*U,max(0.,rad-.7*U),ds)*F2.z*(.16+.5*w+.6*gg)*(.55+.45*sin(T*(.3+tw)+tw*40.)*.6+.2);
  acc=max(acc,l);hot=max(hot,l*gg);}
 col=mix(col,mix(D,vec3(1),.12),min(acc,1.)*(1.-.35*W.z));col+=D*hot*.30;
 col+=mix(D,ramp(uv.y+.25),.35)*(1.-exp(-nt.z*.9))*F3.y*.55;
 if(W.y>.01){vec2 k=vec2(uv.x*R.x/m*70.+uv.y*6.*(.5-W.x),uv.y*9.+Z*(1.6+h(vec2(floor(uv.x*R.x/m*70.+uv.y*6.*(.5-W.x)),3.))*1.4));float r=h(floor(k));col+=D*step(1.-.10*W.y,r)*smoothstep(.5,0.,abs(fract(k.x)-.5)*2.2)*smoothstep(0.,.9,fract(k.y))*.13;}
 if(W.w>.01){for(int k=0;k<3;k++){float z=8.+7.*float(k);vec2 a=p*z+vec2(sin(Z*.3+float(k))*.4+Z*W.x*.7,Z*(.5+.2*float(k)));vec2 i=floor(a);float r=h(i+float(k)*9.);vec2 c0=vec2(.5)+.3*vec2(sin(r*40.),cos(r*71.));col+=vec3(1)*step(1.-.35*W.w,r)*smoothstep(.10,.0,length(fract(a)-c0))*.4;}}
 col=mix(col,vec3(dot(col,vec3(.3,.6,.1))),W.z*.08);col*=1.-.16*dot(p,p);
 col=min(col,1.)-max(col-.9,0.)*.25;
 col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));
 col+=(h(gl_FragCoord.xy+fract(T)*61.)-.5)*(.012+.03*W.z);o=vec4(col*P,1);}`;

export class View {
  constructor(canvas) {
    this.c = canvas; this.notes = []; this.s = null; this.pal = null; this.cur = {}; this.q = 1; this.slow = 0; this.t0 = performance.now(); this.presence = 0; this.cell = [0, 0]; this.hold = null; this.kept = new Map(); this.clock = () => Date.now() / 1000;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; });
    canvas.addEventListener('webglcontextrestored', () => this.init());
    this.init(); requestAnimationFrame(t => this.frame(t));
  }
  init() {
    const gl = this.gl = this.c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return;
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
    const loc = {}; this.u = k => loc[k] ??= gl.getUniformLocation(p, k);
  }
  feel(s) { this.s = s; }
  at(lat, lon) { this.cell = cellOf(lat, lon); this.kept.clear(); }
  note(e, delay = 0) { // Ground and beds move the whole field; the rest are plucks
    if (e.role === 0) return; this.notes.push({ ...e, at: performance.now() / 1000 + delay }); if (this.notes.length > 90) this.notes.shift();
  }
  /** How light the picture is where the words sit, counting the fade up from black. */
  get light() { if (!this.pal) return 0; const p = this.pal; return (p[2][0] * .85 + p[1][0] * .15) * this.presence ** .73; }
  frame(ms) {
    requestAnimationFrame(t => this.frame(t)); const gl = this.gl, s = this.s; if (!gl || !s) return;
    const dt = Math.min(.2, (ms - (this.last ?? ms)) / 1000); this.last = ms;
    // Give up resolution before giving up smoothness.
    if (dt > .026) this.slow++; else this.slow = Math.max(0, this.slow - .5); if (this.slow > 40 && this.q > .45) { this.q *= .85; this.slow = 0; this.fine = 0; this.wait = Math.min(3600, (this.wait || 45) * 2); }
    // Try for the detail back after a good stretch, waiting longer each time it fails.
    this.fine = this.slow > 5 ? 0 : (this.fine || 0) + dt; if (this.q < 1 && this.fine > this.wait) { this.q = Math.min(1, this.q / .85); this.fine = 0; }
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.q, w = Math.max(2, innerWidth * dpr | 0), h = Math.max(2, innerHeight * dpr | 0);
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } gl.viewport(0, 0, w, h);
    const k = 1 - Math.exp(-dt * .9), to = palette(s); this.pal = this.pal ? this.pal.map((x, i) => mix(x, to[i], k)) : to;
    const c = this.cur, ease = (n, v) => c[n] = c[n] === undefined ? v : c[n] + (v - c[n]) * k; this.presence = Math.min(1, this.presence + dt / 2.5);
    const ax = Math.max(w / h, 1) * .5, ay = Math.max(h / w, 1) * .5, m = Math.min(w, h), now = performance.now() / 1000, u = this.u;
    gl.uniform2f(u('R'), w, h); const T = (ms - this.t0) / 1000, turn = T % 10000; gl.uniform1f(u('T'), (turn < 5000 ? turn : 10000 - turn) + 40); gl.uniform1f(u('Z'), T % 5000); // drift out and back, so days pass without a jump
    gl.uniform1f(u('U'), dpr * Math.max(1, Math.min(innerWidth, innerHeight) / 900)); gl.uniform1f(u('P'), this.presence);
    const f = this.form = formNow(this.cell, this.clock(), s, this.hold, this.kept), k2 = 1 - Math.exp(-dt * .4), G = n => { const i = 'f_' + n; return c[i] = c[i] === undefined ? f[n] : c[i] + (f[n] - c[i]) * k2; }, small = Math.min(innerWidth, innerHeight);
    // Lines gather as the music does. Never finer than the eye can follow, on a phone or a wall.
    const L = ease('L', Math.min(small / 9.5, 120 * small / innerHeight) / f.gap * (.84 + .3 * (s.intensity || 0)));
    gl.uniform4f(u('F1'), G('strata'), G('rings'), G('terrain'), G('tilt')); gl.uniform4f(u('F2'), G('lines'), G('bands'), G('dots'), G('sheen')); gl.uniform4f(u('F3'), G('weave'), G('glow'), G('layers'), G('warp')); gl.uniform2f(u('F4'), G('poles'), G('agate'));
    'ABCD'.split('').forEach((n, i) => gl.uniform3fv(u(n), rgb(this.pal[i])));
    gl.uniform4f(u('W'), ease('wind', s.wind), ease('rain', s.rain), ease('haze', s.haze), ease('snow', s.snow));
    gl.uniform4f(u('X'), ease('glow', Math.min(1, s.light * .55 + s.golden * .85) * (1 - s.cloud * .6)), ease('night', s.night), ease('cloud', s.cloud), ease('tide', s.tide));
    gl.uniform4f(u('Y'), ease('int', s.intensity || 0), ease('aur', s.aurora), L, s.moonalt > 0 ? s.lit : 0);
    const X = az => Math.sin(-az) * ax * .84, Yy = al => (Math.min(al, 65) / 65 - .38) * ay * 1.35;
    gl.uniform2f(u('S'), ease('sx', X(s.sunaz)), ease('sy', Yy(s.alt))); gl.uniform2f(u('M'), ease('mx', X(s.moonaz)), ease('my', Yy(s.moonalt)));
    // Circles gather round whichever light is up; otherwise round a point that belongs to the place.
    const lamp = s.alt > -3 ? [c.sx, c.sy] : s.moonalt > 3 ? [c.mx, c.my] : [f.home[0] * ax * 1.3, f.home[1] * ay * 1.3];
    gl.uniform2f(u('H'), ease('hx', lamp[0]), ease('hy', lamp[1])); gl.uniform2f(u('V'), ease('vx', Math.sin(s.windaz)), ease('vy', Math.cos(s.windaz)));
    const N = new Float32Array(MAX * 4), K = new Float32Array(MAX * 4); let j = 0;
    this.notes = this.notes.filter(e => now - e.at < (e.role === 1 ? 14 : 7));
    for (let i = this.notes.length - 1; i >= 0 && j < MAX; i--) {
      const e = this.notes[i], a = now - e.at; if (a < 0) continue; const pt = Math.min(1, Math.max(0, (e.midi - 34) / 62)), j1 = Math.sin(e.id * .0129) * .5, j2 = Math.sin(e.id * .0073) * .5;
      const bed = e.role === 1, bass = e.role === 6, beat = e.role === 7, lev = Math.min(1, e.level * (bed ? .55 : bass ? 1.1 : beat ? .4 : 1.7)) * (bed ? 1 - Math.exp(-a * .8) : 1);
      N.set([(-e.az / 3.3) * ax * 1.6 + j1 * .22, (pt - .5) * ay * 1.6 + j2 * .10, a, lev], j * 4);
      K.set([bed ? .9 : bass ? .75 : beat ? .12 : .34 - .14 * pt, pt, bed ? .3 : bass ? .9 : beat ? 4 : .85 + .5 * pt, bed ? 16 : bass ? 18 : 90 + 60 * pt], j * 4); j++;
    }
    gl.uniform1i(u('Q'), j); gl.uniform4fv(u('N'), N); gl.uniform4fv(u('K'), K); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
