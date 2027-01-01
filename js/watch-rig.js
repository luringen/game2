import {closeLoop,decode,matrix,rotate,sample,turn,worldPose} from "./skin.js";
import {campaign} from "./campaign-rules.js";

const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function set(v,x,y,z){v[0]=x;v[1]=y;v[2]=z;return v}
function unit(out,x,y,z){
  const n=Math.hypot(x,y,z)||1;
  return set(out,x/n,y/n,z/n);
}
function align(q,a,b){
  set(q,a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  q[3]=1+dot(a,b);
  const n=Math.hypot(q[0],q[1],q[2],q[3])||1;
  for(let i=0;i<4;i++)q[i]/=n;
}
function apply(from,goal,weight){
  const sign=dot(from,goal)+from[3]*goal[3]<0?-1:1;
  for(let j=0;j<4;j++)from[j]+=(goal[j]*sign-from[j])*weight;
  const length=Math.hypot(from[0],from[1],from[2],from[3])||1;
  for(let j=0;j<4;j++)from[j]/=length;
}

// Solve for the archer's grip and string contact at the palm.
function grip(world,arm,target,weight){
  const {joint,side,fingers,upper,lower,a,b}=arm,elbow=joint+1,hand=joint+2;
  const {pos,rot}=world,shoulder=pos[joint];
  const {axis,bend,hinge,wrist,q,pole}=arm;
  const x=target[0]-shoulder[0],y=target[1]-shoulder[1],z=target[2]-shoulder[2];
  unit(axis,x,y,z);
  const distance=Math.min(a+b-.002,Math.max(Math.abs(a-b)+.01,Math.hypot(x,y,z)-.092));
  const projection=dot(axis,pole);
  unit(bend,side-axis[0]*projection,.42-axis[1]*projection,-.8-axis[2]*projection);
  const along=(a*a+distance*distance-b*b)/(2*distance),depth=Math.sqrt(Math.max(0,a*a-along*along));
  for(let i=0;i<3;i++){
    hinge[i]=shoulder[i]+axis[i]*along+bend[i]*depth;
    wrist[i]=shoulder[i]+axis[i]*distance;
  }
  unit(axis,hinge[0]-shoulder[0],hinge[1]-shoulder[1],hinge[2]-shoulder[2]);
  align(q,arm.upperDir,axis);
  apply(rot[joint],q,weight);
  unit(axis,wrist[0]-hinge[0],wrist[1]-hinge[1],wrist[2]-hinge[2]);
  align(q,arm.lowerDir,axis);
  apply(rot[elbow],q,weight);apply(rot[hand],q,weight);
  rotate(rot[joint],upper,pos[elbow]);
  rotate(rot[elbow],lower,pos[hand]);
  for(let j=0;j<3;j++){
    pos[elbow][j]+=shoulder[j];
    pos[hand][j]+=pos[elbow][j];
  }
  for(const {i,offset} of fingers){
    for(let j=0;j<4;j++)rot[i][j]=rot[hand][j];
    rotate(rot[i],offset,pos[i]);
    for(let j=0;j<3;j++)pos[i][j]+=pos[hand][j];
  }
}

// Bow and string use the same orthonormal basis. Local X always points
// along +Y and the bow's up vector lies in the XZ plane.
function prop(out,index,z,p,pull){
  const i=16*index;
  // Match the previous cross product exactly, including its signed zero.
  out[i]=0;out[i+1]=1;out[i+2]=-0;
  out[i+4]=-z[2];out[i+5]=0;out[i+6]=z[0];
  out[i+8]=z[0];out[i+9]=0;out[i+10]=z[2];
  out[i+12]=p[0];out[i+13]=p[1]+pull;out[i+14]=p[2];out[i+15]=1;
}

// Bind space is +Z up and -Y forward. The crew pass supplies the final
// attack yaw, camera tilt and hit reactions to the body and gear together.
export function watchRig({anchors,skeleton:{parents,offsets,clips,fps}}){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=bind.length;
  const read=name=>decode(clips[name],count);
  const walk=closeLoop(read("Walking")),run=closeLoop(read("Running"));
  const idle=closeLoop(read("Idle")),duration=(idle.length-1)/fps;
  const shoot=clips.Draw_and_Shoot_from_Back&&read("Draw_and_Shoot_from_Back");
  const punch=!shoot&&read("Punch_Combo");
  const attack=shoot?campaign.attacks.seeker:campaign.attacks.cutlass;
  const arms=shoot&&["Left","Right"].map((name,index)=>{
    const joint=names.indexOf(name+"Arm"),hand=joint+2;
    const upper=sub(bind[joint+1],bind[joint]),lower=sub(bind[hand],bind[joint+1]);
    const fingers=names.flatMap((s,i)=>s.startsWith(name+"Hand")&&s!==name+"Hand"?
      [{i,offset:sub(bind[i],bind[hand])}]:[]);
    const side=index?-1:1;
    return {joint,side,upper,lower,a:Math.hypot(...upper),b:Math.hypot(...lower),fingers,
      upperDir:unit([], ...upper),lowerDir:unit([], ...lower),pole:[side,.42,-.8],
      axis:[0,0,0],bend:[0,0,0],hinge:[0,0,0],wrist:[0,0,0],q:[0,0,0,1]};
  });
  const spine=names.indexOf("Spine");
  const local={rot:bind.map(()=>[0,0,0,1]),root:bind[0].slice()};
  // Only the finished matrix palette escapes this rig.
  const world={rot:bind.map(()=>[0,0,0,1]),pos:[],scratch:bind.map(()=>[0,0,0])};
  const target=[0,0,0],handle=[0,0,0],up=[0,0,0];
  return (f,time,calm)=>{
    if(f.watchPose&&(f.holdUntil>time||f.fell!=null))return f.watchPose;
    const out=f.watchPose??=new Float32Array(16*(count+(shoot?2:0)));
    const t=f.blocked?Infinity:f.actionTime;
    const load=ease(1+Math.min(0,t)/attack.windup),settle=ease((t-.05)/.32);
    const charge=load*(1-settle);
    // The full four-second take looks all the way over both shoulders.
    // Keep its resting stance, but turn that sweep into an occasional glance.
    const phase=calm?0:f.seed+time*(.29+.09*f.seed)/duration;
    const breath=calm?0:Math.sin(6.283*f.seed+time*(1.63+.32*f.seed));
    const gait=calm||f.blocked?0:ease(f.run*2.3)*(1-charge);
    sample(local,idle,0,1);
    sample(local,idle,phase,calm?0:.16);
    turn(local.rot[spine],0,.015*breath,0);
    if(punch){
      // Raise the guard during windup. Keep the left hook and the right
      // uppercut at the original times, then relax before recovery ends.
      const key=t<0?39*Math.max(0,1+t/attack.windup):39+Math.min(35,t*105);
      const swing=ease((t+attack.windup)/.14)*(1-ease((t-.17)/.18));
      sample(local,punch,key/(punch.length-1),swing,false);
    }
    sample(local,walk,f.step,gait);
    sample(local,run,f.step,ease((f.run-.36)/.5)*gait);
    if(f.blocked)turn(local.rot[spine],0,-.27,0);
    if(shoot){
      // The supplied take begins by collecting an arrow from the quiver.
      // Use the raise, draw, release (frame 178) and recoil on server time.
      const aim=ease((t+attack.windup)/.31)*(1-settle);
      const key=t<0?88+90*(1+t/attack.windup):178+Math.min(42,t*115);
      sample(local,shoot,key/(shoot.length-1),aim,false);
      turn(local.rot[0],-.9*aim,0,0);
      worldPose(local,parents,offsets,world);
      const carry=1-aim;
      set(target,.37,-.34-.11*gait,-.14+.012*breath+gait*(.165+.055*Math.sin(6.283*f.step)));
      grip(world,arms[0],target,carry);
      const hand=arms[0].joint+2,h=world.pos[hand],e=world.pos[hand-1];
      unit(handle,h[0]-e[0],h[1]-e[1],h[2]-e[2]);
      for(let j=0;j<3;j++)handle[j]=h[j]+handle[j]*.09;
      unit(up,.54*carry+.09,0,1);
      const draw=ease((t+.46)/.405)*(1-ease(t/.05));
      set(target,handle[0],handle[1]+(.202+.55*draw),handle[2]);
      grip(world,arms[1],target,aim*(1-ease(t/.065)));
      prop(out,count,up,handle,0);
      prop(out,count+1,up,handle,.55*draw);
      set(f.muzzle??=[0,0,0],handle[0]/1.9,handle[1]/1.9,(handle[2]+.95)/1.9);
      f.draw=draw;
    }else{
      worldPose(local,parents,offsets,world);
    }
    for(let i=0;i<count;i++)matrix(out,i*16,world.rot[i],bind[i],world.pos[i]);
    return out;
  };
}
