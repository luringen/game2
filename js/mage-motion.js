import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {voidStride} from "./void-stride.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(age,start,hold,end)=>ease(age/start)*(1-ease((age-hold)/(end-hold)));
const identity=[0,0,0,1];
const sum=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);

// Meshy exports positions in character space. Keep the original rigs
// separate and share only the sampler, upper body mask and floor correction.
export function mageRig(anchors,{parents,offsets,clips,grip},shadowGlide,{water,volcanic,shadow}){
  const elemental=water||volcanic,bind=Object.values(anchors),names=Object.keys(anchors),count=bind.length;
  const id=Object.fromEntries(names.map((k,i)=>[k,i]));
  const stride=shadow||water?voidStride(bind,id,offsets,water):null;
  const takes={};
  for(const [name,bytes] of Object.entries(clips)){
    if(stride&&/^(Walk|Run)/.test(name))continue;
    const take=decode(bytes,count);
    takes[name]=/^(Walk|Run|Idle)/.test(name)?closeLoop(take):take;
  }
  const frame=()=>({rot:bind.map(()=>identity.slice()),root:[0,0,0]});
  const local=frame(),cast=frame(),world={...frame(),pos:[]};
  const pose=new Float32Array(16*(count+Number(!!water)));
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
  return (f,t,a)=>{
    const phase=(f.stride||0)/(2*Math.PI),s=Math.sin(a),c=Math.cos(a);
    const fall=f.fallPhase||0,glide=elemental?0:shadowGlide(f,t);
    const dash=Math.max(f.dashLean||0,elemental&&f.hero?.flight?1:0);
    const surf=water?pulse(t-(f.surfAt??-10),.07,.23,.45):0;
    const gait=ease(Math.max(f.gait||0,dash))*(1-glide)*(1-surf);
    const running=ease(Math.max(f.runWeight||0,dash));
    const breath=Math.sin(t*2.35);
    // Neither elemental has an idle take. Breathe in the rest pose
    // without playing the first walking step on a loop.
    if(elemental){
      for(const q of local.rot){q[0]=q[1]=q[2]=0;q[3]=1}
      local.root=bind[0].slice();
      turn(local.rot[id.Spine],.023*breath,.019*breath,0);
      turn(local.rot[id.RightArm],-.05,.05*breath,0);
      if(water){
        // Rest with the trident upright, weight over one heel. Carry the
        // free arm opposite the stride without rocking the staff hand.
        const idle=1-gait,beat=Math.sin(phase*Math.PI*2)*gait;
        const forward=c*(f.walkX||0)+s*(f.walkY||0);
        turn(local.rot[0],.118*idle,0,.054*idle);
        turn(local.rot[id.RightUpLeg],-.09*idle,-.122*idle,0);
        turn(local.rot[id.LeftUpLeg],.085*idle,.095*idle,0);
        turn(local.rot[id.Spine],-.19*idle-.135*beat,.028*idle+.17*forward*gait,-.044*idle);
        turn(local.rot[id.Spine2],.03*breath,.019*breath,.04*beat);
        turn(local.rot[id.RightArm],-.18*idle,-.19+.44*beat,-.08);
        turn(local.rot[id.RightForeArm],-.12,-.33-.58*gait+.05*breath,0);
        turn(local.rot[id.Neck],.12*idle+.109*beat,-.034*breath,0);
        if(surf){
          // Brace on the leading foot, free arm balancing against the swell.
          turn(local.rot[0],.44*surf,0,.13*surf);
          turn(local.rot[id.LeftUpLeg],0,-.52*surf,0);
          turn(local.rot[id.LeftLeg],0,.80*surf,0);
          turn(local.rot[id.Spine],-.30*surf,.23*surf,0);
          turn(local.rot[id.RightArm],-.38*surf,0,.54*surf);
        }
      }
      if(volcanic){
        for(const [side,k] of [["Left",1],["Right",-1]]){
          turn(local.rot[id[side+"Arm"]],k*.12,.07*breath,.084*k);
          turn(local.rot[id[side+"ForeArm"]],0,.27+.04*breath,0);
        }
      }
    }else sample(local,takes.Idle_02,t*30/(takes.Idle_02.length-1),1);
    if(gait&&stride)stride(local,f,phase,gait,running,c,s);
    else if(gait){
      sample(local,takes.Walking,phase,gait);
      sample(local,takes.Running,phase+.02,running*gait);
    }
    const yaw=(f.legYaw||0)*gait;
    turn(local.rot[0],yaw,0,0);
    turn(local.rot[id.Spine],-yaw,0,0);
    const shot=t-(f.firedAt??-10),q=t-(f.galeAt??-10);
    const e=t-((elemental?f.fallAt:f.vortexAt)??-10);
    const age=t-(elemental?f.beamAt??-10:f.shadeAt??-10);
    const beam=water?pulse(age,.21,1.03,1.38):elemental&&f.hero?.wrath?ease(age/.26)*ease(f.hero.wrath/.2):0;
    const slam=water?pulse(e,.135,.34,.64):elemental?pulse(e,.23,1.04,1.36):pulse(t-(f.undertowAt??-10),.12,.28,.57);
    const wave=elemental?pulse(q,.105,.27,.54):pulse(e,.18,.58,.96);
    const fire=pulse(shot,.055,.17,.41);
    if(elemental){
      layer(takes.Charged_Spell_Cast,49+Math.min(24,Math.max(0,q)*55),wave);
      layer(takes.Charged_Ground_Slam,water?23+Math.min(31,e*70):e<.86?14+e*29:39+(e-.86)*79,slam*.86);
      if(volcanic)layer(takes.mage_soell_cast_1,28+Math.min(36,shot*105),fire);
      else layer(takes.mage_soell_cast_3,24+Math.min(25,shot*90),fire*.83);
      layer(takes.mage_soell_cast_3,20+Math.min(54,Math.max(0,age)*21)+6*ease(age/.4),beam);
    }else{
      layer(takes.Charged_Ground_Slam,39+(t-(f.undertowAt??-10))*50,.72*slam);
      layer(takes.mage_soell_cast,9+e*32,wave);
      layer(takes.mage_soell_cast,16+age*18,glide*.85);
      layer(takes.Charged_Ground_Slam,43+shot*33,fire*.76);
    }
    const power=Math.max(fire,wave,beam,slam,glide,surf);
    if(volcanic)turn(local.rot[id.Neck],0,-.18+.04*power,0);
    else if(shadow)turn(local.rot[id.Neck],.38*(1-gait),-.49+.24*gait+.07*power,0);
    else turn(local.rot[id.Neck],water?.23:.38,(water?-.28:-.49)+.11*gait+.07*power,0);
    if(fall&&takes.Dead)sample(local,takes.Dead,fall,ease(fall*5),false);
    local.root[0]=0;local.root[1]=0;
    const hover=glide*(.34+.035*Math.sin(t*3))+.123*surf;
    if(glide)turn(local.rot[0],0,-.21*glide*((f.walkX||0)*c+(f.walkY||0)*s),0);
    worldPose(local,parents,offsets,world);
    let floor=Infinity;
    for(const i of feet)floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    // During the airborne part of a stride both soles should be free.
    // Pulling the higher foot to ground early causes a skid on landing.
    if(stride&&floor>0)floor*=1-gait;
    const lift=hover+Math.max(-.13,Math.min(.15,-floor))*(1-ease(fall*3));
    for(const p of world.pos)p[2]+=lift;
    let orb;
    if(water){
      // The source prop was weighted to the skirt and left boot. Keep the
      // fingers closed and solve the staff arm in model space. The left
      // hand and the separate shaft share one rotation about the grip.
      const tilt=gait*(.22+.055*Math.sin(phase*Math.PI*2))+.026*breath;
      const arm=id.LeftArm,elbow=id.LeftForeArm,palm=id.LeftHand;
      const reach=.62*beam+.36*fire+.26*wave;
      const upper=identity.slice(),lower=identity.slice(),wrist=identity.slice();
      turn(upper,.13*gait,-tilt-.44*reach-.27*slam,.19*gait+.07*beam);
      turn(lower,-reach,-tilt*.72-.5*wave-.22*beam-.12*gait+.024*breath,.06*gait);
      turn(wrist,-.16*beam,tilt+.55*beam+.36*fire-.11*wave,-.12*gait+.09*wave);
      world.rot[arm]=upper;world.rot[elbow]=lower;world.rot[palm]=wrist;
      world.pos[elbow]=sum(world.pos[arm],rotate(upper,offsets[elbow]));
      world.pos[palm]=sum(world.pos[elbow],rotate(lower,offsets[palm]));
      for(let i=palm+1;i<id.RightShoulder;i++){
        const q=local.rot[i];q[0]=q[1]=q[2]=0;q[3]=1;
      }
      worldPose(local,parents,offsets,world,palm+1,id.RightShoulder);
      const hand=socket(palm,grip);
      matrix(pose,16*count,wrist,grip,hand);
      orb=socket(palm,[.335,-.042,.668]);
    }
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    const project=([x,y,z])=>({x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6,
      depth:.484*z-.875*(c*x+s*y)});
    const right=world.pos[id.RightHandMiddle1],left=world.pos[id.LeftHandMiddle1];
    const hand=project(right),offhand=project(left);
    const tip={...hand,hand,offhand,cast:shadow?power:Math.max(fire,wave,glide),
      shoulders:[id.RightArm,id.LeftArm].map(i=>project(sum(world.pos[i],[i===id.LeftArm?.12:-.12,0,.07])))};
    if(water)tip.orb=project(orb);
    if(elemental){
      tip.hands=[hand,hand].map(p=>({x:p.x/1.2,y:p.y/1.2}));
    }
    return {pose,tip,socket:right,power,leap:0,raise:0,glide,hover};
  };
}
