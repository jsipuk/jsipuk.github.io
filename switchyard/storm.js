// Stormglass Cove. The tidal landscape is a cached 360 × 144 pixel plate.
(() => {
  const dark='#242036', brass='#cd9265', aqua='#87dfcd';
  function layer() {
    const canvas=document.createElement('canvas');
    canvas.width=360;canvas.height=144;
    return canvas;
  }
  function polygon(g,points,color) {
    g.fillStyle=color;g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.closePath();g.fill();
  }
  function ellipse(g,x,y,rx,ry,color) {
    g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();
  }
  function line(g,points,color) {
    g.strokeStyle=color;g.lineWidth=1;g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);g.stroke();
  }
  function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function tower(g,x,y,h) {
    line(g,[x-9,y,x-3,y-h,x+3,y-h,x+9,y],dark);
    for(let i=0;i<h-7;i+=8){
      const w=8-i/h*5;
      line(g,[x-w,y-i,x+w-1,y-i-7,x-w+1,y-i-7], '#564451');
    }
    rect(g,x-4,y-h-7,8,12,dark);
    for(let i=0;i<4;i++)rect(g,x-6,y-h-6+i*3,12,1,brass);
    ellipse(g,x,y-h-12,8,9,'#34344a');
    ellipse(g,x,y-h-13,6,7,'#688b9b');
    ellipse(g,x-1,y-h-14,4,5,'#c5ddd9');
    rect(g,x-2,y-h-25,4,6,dark);rect(g,x-1,y-h-28,2,4,brass);
  }
  function coast() {
    const c=layer(), g=c.getContext('2d');let seed=79312;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const gradient=g.createLinearGradient(0,0,0,100);
    gradient.addColorStop(0,'#463e6b');gradient.addColorStop(.58,'#aa85a5');gradient.addColorStop(1,'#fac19b');
    g.fillStyle=gradient;g.fillRect(0,0,360,144);
    ellipse(g,238,43,14,14,'#ffe5b4');
    for(let i=0;i<45;i++)rect(g,rand()*360,rand()*37,1,1,'#d5bcce');
    for(let i=0;i<38;i++){
      const x=rand()*386-16,y=8+rand()*47;
      rect(g,x,y,8+rand()*32,1+rand()*2,y<25?'#766383':'#c39aa9');
    }
    for(let i=0;i<3;i++) {
      const pts=[-8,100];
      for(let x=-8;x<380;x+=8)pts.push(x,Math.round(56+i*8+7*Math.sin(x*.032+i*2)+4*Math.cos(x*.107-i)+4*rand()));
      pts.push(380,102);
      polygon(g,pts,['#9f879e','#7d738c','#585b77'][i]);
    }
    // Squat sea stacks and a hillside cable house.
    polygon(g,[0,53,15,49,21,55,30,55,37,69,56,72,62,89,0,101],'#4c485e');
    polygon(g,[300,78,306,57,316,55,323,64,331,66,337,79,360,76,360,96,292,92],'#4d4c64');
    const sea=g.createLinearGradient(0,85,0,144);
    sea.addColorStop(0,'#8383a2');sea.addColorStop(.28,'#666b90');sea.addColorStop(1,'#3d4866');
    g.fillStyle=sea;g.fillRect(0,86,360,58);
    for(let i=0;i<750;i++){
      const x=Math.floor(rand()*360),y=Math.floor(86+rand()*59);
      rect(g,x,y,1+rand()*6,1,Math.abs(x-238)<(y-65)*.34&&rand()>.37?'#bca1a7':rand()>.6?'#82849e':'#5c6786');
    }
    for(const [x,y,w,h] of [[-9,97,83,7],[255,91,73,5],[54,119,82,6],[119,114,133,7],[246,131,94,7],[5,140,106,7]]){
      polygon(g,[x,y,x+9,y-h,x+w-15,y-h-1,x+w,y-2,x+w-6,y+4,x+11,y+5],'#3c384d');
      polygon(g,[x,y,x+9,y-h,x+w-15,y-h-1,x+w-3,y-2,x+w*.6,y+1,x+16,y+1],'#777082');
      line(g,[x+8,y-3,x+w*.45,y-5,x+w*.5,y-3,x+w-18,y-4],'#aaa0a1');
    }
    tower(g,59,94,38);tower(g,285,89,51);
    // Suspended copper collector wire in the distance.
    for(let j=0;j<2;j++){
      g.strokeStyle=j?'#736779':'#5d576b';g.beginPath();
      g.moveTo(59,54+j*2);g.quadraticCurveTo(179,90+j*3,285,38+j*2);g.stroke();
    }
    for(const x of [12,29,319,335]){
      rect(g,x,73,14,13,'#524755');polygon(g,[x-2,74,x+4,67,x+12,66,x+17,74],'#403a4e');
      rect(g,x+3,77,4,3,'#edb88b');rect(g,x+9,77,2,3,'#c0988c');
    }
    for(let i=0;i<140;i++){
      const side=rand()>.48;
      const x=side?302+rand()*66:rand()*49-5,y=112+rand()*34,h=5+rand()*21;
      line(g,[x,y,x-2,y-h*.6,x-4,y-h],rand()>.5?'#353b50':'#4a485e');
      if(i%5===0)rect(g,x-5,y-h-1,3,5,'#96836f');
    }
    return c;
  }
  // Ripple-backed glass salamander, with copper gill fans and a ribbon tail.
  function newt(g,x,y,facing,t,route,arrived) {
    const crest=['#f2b253','#e598bf','#c9d98b'][route];
    g.save();g.translate(Math.round(x),Math.round(y));g.scale(facing,1);
    ellipse(g,-1,3,26,3,'rgba(43,38,59,.55)');
    const sway=Math.round(3*Math.sin(t*2)), step=Math.round(2*Math.sin(t*5));
    polygon(g,[-6,-12,-24,-12,-33,-16+sway,-37,-25+sway,-42,-28+sway,-43,-24+sway,-38,-15+sway,-28,-7,-14,-4,-5,-5],dark);
    polygon(g,[-11,-10,-25,-10,-35,-16+sway,-40,-25+sway,-36,-15+sway,-25,-7,-12,-6],'#62b7ae');
    for(const [a,b] of [[-14,-step],[0,step],[12,-step]]){
      polygon(g,[a-3,-7,a+3,-6,a+2+b,0,a+6+b,1,a+6+b,3,a-3+b,3,a-4+b,0],dark);
      rect(g,a+b,-1,4,2,'#85c4b6');
    }
    g.translate(0,Math.round(Math.sin(t*2)*.8));
    ellipse(g,-4,-10,20,11,dark);ellipse(g,-5,-11,18,9,'#378d93');
    ellipse(g,-6,-12,15,7,'#67c4b7');ellipse(g,-3,-7,12,3,'#b2ddba');
    for(let i=0;i<4;i++){
      const fx=-20+i*5,hh=i===2?11:7;
      polygon(g,[fx,-16,fx-2,-17-hh,fx+3,-14-hh,fx+7,-16],dark);
      polygon(g,[fx+1,-17,fx,-15-hh,fx+5,-17],crest);
    }
    // Three soft branchial fronds frame a low, rounded face.
    for(const [dx,dy] of [[2,-31],[8,-35],[14,-32]]){
      line(g,[13,-18,dx,dy],dark);
      polygon(g,[13,-19,dx-2,dy+3,dx-1,dy,dx+2,dy+1,14,-20],crest);
    }
    ellipse(g,14,-15,16,12,dark);ellipse(g,15,-16,14,10,'#7fd4bf');
    ellipse(g,19,-12,11,5,'#bfe8c4');
    ellipse(g,19,-19,3,4,'#263448');rect(g,19,-22,2,2,'#f4ffee');
    rect(g,26,-14,1,1,'#39746e');
    line(g,[19,-12,22,-11,25,-12],'#507c73');
    for(const px of [-14,-8,-2,4])rect(g,px,-14+Math.abs(px)%3,2,2,'#e6e9a6');
    if(arrived){
      const yy=-43+Math.sin(t)*1.5;
      polygon(g,[6,yy-6,12,yy,6,yy+6,0,yy],'#776394');
      polygon(g,[6,yy-5,10,yy,5,yy+3,2,yy],'#f9e3a1');
    }
    g.restore();
  }
  let plate, moving;
  (window.WorldScenes ||= {}).storm={
    background(ctx){
      plate ||= coast();
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(plate,0,0,720,288);ctx.restore();
    },
    frame(ctx,{phase,t,route,progress,calm}){
      moving ||= layer();
      const g=moving.getContext('2d');g.clearRect(0,0,360,144);
      const active=phase==='running', arrived=phase==='arrived', time=calm?0:t;
      const a=time*(active ? .32 : .2), x=181+Math.sin(a)*(active?40:22);
      const facing=Math.cos(a)>=0?1:-1;
      newt(g,x,110+Math.cos(a)*1.4,facing,time,route,arrived);
      const charged=arrived?3:active?Math.ceil(progress*3):0;
      for(let i=0;i<3;i++){
        const px=128+i*49, py=123+(i===1?2:0);
        rect(g,px-4,py,9,3,dark);
        polygon(g,[px-3,py,px-4,py-7,px,py-12,px+4,py-7,px+3,py],i<charged?'#ffe6aa':'#a3a9bd');
        rect(g,px-1,py-8,1,5,i<charged?'#fff5cd':'#dfd2cf');
      }
      // Slowly travelling beads of charge. Continuous brightness avoids flashes.
      for(let k=0;k<5;k++){
        const u=(k/5+time*.058)%1;
        const px=59*(1-u)**2+358*u*(1-u)+285*u*u;
        const py=54*(1-u)**2+180*u*(1-u)+38*u*u;
        rect(g,Math.round(px),Math.round(py),2,1,'#ffe5a1');
      }
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(moving,0,0,720,288);ctx.restore();
    }
  };
})();
