import {decode,matrix,multiply,rotate,sample,turn} from "./skin.js";
import {bootPath,reaverMotion} from "./warlord.js";

const tau=2*Math.PI;
const mix=(a,b,k)=>a+(b-a)*k;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
const clamp=v=>Math.min(1,Math.max(0,v));
const ease=v=>clamp(v)**2*(3-2*clamp(v));
const zero=[0,0,0];

function put(pose,i,axes,bind,p){
  for(let j=0;j<3;j++){
    pose[i+j]=axes[0][j];pose[i+4+j]=axes[1][j];pose[i+8+j]=axes[2][j];
    pose[i+12+j]=p[j]-axes[0][j]*bind[0]-axes[1][j]*bind[1]-axes[2][j]*bind[2];
  }
  pose[i+15]=1;
}
const offset=(axes,p,v)=>p.map((x,j)=>x+axes[0][j]*v[0]+axes[1][j]*v[1]+axes[2][j]*v[2]);

// The blade's grip is the local origin. Map the crossguard, blade flat
// and wrist to a common orthonormal frame. Roll the cutting edge into
// the swing plane without spinning the whole forearm through 90 degrees.
function wield(pose,limb,shoulder,goal,reach){
  const {sign,arm,fore,hand,grip,blade,fingers}=limb;
  const [x,y,z,yaw,pitch,roll]=goal;
  const u=Math.sin(yaw),v=Math.cos(yaw),h=Math.cos(pitch),k=Math.sin(pitch);
  const shaft=[u*h,-v*h,k],across=[v,u,0],up=[-u*k,v*k,h];
  const edge=angle=>up.map((n,j)=>n*Math.cos(angle)+across[j]*Math.sin(angle));
  const width=edge(roll),knuckles=edge(roll*.31);
  const glove=[cross(knuckles,shaft),shaft.map(x=>-x),knuckles];
  const palm=offset(glove,[x,y,z],grip.map(n=>-n));
  const delta=sub(palm,shoulder),d=Math.hypot(...delta);
  const length=Math.hypot(...sub(fore,arm))+Math.hypot(...sub(hand,fore));
  // Soft extension limit. Moving the wrist and handle together keeps
  // both hands attached even when a running shoulder trails a fast cut.
  const excess=d-length+.014;
  const shorten=.5*(excess+Math.hypot(excess,.035))/Math.max(.001,d);
  for(let j=0;j<3;j++)palm[j]-=shorten*delta[j];
  reach(pose,limb,shoulder,palm,0);
  put(pose,limb.wrist,glove,hand,palm);
  for(const finger of fingers){
    // Curl each finger around the leather, carrying the distal phalanges
    // from their posed parent instead of locking them in the bind pose.
    const {index,bind,parent,local,angle}=finger;
    const origin=offset(parent?.axes??glove,parent?.p??palm,local);
    const c=Math.cos(angle),s=Math.sin(angle)*sign;
    const axes=[glove[0].map((x,j)=>x*c-glove[2][j]*s),glove[1],
      glove[2].map((x,j)=>x*c+glove[0][j]*s)];
    put(pose,index,axes,bind,origin);
    finger.p=origin;finger.axes=axes;
  }
  const centre=offset(glove,palm,grip);
  put(pose,blade,[width,cross(shaft,width),shaft],zero,centre);
  return centre.map((n,j)=>n+shaft[j]*.995);
}

export function twinRig(anchors,{parents,clips},plant,reach){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=names.length;
  const ids=Object.fromEntries(names.map((name,i)=>[name,i]));
  const offsets=bind.map((v,i)=>i?sub(v,bind[parents[i]]):v);
  const pose=new Float32Array(16*(count+2));
  const position=names.map(()=>[0,0,0]),rot=names.map(()=>[0,0,0,1]);
  const buffer={root:[0,0,0],rot};
  const cycles=Object.fromEntries(Object.entries(clips).map(([k,v])=>[k,decode(v,count)]));
  const torso=["Hips","Spine","Spine1","Spine2","Neck","Head","RightShoulder","LeftShoulder",
    "RightFlap","LeftFlap","BackFlap","RightHem","LeftHem","BackHem"].map(n=>ids[n]);
  // Only solve chains needed for the torso and reach targets. The fingers
  // and lower legs get their final transforms directly from the IK pass.
  const chain=names.map((_,i)=>i).filter(i=>torso.includes(i)||/Arm$|Hand$|UpLeg$/.test(names[i]));
  const limbs=["Right","Left"].map((name,i)=>{
    const sign=i?1:-1,id=key=>ids[name+key],v=key=>bind[id(key)];
    const arm=v("Arm"),fore=v("ForeArm"),hand=v("Hand"),h=v("UpLeg"),k=v("Leg"),b=v("Foot");
    const fingers=[];
    for(const digit of ["Index","Middle","Ring","Pinky","Thumb"]){
      let parent;
      for(let j=1;j<=3;j++){
        const bone=id("Hand"+digit+j);
        const angle=(digit==="Thumb"?[0,-.37,-.63]:[.48,1.04,1.2])[j-1];
        parent={index:bone*16,parent,bind:bind[bone],local:offsets[bone],angle};
        fingers.push(parent);
      }
    }
    return {sign,arm,fore,hand,h,k,b,upper:Math.hypot(...sub(h,k)),lower:Math.hypot(...sub(k,b)),
      thigh:[id("UpLeg")*16],shin:[id("Leg")*16],foot:[id("Foot")*16,id("ToeBase")*16],
      upperArm:[id("Arm")*16],lowerArm:[id("ForeArm")*16],wrist:id("Hand")*16,
      hinge:unit(cross(sub(fore,arm),sub(hand,fore))),fingers,grip:[-sign*.044,-.005,-.083],
      shoulder:id("Arm"),hip:id("UpLeg"),blade:(count+i)*16};
  });
  return (f,t,a)=>{
    const phase=f.stride||0,c=Math.cos(a),s=Math.sin(a);
    const x=f.walkX||0,y=f.walkY||0,forward=c*x+s*y,side=s*x-c*y;
    const m=reaverMotion(f,t),{draw,strike,charge,leap,land}=m;
    const dash=Math.max(charge,f.dashLean||0),g=clamp(f.gait||0),run=clamp(f.runWeight||0);
    const clock=t+(String(f.id??"").charCodeAt(0)%11||0)*.47;
    const breath=Math.sin(clock*2.7+.2*Math.sin(clock*1.6));
    const turnLean=f.turnLean||0,load=g*(1-.5*m.weight);
    // Phase zero is mid-stance on the right. Match the authored contacts
    // before mixing, even if a cast begins halfway through the stride.
    sample(buffer,cycles.walk,.02+.014*Math.sin(clock*1.82),1);
    sample(buffer,cycles.walk,phase/tau,g);
    sample(buffer,cycles.run,phase/tau+2/24,run*g);
    const hipHeight=buffer.root[2],hipX=buffer.root[0];
    for(const [name,at,w] of m.layers)sample(buffer,cycles[name],at,w);
    const flex=(f.drive||0)*.087;
    const bank=side*.114+turnLean*.07+(f.bank||0)*.085;
    const lean=.025+.017*breath+flex+.09*forward+.5*dash+.22*strike-.115*draw
      -run*g*(.44-.13*forward)*(1-.52*m.weight);
    const pivot=side*.28-.48*(f.hipTrail||0);
    const yaw=pivot+.34*m.twist;
    const stream=.28*g+.17*flex+.36*dash+.23*leap+.11*strike;
    const lag=-.23*(f.hipTrail||0)-.14*side+.064*g*Math.sin(phase-.83);
    position[0][0]=.007+(hipX-.007)*g-.037*Math.cos(phase)*g+.035*side+.008*breath;
    position[0][1]=.024-.086*m.drive+.043*draw+.063*dash;
    position[0][2]=.032+.01*breath+g*(hipHeight-(1.031-.015*run))-.092*m.tuck-.066*land-.074*dash;
    turn(rot[0],yaw,0,.048*g*Math.cos(phase));
    for(let n=1;n<chain.length;n++){
      const i=chain[n];
      const p=parents[i],v=rotate(rot[p],offsets[i]);
      for(let j=0;j<3;j++)position[i][j]=position[p][j]+v[j];
      multiply(rot[i],rot[p],rot[i]);
      if(i===ids.Spine)turn(rot[i],.36*m.twist-.42*pivot,lean*.67,bank*.54);
      if(i===ids.Spine1)turn(rot[i],.3*m.twist-.38*pivot,lean*.33,bank*.46);
      if(i===ids.Neck)turn(rot[i],-.74*m.twist-.15*pivot,-.14-.73*lean,-.64*bank);
      if(i===ids.BackFlap||i===ids.LeftFlap||i===ids.RightFlap)
        turn(rot[i],lag,stream-.16*g,i===ids.BackFlap?0:i===ids.LeftFlap?-.085*g:.085*g);
      if(i===ids.BackHem||i===ids.LeftHem||i===ids.RightHem)
        turn(rot[i],lag*.53,.55*stream+.054*g*Math.sin(phase*2-1.6)+.02*breath,0);
    }
    // Preserve the supplied shoulder swing, hip load and spine. Constrain
    // only the endpoints against the deck and the two weapon sockets.
    const weight=(1-leap)*(1-dash);
    let compress=0;
    for(const [i,limb] of limbs.entries()){
      const {sign,b,hip}=limb;
      const boot=f.reaverFeet?.[i]??bootPath(sign,phase,c,s,x,y,g,run,79);
      const step=sign>0?m.step*(1-ease(g/.73)):0;
      const target=limb.target??=[0,0,0];
      target[0]=mix(sign*.207,boot.x,weight);
      target[1]=boot.y*weight-.18*step+(.09+.243*sign)*dash+.22*sign*leap;
      target[2]=b[2]+boot.lift*weight+.048*Math.sin(Math.PI*step)+(.22+.095*sign)*leap+(.12+.065*sign)*dash;
      limb.roll=boot.roll*weight+.31*leap+.2*dash;
      limb.heading=boot.yaw*weight+(yaw*.5-sign*.06)*(1-weight);
      const [dx,dy,dz]=sub(position[hip],target);
      const excess=dz-Math.sqrt(Math.max(.01,(limb.upper+limb.lower)**2-dx*dx-dy*dy))-compress;
      compress+=.5*(excess+Math.hypot(excess,.011));
    }
    const drop=.105*Math.tanh(compress/.105);
    for(const i of chain)position[i][2]-=drop;
    for(const i of torso)matrix(pose,16*i,rot[i],bind[i],position[i]);
    const tips=limbs.map((limb,i)=>{
      const {sign,shoulder,wrist}=limb;
      // plant() composes the heading and roll over the current ankle
      // frame. Start both boot joints at bind for every render pass.
      for(const j of limb.foot){
        pose.fill(0,j,j+16);
        pose[j]=pose[j+5]=pose[j+10]=pose[j+15]=1;
      }
      plant(pose,limb,position[limb.hip],limb.target,limb.heading,limb.roll);
      const hand=position[wrist/16],swing=(hand[1]-position[0][1])*(1-.72*ease(-forward));
      // Feed the real pendulum motion into a wider guard to clear the
      // cuirass and the opposite blade. Stagger the two wrists at rest.
      const moving=[
        sign*(.448+.034*run+.048*side*sign)+.21*load*(hand[0]-sign*.31),
        -.288+.073*sign+.021*breath+load*(.8*swing+.09),
        .042-.046*sign+.019*breath+load*(.7*hand[2]-.01),
        sign*(.76+.38*load+.49*load*swing)+(f.bladeYaw||0)-.16*turnLean,
        -.46+.107*sign+.046*Math.sin(clock*2.7+sign)+(f.bladePitch||0)-.43*load*swing,
        sign*(.41+.067*breath+.22*load)
      ];
      const goal=m.blades[i].map((v,j)=>mix(moving[j],(j===0||j===3||j===5?sign:1)*v,m.weight));
      goal[2]-=drop;
      return wield(pose,limb,position[shoulder],goal,reach);
    });
    const socket=tips[m.left>m.right?1:0],[tx,ty,tz]=socket;
    return {pose,leap,cut:m.cut,cuts:[m.right,m.left],raise:m.raise,power:Math.max(draw,strike,charge),
      socket,tips,tip:{x:37.44*(s*tx-c*ty),y:-37.44*(.484*(c*tx+s*ty)+.875*tz)-9.6}};
  };
}
