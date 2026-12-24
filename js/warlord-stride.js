// Local, unwrapped joint angles in radians and translations in bind units.
// One cycle begins at right mid-stance. The left foot takes weight halfway
// through. Sample by distance, so playback has no dependency on render FPS.
const tau=2*Math.PI;
const mix=(a,b,t)=>a+(b-a)*t;

// Periodic Catmull-Rom tracks. Both the pose and its velocity match across
// the loop. Interpolate each anatomical channel before composing rotations
// and solving IK, never the final skinning matrices.
function track(keys,phase){
  const p=phase*(keys.length/tau),i=Math.floor(p),t=p-i,n=keys.length;
  const a=keys[(i-1+n)%n],b=keys[(i+n)%n],c=keys[(i+1+n)%n],d=keys[(i+2+n)%n];
  return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
}

// Contact compression, extension, suspension, then the opposite contact.
// Offsets are deliberately staggered: pelvis first, ribs next, arm last.
const walk={
  drop:[.024,.012,-.011,-.023,-.017,.006,.024,.012,-.011,-.023,-.017,.006],
  load:[-.048,-.041,-.015,.009,.026,.043,.048,.041,.015,-.009,-.026,-.043],
  hip:[-.013,-.064,-.096,-.089,-.07,-.044,.013,.064,.096,.089,.07,.044],
  ribs:[-.02,.022,.066,.094,.084,.058,.02,-.022,-.066,-.094,-.084,-.058],
  humerus:[.045,.22,.33,.365,.32,.187,-.01,-.21,-.35,-.395,-.32,-.17],
  elbow:[.51,.59,.65,.74,.79,.72,.58,.46,.39,.33,.34,.39],
};
const run={
  drop:[.049,.021,-.039,-.062,-.037,.018,.049,.021,-.039,-.062,-.037,.018],
  load:[-.058,-.044,-.026,.004,.03,.052,.058,.044,.026,-.004,-.03,-.052],
  hip:[-.038,-.135,-.19,-.181,-.135,-.077,.038,.135,.19,.181,.135,.077],
  ribs:[-.066,.053,.164,.228,.219,.154,.066,-.053,-.164,-.228,-.219,-.154],
  humerus:[-.12,.28,.59,.79,.72,.48,.19,-.15,-.44,-.58,-.54,-.38],
  elbow:[.89,1.08,1.28,1.47,1.55,1.48,1.27,1.06,.87,.72,.67,.73],
};

// The walk/run clocks share contact phases. The arm muscles trail the
// leading leg, even when travel is sideways or backwards relative to aim.
export function strideLayers(phase,forward,side,gait,sprint,attack){
  const sample=(key,at=phase)=>mix(track(walk[key],at),track(run[key],at),sprint);
  const weight=gait*(1-.82*attack);
  const drop=gait*sample("drop"),load=gait*sample("load");
  const shoulder=weight*(forward*sample("ribs")+.54*side*sample("ribs",phase+1.12));
  const hip=gait*(forward*sample("hip")+.5*side*sample("hip",phase+1.12));
  const chestDrop=gait*sample("drop",phase-.31);
  const sway=gait*sample("load",phase-.38);
  const lag=gait*sample("load",phase-.76);
  function arm(sign){
    const at=phase+(sign<0?0:Math.PI);
    const drive=forward*sample("humerus",at)-.61*side*sample("humerus",at+1.14);
    const flex=sample("elbow",at-.12);
    const back=-forward*sample("humerus",at+.24);
    return {
      lift:weight*(.032*back+.22*chestDrop),
      reach:-weight*(.046*back+.021*sign*side),
      upper:-drive*(1-.8*attack),
      forearm:((flex-.54)*gait+.26*(drive-sample("humerus",at)*gait))*(1-.78*attack),
    };
  }
  return {drop,load,hip,shoulder,chestDrop,sway,lag,
    nod:(drop-chestDrop)*1.15,
    axe:weight*sample("ribs",phase-.65),
    arms:[arm(-1),arm(1)]};
}

// Follow the belt into a turn, then distribute the twist up to the ribs
// with shortest-arc quaternion interpolation. Angles here remain inside
// one hemisphere; the continuous world heading is applied by the camera.
function rotation(yaw,pitch,roll){
  const a=Math.cos(yaw/2),b=Math.sin(yaw/2),c=Math.cos(pitch/2),
    d=Math.sin(pitch/2),e=Math.cos(roll/2),f=Math.sin(roll/2);
  return [a*d*e-b*c*f,a*c*f+b*d*e,a*d*f+b*c*e,a*c*e-b*d*f];
}
export function waist(pose,id,anchor,low,high,shift,advance,drop){
  const a=rotation(...low),b=rotation(...high);
  const dot=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
  const angle=Math.acos(Math.min(1,Math.abs(dot)));
  const inv=angle>.0001?1/Math.sin(angle):0;
  const l=inv?Math.sin(.57*angle)*inv:.57;
  const h=(inv?Math.sin(.43*angle)*inv:.43)*(dot<0?-1:1);
  const x=a[0]*l+b[0]*h,y=a[1]*l+b[1]*h,z=a[2]*l+b[2]*h,w=a[3]*l+b[3]*h;
  pose[id]=1-2*(y*y+z*z);pose[id+1]=2*(x*y+w*z);pose[id+2]=2*(x*z-w*y);
  pose[id+4]=2*(x*y-w*z);pose[id+5]=1-2*(x*x+z*z);pose[id+6]=2*(y*z+w*x);
  pose[id+8]=2*(x*z+w*y);pose[id+9]=2*(y*z-w*x);pose[id+10]=1-2*(x*x+y*y);
  for(let i=0;i<3;i++)pose[id+12+i]=anchor[i]-pose[id+8+i]*anchor[2];
  pose[id+12]+=shift;pose[id+13]+=advance;pose[id+14]-=drop;
}
