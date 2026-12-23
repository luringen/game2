import {sampleRemote,interpolate} from "./helm.js";
import {movement} from "./movement.js";
import {campaign} from "./campaign-rules.js";
const tuning=movement.crew;
// Frames in each view follow CLIPS in tools/harbor_crew.py. Mirroring the
// three renders gives six directions without storing duplicate textures.
const clamp=x=>Math.max(0,Math.min(1,x));
const frame=(start,count,u)=>start+Math.min(count-1,Math.floor(count*clamp(u)));

export function crewPose(f,u,now,snapshotTime,calm=false,dizzy=false){
  const [,role,x,y,hp,,angle,wind,caught,,stun,air,,clock,aim]=u;
  const dt=Math.max(0,now-f.at);
  const blocked=stun||caught||air||dizzy;
  const delay=Math.max(0,Math.min(.1,now-snapshotTime));
  const attack=campaign.attacks[campaign.roles[role].attack];
  const strike=clock<=0&&!blocked ? delay-clock/1000 : Infinity;
  const winding=wind&&!blocked;
  // Hold the original firing angle while the simulated unit turns to chase.
  const goal=strike<.25?aim:angle;
  const old=f.angle??goal;
  const turn=Math.atan2(Math.sin(goal-old),Math.cos(goal-old));
  const max=tuning.renderTurn*dt;
  const lock=blocked||strike<.25||winding&&clock<=100;
  const a=lock?goal:old+Math.max(-max,Math.min(max,turn*(1-Math.exp(-dt*tuning.turnRate))));
  const forward=Math.sin(a),lateral=Math.cos(a);
  if(f.flip==null||Math.abs(lateral)>.16)f.flip=lateral<0;
  if(f.view==null||Math.abs(Math.abs(forward)-.60)>.08)
    f.view=forward>.60?0:forward<-.60?2:1;
  if(hp<f.hp&&f.confirmedHp==null)f.hurt=now;
  if(f.confirmedHp!=null&&hp<=f.confirmedHp)f.confirmedHp=null;
  const px=f.x,py=f.y;
  // Use the same short interpolation buffer as remote players. Never ease
  // each frame towards a frozen position between two server updates.
  if(f.packet!==snapshotTime){
    f.packet=snapshotTime;
    sampleRemote(f,{x,y,a:angle},snapshotTime,dt>.15);
  }
  if(!interpolate(f,dt)){f.x=x;f.y=y}
  const travel=Math.hypot(f.x-px,f.y-py);
  if(dt>0){
    // Filter the small round-off steps between network snapshots. Use
    // distance for footfalls, not the frame rate or world position.
    f.speed+=(travel/dt-f.speed)*(1-Math.exp(-dt*tuning.gaitRate));
    if(!blocked&&!winding)f.step=(f.step+travel/tuning.stride[role])%1;
    if(f.speed>32)f.running=true;
    else if(f.speed<18)f.running=false;
  }
  f.at=now;f.hp=hp;
  f.strike=strike;f.angle=a;
  const idle=calm?0:(now*tuning.idle[role]+f.seed)%1;
  let index;
  if(blocked)index=37;
  else if(winding)index=frame(22,6,1-((clock??1)/1000-delay)/attack.windup);
  else if(strike<.36)index=frame(28,8,strike/.36);
  else if(now-f.hurt<.18)index=frame(36,4,(now-f.hurt)/.18);
  else if(f.running)index=frame(10,12,f.step);
  else index=frame(0,10,idle);
  const pose=index<10?"idle":index<22?"stride":index<28?"wind":index<36?"strike":"hurt";
  // Crossfade poses in the SAME direction, even if a turn crosses a view
  // boundary mid-blend. Opposing silhouettes give a second head and weapon.
  if(f.pose!==pose){
    f.blendAt=now;
    f.previousCell=f.frame==null?null:f.frame%48;
  }
  // Hit and release poses must read on the exact combat tick.
  if(calm||lock||pose==="hurt"||now-f.blendAt>=tuning.animationBlend)f.previousCell=null;
  f.prior=f.previousCell==null?null:f.view*48+f.previousCell;
  f.blend=f.prior==null?1:clamp((now-f.blendAt)/tuning.animationBlend);
  f.pose=pose;
  f.frame=f.view*48+index;
  return f.frame;
}

export function newCrewActor([id,role,x,y,hp],now){
  // Deterministic phase per camp and spawn slot, including replays.
  let seed=0;
  for(let i=0;i<id.length;i++)seed=(seed*.618+id.charCodeAt(i)*.397)%1;
  return {x,y,hp,role,seed,step:seed,speed:0,at:now,hurt:-Infinity};
}
