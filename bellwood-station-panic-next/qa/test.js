// Bellwood Station Panic checks. Needs Node and Playwright with Chromium.
// Run from the repo root:  NODE_PATH=$(npm root -g) node bellwood-station-panic-next/qa/test.js [folder]
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const ROOT=path.join(__dirname,'..','..'),DIR=process.argv[2]||path.basename(path.join(__dirname,'..')),LIVE='bellwood-station-panic';
const BOT=fs.readFileSync(path.join(__dirname,'bot.js'),'utf8');
let failed=0,passed=0;const ok=(c,name,extra='')=>{c?passed++:failed++;if(!c||process.env.VERBOSE)console.log((c?'  ok   ':'  FAIL ')+name+(extra!==''?'  ['+extra+']':''));};
const server=http.createServer((q,a)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{a.writeHead(e?404:200,{'content-type':'text/html; charset=utf-8'});a.end(e?'':d);});});
const DESK={viewport:{width:1100,height:760}},PHONE=devices['iPhone 13'],PHONE_L=devices['iPhone 13 landscape'];
(async()=>{
 await new Promise(r=>server.listen(0,r));const base=`http://localhost:${server.address().port}/`,browser=await chromium.launch();
 const problems=[];
 const open=async(o=DESK,dir=DIR)=>{const c=await browser.newContext(o),p=await c.newPage();p.on('pageerror',e=>problems.push(dir+': '+e.message));p.on('console',m=>m.type()==='error'&&!/favicon|404/.test(m.text())&&problems.push(dir+': '+m.text()));p.on('request',r=>{if(!r.url().startsWith(base+dir)&&!/favicon/.test(r.url()))problems.push('network request '+r.url());});await p.goto(base+dir+'/');await p.evaluate(BOT);return p;};
 const st=p=>p.evaluate(()=>state);const wait=(p,ms)=>p.waitForTimeout(ms);
 const KEY=await(async()=>{const p=await open();const k=await p.evaluate(()=>SAVE_KEY);await p.context().close();return k;})();

 const RKEY=await(async()=>{const p=await open();const k=await p.evaluate(()=>RUSH_KEY);await p.context().close();return k;})();

 const suites={
 async 'Story: every station can be finished'(){const p=await open();
  for(let i=0;i<5;i++)for(const o of[{strategy:'marker',react:.2,hesitate:.3},{strategy:'nearest',react:.1}]){const r=await p.evaluate(([i,o])=>{mode='story';freshStation(i);return __bot.run(o);},[i,o]);ok(r.ok&&r.state===(i===4?'journey-complete':'station-complete'),`story ${i+1} finishes (${o.strategy})`,JSON.stringify(r));}
  ok(await p.evaluate(()=>save.unlocked===4&&save.complete),'story progress saved');ok(await p.evaluate(()=>best.every(b=>b===null)),'story never writes Rush Hour times');await p.context().close();},

 async 'Story: same as the live version, frame by frame'(){const a=await open(DESK,LIVE),b=await open();
  ok(await a.evaluate(()=>JSON.stringify([STATIONS,PATROLS]))===await b.evaluate(()=>JSON.stringify([STATIONS,PATROLS])),'maps, times, errands and dialogue identical');
  // The same scripted key presses must give the same positions, clock and panic on both builds.
  const trace=([i,seed])=>{freshStation(i);awaitingFirstAction=false;let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,out=[];for(let f=0;f<60*45;f++){if(f%20===0){keys.clear();if(rnd()<.92)keys.add('ad'[+(rnd()<.5)]);if(rnd()<.6)keys.add('s');else if(player.y>200)keys.add('w');}update(1/60);if(state!=='playing')break;if(f%15===0)out.push([player.x,player.y,clock,panic,...commuters.flatMap(n=>[n.x,n.y])].map(v=>+v.toFixed(3)).join());}return out;};
  for(let i=0;i<5;i++){if(i===3)continue;for(const seed of[11,222,3333]){const x=await a.evaluate(trace,[i,seed]),y=await b.evaluate(trace,[i,seed]);const d=x.findIndex((v,k)=>v!==y[k]);ok(x.length>20&&x.length===y.length&&d<0,`story ${i+1} trace matches live (seed ${seed})`,x.length+' samples, first difference '+d);}}
  const stuck=()=>{freshStation(3);awaitingFirstAction=false;const n=commuters[1],x=n.x;let far=0;for(let f=0;f<300;f++){player.x=400;player.y=440;invulnerable=9;update(1/60);far=Math.max(far,Math.abs(n.x-x));}return far;};
  ok(await a.evaluate(stuck)===0,'live Hillcrest commuter is stuck in the bench (known v2.0.2 bug)');ok(await b.evaluate(stuck)>100,'Hillcrest commuter now walks');
  await a.context().close();await b.context().close();},

 async 'Story: door, failing and retry'(){const p=await open();
  const door=async set=>p.evaluate(set=>{mode='story';freshStation(1);awaitingFirstAction=false;commuters=[];if(set.bags)bags.forEach(b=>b.found=true);if(set.quest)questStep=2;player.x=729;player.y=170;keys.add('w');for(let f=0;f<60&&state==='playing';f++)update(1/60);return state;},set);
  ok(await door({})==='dialogue','door refuses with nothing done');ok(await door({bags:true})==='dialogue','door refuses without the errand');ok(await door({quest:true})==='dialogue','door refuses without the bags');ok(await door({bags:true,quest:true})==='departing','door opens when both are done');
  for(const m of['story','rush'])for(const how of['time','panic']){const r=await p.evaluate(([m,how])=>{mode=m;freshStation(2);awaitingFirstAction=false;if(how==='time')clock=.01;else panic=99.999;for(let f=0;f<5;f++)update(1/60);const a=state,text=pages[0];action('retry');return[a,text,state,stationIndex,mode,awaitingFirstAction];},[m,how]);ok(r[0]==='failed'&&r[1].includes(how==='time'?'train has left':'Panic')&&r[2]==='playing'&&r[3]===2&&r[4]===m&&r[5],`${m}: fail by ${how}, retry restarts the same station`,r.join('|'));}
  for(const x of[708,714,729,744,750]){const r=await p.evaluate(x=>{mode='story';freshStation(0);awaitingFirstAction=false;commuters=[];bags.forEach(b=>b.found=true);questStep=2;player.x=x;player.y=175;keys.add('w');for(let f=0;f<120&&state==='playing';f++)update(1/60);return state;},x);ok(r==='departing',`door assist from x=${x}`,r);}
  await p.context().close();},

 async 'Rush Hour: rules'(){const p=await open();
  for(let i=0;i<5;i++){const r=await p.evaluate(i=>{mode='rush';freshStation(i);awaitingFirstAction=false;commuters=[];events=[];const res=[actors.map(a=>a.id).join(),bags.map(b=>b.number).join('')];
    const last=bags[3];player.x=last.x;player.y=last.y;keys.add('d');update(1/60);res.push(last.found,notice);
    keys.clear();player.x=729;player.y=160;keys.add('w');for(let f=0;f<30;f++)update(1/60);res.push(state,notice);keys.clear();
    for(const b of bags){player.x=b.x;player.y=b.y;update(1/60);res.push(b.found);}res.push(objective());return res;},i);
   ok(r[0]==='dog'&&r[1]==='1234','rush '+(i+1)+': dog only, bags numbered 1 to 4',r.slice(0,2).join('|'));ok(r[2]===false&&/BAG 4.*BAG 1 FIRST/.test(r[3]),'rush '+(i+1)+': bag 4 refused first, and says why',r[3]);ok(r[4]==='playing'&&/BAG 1/.test(r[5]),'rush '+(i+1)+': door refuses, no dialogue',r[4]+'|'+r[5]);ok(r.slice(6,10).every(Boolean)&&/TRAIN/.test(r[10]),'rush '+(i+1)+': bags collect in order');}
  const bump=await p.evaluate(()=>{freshStation(0);awaitingFirstAction=false;commuters=[{x:player.x,y:player.y,axis:'x',min:0,max:800,dir:1,speed:0}];const c=clock,q=panic;update(1/60);return[c-clock,panic-q,notice];});ok(Math.abs(bump[0]-4)<.05&&Math.abs(bump[1]-18)<.05&&/18 PANIC AND 4 SECONDS/.test(bump[2]),'bump costs 4 seconds and 18 panic, and the notice says so',bump.join('|'));
  const dog=await p.evaluate(()=>{freshStation(0);awaitingFirstAction=false;const d=actors[0];player.x=d.x;player.y=d.y;panic=60;action('interact');const a=[state,panic,notice];action('interact');return[...a,panic,notice];});ok(dog[0]==='playing'&&dog[1]===40&&dog[3]===40,'dog calms you without dialogue, with a cooldown',dog.join('|'));
  ok(await p.evaluate(()=>{freshStation(0);const c=clock;for(let f=0;f<120;f++)update(1/60);return clock===c;}),'clock waits for the first move');
  ok(await p.evaluate(()=>{const o=[];for(let i=0;i<5;i++){freshStation(i);commuters.forEach(n=>{if(!passable(n.x,n.y))o.push(i);if(Math.hypot(n.x-player.x,n.y-player.y)<40)o.push('near'+i);});}return !o.length;}),'no commuter starts stuck or on top of the player');
  await p.context().close();},

 async 'Rush Hour: all five finish, best times save'(){const p=await open();const times=[];
  for(let i=0;i<5;i++){const rs=await p.evaluate(i=>{const out=[];for(let s=1;s<=10;s++){mode='rush';freshStation(i);const r=__bot.run({react:.2,hesitate:.25,slip:.04,seed:s*31});if(r.ok)out.push(rushResult.time);else out.push(null);}return out;},i);const wins=rs.filter(Boolean);ok(wins.length>=8,`rush ${i+1} finishes`,wins.length+'/10');times.push(Math.min(...wins));}
  ok(JSON.stringify(await p.evaluate(()=>best))===JSON.stringify(times),'best is the fastest run',JSON.stringify(times));
  ok(await p.evaluate(()=>save.unlocked===0&&!save.complete&&localStorage.getItem(SAVE_KEY)===null),'Rush Hour never touches story progress');
  await p.reload();ok(JSON.stringify(await p.evaluate(()=>best))===JSON.stringify(times),'best times survive a reload');
  const r=await p.evaluate(()=>{mode='rush';freshStation(0);awaitingFirstAction=false;clock=1;board();for(let f=0;f<120;f++)update(1/60);return[rushResult.record,best[0],state,pages[0]];});ok(!r[0]&&r[1]===times[0]&&r[2]==='rush-complete','a slower run does not replace the best',r.join('|'));
  ok(await p.evaluate(()=>{action('interact');const a=stationIndex;freshStation(4);board();for(let f=0;f<120;f++)update(1/60);action('interact');return a===1&&stationIndex===0&&mode==='rush';}),'NEXT STOP moves on, and loops after station 5');await p.evaluate(b=>{best=b;persistBest();},times);
  await p.evaluate(()=>{action('menu');action('menu');persist(s=>{s.unlocked=3;});action('new');action('interact');});ok(JSON.stringify(await p.evaluate(()=>JSON.parse(localStorage.getItem(RUSH_KEY)).best))===JSON.stringify(times)&&await p.evaluate(()=>save.unlocked===0&&mode==='story'),'New Journey clears the story, keeps best times');
  await p.context().close();},

 async 'Saves: old, damaged and blocked'(){const p=await open();const load=async(k,v)=>{await p.evaluate(([k,v])=>{localStorage.clear();localStorage.setItem(k,v);},[k,v]);await p.reload();return p.evaluate(()=>({u:save.unlocked,c:save.complete,m:save.muted,best}));};
  let r=await load(KEY,'{"version":1,"unlocked":3,"complete":false,"muted":true}');ok(r.u===3&&r.m===true,'a v2.0.2 save still loads',JSON.stringify(r));await p.keyboard.press('Enter');ok(await p.evaluate(()=>stationIndex===3&&mode==='story'&&state==='playing'),'CONTINUE resumes at the saved station');
  for(const bad of['','{','null','{"version":2,"unlocked":3}','{"version":1,"unlocked":9,"complete":false,"muted":false}']){r=await load(KEY,bad);ok(r.u===0,'damaged story save ignored: '+bad);}
  for(const bad of['{','null','{"version":1}','{"version":1,"best":[-1,"x",null,1e999]}']){r=await load(RKEY,bad);ok(r.best.length===5&&r.best.every(b=>b===null),'damaged best times ignored: '+bad);}
  r=await load(KEY+'-rush','{"version":1,"best":[9,9,9,9,9]}');ok(RKEY!==KEY+'-rush'&&r.best.every(b=>b===null),'best times from the easier version are left behind');
  const c=await browser.newContext(DESK);await c.addInitScript(()=>{Storage.prototype.getItem=Storage.prototype.setItem=()=>{throw new Error('blocked');};});const q=await c.newPage();q.on('pageerror',e=>problems.push('blocked storage: '+e.message));await q.goto(base+DIR+'/');await q.keyboard.press('h');await q.keyboard.press('Enter');ok(await st(q)==='playing','plays with storage blocked');await c.close();
  await p.context().close();},

 async 'Keyboard'(){const p=await open();const k=async(...a)=>{for(const x of a)await p.keyboard.press(x);};
  await k('h');ok(await st(p)==='rush-menu','H opens Rush Hour');await k('ArrowRight','d');ok(await p.evaluate(()=>rushPick)===2,'right moves the choice');await k('ArrowLeft');ok(await p.evaluate(()=>rushPick)===1,'left moves the choice');await k('ArrowLeft','ArrowLeft');ok(await p.evaluate(()=>rushPick)===4,'choice wraps');await k('4');ok(await p.evaluate(()=>rushPick)===3,'number keys choose');
  await k('Escape');ok(await st(p)==='start','Esc goes back');await k('h','Space');ok(await p.evaluate(()=>state==='playing'&&mode==='rush'&&stationIndex===3),'Space starts it');
  await p.keyboard.down('a');await wait(p,250);const x=await p.evaluate(()=>player.x);ok(x<400,'A moves left',x);await k('p');ok(await st(p)==='paused','P pauses');await k('Escape');const y=await p.evaluate(()=>player.x);ok(await p.waitForFunction(y=>player.x<y-5,y,{timeout:4000,polling:30}).then(()=>true,()=>false),'a held key keeps working after a pause');await p.keyboard.up('a');await wait(p,60);const z=await p.evaluate(()=>player.x);await wait(p,150);ok(await p.evaluate(()=>player.x)===z,'releasing stops you');
  await k('r');ok(await p.evaluate(()=>state==='playing'&&awaitingFirstAction&&stationIndex===3),'R retries');await k('p','q');ok(await st(p)==='start','Q on the pause screen goes home');await k('h');ok(await p.evaluate(()=>state==='rush-menu'&&rushPick===3),'the station list remembers your station');await k('q');ok(await st(p)==='start','Q on the list goes home');
  await k('Enter');ok(await p.evaluate(()=>mode==='story'&&stationIndex===0&&actors.length===2),'Enter starts the story after Rush Hour');
  ok(!await p.evaluate(()=>{const e=new KeyboardEvent('keydown',{key:'r',ctrlKey:true,cancelable:true});dispatchEvent(e);return e.defaultPrevented;}),'Ctrl+R reaches the browser');
  await p.focus('#mute');await k('Enter');ok(await p.evaluate(()=>save.muted&&state==='playing'),'Enter on a focused MUTE button mutes');await p.reload();ok(await p.evaluate(()=>save.muted),'mute survives a reload');
  await p.focus('#pause');await k('Enter');ok(await st(p)==='rush-menu','Tab and Enter opens Rush Hour');await k('Enter');ok(await st(p)==='playing','the next Enter starts the station');
  await k('p');await p.click('#action');ok(await st(p)==='start','HOME button leaves a paused run');
  for(const m of['story','rush']){const r=await p.evaluate(m=>{mode=m;freshStation(1);const play=document.getElementById('pause').dataset.label;action('pause');const a=document.getElementById('action'),home=a.dataset.label+a.disabled;a.click();return[play,home,state].join();},m);ok(r==='PAUSE,HOMEfalse,start',m+': PAUSE, then HOME, reaches the title',r);}
  await p.context().close();},

 async 'Mouse, tab switching'(){const p=await open();const at=async(x,y)=>{const r=await(await p.$('#game')).boundingBox();const v=await p.evaluate(()=>[W,H,menuShift()]);await p.mouse.click(r.x+x*r.width/v[0],r.y+(y+v[2])*r.height/v[1]);};
  await at(350,220);ok(await st(p)==='rush-menu','clicking the Rush Hour card');await at(240,180);ok(await p.evaluate(()=>rushPick)===2,'clicking station 3 selects it');await at(240,180);ok(await p.evaluate(()=>state==='playing'&&stationIndex===2),'clicking it again starts it');
  await p.evaluate(()=>dispatchEvent(new Event('blur')));ok(await st(p)==='paused','losing focus pauses');await p.keyboard.press('p');await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});ok(await st(p)==='paused','hiding the tab pauses');await p.context().close();
  const q=await open();const r=await(await q.$('#game')).boundingBox();await q.mouse.click(r.x+r.width*.25,r.y+r.height*.6);ok(await q.evaluate(()=>state==='playing'&&mode==='story'),'clicking the Story card');await q.context().close();},

 async 'Touch'(){for(const[name,o]of[['portrait',PHONE],['landscape',PHONE_L]]){const p=await open(o),cdp=await p.context().newCDPSession(p);const mid=async id=>{const r=await(await p.$(id)).boundingBox();return{x:r.x+r.width/2,y:r.y+r.height/2};};const t=(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
   const g=await(await p.$('#game')).boundingBox(),v=await p.evaluate(()=>[W,H,menuShift()]);await p.touchscreen.tap(g.x+350*g.width/v[0],g.y+(220+v[2])*g.height/v[1]);ok(await st(p)==='rush-menu',name+': tapping the Rush Hour card');
   await p.tap('#pause');ok(await st(p)==='start',name+': BACK');await p.tap('#pause');ok(await st(p)==='rush-menu',name+': RUSH HOUR button');
   await t('touchStart',await mid('#right'));await t('touchEnd');ok(await p.evaluate(()=>rushPick)===1,name+': pad chooses a station');await p.tap('#action');ok(await p.evaluate(()=>state==='playing'&&mode==='rush'&&stationIndex===1),name+': GO');
   const pos=()=>p.evaluate(()=>[player.x,player.y]);await p.evaluate(()=>{commuters=[];});
   const L=await mid('#left'),D=await mid('#down'),a=await pos();await t('touchStart',L);await wait(p,250);const b=await pos();await t('touchMove',D);await wait(p,250);const c=await pos();ok(b[0]<a[0]-8&&Math.abs(b[1]-a[1])<1&&c[1]>b[1]+8,name+': thumb slides from LEFT to DOWN',[a,b,c].join(' / '));
   await t('touchMove',{x:L.x,y:D.y});await wait(p,250);const d=await pos();ok(d[0]<c[0]-4&&d[1]>c[1]+4,name+': diagonal');await t('touchEnd');await wait(p,60);const e=await pos();await wait(p,150);ok(''+e===''+await pos(),name+': lifting the thumb stops you');
   ok(await p.evaluate(()=>getComputedStyle(document.getElementById('move')).touchAction==='none'&&getComputedStyle(document.getElementById('actions')).touchAction==='manipulation'),name+': double-tap zoom off');
   const pad=await(await p.$('#move')).boundingBox(),acts=await(await p.$('#actions')).boundingBox();ok(acts.x+acts.width<=pad.x+1,name+': arrows under the right thumb, buttons under the left');
   await p.context().close();}
  const p=await open(PHONE);await p.tap('#action');await p.setViewportSize({width:750,height:342});await wait(p,80);ok(await p.evaluate(()=>state==='playing'&&H===BASE_H&&canvas.height===H),'rotating to landscape mid-game');await p.setViewportSize({width:390,height:664});await wait(p,80);ok(await p.evaluate(()=>H>BASE_H&&canvas.height===H&&VH===H-BASE_H+BASE_VH),'rotating back');await p.context().close();},

 async 'Rush Hour: dodging matters'(){await Promise.all([0,1,2,3,4].map(async i=>{const p=await open();const r=await p.evaluate(i=>{const wins=o=>{let w=0;for(let s=1;s<=20;s++){mode='rush';freshStation(i);if(__bot.run({react:.15,hesitate:.2,slip:.02,...o,seed:s*104729+i}).ok)w++;}return w;};return[wins({avoid:true,dog:true}),wins({avoid:false})];},i);ok(r[0]>=17,`rush ${i+1}: careful play wins`,r[0]+'/20');ok(r[1]<=8,`rush ${i+1}: ignoring the crowd usually loses`,r[1]+'/20 won');await p.context().close();}));},

 async 'Rush Hour: Bellwood is crowded'(){const p=await open();const r=await p.evaluate(()=>{let w=0;for(let s=1;s<=30;s++){mode='rush';freshStation(0);if(__bot.run({react:.225,hesitate:.2,slip:.1,avoid:false,route:'line',seed:s*7331}).ok)w++;}freshStation(0);return[w,commuters.length];});ok(r[0]<=9&&r[1]===12,'walking straight at each bag usually loses',r[0]+'/30, commuters '+r[1]);await p.context().close();},

 async 'Retry keeps held input, one RETRY button'(){const p=await open();
  // Wait for the condition itself, so a slow machine cannot cause a false failure.
  const until=(q,f)=>q.waitForFunction(f,null,{timeout:4000,polling:30}).then(()=>true,()=>false);
  const moved=q=>until(q,()=>state==='playing'&&!awaitingFirstAction&&player.x<395),out=q=>until(q,()=>state==='failed'&&document.getElementById('pause').dataset.label==='MENU');
  for(const m of['rush','story']){await p.evaluate(m=>{mode=m;freshStation(0);},m);await p.keyboard.down('ArrowLeft');ok(await moved(p),m+': arrow moves');
   await p.keyboard.press('r');ok(await p.evaluate(()=>elapsed<.5)&&await moved(p),m+': held arrow moves straight after R mid-run');
   for(const[how,go]of[['R',()=>p.keyboard.press('r')],['Space',()=>p.keyboard.press('Space')],['the RETRY button',()=>p.click('#retry')]]){await p.evaluate(()=>{clock=.001;});const failed=await out(p);
    const labels=await p.evaluate(()=>[...document.querySelectorAll('#actions button')].map(b=>b.dataset.label));ok(failed&&labels.filter(l=>l==='RETRY').length===1&&labels.includes('MENU'),m+': fail screen has one RETRY, and MENU',labels.join());
    await go();ok(await moved(p),m+': held arrow survives a fail, then '+how);}
   await p.keyboard.up('ArrowLeft');await until(p,()=>!keys.size);await wait(p,60);const a=await p.evaluate(()=>player.x);await wait(p,150);ok(await p.evaluate(()=>player.x)===a,m+': letting go still stops you');}
  await p.evaluate(()=>{mode='story';freshStation(0);});await p.keyboard.down('ArrowLeft');await p.evaluate(()=>{board();for(let f=0;f<200;f++)update(1/60);});await p.keyboard.press('Space');await wait(p,200);ok(await p.evaluate(()=>stationIndex===1&&awaitingFirstAction&&player.x===400),'story: a new station still waits for a fresh press');await p.keyboard.up('ArrowLeft');await p.context().close();
  // A real thumb stays on the pad while a separate pointer clicks RETRY.
  const q=await open(PHONE),cdp=await q.context().newCDPSession(q);const mid=async(id,n)=>{const r=await(await q.$(id)).boundingBox();return{x:r.x+r.width/2,y:r.y+r.height/2,id:n};};const touch=(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});const L=await mid('#left',1),R=await mid('#retry',2);
  await q.evaluate(()=>{mode='rush';freshStation(0);window.__taps=0;document.getElementById('retry').addEventListener('click',()=>__taps++);});await touch('touchStart',L);ok(await moved(q),'touch: thumb moves');
  for(const failFirst of[false,true]){if(failFirst){await q.evaluate(()=>{clock=.001;});ok(await out(q),'touch: failed with a thumb down');}
   const before=await q.evaluate(()=>__taps);await q.mouse.click(R.x,R.y);const real=await q.evaluate(()=>__taps)===before+1;
   ok(real&&await q.evaluate(()=>pointers.size===1)&&await moved(q),'touch: held thumb moves straight after RETRY'+(failFirst?' from a fail':''),'RETRY clicked: '+real);}
  await touch('touchEnd');await q.context().close();},

 async 'Two tabs keep both records'(){const c=await browser.newContext(DESK),a=await c.newPage(),b=await c.newPage();for(const p of[a,b]){p.on('pageerror',e=>problems.push('tabs: '+e.message));await p.goto(base+DIR+'/');}
  const set=(p,i,t)=>p.evaluate(([i,t])=>{mode='rush';freshStation(i);clock=RUSH[i].time-t;board();return[rushResult.record,rushResult.previous,...best];},[i,t]);
  await set(a,0,22.5);await wait(b,60);await set(b,3,31.4);await wait(a,60);await a.reload();await b.reload();for(const p of[a,b])ok(await p.evaluate(()=>best[0]===22.5&&best[3]===31.4),'records from both tabs survive a reload');
  await set(a,1,20);await wait(b,60);const r=await set(b,1,25);ok(!r[0]&&r[1]===20&&r[3]===20,'a slower time in a second tab is not called a record',r.join('|'));await set(b,1,19);await set(a,2,30);await a.reload();
  const settles=(p,want)=>p.waitForFunction(w=>JSON.stringify(best)===w&&JSON.stringify(JSON.parse(localStorage.getItem(RUSH_KEY)).best)===w,want,{timeout:4000,polling:30}).then(()=>true,()=>false);
  for(const p of[a,b])ok(await settles(p,'[22.5,19,30,31.4,null]'),'the faster time wins per station',await p.evaluate(()=>JSON.stringify(best)));
  await a.evaluate(()=>localStorage.setItem(RUSH_KEY,'{"version":1,"best":[22.5,99,30,null,null]}'));for(const p of[b,a])ok(await settles(p,'[22.5,19,30,31.4,null]'),'a stale list from another tab is repaired',await p.evaluate(()=>localStorage.getItem(RUSH_KEY)));
  await set(a,4,40);await b.evaluate(()=>{action('menu');setState('start');action('rush');});ok(await settles(b,'[22.5,19,30,31.4,40]'),'the station list shows times from the other tab');await c.close();},

 async 'Two tabs keep story progress'(){const c=await browser.newContext(DESK),a=await c.newPage(),b=await c.newPage();for(const p of[a,b]){p.on('pageerror',e=>problems.push('story tabs: '+e.message));await p.goto(base+DIR+'/');}
  const stored=p=>p.evaluate(()=>JSON.parse(localStorage.getItem(SAVE_KEY)));const finish=(p,i)=>p.evaluate(i=>{mode='story';freshStation(i);board();for(let f=0;f<200;f++)update(1/60);},i);
  await finish(b,2);await a.evaluate(()=>action('mute'));let s=await stored(a);ok(s.unlocked===3&&s.muted,'muting in an old tab keeps progress from the other',JSON.stringify(s));
  // Worst case: the other tab's message never arrived, so this tab's own copy is out of date.
  await a.evaluate(()=>{save={version:1,unlocked:0,complete:false,muted:true};action('mute');});s=await stored(a);ok(s.unlocked===3&&!s.muted,'muting still keeps it when this tab is out of date',JSON.stringify(s));
  await finish(a,0);s=await stored(a);ok(s.unlocked===3,'replaying an early station does not move progress back',JSON.stringify(s));
  await finish(b,4);await a.evaluate(()=>action('mute'));s=await stored(a);ok(s.complete&&s.unlocked===4,'a finished story survives too',JSON.stringify(s));
  await a.evaluate(()=>{setState('start');action('new');action('interact');});s=await stored(a);ok(s.unlocked===0&&!s.complete&&s.muted,'New Journey clears progress and keeps the mute choice',JSON.stringify(s));
  await b.evaluate(()=>action('mute'));s=await stored(b);ok(s.unlocked===0&&!s.complete,'muting in the other tab does not bring cleared progress back',JSON.stringify(s));
  for(const p of[a,b]){await p.reload();ok(await p.evaluate(()=>save.unlocked===0&&!save.complete),'cleared after a reload');}await c.close();},

 async 'Sound'(){const p=await open(PHONE);ok(await p.evaluate(()=>audio===null),'no sound engine before a touch');await p.tap('#action');ok(await p.waitForFunction(()=>audio&&audio.state==='running',null,{timeout:4000}).then(()=>true,()=>false),'one tap starts sound');
  await p.evaluate(()=>audio.suspend());await p.tap('#game');ok(await p.waitForFunction(()=>audio.state==='running',null,{timeout:4000}).then(()=>true,()=>false),'the next tap restarts it after an interruption');
  const peaks=await p.evaluate(async()=>{const o={};for(const k in SOUNDS){const c=new OfflineAudioContext(1,44100,44100);playNotes(c,c.destination,k);const d=(await c.startRendering()).getChannelData(0);let m=0;for(const v of d)m=Math.max(m,Math.abs(v));o[k]=[+m.toFixed(3),Math.min(...SOUNDS[k][3])];}return o;});
  ok(Object.values(peaks).every(([m,hz])=>m>=.1&&m<=.6&&hz>=150),'every sound is loud enough and high enough for a phone speaker',JSON.stringify(peaks));
  ok(await p.evaluate(()=>{let n=0;const real=playNotes;playNotes=()=>n++;save.muted=true;sound('bump');const quiet=n;save.muted=false;sound('bump');playNotes=real;return quiet===0&&n===1;}),'SOUND off is silent, on plays');await p.context().close();},

 async 'Play log'(){const p=await open();await p.evaluate(()=>{window.__log=[];addEventListener('bellwood:log',e=>__log.push(JSON.parse(JSON.stringify(e.detail))));});
  for(const m of['story','rush']){const r=await p.evaluate(m=>{__log.length=0;mode=m;freshStation(1);const x=__bot.run({strategy:'marker',react:.2,seed:5});return{ok:x.ok,bumps:x.bumps,trips:__log.filter(l=>l.type==='trip')};},m);const t=r.trips[0]||{};
   ok(r.ok&&r.trips.length===1&&t.result==='won'&&t.mode===m&&t.station===2&&t.bags===4&&t.seconds>5&&t.path.split(' ').length>t.seconds&&t.events.filter(e=>/ bag \d/.test(e)).length===4,m+': one trip logged, with result, bags, times and path',JSON.stringify(t).slice(0,200));}
  const r=await p.evaluate(()=>{__log.length=0;const go=()=>{mode='rush';freshStation(0);awaitingFirstAction=false;for(let f=0;f<60;f++)update(1/60);};go();action('retry');go();clock=.001;update(1/60);go();panic=99.99;update(1/60);go();action('pause');action('menu');freshStation(0);action('retry');return __log.filter(l=>l.type==='trip').map(l=>l.result);});ok(r.join()==='retried,lost on time,lost to panic,left','retry, both ways to lose, and leaving are told apart',r.join());
  await p.context().close();
  // The private test page: same game, plus a listener that saves to that page's own database (faked here).
  const file=path.join(require('os').tmpdir(),'bellwood-test-page-'+process.pid+'.html');require('child_process').execFileSync(process.execPath,[path.join(__dirname,'test-page','build.js'),file]);const html=fs.readFileSync(file,'utf8');fs.unlinkSync(file);
  for(const[name,fake]of[['database ready','ok'],['no database','null'],['database refuses','bad']]){const c=await browser.newContext(DESK);await c.addInitScript(k=>{window.__rows=[];window.claude={use:async()=>k==='null'?null:{collection:n=>({add:async r=>{if(k==='bad')throw new Error('refused');__rows.push([n,r]);}})}};},fake);const q=await c.newPage();q.on('pageerror',e=>problems.push('test page: '+e.message));await q.route('http://page/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html}));await q.goto('http://page/');await q.evaluate(BOT);await q.waitForTimeout(80);
   const v=await q.evaluate(()=>{mode='rush';freshStation(0);__bot.run({react:.2,seed:3});return[state,window.bellwoodLogging===true];});await q.waitForTimeout(80);const rows=await q.evaluate(()=>__rows);
   ok(v[0]==='rush-complete'&&(fake==='ok'?v[1]&&rows.some(([n,r])=>n==='events'&&r.type==='boot')&&rows.some(([n,r])=>n==='trips'&&r.result==='won'&&r.session&&r.browser):!rows.length&&(fake==='bad'||!v[1])),'test page, '+name+': plays'+(fake==='ok'?' and saves the log':' on without a log'),v.join()+' rows '+rows.length);await c.close();}},

 async 'Touch mode follows the device'(){const mode=async o=>{const p=await open(o);const r=await p.evaluate(()=>{const said=[];const d=drawPixelText;drawPixelText=function(s,...a){said.push(String(s));return d.call(this,s,...a);};render();return[touchMode,said.join(' '),getComputedStyle(document.getElementById('move')).display];});await p.context().close();return r;};
  for(const w of[800,900,600]){const r=await mode({viewport:{width:w,height:700}});ok(!r[0]&&/SPACE TO PLAY/.test(r[1])&&/PRESS H/.test(r[1])&&!/TAP/.test(r[1])&&r[2]==='none',w+'px desktop window shows keyboard hints',r[0]+' '+r[2]);}
  for(const n of['iPhone 13','iPhone SE','Pixel 7','iPad (gen 7) landscape']){const r=await mode(devices[n]);ok(r[0]&&/TAP TO PLAY/.test(r[1])&&r[2]!=='none',n+' still gets touch controls',r[0]+' '+r[2]);}},

 async 'Layout and text'(){const sizes=[['desktop',DESK],['small laptop',{viewport:{width:1024,height:600}}],['800px window',{viewport:{width:800,height:700}}],['tall window',{viewport:{width:640,height:900}}],['tiny window',{viewport:{width:500,height:420}}],['iPhone 13',PHONE],['iPhone 13 landscape',PHONE_L],['iPhone SE',devices['iPhone SE']],['iPhone SE landscape',devices['iPhone SE landscape']],['Pixel 7',devices['Pixel 7']],['iPad',devices['iPad (gen 7)']],['iPad landscape',devices['iPad (gen 7) landscape']]];
  await Promise.all(sizes.map(async([name,o])=>{const p=await open(o);const r=await p.evaluate(()=>{const bad=new Set();const original=wrap;
    window.__drawn=[];const text=drawPixelText;drawPixelText=function(s,x,y,sc,...rest){for(const ch of String(s).toUpperCase())if(!FONT[ch])bad.add('no glyph '+ch+' in '+s);const align=rest[2],w=measurePixelText(String(s),sc);if(__panel){const l=align==='right'?x-w:align==='center'?x-w/2:x;if(l<0||l+w>W)bad.add('off canvas: '+s);}return text.call(this,s,x,y,sc,...rest);};
    let __panel=false;const op=panel,oh=hud,ot=titleScene,om=rushMenuScene;const flag=f=>function(){__panel=true;f();__panel=false;};panel=flag(op);hud=flag(oh);titleScene=flag(ot);rushMenuScene=flag(om);
    wrap=function(s,w){const l=original(s,w);if(w===TEXT_WIDTH&&l.length>TEXT_LINES)bad.add('text cut in '+state+': '+s);return l;};
    const layout=()=>{const vw=innerWidth,vh=innerHeight,game=canvas.getBoundingClientRect(),bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);for(const b of bs){const q=b.getBoundingClientRect();if(q.left<-1||q.top<-1||q.right>vw+1||q.bottom>vh+1)bad.add('button off screen '+b.id+' in '+state);if(q.width<44||q.height<44)bad.add('small button '+b.id);if(q.left<game.right-1&&q.right>game.left+1&&q.top<game.bottom-1&&q.bottom>game.top+1)bad.add('button over game '+b.id);const c=b.querySelector('canvas');if(c&&c.getBoundingClientRect().width>q.width)bad.add('label wider than button '+b.id+' '+b.dataset.label);}if(game.bottom>vh+1||game.right>vw+1)bad.add('game off screen');};
    const see=()=>{render();layout();};
    for(const done of[false,true]){save.unlocked=done?4:0;save.complete=done;best=best.map(()=>done?44.4:null);setState('start');see();for(let i=0;i<5;i++){save.unlocked=i;see();}storageOK=false;see();storageOK=true;
     save.unlocked=2;action('new');see();action('retry');action('rush');for(let i=0;i<5;i++){rushPick=i;see();}action('menu');
     for(const m of['story','rush'])for(let i=0;i<5;i++){const go=()=>{mode=m;freshStation(i);};go();see();awaitingFirstAction=false;see();
       for(const n of[...station.events.map(e=>e.label+' IN TWO SECONDS. WATCH THE MARKED AREA.'),'BUMP! 12 PANIC. FIND A GAP OR TAKE THE OUTER PATH.','BUMP! 18 PANIC AND 4 SECONDS LOST.','THAT IS BAG 4. YOU NEED BAG 1 FIRST.','NOT YET. YOU STILL NEED BAG 1.','GOOD DOG. 20 LESS PANIC.','ALL FOUR BAGS! RUN FOR THE TRAIN.']){announce(n);see();}noticeTime=0;
       for(const[x,y]of[[30,440],[770,440],[400,170],[770,170]]){player.x=x;player.y=y;updateCamera();see();}
       action('pause');see();action('pause');clock=0;fail('The train has left. Take a breath.');see();go();fail('Panic caught up with you. Take a breath.');see();
       go();awaitingFirstAction=false;board();see();for(let f=0;f<200;f++)update(1/60);see();
       if(m==='story')for(const list of[station.briefing,station.giverLines,station.pickupLines,station.missingLines,station.receiverLines,...Object.values(station.optional)]){if(!list)continue;go();openDialogue('FESTIVAL HOST',list);while(state==='dialogue'){see();advanceDialogue();}}}}
    return[...bad];});ok(!r.length,name+': text fits, buttons on screen',r.slice(0,4).join(' ;; '));await p.context().close();}));}
 };
 // Separate pages, so suites run side by side. The ones that press real keys in real time go second,
 // because the bot suites use every CPU core and would starve them.
 const only=process.env.ONLY,live=['Keyboard','Mouse, tab switching','Touch','Retry keeps held input, one RETRY button'];
 const go=list=>Promise.all(list.filter(([n])=>!only||n.includes(only)).map(async([name,run])=>{const f=failed;try{await run();}catch(e){failed++;console.log('  FAIL '+name+' crashed: '+e.message.split('\n').slice(0,3).join(' '));}console.log((failed===f?'PASS ':'---- ')+name);}));
 const all=Object.entries(suites);await go(all.filter(([n])=>!live.includes(n)));await go(all.filter(([n])=>live.includes(n)));
 ok(!problems.length,'no page errors or outside requests',[...new Set(problems)].slice(0,5).join(' ;; '));
 console.log(`\n${passed} passed, ${failed} failed`);await browser.close();server.close();process.exit(failed?1:0);
})();
