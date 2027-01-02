import {bodyLayers,closeLoop,plantIdle,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {bootContacts} from "./ground-contact.js";
import {combat} from "./combat-rules.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(age,start,hold,end)=>ease(age/start)*(1-ease((age-hold)/(end-hold)));
const identity=[0,0,0,1];
const sum=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);

// Meshy exports positions in character space. Keep the original rigs
// separate and share only the sampler, upper body mask and floor correction.
export function mageRig(anchors,{parents,offsets,clips,grip,focus,fps},shadowGlide,{water,shadow}){
  const bind=Object.values(anchors),names=Object.keys(anchors),count=bind.length;
  const id=Object.fromEntries(names.map((k,i)=>[k,i]));
  const groundFeet=(water||shadow)&&bootContacts(id,bind,parents,offsets,{walk:.49,run:.397,width:shadow?.15:.135});
  const takes={};
  for(const [name,bytes] of Object.entries(clips)){
    const take=decode(bytes,count);
    takes[name]=/^(Walk|Run|Idle)/.test(name)?closeLoop(take):take;
  }
  const frame=()=>({rot:bind.map(()=>identity.slice()),root:[0,0,0]});
  const local=frame(),cast=frame(),world={...frame(),pos:[]};
  const pose=new Float32Array(16*(count+Number(!!grip)));
  const layers=bodyLayers(id,parents);
  // Enigma has no standalone idle. The opening guard is a quiet breath
  // before the hands rise. Pin its feet without modifying the source take.
  const idle=water?takes.Idle_11:takes.mage_soell_cast_1.slice(0,9)
    .map(({root,rot})=>({root:root.slice(),rot:rot.slice()}));
  plantIdle(idle,id,parents);
  const feet=[id.LeftFoot,id.RightFoot,id.LeftToeBase,id.RightToeBase];
  // Retain the authored spine rotation in world space while the pelvis
  // continues to walk independently underneath a spell.
  function layer(clip,key,amount,yaw=0){
    if(!(amount>0))return;
    sample(cast,clip,key/(clip.length-1),1,false);
    if(yaw)turn(cast.rot[0],yaw,0,0);
    layers.overlay(local,cast,amount);
  }
  function socket(index,anchor){
    return sum(world.pos[index],rotate(world.rot[index],sub(anchor,bind[index])));
  }
  // Sole samples on the heels and toe boxes of each pair of boots.
  // The ankle pivots alone leave a visible gap when she rolls onto her toes.
  function soleHeight(){
    let floor=Infinity;
    for(const sign of [-1,1]){
      const foot=sign>0?id.LeftFoot:id.RightFoot;
      if(shadow){
        floor=Math.min(floor,
          socket(foot,[sign*.21,.025,-.946])[2],
          socket(foot,[sign*.22,-.102,-.95])[2],
          socket(foot+1,[sign*.24,-.154,-.95])[2],
          socket(foot+1,[sign*.248,-.231,-.947])[2]);
        continue;
      }
      floor=Math.min(floor,
        socket(foot,[sign*.18,.012,-.947])[2],
        socket(foot,[sign*.21,-.15,-.949])[2],
        socket(foot+1,[sign*.205,-.188,-.95])[2],
        socket(foot+1,[sign*.16,-.234,-.948])[2]);
    }
    return floor+.95;
  }
  // Bind the shaft to the palm, with a different rest axis for the wrist.
  // The staff is rigid. Only the free arm follows the full spell take.
  function holdStaff(gait,beat,breath,fire,wave,slam,beam,surf){
    const arm=id.LeftArm,elbow=id.LeftForeArm,palm=id.LeftHand;
    const reach=.62*beam+.36*fire+.26*wave;
    const upper=world.rot[arm],lower=world.rot[elbow],wrist=world.rot[palm];
    const shaft=identity.slice();
    for(let i=arm;i<=palm;i++){
      const q=world.rot[i];q[0]=q[1]=q[2]=0;q[3]=1;
    }
    const raised=(1-gait)*(1-Math.max(fire,slam,wave,beam,surf));
    turn(upper,-.13,-.14+.24*beat-.48*reach-.23*slam-.08*raised,-.05);
    turn(lower,.04,-1.64+.14*beat-.45*wave-.55*beam+.03*breath-.66*raised,-.20);
    turn(shaft,-.14*beam,.035+.026*breath+.34*gait-.084*beat+.72*beam+.28*fire-.24*wave+.34*slam,
      .075-.08*gait-.08*slam+.05*wave-.32*surf);
    turn(wrist,0,-1.34,0);
    multiply(wrist,shaft,wrist);
    world.pos[elbow]=sum(world.pos[arm],rotate(upper,offsets[elbow]));
    world.pos[palm]=sum(world.pos[elbow],rotate(lower,offsets[palm]));
    for(let i=palm+1;i<id.RightShoulder;i++){
      const q=local.rot[i];q[0]=q[1]=q[2]=0;q[3]=1;
    }
    for(const digit of ["Index","Middle","Ring","Pinky"]){
      const start=id["LeftHand"+digit+"1"];
      turn(local.rot[start],0,0,.32);
      turn(local.rot[start+1],0,0,.95);
      turn(local.rot[start+2],0,0,1.06);
    }
    worldPose(local,parents,offsets,world,palm+1,id.RightShoulder);
    const hand=socket(palm,grip);
    matrix(pose,16*count,shaft,grip,hand);
    return sum(hand,rotate(shaft,sub(focus,grip)));
  }
  // Orient the blade in character space. Rotate the hand around the same
  // axis and take the final pivot from the palm after posing the fingers.
  function holdBlade(gait,beat,breath,shot,fire,slam,wave,glide){
    const palm=id.RightHand;
    const sweep=ease((shot-.071)/.154);
    const shaft=identity.slice();
    const ready=-.47-.67*gait+.079*beat+.024*breath;
    // Dip the head as the hand crosses the chest to clear the shoulder.
    const pitch=ready+(-.78-ready)*fire-.66*slam-.23*wave-.49*glide;
    const roll=(-.37+.34*gait+.05*beat)*(1-fire)+(.59-1.42*sweep)*fire+.15*wave;
    turn(shaft,0,pitch,roll);
    const wrist=world.rot[palm];
    multiply(wrist,shaft,[.70710678,0,0,.70710678]);
    for(let i=palm+1;i<id.LeftUpLeg;i++){
      const q=local.rot[i];q[0]=q[1]=q[2]=0;q[3]=1;
    }
    for(const digit of ["Index","Middle","Ring","Pinky"]){
      const start=id["RightHand"+digit+"1"];
      turn(local.rot[start],0,0,-.32);
      turn(local.rot[start+1],0,0,-.95);
      turn(local.rot[start+2],0,0,-1.06);
    }
    worldPose(local,parents,offsets,world,palm+1,id.LeftUpLeg);
    const hand=socket(palm,grip);
    matrix(pose,16*count,shaft,grip,hand);
    return sum(hand,rotate(shaft,sub(focus,grip)));
  }
  return (f,t,a)=>{
    const phase=(f.stride||0)/(2*Math.PI),s=Math.sin(a),c=Math.cos(a);
    const fall=f.fallPhase||0,glide=water?0:shadowGlide(f,t);
    const dash=Math.max(f.dashLean||0,water&&f.hero?.flight?1:0);
    const surfAge=t-(f.surfAt??-10),duration=combat.surf.duration;
    const surf=water?pulse(surfAge,.07,duration-.075,duration+.12)*
      (f.surfStop==null?1:1-ease((t-f.surfStop)/.13)):0;
    const gait=ease(Math.max(f.gait||0,dash))*(1-glide)*(1-surf);
    const running=ease(Math.max(f.runWeight||0,dash));
    const idlePhase=water?t*fps/(takes.Idle_11.length-1):0;
    const breath=Math.sin(water?idlePhase*2*Math.PI:t*2.35);
    if(water){
      sample(local,takes.Idle_11,idlePhase,1);
      turn(local.rot[id.RightArm],0,0,.115);
      if(surf){
        // Brace on the leading foot, free arm balancing against the swell.
        turn(local.rot[0],.44*surf,0,.13*surf);
        turn(local.rot[id.LeftUpLeg],0,-.52*surf,0);
        turn(local.rot[id.LeftLeg],0,.80*surf,0);
        turn(local.rot[id.Spine],-.30*surf,.23*surf,0);
        turn(local.rot[id.RightArm],-.38*surf,0,.54*surf);
      }
    }else{
      sample(local,idle,.5-.5*Math.cos(t*2.15),1,false);
      // The guard is authored side-on. Face the aim before blending travel.
      turn(local.rot[0],1.04,0,0);
    }
    if(gait){
      sample(local,takes.Walking,phase,gait);
      sample(local,takes.Running,phase,running*gait);
    }
    const yaw=(f.legYaw||0)*gait;
    turn(local.rot[0],yaw,0,0);
    if(water||shadow){
      turn(local.rot[id.Spine],-.62*yaw,.04*running*gait,.045*(f.bank||0)*gait);
      turn(local.rot[id.Spine1],-.38*yaw,0,0);
    }else turn(local.rot[id.Spine],-yaw,0,0);
    const shot=t-(f.firedAt??-10),galeAge=t-(f.galeAt??-10);
    const impactAge=t-((water?f.fallAt:f.vortexAt)??-10);
    const age=t-(water?f.beamAt??-10:f.shadeAt??-10);
    const beam=water?pulse(age,.21,1.03,1.38):0;
    // The first crest leaves the caster on the first server wave step.
    const release=combat.undertow.interval,castAge=t-(f.undertowAt??-10);
    const slam=water?pulse(impactAge,.135,.34,.64):pulse(castAge,release,.23,.54);
    const wave=water?pulse(galeAge,.105,.27,.54):pulse(impactAge,.18,.58,.96);
    const fire=shadow?pulse(shot,.086,.205,.48):pulse(shot,.055,.17,.41);
    if(water){
      // Line up the open-palm and overhead gestures with the water effects.
      layer(takes.mage_soell_cast_4,12+Math.min(16,shot*90),fire*.88);
      layer(takes.mage_soell_cast_3,36+Math.min(23,galeAge*69),wave);
      layer(takes.mage_soell_cast,13+Math.min(27,impactAge*59),slam);
      layer(takes.mage_soell_cast_7,18+Math.min(17,age*48)+Math.max(0,age-1)*32,beam);
      layer(takes.mage_soell_cast_2,20+surfAge*24,surf*.5);
    }else{
      // Borrow only the upper body, keeping contact and travel continuous.
      // The cross-body gesture drives the blade through the aim line at key 24.
      layer(takes.mage_soell_cast_4,12+Math.min(27,shot*83),fire*.90,-1.23);
      layer(takes.mage_soell_cast_6,22+10*Math.min(1,castAge/release)+Math.max(0,castAge-release)*40,slam,-1.54);
      layer(takes.mage_soell_cast_3,20+Math.min(56,impactAge*61),wave,.13);
      layer(takes.mage_soell_cast_2,55+Math.min(20,age*11),glide*.78,.53);
    }
    const power=Math.max(fire,wave,beam,slam,glide,surf);
    if(shadow){
      const rest=(1-gait)*(1-power);
      turn(local.rot[id.RightArm],-.20*rest-.22*gait*(1-power),0,.085*rest+.27*gait*(1-power));
      turn(local.rot[id.Spine],0,-.045*rest,0);
      turn(local.rot[id.Neck],0,-.15-.085*rest+.06*gait,0);
      turn(local.rot[id.Head],0,-.07*rest,0);
    }
    else turn(local.rot[id.Neck],0,-.18+.08*gait+.07*power-.16*(1-gait)*(1-power),0);
    if(fall&&takes.Dead)sample(local,takes.Dead,fall,ease(fall*5),false);
    local.root[0]=0;local.root[1]=0;
    const hover=glide*(.34+.035*Math.sin(t*3))+(.12+.08*Math.sin(Math.PI*surfAge/duration))*surf;
    if(glide)turn(local.rot[0],0,-.21*glide*((f.walkX||0)*c+(f.walkY||0)*s),0);
    worldPose(local,parents,offsets,world);
    const planted=groundFeet?groundFeet(f,t,a,phase,
      f.airborne||f.fallen||f.grapple||f.dodgeT>0?0:gait*(1-surf),running,world):0;
    let floor=Infinity;
    if(planted===1)floor=0;
    else if(water||shadow)floor=soleHeight();
    else for(const i of feet)floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    // During the airborne part of a stride both soles should be free.
    // Pulling the higher foot to ground early causes a skid on landing.
    if((water||shadow)&&floor>0)floor*=1-gait*running*ease((floor-.035)/.09);
    const lift=hover+Math.max(-.13,Math.min(.15,-floor))*(1-ease(fall*3))*(1-planted);
    for(const p of world.pos)p[2]+=lift;
    const blade=shadow?holdBlade(gait,gait*Math.sin(phase*Math.PI*2),breath,shot,fire,slam,wave,glide):null;
    const orb=water&&!f.fallen?holdStaff(gait,gait*Math.sin(phase*Math.PI*2),breath,fire,wave,slam,beam,surf):null;
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    // Project the orb with the same lens as the staff, including the low preview camera.
    const up=f.previewPitch?.[0]??.875,front=f.previewPitch?.[1]??.484;
    const project=([x,y,z])=>({x:37.44*(s*x-c*y),y:-37.44*(front*(c*x+s*y)+up*z)-9.6,
      depth:front*z-up*(c*x+s*y)});
    const right=shadow?socket(id.RightHand,grip):world.pos[id.RightHandMiddle1],left=world.pos[id.LeftHandMiddle1];
    const hand=project(right),offhand=project(left);
    const tip={...hand,hand,offhand,cast:shadow?power:Math.max(fire,wave,glide),
      shoulders:[id.RightArm,id.LeftArm].map(i=>project(sum(world.pos[i],[i===id.LeftArm?.12:-.12,0,.07])))};
    if(orb)tip.orb=project(orb);
    if(blade){tip.blade=project(blade);tip.strike=fire}
    if(water){
      tip.hands=[hand,hand].map(p=>({x:p.x/1.2,y:p.y/1.2}));
    }
    return {pose,tip,socket:right,power,leap:0,raise:0,glide,hover};
  };
}
