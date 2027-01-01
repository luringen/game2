import {combat} from "./combat-rules.js";
export const shortLeap=cast=>cast?.slot==="e"&&cast.distance<300;
import {cuts,sampleTrack} from "./titan-combo.js";

// Only time the performance. Travel, cooldowns and damage stay on the server.
const windup={a:.18,s:.16,q:.35,e:.5,r:.65};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
export const clawFinisher=cast=>cast?.claw&&cast.swing===combat.fangCombo.hits-1;
export const windTime=cast=>cast.duration||(clawFinisher(cast)?combat.fangCombo.finishWind:cast.claw?combat.fangCombo.wind:cast.hammer?[.15,.10,.35][cast.swing||0]:0)||windup[cast.slot]||.25;

// A missed swing still charges the pigment. Keep the two-second ramp
// independent of animation cuts, damage, HP and the defensive passive.
export function inkGlow(f,t){
  const ink=f.ghostInk;
  return ink?ease(Math.min(t-ink.start,ink.last+9-t)/2):0;
}
function wakeInk(f,t){
  const ink=f.ghostInk;
  if(!ink||t<ink.last||t>=ink.last+9)f.ghostInk={start:t,last:t};
  else{
    // Reflect the falling ramp onto the rising one without a value jump.
    if(t>ink.last+7)ink.start=t-(ink.last+9-t);
    ink.last=t;
  }
}

// Take, first key, contact key, release key, follow-through, recovery.
const finisher=["Axe_Spin_Attack",1,24.5,39,.15,.39];
// Both breakers land on the same foot plant. Shipbreaker has no travel
// and stretches the take to the longer server wind-up.
const jump=["Basic_Jump",39,71.5,108];
const casts={
  s:["Attack",16,33,47,.16,.51],
  q:["Axe_Spin_Attack",1,29,39,.18,.44],
  e:[...jump,.145,.49],
  r:[...jump,.19,.63]
};
const clawBeat=combat.fangCombo.interval;
// Facing and pose share the contact clock, including short network corrections.
export function reaverFacing(cast,t){
  const age=t-cast.time;
  if(cast.slot==="move")return age<windTime(cast)+.125;
  if(cast.claw&&!clawFinisher(cast))return age<clawBeat*1.26;
  const take=clawFinisher(cast)?casts.q:casts[cast.slot]??finisher;
  return clawOffset(cast,t)<take[5];
}
// Signed time from the strike, shared by the pose and its ground sweep.
export const clawOffset=(cast,t)=>t-(cast.contact??(cast.time+windTime(cast)));
function clawSwing(cast,t,wind){
  const swing=cast.swing||0,right=swing===1,age=t-cast.time,after=clawOffset(cast,t);
  // Carry the follow-through into the opposite paw's wind-up. Only
  // return to the idle pose if no further swing arrives.
  const chain=cast.from?.layers.some(layer=>layer.claw);
  const weight=(chain?1:ease(age/(wind*.54)))*(1-ease((age/clawBeat-.78)/.48));
  if(!weight)return rest;
  // Sample just one forward crossing per take. Hold it over the server
  // tick boundary, then blend out before the return stroke starts.
  const start=right?14:4.5,hit=right?17.73:9.52,end=right?20.5:12;
  const draw=clamp(1+after/wind);
  const release=clamp((after-.018)/(clawBeat*.36));
  const frame=after<0?start+(hit-start)*draw*(1+.32*draw*(1-draw)):
    hit+(end-hit)*release*(1.55-.55*release);
  const cut=ease(1+after/.08)*(1-ease(after/.13));
  return {...rest,layers:[{slot:"a",swing,hammer:true,claw:true,frame,weight}],cut,power:weight*cut};
}
function hammerSwing(cast,age,wind){
  const swing=cast.swing||0,spin=swing===2,after=age-wind;
  // A short pose-only hold on a confirmed contact. Catch up before
  // the next transition without stopping input, movement or the server.
  const held=age-(cast.freezeAt??Infinity),stop=spin?.036:.021;
  if(held>0)age-=Math.min(held,stop)*(1-ease((held-stop)/.057));
  const drawing=swing===0&&!cast.from?.layers.some(l=>l.hammer);
  const weight=(drawing?ease(age/.078):1)*(1-ease((age-(spin?.5:.31))/(spin?.285:.215)));
  if(!weight)return rest;
  const frame=spin?sampleTrack([[0,1],[.09,9],[.193,17],[.275,23],[wind,29],[.425,36],[.5,39]],age)[1]:
    swing*250+Math.min(250,age*1000);
  const cut=spin?ease((age-.05)/.11)*(1-ease((age-.39)/.12)):
    ease(1+after/.082)*(1-ease(after/.113));
  return {...rest,layers:[{slot:"a",swing,hammer:true,cross:!spin,
    name:spin?casts.q[0]:"HammerArc",frame,weight}],
    cut,raise:weight*(1-ease(after/.14)),power:weight*(.27+.73*cut)};
}
// A fresh cast can interrupt
// either reaching for the belt or returning to it, at the exact same pose.
const rest={layers:[],cut:0,raise:0,power:0,hold:0,guard:0};
const drawTime=slot=>slot==="s"?.085:slot==="a"?.126:.112;
function swordHold(cast,age,wind){
  const initial=cast.hold??0;
  if(cast.slot==="a"||cast.slot==="s"||cast.slot==="r"){
    // Give the last recovery (.34 + .52) a short grace for held M1.
    const end=cast.slot==="a"?(cast.swing===3?.94:.68):wind+.58;
    return clamp(initial+age/drawTime(cast.slot))*(1-clamp((age-end)/.23));
  }
  return initial*(1-clamp(age/.16));
}
function action(cast,t){
  if(!cast||t<cast.time)return rest;
  // Only the motion layer uses Q. The attack and its hit stay on slot A.
  const spin=clawFinisher(cast),slot=spin?"q":cast.slot,wind=windTime(cast);
  const after=spin?clawOffset(cast,t):t-cast.time-wind,age=spin?wind+after:t-cast.time;
  if(slot==="a"&&cast.claw)return clawSwing(cast,t,wind);
  if(slot==="a"&&cast.hammer)return hammerSwing(cast,age,wind);
  const hold=swordHold(cast,age,wind);
  const guard=slot==="a"?ease((hold-.4)/.6):0;
  if(age===0)return {...rest,hold,guard:cast.guard??guard};
  if(slot==="move"){
    const weight=ease(age/.067)*(1-ease(after/.125));
    if(!weight)return rest;
    return {...rest,hold,power:weight,layers:[{name:"Run_03",slot,weight,phase:age*5.7}]};
  }
  const i=cast.swing||0;
  if(slot==="a"&&i<3){
    const weight=ease(age/.081)*(1-ease((after-.108)/.26));
    if(!weight)return hold?{...rest,hold,guard}:rest;
    const frame=after<=0?180*age/wind:180+after*1000;
    const cut=ease((frame-97)/71)*(1-ease((frame-194)/89));
    const hand=[-1,1,0][i];
    return {layers:[{name:cuts[i].name,frame,slot,swing:i,weight,hand}],cut,hold,guard,
      raise:weight*(1-ease(after/.26)),power:weight*(.25+.75*cut)};
  }
  const [name,start,hit,finish,follow,recovery]=casts[slot]||finisher;
  if(after>=recovery)return hold?{...rest,hold,guard}:rest;
  const clock=shortLeap(cast)?"r":slot;
  const reach=clock==="a"||clock==="s"||clock==="r"?Math.max(0,.4-(cast.hold||0))*drawTime(clock):0;
  const draw=spin?.08:Math.min(wind*.82,.15);
  const weight=ease((age-reach)/(draw-reach))*(1-ease((after-follow)/(recovery-follow)));
  // Match key velocity on both sides of contact, then ease through the
  // follow-through while fading back to the continuing distance clock.
  const rate=(hit-start)/wind;
  const frame=after<=0?start+rate*age:hit-(finish-hit)*Math.expm1(-after*rate/(finish-hit));
  const cut=ease(1+after/Math.min(.11,wind*.5))*(1-ease(after/(Math.min(follow,.14)+.035)));
  return {layers:[{name,frame,slot,swing:i,weight,hand:0}],cut,hold,guard,
    raise:weight*(1-ease(after/.25)),power:weight*(.34+.66*cut)};
}

// Keep only the landing clock if the next attack starts during recovery.
export const leapRecovery=.165;
export function beginReaverCast(f,cast){
  const last=f.riftCast;
  if(last?.slot==="e"&&cast.time-(last.contact??last.time+windTime(last))<leapRecovery)
    cast.landing={slot:"e",time:last.time,duration:last.duration,distance:last.distance,contact:last.contact};
  if(cast.hammer&&cast.slot==="a")wakeInk(f,cast.time);
  if(f.riftCast){
    const from=reaverMotion(f,cast.time);
    cast.hold=from.hold;
    cast.guard=from.guard;
    if(from.layers.length||from.hold)cast.from=from;
  }
  f.riftCast=cast;
}

// On interruption retain only the sampled layers, never a chain of casts.
export function reaverMotion(f,t){
  const cast=f.riftCast,old=cast?.from,now=action(cast,t);
  if(!old)return now;
  const blendTime=cast.claw?Math.min(.09,windTime(cast)*.55):
    cast.hammer?(cast.swing===1?.036:.071):Math.min(.09,windTime(cast)*.6);
  const u=ease((t-cast.time)/blendTime);
  if(!u)return old;
  if(u===1)return now;
  const out={layers:old.layers.map(l=>({...l,weight:l.weight*(1-u)}))
    .concat(now.layers.map(l=>({...l,weight:l.weight*u}))).filter(l=>l.weight>.00001)};
  out.hold=now.hold;
  for(const key of ["cut","raise","power","guard"])out[key]=old[key]+(now[key]-old[key])*u;
  return out;
}
