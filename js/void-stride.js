import {blend,multiply,rotate,turn} from "./skin.js";

// Dreadbeard's Meshy bind axes: +Z up, -Y towards the reticle.
// These corrections are local to the render palette. No root displacement.
const tau=2*Math.PI;
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(v,k)=>v.map(x=>x*k);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>mul(v,1/(Math.hypot(...v)||1));
const identity=[0,0,0,1];
export function swing(from,to){
  const [x,y,z]=unit(from),[a,b,c]=unit(to);
  return unit([y*c-z*b,z*a-x*c,x*b-y*a,1+x*a+y*b+z*c]);
}
function relative(parent,target){
  const q=[];
  multiply(q,[-parent[0],-parent[1],-parent[2],parent[3]],target);
  return q;
}

// A contact interval with constant world velocity, then a short toe-off,
// recovery and heel strike. Depth travel is foreshortened by the camera.
function footTravel(u,span,plant){
  const k=Math.abs(u),stance=plant/span;
  if(k<=stance)return -u*span;
  const t=(k-stance)/stance;
  const reach=plant*(t<1?1+.5*t*(2-t):1.5*(1-ease((k-2*stance)/(.5-2*stance))));
  return -Math.sign(u)*reach;
}

export function voidStride(bind,id,offsets,legsOnly=false){
  const limbs=["Left","Right"].map((side,i)=>{
    const hip=id[side+"UpLeg"],knee=id[side+"Leg"],ankle=id[side+"Foot"];
    return {hip,knee,ankle,sign:i?-1:1,arm:id[side+"Arm"],fore:id[side+"ForeArm"],
      shoulder:id[side+"Shoulder"],hand:id[side+"Hand"],toe:id[side+"ToeBase"],
      thigh:Math.hypot(...offsets[knee]),shin:Math.hypot(...offsets[ankle])};
  });
  return (pose,f,phase,gait,run,c,s)=>{
    const stride=f.voidStep;
    const dx=stride?.x??f.walkX??0,dy=(stride?.y??f.walkY??0)/.484;
    const scale=Math.max(1,Math.hypot(dx,dy));
    const across=(s*dx-c*dy)/scale,forward=(c*dx+s*dy)/scale;
    const span=(stride?.length??3.18)*scale;
    const beat=Math.sin(tau*phase),bank=f.turnLean||0;
    const root=identity.slice(),spine=identity.slice();
    turn(root,.33*across*forward+.09*beat*forward,0,.033*beat);
    turn(spine,-.10*beat*forward,.09+(.055+.052*run)*forward,.12*across+.04*bank);
    blend(pose.rot[0],root,gait);
    if(!legsOnly){
      blend(pose.rot[id.Spine],relative(root,spine),gait);
      blend(pose.rot[id.Spine1],identity,.96*gait);
      blend(pose.rot[id.Spine2],identity,.96*gait);
      blend(pose.rot[id.Neck],identity,gait);
      blend(pose.rot[id.Head],identity,gait);
    }
    // Strip horizontal root translation before solving for the ankles.
    pose.root[0]=pose.root[1]=0;
    pose.root[2]+=gait*(bind[0][2]-.056-.018*run+.025*beat*beat-pose.root[2]);
    const pelvis=pose.rot[0];
    for(const {hip,knee,ankle,toe,sign,thigh,shin,arm,fore,shoulder,hand} of limbs){
      const offset=phase+(sign<0?.5:0),u=offset-Math.floor(offset+.5);
      // Shorten the side step and widen the tracks before a full strafe
      // would send one boot through the other. The planted speed is unchanged.
      const plant=.205-.135*across*across;
      const drive=footTravel(u,span,plant);
      const swingPhase=u<0?u+1:u;
      const stance=plant/span;
      const flight=ease((swingPhase-stance)/(.43-stance))*(1-ease((swingPhase-.43)/(.57-stance)));
      const lift=flight*(.105+.091*run)*(1+.115*Math.sin(tau*u));
      const origin=add(pose.root,rotate(pelvis,offsets[hip]));
      const width=.139+.059*across*across;
      const foot=[width*sign+drive*across,-.023-drive*forward-.044*sign*across*across,bind[ankle][2]+lift];
      const axis=unit(sub(foot,origin)),d=Math.min(thigh+shin-.001,Math.hypot(...sub(foot,origin)));
      const reach=(thigh*thigh-shin*shin+d*d)/(2*d);
      const bend=[sign*.18+across*.42,-1,0];
      const pole=unit(sub(bend,mul(axis,dot(axis,bend))));
      const femur=add(mul(axis,reach),mul(pole,Math.sqrt(Math.max(0,thigh*thigh-reach*reach))));
      const high=swing(offsets[knee],femur),low=swing(offsets[ankle],sub(mul(axis,d),femur));
      const shoe=identity.slice();
      turn(shoe,(legsOnly?0:-.48)*sign+.33*across*forward,flight*(.41+.16*Math.sin(tau*u)),0);
      blend(pose.rot[hip],relative(pelvis,high),gait);
      blend(pose.rot[knee],relative(high,low),gait);
      blend(pose.rot[ankle],relative(low,shoe),gait);
      if(legsOnly)continue;
      blend(pose.rot[toe],identity,gait);

      // Each arm swings forward as its same-side foot travels back.
      const pump=beat*sign*(.39+.32*run)*(forward+.34*across*across);
      const upper=swing(offsets[fore],[sign*.24,-pump+.14,-.94]);
      const lower=swing(offsets[hand],[-sign*.038,-.97,.05+pump*.87]);
      blend(pose.rot[shoulder],identity,.92*gait);
      blend(pose.rot[arm],upper,gait);
      blend(pose.rot[fore],relative(upper,lower),gait);
      blend(pose.rot[hand],identity,.89*gait);
    }
  };
}
