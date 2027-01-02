// World content and artwork are independent of the shared focus clock.
const worlds = {
  rail: {
    name:'Freight Yard', title:'Dispatch board', agency:'Switchyard Rail Co.', online:'Station online',
    intro:'A focus timer for getting one thing moving.', monitor:'Yard monitor', control:'Dispatch control',
    collection:'Service lines', unit:'Line', location:'Track', code:'SY', routes:['The Starter','The Local','The Long Haul'],
    action:'Dispatch now', active:'On the line', again:'Board another run', complete:'Freight delivered',
    signals:['Signal clear','Freight in transit','Freight delivered'], receipt:'Waybill', stamp:'Delivered',
    scene:'An amber locomotive among industrial sidings and overhead cranes', accent:'#ff9853', paper:'#e5dcc4', ink:'#242820'
  },
  orbit: {
    name:'Orbital Station', title:'Mission control', agency:'Meridian Flight Bureau', online:'Uplink established',
    intro:'Give one task a launch window. Bring it home on time.', monitor:'Docking camera', control:'Flight console',
    collection:'Flight plans', unit:'Flight', location:'Dock', code:'OS', routes:['Ignition','Low Orbit','Deep Space'],
    action:'Launch mission', active:'In orbit', again:'Plan another flight', complete:'Docking confirmed',
    signals:['Dock ready','Mission underway','Docking confirmed'], receipt:'Flight log', stamp:'Docked',
    scene:'An illuminated orbital station and a survey shuttle above a planet', accent:'#91dffd', paper:'#d8edf2', ink:'#102e43'
  },
  frontier: {
    name:'Brass Frontier', title:'The skyport', agency:'Copper Mesa Air Mail', online:'Boilers ready',
    intro:'Wind up the engine and give one task a clear stretch of sky.', monitor:'Lookout post', control:'Pilot’s desk',
    collection:'Charter routes', unit:'Charter', location:'Berth', code:'BF', routes:['First Post','Mesa Crossing','Sunset Passage'],
    action:'Cast off', active:'Under steam', again:'Take another charter', complete:'Mail delivered',
    signals:['Mooring secure','Airship outbound','Mail delivered'], receipt:'Postmark', stamp:'Received',
    scene:'A brass steam airship and a frontier skyport overlooking a canyon', accent:'#f4bd6e', paper:'#eed5a5', ink:'#4c2d22'
  },
  storm: {
    name:'Stormglass Cove', title:'Tidal relay', agency:'Stormglass Tidekeepers', online:'Relay listening',
    intro:'Keep a little storm salamander company while you finish one task.', monitor:'Tidepool watch', control:'Relay desk',
    collection:'Charge cycles', unit:'Cycle', location:'Pool', code:'SC', routes:['First Spark','Tide Charge','Storm Current'],
    action:'Charge the relay', active:'Gathering charge', again:'Start another cycle', complete:'Storm pearl formed',
    signals:['Water still','Charge building','Pearl recovered'], receipt:'Charge print', stamp:'Charged',
    scene:'An electric salamander with copper gills patrols tide pools beneath a suspended charge wire', accent:'#e8b8fa', paper:'#ece3f2', ink:'#373048'
  },
  field: {
    name:'Fernwild Expedition', title:'Field station', agency:'Fernwild Survey Club', online:'Field camp open',
    intro:'Set out with a small companion and one thing to work on.', monitor:'Habitat watch', control:'Survey notebook',
    collection:'Field surveys', unit:'Survey', location:'Trail', code:'FW', routes:['First Tracks','Creek Walk','Canopy Survey'],
    action:'Start expedition', active:'On the trail', again:'Set out again', complete:'Sighting recorded',
    signals:['Trail open','Survey in progress','Sighting recorded'], receipt:'Field note', stamp:'Observed',
    scene:'A lush wilderness camp with an original creature exploring the clearing', accent:'#b7e79c', paper:'#dce8c7', ink:'#233e31'
  }
};
const minutes = [3, 12, 25];
const routeDescriptions = ['Get past the blank page.', 'Move one task forward.', 'Settle into deeper work.'];
function getWorld(id) { return Object.hasOwn(worlds, id) ? worlds[id] : worlds.rail; }
function routeCode(world, route) { return world.code+'–'+String(minutes[route]).padStart(2,'0'); }

const scenery = (() => {
  const stage = document.getElementById('worldScene');
  const rail = document.getElementById('yard');
  const context = stage.getContext('2d', {alpha:false});
  let background, key, state, handle, visible=true, phaseStart=0, calm=false;
  function draw() {
    clearTimeout(handle);
    if (!key || key==='rail' || !visible || document.hidden || !context) return;
    context.drawImage(background,0,0);
    context.save();
    window.WorldScenes[key].frame(context,{...state,calm,t:calm?0:(performance.now()-phaseStart)/1000});
    context.restore();
    if (!calm && state.phase!=='arrived') handle=setTimeout(draw,100);
  }
  function display(id, next, lowMotion) {
    const worldChanged=id!==key, phaseChanged=state?.phase!==next.phase;
    const changed=worldChanged||phaseChanged||state?.route!==next.route||calm!==lowMotion;
    if (worldChanged||phaseChanged) phaseStart=performance.now();
    state=next;
    calm=lowMotion;
    if (!changed) return;
    clearTimeout(handle);
    key=id;
    stage.hidden=id==='rail';
    rail.hidden=id!=='rail';
    window.Yard.setCalm(id!=='rail'||calm);
    if (id==='rail') {
      window.Yard.mount(rail);
      window.Yard.setState(next.phase);
      window.Yard.setRoute(next.route);
      return;
    }
    if (worldChanged) {
      background=document.createElement('canvas');
      background.width=stage.width;
      background.height=stage.height;
      window.WorldScenes[id].background(background.getContext('2d'));
    }
    draw();
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;draw()}).observe(stage);
  }
  document.addEventListener('visibilitychange', draw);
  return {display};
})();
