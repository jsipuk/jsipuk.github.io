// Runs inside the page. Plays the real game code by pressing the same keys a person would.
window.__bot=(()=>{
 const G=8,COLS=Math.ceil(800/G),ROWS=Math.ceil(464/G);
 const ctr=(c,r)=>[c*G+4,r*G+4];
 function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
 // Dijkstra/A* over an 8px grid. avoid=true adds cost around where commuters will be on arrival.
 function path(gx,gy,avoid,speed=84){
  const idx=(c,r)=>r*COLS+c,sc=Math.min(COLS-1,Math.max(0,Math.floor(player.x/G))),sr=Math.min(ROWS-1,Math.max(0,Math.floor(player.y/G)));
  const g=new Float64Array(COLS*ROWS).fill(Infinity),from=new Int32Array(COLS*ROWS).fill(-1),done=new Uint8Array(COLS*ROWS);
  const heap=[];const push=(f,i)=>{heap.push([f,i]);let k=heap.length-1;while(k){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}};
  const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let k=0;for(;;){let a=2*k+1,b=a+1,m=k;if(a<heap.length&&heap[a][0]<heap[m][0])m=a;if(b<heap.length&&heap[b][0]<heap[m][0])m=b;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return t;};
  const ok=(x,y)=>passable(x,y);let best=-1;const starts=new Set();
  // The player can stand in a cell whose centre is blocked, so seed every reachable neighbour cell.
  for(let r=sr-1;r<=sr+1;r++)for(let c=sc-1;c<=sc+1;c++){if(c<0||r<0||c>=COLS||r>=ROWS)continue;const[x,y]=ctr(c,r);if(!ok(x,y))continue;let clear=true;for(let k=1;k<=4;k++)if(!ok(player.x+(x-player.x)*k/4,player.y+(y-player.y)*k/4))clear=false;if(!clear)continue;const i=idx(c,r);g[i]=Math.hypot(x-player.x,y-player.y);starts.add(i);push(g[i],i);}
  while(heap.length){const[,i]=pop();if(done[i])continue;done[i]=1;const c=i%COLS,r=(i-c)/COLS,[x,y]=ctr(c,r);if(Math.hypot(x-gx,y-gy)<=G*.8){best=i;break;}
   for(const[dc,dr]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const nc=c+dc,nr=r+dr;if(nc<0||nr<0||nc>=COLS||nr>=ROWS)continue;const[nx,ny]=ctr(nc,nr);if(!ok(nx,ny)||!ok(nx,y)||!ok(x,ny))continue;const j=idx(nc,nr);if(done[j])continue;const step=Math.hypot(dc,dr)*G;let cost=step;
    if(avoid){const t=Math.min(2.5,(g[i]+step)/speed);for(const n of[...commuters,...waves]){if(!seen(n))continue;const v=n.axis?[n.axis==='x'?n.dir*n.speed:0,n.axis==='y'?n.dir*n.speed:0]:[0,n.speed];const px=n.x+v[0]*t,py=n.y+v[1]*t;const ddx=Math.abs(px-nx),ddy=Math.abs(py-ny);if(ddx<22&&ddy<18)cost+=60;else if(ddx<34&&ddy<28)cost+=10;}for(const e of events)if(e.phase==='warning'&&overlap(rectFeet(nx,ny),rect(e.rect)))cost+=40;}
    if(g[i]+cost<g[j]){g[j]=g[i]+cost;from[j]=i;push(g[j]+Math.hypot(nx-gx,ny-gy),j);}}}
  if(best<0)return null;const out=[[gx,gy]];for(let i=best;i>=0;i=from[i]){const c=i%COLS;out.push(ctr(c,(i-c)/COLS));}return out.reverse();}
 function length(p){let l=0,x=player.x,y=player.y;for(const[a,b]of p){l+=Math.hypot(a-x,b-y);x=a;y=b;}return l;}
 const DOORSPOT=()=>[door().x+15,150];
 // In fog a person only sees nearby commuters, so the bot does too.
 const seen=n=>mode!=='story'||!station.fog||Math.hypot(n.x-player.x,n.y-player.y)<station.fog*.85;
 // Rough seconds left in a Rush Hour run: straight lines through the remaining bags to the door.
 function runLeft(){let l=0,x=player.x,y=player.y;for(const p of[...bags.filter(b=>!b.found),{x:729,y:150}]){l+=Math.hypot(p.x-x,p.y-y);x=p.x;y=p.y;}return l/84;}
 function goals(strategy){const q=station.quest,list=[];const rush=typeof mode!=='undefined'&&mode==='rush';
  if(rush){const b=nextBag();return b?[{k:'bag',x:b.x,y:b.y}]:[{k:'door',x:DOORSPOT()[0],y:DOORSPOT()[1]}];}
  if(questStep===0){const a=q.giver?actors.find(a=>a.id===q.giver):null;list.push({k:'quest',x:a?a.x:q.pickup[0],y:a?a.y:q.pickup[1]});}
  if(questStep===1){const a=actors.find(a=>a.id===q.receiver);list.push({k:'quest',x:a.x,y:a.y});}
  bags.forEach((b,i)=>{if(!b.found)list.push({k:'bag'+i,x:b.x,y:b.y});});
  if(!list.length)list.push({k:'door',x:DOORSPOT()[0],y:DOORSPOT()[1]});
  if(strategy==='marker'){const t=objectiveTarget();return [list.sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y))[0]];}
  return list;}
 // opts: strategy nearest|marker, route diagonal|line (diagonal first then along the bag's row, or dead straight at it), avoid (false ignores the crowd), dog (pet it when panicking), react (seconds between decisions), hesitate (s pause after each pickup), slip (chance of a wrong turn), seed
 function run(opts={}){const o={strategy:'nearest',avoid:true,react:.1,hesitate:0,slip:0,dog:false,route:'diagonal',seed:1,limit:200,breathe:0,...opts};const rnd=rng(o.seed);const dt=1/60;let sticky=null,lineFrom=null,wp=null,think=0,wait=0,bumps=0,pets=0,lastInv=0,found=0,frames=0,dialogs=0,minPanic=panic,maxPanic=panic;
  const press=set=>{keys.clear();set.forEach(k=>keys.add(k));};
  while(frames<o.limit*60){frames++;
   if(['dialogue','briefing','scene'].includes(state)){dialogs++;action('interact');continue;}
   if(state!=='playing'){keys.clear();if(state==='departing'){update(dt);continue;}break;}
   think-=dt;wait-=dt;
   // Story: pet the dog when it is ready, and stop to breathe once panic passes the chosen level.
   if(mode==='story'&&o.breathe&&!awaitingFirstAction&&breath<=0&&panic>o.breathe){const t=target();if((!t&&clock>8)||t?.id==='dog'){if(t)pets++;action('interact');}}
   if(wait>0&&!awaitingFirstAction){press([]);}
   else if(think<=0){think=o.react;let gs=goals(o.strategy);if(o.dog&&mode==='rush'&&panic>55&&dogCooldown<=0){const d=actors.find(a=>a.id==='dog');if(d){if(Math.hypot(d.x-player.x,d.y-player.y)<28){action('interact');pets++;}else if(Math.hypot(d.x-player.x,d.y-player.y)<70||panic+runLeft()*rush().rise>92)gs=[{k:'dog',x:d.x,y:d.y+12}];}}let pick=null,pl=Infinity,pp=null;for(const g of gs){const p=path(g.x,g.y,o.avoid);if(!p)continue;const id=/^bag/.test(g.k)?g.k:g.k+g.x+g.y,l=length(p)-(sticky===id?80:0);if(l<pl){pl=l;pick=g;pp=p;}}
    if(pick)sticky=/^bag/.test(pick.k)?pick.k:pick.k+pick.x+pick.y;
    if(!pick)return{x:player.x,y:player.y,ok:false,why:'NO PATH to '+JSON.stringify(gs),station:station.name};
    if(pick.k==='quest'&&Math.hypot(pick.x-player.x,pick.y-player.y)<27){const t=target();if(t&&t.id!=='dog'){press([]);action('interact');continue;}}
    // Look ahead to the furthest point in a clear straight line, as a person would.
    const los=(x,y)=>{const n=Math.ceil(Math.hypot(x-player.x,y-player.y)/3);for(let k=1;k<=n;k++)if(!passable(player.x+(x-player.x)*k/n,player.y+(y-player.y)*k/n))return false;return true;};
    let i=0;while(i<pp.length-1&&(Math.hypot(pp[i][0]-player.x,pp[i][1]-player.y)<9))i++;let far=i;for(let k=i;k<Math.min(pp.length,i+4);k++)if(los(...pp[k]))far=k;wp=pp[far];const dx=wp[0]-player.x,dy=wp[1]-player.y,s=[];
    // Approach the door from directly underneath.
    // People cut across open floor differently. With clear sight of the goal, follow the chosen route shape.
    let tx=dx,ty=dy;if(o.route!=='diagonal'){const last=pp[pp.length-1],lx=last[0]-player.x,ly=last[1]-player.y;const clear=(x,y)=>{const n=Math.ceil(Math.hypot(x,y)/4);for(let k=1;k<=n;k++)if(!passable(player.x+x*k/n,player.y+y*k/n))return false;return true;};
     if(clear(lx,ly)&&!o.avoid){const ax=Math.abs(lx),ay=Math.abs(ly);
      if(o.route==='line'){// pick the 8-way key set that keeps closest to the straight line drawn when this goal was chosen
       if(!lineFrom||lineFrom.key!==sticky)lineFrom={key:sticky,x:player.x,y:player.y};const ex=last[0]-lineFrom.x,ey=last[1]-lineFrom.y,L=Math.hypot(ex,ey)||1;let bestS=null,bestE=1e9;for(const vx of[-1,0,1])for(const vy of[-1,0,1]){if(!vx&&!vy)continue;const m=Math.hypot(vx,vy),qx=player.x+vx/m*84*o.react,qy=player.y+vy/m*84*o.react;const off=Math.abs((qx-lineFrom.x)*ey-(qy-lineFrom.y)*ex)/L,left=Math.hypot(last[0]-qx,last[1]-qy);const e=off*1.2+left;if(e<bestE){bestE=e;bestS=[vx,vy];}}tx=bestS[0]*99;ty=bestS[1]*99;if(ax<6)tx=0;if(ay<6)ty=0;}}}
    if(Math.abs(tx)>2.5)s.push(tx>0?'d':'a');if(Math.abs(ty)>2.5)s.push(ty>0?'s':'w');if(!s.length)s.push('w');
    if(o.slip&&rnd()<o.slip){s.length=0;s.push('wasd'[Math.floor(rnd()*4)]);}
    press(s);}
   update(dt);if(invulnerable>lastInv+.5)bumps++;lastInv=invulnerable;maxPanic=Math.max(maxPanic,panic);const f=bags.filter(b=>b.found).length;if(f>found){found=f;wait=o.hesitate*(.4+1.2*rnd());think=0;}
  }
  keys.clear();return{ok:state==='station-complete'||state==='journey-complete'||state==='rush-complete',state,station:station.name,elapsed:+elapsed.toFixed(2),left:+clock.toFixed(1),panic:+panic.toFixed(0),maxPanic:+maxPanic.toFixed(0),bumps,pets,found};}
 return{run,path,length};
})();
