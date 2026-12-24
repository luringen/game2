// The server owns travel, damage and recovery. Keep the two blade paths
// and the boot contacts on the same continuous local clock.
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
  // Pivot around the leading edge of the Crimson Warlord's boots.
  const clearance=(roll>0?.208:-.107)*Math.sin(roll)-.111*(1-Math.cos(roll));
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

// Paired blades. Each row describes the hand centre and blade yaw, elevation
// and edge roll on the active side. The opposite hand mirrors the same arc
// for double cuts. Timing comes from the accepted cast, including the fourth M1.
const swings={
  slash:[[.59,-.20,.56,1.45,.76,.58],[.25,-.68,.22,.022,.03,.77],[-.028,-.57,.013,-.97,-.46,.83]],
  return:[[.12,-.49,.18,-.87,-.25,.84],[.31,-.67,.27,.12,.17,.98],[.68,-.21,.41,1.68,.39,.69]],
  finish:[[.43,-.24,.79,.53,1.42,.09],[.25,-.74,.22,-.13,-.04,.11],[.36,-.58,-.12,.28,-.69,.13]],
  wave:[[.21,-.51,.49,-.69,.67,1.19],[.32,-.69,.35,.08,.04,1.32],[.68,-.19,.28,1.81,-.13,1.4]],
  lift:[[.61,-.23,-.074,1.37,-.63,.37],[.26,-.66,.25,-.02,.087,.33],[.38,-.4,.74,.53,1.32,.37]],
  jump:[[.49,-.08,.78,1.32,1.29,.34],[.32,-.56,-.018,.035,-.66,.17],[.57,-.39,-.06,.77,-.7,.26]],
  slam:[[.32,-.32,.83,-.27,1.59,.23],[.22,-.64,-.02,-.05,-.65,.18],[.46,-.44,-.1,.41,-.66,.2]]
};
const brace=[.54,-.055,.16,1.82,-.37,.37];
const glide=[.51,.27,.105,2.77,-.38,.29];
const empty={weight:0,draw:0,strike:0,twist:0,charge:0,tuck:0,leap:0,land:0,cut:0,
  raise:0,drive:0,step:0,right:0,left:0,blades:[brace,brace],layers:[]};

function sample(cast,t){
  if(!cast||t<=cast.time)return empty;
  const slot=cast.slot,age=t-cast.time,wind=windTime(cast),elapsed=age-wind;
  if(slot==="move"){
    const charge=ease(age/Math.min(.07,wind*.6))*(1-ease(elapsed/.145));
    return {...empty,charge,weight:charge,blades:[glide,glide],tuck:.4*charge,
      layers:[["rush",age*1.52,.68*charge]]};
  }
  const i=slot==="a"?cast.swing||0:0,finisher=i===3;
  const heavy=finisher||slot==="r"||slot==="e";
  const lift=liftTime(wind),follow=heavy?.135:.088,recover=finisher?.48:heavy?.415:.287;
  if(elapsed>=recover)return empty;
  const name=({s:"wave",q:"lift",e:"jump",r:"slam"})[slot]||
    (finisher?"finish":i===2?"return":"slash");
  const [high,contact,low]=swings[name];
  const before=elapsed<=0,span=before?wind-lift:follow;
  const u=clamp(before?1+elapsed/span:elapsed/span);
  const slash=high.map((v,j)=>{
    // Cubic Hermite with a common velocity on either side of contact.
    const velocity=(low[j]-v)/(wind-lift+follow);
    return mix(before?v:contact[j],before?contact[j]:low[j],ease(u))+
      velocity*span*u*(1-u)*(before?-u:1-u);
  });
  const weight=ease(age/lift)*(1-ease((elapsed-follow)/(recover-follow)));
  const draw=pulse(age,0,lift,wind+.014),strike=pulse(elapsed,lift-wind,.033,recover);
  const cut=pulse(elapsed,lift-wind,0,follow+.038);
  const single=slot==="a"&&!finisher;
  const lead=i===1?1:-1;
  const right=single&&lead===1?0:1,left=single&&lead===-1?0:1;
  const dir=single?lead:0;
  const leap=slot==="e"?pulse(age,0,.48*wind,wind):0;
  const land=slot==="e"?pulse(elapsed,-.043,.05,.29):0;
  // Retimed slices of the supplied performance. Exclude long holds,
  // root travel, and the full turn before the overhead smash.
  const key=slot==="e"?["jump",mix(2,31,clamp(age/wind))/35,.42*weight]:
    slot==="r"?["slam",mix(1,16,clamp(age/(wind+.17)))/23,.48*weight]:
    ["combo",mix([6,35,57,9][i],[20,46,69,21][i],clamp(age/(wind+.08)))/75,.26*weight];
  return {weight,draw,strike,charge:0,leap,land,cut,raise:heavy?draw:slot==="q"?strike:draw*.4,
    twist:dir*(.53*draw-.51*strike)+.21*draw-.18*strike,
    tuck:(heavy?.58:.25)*draw+(heavy?1.12:.45)*strike,drive:(heavy?1.25:1)*strike,
    step:pulse(elapsed,lift-wind-.04,-.016,recover),right:right*cut,left:left*cut,
    blades:[right?slash:brace,left?slash:brace],layers:[key]};
}

export function beginReaverCast(f,cast){
  if(f.riftCast)cast.from=reaverMotion(f,cast.time);
  f.riftCast=cast;
}

// Snapshot only the current motion layer on interruption. The distance
// clock and the supporting foot continue independently through a combo.
export function reaverMotion(f,t){
  const cast=f.riftCast,old=cast?.from,now=sample(cast,t);
  if(!old?.weight)return now;
  const blend=Math.min(.09,cast.slot==="move"?windTime(cast)*.6:liftTime(windTime(cast)));
  const u=ease((t-cast.time)/blend);
  if(u===1)return now;
  if(!u)return old;
  const out={};
  for(const key in empty)if(typeof empty[key]==="number")out[key]=mix(old[key],now[key],u);
  const k=out.weight?u*now.weight/out.weight:0;
  out.blades=now.blades.map((row,i)=>row.map((v,j)=>mix(old.blades[i][j],v,k)));
  out.layers=old.layers.map(([name,phase,w])=>[name,phase,w*(1-u)]).filter(row=>row[2]>.001)
    .concat(now.layers.map(([name,phase,w])=>[name,phase,w*u]));
  return out;
}
