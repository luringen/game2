import {bodyLayers,decode,sample,worldPose,matrix,closeLoop,multiply,blend,turn} from "./skin.js";
import {swing} from "./void-stride.js";
import {bootContacts} from "./ground-contact.js";
import {combat} from "./combat-rules.js";
import {movement} from "./movement.js";

const rules=combat.monk,combo="Punch_Combo",sweep="Sweeping_Kick";
const clipNames={q:"Monk_JadeCyclone",e:"Monk_E_Thunderkick",s:"Monk_Q_Tranquility",
  move:"Monk_BreakerSlam",r:"Monk_R_Seal",kick:"Monk_R_SpiritKick",punch:"Monk_R_SpiritPunch"};
const previews=Object.fromEntries(Object.entries(clipNames).map(([slot,name])=>[name,{slot}]));
previews.Monk_M1_JadePalm_L={slot:"a",left:true};
previews.Monk_M1_JadePalm_R={slot:"a",left:false};
export const monkMoves=["Monk_Guard","Monk_M1_JadePalm_L","Monk_M1_JadePalm_R",...Object.values(clipNames),
  "Walking","Running","Run_03","Run_Jump_and_Roll","Basic_Jump","Boxing_Guard_Step_Knee_Strike",
  "Boxing_Practice","Flying_Fist_Kick","Lunge_Roundhouse_Kick","Lunge_Roundhouse_Kick_inplace",
  "Lunge_Spin_Kick","One_Arm_Handstand","Boxing_Guard_Prep_Straight_Punch",combo,"Punch_Combo_1","Right_Uppercut_from_Guard",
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
  const id=Object.fromEntries(names.map((name,i)=>[name,i]));
  const groundFeet=bootContacts(id,bind,parents,offsets,{walk:.49,run:.51,width:.106,settleGuard:true});
  const spine=[],inverse=[];
  world.scratch=bind.map(()=>[0,0,0]);
  // The Jade Storm Guardian takes are sampled at the exported 30 Hz.
  // Keep the non-uniform seated pose and summoning seal.
  for(const name of [combo,"Boxing_Practice","Punch_Combo_1","Lunge_Spin_Kick","Sweeping_Kick",
      "Walking","Run_03","Run_Jump_and_Roll","Wall_Flip",clipNames.s,clipNames.r]){
    const take=decode(clips[name],count);
    bank[name]=name==="Walking"||name==="Run_03"?closeLoop(take):take;
  }
  const key=(name,frame,w=1)=>sample(local,bank[name],frame/(bank[name].length-1),w,false);
  const punch="Punch_Combo_1";
  const {lower,overlay}=bodyLayers(id,parents);
  const strike=frame();
  // Keep the guard's authored stance while the upper body breathes.
  // Sampling both boxing drills on the legs made resting toes wander.
  key(punch,2);
  key("Boxing_Practice",147,.38);
  const guard={height:local.root[2],rot:local.rot.map(q=>q.slice())};
  // Retarget the contact keys once, before sampling. The source is an
  // elbow hook and a vertical uppercut. Open the elbow toward the target
  // without changing the skeleton, finger curl or the loading of the torso.
  function pointBone(joint,child,axis,weight){
    const from=world.pos[child].map((x,i)=>x-world.pos[joint][i]);
    const q=swing(from,axis),parent=world.rot[parents[joint]];
    multiply(q,q,world.rot[joint]);
    multiply(q,[-parent[0],-parent[1],-parent[2],parent[3]],q);
    blend(strike.rot[joint],q,weight);
    worldPose(strike,parents,offsets,world);
  }
  for(const [side,hit,sign] of [["Left",19,1],["Right",38,-1]]){
    const arm=id[side+"Arm"],elbow=id[side+"ForeArm"],hand=id[side+"Hand"];
    const other=sign>0?"Right":"Left";
    const end=hit+(sign>0?5:12);
    for(let i=hit-8;i<=end;i++){
      const a=bank[combo][i],w=ease(1-Math.abs(i-hit)/(i<hit?5:6));
      sample(strike,bank[combo],i/(bank[combo].length-1),1,false);
      turn(strike.rot[id.Hips],sign>0?.89:.12,0,0);
      for(const joint of ["Arm","ForeArm","Hand"]){
        const j=id[other+joint];
        blend(strike.rot[j],guard.rot[j],.52);
      }
      worldPose(strike,parents,offsets,world);
      if(w>0){
        pointBone(arm,elbow,[.05*sign,-1,sign>0?-.1:-.39],w);
        pointBone(elbow,hand,[-.48*sign,-1,sign>0?.20:.50],w);
        pointBone(hand,id[side+"HandMiddle1"],[-.38*sign,-1,.18],w);
      }
      for(let j=0;j<count;j++)a.rot.set(strike.rot[j],4*j);
    }
  }
  // In the supplied Punch_Combo the left hook travels across the actor's
  // side. Reorient that take into the aim plane, then layer it above the
  // running pelvis. Keep the two rising contacts at keys 19 and 38.
  function fist(left,age,wind,linked){
    const tail=age-wind,entry=linked?.125:.073;
    const weight=ease((age+(wind<.1?.025:0))/entry)*ease((.15-tail)/.122);
    if(!weight)return 0;
    const u=Math.min(1,age/wind);
    const frame=left?(tail<0?11+8*u:19+Math.min(5,tail*46)):
      (tail<0?31+7*u:38+Math.min(12,tail*68));
    sample(strike,bank[combo],frame/(bank[combo].length-1),1,false);
    overlay(local,strike,weight);
    return weight;
  }
  // The right boot passes through the aim axis at key 40.1. Play the
  // whole inverted sweep, including the supporting hand. Leave the gait
  // clock running underneath so a turn never swaps the striking limb.
  function sweepPose(age,wind,gait,linked=false){
    const tail=age-wind;
    const weight=ease(age/.103)*(linked?ease(1-tail/.15):ease((.20-tail)/.142));
    if(!weight)return 0;
    const frame=tail<0?21+19.1*(age/wind):40.1+tail*65;
    key(sweep,frame,weight);
    // Let the moving pivot clear the floor during the short airborne arc.
    local.root[2]+=.14*gait*weight*Math.sin(Math.PI*ease((age-.05)/(wind+.10)));
    return weight;
  }
  function perform(cast,age,gait=0){
    const slot=cast.slot;
    if(slot==="q")return sweepPose(age,rules.sweepHit,gait);
    if(slot==="a"){
      if(cast.swing===combat.fangCombo.hits-1)
        return sweepPose(age,cast.duration??combat.fangCombo.finishWind,gait);
      const left=cast.swing==null?cast.left:cast.swing===0;
      return fist(left,age,cast.swing==null?.064:cast.duration??combat.fangCombo.wind,cast.followThrough!=null);
    }
    if(slot==="move"){
      // Cut the long guard from Sweeping_Kick. Key 40.3 puts the
      // right foot on the aim axis, even on a shortened dash into cover.
      const duration=cast.duration||rules.slamTime,tail=age-duration;
      const weight=ease(age/.055)*ease((.24-tail)/.13);
      const u=Math.min(1,age/duration);
      const frame=tail<0?21+19.3*u*(1.34-.34*u):40.3+tail*62;
      key("Sweeping_Kick",frame,weight);
      return weight;
    }
    if(slot==="flip"){
      // The foot reaches the wall at key 16. The knees tuck at 32
      // and both feet land at 45. Keep the GLB's vertical root arc.
      const launch=movement.player.dodgeTime;
      const duration=launch+rules.flipAir;
      const weight=ease(age/.07)*ease((duration+.15-age)/.12);
      const frame=age<launch?6+10*age/launch:
        age<duration?16+29*(age-launch)/rules.flipAir:45+Math.min(5,(age-duration)*46);
      key("Wall_Flip",frame,weight);
      return weight;
    }
    if(slot==="e"){
      const duration=cast.duration||rules.kickTime,u=age/duration;
      const weight=ease(age/.075)*ease((duration+.21-age)/.15);
      key("Lunge_Spin_Kick",u<1?11+28*u:39+(age-duration)*46,weight);
      // Root travel in XY belongs to the server. Lift the whole skeleton,
      // keeping the left foot extended on the landing tick.
      local.root[2]+=.72*Math.sin(Math.PI*ease((u-.09)/.91));
      return weight;
    }
    if(slot==="spirit"){
      const elapsed=age-rules.flight;
      if(elapsed<0){
        const u=age/rules.flight;
        key(punch,14+5*ease(u),ease(u*4));
        local.root[2]+=.84*Math.sin(Math.PI*u);
      }else{
        const cycle=elapsed/rules.spiritInterval,part=cycle%1;
        const current=Math.floor(cycle)%2?26:19;
        key(punch,current+3*ease(part/.26));
        if(part>.33)key(punch,45-current-4*(1-ease((part-.72)/.28)),ease((part-.33)/.31));
      }
      return 1;
    }
    if(slot==="kick"||slot==="punch"){
      const u=Math.min(1,age/rules.flight),tail=Math.max(0,age-rules.flight);
      const weight=ease(age/.055)*ease((.24-tail)/.16);
      if(slot==="kick")key("Sweeping_Kick",20+20*u+tail*56,weight);
      else key(punch,14+12*u+Math.min(5,tail*37),weight);
      local.root[2]+=.82*Math.sin(Math.PI*u);
      return weight;
    }
    const name=clipNames[slot];
    if(!name)return 0;
    const keys=times[name],end=keys[keys.length-1];
    if(age>=end)return 0;
    const weight=ease(age/.055)*ease((end-age)/.078);
    sample(local,bank[name],phase(keys,age),weight,false);
    if(slot==="s")local.root[2]+=(.34+.055*Math.sin(5.1*age))*ease(age/.48)*ease((end-age)/.4);
    return weight;
  }
  // All spirit models use the same local rig. For simultaneous casts, share
  // the exact sampled matrices. World transforms and lighting stay per actor.
  const echoes={};
  // Bind-space point just below the pommel, mounted as in pack_tyrant_fang.
  const k=id.Spine1*16,bx=.026+Math.sin(.75)*.51,by=anchors.Spine1[1]+.267,bz=anchors.Spine1[2]-.088+Math.cos(.75)*.51;
  const blade=i=>pose[k+i]*bx+pose[k+i+4]*by+pose[k+i+8]*bz+pose[k+i+12];
  const sockets=["LeftHandMiddle1","RightHandMiddle1","RightFoot","LeftFoot","Spine2","Head"].map(k=>names.indexOf(k));
  return (f,t,a)=>{
    const ageKey=f.monkSpirit?t-f.monkCast.at:-1;
    const echo=f.monkSpirit&&(echoes[f.monkCast.slot]??={pose:new Float32Array(count*16),tip:{x:0,y:0},leap:0,glide:0});
    if(echo&&echo.age===ageKey)return echo;
    const gait=ease(f.gait||0),stride=(f.stride||0)/(Math.PI*2);
    // Plant the feet in guard, then mix in breathing and raised hands
    // from the quiet interval between boxing drills.
    const breath=.5-.5*Math.cos(t*1.94);
    key(punch,2+9*breath);
    key("Boxing_Practice",147+27*breath,.38);
    if(f.stormStep&&!f.previewRim&&gait<1){
      local.root[2]=guard.height;
      for(const i of lower)for(let k=0;k<4;k++)local.rot[i][k]=guard.rot[i][k];
    }
    if(gait){
      sample(local,bank.Walking,stride,gait);
      // Left toe crosses the hip at key 15.5 of the 24-frame run loop.
      sample(local,bank.Run_03,stride+(15.5/24-.55),gait*(f.runWeight??1));
    }
    const cast=f.monkCast;
    const grounded=cast?.slot==="q"||cast?.slot==="a";
    const kicking=cast?.slot==="q"||cast?.swing===combat.fangCombo.hits-1;
    const age=cast?Math.max(0,t-cast.at):0;
    let power=cast&&!grounded?perform(cast,age):0;
    // Keep the captured knee/toe trajectory in every direction. Turn
    // the pelvis below the ribcage before layering the shoulders.
    const step=f.stormStep;
    let footWeight=1-power;
    const supportWeight=gait*footWeight;
    if(step&&supportWeight){
      const hip=local.rot[id.Hips],back=local.rot[id.Spine];
      multiply(spine,hip,back);
      // Counter-rotate below the connected chest, before the punch mask.
      const transfer=Math.cos(2*Math.PI*(stride-.51));
      turn(hip,((f.legYaw||0)+.044*Math.sin(2*Math.PI*stride))*supportWeight,0,.03*transfer*supportWeight);
      for(let j=0;j<4;j++)inverse[j]=j===3?hip[j]:-hip[j];
      multiply(back,inverse,spine);
    }
    if(supportWeight&&!f.previewRim){
      const forward=(f.footX??f.walkX??0)*Math.cos(a)+(f.footY??f.walkY??0)*Math.sin(a);
      // Run_03 leans farther than the guard. Bring the chest back over the
      // planted knee at full sprint and keep the extra strafe correction.
      const lean=.16*(f.runWeight||0)+.19*(1-Math.max(0,forward));
      turn(local.rot[id.Spine],0,-(lean-.046*(f.drive||0))*supportWeight,
        (.065*(f.bank||0)+.042*(f.turnLean||0))*supportWeight);
    }
    if(grounded){
      // Held attacks can start on the same tick as kick impact. Keep
      // the outgoing leg and fade the upper body into the next hook.
      power=perform(cast,age,gait);
      if(cast.followThrough!=null){
        const tail=Math.max(0,age+cast.followThrough);
        footWeight*=1-sweepPose(combat.fangCombo.finishWind+tail,combat.fangCombo.finishWind,gait,true);
      }
      if(kicking)footWeight*=1-power;
    }
    if(f.monkRoll){
      // Frames 54–92 contain the forward ground roll after the aerial flip.
      const u=(t-f.monkRoll.at)/rules.rollTime;
      const weight=ease(u/.11)*ease((1-u)/.16);
      key("Run_Jump_and_Roll",54+38*u,weight);
      footWeight*=1-weight;
    }
    if(f.previewRim&&f.previewClip){
      const name=f.previewClip;
      const keys=times[name],end=name===clipNames.q?rules.sweepTime:name===clipNames.move?rules.slamTime+.24:keys[keys.length-1];
      const u=t?(Math.max(0,t-f.previewStart)%(end+.5)):end*.5;
      if(previews[name])power=perform(previews[name],u);
      else if(u<end){
        const take=bank[name]??=decode(clips[name],count);
        sample(local,take,phase(keys,u),ease(u/.05)*ease((end-u)/.09),false);
      }
    }
    // Keep vertical action from the clips. The server owns horizontal travel.
    local.root[0]=local.root[1]=0;
    const run=f.runWeight||0;
    if(!step||f.previewRim||f.fallen||f.airborne||f.grapple||f.monkSpirit)footWeight=0;
    if(footWeight){
      const cycle=2*Math.PI*(stride-.49-.02*run);
      const weight=gait*footWeight;
      // Small lateral load shift and knee compression on the loaded side.
      // Keep the hip inside the reachable arc on depth and diagonal steps.
      local.root[0]=.024*Math.cos(cycle)*weight;
      local.root[2]-=weight*(.11-.064*run+.032*Math.abs(step.travelY||0));
    }
    worldPose(local,parents,offsets,world);
    if(step&&!f.previewRim&&!f.monkSpirit)groundFeet(f,t,a,stride,gait*footWeight,run,world,footWeight);
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    if(echo){
      echo.age=ageKey;echo.pose.set(pose);echo.power=power;
      return echo;
    }
    const c=Math.cos(a),s=Math.sin(a),[up,depth]=f.previewPitch||[.875,.484];
    const project=(x,y,z)=>({x:37.44*(s*x-c*y),y:-37.44*(depth*(c*x+s*y)+up*z)-9.6,depth:depth*z-up*(c*x+s*y)});
    const hands=sockets.map(i=>{
      const [x,y,z]=world.pos[i];
      return project(x,y,z);
    });
    const tip={...hands[1],monk:hands};
    if(f.skin==="eclipse_monk")tip.blade=project(blade(0),blade(1),blade(2));
    const floating=power>0&&(cast?.slot==="s"||cast?.slot==="e"||cast?.slot==="move"||cast?.slot==="flip");
    return {pose,power,leap:0,raise:0,contacts:floating?[]:undefined,tip};
  };
}
