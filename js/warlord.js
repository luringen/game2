// Time the original 30 Hz performances against server contact events.
// The movement solver alone owns travel, cooldowns and damage.
const windup={a:.18,s:.13,q:.35,e:.5,r:.65};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
export const windTime=cast=>cast.duration||windup[cast.slot]||.25;

const combo="Triple_Combo_Attack",spin="Axe_Spin_Attack";
// Take, first key, contact key, release key, follow-through, recovery.
// Mirror the source on the second strike so the other hand leads.
const strikes=[
  [combo,9,21.8,25,.07,.29],
  [combo,37,46.25,50,.075,.3,true],
  [combo,60,66.7,72,.084,.31],
  [spin,2,29.65,42,.195,.5]
];
const casts={
  s:[combo,38,46.35,49,.09,.31],
  q:[spin,1,29,44,.205,.44,true],
  e:["Basic_Jump",43,72,110,.37,.53],
  r:[spin,0,29.5,55,.34,.58]
};

const rest={layers:[],right:0,left:0,raise:0,power:0};
function action(cast,t){
  if(!cast||t<=cast.time)return rest;
  const age=t-cast.time,wind=windTime(cast),after=age-wind,slot=cast.slot;
  if(slot==="move"){
    const weight=ease(age/.067)*(1-ease(after/.125));
    if(!weight)return rest;
    return {...rest,power:weight,layers:[{name:"run_fast_10_inplace",frame:age*34,weight,dash:true}]};
  }
  const i=cast.swing||0;
  const [name,start,hit,finish,follow,recovery,mirror]=casts[slot]||strikes[i];
  if(after>=recovery)return rest;
  const weight=ease(age/Math.min(wind*.72,.15))*(1-ease((after-follow)/(recovery-follow)));
  // Match key velocity on both sides of contact, then ease through the
  // follow-through while fading back to the continuing distance clock.
  const rate=(hit-start)/wind;
  const frame=after<=0?start+rate*age:hit-(finish-hit)*Math.expm1(-after*rate/(finish-hit));
  const cut=ease(1+after/Math.min(.11,wind*.5))*(1-ease(after/(Math.min(follow,.14)+.035)));
  const single=slot==="a"&&i<3;
  return {layers:[{name,frame,mirror,weight}],right:single&&i===1?0:cut,left:single&&i!==1?0:cut,
    raise:weight*(1-ease(after/.25)),power:weight*(.34+.66*cut)};
}

export function beginReaverCast(f,cast){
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
  for(const key of ["left","right","raise","power"])out[key]=old[key]+(now[key]-old[key])*u;
  return out;
}
