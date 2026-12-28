import {blend,closeLoop,decode,matrix,multiply,sample,turn,worldPose} from "./skin.js";
import {plantFeet} from "./sovereign.js";
import {tempestRun} from "./tempest-run.js";

const clamp=x=>Math.max(0,Math.min(x,1));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(t,rise,hold,end)=>ease(t/rise)*(1-ease((t-hold)/(end-hold)));
const identity=()=>[0,0,0,1];

// The Juggernaut needs a wider stance than Tempest to clear the greaves.
export function colossusRig(anchors,{parents,offsets,clips,soles,blade}){
  const bind=Object.values(anchors),count=bind.length;
  const id=Object.fromEntries(Object.keys(anchors).map((name,i)=>[name,i]));
  const frame=()=>({rot:bind.map(identity),root:[0,0,0]});
  const local=frame(),spell=frame(),world={...frame(),pos:[]};
  const pose=new Float32Array(16*count);
  const take=name=>decode(clips[name],count);
  const idle=closeLoop(take("Idle_02")),walk=closeLoop(take("Walking"));
  const run=tempestRun(closeLoop(take("Run_03")),id,parents,offsets);
  const boots={walk:.29,run:.22,support:-.107};
  const invoke=take("mage_soell_cast_5"),sweep=take("mage_soell_cast_6");
  function coordinate([[x,y,z],weights],axis){
    let value=0;
    for(const [bone,w] of weights){
      const i=bone*16+axis;
      value+=w*(x*pose[i]+y*pose[i+4]+z*pose[i+8]+pose[i+12]);
    }
    return value;
  }
  const upper=[];
  const fingers=Object.keys(anchors).flatMap((name,i)=>/Hand.+\d$/.test(name)?[i]:[]);
  for(let i=1;i<count;i++){
    let j=i;
    while(j>0&&j!==id.Spine)j=parents[j];
    if(j===id.Spine)upper.push(i);
  }
  function layer(clip,key,amount){
    if(!amount)return;
    sample(spell,clip,key/(clip.length-1),1,false);
    // Keep the cast facing the target independently of the legs.
    const [x,y,z,w]=local.rot[0],spine=spell.rot[id.Spine];
    multiply(spine,spell.rot[0],spine);
    multiply(spine,[-x,-y,-z,w],spine);
    for(const i of upper)blend(local.rot[i],spell.rot[i],amount);
  }
  return (f,t,a)=>{
    const gait=ease(f.gait||0),phase=(f.stride||0)/(2*Math.PI);
    const breath=Math.sin(1.86*t);
    for(const q of local.rot){q[0]=q[1]=q[2]=0;q[3]=1}
    local.root=bind[0].slice();
    turn(local.rot[id.Spine],.23,.023*breath,0);
    turn(local.rot[id.Neck],.12,-.22,0);
    sample(local,idle,t*.39,.22);
    sample(local,walk,phase,gait);
    const running=gait*ease(f.runWeight||0);
    sample(local,run,phase,running);
    // The exported sprint swings the heavy chain through the knees.
    // Retain full leg travel while reducing the shoulder arc.
    for(const side of ["Left","Right"]){
      blend(local.rot[id[side+"Arm"]],identity(),.52*gait);
      blend(local.rot[id[side+"ForeArm"]],identity(),.31*gait);
    }
    local.root[0]=local.root[1]=0;
    const yaw=gait*(f.legYaw||0);
    turn(local.rot[0],yaw,0,0);
    turn(local.rot[id.Spine],-yaw*.62,.07*running,.044*(f.bank||0)*running);
    turn(local.rot[id.Spine1],-yaw*.38,0,0);
    const shot=t-(f.firedAt??-10),q=t-(f.scatterAt??-10);
    const e=t-(f.hookAt??-10),r=t-(f.prisonAt??-10),catchAge=t-(f.caughtAt??-10);
    const thrust=pulse(shot,.07,.17,.46),wave=pulse(q,.11,.29,.64);
    const hook=pulse(e,.08,.28,.59),pull=pulse(catchAge,.07,.18,.43);
    const summon=pulse(r,.24,.64,1.08);
    // The right hand reaches full extension on frame 27. Blend only the
    // upper body, leaving the feet driven by the current movement cycle.
    layer(sweep,24+Math.min(5,shot*28),thrust*.8);
    layer(sweep,21+Math.min(10,q*29),wave*.84);
    layer(sweep,24+Math.min(4,e*24),hook*.94);
    layer(sweep,29+catchAge*27,pull*.72);
    layer(invoke,287+r*42,summon*.9);
    // The exported sprint opens the grip around the fused handle.
    for(const i of fingers){
      const q=local.rot[i];
      q[0]=q[1]=q[2]=0;q[3]=1;
    }
    worldPose(local,parents,offsets,world);
    if(f.stormStep)plantFeet(f.stormStep,f,t,a,phase,f.grapple||f.airborne||f.fallen||f.dodgeT>0?0:gait,
      f.runWeight||0,0,id,world.pos,world.rot,bind,parents,offsets,boots);
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    let floor=Infinity;
    for(const sole of soles)floor=Math.min(floor,coordinate(sole,2));
    for(let i=14;i<pose.length;i+=16)pose[i]-=floor+.95;
    // The axe is part of the skinned mesh. The old crescent is only a
    // spectral projectile. Emit it from the real edge of the raised blade.
    const power=Math.max(thrust,wave,hook,pull,summon);
    const socket=[0,1,2].map(axis=>coordinate(blade,axis));
    const [x,y,z]=socket,c=Math.cos(a),s=Math.sin(a);
    const tip={x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6};
    return {pose,power,socket,tip,leap:0,raise:clamp((-tip.y-43)/36)};
  };
}
