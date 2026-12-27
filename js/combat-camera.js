// Cursor lead is measured in CSS pixels around the unshifted viewport.
// Never feed the projected player or the world-space reticle back into it.
const defaults={mode:"adaptive",sensitivity:100,smoothing:150,scale:100,shake:100};
const storageKey="dreadwake.camera.v1";
export function cameraOptions(data){
  const settings={...defaults};
  if(["locked","adaptive","dynamic"].includes(data?.mode))settings.mode=data.mode;
  for(const [key,min,max] of [["sensitivity",50,175],["smoothing",60,300],["scale",75,150],["shake",0,100]]){
    const value=data?.[key];
    if(Number.isFinite(value))settings[key]=Math.max(min,Math.min(max,value));
  }
  return settings;
}

export function installCamera(game,dialog){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{}
  const options=game.combatCamera=cameraOptions(saved);
  const fields=dialog.querySelectorAll("[data-camera]");
  function refresh(){
    for(const input of fields){
      const key=input.dataset.camera,value=options[key];
      input.value=value;
      if(key!=="mode")input.nextElementSibling.textContent=value+(key==="smoothing"?" ms":"%");
    }
  }
  refresh();
  for(const input of fields)input.addEventListener("input",()=>{
    const key=input.dataset.camera;
    options[key]=key==="mode"?input.value:input.valueAsNumber;
    refresh();
    try{localStorage.setItem(storageKey,JSON.stringify(options))}catch{}
  });
}

// Smoothstep has zero slope both at the dead zone and at saturation.
function axis(delta,span,limit,sensitivity){
  const t=Math.min(1,Math.max(0,Math.abs(delta)/span-.15)*sensitivity/35);
  return Math.sign(delta)*limit*span*t*t*(3-2*t);
}

export function steer(g,cam,f,dt){
  const options=g.combatCamera||defaults;
  const dynamic=options.mode==="dynamic";
  const locked=options.mode==="locked"||g.input.touch||g.calm||g.frozen||
    f!==g.player||f.respawn>0||g.port?.locked||g.menuOpen||g.chatOpen||g.consoleOpen;
  const m=g.input.mouse;
  const x=locked?0:axis(m.cssX-g.cssW/2,g.cssW,dynamic?.14:.10,options.sensitivity);
  const y=locked?0:axis(m.cssY-g.cssH/2,g.cssH,dynamic?.23:.18,options.sensitivity);
  // 95% of the distance in the configured time, independent of frame rate.
  const k=locked?1:-Math.expm1(-dt*(dynamic?4500:3000)/options.smoothing);
  cam.leadX+=(x-cam.leadX)*k;
  cam.leadY+=(y-cam.leadY)*k;
  // Sample once before aiming. Later casts may change angle/recoil in this tick.
  const strength=g.calm?0:options.shake*.01;
  const kick=g.input.touch?0:Math.min(2.6,(f.recoil||0)**2*.045);
  const shake=Math.min(3,g.shake||0),time=g.time||0;
  cam.offsetX=cam.leadX-strength*(kick*Math.cos(f.angle||0)+Math.sin(time*93)*shake);
  cam.offsetY=cam.leadY-strength*(kick*Math.sin(f.angle||0)+Math.cos(time*111)*shake);
}

// The environment around the playable floor is painted scenery. Near an
// edge, reveal no more of it than the fixed lens already shows. Don't force
// the player off screen even if the viewport is wider than the whole map.
function bound(center,delta,half,min,max){
  return center+Math.max(Math.min(0,min+half-center),Math.min(delta,Math.max(0,max-half-center)));
}
export function cameraView(g,cam,scale){
  const b=g.bounds,sy=scale*g.pitchScale;
  const minX=g.port||g.grounded?0:b.minX??0,minY=g.port||g.grounded?0:b.minY??0;
  const maxX=g.port?g.room?.width??b.w:g.grounded?b.w:b.maxX??b.w;
  const maxY=g.port?g.room?.height??b.h:g.grounded?b.h:b.maxY??b.h;
  const view=cam.view??={};
  view.scale=scale;
  view.camX=bound(cam.x,cam.offsetX/scale,g.cssW/(2*scale),minX,maxX);
  view.camY=bound(cam.y,cam.offsetY/sy,g.cssH/(2*sy),minY,maxY);
  return view;
}
