// The server still owns contact, movement, damage and recovery. The axe is
// a single rigid joint. A short hold between hits lets a combo start from
// guard instead of redrawing the axe for each contact.
const windup={a:.18,s:.13,q:.35,e:.5,r:.65};
const mix=(a,b,u)=>a+(b-a)*u;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
export const windTime=cast=>cast.duration||windup[cast.slot]||.25;
const liftTime=wind=>wind-Math.min(.155,wind*.395);

// Ground motion is in map units, but the rig foreshortens depth by .484.
// Invert that projection before posing a boot. A linear contact interval
// transitions into a rounded toe-off, a passing swing and a heel strike.
const tau=2*Math.PI;
export const cycleLength=run=>118+57*run;
export function bootPath(sign,phase,c,s,x,y,gait,run,scale){
  const angle=Math.atan2(-sign*Math.sin(phase),-sign*Math.cos(phase));
  const across=x*s-y*c;
  const advance=cycleLength(run)/(tau*scale);
  const lateral=(x*s-y*c/.484)*advance;
  const fore=-(x*c+y*s/.484)*advance;
  const width=.259-.084*gait+.116*Math.abs(across);
  // Limit travel before pushing off, especially on a lateral crossover.
  const stance=Math.min(1.19,(width-.088)/(Math.abs(lateral)+.0001),(.26+.085*run)/(Math.abs(fore)+.0001));
  const slack=Math.abs(angle)-stance;
  const rounding=Math.min(.38,stance*.65);
  let progress=angle;
  if(slack>0){
    const extension=slack<rounding?stance+slack*(1-.5*slack/rounding):
      (stance+rounding*.5)*Math.cos(.5*Math.PI*(slack-rounding)/(Math.PI-stance-rounding));
    progress=Math.sign(angle)*extension;
  }
  // The heel folds up early after push-off, the knee passes underneath
  // the hips, then the boot reaches ahead and flattens before contact.
  // A strafe can shorten the horizontal plant, but never turn both legs
  // into a simultaneous high kick. Compress onto the leading foot first.
  const off=Math.max(stance,1.17),touchdown=tau-1.34;
  const air=clamp(((angle<0?angle+tau:angle)-off)/(touchdown-off));
  const heel=pulse(air,0,.365,1);
  const toe=pulse(air,0,.24,.68),land=pulse(air,.58,.82,1);
  const lift=gait*(heel*(.104+.132*run)+toe*.052+land*.016);
  const roll=gait*((.34+.41*run)*toe-.24*land);
  return {x:sign*width-lateral*progress,y:-fore*progress+.063*(1-sign)*(1-gait),
    lift,roll,
    contact:slack<=0};
}

// Track contact in world space between simulation updates, never during
// rendering. Release a plant early on sharp turns, stops or a dash.
export function updateFootwork(f,dt,scale){
  const s=Math.sin(f.visualAim),c=Math.cos(f.visualAim);
  const feet=f.reaverFeet??=[{},{}];
  for(let i=0;i<2;i++){
    const sign=i?1:-1,foot=feet[i];
    const step=bootPath(sign,f.stride,c,s,f.footX,f.footY,f.gait,f.runWeight,scale);
    const anchor=step.contact&&f.gait>.75&&!f.leap&&!f.airborne&&!f.dodgeT;
    if(foot.planted){
      const dx=(foot.worldX-f.x)/scale,dy=(foot.worldY-f.y)/(.484*scale);
      const ox=s*dx-c*dy-step.x,oy=-c*dx-s*dy-step.y;
      if(anchor&&Math.hypot(ox,oy)<.105&&sign*(step.x+ox)>.058){
        foot.ox=ox;foot.oy=oy;
      }else foot.planted=false;
    }
    if(!foot.planted){
      const decay=Math.exp(-dt*30);
      foot.ox=(foot.ox||0)*decay;foot.oy=(foot.oy||0)*decay;
      // When strafe input reverses at full extension the swinging leg
      // needs time to cross back through neutral before it can plant.
      if(foot.x!=null){
        const dx=step.x+foot.ox-foot.x,dy=step.y+foot.oy-foot.y;
        const distance=Math.hypot(dx,dy),travel=dt*11;
        if(distance>travel){
          foot.ox-=dx*(1-travel/distance);
          foot.oy-=dy*(1-travel/distance);
        }
      }
      if(anchor){
        const x=step.x+foot.ox,y=step.y+foot.oy;
        foot.worldX=f.x+scale*(s*x-c*y);
        foot.worldY=f.y-.484*scale*(c*x+s*y);
        foot.planted=true;
      }
    }
    foot.x=step.x+foot.ox;foot.y=step.y+foot.oy;
    foot.lift=step.lift;foot.roll=step.roll;
  }
}

// The haft is straight from -.60 to +.10 in the packed Reaver mesh.
// The lower grip sits just above the ferrule, even on the back. Mount
// the hilt by the right hip where the drawing hand can reach it.
export const rack=[-.378,.225,.083,Math.PI/2,.425,0];
export const supportGrip=.262;
// Right palm, shaft yaw, elevation and roll in body space.
const guard=[-.206,-.393,.122,.69,.36,-.18];
const shoulder=[-.46,-.20,.57,1.22,1.09,-.08];
const chop=[
  [[-.38,-.16,.735,-.31,1.19,-.32],[-.18,-.78,.26,-.04,.02,-.27],[.12,-.64,.08,.56,-.32,-.08]],
  [[.09,-.51,.64,.97,.85,.48],[-.18,-.78,.26,.09,-.03,.22],[-.60,-.41,.03,-.83,-.25,.04]],
  [[-.12,-.31,.815,.18,1.38,-.14],[-.07,-.64,.15,.06,-.13,-.03],[-.08,-.53,.1,.11,-.31,0]],
  // Two-handed finisher: load above the right shoulder and cut across
  // the centre line, carrying the axe low past the opposite hip.
  [[-.32,-.23,.84,-.93,1.27,-.55],[-.14,-.74,.22,.02,-.04,-.33],[.14,-.46,.025,1.04,-.36,-.11]]
];
const hook=[[-.62,-.13,.14,-1.09,-.38,-.55],[-.16,-.76,.39,.02,.24,-.38],[.06,-.57,.79,.53,.94,-.23]];
const wave=[[-.17,-.37,.46,.91,.64,.65],[-.13,-.77,.37,.04,.03,.6],[-.48,-.51,.3,-.81,-.15,.43]];

function sample(cast,t){
  const age=t-(cast?.time??-10),slot=cast?.slot;
  const wind=cast?windTime(cast):.25;
  const dash=slot==="move";
  const charge=dash?ease(age/.055)*(1-ease((age-wind+.045)/.17)):0;
  const heavy=slot==="e"||slot==="r";
  const elapsed=age-wind;
  const motion={draw:0,strike:charge,twist:-.24*charge,charge,
    raise:0,tuck:.42*charge,leap:0,land:0,cut:0,grasp:0,free:0,brace:0,drive:0,step:0,axe:rack};
  if(!cast||dash||age<=0||elapsed>=.96)return motion;
  const variant=slot==="a"?cast.swing||0:heavy?2:0;
  const finish=variant===3;
  const [high,contact,low]=slot==="s"?wave:slot==="q"?hook:chop[variant];
  const sign=variant===1?-1:1;
  const lift=liftTime(wind);
  const reach=Math.min(.115,lift*.41);
  const follow=finish?.132:heavy?.101:.081;
  const recover=finish?.412:heavy?.33:.242;
  const release=finish?.48:.37;
  const take=ease(age/reach);
  const free=ease((age-reach)/(lift-reach));
  const lower=ease((elapsed-follow)/(recover-follow));
  const sheathe=ease((elapsed-release-.19)/.16);
  motion.grasp=take*(1-ease((elapsed-release-.35)/.13));
  motion.free=free*(1-sheathe);
  motion.draw=ease(age/lift)*(1-ease((age-lift)/(wind-lift)));
  motion.strike=ease((age-lift)/(wind-lift+.024))*(1-lower);
  motion.twist=sign*((finish?-.89:variant===2?-.25:-.64)*motion.draw+(finish?.82:variant===2?.22:.60)*motion.strike);
  motion.raise=slot==="q"?pulse(elapsed,-.07,follow,recover):motion.draw;
  const support=finish?take:variant===2?free:lower;
  motion.brace=support*(1-ease((elapsed-release)/.155));
  motion.tuck=.53*pulse(age,0,lift,wind)+pulse(elapsed,-.049,.056,recover);
  motion.leap=slot==="e"?pulse(age,0,wind*.48,wind):0;
  motion.land=slot==="e"?pulse(elapsed,-.05,.05,.29):0;
  motion.cut=pulse(elapsed,lift-wind,0,follow+.038);
  motion.drive=pulse(elapsed,lift-wind-.044,.015,recover+.054);
  motion.step=pulse(elapsed,lift-wind-.046,-.016,recover+.09);
  if(finish){
    motion.tuck+=.44*motion.draw+.42*motion.strike;
    motion.drive*=1.33;
  }

  // Piecewise Hermite swing. Carry a nonzero angular velocity through
  // contact, then let the weight settle before moving back into guard.
  const before=elapsed<=0,span=before?wind-lift:follow;
  const u=clamp(before?1+elapsed/span:elapsed/span),k=ease(u);
  const grip=high.map((v,j)=>{
    const start=before?v:contact[j],end=before?contact[j]:low[j];
    const speed=(low[j]-v)/(wind-lift+follow);
    const arc=mix(start,end,k)+speed*span*u*(1-u)*(before?-u:1-u);
    const held=mix(arc,guard[j],lower);
    return mix(held,shoulder[j],ease((elapsed-release)/.19));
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
    if(f.riftCast.swing===3)now.brace=Math.max(old.brace,now.brace);
  }
  const u=ease(age/blend);
  for(const key in now)if(key!=="axe")now[key]=mix(old[key],now[key],u);
  now.axe=now.axe.map((v,j)=>mix(old.axe[j],v,u));
  return now;
}
