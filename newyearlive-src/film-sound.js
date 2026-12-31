// node film-sound.js out.wav  -- replays the show with no picture, logs every bang, then mixes the live sound graph offline
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'../newyearlive'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const OFF=49.8,LEN=231;       // film second = T + 49.8
(async()=>{const s=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/blank'){r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><p>')}const f=path.join(root,decodeURIComponent(u).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}
 if(f.endsWith('audio.js'))d=Buffer.from(String(d).replace(/voices > (\d+)/g,'busy() > $1').replace(/voices\+\+/g,'mark(at0)').replace('export const audio','const live=[];let at0=0;const mark=()=>live.push(ctx.currentTime+2.4),busy=()=>{while(live.length&&live[0]<ctx.currentTime)live.shift();return live.length};\nexport const audio'));
 if(f.endsWith('main.js'))d=Buffer.from(String(d).replace('audio.bang(b.kind, b.size || 1, d, pan, level)','(window.__log.push([T,b.kind,b.size||1,d,pan,level]))'));
 r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','content-length':d.length});r.end(d)})}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const base='http://localhost:'+s.address().port;
// pass 1: which shells, when, how far away
const c=await b.newContext({viewport:{width:128,height:72},timezoneId:'Europe/London'}),p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.addInitScript(()=>{window.__log=[]});await p.goto(base+'/');await p.waitForFunction(()=>window.midnight&&midnight.state.state==='orbit',null,{timeout:120000});
const log=await p.evaluate(()=>{const S=midnight.score().map(b=>({...b}));S.push({t:69.5,kind:'text',x:0,y:130,z:-230,size:1});const out=[];
 for(const b of S.sort((a,b)=>a.t-b.t)){if(b.t<-33||b.t>170)continue;const c=midnight.camAt(b.t),f=[0,1,2].map(i=>c.look[i]-c.eye[i]),r=[-f[2],0,f[0]],rl=Math.hypot(...r),v=[b.x-c.eye[0],b.y-c.eye[1],b.z-c.eye[2]],d=Math.hypot(...v);
  out.push([b.t,b.kind,b.size||1,d,(v[0]*r[0]+v[2]*r[2])/rl/d*1.2,.42])}return out});
fs.writeFileSync('film/bangs.json',JSON.stringify(log));console.log(log.length,'bangs',log[0],log.at(-1));await c.close();
// pass 2: the same graph the page uses, on an offline clock
const p2=await b.newPage();p2.on('pageerror',e=>console.log('PAGEERROR',e.message));p2.on('console',m=>m.type()==='error'&&console.log(m.text()));await p2.goto(base+'/blank');
const peak=await p2.evaluate(async([log,OFF,LEN])=>{const SR=48000;let now=0;const O=window.OfflineAudioContext,off=new O(2,SR*LEN,SR),start=off.startRendering.bind(off);
 Object.defineProperty(off,'currentTime',{get:()=>now});Object.defineProperty(off,'state',{get:()=>'running'});
 window.AudioContext=function(){return off};window.Audio=function(){return{setAttribute(){},play:()=>Promise.resolve(),pause(){}}};
 const {audio}=await import('/js/audio.js');await audio.pull('/assets/score.mp3');audio.unlock();await audio.decode();
 now=OFF-33;audio.play(-33,.6);
 for(const [T,k,z,d,pan,l] of log){now=T+OFF;audio.bang(k,z,d,pan,l)}
 now=170+OFF;audio.stop(3);
 const buf=await start(),L=buf.getChannelData(0),R=buf.getChannelData(1),o=new Int16Array(L.length*2);let pk=0;for(let i=0;i<L.length;i++){pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));o[i*2]=Math.max(-1,Math.min(1,L[i]))*32767;o[i*2+1]=Math.max(-1,Math.min(1,R[i]))*32767}
 window.__pcm=new Uint8Array(o.buffer);return pk},[log,OFF,LEN]);console.log('peak',peak);
const n=await p2.evaluate(()=>__pcm.length),parts=[];for(let i=0;i<n;i+=6e6)parts.push(Buffer.from(await p2.evaluate(([a,b])=>{let s='';const u=__pcm.subarray(a,b);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},[i,i+6e6]),'base64'));
const d=Buffer.concat(parts),h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+d.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(48000,24);h.writeUInt32LE(192000,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(d.length,40);fs.writeFileSync(process.argv[2],Buffer.concat([h,d]));
await b.close();s.close();})().catch(e=>{console.error('FAIL',e.stack.slice(0,800));process.exit(1)});
