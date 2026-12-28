import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {plantFeet} from "./sovereign.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(age,start,hold,end)=>ease(age/start)*(1-ease((age-hold)/(end-hold)));
const identity=[0,0,0,1];
const reaperBoots={walk:.16,run:.15,support:-.09};
const sirenBoots={walk:.14,run:.135,support:-.09};
const sum=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);

// Meshy exports positions in character space. Keep the original rigs
// separate and share only the sampler, upper body mask and floor correction.
export function mageRig(anchors,{parents,offsets,clips,grip,focus,fps},shadowGlide,{water,volcanic,shadow}){
  const elemental=water||volcanic,bind=Object.values(anchors),names=Object.keys(anchors),count=bind.length;
  const id=Object.fromEntries(names.map((k,i)=>[k,i]));
  const takes={};
  for(const [name,bytes] of Object.entries(clips)){
    const take=decode(bytes,count);
    takes[name]=/^(Walk|Run|Idle|vila_pose)/.test(name)?closeLoop(take):take;
  }
  const frame=()=>({rot:bind.map(()=>identity.slice()),root:[0,0,0]});
  const local=frame(),cast=frame(),world={...frame(),pos:[]};
  const pose=new Float32Array(16*(count+Number(!!grip)));
  const upper=names.map((_,i)=>i).filter(i=>{
    while(i>0&&i!==id.Spine)i=parents[i];
    return i===id.Spine;
  });
  const feet=[id.LeftFoot,id.RightFoot,id.LeftToeBase,id.RightToeBase];
  // Retain the authored spine rotation in world space while the pelvis
  // continues to walk independently underneath a spell.
  function layer(clip,key,amount){
    if(!(amount>0))return;
    sample(cast,clip,key/(clip.length-1),1,false);
    const [x,y,z,w]=local.rot[0];
    const spine=cast.rot[id.Spine];
    multiply(spine,cast.rot[0],spine);
    multiply(spine,[-x,-y,-z,w],spine);
    for(const i of upper)blend(local.rot[i],cast.rot[i],amount);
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
          socket(foot,[sign*.20,-.041,-.946])[2],
          socket(foot,[sign*.20,-.185,-.95])[2],
          socket(foot+1,[sign*.22,-.244,-.95])[2],
          socket(foot+1,[sign*.224,-.316,-.947])[2]);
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
    const roll=(.28-.31*gait+.05*beat)*(1-fire)+(.59-1.42*sweep)*fire+.15*wave;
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
    const fall=f.fallPhase||0,glide=elemental?0:shadowGlide(f,t);
    const dash=Math.max(f.dashLean||0,elemental&&f.hero?.flight?1:0);
    const surfAge=t-(f.surfAt??-10),surf=water?pulse(surfAge,.07,.23,.45):0;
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
    }else if(volcanic){
      for(const q of local.rot){q[0]=q[1]=q[2]=0;q[3]=1}
      local.root=bind[0].slice();
      turn(local.rot[id.Spine],.023*breath,.019*breath,0);
      turn(local.rot[id.RightArm],-.05,.05*breath,0);
      for(const [side,k] of [["Left",1],["Right",-1]]){
        turn(local.rot[id[side+"Arm"]],k*.12,.07*breath,.084*k);
        turn(local.rot[id[side+"ForeArm"]],0,.27+.04*breath,0);
      }
    }else sample(local,takes.vila_pose,t*fps/(takes.vila_pose.length-1),1);
    if(gait){
      sample(local,takes.Walking,phase,gait);
      sample(local,takes.Running,volcanic?phase+.02:phase,running*gait);
    }
    const yaw=(f.legYaw||0)*gait;
    turn(local.rot[0],yaw,0,0);
    if(water||shadow){
      turn(local.rot[id.Spine],-.62*yaw,.04*running*gait,.045*(f.bank||0)*gait);
      turn(local.rot[id.Spine1],-.38*yaw,0,0);
    }else turn(local.rot[id.Spine],-yaw,0,0);
    const shot=t-(f.firedAt??-10),galeAge=t-(f.galeAt??-10);
    const impactAge=t-((elemental?f.fallAt:f.vortexAt)??-10);
    const age=t-(elemental?f.beamAt??-10:f.shadeAt??-10);
    const beam=water?pulse(age,.21,1.03,1.38):elemental&&f.hero?.wrath?ease(age/.26)*ease(f.hero.wrath/.2):0;
    const slam=water?pulse(impactAge,.135,.34,.64):elemental?pulse(impactAge,.23,1.04,1.36):pulse(t-(f.undertowAt??-10),.12,.28,.57);
    const wave=elemental?pulse(galeAge,.105,.27,.54):pulse(impactAge,.18,.58,.96);
    const fire=shadow?pulse(shot,.086,.205,.48):pulse(shot,.055,.17,.41);
    if(water){
      // Line up the open-palm and overhead gestures with the water effects.
      layer(takes.mage_soell_cast_4,12+Math.min(16,shot*90),fire*.88);
      layer(takes.mage_soell_cast_3,36+Math.min(23,galeAge*69),wave);
      layer(takes.mage_soell_cast,13+Math.min(27,impactAge*59),slam);
      layer(takes.mage_soell_cast_7,18+Math.min(17,age*48)+Math.max(0,age-1)*32,beam);
      layer(takes.mage_soell_cast_2,20+surfAge*38,surf*.5);
    }else if(volcanic){
      layer(takes.Charged_Spell_Cast,49+Math.min(24,Math.max(0,galeAge)*55),wave);
      layer(takes.Charged_Ground_Slam,impactAge<.86?14+impactAge*29:39+(impactAge-.86)*79,slam*.86);
      layer(takes.mage_soell_cast_1,28+Math.min(36,shot*105),fire);
      layer(takes.mage_soell_cast_3,20+Math.min(54,Math.max(0,age)*21)+6*ease(age/.4),beam);
    }else{
      // Borrow only the upper body, keeping contact and travel continuous.
      // The first pass of the sword crosses the aim line around key 16.
      layer(takes.Right_Hand_Sword_Slash,10+Math.min(10,shot*44),fire*.83);
      layer(takes.mage_soell_cast_6,22+(t-f.undertowAt)*55,slam);
      layer(takes.mage_soell_cast_5,62+impactAge*54,wave);
      layer(takes.mage_soell_cast_5,130+age*35,glide);
    }
    const power=Math.max(fire,wave,beam,slam,glide,surf);
    if(volcanic)turn(local.rot[id.Neck],0,-.18+.04*power,0);
    else if(shadow){
      const rest=(1-gait)*(1-power);
      turn(local.rot[id.RightArm],-.22*gait*(1-power),0,.085*rest+.27*gait*(1-power));
      turn(local.rot[id.Spine],0,-.115*rest,0);
      turn(local.rot[id.Neck],0,-.28-.18*rest+.105*gait,0);
      turn(local.rot[id.Head],0,-.145*rest,0);
    }
    else turn(local.rot[id.Neck],0,-.18+.08*gait+.07*power-.16*(1-gait)*(1-power),0);
    if(fall&&takes.Dead)sample(local,takes.Dead,fall,ease(fall*5),false);
    local.root[0]=0;local.root[1]=0;
    const hover=glide*(.34+.035*Math.sin(t*3))+.123*surf;
    if(glide)turn(local.rot[0],0,-.21*glide*((f.walkX||0)*c+(f.walkY||0)*s),0);
    worldPose(local,parents,offsets,world);
    if((water||shadow)&&f.stormStep)plantFeet(f.stormStep,f,t,a,phase,
      f.airborne||f.fallen||f.grapple||f.dodgeT>0?0:gait*(1-surf),running,0,id,world.pos,world.rot,bind,parents,offsets,shadow?reaperBoots:sirenBoots);
    let floor=Infinity;
    if(water||shadow)floor=soleHeight();
    else for(const i of feet)floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    // During the airborne part of a stride both soles should be free.
    // Pulling the higher foot to ground early causes a skid on landing.
    if((water||shadow)&&floor>0)floor*=1-gait*running*ease((floor-.035)/.09);
    const lift=hover+Math.max(-.13,Math.min(.15,-floor))*(1-ease(fall*3));
    for(const p of world.pos)p[2]+=lift;
    const blade=shadow?holdBlade(gait,gait*Math.sin(phase*Math.PI*2),breath,shot,fire,slam,wave,glide):null;
    const orb=water&&!f.fallen?holdStaff(gait,gait*Math.sin(phase*Math.PI*2),breath,fire,wave,slam,beam,surf):null;
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    const project=([x,y,z])=>({x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6,
      depth:.484*z-.875*(c*x+s*y)});
    const right=shadow?socket(id.RightHand,grip):world.pos[id.RightHandMiddle1],left=world.pos[id.LeftHandMiddle1];
    const hand=project(right),offhand=project(left);
    const tip={...hand,hand,offhand,cast:shadow?power:Math.max(fire,wave,glide),
      shoulders:[id.RightArm,id.LeftArm].map(i=>project(sum(world.pos[i],[i===id.LeftArm?.12:-.12,0,.07])))};
    if(orb)tip.orb=project(orb);
    if(blade){tip.blade=project(blade);tip.strike=fire}
    if(elemental){
      tip.hands=[hand,hand].map(p=>({x:p.x/1.2,y:p.y/1.2}));
    }
    return {pose,tip,socket:right,power,leap:0,raise:0,glide,hover};
  };
}
