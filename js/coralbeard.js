import {decode,sample,matrix,rotate,blend} from "./skin.js";
import {kingClips} from "./coral-tracks.js";

const smooth=v=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t)};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b)=>a.map((v,i)=>v+b[i]);

// Convert a live IK orientation to a unit quaternion for the crossfade.
// Pick the largest component to stay stable through the half-turn in Dead.
function orientation(m,i){
  const row=k=>m[i+4*k+k];
  const d=row(0)+row(1)+row(2);
  if(d>0)return [m[i+6]-m[i+9],m[i+8]-m[i+2],m[i+1]-m[i+4],1+d];
  const a=row(0)>row(1)?(row(0)>row(2)?0:2):(row(1)>row(2)?1:2);
  const b=(a+1)%3,c=(a+2)%3,q=[];
  const at=(x,y)=>m[i+x+4*y];
  q[a]=1+2*row(a)-d;q[b]=at(a,b)+at(b,a);q[c]=at(a,c)+at(c,a);
  q[3]=at(c,b)-at(b,c);
  return q;
}

export function coralActions(anchors){
  const keys=Object.keys(anchors);
  const clips=Object.fromEntries(Object.entries(kingClips).map(([k,v])=>[k,decode(v,15)]));
  const frame={root:[0,0,0],rot:Array.from({length:15},()=>[0,0,0,1])};
  const links=[];
  function link(name,index,parent,group){
    links.push({name,index,parent,group,offset:keys.indexOf(name)*16,
      delta:parent?sub(anchors[name],anchors[parent]):null});
  }
  link("Hips",0,null,"base");link("Spine",1,"Hips","core");
  link("Head",2,"Spine","core");
  link("Hair",2,"Head","core");link("Scarf",1,"Spine","core");link("Coat",0,"Hips","base");
  for(const [side,j] of [["Right",3],["Left",9]]){
    link(side+"Arm",j,"Spine",side);
    link(side+"ForeArm",j+1,side+"Arm",side);
    link(side+"Hand",j+2,side+"ForeArm",side);
    link(side+"Fingers",j+2,side+"Hand",side);
    link(side+"UpLeg",j+3,"Hips","base");
    link(side+"Leg",j+4,side+"UpLeg","base");
    link(side+"Foot",j+5,side+"Leg","base");
  }
  return (pose,point,f,t,gait,aim)=>{
    const fall=f.fallPhase||0,age=t-(f.vortexAt??-5);
    // The highest hand key is frame 24. Time the downward stroke (42)
    // to the vortex collapse at one second, then return to the live IK.
    const cast=smooth(age/.15)*(1-smooth((age-1)/.4));
    if(!fall&&!cast)return 0;
    const weight=fall?smooth(fall*6):cast;
    sample(frame,fall?clips.Dead:clips.mage_soell_cast,fall||age*42/68,1,false);
    const [x,y,z]=frame.root;
    const positions={},rotations={};
    for(const {name,index,parent,group,offset,delta} of links){
      const w=weight*(fall?1:group==="base"?1-gait:group==="Left"?1-aim:
        group==="Right"?1-smooth((.36-(t-(f.voidAt??-5)))/.18):1-.55*aim);
      const q=frame.rot[index],anchor=anchors[name];
      const p=parent?add(positions[parent],rotate(rotations[parent],delta)):
        [x-.03,fall?y+.05:0,anchor[2]+(z-.87)*(fall?.82:.55)];
      positions[name]=p;rotations[name]=q;
      if(w<=0)continue;
      const base=point(offset,anchor),r=orientation(pose,offset);
      const len=Math.hypot(...r);
      for(let j=0;j<4;j++)r[j]/=len;
      blend(r,q,w);
      matrix(pose,offset,r,anchor,base.map((v,i)=>v+w*(p[i]-v)));
    }
    return fall?0:cast;
  };
}
