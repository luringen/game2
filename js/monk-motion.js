import {decode,sample,worldPose,matrix,closeLoop,turn} from "./skin.js";

const clipNames={s:"Monk_M2_EightfoldBarrage",e:"Monk_E_Thunderkick",q:"Monk_Q_Tranquility",
  move:"Monk_BreakerSlam",r:"Monk_R_Seal",kick:"Monk_R_SpiritKick",punch:"Monk_R_SpiritPunch"};
export const monkMoves=["Monk_Guard","Monk_M1_JadePalm_L","Monk_M1_JadePalm_R",...Object.values(clipNames),
  "Walking","Running","Run_03","Run_Jump_and_Roll","Basic_Jump","Boxing_Guard_Step_Knee_Strike",
  "Boxing_Practice","Flying_Fist_Kick","Lunge_Roundhouse_Kick","Lunge_Roundhouse_Kick_inplace",
  "Lunge_Spin_Kick","One_Arm_Handstand","Punch_Combo_1","Right_Uppercut_from_Guard",
  "Roundhouse_Kick","Sweep_Kick","Sweeping_Kick","Wall_Flip"];
const ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};

// Contact keys (especially the early slam) are not on a uniform frame grid.
function phase(times,t){
  let i=0,j=times.length-1;
  while(j-i>1){
    const mid=(i+j)>>1;
    if(times[mid]>t)j=mid;else i=mid;
  }
  return (i+(t-times[i])/(times[j]-times[i]))/(times.length-1);
}

export function monkRig(anchors,{parents,offsets,clips,times}){
  const bind=Object.values(anchors),names=Object.keys(anchors),count=bind.length;
  const frame=()=>({rot:bind.map(()=>[0,0,0,1]),root:[0,0,0],pos:[]});
  const local=frame(),world=frame(),pose=new Float32Array(count*16),bank={};
  // Source takes outside the live kit are decoded only for the 3D viewer.
  for(const name of monkMoves.slice(0,monkMoves.indexOf("Run_Jump_and_Roll")+1)){
    const take=decode(clips[name],count);
    bank[name]=name==="Walking"||name==="Running"?closeLoop(take):take;
  }
  // All spirit models use the same local rig. For simultaneous casts, share
  // the exact sampled matrices. World transforms and lighting stay per actor.
  const echoes={};
  const sockets=["LeftHandMiddle1","RightHandMiddle1","RightFoot","LeftFoot","Spine2","Head"].map(k=>names.indexOf(k));
  return (f,t,a)=>{
    const ageKey=f.monkSpirit?t-f.monkCast.at:-1;
    const echo=f.monkSpirit&&(echoes[f.monkCast.slot]??={pose:new Float32Array(count*16),tip:{x:0,y:0},leap:0,glide:0});
    if(echo&&echo.age===ageKey)return echo;
    const gait=f.gait||0,stride=(f.stride||0)/(Math.PI*2);
    sample(local,bank.Monk_Guard,t/1.70,1);
    if(gait){
      const forward=(f.walkX||0)*Math.cos(a)+(f.walkY||0)*Math.sin(a);
      const sideways=(f.walkY||0)*Math.cos(a)-(f.walkX||0)*Math.sin(a);
      sample(local,bank.Walking,stride,gait);
      sample(local,bank.Running,stride,gait*(f.runWeight??1));
      const bankAngle=.65*gait*sideways;
      turn(local.rot[0],bankAngle,-.19*gait*(1-Math.max(0,forward)),0);
      turn(local.rot[1],-bankAngle,0,0);
    }
    const cast=f.monkCast,slot=cast?.slot;
    const name=slot==="a"?"Monk_M1_JadePalm_"+(cast.left?"L":"R"):clipNames[slot];
    let power=0;
    if(name){
      const age=Math.max(0,t-cast.at);
      const u=slot==="a"?.106+age*.68:slot==="move"&&cast.duration?
        age<cast.duration?age*.28/cast.duration:age-cast.duration+.28:age;
      const keys=times[name],end=keys[keys.length-1];
      if(u<end){
        const fast=slot==="a"||slot==="s"||f.monkSpirit;
        power=(fast?1:ease(age/.055))*ease((end-u)/.078);
        sample(local,bank[name],phase(keys,u),power,false);
      }
    }else if(f.dodgeT>0)sample(local,bank.Run_Jump_and_Roll,1-f.dodgeT/.2,.82,false);
    if(f.previewRim&&f.previewClip){
      const name=f.previewClip;
      const keys=times[name],end=keys[keys.length-1];
      const u=t?(Math.max(0,t-f.previewStart)%(end+.5)):end*.5;
      if(u<end){
        const take=bank[name]??=decode(clips[name],count);
        sample(local,take,phase(keys,u),ease(u/.05)*ease((end-u)/.09),false);
      }
    }
    // Keep vertical action from the clips. The server owns horizontal travel.
    local.root[0]=local.root[1]=0;
    if(slot==="punch")local.root[2]=Math.min(local.root[2],1.11);
    if(slot==="kick")local.root[2]+=.36*Math.sin(Math.PI*Math.min(1,(t-cast.at)/.35));
    worldPose(local,parents,offsets,world);
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    if(echo){
      echo.age=ageKey;echo.pose.set(pose);echo.power=power;
      return echo;
    }
    const c=Math.cos(a),s=Math.sin(a),[up,depth]=f.previewPitch||[.875,.484];
    const hands=sockets.map(i=>{
      const [x,y,z]=world.pos[i];
      return {x:37.44*(s*x-c*y),y:-37.44*(depth*(c*x+s*y)+up*z)-9.6};
    });
    return {pose,power,leap:0,raise:0,tip:{...hands[1],monk:hands}};
  };
}
