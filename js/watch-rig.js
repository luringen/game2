import {closeLoop,decode,matrix,rotate,sample,turn,worldPose} from "./skin.js";
import {campaign} from "./campaign-rules.js";

const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b,s=1)=>a.map((v,i)=>v+b[i]*s);

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)};
function align(from,to){
  const a=unit(from),b=unit(to);
  return unit([...cross(a,b),1+dot(a,b)]);
}

// Solve for the archer's grip and string contact at the palm.
function grip(world,arm,target,weight){
  const {joint,side,fingers,upper,lower,a,b}=arm,elbow=joint+1,hand=joint+2;
  const {pos,rot}=world,shoulder=pos[joint];
  const reach=sub(target,shoulder),axis=unit(reach);
  const distance=Math.min(a+b-.002,Math.max(Math.abs(a-b)+.01,Math.hypot(...reach)-.092));
  const pole=[side,.42,-.8];
  const bend=unit(add(pole,axis,-dot(axis,pole)));
  const along=(a*a+distance*distance-b*b)/(2*distance);
  const hinge=add(add(shoulder,axis,along),bend,Math.sqrt(Math.max(0,a*a-along*along)));
  const wrist=add(shoulder,axis,distance);
  const q=align(upper,sub(hinge,shoulder)),r=align(lower,sub(wrist,hinge));
  function apply(i,goal){
    const from=rot[i],sign=dot(from,goal)+from[3]*goal[3]<0?-1:1;
    for(let j=0;j<4;j++)from[j]+=(goal[j]*sign-from[j])*weight;
    const length=Math.hypot(from[0],from[1],from[2],from[3])||1;
    for(let j=0;j<4;j++)from[j]/=length;
  }
  apply(joint,q);apply(elbow,r);apply(hand,r);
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

function prop(out,index,x,z,p){
  const y=unit(cross(z,x));
  out.set([...cross(y,z),0,...y,0,...z,0,...p,1],16*index);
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
    return {joint,side:index?-1:1,upper,lower,a:Math.hypot(...upper),b:Math.hypot(...lower),fingers};
  });
  const spine=names.indexOf("Spine");
  const local={rot:bind.map(()=>[0,0,0,1]),root:bind[0].slice()};
  // Only the finished matrix palette escapes this rig.
  const world={rot:bind.map(()=>[0,0,0,1]),pos:[],scratch:bind.map(()=>[0,0,0])};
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
      grip(world,arms[0],[.37,-.34-.11*gait,-.14+.012*breath+gait*(.165+.055*Math.sin(6.283*f.step))],carry);
      const hand=arms[0].joint+2;
      const handle=add(world.pos[hand],unit(sub(world.pos[hand],world.pos[hand-1])),.09);
      const back=[0,1,0],up=unit([.54*carry+.09,0,1]);
      const draw=ease((t+.46)/.405)*(1-ease(t/.05));
      const nock=add(handle,back,.202+.55*draw);
      grip(world,arms[1],nock,aim*(1-ease(t/.065)));
      prop(out,count,back,up,handle);
      prop(out,count+1,back,up,add(handle,back,.55*draw));
      f.muzzle=handle.map((v,i)=>(v+(i===2?.95:0))/1.9);
      f.draw=draw;
    }else{
      worldPose(local,parents,offsets,world);
    }
    for(let i=0;i<count;i++)matrix(out,i*16,world.rot[i],bind[i],world.pos[i]);
    return out;
  };
}
