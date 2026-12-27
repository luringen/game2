import {blend,closeLoop,decode,matrix,rotate,sample,turn,worldPose} from "./skin.js";
import {campaign} from "./campaign-rules.js";

const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};

// The retargeted humanoid clips pivot on a narrow heel. Tideclaw has four
// much wider claws on each foot. Plant the sole, keeping the take's yaw.
export function tideclawRig({anchors,skeleton:{parents,offsets,clips,fps}}){
  const bind=Object.values(anchors),names=Object.keys(anchors);
  const clip=name=>decode(clips[name],bind.length);
  const idle=closeLoop(clip("Idle_10")),walk=closeLoop(clip("Walking"));
  const run=closeLoop(clip("Running")),strike=clip("Elbow_Strike");
  const frame=()=>({rot:bind.map(()=>[0,0,0,1]),root:[0,0,0]});
  const local=frame(),world={...frame(),pos:[]},spine=names.indexOf("Spine");
  const {windup,recovery}=campaign.attacks.cutlass;
  sample(local,idle,0,1);
  worldPose(local,parents,offsets,world);
  const feet=["LeftFoot","RightFoot"].map(name=>{
    const i=names.indexOf(name);
    const toes=parents.flatMap((p,j)=>p===i?[j]:[]);
    return {i,toes,rest:world.pos[i].slice(),heading:yaw(world.rot[i])};
  });
  function yaw([,,z,w]){
    const len=Math.hypot(z,w);
    return [0,0,z/len,w/len];
  }
  // Lift the skeleton as a unit so the new ankle positions don't shorten
  // the legs. A planted walk frame needs less lift than the crouched idle.
  function lift(take){
    for(const frame of take){
      sample(local,[frame,frame],0,1);
      worldPose(local,parents,offsets,world);
      frame.root[2]+=Math.max(0,...feet.map(({i})=>bind[i][2]-world.pos[i][2]));
    }
  }
  for(const take of [idle,walk,run,strike])lift(take);

  function plant({i,toes,rest,heading},motion){
    const q=world.rot[i],p=world.pos[i];
    const up=Math.max(0,p[2]-bind[i][2]);
    // Let the foot roll on the return stroke, within the clearance of the toes.
    const swing=ease(up/.18);
    blend(q,yaw(q),1-.24*swing);
    blend(q,heading,1-motion);
    for(let k=0;k<2;k++)p[k]=rest[k]+(p[k]-rest[k])*motion;
    p[2]=bind[i][2]+up*motion;
    for(const j of toes){
      const offset=rotate(q,offsets[j]);
      for(let k=0;k<3;k++)world.pos[j][k]=p[k]+offset[k];
      for(let k=0;k<4;k++)world.rot[j][k]=q[k];
    }
  }

  return (f,time,calm)=>{
    if(f.tidePose&&(f.holdUntil>time||f.fell!=null))return f.tidePose;
    const out=f.tidePose??=new Float32Array(bind.length*16);
    sample(local,idle,f.seed+(calm?0:time*fps/(idle.length-1)),1);
    const gait=calm||f.blocked?0:ease(f.run*2.7);
    if(gait){
      sample(local,walk,f.step,gait);
      sample(local,run,f.step,ease((f.run-.38)/.52));
    }
    const t=f.actionTime;
    let hit=0;
    if(!f.blocked&&t<recovery){
      const charge=Math.max(0,1+Math.min(t,0)/windup);
      // The leading elbow reaches full extension on frame 20.
      const key=6+14*charge+Math.max(0,t)*fps;
      hit=ease(charge*2.6)*(1-ease((t-.07)/(recovery-.07)));
      sample(local,strike,key/(strike.length-1),hit,false);
    }
    if(f.blocked)turn(local.rot[spine],0,-.28,0);
    worldPose(local,parents,offsets,world);
    for(const foot of feet)plant(foot,hit+(1-hit)*gait);
    for(let i=0;i<bind.length;i++)matrix(out,i*16,world.rot[i],bind[i],world.pos[i]);
    return out;
  };
}
