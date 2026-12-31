// The frame: sky, city, river, smoke and sparks, then bloom and film response.
import { gl, program, bindTex, target, multisampled, texture, fullscreen, noAttribs, QUAD, M, V, clamp, hdr } from './gl.js';
import { City, LIGHTS } from './city.js';

const RAY = `out vec3 vD;out vec2 uv;uniform mat4 uInv;uniform vec3 uEye;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;vec4 a=uInv*vec4(p,1,1);vD=a.xyz/a.w-uEye;gl_Position=vec4(p,1,1);}`;
// Light scattered towards the eye by haze between here and there: one arctangent per lamp.
const HALO = `vec3 halo(vec3 ro,vec3 rd,float far){vec3 s=vec3(0);for(int i=0;i<uLN;i++){vec3 q=ro-uL[i].xyz;float b=dot(rd,q),c=dot(q,q),k=inversesqrt(max(c-b*b,60.));float a=k*(atan((far+b)*k)-atan(b*k));s+=uLC[i]*a*uL[i].w*uL[i].w*(.35+.65*k*28.);}return s;}`;
const SKY = LIGHTS + HALO + `in vec3 vD;out vec4 o;uniform vec3 uEye;uniform float uT,uStars;uniform sampler2D uNoise;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
 vec3 c=mix(vec3(.050,.030,.036),vec3(.0045,.0065,.018),pow(min(1.,y*2.1),.55));
 vec2 q=d.xz/(d.y+.16)*.035+uT*vec2(.0006,.0002);
 float n=texture(uNoise,q).x*.6+texture(uNoise,q*3.1+.3).y*.28+texture(uNoise,q*8.+.7).z*.14;
 float cl=smoothstep(.46,.86,n)*smoothstep(-.02,.22,d.y);
 vec3 sp=d*190.,ip=floor(sp);float s=h(ip);vec3 fp=fract(sp)-.5;float st=step(.9955,s)*smoothstep(.26,.0,length(fp))*(.6+.4*sin(uT*3.*s+s*900.));
 c+=vec3(.8,.88,1.)*st*.8*uStars*(1.-cl)*smoothstep(.03,.4,d.y);
 c+=cl*(vec3(.060,.038,.036)*(1.-y*.75)+uAmb*.30*(.4+n));
 vec3 hl=halo(uEye,d,5200.)*.000021;c+=hl/(1.+dot(hl,vec3(.33))*1.1);
 o=vec4(c,1.);}`;

const WVS = `uniform mat4 uVP;uniform vec3 uEye;out vec3 vP;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=vec3(p.x*7000.,0.,p.y*7000.);gl_Position=uVP*vec4(vP,1);}`;
const WFS = LIGHTS + `in vec3 vP;out vec4 o;uniform vec3 uEye;uniform vec2 uRes;uniform float uT;uniform sampler2D uRef,uNoise;
void main(){
 vec3 V=uEye-vP;float D=length(V);V/=D;vec2 p=vP.xz;
 vec3 a=texture(uNoise,p*.0061+uT*vec2(.0030,.0042)).xyz-.5,b=texture(uNoise,p*.023+uT*vec2(-.009,.012)).yzx-.5,c=texture(uNoise,p*.11+uT*vec2(.03,-.022)).zxy-.5,e=texture(uNoise,p*.41+uT*vec2(-.05,.06)).xyz-.5;
 vec2 n=a.xy*.10+b.xy*.12+c.xy*.12+e.xy*.10;
 vec2 uv=gl_FragCoord.xy/uRes;
 float gr=clamp(V.y,0.,1.);vec2 off=vec2(n.x*.10,n.y*.34)*(.35+.30*smoothstep(0.,.25,gr));
 vec3 r=vec3(0);float w=0.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 for(int i=0;i<9;i++){float k=(float(i)+j)/9.*2.-1.;float g=exp(-k*k*2.6);vec2 q=uv+off+vec2(k*.004*(c.y*6.),k*(.055+.05*b.y));q.y=min(q.y,.998);r+=min(texture(uRef,clamp(q,.002,.998)).rgb,vec3(14.))*g;w+=g;}
 r/=w;
 float F=.03+.97*pow(1.-clamp(gr+abs(n.y)*.25,0.,1.),4.2);F=clamp(F*1.05,0.,.92);
 vec3 deep=vec3(.010,.013,.014)+uAmb*vec3(.10,.13,.13);
 for(int i=0;i<uLN;i++){vec3 d=uL[i].xyz-vP;float q=dot(d,d);vec3 l=d*inversesqrt(q),h=normalize(l+V);float s=pow(max(dot(normalize(vec3(n.x*2.2,1.,n.y*2.2)),h),0.),90.);deep+=uLC[i]*(s*1.4+.018)/(1.+q/(uL[i].w*uL[i].w*4.));}
 vec3 col=mix(deep,r,F);
 float f=1.-exp(-max(0.,D-120.)*.00030);col=mix(col,vec3(.026,.019,.029)+uAmb*.10,f*.55);
 o=vec4(col,1.);}`;

const HAZE = LIGHTS + HALO + `in vec3 vD;in vec2 uv;out vec4 o;uniform vec3 uEye;uniform mat4 uInv;uniform float uHaze;uniform sampler2D uDepth;
void main(){float z=texture(uDepth,uv).r;vec4 p=uInv*vec4(uv*2.-1.,z*2.-1.,1);float d=length(p.xyz/p.w-uEye);o=vec4(z>=1.?vec3(0):halo(uEye,normalize(vD),min(d,5200.))*.000021*uHaze,0.);o.rgb/=1.+dot(o.rgb,vec3(.33))*1.1;}`;
const PVS = LIGHTS + `layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;uniform mat4 uVP;uniform vec3 uX,uY,uEye;out vec2 vQ,vN;out vec4 vC;out vec4 vS;
void main(){vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float s=sin(aB.y*6.28+aB.z*.05),c=cos(aB.y*6.28+aB.z*.05);vec3 w=aA.xyz+(uX*e.x+uY*e.y)*aA.w;
 vec3 l=uAmb*.22+vec3(.040,.028,.031);for(int i=0;i<uLN;i++){vec3 d=uL[i].xyz-aA.xyz;l+=uLC[i]*.075/(1.+dot(d,d)/(uL[i].w*uL[i].w*.8));}
 float near=smoothstep(20.,120.,length(aA.xyz-uEye));l/=1.+dot(l,vec3(.33))*.8;vQ=e;vN=mat2(c,s,-s,c)*e*.17+aB.y*7.;vC=vec4(l,aB.x*near);gl_Position=uVP*vec4(w,1);vS=gl_Position;}`;
const PFS = `in vec2 vQ,vN;in vec4 vC,vS;out vec4 o;uniform sampler2D uNoise,uDepth;uniform vec2 uNF;
float lin(float z){return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(z*2.-1.)*(uNF.y-uNF.x));}
void main(){float r=dot(vQ,vQ);if(r>1.)discard;float n=texture(uNoise,vN).x*.65+texture(uNoise,vN*2.7+.4).y*.35;float a=smoothstep(.30,.80,n+.30-r*.62)*(1.-r);
 vec2 q=vS.xy/vS.w*.5+.5;float d=lin(texture(uDepth,q).r)-vS.w;a*=clamp(d/40.,0.,1.)*vC.a;o=vec4(vC.rgb*(.6+n*.8),1.)*a;}`;

const COPY = `in vec2 uv;out vec4 o;uniform sampler2D uTex;void main(){o=texture(uTex,uv);}`;
const DOWN = `in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uFirst;
vec3 s(vec2 d){vec3 c=min(texture(uTex,uv+d*uPx).rgb,vec3(40.));return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.05):c;}
void main(){vec3 c=s(vec2(0))*.125+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125+(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;o=vec4(max(c,vec3(0)),1.);}`;
const UP = `in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=texture(uTex,uv).rgb*4.;c+=(texture(uTex,uv+vec2(uPx.x,0)).rgb+texture(uTex,uv-vec2(uPx.x,0)).rgb+texture(uTex,uv+vec2(0,uPx.y)).rgb+texture(uTex,uv-vec2(0,uPx.y)).rgb)*2.;
 c+=texture(uTex,uv+uPx).rgb+texture(uTex,uv-uPx).rgb+texture(uTex,uv+vec2(uPx.x,-uPx.y)).rgb+texture(uTex,uv+vec2(-uPx.x,uPx.y)).rgb;o=vec4(c/16.*uK,1.);}`;
const FINAL = `in vec2 uv;out vec4 o;uniform sampler2D uTex,uBloom;uniform float uExp,uT,uGlow,uAsp,uBlur;uniform vec4 uFade;uniform vec2 uC;
vec3 film(vec3 x){x*=.82;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=uv-.5;float r=dot(d*vec2(min(uAsp,1.3),1),d*vec2(min(uAsp,1.3),1));vec2 ca=d*r*.003;
 vec3 c=vec3(texture(uTex,uv-ca).r,texture(uTex,uv).g,texture(uTex,uv+ca).b);
 if(uBlur>0.){vec3 s=vec3(0);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<14;i++){float k=(float(i)+j)/14.*uBlur;s+=texture(uTex,mix(uv,uC,k)).rgb;}c=s/14.;}
 c=c+texture(uBloom,uv).rgb*uGlow;c*=uExp*(1.-r*.62);
 float l=dot(c,vec3(.25,.6,.15));c=mix(c,vec3(l),smoothstep(4.,24.,l)*.22);
 c=film(c);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.55);c=mix(c,uFade.rgb,uFade.a);
 c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;o=vec4(c,1.);}`;

const NEAR = 1.5, FAR = 9500, MAXP = 260;

export function camera(eye, look, fovy, asp, roll = 0, near = NEAR, far = FAR) {
  const view = M.look(eye, look, [0, 1, 0], roll), proj = M.persp(fovy, asp, near, far), vp = M.mul(proj, view);
  return { eye, look, fovy, asp, view, proj, vp, inv: M.inv(vp), x: [view[0], view[4], view[8]], y: [view[1], view[5], view[9]] };
}
function mirrored(c) {
  const S = M.id(); S[5] = -1; const vp = M.mul(c.vp, S);
  return { ...c, eye: [c.eye[0], -c.eye[1], c.eye[2]], vp, inv: M.inv(vp), flip: true };
}

export class Renderer {
  constructor(noise) {
    this.noise = noise; const P = (a, b, n) => program(a, b, n);
    this.sky = P(RAY, SKY, 'sky'); this.water = P(WVS, WFS, 'water'); this.haze = P(RAY, HAZE, 'haze'); this.puff = P(PVS, PFS, 'puff');
    this.copy = P(QUAD, COPY, 'copy'); this.down = P(QUAD, DOWN, 'down'); this.up = P(QUAD, UP, 'up'); this.final = P(QUAD, FINAL, 'final');
    this.buf = gl.createBuffer(); this.pv = gl.createVertexArray(); gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, MAXP * 32, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    this.pd = new Float32Array(MAXP * 8); this.q = { scale: 1, ref: .5, msaa: 4, puffs: 1 };
  }
  resize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (this.w === w && this.h === h && this.made === this.q.msaa + '/' + this.q.ref) return;
    this.made = this.q.msaa + '/' + this.q.ref;
    for (const t of [this.ms, this.main, this.ref, this.smoke, ...(this.chain || [])]) t && t.free(); if (this.dt) gl.deleteTexture(this.dt);
    this.w = w; this.h = h; this.ms = multisampled(w, h, this.q.msaa);
    this.dt = texture(w, h, { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT, filter: gl.NEAREST });
    this.main = target(w, h, { depthTex: this.dt }); this.ref = target(w * this.q.ref, h * this.q.ref, { depth: true }); this.smoke = target(w / 4, h / 4);
    this.chain = []; let a = w / 2, b = h / 2; for (let i = 0; i < 7 && Math.min(a, b) > 6; i++) { this.chain.push(target(a, b)); a /= 2; b /= 2; }
  }
  into(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : gl.drawingBufferWidth, t ? t.h : gl.drawingBufferHeight); }
  skyPass(S, c) { const { p, u } = this.sky; gl.useProgram(p); gl.uniformMatrix4fv(u.uInv, false, c.inv); gl.uniform3fv(u.uEye, c.eye); gl.uniform1f(u.uT, S.t); gl.uniform1f(u.uStars, S.stars); City.lights(u, S.lights, S.amb); bindTex(0, this.noise, u.uNoise); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); fullscreen(); gl.depthMask(true); }
  additive(on) { if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } }

  london(S, cam, city, fw) {
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1);
    // 1. The upside-down world, for the river to look at.
    const mc = mirrored(cam), rr = [this.ref.w, this.ref.h];
    this.into(this.ref); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    city.draw(S, mc, rr, .0); this.skyPass(S, mc); this.additive(true); city.points(S, mc, rr, .3); fw.draw(S.t, mc, rr, .5, 1.25); fw.drawDrones(S.drones, S.t, mc, rr, .5); this.additive(false);
    // 2. The right way up.
    this.into(this.ms); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const res = [this.w, this.h]; city.draw(S, cam, res);
    { const { p, u } = this.water; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform2f(u.uRes, this.w, this.h); gl.uniform1f(u.uT, S.t + 100); City.lights(u, S.lights, S.amb); bindTex(0, this.ref.tex, u.uRef); bindTex(1, this.noise, u.uNoise); noAttribs(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    this.skyPass(S, cam);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.f); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // 3. Haze and drifting smoke, at quarter size, lit by whatever is burning.
    this.into(this.smoke); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    { const { p, u } = this.haze; gl.useProgram(p); gl.uniformMatrix4fv(u.uInv, false, cam.inv); gl.uniform3fv(u.uEye, cam.eye); gl.uniform1f(u.uHaze, 1); City.lights(u, S.lights, S.amb); bindTex(0, this.dt, u.uDepth); fullscreen(); }
    const n = this.fillPuffs(S);
    if (n) { const { p, u } = this.puff; gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pd.subarray(0, n * 8)); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uX, cam.x); gl.uniform3fv(u.uY, cam.y); gl.uniform3fv(u.uEye, cam.eye); gl.uniform2f(u.uNF, NEAR, FAR); City.lights(u, S.lights, S.amb); bindTex(0, this.noise, u.uNoise); bindTex(1, this.dt, u.uDepth); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.pv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    this.into(this.main); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(this.copy.p); bindTex(1, null); bindTex(0, this.smoke.tex, this.copy.u.uTex); fullscreen();
    // 4. Fire.
    gl.enable(gl.DEPTH_TEST); this.additive(true); city.points(S, cam, res); fw.draw(S.t, cam, res); fw.drawDrones(S.drones, S.t, cam, res); this.additive(false);
  }
  fillPuffs(S) {
    let n = 0; const d = this.pd, lim = MAXP * this.q.puffs | 0;
    for (let j = S.smoke.length - 1; j >= 0 && n < lim; j--) {
      const b = S.smoke[j], a = S.t - b.t; if (a < .15 || a > 13) continue;
      for (let k = 0; k < b.n && n < lim; k++) {
        const h = Math.sin(b.seed * 12.9 + k * 78.2) * 43758.5, r1 = h - Math.floor(h), h2 = Math.sin(b.seed * 3.7 + k * 41.3) * 9631.7, r2 = h2 - Math.floor(h2), an = r1 * 6.28, R = b.r * (.25 + .7 * r2) * (1 - Math.exp(-a * 1.6));
        const x = b.x + Math.cos(an) * R + a * 3.4, y = b.y + (r2 - .55) * b.r * 1.1 * (1 - Math.exp(-a * 1.6)) - a * .8, z = b.z + Math.sin(an) * R - a * 1.6;
        d.set([x, y, z, b.r * (.45 + r1 * .3) * (.45 + 1.05 * (1 - Math.exp(-a * .5))), .34 * b.a * Math.min(1, a / .8) * Math.pow(1 - a / 13, 1.5), r1, a, 0], n * 8); n++;
      }
    }
    return n;
  }
  present({ exposure = 1, glow = .16, fade = [0, 0, 0, 0], t = 0, blur = 0, centre = [.5, .5] } = {}) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const C = this.chain;
    { const { p, u } = this.down; gl.useProgram(p); let src = this.main; C.forEach((c, i) => { this.into(c); bindTex(0, src.tex, u.uTex); gl.uniform2f(u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(u.uFirst, i ? 0 : 1); fullscreen(); src = c; }); }
    { const { p, u } = this.up; gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = C.length - 1; i > 0; i--) { this.into(C[i - 1]); bindTex(0, C[i].tex, u.uTex); gl.uniform2f(u.uPx, 1 / C[i].w, 1 / C[i].h); gl.uniform1f(u.uK, .92); fullscreen(); } gl.disable(gl.BLEND); }
    this.into(null); const { p, u } = this.final; gl.useProgram(p); bindTex(0, this.main.tex, u.uTex); bindTex(1, C[0].tex, u.uBloom);
    gl.uniform1f(u.uExp, exposure); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uT, t); gl.uniform1f(u.uAsp, this.w / this.h); gl.uniform4fv(u.uFade, fade); gl.uniform1f(u.uBlur, blur); gl.uniform2fv(u.uC, centre); fullscreen();
  }
}
