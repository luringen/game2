import {bodyLayers,decode,sample,worldPose,matrix,closeLoop,multiply,blend,turn} from "./skin.js";
import {plantFeet} from "./sovereign.js";
import {combat} from "./combat-rules.js";
import {movement} from "./movement.js";

const rules=combat.monk,palmRecovery=.25;
// Each contact, glove trail and swing sound follows one server damage beat.
export const handCount=rules.punches,handTime=rules.barrage/handCount;
const straight="Boxing_Guard_Prep_Straight_Punch",combo="Punch_Combo";
export const punchAt=age=>Math.max(0,Math.min(handCount-1,Math.floor((age+1e-7)/handTime)));

const clipNames={q:"Monk_M2_EightfoldBarrage",e:"Monk_E_Thunderkick",s:"Monk_Q_Tranquility",
  move:"Monk_BreakerSlam",r:"Monk_R_Seal",kick:"Monk_R_SpiritKick",punch:"Monk_R_SpiritPunch"};
const previews=Object.fromEntries(Object.entries(clipNames).map(([slot,name])=>[name,{slot}]));
previews.Monk_M1_JadePalm_L={slot:"a",left:true};
previews.Monk_M1_JadePalm_R={slot:"a",left:false};
export const monkMoves=["Monk_Guard","Monk_M1_JadePalm_L","Monk_M1_JadePalm_R",...Object.values(clipNames),
  "Walking","Running","Run_03","Run_Jump_and_Roll","Basic_Jump","Boxing_Guard_Step_Knee_Strike",
  "Boxing_Practice","Flying_Fist_Kick","Lunge_Roundhouse_Kick","Lunge_Roundhouse_Kick_inplace",
  "Lunge_Spin_Kick","One_Arm_Handstand",straight,combo,"Punch_Combo_1","Right_Uppercut_from_Guard",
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
  // Mid-stance in the Guardian's Walking and Run_03 takes. Keep both
  // feet on this same clock even at broadside and during a reversal.
  const boots={walk:.22,run:.09,walkSupport:-.08,support:-.06,midStep:.55,
    legEnds:[id.LeftUpLeg,id.RightUpLeg].map(hip=>{
      let end=hip+1;
      while(parents[end]>=hip)end++;
      return end;
    })};
  const spine=[],inverse=[];
  world.scratch=bind.map(()=>[0,0,0]);
  // The Jade Storm Guardian takes are sampled at the exported 30 Hz.
  // Keep the non-uniform seated pose and summoning seal.
  for(const name of [straight,combo,"Boxing_Practice","Punch_Combo_1","Lunge_Spin_Kick","Sweeping_Kick",
      "Walking","Run_03","Run_Jump_and_Roll","Wall_Flip",clipNames.s,clipNames.r]){
    const take=decode(clips[name],count);
    bank[name]=name==="Walking"||name==="Run_03"?closeLoop(take):take;
  }
  const key=(name,frame,w=1)=>sample(local,bank[name],frame/(bank[name].length-1),w,false);
  const punch="Punch_Combo_1";
  // Rest-relative rotations use the same captain axes for every bone.
  // Reflect the authored cross about X once, swapping the matching limbs.
  const mirror=names.map(n=>id[n.replace(/^(Left|Right)/,side=>side==="Left"?"Right":"Left")]);
  bank.jab=bank[straight].slice(48,77).map(({root,rot})=>{
    const dst=new Float32Array(rot.length);
    for(let i=0;i<count;i++){
      const j=mirror[i]*4;
      dst[4*i]=rot[j];dst[4*i+1]=-rot[j+1];dst[4*i+2]=-rot[j+2];dst[4*i+3]=rot[j+3];
    }
    return {root:[-root[0],root[1],root[2]],rot:dst};
  });
  // Frame 57 is the extended straight. On every fourth Q contact, bring
  // the rear fist up through the guard with the combo's rising uppercut.
  function strikeKey(i,phase,weight){
    if(i%4===3){
      key(combo,39.5+phase*(phase<0?6:14),weight);
    }else{
      const k=phase*(phase<0?8:18);
      if(i%2)key(straight,57+k,weight);
      else key("jab",9+k,weight);
    }
  }
  // Overlay the authored punches on the existing walk/run cycle. Convert the
  // shoulder orientations into the moving ribcage's frame before restoring
  // the gait so the fists keep their aim even on a backwards stride.
  const torso=["Hips","Spine","Spine1","Spine2"].map(n=>id[n]);
  const shoulders=[id.LeftShoulder,id.RightShoulder];
  const {body}=bodyLayers(id,parents);
  const support=body.filter(i=>{
    for(let j=i;j>=0;j=parents[j])if(j===id.RightUpLeg)return false;
    return true;
  });
  const saved=frame(),chest=[],strike=[],relative=[];
  function chestRotation(q){
    multiply(q,local.rot[torso[0]],local.rot[torso[1]]);
    multiply(q,q,local.rot[torso[2]]);
    multiply(q,q,local.rot[torso[3]]);
  }
  function groundedAttack(cast,age,lock,mobile){
    if(!lock)return perform(cast,age,mobile);
    // A kick already in flight keeps its striking leg if input starts mid-kick.
    const kick=!mobile&&cast.swing===combat.fangCombo.hits-1;
    const mask=kick?support:body;
    for(const i of mask)for(let j=0;j<4;j++)saved.rot[i][j]=local.rot[i][j];
    const height=local.root[2];
    const weight=perform(cast,age,mobile);
    if(!weight)return 0;
    chestRotation(strike);
    if(kick)multiply(spine,local.rot[id.Hips],local.rot[id.RightUpLeg]);
    for(const i of mask){
      if(lock===1)for(let j=0;j<4;j++)local.rot[i][j]=saved.rot[i][j];
      else blend(local.rot[i],saved.rot[i],lock);
    }
    local.root[2]=lock===1?height:local.root[2]+(height-local.root[2])*lock;
    if(kick){
      const hip=local.rot[id.Hips];
      for(let j=0;j<4;j++)inverse[j]=j===3?hip[j]:-hip[j];
      multiply(local.rot[id.RightUpLeg],inverse,spine);
    }
    chestRotation(chest);
    for(let j=0;j<3;j++)chest[j]*=-1;
    multiply(relative,chest,strike);
    for(const i of shoulders)multiply(local.rot[i],relative,local.rot[i]);
    return weight;
  }
  function perform(cast,age,mobile=false){
    const slot=cast.slot;
    if(slot==="a"){
      if(cast.swing!=null){
        const finisher=!mobile&&cast.swing===combat.fangCombo.hits-1;
        const wind=cast.duration,tail=age-wind;
        const linked=cast.followThrough!=null;
        const weight=ease(age/(linked?.095:.055))*ease(((finisher?.2:.16)-tail)/.12);
        // Continue the committed finisher, including a running third punch.
        if(linked&&age<.095){
          const follow=Math.max(0,age+cast.followThrough);
          if(cast.followPunch)strikeKey(2,follow/palmRecovery,ease((.16-follow)/.12));
          else key("Sweeping_Kick",40+follow*62,ease((.2-follow)/.12));
        }
        if(finisher)key("Sweeping_Kick",20+20*ease(age/wind)+Math.max(0,tail)*62,weight);
        else{
          const lead=mobile?Math.min(.10,wind):wind;
          strikeKey(cast.swing,tail<0?-ease(-tail/lead):tail/palmRecovery,weight);
        }
        return linked&&age<.095?1:weight;
      }
      const weight=ease((age+.016)/.054)*ease((.32-age)/.125);
      strikeKey(cast.left?0:1,Math.min(1,(age-.042)/(age<.042?.06:palmRecovery)),weight);
      return weight;
    }
    if(slot==="q"){
      if(age>=rules.barrage)return 0;
      // Strike immediately, then overlap the recovery of each fist with
      // the windup of the opposite one without resetting the running cycle.
      const entry=cast.entry||0,i=punchAt(age);
      const u=i?age/handTime-i:Math.max(0,age-entry)/(handTime-entry);
      const weight=(entry?ease(age/entry):1)*ease((rules.barrage-age)/.12);
      strikeKey(i,u,weight);
      if(i+1<handCount)strikeKey(i+1,u-1,ease((u-.15)/.63));
      return weight;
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
    if(gait){
      sample(local,bank.Walking,stride,gait);
      // Left toe crosses the hip at key 15.5 of the 24-frame run loop.
      sample(local,bank.Run_03,stride+(15.5/24-boots.midStep),gait*(f.runWeight??1));
    }
    const cast=f.monkCast;
    const grounded=cast?.slot==="q"||cast?.slot==="a";
    const mobile=cast?.mobile??(gait>.01);
    const age=cast?Math.max(0,t-cast.at):0;
    let power=cast&&!grounded?perform(cast,age):0;
    // Keep the captured knee/toe trajectory in every direction. Turn
    // the pelvis below the ribcage before layering the shoulders.
    const step=f.stormStep;
    let supportWeight=gait*(1-power);
    if(step&&supportWeight){
      const hip=local.rot[id.Hips],back=local.rot[id.Spine];
      multiply(spine,hip,back);
      turn(hip,(f.legYaw||0)*supportWeight,0,0);
      for(let j=0;j<4;j++)inverse[j]=j===3?hip[j]:-hip[j];
      multiply(back,inverse,spine);
    }
    if(supportWeight&&!f.previewRim){
      const forward=(f.footX??f.walkX??0)*Math.cos(a)+(f.footY??f.walkY??0)*Math.sin(a);
      // Run_03 leans farther than the guard. Bring the chest back over the
      // planted knee at full sprint and keep the extra strafe correction.
      const lean=.16*(f.runWeight||0)+.19*(1-Math.max(0,forward));
      turn(local.rot[id.Spine],0,-lean*supportWeight,0);
    }
    if(grounded){
      // Keep the planted stance as we alternate mirrored punches. Only the
      // stationary kick borrows the full lower-body motion from the clip.
      const lock=!mobile&&cast.swing===combat.fangCombo.hits-1?
        Math.max(ease(gait/.28),1-ease(age/.09)):1;
      power=groundedAttack(cast,age,lock,mobile);
      if(!mobile&&cast.swing===combat.fangCombo.hits-1)supportWeight*=1-power;
    }
    if(f.monkRoll){
      // Frames 54–92 contain the forward ground roll after the aerial flip.
      const u=(t-f.monkRoll.at)/rules.rollTime;
      const weight=ease(u/.11)*ease((1-u)/.16);
      key("Run_Jump_and_Roll",54+38*u,weight);
      supportWeight*=1-weight;
    }
    if(f.previewRim&&f.previewClip){
      const name=f.previewClip;
      const keys=times[name],end=name===clipNames.q?rules.barrage:name===clipNames.move?rules.slamTime+.24:keys[keys.length-1];
      const u=t?(Math.max(0,t-f.previewStart)%(end+.5)):end*.5;
      if(previews[name])power=perform(previews[name],u);
      else if(u<end){
        const take=bank[name]??=decode(clips[name],count);
        sample(local,take,phase(keys,u),ease(u/.05)*ease((end-u)/.09),false);
      }
    }
    // Keep vertical action from the clips. The server owns horizontal travel.
    local.root[0]=local.root[1]=0;
    worldPose(local,parents,offsets,world);
    if(step&&!f.previewRim)plantFeet(step,f,t,a,stride,supportWeight,f.runWeight||0,0,
      id,world.pos,world.rot,bind,parents,offsets,boots);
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
    const floating=power>0&&(cast?.slot==="s"||cast?.slot==="e"||cast?.slot==="move"||cast?.slot==="flip");
    return {pose,power,leap:0,raise:0,contacts:floating?[]:undefined,tip:{...hands[1],monk:hands,mobilePunch:mobile}};
  };
}
