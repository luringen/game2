import {bodyLayers,blend,closeLoop,plantIdle,decode,matrix,multiply,rotate,sample,turn,worldPose} from "./skin.js";
import {combat} from "./combat-rules.js";
import {footAnchor} from "./ground-contact.js";
import {swing} from "./void-stride.js";
import {clawOffset,leapRecovery,reaverMotion,windTime,shortLeap} from "./warlord.js";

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

export function moonclawRig(anchors,{parents,offsets,clips,supports,fps},bodyScale){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=bind.length;
  const id=Object.fromEntries(names.map((name,i)=>[name,i]));
  const frame=()=>({rot:bind.map(identity),root:[0,0,0],pos:[]});
  const layers=bodyLayers(id,parents);
  const rest=identity();
  const local=frame(),low=frame(),world=frame(),pose=new Float32Array(count*16);
  const takes=Object.fromEntries(Object.entries(clips).map(([name,data])=>[name,decode(data,count)]));
  const idle=plantIdle(closeLoop(takes.Combat_Stance),id,parents),sprint=closeLoop(takes.RunFast);
  // This take sweeps left with the right paw. Reflect its pose about
  // the sagittal plane once to lead with the left, sharing the hit key.
  const opposite=names.map(name=>id[name.replace(/^(Left|Right)/,s=>s==="Left"?"Right":"Left")]);
  const leftSlash=takes.Left_Slash.map(({root,rot})=>{
    const mirrored=new Float32Array(rot.length);
    for(let i=0;i<count;i++){
      const j=4*opposite[i],k=4*i;
      mirrored[k]=rot[j];mirrored[k+1]=-rot[j+1];
      mirrored[k+2]=-rot[j+2];mirrored[k+3]=rot[j+3];
    }
    return {root:[-root[0],root[1],root[2]],rot:mirrored};
  });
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
  function solve(i,end,pole,authored=0){
    const start=add(world.pos[parents[i]],rotate(world.rot[parents[i]],offsets[i]));
    const k=i+1,upper=Math.hypot(...offsets[k]),lower=Math.hypot(...offsets[k+1]);
    const v=sub(end,start),axis=unit(v);
    const d=Math.min(upper+lower-.001,Math.max(Math.abs(upper-lower)+.001,Math.hypot(...v)));
    const along=(upper*upper-lower*lower+d*d)/(2*d);
    const side=unit(sub(pole,scale(axis,dot(axis,pole))));
    const bone=add(scale(axis,along),scale(side,Math.sqrt(Math.max(0,upper*upper-along*along))));
    const thigh=swing(offsets[k],bone),shin=swing(offsets[k+1],sub(scale(axis,d),bone));
    if(authored){
      blend(thigh,world.rot[i],authored);
      blend(shin,world.rot[k],authored);
    }
    setWorld(i,thigh);
    setWorld(k,shin);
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
  // Bake the two punches once. Retain the mirrored take's footwork and
  // weight shift, but lead the strike with the rib cage, then the shoulder
  // and finally the knuckles. The original contact key is frame 22.75.
  const punchStart=19.65,punchEnd=25,steps=24;
  function punchTrack(clip,side){
    const arm=side>0?id.LeftArm:id.RightArm;
    const guard=side>0?id.RightArm:id.LeftArm;
    return Array.from({length:steps+1},(_,i)=>{
      const key=punchStart+(punchEnd-punchStart)*i/steps;
      sample(low,clip,key/(clip.length-1),1,false);
      turn(low.rot[id.Hips],0,.50,0);
      worldPose(low,parents,offsets,world,0,1);
      const drive=ease((key-20.46)/2.55),reach=ease((key-21.1)/1.65);
      const cross=ease((key-21.71)/2.67),recover=ease((key-24.27)/.73);
      const twist=.46-1.02*drive-.15*cross+.20*recover;
      const lean=.22+.31*drive-.14*recover;
      setWorld(id.Spine,angles(side*twist*.56,lean,0));
      setWorld(id.Spine2,angles(side*twist,lean,side*(.20*drive-.09)));
      setWorld(id.Neck,angles(-side*.08,-.14,0));
      setWorld(id.Head,angles(-side*.06,-.26,0));

      // Chamber with a folded elbow, extend through the aim axis and
      // let the second hand come up from below the first one's path.
      const upperZ=side>0?-.42+.01*reach:-.84+.54*reach;
      const foreZ=side>0?.26-.44*reach:-.32+.24*reach;
      setWorld(arm-1,angles(side*(.40-1.54*drive-.14*cross+.25*recover),.23,side*(.22*drive-.12)));
      setWorld(arm,swing(offsets[arm+1],[side*(.70-.65*reach-.58*cross+.39*recover),
        .63-1.63*reach+1.14*recover,upperZ-.68*recover]));
      setWorld(arm+1,swing(offsets[arm+2],[side*(.08-.24*reach-.72*cross+.15*recover),
        -1+.43*cross,foreZ+.36*recover]));
      setWorld(arm+2,angles(side*(.24-.31*reach-1.08*cross+.32*recover),
        (side>0?-.63:-.86)+.15*reach+.16*recover,-side*(.09+.40*reach)));

      // The free hand stays in guard and pulls back as a counterweight.
      setWorld(guard-1,angles(side*(.40-1.14*drive),.24,side*.08));
      setWorld(guard,swing(offsets[guard+1],[-side*(.52+.28*drive),-.32+1.09*drive,-.85+.22*drive]));
      setWorld(guard+1,swing(offsets[guard+2],[side*(.19-.26*drive),-1,.28-.38*drive]));
      setWorld(guard+2,angles(side*(.25-.44*drive),-.36+.21*drive,side*.13));
      return {root:low.root.slice(),rot:new Float32Array(low.rot.flat())};
    });
  }
  const punches=[punchTrack(leftSlash,1),punchTrack(takes.Left_Slash,-1)];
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
  // Limit only the visual paw's recovery speed on abrupt input reversals.
  // Cache in map coordinates, per actor. Replaying a shadow or trail pass
  // at the same timestamp must use exactly the same previous sample.
  function recoverPaw(step,f,i,pad,time,a,u){
    const paw=(step.paws??=[{},{}])[i];
    if(paw.time!==time){
      paw.x=paw.nextX;paw.y=paw.nextY;paw.prev=paw.time;
    }
    const s=Math.sin(a),c=Math.cos(a),dt=time-paw.prev;
    let x=f.x+step.scale*(s*pad[0]-c*pad[1]);
    let y=f.y-.484*step.scale*(c*pad[0]+s*pad[1]);
    if(dt>0&&dt<.09){
      const dx=x-paw.x,dy=y-paw.y;
      const limit=dt*step.scale*(8+4*ease((u-.09)/.18));
      const release=1-clamp(limit/Math.hypot(dx,dy));
      if(release>0){
        x-=dx*release;y-=dy*release;
        pad[0]-=release*(s*dx-c*dy/.484)/step.scale;
        pad[1]+=release*(c*dx+s*dy/.484)/step.scale;
      }
    }
    paw.time=time;paw.nextX=x;paw.nextY=y;
  }
  // Meshy's Sprint 3 is exported as RunFast. Play its 14 intervals once
  // per world stride, so even full-speed running is slower than 30 fps.
  // The left pad supports at key 1.65 and the right half a cycle later.
  function run(clip,phase,span,bank,forward,lateral,f,time,a,gait){
    sample(low,clip,phase+1.65/(clip.length-1),1);
    low.root[1]-=.085;
    low.root[2]-=.092;
    turn(low.rot[id.Spine2],-.04*bank,0,.07*bank);
    // Keep the deep chest lean, looking ahead instead of into the deck.
    turn(low.rot[id.Neck],0,-.28,0);
    turn(low.rot[id.Head],0,-.7,0);
    const step=f?.stormStep;
    if(step){
      // A paw contacts the deck below the hock. Give this shorter chain
      // room to flex when the foot is out on the deep axis of the map.
      const beat=Math.cos(phase*tau);
      low.root[0]=.028*beat;
      low.root[2]-=.046+(.067+.028*Math.abs(step.travelY||0))*beat*beat;
    }
    worldPose(low,parents,offsets,world,0,1);
    for(const sign of [-1,1]){
      const hip=sign>0?id.LeftUpLeg:id.RightUpLeg;
      const half=phase+(sign<0?.5:0),u=half-Math.round(half);
      const plant=step?Math.min(.178,(.39-.051*f.runWeight)/span):Math.min(.143,.304/span),t=Math.abs(u);
      const swingWeight=ease((t-plant)/(.312-plant));
      // Set the support below the hip even during a broadside approach.
      const base=sign*.214;
      const anchor=step&&footAnchor(step,f,time,sign>0?0:1,u,plant,.056,
        f.dodgeT||f.leap||f.airborne||f.grapple?0:gait,a,base,.044);
      if(t>=.375&&!step)continue;
      // Preserve the GLB's knee lift and trailing kick. Lock the pad to
      // deck speed through support, blending back into the authored swing.
      const toe=hip+3;
      worldPose(low,parents,offsets,world,hip,toe+1);
      const travel=span*Math.sign(u)*(Math.min(t,plant)+.05*(1-Math.exp(-Math.max(0,t-plant)/.05)));
      const along=travel*forward;
      const width=.195+.105*Math.abs(lateral)-Math.min(.185,sign*travel*lateral);
      const foot=angles(.06*sign,0,.02*sign);
      const ankle=angles(.05*sign,-.235+.42*along,.025*sign);
      // The sprint folds the toes by over 120 degrees in three keys.
      // Ease into that curl over the whole recovery with room to pivot.
      const curl=step?ease((t-plant)/(.375-plant))*(.62+.2*f.runWeight):swingWeight;
      blend(foot,world.rot[toe],curl);
      blend(ankle,world.rot[toe-1],curl);
      const pad=world.pos[toe],heel=height(toe,foot);
      if(step){
        // The large rear extension in RunFast belongs to the direction
        // of travel even when a claw attack keeps the muzzle on target.
        const sweep=pad[1]-low.root[1];
        const support=.37+.29*Math.max(0,forward);
        pad[0]=sign*Math.max(.065,sign*(pad[0]-.31*lateral*sweep));
        pad[1]=low.root[1]+sweep*forward*support;
        pad[2]-=(1-f.runWeight)*.23;
      }
      const clearance=.124*ease((t-plant)/(.222-plant));
      pad[0]=sign*width*(1-swingWeight)+pad[0]*swingWeight;
      pad[1]=(.044+along)*(1-swingWeight)+pad[1]*swingWeight;
      if(anchor){
        const c=Math.cos(a),s=Math.sin(a);
        const X=(anchor.x-f.x)/step.scale,Y=(f.y-anchor.y)/(step.scale*.484);
        const dx=s*X+c*Y-pad[0],dy=-c*X+s*Y-pad[1];
        const w=ease((plant+.056-t)/.056)*ease((.59-Math.hypot(dx,dy))/.32);
        pad[0]+=w*dx;pad[1]+=w*dy;
      }
      if(step&&!f.dodgeT&&!f.leap&&!f.airborne&&!f.grapple)
        recoverPaw(step,f,sign>0?0:1,pad,time,a,t);
      pad[2]=-.947-heel+Math.max(clearance,(pad[2]+heel+.947)*swingWeight);
      solve(hip,sub(pad,rotate(ankle,offsets[toe])),[sign*.16,-1,-.15],step?0:ease((t-.257)/.118));
      setWorld(toe-1,ankle);
      setWorld(toe,foot);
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
    const short=shortLeap(take);
    const wind=take?windTime(take):.5;
    // A landing confirmation can arrive a tick either side of the estimate.
    // Synchronize the strike and recovery to the same event as the hit FX.
    const age=!take?Infinity:take.contact!=null?wind+(t-take.contact):
      f.leap?.cast===take?Math.min(t-take.time,wind*.984):t-take.time;
    const u=clamp(age/wind);
    const recovery=clamp((age-wind)/leapRecovery);
    const weight=short?0:ease(u/.136)*(1-ease((recovery-.1)/.9));
    const gait=ease((f.gait||0)/(f.stormStep ? .86 : 1))*(1-ease(fall*5));
    sample(local,idle,t*fps/(idle.length-1),1);
    local.root[0]=0;local.root[1]=.16;
    for(const q of local.rot)blend(q,rest,.59);
    turn(local.rot[id.Head],-.14,-.54,0);
    if(gait>0){
      const step=f.stormStep;
      const x=f.footX??Math.cos(a),y=f.footY??.484*Math.sin(a);
      const axis=step?.axis??Math.atan2(y/.484,x);
      const length=step?step.length/step.scale:(2.04+1.63*(f.runWeight||0))/bodyScale;
      const span=length/Math.hypot(Math.cos(axis),.484*Math.sin(axis));
      // When the input reverses, the filtered velocity passes through
      // zero. Never normalize that tiny vector into a half-turn.
      const drive=step?Math.min(1,Math.hypot(x,y)):clamp(Math.hypot(x,y)*3);
      run(sprint,phase,span,f.turnLean||0,Math.cos(a-axis)*drive,Math.sin(a-axis)*drive,f,t,a,gait);
      if(f.stormStep)f.stormStep.plantAt=t;
      apply(gait);
    }
    let jump=0,finishing=0;
    for(const layer of motion.layers){
      if(layer.slot==="move"){
        // Hellrush can start from rest, with no keyboard stride at all.
        // Lock the exported RunFast cycle to the validated travel clock.
        run(sprint,layer.phase,3.67/bodyScale,0,1,0);
        turn(low.rot[id.Spine2],0,.16,0);
        apply(layer.weight);
        continue;
      }
      if(layer.slot==="e"&&!short)continue;
      const landing=layer.slot==="r"||layer.slot==="e";
      const spin=layer.slot==="q";
      if(layer.claw){
        // Sequential overlays must not mix a third (running) arm pose
        // into the middle of a direct paw-to-paw crossfade.
        const next=motion.layers[1];
        const w=layer===motion.layers[0]&&next?.claw?
          Math.min(1,layer.weight/(1-next.weight)):layer.weight;
        if(layer.name==="Basic_Jump"){
          const clip=takes[layer.name];
          sample(low,clip,layer.frame/(clip.length-1),1,false);
          finishing=layer.weight;
          jump+=finishing*Math.max(0,low.root[2])*.48;
          low.root[2]=Math.min(0,low.root[2]);
          layers.overlay(local,low,w,finishing);
        }else{
          sample(low,punches[layer.swing],(layer.frame-punchStart)/(punchEnd-punchStart),1,false);
          layers.overlay(local,low,w,.32*w*(1-gait));
        }
        continue;
      }
      const clip=landing?takes.Basic_Jump:spin?takes.Axe_Spin_Attack:takes.Right_Hand_Sword_Slash;
      const key=landing?layer.frame:spin?layer.frame+Math.max(0,layer.frame-29)*.64:9+(layer.frame-24)*.86;
      sample(low,clip,key/(clip.length-1),1,false);
      if(landing){
        const lift=layer.slot==="e"?Math.max(0,low.root[2]-.03)*clamp((1-u)*7):Math.max(0,low.root[2]-.03);
        jump+=layer.weight*lift;
      }
      if(landing){
        for(let i=0;i<count;i++)blend(local.rot[i],low.rot[i],layer.weight*.94);
      }else if(spin){
        // Q turns through a full revolution. Carry the turn on
        // the hips, never through a planted spine or a half-weight yaw flip.
        const hip=local.rot[id.Hips],keyHip=low.rot[id.Hips],w=layer.weight;
        const yaw=2*Math.atan2(keyHip[2],keyHip[3]);
        turn(hip,Math.atan2(Math.sin(yaw),Math.cos(yaw))*w,0,0);
        blend(hip,keyHip,w*(1-gait));
        for(const i of layers.legs)blend(local.rot[i],low.rot[i],w*.68*(1-gait));
        for(const i of layers.upper)blend(local.rot[i],low.rot[i],w);
      }else{
        layers.overlay(local,low,layer.weight*.94,layer.weight*.4*(1-gait));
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
    const lift=gap<0?gap*(1-Math.max(gait*(1-finishing),weight)):gap;
    for(let i=0;i<count;i++){
      world.pos[i][2]+=lift;
      matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    }
    const socket=world.pos[id.RightHandMiddle1];
    const c=Math.cos(a),s=Math.sin(a);
    const [up,depth]=f.previewPitch||[.875,.484];
    const project=([x,y,z])=>({x:37.44*(s*x-c*y),y:-37.44*(depth*(c*x+s*y)+up*z)-9.6});
    const tip=project(socket),leap=jump*.875*31.2/29;
    const swipe=cast?.claw&&cast.trail&&Math.abs(clawOffset(cast,t))<.14;
    if(!fall&&(f.skin==="eclipse_fang"||swipe||take?.trail&&age>=wind*.22&&age<wind+.072)){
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
