const $ = id => document.getElementById(id);
const lines = [
  {name:'The Starter', code:'SY–03', minutes:3, color:'#fa914e', desc:'Get past the blank page.', task:'Open the thing you’ve been avoiding. Make the first mark.'},
  {name:'The Local', code:'SY–12', minutes:12, color:'#a6bd9b', desc:'Move one task forward.', task:'Pick one loose end. Work on it until the train pulls in.'},
  {name:'The Long Haul', code:'SY–25', minutes:25, color:'#98b7cc', desc:'Settle into deeper work.', task:'Choose one piece of deep work. Close distractions and stay with it.'}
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
 const now=Date.now(), run=data.run;
 if(run){selected=run.line;if(now>=run.end&&!run.done){run.done=true;data.log=[{id:run.id,line:selected,start:run.start,end:run.end},...(data.log||[]).filter(x=>x.id!==run.id&&x.end>now-week)].slice(0,3500);save();window.YardSound?.play('arrive');if(view==='logbook')historyView()}}
 const line=lines[selected], state=phase(), ms=duration(selected);
 $('timer').textContent=remaining(run?run.end-now:ms);
 $('clock').textContent=new Date(now).toLocaleTimeString('en-GB');
 $('date').textContent=new Date(now).toLocaleDateString('en-GB',{weekday:'short',day:'2-digit',month:'short'}).toUpperCase();
 $('join').textContent=state==='idle'?'Join live · '+remaining(ms-now%ms)+' left':state==='running'?'Return to yard':'View logbook';
 if(state!==lastPhase||line.code!==lastId){
 lastPhase=state;lastId=line.code;document.body.dataset.state=state;
 $('phase').textContent={idle:'SELECTED SERVICE',running:'IN TRANSIT',arrived:'SERVICE COMPLETE'}[state];
 $('chosen').textContent=state==='arrived'?'Freight delivered.':line.name;
 $('service').textContent=line.code;$('instruction').textContent=state==='arrived'?'Take a breath. Your run is stamped in the logbook.':line.task;
 $('launch').innerHTML=(state==='idle'?'Dispatch now':state==='running'?'On the line':'Board another run')+' <span>'+(state==='running'?'●':'→')+'</span>';
 $('launch').disabled=state==='running';$('signaltext').textContent={idle:'Signal clear',running:'Freight in transit',arrived:'Freight delivered'}[state];
 $('tracktext').textContent='TRACK 0'+(selected+1);window.Yard?.setRoute(selected);window.Yard?.setState(state);
 document.querySelectorAll('.route').forEach((b,i)=>{b.classList.toggle('selected',i===selected);b.setAttribute('aria-pressed',i===selected);b.disabled=state!=='idle'});}
 $('progress').style.width=(run?Math.max(0,Math.min(100,100*(now-run.start)/(run.end-run.start))):0)+'%';
}
function depart(live){const now=Date.now(),ms=duration(selected);data.run={id:String(now),line:selected,start:now,end:live?now+ms-now%ms:now+ms};save();window.YardSound?.play('depart');update()}
function reset(){delete data.run;save();update()}
function historyView(){const runs=(data.log||[]).filter(x=>x.end>Date.now()-week);$('history').innerHTML='<div class="stat"><strong>'+runs.length+'</strong> completed runs <strong>'+Math.round(runs.reduce((s,r)=>s+r.end-r.start,0)/60000)+'</strong> minutes aboard</div>'+(runs.length?runs.map(r=>'<div class="record"><b>'+lines[r.line].name+'</b><span>'+new Date(r.end).toLocaleString([], {weekday:'short',hour:'2-digit',minute:'2-digit'})+'</span></div>').join(''):'<p>Dispatch a train and ride to the end to stamp your first run.</p>')}
function tab(v){view=v;$('dispatch').hidden=v!=='dispatch';$('logbook').hidden=v!=='logbook';document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.tab===v));if(v==='logbook')historyView()}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$('routes').innerHTML=lines.map((l,i)=>'<button class="route" style="--line:'+l.color+'"><span class="routecode"><b></b> LINE 0'+(i+1)+' <i></i></span><span class="routeTitle">'+l.name+'<em>'+l.minutes+' MIN</em></span><span class="desc">'+l.desc+'</span></button>').join('');
document.querySelectorAll('.route').forEach((b,i)=>b.onclick=()=>{selected=i;window.YardSound?.play('switch');update()});
$('launch').onclick=()=>phase()==='arrived'?reset():depart(false);
$('join').onclick=()=>{if(phase()==='arrived')tab('logbook');else if(phase()==='idle')depart(true);else if(confirm('Return to the yard and end this run early?'))reset()};
const settings=document.querySelector('dialog');$('settings').onclick=()=>settings.showModal();
$('sound').checked=false;$('sound').onchange=e=>{window.YardSound?.enable(e.target.checked);window.YardSound?.play('switch')};
$('calm').checked=data.calm??matchMedia('(prefers-reduced-motion: reduce)').matches;
function calm(){document.body.classList.toggle('calm',$('calm').checked);window.Yard?.setCalm($('calm').checked)}
$('calm').onchange=()=>{data.calm=$('calm').checked;save();calm()};
window.Yard?.mount($('yard'));calm();update();setInterval(update,500);
window.addEventListener('storage',e=>{if(e.key===key){data=load();update();if(view==='logbook')historyView()}});
