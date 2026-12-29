import {closeLoop,sample,turn,worldPose} from "./skin.js";
import {plantFeet} from "./sovereign.js";

const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};

// Amethyst Desert Princess. Align the support frames of all three takes
// before crossfading, keeping a single distance clock through Heart Rush.
export function amoraStride(sk,id,clip,local,world,bind,marker){
  const idle=closeLoop(clip("Idle_12")),walk=closeLoop(clip("Walking"));
  const run=closeLoop(clip("Running")),rush=closeLoop(clip("RunFast"));
  const roll=clip("Roll_Dodge_1");
  const boots={walk:.105,run:.097,support:-.055,walkSupport:-.08,midStep:.5};
  const soles=[],rollContacts=[[id.Spine1,[-.02,.216,.33]],[id.Spine,[.08,.191,.26]],
    [id.LeftUpLeg,[.28,.04,-.13]],[id.LeftHandMiddle3,[.53,-.03,0]],
    [id.LeftForeArm,[.26,.03,0]]];
  for(const sign of [-1,1]){
    const foot=sign>0?id.LeftFoot:id.RightFoot;
    const toe=sign>0?id.LeftToeBase:id.RightToeBase;
    soles.push([foot,[sign*.108,-.009,-.949]],[foot,[sign*.107,-.103,-.944]],
      [toe,[sign*.111,-.164,-.95]],[toe,[sign*.113,-.203,-.929]]);
    rollContacts.push([toe,[sign*.15,-.19,-.948]]);
  }
  function stride(f,t,phase,gait,running){
    const fast=ease(((f.stepSpeed||0)-355)/172);
    sample(local,idle,t*sk.fps/(idle.length-1),1);
    sample(local,walk,phase-.55+14/31,gait);
    sample(local,run,phase-.5+7/19,gait*running);
    sample(local,rush,phase-.5+2.55/14,fast*running*gait);
    // Take the exaggeration out of the lumbar curve while preserving
    // chest drive. Counter-rotate the neck so the gaze stays on target.
    const straighten=gait*(.24+.055*running);
    turn(local.rot[id.Spine],0,-straighten,0);
    turn(local.rot[id.Spine2],0,2.24*straighten,.051*gait*(f.turnLean||0));
    turn(local.rot[id.Neck],0,-1.24*straighten-.32*fast*gait,0);
    return fast;
  }
  function ground(f,t,a,phase,gait,running,fast){
    const dodge=f.rangerRoll;
    const u=dodge?(t-dodge.at)/dodge.duration:2;
    const tuck=ease(u/.15)*(1-ease((u-.8)/.2));
    if(tuck){
      sample(local,roll,(4+33*u)/(roll.length-1),tuck,false);
      const yaw=a-Math.atan2(Math.sin(dodge.a)/.484,Math.cos(dodge.a));
      turn(local.rot[0],Math.atan2(Math.sin(yaw),Math.cos(yaw))*tuck,0,0);
    }
    // The exported roll moves almost seven rig units. The game already
    // moves the player, so only keep the vertical part of root motion.
    local.root[0]=local.root[1]=0;
    worldPose(local,sk.parents,sk.offsets,world);
    if(f.stormStep)plantFeet(f.stormStep,f,t,a,phase,
      f.airborne||f.fallen||tuck||f.dodgeT>0?0:gait,
      running,fast,id,world.pos,world.rot,bind,sk.parents,sk.offsets,boots);
    let floor=Infinity;
    for(const [joint,p] of soles)floor=Math.min(floor,marker(joint,p)[2]+.95);
    if(tuck){
      // During the roll the shoulders and hair pass under the boots.
      for(const [joint,p] of rollContacts)floor=Math.min(floor,marker(joint,p)[2]+.95);
      floor=Math.min(floor,world.pos[id.Head][2]+.733,world.pos[id.Spine2][2]+.765,
        world.pos[0][2]+.76,world.pos[id.LeftHand][2]+.87,world.pos[id.RightHand][2]+.87);
    }
    // Let the boots leave the ground between support frames only.
    const air=ease(2*Math.abs(Math.sin(2*Math.PI*(phase-.55+.05*running)))-1);
    const flight=.004+.075*gait*running*air+.035*tuck;
    const correction=floor-flight*Math.tanh(Math.max(floor,0)/flight);
    // The expanding Campaign satchel supports her weight across the back
    // of the roll. Ease onto it before the shoulder touches the floor.
    const packLift=tuck&&f.pack?(.18+.28*f.pack.fill)*ease((u-.4)/.15)*(1-ease((u-.64)/.15)):0;
    for(const p of world.pos)p[2]+=packLift-correction;
    return tuck;
  }
  return {stride,ground};
}
