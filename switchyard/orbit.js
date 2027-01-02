// Orbital dock. All terrain, hull geometry and sprites are drawn locally.
(() => {
  const width = 720, height = 288, tau = 2 * Math.PI;
  const round = Math.round;
  function noise(x, y) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function cloud(x, y, scale) {
    x /= scale; y /= scale;
    const a = Math.floor(x), b = Math.floor(y);
    let u = x-a, v = y-b;
    u = u*u*(3-2*u); v = v*v*(3-2*v);
    return (noise(a,b)*(1-u)+noise(a+1,b)*u)*(1-v) +
      (noise(a,b+1)*(1-u)+noise(a+1,b+1)*u)*v;
  }
  function sky(ctx) {
    const frame = ctx.createImageData(width,height);
    // An ocean planet turning into shadow. Surface texture follows the sphere.
    const cx = 588, cy = 430, radius = 338;
    for(let y=0;y<height;y++) {
      for(let x=0;x<width;x++) {
        const p = (y*width+x)*4;
        const dither = noise(x,y);
        const haze = Math.exp(-Math.pow((y-217+x*.22)/48,2)) * cloud(x,y,50);
        let red = 8+21*haze+dither*2;
        let green = 12+17*haze+dither*2;
        let blue = 27+41*haze+dither*4;
        const dx=(x-cx)/radius, dy=(y-cy)/radius;
        const dist=Math.sqrt(dx*dx+dy*dy);
        if(dist<=1) {
          const dz=Math.sqrt(1-dist*dist);
          const light=Math.max(0,.05-.70*dx-.44*dy-.13*dz);
          const longitude=Math.atan2(dx,dz)*radius;
          const latitude=Math.asin(dy)*radius;
          const eddy=cloud(longitude,latitude,23);
          const bands=cloud(longitude+eddy*24,latitude*3+eddy*18,46);
          const highCloud=Math.max(0,bands-.48)*2+cloud(longitude,latitude,12)*.20;
          const rim=Math.exp(-(1-dist)*92);
          red=14+light*(14+highCloud*72)+rim*(59+light*46);
          green=24+light*(73+highCloud*114)+rim*(62+light*82);
          blue=60+light*(106+highCloud*77)+rim*(49+light*76);
        } else if(dist<1.045) {
          const halo=Math.exp(-(dist-1)*103);
          red+=37*halo;green+=78*halo;blue+=130*halo;
        } else if(dither>.9986) {
          const burn = noise(y,x);
          red=91+burn*120;green=107+burn*104;blue=140+burn*95;
        }
        frame.data[p]=red;frame.data[p+1]=green;frame.data[p+2]=blue;frame.data[p+3]=255;
      }
    }
    ctx.putImageData(frame,0,0);
    for(const [x,y] of [[81,82],[206,31],[558,32],[650,65],[159,199]]) {
      ctx.fillStyle='#7a9cb0';ctx.fillRect(x-2,y,5,1);ctx.fillRect(x,y-2,1,5);
      ctx.fillStyle='#e1ffff';ctx.fillRect(x,y,1,1);
    }
  }
  const project=([x,y,z])=>[round(347+x*.98-y*.71),round(142+x*.255+y*.45-z)];
  function polygon(ctx, points, color) {
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function station(ctx){
    const surfaces=[];
    const face=(points,color,priority=0)=>{
      const depth=points.reduce((n,[x,y,z])=>n+x*.71+y*.98+z*.62,0)/points.length;
      surfaces.push({points:points.map(project),color,depth:depth+priority});
    };
    // Hull plates share three directional shades.
    const hull=['#d1cbb1','#7e8a8a','#46586a'];
    const light=['#e9dfbf','#aeb1a0','#61727e'];
    const trim=['#697c87','#40545e','#263746'];
    const dark=['#3c525e','#283c4a','#202e3c'];
    const gold=['#e9b76f','#b77a4f','#795746'];
    function box(x,y,z,w,h,d,colors){
      const a=x+w,b=y+h,c=z+d;
      face([[x,y,c],[a,y,c],[a,b,c],[x,b,c]],colors[0]);
      face([[a,y,z],[a,b,z],[a,b,c],[a,y,c]],colors[1]);
      face([[x,b,z],[a,b,z],[a,b,c],[x,b,c]],colors[2]);
    }
    function drum(x,y,z,r,depth,colors,sectors=16){
      const cap=[];
      for(let i=0;i<sectors;i++){
        const a=tau*i/sectors,b=tau*(i+1)/sectors;
        const u=[x+r*Math.cos(a),y+r*Math.sin(a)],v=[x+r*Math.cos(b),y+r*Math.sin(b)];
        cap.push([...u,z+depth]);
        face([[...u,z],[...v,z],[...v,z+depth],[...u,z+depth]],i<sectors*.25?colors[1]:colors[2]);
      }
      face(cap,colors[0],.2);
    }
    // Long mounting booms and four bifacial solar wings.
    for(const sign of [-1,1]){
      for(let i=20;i<190;i+=10){
        const x=sign>0?i:-i-10;
        box(x,-2,3,10,5,3,i%20?gold:trim);
      }
      for(let i=0;i<8;i++){
        for(const side of [-1,1]){
          const x=sign>0?112+i*14:-126-i*14;
          const y=side>0?7:-39;
          box(x,y,5,13,32,1,gold);
          for(let j=0;j<5;j++) {
            const col=(i+j)%4===0?'#546584':(i+j)%4===1?'#344a73':'#40557b';
            face([[x+1,y+j*6+1,6.1],[x+12,y+j*6+1,6.1],[x+12,y+j*6+6,6.1],[x+1,y+j*6+6,6.1]],col,1);
          }
        }
      }
    }
    // Radial spokes under a segmented toroidal habitation deck.
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      for(let r=17;r<75;r+=7){
        const x=r*Math.cos(a),y=r*Math.sin(a);
        box(x-4,y-4,-3,8,8,5,r%2?trim:hull);
      }
    }
    const polar=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
    for(let i=0;i<36;i++){
      const a=i*tau/36+.007, b=(i+1)*tau/36-.007;
      const outer=83+(i%6===0?3:0), inner=62, roof=9+(i%6===0?2:0);
      const band=(r,z1,z2,col)=>face([polar(r,a,z1),polar(r,b,z1),polar(r,b,z2),polar(r,a,z2)],col);
      const tile=(r1,r2,z,col)=>face([polar(r1,a,z),polar(r1,b,z),polar(r2,b,z),polar(r2,a,z)],col,.3);
      band(inner,-8,roof,trim[2]);
      band(outer,-9,-5,dark[2]);band(outer,-5,4,i%3===0?trim[1]:hull[2]);
      band(outer,4,roof,i%6===0?gold[1]:hull[1]);
      tile(inner,outer,roof,i%6===0?gold[0]:i%2===0?hull[0]:light[0]);
      tile(68,72,roof+.3,i%3===0?trim[0]:'#a4ada0');
      tile(78,79,roof+.4,'#f7e8c3');
      if(Math.sin(a)+Math.cos(a)>.1){
        for(let j=0;j<2;j++){
          const u=a+(b-a)*(.12+j*.40),v=u+(b-a)*.23;
          face([polar(outer+.3,u,-2),polar(outer+.3,v,-2),polar(outer+.3,v,1),polar(outer+.3,u,1)],i%3?'#8ce0d2':'#efc78e',.8);
        }
      }
    }
    // Bridge, pressure drums and sensor mast.
    drum(0,0,-20,22,16,trim);drum(0,0,-4,27,9,hull);drum(0,0,5,20,20,light);
    drum(0,0,25,23,5,trim);drum(0,0,30,16,10,['#ade0d4','#569d9e','#365c6c']);
    drum(0,0,40,18,5,light);drum(0,0,45,11,8,hull);drum(0,0,53,7,3,gold);
    box(-2,-2,55,4,4,15,trim);box(-.7,-.7,70,1.4,1.4,15,light);
    for(const [x,y] of [[-43,-53],[59,-30],[-56,36]]) {
      drum(x,y,9,8,5,trim,8);drum(x,y,14,6,9,hull,8);drum(x,y,23,3,4,gold,8);
    }
    // The landing bridge passes under the near lip of the habitat.
    for(let y=76;y<126;y+=8){
      box(-13,y,0,26,8,3,y%16<8?trim:dark);
      box(-12,y,3,2,4,1,gold);box(10,y,3,2,4,1,gold);
    }
    surfaces.sort((a,b)=>a.depth-b.depth);
    for(const s of surfaces)polygon(ctx,s.points,s.color);
    const [x,y]=project([0,0,85]);ctx.fillStyle='#ff9b74';ctx.fillRect(x-1,y-1,3,2);
  }
  function courier(ctx,x,y,color,thrust) {
    const draw=(points,paint)=>polygon(ctx,points.map(([u,v])=>[x+u,y+v]),paint);
    if(thrust>0){
      draw([[-19,2],[-20,7],[-23-thrust,8],[-23,4],[-28-thrust,5]],'#499bb1');
      draw([[-18,3],[-19,6],[-25-thrust*.4,6]],'#bcfff0');
    }
    draw([[-16,-3],[-8,-13],[0,-14],[4,-9]],'#7e929b');
    draw([[-21,1],[-16,-6],[-1,-9],[15,-7],[24,-3],[12,3],[-12,7],[-21,6]],'#384d60');
    draw([[-19,0],[-11,-6],[4,-9],[18,-6],[23,-3],[4,1],[-12,3]],'#e1d6ae');
    draw([[-10,1],[0,-2],[5,0],[-1,10],[-10,12],[-5,4]],'#b4bcb0');
    draw([[0,-6],[7,-8],[15,-6],[11,-4],[3,-4]],'#3f7785');
    draw([[-15,-2],[-9,-5],[-3,-6],[-5,-3]],color);
    ctx.fillStyle='#a8dfdc';ctx.fillRect(x+13,y-1,3,1);
  }
  // Inclined approach circuits keep traffic in the centre of the camera.
  // Use the tangent for the sprite and its exhaust, including through turns.
  function flyCircuit(ctx,time,route,wide,escort) {
    const a = time*(escort ? .45 : wide ? .35 : .28) + (escort?1.3:-.86);
    const radius = escort?77:wide?135:97;
    const rise = escort?19:wide?35:23;
    const cx = escort?365:350+route*5;
    const cy = escort?95:199+route*4;
    const bank = escort?-.23:.14;
    const x = radius*Math.sin(a), y = rise*Math.cos(a)+bank*x;
    const dx = radius*Math.cos(a), dy = -rise*Math.sin(a)+bank*dx;
    ctx.save();
    ctx.translate(round(cx+x),round(cy+y));
    ctx.rotate(Math.atan2(dy,dx)+.12);
    const scale=escort ? .56 : .97+.08*Math.cos(a);
    ctx.scale(scale,scale);
    const color=escort?'#86d3e2':['#dc8551','#b897d3','#72c7b7'][route];
    const flame=(escort?4:8)+2*Math.sin(time*5);
    courier(ctx,0,0,color,flame);
    ctx.restore();
  }
  (window.WorldScenes ||= {}).orbit={
    background(ctx){sky(ctx);station(ctx);},
    frame(ctx,{phase,route,t,calm}){
      const flight=phase==='running', landed=phase==='arrived';
      flyCircuit(ctx,calm?0:t,route,false,true);
      if(landed || (calm&&!flight)){
        courier(ctx,259+route*7,190+route*4,['#dc8551','#b897d3','#72c7b7'][route],0);
      }else{
        flyCircuit(ctx,calm?0:t,route,flight,false);
      }
      for(let i=0;i<4;i++){
        const [u,v]=project([0,84+i*10,4]);
        ctx.fillStyle=(landed||calm||Math.floor(t*2)%4===i)?'#9ce6c3':'#5e8d8d';
        ctx.fillRect(u-1,v,3,1);
      }
    }
  };
})();
