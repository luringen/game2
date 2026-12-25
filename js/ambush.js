// The flankers are render records only. They are never added to fighters,
// sent over the wire or used for projectile, collision or damage queries.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function ambushFlanks(f,time,fighters){
  const cue=f.veilCast;
  if(cue?.slot!=="r"||!cue.focus||!cue.travel||f.respawn||f.stun)return;
  const age=time-cue.at,land=age-cue.wind-cue.travel;
  if(age<0||land>=.28)return;
  // Track a moving victim only within the original strike's reach. A
  // dodge or blink must not drag the illusion across the map.
  if(land<0&&cue.focusId!=null&&fighters){
    const target=fighters.find(v=>v.id===cue.focusId);
    if(target&&Math.hypot(target.x-cue.tx,target.y-cue.ty)<=115){
      cue.focus[0]=target.x;
      cue.focus[1]=target.y;
    }
  }
  const [x,y]=cue.focus;
  const phase=clamp((age-cue.wind)/cue.travel);
  const reach=66+142*(1-smooth(phase));
  const strength=smooth(age/.135)*(1-smooth(land/.28));
  const copies=cue.flanks??=[{echo:true,ambush:true},{echo:true,ambush:true}];
  for(let i=0;i<2;i++){
    const flank=copies[i],side=i?1:-1;
    const a=cue.a+side*(Math.PI*.57);
    flank.x=x-reach*Math.cos(a);
    flank.y=y-reach*Math.sin(a);
    flank.angle=a;
    flank.opacity=.8*strength;
    flank.fade=.76*(1-strength);
    flank.blur=4*phase*(1-phase);
    // Share the original charge, slash and recovery clocks, including
    // mid-cast snapshot restoration and server correction on impact.
    flank.veilCast??={slot:"r",wind:cue.wind,travel:cue.travel,a};
    flank.veilCast.at=cue.at;
  }
  return copies;
}
