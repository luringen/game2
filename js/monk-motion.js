import {decode,sample,worldPose,matrix,closeLoop,multiply,blend,turn} from "./skin.js";
import {voidStride} from "./void-stride.js";
import {combat} from "./combat-rules.js";

const rules=combat.monk;
// Three alternating punches per damage beat. Share the animation clock
// with the glove trails and sound, even when there is no combat target.
export const handCount=rules.punches*3,handTime=rules.barrage/handCount;
export const punchAt=age=>Math.max(0,Math.min(handCount-1,Math.floor((age+1e-7)/handTime)));

const clipNames={q:"Monk_M2_EightfoldBarrage",e:"Monk_E_Thunderkick",s:"Monk_Q_Tranquility",
  move:"Monk_BreakerSlam",r:"Monk_R_Seal",kick:"Monk_R_SpiritKick",punch:"Monk_R_SpiritPunch"};
const previews=Object.fromEntries(Object.entries(clipNames).map(([slot,name])=>[name,{slot}]));
previews.Monk_M1_JadePalm_L={slot:"a",left:true};
previews.Monk_M1_JadePalm_R={slot:"a",left:false};
export const monkMoves=["Monk_Guard","Monk_M1_JadePalm_L","Monk_M1_JadePalm_R",...Object.values(clipNames),
  "Walking","Running","Run_03","Run_Jump_and_Roll","Basic_Jump","Boxing_Guard_Step_Knee_Strike",
  "Boxing_Practice","Flying_Fist_Kick","Lunge_Roundhouse_Kick","Lunge_Roundhouse_Kick_inplace",
  "Lunge_Spin_Kick","One_Arm_Handstand","Punch_Combo_1","Right_Uppercut_from_Guard",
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
  const legs=voidStride(bind,id,offsets,true),step={voidStep:{}};
  const spine=[],inverse=[];
  world.scratch=bind.map(()=>[0,0,0]);
  // The Jade Storm Guardian takes are sampled at the exported 30 Hz.
  // Keep the non-uniform seated pose and summoning seal.
  for(const name of ["Boxing_Practice","Punch_Combo_1","Lunge_Spin_Kick","Sweeping_Kick",
      "Walking","Running","Run_Jump_and_Roll","Flying_Fist_Kick",clipNames.s,clipNames.r]){
    const take=decode(clips[name],count);
    bank[name]=name==="Walking"||name==="Running"?closeLoop(take):take;
  }
  const key=(name,frame,w=1)=>sample(local,bank[name],frame/(bank[name].length-1),w,false);
  const punch="Punch_Combo_1";
  // Overlay the authored punches on the existing walk/run cycle. Convert the
  // shoulder orientations into the moving ribcage's frame before restoring
  // the gait so the fists keep their aim even on a backwards stride.
  const torso=["Hips","Spine","Spine1","Spine2"].map(n=>id[n]);
  const shoulders=[id.LeftShoulder,id.RightShoulder];
  const body=Object.values(id).filter(i=>{
    let joint=i;
    while(joint>=0){
      if(shoulders.includes(joint))return false;
      joint=parents[joint];
    }
    return true;
  });
  const saved=frame(),chest=[],strike=[],relative=[];
  function chestRotation(q){
    multiply(q,local.rot[torso[0]],local.rot[torso[1]]);
    multiply(q,q,local.rot[torso[2]]);
    multiply(q,q,local.rot[torso[3]]);
  }
  function movingPunch(cast,age){
    for(const i of body)for(let j=0;j<4;j++)saved.rot[i][j]=local.rot[i][j];
    const height=local.root[2];
    chestRotation(chest);
    const weight=perform(cast,age,true);
    chestRotation(strike);
    for(let j=0;j<3;j++)chest[j]*=-1;
    multiply(relative,chest,strike);
    for(const i of shoulders)multiply(local.rot[i],relative,local.rot[i]);
    for(const i of body)for(let j=0;j<4;j++)local.rot[i][j]=saved.rot[i][j];
    local.root[2]=height;
    return weight;
  }
  function perform(cast,age,mobile=false){
    const slot=cast.slot;
    if(slot==="a"){
      if(cast.swing!=null){
        const finisher=!mobile&&cast.swing===combat.fangCombo.hits-1;
        const wind=cast.duration,tail=age-wind;
        const linked=!mobile&&cast.followThrough!=null;
        const weight=ease(age/(linked?.095:.055))*ease(((finisher?.2:.16)-tail)/.12);
        // Carry the last kick into the next jab instead of snapping to guard.
        if(linked&&age<.095){
          const follow=Math.max(0,age+cast.followThrough);
          key("Sweeping_Kick",40+follow*62,ease((.2-follow)/.12));
        }
        if(finisher)key("Sweeping_Kick",20+20*ease(age/wind)+Math.max(0,tail)*62,weight);
        else{
          const lead=mobile?Math.min(.10,wind):wind;
          key(punch,19+7*cast.swing+(tail<0?-5*ease(-tail/lead):tail*37),weight);
        }
        return linked&&age<.095?1:weight;
      }
      const weight=ease((age+.016)/.054)*ease((.32-age)/.125);
      key(punch,(cast.left?19:26)+Math.min(5,(age-.042)*52),weight);
      return weight;
    }
    if(slot==="q"){
      if(age>=rules.barrage)return 0;
      // The four maximal fist extensions in Punch_Combo_1 are frames
      // 19, 26, 33 and 40. Crossfade through the guard between groups.
      const hit=age/handTime,part=hit%4,weight=ease((rules.barrage-age)/.085);
      key(punch,19+7*part,weight);
      if(part>3&&hit<handCount-1)key(punch,12+7*(part-3),ease((part-3.12)/.74));
      return weight;
    }
    if(slot==="move"){
      // The airborne second rotation of Flying_Fist_Kick. The right foot
      // crosses the aim axis at frame 87.5. Recover in real time even when
      // the server shortens the approach at a wall.
      const duration=cast.duration||rules.slamTime,tail=age-duration;
      const weight=ease(age/.055)*ease((.16-tail)/.13);
      key("Flying_Fist_Kick",tail<0?74+13.5*age/duration:87.5+tail*56,weight);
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
      sample(local,bank.Running,stride,gait*(f.runWeight??1));
    }
    const cast=f.monkCast;
    const mobile=gait>.01&&(cast?.slot==="q"||cast?.slot==="a");
    const age=cast?Math.max(0,t-cast.at):0;
    let power=cast&&!mobile?perform(cast,age):0;
    // Forward travel always uses Running. Strafe with the same planted
    // feet before, during and after a punch.
    const dx=f.footX??f.walkX??0,dy=f.footY??f.walkY??0;
    const forward=dx*Math.cos(a)+dy*Math.sin(a);
    const strafe=ease((Math.hypot(dx,dy)-forward-.25)/.65);
    const drive=gait*strafe*(1-power);
    if(drive>0&&!f.previewRim){
      step.voidStep.x=dx;
      step.voidStep.y=dy;
      step.voidStep.length=2.04+1.63*(f.runWeight||0);
      step.turnLean=f.turnLean;
      const hip=local.rot[id.Hips],back=local.rot[id.Spine];
      multiply(spine,hip,back);
      legs(local,step,stride,drive,f.runWeight||0,Math.cos(a),Math.sin(a));
      for(let j=0;j<4;j++)inverse[j]=j===3?hip[j]:-hip[j];
      multiply(spine,inverse,spine);
      blend(back,spine,drive);
      turn(back,0,-.19*drive*(1-power)*(1-Math.max(0,forward)),0);
    }
    if(mobile)power=movingPunch(cast,age);
    if(f.monkRoll){
      // Frames 54–92 contain the forward ground roll after the aerial flip.
      const u=(t-f.monkRoll.at)/rules.rollTime;
      key("Run_Jump_and_Roll",54+38*u,ease(u/.11)*ease((1-u)/.16));
    }
    if(f.previewRim&&f.previewClip){
      const name=f.previewClip;
      const keys=times[name],end=name===clipNames.q?rules.barrage:name===clipNames.move?rules.slamTime+.16:keys[keys.length-1];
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
    const floating=power>0&&(cast?.slot==="s"||cast?.slot==="e"||cast?.slot==="move");
    return {pose,power,leap:0,raise:0,contacts:floating?[]:undefined,tip:{...hands[1],monk:hands,mobilePunch:mobile}};
  };
}
