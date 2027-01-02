/* Switchyard. Original pixel artwork, projected from small hand-built industrial props. */
(() => {
  'use strict';
  const W = 720, H = 288, OX = 376, OY = 150;
  let canvas, ctx, g, back, front, consist, state = 'idle', calm = false, route = 0;
  let changed = 0, frame = 0, sleep = 0, observer, visible = true;
  const p = (x,z,h=0) => [Math.round(OX+x-z),Math.round(OY+(x+z)*0.49-h)];
  const world = (sx,sy) => [sy-OY+(sx-OX)/2, sy-OY-(sx-OX)/2];
  function poly(points, color) {
    g.fillStyle=color; g.beginPath();
    points.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
    g.closePath(); g.fill();
  }
  const face = (vertices,color) => poly(vertices.map(v=>p(...v)),color);
  function stroke(a,b,c,w=1) {
    // Bresenham lines keep the wirework and livery crisp at fractional CSS sizes.
    let x=a[0],y=a[1], dx=Math.abs(b[0]-x),dy=-Math.abs(b[1]-y);
    const sx=x<b[0]?1:-1, sy=y<b[1]?1:-1;
    let e=dx+dy;
    g.fillStyle=c;
    for (;;) {
      g.fillRect(x,y,w,w);
      if(x===b[0] && y===b[1]) break;
      const t=2*e;
      if(t>=dy){e+=dy;x+=sx;}
      if(t<=dx){e+=dx;y+=sy;}
    }
  }
  const line=(a,b,c,w=1)=>stroke(p(...a),p(...b),c,w);
  function slab(x,z,s,d,h,c) {face([[x,z,h],[x+s,z,h],[x+s,z+d,h],[x,z+d,h]],c);}
  function box(x,z,s,d,h,base,colors){
    const [top,side,end]=colors;
    face([[x,z+d,base],[x+s,z+d,base],[x+s,z+d,base+h],[x,z+d,base+h]],side);
    face([[x+s,z,base],[x+s,z+d,base],[x+s,z+d,base+h],[x+s,z,base+h]],end);
    slab(x,z,s,d,h+base,top);
  }
  function seeded(seed){
    return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  }
  const metal=['#556a66','#384a4c','#283b42'];
  const dark=['#33484b','#223338','#1a282f'];
  const yellow=['#dcab55','#ac703a','#8c5837'];
  function shadow(x,z,s,d,n){
    face([[x,z,0],[x+s,z,0],[x+s+n,z+d+n,0],[x+n,z+d+n,0],[x,z+d,0]],'#131f28');
  }
  function glow(x,y,r,color){
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');
    g.fillStyle=gradient;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function windowStrip(x,z,width,h,bottom,along,seed,bright) {
    const rand=seeded(seed);
    for(let i=4;i<width-4;i+=7){
      const c=rand()<bright?['#e8ab62','#d5aa76','#87a59b'][Math.floor(rand()*3)]:'#30474c';
      const a=along?[x+i,z,bottom]:[x,z+i,bottom];
      const b=along?[x+i+4,z,bottom]:[x,z+i+4,bottom];
      face([a,b,[b[0],b[1],bottom+h],[a[0],a[1],bottom+h]],c);
      line([a[0],a[1],bottom+1],[b[0],b[1],bottom+1],'#243236');
    }
  }
  function building(x,z,s,d,h,style=0){
    const roof=['#435556','#384b4e','#465858'][style%3];
    shadow(x,z,s,d,8);
    box(x,z,s,d,h,0,[roof,'#2a3c41','#202f38']);
    for(let i=0;i<h-4;i+=12) {
      line([x,z+d,i+2],[x+s,z+d,i+2],'#344649');
      windowStrip(x,z+d,s,4,i+5,true,Math.round(x+z+3000+i),0.36);
      windowStrip(x+s,z,d,4,i+5,false,Math.round(x*2+d+3000+i),0.24);
    }
    box(x-1,z-1,s+2,d+2,2,h,['#526261','#30434a','#26383f']);
    slab(x+2,z+2,s-4,d-4,h+2,roof);
    for(let i=7;i<s-5;i+=10) line([x+i,z+2,h+2],[x+i,z+d-2,h+2],'#3a4a4d');
    box(x+8,z+7,12,8,4,h+2,metal);
    for(let i=1;i<12;i+=2)line([x+8+i,z+8,h+6],[x+8+i,z+13,h+6],'#344449');
    if(s>45)box(x+s-18,z+9,9,11,6,h+2,dark);
  }
  function tank(x,z,r,h,base){
    const [cx,cy]=p(x,z,base);
    g.fillStyle='#304348';g.fillRect(cx-r,cy-h,r*2,h);
    const ellipse=(y,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(cx,y,r,r*.42,0,0,Math.PI*2);g.fill();};
    ellipse(cy,'#304348');
    for(let i=-r+1;i<r;i+=3) {
      const edge=Math.sqrt(1-(i/r)**2)*r*.42;
      g.fillStyle=i<0?'#52605d':'#35484a';g.fillRect(cx+i,cy-h+edge,1,h);
    }
    for(let i=6;i<h;i+=9){g.strokeStyle='#586766';g.beginPath();g.ellipse(cx,cy-i,r,r*.42,0,0,Math.PI);g.stroke();}
    ellipse(cy-h,'#66716a');ellipse(cy-h-1,'#4f615f');
    g.fillStyle='#778079';g.fillRect(cx-2,cy-h-2,4,3);
  }
  function warehouse(x,z,s,d,h) {
    shadow(x,z,s,d,5);
    box(x,z,s,d,h,0,['#53605d','#394b48','#293a40']);
    for(let i=2;i<s;i+=4)line([x+i,z+d,1],[x+i,z+d,h-2],'#30433f');
    for(let i=8;i<s-10;i+=29){
      const a=x+i;
      face([[a,z+d,1],[a+17,z+d,1],[a+17,z+d,14],[a,z+d,14]],'#1c2b30');
      for(let j=3;j<=12;j+=2)line([a+1,z+d,j],[a+16,z+d,j],'#38484a');
      line([a,z+d,15],[a+17,z+d,15],'#eab37a');
    }
    for(let i=0;i<s;i+=18){
      const length=Math.min(18,s-i);
      face([[x+i,z,h],[x+i+length,z,h+6],[x+i+length,z+d,h+6],[x+i,z+d,h]],'#586663');
      face([[x+i+length,z,h+6],[x+i+length,z+d,h+6],[x+i+length,z+d,h],[x+i+length,z,h]],'#2a4146');
      for(let j=1;j<d;j+=5)line([x+i,z+j,h],[x+i+length,z+j,h+6],'#465756');
    }
  }
  function platform(x,z,s,d){
    box(x,z,s,d,4,0,['#536364','#354648','#27373d']);
    for(let i=0;i<s;i+=9){
      line([x+i,z,4],[x+i,z+d,4],'#455658');
      line([x+i,z+d-2,4],[x+i+6,z+d-2,4],'#d7ae6b');
    }
    for(let i=4;i<d-1;i+=6)line([x,z+i,4],[x+s,z+i,4],'#4c5e5e');
  }
  function lamp(x,z,h,reverse=false){
    const ext=reverse?-6:6;
    const [sx,sy]=p(x+ext,z,h-1);
    box(x-1,z-1,3,3,2,0,dark);
    line([x,z,0],[x,z,h-2],'#50625f',2);
    line([x,z,h-3],[x+ext,z,h+1],'#81918a');
    line([x+ext-2,z,h],[x+ext+3,z,h],'#c8be9a',2);
    glow(sx,sy,11,'rgba(251,193,113,.24)');
    glow(sx,sy+h,16,'rgba(240,185,115,.08)');
    g.fillStyle='#ffe1ad';g.fillRect(sx,sy-1,4,2);
  }
  function signal(x,z,h,green=false){
    box(x-2,z-2,4,4,2,0,metal);
    line([x,z,1],[x,z,h],'#687c75',2);
    const [sx,sy]=p(x,z,h);
    g.fillStyle='#101c24';g.fillRect(sx-2,sy-1,5,10);
    g.fillStyle='#4e615d';g.fillRect(sx-2,sy-1,5,1);
    const col=green?'#a6daae':'#ff845f', y=sy+(green?5:1);
    g.fillStyle=col;g.fillRect(sx-1,y,2,2);glow(sx,y+1,5,green?'rgba(116,228,160,.35)':'rgba(249,102,67,.4)');
  }
  function track(z,shift=x=>0){
    for(let x=-560;x<540;x+=4){
      const a=shift(x),b=shift(x+4);
      face([[x,z+a-10,0],[x+4,z+b-10,0],[x+4,z+b+10,0],[x,z+a+10,0]],'#242e35');
      line([x,z+a-8,0],[x,z+a+8,0],'#4b4946',2);
      if(x%12===0)line([x+1,z+a-8,0],[x+1,z+a+8,0],'#383c3c');
      for(const dz of [-5,5]){
        line([x,z+a+dz,0],[x+4,z+b+dz,0],'#151f26',2);
        line([x,z+a+dz,1],[x+4,z+b+dz,1],'#7c8681');
      }
    }
  }
  function utility(x,z){
    box(x,z,5,6,7,0,metal);
    line([x+1,z+6,5],[x+4,z+6,5],'#ceb16f');
    for(let j=2;j<5;j++)line([x+5,z+1,j],[x+5,z+5,j],'#26383c');
  }
  function container(x,z,s,base,c){
    box(x,z,s,13,11,base,c);
    for(let i=2;i<s-2;i+=3) {
      line([x+i,z+13,base+1],[x+i,z+13,base+10],c[2]);
      line([x+i,z+1,base+11],[x+i,z+12,base+11],c[1]);
    }
    line([x+s,z+3,base+1],[x+s,z+3,base+10],'#7a8580');
    line([x+s,z+9,base+1],[x+s,z+9,base+10],'#7a8580');
  }
  function wagon(x,z,c){
    box(x+3,z-6,37,12,4,1,dark);
    box(x,z-8,43,16,2,5,metal);
    container(x+2,z-6,38,7,c);
  }
  function gantry(x,z,d){
    for(const a of [z,z+d]){
      box(x-2,a-1,4,3,2,0,metal);
      line([x-1,a,1],[x-1,a,40],'#65746e');
      line([x+1,a,1],[x+1,a,40],'#354849',2);
      for(let j=4;j<36;j+=6)line([x-1,a,j],[x+1,a,j+6],'#697670');
    }
    line([x,z,40],[x,z+d,40],'#647671',2);
    line([x,z,35],[x,z+d,35],'#485c5b',2);
    for(let i=0;i<d-4;i+=8){
      line([x,z+i,35],[x,z+i+4,40],'#7c8680');
      line([x,z+i+4,40],[x,z+i+8,35],'#4e615d');
    }
  }
  function tower(x,z){
    box(x,z,19,17,4,0,metal);
    for(const a of [x+1,x+17])for(const b of [z+2,z+14])line([a,b,3],[a,b,28],'#687976',2);
    line([x+1,z+14,5],[x+17,z+14,26],'#59716d',2);
    line([x+1,z+14,26],[x+17,z+14,5],'#59716d',2);
    box(x-3,z-3,25,23,3,26,metal);
    box(x,z,19,17,11,29,['#60706b','#445653','#354747']);
    windowStrip(x-2,z+17,24,5,33,true,199,1);
    windowStrip(x+19,z-2,22,5,33,false,35,1);
    box(x-2,z-2,23,21,2,40,['#738079','#485b57','#3b4c4b']);
    line([x+4,z+6,42],[x+4,z+6,54],'#8c9690');
    for(let j=44;j<53;j+=3)line([x+1,z+6,j],[x+7,z+6,j],'#87958b');
    const [sx,sy]=p(x+4,z+6,54);g.fillStyle='#e58c65';g.fillRect(sx,sy,2,1);
  }
  function engine(x,z){
    shadow(x-4,z-9,80,17,3);
    const hull=['#ec9e57','#d9763e','#b35a37'];
    box(x,z-8,74,16,3,4,['#38474b','#202f35','#19252d']);
    for(const a of [x+5,x+49]){
      box(a,z-8,20,17,3,2,dark);
      for(const k of [2,8,15]){
        const [u,v]=p(a+k,z+9,3);g.fillStyle='#17242b';g.fillRect(u-2,v-1,4,3);
        g.fillStyle='#8d958d';g.fillRect(u-1,v,2,1);
      }
    }
    box(x-1,z-9,76,18,2,7,['#89948a','#56605d','#3c494b']);
    box(x+2,z-7,69,14,10,9,hull);
    box(x+5,z-6,44,12,5,19,['#e5954a','#d17a3f','#a65935']);
    box(x+7,z-5,40,10,1,24,['#98846c','#676457','#605849']);
    for(let i=0;i<3;i++){
      const [u,v]=p(x+15+i*11,z,25);
      g.fillStyle='#4f5753';g.beginPath();g.ellipse(u,v,5,2.4,0,0,Math.PI*2);g.fill();
      g.fillStyle='#899089';g.fillRect(u-2,v,4,1);
    }
    for(let i=8;i<=46;i+=3){
      line([x+i,z+7,12],[x+i,z+7,18],i%2?'#8e5539':'#ad633c');
    }
    line([x+3,z+7,11],[x+69,z+7,11],'#f4bf73',2);
    // Raised cab with a raked windshield and a broad, sun-worn visor.
    const cx=x+51;
    box(cx,z-8,16,16,12,18,['#f1ac60','#df8546','#b8643b']);
    face([[cx+16,z-8,18],[cx+20,z-8,18],[cx+20,z+8,18],[cx+16,z+8,30]],'#bd6b3d');
    face([[cx+16,z-8,30],[cx+16,z+8,30],[cx+20,z+8,20],[cx+20,z-8,20]],'#cc804a');
    for(const b of [-6,1]){
      face([[cx+16.5,z+b,28],[cx+16.5,z+b+5,28],[cx+19,z+b+5,22],[cx+19,z+b,22]],'#29464c');
      line([cx+16.9,z+b+1,27],[cx+16.9,z+b+4,27],'#9eb7aa');
    }
    face([[cx+2,z+8,28],[cx+14,z+8,28],[cx+14,z+8,22],[cx+2,z+8,22]],'#253d45');
    line([cx+3,z+8,27],[cx+13,z+8,27],'#8eaea5');
    line([cx+8,z+8,22],[cx+8,z+8,28],'#cc834d');
    box(cx-1,z-9,18,18,2,30,['#f2b76d','#e19a57','#bf773f']);
    box(x+69,z-6,4,12,5,12,hull);
    for(const b of [-5,4]){
      const [u,v]=p(x+73,z+b,15);g.fillStyle='#ffedb7';g.fillRect(u,v,3,2);
      glow(u+1,v,8,'rgba(255,215,136,.32)');
    }
    for(let i=0;i<16;i+=4)line([x+75,z-8+i,7],[x+75,z-6+i,5],'#d5aa66',2);
    for(const a of [x+1,x+49,x+72]){
      line([a,z+9,9],[a,z+9,13],'#dcb279');
    }
    line([x+1,z+9,13],[x+49,z+9,13],'#e4ad69');
    const [u,v]=p(x+29,z+7,16);g.fillStyle='#efd4a1';g.fillRect(u-1,v-2,5,2);
  }
  function dockCrane(x,z) {
    // Rail-mounted hammerhead crane with a glazed operator cab and suspended grab.
    for (const b of [z,z+12]) {
      line([x-22,b,0],[x+49,b,0],'#63726e');
      box(x-3,b-2,14,4,3,0,dark);
    }
    const rust=['#c19460','#997249','#795b40'];
    for (const a of [x,x+8]) for(const b of [z,z+12]) {
      line([a,b,3],[a,b,47],rust[1],2);
    }
    for(let j=4;j<45;j+=8) {
      line([x,z+12,j],[x+8,z+12,j+8],rust[0]);
      line([x,z+12,j+8],[x+8,z+12,j],rust[2]);
      line([x+8,z,j],[x+8,z+12,j+8],rust[1]);
    }
    box(x-4,z-3,18,18,3,45,rust);
    box(x-9,z-2,15,14,8,48,['#9f8767','#686d62','#495656']);
    box(x+7,z+6,7,8,7,48,['#d2a466','#be8a50','#936846']);
    face([[x+8,z+14,54],[x+13,z+14,54],[x+13,z+14,51],[x+8,z+14,51]],'#a2b0a0');
    for(const b of [z+1,z+5]) {
      line([x-16,b,55],[x+59,b,55],rust[1],2);
      line([x-16,b,60],[x+59,b,60],rust[0],2);
      for(let i=-16;i<55;i+=8){
        line([x+i,b,55],[x+i+4,b,60],rust[0]);
        line([x+i+4,b,60],[x+i+8,b,55],rust[1]);
      }
    }
    box(x+37,z,5,7,3,53,dark);
    for(const a of [x+38,x+41])line([a,z+3,53],[a,z+3,27],'#798278');
    line([x+38,z+3,27],[x+40,z+3,24],'#af8b61',2);
    box(x-16,z-1,9,9,6,54,metal);
  }
  function sign(x,z,h,word){
    const [u,v]=p(x,z,h);
    g.save();g.setTransform(1,.49,0,1,u,v);
    g.fillStyle='#15252a';g.fillRect(0,0,word.length*4+4,9);
    g.fillStyle='#cfa97a';g.font='bold 7px monospace';g.fillText(word,2,7);g.restore();
  }
  function fence(x,z,s){
    for(let i=0;i<s;i+=4){
      line([x+i,z,1],[x+i+4,z,6],'#586760');
      line([x+i,z,6],[x+i+4,z,1],'#475a55');
      if(i%16===0)line([x+i,z,0],[x+i,z,8],'#738078',2);
    }
    line([x,z,7],[x+s,z,7],'#69756d');
  }
  function makeSurface(){
    const c=document.createElement('canvas'); c.width=W;c.height=H;return c;
  }
  function scenery(){
    back=makeSurface();front=makeSurface();g=back.getContext('2d');
    const random=seeded(43916);
    g.fillStyle='#29373b';g.fillRect(0,0,W,H);
    for(let i=0;i<9200;i++){
      g.fillStyle=['#303b3d','#263338','#2c393d','#334040','#253238'][i%5];
      g.fillRect(random()*W,random()*H,1+Math.floor(random()*3),1);
    }
    // Old concrete hardstands, drains and road markings.
    for(let i=-320;i<400;i+=24)line([i,-410,0],[i,320,0],'#263338');
    for(let i=-480;i<400;i+=36)line([-480,i,0],[480,i,0],'#273439');
    for(const q of [-170,-85,-42,0,37,83,132,216])track(q);
    track(37,x=>(Math.min(1,Math.max(0,(x-40)/110)))**1.2*46);
    track(-42,x=>Math.max(0,Math.min(1,(x+145)/100))*42);
    for(let i=0;i<440;i++){
      const [x,z]=world(Math.floor(random()*W),Math.floor(random()*H));
      if([-170,-85,-42,0,37,83,132,216].some(k=>Math.abs(k-z)<12))continue;
      const [u,v]=p(x,z);
      g.fillStyle=random()>.5?'#3d5048':'#4c5750';g.fillRect(u,v,2,1);g.fillRect(u+1,v-2,1,2);
    }
    for(let i=0;i<180;i+=15)line([i-60,-118,0],[i-52,-118,0],'#8b8870');
    // Freight district beyond the active line.
    for(let i=-370;i<340;i+=76){
      building(i,-290,66,42,25+(Math.abs(i)%33));
      warehouse(i-33,-222,60,28,17);
    }
    for(let i=-330;i<300;i+=91){
      building(i,-160,46,23,27);
      tank(i+67,-152,10,29,0);
    }
    warehouse(-42,-116,110,19,14);
    for(let i=-210;i<178;i+=47)wagon(i,-85,i%2?['#506d69','#3f5857','#31474b']:['#8a7060','#6c564c','#554841']);
    platform(-192,-33,326,14);
    for(let i=-180;i<136;i+=55){utility(i,-32);lamp(i,-29,23);}
    building(-175,-70,49,20,14);tower(48,-81);
    for(const x of [-140,16,158])gantry(x,-91,36);
    dockCrane(-98,-65);
    sign(-136,-50,12,'FREIGHT');sign(58,-64,32,'SY');
    for(let i=0;i<3;i++) {
      const a=65+i*9,b=-54;
      box(a,b,6,6,6,0,['#9a8a70','#766c56','#605b4d']);
      line([a+2,b+6,0],[a+2,b+6,6],'#b5a17c');
    }
    fence(75,-61,62);
    g=front.getContext('2d');
    platform(-216,50,190,15);
    for(let i=-190;i<-20;i+=57){utility(i,52);lamp(i,58,23);}
    // Foreground loading area frames the locomotive with muted stacks of freight.
    for(let x=-320;x<60;x+=54){
      container(x,98,44,0,['#677772','#4b605c','#3b504f']);
      if(x%3)container(x+2,98,40,11,['#79817a','#5c6a63','#43554f']);
    }
    for(let x=-246;x<20;x+=65){
      warehouse(x,148,54,23,21);
      if(x%2)utility(x+56,145);
    }
    for(let x=-210;x<140;x+=78)building(x,195,63,33,20);
    // A patched sidings office with a lit door breaks the rhythm of container stacks.
    building(-101,96,28,20,13);
    sign(-99,116,12,'YARD 04');
    lamp(-73,118,16);
    for(let i=0;i<3;i++)tank(-50+i*12,115,4,7,0);
    fence(-92,124,41);
    signal(52,15,14,true);signal(-156,12,12,true);
    signal(10,96,16);signal(-79,51,14);
    for(let x=-55;x<320;x+=161)gantry(x,23,23);
    // Suspended catenary follows the track, slightly bowed between steel portals.
    for(let x=-377;x<350;x+=161){
      line([x,37,38],[x+80,37,33],'#56635f');
      line([x+80,37,33],[x+161,37,38],'#56635f');
      line([x,37,31],[x+161,37,31],'#475753');
      for(let i=20;i<161;i+=28)line([x+i,37,31],[x+i,37,38-5*Math.sin(i*Math.PI/161)],'#56635f');
    }
    // Render the rolling stock once, then shunt the complete consist along its rail.
    consist=makeSurface();g=consist.getContext('2d');
    for(let i=3;i>0;i--)wagon(-46-i*47,0,i===1?['#697a72','#4e665e','#42524f']:['#8b7261','#6f584d','#584a42']);
    engine(-46,0);
  }
  function render(now){
    g=ctx;g.clearRect(0,0,W,H);g.drawImage(back,0,0);
    const t=Math.max(0,(now-changed)/1000),running=state==='running';
    const offset=calm||state==='arrived'?0:running?136*Math.sin(t*.16):31*Math.sin(t*.24);
    const z=[0,37,-42][route];
    if(running && !calm && Math.cos(t*.16)>0){
      const x=-46+offset;
      poly([p(x+74,z,15),p(x+136,z-6,0),p(x+129,z+14,0)],'rgba(245,208,133,.11)');
    }
    g.drawImage(consist,Math.round(offset-z),Math.round((offset+z)*.49));
    g.drawImage(front,0,0);
    const shade=g.createRadialGradient(385,147,57,380,138,370);
    shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(3,13,23,.30)');
    g.fillStyle=shade;g.fillRect(0,0,W,H);
    // Night shift signal diagram remains legible with audio muted or motion reduced.
    const lamps=[[-130,-30],[-33,-30],[67,-30],[140,-30]];
    lamps.forEach(([a,b],i)=>{
      const [u,v]=p(a,b,7);
      const lit=running?(calm||i<=Math.floor(t*2)):i===route;
      g.fillStyle=lit?'#f5bd6b':'#637d70';g.fillRect(u,v,2,2);
      if(lit)glow(u,v,6,'rgba(250,183,94,.26)');
    });
    if(!calm && state!=='arrived'){
      const tick=now/1000;
      const stacks=[[115,-152,29],[-67,-152,29],[-158,-152,29]];
      for(const [a,b,h] of stacks){
        const [u,v]=p(a,b,h);
        for(let j=0;j<6;j++){
          const progress=((tick/5+j/6)%1);
          const drift=Math.sin(progress*5+j)*2;
          g.fillStyle='rgba(154,170,163,'+(.14*(1-progress))+')';
          g.fillRect(Math.round(u+progress*13+drift),Math.round(v-progress*19),3+progress*9,2+progress*3);
        }
      }
    }
    if(state==='arrived'){
      const [u,v]=p(52,15,10);glow(u,v,13,'rgba(152,228,164,.26)');
    }
  }
  function loop(now){
    frame=0;
    if(!visible || document.hidden) return;
    render(now);
    if(calm || state==='arrived')return;
    const fps=state==='running'?16:10;
    sleep=setTimeout(()=>{frame=requestAnimationFrame(loop);},1000/fps);
  }
  function refresh(){
    if(!ctx)return;
    clearTimeout(sleep);cancelAnimationFrame(frame);frame=0;
    if(!visible || document.hidden)return;
    loop(performance.now());
  }
  window.Yard={
    mount(el){
      if(canvas===el)return;
      observer?.disconnect();cancelAnimationFrame(frame);
      canvas=el;canvas.width=W;canvas.height=H;
      canvas.style.imageRendering='pixelated';
      ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx)return;
      ctx.imageSmoothingEnabled=false;
      scenery();
      if('IntersectionObserver' in window){
        observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();});
        observer.observe(canvas);
      }
      document.removeEventListener('visibilitychange',refresh);
      document.addEventListener('visibilitychange',refresh);refresh();
    },
    setState(value){if(!['idle','running','arrived'].includes(value)||state===value)return;state=value;changed=performance.now();refresh();},
    setCalm(value){if(calm===Boolean(value))return;calm=Boolean(value);refresh();},
    setRoute(value){const next=[0,1,2].includes(value)?value:0;if(next===route)return;route=next;refresh();}
  };
})();
