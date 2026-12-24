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
// Load the front leg before mid-stance, then push the pelvis forward
// and up. The spine unwinds while the opposite shoulder is still rising.
const run={
  drop:[.058,.026,-.019,-.046,-.036,.016,.058,.026,-.019,-.046,-.036,.016],
  load:[-.067,-.051,-.017,.014,.036,.059,.067,.051,.017,-.014,-.036,-.059],
  hip:[-.049,-.154,-.231,-.217,-.159,-.075,.049,.154,.231,.217,.159,.075],
  ribs:[-.105,.033,.153,.245,.257,.206,.105,-.033,-.153,-.245,-.257,-.206],
  humerus:[-.19,.205,.604,.866,.823,.563,.216,-.136,-.455,-.678,-.705,-.52],
  elbow:[1.05,1.21,1.435,1.54,1.48,1.29,1.1,.94,.76,.635,.688,.85],
};

// The walk/run clocks share contact phases. The arm muscles trail the
// leading leg, even when travel is sideways or backwards relative to aim.
export function strideLayers(phase,forward,side,gait,sprint,attack){
  const sample=(key,at=phase)=>mix(track(walk[key],at),track(run[key],at),sprint);
  const weight=gait*(1-.82*attack);
  const drop=gait*sample("drop"),load=gait*sample("load");
  const shoulder=weight*(forward*sample("ribs")+.64*side*sample("ribs",phase+1.36));
  const hip=gait*(forward*sample("hip")+.56*side*sample("hip",phase+1.36));
  const chestDrop=gait*sample("drop",phase-.33);
  const sway=gait*sample("load",phase-.48);
  const lag=gait*sample("load",phase-.91);
  function arm(sign){
    const at=phase+(sign<0?0:Math.PI);
    // Swing along the direction of travel. On a side step the arm also
    // opens at the shoulder instead of just swinging forward and back.
    const pump=sample("humerus",at);
    const drive=forward*pump-.49*side*sample("humerus",at+1.38);
    const flex=sample("elbow",at-.25);
    const reach=forward*sample("humerus",at+.34)-.45*side*sample("humerus",at+1.68);
    return {
      lift:weight*(.039*reach-.23*chestDrop+.014*sign*side),
      reach:-weight*(.061*reach+.018*sign*side),
      open:weight*(.066*side*pump+.025*sign*sample("humerus",at-.33)),
      upper:-drive*(1-.8*attack),
      forearm:((flex-.54)*gait+.45*(drive-pump*gait))*(1-.78*attack),
    };
  }
  return {drop,load,hip,shoulder,chestDrop,sway,lag,
    nod:(drop-chestDrop)*.93,
    neck:gait*(chestDrop-sample("drop",phase-.67)*gait),
    axe:weight*sample("ribs",phase-.8),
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
