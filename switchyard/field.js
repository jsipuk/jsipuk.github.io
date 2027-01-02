// Glassfen field camp. Draw at half resolution so the forest, tent and grazer
// all share the same pixel grid, including on high-density displays.
(() => {
  const W = 360, H = 144;
  function buffer() {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    return canvas;
  }
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function box(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function shape(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
  }
  function stroke(ctx, x, y, endX, endY, color, width = 1) {
    const length = Math.max(Math.abs(endX - x), Math.abs(endY - y));
    for (let i = 0; i <= length; i++) {
      const f = i / (length || 1);
      box(ctx, x + (endX - x) * f, y + (endY - y) * f, width, width, color);
    }
  }
  function oval(ctx, x, y, rx, ry, color) {
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2));
      box(ctx, x - half, y + dy, half * 2 + 1, 1, color);
    }
  }
  function fern(ctx, x, y, size, tilt, stem, leaf) {
    const tipX = x + tilt * size;
    stroke(ctx, x, y, tipX, y - size, stem);
    for (let j = 1; j <= 5; j++) {
      const f = j / 7;
      const cx = x + tilt * size * f, cy = y - size * f;
      const len = Math.max(2, Math.round(size * .34 * (1 - f)));
      for (const sign of [-1, 1]) {
        shape(ctx, leaf, [[cx, cy], [cx + len * sign, cy - len * .88],
          [cx + (len - 2) * sign, cy - 1], [cx + sign, cy + 1]]);
      }
    }
  }
  function pine(ctx, x, base, height, color) {
    for (let j = 0; j < 4; j++) {
      const y = base - height + j * height * .16;
      const radius = height * (.09 + .047 * j);
      shape(ctx, color, [[x, y], [x + radius, y + height * .45], [x - radius, y + height * .45]]);
    }
  }
  function makeBackdrop() {
    const c = buffer(), g = c.getContext('2d'), rand = random(7182);
    box(g, 0, 0, W, H, '#b4dcc0');
    box(g, 0, 26, W, 20, '#c4e2c0');
    box(g, 0, 46, W, 32, '#d5e5bd');
    oval(g, 219, 21, 11, 11, '#f2e9b9');
    for (let i = 0; i < 36; i++) {
      box(g, rand() * W, rand() * 45, 3 + rand() * 32, 1, '#d4e8c8');
    }
    // Layered rock arches of the fen. The negative space is the river inlet.
    shape(g, '#95c4ab', [[0,38],[18,29],[29,32],[47,21],[64,24],[77,17],[90,17],[103,25],[122,26],[137,39],[159,37],[178,46],[199,42],[218,33],[232,35],[254,24],[278,20],[290,14],[308,17],[323,11],[348,23],[360,18],[360,82],[0,82]]);
    shape(g, '#7cae96', [[0,48],[32,40],[51,41],[60,33],[67,32],[71,29],[83,30],[97,43],[109,47],[134,47],[153,56],[178,58],[187,64],[205,63],[223,57],[248,54],[260,47],[281,47],[298,38],[319,44],[345,32],[360,36],[360,85],[0,85]]);
    for (let i = 0; i < 170; i++) {
      const x = rand() * W;
      const y = 61 + Math.sin((x-70)/78) * 6 + rand() * 5;
      pine(g, x, y + 8, 6 + rand() * 11, '#659c87');
    }
    shape(g, '#407f71', [[0,60],[35,53],[67,57],[94,61],[119,59],[151,68],[178,70],[199,67],[224,69],[250,59],[288,54],[310,58],[335,50],[360,53],[360,85],[0,85]]);
    // Tree-crowns on a distant irregular bank.
    for (let i = 0; i < 130; i++) {
      const x = rand() * W;
      const y = 67 + Math.sin((x-63)/76) * 4 + rand() * 4;
      oval(g, Math.round(x), Math.round(y), 2 + Math.floor(rand()*4), 2 + Math.floor(rand()*3), '#498b77');
    }
    box(g,0,75,W,69,'#76b6a3');
    for(let i=0;i<270;i++){
      const x=rand()*W, y=75+rand()*60;
      box(g,x,y,2+rand()*(y-65)*.35,1,rand()>.4?'#97cab1':'#579a8a');
    }
    // Meadow bank surrounds a reflective pool.
    shape(g,'#466f54',[[0,71],[46,72],[79,76],[98,77],[111,80],[98,81],[69,82],[52,87],[0,92]]);
    shape(g,'#587b50',[[360,65],[326,68],[306,71],[279,74],[259,78],[241,79],[230,83],[257,84],[286,83],[304,86],[351,88],[360,87]]);
    shape(g,'#64895b',[[0,99],[28,96],[49,96],[72,93],[94,95],[118,92],[140,89],[153,85],[179,86],[197,89],[216,89],[229,93],[245,94],[263,99],[289,101],[312,97],[340,94],[360,94],[360,H],[0,H]]);
    shape(g,'#779360',[[91,109],[109,101],[137,97],[151,90],[179,89],[201,93],[234,95],[256,103],[279,107],[257,110],[236,108],[218,111],[196,108],[172,111],[142,106],[119,110]]);
    for(let i=0;i<710;i++){
      const x=rand()*W,y=100+rand()*44;
      box(g,x,y,1+rand()*3,1,['#426d52','#99ab69','#527d59','#71935b'][i%4]);
    }
    // Expedition camp on an overlook, lamp, guy-lines, sample jars and scope.
    stroke(g,245,67,234,89,'#5c604b');
    stroke(g,274,66,287,86,'#58674d');
    shape(g,'#594e40',[[232,86],[244,64],[272,62],[284,82],[277,87]]);
    shape(g,'#d5aa64',[[243,65],[271,64],[279,80],[278,84],[250,83]]);
    shape(g,'#e3c382',[[244,65],[270,64],[274,71],[248,73]]);
    shape(g,'#b98754',[[244,65],[249,83],[232,85]]);
    shape(g,'#504d3e',[[243,71],[247,83],[236,84]]);
    stroke(g,245,65,251,82,'#f5ce82');
    stroke(g,260,66,266,82,'#bc945c');
    box(g,252,80,22,2,'#9a744e');
    box(g,232,82,2,5,'#4c4f3b');box(g,230,82,3,4,'#f2d581');
    box(g,273,85,9,5,'#71694d');box(g,272,84,11,2,'#9a9064');
    box(g,275,84,1,6,'#cab481');
    stroke(g,224,80,220,90,'#51644f');stroke(g,224,80,228,89,'#51644f');
    stroke(g,220,79,227,76,'#445b4c',2);box(g,226,75,3,3,'#97b29a');
    // Tall alder roots frame the field notebook's view.
    function tree(x, y, scale, mirror){
      g.save();g.translate(x,y);g.scale(scale*mirror,scale);
      shape(g,'#2e5b4e',[[-8,0],[-3,-9],[-2,-31],[-9,-47],[-15,-54],[-12,-57],[-4,-49],[0,-43],[2,-57],[7,-70],[11,-70],[7,-50],[8,-41],[18,-54],[24,-56],[13,-40],[6,-33],[5,-9],[14,-2],[18,1],[6,0],[1,-3],[-3,0]]);
      stroke(g,1,-4,1,-34,'#598269',2);stroke(g,3,-29,4,-47,'#4b7561');
      for(let k=0;k<70;k++){
        const cx=Math.floor((rand()-.5)*63),cy=-54-Math.floor(rand()*22)+Math.abs(cx)*.22;
        const size=3+Math.floor(rand()*7);
        oval(g,cx,Math.round(cy),size,Math.max(2,Math.floor(size*.68)),['#295c50','#346c57','#40795b','#50885f'][k%4]);
        if(k%3===0)box(g,cx,cy-3,3,1,'#76a171');
      }
      g.restore();
    }
    tree(42,79,.77,1);tree(326,79,1.05,-1);
    tree(8,116,1.42,-1);tree(365,104,1.38,1);
    // A soft cluster of violet shelf-caps and pale flowering reeds.
    for(let i=0;i<115;i++){
      const x=rand()*W, y=107+rand()*39;
      const outside=Math.abs(x-177)>46;
      if(!outside && y<123)continue;
      const h=2+rand()*Math.max(3,(y-99)*.24);
      fern(g,x,y,h,(rand()-.5)*1.1,'#3e6852',i%3?'#46765a':'#a1ae6c');
      if(i%7===0){
        box(g,x,y-h-1,2,3,'#e9bc8d');box(g,x-1,y-h+1,1,1,'#ac96ae');
      }
    }
    for(const [x,y] of [[63,111],[69,114],[295,104],[299,106],[101,120]]){
      box(g,x,y-3,1,4,'#c5bd90');oval(g,x,y-4,3,1,'#a491b0');box(g,x-1,y-5,2,1,'#ded0d6');
    }
    // Hand-placed near silhouette for a layered lens, never over the subject.
    for(let i=0;i<18;i++){
      const x=i%2?rand()*75:W-rand()*74;
      fern(g,x,146,12+rand()*21,(rand()-.5)*1.2,'#375e4f',i%3?'#325d4d':'#3d7054');
    }
    return c;
  }

  // The wickling is a six-footed marsh grazer with a hinged lantern pod and
  // fan-shaped facial gills. Each survey route observes a different pod.
  function wickling(g, x, y, state) {
    const { phase, route, calm, t, progress } = state;
    const active = phase === 'running', complete = phase === 'arrived';
    const clock = calm ? 0 : t;
    const blink = !calm && Math.floor(clock * 3) % 19 === 18;
    const lift = active ? 2 : 0;
    const palettes = [
      ['#e89968','#ffd58c','#fff4b2'],
      ['#ac8bd1','#d6b7ea','#fff2d0'],
      ['#7dd3bf','#c0efd0','#fff4b2']
    ];
    const [rim,light,core] = palettes[route] || palettes[0];
    g.save();g.translate(Math.round(x), Math.round(y));
    oval(g,-2,1,24,3,'#526e51');
    const stride=calm||complete?0:Math.round(2*Math.sin(clock*(active?4.8:3.2)));
    for (const [fx,step] of [[-17,stride],[-8,-stride],[5,stride],[13,-stride]]) {
      box(g,fx+step,-5,3,6,'#354449');box(g,fx+step,-1,5,2,'#48544f');
      box(g,fx+step+1,-4,1,3,'#a1967a');
    }
    const breath = calm ? 0 : Math.round(Math.sin(clock*1.9)*.6);
    g.translate(0,breath);
    // Keel-like tail, a mottled velvet body and a light underside.
    shape(g,'#394d49',[[-15,-9],[-25,-8],[-30,-11],[-27,-6],[-21,-4],[-12,-5]]);
    oval(g,-3,-11,19,10,'#384b4c');
    oval(g,-3,-12,17,8,'#53686a');
    oval(g,-3,-7,13,3,'#a3a080');
    for(let k=0;k<6;k++)box(g,-16+k*4,-10+Math.abs(3-k)%2,2,1,'#9ec4a8');
    // The lantern hangs between two protective, seed-shaped shell lobes.
    shape(g,'#374e4b',[[-17,-13],[-21,-22],[-19,-30],[-14,-36],[-7,-39],[1,-38],[7,-32],[10,-21],[5,-15],[-4,-12]]);
    shape(g,'#51786d',[[-16,-16],[-19,-23],[-17,-29],[-13,-33],[-9,-34],[-12,-25],[-9,-16]]);
    shape(g,rim,[[-11,-17],[-13,-25],[-10,-33],[-5,-36],[0,-34],[5,-28],[6,-21],[2,-16]]);
    shape(g,light,[[-8,-18],[-10,-25],[-8,-31],[-5,-34],[-2,-32],[1,-26],[0,-19]]);
    box(g,-7,-29,2,6,core);box(g,-7,-21,3,2,core);
    stroke(g,-15,-20,-9,-15,'#78aa87',2);
    shape(g,'#699377',[[2,-16],[6,-26],[6,-31],[10,-26],[11,-21],[7,-16]]);
    box(g,-5,-39,2,3,'#426a5c');box(g,-3,-40,4,1,'#77a57a');
    // Face lifts on departure. The gills open into a small rosette on arrival.
    g.translate(0,-lift);
    shape(g,'#40625c',[[11,-13],[9,-21],[8,-27],[13,-24],[17,-18],[18,-14]]);
    shape(g,'#83a990',[[12,-22],[11,-25],[15,-22],[17,-18]]);
    shape(g,'#435758',[[11,-6],[10,-12],[13,-18],[17,-20],[21,-19],[25,-15],[26,-11],[24,-8],[17,-5]]);
    shape(g,'#7b9181',[[13,-12],[14,-16],[18,-18],[22,-16],[24,-13],[25,-10],[19,-8],[15,-9]]);
    shape(g,'#b8af88',[[16,-10],[24,-12],[27,-11],[26,-8],[19,-6],[15,-7]]);
    box(g,25,-11,2,1,'#4e594e');
    box(g,19,-15,3,blink?1:3,'#293c3e');if(!blink)box(g,20,-15,1,1,'#fcf5d4');
    box(g,15,-12,2,1,rim);
    if(complete){
      for(const [dx,dy] of [[-8,-3],[-4,-8],[1,-9],[6,-6]]){
        stroke(g,12,-17,12+dx,-17+dy,'#759e87');
        box(g,11+dx,-18+dy,3,2,light);
      }
    }
    const seeds=complete?7:active?Math.min(5,1+Math.floor(progress*5)):2;
    for(let k=0;k<seeds;k++){
      const a=k*2.4+clock*.36;
      const px=Math.round(-4+Math.cos(a)*(16+k*1.1)), py=Math.round(-35-k*1.6+Math.sin(a*1.2)*4);
      box(g,px,py,2,1,core);
      if(complete)box(g,px+1,py-2,1,2,light);
    }
    g.restore();
  }

  let backdrop, layer;
  (window.WorldScenes ||= {}).field = {
    background(ctx) {
      backdrop ||= makeBackdrop();
      ctx.save();ctx.imageSmoothingEnabled=false;
      ctx.drawImage(backdrop,0,0,720,288);ctx.restore();
    },
    frame(ctx,state) {
      layer ||= buffer();
      const g=layer.getContext('2d');
      g.clearRect(0,0,W,H);
      const walking=state.phase!=='arrived'&&!state.calm;
      const angle=state.t*(state.phase==='running' ? .28 : .17);
      const x=174+(state.route-1)*4+(walking?Math.sin(angle)*22:0);
      g.save();g.translate(Math.round(x),104);
      if(walking && Math.cos(angle)<0)g.scale(-1,1);
      wickling(g,0,0,state);g.restore();
      // Reflected light on the narrow waterway; calm mode locks the ripples.
      for(let k=0;k<12;k++){
        const shift=state.calm?0:Math.sin(state.t*.45+k)*2;
        box(g,84+(k*41)%169+shift,78+(k*7)%11,3+k%5,1,'#b1d5b3');
      }
      ctx.save();ctx.imageSmoothingEnabled=false;
      ctx.drawImage(layer,0,0,720,288);ctx.restore();
    }
  };
})();
