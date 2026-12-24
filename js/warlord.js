// The server still owns contact, movement, damage and recovery. The axe is
// a single rigid joint. A short hold between hits lets a combo start from
// guard instead of redrawing the axe for each contact.
const windup={a:.18,s:.13,q:.35,e:.5,r:.65};
const mix=(a,b,u)=>a+(b-a)*u;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
const windTime=cast=>cast.duration||windup[cast.slot]||.25;
const liftTime=wind=>wind-Math.min(.155,wind*.395);

// Hand target in body space, shaft yaw, elevation, edge roll. The roll
// carries the cutting face through the arc instead of turning it edge-on.
export const rack=[-.21,.29,.26,-Math.PI/2,.52,0];
const guard=[-.46,-.32,.19,-.68,.37,-.29];
const shoulder=[-.53,-.01,.70,-1.36,.97,-.12];
const chop=[
  [[-.50,-.14,.77,-.94,1.21,-.51],[-.18,-.78,.26,-.04,.02,-.27],[.12,-.64,.08,.56,-.32,-.08]],
  [[.09,-.51,.64,.97,.85,.48],[-.18,-.78,.26,.09,-.03,.22],[-.60,-.41,.03,-.83,-.25,.04]],
  [[-.22,-.24,.94,-.16,1.43,-.14],[-.12,-.82,.11,0,-.17,-.03],[-.08,-.63,.069,.08,-.348,0]]
];
const hook=[[-.62,-.13,.14,-1.09,-.38,-.55],[-.16,-.76,.39,.02,.24,-.38],[.06,-.57,.79,.53,.94,-.23]];
const wave=[[-.56,-.06,.53,-1.08,.54,-.74],[-.13,-.77,.37,-.04,.03,-.6],[.14,-.61,.3,.81,-.15,-.43]];

function sample(cast,t){
  const age=t-(cast?.time??-10),slot=cast?.slot;
  const wind=cast?windTime(cast):.25;
  const dash=slot==="move";
  const charge=dash?ease(age/.055)*(1-ease((age-wind+.045)/.17)):0;
  const heavy=slot==="e"||slot==="r";
  const elapsed=age-wind;
  const motion={draw:0,strike:charge,twist:-.24*charge,charge,
    raise:0,tuck:.42*charge,leap:0,land:0,cut:0,grasp:0,free:0,brace:0,drive:0,step:0,axe:rack};
  if(!cast||dash||age<=0||elapsed>=.85)return motion;
  const variant=slot==="a"?cast.swing||0:heavy?2:0;
  const [high,contact,low]=slot==="s"?wave:slot==="q"?hook:chop[variant];
  const sign=variant===1?-1:1;
  const lift=liftTime(wind);
  const reach=Math.min(.115,lift*.41);
  const follow=heavy?.101:.081;
  const recover=heavy?.33:.242;
  const take=ease(age/reach);
  const free=ease((age-reach)/(lift-reach));
  const lower=ease((elapsed-follow)/(recover-follow));
  const sheathe=ease((elapsed-.56)/.16);
  motion.grasp=take*(1-ease((elapsed-.72)/.13));
  motion.free=free*(1-sheathe);
  motion.draw=ease(age/lift)*(1-ease((age-lift)/(wind-lift)));
  motion.strike=ease((age-lift)/(wind-lift+.024))*(1-lower);
  motion.twist=sign*((variant===2?-.25:-.64)*motion.draw+(variant===2?.22:.60)*motion.strike);
  motion.raise=slot==="q"?pulse(elapsed,-.07,follow,recover):motion.draw;
  motion.brace=variant===2?free*(1-lower):0;
  motion.tuck=.53*pulse(age,0,lift,wind)+pulse(elapsed,-.049,.056,recover);
  motion.leap=slot==="e"?pulse(age,0,wind*.48,wind):0;
  motion.land=slot==="e"?pulse(elapsed,-.05,.05,.29):0;
  motion.cut=pulse(elapsed,lift-wind,0,follow+.038);
  motion.drive=pulse(elapsed,lift-wind-.044,.015,recover+.054);
  motion.step=pulse(elapsed,lift-wind-.046,-.016,recover+.09);

  // Piecewise Hermite swing. Carry a nonzero angular velocity through
  // contact, then let the weight settle before moving back into guard.
  const before=elapsed<=0,span=before?wind-lift:follow;
  const u=clamp(before?1+elapsed/span:elapsed/span),k=ease(u);
  const grip=high.map((v,j)=>{
    const start=before?v:contact[j],end=before?contact[j]:low[j];
    const speed=(low[j]-v)/(wind-lift+follow);
    const arc=mix(start,end,k)+speed*span*u*(1-u)*(before?-u:1-u);
    const held=mix(arc,guard[j],lower);
    return mix(held,shoulder[j],ease((elapsed-.37)/.19));
  });
  motion.axe=grip;
  return motion;
}

export function reaverMotion(f,t){
  const now=sample(f.riftCast,t);
  const age=t-(f.riftCast?.time??-10);
  if(!f.previousStrike||!f.riftCast)return now;
  // Carry the held grip into the next wind-up, even for the longer
  // overhead attacks. Never restart a draw mid-combo.
  const blend=f.riftCast.slot==="move"?.105:liftTime(windTime(f.riftCast));
  if(age>=blend)return now;
  const old=sample(f.previousStrike,f.riftCast.time);
  if(!old.grasp&&!old.charge&&!old.strike)return now;
  if(f.riftCast.slot!=="move"){
    now.grasp=Math.max(old.grasp,now.grasp);
    now.free=Math.max(old.free,now.free);
  }
  const u=ease(age/blend);
  for(const key in now)if(key!=="axe")now[key]=mix(old[key],now[key],u);
  now.axe=now.axe.map((v,j)=>mix(old.axe[j],v,u));
  return now;
}
