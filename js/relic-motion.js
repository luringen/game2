import {blend,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {voidStride} from "./void-stride.js";

const pi=Math.PI;
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const identity=()=>[0,0,0,1];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]);
function product(q,r){const out=[];multiply(out,q,r);return out}
function yaw(a){return [0,0,Math.sin(.5*a),Math.cos(.5*a)]}
const radius=.747;

// Integrate the actual displacement in the projected ground plane, once per
// simulation frame. A change of aim never reverses the shell or rolls it in place.
export function rollStep(f,dx,dy,dt,scale){
  const roll=f.shellRoll??={spin:identity(),tuck:0,rest:0,heading:0};
  const travel=Math.hypot(dx,dy/.484);
  if(travel>dt*7&&!f.airborne&&!f.fallen&&!f.seat){
    if(!roll.tuck)roll.heading=pi/2-(f.visualAim??f.angle??0);
    roll.rest=0;
    roll.tuck=Math.min(1,roll.tuck+dt/.155);
    const half=travel*ease(roll.tuck)/(2*scale*radius);
    const k=Math.sin(half)/travel;
    const delta=[dy/.484*k,dx*k,0,Math.cos(half)];
    multiply(roll.spin,delta,roll.spin);
    const norm=Math.hypot(...roll.spin);
    for(let i=0;i<4;i++)roll.spin[i]/=norm;
  }else if(roll.tuck){
    roll.rest+=dt;
    // Bridge short gaps between snapshots before opening the shell.
    if(roll.rest>.044){
      const prev=roll.tuck;
      roll.tuck=Math.max(0,prev-dt/.225);
      blend(roll.spin,identity(),1-ease(roll.tuck)/ease(prev));
    }
  }
}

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
  const pose=new Float32Array(16*n),curl=frame(),swing=clip("swing");
  const dodge=clip("Roll_Dodge");
  // Use the tightly folded instant of the supplied dodge. Discard its authored
  // somersault and translation so repeated rolls have no seam or recovery hop.
  sample(curl,dodge,32/(dodge.length-1),1,false);
  const foldedCenter=[.087,-.245,.085];
  return (f,t,a)=>{
    const roll=f.shellRoll,tuck=ease(roll?.tuck||0),breath=Math.sin(2.56*t);
    const age=t-(f.legendAt??-10),shot=t-(f.firedAt??-10);
    const impact=Math.min(age,shot),cast=ease(impact/.12)*(1-ease((impact-.24)/.28));
    const quake=f.legendSlot==="r"&&age>=0&&age<1.89?.5+.5*Math.cos((age-.25)*2*pi/.45):0;
    const power=Math.max(.31*tuck,cast,quake);
    local.root=bind[0].slice();
    for(const q of local.rot){q[0]=q[1]=q[2]=0;q[3]=1}
    turn(local.rot[id.Spine],.027*breath,.034*breath,0);
    turn(local.rot[id.Head],-.03*breath,-.11+.019*breath,0);
    for(const side of ["Left","Right"])turn(local.rot[id[side+"ForeArm"]],0,-.17+.045*breath,0);
    sample(local,swing,(22+Math.min(23,impact*62))/(swing.length-1),cast*.82,false);
    local.root=[0,0,bind[0][2]];
    local.rot[0]=identity();
    if(tuck){
      for(let i=1;i<n;i++)blend(local.rot[i],curl.rot[i],tuck);
      const facing=pi/2-a;
      const align=Math.atan2(Math.sin(roll.heading-facing),Math.cos(roll.heading-facing));
      const q=product(yaw(-facing),product(roll.spin,yaw(facing+align*tuck)));
      local.rot[0]=q;
      const center=rotate(q,foldedCenter);
      local.root=local.root.map((x,i)=>x+tuck*((i===2?radius-.95:0)-center[i]-x));
    }
    worldPose(local,sk.parents,sk.offsets,world);
    skin(pose);
    const palm=project(world.pos[id.RightHand],a);
    const tip={x:palm.x*(1-tuck),y:palm.y*(1-tuck)-5*tuck};
    return {pose,tip,power,tuck,raise:0,leap:0};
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
