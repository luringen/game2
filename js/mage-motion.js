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
export function mageRig(anchors,{parents,offsets,clips,grip,focus,staffBase,fps},shadowGlide,{water,shadow}){
  const bind=Object.values(anchors),names=Object.keys(anchors),count=bind.length;
  const id=Object.fromEntries(names.map((k,i)=>[k,i]));
  const runPlant=.397;
  const groundFeet=(water||shadow)&&bootContacts(id,bind,parents,offsets,{walk:.49,run:runPlant,width:shadow?.15:.135});
  const takes={};
  for(const [name,bytes] of Object.entries(clips)){
    const take=decode(bytes,count);
    takes[name]=/^(Walk|Run|Idle)/.test(name)?closeLoop(take):take;
  }
  const run=shadow?takes.Run_03:takes.Running;
  // Run_03 brings the left toe under the hip at key 15.5 of 24.
  // Align it to the shared contact clock without resetting a live stride.
  const runOffset=shadow?15.5/(run.length-1)-runPlant:0;
  const frame=()=>({rot:bind.map(()=>identity.slice()),root:[0,0,0]});
  const local=frame(),cast=frame(),world={...frame(),pos:[]};
  const pose=new Float32Array(16*(count+Number(!!grip)));
  const layers=bodyLayers(id,parents);
  // The Paladin settles back into a guard at the end of the cast.
  // Keep the settling motion separate from the full spell take.
  const idle=water?takes.Idle_11:takes.mage_soell_cast_3.slice(-6)
    .map(({root,rot})=>({root:root.slice(),rot:rot.slice()}));
  plantIdle(idle,id,parents);
  // The cast ends side-on with the right boot behind the left. Square the
  // copied guard once, centring both boots and unfolding the trailing knee.
  if(shadow)for(const {rot} of idle){
    const joint=i=>rot.subarray(4*i,4*i+4);
    turn(joint(id.Hips),.864,0,0);
    turn(joint(id.LeftUpLeg),0,0,.038);
    turn(joint(id.RightUpLeg),0,.05,.038);
    turn(joint(id.RightLeg),0,-.10,0);
    turn(joint(id.RightFoot),.24,.05,.018);
  }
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
  // Bind the right palm to a long staff. Preserve shoulder motion from
  // the clip, then articulate the elbow to carry the lantern clear of the
  // coat. The shaft and the closed hand share a single rigid grip.
  const shaft=identity.slice(),delta=[],base=[];
  const wristBind=[-Math.SQRT1_2,0,0,Math.SQRT1_2];
  const staffOffset=shadow?rotate(wristBind,sub(grip,bind[id.RightHand])):null;
  if(shadow)staffOffset[2]-=staffBase;
  function holdLantern(gait,beat,breath,fire,slam,wave,glide){
    const arm=id.RightArm,elbow=id.RightForeArm,palm=id.RightHand;
    const upper=world.rot[arm],lower=world.rot[elbow],wrist=world.rot[palm];
    for(const q of [upper,lower,shaft]){
      q[0]=q[1]=q[2]=0;q[3]=1;
    }
    const rest=(1-gait)*(1-Math.max(fire,wave,glide,slam));
    const thrust=Math.max(.78*fire,wave,.52*slam);
    turn(upper,0,-.16-.16*rest+.26*beat-.68*thrust-.12*glide,.24-.10*gait-.08*thrust);
    world.pos[elbow]=sum(world.pos[arm],rotate(upper,offsets[elbow]));
    turn(lower,0,0,-.02-.11*gait-.14*thrust);
    // The forearm and the staff form a two-link chain. Roll the staff to
    // the outside of the boot, then solve the two pitches in the YZ plane.
    // Fade the plant during takeoff, including a stationary cast.
    let lean=.025-.024*breath-.095*gait-.08*slam+.045*fire;
    let tilt=.06+.43*gait-.12*beat+.84*fire+.43*wave-.27*slam+.21*glide;
    let pitch=-.96+.12*beat-.32*gait-.12*fire-.15*wave-.44*slam-.32*glide+.025*breath;
    if(rest>.001){
      const pivot=world.pos[elbow];
      rotate(lower,offsets[palm],delta);
      const dx=pivot[0]+delta[0]+.555;
      const length=Math.hypot(staffOffset[0],staffOffset[2]);
      const planted=Math.asin(Math.max(-1,Math.min(1,dx/length)))+Math.atan2(staffOffset[0],-staffOffset[2]);
      lean+=(planted-lean)*rest;
      turn(shaft,0,0,lean);
      rotate(shaft,staffOffset,base);
      const dy=-.21-pivot[1],dz=-.947-pivot[2],d=Math.hypot(dy,dz);
      const l=Math.hypot(delta[1],delta[2]),r=Math.hypot(base[1],base[2]);
      const along=Math.max(-l,Math.min(l,(l*l+d*d-r*r)/(2*d)));
      const height=Math.sqrt(Math.max(0,l*l-along*along)),angle=Math.atan2(dy,-dz);
      pitch+=(angle-Math.atan2(height,along)-Math.atan2(delta[1],-delta[2])-pitch)*rest;
      tilt+=(angle+Math.atan2(height,d-along)-Math.atan2(base[1],-base[2])-tilt)*rest;
    }else turn(shaft,0,0,lean);
    turn(shaft,0,tilt,0);
    turn(lower,0,pitch,0);
    multiply(wrist,shaft,wristBind);
    for(let i=palm+1;i<id.LeftUpLeg;i++){
      const q=local.rot[i];q[0]=q[1]=q[2]=0;q[3]=1;
    }
    turn(local.rot[id.RightHandMiddle1],0,0,-.52);
    turn(local.rot[id.RightHandMiddle2],0,0,-1.23);
    turn(local.rot[id.RightHandMiddle3],0,0,-1.02);
    turn(local.rot[id.RightHandThumb1],-.28,.14,.21);
    turn(local.rot[id.RightHandThumb2],-.58,0,.29);
    world.pos[palm]=sum(world.pos[elbow],rotate(lower,offsets[palm]));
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
    const idlePhase=water?t*fps/(idle.length-1):t*1.67/(2*Math.PI);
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
      sample(local,idle,.5-.5*Math.cos(idlePhase*2*Math.PI),1,false);
    }
    if(gait){
      sample(local,takes.Walking,phase,gait);
      sample(local,run,phase+runOffset,running*gait);
    }
    const yaw=(f.legYaw||0)*gait;
    turn(local.rot[0],yaw,0,0);
    if(water||shadow){
      turn(local.rot[id.Spine],-.62*yaw,(shadow?-.12:.04)*running*gait,.045*(f.bank||0)*gait);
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
      // The forward release and the two-handed channel use separate
      // gestures. Only the upper layer changes, even during a sprint.
      layer(takes.mage_soell_cast_3,19+Math.min(28,shot*90),fire*.88,.09);
      layer(takes.mage_soell_cast_6,23+9*Math.min(1,castAge/release)+Math.max(0,castAge-release)*39,slam,-1.54);
      layer(takes.Charged_Spell_Cast,46+Math.min(28,impactAge*39),wave*.86,.28);
      layer(takes.mage_soell_cast,16+Math.min(21,age*14),glide*.74,.51);
    }
    const power=Math.max(fire,wave,beam,slam,glide,surf);
    if(shadow){
      const rest=(1-gait)*(1-power);
      // Let the shoulders turn over the planted guard. The free elbow
      // follows the breath while the staff hand is solved below.
      const sway=Math.sin(idlePhase*2*Math.PI);
      turn(local.rot[id.Spine],(.174+.016*sway)*rest,(-.03-.04*breath)*rest,-.023*rest);
      turn(local.rot[id.RightShoulder],0,0,-.224*rest);
      turn(local.rot[id.LeftArm],-.25*rest,(.10+.046*sway)*rest,.24*rest);
      turn(local.rot[id.LeftForeArm],-.25*rest,(-.30+.055*breath)*rest,.21*rest);
      turn(local.rot[id.Neck],(-.36+.027*breath)*rest,-.15-.085*rest+.06*gait*(1+running*(1-power)),0);
      turn(local.rot[id.Head],-.19*rest,-.09*rest,-.028*rest);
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
    // Carry the lantern opposite the free arm's forward swing in Run_03.
    const lantern=shadow&&!f.fallen&&!f.unarmed?holdLantern(gait,gait*Math.sin((phase-.31*running)*Math.PI*2),breath,fire,slam,wave,glide):null;
    const orb=water&&!f.fallen?holdStaff(gait,gait*Math.sin(phase*Math.PI*2),breath,fire,wave,slam,beam,surf):null;
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    // Project the orb with the same lens as the staff, including the low preview camera.
    const up=f.previewPitch?.[0]??.875,front=f.previewPitch?.[1]??.484;
    const project=([x,y,z])=>({x:37.44*(s*x-c*y),y:-37.44*(front*(c*x+s*y)+up*z)-9.6,
      depth:front*z-up*(c*x+s*y)});
    const right=shadow?socket(id.RightHand,grip):world.pos[id.RightHandMiddle1],left=world.pos[id.LeftHandMiddle1];
    const hand=project(right),offhand=project(left),light=lantern&&project(lantern);
    const tip={...(light||hand),hand,offhand,cast:shadow?power:Math.max(fire,wave,glide),
      shoulders:[id.RightArm,id.LeftArm].map(i=>project(sum(world.pos[i],[i===id.LeftArm?.12:-.12,0,.07])))};
    if(orb)tip.orb=project(orb);
    if(light){tip.lantern=light;tip.strike=fire}
    if(water){
      tip.hands=[hand,hand].map(p=>({x:p.x/1.2,y:p.y/1.2}));
    }
    return {pose,tip,socket:right,power,leap:0,raise:0,glide,hover};
  };
}
