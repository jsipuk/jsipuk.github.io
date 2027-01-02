// Draw the souvenir from the completed run. No upload or image service is needed.
function saveWaybill(run) {
  const world=getWorld(run.world);
  const c=document.createElement('canvas');
  c.width=1000;c.height=560;
  const g=c.getContext('2d'), ink=world.ink;
  g.fillStyle=world.paper;g.fillRect(0,0,1000,560);
  g.fillStyle=ink;
  function label(value,x,y,size,bold=false){
    g.font=(bold?'bold ':'')+size+'px monospace';g.fillText(value,x,y);
  }
  label(world.agency.toUpperCase(),42,65,28,true);
  g.textAlign='right';label(world.receipt.toUpperCase(),958,65,24);g.textAlign='left';
  g.fillRect(42,88,916,3);
  label(routeCode(world,run.line)+'   /   '+new Date(run.end).toLocaleDateString(),42,147,24);
  const art=window.WorldScenes?.[run.world];
  if(art && getWorld(run.world)!==worlds.rail) {
    const plate=document.createElement('canvas');
    plate.width=720;plate.height=288;
    const painter=plate.getContext('2d');
    art.background(painter);
    art.frame(painter,{phase:'arrived',route:run.line,t:0,progress:1,calm:true});
    g.imageSmoothingEnabled=false;
    g.drawImage(plate,576,105,382,153);
  }
  g.font='bold 70px sans-serif';g.fillText(world.routes[run.line],38,246,art?503:908);
  label('STARTED',42,316,18);label('FINISHED',310,316,18);label('FOCUS TIME',580,316,18);
  const clock=t=>new Date(t).toLocaleTimeString('en-GB');
  label(clock(run.start),42,360,30,true);label(clock(run.end),310,360,30,true);
  label(remaining(run.end-run.start),580,360,30,true);
  g.setLineDash([7,7]);g.beginPath();g.moveTo(42,398);g.lineTo(958,398);g.stroke();
  label('NO. '+run.id.slice(-10),42,471,25);
  g.save();g.translate(687,477);g.rotate(-.07);g.strokeStyle=ink;g.lineWidth=5;
  g.strokeRect(-10,-40,268,57);g.fillStyle=ink;label(world.stamp.toUpperCase(),3,2,44,true);g.restore();
  const a=document.createElement('a');a.download='switchyard-'+run.id+'.png';a.href=c.toDataURL('image/png');a.click();
}
