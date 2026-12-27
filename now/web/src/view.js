import { palette, mix, rgb } from './colour.js';
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const MAX = 32;
const FS = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 R;uniform float T,U;uniform vec3 A,B,C,D;uniform vec4 W,X,Y;uniform vec2 S,M;uniform float P;uniform vec4 N[${MAX}],K[${MAX}];uniform int Q;
// W wind,rain,haze,snow  X glow,night,cloud,tide  Y intensity,aurora,lines,moonlit
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 ramp(float t){t=clamp(t,0.,1.);return t<.5?mix(C,B,smoothstep(0.,.5,t)):mix(B,A,smoothstep(.5,1.,t));}
void main(){
 float m=min(R.x,R.y);vec2 uv=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/m;float w=.2+W.x*1.5;
 float f=fb(p*.8+vec2(T*.012*w,-T*.008));
 vec3 col=ramp(uv.y*.82+.09+(f-.47)*.55);
 vec2 sd=p-S;float sun=exp(-dot(sd,sd)*(3.2-1.8*W.z));col=mix(col,D,sun*.62*X.x);
 vec2 md=p-M;col+=D*exp(-dot(md,md)*7.)*.16*Y.w*X.y;
 if(Y.y>.02){float au=n(vec2(p.x*2.2+T*.05,T*.04))*smoothstep(.05,.5,uv.y)*exp(-pow((uv.y-.72-.12*sin(p.x*2.+T*.1))*5.,2.));col+=vec3(.12,.75,.45)*au*Y.y*.55+vec3(.4,.1,.6)*au*au*Y.y*.35;}
 // Threads
 float L=Y.z,base=uv.y*L,hs=R.y/m,acc=0.,hot=0.,px=1./m;
 float amp=.018+.05*w;
 for(int k=-6;k<=6;k++){
  float id=floor(base)+float(k),ly=(id+.5)/L;vec2 lp=vec2(p.x,(ly-.5)*hs);float r0=h(vec2(id,7.));
  float d=(n(vec2(lp.x*1.5+T*.09*w,ly*6.+T*.03))-.5)*amp*1.5+(n(vec2(lp.x*4.5-T*.2*w,ly*21.))-.5)*amp*.35;
  d+=sin(T*.11+ly*5.)*X.w*.018;
  float g=0.;
  for(int i=0;i<Q;i++){vec2 r=lp-N[i].xy;float a=N[i].z,wd=K[i].x,e=exp(-r.y*r.y*K[i].w)*exp(-r.x*r.x/(wd*wd*(1.+a*.8)));float v=N[i].w*exp(-a*K[i].z)*e;d+=v*.105*cos(a*(3.2+4.5*K[i].y)-abs(r.x)*(9.+9.*K[i].y))*(1.-exp(-a*16.));g+=v;}
  g=min(g,1.2);float dy=(uv.y-ly)*hs-d,th=px*U*(.42+.32*r0+1.15*g);
  float l=smoothstep(th+px*U*.75,max(0.,th-px*U*.75),abs(dy));
  acc=max(acc,l*(.20+.16*r0+.12*Y.x+.62*g));hot=max(hot,l*g);
 }
 col=mix(col,mix(D,vec3(1),.12),min(acc,1.)*(1.-.35*W.z));col+=D*hot*.30;
 if(W.y>.01){vec2 q=vec2(uv.x*R.x/m*70.+uv.y*6.*(.5-W.x),uv.y*9.+T*(1.6+h(vec2(floor(uv.x*R.x/m*70.+uv.y*6.*(.5-W.x)),3.))*1.4));float r=h(floor(q));col+=D*step(1.-.10*W.y,r)*smoothstep(.5,0.,abs(fract(q.x)-.5)*2.2)*smoothstep(0.,.9,fract(q.y))*.13;}
 if(W.w>.01){for(int k=0;k<3;k++){float z=8.+7.*float(k);vec2 q=p*z+vec2(sin(T*.3+float(k))*.4+T*W.x*.7,T*(.5+.2*float(k)));vec2 id=floor(q);float r=h(id+float(k)*9.);vec2 c0=vec2(.5)+.3*vec2(sin(r*40.),cos(r*71.));col+=vec3(1)*step(1.-.35*W.w,r)*smoothstep(.10,.0,length(fract(q)-c0))*.4;}}
 col=mix(col,vec3(dot(col,vec3(.3,.6,.1))),W.z*.08);col*=1.-.16*dot(p,p);
 col=min(col,1.)-max(col-.9,0.)*.25;
 col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));
 col+=(h(gl_FragCoord.xy+fract(T)*61.)-.5)*(.012+.03*W.z);o=vec4(col*P,1);}`;

export class View {
  constructor(canvas) {
    this.c = canvas; this.notes = []; this.s = null; this.pal = null; this.cur = {}; this.q = 1; this.slow = 0; this.t0 = performance.now(); this.presence = 0;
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
  note(e, delay = 0) { // Ground and beds move the whole field; the rest are plucks
    if (e.role === 0) return; this.notes.push({ ...e, at: performance.now() / 1000 + delay }); if (this.notes.length > 90) this.notes.shift();
  }
  get light() { if (!this.pal) return 0; const p = this.pal; return p[2][0] * .7 + p[1][0] * .3; }
  frame(ms) {
    requestAnimationFrame(t => this.frame(t)); const gl = this.gl, s = this.s; if (!gl || !s) return;
    const dt = Math.min(.2, (ms - (this.last ?? ms)) / 1000); this.last = ms;
    // Give up resolution before giving up smoothness.
    if (dt > .026) this.slow++; else this.slow = Math.max(0, this.slow - .5); if (this.slow > 40 && this.q > .45) { this.q *= .85; this.slow = 0; }
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.q, w = Math.max(2, innerWidth * dpr | 0), h = Math.max(2, innerHeight * dpr | 0);
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } gl.viewport(0, 0, w, h);
    const k = 1 - Math.exp(-dt * .9), to = palette(s); this.pal = this.pal ? this.pal.map((x, i) => mix(x, to[i], k)) : to;
    const c = this.cur, ease = (n, v) => c[n] = c[n] === undefined ? v : c[n] + (v - c[n]) * k; this.presence = Math.min(1, this.presence + dt / 2.5);
    const ax = Math.max(w / h, 1) * .5, ay = Math.max(h / w, 1) * .5, m = Math.min(w, h), now = performance.now() / 1000, u = this.u;
    gl.uniform2f(u('R'), w, h); gl.uniform1f(u('T'), (ms - this.t0) / 1000 % 5000 + 40); gl.uniform1f(u('U'), dpr * Math.max(1, Math.min(innerWidth, innerHeight) / 900)); gl.uniform1f(u('P'), this.presence);
    'ABCD'.split('').forEach((n, i) => gl.uniform3fv(u(n), rgb(this.pal[i])));
    gl.uniform4f(u('W'), ease('wind', s.wind), ease('rain', s.rain), ease('haze', s.haze), ease('snow', s.snow));
    gl.uniform4f(u('X'), ease('glow', Math.min(1, s.light * .55 + s.golden * .85) * (1 - s.cloud * .6)), ease('night', s.night), ease('cloud', s.cloud), ease('tide', s.tide));
    gl.uniform4f(u('Y'), ease('int', s.intensity || 0), ease('aur', s.aurora), Math.max(38, Math.min(120, innerHeight / 9.5)), s.moonalt > 0 ? s.lit : 0);
    const X = az => Math.sin(-az) * ax * .84, Yy = al => (Math.min(al, 65) / 65 - .38) * ay * 1.35;
    gl.uniform2f(u('S'), ease('sx', X(s.sunaz)), ease('sy', Yy(s.alt))); gl.uniform2f(u('M'), ease('mx', X(s.moonaz)), ease('my', Yy(s.moonalt)));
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
