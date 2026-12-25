// Time the original 30 Hz performances against server contact events.
// The movement solver alone owns travel, cooldowns and damage.
const windup={a:.18,s:.13,q:.35,e:.5,r:.65};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
export const windTime=cast=>cast.duration||windup[cast.slot]||.25;

const combo="Triple_Combo_Attack",spin="Axe_Spin_Attack";
// Take, first key, contact key, release key, follow-through, recovery.
const strikes=[
  [combo,9,21.8,25,.07,.29],
  [combo,37,46.25,50,.075,.3],
  [combo,60,66.7,72,.084,.31],
  ["Attack",9,33,42,.16,.50]
];
// Both breakers land on the same foot plant. Shipbreaker has no travel
// and stretches the take to the longer server wind-up.
const jump=["Basic_Jump",39,71.5,108];
const casts={
  s:["Attack",24,33,39,.09,.31],
  q:[spin,1,29,39,.18,.44],
  e:[...jump,.145,.49],
  r:[...jump,.19,.63]
};
const rest={layers:[],cut:0,raise:0,power:0};
function action(cast,t){
  if(!cast||t<=cast.time)return rest;
  const age=t-cast.time,wind=windTime(cast),after=age-wind,slot=cast.slot;
  if(slot==="move"){
    const weight=ease(age/.067)*(1-ease(after/.125));
    if(!weight)return rest;
    return {...rest,power:weight,layers:[{name:"Run_03",slot,weight}]};
  }
  const i=cast.swing||0;
  const [name,start,hit,finish,follow,recovery]=casts[slot]||strikes[i];
  if(after>=recovery)return rest;
  const draw=slot==="a"&&i===0 ? .169 : Math.min(wind*(slot==="s" ? .99 : .83),.15);
  const weight=ease(age/draw)*(1-ease((after-follow)/(recovery-follow)));
  // Match key velocity on both sides of contact, then ease through the
  // follow-through while fading back to the continuing distance clock.
  const rate=(hit-start)/wind;
  const frame=after<=0?start+rate*age:hit-(finish-hit)*Math.expm1(-after*rate/(finish-hit));
  const cut=ease(1+after/Math.min(.11,wind*.5))*(1-ease(after/(Math.min(follow,.14)+.035)));
  // Titan leads left on the first and third cuts, right on the others.
  const authored=i%2?-1:1;
  const hand=slot==="a"?(cast.hand??authored):0;
  return {layers:[{name,frame,slot,swing:i,weight,hand,mirror:hand===-authored}],cut,
    raise:weight*(1-ease(after/.25)),power:weight*(.34+.66*cut)};
}

export function beginReaverCast(f,cast){
  if(cast.slot==="a"){
    // Servers already running before the hand field was added still
    // broadcast each accepted swing, including misses and combo resets.
    cast.hand??=f.lastRiftHand?-f.lastRiftHand:cast.swing%2?-1:1;
    f.lastRiftHand=cast.hand;
  }
  if(f.riftCast)cast.from=reaverMotion(f,cast.time);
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
  for(const key of ["cut","raise","power"])out[key]=old[key]+(now[key]-old[key])*u;
  return out;
}
