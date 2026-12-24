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

// The deck and the animated model use different projections. Shorten the
// stride along the foreshortened axis and for sidesteps, where crossing
// the legs would otherwise force an early release. One cycle = two steps.
const tau=2*Math.PI,depth=.484;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function cycleLength(run,x,y,c,s){
  const side=x*s-y*c;
  return (119+56*run)*(1-.18*y*y)*(1-.14*side*side);
}

export function bootPath(sign,phase,c,s,x,y,gait,run,scale){
  const angle=wrap(phase-(sign>0?Math.PI:0));
  const across=x*s-y*c;
  const advance=cycleLength(run,x,y,c,s)/(tau*scale);
  const lateral=(x*s-y*c/depth)*advance,fore=-(x*c+y*s/depth)*advance;
  const width=.259-.085*gait+.136*Math.abs(across);
  const stance=Math.min(1.34-.18*run,(width-.105)/(Math.abs(lateral)+.0001),
    (.258+.097*run)/(Math.abs(fore)+.0001));
  const slack=Math.abs(angle)-stance;
  // Match deck velocity at both ends of stance. Curve the passing leg
  // through a backswing, under the hips, then reach for the next strike.
  const rounding=Math.min(.39,stance*.52);
  let progress=angle;
  if(slack>0){
    const extension=slack<rounding?stance+slack*(1-.5*slack/rounding):
      (stance+rounding*.5)*Math.cos(.5*Math.PI*(slack-rounding)/(Math.PI-stance-rounding));
    progress=Math.sign(angle)*extension;
  }
  // Start unloading the boot at the actual end of its support interval.
  // Shallow skim during weight transfer, deep knee fold in recovery.
  const swing=angle<0?angle+tau:angle;
  const transfer=ease(slack/Math.min(.26,Math.PI/2-stance));
  const air=clamp((swing-Math.PI/2)/Math.PI);
  const fold=pulse(air,0,.33,.94),catchHeel=pulse(air,.5,.81,1);
  const pitch=mix(.042,-.059,ease((air-.4)/.34));
  const roll=gait*(transfer*pitch+(.31+.33*run)*fold-.21*catchHeel);
  // Ghoststep's toe and heel sit .254 ahead / .118 behind the ankle,
  // .164 below it. Lift around the supporting edge, never into the deck.
  const clearance=(roll>0?.254:-.118)*Math.sin(roll)-.164*(1-Math.cos(roll));
  const lift=clearance+gait*(.017*transfer+(.065+.083*run)*pulse(air,0,.44,1));
  return {x:sign*width-lateral*progress+sign*.026*fold*gait,
    y:-fore*progress+.063*(1-sign)*(1-gait)+.045*fold*gait,
    lift,roll,yaw:-sign*.067+.31*across,contact:slack<=0};
}

// Small aim corrections shouldn't rotate both soles underneath a standing
// character. Step the inside foot first and let the other follow. Allow a
// pivot on very fast turns rather than twisting a knee beyond its reach.
function pivotFoot(foot,sign,dt,heading,turn){
  const stop=foot.stop;
  stop.facing??=heading;
  const delta=heading-stop.facing;
  if(stop.stepping||Math.abs(delta)>(sign*delta>0?.19:.42))
    stop.stepping=(stop.stepping||0)+dt/mix(.136,.076,Math.abs(turn));
  const phase=ease(stop.stepping||0);
  const a=Math.max(-.49,Math.min(.49,delta))*(1-phase);
  const x=sign*.259,y=(1-sign)*.063;
  foot.x=Math.cos(a)*x-Math.sin(a)*y;
  foot.y=Math.sin(a)*x+Math.cos(a)*y;
  foot.yaw=a-sign*.067;
  foot.lift=.057*4*phase*(1-phase);
  foot.roll=0;
  if(phase===1){
    stop.facing=heading;
    stop.stepping=0;
  }
}

// Close the stride in two beats on release. The support leg stays under
// the centre of mass while the free foot returns first. The distance
// clock stays frozen here, including when a stop interrupts a swing.
function settleFoot(foot,sign,dt,heading,turnLean,support){
  if(!foot.stop){
    foot.stop={x:foot.x,y:foot.y,yaw:foot.yaw,lift:foot.lift,roll:foot.roll,
      heading,age:support?-.125:0};
    foot.planted=foot.contact=false;
    foot.turn=foot.offsetX=foot.offsetY=0;
  }
  const stop=foot.stop;
  stop.age+=dt;
  if(stop.age>=.125)return pivotFoot(foot,sign,dt,heading,turnLean);
  const u=ease(stop.age/.125),turn=heading-stop.heading;
  const a=Math.max(-.35,Math.min(.35,turn)),c=Math.cos(a),s=Math.sin(a);
  const x=sign*.259,y=(1-sign)*.063;
  foot.x=mix(sign*Math.max(.075,sign*(c*stop.x-s*stop.y)),x,u);
  foot.y=mix(s*stop.x+c*stop.y,y,u);
  foot.yaw=mix(stop.yaw+a,-sign*.067,u);
  const height=Math.min(.058,.17*Math.hypot(stop.x-x,stop.y-y));
  foot.lift=(1-u)*stop.lift+height*4*u*(1-u);
  foot.roll=stop.roll*(1-u);
}

// Lock the entire sole, including its heading, to the deck. Solve once
// per movement update so shadow, reflection and colour passes agree.
export function updateFootwork(f,dt,scale,pace){
  const s=Math.sin(f.visualAim),c=Math.cos(f.visualAim);
  const feet=f.reaverFeet??=[{},{}];
  const ground=!f.leap&&!f.airborne&&!f.dodgeT&&!f.grapple;
  const support=feet[0].lift<=feet[1].lift?0:1;
  for(let i=0;i<2;i++){
    const sign=i?1:-1,foot=feet[i];
    if(ground&&pace<dt&&foot.x!=null){
      settleFoot(foot,sign,dt,f.visualAim,f.turnLean,i===support);
      continue;
    }
    foot.stop=null;
    const step=bootPath(sign,f.stride,c,s,f.footX,f.footY,f.gait,f.runWeight,scale);
    const contact=ground&&step.contact&&pace>0;
    let {x,y,yaw,lift,roll}=step;
    if(foot.planted){
      const dx=(foot.worldX-f.x)/scale,dy=(foot.worldY-f.y)/(depth*scale);
      const px=s*dx-c*dy,py=-c*dx-s*dy;
      const heading=wrap(f.visualAim-foot.heading);
      if(contact&&sign*px>.075&&Math.hypot(px-x,py-y)<.17&&
          Math.abs(heading-yaw)<.58&&Math.hypot(px-foot.x,py-foot.y)<dt*12){
        x=px;y=py;yaw=heading;
      }else{
        foot.planted=false;
        // Continue through toe-off with the deck's velocity. Reusing the
        // previous frame's position would pause the boot for one frame.
        const release=contact||!ground||!pace;
        foot.offsetX=(release?foot.x:px)-x;
        foot.offsetY=(release?foot.y:py)-y;
        foot.turn=(release?foot.yaw:heading)-yaw;
      }
    }
    if(!foot.planted){
      // A broken contact needs a new swing. Never move a planted anchor
      // along with the player on consecutive frames of a reversal.
      const decay=Math.exp(-dt*31);
      foot.offsetX=(foot.offsetX||0)*decay;
      foot.offsetY=(foot.offsetY||0)*decay;
      foot.turn=(foot.turn||0)*decay;
      x=sign*Math.max(.075,sign*(x+foot.offsetX));
      y+=foot.offsetY;yaw+=foot.turn;
      if(foot.x!=null){
        const dx=x-foot.x,dy=y-foot.y;
        const distance=Math.hypot(dx,dy),travel=dt*12;
        if(distance>travel){
          x=foot.x+dx*travel/distance;
          y=foot.y+dy*travel/distance;
        }
      }
      if(contact&&!foot.contact){
        foot.worldX=f.x+scale*(s*x-c*y);
        foot.worldY=f.y-depth*scale*(c*x+s*y);
        foot.heading=f.visualAim-yaw;
        foot.planted=true;
      }
    }
    foot.contact=contact;
    if(!foot.planted&&contact)lift=Math.max(lift,.026*clamp(Math.hypot(foot.offsetX,foot.offsetY)*12));
    foot.x=x;foot.y=y;foot.yaw=yaw;
    foot.lift=lift;foot.roll=roll;
  }
}

// The haft is straight from -.60 to +.10 in the packed Reaver mesh.
// The lower grip sits just above the ferrule, even on the back. Mount
// the hilt by the right hip where the drawing hand can reach it.
export const rack=[-.378,.225,.083,Math.PI/2,.425,0];
export const supportGrip=.262;
// Right palm, shaft yaw, elevation and roll in body space.
const guard=[-.206,-.393,.122,.69,.36,-.18];
const shoulder=[-.49,-.127,.465,1.29,.94,-.08];
const carry=[-.403,-.22,.19,1.05,.48,-.23];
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
  if(dash&&cast.from?.grasp){
    // Keep an already drawn axe tucked alongside the torso during a
    // dash. Return it to the back before letting go of the shaft.
    motion.axe=carry;
    motion.free=cast.from.free*(1-ease((elapsed-.04)/.21));
    motion.grasp=cast.from.grasp*(1-ease((elapsed-.25)/.13));
    motion.brace=cast.from.brace*(1-ease(age/.13));
  }
  if(!cast||dash||age<=0||elapsed>=.96)return motion;
  const variant=slot==="a"?cast.swing||0:heavy?2:0;
  const finish=variant===3;
  const [high,contact,low]=slot==="s"?wave:slot==="q"?hook:chop[variant];
  const sign=variant===1?-1:1;
  const lift=liftTime(wind);
  const reach=Math.min(.115,lift*.34);
  const follow=finish?.132:heavy?.101:.081;
  const recover=finish?.412:heavy?.33:.242;
  const release=finish?.48:.37;
  const take=ease(age/reach);
  const free=ease((age-reach)/(lift-reach));
  const lower=ease((elapsed-follow)/(recover-follow));
  const sheathe=ease((elapsed-release-.15)/.21);
  motion.grasp=take*(1-ease((elapsed-release-.36)/.12));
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
    return mix(held,shoulder[j],ease((elapsed-release)/.18));
  });
  motion.axe=grip;
  return motion;
}

// Capture the pose that was actually being played, including a partial
// blend. No cast history chain and no restart of the leg cycle.
export function beginReaverCast(f,cast){
  if(f.riftCast)cast.from=reaverMotion(f,cast.time);
  f.riftCast=cast;
}

export function reaverMotion(f,t){
  const now=sample(f.riftCast,t);
  const age=t-(f.riftCast?.time??-10);
  const old=f.riftCast?.from;
  if(!old)return now;
  // Carry the held grip into the next wind-up, even for the longer
  // overhead attacks. Never restart a draw mid-combo.
  const blend=f.riftCast.slot==="move"?.105:liftTime(windTime(f.riftCast));
  if(age>=blend)return now;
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
