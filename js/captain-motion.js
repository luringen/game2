import {bootPath,rack,reaverMotion,supportGrip} from "./warlord.js";
import {strideLayers,waist} from "./warlord-stride.js";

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

// Map a bind-space segment onto a posed segment. Ease into extension by
// allowing a little length adjustment along the bone, never across it.
// Rodrigues' shortest arc leaves the original twist intact.
function segment(pose,ids,from,to,start,end,hinge=null,bent=null){
  const u=unit(sub(to,from)),v=unit(sub(end,start));
  let m;
  if(hinge){
    // At the top of an overhead cut the forearm can point exactly
    // opposite its bind direction. The elbow supplies the missing twist
    // axis so the wrist remains attached even at 180 degrees.
    const a=cross(u,hinge),b=cross(v,bent);
    m=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1];
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)
      m[i*4+j]=u[i]*v[j]+hinge[i]*bent[j]+a[i]*b[j];
  }else{
    const [x,y,z]=cross(u,v),k=1/Math.max(.0001,1+dot(u,v));
    m=[1-k*(y*y+z*z),z+k*x*y,-y+k*x*z,0,
      -z+k*x*y,1-k*(x*x+z*z),x+k*y*z,0,
      y+k*x*z,-x+k*y*z,1-k*(x*x+y*y),0,0,0,0,1];
  }
  const stretch=Math.hypot(...sub(end,start))/Math.hypot(...sub(to,from))-1;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)m[i*4+j]+=stretch*u[i]*v[j];
  for(let i=0;i<3;i++)m[12+i]=start[i]-m[i]*from[0]-m[i+4]*from[1]-m[i+8]*from[2];
  for(const id of ids)pose.set(m,id);
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
// Use the filtered velocity along the aim, so a strafe or backpedal never
// adds the forward running pose. Fade it out when a dash takes over.
const runLean=(forward,run,rush)=>ease(forward)*(.45+.55*run)*(1-rush);
const pulse=(t,start,peak,end)=>ease((t-start)/(peak-start))*(1-ease((t-peak)/(end-peak)));

// Choose a knee on the intersection of the hip and ankle spheres.
// The foot is positioned independently, so a bent shin never tips a planted sole.
function plant(pose,limb,hip,target,yaw,roll){
  const {h,k,b,thigh,shin,foot,upper,lower}=limb;
  const delta=sub(target,hip),axis=unit(delta);
  const d=Math.max(.05,Math.hypot(...delta));
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const bend2=upper*upper-along*along;
  const bend=Math.sqrt(.5*(bend2+Math.hypot(bend2,.006)));
  const pole=unit(cross(axis,[Math.cos(yaw),Math.sin(yaw),0]));
  const knee=hip.map((x,i)=>x+along*axis[i]+bend*pole[i]);
  const ankle=hip.map((x,i)=>x+d*axis[i]);
  segment(pose,thigh,h,k,hip,knee);
  segment(pose,shin,k,b,knee,ankle);
  for(const i of foot){pose[i+12]=-b[0];pose[i+13]=-b[1];pose[i+14]=-b[2]}
  adjust(pose,foot,0,yaw,roll,0,...ankle);
}

export const profiles={
  wraith:{locomotion:"ground",wraith:true,bodyScale:1},
  king:{locomotion:"ground",pistol:true},
  corsair:{locomotion:"ground",rifle:true},
  ghoststep:{locomotion:"ground",warlord:true,bodyScale:1.22,grip:.515,tip:.78,scale:1.09},
  ember:{locomotion:"ground",casting:true,bodyScale:.94},
  wick:{locomotion:"lantern"},
  tempest:{locomotion:"vortex"}
};

// The Warlord pose is sampled separately from the other ground rigs.
const rest=()=>({draw:0,strike:0,twist:0,charge:0,raise:0,tuck:0,leap:0,land:0,cut:0});

// Scale from the neck, leaving the collar and shoulder sockets in place.
function enlarge(pose,ids,[x,y,z],width,height){
  for(const i of ids){
    pose[i]=pose[i+5]=width;pose[i+10]=height;
    pose[i+12]=x*(1-width);pose[i+13]=y*(1-width);pose[i+14]=z*(1-height);
  }
}

// Wick fires from the crescent. Author poses around the actual grip and
// project the blade's outer ridge with the same basis as the vertex shader.
function lanternRig(anchors){
  const names=Object.keys(anchors),weapon=names.length*16,pose=new Float32Array(weapon+16);
  const ids=(...list)=>list.map(name=>names.indexOf(name)*16);
  const all=ids(...names),hand=ids("RightHand")[0],blade=[weapon];
  const head=ids("Head"),tail=ids("Tail"),torso=all.filter(i=>i!==tail[0]);
  const right=ids("RightArm","RightForeArm","RightHand"),left=ids("LeftArm","LeftForeArm","LeftHand");
  const cuff=right.slice(1),offhand=left.slice(1);
  const point=(i,v)=>v.map((_,j)=>pose[i+12+j]+pose[i+j]*v[0]+pose[i+4+j]*v[1]+pose[i+8+j]*v[2]);
  function pivot(group,[x,y,z],yaw,pitch,roll){
    for(const i of group){pose[i+12]-=x;pose[i+13]-=y}
    adjust(pose,group,z,yaw,pitch,roll,x,y,0);
  }
  return (f,t,a)=>{
    pose.fill(0);
    for(let i=0;i<pose.length;i+=16)pose[i]=pose[i+5]=pose[i+10]=pose[i+15]=1;
    const c=Math.cos(a),s=Math.sin(a),x=f.walkX||0,y=f.walkY||0;
    const side=x*s-y*c,forward=x*c+y*s,turn=f.turnLean||0,rush=f.lunge||0;
    const clock=t+(String(f.id??"").at(-1)?.charCodeAt(0)%13||0)*.39;
    const wave=Math.sin(clock*2.85),float=Math.sin(clock*2.85-.92),drift=Math.sin(clock*1.94);
    const hookAge=t-(f.hookAt??-10),catchAge=t-(f.caughtAt??-10);
    const reel=pulse(catchAge,.08,.42,.78);
    const tension=ease(hookAge/.095)*(1-ease((t-(f.chainSeen??-10)-.09)/.24));
    const hook=Math.max(pulse(hookAge,0,.082,.39),.78*tension,f.grapple?rush:0);
    const age=t-(f.firedAt??-10),heavy=f.gunSlot==="r";
    const spread=t-(f.scatterAt??-10);
    const summon=pulse(t-(f.prisonAt??-10),0,.19,.56);
    const thrust=Math.max(hook,pulse(age,0,.057,heavy?.45:.31),pulse(spread,0,.06,.41));
    const kick=Math.max(pulse(age,.065,.132,heavy?.43:.29)*(heavy?1:.54),pulse(spread,.075,.16,.43));
    const power=Math.max(thrust,.75*reel,summon);
    const twist=.074*float-.14*turn+.31*thrust-.19*kick-.48*reel;
    const glide=clamp(Math.hypot(x,y));
    const dash=f.dashLean||0;
    const lean=.09*glide+.33*forward+.29*rush+.26*dash+.036*float+.11*thrust-.16*kick-.19*reel+.14*(f.drive||0);
    const tilt=.30*side+.105*turn+.032*drift+.09*(f.bank||0);
    // Enlarge the lantern around its collar. Keep the grille facing up
    // towards the camera a little more when travelling across the screen.
    enlarge(pose,head,anchors.Head,1.29,1.16);
    pivot(head,anchors.Head,-.74*twist-.38*c+.08*turn,-.35-.34*lean+.035*wave,-.68*tilt);
    // Keep the crescent in a high forward guard, clear of the lantern.
    const lift=Math.max(thrust,kick,reel,summon);
    pivot(cuff,anchors.RightForeArm,0,-.52-.28*lift-.22*thrust-.67*kick-.52*reel+.085*wave,0);
    pivot(right,anchors.RightArm,.34*thrust-.14*reel,-.11-.31*thrust+.14*kick+.065*drift,.06+.08*side);
    pivot(offhand,anchors.LeftForeArm,.23*reel,-.35-.31*reel+.18*float,0);
    pivot(left,anchors.LeftArm,.31*thrust,-.14+.24*thrust-.84*reel-.43*kick-1.42*summon-.14*forward+.12*wave,.18+.14*thrust);
    pivot(torso,anchors.Spine,twist,lean,tilt);
    pivot(tail,anchors.Tail,-.65*(f.hipTrail||0)+.22*drift,.54*forward+.35*rush+.15*dash,.48*side+.16*float);
    adjust(pose,all,0,0,0,0,.033*drift+.045*side,.09*kick-.058*thrust,.046+.082*wave-.075*rush+.04*reel);
    const project=(bone,anchor)=>{
      const [u,v,w]=point(bone,anchor);
      return [31.2*(s*u-c*v),-31.2*(.484*(c*u+s*v)+.875*w)-8];
    };
    const aura=[project(head[0],anchors.Head),project(tail[0],[0,0,-.8])];

    // Twist the wrist before extending, then pull the shaft back with the elbow.
    const rest=.91+.047*float+.12*forward;
    const pitch=rest+(1.58+.22*s-rest)*thrust-.45*kick-.34*reel-.67*summon*(1-thrust);
    adjust(pose,blade,0,-.84*c*thrust,0,0,0,0,0);
    adjust(pose,blade,0,.14*twist,pitch,-.115-.12*lift+.28*thrust-.20*reel+.044*drift,...point(hand,anchors.RightHand));
    for(let j=0;j<3;j++)pose[weapon+12+j]+=.34*pose[weapon+8+j];
    const socket=point(weapon,[0,0,.585]),[u,v,w]=socket;
    return {pose,power,leap:0,socket,aura,clock,tip:{x:37.44*(s*u-c*v),y:-37.44*(.484*(c*u+s*v)+.875*w)-9.6}};
  };
}

// The Warden has two independent casting hands. The actual palm transforms
// supply both the lightning effects and the game's projectile launch point.
function vortexRig(anchors){
  const names=Object.keys(anchors),pose=new Float32Array(names.length*16);
  const ids=(...list)=>list.map(name=>names.indexOf(name)*16);
  const all=ids(...names),torso=ids(...names.filter(n=>n!=="Vortex"));
  const head=ids("Head"),funnel=ids("Vortex");
  const arms=["Right","Left"].map((name,i)=>({
    sign:i?1:-1,arm:anchors[name+"Arm"],elbow:anchors[name+"ForeArm"],hand:anchors[name+"Hand"],
    sleeve:ids(name+"Arm",name+"ForeArm",name+"Hand"),cuff:ids(name+"ForeArm",name+"Hand"),palm:ids(name+"Hand")
  }));
  function turn(group,[x,y,z],yaw,pitch,roll,dx=0,dy=0,dz=0){
    for(const i of group){pose[i+12]-=x;pose[i+13]-=y}
    adjust(pose,group,z,yaw,pitch,roll,x+dx,y+dy,dz);
  }
  return (f,t,a)=>{
    pose.fill(0);
    for(let i=0;i<pose.length;i+=16)pose[i]=pose[i+5]=pose[i+10]=pose[i+15]=1;
    const c=Math.cos(a),s=Math.sin(a),x=f.walkX||0,y=f.walkY||0;
    const forward=x*c+y*s,side=x*s-y*c,bank=f.turnLean||0,rush=f.lunge||0;
    const clock=t+(String(f.id??"").at(-1)?.charCodeAt(0)%13||0)*.39;
    const tide=clock*2.54+.14*Math.sin(clock*1.31);
    const wave=Math.sin(tide),flow=Math.sin(tide-.85),drift=Math.sin(clock*1.72);
    // Each hand finishes its own stroke even when primary and secondary
    // are pressed together. The shoulders counter-rotate under the throw.
    const active=f.castHand??0;
    const age=t-(f.firedAt??-10);
    const shot=pulse(age,0,.076,.36),recoil=pulse(age,.077,.18,.46);
    const spiral=t-(f.galeAt??-10),summon=t-(f.fallAt??-10);
    const sweep=pulse(spiral,0,.115,.59),unwind=pulse(spiral,.1,.31,.74);
    const gather=ease(summon/.34)*(1-ease((summon-.82)/.19));
    const slam=pulse(summon,.83,1.01,1.33);
    const channel=t-(f.beamAt??-10);
    const brace=f.hero?.wrath?ease(channel/.29):1-ease((t-(f.beamRelease??-10))/.25);
    const focus=pulse(channel,0,.27,.5)*brace;
    const discharge=brace*ease((channel-.29)/.14);
    const kick=pulse(channel,.38,.48,.74)*brace;
    const flight=f.hero?.flight?ease((2-f.hero.flight)/.19)*ease(f.hero.flight/.25):0;
    const power=Math.max(shot,sweep,unwind*.72,gather,slam,brace);
    const twist=(active?1:-1)*(.46*shot-.18*recoil)+.073*flow-.13*bank+
      .49*sweep-.43*unwind+.17*gather-.24*slam+.09*discharge*Math.sin(6*t);
    const lead=runLean(forward,f.runWeight||0,rush)*(1-.55*gather);
    const dash=f.dashLean||0;
    const lean=.19*forward+.22*lead+.13*(f.drive||0)+.25*rush+.51*dash+.035*flow+
      .21*unwind-.22*gather+.36*slam+.15*shot+.17*discharge-.22*kick+.14*flight*forward;
    const tilt=.17*side+.11*(f.bank||0)+.13*bank+.035*drift+.13*sweep-.1*unwind;
    const hover=.174+.104*wave+.024*Math.sin(4.5*clock)+.2*gather-.12*slam+.11*brace-.09*rush+.07*flight;
    for(const [i,arm] of arms.entries()){
      const {sign}=arm;
      const cast=f.launches?.findLast(m=>m.hand===i);
      const handAge=cast?t-cast.at:i===active?age:10;
      const thrust=pulse(handAge,0,.073,.38)*(cast?.slot==="r"?1.14:1);
      const push=thrust-(i!==active?.22*shot:0)+.95*discharge+.58*slam-.32*focus+.16*unwind;
      const lift=.12*Math.sin(clock*3.1+sign)+Math.max((i?.92:1.55)*gather,
        .75*focus,.68*sweep,.41*unwind)+.13*discharge*Math.sin(13*t+sign);
      const stream=(1-power)*(.47*flight+.58*rush);
      turn(arm.palm,arm.hand,.21*sign*wave-.29*unwind,-.13-.27*push-.2*sweep,sign*(.19*flow-.23*gather+.4*focus));
      turn(arm.cuff,arm.elbow,-sign*(.08+.36*push+.11*drift+.16*sweep+.36*focus),
        -.52-.52*lift-.15*push+.24*recoil+.24*stream,sign*(.08*wave-.12*lift+.45*sweep));
      turn(arm.sleeve,arm.arm,-sign*(.13+.48*push+.19*sweep+.37*focus)+.37*unwind,
        -.18-.73*push-.7*lift-.14*forward+.06*wave+.61*stream+.14*kick,
        -sign*(.055+.065*drift+.22*lift-.14*push+.36*sweep+.18*stream)+.09*bank);
    }
    enlarge(pose,head,anchors.Head,1.19,1.13);
    turn(head,anchors.Head,-.68*twist+.07*bank-.13*c,-.39-.55*lean+.035*wave,-.57*tilt);
    turn(torso,anchors.Spine,twist,lean,tilt,0,0,.026*flow);
    turn(funnel,anchors.Vortex,-.62*(f.hipTrail||0),-.24*forward+.46*lead-.18*rush+.68*dash,.26*side,.043*flow,.03*drift,-.06*wave);
    turn(all,[0,0,0],0,0,0,.04*drift+.035*side,.024*flow,hover);
    const hands=arms.map(({palm,sign,hand})=>{
      const i=palm[0];
      const p=hand.map((_,j)=>pose[i+12+j]+pose[i+j]*sign*.64-pose[i+4+j]*.373-pose[i+8+j]*.61);
      const [x,y,z]=p;
      return {p,x:31.2*(s*x-c*y),y:-31.2*(.484*(c*x+s*y)+.875*z)-8,
        depth:.484*z-.875*(x*c+y*s)};
    });
    const palm=hands[active];
    return {pose,leap:0,power,hover,hands,clock,active,brace,gather,sweep,socket:palm.p,
      tip:{x:palm.x*1.2,y:palm.y*1.2}};
  };
}

// Solve elbows outward from the chest, keeping each palm on its grip.
function reach(pose,limb,shoulder,palm,yaw,swing=null){
  const {sign,arm,fore,hand,upperArm,lowerArm}=limb;
  const delta=sub(palm,shoulder),axis=unit(delta);
  const d=Math.hypot(...delta),u=Math.hypot(...sub(fore,arm)),v=Math.hypot(...sub(hand,fore));
  const along=(u*u-v*v+d*d)/(2*Math.max(.01,d));
  let normal;
  if(swing){
    // Transport the elbow's rest direction through the shortest rotation
    // to the wrist. A fixed pole flips as the wrist passes the shoulder.
    const {upper,lower,hold}=swing;
    const restAxis=unit(upper.map((x,j)=>x+lower[j]));
    const out=unit(cross(cross(restAxis,upper),restAxis));
    const k=dot(out,axis)/Math.max(.0001,1+dot(restAxis,axis));
    normal=out.map((x,j)=>x-k*(restAxis[j]+axis[j]));
    // Let the elbow open away from the ribs under load. Keep the free
    // arm's actual bend plane through the rest of the stride.
    const pole=[sign*.62,.43,-.78];
    const bias=cross(cross(axis,pole),axis);
    normal=unit(normal.map((x,j)=>x+.72*hold*bias[j]));
  }else{
    const pole=[sign*Math.cos(yaw),sign*Math.sin(yaw)+.45,-1.1];
    normal=unit(cross(cross(axis,pole),axis));
  }
  // Ease the last few degrees of straightening to avoid an elbow pop.
  const bend2=u*u-along*along;
  const bend=Math.sqrt(.5*(bend2+Math.hypot(bend2,.006)));
  const elbow=shoulder.map((x,j)=>x+axis[j]*along+normal[j]*bend);
  const bent=swing?unit(cross(normal,axis)):null;
  segment(pose,upperArm,arm,fore,shoulder,elbow,limb.hinge,bent);
  segment(pose,lowerArm,fore,hand,elbow,palm,limb.hinge,bent);
}

// The remaining time comes from the same authoritative snapshots as the HUD.
// Ease the last half-second within the spell so the stride resumes at expiry.
export const shadeLifetime=1.5;
export function shadowGlide(f,t){
  if(!f.hero?.shade)return 0;
  const left=f.hero.shade-Math.max(0,t-(f.heroAt??t));
  const age=f.shadeAt==null?10-left:t-f.shadeAt;
  return ease(age/.52)*ease(left/.56);
}

export function rigFor(anchors,profile){
  if(profile.locomotion==="lantern")return lanternRig(anchors);
  if(profile.locomotion==="vortex")return vortexRig(anchors);
  const bones=Object.keys(anchors),weapon=bones.length*16;
  const floatingRig=profile.pistol||profile.wraith?Array.from({length:bones.length+1},(_,i)=>16*i):null;
  const pose=new Float32Array(weapon+16);
  const ids=(...names)=>names.map(n=>bones.indexOf(n)*16);
  const chest=ids("Spine","Head","Hair","Scarf"),hips=ids("Hips","Coat");
  const lumbar=profile.warlord?ids("Lumbar")[0]:null;
  const rifle=ids("Rifle");
  const head=ids("Head","Hair"),hair=ids("Hair"),tails=ids("Coat"),scarf=ids("Scarf");
  const limbs=["Right","Left"].map((name,i)=>{
    const sign=i?1:-1,h=anchors[name+"UpLeg"],k=anchors[name+"Leg"],b=anchors[name+"Foot"];
    return {sign,h,k,b,upper:Math.hypot(...sub(h,k)),lower:Math.hypot(...sub(k,b)),
      arm:anchors[name+"Arm"],fore:anchors[name+"ForeArm"],hand:anchors[name+"Hand"],
      collar:profile.warlord?ids(name+"Collar"):null,
      upperArm:ids(name+"Arm"),lowerArm:ids(name+"ForeArm"),
      glove:profile.rifle?ids(name+"Hand"):ids(name+"Hand",name+"Fingers"),fingers:ids(name+"Fingers"),
      thigh:ids(name+"UpLeg"),shin:ids(name+"Leg"),foot:ids(name+"Foot")};
  });
  if(profile.warlord)for(const limb of limbs){
    limb.hinge=unit(cross(sub(limb.fore,limb.arm),sub(limb.hand,limb.fore)));
  }
  function rotate(group,[x,y,z],yaw,pitch,roll,dx=0,dy=0,dz=0){
    for(const i of group){pose[i+12]-=x;pose[i+13]-=y}
    adjust(pose,group,z,yaw,pitch,roll,x+dx,y+dy,dz);
  }
  function point(i,[x,y,z]){
    return [0,1,2].map(j=>pose[i+j]*x+pose[i+4+j]*y+pose[i+8+j]*z+pose[i+12+j]);
  }
  return (f,t,a)=>{
    pose.fill(0);
    for(let i=0;i<pose.length;i+=16)pose[i]=pose[i+5]=pose[i+10]=pose[i+15]=1;
    const lord=profile.warlord;
    const motion=lord?reaverMotion(f,t):rest();
    const age=t-(f.firedAt??-1);
    const cast=profile.casting?pulse(age,0,.082,f.gunSlot==="r"?.48:.35):0;
    motion.twist-=.42*cast;
    const swingAge=t-(f.swordAt??-10),stormAge=t-(f.spinAt??-10);
    const spin=profile.wraith&&stormAge>=0&&stormAge<.4;
    const direction=f.swordSide||1;
    const curseAge=t-(f.curseAt??-10),feastAge=t-(f.feastAt??-10);
    const raise=profile.wraith?pulse(curseAge,0,.18,.3):0;
    const absorb=profile.wraith?pulse(feastAge,0,.1,.35):0;
    const heavy=f.empowered?1.27:1;
    if(profile.wraith){
      const brace=pulse(swingAge,0,.134,.21),follow=pulse(swingAge,.14,.245,.54);
      motion.cut=spin?pulse(stormAge,0,.11,.4):pulse(swingAge,.115,.196,.32);
      motion.twist=spin?.42*motion.cut:direction*heavy*(.42*brace-.59*follow);
      motion.draw=.5*brace+.4*raise+.25*absorb;
      motion.strike=spin?.17*motion.cut:motion.cut*.48*heavy;
      motion.tuck=spin?.44*motion.cut:follow*.37*heavy+.28*absorb;
    }
    const {draw,strike,leap,cut}=motion;
    const spectralAge=t-(f.deathlessAt??-10);
    const glide=profile.pistol?shadowGlide(f,t):profile.wraith?
      ease(spectralAge/.15)*(1-ease((spectralAge-3)/.25)):0;
    const planted=1-glide;
    const land=Math.max(f.land||0,motion.land)*planted;
    const charging=motion.charge;
    const phase=f.stride||0,rush=(f.lunge||0)*planted,turn=f.turnLean||0;
    const grounded=planted*(1-.92*rush)*(1-leap)*(1-.9*land)*(f.airborne?0:1);
    const g=Math.max(f.gait||0,charging)*grounded,run=Math.max(f.runWeight||0,charging);
    const step=Math.sin(phase)*g,pass=Math.cos(phase)*g;
    const c=Math.cos(a),s=Math.sin(a),x=f.walkX||0,y=f.walkY||0;
    const forward=((x*c+y*s)*(1-charging)+charging)*grounded,side=(x*s-y*c)*grounded*(1-charging);
    const walking=f.hero?.harbor&&f.footX!=null&&!charging;
    const footForward=walking?(f.footX*c+f.footY*s)*grounded:forward;
    const footSide=walking?(f.footX*s-f.footY*c)*grounded:side;
    // Keep an arm beat while strafing, even on diagonals where the two
    // components used to cancel. Shoulders follow the leading knee.
    const ember=profile.casting;
    const exhale=ember&&f.breath?pulse(t-f.breath.start,0,.082,.48):0;
    const scoped=profile.rifle&&f.hero?.scope>0;
    // A spell from the off hand must never raise or recoil the flintlock.
    const pistolAge=t-(f.lastPistol??-10);
    const aim=profile.pistol?ease((t-(f.drawAt??t))/.06)*(1-ease((pistolAge-3)/.32)):
      profile.rifle?Math.max(scoped?ease(Math.max(6-f.hero.scope,t-(f.scopeAt??t))/.3):1-ease((t-(f.loweredAt??-1))/.27),
      (f.scopedShot?1:pulse(age,0,.085,.38))*(1-ease((age-.12)/.37))):0;
    const recoil=profile.pistol?pulse(pistolAge,0,.041,.109)*.51:
      profile.rifle?pulse(age,.073,.13,.36)*(f.gunSlot==="a"?.43:1):0;
    const drive=forward*step;
    const follow=side*pass;
    const layers=lord?strideLayers(phase,forward,side,g*(1-charging),run,clamp(draw+strike)):null;
    const counter=ember||profile.wraith?drive+.64*follow:step*(forward+.54*side);
    // Offset each pirate's resting pose without touching the strike clock.
    const idle=t+(String(f.id??"").charCodeAt(0)%11||0)*.47;
    const breath=Math.sin(idle*2.64+.15*Math.sin(idle*1.2));
    const sway=.8*Math.sin(idle*1.92+.73)+.35*Math.sin(idle*.82);
    const settle=g*Math.sin(phase*2-.55)*(1-clamp(strike+draw));
    const yaw=-(f.hipTrail||0)+.34*side+(lord?layers.hip+.31*motion.twist:-.13*counter+.22*motion.twist);
    const twist=(lord?layers.shoulder:(ember?.27:profile.wraith?.34:.17)*counter)-.14*side-.16*turn+.042*sway+motion.twist+(profile.pistol?-.39:-.53)*aim;
    // Let the swing or charge supply its own weight at impact.
    const lead=runLean(forward,run,rush)*(1-clamp(strike+.6*draw));
    const dash=(f.dashLean||0)*planted*(1-leap)*(1-.6*strike);
    const blaze=ember?(f.blazeLean||0)*grounded:0;
    const lean=(profile.wraith?.085+.105*g+.04*settle:lord?.068+.046*g+layers.nod+.061*(f.drive||0):0)+(ember?.06+.075*run+.115*forward+.16*lead:lord?.094*forward+.237*lead+.11*strike:.16*forward+.24*lead)
      +(ember?.52:.64)*dash+.43*blaze+.27*exhale
      +.105*(f.drive||0)+.25*rush+.28*strike-.15*draw+.19*land+.032*breath+.105*aim-.088*recoil;
    const bank=(lord?.9*layers.sway+.082*(f.bank||0)+.053*turn:
      (profile.wraith?.09*counter:0)+.045*pass)+.13*side+.09*(f.bank||0)+.09*turn-.065*draw+.084*strike;
    const shift=(lord?layers.load:(ember?-.057:profile.wraith?.064:.035)*pass)+.02*side+.01*sway-.04*draw+.045*strike;
    // Compress into foot contact and let the shoulders rise at mid-step.
    const stance=ember?.085+.02*g+.052*step*step-.023*step*pass:.035+.04*g+.032*step*step;
    let sink=(lord?.061+.029*g+layers.drop-.012*breath:stance+(profile.wraith?.047*g-.035*settle:0))+.086*land+.085*rush+.083*motion.tuck+.037*exhale;
    const advance=-.08*strike+.038*draw-.035*lead-.055*dash-.04*blaze-(lord?.107*motion.drive+.45*layers.chestDrop:0);
    const hipRoll=lord?-1.21*layers.load:.042*pass;
    if(lord){
      // Settle the pelvis against both boot targets before solving the
      // spine. Preserve the leading plant even in a running two-hand cut.
      rotate(hips,anchors.Hips,yaw,0,hipRoll,shift,advance,-sink);
      const push=Math.max(charging,rush),weight=grounded*(1-charging);
      // Only the leading foot steps into a stationary strike. Crossfade
      // to the travel layer if the player starts running mid-swing.
      const plantStep=motion.step*(1-ease(g/.75));
      let excess=0;
      for(const limb of limbs){
        const {sign,h,b}=limb,hip=point(hips[0],h);
        const boot=f.reaverFeet?.[sign<0?0:1]??bootPath(sign,phase,c,s,x,y,g,run,79);
        const stride=sign>0?.19*plantStep:0;
        const target=limb.target??=[0,0,0];
        target[0]=boot.x*weight+.21*sign*(1-weight);
        target[1]=b[1]*(1-weight)+boot.y*weight-sign*stride+(.09+.235*sign)*push+.18*sign*leap;
        const stepping=sign>0?.052*Math.sin(Math.PI*plantStep):0;
        target[2]=b[2]+boot.lift*weight+stepping+(.20+.09*sign)*leap+(.103+.071*sign)*push;
        limb.roll=boot.roll*weight+.25*leap;
        limb.heading=boot.yaw*weight+(yaw*.51-sign*.06)*(1-weight);
        const horizontal=(hip[0]-target[0])**2+(hip[1]-target[1])**2;
        const reach=Math.sqrt(Math.max(.01,(limb.upper+limb.lower)**2-horizontal));
        const over=hip[2]-target[2]-reach-excess;
        excess+=.5*(over+Math.hypot(over,.013));
      }
      const compression=.092*Math.tanh(excess/.092);
      sink+=compression;
      for(const i of hips)pose[i+14]-=compression;
    }
    const crown=profile.wraith?.95:profile.pistol?1.09:ember?1.06:null;
    enlarge(pose,head,anchors.Head,crown??1.2,crown??1.16);
    rotate(hair,anchors.Hair,.12*turn+.056*sway,.066*Math.sin(idle*4.5)+.19*forward+.038*settle,0);
    if(profile.wraith){
      // Catch the loose end of the bandana in the slipstream.
      rotate(scarf,anchors.Scarf,.17*turn-.53*lead-.27*dash+.12*Math.sin(5*t+phase*.3),
        -.16*forward-.1*step,.18*sway+.31*strike+.18*step);
    }else if(ember){
      // Scarf weights on this sculpt belong to the tail behind the hips.
      rotate(scarf,anchors.Scarf,yaw*.5+.22*turn+.18*step-.13*pass+.08*sway,
        -.06*run-.08*(f.drive||0)-.16*(blaze+dash),.12+.07*sway+.055*pass,shift*.7,advance,-sink*.22);
    }else rotate(scarf,anchors.Scarf,.17*turn+.13*Math.sin(idle*3.8)+.072*pass,-.12*forward-.19*(f.drive||0)+.064*settle,.12*sway+.22*strike-.084*side);
    rotate(head,anchors.Head,-.68*twist+.12*turn-.135*c,
      -.36-.61*lean+.24*aim-.16*exhale+.032*breath+(lord?.135*lead+.71*layers.neck:0),
      -.62*bank+(lord?.43*(layers.lag-layers.sway):0));
    const chestZ=.019*breath-sink+(lord?layers.drop-layers.chestDrop:0);
    rotate(chest,anchors.Spine,twist,lean,bank,shift,advance,chestZ);
    if(ember)rotate(tails,anchors.Coat,yaw*.65,.1*forward+.06*pass,-.08*side,shift,advance,-sink);
    else rotate(tails,anchors.Coat,-.25*turn-.38*(f.hipTrail||0)+(lord?-1.4*layers.lag:.13*counter)-.22*motion.twist,.054*breath+.34*forward+.31*leap+.065*settle,-.17*side+.042*pass);
    if(!lord)rotate(hips,anchors.Hips,yaw,0,hipRoll,shift,advance,-sink);
    if(lord){
      waist(pose,lumbar,anchors.Lumbar,[yaw,0,hipRoll],[twist,lean,bank],shift,advance,(sink-chestZ)*.5);
      for(let i=0;i<2;i++){
        const {collar,sign}=limbs[i],track=layers.arms[i];
        const anchor=sign<0?anchors.RightCollar:anchors.LeftCollar;
        // Move the shoulder socket and pauldron together before solving arms.
        rotate(collar,anchor,sign*track.reach*3,0,-sign*track.lift*3,0,track.reach*.5,track.lift*.5);
        rotate(collar,anchors.Spine,twist,lean,bank,shift,advance,chestZ);
      }
    }

    // In a strafe the pelvis opens toward the travel direction. Keep the
    // inside foot on its own side, and roll the toes only during swing.
    for(const limb of limbs){
      const {sign,h,b}=limb;
      const hip=point(hips[0],h);
      if(lord){
        plant(pose,limb,hip,limb.target,limb.heading,limb.roll);
        continue;
      }
      const lift=Math.max(0,sign*pass);
      // Straighter travel during the planted part of a step, followed by
      // a higher toe clearance on the forward swing.
      const arc=sign*Math.sin(phase);
      const stride=walking?(arc-.11*arc**3)*(.278+.095*run):
        ember?sign*Math.sin(phase)*(.245+.08*run):
        sign*Math.tanh(1.18*Math.sin(phase))*(profile.wraith?.29+.095*run:.239+.06*run);
      const lateral=footSide*stride;
      const spread=profile.rifle?.167+.04*aim:ember?.255-.042*g:profile.wraith?.225-.057*g:.247;
      const target=[spread*sign*Math.cos(yaw)+lateral*(ember?.435:sign*lateral<0?.31:.435),
        b[1]+.19*sign*Math.sin(yaw)-footForward*stride+.11*rush+(.06+.16*sign)*dash+.18*sign*leap-.085*sign*strike,
        b[2]+lift*lift*(profile.wraith?.17+.1*run:.126+.068*run)*(walking?1.12:1)+(.20+.09*sign)*leap+.095*rush+.065*sign*dash];
      if(glide){
        // Relax the knees, narrow the stance and let the feet trail the hips.
        target[0]-=glide*.065*sign;
        target[1]+=glide*(.085+.059*sign+.021*Math.sin(idle*2+sign));
        target[2]+=glide*(.027+.023*sign);
      }
      const roll=ember?lift*(-.24+.32*forward*step*sign):-.22*lift;
      plant(pose,limb,hip,target,yaw*.72-sign*.045,roll+.25*leap+.23*glide);
    }

    if(profile.wraith){
      // Draw, sweep the forward sector during 150–250 ms, then follow through.
      const sweep=ease((swingAge-.135)/.13);
      const swing=ease(swingAge/.125)*(1-ease((swingAge-.35)/.25));
      const curse=ease(curseAge/.1)*(1-ease((curseAge-.2)/.1));
      const blend=spin?ease(stormAge/.066)*(1-ease((stormAge-.324)/.076)):Math.max(swing,curse);
      const az=spin?1.52:curse?1.05:Math.PI/2+direction*(sweep-.5)*2.46;
      const tilt=spin?.085*Math.sin(stormAge*31):curse?.78*raise:direction*heavy*(.28-.56*sweep);
      const angle=az*blend+(twist*.72-.09-.21*lead)*(1-blend);
      const pitch=(-.295+.045*pass+.04*lead)*(1-blend)+tilt*blend;
      const u=Math.cos(angle),v=Math.sin(angle),h=Math.cos(pitch),k=Math.sin(pitch);
      const axis=[-u*h,-v*h,k],edge=[k*u,k*v,h],flat=[-v,u,0];
      const carry=point(chest[0],[.62,.39,.45]);
      const palm=[.018-.084*u,-.335-.065*cut,-.155+.065*cut+.18*raise];
      const center=carry.map((x,j)=>x+(palm[j]-x)*blend);
      center[0]+=.29*Math.sin(blend*Math.PI);
      // Present the engraved face of the blade through the strike.
      const roll=.48*blend+.19*cut;
      for(let j=0;j<3;j++){
        pose[weapon+j]=1.65*(Math.cos(roll)*edge[j]+Math.sin(roll)*flat[j]);
        pose[weapon+j+4]=1.65*(Math.cos(roll)*flat[j]-Math.sin(roll)*edge[j]);
        pose[weapon+j+8]=1.61*axis[j];
        pose[weapon+j+12]=center[j]+pose[weapon+j+8]*.686;
      }
      for(const limb of limbs){
        const {sign,arm,glove,lowerArm}=limb;
        const grip=point(weapon,[0,0,-.686-sign*.105]);
        // Keep the elbows flexed and counter-swing the arms from the shoulders.
        const pump=sign*(.34*counter+.074*pass);
        const free=[shift+sign*(.43+.036*g+.024*breath-.17*absorb),
          -.225+pump+.08*lead+.14*dash-.085*absorb,
          -.335-sink+.109*g-.38*pump+.023*sway+.21*absorb+.07*glide];
        const hand=free.map((x,j)=>x+(grip[j]-x)*blend);
        reach(pose,limb,point(chest[0],arm),hand,twist);
        // Keep the gauntlet rigid. Only the forearm can stretch under IK.
        const m=lowerArm[0];
        const up=unit([pose[m+8],pose[m+9],pose[m+10]]);
        const side=unit(cross([pose[m+4],pose[m+5],pose[m+6]],up));
        const front=cross(up,side);
        for(const i of glove){
          for(let j=0;j<3;j++){
            pose[i+j]=side[j];pose[i+4+j]=front[j];pose[i+8+j]=up[j];
            pose[i+12+j]=hand[j]-side[j]*limb.hand[0]-front[j]*limb.hand[1]-up[j]*limb.hand[2];
          }
        }
        rotate(glove,hand,sign*(.14+.24*blend),-.12+.22*blend,sign*.15);
        rotate(limb.fingers,hand,0,0,sign*(.26+.54*blend));
      }
      const hover=glide*(.37+.027*Math.sin(idle*3.6));
      if(glide)adjust(pose,floatingRig,0,0,.18*glide*(x*c+y*s),.18*glide*(x*s-y*c),0,0,hover);
      const socket=point(weapon,[0,0,.95]),[tx,ty,tz]=socket;
      const [gx,gy,gz]=point(weapon,[0,0,-.326]);
      return {pose,power:cut,cut,leap:0,raise:0,socket,glide,hover,
        guard:{x:(s*gx-c*gy)*31.2,y:(-.484*(c*gx+s*gy)-.875*gz)*31.2-8},
        tip:{x:(s*tx-c*ty)*37.44,y:(-.484*(c*tx+s*ty)-.875*tz)*37.44-9.6}};
    }
    if(profile.pistol){
      // Cradle the orb just outside the chest and roll the coral wrist
      // inward on the inhale. Only the casting gesture extends the arm.
      const [orb,gun]=limbs;
      const cast=pulse(t-(f.matterAt??-1),0,.085,.43);
      const tuck=(.5+.5*Math.sin(1.59*t+.42))**3;
      const cradle=[shift-.545+.04*tuck+.04*cast,advance-.458+.054*tuck-.035*drive-.208*cast+.04*aim,
        -.025-sink+.026*breath+.016*pass+.054*tuck+.052*cast];
      reach(pose,orb,point(chest[0],orb.arm),cradle,twist);
      rotate(orb.glove,orb.hand,.08*sway,-.93+.085*breath+.44*cast,.12*tuck-.09*turn,...sub(cradle,orb.hand));
      const ready=1-aim;
      const palm=[shift+.528-.16*aim,advance-.286-.383*aim+.061*recoil+.095*counter*ready,
        -.182-sink-.065*ready*Math.max(0,c)+.205*aim+.025*breath+.032*pass*ready+.038*recoil];
      reach(pose,gun,point(chest[0],gun.arm),palm,twist);
      for(const i of gun.glove)pose.copyWithin(i,gun.lowerArm[0],gun.lowerArm[0]+16);
      // Model +X points back along the barrel. Pivot around the handle,
      // then project the actual ruby muzzle through the gameplay camera.
      const scale=.57,grip=[.69*scale,0,-.165*scale];
      for(const j of [0,5,10])pose[weapon+j]=scale;
      rotate([weapon],grip,Math.PI/2,0,0,...sub(palm,grip));
      rotate([weapon],palm,.27*ready-.105*aim,
        (.78+.14*Math.max(0,c))*ready+(.16+.18*c)*aim-.21*recoil+.045*pass*ready,.05*turn);
      // Raise and bank the complete rig, including both spell sockets. The
      // projected body measures ~73 px with 32.76 px per vertical model unit.
      const hover=glide*(.377+.033*Math.sin(idle*2.7)+.009*Math.sin(idle*4.3));
      if(glide){
        const pitch=.265*glide*(x*c+y*s),roll=.265*glide*(x*s-y*c);
        adjust(pose,floatingRig,0,0,pitch,roll,0,0,hover);
      }
      const socket=point(weapon,[-.95,0,.20]);
      const project=([u,v,w])=>({x:37.44*(s*u-c*v),y:-37.44*(.484*(c*u+s*v)+.875*w)-9.6,
        depth:.484*w-.875*(c*u+s*v)});
      const hand=project(point(orb.glove[0],anchors.RightFingers));
      const hem=[-1,0,1].map(side=>project(point(tails[0],[side*.415,side?.23:.49,-.55])));
      const locks=[-1,0,1].map(side=>project(point(hair[0],[side*.327,side?.012:.015,side?.696:.902])));
      return {pose,power:recoil,leap:0,raise:0,glide,hover,socket,tip:{...project(socket),hand,cast,hem,locks}};
    }
    if(profile.rifle){
      // The sculpt already grips the stock. Turn it as a rigid unit, then
      // solve both elbows from the new wrist positions, including recoil.
      const grip=anchors.Rifle;
      const rest=.105*counter+.05*sway-.1*turn-.3*dash;
      rotate(rifle,grip,rest*(1-aim)-1.316*aim,0,0);
      rotate(rifle,grip,0,.157*aim-.105*recoil,-.045*pass*(1-aim),
        shift+.058*aim,advance+.056*recoil-.035*forward-.111*aim-.24*dash,
        .344*aim+.018*breath+.025*pass-sink);
      for(const limb of limbs){
        const palm=point(rifle[0],limb.hand);
        reach(pose,limb,point(chest[0],limb.arm),palm,twist);
        pose.copyWithin(limb.glove[0],rifle[0],rifle[0]+16);
      }
      const socket=point(rifle[0],[.85,-.455,.2]),[u,v,w]=socket;
      return {pose,power:recoil,leap:0,raise:0,socket,
        tip:{x:37.44*(s*u-c*v),y:-37.44*(.484*(c*u+s*v)+.875*w)-9.6}};
    }
    if(profile.casting){
      let socket;
      const summon=pulse(t-(f.cinderAt??-10),0,.72,1.05);
      for(const limb of limbs){
        const {sign,arm,glove,lowerArm}=limb;
        const shoulder=point(chest[0],arm);
        const fire=sign<0?cast:summon;
        const swing=sign*(.36*drive-.09*pass*forward+.21*follow+.15*dash);
        const guard=.095*run+.10*rush+.036*breath;
        const palm=[shift+sign*(.50-.045*run-.21*fire+.13*exhale)+.12*side*step*(1-fire),
          -.24+(swing-.065*run+.11*blaze)*(1-fire)-.40*fire+advance+.28*exhale,
          -.105-sink+(guard-.36*swing)*(1-fire)+(sign<0?.46:.68)*fire];
        reach(pose,limb,shoulder,palm,twist);
        for(const i of glove)pose.copyWithin(i,lowerArm[0],lowerArm[0]+16);
        rotate(glove,palm,.09*sign*pass,.18*swing-.1*fire,.08*turn);
        if(sign<0)socket=point(glove[0],anchors.RightFingers);
      }
      const [u,v,w]=socket;
      return {pose,power:cast,cut:0,leap:0,raise:0,socket,
        tip:{x:37.44*(s*u-c*v),y:-37.44*(.484*(c*u+s*v)+.875*w)-9.6}};
    }
    // Carry the entire axe with the spine. Resolve the stowed shaft and
    // cutting face in body space before lifting the blade over the shoulder.
    const {grasp,free,axe,brace}=motion;
    const {grip,scale}=profile;
    const mix=(x,y,k)=>x+(y-x)*k;
    const [x0,y0,z0,yaw0,pitch0,roll]=axe;
    const home=point(chest[0],rack);
    const dock=[0,1,2].map(j=>pose[chest[0]+j]*Math.cos(rack[4])+pose[chest[0]+8+j]*Math.sin(rack[4]));
    const over=Math.sin(Math.PI*free);
    const spread=mix(Math.atan2(dock[0],-dock[1])+.21*layers.axe+(f.axeYaw||0),yaw0,free);
    const tilt=mix(Math.asin(Math.max(-1,Math.min(1,dock[2])))+.81*layers.lag-.36*layers.nod+
      (f.axePitch||0),pitch0,free)+.235*over;
    const u=Math.sin(spread),v=Math.cos(spread),h=Math.cos(tilt),k=Math.sin(tilt);
    const edge=[-u*k,v*k,h],normal=[-v,-u,0],shaft=[u*h,-v*h,k];
    const cant=mix(Math.atan2(pose[chest[0]+6],Math.hypot(dock[0],dock[1])),roll,free);
    const cr=Math.cos(cant),sr=Math.sin(cant);
    const root=[mix(home[0],x0+shift,free)-.208*over,
      mix(home[1],y0+advance,free),mix(home[2],z0-sink,free)+.098*over];
    for(let j=0;j<3;j++){
      pose[weapon+j]=scale*(cr*edge[j]+sr*normal[j]);
      pose[weapon+j+4]=scale*(cr*normal[j]-sr*edge[j]);
      pose[weapon+j+8]=scale*shaft[j];
    }
    // Move the entire rigid weapon into reach before solving either arm.
    // The second hand is higher on the shaft, never below the pommel.
    const wrists=limbs.map(({sign,arm,collar})=>{
      const anchor=point(collar[0],arm);
      const offset=shaft.map((x,j)=>x*(sign>0?scale*(grip-supportGrip):0)
        +(.044*pose[weapon+j]-.034*sign*pose[weapon+4+j])/scale);
      return {anchor,offset};
    });
    function limit({anchor,offset},weight){
      const delta=root.map((x,j)=>x+offset[j]-anchor[j]);
      const d=Math.hypot(...delta);
      if(d>.636)for(let j=0;j<3;j++)root[j]+=delta[j]*(.636/d-1)*weight;
    }
    if(brace)limit(wrists[1],brace);
    if(free)limit(wrists[0],ease(free*4));
    for(let j=0;j<3;j++)pose[weapon+j+12]=root[j]+pose[weapon+j+8]*grip;

    for(let i=0;i<limbs.length;i++){
      const limb=limbs[i],{sign,glove,hand}=limb;
      const {anchor,offset}=wrists[i];
      const hold=f.unarmed?0:sign<0?grasp:brace;
      // Pendulum from the shoulder. The forearm follows a little later
      // and flexes on the forward beat instead of pinning both fists high.
      const track=layers.arms[i],load=g*(.67+.33*run);
      const back=.115+.09*load+track.upper+.041*breath+.43*rush+.23*strike-.24*draw
        +.095*(f.drive||0)-.16*sign*(f.axeYaw||0);
      const flex=.535+track.forearm+.18*rush+.31*draw-.08*strike;
      const bend=flex-back;
      const out=.126-.034*load+.027*draw+.024*track.upper+sign*track.open;
      const span=Math.sqrt(.315**2-out*out);
      const upper=[sign*out,span*Math.sin(back),-span*Math.cos(back)];
      const lower=[sign*(.035-.065*load+.051*track.upper),-.337*Math.sin(bend),-.337*Math.cos(bend)];
      const palm=anchor.map((x,j)=>mix(x+upper[j]+lower[j],root[j]+offset[j],hold));
      palm[0]+=sign*.13*Math.sin(hold*Math.PI);
      reach(pose,limb,anchor,palm,twist,{upper,lower,hold});
      // Centre the fist around the wood. Wrist and finger rotations share
      // the shaft's orthonormal frame whenever the hand has closed.
      rotate(limb.fingers,limb.hand,0,0,sign*(.32+.36*load+.54*hold));
      rotate(glove,hand,mix(.08*sign*pass,spread,hold),mix(-bend+.21,-tilt,hold),
        mix(-.1*sign,-cant,hold),...sub(palm,hand));
    }
    const socket=point(weapon,[0,0,profile.tip]);
    const [tx,ty,tz]=socket;
    return {pose,power:Math.max(draw,strike),cut,leap,raise:motion.raise,socket,grip,grasp,brace,
      tip:{x:(s*tx-c*ty)*37.44,y:(-.484*(c*tx+s*ty)-.875*tz)*37.44-9.6}};
  };
}
