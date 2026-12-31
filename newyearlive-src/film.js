// node film.js outdir WxH worker workers [step]   -- renders the film as stills; each worker takes chunks off a shared queue (a lock file per chunk)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'../newyearlive'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const [,,out,size,only='',stepArg='1']=process.argv,[W,H]=size.split('x').map(Number),every=+stepArg,FPS=30,START=-33,END=170;
const cuts=[-21.5,-10.8,-.05,7.2,12,16.8,21.6,28.8,43.2,52.8,60,67.2,76.1,95.3,104.9,115.1,129.6,134.3,143.9,153.58];
const at=T=>Math.ceil((T-START)*FPS-1e-6);                          // first frame index at or after a cut
const chunks=cuts.map((c,i)=>({id:'s'+i,from:at(c),to:i<cuts.length-1?at(cuts[i+1]):1e9}));
chunks.push({id:'intro'});chunks.sort((a,b)=>(b.id==='intro'?900:Math.min(b.to-b.from,760))-(a.id==='intro'?900:Math.min(a.to-a.from,760)));
fs.mkdirSync(out,{recursive:true});const f5=n=>String(n).padStart(5,'0');
(async()=>{const s=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','content-length':d.length});r.end(d)})}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const ch of chunks){ if(only&&!only.split(',').includes(ch.id))continue; try{fs.writeFileSync(`${out}/${ch.id}.lock`,String(process.pid),{flag:'wx'})}catch{continue}
 const t0=Date.now();const c=await b.newContext({viewport:{width:W,height:H},timezoneId:'Europe/London'});const p=await c.newPage();
 p.on('pageerror',e=>console.log(ch.id,'PAGEERROR',e.stack.slice(0,400)));p.on('console',m=>{if(m.type()==='error')console.log(ch.id,m.text().slice(0,200))});
 await p.addInitScript(()=>{const D=Date,L=D.UTC(2027,0,1);window.__now=L-40000;class F extends D{constructor(...a){a.length?super(...a):super(window.__now)}static now(){return window.__now}}window.Date=F;});
 await p.route('**/score.mp3',r=>r.abort());
 await p.goto('http://localhost:'+s.address().port+'/');await p.waitForFunction(()=>window.midnight);await p.evaluate(()=>midnight.film());
 await p.waitForFunction(()=>midnight.state.state==='orbit',null,{timeout:120000});await p.waitForTimeout(1500);
 await p.addStyleTag({content:`#orbit,#corner,#kit{display:none!important}
 #card{position:fixed;left:6vw;bottom:9vh;color:#fff6e6;font:400 5.4vw/1.02 "Hammersmith One",sans-serif;opacity:0;text-shadow:0 0 40px #05060d}#card small{display:block;font:600 1.75vw/1.4 Cabin,sans-serif;color:#ffd9a0;margin-top:1.1vw}`});
 await p.evaluate(()=>{const L=Date.UTC(2027,0,1),card=document.createElement('div');card.id='card';document.body.append(card);
  const q=[];let clock=0,id=1;window.setTimeout=(f,ms=0)=>{q.push({f,at:clock+ms/1000,id});return id++};window.clearTimeout=i=>{const k=q.findIndex(x=>x.id===i);if(k>=0)q.splice(k,1)};
  const seen=new Map();let n=0,outro=-1;
  window.__card=(html,o)=>{if(card.dataset.h!==html){card.dataset.h=html;card.innerHTML=html}card.style.opacity=o};
  window.__step=(dt,first)=>{clock+=dt;const S=midnight.state;window.__now=S.state==='show'?L+S.T*1000:S.state==='rise'||outro>=0?L+(170+(outro<0?0:outro))*1000:window.__now;
   if(!first)midnight.tick(dt);for(let i=q.length-1;i>=0;i--)if(q[i].at<=clock){const x=q.splice(i,1)[0];x.f()}
   for(const a of document.getAnimations()){if(!seen.has(a)){seen.set(a,clock);a.pause()}const d=a.effect.getComputedTiming().endTime,e=(clock-seen.get(a))*1000;if(e>=d)a.finish();else a.currentTime=e}
   n++;const R=midnight.state;if(S.state==='show'&&R.state==='rise')outro=0;else if(outro>=0)outro+=dt;return{s:R.state,T:R.T,outro}}});
 const name=n=>`${out}/${ch.id==='intro'?'a':'s'}_${f5(n)}.jpg`,shot=async n=>{if(n%every===0)await p.screenshot({type:'jpeg',quality:94,path:name(n)})};
 const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};let count=0;
 if(ch.id==='intro'){let n=0,k=-1,go=false;for(;;){const x=n/FPS;if(!go&&x>=12){go=true;await p.evaluate(()=>midnight.go(false))}
   const r=await p.evaluate(([dt,o])=>{__card('Midnight over London<small>New Year’s Eve, 2026</small>',o);return __step(dt)},[1/FPS,ss(.8,2.2,x)*(1-ss(7.6,9,x))]);
   if(r.s==='show'){if(k<0){k=n;fs.writeFileSync(`${out}/intro.json`,JSON.stringify({frames:n,T:r.T}))}const i=Math.round((r.T-START)*FPS);if(i>=chunks.find(c=>c.id==='s0').from)break;if(i%every===0)await p.screenshot({type:'jpeg',quality:94,path:`${out}/s_${f5(i)}.jpg`})}else await shot(n);n++;count++}}
 else{await p.evaluate(T=>{__now=Date.UTC(2027,0,1)+T*1000;midnight.seek(T);midnight.film();__step(0,true)},START+ch.from/FPS);
   for(let n=ch.from;n<ch.to;n++){const r=n===ch.from?{s:'show',outro:-1}:await p.evaluate(dt=>{const r=__step(dt);if(r.outro>=0){document.getElementById('cue').style.display='none'}const x=Math.max(0,Math.min(1,(r.outro-3.6)/1.4));__card('Happy New Year<small>Fire your own at jsip.uk/newyearlive</small>',x*x*(3-2*x));return r},1/FPS);
    if(r.outro>10.4)break;await shot(n);count++}}
 console.log(ch.id,count,'frames',((Date.now()-t0)/1000).toFixed(0)+'s');fs.writeFileSync(`${out}/${ch.id}.done`,String(count));await c.close();}
await b.close();s.close();})().catch(e=>{console.error('FAIL',e.stack.slice(0,600));process.exit(1)});
