const $ = id => document.getElementById(id);
const lines = [
  {name:'The Starter', code:'SY–03', minutes:3, color:'#fa914e', desc:'Get past the blank page.', task:'Open the thing you’ve been avoiding. Make the first mark.'},
  {name:'The Local', code:'SY–12', minutes:12, color:'#a6bd9b', desc:'Move one task forward.', task:'Pick one loose end. Work on it until the train pulls in.'},
  {name:'The Long Haul', code:'SY–25', minutes:25, color:'#98b7cc', desc:'Settle into deeper work.', task:'Choose one piece of deep work. Close distractions and stay with it.'}
];
const checkpoints = [
  ['Open the page, file or tool you need. Put one thing in front of you.', 'Make the smallest usable piece: a sentence, a sketch or a first edit.', 'Leave a one-line note where you’ll pick this up next.'],
  ['Choose one loose end. Decide what finished would look like.', 'Work that loose end. Park new tasks on a scrap of paper.', 'Check what moved forward. Send it, save it or name the next action.'],
  ['Define one result for this run. Put distractions out of reach.', 'Stay with the hard part. Leave side ideas for the next train.', 'Review the result and leave your next starting point in plain sight.']
];
const key = 'switchyard.dispatch.v1';
const week = 7*86400000;
function load(){ try{return JSON.parse(localStorage.getItem(key)) || {}}catch{return {}} }
let data=load(), selected=0, lastPhase='', lastId='', view='dispatch';
function save(){try{localStorage.setItem(key,JSON.stringify(data))}catch{}}
function duration(i){return lines[i].minutes*60000}
function remaining(ms){const sec=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
function phase(){return data.run?(data.run.done?'arrived':'running'):'idle'}
function update(){
 const now=Date.now();
 if(data.run?.end<=now-week){
   delete data.run;
   data.log=(data.log||[]).filter(r=>r.end>now-week);
   save();
 }
 const run=data.run;
 if(run){selected=run.line;if(now>=run.end&&!run.done){run.done=true;data.log=[{id:run.id,line:selected,start:run.start,end:run.end},...(data.log||[]).filter(x=>x.id!==run.id&&x.end>now-week)].slice(0,3500);save();window.YardSound?.play('arrive');if(view==='logbook')historyView()}}
 const line=lines[selected], state=phase(), ms=duration(selected);
 $('timer').textContent=remaining(run?run.end-now:ms);
 $('clock').textContent=new Date(now).toLocaleTimeString('en-GB');
 $('date').textContent=new Date(now).toLocaleDateString('en-GB',{weekday:'short',day:'2-digit',month:'short'}).toUpperCase();
 $('join').textContent=state==='idle'?'Join live · '+remaining(ms-now%ms)+' left':state==='running'?'Return to yard':'View logbook';
 if(state!==lastPhase||line.code!==lastId){
 lastPhase=state;lastId=line.code;
 $('ticket').hidden=state!=='arrived';
 if(state==='arrived'){
 $('ticketname').textContent=line.name;
 $('ticketmeta').textContent=line.code+' / '+remaining(run.end-run.start)+' ABOARD';
 }
 document.body.dataset.state=state;
 $('phase').textContent={idle:'SELECTED SERVICE',running:'IN TRANSIT',arrived:'SERVICE COMPLETE'}[state];
 $('chosen').textContent=state==='arrived'?'Freight delivered.':line.name;
 $('service').textContent=line.code;$('instruction').textContent=state==='arrived'?'Take a breath. Your run is stamped in the logbook.':line.task;
 $('launch').innerHTML=(state==='idle'?'Dispatch now':state==='running'?'On the line':'Board another run')+' <span>'+(state==='running'?'●':'→')+'</span>';
 $('launch').disabled=state==='running';$('signaltext').textContent={idle:'Signal clear',running:'Freight in transit',arrived:'Freight delivered'}[state];
 $('tracktext').textContent='TRACK 0'+(selected+1);window.Yard?.setRoute(selected);window.Yard?.setState(state);
 document.querySelectorAll('.route').forEach((b,i)=>{b.classList.toggle('selected',i===selected);b.setAttribute('aria-pressed',i===selected);b.disabled=state!=='idle'});}
 const fraction=run?Math.max(0,Math.min(1,(now-run.start)/(run.end-run.start))):0;
 $('progress').style.width=(100*fraction)+'%';
 if(state==='running'){
   const step=fraction<.15?0:fraction<.85?1:2;
   const label=['GET READY','DO THE WORK','LEAVE A NEXT STEP'][step];
   if($('phase').textContent!==label)$('phase').textContent=label;
   $('instruction').textContent=checkpoints[selected][step];
 }
 document.title=state==='running'?remaining(run.end-now)+' · '+line.name+' · Switchyard':state==='arrived'?'Freight delivered · Switchyard':'Switchyard — Focus dispatch';
}
function depart(live){const now=Date.now(),ms=duration(selected);data.run={id:String(now),line:selected,start:now,end:live?now+ms-now%ms:now+ms};save();window.YardSound?.play('depart');update()}
function reset(){delete data.run;save();update()}
function historyView(){
 const runs=(data.log||[]).filter(r=>r.end>Date.now()-week);
 const seconds=Math.round(runs.reduce((sum,r)=>sum+r.end-r.start,0)/1000);
 const total=seconds>=60?Math.floor(seconds/60)+'m '+seconds%60+'s':seconds+'s';
 const summary='<div class="stat"><strong>'+runs.length+'</strong> completed '+(runs.length===1?'run':'runs')+' <strong>'+total+'</strong> aboard</div>';
 const records=runs.map((r,i)=>{
   const when=new Date(r.end).toLocaleString([],{weekday:'short',hour:'2-digit',minute:'2-digit'});
   return '<div class="record"><div><b>'+lines[r.line].name+'</b><small>'+when+' · '+remaining(r.end-r.start)+' aboard</small></div><button data-receipt="'+i+'">Save waybill ↓</button></div>';
 }).join('');
 $('history').innerHTML=summary+(records||'<p>Complete a run to see its waybill here.</p>');
 $('history').querySelectorAll('[data-receipt]').forEach(button=>{
   const run=runs[Number(button.dataset.receipt)];
   button.onclick=()=>saveWaybill(run,lines[run.line]);
 });
}
function tab(v){view=v;$('dispatch').hidden=v!=='dispatch';$('logbook').hidden=v!=='logbook';document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.tab===v));if(v==='logbook')historyView()}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$('routes').innerHTML=lines.map((l,i)=>'<button class="route" style="--line:'+l.color+'"><span class="routecode"><b></b> LINE 0'+(i+1)+' <i></i></span><span class="routeTitle">'+l.name+'<em>'+l.minutes+' MIN</em></span><span class="desc">'+l.desc+'</span></button>').join('');
const diagrams = ['M3 22h32l12-12h44','M3 9h21l14 14h23L75 9h17','M3 22h14L31 8h22l12 14h27'];
document.querySelectorAll('.route').forEach((b,i)=>b.insertAdjacentHTML('beforeend','<svg viewBox="0 0 96 32" fill="none" aria-hidden="true"><path d="'+diagrams[i]+'" stroke="currentColor" stroke-width="2.5"/><g fill="currentColor"><circle cx="3" cy="'+(i===1?9:22)+'" r="3"/><circle cx="91" cy="'+[10,9,22][i]+'" r="3"/></g></svg>'));
document.querySelectorAll('.route').forEach((b,i)=>b.onclick=()=>{selected=i;window.YardSound?.play('switch');update()});
$('launch').onclick=()=>phase()==='arrived'?reset():depart(false);
$('join').onclick=()=>{if(phase()==='arrived')tab('logbook');else if(phase()==='idle')depart(true);else if(confirm('Return to the yard and end this run early?'))reset()};
const settings=document.querySelector('dialog');$('settings').onclick=()=>settings.showModal();
$('sound').checked=false;$('sound').onchange=e=>{e.target.checked=window.YardSound?.enable(e.target.checked)??false;window.YardSound?.play('switch')};
$('calm').checked=data.calm??matchMedia('(prefers-reduced-motion: reduce)').matches;
function calm(){document.body.classList.toggle('calm',$('calm').checked);window.Yard?.setCalm($('calm').checked)}
$('calm').onchange=()=>{data.calm=$('calm').checked;save();calm()};
window.Yard?.mount($('yard'));calm();update();setInterval(update,500);
window.addEventListener('storage',e=>{if(e.key===key){data=load();$('calm').checked=data.calm??matchMedia('(prefers-reduced-motion: reduce)').matches;calm();update();if(view==='logbook')historyView()}});

$('saveTicket').onclick=()=>{if(data.run?.done)saveWaybill(data.run,lines[selected])};
