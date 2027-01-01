/* scene.js: the sky, the clouds, the runway and the planes. Raw WebGL2, no library.
   Metres. The runway starts at z = 0 and runs towards -z (west). Planes arrive from +z (east). North is +x.
   GP.scene(canvas) gives { draw(view), size(scale), ok }. A view is a plain object; landing.js and ui.js make them. */
(GP => {
  const { clamp, mix, smooth } = GP.core, rad = Math.PI / 180;
  const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((x, i) => mix(x, b[i], t)) };

  /* Sky colours by how high the sun is, in degrees. Linear light. */
  const SKY = [[-18, [.003, .006, .017], [.010, .016, .034], [.02, .01, .01], [0, 0, 0]], [-10, [.006, .014, .045], [.028, .044, .095], [.10, .04, .03], [0, 0, 0]], [-5, [.016, .040, .125], [.105, .110, .185], [.62, .22, .08], [.05, .02, .01]], [0, [.050, .115, .30], [.42, .30, .27], [1.5, .58, .16], [1.5, .62, .24]], [5, [.085, .20, .48], [.62, .52, .42], [1.3, .74, .30], [2.3, 1.35, .72]], [15, [.095, .245, .58], [.56, .66, .76], [.66, .56, .38], [2.9, 2.35, 1.75]], [45, [.080, .225, .60], [.50, .66, .84], [.42, .42, .36], [3.2, 2.95, 2.55]]];
  function palette(alt) { let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0])), m = k => V.mix(a[k], b[k], t); return { alt, zen: m(1), hor: m(2), glow: m(3), sun: m(4), night: smooth(-2, -12, alt) }; }
  const dir = (alt, az) => [Math.cos(alt * rad) * Math.cos(az * rad), Math.sin(alt * rad), Math.cos(alt * rad) * Math.sin(az * rad)];
  const css = (c, e = 1) => 'rgb(' + c.map(x => { x *= e; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return Math.round(255 * Math.pow(clamp(x), 1 / 2.2)); }) + ')';

  const HEAD = `#version 300 es
precision highp float; precision highp sampler3D;
uniform vec3 uCam, uSun, uZen, uHor, uGlow, uSunCol, uMoon; uniform mat3 uRot; uniform vec2 uTan; uniform float uNight, uPhase, uT, uFog;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 air(vec3 d){ float h=max(d.y,0.), s=max(dot(d,uSun),0.), az=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5)),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-h*4.)); c+=uGlow*(exp(-h*9.)*(pow(az,5.)*.55+.05)+pow(s,10.)*.2+pow(s,90.)*.35); return c; }
`;
  const QUAD = `#version 300 es
out vec2 v; void main(){ v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }`;
  const WORLD = HEAD + `in vec2 v; out vec4 o; uniform float uWet, uRow[20], uRows, uWordW, uWordZ, uWordStep, uTwo, uShade, uDay; uniform vec4 uPool; uniform vec3 uPlane; uniform sampler2D uWords;
float box(float x,float a,float b,float w){ return clamp((x-a)/w+.5,0.,1.)*clamp((b-x)/w+.5,0.,1.); }
void main(){ vec3 d=normalize(uRot*vec3(v*uTan,-1.)), c;
  if(d.y>0.||uCam.y<0.){ c=air(d);
    if(uNight>.01){ vec3 p=d*190., i=floor(p), f=fract(p)-.5; float h=h31(i); if(h>.991){ float b=(h-.991)/.009; c+=vec3(.9,.95,1.1)*uNight*b*b*.8*smoothstep(.34,.02,length(f))*(.75+.25*sin(uT*(1.+b*3.)+h*900.))*smoothstep(0.,.2,d.y); } }
    float m=dot(d,uMoon); if(m>.99&&uMoon.y>-.05){ float R=.0155; vec3 r=normalize(cross(uMoon,vec3(0,1,0))), u=cross(r,uMoon); vec2 q=vec2(dot(d,r),dot(d,u))/R; float l=dot(q,q); float a=6.28318*uPhase;
      if(l<1.){ vec3 n=vec3(q,sqrt(1.-l)); float lit=smoothstep(-.06,.16,dot(n,vec3(sin(a),0.,-cos(a)))); float sea=.78+.22*vn(q*2.6+7.)*1.3; c=mix(c,c+vec3(1.,.96,.88)*1.5*sea*lit,smoothstep(1.,.93,l)*mix(.35,1.,uNight)); }
      c+=vec3(.5,.6,.8)*.10*exp(-sqrt(l)*.55)*uNight*(.5-.5*cos(a)); }
    float s=dot(d,uSun); c+=uSunCol*smoothstep(.99988,.99996,s)*14.*smoothstep(-.02,.02,uSun.y+.01);
  } else {
    float t=uCam.y/-d.y; vec3 p=uCam+d*t; float wx=max(fwidth(p.x),.001), wz=max(fwidth(p.z),.001), far=clamp(1.-wz/60.,0.,1.);
    vec3 up=mix(uHor,uZen,.5), light=up*.9+uSunCol*max(uSun.y,0.)*.75;
    float n=vn(p.xz*.011), n2=vn(p.xz*.13), n3=mix(.5,vn(p.xz*1.7),clamp(1.-wz,0.,1.));
    vec3 g=mix(vec3(.030,.050,.022),vec3(.062,.072,.030),n)*(.72+.36*n2+.2*n3); g*=1.+.14*sin(p.x*.28)*clamp(1.-wz*.4,0.,1.);
    float rw=box(p.x,-29.,29.,wx)*box(p.z,-2860.,70.,wz), tar=box(p.x,-22.6,22.6,wx)*box(p.z,-2800.,0.,wz);
    vec3 a=vec3(.034,.035,.038)*(.8+.4*n3)*(1.-.35*exp(-abs(abs(p.x)-5.)*.35)*box(p.z,-900.,-150.,60.)); float w=0.;
    float z=-p.z; w=max(w,box(z,6.,36.,wz)*step(abs(p.x),21.)*box(abs(fract(p.x/3.5)-.5)*3.5,-1.,.9,wx));
    w=max(w,box(abs(p.x),21.1,22.1,wx)); w=max(w,box(p.x,-.45,.45,wx)*mix(.6,box(mod(z,50.),0.,30.,wz),far)*step(90.,z));
    w=max(w,box(z,300.,345.,wz)*box(abs(p.x),6.,13.,wx)); w=max(w,step(z,800.)*step(140.,z)*box(mod(z,150.),0.,22.,wz)*box(abs(p.x),6.5,12.,wx)*step(.5,abs(z-322.)/40.));
    w*=tar*mix(.55,1.,n3); a=mix(a,vec3(.62),w*.85); g=mix(g,a,rw);
    c=g*light; float wet=uWet*rw*(1.-w*.4);
    vec3 nn=normalize(vec3((vn(p.xz*vec2(2.2,.5))-.5)*.035,1.,(vn(p.xz*vec2(1.1,.7)+9.)-.5)*.05)), rr=reflect(d,nn); rr.y=abs(rr.y); float fr=.03+.97*pow(1.-clamp(dot(-d,nn),0.,1.),5.); c=mix(c,air(rr)*.85,clamp(fr*wet*1.3,0.,.9)*(.55+.45*smoothstep(.3,.7,n2)));
    vec2 k=p.xz-uPlane.xz; float hi=max(uPlane.y-3.,0.); c*=1.-uShade*exp(-hi*.05)*.75*exp(-(k.x*k.x/(40.+hi*20.)+k.y*k.y/(90.+hi*20.)));
    c+=(g*6.+.02)*vec3(1.,.95,.85)*uPool.w*exp(-pow((p.x-uPool.x)/uPool.z,2.)-pow((p.z-uPool.y)/(uPool.z*2.6),2.));
    if(uRows>.5){ float r=(uWordZ-p.z)/uWordStep, i=floor(r), f=fract(r); if(i>=0.&&i<uRows&&abs(p.x)<uWordW*.5){ float hgt=uTwo>.5?.54:.30, y=(f-.22)/hgt; if(y>0.&&y<1.){ vec2 uv=vec2(p.x/uWordW+.5,(i+1.-y)/uRows); float e=uRow[int(i)], m=textureGrad(uWords,uv,vec2(wx/uWordW,0.),vec2(0.,wz/uWordStep/hgt/uRows)).r; c+=mix(vec3(.55,.62,.85),vec3(1.,.90,.66),clamp(e*1.6-.1,0.,1.))*m*e*1.3; c+=vec3(.9,.7,.4)*max(e-.14,0.)*.018*smoothstep(1.,.2,abs(y-.5)*2.); } } }
    vec3 hz=air(normalize(vec3(d.x,.012,d.z))); c=mix(hz,c,exp(-t/uFog));
  }
  o=vec4(c,1.); }`;
  const CLOUD = HEAD + `in vec2 v; out vec4 o; uniform sampler3D uN; uniform vec4 uC; uniform vec3 uWind; uniform float uSteps, uMax, uBelow, uSeed;
float den(vec3 p){ float h=(p.y-uC.x)/(uC.y-uC.x); if(h<0.||h>1.) return 0.; vec3 q=(p+uWind)*vec3(1.,1.5,1.); float big=texture(uN,q*.00016+.37).r, n=texture(uN,q*.00058).r, e=texture(uN,q*.0031+.21).r;
  float top=mix(.30,1.,smoothstep(.30,.72,big*.55+n*.45)), prof=smoothstep(0.,.10,h)*smoothstep(top,top*.62,h); return clamp(((n*.66+big*.34-(1.-uC.z))*3.4-(1.-prof)*1.6-(1.-e)*.55)*prof,0.,1.); }
void main(){ vec3 d=normalize(uRot*vec3(v*uTan,-1.)); float a=(uC.x-uCam.y)/d.y, b=(uC.y-uCam.y)/d.y; if(a>b){ float q=a; a=b; b=q; } if(abs(d.y)<1e-4){ a=0.; b=uCam.y>uC.x&&uCam.y<uC.y?uMax:-1.; } a=max(a,0.); b=min(b,uMax); if(d.y<0.) b=min(b,uCam.y/-d.y); if(b<=a){ o=vec4(0); return; }
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed*5.588,vec2(.06711056,.00583715)))), T=1., mu=dot(d,uSun), ph=mix(.75,1.9*pow(max(mu,0.),6.)+.55,.7); vec3 L=vec3(0), amb=mix(uHor,uZen,.45), sunc=uSunCol*smoothstep(-.10,.02,uSun.y)+uGlow*.25; float P=a; float depth=0.;
  for(float i=0.;i<uSteps;i++){ float u=(i+1.)/uSteps, q=a+(b-a)*pow((i+j)/uSteps,1.6), ds=max((b-a)*(pow(u,1.6)-pow(i/uSteps,1.6)),1.); vec3 p=uCam+d*q; float s=den(p); if(s>.004){ float k=s*uC.w; float l=exp(-(den(p+uSun*60.)*70.+den(p+uSun*190.)*170.+den(p+uSun*480.)*330.)*uC.w*.6), h=clamp((p.y-uC.x)/(uC.y-uC.x),0.,1.);
      vec3 e=sunc*(l*ph*.95+.03*h)+amb*mix(.16,.78,h*h)+vec3(.9,.55,.28)*.012*uNight*(1.-h); float tr=exp(-k*ds); e=mix(air(normalize(vec3(d.x,max(d.y,.01),d.z))),e,exp(-q/uMax*1.5)); L+=T*(1.-tr)*e; T*=tr; if(T<.015) break; } }
  o=vec4(L,1.-T)*smoothstep(0.,1.,1.); }`;
  const PLANE_V = `#version 300 es
in vec3 p; in vec3 n; in float m; uniform mat4 uVP; uniform mat3 uM; uniform vec3 uPos; uniform float uScale, uGear; out vec3 vP, vN, vL; flat out float vM;
void main(){ vec3 q=p; if(m>4.5) q.y=mix(-1.2,q.y,uGear); vL=p; vM=m; vN=uM*n; vP=uM*(q*uScale)+uPos; gl_Position=uVP*vec4(vP,1.); }`;
  const PLANE_F = HEAD + `in vec3 vP, vN, vL; flat in float vM; out vec4 o; uniform vec3 uFin, uFogCol; uniform float uFogA, uTitle, uGlowIn; uniform sampler2D uName;
void main(){ vec3 n=normalize(vN), d=normalize(vP-uCam); if(dot(n,d)>0.) n=-n; vec3 base=vec3(.80,.82,.85); float gloss=.5, em=0.;
  if(vM<.5){ float y=vL.y, z=vL.z; if(uTitle>.5&&abs(vL.x)>.6&&z>-13.5&&z<5.5&&y>.15&&y<1.75){ float u=(z+13.5)/19.; if(vL.x>0.) u=1.-u; u=vL.x>0.?u:u; vec2 uv=vec2(u,1.-(y-.15)/1.6); base=mix(base,vec3(.03,.035,.05),texture(uName,uv).r); }
    if(z>-14.2&&z<10.5){ float w=fract(z*1.15); float a=smoothstep(.24,.30,w)*smoothstep(.76,.70,w)*smoothstep(-.34,-.28,y)*smoothstep(.10,.04,y); base=mix(base,vec3(.05,.06,.08),a); em=a*uGlowIn*step(.28,h21(vec2(floor(z*1.15),vL.x>0.?1.:2.))); }
    if(z<-15.1&&z>-17.0&&y>.45+(z+17.)*.1&&y<1.25){ base=vec3(.03,.035,.045); gloss=1.; em=uGlowIn*.25; } if(y<-1.05) base=mix(base,vec3(.46,.49,.53),.8); if(z>9.5) base=mix(base,uFin,smoothstep(9.5,13.,z+y*1.2)); }
  else if(vM<1.5) base=vec3(.66,.68,.71); else if(vM<2.5) base=uFin; else if(vM<3.5){ base=mix(uFin,vec3(.75),.25); } else if(vM<4.5){ base=vec3(.02); gloss=.1; } else { base=vec3(.07); gloss=.15; }
  vec3 r=reflect(d,n); float fr=.04+.96*pow(1.-max(dot(-d,n),0.),5.); vec3 amb=mix(uHor*.42,uZen*1.15+uHor*.35,n.y*.5+.5), c=base*(amb*.85+uSunCol*max(dot(n,uSun),0.)*.72); vec3 rr=r; rr.y=abs(rr.y); c+=air(rr)*fr*gloss+uSunCol*pow(max(dot(r,uSun),0.),60.)*gloss*1.6+uGlow*pow(max(dot(r,uSun),0.),8.)*gloss*.10; c+=vec3(1.,.78,.45)*em*1.5;
  o=vec4(mix(c,uFogCol,uFogA),1.); }`;
  const DOT_V = `#version 300 es
in vec3 p; in vec4 c; in vec2 s; uniform mat4 uVP; uniform vec3 uCam; uniform float uPx, uBig, uT, uRef, uG[6], uWave, uWaveZ, uFar; out vec4 vC; out float vK;
void main(){ vec3 q=p; if(uRef>.5) q.y=-q.y; float d=length(q-uCam); gl_Position=uVP*vec4(q,1.); float g=s.y<0.?1.:uG[int(s.y)]; float fl=s.y-floor(s.y); vec4 k=c;
  if(s.y>=2.&&s.y<3.) g*=step(.0,0.)*smoothstep(.13,.0,abs(fract(uT*1.6)-fl*1.05)); if(s.y>=3.&&s.y<4.) g*=.8+.2*sin(uT*(1.+fl*3.)+fl*60.);
  if(s.y>=0.&&s.y<2.){ float w=abs(p.z-uWaveZ); g*=mix(1.,.3+.7*smoothstep(uWave+40.,uWave-40.,w)+2.6*exp(-pow((w-uWave)/60.,2.)),step(.0,uWave)); }
  if(uRef>.5){ float a=uCam.y/(uCam.y+abs(q.y)+.01); vec3 h=mix(uCam,q,a); g*=step(abs(h.x),27.)*step(h.z,66.)*.55+.03; }
  float px=s.x*uBig*uPx/max(d,1.), P=max(px,2.2); g*=min(1.,(px/P)*(px/P)*1.6); gl_PointSize=min(P*(uRef>.5?2.6:1.),900.); vC=vec4(k.rgb*g*exp(-d/uFar),k.a*min(g,1.)); vK=uRef; if(gl_Position.w<.1||g<=.0005) gl_Position=vec4(9,9,9,1); }`;
  const DOT_F = `#version 300 es
precision highp float; in vec4 vC; in float vK; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; if(vK>.5) q.x*=3.6; float r=length(q); float a=vC.a>.001?pow(max(1.-r*r,0.),2.6):exp(-r*r*26.)*1.5+.16*pow(max(1.-r,0.),3.); o=vec4(vC.rgb*a,vC.a*a); }`;
  const DOWN = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uD; uniform float uCut; void main(){ vec2 u=v*.5+.5; vec3 c=vec3(0); c+=texture(uS,u+uD*vec2(-1,-1)).rgb+texture(uS,u+uD*vec2(1,-1)).rgb+texture(uS,u+uD*vec2(-1,1)).rgb+texture(uS,u+uD*vec2(1,1)).rgb; c*=.25; if(uCut>0.){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=max(l-uCut,0.)/max(l,1e-4); } o=vec4(c,1); }`;
  const UP = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uD; uniform float uK; void main(){ vec2 u=v*.5+.5; vec3 c=texture(uS,u).rgb*4.; c+=(texture(uS,u+uD*vec2(-1,0)).rgb+texture(uS,u+uD*vec2(1,0)).rgb+texture(uS,u+uD*vec2(0,-1)).rgb+texture(uS,u+uD*vec2(0,1)).rgb)*2.; c+=texture(uS,u+uD).rgb+texture(uS,u-uD).rgb+texture(uS,u+uD*vec2(-1,1)).rgb+texture(uS,u+uD*vec2(1,-1)).rgb; o=vec4(c/16.*uK,1); }`;
  const OVER = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uD; void main(){ vec2 u=v*.5+.5; vec4 c=texture(uS,u)*.36; c+=(texture(uS,u+uD*vec2(1,.5))+texture(uS,u+uD*vec2(-.5,1))+texture(uS,u+uD*vec2(-1,-.5))+texture(uS,u+uD*vec2(.5,-1)))*.16; o=c; }`;
  const FINAL = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS, uB; uniform float uBloom, uExp, uT, uVig, uDim; uniform vec4 uTint; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 u=v*.5+.5; vec3 c=texture(uS,u).rgb+texture(uB,u).rgb*uBloom; c=mix(c,uTint.rgb,uTint.a); c*=uExp*(1.-uVig*dot(v,v)*.5); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c*=uDim; c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018; o=vec4(c,1); }`;

  /* ---------- an airliner, in about 1,900 triangles. Nose towards -z. Parts: 0 body, 1 wing, 2 fin, 3 engine, 4 dark, 5 gear. */
  function airliner() {
    const P = [], N = [], M = [], I = [];
    const tube = (prof, seg, mat, ox = 0, oy = 0) => { const b = P.length / 3; prof.forEach(([z, r, y = 0], i) => { const a = prof[Math.max(0, i - 1)], c = prof[Math.min(prof.length - 1, i + 1)], dz = c[0] - a[0], dr = c[1] - a[1], l = Math.hypot(dz, dr) || 1; for (let k = 0; k <= seg; k++) { const t = k / seg * 2 * Math.PI, s = Math.sin(t), q = Math.cos(t); P.push(ox + s * r, oy + y + q * r, z); N.push(s * dz / l, q * dz / l, -dr / l); M.push(mat); if (i && k) { const e = b + i * (seg + 1) + k; I.push(e, e - 1, e - seg - 1, e - 1, e - seg - 2, e - seg - 1); } } }); };
    tube([[-18.5, .03, -.35], [-18.35, .42, -.33], [-17.9, .82, -.27], [-17, 1.25, -.17], [-15.6, 1.68, -.06], [-13.6, 1.93], [-11.5, 2], [6, 2], [9, 1.86, .12], [12, 1.5, .42], [15, .98, .88], [17.4, .5, 1.28], [18.6, .18, 1.5]], 28, 0);
    const foil = [[0, 0], [.03, .032], [.12, .056], [.3, .064], [.6, .042], [1, .003], [.6, -.022], [.3, -.04], [.12, -.038], [.03, -.024]];
    const loft = (secs, mat, up) => { const b = P.length / 3, n = foil.length; for (const [x, y, z, ch, th = 1] of secs) foil.forEach(([u, v]) => { const t = v * ch * th * 1.15; P.push(...(up ? [x + t, y, z + u * ch] : [x, y + t, z + u * ch])); N.push(0, 0, 0); M.push(mat); }); const F = []; for (let i = 1; i < secs.length; i++) for (let k = 0; k < n; k++) { const a = b + (i - 1) * n + k, c = b + (i - 1) * n + (k + 1) % n, e = a + n, f = c + n; F.push([a, c, e], [c, f, e]); } const l = b + (secs.length - 1) * n; for (let k = 1; k < n - 1; k++) F.push([l, l + k, l + k + 1]);
      for (const f of F) { const [a, c, e] = f.map(i => P.slice(i * 3, i * 3 + 3)), q = V.cross(V.sub(c, a), V.sub(e, a)); for (const i of f) for (let k = 0; k < 3; k++) N[i * 3 + k] += q[k]; I.push(...f); } for (let i = b; i < P.length / 3; i++) { const q = V.norm(N.slice(i * 3, i * 3 + 3)); N.splice(i * 3, 3, ...q); } };
    for (const s of [1, -1]) {
      loft([[s * 1.2, -1.15, -6.1, 7.6], [s * 6.2, -.75, -3.0, 4.5], [s * 12, -.2, -.1, 2.9], [s * 16.9, .3, 2.4, 1.6], [s * 17.35, .75, 2.85, 1.3], [s * 17.6, 2.6, 4, .6]], 1); loft([[s * .4, 1.25, 12.7, 3.5], [s * 6.3, 1.75, 16.1, 1.35]], 1);
      tube([[-6.9, .98], [-7, 1.06], [-6.6, 1.17], [-5.2, 1.2], [-3.4, 1.05], [-2.3, .78], [-1.3, .32], [-.9, .05]], 18, 3, s * 5.75, -2.15); tube([[-6.55, 0], [-6.55, .97]], 18, 4, s * 5.75, -2.15); tube([[-6.56, 0], [-6.9, .22]], 10, 1, s * 5.75, -2.15);
      for (const z of [1.1, 2.1]) for (const o of [-.38, .38]) wheel(s * 3.7 + o, -3.62, z, .58, .2); box(s * 3.7, -2.4, 1.6, .16, 1.2, .16);
    }
    loft([[0, 1.5, 9.6, 6.6, .8], [0, 2.6, 11.6, 5], [0, 8, 16, 2.1]], 2, true); for (const o of [-.24, .24]) wheel(o, -3.76, -13.4, .44, .14); box(0, -2.7, -13.4, .12, 1.05, .12);
    function wheel(x, y, z, r, w) { const b = P.length / 3, S = 12; for (let e = 0; e < 2; e++) for (let k = 0; k <= S; k++) { const t = k / S * 6.2832; P.push(x + (e ? w : -w), y + Math.cos(t) * r, z + Math.sin(t) * r); N.push(0, Math.cos(t), Math.sin(t)); M.push(5); } for (let k = 0; k < S; k++) I.push(b + k, b + k + 1, b + S + 1 + k, b + k + 1, b + S + 2 + k, b + S + 1 + k); for (let e = 0; e < 2; e++) { const c = P.length / 3; for (let k = 0; k <= S; k++) { const t = k / S * 6.2832; P.push(x + (e ? w : -w), y + Math.cos(t) * r, z + Math.sin(t) * r); N.push(e ? 1 : -1, 0, 0); M.push(5); if (k > 1) I.push(c, c + k - 1, c + k); } } }
    function box(x, y, z, a, h, c) { for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]]]) { const b = P.length / 3, s = [a, h, c]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...[x, y, z].map((o, k) => o + (n[k] + u[k] * i + v[k] * j) * s[k])); N.push(...n); M.push(5); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
    return { P, N, M, I };
  }

  /* ---------- every lamp on the airfield, and the towns behind it. group: 0 runway, 1 approach, 2 running strobes, 3 towns, 4 taxiway */
  function lamps() {
    const o = [], L = (x, y, z, c, size, g) => o.push(x, y, z, ...c, 0, size, g); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let z = 0; z >= -2800; z -= 50) for (const s of [-1, 1]) L(s * 23.8, .6, z, z < -2200 ? [1.6, 1.0, .35] : [1.5, 1.32, 1.0], 2.6, 0); for (let z = -30; z >= -2790; z -= 30) L(0, .1, z, z < -2500 ? [1.5, .1, .06] : [.9, .85, .72], 1.3, 0);
    for (let x = -22; x <= 22; x += 2.75) { L(x, .5, 1.5, [.12, 1.7, .55], 2.7, 0); L(x, .5, -2801, [1.9, .1, .06], 2.4, 0); } for (let z = -30; z > -900; z -= 30) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) L(s * (9.5 + k * 1.5), .1, z, [.95, .9, .78], 1.2, 0);
    for (let z = 30; z <= 900; z += 30) { const w = z === 300 ? 7 : 2; for (let k = -w; k <= w; k++) L(k * (w > 2 ? 2.2 : 1.05), 1.4 + z * .002, z, [1.6, 1.45, 1.15], 2.2, 1); } for (let z = 300; z > 30; z -= 30) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) L(s * (9.5 + k * 1.3), 1.4, z, [1.9, .12, .06], 2, 1);
    for (let i = 0; i < 20; i++) L(0, 3, 900 - i * 30, [3.6, 3.8, 4.4], 6, 2 + i / 21); for (let k = 0; k < 4; k++) L(-38 - k * 9, 1, -310, k < 2 ? [2.4, 2.3, 2.1] : [2.6, .12, .06], 3.4, 0);
    for (let z = -60; z > -2780; z -= 40) for (const s of [0, 1]) L(96 + s * 17, .4, z, [.10, .30, 1.7], 1.5, 4);
    for (let c = 0; c < 46; c++) { const a = R() * 6.2832, d = 1500 + Math.pow(R(), .7) * 13000, cx = Math.cos(a) * d, cz = Math.sin(a) * d * 1.3 + 1500, n = 30 + R() * 90 | 0, sp = 160 + R() * 900; for (let i = 0; i < n; i++) { const x = cx + (R() + R() - 1) * sp, z = cz + (R() + R() - 1) * sp, w = R(); if (Math.abs(x) < 260 && z < 2600 && z > -3600) continue; L(x, 2 + R() * 14, z, w < .7 ? [1.1, .62, .26] : w < .93 ? [1, .92, .78] : [.6, .8, 1.1], 9 + R() * 11, 3 + R() * .99); } }
    for (let c = 0; c < 44; c++) { const sd = c % 2 ? 1 : -1, cx = sd * (190 + Math.pow(R(), 1.5) * 1500), cz = 650 + R() * 2300, n = 26 + R() * 44 | 0, an = R() * 3.14, gx = Math.cos(an), gz = Math.sin(an); for (let i = 0; i < n; i++) { const u = (i % 7 - 3) * (24 + R() * 5), w = ((i / 7 | 0) - 3) * 38 + R() * 7, x = cx + u * gx - w * gz, z = cz + u * gz + w * gx, h = R(); if (Math.abs(x) < 130 || z < 500) continue; L(x, 1 + R() * 4, z, h < .78 ? [1.05, .6, .26] : [1, .9, .74], 2.4 + R() * 3, 3 + R() * .99); } }
    for (let r = 0; r < 7; r++) { const a = R() * 6.28, x0 = (R() - .5) * 5000, z0 = (R() - .3) * 9000; for (let i = 0; i < 90; i++) { const x = x0 + Math.cos(a) * i * 62 + Math.sin(i * .07 + r) * 180, z = z0 + Math.sin(a) * i * 62; if (Math.abs(x) < 300 && z < 2600 && z > -3600) continue; L(x, 6, z, [1.05, .58, .22], 10, 3 + R() * .99); } }
    return new Float32Array(o);
  }

  function noise() { /* 48³ of tiling billows */
    const S = 48, out = new Uint8Array(S * S * S); let seed = 99; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const layer = G => { const pts = new Float32Array(G * G * G * 3).map(R), c = S / G; return (x, y, z) => { const gx = x / c | 0, gy = y / c | 0, gz = z / c | 0; let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const a = (gx + i + G) % G, b = (gy + j + G) % G, e = (gz + k + G) % G, q = (a + b * G + e * G * G) * 3, dx = (gx + i + pts[q]) * c - x, dy = (gy + j + pts[q + 1]) * c - y, dz = (gz + k + pts[q + 2]) * c - z, d = dx * dx + dy * dy + dz * dz; if (d < m * c * c) m = d / (c * c); } return 1 - Math.min(1, Math.sqrt(m)); }; };
    const A = layer(4), B = layer(8), C = layer(16); let i = 0; for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out[i++] = clamp(A(x, y, z) * .6 + B(x, y, z) * .32 + C(x, y, z) * .18) * 255; return out;
  }

  GP.scene = canvas => {
    let gl; try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!GP.keep }); } catch {} if (!gl) return { ok: false, draw() { }, size() { } };
    const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear'); let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { try { build(); lost = false; } catch { } });
    let P, field, nField, dyn, dynBuf, plane, nPlane, vol, words, title, W = 0, H = 0, T = {}, scale = 1;
    const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p.h = [...(p.h || []), h]; } gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, vs === PLANE_V ? 'n' : 'c'); gl.bindAttribLocation(p, 2, vs === PLANE_V ? 'm' : 's'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + p.h.map(h => gl.getShaderInfoLog(h)).join(' ') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size }; } return { p, u }; };
    let cur; const use = x => { cur = x; gl.useProgram(x.p); }, set = o => { for (const k in o) { const u = cur.u[k], v = o[k]; if (!u || v == null) continue; u.t === gl.FLOAT ? u.n > 1 ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v) : u.t === gl.FLOAT_VEC2 ? gl.uniform2fv(u.l, v) : u.t === gl.FLOAT_VEC3 ? gl.uniform3fv(u.l, v) : u.t === gl.FLOAT_VEC4 ? gl.uniform4fv(u.l, v) : u.t === gl.FLOAT_MAT3 ? gl.uniformMatrix3fv(u.l, false, v) : u.t === gl.FLOAT_MAT4 ? gl.uniformMatrix4fv(u.l, false, v) : gl.uniform1i(u.l, v); } };
    const bind = (n, t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(k, t); };
    function build() {
      P = { world: prog(QUAD, WORLD), cloud: prog(QUAD, CLOUD), plane: prog(PLANE_V, PLANE_F), dot: prog(DOT_V, DOT_F), down: prog(QUAD, DOWN), up: prog(QUAD, UP), over: prog(QUAD, OVER), final: prog(QUAD, FINAL) };
      const attr = (i, n, st, of) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, of); }, dots = (data, n) => { const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, n); attr(0, 3, 36, 0); attr(1, 4, 36, 12); attr(2, 2, 36, 28); return [a, b]; };
      const f = lamps(); [field] = dots(f, gl.STATIC_DRAW); nField = f.length / 9; [dyn, dynBuf] = dots(new Float32Array(9 * 1500), gl.DYNAMIC_DRAW);
      const a = airliner(); plane = gl.createVertexArray(); gl.bindVertexArray(plane); [[a.P, 3], [a.N, 3], [a.M, 1]].forEach(([d, n], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); attr(i, n, 0, 0); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(a.I), gl.STATIC_DRAW); nPlane = a.I.length; gl.bindVertexArray(null);
      vol = gl.createTexture(); bind(0, vol, gl.TEXTURE_3D); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 48, 48, 48, 0, gl.RED, gl.UNSIGNED_BYTE, noise()); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
      const one = () => { const t = gl.createTexture(); bind(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); return t; }; words = one(); title = one(); W = 0;
    }
    const target = (w, h, depth) => { w = Math.max(1, w | 0); h = Math.max(1, h | 0); const t = gl.createTexture(), f = gl.createFramebuffer(); bind(0, t); hdr ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const o = { t, f, w, h };
      if (depth) { o.m = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.m); o.r = [gl.createRenderbuffer(), gl.createRenderbuffer()]; let n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); for (; ;) { gl.bindRenderbuffer(gl.RENDERBUFFER, o.r[0]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, hdr ? gl.RGBA16F : gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.r[0]); gl.bindRenderbuffer(gl.RENDERBUFFER, o.r[1]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.r[1]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE || !n) break; n = 0; } } return o; };
    const free = o => { if (!o) return; gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); if (o.m) { gl.deleteFramebuffer(o.m); o.r.forEach(r => gl.deleteRenderbuffer(r)); } };
    function fit(cloud) { const w = Math.max(2, canvas.clientWidth * scale | 0), h = Math.max(2, canvas.clientHeight * scale | 0); if (w === W && h === H && T.k === cloud) return; W = canvas.width = w; H = canvas.height = h; free(T.main); free(T.cloud); (T.b || []).forEach(free); T = { k: cloud, main: target(w, h, true), cloud: target(w * cloud, h * cloud), b: [2, 4, 8, 16, 32].map(k => target(w / k, h / k)) }; }
    const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3), into = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
    /* text becomes light: white on black canvas -> texture */
    function paint(tex, w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; fn(x); bind(0, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    const FONT = '700 {}px B612, "Segoe UI", system-ui, sans-serif';
    function setWords(list, two) { const h = two ? 128 : 64, n = Math.max(1, list.length); paint(words, 1024, h * n, x => { x.textAlign = 'center'; x.textBaseline = 'middle'; list.forEach((s, i) => { let L = [s]; if (two && s.length > 15) { const w = s.split(' '); let b = 0, d = 1e9; for (let k = 1; k < w.length; k++) { const q = Math.abs(w.slice(0, k).join(' ').length - w.slice(k).join(' ').length); if (q < d) { d = q; b = k; } } if (b) L = [w.slice(0, b).join(' '), w.slice(b).join(' ')]; } let f = two ? 62 : 54; x.font = FONT.replace('{}', f); const m = Math.max(...L.map(q => x.measureText(q).width)); if (m > 1000) { f = Math.max(26, f * 1000 / m); x.font = FONT.replace('{}', f); } L.forEach((q, k) => x.fillText(q, 512, h * i + h / 2 + (k - (L.length - 1) / 2) * f * 1.02, 1010)); }); }); }
    function setTitle(s) { paint(title, 1024, 96, x => { x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 92; x.font = FONT.replace('{}', f); const m = x.measureText(s).width; if (m > 980) x.font = FONT.replace('{}', f * 980 / m); x.fillText(s, 512, 52, 1000); }); }
    const basis = c => { const f = V.norm(V.sub(c.at, c.pos)); let r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f); if (c.roll) { const a = Math.cos(c.roll), b = Math.sin(c.roll), q = V.add(r.map(x => x * a), u, b); u = V.add(u.map(x => x * a), r, -b); r = q; } return { f, r, u }; };
    const matrix = (c, b, asp) => { const t = Math.tan(c.fov * rad / 2), n = .5, F = 40000, X = [b.r, b.u, b.f.map(x => -x)], e = X.map(a => -V.dot(a, c.pos)), sx = 1 / (t * asp), sy = 1 / t, a = (F + n) / (n - F), d = 2 * F * n / (n - F); return [X[0][0] * sx, X[1][0] * sy, X[2][0] * a, -X[2][0], X[0][1] * sx, X[1][1] * sy, X[2][1] * a, -X[2][1], X[0][2] * sx, X[1][2] * sy, X[2][2] * a, -X[2][2], e[0] * sx, e[1] * sy, e[2] * a + d, -e[2]]; };
    const attitude = (yaw = 0, pitch = 0, roll = 0) => { const c = Math.cos, s = Math.sin, cy = c(yaw), sy = s(yaw), cp = c(pitch), sp = s(pitch), cr = c(roll), sr = s(roll), m = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[j] * b[i * 3] + a[3 + j] * b[i * 3 + 1] + a[6 + j] * b[i * 3 + 2]); return o; }; return m(m([cy, 0, -sy, 0, 1, 0, sy, 0, cy], [1, 0, 0, 0, cp, sp, 0, -sp, cp]), [cr, sr, 0, -sr, cr, 0, 0, 0, 1]); };
    const turn = (m, p, k = 1) => [0, 1, 2].map(i => (m[i] * p[0] + m[3 + i] * p[1] + m[6 + i] * p[2]) * k);

    let frame = 0;
    function draw(v) {
      if (lost) return; fit(v.cloudScale || .4); frame++; const s = v.sky, b = basis(v.cam), asp = W / H, VP = matrix(v.cam, b, asp), ty = Math.tan(v.cam.fov * rad / 2), pal = s.pal, cl = v.cloud || { base: 900, top: 1700, cover: .5, dens: .004, max: 14000 }, t = v.t || 0;
      const base = { uCam: v.cam.pos, uRot: [...b.r, ...b.u, ...b.f.map(x => -x)], uTan: [ty * asp, ty], uSun: s.sunDir, uZen: pal.zen, uHor: pal.hor, uGlow: pal.glow, uSunCol: pal.sun, uNight: pal.night, uMoon: s.moonDir || [0, -1, 0], uPhase: s.phase || .5, uT: t, uFog: v.fog || 7000 };
      into(T.cloud.f, T.cloud.w, T.cloud.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); use(P.cloud); set({ ...base, uN: 0, uC: [cl.base, cl.top, cl.cover, cl.dens], uWind: [t * 6, 0, t * 9 + (cl.slide || 0)], uSteps: v.steps || 22, uMax: cl.max || 14000, uSeed: Math.floor(t * 30) % 8 }); bind(0, vol, gl.TEXTURE_3D); quad();
      into(T.main.m, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); const g = v.ground || {}, hero = (v.planes || [])[0]; use(P.world); bind(0, words);
      set({ ...base, uWords: 0, uWet: g.wet ?? .25, uRow: g.rows || new Float32Array(20), uRows: g.rows ? g.count : 0, uWordW: g.width || 60, uWordZ: g.z || 1500, uWordStep: g.step || 70, uTwo: g.two ? 1 : 0, uPool: g.pool || [0, 0, 20, 0], uPlane: hero && g.shade ? hero.pos : [0, 9999, 0], uShade: g.shade || 0 }); quad();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const G = v.lamps || {}, on = { uVP: VP, uCam: v.cam.pos, uPx: H / (2 * ty), uT: t, uG: [G.runway ?? 1, G.approach ?? 1, G.strobe ?? 0, G.town ?? pal.night, G.taxi ?? 1, 1], uWave: v.wave ?? -1, uWaveZ: v.waveZ ?? -300, uFar: v.lampFar || 14000, uBig: v.lampSize || 1 };
      use(P.dot); gl.bindVertexArray(field); if (v.cam.pos.y !== 0 && (g.wet ?? .25) > .3) { set({ ...on, uRef: 1, uG: on.uG.map(x => x * (g.wet ?? 1)) }); gl.drawArrays(gl.POINTS, 0, nField); } set({ ...on, uRef: 0 }); gl.drawArrays(gl.POINTS, 0, nField); gl.bindVertexArray(null);
      const glow = []; const D = (p, c, size, a = 0, lift = 0) => { if (glow.length > 13400) return; if (lift) p = V.add(p, V.norm(V.sub(v.cam.pos, p)), lift); glow.push(...p, ...c, a, size, -1); }; (v.dots || []).forEach(d => D(d.p, d.c, d.s, d.a));
      use(P.over); bind(0, T.cloud.t); set({ uS: 0, uD: [1 / T.cloud.w, 1 / T.cloud.h] }); quad();
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); use(P.plane); gl.bindVertexArray(plane);
      for (const p of v.planes || []) {
        const m = attitude(p.yaw, p.pitch, p.roll), k = p.scale || 1, at = q => V.add(p.pos, turn(m, q, k)), f = p.fog || 0, beam = (p.lights ?? 1) * (1 - f * .8), fin = p.fin || [.8, .6, .05];
        set({ ...base, uVP: VP, uM: m, uPos: p.pos, uScale: k, uGear: p.gear ?? 0, uFin: fin, uFogCol: p.fogCol || V.mix(pal.hor, pal.zen, .35), uFogA: f, uTitle: p.title ? 1 : 0, uGlowIn: (p.cabin ?? pal.night) * .9, uName: 1 }); bind(1, title); gl.drawElements(gl.TRIANGLES, nPlane, gl.UNSIGNED_SHORT, 0);
        const toCam = V.norm(V.sub(v.cam.pos, p.pos)), nose = turn(m, [0, 0, -1]), face = Math.max(0, V.dot(toCam, nose)), lp = 1.3 * k, bl = (q, w) => (((t + (p.phase || 0)) * .9 + q) % 1) < w ? 1 : 0, vis = 1 - f * .7;
        if (beam > 0) { const w = Math.pow(face, 7) * .8 + Math.pow(face, 60) * .6, c = [3 * w * beam, 2.8 * w * beam, 2.4 * w * beam]; for (const q of [[-1.9, -1.2, -7.4], [1.9, -1.2, -7.4]]) D(at(q), c, (p.flare || 7) * k, 0, 2 * k); D(at([0, -2.6, -13.6]), c.map(x => x * .6), (p.flare || 7) * .7 * k, 0, 1 * k); }
        const nav = (p.nav ?? 1) * vis; D(at([17.6, 1.4, 3.6]), [.06 * nav, 1.5 * nav, .4 * nav], 2.2 * k, 0, lp); D(at([-17.6, 1.4, 3.6]), [1.8 * nav, .06 * nav, .04 * nav], 2.2 * k, 0, lp); if (!v.calm) { if (bl(0, .05) || bl(.12, .04)) { D(at([17.6, 1.6, 4]), [2.4, 2.5, 2.8].map(x => x * nav), 3 * k, 0, lp); D(at([-17.6, 1.6, 4]), [2.4, 2.5, 2.8].map(x => x * nav), 3 * k, 0, lp); } if (bl(.5, .09)) { D(at([0, 2.2, 1]), [2.6 * nav, .1, .05], 3 * k, 0, lp); D(at([0, -2.2, 1]), [2.6 * nav, .1, .05], 3 * k, 0, lp); } }
      }
      gl.bindVertexArray(null); gl.depthMask(false); gl.enable(gl.BLEND); if (glow.length) { use(P.dot); gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(glow)); gl.bindVertexArray(dyn); set({ ...on, uRef: 0, uFar: 1e6, uBig: 1 }); gl.drawArrays(gl.POINTS, 0, glow.length / 9); gl.bindVertexArray(null); } gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.main.m); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.main.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      use(P.down); let src = T.main; T.b.forEach((q, i) => { into(q.f, q.w, q.h); bind(0, src.t); set({ uS: 0, uD: [.5 / src.w, .5 / src.h], uCut: i ? 0 : hdr ? .95 : .72 }); quad(); src = q; }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(P.up); for (let i = T.b.length - 1; i > 0; i--) { const q = T.b[i - 1]; into(q.f, q.w, q.h); bind(0, T.b[i].t); set({ uS: 0, uD: [1 / T.b[i].w, 1 / T.b[i].h], uK: .8 }); quad(); } gl.disable(gl.BLEND);
      into(null, W, H); use(P.final); bind(0, T.main.t); bind(1, T.b[0].t); set({ uS: 0, uB: 1, uBloom: v.bloom ?? .32, uExp: v.exposure ?? 1, uT: t, uVig: v.vignette ?? .28, uDim: v.dim ?? 1, uTint: v.tint || [0, 0, 0, 0] }); quad();
    }
    try { build(); } catch (e) { console.warn('No 3D here:', e.message); return { ok: false, draw() { }, size() { } }; }
    return { ok: true, draw, setWords, setTitle, size: s => { scale = s; }, get scale() { return scale; }, get info() { return { W, H, hdr }; } };
  };
  /* Where a point lands on screen, 0..1 from top left, for the labels. */
  GP.project = (p, cam, asp) => { const f = V.norm(V.sub(cam.at, cam.pos)), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f), q = V.sub(p, cam.pos), z = V.dot(q, f), t = Math.tan(cam.fov * rad / 2); return { x: .5 + V.dot(q, r) / (z * t * asp) / 2, y: .5 - V.dot(q, u) / (z * t) / 2, z }; };
  GP.unproject = (x, y, dist, cam, asp) => { const f = V.norm(V.sub(cam.at, cam.pos)), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f), t = Math.tan(cam.fov * rad / 2); return V.add(cam.pos, V.norm(V.add(V.add(f, r, (x * 2 - 1) * t * asp), u, (1 - y * 2) * t)), dist); };
  Object.assign(GP, { V, palette, skyDir: dir, skyCss: css });
})(globalThis.GP ??= {});
