import {multiply,rotate,sample,turn,worldPose} from "./skin.js";

// Author a distance-driven gait in Amora's bind space (+Z up, -Y forward).
// Build it once when loading the rig, then use the regular clip sampler.
const tau=Math.PI*2;
const rotation=(yaw=0,pitch=0,roll=0)=>{
  const q=[0,0,0,1];
  turn(q,yaw,pitch,roll);
  return q;
};
const unit=v=>{
  const k=1/Math.hypot(...v);
  return v.map(x=>x*k);
};
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const dot=([x,y,z],[a,b,c])=>x*a+y*b+z*c;

// Keep the mesh's original twist around each link while moving its endpoint.
function aim(q,offset,target){
  const from=unit(rotate(q,offset)),to=unit(target),out=[];
  multiply(out,unit([...cross(from,to),1+dot(from,to)]),q);
  return out;
}

function step(u,side){
  // Heel contact, planted stride, toe-off, then recover with matching
  // velocity at the seam. The two shoes have different ankle heights.
  const swing=Math.max(0,(u-.54)/.46);
  const lift=Math.sin(Math.PI*swing)**2;
  const pitch=.69*Math.exp(-((u-.61)**2)/.012)-.10*Math.max(0,Math.cos(tau*u))**6;
  // Pivot around the ball of the foot as the heel comes up. Offsets
  // correspond to the sole vertices relative to each ankle on this rig.
  const sole=side>0?.178:.155,toe=side>0?.057:.092;
  const reach=1.72*u-.38-1.72*swing*swing*(3-2*swing)
    -sole*Math.sin(pitch)-toe*(1-Math.cos(pitch));
  const height=-.95+sole*Math.cos(pitch)+toe*Math.sin(pitch);
  return {reach,pitch,z:height+lift*(.071+.05*Math.cos(Math.PI*swing))};
}

export function amoraWalk(sk,id,frame,reference){
  const {offsets,parents}=sk;
  const local=frame(),rest=frame();
  // Only the relaxed hand shapes and the limb twist references come
  // from the supplied take. All steps and body motion are keyed here.
  sample(local,reference,.5,1);
  worldPose(local,parents,offsets,rest);
  const q=rest.rot.map(r=>r.slice());
  function place(i,rot){
    q[i]=rot;
    const parent=parents[i];
    if(parent<0)local.rot[i]=rot;
    else{
      const [x,y,z,w]=q[parent];
      multiply(local.rot[i],[-x,-y,-z,w],rot);
    }
  }
  function leg(side,u,z){
    const l=side>0?"Left":"Right";
    const thigh=id[l+"UpLeg"],knee=id[l+"Leg"],ankle=id[l+"Foot"];
    const hip=rotate(q[id.Hips],offsets[thigh]);
    const foot=step(u,side);
    const target=[side*.105-hip[0],foot.reach-hip[1],foot.z-z-hip[2]];
    const a=Math.hypot(...offsets[knee]),b=Math.hypot(...offsets[ankle]);
    // Reduce extension gradually near a straight knee, avoiding a knee snap.
    const limit=a+b-.003;
    const d=limit-.008*Math.log1p(Math.exp((limit-Math.hypot(...target))/.008));
    const axis=unit(target),bend=unit(cross(axis,[1,0,0]));
    const along=(a*a-b*b+d*d)/(2*d),across=Math.sqrt(Math.max(0,a*a-along*along));
    const upper=axis.map((v,i)=>v*along+bend[i]*across);
    const lower=axis.map((v,i)=>v*d-upper[i]);
    place(thigh,aim(rest.rot[thigh],offsets[knee],upper));
    place(knee,aim(rest.rot[knee],offsets[ankle],lower));
    place(ankle,rotation(.08*side,foot.pitch));
    place(id[l+"ToeBase"],rotation(.08*side,foot.pitch*.48));
  }
  function arm(side,p){
    const l=side>0?"Left":"Right";
    const swing=side*Math.cos(p-.16);
    const arm=id[l+"Arm"],elbow=id[l+"ForeArm"];
    const angle=(side>0?.24:.33)*swing;
    const upper=[side*.31,Math.sin(angle),-Math.cos(angle)];
    const bent=angle-(side>0?.95:.32)-.08*Math.sin(p)*side;
    const lower=[side*.10,Math.sin(bent),-Math.cos(bent)];
    place(arm,aim(rest.rot[arm],offsets[elbow],upper));
    place(elbow,aim(rest.rot[elbow],offsets[id[l+"Hand"]],lower));
  }
  const clip=[];
  for(let i=0;i<48;i++){
    // The left heel lands at 30% of the cycle, in phase with run_fast_2.
    const u=(i/48+.70)%1,p=tau*u;
    const roll=Math.sin(p),twist=Math.cos(p);
    const z=.067-.038*Math.cos(2*p+.13)+.010*roll;
    // The bind hips are skewed and the upper spine tilts backwards.
    // Balance the rib cage over the pelvis instead of hinging at the waist.
    place(id.Hips,rotation(-.21-.115*twist,-.08,-.322+.03*roll));
    place(id.Spine,rotation(-.12-.06*twist,-.035,-.106+.052*roll));
    place(id.Spine1,rotation(-.04,.046,-.057+.04*roll));
    place(id.Spine2,rotation(.104*Math.cos(p-.17),.43+.012*Math.sin(2*p),.007+.025*roll));
    place(id.Neck,rotation(.036*twist,.06,.02));
    place(id.Head,rotation(.015*twist,-.048+.009*Math.sin(2*p-.32),.008*roll));
    leg(1,u,z);leg(-1,(u+.5)%1,z);
    arm(1,p);arm(-1,p);
    clip.push({root:[0,0,z],rot:Float32Array.from(local.rot.flat())});
  }
  clip.push(clip[0]);
  return clip;
}
