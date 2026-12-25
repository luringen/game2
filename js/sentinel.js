import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";

const clamp=x=>Math.max(0,Math.min(x,1));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(t,rise,hold,end)=>ease(t/rise)*(1-ease((t-hold)/(end-hold)));
const tau=2*Math.PI;

// Bind-relative rotation from a bone's original axis to a cast direction.
// Solve once for this skeleton. No stretching, no generated walk tracks.
function aim(from,to){
  const [x,y,z]=from,[a,b,c]=to;
  const q=[y*c-z*b,z*a-x*c,x*b-y*a,Math.hypot(...from)*Math.hypot(...to)+x*a+y*b+z*c];
  const n=Math.hypot(...q);
  return q.map(v=>v/n);
}

export function sentinelRig(anchors,{parents,clips,offsets}){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=names.length;
  const id=Object.fromEntries(names.map((name,i)=>[name,i]));
  const takes={};
  for(const [name,data] of Object.entries(clips)){
    const clip=decode(data,count);
    takes[name]=["Running","Walking","Run_02","RunFast","Idle_8"].includes(name)?closeLoop(clip):clip;
  }
  const frame=()=>({rot:bind.map(()=>[0,0,0,1]),root:[0,0,0]});
  const local=frame(),stride=frame(),world={...frame(),pos:[]};
  const pose=new Float32Array(count*16);
  // Preserve the imported world rotation of the chest without applying
  // the clip's forward travel or changing the planted leg transforms.
  const layer=frame(),relative=[0,0,0,1],reflected=[0,0,0,1];
  const mirror=names.map(n=>id[n.replace(/^(Left|Right)/,side=>side==="Right"?"Left":"Right")]);
  const upper=names.map((_,i)=>i).filter(i=>{
    while(i>0&&i!==id.Spine)i=parents[i];
    return i===id.Spine;
  });
  function upperCast(clip,key,weight,left=false){
    if(weight<=0)return;
    sample(layer,clip,key/(clip.length-1),1,false);
    multiply(layer.rot[id.Spine],layer.rot[0],layer.rot[id.Spine]);
    const [x,y,z,w]=local.rot[0];
    for(const i of upper){
      let q=layer.rot[left?mirror[i]:i];
      if(left){
        reflected[0]=q[0];reflected[1]=-q[1];reflected[2]=-q[2];reflected[3]=q[3];q=reflected;
      }
      if(i===id.Spine){
        multiply(relative,[-x,-y,-z,w],q);
        q=relative;
      }
      blend(local.rot[i],q,weight);
    }
  }
  const feet=[id.LeftFoot,id.RightFoot,id.LeftToeBase,id.RightToeBase];
  const arms=["Right","Left"].map((side,i)=>{
    const sign=i?1:-1;
    const arm=id[side+"Arm"],elbow=id[side+"ForeArm"],hand=id[side+"Hand"];
    const knuckle=id[side+"HandMiddle1"];
    function gesture(upper,lower,palm){
      return [aim(offsets[elbow],upper),aim(offsets[hand],lower),aim(offsets[knuckle],palm)];
    }
    let end=hand+1;
    while(end<count&&parents[end]>=hand)end++;
    return {arm,elbow,hand,knuckle,end,
      throw:gesture([sign*.28,-1,-.38],[-sign*.25,-1,.21],[-sign*.23,-1,.29]),
      brace:gesture([sign*.62,-.54,-.84],[-sign*.84,-1,.42],[-sign*.61,-1,.42]),
      lift:gesture([sign*.73,-1,.41],[-sign*.15,-.51,1],[-sign*.21,-.74,1]),
      spread:gesture([sign*1,-.31,-.52],[sign*.45,-1,.04],[sign*.29,-1,.16])
    };
  });
  // Blend in model space so the hand still aims at the reticle during
  // counter-rotation of the chest. Re-propagate fingers and their weights.
  function gesture(limb,shape,u){
    if(u<=0)return;
    const {arm,elbow,hand}=limb;
    for(const [k,i] of [arm,elbow,hand].entries()){
      blend(world.rot[i],limb[shape][k],u);
      if(i!==hand){
        const child=i===arm?elbow:hand;
        const v=rotate(world.rot[i],offsets[child]);
        world.pos[child]=world.pos[i].map((x,j)=>x+v[j]);
      }
    }
    worldPose(local,parents,offsets,world,hand+1,limb.end);
  }
  return (f,t,a)=>{
    const g=ease(f.gait||0),r=ease(f.runWeight||0),phase=(f.stride||0)/tau;
    const s=Math.sin(a),c=Math.cos(a);
    const dash=f.dashLean||0,blaze=f.blazeLean||0;
    const rush=Math.max(dash,blaze);
    const fast=ease(((f.stepSpeed||0)-310)/120);
    const moving=Math.max(g,rush);
    sample(local,takes.Idle_8,(t+(Number(f.id)||0)*.63)/8,1);
    if(moving){
      // Right mid-stance measured on each take before the stride blend.
      sample(stride,takes.Walking,phase,1);
      sample(stride,takes.Running,phase+17/19,r);
      sample(stride,takes.Run_02,phase+12.4/21,r*fast);
      sample(stride,takes.RunFast,phase+9/14,rush);
      for(let i=0;i<count;i++)blend(local.rot[i],stride.rot[i],moving);
      local.root[2]+=(stride.root[2]-local.root[2])*moving;
    }
    // Only the simulation owns horizontal movement.
    local.root[0]=bind[0][0];local.root[1]=bind[0][1];
    const fall=ease((f.fallPhase||0)*6);
    const yaw=(f.legYaw||0)*g;
    const forward=clamp((f.walkX||0)*c+(f.walkY||0)*s);
    const lean=g*(1-rush)*(.17*forward-.11)-.035*rush;
    const shot=t-(f.firedAt??-10),heavy=f.gunSlot==="r";
    const age=t-(f.emberStart??f.firedAt??-10);
    const fire=ease(age/(heavy?.055:.045))*(1-ease((shot-(heavy?.13:.095))/(heavy?.32:.12)))*(1-fall);
    const kick=heavy?pulse(shot,.095,.115,.42):pulse(shot,.044,.048,.075);
    const summon=pulse(t-(f.cinderAt??-10),.28,.72,1.05)*(1-fall);
    const breath=pulse(t-(f.breath?.start??-10),.09,.39,.69)*(1-fall);
    const inferno=Math.max(0,(f.hero?.firestorm||0)-Math.max(0,t-(f.heroAt??t)));
    const ignite=pulse(7-inferno,.135,.39,.84)*(1-fall);
    const castAge=age;
    const charged=!heavy?pulse(castAge,.044,.235,.47)*(1-fall):0;
    const left=!!f.emberHand;
    // The second funnel is a short left-hand sweep. Leave the legs and
    // the opposite casting hand free while the player is moving or firing.
    const echoAge=t-(f.firestormEchoAt??-10);
    const echo=pulse(echoAge,.09,.22,.59)*(1-fall)*(1-Math.max(breath,summon,heavy?fire:left?charged:0));
    const sweep=ease((echoAge-.08)/.22);
    const power=Math.max(fire,summon,breath,rush*.65,ignite,charged,echo);
    turn(local.rot[0],yaw,0,0);
    turn(local.rot[id.Spine],-yaw*.67,lean+.095*breath,.065*(f.turnLean||0));
    turn(local.rot[id.Spine2],-yaw*.33+.27*fire-.24*summon,
      .12*fire-(heavy?.22:.11)*kick+.23*breath-.14*summon,0);
    turn(local.rot[id.Neck],-.2*fire+.17*summon,-.17+.29*moving-.12*breath+.05*kick,0);
    // Meshy's mage hand peaks at frame 24. Frames 53–62 of Charged
    // are the thrust, 62–86 the release, then the natural withdrawal.
    upperCast(takes.mage_soell_cast,(7-inferno)*60,pulse(7-inferno,.14,.81,1.14)*(1-fall));
    const release=.061;
    const key=castAge<release?53+9*castAge/release:castAge<.235?
      62+24*(castAge-release)/(.235-release):86+22*(castAge-.235)/.235;
    upperCast(takes.Charged_Spell_Cast_1,key,charged,left);
    turn(local.rot[id.Spine2],echo*(.23-.52*sweep),-.12*echo,.08*echo);
    if(fall){
      sample(local,takes.Dead,f.fallPhase,fall,false);
      local.root[0]=bind[0][0];local.root[1]=bind[0][1];
    }
    worldPose(local,parents,offsets,world);
    gesture(arms[1],"lift",echo);
    gesture(arms[1],"throw",sweep*echo);
    gesture(arms[0],"spread",breath);
    gesture(arms[1],"spread",breath);
    gesture(arms[1],"lift",summon);
    if(heavy)gesture(arms[1],"brace",fire);
    if(heavy)gesture(arms[0],"throw",fire);
    let floor=Infinity;
    for(const i of feet)floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    const lift=Math.max(-.045,Math.min(.075,-floor))*(1-fall);
    for(let i=0;i<count;i++){
      world.pos[i][2]+=lift;
      matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    }
    const socket=world.pos[arms[left&&!heavy?1:0].knuckle], [x,y,z]=socket;
    const tip={x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6};
    // Follow each arm's cast envelope independently, including M2's brace.
    const rightHeat=Math.max(heavy?fire:0,breath,rush*.65,ignite,left?.16*charged:charged);
    const leftHeat=Math.max(echo*1.6,heavy?fire:0,summon,breath,rush*.65,ignite,left?charged:.16*charged);
    return {pose,tip,socket,power,rightHeat,leftHeat,inferno,leap:0,raise:0,cut:0};
  };
}
