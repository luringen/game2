import {cuts,sampleTrack} from "./titan-combo.js";

// Only time the performance. Travel, cooldowns and damage stay on the server.
const windup={a:.18,s:.13,q:.35,e:.5,r:.65};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
export const windTime=cast=>cast.duration||(cast.hammer?1.2:0)||windup[cast.slot]||.25;

// Take, first key, contact key, release key, follow-through, recovery.
const finisher=["Axe_Spin_Attack",1,24.5,39,.15,.39];
// Both breakers land on the same foot plant. Shipbreaker has no travel
// and stretches the take to the longer server wind-up.
const jump=["Basic_Jump",39,71.5,108];
const casts={
  s:["Attack",24,33,39,.09,.31],
  q:["Axe_Spin_Attack",1,29,39,.18,.44],
  e:[...jump,.145,.49],
  r:[...jump,.19,.63]
};
// Time-warp the Titan's overhead take. Ease into the high bind, then
// accelerate through frame 33. Contact is anchored to the server clock.
const liftKeys=[[0,9],[.22,11],[.54,17],[.87,23],[.98,24.5],[1.09,27],[1.2,33],
  [1.26,36],[1.39,38],[1.61,40],[2,42]];
function hammerSwing(age,wind){
  const after=age-wind,clock=after<=0?1.2*age/wind:1.2+after;
  const weight=ease(age/.32)*(1-ease((clock-1.54)/.46));
  if(!weight)return rest;
  const frame=sampleTrack(liftKeys,clock)[1];
  const cut=ease((clock-1.01)/.18)*(1-ease(after/.24));
  return {...rest,layers:[{slot:"a",hammer:true,name:"Attack",frame,weight}],
    cut,raise:weight*(1-ease(after/.25)),power:weight*(.22+.78*cut)};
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
  const age=t-cast.time,wind=windTime(cast),after=age-wind,slot=cast.slot;
  if(slot==="a"&&cast.hammer)return hammerSwing(age,wind);
  const hold=swordHold(cast,age,wind);
  const guard=slot==="a"?ease((hold-.4)/.6):0;
  if(age===0)return {...rest,hold,guard:cast.guard??guard};
  if(slot==="move"){
    const weight=ease(age/.067)*(1-ease(after/.125));
    if(!weight)return rest;
    return {...rest,hold,power:weight,layers:[{name:"Run_03",slot,weight}]};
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
  const reach=slot==="a"||slot==="s"||slot==="r"?Math.max(0,.4-(cast.hold||0))*drawTime(slot):0;
  const draw=Math.min(wind*.82,.15);
  const weight=ease((age-reach)/(draw-reach))*(1-ease((after-follow)/(recovery-follow)));
  // Match key velocity on both sides of contact, then ease through the
  // follow-through while fading back to the continuing distance clock.
  const rate=(hit-start)/wind;
  const frame=after<=0?start+rate*age:hit-(finish-hit)*Math.expm1(-after*rate/(finish-hit));
  const cut=ease(1+after/Math.min(.11,wind*.5))*(1-ease(after/(Math.min(follow,.14)+.035)));
  return {layers:[{name,frame,slot,swing:i,weight,hand:0}],cut,hold,guard,
    raise:weight*(1-ease(after/.25)),power:weight*(.34+.66*cut)};
}

export function beginReaverCast(f,cast){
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
  const u=ease((t-cast.time)/Math.min(.09,windTime(cast)*.6));
  if(!u)return old;
  if(u===1)return now;
  const out={layers:old.layers.map(l=>({...l,weight:l.weight*(1-u)}))
    .concat(now.layers.map(l=>({...l,weight:l.weight*u}))).filter(l=>l.weight>.00001)};
  out.hold=now.hold;
  for(const key of ["cut","raise","power","guard"])out[key]=old[key]+(now[key]-old[key])*u;
  return out;
}
