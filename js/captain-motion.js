function adjust(pose,group,pivot,yaw,pitch,roll,dx,dy,dz){
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
  const h=Math.cos(roll),k=Math.sin(roll);
  for(const start of group){
    for(let i=start;i<start+16;i+=4){
      const w=pose[i+3],x=pose[i],y=pose[i+1],z=pose[i+2]-pivot*w;
      const side=h*x+k*z,up=h*z-k*x,front=u*y-v*up;
      pose[i]=c*side-s*front+dx*w;
      pose[i+1]=s*side+c*front+dy*w;
      pose[i+2]=v*y+u*up+(pivot+dz)*w;
    }
  }
}

// A rigid transform mapping a bind-space segment onto a posed segment.
// Rodrigues' shortest arc leaves the original twist intact.
function segment(pose,ids,from,to,start,end){
  const u=unit(sub(to,from)),v=unit(sub(end,start));
  const [x,y,z]=cross(u,v),k=1/Math.max(.0001,1+dot(u,v));
  const m=[1-k*(y*y+z*z),z+k*x*y,-y+k*x*z,0,
    -z+k*x*y,1-k*(x*x+z*z),x+k*y*z,0,
    y+k*x*z,-x+k*y*z,1-k*(x*x+y*y),0,0,0,0,1];
  for(let i=0;i<3;i++)m[12+i]=start[i]-m[i]*from[0]-m[i+4]*from[1]-m[i+8]*from[2];
  for(const id of ids)pose.set(m,id);
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(t,start,peak,end)=>ease((t-start)/(peak-start))*(1-ease((t-peak)/(end-peak)));
const impact={a:.25,s:.13,q:.35,e:.5,r:.65};

// Choose a knee on the intersection of the hip and ankle spheres.
// The foot is positioned independently, so a bent shin never tips a planted sole.
function plant(pose,limb,hip,target,yaw,roll){
  const {h,k,b,thigh,shin,foot,upper,lower}=limb;
  const delta=sub(target,hip),axis=unit(delta);
  const d=Math.min(upper+lower-.0001,Math.max(.05,Math.hypot(...delta)));
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
  const pole=unit(cross(axis,[Math.cos(yaw),Math.sin(yaw),0]));
  const knee=hip.map((x,i)=>x+along*axis[i]+bend*pole[i]);
  const ankle=hip.map((x,i)=>x+d*axis[i]);
  segment(pose,thigh,h,k,hip,knee);
  segment(pose,shin,k,b,knee,ankle);
  for(const i of foot){pose[i+12]=-b[0];pose[i+13]=-b[1];pose[i+14]=-b[2]}
  adjust(pose,foot,0,yaw,roll,0,...ankle);
}

export const profiles={
  ghoststep:{locomotion:"ground",grip:-.44,tip:-.58},
  tempest:{locomotion:"vortex",grip:.18,tip:.646}
};

function action(cast,t){
  const slot=cast?.slot,age=t-(cast?.time??-10);
  const wind=cast?.duration||impact[slot]||.25;
  const overhead=slot==="r"||slot==="e",slam=slot==="q";
  const draw=pulse(age,0,wind*.65,wind+.04);
  const strike=pulse(age,wind*.63,wind+.035,wind+.34);
  return {
    draw,strike,
    slash:(overhead?.42:slam?-.78:1)*(strike-.67*draw),
    lift:overhead?.94*draw-.26*strike:slam?strike-.24*draw:.55*draw+.19*strike,
    blade:(overhead?1.53:.74)*draw,
    crouch:slam?draw:strike,
    leap:slot==="e"?pulse(age,0,wind*.48,wind):0,
    land:slot==="e"?pulse(age,wind-.055,wind+.055,wind+.29):0
  };
}

// The captain and cloud form one sculpt. Motion is evaluated in bind space,
// then the same hand matrix drives both the rigid scepter and its spell socket.
function vortexRig(anchors,profile){
  const names=Object.keys(anchors),weapon=names.length*16;
  const pose=new Float32Array(weapon+16);
  const ids=(...list)=>list.map(name=>names.indexOf(name)*16);
  const all=ids(...names),torso=ids(...names.filter(n=>n!=="Vortex"));
  const head=ids("Head","Hair"),hair=ids("Hair");
  const staffArm=ids("RightArm","RightHand"),hand=ids("RightHand"),free=ids("LeftArm","LeftHand");
  const palm=ids("LeftHand"),root=[0,0,0],pole=[weapon];
  function turn(group,[x,y,z],yaw,pitch,roll,dx=0,dy=0,dz=0){
    for(const i of group){pose[i+12]-=x;pose[i+13]-=y}
    adjust(pose,group,z,yaw,pitch,roll,x+dx,y+dy,dz);
  }
  return (f,t,a)=>{
    pose.fill(0);
    for(let i=0;i<pose.length;i+=16)pose[i]=pose[i+5]=pose[i+10]=pose[i+15]=1;
    const c=Math.cos(a),s=Math.sin(a),x=f.walkX||0,y=f.walkY||0;
    const forward=x*c+y*s,side=x*s-y*c,bank=f.turnLean||0,rush=f.lunge||0;
    const kick=pulse(t-(f.firedAt??-10),0,.06,.36);
    const charge=Math.max(pulse(t-(f.galeAt??-10),0,.2,.6),pulse(t-(f.fallAt??-10),0,.23,.69),
      Math.min(1,(f.hero?.wrath||0)*2));
    // Offset the idle clock per actor without delaying casts or recoil.
    const clock=t+(String(f.id??"").at(-1)?.charCodeAt(0)%13||0)*.39;
    const wave=Math.sin(clock*2.7),flow=Math.sin(clock*2.7-.85),drift=Math.sin(clock*1.72);
    const speed=Math.min(1,Math.hypot(x,y));
    // The wind-up leads the release. Hair and staff settle after the torso.
    const recoil=pulse(t-(f.firedAt??-10),.07,.15,.44);
    const gust=Math.sin(clock*4.15+.6)*(.32+.68*speed);
    const sweep=pulse(clock%5.8,1.1,2.4,3.8)*(1-speed)*(1-charge);
    const lean=.17*forward+.20*rush-.13*kick+.065*recoil+.048*flow;
    const tilt=.135*side+.09*bank+.03*drift;
    turn(hand,anchors.RightHand,.12*drift,.5*kick-.14*recoil-.18*charge,-.11*wave-.09*bank);
    turn(staffArm,anchors.RightArm,.22+.18*flow+.33*kick+.12*forward,
      -.13*wave-.34*charge+.09*gust,.22*charge+.11*flow-.10*rush,-.065,-.055,-.045);
    turn(palm,anchors.LeftHand,.22*flow,-.24*drift-.25*sweep,-.36*charge-.12*gust);
    turn(free,anchors.LeftArm,.21*drift+.16*bank-.26*sweep,-.49*charge-.19*wave-.4*sweep+.28*forward,
      -.39*charge+.18*flow-.24*sweep+.12*gust);
    turn(hair,anchors.Hair,.18*bank+.10*flow,.22*forward+.13*gust,.09*drift);
    turn(head,anchors.Head,-.80+.13*bank-.085*drift+.19*sweep,-.12-.56*lean+.064*wave,-.085-.58*tilt);
    turn(torso,anchors.Spine,.34+.085*drift+.12*bank-.15*kick+.11*sweep,lean,tilt,0,0,.036*flow);
    // Balance the asymmetric sculpt over the funnel in character space.
    turn(torso,anchors.Spine,0,0,-.195,-.037);
    const hover=.105*wave+.024*gust+.072*charge-.1*rush;
    turn(all,root,0,0,0,.043*drift+.032*side,.028*flow,hover);
    pose.copyWithin(weapon,hand[0],hand[0]+16);
    const grip=anchors.RightHand;
    for(let j=0;j<3;j++){
      const i=weapon+j;
      pose[i+12]+=pose[i]*grip[0]+pose[i+4]*grip[1]+pose[i+8]*grip[2];
    }
    // Rotate the shaft around the grip, never around its bounding-box centre.
    const [gx,gy,gz]=pose.subarray(weapon+12,weapon+15);
    turn(pole,[gx,gy,gz],0,-.19,.06);
    for(let j=0;j<3;j++)pose[weapon+12+j]+=pose[weapon+8+j]*profile.grip;
    const socket=[0,1,2].map(j=>pose[weapon+12+j]+pose[weapon+8+j]*profile.tip);
    const [tx,ty,tz]=socket;
    return {pose,leap:0,power:Math.max(kick,charge),hover,socket,
      tip:{x:(s*tx-c*ty)*37.44,y:(-.484*(c*tx+s*ty)-.875*tz)*37.44-9.6}};
  };
}

export function rigFor(anchors,profile){
  if(profile.locomotion==="vortex")return vortexRig(anchors,profile);
  const walking=profile.locomotion==="ground";
  const bones=Object.keys(anchors),weapon=bones.length*16;
  const pose=new Float32Array(weapon+16);
  const group=test=>bones.flatMap((n,i)=>test(n)?[i*16]:[]);
  const body=group(()=>true),chest=group(n=>!/Leg|Foot|Toe|Hips/.test(n));
  const limbs=["Right","Left"].map((name,i)=>{
    const sign=i?1:-1,h=anchors[name+"UpLeg"],k=anchors[name+"Leg"],b=anchors[name+"Foot"];
    const part=s=>group(n=>n.startsWith(name)&&s.test(n));
    // Unnamed accessory joints may be sleeves, not hair. Classify by bind position.
    const accessory=n=>n.startsWith("Bone_")&&sign*anchors[n][0]>.16;
    return {sign,name,h,k,b,upper:Math.hypot(...sub(h,k)),lower:Math.hypot(...sub(k,b)),
      arm:[...part(/Arm|Hand/),...group(accessory)],
      lowerArm:[...part(/ForeArm|Hand/),...group(n=>accessory(n)&&sign*(anchors[n][0]-anchors[name+"ForeArm"][0])>0)],
      thigh:part(/UpLeg/),shin:group(n=>n===name+"Leg"),foot:part(/Foot|Toe/),
      fingers:part(/Hand(Index|Middle|Ring|Pinky)/),palm:bones.indexOf(name+"Hand")*16};
  });
  const sword=[weapon],head=group(n=>n==="Head"||n.startsWith("Bone_")&&Math.abs(anchors[n][0])<=.16);
  const hips=group(n=>n==="Hips"),origin=[0,0,0];
  function rotate(ids,[x,y,z],yaw,pitch,roll,dx=0,dy=0,dz=0){
    for(const i of ids){pose[i+12]-=x;pose[i+13]-=y}
    adjust(pose,ids,z,yaw,pitch,roll,x+dx,y+dy,dz);
  }
  function point(i,x,y,z){
    return [0,1,2].map(j=>pose[i+j]*x+pose[i+4+j]*y+pose[i+8+j]*z+pose[i+12+j]);
  }
  return (f,t,a)=>{
    pose.fill(0);
    for(let i=0;i<pose.length;i+=16)pose[i]=pose[i+5]=pose[i+10]=pose[i+15]=1;
    const motion=action(f.riftCast,t);
    if(f.previousStrike&&f.riftCast&&t-f.riftCast.time<.12){
      const previous=action(f.previousStrike,t);
      const release=1-ease((t-f.riftCast.time)/.12);
      for(const key of Object.keys(motion))motion[key]+=previous[key]*release;
    }
    const {draw,strike,slash,leap}=motion;
    const land=Math.max(f.land||0,motion.land);
    const kick=pulse(t-(f.firedAt??-10),0,.055,.34);
    const charge=Math.max(pulse(t-(f.galeAt??-10),0,.2,.6),pulse(t-(f.fallAt??-10),0,.23,.69),
      Math.min(1,(f.hero?.wrath||0)*2));
    const phase=f.stride||0,rush=f.lunge||0,turn=f.turnLean||0;
    const g=(f.gait||0)*(1-.9*rush)*(1-leap)*(f.airborne?0:1);
    const step=Math.sin(phase)*g,pass=Math.cos(phase)*g,run=f.runWeight||0;
    const x=f.walkX||0,y=f.walkY||0,c=Math.cos(a),s=Math.sin(a);
    const forward=x*c+y*s,side=x*s-y*c;
    // Keep arm swing opposite the leading foot even when backing away.
    const counter=step*(forward+.42*side);
    const armBeat=walking?counter:.22*Math.sin(t*3.1)*g;
    const breath=Math.sin(t*2.85),sway=Math.sin(t*2.1+.73);
    const yaw=f.hipTrail||0,twist=.19*armBeat-.14*side+.26*turn;
    const lean=.18*forward+.25*rush+.24*strike-.12*draw+.15*land;
    const bank=.18*side+.11*turn+.05*pass;
    const shift=.048*pass+.03*side+.012*sway;
    const sink=walking?.036+.045*g+.042*step*step+.13*land+.09*rush+.075*motion.crouch:0;
    const hover=walking?0:.095+.064*breath+.03*g-.09*rush;
    for(const limb of limbs){
      const {sign,name,arm,lowerArm,fingers}=limb;
      const right=sign<0,swing=sign*armBeat;
      const lift=right?(walking?motion.lift:
        .46*kick+.64*charge):(walking?.25*draw-.26*strike:1.04*charge+.18*kick);
      const relaxed=.09*Math.sin(t*2.85-sign*.6);
      if(right)rotate(fingers,anchors.RightHand,0,0,-1.42,0,0,-.012);
      rotate(lowerArm,anchors[name+"ForeArm"],-sign*((right?.94:.54)+.22*run+.18*draw-.24*strike+relaxed),0,0);
      rotate(arm,anchors[name+"Arm"],right&&walking?1.03*slash:0,
        -.24-lift+(right?(walking?.36:.18):.52)*swing+.09*sign*pass+relaxed+.2*rush,
        sign*((right?(walking?.96:.77):1.12)-.17*draw-.08*pass-.14*Math.abs(turn)-.19*charge));
    }
    rotate(head,anchors.Head,-.68*twist-.42*slash,-.23-.67*lean+.038*breath,-.6*bank);
    rotate(chest,anchors.Spine,twist+.63*slash,lean,bank,0,0,.026*breath);
    rotate(hips,anchors.Hips,yaw-.15*counter,0,.068*pass);
    rotate(body,origin,0,0,0,shift,0,hover-sink);
    if(walking)for(const limb of limbs){
      const {sign,h,b}=limb;
      const hip=point(hips[0],...h);
      const lift=Math.max(0,sign*Math.cos(phase))*g;
      const travel=sign*Math.tanh(1.35*Math.sin(phase))*(.32+.115*run);
      const stride=travel*(1-.85*rush)*(1-leap)*(f.airborne?0:1);
      const angle=yaw-.13*counter;
      // Shorten the crossing step so the boots cannot pass through each other.
      const lateral=side*stride;
      const target=[b[0]*Math.cos(yaw)+.025*sign+lateral*(sign*lateral<0?.21:.44)+.025*sign*lift,
        b[1]+b[0]*Math.sin(yaw)-forward*stride+.12*rush+.18*sign*leap,
        b[2]+lift*lift*(.126+.09*run)+(.21+.08*sign)*leap+.11*rush];
      plant(pose,limb,hip,target,angle+sign*.09,-.24*lift+.23*leap);
    }
    const [hx,hy,hz]=anchors.RightHand;
    const [px,py,pz]=point(limbs[0].palm,hx-.044,hy,hz-.05);
    const follow=.13*pass+.075*sway-.17*turn;
    rotate(sword,origin,walking?-.37+1.16*slash+follow:follow,
      walking?-1.28-motion.blade+.47*strike+.22*step:.29+.68*kick-.4*charge+.11*breath+.27*forward,
      walking?.33+.37*draw:-.46+.06*side-.14*charge,px,py,pz);
    for(let j=0;j<3;j++)pose[weapon+12+j]+=pose[weapon+8+j]*profile.grip;
    const [tx,ty,tz]=point(weapon,0,0,profile.tip);
    return {pose,power:walking?Math.max(draw,strike):Math.max(kick,charge),leap,
      tip:{x:(s*tx-c*ty)*37.44,y:(.484*(c*tx+s*ty)-.875*tz)*37.44-9.6}};
  };
}
