// Frames in each view follow CLIPS in tools/harbor_crew.py. Mirroring the
// three renders gives six directions without storing duplicate textures.
const clamp=x=>Math.max(0,Math.min(1,x));
const frame=(start,count,u)=>start+Math.min(count-1,Math.floor(count*clamp(u)));

export function crewPose(f,u,now,snapshotTime,calm=false,dizzy=false){
  const [,role,x,y,hp,,angle,wind,caught,,stun,air,,clock,aim]=u;
  const dt=now-f.at;
  const blocked=stun||caught||air||dizzy;
  const delay=Math.max(0,Math.min(.1,now-snapshotTime));
  const boss=role==="warden";
  const strike=clock<=0&&!blocked ? delay-clock/1000 : Infinity;
  const winding=wind&&!blocked;
  // Hold the original firing angle while the simulated unit turns to chase.
  const a=strike<.25?aim:angle;
  const forward=Math.sin(a),lateral=Math.cos(a);
  if(f.flip==null||Math.abs(lateral)>.16)f.flip=lateral<0;
  if(f.view==null||Math.abs(Math.abs(forward)-.60)>.08)
    f.view=forward>.60?0:forward<-.60?2:1;
  if(hp<f.hp)f.hurt=now;
  const k=1-Math.exp(-dt*38);
  const dx=(x-f.x)*k,dy=(y-f.y)*k;
  const travel=Math.hypot(dx,dy);
  if(dt>0){
    // Filter the small round-off steps between network snapshots. Use
    // distance for footfalls, not the frame rate or world position.
    f.speed+=(travel/dt-f.speed)*(1-Math.exp(-dt*12));
    if(!blocked&&!winding)f.step=(f.step+travel/(role==="swabbie"?85:78))%1;
  }
  f.at=now;f.hp=hp;f.x+=dx;f.y+=dy;
  f.strike=strike;f.angle=a;
  const idle=calm?0:(now*(boss ? .67 : .82)+f.seed)%1;
  let index;
  if(blocked)index=37;
  else if(winding)index=frame(22,6,1-((clock??1)/1000-delay)/(boss ? .72 : .4));
  else if(strike<.36)index=frame(28,8,strike/.36);
  else if(now-f.hurt<.18)index=frame(36,4,(now-f.hurt)/.18);
  else if(f.speed>32)index=frame(10,12,f.step);
  else index=frame(0,10,idle);
  return f.view*48+index;
}

export function newCrewActor([id,role,x,y,hp],now){
  // Deterministic phase per camp and spawn slot, including replays.
  let seed=0;
  for(let i=0;i<id.length;i++)seed=(seed*.618+id.charCodeAt(i)*.397)%1;
  return {x,y,hp,role,seed,step:seed,speed:0,at:now,hurt:-Infinity};
}
