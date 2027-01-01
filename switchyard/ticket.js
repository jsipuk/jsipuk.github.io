// Draw the souvenir from the completed run. No upload or image service is needed.
function saveWaybill(run,line) {
  const c=document.createElement('canvas');
  c.width=1000;c.height=560;
  const g=c.getContext('2d'), ink='#242820';
  g.fillStyle='#e5dcc4';g.fillRect(0,0,1000,560);
  g.fillStyle=ink;
  function label(value,x,y,size,bold=false){
    g.font=(bold?'bold ':'')+size+'px monospace';g.fillText(value,x,y);
  }
  label('⫻ SWITCHYARD RAIL CO.',42,65,28,true);
  label('FREIGHT WAYBILL',688,65,24);
  g.fillRect(42,88,916,3);
  label(line.code+'   /   '+new Date(run.end).toLocaleDateString(),42,147,24);
  g.font='bold 76px sans-serif';g.fillText(line.name,38,246);
  label('BOARDED',42,316,18);label('ARRIVED',310,316,18);label('TIME ABOARD',580,316,18);
  const clock=t=>new Date(t).toLocaleTimeString('en-GB');
  label(clock(run.start),42,360,30,true);label(clock(run.end),310,360,30,true);
  label(remaining(run.end-run.start),580,360,30,true);
  g.setLineDash([7,7]);g.beginPath();g.moveTo(42,398);g.lineTo(958,398);g.stroke();
  label('NO. '+run.id.slice(-10),42,471,25);
  g.save();g.translate(687,477);g.rotate(-.07);g.strokeStyle='#97532e';g.lineWidth=5;
  g.strokeRect(-10,-40,268,57);g.fillStyle='#97532e';label('DELIVERED',3,2,44,true);g.restore();
  const a=document.createElement('a');a.download='switchyard-'+run.id+'.png';a.href=c.toDataURL('image/png');a.click();
}
