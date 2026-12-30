import {combat} from "./combat-rules.js";
import {colossusRig} from "./colossus.js";
import {fortuneRig} from "./relic-motion.js";
import {mageRig} from "./mage-motion.js";
import {sentinelRig} from "./sentinel.js";
import {rogueRig} from "./rogue-motion.js";
import {sovereignRig} from "./sovereign.js";
import {coralActions} from "./coralbeard.js";
import {monkRig} from "./monk-motion.js";
import {kingRun,kingBank} from "./coral-tracks.js";
import {moonclawRig} from "./moonclaw.js";
import {titanRig} from "./titan.js";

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
  amora:{locomotion:"ground",fortune:true},
  siren:{locomotion:"ground",mage:true,water:true},
  shadowform:{locomotion:"ground",mage:true,shadow:true},
  monk:{locomotion:"monk",monk:true},
  rogue:{locomotion:"rogue",rogue:true},
  king:{locomotion:"ground",pistol:true,asset:"dreadbeard"},
  corsair:{locomotion:"ground",rifle:true},
  moonclaw:{locomotion:"ground",moonclaw:true,bodyScale:1.07},
  ghoststep:{locomotion:"ground",warlord:true,dualBlades:false,bodyScale:1.07},
  ember:{locomotion:"ground",casting:true,bodyScale:.94},
  wick:{locomotion:"ground",asset:"juggernaut",colossus:true},
  tempest:{locomotion:"sovereign"}
};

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

// The original GLB contains the same character with different limb lengths.
// Sample the measured tracks by stride phase. Retarget the ankle and wrist
// paths through the existing IK so gun, orb and Shadowform keep their sockets.
function kingStep(phase){
  const u=(phase/(2*Math.PI)%1+1)%1*(kingRun.length-1);
  const i=Math.floor(u),k=u-i;
  return kingRun[i].map((x,j)=>x+(kingRun[i+1][j]-x)*k);
}

// Solve elbows outward from the chest, keeping each palm on its grip.
function reach(pose,limb,shoulder,palm,yaw){
  const {sign,arm,fore,hand,upperArm,lowerArm}=limb;
  const delta=sub(palm,shoulder),axis=unit(delta);
  const d=Math.hypot(...delta),u=Math.hypot(...sub(fore,arm)),v=Math.hypot(...sub(hand,fore));
  const along=(u*u-v*v+d*d)/(2*Math.max(.01,d));
  let normal;
  if(limb.hinge){
    // Transport the elbow plane from a forward guard. A fixed pole
    // becomes parallel to the trailing forearm during Hellrush.
    const pole=[sign*.84,0,-.54],k=dot(pole,axis)/Math.max(.001,1-axis[1]);
    normal=unit([pole[0]-k*axis[0],k*(1-axis[1]),pole[2]-k*axis[2]]);
  }else{
    const pole=[sign*Math.cos(yaw),sign*Math.sin(yaw)+.45,-1.1];
    normal=unit(cross(cross(axis,pole),axis));
  }
  // Ease the last few degrees of straightening to avoid an elbow pop.
  const bend2=u*u-along*along;
  const bend=Math.sqrt(.5*(bend2+Math.hypot(bend2,.006)));
  const elbow=shoulder.map((x,j)=>x+axis[j]*along+normal[j]*bend);
  const bent=limb.hinge?unit(cross(normal,axis)):null;
  segment(pose,upperArm,arm,fore,shoulder,elbow,limb.hinge,bent);
  segment(pose,lowerArm,fore,hand,elbow,palm,limb.hinge,bent);
}

// The remaining time comes from the same authoritative snapshots as the HUD.
// Ease the last half-second within the spell so the stride resumes at expiry.
export const shadeLifetime=1.5;
export function shadowGlide(f,t){
  if(!f.hero?.shade)return 0;
  const left=f.hero.shade-Math.max(0,t-(f.heroAt??t));
  const age=f.shadeAt==null?combat.shade.duration-left:t-f.shadeAt;
  return ease(age/.52)*ease(left/.56);
}

export function rigFor(anchors,profile,skeleton){
  // The historical nine-joint rig remains the reference for hitbox baking.
  if(profile.colossus)return skeleton?colossusRig(anchors,skeleton):lanternRig(anchors);
  if(profile.locomotion==="sovereign")return sovereignRig(anchors,skeleton);
  if(profile.fortune)return fortuneRig(anchors,skeleton);
  if(profile.mage)return mageRig(anchors,skeleton,shadowGlide,profile);
  if(profile.casting)return sentinelRig(anchors,skeleton);
  if(profile.monk)return monkRig(anchors,skeleton);
  if(profile.rogue)return rogueRig(anchors,skeleton);
  if(profile.moonclaw)return moonclawRig(anchors,skeleton,profile.bodyScale);
  if(profile.warlord)return titanRig(anchors,skeleton,profile.dualBlades);
  const bones=Object.keys(anchors),weapon=bones.length*16;
  const coral=profile.pistol?coralActions(anchors):null;
  const floatingRig=profile.pistol?Array.from({length:bones.length+1},(_,i)=>16*i):null;
  const pose=new Float32Array(weapon+16);
  const ids=(...names)=>names.map(n=>bones.indexOf(n)*16);
  const chest=ids("Spine","Head","Hair","Scarf"),hips=ids("Hips","Coat");
  const rifle=ids("Rifle");
  const head=ids("Head","Hair"),hair=ids("Hair"),tails=ids("Coat"),scarf=ids("Scarf");
  const limbs=["Right","Left"].map((name,i)=>{
    const sign=i?1:-1,h=anchors[name+"UpLeg"],k=anchors[name+"Leg"],b=anchors[name+"Foot"];
    return {sign,h,k,b,upper:Math.hypot(...sub(h,k)),lower:Math.hypot(...sub(k,b)),
      arm:anchors[name+"Arm"],fore:anchors[name+"ForeArm"],hand:anchors[name+"Hand"],
      upperArm:ids(name+"Arm"),lowerArm:ids(name+"ForeArm"),
      glove:profile.rifle?ids(name+"Hand"):ids(name+"Hand",name+"Fingers"),fingers:ids(name+"Fingers"),
      thigh:ids(name+"UpLeg"),shin:ids(name+"Leg"),foot:ids(name+"Foot")};
  });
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
    const motion=rest();
    const age=t-(f.firedAt??-1);
    const {draw,strike,leap}=motion;
    const glide=profile.pistol?shadowGlide(f,t):0;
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
    const scoped=profile.rifle&&f.hero?.scope>0;
    // A spell from the off hand must never raise or recoil the flintlock.
    const pistolAge=t-(f.lastPistol??-10);
    const aim=profile.pistol?ease((t-(f.drawAt??t))/.06)*(1-ease((pistolAge-3)/.32)):
      profile.rifle?Math.max(scoped?ease(Math.max(6-f.hero.scope,t-(f.scopeAt??t))/.3):1-ease((t-(f.loweredAt??-1))/.27),
      (f.scopedShot?1:pulse(age,0,.085,.38))*(1-ease((age-.12)/.37))):0;
    const recoil=profile.pistol?pulse(pistolAge,0,.041,.109)*.51:
      profile.rifle?pulse(age,.073,.13,.36)*(f.gunSlot==="a"?.43:1):0;
    const strideMix=profile.pistol?ease(g)*ease(run)*(1-rush):0;
    const track=strideMix?kingStep(phase):null;
    const drive=forward*step;
    const counter=step*(forward+.54*side);
    // Offset each pirate's resting pose without touching the strike clock.
    const idle=t+(String(f.id??"").charCodeAt(0)%11||0)*.47;
    const breath=Math.sin(idle*2.64+.15*Math.sin(idle*1.2));
    const sway=.8*Math.sin(idle*1.92+.73)+.35*Math.sin(idle*.82);
    const settle=g*Math.sin(phase*2-.55)*(1-clamp(strike+draw));
    let yaw=-(f.hipTrail||0)+.34*side+(-.13*counter+.22*motion.twist);
    let twist=.17*counter-.14*side-.16*turn+.042*sway+motion.twist+(profile.pistol?-.39:-.53)*aim;
    // Let the swing or charge supply its own weight at impact.
    const lead=runLean(forward,run,rush)*(1-clamp(strike+.6*draw));
    const dash=(f.dashLean||0)*planted*(1-leap)*(1-.6*strike);
    const lean=.16*forward+.24*lead+.64*dash
      +.105*(f.drive||0)+.25*rush+.28*strike-.15*draw+.19*land+.032*breath+.105*aim-.088*recoil;
    const turnBank=track?strideMix*turn*kingBank[turn>0?0:1]*.42:0;
    const bank=turnBank+.045*pass+.13*side+.09*(f.bank||0)+.09*turn-.065*draw+.084*strike;
    const shift=.035*pass+.02*side+.01*sway-.04*draw+.045*strike;
    // Compress into foot contact and let the shoulders rise at mid-step.
    const stance=.035+.04*g+.032*step*step;
    let sink=stance+.086*land+.085*rush+.083*motion.tuck;
    if(track){
      sink+=strideMix*(.072+.863-track[0]-stance);
      yaw+=strideMix*(.13*counter+track[1]*forward);
      twist+=strideMix*(track[2]*forward-.17*counter)*(1-.68*aim);
    }
    const advance=-.08*strike+.038*draw-.035*lead-.055*dash;
    const hipRoll=.042*pass;
    const crown=profile.pistol?1.09:null;
    enlarge(pose,head,anchors.Head,crown??1.2,crown??1.16);
    rotate(hair,anchors.Hair,.12*turn+.056*sway,.066*Math.sin(idle*4.5)+.19*forward+.038*settle,0);
    rotate(scarf,anchors.Scarf,.17*turn+.13*Math.sin(idle*3.8)+.072*pass,-.12*forward-.19*(f.drive||0)+.064*settle,.12*sway+.22*strike-.084*side);
    rotate(head,anchors.Head,-.68*twist+.12*turn-.135*c,
      -.36-.61*lean+.24*aim+.032*breath,
      -.62*bank);
    const chestZ=.019*breath-sink;
    rotate(chest,anchors.Spine,twist,lean,bank,shift,advance,chestZ);
    rotate(tails,anchors.Coat,-.25*turn-.38*(f.hipTrail||0)+.13*counter-.22*motion.twist,.054*breath+.34*forward+.31*leap+.065*settle,-.17*side+.042*pass);
    rotate(hips,anchors.Hips,yaw,0,hipRoll,shift,advance,-sink);

    // In a strafe the pelvis opens toward the travel direction. Keep the
    // inside foot on its own side, and roll the toes only during swing.
    for(const limb of limbs){
      const {sign,h,b}=limb;
      const hip=point(hips[0],h);
      const lift=Math.max(0,sign*pass);
      // Straighter travel during the planted part of a step, followed by
      // a higher toe clearance on the forward swing.
      const arc=sign*Math.sin(phase);
      const stride=walking?(arc-.11*arc**3)*(.278+.095*run):
        sign*Math.tanh(1.18*Math.sin(phase))*(.239+.06*run);
      const lateral=footSide*stride;
      const spread=profile.rifle?.167+.04*aim:.247;
      const target=[spread*sign*Math.cos(yaw)+lateral*(sign*lateral<0?.31:.435),
        b[1]+.19*sign*Math.sin(yaw)-footForward*stride+.11*rush+(.06+.16*sign)*dash+.18*sign*leap-.085*sign*strike,
        b[2]+lift*lift*(.126+.068*run)*(walking?1.12:1)+(.20+.09*sign)*leap+.095*rush+.065*sign*dash];
      if(glide){
        // Relax the knees, narrow the stance and let the feet trail the hips.
        target[0]-=glide*.065*sign;
        target[1]+=glide*(.085+.059*sign+.021*Math.sin(idle*2+sign));
        target[2]+=glide*(.027+.023*sign);
      }
      let roll=-.22*lift;
      if(track){
        const j=sign<0?3:7;
        const travel=.86*(track[j]-.04);
        const swing=Math.max(0,track[j+1]-.213);
        const pitch=track[j+2];
        const sideStep=-footSide*travel;
        target[0]+=strideMix*(sign*.224+sideStep*(sideStep*sign<0?.29:.78)-target[0]);
        target[1]+=strideMix*(b[1]+footForward*travel+.17*sign*Math.sin(yaw)-target[1]);
        roll+=strideMix*(Math.max(-.18,Math.min(.92,(pitch-.94)*.49))-roll);
        // The sculpt's long toe extends 0.36 from the pivot, farther
        // than the source shoe. Roll over its edge before lifting off.
        const clearance=(roll>0?.36:-.18)*Math.sin(roll)-.137*(1-Math.cos(roll));
        target[2]+=strideMix*(b[2]+swing*.68-target[2]);
        target[2]=Math.max(target[2],b[2]+clearance);
      }
      plant(pose,limb,hip,target,yaw*.72-sign*.045,roll+.25*leap+.23*glide);
    }

    if(profile.pistol){
      // Relax the casting arm beside the coat, then bring it forward
      // on the Dark Matter release.
      const [orb,gun]=limbs;
      const cast=pulse(t-(f.matterAt??-1),0,.085,.43);
      const tuck=(.5+.5*Math.sin(1.59*t+.42))**3;
      const cradle=[shift-.545+.04*tuck+.04*cast,advance-.236+.034*tuck-.035*drive-.43*cast+.04*aim,
        -.19-sink+.022*breath+.016*pass+.027*tuck+.218*cast];
      if(track)cradle[1]+=strideMix*.46*(track[6]+.12)*(1-cast);
      reach(pose,orb,point(chest[0],orb.arm),cradle,twist);
      rotate(orb.glove,orb.hand,.08*sway,.12+.065*breath-.75*cast,.12*tuck-.09*turn,...sub(cradle,orb.hand));
      const ready=1-aim;
      const palm=[shift+.528-.16*aim,advance-.286-.383*aim+.061*recoil+.095*counter*ready,
        -.182-sink-.065*ready*Math.max(0,c)+.205*aim+.025*breath+.032*pass*ready+.038*recoil];
      if(track)palm[1]+=strideMix*.31*(track[10]+.12)*ready;
      reach(pose,gun,point(chest[0],gun.arm),palm,twist);
      for(const i of gun.glove)pose.copyWithin(i,gun.lowerArm[0],gun.lowerArm[0]+16);
      const vortex=coral(pose,point,f,t,g,aim);
      const gripPoint=point(gun.glove[0],gun.hand);
      // Model +X points back along the barrel. Pivot around the handle,
      // then project the actual muzzle through the gameplay camera.
      const scale=.57,grip=[.69*scale,0,-.165*scale];
      for(const j of [0,5,10])pose[weapon+j]=scale;
      rotate([weapon],grip,Math.PI/2,0,0,...sub(gripPoint,grip));
      rotate([weapon],gripPoint,.27*ready-.105*aim,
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
      const arm=[point(orb.upperArm[0],orb.arm),point(orb.lowerArm[0],orb.fore),point(orb.glove[0],orb.hand)];
      const hand=project(point(orb.glove[0],anchors.RightFingers));
      const shoulders=limbs.map(({upperArm,sign,arm})=>project(point(upperArm[0],[sign*.47,arm[1],.39])));
      const offhand=project(point(gun.glove[0],anchors.LeftFingers));
      return {pose,power:recoil,leap:0,raise:0,glide,hover,socket,armed:pistolAge<3.32,
        tip:{...project(socket),hand,offhand,shoulders,arm,cast:Math.max(cast,vortex)}};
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
  };
}
