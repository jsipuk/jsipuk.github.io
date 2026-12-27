// Balance: plays each station with several kinds of player and prints win rates.
// Run from the repo root:  NODE_PATH=$(npm root -g) node bellwood-station-panic-next/qa/balance.js [runs per cell] [rush|story]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const RUNS=+process.argv[2]||40,FILE=process.env.GAME||path.join(__dirname,'..','index.html'),BOT=fs.readFileSync(path.join(__dirname,'bot.js'),'utf8');
const base={react:.15,hesitate:.2,slip:.02};
const KINDS={
 'careful         ':{...base,avoid:true},
 'careful, no dog  ':{...base,avoid:true,dog:false},
 'average          ':{react:.25,hesitate:.35,slip:.06,avoid:true,dog:true},
 'clumsy           ':{react:.35,hesitate:.6,slip:.12,avoid:true,dog:true},
 'ignores crowd    ':{...base,avoid:false},
 'ignores, straight':{...base,react:.225,slip:.1,avoid:false,route:'line'},
 'ignores, pets dog':{...base,avoid:false,dog:true}};
KINDS['careful         ']={...base,avoid:true,dog:true};
const MODE=process.argv[3]||'rush',STORY_KINDS={
 'careful          ':{...base,avoid:true,breathe:66},
 'never breathes   ':{...base,avoid:true},
 'average          ':{react:.25,hesitate:.45,slip:.06,avoid:true,breathe:72},
 'clumsy           ':{react:.35,hesitate:.8,slip:.12,avoid:true,breathe:78},
 'ignores crowd    ':{...base,react:.225,slip:.1,avoid:false,breathe:72},
 'ignores, straight':{...base,react:.225,slip:.1,avoid:false,route:'line',breathe:72}};
if(MODE==='story'){for(const k in KINDS)delete KINDS[k];Object.assign(KINDS,STORY_KINDS);}
(async()=>{const b=await chromium.launch(),rows=Array.from({length:5},()=>({}));const jobs=[];for(let i=0;i<5;i++)for(const k in KINDS)jobs.push([i,k]);
 await Promise.all(Array.from({length:4},async()=>{const c=await b.newContext(),p=await c.newPage();await p.route('http://game/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(FILE,'utf8')}));await p.goto('http://game/');await p.evaluate(BOT);
  while(jobs.length){const[i,k]=jobs.shift();const rs=await p.evaluate(([i,o,n,m])=>{const rs=[];for(let s=1;s<=n;s++){mode=m;if(m==='story')fails[i]=0;freshStation(i);const r=__bot.run({...o,seed:s*7919+i});rs.push({ok:r.ok,t:m==='rush'?RUSH[i].time-clock:r.elapsed,b:r.bumps,pk:r.maxPanic,pets:r.pets,why:r.ok?'':clock<=0?'time':'panic'});}return rs;},[i,KINDS[k],RUNS,MODE]);
   const w=rs.filter(r=>r.ok).map(r=>r.t).sort((a,b)=>a-b),avg=f=>(rs.reduce((a,r)=>a+f(r),0)/rs.length).toFixed(1);rows[i][k]=`${String(Math.round(w.length/RUNS*100)).padStart(3)}% win  median ${w.length?w[w.length>>1].toFixed(1):'  - '}  bumps ${avg(r=>r.b)}  peak panic ${Math.round(avg(r=>r.pk))}  pets ${avg(r=>r.pets)}  lost: time ${rs.filter(r=>r.why==='time').length} panic ${rs.filter(r=>r.why==='panic').length}`;}}));
 for(let i=0;i<5;i++){console.log('Station '+(i+1));for(const k in KINDS)console.log('  '+k+' '+rows[i][k]);}await b.close();})();
