import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {voidStride} from "./void-stride.js";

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

export function rangerRig(anchors,sk){
  const {bind,id,n,local,world,clip,skin,marker,project}=rig(anchors,sk);
  const pose=new Float32Array(16*(n+3)),archery=clip("Draw_and_Shoot_from_Back");
  const stride=voidStride(bind,id,sk.offsets,true);
  const bow=[-.614,0,.365],quiver=[.613,.083,.46];
  return (f,t,a)=>{
    const gait=ease(f.gait||0),phase=(f.stride||0)/(2*pi),breath=Math.sin(2.42*t);
    const slot=f.legendSlot,age=t-(f.legendAt??-10),shot=t-(f.firedAt??-10);
    const fire=slot==="move"?shot:Math.min(age,shot);
    const cast=ease(fire/.09)*(1-ease((fire-.26)/.30)),release=ease((fire-.118)/.06);
    const draw=cast*(1-release),power=cast*(.74+.26*release);
    // Keep an arrow ready. The export contains several seconds of preparation
    // and aim hold, so use the draw and release keys with a short recovery.
    const key=108+cast*(26+64*release);
    sample(local,archery,key/(archery.length-1),1,false);
    sample(local,archery,0,.81*(1-cast),false);
    local.root=[0,0,bind[0][2]-.024];
    const spine=local.rot[id.Spine];
    multiply(spine,local.rot[0],spine);
    local.rot[0]=identity();
    turn(spine,-.30-.66*cast+.035*breath,.02*breath+.085*gait,0);
    turn(local.rot[id.Neck],0,-.09,0);
    for(const side of ["Left","Right"]){
      const leg=id[side+"UpLeg"];
      for(let i=leg;i<=leg+3;i++)local.rot[i]=identity();
      turn(local.rot[leg],side==="Left"?.15:-.14,side==="Left"?.13:-.11,0);
    }
    stride(local,f,phase,gait,f.runWeight||0,Math.cos(a),Math.sin(a));
    worldPose(local,sk.parents,sk.offsets,world);
    blend(world.rot[id.Head],yaw(-.03),.86);
    turn(world.rot[id.Head],0,-.16+.025*breath,0);
    let floor=Infinity;
    for(const i of [id.LeftToeBase,id.RightToeBase,id.LeftFoot,id.RightFoot]){
      floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    }
    for(const p of world.pos)p[2]-=floor;
    skin(pose);
    const hand=world.pos[id.LeftHand],finger=world.pos[id.LeftHandMiddle1];
    const grip=hand.map((v,i)=>v+.72*(finger[i]-v));
    const weapon=yaw(pi/2);
    turn(weapon,0,.02+.12*(1-cast),.10+.47*(1-cast)+.08*gait*Math.sin(phase*2*pi));
    matrix(pose,n*16,weapon,bow,grip);
    const back=marker(id.Spine2,[-.032,.204,.27]);
    const sling=world.rot[id.Spine2].slice();
    multiply(sling,sling,[0,-.265,0,.96425]);
    matrix(pose,(n+1)*16,sling,quiver,back);
    const rest=add(grip,rotate(weapon,[0,.15,0]));
    const pull=world.pos[id.RightHandMiddle1].map((v,i)=>draw*(v-rest[i]));
    matrix(pose,(n+2)*16,weapon,bow,add(grip,pull));
    const tip=project(grip,a);
    tip.nock=project(add(rest,pull),a);
    return {pose,tip,power,draw,leap:0,raise:0};
  };
}
