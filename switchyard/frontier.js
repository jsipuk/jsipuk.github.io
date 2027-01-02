// Canyon airmail port. The scenery is drawn once; only moving equipment is redrawn.
(() => {
  const W = 720, H = 288;
  const ink = '#382931', iron = '#534047', brass = '#b97e44', gleam = '#f0be73';
  function random(seed) {
    return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  }
  function polygon(g, points, fill, edge) {
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) {
      if (i) g.lineTo(points[i], points[i + 1]);
      else g.moveTo(points[i], points[i + 1]);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (edge) { g.strokeStyle = edge; g.stroke(); }
  }
  function stroke(g, points, colour, width = 1) {
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.strokeStyle = colour; g.lineWidth = width; g.stroke(); g.lineWidth = 1;
  }
  function rect(g, x, y, w, h, colour) {
    g.fillStyle = colour; g.fillRect(x, y, w, h);
  }
  function oval(g, x, y, rx, ry, colour, outline) {
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = colour; g.fill();
    if (outline) { g.strokeStyle = outline; g.stroke(); }
  }
  function wheel(g, x, y, r, angle, fill) {
    g.save(); g.translate(x, y); g.rotate(angle);
    oval(g, 0, 0, r, r, fill, ink);
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      stroke(g, [1, 0, r - 1, 0], brass, 1.5);
    }
    oval(g, 0, 0, r * .22, r * .22, gleam);
    g.restore();
  }
  function ridge(g, coords, base, light, dark, seed) {
    const r = random(seed);
    polygon(g, [...coords, 730,H,-10,H], base);
    g.save(); g.clip();
    // Fractures descend from individual rim points. Horizontal bedding crosses them.
    for (let i = 0; i < coords.length - 2; i += 2) {
      const x = coords[i], y = coords[i+1], n = coords[i+2], ny = coords[i+3];
      if (n === x) continue;
      for (let a = x; a < n; a += 3 + r() * 8) {
        const top = y + (ny-y) * ((a-x)/(n-x)), length = 5 + r()*45;
        polygon(g, [a,top,a+1+r()*6,top+1,a-2,top+length,a-4,top+length+5], r()>.45?dark:light);
      }
    }
    for (let i = 0; i < 480; i++) {
      const x = r()*W, y = r()*H;
      rect(g, x,y,2+r()*24,r()>.8?1.3:.65, r()>.5?light:dark);
    }
    g.restore();
    stroke(g, coords, light, 1.4);
  }
  function trestle(g, x, y, width, height) {
    const n = Math.ceil(width / 20);
    for (let i = 0; i <= n; i++) {
      const a = x + i*width/n;
      stroke(g, [a,y,a-2,y+height], ink, 3);
      stroke(g, [a+1,y,a,y+height], brass);
      if (i < n) {
        const b = a+width/n;
        stroke(g,[a,y+2,b-1,y+height-3],iron,2);
        stroke(g,[a,y+height-3,b,y+2],iron,2);
      }
    }
    rect(g,x-2,y-3,width+4,5,ink); rect(g,x-2,y-3,width+4,1,gleam);
  }
  function building(g, x, base, w, h, colour, roof, sign) {
    const y=base-h;
    rect(g,x,y,w,h,colour); rect(g,x+w-6,y,6,h,iron);
    for(let j=4;j<h;j+=4) rect(g,x+1,y+j,w-7,.6,'#553a36');
    if(roof) {
      polygon(g,[x-3,y,x+w*.45,y-13,x+w+4,y],roof,ink);
      for(let i=4;i<w-6;i+=6) stroke(g,[x+w*.45,y-12,x+i,y-2],brass,.6);
    } else {
      rect(g,x-2,y-7,w+3,8,ink); rect(g,x-2,y-7,w+3,2,gleam);
    }
    if(sign) {
      rect(g,x+3,y+2,w-11,9,'#463b32');
      g.font='bold 6px monospace'; g.fillStyle='#f5d797';g.fillText(sign,x+6,y+9);
    }
    for(let j=4;j<w-13;j+=11) {
      rect(g,x+j,base-14,7,9,ink);rect(g,x+j+1,base-13,2,6,'#ffce81');
      rect(g,x+j+4,base-13,2,6,'#a8996a');
    }
    rect(g,x+w-16,base-15,7,15,ink);
    rect(g,x-3,base-18,w+6,3,'#4d3433');rect(g,x-3,base-18,w+6,1,brass);
    stroke(g,[x,base-15,x,base],ink);stroke(g,[x+w,base-15,x+w,base],ink);
  }
  function derrick(g,x,y,height) {
    stroke(g,[x-14,y,x-3,y-height,x+4,y-height,x+15,y],ink,3);
    for(let n=0;n<4;n++){
      const a=n/4,b=(n+1)/4,w=13-10*a,v=13-10*b,ya=y-a*height,yb=y-b*height;
      stroke(g,[x-w,ya,x+v,yb,x-v,yb,x+w,ya],iron,2);
    }
    rect(g,x-6,y-height-4,13,5,ink);rect(g,x-6,y-height-4,13,1,gleam);
  }
  function cactus(g,x,y,h) {
    const w=h/6;
    g.strokeStyle=ink;g.lineWidth=w;g.lineCap='round';
    g.beginPath();g.moveTo(x,y);g.lineTo(x,y-h);g.moveTo(x,y-h*.32);
    g.lineTo(x-w*1.8,y-h*.44);g.lineTo(x-w*1.8,y-h*.65);
    g.moveTo(x,y-h*.55);g.lineTo(x+w*1.5,y-h*.63);g.lineTo(x+w*1.5,y-h*.85);g.stroke();
    g.lineWidth=1;g.lineCap='butt';stroke(g,[x-1,y-1,x-1,y-h],brass);
  }
  function background(g) {
    const r=random(1834);
    const sky=g.createLinearGradient(0,0,0,210);
    sky.addColorStop(0,'#584c6a');sky.addColorStop(.38,'#bf7d7c');sky.addColorStop(.71,'#ecad7d');sky.addColorStop(1,'#efc68c');
    rect(g,0,0,W,H,sky);
    oval(g,150,83,30,30,'#ffdf9e');
    for(let i=0;i<100;i++){
      const x=r()*W,y=5+r()*122;
      rect(g,x,y,3+r()*52,r()*.9+.4,'rgba(255,221,180,.17)');
    }
    [[33,45,80],[112,81,83],[209,47,52],[437,38,101],[597,70,69],[360,82,70]].forEach(([x,y,w])=>{
      for(let j=0;j<15;j++){
        const a=r(), span=(1-Math.abs(a-.5))*w;
        rect(g,x+Math.sin(j*4)*8+(w-span)/2,y+a*8,span,1+r()*1.8,'rgba(239,185,158,.45)');
      }
    });
    ridge(g,[-8,154,26,148,51,142,72,141,79,130,99,126,119,126,132,141,161,147,191,136,211,134,226,108,234,104,237,86,261,86,265,108,274,110,279,125,298,132,341,149,368,141,398,135,416,122,438,121,444,133,461,141,495,145,528,131,553,125,571,103,600,103,611,129,633,134,665,142,694,134,730,124], '#b38a89','#c49a93','#a37c81',99);
    ridge(g,[-10,117,20,109,28,81,54,80,60,56,80,56,85,75,100,77,105,110,122,116,130,137,159,151,177,153,194,162,237,168,269,163,285,155,307,153,311,140,321,138,325,121,338,121,343,145,354,147,365,159,382,166,412,163,444,150,464,150,485,136,496,114,511,113,514,91,536,91,539,115,551,120,558,137,577,147,594,150,631,143,652,119,667,119,674,98,701,98,708,126,730,138], '#a76660','#bb7b66','#8b5960',3);
    ridge(g,[-10,157,22,151,37,135,55,134,59,113,65,113,69,137,86,141,102,153,135,168,163,171,182,182,218,186,241,194,277,199,306,195,333,184,365,178,389,181,411,172,448,168,464,154,478,153,492,140,510,144,525,159,544,171,578,177,606,166,623,158,636,151,669,150,694,140,730,137],'#94534c','#b06d53','#76454a',77);
    // Dusty canyon floor, switchback arroyo, and the trestled freight apron.
    polygon(g,[-5,186,92,175,157,184,238,203,352,207,416,192,522,181,613,199,725,170,725,289,-5,289],'#c18660');
    stroke(g,[0,197,96,192,155,199,281,211,273,216,197,215,138,217,173,224,299,235,316,240,229,251,164,263], '#e5b482',4);
    for(let j=0;j<180;j++)rect(g,r()*W,202+r()*76,2+r()*11,1,'#ac7958');
    ridge(g,[-8,219,35,215,53,218,88,209,137,208,160,213,178,211,211,217,261,218,282,227,299,230,312,249,324,254,332,277,357,290,378,294,397,268,420,259,438,233,465,225,521,219,568,211,623,213,663,208,731,197], '#654342','#a26b50','#4c3740',222);
    trestle(g,251,217,227,40);
    rect(g,243,211,240,7,iron);
    for(let j=0;j<240;j+=5) rect(g,244+j,211,3,1,gleam);
    derrick(g,287,210,61);
    polygon(g,[279,151,309,138,309,141,284,157],ink);
    stroke(g,[280,151,283,140,309,138],brass);
    wheel(g,309,139,3,0,iron);
    stroke(g,[310,142,310,177,306,179],ink);
    rect(g,268,207,34,4,ink);
    building(g,96,205,46,24,'#a1694e',null,'DEPOT');
    building(g,148,210,63,32,'#97674f','#65504e','AIR MAIL');
    building(g,206,211,33,24,'#945f49',null,'');
    rect(g,222,170,4,17,ink);rect(g,221,169,6,2,gleam);
    // Raised copper cistern with segmented conical roof.
    trestle(g,493,182,28,32);
    rect(g,489,161,36,23,'#936849');
    for(let i=0;i<35;i+=4) rect(g,490+i,162,1,21,iron);
    rect(g,488,164,38,2,ink);rect(g,488,178,38,2,ink);
    polygon(g,[485,161,508,149,529,161],brass,ink);
    stroke(g,[492,159,508,150,522,159],gleam);
    building(g,533,210,54,28,'#b27850','#71534b','FOUNDRY');
    building(g,585,208,38,19,'#8c614d',null,'');
    derrick(g,632,207,72);
    // Hand pump, tether posts, lamps and parcels give the platform human scale.
    for(const x of [248,277,331,411,451,480]){
      rect(g,x,202,3,9,ink);rect(g,x-1,202,5,2,gleam);
    }
    for(const [x,y] of [[259,204],[266,204],[423,204],[430,204],[426,197],[462,204]]){
      rect(g,x,y,7,7,'#98704c');stroke(g,[x,y,x+6,y+6],ink);
      stroke(g,[x,y,x+6,y,x+6,y+6,x,y+6,x,y],ink);
    }
    for(const x of [83,471,663]){
      stroke(g,[x,212,x,179,x+6,179],ink,2);oval(g,x+6,181,2,2,'#ffe3a2');
    }
    for(const [x,y,h] of [[10,219,22],[69,210,12],[184,231,23],[702,210,30],[678,213,12],[455,245,13]])cactus(g,x,y,h);
    // Etched foreground rock shelves.
    ridge(g,[-6,259,34,251,64,250,78,242,118,245,130,249,168,252,193,261,212,266,239,282,274,292,392,293,437,283,489,277,524,269,571,267,597,260,631,257,662,247,704,249,729,239],ink,'#8f654f','#48363c',62);
  }
  function dirigible(g,x,y,route,time,phase,calm) {
    const stripe=['#506457','#75463f','#52616a'][route] || '#506457';
    g.save();g.translate(Math.round(x),Math.round(y));
    // Rear control surfaces behind the envelope.
    polygon(g,[-52,-4,-91,-32,-108,-31,-94,-5,-109,14,-86,17,-58,9],stripe,ink);
    stroke(g,[-102,-28,-85,-10,-66,-3],gleam);
    stroke(g,[-103,12,-86,3,-58,-3],brass);
    const makeHull=()=>{
      g.beginPath();g.moveTo(-91,-4);
      g.bezierCurveTo(-66,-28,-32,-35,7,-34);
      g.bezierCurveTo(43,-33,72,-23,89,-9);
      g.quadraticCurveTo(102,2,89,9);g.bezierCurveTo(64,27,22,35,-19,29);
      g.bezierCurveTo(-54,25,-79,11,-91,-4);g.closePath();
    };
    makeHull();
    const metal=g.createLinearGradient(0,-34,0,33);
    [['#ab704a',0],['#fde2a3',.18],['#e6ba75',.37],['#d89e60',.55],['#9e6849',.57],['#614446',1]].forEach(([c,s])=>metal.addColorStop(s,c));
    g.fillStyle=metal;g.fill();
    g.save();g.clip();
    rect(g,-100,-3,211,9,stripe);rect(g,-100,-5,211,1,gleam);rect(g,-100,7,211,1,gleam);
    // Seams wrap around the hull, with stitching on the lit side and bands at the equator.
    for(let k=-84;k<=84;k+=14){
      const bend=k*.17;
      g.beginPath();g.moveTo(k-bend,-35);g.bezierCurveTo(k+bend,-16,k+bend,13,k-bend,35);
      g.strokeStyle='#725449';g.stroke();
      g.translate(1,0);g.strokeStyle='rgba(255,225,164,.55)';g.stroke();g.translate(-1,0);
    }
    for(let k=0;k<3;k++){
      g.beginPath();g.moveTo(-91,-4);g.bezierCurveTo(-25,-30+k*11,50,-25+k*11,96,0);
      g.strokeStyle='rgba(114,78,57,.45)';g.stroke();
    }
    for(let k=-79;k<91;k+=5)rect(g,k,-2,1,1,'#f1c18e');
    g.restore();makeHull();g.strokeStyle=ink;g.lineWidth=2;g.stroke();g.lineWidth=1;
    // Mailslot insignia, forward cap and rope trusses.
    polygon(g,[21,-10,35,-10,40,-3,33,5,20,5,16,-2],gleam,ink);
    stroke(g,[20,-4,27,0,35,-5],ink);stroke(g,[20,2,24,-2],ink);
    oval(g,93,0,3,4,brass,ink);
    for(const [a,b,c,d] of [[-47,20,-26,37],[-35,25,-26,37],[36,24,22,37],[57,20,23,40],[-15,31,-12,38],[15,30,10,37]])stroke(g,[a,b,c,d],ink);
    polygon(g,[-38,35,26,35,33,32,28,43,16,49,-21,49,-37,43],iron,ink);
    stroke(g,[-34,37,25,37,30,35],gleam,2);
    rect(g,-22,30,31,6,brass);rect(g,-19,31,5,4,'#a1c8b3');rect(g,-12,31,5,4,'#a1c8b3');rect(g,-5,31,6,4,'#a1c8b3');
    rect(g,-26,28,39,3,ink);
    for(let i=-23;i<22;i+=7){rect(g,i,40,3,2,gleam);rect(g,i+2,45,1,1,brass);}
    oval(g,-37,36,9,6,brass,ink);oval(g,-38,35,5,3,'#65514b');
    stroke(g,[-51,35,-43,35],ink,2);
    const blade = calm?6:Math.cos(time*(phase==='running'?17:6))*8;
    stroke(g,[-50,35-blade,-51,35+blade],brass,2);
    if(phase==='running'&&!calm){
      for(let k=0;k<5;k++){
        const a=(time*.6+k*.21)%1;
        oval(g,-45-a*35,34-a*11,2+a*4,1+a*2,'rgba(235,216,183,'+(.48*(1-a))+')');
      }
    }
    g.restore();
  }
  function frame(g,{phase, route, t, progress, calm}) {
    const time=calm?0:t;
    const lift=phase==='running' ? (calm?1:Math.min(1,t/5)) : 0;
    const flightArc=calm?0:Math.sin(time*.19);
    const drift=phase==='running' ? Math.sin(Math.PI*progress) : 0;
    const x=368+lift*(18+flightArc*76)+drift*22+Math.sin(time*.43)*5;
    const y=118-lift*(23+9*Math.sin(time*.26))+Math.sin(time*.75)*2.8;
    // The windpump sits on the right rim in front of the distant cliffs.
    g.save();g.translate(632,135);g.rotate(time*.34);
    for(let i=0;i<12;i++){
      g.rotate(Math.PI/6);polygon(g,[2,-1,13,-5,18,-4,17,1,8,2],i%2?brass:'#a8805b',ink);
    }
    oval(g,0,0,3,3,gleam,ink);g.restore();
    if(phase!=='running'){
      g.beginPath();g.moveTo(x-36,y+42);g.quadraticCurveTo(314,188,285,154);g.strokeStyle=iron;g.stroke();
    }
    dirigible(g,x,y,route,time,phase,calm);
    if(phase==='arrived'){
      rect(g,335,185,2,26,ink);
      polygon(g,[337,186,354,188,350,192,337,191],'#dbb780',ink);
    }
  }
  (window.WorldScenes ||= {}).frontier = { background, frame };
})();
