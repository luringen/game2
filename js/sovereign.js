import {bodyLayers,closeLoop,decode,matrix,multiply,rotate,sample,turn} from "./skin.js";

// Client-side release cues. The server still owns shot creation and damage.
// "r" in a shot event is Thunderpiercer (M2). Wrath is a timed beam.
export const releaseTime={a:.063,r:.09,gale:.09,thunder:1,wrath:.4};
const tau=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,k)=>a+(b-a)*k;
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const unit=v=>{const h=Math.hypot(...v)||1;return v.map(x=>x/h)};
const windowed=(age,rise,hold,end)=>ease(age/rise)*(1-ease((age-hold)/(end-hold)));
const identity=()=>[0,0,0,1];

function swing(from,to){
  const [x,y,z]=unit(from),[a,b,c]=unit(to);
  return unit([y*c-z*b,z*a-x*c,x*b-y*a,1+x*a+y*b+z*c]);
}
function local(parent,q){
  const result=[];
  multiply(result,[-parent[0],-parent[1],-parent[2],parent[3]],q);
  return result;
}
function blend(q,target,w){
  if(w<=0)return;
  const d=q[0]*target[0]+q[1]*target[1]+q[2]*target[2]+q[3]*target[3]<0?-w:w;
  for(let j=0;j<4;j++)q[j]=q[j]*(1-w)+target[j]*d;
  const length=Math.hypot(...q);
  for(let j=0;j<4;j++)q[j]/=length;
}

// Authored upper-body keys in chest space. Convert the elbow, forearm and
// palm directions into local rotations once, on this skeleton's bind pivots.
// The short anticipation lets the opposite arm wind up during a burst.
const strike=[
  // time, clavicle yaw, upper arm, forearm, palm
  [0,    -.04,[.49,-.15,-.88],[-.38,-.88,.27],[-.12,-.87,.31]],
  [.022, -.27,[.67,.45,-.66],[-.11,-.86,.50],[.06,-.93,.36]],
  [.044,  .02,[.53,-.65,-.53],[-.47,-.82,.38],[-.35,-.92,.17]],
  [releaseTime.a,.29,[.06,-1,.02],[-.18,-1,.09],[-.18,-1,.08]],
  [.085, .22,[.11,-1,.09],[-.28,-1,.16],[-.25,-1,.20]],
  [.126, .05,[.57,-.44,-.67],[-.46,-.91,.37],[-.31,-.87,.38]],
  [.212,-.04,[.48,-.17,-.87],[-.31,-.88,.24],[-.24,-.93,.12]]
];
const pierce=[
  [0,0,[.55,-.25,-.87],[-.38,-.8,.33],[-.3,-1,.07]],
  [.041,-.08,[.58,-.54,-.74],[-.75,-.7,.31],[-.53,-.79,.43]],
  [releaseTime.r,.24,[.15,-1,-.28],[-.5,-1,.19],[-.29,-1,.04]],
  [.13,.19,[.29,-1,-.13],[-.61,-1,.25],[-.32,-1,.07]],
  [.22,.06,[.67,-.59,-.41],[-.59,-.89,.38],[-.35,-.9,.18]],
  [.40,0,[.58,-.32,-.81],[-.37,-.76,.46],[-.27,-.82,.32]]
];
function armTrack(keys,limb,offsets){
  const {sign,fore,hand,palm}=limb;
  const mirror=([x,y,z])=>[x*sign,y,z];
  return keys.map(([time,yaw,upper,lower,fist])=>{
    const clavicle=identity();
    turn(clavicle,-sign*yaw,0,0);
    const a=swing(offsets[fore],mirror(upper)),b=swing(offsets[hand],mirror(lower));
    return {time,rot:[clavicle,local(clavicle,a),local(a,b),local(b,swing(palm,mirror(fist)))]};
  });
}
function layerArm(rot,limb,track,age,weight){
  let j=1;
  while(j<track.length-1&&age>track[j].time)j++;
  const a=track[j-1],b=track[j],u=ease((age-a.time)/(b.time-a.time));
  for(let i=0;i<4;i++){
    const q=a.rot[i].slice();
    blend(q,b.rot[i],u);
    blend(rot[limb.shoulder+i],q,weight);
  }
}

// Redirect the imported leg swing, then hold the supporting boot against the
// chart. All offsets are in the original bind space. Never move the actor root
// in world space, stretch a bone, or advance phase on a second render pass.
export function plantFeet(step,f,t,a,phase,weight,run,sprint,ids,pos,rot,bind,parents,offsets,boots){
  const c=Math.cos(a),s=Math.sin(a),scale=step.scale;
  const relative=a-step.axis,side=Math.sin(relative),forward=Math.cos(relative);
  // Shadow, trail and preview passes can sample a second phase at the
  // same timestamp. Only the first evaluation can advance foot contacts.
  const commit=step.plantAt!==t;
  step.plantAt=t;
  const thighYaw=f.legYaw*weight;
  for(let i=0;i<2;i++){
    const sign=i?-1:1,hip=i?ids.RightUpLeg:ids.LeftUpLeg,knee=hip+1,ankle=hip+2,toe=hip+3;
    const support=mix(.55,boots?.midStep??.397,run)+i*.5;
    const u=phase-support-Math.round(phase-support);
    const reach=mix(.251,.148,run)-.015*sprint;
    const contact=weight*ease((reach-Math.abs(u))/.09);
    let plant=step.plants[i];
    if(contact<.001||!plant||t-plant.t>.09||t<plant.t||plant.u>u+.1){
      plant=null;
      if(commit)step.plants[i]=null;
    }
    if(weight<.003)continue;

    const H=pos[hip],K=pos[knee],A=pos[ankle];
    const dist=(A[1]-H[1])*Math.cos(thighYaw)-(A[0]-H[0])*Math.sin(thighYaw);
    // Keep knee flexion and toe roll from the clip. Shorten the stride across
    // the body during strafes, so the recovering boot clears the other shin.
    const delta=dist*weight*(.81-.29*Math.abs(side));
    let dx=delta*(Math.sin(thighYaw)-side),dy=delta*(forward-Math.cos(thighYaw));
    dx=sign*Math.max(.052,sign*(A[0]+dx))-A[0];
    const marker=boots?[0,-.045,-.94-bind[toe][2]]:sub([sign*.32,-.206,-.94],bind[toe]);
    const ball=add(pos[toe],rotate(rot[toe],marker));
    if(contact>0){
      const x=ball[0]+dx,y=ball[1]+dy;
      if(!plant){
        // Predict mid-stance, not heel strike. In the shortened depth axis
        // the forward reach is needed on both sides of the contact frame.
        const heading=Math.atan2(.484*Math.sin(step.axis),Math.cos(step.axis));
        const span=u*step.length;
        const midX=sign*(mix(boots?.walk??.27,boots?.run??.174,run)+.106*Math.abs(side));
        const midY=mix(boots?.walkSupport??-.22,boots?.support??-.044,run);
        plant={
          x:f.x-span*Math.cos(heading)+scale*(s*midX-c*midY),
          y:f.y-span*Math.sin(heading)-scale*.484*(c*midX+s*midY)
        };
      }
      if(commit){plant.t=t;plant.u=u;step.plants[i]=plant}
      const X=(plant.x-f.x)/scale,Y=(f.y-plant.y)/(scale*.484);
      const ex=s*X+c*Y-x,ey=-c*X+s*Y-y;
      const k=contact*Math.min(1,.48/(Math.hypot(ex,ey)||1));
      dx+=ex*k;dy+=ey*k;
      // On a cross-step the supporting ankle can pass the centreline
      // briefly while the other boot is airborne. Preserve a wider base
      // at walking pace where both feet can be supporting weight.
      const clearance=.046-.17*run*Math.abs(side);
      dx=sign*Math.max(clearance,sign*(A[0]+dx))-A[0];
    }
    // The retargeted rigs resolve the floor from their own soles after IK.
    // On the foreshortened axis a plant can be beyond a short leg's reach.
    // Release horizontally there instead of yanking the hips downwards.
    const dz=boots?0:Math.max(-.065,Math.min(.04,-.941-ball[2]))*contact;
    if(Math.hypot(dx,dy,dz)<.0001)continue;
    const upper=sub(K,H),lower=sub(A,K),l=Math.hypot(...upper),r=Math.hypot(...lower);
    const axis=sub([A[0]+dx,A[1]+dy,A[2]+dz],H);
    if(boots){
      const span=Math.sqrt(Math.max(0,(l+r)**2-Math.max(0,Math.abs(axis[2])-.012)**2));
      const k=Math.min(1,span/(Math.hypot(axis[0],axis[1])||1));
      axis[0]*=k;axis[1]*=k;
    }
    const d=Math.min(l+r-.0001,Math.max(Math.abs(l-r)+.001,Math.hypot(...axis)));
    const n=unit(axis),along=(l*l-r*r+d*d)/(2*d);
    const bend=Math.sqrt(Math.max(0,l*l-along*along));
    // Swing the original bend plane with the ankle. This avoids pole flips
    // when the lower leg approaches full extension.
    const pole=rotate(swing(sub(A,H),n),upper);
    const proj=pole[0]*n[0]+pole[1]*n[1]+pole[2]*n[2];
    const across=unit(pole.map((v,j)=>v-n[j]*proj));
    const thigh=n.map((v,j)=>v*along+across[j]*bend);
    const shin=n.map((v,j)=>v*d-thigh[j]);
    const hipQ=swing(upper,thigh),kneeQ=swing(lower,shin);
    multiply(rot[hip],hipQ,rot[hip]);multiply(rot[knee],kneeQ,rot[knee]);
    pos[knee]=add(H,thigh);pos[ankle]=add(pos[knee],shin);
    // Preserve the animated foot orientation and repair the calf/cloth helpers.
    // Some exports stop at ToeBase, others include a terminal toe joint.
    const end=boots?.legEnds?.[i]??(boots?(ids[i?"RightToe_End":"LeftToe_End"]??toe)+1:hip+6);
    for(let b=toe;b<end;b++){
      const parent=parents[b];
      pos[b]=add(pos[parent],rotate(rot[parent],offsets[b]));
      if(parent===knee||parent===hip)multiply(rot[b],parent===knee?kneeQ:hipQ,rot[b]);
    }
  }
}

export function sovereignRig(anchors,{parents,clips}){
  const bind=Object.values(anchors),count=bind.length;
  const ids=Object.fromEntries(Object.keys(anchors).map((name,i)=>[name,i]));
  const offsets=bind.map((v,i)=>i?sub(v,bind[parents[i]]):v);
  const buffer=()=>({root:[0,0,0],rot:bind.map(identity)});
  const base=buffer(),layer=buffer(),pose=new Float32Array(16*count);
  const takes=Object.fromEntries(Object.entries(clips).map(([k,v])=>[k,decode(v,count)]));
  const sprint=closeLoop(takes.RunFast);
  const rests=[takes.Idle_02,takes.Idle,takes.Idle_03];
  const limbs=["Right","Left"].map((side,i)=>{
    const sign=i?1:-1;
    const limb={sign,shoulder:ids[side+"Shoulder"],arm:ids[side+"Arm"],
      fore:ids[side+"ForeArm"],hand:ids[side+"Hand"],palm:[-.014*sign,-.023,-.145]};
    limb.strike=armTrack(strike,limb,offsets);
    limb.pierce=armTrack(pierce,limb,offsets);
    return limb;
  });
  const layers=bodyLayers(ids,parents);
  function cast(clip,frame,weight,moving){
    if(weight<=0)return;
    sample(layer,clip,frame/(clip.length-1),1,false);
    // No horizontal root travel. Retain the slam's vertical compression
    // at rest and give control of the legs to the gait while travelling.
    layers.overlay(base,layer,weight,weight*(1-moving),moving>0);
  }
  return (f,t,a)=>{
    const clock=t+((String(f.id??"").at(-1)?.charCodeAt(0)||0)%13)*.39;
    const c=Math.cos(a),s=Math.sin(a),phase=(f.stride||0)/tau;
    const dash=clamp(f.dashLean||0);
    // Interpolate the server's timer between snapshots. Shift changes the
    // gait, never the world-space movement or the phase of a planted foot.
    const age=2-(f.hero?.flight||0)+Math.max(0,t-(f.heroAt??t));
    const rush=f.fallen?0:windowed(age,.115,1.84,2);
    const beam=t-(f.beamAt??-10),out=t-(f.beamRelease??-10);
    const live=!!f.hero?.wrath,brace=live?ease(beam/.14):1-ease(out/.26);
    const gait=Math.max(clamp(f.gait||0),dash)*(1-brace);
    const run=Math.max(clamp(f.runWeight||0),dash);
    const {rot,root}=base,step=f.stormStep;
    // The supplied bind pose is the square, relaxed stance. Let the chest
    // breathe over planted feet without starting a Meshy idle on every stop.
    for(const q of rot){q[0]=q[1]=q[2]=0;q[3]=1}
    root[0]=bind[0][0];root[1]=bind[0][1];root[2]=.95+bind[0][2];
    const breath=Math.sin(clock*2.35),sway=Math.sin(clock*1.67);
    turn(rot[ids.Spine],.014*sway,.019*breath,.026*sway);
    turn(rot[ids.Spine2],0,.017*breath,-.013*sway);
    turn(rot[ids.Neck],-.01*sway,-.028*breath,-.009*sway);
    for(const {sign,shoulder,arm} of limbs){
      turn(rot[shoulder],-.024*sign*breath,0,-.029*sign*breath);
      turn(rot[arm],0,.033*Math.sin(clock*2.35-.42),.023*sign*breath);
    }
    const rest=(f.restFade?.at??f.archonRest??0)-9;
    if(rest>=0){
      const clip=rests[Math.floor(rest/16)%rests.length];
      const elapsed=rest%16,duration=(clip.length-1)/30;
      const weight=(f.restFade?.weight??1)*windowed(elapsed,.4,duration-.4,duration);
      if(weight>0){
        sample(base,clip,elapsed/duration,weight,false);
        root[1]-=weight*clip[0].root[1];
      }
    }
    sample(base,takes.Walking,phase,gait);
    sample(base,takes.Running,phase,gait*run);
    // Left toe support is at key 3/14 in RunFast and 8/19 in Running.
    // The new take is in place and has its own centred root.
    const sprintWeight=rush*run*(1-dash);
    const sprintPhase=3/14-8/19;
    sample(base,sprint,phase+sprintPhase,gait*sprintWeight);
    root[1]-=.02*gait*(1-sprintWeight);
    if(f.reverseStep){
      sample(layer,takes.Walking,1.08-phase,1);
      sample(layer,takes.Running,.82-phase,run);
      sample(layer,sprint,.82-phase+sprintPhase,sprintWeight);
      for(let i=ids.LeftUpLeg;i<=ids.Bone_017;i++)blend(rot[i],layer.rot[i],gait*f.reverseStep);
    }
    const yaw=(f.legYaw||0)*gait;
    if(!step){turn(rot[0],yaw,0,0);turn(rot[ids.Spine],-yaw,0,0)}
    const q=t-(f.galeAt??-10),e=t-(f.fallAt??-10);
    const sweep=windowed(q,.065,.22,.52),slam=windowed(e,.16,1.12,1.54);
    const gather=windowed(e,.24,.93,1.08);
    // Upward lift, knuckles against the deck, palms extended. Skip the
    // long pre-roll and retime each take around the actual release key.
    cast(takes.Charged_Spell_Cast,q<releaseTime.gale?44+11*q/releaseTime.gale:55+25*(q-releaseTime.gale)/.43,sweep,gait);
    cast(takes.Charged_Ground_Slam,e<releaseTime.thunder?54*e:54+36*(e-1)/.54,slam,gait);
    const beamFrame=beam<releaseTime.wrath?32*beam/releaseTime.wrath:32+46*clamp((beam-.4)/2.4);
    cast(takes.mage_soell_cast_3,live?beamFrame:mix(beamFrame,99,ease(out/.26)),brace,0);

    let heavy=-1;
    const launches=f.launches??(f.firedAt!=null?[{at:f.firedAt,slot:f.gunSlot,hand:f.castHand??0}]:[]);
    for(const shot of launches)if(shot.slot==="r"&&shot.at<=t)heavy=t-shot.at;
    const thrust=windowed(heavy,.039,.18,.4)*(1-brace);
    const force=Math.max(gather,slam*.6,sweep,brace,thrust);
    let torque=0;
    const energy=limbs.map((limb,i)=>{
      let strength=0;
      // Include the previous punch's recoil until the new key takes over.
      for(const shot of launches){
        if(shot.hand!==i||shot.slot!=="a")continue;
        const age=t-shot.at,w=windowed(age,.024,.094,.212)*(1-thrust)*(1-brace);
        if(!w)continue;
        layerArm(rot,limb,limb.strike,age,w);
        strength=Math.max(strength,w);
        torque+=limb.sign*w*(.15-.39*windowed(age-.019,.044,.08,.137));
      }
      if(thrust)layerArm(rot,limb,limb.pierce,heavy,thrust);
      return Math.max(force,strength,windowed(e-.9,.10,.14,.32),rush*(.51+.19*gait));
    });
    const coil=limbs.map((_,i)=>{
      let strength=Math.max(windowed(beam,.34,.4,.47)*brace,windowed(e,.83,.97,1.02),
        windowed(q,.065,.09,.13),windowed(heavy,.071,.09,.135));
      for(const shot of launches)if(shot.hand===i&&shot.slot==="a")
        strength=Math.max(strength,windowed(t-shot.at,.048,releaseTime.a,.092));
      return strength;
    });
    const power=Math.max(...energy);
    const bank=(f.turnLean||0)*.06+(f.bank||0)*.055;
    const wind=windowed(heavy,.039,.045,.089);
    const lean=.045*(f.drive||0)+.16*thrust-.28*wind;
    const drive=(f.walkX||0)*c+(f.walkY||0)*s;
    const pitch=(.125*drive-.065)*run*gait*(1-force)*(1-sprintWeight);
    turn(rot[ids.Spine],torque*.46,lean*.57+.45*dash+pitch,bank);
    turn(rot[ids.Spine2],torque*.54,lean*.43-.075*dash,0);
    turn(rot[ids.Neck],-torque*.68,-lean*.56-.18*dash-.7*pitch,-bank*.5);
    if(step){
      // Follow the planted foot with the pelvis, then unwind up the spine.
      const beat=phase*tau-.91,weight=gait*(1-.65*force);
      const shift=Math.sin(beat)*weight,brake=(f.drive||0)*(1-brace);
      const twist=yaw+.068*shift+.14*(f.hipTrail||0)*weight;
      root[0]+=.019*shift;
      const cross=Math.sin(a-step.axis);
      root[2]-=.038*Math.abs(brake)+.013*weight*(1+Math.cos(beat*2))+.048*cross*cross*gait;
      turn(rot[0],twist,0,.035*shift);
      turn(rot[ids.Spine],-.52*twist,.14*brake,.07*(f.bank||0)-.038*shift);
      turn(rot[ids.Spine1],-.32*twist+.42*step.lead,0,0);
      turn(rot[ids.Spine2],-.16*twist-.05*shift+.58*step.lead,0,0);
      turn(rot[ids.Neck],.04*shift,-.082*brake,0);
      // Compress on wind-up, release through the chest, settle on recovery.
      const charge=windowed(beam,.29,.32,.41)*brace;
      const recoil=.14*windowed(beam-.386,.068,.12,.32)*brace+
        .088*windowed(q-.078,.048,.083,.24)+.055*windowed(heavy-.078,.043,.1,.24);
      const load=.09*charge-.105*windowed(q,.042,.049,.105)-recoil;
      turn(rot[ids.Spine],0,load*.72,0);
      turn(rot[ids.Spine2],0,load*.42,0);
      turn(rot[ids.Neck],0,-load*.68,0);
    }
    // Let the unkeyed tabards move away from the rising knees.
    turn(rot[ids.Bone_007],gait*.06*Math.sin(phase*tau),-.43*gait*run,0);
    turn(rot[ids.Bone_009],0,.49*gait*run,0);
    if(f.fallen)cast(takes.Dead,(takes.Dead.length-1)*clamp(f.fallPhase||0),ease((f.fallPhase||0)*6),0);

    const positions=[[root[0],root[1],root[2]-.95]];
    // The exported slam puts the long gauntlet below the sole plane.
    // Open the reach just at contact, keeping the arm chain intact.
    const contact=windowed(e-.935,.065,.19,.32)*(1-gait)*(1-brace);
    for(let i=0;i<count;i++){
      const p=parents[i];
      if(p>=0){
        positions[i]=add(positions[p],rotate(rot[p],offsets[i]));
        multiply(rot[i],rot[p],rot[i]);
        if(contact&&i===ids.RightArm)turn(rot[i],0,-(.47+.065*ease((e-1)/.05))*contact,0);
        if(contact&&i===ids.RightHand)turn(rot[i],0,-.4*contact,0);
      }
    }
    if(step)plantFeet(step,f,t,a,phase,f.fallen||f.airborne||f.grapple?0:gait*(1-dash),
      run,sprintWeight,ids,positions,rot,bind,parents,offsets);
    for(let i=0;i<count;i++)matrix(pose,16*i,rot[i],bind[i],positions[i]);
    // Sole support under a blended stance. Only correct penetration, never
    // pull the character down during the airborne part of a stride.
    function height(bone,x,y,z){
      const k=16*bone;
      return pose[k+2]*x+pose[k+6]*y+pose[k+10]*z+pose[k+14];
    }
    let floor=-.95;
    for(const {sign} of limbs){
      const foot=sign<0?ids.RightFoot:ids.LeftFoot,toe=foot+1;
      floor=Math.min(floor,height(foot,sign*.25,.174,-.947),height(foot,sign*.38,-.045,-.948),
        height(toe,sign*.32,-.206,-.94),height(toe,sign*.42,-.104,-.947));
    }
    const lift=-.95-floor+.18*ease(((f.fallPhase||0)-.51)/.2);
    if(lift>0)for(let i=0;i<count;i++){
      positions[i][2]+=lift;
      pose[i*16+14]+=lift;
    }
    function project(p){
      const [u,v,w]=p;
      return {p,x:31.2*(s*u-c*v),y:-31.2*(.484*(c*u+s*v)+.875*w)-8,
        depth:.484*w-.875*(u*c+v*s)};
    }
    const hands=limbs.map(l=>project(add(positions[l.hand],rotate(rot[l.hand],l.palm))));
    // Approximate the weighted centre of each guard, including the clavicle
    // and the unkeyed upper-arm helper. Their transforms split during a cast.
    const shoulders=limbs.map(({sign,arm,shoulder})=>{
      const centre=[.37*sign,.036,.591];
      const at=i=>add(positions[i],rotate(rot[i],sub(centre,bind[i])));
      const a=at(arm),b=at(shoulder);
      return project(a.map((x,j)=>mix(x,b[j],.35)));
    });
    const active=f.castHand??0,palm=hands[active];
    return {pose,leap:0,power,rush,hands,shoulders,energy,coil,clock,active,brace,gather,sweep,
      socket:palm.p,tip:{x:palm.x*1.2,y:palm.y*1.2}};
  };
}
