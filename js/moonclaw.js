import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {swing} from "./void-stride.js";
import {reaverMotion,stance} from "./warlord.js";

const tau=2*Math.PI;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const scale=(v,s)=>v.map(x=>s*x);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>scale(v,1/(Math.hypot(...v)||1));
const identity=()=>[0,0,0,1];
function angles(yaw,pitch,roll){
  const q=identity();
  turn(q,yaw,pitch,roll);
  return q;
}

// A short flat contact followed by a rounded push, tuck, reach and landing.
// The leading and trailing paw of each pair touch down at different times.
function bound(phase,span,reach){
  const u=phase-Math.round(phase),t=Math.abs(u),plant=reach/span;
  const travel=t<=plant?span*t:
    t<2*plant?reach*(1+.5*(1-((t-2*plant)/plant)**2)):
    1.5*reach*(1-ease((t-2*plant)/(.5-2*plant)));
  return {travel:Math.sign(u)*travel,lift:ease((t-plant)/(.44-plant))};
}

export function moonclawRig(anchors,{parents,offsets,clips,supports,fps},bodyScale){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=bind.length;
  const id=Object.fromEntries(names.map((name,i)=>[name,i]));
  const frame=()=>({rot:bind.map(identity),root:[0,0,0],pos:[]});
  const rest=identity();
  const local=frame(),low=frame(),world=frame(),pose=new Float32Array(count*16);
  const takes=Object.fromEntries(Object.entries(clips).map(([name,data])=>[name,decode(data,count)]));
  const idle=closeLoop(takes.Combat_Stance),run=closeLoop(takes.Running);
  const contacts=[];
  const pads=new Map(Object.entries(supports).map(([name,points])=>{
    const i=id[name];
    const marker={i:i*16};
    contacts.push(marker);
    return [i,{marker,points:points.map(p=>sub(p,bind[i]))}];
  }));
  // Support planes follow the actual outer surfaces of the armoured paws.
  function height(i,q,mark=false){
    const [x,y,z,w]=q;
    const a=2*(x*z-w*y),b=2*(y*z+w*x),c=1-2*(x*x+y*y);
    let zmin=Infinity,lowPoint;
    const {points,marker}=pads.get(i);
    for(const p of points){
      const h=a*p[0]+b*p[1]+c*p[2];
      if(h<zmin){zmin=h;lowPoint=p}
    }
    if(mark)[marker.x,marker.y,marker.z]=add(lowPoint,bind[i]);
    return zmin;
  }
  // Build each chain from the original bone lengths, then blend in parent
  // space. The elbows point back, the knees forward, even at full extension.
  function setWorld(i,q){
    const [x,y,z,w]=world.rot[parents[i]];
    multiply(low.rot[i],[-x,-y,-z,w],q);
    world.rot[i]=q;
    world.pos[i]=add(world.pos[parents[i]],rotate(world.rot[parents[i]],offsets[i]));
  }
  function solve(i,end,pole){
    const start=add(world.pos[parents[i]],rotate(world.rot[parents[i]],offsets[i]));
    const k=i+1,upper=Math.hypot(...offsets[k]),lower=Math.hypot(...offsets[k+1]);
    const v=sub(end,start),axis=unit(v);
    const d=Math.min(upper+lower-.001,Math.max(Math.abs(upper-lower)+.001,Math.hypot(...v)));
    const along=(upper*upper-lower*lower+d*d)/(2*d);
    const side=unit(sub(pole,scale(axis,dot(axis,pole))));
    const bone=add(scale(axis,along),scale(side,Math.sqrt(Math.max(0,upper*upper-along*along))));
    setWorld(i,swing(offsets[k],bone));
    setWorld(k,swing(offsets[k+1],sub(scale(axis,d),bone)));
  }
  function gallop(phase,span,bank){
    const beat=Math.cos(tau*phase),drive=Math.sin(tau*phase);
    low.root=[.018*drive,.22,-.211+.041*beat];
    low.rot[0]=angles(.047*drive,.44+.12*drive,.035*beat);
    world.pos[0]=low.root;world.rot[0]=low.rot[0];
    setWorld(id.Spine,angles(-.035*drive,.88+.05*beat,.055*bank));
    setWorld(id.Spine2,angles(-.055*drive,1.003+.089*beat,.055*drive+.09*bank));
    // Counter the spine pitch at the neck to keep the muzzle looking ahead.
    setWorld(id.Neck,angles(.024*bank,-.32+.05*beat,.025*drive));
    setWorld(id.Head,angles(.06*bank,-.74+.035*beat,.04*bank));
    for(const sign of [-1,1]){
      const side=sign>0?"Left":"Right";
      const lead=.072*sign;
      const arm=id[side+"Arm"],hand=arm+2;
      const front=bound(phase-.04+lead,span,.235);
      const shoulder=angles(sign*(.83*front.travel-.09),1.87+.28*front.travel,0);
      turn(shoulder,0,0,.58*sign);
      setWorld(arm-1,shoulder);
      // Roll both fists away from the centreline. The outer edge of the
      // gauntlet bears weight while the curved blades clear the floor.
      const palm=angles(-.14*sign,-.47+.14*front.travel,-sign*(1.025-.15*front.lift));
      const wrist=[sign*(.397+.072*front.lift),-.48+front.travel,
        -.931-height(hand,palm)+.236*front.lift];
      solve(arm,wrist,[sign*.51,1,.12]);
      setWorld(hand,palm);
      const hip=id[side+"UpLeg"],toe=hip+3;
      const back=bound(phase-.54+lead,span,.226);
      const ankle=angles(.045*sign,-.22+.22*back.travel,.025*sign);
      const foot=angles(.068*sign,.38*back.lift,.024*sign);
      const paw=[sign*.303,.427+back.travel,-.95-height(toe,foot)+.202*back.lift];
      solve(hip,sub(paw,rotate(ankle,offsets[toe])),[sign*.31,-1,.19]);
      setWorld(toe-1,ankle);
      setWorld(toe,foot);
    }
  }

  return (f,t,a)=>{
    const phase=(f.stride||0)/tau,fall=f.fallPhase||0;
    const motion=reaverMotion(f,t);
    const gait=ease(f.gait||0);
    const cast=f.riftCast;
    const guard=stance(cast,t);
    const quadruped=gait*(1-guard)*(1-ease(fall*5));
    // Blend the upper-body take over moving legs as he rears up. Keep
    // locomotion running underneath so a held direction resumes in phase.
    sample(local,idle,t*fps/(idle.length-1),1);
    for(let i=0;i<count;i++)blend(local.rot[i],rest,.59-.31*guard);
    turn(local.rot[id.Head],-.14,-.54,0);
    if(gait&&guard){
      sample(low,run,phase,1);
      for(let i=id.LeftUpLeg;i<count;i++)blend(local.rot[i],low.rot[i],gait*.76);
    }
    let jump=0;
    for(const layer of motion.layers){
      if(layer.slot==="move")continue;
      const landing=layer.slot==="e"||layer.slot==="r";
      const clip=landing?takes.Basic_Jump:layer.slot==="q"?takes.Triple_Combo_Attack:takes.Right_Hand_Sword_Slash;
      const key=landing?layer.frame:layer.slot==="q"?31+layer.frame*.52:9+(layer.frame-24)*.86;
      sample(low,clip,key/(clip.length-1),1,false);
      const weight=layer.weight;
      if(landing)jump+=weight*Math.max(0,low.root[2]-.03);
      for(let i=0;i<count;i++){
        const legs=i>=id.LeftUpLeg;
        blend(local.rot[i],low.rot[i],weight*(landing?.94:legs?.35*(1-gait):i===0?.52:.94));
      }
    }
    local.root[0]=0;local.root[1]=.16;
    if(fall){
      sample(local,takes.idle_to_push_up,fall,ease(6*fall),false);
      local.root[0]=0;local.root[1]=.14;
    }
    if(quadruped>0){
      for(const q of low.rot){q[0]=q[1]=q[2]=0;q[3]=1}
      const span=(2.04+1.63*(f.runWeight||0))/bodyScale/Math.hypot(Math.cos(a),.484*Math.sin(a));
      gallop(phase,span,f.turnLean||0);
      for(let i=0;i<count;i++)blend(local.rot[i],low.rot[i],quadruped);
      for(let i=0;i<3;i++)local.root[i]+=quadruped*(low.root[i]-local.root[i]);
    }
    // The exported claws are rigid weapons spanning the finger bones.
    for(const hand of [id.LeftHand,id.RightHand]){
      for(let i=hand+1;i<=hand+2;i++){
        const q=local.rot[i];q[0]=q[1]=q[2]=0;q[3]=1;
      }
    }
    worldPose(local,parents,offsets,world);
    let floor=Infinity;
    for(const i of pads.keys()){
      const margin=(i===id.LeftHand||i===id.RightHand)?.012:.003;
      floor=Math.min(floor,world.pos[i][2]+height(i,world.rot[i],true)-margin);
    }
    const lift=-.95-floor;
    for(let i=0;i<count;i++){
      world.pos[i][2]+=lift;
      matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    }
    const socket=world.pos[id.RightHandMiddle1];
    const [x,y,z]=socket,c=Math.cos(a),s=Math.sin(a);
    return {pose,socket,contacts,power:motion.power,raise:motion.raise,draw:0,leap:jump*.875*31.2/29,
      tip:{x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6}};
  };
}
