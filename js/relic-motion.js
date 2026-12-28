import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";

const pi=Math.PI;
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const identity=()=>[0,0,0,1];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]);
function yaw(a){return [0,0,Math.sin(.5*a),Math.cos(.5*a)]}

function rig(anchors,sk){
  const names=Object.keys(anchors),bind=Object.values(anchors),n=bind.length;
  const id=Object.fromEntries(names.map((name,i)=>[name,i]));
  const frame=()=>({rot:bind.map(identity),root:bind[0].slice(),pos:[]});
  const local=frame(),world=frame();
  const clip=name=>decode(sk.clips[name],n);
  const marker=(i,p)=>add(world.pos[i],rotate(world.rot[i],sub(p,bind[i])));
  const project=([x,y,z],a)=>({x:37.44*(Math.sin(a)*x-Math.cos(a)*y),
    y:-37.44*(.484*(Math.cos(a)*x+Math.sin(a)*y)+.875*z)-9.6});
  const skin=pose=>{
    for(let i=0;i<n;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
  };
  return {bind,id,n,frame,local,world,clip,marker,skin,project};
}

export function shellRig(anchors,sk){
  const {bind,id,n,frame,local,world,clip,skin,project}=rig(anchors,sk);
  const pose=new Float32Array(16*n),attack=frame(),swing=clip("swing");
  const run=closeLoop(clip("Run_02"));
  const feet=[id.LeftToeBase,id.RightToeBase,id.LeftToe_End,id.RightToe_End];
  return (f,t,a)=>{
    const gait=ease(f.gait||0),breath=Math.sin(2.56*t);
    const age=t-(f.legendAt??-10),shot=t-(f.firedAt??-10);
    const rush=f.legendSlot==="move";
    const impact=rush?shot:Math.min(age,shot);
    const cast=ease(impact/.12)*(1-ease((impact-.24)/.28));
    const quake=f.legendSlot==="r"&&age>=0&&age<1.89?.5+.5*Math.cos((age-.25)*2*pi/.45):0;
    const power=Math.max(rush&&age<.36?gait*.5:0,cast,quake);
    for(const q of local.rot){q[0]=q[1]=q[2]=0;q[3]=1}
    turn(local.rot[id.Spine],.027*breath,.034*breath,0);
    turn(local.rot[id.Head],-.03*breath,-.11+.019*breath,0);
    for(const side of ["Left","Right"])turn(local.rot[id[side+"ForeArm"]],0,-.17+.045*breath,0);
    local.root=bind[0].slice();
    sample(local,run,(f.stride||0)/(2*pi),gait);
    // Keep the clip's weight transfer, but let game displacement drive travel.
    local.root[0]=local.root[1]=0;
    if(cast){
      sample(attack,swing,(22+Math.min(23,impact*62))/(swing.length-1),1,false);
      // The Mixamo arm and spine tracks precede the legs on this rig.
      for(let i=id.Spine;i<id.LeftUpLeg;i++)blend(local.rot[i],attack.rot[i],cast*.82);
    }
    const pivot=(f.legYaw||0)*gait;
    turn(local.rot[0],pivot,0,0);
    turn(local.rot[id.Spine],-pivot*.85,0,0);
    worldPose(local,sk.parents,sk.offsets,world);
    let floor=Infinity;
    for(const i of feet)floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    // Allow both feet off the deck briefly during the flight phase.
    const correction=gait?floor-.055*Math.tanh(Math.max(floor,0)/.055):0;
    for(const p of world.pos)p[2]-=correction;
    skin(pose);
    return {pose,tip:project(world.pos[id.RightHand],a),power,raise:0,leap:0};
  };
}

// Round the abrupt knee extension into heel strike once, before sampling.
function smoothLegs(cycle,firstLeg){
  const end=cycle.length-1;
  return cycle.map(({root,rot},i)=>{
    const prev=cycle[(i+end-1)%end].rot,next=cycle[(i+1)%end].rot;
    const out=rot.slice();
    for(let k=4*firstLeg;k<out.length;k+=4){
      const neighbors=prev.slice(k,k+4);
      blend(neighbors,next.subarray(k,k+4),.5);
      blend(out.subarray(k,k+4),neighbors,.5);
    }
    return {root,rot:out};
  });
}

export function rangerRig(anchors,sk){
  const {bind,id,n,frame,local,world,clip,skin,project}=rig(anchors,sk);
  const pose=new Float32Array(16*(n+2)),archery=clip("Draw_and_Shoot_from_Back");
  const walk=closeLoop(clip("Walking")),aim=frame();
  let run=closeLoop(clip("Run_03"));
  for(let pass=0;pass<2;pass++)run=smoothLegs(run,id.LeftUpLeg);
  const roll=clip("Roll_Dodge"),dodge=clip("Roll_Dodge_3");
  const feet=[id.LeftFoot,id.RightFoot,id.LeftToeBase,id.RightToeBase,id.LeftToe_End,id.RightToe_End];
  const gripOrigin=[0,0,0];
  return (f,t,a)=>{
    const gait=ease(f.gait||0),phase=(f.stride||0)/(2*pi),breath=Math.sin(2.42*t);
    const slot=f.legendSlot,age=t-(f.legendAt??-10),shot=t-(f.firedAt??-10);
    const rollState=f.rangerRoll;
    const u=rollState?(t-rollState.at)/rollState.duration:2;
    const tuck=ease(u/.17)*(1-ease((u-.83)/.17));
    const fire=slot==="move"?shot:Math.min(age,shot);
    const cast=ease(fire/.12)*(1-ease((fire-.26)/.30)),release=ease((fire-.133)/.075);
    const draw=cast*(1-release)*(1-tuck),power=cast*(.74+.26*release)+.3*tuck;
    // Keep an arrow ready. The full take includes reaching behind the back,
    // a several-second hold and recovery. Play the draw and release keys.
    sample(aim,archery,(108+cast*(26+64*release))/(archery.length-1),1,false);
    sample(aim,archery,0,.81*(1-cast),false);
    multiply(aim.rot[id.Spine],aim.rot[0],aim.rot[id.Spine]);
    turn(aim.rot[id.Spine],-.30-.66*cast+.035*breath,.02*breath+.085*gait,0);
    sample(local,archery,0,1,false);
    local.root=[0,0,bind[0][2]-.024];
    local.rot[0]=identity();
    for(const side of ["Left","Right"]){
      const leg=id[side+"UpLeg"];
      for(let i=leg;i<=leg+4;i++)local.rot[i]=identity();
      turn(local.rot[leg],side==="Left"?.15:-.14,side==="Left"?.13:-.11,0);
    }
    sample(local,walk,phase,gait);
    // Right foot passes under the hip at key 2 of 24, vs. key 0 on the walk.
    const running=gait*ease(f.runWeight||0);
    sample(local,run,phase+2/24,running);
    for(let i=id.Spine;i<id.LeftUpLeg;i++)blend(local.rot[i],aim.rot[i],1-.22*gait*(1-cast));
    const pivot=(f.legYaw||0)*gait;
    turn(local.rot[0],pivot,0,0);
    turn(local.rot[id.Spine],-pivot*.85,0,0);
    if(tuck){
      // The short dodge travels diagonally in the source clip. Rotate
      // the hips back onto the authoritative dash ray before blending.
      const fast=rollState.dash;
      sample(local,fast?dodge:roll,fast?(3+42*u)/49:(11+44*u)/55,tuck,false);
      const offset=a-rollState.a-(fast?pi/4:.09);
      turn(local.rot[0],Math.atan2(Math.sin(offset),Math.cos(offset))*tuck,0,0);
    }
    // Never double the distance by applying the FBX/GLB root translation.
    local.root[0]=local.root[1]=0;
    worldPose(local,sk.parents,sk.offsets,world);
    blend(world.rot[id.Head],yaw(-.03),.86*(1-tuck));
    turn(world.rot[id.Head],0,(-.16+.025*breath)*(1-tuck),0);
    let floor=Infinity;
    for(const i of feet)floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    if(tuck){
      // During inversion the shoulders or hood touch first, not the boots.
      floor=Math.min(floor,world.pos[id.Head][2]+.71,world.pos[id.Spine2][2]+.72,
        world.pos[0][2]+.74,world.pos[id.LeftHand][2]+.86,world.pos[id.RightHand][2]+.86);
    }
    // Stick to the ground during support but allow a short flight between steps.
    const flight=.018+.034*running*(1-Math.cos(4*pi*phase));
    const lift=flight+(.13-flight)*tuck;
    const correction=floor-lift*Math.tanh(Math.max(floor,0)/lift);
    for(const p of world.pos)p[2]-=correction;
    skin(pose);
    const hand=world.pos[id.LeftHand],finger=world.pos[id.LeftHandMiddle4];
    const grip=hand.map((v,i)=>v+.36*(finger[i]-v));
    const weapon=yaw(pi/2);
    const tilt=(.68+.54*gait)*(1-cast);
    turn(weapon,0,.02+.12*(1-cast),tilt+(pi*.5-tilt)*tuck+.07*gait*Math.sin(phase*2*pi));
    matrix(pose,n*16,weapon,gripOrigin,grip);
    const rest=add(grip,rotate(weapon,[.268,0,0]));
    const pull=world.pos[id.RightHand].map((v,i)=>draw*(v-rest[i]));
    matrix(pose,(n+1)*16,weapon,gripOrigin,add(grip,pull));
    const tip=project(grip,a);
    tip.nock=project(add(rest,pull),a);
    return {pose,tip,power,draw,leap:0,raise:0};
  };
}
