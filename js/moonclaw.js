import {blend,closeLoop,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {combat} from "./combat-rules.js";
import {swing} from "./void-stride.js";
import {leapRecovery,reaverMotion,windTime} from "./warlord.js";

const tau=2*Math.PI;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const scale=(v,s)=>v.map(x=>s*x);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>scale(v,1/(Math.hypot(...v)||1));
const identity=()=>[0,0,0,1];
function angles(yaw,pitch,roll){
  const q=identity();
  turn(q,yaw,pitch,roll);
  return q;
}

// One cycle per measured stride. Through stance the paw goes backwards at
// deck speed. Ease out to toe-off, fold the knee and reach for the next step.
function step(phase,span){
  const u=phase-Math.round(phase),t=Math.abs(u),plant=Math.min(.17,.305/span);
  const reach=span*plant,brake=.55*plant;
  const coast=clamp((t-plant)/brake);
  const swing=clamp((t-plant-brake)/(.5-plant-brake));
  const travel=t<plant?span*t:
    (reach+span*brake*coast*(1-.5*coast))*Math.cos(.5*Math.PI*swing);
  const lift=ease((t-plant)/(.44-plant));
  return {travel:Math.sign(u)*travel,lift,roll:lift*(u>0?.77:-.21)*ease((.5-t)/.16)};
}

export function moonclawRig(anchors,{parents,offsets,clips,supports,fps},bodyScale){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=bind.length;
  const id=Object.fromEntries(names.map((name,i)=>[name,i]));
  const frame=()=>({rot:bind.map(identity),root:[0,0,0],pos:[]});
  const rest=identity();
  const local=frame(),low=frame(),world=frame(),pose=new Float32Array(count*16);
  const takes=Object.fromEntries(Object.entries(clips).map(([name,data])=>[name,decode(data,count)]));
  const idle=closeLoop(takes.Combat_Stance);
  const contacts=[];
  const pads=new Map(Object.entries(supports).map(([name,points])=>{
    const i=id[name];
    const marker={i:i*16};
    contacts.push(marker);
    return [i,{marker,points:points.map(p=>sub(p,bind[i]))}];
  }));
  // Support planes follow the actual outer surfaces of the armoured paws.
  function height(i,q,mark=false){
    const [x,y,z,w]=q;
    const a=2*(x*z-w*y),b=2*(y*z+w*x),c=1-2*(x*x+y*y);
    let zmin=Infinity,lowPoint;
    const {points,marker}=pads.get(i);
    for(const p of points){
      const h=a*p[0]+b*p[1]+c*p[2];
      if(h<zmin){zmin=h;lowPoint=p}
    }
    if(mark)[marker.x,marker.y,marker.z]=add(lowPoint,bind[i]);
    return zmin;
  }
  // Build each chain from the original bone lengths, then blend in parent
  // space. The elbows point back, the knees forward, even at full extension.
  function setWorld(i,q){
    const [x,y,z,w]=world.rot[parents[i]];
    multiply(low.rot[i],[-x,-y,-z,w],q);
    world.rot[i]=q;
    world.pos[i]=add(world.pos[parents[i]],rotate(world.rot[parents[i]],offsets[i]));
  }
  function solve(i,end,pole){
    const start=add(world.pos[parents[i]],rotate(world.rot[parents[i]],offsets[i]));
    const k=i+1,upper=Math.hypot(...offsets[k]),lower=Math.hypot(...offsets[k+1]);
    const v=sub(end,start),axis=unit(v);
    const d=Math.min(upper+lower-.001,Math.max(Math.abs(upper-lower)+.001,Math.hypot(...v)));
    const along=(upper*upper-lower*lower+d*d)/(2*d);
    const side=unit(sub(pole,scale(axis,dot(axis,pole))));
    const bone=add(scale(axis,along),scale(side,Math.sqrt(Math.max(0,upper*upper-along*along))));
    setWorld(i,swing(offsets[k],bone));
    setWorld(k,swing(offsets[k+1],sub(scale(axis,d),bone)));
  }
  function begin(root,hips,spine,chest,neck,head){
    for(const q of low.rot){q[0]=q[1]=q[2]=0;q[3]=1}
    low.root=root;
    low.rot[0]=hips;
    world.pos[0]=root;
    world.rot[0]=hips.slice();
    setWorld(id.Spine,spine);
    setWorld(id.Spine2,chest);
    setWorld(id.Neck,neck);
    setWorld(id.Head,head);
  }
  function apply(weight){
    for(let i=0;i<count;i++)blend(local.rot[i],low.rot[i],weight);
    for(let i=0;i<3;i++)local.root[i]+=weight*(low.root[i]-local.root[i]);
  }
  // The foot joint is the hock, not the sole. Place the toe pad first
  // and solve back to the knee using the original lengths on both sides.
  function plantLeg(hip,sign,width,y,lift,roll,hock,trail=0){
    const toe=hip+3;
    const foot=angles(.06*sign,roll,.02*sign);
    const ankle=angles(.05*sign,hock,.025*sign);
    const pad=[sign*width,y,-.947-height(toe,foot)+lift];
    // When the leg trails horizontally the knee pole must rotate down
    // with it. A fixed forward pole becomes parallel to the shin at takeoff.
    solve(hip,sub(pad,rotate(ankle,offsets[toe])),[sign*.26,-1+.8*trail,.12-1.17*trail]);
    setWorld(toe-1,ankle);
    setWorld(toe,foot);
  }
  function run(phase,span,bank,forward,lateral){
    const beat=Math.cos(2*tau*phase),drive=Math.sin(tau*phase);
    const shift=Math.cos(tau*phase);
    begin([.024*shift,.17,-.092-.021*beat],
      angles(.165*drive,.08,.04*shift+.055*bank),
      angles(.028*drive,.157+.018*beat,.075*bank),
      angles(-.154*drive-.075*bank,.217-.023*beat,-.04*shift+.11*bank),
      angles(.03*bank,-.19-.03*beat,.045*bank),
      angles(.07*bank,-.72+.018*beat,.035*bank));
    for(const sign of [-1,1]){
      const arm=sign>0?id.LeftArm:id.RightArm;
      const hip=sign>0?id.LeftUpLeg:id.RightUpLeg;
      const paw=step(phase+(sign<0?.5:0),span);
      // Keep the planted leg moving with the deck even when a strike
      // turns the upper body away from the travel direction.
      const along=paw.travel*forward;
      const across=sign*paw.travel*lateral;
      const width=.253+.038*paw.lift+.085*Math.abs(lateral)-Math.min(.2,across);
      plantLeg(hip,sign,width,.015+along,
        paw.lift*(.228+.064*drive*sign),paw.roll*forward,-.39+.65*along+.28*paw.lift);
      // Counter-swing on the same side as the driving leg. Lead with the
      // shoulder, then elbow and wrist, with a slightly stronger right arm.
      const pump=sign*Math.sin(tau*phase-.09)*(.955-.045*sign);
      setWorld(arm-1,angles(-.31*drive-.065*bank,.14,sign*.15));
      setWorld(arm,swing(offsets[arm+1],[sign*.35,.27-.94*pump,-.83+.28*Math.max(0,-pump)]));
      setWorld(arm+1,swing(offsets[arm+2],[sign*.09,-.61-.49*pump,-.55+.58*pump]));
      setWorld(arm+2,angles(.075*sign,-.37-.5*pump,-.31*sign));
    }
  }

  // Groundbreaker is a separate in-place take. Its clock follows the
  // validated segment. Neither GLB root translation nor a second XY arc
  // is added to the motion already supplied by updateLeap.
  function predatorLeap(u,reach,compression){
    const launch=ease((u-.115)/.22),land=ease((u-.69)/.31);
    const air=launch*(1-land),load=1-launch;
    const slash=ease((u-.696)/.298);
    const pitch=air*(.282+.235*reach);
    const tuck=ease((u-.102)/.25)*(1-ease((u-.68)/.32));
    const stretch=ease((u-.24)/.48);
    const yaw=.16*load+(.16+.12*stretch)*air-.25*slash;
    begin([0,.17+.04*air,-.284+.242*air+.044*load-.043*compression],
      angles(-yaw*.43,.21+pitch*.71,0),
      angles(.25*yaw,.4+pitch,.025*air),
      angles(yaw,.49+pitch,.052*air-.087*slash),
      angles(.035,-.264-.35*air,0),
      angles(.02,-.75-.08*air,.032*slash));
    for(const sign of [-1,1]){
      const arm=sign>0?id.LeftArm:id.RightArm,hip=sign>0?id.LeftUpLeg:id.RightUpLeg;
      // Trail the legs behind the pelvis at different extensions. Bring
      // the pads under the body before opening to the wide impact stance.
      plantLeg(hip,sign,.315+.098*land-.11*tuck,
        .102+sign*(.155*load+.095*land)+(.65+.09*reach+sign*(.024+.04*stretch))*tuck,
        (.059+.052*reach-sign*.036)*tuck,.93*tuck,-.3+.89*tuck,tuck);
      const lead=sign<0;
      const cut=ease((u-(lead?.695:.75))/(lead?.305:.25));
      const extend=ease((u-(lead?.13:.18))/.23);
      setWorld(arm-1,angles(yaw-sign*(.54*extend+.24*cut),.31+.24*air,sign*(.11+.18*air)));
      setWorld(arm,swing(offsets[arm+1],[sign*(.35+.17*air-.31*cut),
        .73-1.78*extend+.55*cut,-.85+air*(.54+.12*reach)-.04*cut]));
      setWorld(arm+1,swing(offsets[arm+2],[sign*(.12-.41*cut),
        -.59-.53*extend+.56*cut,-.58+air*(.39-.1*sign+.15*stretch)-.56*cut]));
      setWorld(arm+2,angles(sign*(.12-.46*cut),-.44-.55*air+.36*cut,-sign*(.5-.32*air)));
    }
  }

  return (f,t,a)=>{
    const phase=(f.stride||0)/tau,fall=f.fallPhase||0;
    const motion=reaverMotion(f,t),cast=f.riftCast;
    const take=cast?.slot==="e"?cast:cast?.landing;
    const wind=take?windTime(take):.5;
    // A landing confirmation can arrive a tick either side of the estimate.
    // Synchronize the strike and recovery to the same event as the hit FX.
    const age=!take?Infinity:take.contact!=null?wind+(t-take.contact):
      f.leap?.cast===take?Math.min(t-take.time,wind*.984):t-take.time;
    const u=clamp(age/wind);
    const recovery=clamp((age-wind)/leapRecovery);
    const weight=ease(u/.136)*(1-ease((recovery-.1)/.9));
    const gait=ease(f.gait||0)*(1-ease(fall*5));
    sample(local,idle,t*fps/(idle.length-1),1);
    local.root[0]=0;local.root[1]=.16;
    for(const q of local.rot)blend(q,rest,.59);
    turn(local.rot[id.Head],-.14,-.54,0);
    if(gait>0){
      const x=f.footX??Math.cos(a),y=f.footY??.484*Math.sin(a);
      const axis=Math.atan2(y/.484,x),drive=clamp(Math.hypot(x,y)*3);
      const span=(2.04+1.63*(f.runWeight||0))/bodyScale/Math.hypot(Math.cos(axis),.484*Math.sin(axis));
      run(phase,span,f.turnLean||0,Math.cos(a-axis)*drive,Math.sin(a-axis)*drive);
      apply(gait);
    }
    let jump=0;
    for(const layer of motion.layers){
      if(layer.slot==="move"||layer.slot==="e")continue;
      const landing=layer.slot==="r";
      const clip=landing?takes.Basic_Jump:layer.slot==="q"?takes.Triple_Combo_Attack:takes.Right_Hand_Sword_Slash;
      const key=landing?layer.frame:layer.slot==="q"?31+layer.frame*.52:9+(layer.frame-24)*.86;
      sample(low,clip,key/(clip.length-1),1,false);
      if(landing)jump+=layer.weight*Math.max(0,low.root[2]-.03);
      for(let i=0;i<count;i++){
        const legs=i>=id.LeftUpLeg;
        blend(local.rot[i],low.rot[i],layer.weight*(landing?.94:legs?.35*(1-gait):i===0?.52*(1-gait):.94));
      }
    }
    if(weight>0){
      const range=combat.kits.rift.e[2],reach=clamp((take.distance??range)/range);
      // Bend into the load just after first contact, then spring back.
      predatorLeap(u,reach,Math.sin(Math.PI*clamp(recovery*2.7)));
      apply(weight);
      const flight=clamp((u-.115)/.885);
      jump=(.13+.308*reach)*4*flight*(1-flight);
    }
    if(fall){
      sample(local,takes.idle_to_push_up,fall,ease(6*fall),false);
      local.root[0]=0;local.root[1]=.14;
    }
    // The exported claws are rigid weapons spanning the finger bones.
    for(const hand of [id.LeftHand,id.RightHand]){
      for(let i=hand+1;i<=hand+2;i++){
        const q=local.rot[i];q[0]=q[1]=q[2]=0;q[3]=1;
      }
    }
    worldPose(local,parents,offsets,world);
    let floor=Infinity;
    for(const i of pads.keys()){
      const margin=(i===id.LeftHand||i===id.RightHand)?.012:.003;
      floor=Math.min(floor,world.pos[i][2]+height(i,world.rot[i],true)-margin);
    }
    // Preserve flight between footfalls and during the tucked leap.
    const gap=-.95-floor;
    const lift=gap<0?gap*(1-Math.max(gait,weight)):gap;
    for(let i=0;i<count;i++){
      world.pos[i][2]+=lift;
      matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    }
    const socket=world.pos[id.RightHandMiddle1];
    const c=Math.cos(a),s=Math.sin(a);
    const project=([x,y,z])=>({x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6});
    const tip=project(socket),leap=jump*.875*31.2/29;
    if(take?.trail&&age>=wind*.22&&age<wind+.072&&!fall){
      // Bind to the distal blades, projecting with the same lift and foot
      // pivot as the character pass. The hand bones are rigid here.
      tip.claws=[id.LeftHand,id.RightHand].map((i,j)=>{
        const p=project(add(world.pos[i],rotate(world.rot[i],[j?-.054:.054,-.348,-.397])));
        return {x:p.x*bodyScale,y:(p.y-34.8*leap)*bodyScale+22*(1-bodyScale)};
      });
    }
    return {pose,socket,contacts,power:motion.power,raise:motion.raise*(1-weight),draw:0,leap,tip};
  };
}
