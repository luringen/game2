// Time-based filters. Aim uses exactly the transform used to render the world.
export function follow(g,dt){
  const f=g.phaseName==="triumph"?g.fighters.find(p=>p.monster):(g.chase&&g.watching)||g.player;
  if(!f)return;
  const cam=g.camera??={x:f.x,y:f.y,leadX:0,leadY:0};
  const m=g.input.mouse,disabled=g.calm||g.input.touch||f.respawn>0||g.frozen;
  const x=disabled?0:m.cssX-g.cssW/2,y=disabled?0:m.cssY-g.cssH/2;
  const gain=Math.min(1,Math.hypot(x,y)/140)*(f.scoped?.59:.068);
  const k=1-Math.exp(-dt*9);
  cam.leadX+=(x*gain-cam.leadX)*k;cam.leadY+=(y*gain-cam.leadY)*k;
  const rate=1-Math.exp(-dt*(f.respawn?9:f.grapple||f.dodgeT?34:25));
  const dist=Math.hypot(f.x-cam.x,f.y-cam.y);
  const a=dist>300||g.calm?1:Math.max(rate,1-42/(dist||1));
  cam.x+=(f.x-cam.x)*a;cam.y+=(f.y-cam.y)*a;
}

// Integrate acceleration analytically so direction changes feel the same at
// 60 and 144 Hz. Brake immediately on release and never drift through cover.
export function run(g,f,x,y,speed,dt){
  const d=Math.hypot(x,y);
  if(!d||!dt){f.paceX=f.paceY=0;return}
  x/=d;y/=d;
  let a=f.paceX||0,b=f.paceY||0;
  if(a*x+b*y<=0||g.time-(f.lastRun??0)>.06){a=x*.72;b=y*.72}
  const rate=65,k=1-Math.exp(-rate*dt);
  f.paceX=a+(x-a)*k;f.paceY=b+(y-b)*k;f.lastRun=g.time;
  g.moveEntity(f,(x*dt+(a-x)*k/rate)*speed,(y*dt+(b-y)*k/rate)*speed);
}

export function sampleRemote(f,p,now,reset){
  const gap=now-(f.lastPacket??now);
  const dist=Math.hypot(p.x-f.x,p.y-f.y);
  f.lastPacket=now;
  f.tx=p.x;f.ty=p.y;f.ta=p.a||0;
  if(reset||dist>310||f.tow||f.respawn>0||f.root){
    f.segment=null;return;
  }
  if(gap<.012){f.segment=null;return}
  const duration=Math.max(.026,Math.min(.075,gap));
  const ratio=Math.min(1,dist/((Math.hypot(f.netVX||0,f.netVY||0)*duration)||1));
  const forward=(f.netVX||0)*(p.x-f.x)+(f.netVY||0)*(p.y-f.y)>0;
  f.segment={x:f.x,y:f.y,dx:forward?f.netVX*ratio*duration:0,dy:forward?f.netVY*ratio*duration:0,duration,age:0};
  f.netVX=(p.x-f.x)/duration;f.netVY=(p.y-f.y)/duration;
}
export function interpolate(f,dt){
  const s=f.segment;
  if(!s)return false;
  const u=Math.min(1,(s.age+=dt)/s.duration);
  const v=u*(1-u)*(1-u);
  f.x=s.x+(f.tx-s.x)*(u-v)+s.dx*v;
  f.y=s.y+(f.ty-s.y)*(u-v)+s.dy*v;
  if(u===1)f.segment=null;
  return true;
}

export function quality(g,select){
  const choices=["Low","Medium","High","Ultra"];
  try{const saved=localStorage.getItem("sea-quality");if(choices.includes(saved))select.value=saved}catch{}
  let frames=0,elapsed=0,fast=0;
  function set(level){
    g.detail=level;g.resize();frames=elapsed=fast=0;
  }
  function apply(){set(select.value==="Auto"?(g.input.touch?1:2):choices.indexOf(select.value))}
  select.onchange=()=>{
    try{localStorage.setItem("sea-quality",select.value)}catch{}
    apply();
  };
  apply();
  return dt=>{
    if(select.value!=="Auto"||document.hidden||g.phase!=="play"||g.victory||dt>.15)return;
    elapsed+=dt;frames++;
    if(elapsed<3)return;
    const fps=frames/elapsed;
    fast=fps>58?fast+1:0;
    if(fps<49&&g.detail>0)set(g.detail-1);
    else if(fast>=4&&g.detail<(g.input.touch?1:2))set(g.detail+1);
    frames=elapsed=0;
  };
}
