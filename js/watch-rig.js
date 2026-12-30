import {closeLoop,decode,matrix,rotate,sample,turn,worldPose} from "./skin.js";
import {campaign} from "./campaign-rules.js";

const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b,s=1)=>a.map((v,i)=>v+b[i]*s);
const mix=(a,b,t)=>add(a,sub(b,a),t);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)};
function align(from,to){
  const a=unit(from),b=unit(to);
  return unit([...cross(a,b),1+dot(a,b)]);
}

// Both arms solve against the same haft. Preserve bone lengths and use
// a point inside the palm as the contact, rather than the wrist pivot.
function grip(bind,world,arm,target,weight){
  const {joint,side,fingers}=arm,elbow=joint+1,hand=joint+2;
  const {pos,rot}=world,shoulder=pos[joint];
  const upper=sub(bind[elbow],bind[joint]),lower=sub(bind[hand],bind[elbow]);
  const a=Math.hypot(...upper),b=Math.hypot(...lower);
  const reach=sub(target,shoulder),axis=unit(reach);
  const distance=Math.min(a+b-.002,Math.max(Math.abs(a-b)+.01,Math.hypot(...reach)-.092));
  const pole=[side,.42,-.8];
  const bend=unit(add(pole,axis,-dot(axis,pole)));
  const along=(a*a+distance*distance-b*b)/(2*distance);
  const hinge=add(add(shoulder,axis,along),bend,Math.sqrt(Math.max(0,a*a-along*along)));
  const wrist=add(shoulder,axis,distance);
  const q=align(upper,sub(hinge,shoulder)),r=align(lower,sub(wrist,hinge));
  function apply(i,goal){
    const from=rot[i],sign=from.reduce((s,v,j)=>s+v*goal[j],0)<0?-1:1;
    rot[i]=unit(mix(from,goal.map(v=>v*sign),weight));
  }
  apply(joint,q);apply(elbow,r);apply(hand,r);
  pos[elbow]=add(shoulder,rotate(rot[joint],upper));
  pos[hand]=add(pos[elbow],rotate(rot[elbow],lower));
  for(const i of fingers){
    rot[i]=rot[hand].slice();
    pos[i]=add(pos[hand],rotate(rot[i],sub(bind[i],bind[hand])));
  }
}

function prop(out,index,x,z,p){
  const y=unit(cross(z,x));
  out.set([...cross(y,z),0,...y,0,...z,0,...p,1],16*index);
}

// Bind space is +Z up and -Y forward. The crew pass supplies the final
// attack yaw, camera tilt and hit reactions to the body and gear together.
export function watchRig({anchors,skeleton:{parents,offsets,clips}}){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=bind.length;
  const read=name=>decode(clips[name],count);
  const walk=closeLoop(read("Walking")),run=closeLoop(read("Running"));
  const shoot=clips.Draw_and_Shoot_from_Back&&read("Draw_and_Shoot_from_Back");
  const attack=shoot?campaign.attacks.seeker:campaign.attacks.cutlass;
  const arms=["Left","Right"].map((name,i)=>({
    joint:names.indexOf(name+"Arm"),side:i?-1:1,
    fingers:names.flatMap((s,j)=>s.startsWith(name+"Hand")&&s!==name+"Hand"?[j]:[])
  }));
  const spine=names.indexOf("Spine"),head=names.indexOf("Head");
  const local={rot:bind.map(()=>[0,0,0,1]),root:bind[0].slice()};
  const world={rot:bind.map(()=>[0,0,0,1]),pos:[]};
  return (f,time,calm)=>{
    if(f.watchPose&&(f.holdUntil>time||f.fell!=null))return f.watchPose;
    const out=f.watchPose??=new Float32Array(16*(count+2));
    const t=f.blocked?Infinity:f.actionTime;
    const load=ease(1+Math.min(0,t)/attack.windup),settle=ease((t-.05)/.32);
    const charge=load*(1-settle);
    const breath=calm?0:Math.sin(time*2.7+6.28*f.seed);
    const gait=calm||f.blocked?0:ease(f.run*2.3)*(1-charge);
    for(const q of local.rot){q[0]=q[1]=q[2]=0;q[3]=1}
    local.root=bind[0].slice();
    turn(local.rot[spine],.032*breath,.037*breath,0);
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
      grip(bind,world,arms[0],[.35,-.45,.025+.016*breath+.055*gait*Math.sin(6.283*f.step)],carry);
      grip(bind,world,arms[1],[-.33,-.18,-.28],carry*(1-gait));
      const hand=arms[0].joint+2;
      const handle=add(world.pos[hand],unit(sub(world.pos[hand],world.pos[hand-1])),.09);
      const back=[0,1,0],up=unit([.54*carry+.09,0,1]);
      const draw=ease((t+.46)/.405)*(1-ease(t/.05));
      const nock=add(handle,back,.202+.55*draw);
      grip(bind,world,arms[1],nock,aim*(1-ease(t/.065)));
      prop(out,count,back,up,handle);
      prop(out,count+1,back,up,add(handle,back,.55*draw));
      f.muzzle=handle.map((v,i)=>(v+(i===2?.95:0))/1.9);
      f.draw=draw;
    }else{
      // Plant, wind over the shoulder, commit to an overhead blow at
      // contact, then recover. Both hands follow the rigid Runeforge grip.
      const wind=ease((t+attack.windup)/.34),strike=ease((t+.16)/.18);
      const cock=wind*(1-strike),hit=strike*(1-settle);
      turn(local.rot[spine],.48*cock-.18*hit,.29*cock-.47*hit,0);
      turn(local.rot[head],-.34*cock,.14*hit,0);
      worldPose(local,parents,offsets,world);
      const stride=gait*Math.sin(f.step*6.283);
      const carry=(rest,raised,landed)=>mix(mix(rest,raised,wind),landed,strike);
      const rest=[.02,-.46,.01+.022*breath+.035*stride],axis=[.88,-.11,.58+.07*stride];
      const handle=mix(carry(rest,[.21,-.29,.54],[.06,-.37,-.06]),rest,settle);
      const shaft=unit(mix(carry(axis,[.37,.34,.93],[.04,-.96,-.38]),axis,settle));
      const headAxis=unit(cross(shaft,[-.6,1,-.28]));
      for(const arm of arms)grip(bind,world,arm,add(handle,shaft,arm.side*.154),1);
      prop(out,count,headAxis,shaft,handle);
      prop(out,count+1,headAxis,shaft,handle);
    }
    for(let i=0;i<count;i++)matrix(out,i*16,world.rot[i],bind[i],world.pos[i]);
    return out;
  };
}
