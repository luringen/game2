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
  // When E is active its actual doubles perform the crossing slash and
  // return to their anchors. The unassisted attack keeps its afterimages.
  const doubles=cue.echoes?.length?f.doubles:null;
  const count=doubles?.length||2;
  const copies=cue.flanks??=[];
  copies.length=count;
  for(let i=0;i<count;i++){
    copies[i]??={echo:true,ambush:true};
    const flank=copies[i],side=i?1:-1;
    const a=cue.a+side*(Math.PI*.57);
    flank.x=x-reach*Math.cos(a);
    flank.y=y-reach*Math.sin(a);
    flank.angle=a;
    flank.opacity=.8*strength;
    flank.fade=.76*(1-strength);
    flank.blur=4*phase*(1-phase);
    const d=doubles?.[i];
    if(d){
      const u=smooth(phase)*(1-smooth(land/.28));
      flank.x=d.x+(x-66*Math.cos(a)-d.x)*u;
      flank.y=d.y+(y-66*Math.sin(a)-d.y)*u;
      const from=d.veilCast?.a??d.angle;
      flank.angle=from+Math.atan2(Math.sin(a-from),Math.cos(a-from))*u;
      flank.opacity=.86*clamp((d.until-time)*4);
      flank.fade=0;
    }
    // Share the original charge, slash and recovery clocks, including
    // mid-cast snapshot restoration and server correction on impact.
    flank.veilCast??={slot:"r",wind:cue.wind,travel:cue.travel};
    flank.veilCast.a=flank.angle;
    flank.veilCast.at=cue.at;
  }
  return copies;
}
