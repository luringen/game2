// Time the original 30 Hz performances against server contact events.
// The movement solver alone owns travel, cooldowns and damage.
const windup={a:.18,s:.13,q:.35,e:.5,r:.65};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
export const windTime=cast=>cast.duration||windup[cast.slot]||.25;

const combo="Weapon_Combo_2",spin="Axe_Spin_Attack";
// Take, first key, contact key, release key, follow-through, recovery.
const upheaval=[spin,1,29,39,.18,.44];
const strikes=[
  [combo,24,33.6,39,.065,.30],
  [combo,52,59.15,64,.072,.30],
  [combo,84.5,92.75,99,.085,.31],
  [spin,1,24.5,39,.15,.39]
];
// Both breakers land on the same foot plant. Shipbreaker has no travel
// and stretches the take to the longer server wind-up.
const jump=["Basic_Jump",39,71.5,108];
const casts={
  s:["Attack",24,33,39,.09,.31],
  q:upheaval,
  e:[...jump,.145,.49],
  r:[...jump,.19,.63]
};
// Match the server's .68 s chain window. A fresh cast can interrupt
// either reaching for the belt or returning to it, at the exact same pose.
const rest={layers:[],cut:0,raise:0,power:0,hold:0};
function swordHold(cast,age,wind){
  const initial=cast.hold??0;
  if(cast.slot==="a"||cast.slot==="s"||cast.slot==="r"){
    // Give the last recovery (.34 + .52) a short grace for held M1.
    const end=cast.slot==="a"?(cast.swing===3?.94:.68):wind+.58;
    const reach=cast.slot==="s"?.085:.112;
    return clamp(initial+age/reach)*(1-clamp((age-end)/.23));
  }
  return initial*(1-clamp(age/.16));
}
function action(cast,t){
  if(!cast||t<cast.time)return rest;
  if(t===cast.time)return cast.hold?{...rest,hold:cast.hold}:rest;
  const age=t-cast.time,wind=windTime(cast),after=age-wind,slot=cast.slot;
  const hold=swordHold(cast,age,wind);
  if(slot==="move"){
    const weight=ease(age/.067)*(1-ease(after/.125));
    if(!weight)return rest;
    return {...rest,hold,power:weight,layers:[{name:"Run_03",slot,weight}]};
  }
  const i=cast.swing||0;
  const [name,start,hit,finish,follow,recovery]=casts[slot]||strikes[i];
  if(after>=recovery)return hold?{...rest,hold}:rest;
  const reach=slot==="a"||slot==="s"||slot==="r"?Math.max(0,.4-(cast.hold||0))*(slot==="s"?.085:.112):0;
  const draw=Math.min(wind*.82,.15);
  const weight=ease((age-reach)/(draw-reach))*(1-ease((after-follow)/(recovery-follow)));
  // Match key velocity on both sides of contact, then ease through the
  // follow-through while fading back to the continuing distance clock.
  const rate=(hit-start)/wind;
  const frame=after<=0?start+rate*age:hit-(finish-hit)*Math.expm1(-after*rate/(finish-hit));
  const cut=ease(1+after/Math.min(.11,wind*.5))*(1-ease(after/(Math.min(follow,.14)+.035)));
  // The sequence, including a reset after a pause, always starts on the right.
  const hand=slot==="a"?[-1,1,0,0][i]:0;
  return {layers:[{name,frame,slot,swing:i,weight,hand}],cut,hold,
    raise:weight*(1-ease(after/.25)),power:weight*(.34+.66*cut)};
}

export function beginReaverCast(f,cast){
  if(f.riftCast){
    const from=reaverMotion(f,cast.time);
    cast.hold=from.hold;
    if(from.layers.length)cast.from=from;
  }
  f.riftCast=cast;
}

// On interruption retain only the sampled layers, never a chain of casts.
export function reaverMotion(f,t){
  const cast=f.riftCast,old=cast?.from,now=action(cast,t);
  if(!old?.layers.length)return now;
  const u=ease((t-cast.time)/Math.min(.09,windTime(cast)*.6));
  if(!u)return old;
  if(u===1)return now;
  const out={layers:old.layers.map(l=>({...l,weight:l.weight*(1-u)}))
    .concat(now.layers.map(l=>({...l,weight:l.weight*u}))).filter(l=>l.weight>.00001)};
  out.hold=now.hold;
  for(const key of ["cut","raise","power"])out[key]=old[key]+(now[key]-old[key])*u;
  return out;
}
