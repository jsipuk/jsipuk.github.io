// The planet from orbit, with the real sun, NASA's city lights, and every
// city's fireworks at the moment its own clock strikes twelve.
import { gl, program, bindTex, fullscreen, noAttribs, texture, M, V, clamp, smooth, lerp } from './gl.js';
import { COL } from './fireworks.js';

const VS = `out vec3 vD;uniform mat4 uInv;uniform vec3 uEye;uniform vec2 uOff;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vec4 a=uInv*vec4(p-uOff,1,1);vD=a.xyz/a.w-uEye;gl_Position=vec4(p,1,1);}`;
const FS = `in vec3 vD;out vec4 o;uniform vec3 uEye,uSun;uniform sampler2D uDay,uLights,uClouds,uNoise;uniform float uT,uFront,uPx,uReady,uNear;
const float PI=3.14159265;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 space(vec3 d){vec3 c=vec3(.0012,.0016,.0035);
 for(int i=0;i<2;i++){float k=i==0?150.:62.;vec3 p=d*k,ip=floor(p);float s=h(ip+float(i)*7.);vec3 f=fract(p)-.5-(vec3(h(ip+3.),h(ip+5.),h(ip+9.))-.5)*.5;float m=step(i==0?.982:.988,s);c+=m*smoothstep(.16,.0,length(f))*mix(vec3(.6,.75,1.),vec3(1.,.82,.6),h(ip+1.))*(i==0?.5:1.5)*(.5+h(ip+2.));}
 float g=dot(d,normalize(vec3(.42,.72,-.55)));float w=exp(-g*g*16.);vec2 q=vec2(atan(d.z,d.x)*.6,g*1.6);float n=texture(uNoise,q*.7).x*.6+texture(uNoise,q*2.3).y*.4;c+=w*(vec3(.030,.026,.040)*smoothstep(.25,.9,n)+vec3(.022,.014,.012)*smoothstep(.5,1.,n));return c;}
vec4 eq(sampler2D t,vec3 n,float sh){float u=atan(n.x,n.z)/(2.*PI)+.5+sh,v=.5-asin(clamp(n.y,-1.,1.))/PI;vec2 a=vec2(u,v),b=vec2(fract(u+.5),v);vec2 dx=dFdx(a),dy=dFdy(a),ex=dFdx(b),ey=dFdy(b);if(dot(ex,ex)+dot(ey,ey)<dot(dx,dx)+dot(dy,dy)){dx=ex;dy=ey;}return textureGrad(t,a,dx,dy);}
void main(){vec3 d=normalize(vD);float b=dot(uEye,d),c=dot(uEye,uEye)-1.,q=b*b-c;
 float tc=-b;vec3 pc=uEye+d*max(tc,0.);float alt=length(pc)-1.;vec3 np=normalize(pc);float sd=dot(np,uSun);
 vec3 col;float edge=smoothstep(-uPx,uPx,-alt);
 col=space(d);
 vec3 rim=mix(vec3(.05,.10,.26),vec3(.30,.58,1.25),smoothstep(-.25,.35,sd));rim=mix(rim,vec3(1.1,.42,.14),exp(-pow((sd+.03)*7.,2.))*.75);
 if(tc>0.)col+=rim*(exp(-max(alt,0.)*34.)*.75+exp(-max(alt,0.)*9.)*.10)*(1.-edge)*(.35+1.4*smoothstep(-.35,.2,sd))+vec3(.05,.20,.10)*exp(-pow((alt-.016)*240.,2.))*.35*(1.-edge);
 if(q>0.&&-b-sqrt(max(q,0.))>0.){
  vec3 n=normalize(uEye+d*(-b-sqrt(q)));float s=dot(n,uSun),day=smoothstep(-.10,.22,s),f=1.-max(dot(n,-d),0.);
  vec3 alb=eq(uDay,n,0.).rgb;alb*=alb;float L=eq(uLights,n,0.).r;float cl=eq(uClouds,n,uT*.00004).r;
  float lon=atan(n.x,n.z);
  float ocean=smoothstep(.05,.0,alb.r)*step(alb.r,alb.b);
  vec3 dl=alb*1.25*max(s,0.)*1.7;vec3 hv=normalize(uSun-d);dl+=ocean*pow(max(dot(n,hv),0.),70.)*vec3(1.,.85,.6)*1.3*(1.-cl);dl=mix(dl,vec3(.95)*max(s,0.)*1.5,cl*.85);
  vec3 nt=alb*vec3(.030,.045,.085)*.9+vec3(.0015,.0025,.006)+cl*vec3(.010,.013,.022);
  // Has the year turned here yet? Gold where it has, cold white where it hasn't.
  float past=lon-uFront;past=past-2.*PI*floor(past/(2.*PI));float lim=PI-uFront;float y=(uFront<PI&&uFront>-PI)?step(past,lim):step(uFront,-PI);
  float tw=.75+.5*texture(uNoise,n.xz*9.+uT*.02).x;
  vec3 lc=mix(vec3(.62,.74,1.),vec3(1.,.60,.22),y)*mix(.75,1.25,y);nt+=lc*pow(L,1.5)*3.4*uNear*tw*(1.-cl*.65)*uReady;
  float ld=(uFront<PI&&uFront>-PI)?abs(mod(lon-uFront+PI,2.*PI)-PI)*sqrt(max(0.,1.-n.y*n.y)):9.;
  nt+=vec3(1.,.55,.20)*(exp(-ld*260.)*.40+exp(-ld*22.)*.020)*(1.-day);
  vec3 g=mix(nt,dl,day);g+=rim*pow(f,3.4)*(.10+.95*day);
  col=mix(col,g,clamp(edge+step(.012,-alt),0.,1.));}
 o=vec4(col,1.);}`;
const BVS = `uniform mat4 uVP;uniform vec3 uN,uEye,uC;uniform vec2 uRes,uOff;uniform float uT,uS,uSeed;out vec3 vC;out vec2 vP;
float h(float n){return fract(sin(n*12.9898+uSeed*78.233)*43758.5453);}
void main(){float i=float(gl_InstanceID);vec3 up=uN,rt=normalize(cross(vec3(.01,1,.02),up)),fw=cross(up,rt);
 float a=h(i)*6.2832,z=h(i+.5)*2.-1.,q=sqrt(1.-z*z);vec3 d=rt*cos(a)*q+fw*sin(a)*q+up*z;float sp=uS*(.8+.2*h(i+.3));
 vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1);float t=max(0.,uT-e.y*.16);vec3 o=up*(1.+uS*1.15);
 vec3 p=o+d*sp*(1.-exp(-2.6*t))-up*uS*.35*t*t;vec3 p2=o+d*sp*(1.-exp(-2.6*(t-.05)))-up*uS*.35*(t-.05)*(t-.05);
 vec3 r=p-uEye;float B=dot(uEye,normalize(r)),D=B*B-dot(uEye,uEye)+1.;float hid=(D>0.&&-B-sqrt(max(D,0.))<length(r)-.002&&-B>0.)?1.:0.;
 vec4 c=uVP*vec4(p,1),c2=uVP*vec4(p2,1);vec2 v=(c.xy/c.w-c2.xy/c2.w)*uRes;v/=max(length(v),.001);
 float w=max(1.1,uRes.y*.0016);gl_Position=vec4(c.xy+(vec2(-v.y,v.x)*(e.x*2.-1.)+v*(1.-e.y))*w/uRes*2.*c.w+uOff*c.w,0.,c.w);
 float k=uT/1.9;vC=mix(uC,vec3(1.,.95,.85),exp(-uT*6.))*(1.+3.*exp(-uT*8.))*smoothstep(1.,.4,k+h(i+.7)*.2)*(1.-e.y)*3.6*(1.-hid);vP=vec2(e.x*2.-1.,0);}`;
const BFS = `in vec3 vC;in vec2 vP;out vec4 o;void main(){o=vec4(vC*(1.-vP.x*vP.x),0.);}`;

export const dir = (la, lo) => { la *= Math.PI / 180; lo *= Math.PI / 180; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };

// name, lat, lon, zone
const CITIES = [['Kiritimati', 1.9, -157.4, 'Pacific/Kiritimati'], ['Chatham Islands', -43.9, -176.5, 'Pacific/Chatham'], ['Auckland', -36.85, 174.76, 'Pacific/Auckland'], ['Apia', -13.83, -171.76, 'Pacific/Apia'], ['Suva', -18.14, 178.44, 'Pacific/Fiji'], ['Sydney', -33.87, 151.21, 'Australia/Sydney'], ['Melbourne', -37.81, 144.96, 'Australia/Melbourne'], ['Nouméa', -22.27, 166.45, 'Pacific/Noumea'], ['Adelaide', -34.93, 138.6, 'Australia/Adelaide'], ['Brisbane', -27.47, 153.03, 'Australia/Brisbane'], ['Guam', 13.44, 144.79, 'Pacific/Guam'], ['Darwin', -12.46, 130.84, 'Australia/Darwin'], ['Tokyo', 35.68, 139.69, 'Asia/Tokyo'], ['Seoul', 37.57, 126.98, 'Asia/Seoul'], ['Osaka', 34.69, 135.5, 'Asia/Tokyo'], ['Hong Kong', 22.32, 114.17, 'Asia/Hong_Kong'], ['Singapore', 1.35, 103.82, 'Asia/Singapore'], ['Beijing', 39.9, 116.4, 'Asia/Shanghai'], ['Shanghai', 31.23, 121.47, 'Asia/Shanghai'], ['Taipei', 25.03, 121.57, 'Asia/Taipei'], ['Manila', 14.6, 120.98, 'Asia/Manila'], ['Perth', -31.95, 115.86, 'Australia/Perth'], ['Bangkok', 13.76, 100.5, 'Asia/Bangkok'], ['Jakarta', -6.21, 106.85, 'Asia/Jakarta'], ['Hanoi', 21.03, 105.85, 'Asia/Ho_Chi_Minh'], ['Yangon', 16.87, 96.2, 'Asia/Yangon'], ['Dhaka', 23.81, 90.41, 'Asia/Dhaka'], ['Kathmandu', 27.72, 85.32, 'Asia/Kathmandu'], ['Mumbai', 19.08, 72.88, 'Asia/Kolkata'], ['Delhi', 28.61, 77.21, 'Asia/Kolkata'], ['Colombo', 6.93, 79.85, 'Asia/Colombo'], ['Bengaluru', 12.97, 77.59, 'Asia/Kolkata'], ['Karachi', 24.86, 67.01, 'Asia/Karachi'], ['Tashkent', 41.3, 69.24, 'Asia/Tashkent'], ['Kabul', 34.56, 69.21, 'Asia/Kabul'], ['Dubai', 25.2, 55.27, 'Asia/Dubai'], ['Tbilisi', 41.72, 44.79, 'Asia/Tbilisi'], ['Port Louis', -20.16, 57.5, 'Indian/Mauritius'], ['Tehran', 35.69, 51.39, 'Asia/Tehran'], ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'], ['Nairobi', -1.29, 36.82, 'Africa/Nairobi'], ['Riyadh', 24.71, 46.68, 'Asia/Riyadh'], ['Addis Ababa', 9.03, 38.74, 'Africa/Addis_Ababa'], ['Cairo', 30.04, 31.24, 'Africa/Cairo'], ['Athens', 37.98, 23.73, 'Europe/Athens'], ['Helsinki', 60.17, 24.94, 'Europe/Helsinki'], ['Kyiv', 50.45, 30.52, 'Europe/Kyiv'], ['Cape Town', -33.92, 18.42, 'Africa/Johannesburg'], ['Johannesburg', -26.2, 28.05, 'Africa/Johannesburg'], ['Berlin', 52.52, 13.4, 'Europe/Berlin'], ['Paris', 48.86, 2.35, 'Europe/Paris'], ['Rome', 41.9, 12.5, 'Europe/Rome'], ['Madrid', 40.42, -3.7, 'Europe/Madrid'], ['Lagos', 6.52, 3.38, 'Africa/Lagos'], ['Stockholm', 59.33, 18.07, 'Europe/Stockholm'], ['London', 51.51, -.13, 'Europe/London'], ['Edinburgh', 55.95, -3.19, 'Europe/London'], ['Dublin', 53.35, -6.26, 'Europe/Dublin'], ['Lisbon', 38.72, -9.14, 'Europe/Lisbon'], ['Accra', 5.6, -.19, 'Africa/Accra'], ['Reykjavík', 64.15, -21.94, 'Atlantic/Reykjavik'], ['Praia', 14.93, -23.51, 'Atlantic/Cape_Verde'], ['South Georgia', -54.28, -36.51, 'Atlantic/South_Georgia'], ['Rio de Janeiro', -22.91, -43.17, 'America/Sao_Paulo'], ['São Paulo', -23.55, -46.63, 'America/Sao_Paulo'], ['Buenos Aires', -34.6, -58.38, 'America/Argentina/Buenos_Aires'], ['Santiago', -33.45, -70.67, 'America/Santiago'], ["St John's", 47.56, -52.71, 'America/St_Johns'], ['Halifax', 44.65, -63.58, 'America/Halifax'], ['Caracas', 10.48, -66.9, 'America/Caracas'], ['New York', 40.71, -74.01, 'America/New_York'], ['Toronto', 43.65, -79.38, 'America/Toronto'], ['Miami', 25.76, -80.19, 'America/New_York'], ['Bogotá', 4.71, -74.07, 'America/Bogota'], ['Lima', -12.05, -77.04, 'America/Lima'], ['Havana', 23.11, -82.37, 'America/Havana'], ['Chicago', 41.88, -87.63, 'America/Chicago'], ['Mexico City', 19.43, -99.13, 'America/Mexico_City'], ['New Orleans', 29.95, -90.07, 'America/Chicago'], ['Denver', 39.74, -104.99, 'America/Denver'], ['Phoenix', 33.45, -112.07, 'America/Phoenix'], ['Los Angeles', 34.05, -118.24, 'America/Los_Angeles'], ['Vancouver', 49.28, -123.12, 'America/Vancouver'], ['San Francisco', 37.77, -122.42, 'America/Los_Angeles'], ['Anchorage', 61.22, -149.9, 'America/Anchorage'], ['Honolulu', 21.31, -157.86, 'Pacific/Honolulu'], ['Pago Pago', -14.28, -170.7, 'Pacific/Pago_Pago']];

/** The instant (ms, UTC) at which a zone's clocks read midnight at the start of the given year. */
export function midnightIn(zone, year) {
  const g = Date.UTC(year, 0, 1);
  try {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const p = {}; for (const x of f.formatToParts(new Date(g))) p[x.type] = +x.value;
    return g - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - g);
  } catch { return null; }
}

function sun(ms) {
  const d = ms / 86400000 - 10957.5, g = (357.529 + .98560028 * d) * Math.PI / 180, q = 280.459 + .98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * Math.PI / 180, e = .40909, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24 * 15; return dir(dec * 180 / Math.PI, ((ra * 180 / Math.PI - gmst) % 360 + 540) % 360 - 180);
}

export class Earth {
  constructor(noise, year) {
    this.noise = noise; this.year = year; this.pr = program(VS, FS, 'earth'); this.bp = program(BVS, BFS, 'globe burst');
    this.cities = CITIES.map(([name, la, lo, zone]) => ({ name, la, lo, n: dir(la, lo), at: midnightIn(zone, year) })).filter(c => c.at !== null).sort((a, b) => a.at - b.at);
    this.first = this.cities[0].at; this.last = Date.UTC(year, 0, 1, 12);
    this.live = []; this.labels = []; this.lat = 24; this.lon = 60; this.dist = 3.1; this.off = [0, 0]; this.vx = this.vy = 0; this.seed = 1; this.ready = 0; this.reads = 0;
    const px = new Uint8Array([0, 0, 0, 255]); this.day = texture(1, 1, { data: px }); this.lights = texture(1, 1, { data: px }); this.clouds = texture(1, 1, { data: px });
  }
  async load(base) {
    const get = async (name, grey) => {
      const im = new Image(); im.decoding = 'async'; im.src = base + name; await im.decode();
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); let src = im; const max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      if (im.width > max) { src = document.createElement('canvas'); src.width = max; src.height = max / 2; src.getContext('2d').drawImage(im, 0, 0, max, max / 2); }
      gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGBA8, grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
    };
    [this.day, this.lights, this.clouds] = await Promise.all([get('day.webp'), get('lights.webp', true), get('clouds.webp', true)]); this.loaded = true;
  }
  burst(c, t, s = 1) { const P = [COL.gold, COL.pink, COL.aqua, COL.magnesium, COL.purple, COL.lemon, COL.strontium]; this.live.push({ n: V.norm(V.add(c.n, [(Math.random() - .5) * .035, (Math.random() - .5) * .035, (Math.random() - .5) * .035])), t, s: (.030 + Math.random() * .022) * s, c: P[Math.random() * P.length | 0], seed: this.seed = (this.seed + 1) % 997 }); }
  /** Move the world clock to `ms`; anything whose midnight we pass goes off. */
  tick(ms, t, dt, quiet) {
    const was = this.ms ?? ms; this.ms = ms; if (this.loaded) this.ready = Math.min(1, this.ready + dt * .8);
    if (ms > was) for (const c of this.cities) if (c.at > was && c.at <= ms) { c.hot = t; this.labels.push({ c, t }); if (this.labels.length > 9) this.labels.shift(); this.burst(c, t, 1.5); }
    for (const c of this.cities) {
      if (c.at > ms) { c.hot = 0; continue; }
      const age = t - (c.hot || -99), rate = age < 3.2 ? 5 : (quiet ? .25 : .35) * Math.exp(-Math.min(6, (ms - c.at) / 3.6e6) * .28);
      if (Math.random() < rate * dt) this.burst(c, t, age < 3.2 ? 1.25 : .8);
    }
    this.live = this.live.filter(b => t - b.t < 2.2);
  }
  camera(asp, fov) {
    const e = V.mul(dir(this.lat, this.lon), this.dist), view = M.look(e, [0, 0, 0], [0, 1, 0], this.roll || 0), vp = M.mul(M.persp(fov, asp, .002, 40), view); return { eye: e, vp, inv: M.inv(vp) };
  }
  draw(r, t, fov = .62) {
    const asp = r.w / r.h, c = this.cam = this.camera(asp, fov); r.into(r.main); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const { p, u } = this.pr; gl.useProgram(p); gl.uniformMatrix4fv(u.uInv, false, c.inv); gl.uniform3fv(u.uEye, c.eye); gl.uniform2fv(u.uOff, this.off); gl.uniform3fv(u.uSun, sun(this.ms)); gl.uniform1f(u.uT, t); gl.uniform1f(u.uReady, this.ready); gl.uniform1f(u.uNear, lerp(.22, 1, smooth(.05, 1.3, this.dist - 1)));
    gl.uniform1f(u.uPx, Math.max(.0004, fov * this.dist / r.h * .8)); gl.uniform1f(u.uFront, (Date.UTC(this.year, 0, 1) - this.ms) / 86400000 * 2 * Math.PI);
    bindTex(0, this.day, u.uDay); bindTex(1, this.lights, u.uLights); bindTex(2, this.clouds, u.uClouds); bindTex(3, this.noise, u.uNoise); fullscreen();
    const b = this.bp; gl.useProgram(b.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); noAttribs(); gl.uniformMatrix4fv(b.u.uVP, false, c.vp); gl.uniform3fv(b.u.uEye, c.eye); gl.uniform2f(b.u.uRes, r.w, r.h); gl.uniform2fv(b.u.uOff, this.off);
    for (const q of this.live) { gl.uniform3fv(b.u.uN, q.n); gl.uniform3fv(b.u.uC, q.c); gl.uniform1f(b.u.uT, t - q.t); gl.uniform1f(b.u.uS, q.s); gl.uniform1f(b.u.uSeed, q.seed); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 46); }
    gl.disable(gl.BLEND);
  }
  /** Where a city is on screen, or null if it is round the back. */
  project(n) { const c = this.cam; if (V.dot(V.norm(V.sub(c.eye, n)), n) < .12) return null; const q = M.xf(c.vp, V.mul(n, 1.02)); return [(q[0] + this.off[0]) * .5 + .5, .5 - (q[1] + this.off[1]) * .5]; }
}
