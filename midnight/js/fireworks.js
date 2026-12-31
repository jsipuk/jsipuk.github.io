// The firework engine. Nothing is simulated step by step: every spark's position
// is a closed-form function of its age, solved on the GPU from gravity and drag.
// So any moment of the show can be drawn on its own, in any order.
import { gl, program, bindTex, noAttribs, texture, rand, clamp, smooth, V } from './gl.js';

const HASH = `
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
float h1(uint n){return float(pcg(n))*(1./4294967296.);}
vec3 h3(uint n){uint a=pcg(n),b=pcg(a+1u),c=pcg(b+7u);return vec3(a,b,c)*(1./4294967296.);}`;

const VS = HASH + `
uniform mat4 uVP;uniform vec3 uEye,uO,uB,uR,uU,uC1,uC2;uniform vec2 uRes;
uniform vec4 uP,uQ,uS,uE;   // P speed drag life trail | Q gravity jitter width glitter | S colourChange strobe mode row | E emission spread twist segs
uniform float uT,uN,uClip,uGain;uniform uint uSeed;uniform sampler2D uShape;uniform vec3 uWind;
out vec3 vC;out vec3 vL;flat out uint vId;flat out vec2 vG;
const float TAU=6.2831853;
vec3 fall(vec3 v,float t,float k,float g){float e=(1.-exp(-k*t))/k;return v*e-vec3(0,g,0)*(t-e)/k;}
int mode;vec3 dir,off;float spd,born;
void star(uint i){
  uint s=uSeed*7919u+i*13u;vec3 r=h3(s);born=0.;off=vec3(0);spd=uP.x*(1.-uQ.y*r.z);
  float fi=(float(i)+.5)/uN;
  if(mode==1){float a=TAU*(fi+r.x*.004);dir=uR*cos(a)+uU*sin(a);}
  else if(mode==2){vec4 q=texelFetch(uShape,ivec2(int(i),int(uS.w)),0);dir=uR*q.x+uU*q.y;spd=uP.x*(1.+(r.z-.5)*uQ.y);}
  else if(mode==3||mode==6){float a=TAU*r.x,c=uE.y*sqrt(r.y);dir=normalize(uU+(uR*cos(a)+cross(uU,uR)*sin(a))*c);born=r.z*uE.x;spd=uP.x*(1.-uQ.y*h1(s+5u));}
  else if(mode==4){off=uB*r.x;dir=normalize(vec3(r.y-.5,-.2,r.z-.5));born=h1(s+5u)*uE.x;spd=uP.x*r.z;}
  else if(mode==5){float cap=floor(r.x*32.);born=h1(s+5u)*uE.x;float a=TAU*cap/32.+uE.z*(born);vec3 rd=uR*cos(a)+uU*sin(a),tg=uU*cos(a)-uR*sin(a);off=rd*60.;dir=normalize(rd+tg*(r.y-.5+uE.w)*uE.y+cross(uR,uU)*(r.z-.5)*uE.y);spd=uP.x*(1.-uQ.y*h1(s+9u));}
  else{
    float y=1.-2.*fi,a=2.39996323*float(i)+r.x*.6;y=clamp(y+(r.y-.5)*.08,-1.,1.);float q=sqrt(1.-y*y);dir=vec3(cos(a)*q,y,sin(a)*q);
    if(mode==7){float arm=floor(r.x*11.);vec3 k=h3(uSeed+uint(arm)*31u)*2.-1.;k.y=k.y*.5+.35;dir=normalize(normalize(k)+(r-.5)*.09);spd=uP.x*(.35+.65*r.z);}
    dir=normalize(dir.x*uR+dir.y*uU+dir.z*cross(uR,uU));
  }
}
vec3 at(float t){
  float a=max(0.,t-born);
  if(mode==2){float e=1.-exp(-uP.y*a*1.6);float g=max(0.,a-uE.x);return uO+dir*spd*e+vec3(0,-1,0)*uQ.x*g*g*.5*min(1.,.3+g*.3)+uWind*g*.4;}
  vec3 p=uO+off+fall(dir*spd,a,uP.y,uQ.x)+uWind*a*a*.12/(1.+a*.25);
  return p;
}
void main(){
  uint i=uint(gl_InstanceID);mode=int(uS.z);vId=uSeed+i*101u;
  star(i);vec3 r=h3(uSeed*31u+i*17u+3u);
  float life=uP.z*(.72+.28*r.x),age=uT-born;
  int row=gl_VertexID>>1;float side=float(gl_VertexID&1)*2.-1.,f=float(row)/uE.w;
  if(mode==5)f=float(row)/7.;
  if(age<=0.||age>life+.02){gl_Position=vec4(0,0,9,1);return;}
  float tl=min(uP.w*(.75+.5*r.y),age);
  float ta=uT-tl*f;
  vec3 p=at(ta);
  // crossette: each star snaps into four halfway through
  if(uE.z>0.&&mode==0){float ts=uE.z,g=ta-ts;if(g>0.){uint q=i%4u;vec3 a=normalize(cross(dir,vec3(.3,1,.2))),b=cross(dir,a);vec3 c=q==0u?a:q==1u?-a:q==2u?b:-b;p+=c*uP.x*.42*(1.-exp(-2.2*g))/2.2;}}
  vec4 c0=uVP*vec4(p,1);
  vec4 c1=uVP*vec4(at(ta-.012-uP.w*.02),1);
  if(c0.w<.5||c1.w<.5||p.y<uClip){gl_Position=vec4(0,0,9,1);return;}
  vec2 d=(c0.xy/c0.w-c1.xy/c1.w)*uRes;float L=length(d);d=L>.02?d/L:vec2(0,1);
  float px=uQ.z*uRes.y*.9/c0.w*(1.-.55*f);
  float w=max(px,1.15);float cover=clamp(px/w,0.,1.);cover=mix(cover,1.,.18);
  vec2 n=vec2(-d.y,d.x);
  vec2 o=n*side*w;if(row==0)o+=d*w;else if(f>=.999)o-=d*w*.3;
  gl_Position=vec4(c0.xy+o/uRes*2.*c0.w,c0.zw);
  float k=age/life,ct=smoothstep(uS.x-.09,uS.x+.09,k+(r.z-.5)*.05);
  vec3 col=mix(uC1,uC2,ct);
  if(uE.y<0.)col=dot(dir,uB)>0.?uC1:uC2;                         // two-tone shell
  float hot=exp(-age*7.);col=mix(col,vec3(1.,.93,.8)*max(1.4,dot(col,vec3(.5))),hot*.8);
  float b=(1.+2.6*exp(-age*9.))*smoothstep(1.,.62,k);
  if(uS.y>0.){float q=h1(uSeed+i*77u+uint(floor((uT+r.x*3.)*uS.y)));b*=mix(1.,q>.62?3.4:.06,smoothstep(.22,.42,k));}
  if(mode==2)b*=1.9*(.8+.35*sin(uT*9.+r.y*40.));
  b*=1.-pow(f,.8);
  vC=col*b*cover*uGain;vL=vec3(f*tl*uP.x*.10,side,f);vG=vec2(uQ.w*smoothstep(.0,.18,f+k*.6),uT);
}`;
const FS = HASH + `
in vec3 vC;in vec3 vL;flat in uint vId;flat in vec2 vG;out vec4 o;
void main(){
  float a=1.-abs(vL.y);a=a*a*(3.-2.*a);
  float g=1.;
  if(vG.x>0.){uint n=vId*3u+uint(floor(vL.x*2.6+400.))*193u;float q=h1(n+uint(floor(vG.y*21.))*7u);g=mix(1.,q>.7?3.1:.10,vG.x);}
  o=vec4(vC*a*g,0.);
}`;

// Drones: points of light that slide from one shape to the next.
const DVS = HASH + `
uniform mat4 uVP;uniform vec3 uO,uR,uU,uC1,uC2;uniform vec2 uRes,uRows;uniform float uT,uK,uAll,uSize,uClip,uFly;uniform sampler2D uShape;
out vec3 vC;out vec2 vP;
void main(){
  uint i=uint(gl_InstanceID);vec3 r=h3(i*37u+5u);
  vec4 a=texelFetch(uShape,ivec2(int(i),int(uRows.x)),0),b=texelFetch(uShape,ivec2(int(i),int(uRows.y)),0);
  float k=clamp(uK*1.55-r.x*.55,0.,1.);k=k*k*(3.-2.*k);
  vec2 q=mix(a.xy,b.xy,k);float dep=sin(k*3.14159)*(r.y-.5)*.9;
  vec3 p=uO+(uR*q.x+uU*q.y)*uSize+cross(uR,uU)*dep*uSize*.5;
  p+=(vec3(sin(uT*1.1+r.x*40.),sin(uT*1.3+r.y*40.),sin(uT*.9+r.z*40.))*.35);
  p=mix(vec3(uO.x+(r.x-.5)*300.,-4.,uO.z+(r.y-.5)*120.),p,clamp(uFly*1.6-r.z*.6,0.,1.));
  vec4 c=uVP*vec4(p,1);vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  if(p.y<uClip||c.w<1.){gl_Position=vec4(0,0,9,1);return;}
  float px=max(1.5,1.35*uRes.y/c.w);
  gl_Position=vec4(c.xy+e*px/uRes*2.*c.w,c.zw);vP=e;
  float on=mix(a.w,b.w,k);
  vC=mix(uC1,uC2,clamp(q.y*.9+.5,0.,1.))*uAll*on*(.8+.4*r.z)*min(1.,pow(1.35*uRes.y/c.w/px,2.))*smoothstep(0.,.25,uFly);
}`;
const DFS = `in vec3 vC;in vec2 vP;out vec4 o;void main(){float d=dot(vP,vP);if(d>1.)discard;o=vec4(vC*(exp(-d*4.)*1.7),0.);}`;

export const SHAPE_W = 1600, ROWS = 48;
// Real firework chemistry: the metal in the star decides the colour.
export const COL = {
  strontium: [1.0, .10, .07], calcium: [1.0, .34, .05], sodium: [1.0, .62, .12], gold: [1.0, .56, .20], barium: [.16, 1.0, .28],
  copper: [.12, .38, 1.0], purple: [.62, .16, 1.0], magnesium: [.95, .97, 1.0], pink: [1.0, .22, .5], aqua: [.10, .92, .86], ember: [.9, .24, .05], lemon: [.92, 1.0, .22],
};

// speed, drag, life, trail | gravity, jitter, width, glitter | colour change, strobe, mode | emission, spread, twist, segments
const K = {
  peony:      { n: 300, p: [128, 1.55, 2.5, .13], q: [8.5, .06, .75, 0], cc: .55, seg: 3, light: 1 },
  chrys:      { n: 260, p: [135, 1.35, 3.2, .62], q: [8, .05, .55, .55], cc: .62, seg: 7, light: 1.1 },
  dahlia:     { n: 90, p: [150, 1.5, 2.9, .22], q: [9, .02, 1.5, 0], cc: .6, seg: 4, light: 1 },
  willow:     { n: 230, p: [92, 1.25, 6.0, 1.5], q: [9.5, .12, .5, .95], cc: .7, seg: 11, light: 1.25 },
  brocade:    { n: 300, p: [150, 1.12, 5.4, 1.15], q: [10, .1, .55, .9], cc: .78, seg: 10, light: 1.2 },
  palm:       { n: 260, p: [125, 1.1, 3.6, 1.0], q: [12, .3, .8, .7], cc: .7, seg: 9, mode: 7, light: 1.1 },
  ring:       { n: 110, p: [120, 1.55, 2.5, .12], q: [8, .02, 1.0, 0], cc: .6, seg: 3, mode: 1, light: .7 },
  crossette:  { n: 128, p: [110, 1.2, 3.0, .5], q: [8, .03, .8, .3], cc: .7, seg: 7, split: .95, light: .9 },
  strobe:     { n: 240, p: [104, 1.45, 4.4, .05], q: [5, .3, 1.0, 0], cc: .9, seg: 2, strobe: 13, light: 1.1 },
  crackle:    { n: 420, p: [118, 1.5, 3.1, .06], q: [7, .4, .9, 0], cc: .35, seg: 2, strobe: 24, light: 1.1 },
  twotone:    { n: 320, p: [130, 1.5, 2.7, .16], q: [8.5, .05, .8, 0], cc: .9, seg: 3, spread: -1, light: 1 },
  shape:      { n: 520, p: [70, 1.5, 3.6, .10], q: [9, .03, .9, 0], cc: .8, seg: 3, mode: 2, hold: 1.7, light: .9 },
  text:       { n: 1500, p: [70, 1.5, 6.2, .09], q: [9, .012, 1.0, 0], cc: .72, seg: 3, mode: 2, hold: 4.2, light: 1.3 },
  mine:       { n: 170, p: [150, 1.25, 2.6, .34], q: [10, .55, .75, .3], cc: .7, seg: 6, mode: 3, emit: .12, spread: .34, light: .7 },
  comet:      { n: 26, p: [175, .95, 2.7, .75], q: [11, .3, 1.3, .7], cc: .8, seg: 9, mode: 3, emit: .06, spread: .10, light: .4 },
  gerb:       { n: 360, p: [62, 1.15, 1.7, .30], q: [10, .4, .42, .4], cc: .7, seg: 5, mode: 3, emit: 4, spread: .16, light: .5 },
  waterfall:  { n: 1300, p: [9, .9, 1.55, .26], q: [15, .4, .20, .5], cc: .8, seg: 4, mode: 4, emit: 7, light: 1 },
  wheel:      { n: 1500, p: [92, 1.35, 1.7, .34], q: [7, .35, .5, .4], cc: .6, seg: 7, mode: 5, emit: 5, spread: .35, light: 1.6 },
  lift:       { n: 90, p: [7, 1.3, .75, .10], q: [9, .5, .28, .5], cc: .5, seg: 3, light: 0 },
};
export const KINDS = Object.keys(K);

export class Fireworks {
  constructor() {
    this.pr = program(VS, FS, 'spark'); this.dr = program(DVS, DFS, 'drone');
    this.data = new Float32Array(SHAPE_W * ROWS * 4);
    this.shape = texture(SHAPE_W, ROWS, { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, data: this.data, filter: gl.NEAREST });
    this.rows = {}; this.next = 0; this.live = []; this.density = 1; this.gentle = false;
    this.drones = null;
    for (const c of ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '7b', '2b']) this.glyph(c, c.replace('b', ''));
    this.shapeRow('heart', heart); this.shapeRow('star', star); this.shapeRow('smile', smile); this.shapeRow('clock', clock); this.shapeRow('cloud', scatter);
    this.shapeRow('zero', t => [Math.cos(t * 6.2832) * .5, Math.sin(t * 6.2832) * .5, 1]);
  }
  upload(row) { gl.bindTexture(gl.TEXTURE_2D, this.shape); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, SHAPE_W, 1, gl.RGBA, gl.FLOAT, this.data.subarray(row * SHAPE_W * 4, (row + 1) * SHAPE_W * 4)); }
  slot(name) { if (this.rows[name]) return this.rows[name].row; const row = this.next < ROWS - 8 ? this.next++ : ROWS - 8 + (this.spin = ((this.spin || 0) + 1) % 8); for (const k in this.rows) if (this.rows[k].row === row) delete this.rows[k]; return row; }
  shapeRow(name, fn) {
    const row = this.slot(name), r = rand(7 + row);
    for (let i = 0; i < SHAPE_W; i++) { const [x, y, w] = fn((i * .61803398875) % 1, r); this.data.set([x, y, r(), w], (row * SHAPE_W + i) * 4); }
    this.upload(row); return (this.rows[name] = { row, w: 1 });
  }
  // Words are drawn to a canvas, then sampled on a hexagonal grid until the count fits.
  glyph(name, text, count = SHAPE_W) {
    if (this.rows[name]) return this.rows[name];
    const row = this.slot(name), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), H = 128;
    const font = `${H}px "Hammersmith One", "Gill Sans", sans-serif`;
    x.font = font; const W = Math.ceil(x.measureText(text).width) + 24; c.width = W; c.height = H * 1.5; x.font = font; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(text, 12, H * 1.12);
    const px = x.getImageData(0, 0, W, c.height).data, hit = (u, v) => px[((v | 0) * W + (u | 0)) * 4 + 3] > 110;
    let lo = 1.5, hi = 30, pts = [];
    for (let k = 0; k < 16; k++) {
      const s = (lo + hi) / 2, out = []; let odd = 0;
      for (let v = 2; v < c.height; v += s * .866, odd ^= 1) for (let u = odd * s / 2; u < W; u += s) if (hit(u, v)) out.push([u, v]);
      if (out.length > count) lo = s; else { hi = s; pts = out; }
    }
    pts.sort((a, b) => a[0] - b[0]);
    const cap = H * .72, base = H * 1.12;
    for (let i = 0; i < SHAPE_W; i++) {
      const p = pts.length ? pts[Math.floor(i * pts.length / SHAPE_W)] : [0, 0], dup = pts.length && i && Math.floor((i - 1) * pts.length / SHAPE_W) === Math.floor(i * pts.length / SHAPE_W);
      this.data.set([(p[0] - W / 2) / cap, (base - p[1]) / cap - .5, 0, pts.length ? (dup ? .0 : 1) : 0], (row * SHAPE_W + i) * 4);
    }
    this.upload(row); return (this.rows[name] = { row, w: (W - 24) / cap });
  }

  /** Add a burst. t is when it breaks; if lift is given, a rocket climbs to it first. */
  add(b) { b.k = K[b.kind]; b.seed = (b.seed || (this.auto = (this.auto || 1) + 1)) >>> 0; b.end = b.t + b.k.p[2] * (b.life || 1) + (b.k.emit || 0) * (b.dur ? b.dur / (b.k.emit || 1) : 1); b.from = b.lift ? b.t - b.lift.d : b.t; this.live.push(b); return b; }
  clear() { this.live.length = 0; }
  prune(t) { this.live = this.live.filter(b => b.end > t); }

  /** The brightest bursts become lights for the city, the river and the smoke. */
  lights(t, max = 8) {
    const L = [];
    for (const b of this.live) {
      const a = t - b.t; if (a < 0 || a > b.end - b.t || !b.k.light) continue;
      const life = b.end - b.t, s = b.size || 1, flash = this.gentle ? .8 : 3.2;
      let i = b.k.light * s * s * (flash * Math.exp(-a * 7) + Math.pow(clamp(1 - a / life), 1.6)) * (b.bright || 1);
      if (b.k.emit > 1) i = b.k.light * s * smooth(0, .4, a) * clamp((life - a) / 1.5) * (b.bright || 1);
      if (i < .01) continue;
      const m = smooth(.5, .8, a / life), c = V.mix(b.c1, b.c2 || b.c1, m), h = Math.exp(-a * 5);
      const mid = b.to ? [(b.x + b.to[0]) / 2, b.y - 5, (b.z + b.to[2]) / 2] : [b.x, b.y - a * a * 1.2, b.z];
      L.push({ p: mid, c: V.mix(c, [1, .9, .75], h * .7), i, r: 70 * s });
    }
    L.sort((a, b) => b.i - a.i);
    // Merge the overflow into the last light, so a huge barrage still lights the river.
    if (L.length > max) { let extra = 0; for (let i = max; i < L.length; i++) extra += L[i].i; L.length = max; for (const l of L) l.i += extra / max * .35; }
    return L;
  }

  draw(t, cam, res, clip = -1e9, far = 1) {
    const { p, u } = this.pr; gl.useProgram(p); noAttribs();
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform2f(u.uRes, res[0], res[1]); gl.uniform1f(u.uClip, clip); gl.uniform3f(u.uWind, 3.2, .15, -1.4);
    bindTex(0, this.shape, u.uShape);
    for (const b of this.live) {
      if (t < b.from || t > b.end) continue;
      if (b.lift && t < b.t + .5) this.rocket(b, t, u);
      const a = t - b.t; if (a <= 0) continue;
      const k = b.k, s = b.size || 1, mode = k.mode || 0;
      let n = Math.round(k.n * (mode === 2 ? 1 : this.density) * (b.count || 1)); if (mode === 2) n = b.n || k.n;
      let R = b.R, U = b.U;
      if (mode === 2 || b.face) { const f = V.norm([cam.eye[0] - b.x, 0, cam.eye[2] - b.z]); R = [f[2], 0, -f[0]]; U = [0, 1, 0]; if (cam.flip) R = [f[2], 0, -f[0]]; }
      if (!R) { const r = rand(b.seed), a1 = r() * 6.28, a2 = (r() - .5) * 1.5; R = [Math.cos(a1), 0, Math.sin(a1)]; U = V.norm([Math.sin(a1) * Math.sin(a2), Math.cos(a2), -Math.cos(a1) * Math.sin(a2)]); b.R = R; b.U = U; }
      const speed = b.speed || k.p[0] * s, shapeScale = b.scale || k.p[0] * s;
      gl.uniform3f(u.uO, b.x, b.y, b.z); gl.uniform3fv(u.uR, R); gl.uniform3fv(u.uU, U);
      gl.uniform3fv(u.uB, b.to ? [b.to[0] - b.x, b.to[1] - b.y, b.to[2] - b.z] : (b.axis || [.6, .7, .35]));
      gl.uniform3fv(u.uC1, b.c1); gl.uniform3fv(u.uC2, b.c2 || b.c1);
      gl.uniform4f(u.uP, mode === 2 ? shapeScale : speed, k.p[1], k.p[2] * (b.life || 1), k.p[3] * (b.trail || 1));
      gl.uniform4f(u.uQ, k.q[0], k.q[1], k.q[2] * Math.sqrt(s) * (b.width || 1), k.q[3]);
      gl.uniform4f(u.uS, k.cc, this.gentle ? 0 : (k.strobe || 0), mode, b.row || 0);
      gl.uniform4f(u.uE, mode === 2 ? (b.hold ?? k.hold) : (b.dur || k.emit || 0), k.spread || 0, mode === 5 ? (b.spin || 0) : (k.split || 0), mode === 5 ? (b.swirl || 0) : k.seg);
      gl.uniform1f(u.uN, n); gl.uniform1f(u.uT, a); gl.uniform1ui(u.uSeed, b.seed); gl.uniform1f(u.uGain, 3.5 * (b.bright || 1) * far * (this.gentle ? .8 : 1) * (b.kind === 'text' ? 1.25 : 1));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (mode === 5 ? 8 : k.seg + 1) * 2, n);
    }
  }
  // The rising comet: a handful of small sparks shed along the climb.
  rocket(b, t, u) {
    const L = b.lift, k = K.lift, P = q => { const e = 1 - Math.pow(1 - clamp(q), 1.7); return [L.x + (b.x - L.x) * e + Math.sin(q * 21 + b.seed) * .7, L.y + (b.y - L.y) * e, L.z + (b.z - L.z) * e]; };
    const now = (t - b.from) / L.d;
    for (let j = 0; j < 7; j++) {
      const q = now - j * .035; if (q <= 0 || q > 1) continue;
      const o = P(q), o2 = P(q - .03), d = V.sub(o, o2), dl = V.len(d) || 1;
      gl.uniform3fv(u.uO, o); gl.uniform3fv(u.uU, V.mul(d, 1 / dl)); gl.uniform3f(u.uR, 1, 0, 0); gl.uniform3f(u.uB, 0, 1, 0);
      gl.uniform3fv(u.uC1, j ? COL.gold : COL.magnesium); gl.uniform3fv(u.uC2, COL.ember);
      gl.uniform4f(u.uP, j ? 5 : 1.4, 1.3, 1, .4); gl.uniform4f(u.uQ, 9, .6, j ? .3 : .8, .6); gl.uniform4f(u.uS, .5, 0, 0, 0); gl.uniform4f(u.uE, 0, 0, 0, 3);
      const n = j ? 9 : 5; gl.uniform1f(u.uN, n); gl.uniform1f(u.uT, .10 + j * .06); gl.uniform1ui(u.uSeed, (b.seed * 13 + j * 7 + ((t * 30) | 0)) >>> 0); gl.uniform1f(u.uGain, j ? 2.4 * (1 - j / 8) : 3);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 8, n);
    }
  }
  drawDrones(d, t, cam, res, clip = -1e9) {
    if (!d || d.fly <= 0 || d.gain <= 0) return;
    const { p, u } = this.dr; gl.useProgram(p); noAttribs();
    const f = V.norm([cam.eye[0] - d.o[0], 0, cam.eye[2] - d.o[2]]);
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform2f(u.uRes, res[0], res[1]); gl.uniform1f(u.uClip, clip);
    gl.uniform3fv(u.uO, d.o); gl.uniform3f(u.uR, f[2], 0, -f[0]); gl.uniform3f(u.uU, 0, 1, 0); gl.uniform3fv(u.uC1, d.c1); gl.uniform3fv(u.uC2, d.c2);
    gl.uniform2f(u.uRows, d.a, d.b); gl.uniform1f(u.uK, d.k); gl.uniform1f(u.uT, t); gl.uniform1f(u.uAll, d.gain); gl.uniform1f(u.uSize, d.size); gl.uniform1f(u.uFly, d.fly);
    bindTex(0, this.shape, u.uShape); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, SHAPE_W);
  }
}

// Shapes as parametric curves: x, y in roughly [-.5, .5], then brightness.
const heart = (t, r) => { const a = t * 6.2832, k = r() < .72 ? 1 : .55; return [16 * Math.sin(a) ** 3 / 34 * k, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 34 * k + .04, 1]; };
const star = t => { const s = t * 10, i = Math.floor(s), f = s - i, P = j => { const a = j * Math.PI / 5 + Math.PI / 2, q = j % 2 ? .21 : .52; return [Math.cos(a) * q, Math.sin(a) * q]; }, a = P(i), b = P(i + 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 1]; };
const smile = (t, r) => { const q = r(); if (q < .62) return [Math.cos(t * 6.2832) * .5, Math.sin(t * 6.2832) * .5, 1]; if (q < .86) { const a = Math.PI * (1.15 + t * .7); return [Math.cos(a) * .32, Math.sin(a) * .32 + .02, 1]; } const s = t < .5 ? -1 : 1, a = t * 12.5664; return [s * .17 + Math.cos(a) * .045, .15 + Math.sin(a) * .06, 1]; };
const clock = (t, r) => { const q = r(); if (q < .5) return [Math.cos(t * 6.2832) * .5, Math.sin(t * 6.2832) * .5, 1]; if (q < .7) { const h = Math.floor(t * 12) / 12 * 6.2832, k = .40 + r() * .06; return [Math.sin(h) * k, Math.cos(h) * k, 1]; } if (q < .87) return [(r() - .5) * .012 - .004, r() * .40, 1]; const k = r() * .27; return [-Math.sin(.18) * k, Math.cos(.18) * k, 1]; };
const scatter = (t, r) => { const a = t * 6.2832, k = Math.sqrt(r()); return [Math.cos(a) * k * 1.5, Math.sin(a) * k * .42, 1]; };
