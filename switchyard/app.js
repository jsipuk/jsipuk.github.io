const $ = id => document.getElementById(id);
const checkpoints = [
  ['Open the page, file or tool you need. Put one thing in front of you.', 'Make the smallest usable piece: a sentence, a sketch or a first edit.', 'Leave a one-line note where you’ll pick this up next.'],
  ['Choose one loose end. Decide what finished would look like.', 'Work that loose end. Write down any new task for later.', 'Check what moved forward. Send it, save it or name the next action.'],
  ['Define one result for this run. Put distractions out of reach.', 'Stay with the hard part. Save side ideas for a later session.', 'Review the result and leave your next starting point in plain sight.']
];
const sessionKey='switchyard.dispatch.v1';
const worldKey='switchyard.world.v1';
const week=7*86400000;
const localClock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const localDay=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'2-digit',month:'short'});
const taskHints=[
  'Open the thing you’ve been avoiding. Make the first mark.',
  'Pick one loose end. Give it your attention until the timer ends.',
  'Choose one piece of deep work. Close distractions and stay with it.'
];
function readSession() {
  try {return JSON.parse(localStorage.getItem(sessionKey))||{}}
  catch {return {}}
}
function readWorld() {
  try {
    const id=localStorage.getItem(worldKey);
    return Object.hasOwn(worlds,id)?id:'rail';
  } catch {return 'rail'}
}
let data=readSession(), worldId=readWorld(), selected=0, view='dispatch', rendered='';
function persist(){try{localStorage.setItem(sessionKey,JSON.stringify(data))}catch{}}
function remaining(ms) {
  const seconds=Math.max(0,Math.ceil(ms/1000));
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function phase(){return data.run?(data.run.done?'arrived':'running'):'idle'}
function play(cue){window.YardSound?.play(cue,worldId)}
function duration(){return minutes[selected]*60000}

function routeIllustration(id,i) {
  const frame=body=>'<svg aria-hidden="true" viewBox="0 0 96 32" fill="none" stroke="currentColor" stroke-width="1.7">'+body+'</svg>';
  if(id==='orbit') {
    const tilt=[-12,-25,-37][i];
    return frame('<g transform="rotate('+tilt+' 48 16)"><ellipse cx="48" cy="16" rx="32" ry="9"/><circle cx="48" cy="16" r="4"/><circle cx="80" cy="16" r="3" fill="currentColor"/></g>');
  }
  if(id==='frontier') {
    const y=[5,1,8][i];
    return frame('<g transform="translate(0 '+y+')"><path d="M4 11h23m-17 5h12m15-7 19-8 21 1 12 8-12 7-23 1zM51 18l5 5h12l6-5"/><path d="M43 10h39"/></g>');
  }
  if(id==='field') {
    return frame([0,1,2].slice(0,i+1).map((n)=>'<g transform="translate('+(75-n*24)+' '+(n%2?17:8)+') rotate(20)"><ellipse rx="4" ry="6"/><path d="M-4-6l-2-3m5 2v-4m4 5 2-3"/></g>').join(''));
  }
  if(id==='storm') {
    const wave=['M2 18h26l8-9 9 17 10-17 7 9h32','M2 18h14l8-9 8 16 9-21 9 24 8-18 8 8h28','M2 18h11l8-8 7 14 9-21 9 24 9-18 9 15 8-15 6 9h16'][i];
    return frame('<path d="'+wave+'"/>');
  }
  const paths=['M3 22h32l12-12h44','M3 9h21l14 14h23L75 9h17','M3 22h14L31 8h22l12 14h27'];
  return frame('<path d="'+paths[i]+'"/><circle cx="3" cy="'+[22,9,22][i]+'" r="2"/><circle cx="91" cy="'+[10,9,22][i]+'" r="2"/>');
}

function renderWorld() {
  const w=getWorld(worldId);
  document.body.dataset.world=worldId;
  $('world').value=worldId;
  $('worldTitle').textContent=w.title;
  $('worldIntro').textContent=w.intro;
  $('agency').textContent=w.agency.toUpperCase();
  $('online').textContent=w.online.toUpperCase();
  $('monitor').textContent=w.monitor;
  $('control').textContent=w.control;
  $('collection').textContent=w.collection;
  $('worldScene').setAttribute('aria-label',w.scene);
  const accents=[w.accent,'#abccab','#a9c5dc'];
  $('routes').innerHTML=w.routes.map((name,i)=>
    '<button class="route" style="--line:'+accents[i]+'"><span class="routecode"><b></b>'+w.unit.toUpperCase()+' 0'+(i+1)+'</span><span class="routeTitle">'+name+'<em>'+minutes[i]+' MIN</em></span><span class="desc">'+routeDescriptions[i]+'</span>'+routeIllustration(worldId,i)+'</button>'
  ).join('');
  $('routes').querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
    selected=i;play('switch');update();
  });
  rendered='';
  if(view==='logbook')historyView();
}

function renderReceipt(run) {
  const w=getWorld(run.world);
  $('ticket').dataset.world=Object.hasOwn(worlds,run.world)?run.world:'rail';
  $('ticket').querySelector('.tickethead').children[0].textContent=w.agency.toUpperCase();
  $('ticket').querySelector('.tickethead').children[1].textContent=w.receipt.toUpperCase();
  $('ticket').querySelector('.stamp').textContent=w.stamp.toUpperCase();
  $('ticketname').textContent=w.routes[run.line];
  $('ticketmeta').textContent=routeCode(w,run.line)+' / '+remaining(run.end-run.start)+' FOCUS';
  $('saveTicket').textContent='Save '+w.receipt.toLowerCase()+' ↓';
}

function update() {
  const now=Date.now(), w=getWorld(worldId);
  if(data.run?.end<=now-week){
    delete data.run;
    data.log=(data.log||[]).filter(r=>r.end>now-week);
    persist();
  }
  const run=data.run;
  if(run) {
    selected=run.line;
    if(!run.done && now>=run.end) {
      run.done=true;
      run.world=worldId;
      data.log=[{...run},...(data.log||[]).filter(r=>r.id!==run.id&&r.end>now-week)].slice(0,3500);
      persist();play('arrive');
      if(view==='logbook')historyView();
    }
  }
  const state=phase(), ms=duration(), seconds=remaining(run?run.end-now:ms);
  const fraction=run?Math.max(0,Math.min(1,(now-run.start)/(run.end-run.start))):0;
  $('timer').textContent=seconds;
  $('clock').textContent=localClock.format(now);
  $('date').textContent=localDay.format(now).toUpperCase();
  $('join').textContent=state==='idle'?'Join live · '+remaining(ms-now%ms)+' left':state==='running'?'End session early':'View logbook';
  const signature=[worldId,selected,state,run?.id,run?.world].join('/');
  if(signature!==rendered) {
    rendered=signature;
    document.body.dataset.state=state;
    $('ticket').hidden=state!=='arrived';
    const earned=getWorld(run?.world);
    if(state==='arrived')renderReceipt(run);
    $('phase').textContent=state==='arrived'?'SESSION COMPLETE':'SELECTED '+w.unit.toUpperCase();
    $('chosen').textContent=state==='arrived'?earned.complete+'.':w.routes[selected];
    $('service').textContent=routeCode(state==='arrived'?earned:w,selected);
    $('instruction').textContent=state==='arrived'?'Take a breath. Your '+earned.receipt.toLowerCase()+' is saved in the logbook.':taskHints[selected];
    $('launch').innerHTML=(state==='idle'?w.action:state==='running'?w.active:w.again)+' <span>'+(state==='running'?'●':'→')+'</span>';
    $('launch').disabled=state==='running';
    $('signaltext').textContent=state==='arrived' && w!==earned?'Viewing '+w.name:w.signals[['idle','running','arrived'].indexOf(state)];
    $('tracktext').textContent=w.location.toUpperCase()+' 0'+(selected+1);
    document.querySelectorAll('.route').forEach((b,i)=>{
      b.classList.toggle('selected',i===selected);b.setAttribute('aria-pressed',i===selected);b.disabled=state!=='idle';
    });
  }
  if(state==='running') {
    const step=fraction<.15?0:fraction<.85?1:2;
    const label=['GET READY','DO THE WORK','LEAVE A NEXT STEP'][step];
    if($('phase').textContent!==label)$('phase').textContent=label;
    $('instruction').textContent=checkpoints[selected][step];
  }
  $('progress').style.width=100*fraction+'%';
  const scenePhase=state==='arrived' && getWorld(run.world)!==w?'idle':state;
  scenery.display(worldId,{phase:scenePhase,route:selected,progress:fraction},$('calm').checked);
  document.title=state==='running'?seconds+' · '+w.routes[selected]+' · Switchyard':'Switchyard — Focus timer';
}
function depart(live) {
  const now=Date.now(), ms=duration();
  data.run={id:String(now),line:selected,start:now,end:live?now+ms-now%ms:now+ms};
  persist();play('depart');update();
}
function reset(){delete data.run;persist();update()}
function historyView() {
  const runs=(data.log||[]).filter(r=>r.end>Date.now()-week);
  const seconds=Math.round(runs.reduce((sum,r)=>sum+r.end-r.start,0)/1000);
  const total=seconds>=60?Math.floor(seconds/60)+'m '+seconds%60+'s':seconds+'s';
  const summary='<div class="stat"><strong>'+runs.length+'</strong> completed '+(runs.length===1?'run':'runs')+' <strong>'+total+'</strong> focused</div>';
  const records=runs.map((r,i)=>{
    const w=getWorld(r.world), when=new Date(r.end).toLocaleString([],{weekday:'short',hour:'2-digit',minute:'2-digit'});
    return '<div class="record"><div><b>'+w.routes[r.line]+'</b><small>'+w.name+' · '+when+' · '+remaining(r.end-r.start)+'</small></div><button data-receipt="'+i+'">Save '+w.receipt.toLowerCase()+' ↓</button></div>';
  }).join('');
  $('history').innerHTML=summary+(records||'<p>Complete a session to collect your first keepsake.</p>');
  $('history').querySelectorAll('[data-receipt]').forEach(b=>b.onclick=()=>saveWaybill(runs[Number(b.dataset.receipt)]));
}
function tab(v) {
  view=v;
  $('dispatch').hidden=v!=='dispatch';$('logbook').hidden=v!=='logbook';
  document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.tab===v));
  if(v==='logbook')historyView();
}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$('world').onchange=e=>{
  update(); // Credit an already-finished session to the world it ended in.
  worldId=e.target.value;
  const url=new URL(location.href);
  url.searchParams.set('world',worldId);
  history.replaceState(null,'',url);
  try{localStorage.setItem(worldKey,worldId)}catch{}
  renderWorld();update();play('switch');
};
$('launch').onclick=()=>phase()==='arrived'?reset():depart(false);
$('join').onclick=()=>{
  if(phase()==='arrived')tab('logbook');
  else if(phase()==='idle')depart(true);
  else if(confirm('End this focus session early?'))reset();
};
$('settings').onclick=()=>document.querySelector('dialog').showModal();
$('sound').checked=false;
$('sound').onchange=e=>{e.target.checked=window.YardSound?.enable(e.target.checked)??false;play('switch')};
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
function applyCalm(){
  $('calm').checked=data.calm??motionPreference.matches;
  const on=!$('calm').checked;
  document.body.classList.toggle('calm',!on);
  $('motionToggle').textContent=on?'Motion on':'Motion off';
  $('motionToggle').title=on?'Pause scene motion':'Animate the scene';
  $('motionToggle').setAttribute('aria-pressed',String(on));
}
function setCalm(value){data.calm=value;persist();applyCalm();update()}
$('calm').onchange=()=>setCalm($('calm').checked);
$('motionToggle').onclick=()=>setCalm(!$('calm').checked);
motionPreference.addEventListener('change',()=>{applyCalm();update()});
$('saveTicket').onclick=()=>{if(data.run?.done)saveWaybill(data.run)};
renderWorld();applyCalm();update();
const linkedWorld=new URLSearchParams(location.search).get('world');
if(Object.hasOwn(worlds,linkedWorld) && linkedWorld!==worldId) {
  $('world').value=linkedWorld;
  $('world').dispatchEvent(new Event('change'));
}
setInterval(update,500);
window.addEventListener('storage',e=>{
  if(e.key===worldKey){
    worldId=readWorld();
    const url=new URL(location.href);
    if(url.searchParams.has('world')){url.searchParams.set('world',worldId);history.replaceState(null,'',url)}
    renderWorld();update();
  }
  if(e.key===sessionKey){data=readSession();applyCalm();update();if(view==='logbook')historyView()}
});
