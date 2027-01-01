import {steer} from "./combat-camera.js";
import {movement} from "./movement.js";
const {player,camera}=movement;
// Time-based filters. Aim uses exactly the transform used to render the world.
// Render the validated flight continuously. Network and collision positions
// remain authoritative, including when a stun interrupts the leap.
export function updateLeap(f,time,now){
  const leap=f.leap;
  const elapsed=Math.max(0,(now-leap.start)/1000);
  if(f.riftCast!==leap.cast||f.down||f.stun||f.tow){
    if(f.riftCast===leap.cast)f.riftCast=null;
    f.leap=null;
    return;
  }
  const u=Math.min(1,elapsed/leap.duration);
  if(leap.cast.slot==="move"){
    leap.stride??=f.stride||0;
    const dx=leap.tx-leap.fromX,dy=leap.ty-leap.fromY,distance=Math.hypot(dx,dy);
    leap.travel=u*distance;
    // Fill the entire swept segment even if landing and cast arrive together.
    leap.nextFlame??=0;
    while(!f.respawn&&distance>0&&leap.nextFlame<=leap.travel){
      const frac=leap.nextFlame/distance;
      (f.embers??=[]).push({x:leap.fromX+dx*frac,y:leap.fromY+dy*frac+28,
        born:time-(u-frac)*leap.duration});
      leap.nextFlame+=12;
    }
  }
  leap.x=leap.fromX+(leap.tx-leap.fromX)*u;
  leap.y=leap.fromY+(leap.ty-leap.fromY)*u;
  // Keep the pose and travel in sync even when a long frame caps game dt.
  leap.cast.time=time-elapsed;
  // A landing packet can arrive a tick early. Keep drawing the last part
  // of the jump and let the pose recover after the travel has finished.
  if(u===1&&(leap.landed||elapsed>leap.duration+.2))f.leap=null;
}

// Server-driven travel normally trails by one snapshot. Monk already has
// the whole path, so render it continuously and brake over the last 28%.
export function advanceMonkFlight(f,time){
  const m=f.monkFlight;
  if(m.landX!=null){
    // Reconcile the predicted roll with the server contact, then use
    // the same delayed push-off and landing curve as monk.travel.
    const age=time-m.at,launch=player.dodgeTime;
    if(age<launch){
      const k=Math.max(0,(age-m.joined)/(launch-m.joined));
      f.x=m.x+(m.tx-m.x)*k;
      f.y=m.y+(m.ty-m.y)*k;
    }else{
      const u=Math.min(1,Math.max(0,1.5*(age-launch)/(m.duration-launch)-.5));
      const k=u*u*(3-2*u);
      f.x=m.tx+(m.landX-m.tx)*k;
      f.y=m.ty+(m.landY-m.ty)*k;
    }
    f.moving=age<m.duration;
    return;
  }
  const u=Math.max(0,Math.min(1,(time-m.at)/m.duration));
  const brake=.28,span=1-brake/2;
  const k=u<1-brake?u/span:1-(1-u)**2/(2*brake*span);
  f.x=m.x+(m.tx-m.x)*k;
  f.y=m.y+(m.ty-m.y)*k;
  f.moving=u<1;
}

export function brakeWeight(brake,time){
  return Math.max(0,1-(time-brake.at)/.055)**2;
}

export function follow(g,dt){
  const f=g.phaseName==="triumph"?g.fighters.find(p=>p.monster):(g.chase&&g.watching)||g.player;
  if(!f)return;
  const cam=g.camera??={x:f.x,y:f.y,leadX:0,leadY:0};
  steer(g,cam,f,dt);
  if(f.riseView&&!g.calm){
    // Ease the camera across the gap while the body is still below deck.
    const u=Math.min(1,(g.time-f.riseView.start)/.12),s=u*u*(3-2*u);
    cam.x=f.riseView.x+(f.x-f.riseView.x)*s;
    cam.y=f.riseView.y+(f.y-f.riseView.y)*s;
    if(u===1)f.riseView=null;
    return;
  }
  const tracking=f.respawn?camera.revive:f.grapple||f.dodgeT?camera.dash:camera.follow;
  const rate=1-Math.exp(-dt*tracking);
  const focus=f.leap||f;
  const brake=f.legendBrake;
  const k=brake?.monk?brakeWeight(brake,g.time):0;
  const dx=focus.x+(k?brake.x*k:0)-cam.x,dy=focus.y+(k?brake.y*k:0)-cam.y;
  const dist=Math.hypot(dx,dy);
  const a=dist>300||g.calm||g.combatCamera?.mode==="locked"?1:Math.max(rate,1-camera.maxLag/(dist||1));
  cam.x+=dx*a;cam.y+=dy*a;
}

// Integrate acceleration analytically so direction changes feel the same at
// 60 and 144 Hz. Brake in a few world units, always via the swept solver.
export function run(g,f,x,y,speed,dt){
  if(!(dt>0))return;
  const d=Math.hypot(x,y);
  if(d){x/=d;y/=d}
  let a=f.paceX||0,b=f.paceY||0;
  if(g.time-(f.lastRun??-1)>dt+.001)a=b=0;
  if(!a&&!b){
    if(!d)return;
    a=x*player.initialDrive;b=y*player.initialDrive;
  }
  const forward=a*x+b*y;
  let dx=0,dy=0;
  if(forward<0){
    // Split at zero forward velocity, even if a reversal occurs halfway
    // through a frame. The acceleration phase then has the same duration
    // on every display.
    const reverse=Math.min(dt,Math.log1p(-forward)/player.reversal);
    const k=-Math.expm1(-player.reversal*reverse);
    dx=x*reverse+(a-x)*k/player.reversal;
    dy=y*reverse+(b-y)*k/player.reversal;
    a+=(x-a)*k;b+=(y-b)*k;dt-=reverse;
  }
  const rate=!d?player.braking:player.acceleration;
  const k=-Math.expm1(-rate*dt);
  f.paceX=a+(x-a)*k;f.paceY=b+(y-b)*k;f.lastRun=g.time;
  if(!d&&Math.hypot(f.paceX,f.paceY)<.002)f.paceX=f.paceY=0;
  g.moveEntity(f,(dx+x*dt+(a-x)*k/rate)*speed,(dy+y*dt+(b-y)*k/rate)*speed);
}

const TICK=movement.tick;
export function sampleRemote(f,p,now,reset){
  const gap=now-(f.lastPacket??(now-TICK));
  const dist=Math.hypot(p.x-f.x,p.y-f.y);
  f.lastPacket=now;
  f.tx=p.x;f.ty=p.y;f.ta=p.a||0;
  if(reset||dist>310||f.tow||f.respawn>0||f.root||gap>.32||gap<0){
    f.segment=null;f.packetJitter=0;return;
  }
  // Server ticks at 20 Hz. Carry fractional frame time across snapshots instead
  // of restarting the movement clock whenever a packet arrives early.
  // Absorb arrival jitter in the remote presentation clock only. The local
  // predicted player, dash correction and collision solver bypass this.
  const jitter=f.packetJitter=(f.packetJitter||0)*.9+.1*Math.min(.08,Math.abs(gap-TICK));
  const reserve=.016+Math.min(.032,Math.max(0,jitter-.006)*1.15);
  const s=f.segment??={x:f.x,y:f.y,age:-reserve,queue:[]};
  const q=s.queue;
  // Time spent starved is not credit for a jump when the next packet arrives.
  if(!q.length&&s.age>0)s.age=0;
  if(q.length>=5){
    q.shift();
    s.x=f.x;s.y=f.y;s.age=0;s.dx=null;s.recover=true;
  }
  q.push({x:p.x,y:p.y});
  // Adjust only the presentation clock, including when several samples
  // arrived together. Never predict a position through an obstacle.
  // Discount some of the apparent backlog in a burst. Later samples
  // already cover the following ticks and do not indicate clock drift.
  if(gap>0||!s.rate)s.batch=0;
  else s.batch=Math.min(s.batch+1,q.length-1);
  const backlog=(q.length-1-.45*s.batch)*TICK-s.age;
  const excess=backlog-reserve;
  s.rate=1+Math.max(-.09,Math.min(.35,excess*2+Math.max(0,excess-TICK)+Math.max(0,q.length-4)*.08));
}
export function interpolate(f,dt,smooth=false){
  const s=f.segment;
  if(!s)return false;
  const q=s.queue;
  // A burst after a transport stall can squash many ticks into the
  // first segment. Limit that catch-up only, never an ordinary dash.
  if(s.recover&&q.length){
    const distance=Math.hypot(q[0].x-s.x,q[0].y-s.y);
    if(distance>0)dt*=Math.min(1,3*player.speed*TICK/(distance*s.rate));
  }
  s.age+=dt*s.rate;
  while(q.length&&s.age>=TICK){
    const end=q.shift();
    s.recover=false;
    if(smooth){s.dx=end.x-s.x;s.dy=end.y-s.y}
    s.x=end.x;s.y=end.y;s.age-=TICK;
  }
  if(!q.length){
    f.x=s.x;f.y=s.y;
    if(s.age>TICK)f.segment=null;
  }else{
    const u=Math.max(0,s.age/TICK);
    const dx=q[0].x-s.x,dy=q[0].y-s.y;
    f.x=s.x+dx*u;f.y=s.y+dy*u;
    // A Hermite segment with the previous exit velocity at its start and
    // the current velocity at its end. Never extrapolate, drift during a
    // stop, or carry momentum through a reversal or an ability dash.
    if(smooth&&s.dx!=null&&dx*dx+dy*dy<24*24&&s.dx*dx+s.dy*dy>=0){
      const ax=s.dx-dx,ay=s.dy-dy;
      const limit=Math.min(movement.campaignPose.maxBend,Math.hypot(dx,dy)*.2);
      const k=u*(1-u)**2*Math.min(1,6.75*limit/(Math.hypot(ax,ay)||1));
      f.x+=ax*k;f.y+=ay*k;
    }
  }
  return true;
}

export function quality(g,select){
  const choices=["Low","Medium","High","Ultra"];
  const defaultOption=select.querySelector('[value="Default"]');
  let key=null,preset,place;
  let frames=0,elapsed=0,fast=0;
  function set(level){
    g.detail=level;g.resize();frames=elapsed=fast=0;
  }
  function updateScene(){
    place=g.place;
    const level=place==="hub"?2:1;
    defaultOption.textContent="Default ("+choices[level]+")";
    if(preset==="Default")set(level);
  }
  function apply(){
    // Keep Settings drafts separate from the active preset until Apply.
    preset=select.value;
    updateScene();
    if(preset!=="Default")set(preset==="Auto"?(g.input.touch?1:2):choices.indexOf(preset));
  }
  select.onchange=()=>{
    apply();
    if(key)try{
      if(preset==="Default")localStorage.removeItem(key);
      else localStorage.setItem(key,preset);
    }catch{}
  };
  function adapt(dt){
    if(place!==g.place)updateScene();
    if(preset!=="Auto"||document.hidden||g.phase!=="play"||g.victory||dt>.15)return;
    elapsed+=dt;frames++;
    if(elapsed<3)return;
    const fps=frames/elapsed;
    fast=fps>58?fast+1:0;
    if(fps<49&&g.detail>0)set(g.detail-1);
    else if(fast>=4&&g.detail<(g.input.touch?1:2))set(g.detail+1);
    frames=elapsed=0;
  }
  // The old device-wide choice could give a new guest another captain's Ultra preset.
  adapt.profile=name=>{
    key=name?"dreadwake-quality:"+name:null;
    select.value="Default";
    if(key)try{
      const saved=localStorage.getItem(key);
      if(saved==="Auto"||choices.includes(saved))select.value=saved;
    }catch{}
    apply();
  };
  adapt.profile();
  return adapt;
}
