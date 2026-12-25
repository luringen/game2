import {blend,closeLoop,worldPose,decode,matrix,multiply,rotate,sample,turn} from "./skin.js";
import {idleSeconds,reaverMotion} from "./warlord.js";

const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>clamp(v)**2*(3-2*clamp(v));
const mix=(x,y,w)=>x+(y-x)*w;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const tau=Math.PI*2;
const up=[0,0,1],forward=[0,-1,0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const normal=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d)};
const frame=n=>({root:[0,0,0],rot:Array.from({length:n},()=>[0,0,0,1])});

function sampleKey(out,clip,key){
  sample(out,clip,key/(clip.length-1),1,false);
}

function layer(out,take,mask,weight,lower,mirror){
  for(let j=0;j<3;j++)out.root[j]=mix(out.root[j],take.root[j],weight*lower);
  // Keep the original chest heading at contact when running legs
  // contribute a different hip rotation. Hips and Spine are joints 0,1.
  const chest=[],strike=[];
  if(lower<1){
    multiply(chest,out.rot[0],out.rot[1]);
    multiply(strike,take.rot[0],take.rot[1]);
    if(mirror){strike[1]*=-1;strike[2]*=-1}
    blend(chest,strike,weight);
  }
  for(let i=0;i<out.rot.length;i++){
    const r=take.rot[mirror?mask[i].other:i];
    blend(out.rot[i],mirror?[r[0],-r[1],-r[2],r[3]]:r,weight*(mask[i].upper?1:lower));
  }
  if(lower<1){
    const [x,y,z,w]=out.rot[0];
    multiply(out.rot[1],[-x,-y,-z,w],chest);
  }
}

// Match the point of support in world space, using the original ankle
// and toe tracks. Correct only planar root drift, never synthesize steps.
function ground(f,t,a,world,legs,allow){
  const scale=f.deckScale;
  if(!scale)return;
  const c=Math.cos(a),s=Math.sin(a);
  let track=f.deckContact;
  if(!track||t<track.t||t-track.t>.11)track=f.deckContact={t:t-.016,x:0,y:0};
  if(track.t!==t){
    const dt=t-track.t;
    track.t=t;
    let contact;
    for(const limb of legs){
      const toe=world.pos[limb.toe],heel=world.pos[limb.foot];
      if(allow&&toe[2]<-.904&&heel[2]<-.748&&(!contact||toe[2]<world.pos[contact.toe][2]))contact=limb;
    }
    const p=contact&&world.pos[contact.toe];
    const x=p&&f.x+scale*(s*p[0]-c*p[1]),y=p&&f.y-.484*scale*(c*p[0]+s*p[1]);
    if(contact&&track.toe===contact.toe){
      const dx=track.anchorX-x,dy=track.anchorY-y;
      if(Math.hypot(dx,dy/.484)<scale*.076&&Math.hypot(dx-track.x,dy-track.y)<dt*135){
        track.x=dx;track.y=dy;
      }else contact=null;
    }else if(contact){
      track.anchorX=x+track.x;track.anchorY=y+track.y;
    }
    if(!contact){
      const decay=Math.exp(-dt*21);
      track.x*=decay;track.y*=decay;
    }
    track.toe=contact?.toe;
  }
  const dx=track.x/scale,dy=track.y/(scale*.484);
  for(const p of world.pos){p[0]+=s*dx-c*dy;p[1]-=c*dx+s*dy}
}

// Aim the socket without driving the wrist from the weapon.
function align(q,from,to){
  const axis=cross(from,to),w=1+dot(from,to);
  if(w>.00001)multiply(q,normal([...axis,w]),q);
}

// The new mesh has long, individually weighted fingers. Close each chain
// around the shaft along the palm's flexion axis, not the old SmartRig axes.
// The thumb opposes the curled fingers on the other side of the haft.
function handPose(names,side,sign){
  const joints=[];
  for(const [i,name] of names.entries()){
    if(!name.startsWith(side+"Hand")||name===side+"Hand")continue;
    const digit=Number(name.at(-1))-1,thumb=name.includes("Thumb");
    const pinky=name.includes("Pinky"),index=name.includes("Index");
    const bend=[1.10,.81,.29][digit]+(pinky?.09:index?-.05:0);
    const rest=[0,0,0,1],closed=rest.slice();
    if(thumb){
      turn(rest,0,.07,sign*.08);
      turn(closed,sign*[.23,-.16,-.18][digit],[.16,.27,.12][digit],sign*[-.04,-.41,-.22][digit]);
    }else{
      turn(rest,0,0,sign*[.25,.17,.065][digit]);
      turn(closed,0,0,sign*bend);
    }
    joints.push({i,rest,closed});
  }
  return joints;
}

function gripPose(local,limb,draw,pace,free){
  const wrist=local.rot[limb.hand];
  // Clamp in forearm-local space. The unarmed push-up needs full extension.
  const limit=mix(.50,.96,draw);
  const angle=2*Math.acos(Math.min(1,Math.abs(wrist[3])));
  if(angle>limit)blend(wrist,[0,0,0,1],(1-limit/angle)*(1-free));
  for(const {i,rest,closed} of limb.joints){
    const q=local.rot[i];
    blend(q,rest,1-free);
    blend(q,closed,mix(.08+.27*pace,1,draw)*(1-free));
  }
}

function flourish(idle,t,local,take,source,mask){
  if(!idle?.kind)return 0;
  const u=(idle.cancel??t)-idle.start,stretch=idle.kind==="stretch";
  const length=idleSeconds[idle.kind];
  const release=idle.cancel==null?1:1-ease((t-idle.cancel)/.13);
  const edge=Math.min(u,length-u);
  const free=ease((edge-.21)/.35)*release;
  if(free>0){
    if(stretch){
      sampleKey(take,source.Idle_15,u*30);
    }else{
      // Align the horizontal origins of all three floor takes and overlap
      // their matching planted poses. No displacement reaches gameplay.
      sampleKey(take,source.idle_to_push_up,(u-.21)*30);
      take.root[1]+=.03;
      const down=ease((u-2.60)/.17),rise=ease((u-4.02)/.18);
      if(down>0){
        take.root[0]-=.03;take.root[1]+=.13;
        sample(take,source.push_up,(u-2.66)*30/45,down,false);
        sample(take,source.push_up_to_idle,(u-4.10)*30/92,rise,false);
        take.root[0]+=.03;take.root[1]-=.13;
      }
    }
    layer(local,take,mask,free,1,false);
  }
  return free;
}

// In pelvis space -Y is forward. Hilts stay on the lateral axis at 9 and 3.
function hipSocket(sign){
  const rotation=[0,0,0,1];
  turn(rotation,0,Math.PI/2,0);
  turn(rotation,0,0,-sign*.24);
  return {position:[sign*.345,0,.025],rotation};
}
const sockets={Hip_L:hipSocket(1),Hip_R:hipSocket(-1)};

// Redirect the captured arm swing in front of the hilts. Elbows and
// wrists keep the timing of the take. Never stretch a bone to reach a grip.
function clearGuard(world,limb,run,weight,free){
  const {arm,forearm,hand,sign}=limb,hip=world.rot[0];
  const inv=[-hip[0],-hip[1],-hip[2],hip[3]];
  const relative=i=>rotate(inv,world.pos[i].map((x,k)=>x-world.pos[0][k]));
  const shoulder=relative(arm),elbow=relative(forearm),palm=relative(hand);
  const redirect=(i,start,end,goal)=>{
    const from=normal(end.map((v,k)=>v-start[k]));
    const to=normal(goal);
    const target=normal(from.map((v,k)=>mix(v,to[k],weight)));
    align(world.rot[i],rotate(hip,from),rotate(hip,target));
  };
  // During a stretch or push-up release the arm once it clears the guard.
  weight*=mix(1,ease((.32-palm[2])/.19)*ease((palm[1]+.405)/.21),free);
  if(free)weight*=ease((rotate(hip,up)[2]-.25)/.48);
  const back=ease((palm[1]+.41)/.49);
  const wide=run*back;
  const elbowX=sign*(.362+.086*wide+.095*Math.sin(Math.PI*run));
  const swing=.75*elbow[1]-.158+.112*back;
  const elbowY=mix(-.145+.04*elbow[1],swing>0?.033*Math.tanh(swing/.033):swing,run);
  redirect(arm,shoulder,elbow,[elbowX-shoulder[0],elbowY-shoulder[1],elbow[2]-shoulder[2]]);
  const low=palm[2]-elbow[2];
  redirect(forearm,elbow,palm,[
    sign*mix(.006,-.12+.085*back,run),
    mix(-.149,-.245,run),mix(.65*low-.07,low*.79+.053,run)
  ]);
}

// The double axe is 0.773 from palm to tip, with a 0.28 half-width.
const tipLength=.773;
function equip(world,limb,draw,pace){
  const hip=world.rot[0],belt=add(world.pos[0],rotate(hip,limb.socket.position));
  const mount=limb.socket.rotation.slice();
  const prone=ease((.81-rotate(hip,up)[2])/.55);
  turn(mount,0,.09+.73*pace,-limb.sign*.46*prone);
  multiply(mount,hip,mount);
  if(world.pos[0][2]<-.38)turn(mount,0,.64*ease((-.38-world.pos[0][2])/.38),0);
  const {hand,grip,sign}=limb,wrist=world.rot[hand];
  const palm=add(world.pos[hand],rotate(wrist,grip));
  const arc=rotate(hip,[sign*.46*draw*(1-draw),0,0]);
  const centre=belt.map((x,i)=>mix(x,palm[i],draw)+arc[i]);
  if(draw){
    const target=wrist.slice();
    // Interpolate the shaft first and roll the head around it. The palm
    // remains anchored even when correcting floor clearance at impact.
    const start=rotate(mount,forward),end=rotate(target,forward);
    const side=[sign*.34,-.92,-.27];
    const mid=normal(start.map((v,k)=>v*(1-draw)**2+2*side[k]*draw*(1-draw)+end[k]*draw*draw));
    align(mount,start,mid);
    align(target,end,mid);
    blend(mount,target,draw);
  }
  const dir=rotate(mount,forward),edge=rotate(mount,up);
  const floor=Math.min(.99,(-.928-centre[2]+.235*Math.abs(edge[2]))/tipLength);
  if(dir[2]<floor){
    const k=Math.sqrt(1-floor*floor)/Math.max(.0001,Math.hypot(dir[0],dir[1]));
    align(mount,dir,[dir[0]*k,dir[1]*k,floor]);
  }
  return {centre,q:mount};
}

export function twinRig(anchors,{parents,offsets,clips,supplement}){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=names.length;
  const ids=Object.fromEntries(names.map((n,i)=>[n,i]));
  const mask=names.map((name,i)=>{
    const other=name.replace(/^Left|^Right/,side=>side==="Left"?"Right":"Left");
    let j=i;
    while(parents[j]>0)j=parents[j];
    return {other:ids[other],upper:j===ids.Spine};
  });
  const pose=new Float32Array(16*(count+2));
  const local=frame(count),take=frame(count),world={...frame(count),pos:[]};
  const source=Object.fromEntries(Object.entries({...supplement,...clips}).map(([k,data])=>[k,decode(data,count)]));
  const loops={};
  for(const [key,clip] of Object.entries(source)){
    if(!/^(Running|Walking|Run_|BackLeft_|run_fast_)/.test(key))continue;
    loops[key]=closeLoop(clip);
  }
  const limbs=["Right","Left"].map((side,i)=>{
    const sign=i?1:-1;
    const hand=ids[side+"Hand"],forearm=parents[hand],arm=parents[forearm];
    // Centre of the closed palm measured from the index and little
    // knuckles. Both hands have their own bind-space offsets.
    const grip=anchors[side+"HandIndex1"].map((x,k)=>
      (x+anchors[side+"HandPinky1"][k])*.5-bind[hand][k]);
    grip[0]-=sign*.052;
    grip[2]+=.017;
    return {sign,hand,arm,forearm,joints:handPose(names,side,sign),
      socket:side==="Left"?sockets.Hip_L:sockets.Hip_R,
      toe:ids[side+"ToeBase"],foot:ids[side+"Foot"],grip,blade:(count+i)*16};
  });
  return (f,t,a)=>{
    const m=reaverMotion(f,t),g=ease(f.gait||0),r=ease(f.runWeight||0);
    const phase=(f.stride||0)/tau,reverse=ease(f.backpedal||0);
    if(g<1){
      const clock=t+(String(f.id??"").charCodeAt(0)%11||0)*.47;
      const breath=Math.sin(clock*1.76);
      sampleKey(local,source.idle_to_push_up,0);
      turn(local.rot[ids.Spine2],0,.016*breath,0);
      turn(local.rot[ids.Neck],0,-.21-.01*breath,0);
    }
    // Both original takes stay on the same foot phase through a turn.
    if(g*r<1)sample(local,loops.Walking,phase,g);
    sample(local,loops.Running,phase+17/19,g*r);
    sample(local,loops.BackLeft_run_inplace,phase+.5,g*reverse);
    local.root[1]=0;
    const free=flourish(f.warriorIdle,t,local,take,source,mask);
    let total=0,jump=0,dash=0;
    for(const l of m.layers){
      total+=l.weight;
      if(l.dash)dash+=l.weight;
    }
    const attack=f.unarmed?0:clamp(total-dash),draw=1-(1-clamp(attack/.87))**1.25;
    // A runner and an overhead cut can differ by over half a turn.
    // Bring free arms through the bind-space guard during the draw so
    // interpolation cannot jump hemispheres as the running phase changes.
    if(attack){
      const guard=ease(attack/.62);
      for(const {arm,forearm,hand} of limbs){
        for(const i of [arm,forearm,hand])blend(local.rot[i],[0,0,0,1],guard);
      }
    }
    // Normalise interrupted layers so A -> B never drops through idle.
    let used=1-total;
    for(const l of m.layers){
      const {name,weight,mirror}=l;
      if(l.dash){
        sample(take,loops.run_fast_6_inplace,l.frame/24+.84,1);
        sample(take,loops[name],l.frame/24+.8,.6);
      }else sampleKey(take,source[name],l.frame);
      const airborne=name==="Basic_Jump",full=airborne||name==="Axe_Spin_Attack"||l.dash;
      // Strip horizontal root travel; the game already moves the actor.
      take.root[0]=take.root[1]=0;
      if(airborne){
        const lift=Math.max(0,take.root[2]-.056);
        jump+=lift*weight;
        take.root[2]-=lift;
      }
      used+=weight;
      layer(local,take,mask,weight/used,full?1:1-.83*g,mirror);
    }
    const pace=mix(g*(.34+.66*r)*(1-.24*reverse),1,dash);
    const fall=ease((f.fallPhase||0)*6);
    if(fall){
      sample(local,source.Dead,f.fallPhase,fall,false);
      local.root[0]=local.root[1]=0;
    }
    const clear=(1-attack)*(1-fall);
    for(const limb of limbs)gripPose(local,limb,draw,pace,free);
    worldPose(local,parents,offsets,world);
    const low=Math.min(...limbs.map(({toe,foot})=>Math.min(world.pos[toe][2]-.037,world.pos[foot][2]-.103)));
    const bias=Math.max(-.046,Math.min(.062,-.95-low))*(1-ease(jump/.1));
    for(const p of world.pos)p[2]+=bias;
    ground(f,t,a,world,limbs,!f.leap&&total<.15&&g>.85);
    const tips=limbs.map(limb=>{
      const {arm,forearm,hand,blade}=limb;
      if(clear){
        clearGuard(world,limb,pace,clear,free);
        world.pos[forearm]=add(world.pos[arm],rotate(world.rot[arm],offsets[forearm]));
        world.pos[hand]=add(world.pos[forearm],rotate(world.rot[forearm],offsets[hand]));
        multiply(world.rot[hand],world.rot[forearm],local.rot[hand]);
      }
      if(draw){
        // Guide the cutting edge with forearm pronation instead of bending
        // the wrist back to force both blades onto the same line.
        const axis=normal(world.pos[hand].map((x,i)=>x-world.pos[forearm][i]));
        const dir=rotate(world.rot[hand],forward);
        const target=[limb.sign*.13,-1,0];
        const twist=dot(axis,cross(dir,target));
        const angle=draw*.78*twist;
        const roll=[...axis.map(v=>v*Math.sin(angle/2)),Math.cos(angle/2)];
        multiply(world.rot[forearm],roll,world.rot[forearm]);
        multiply(world.rot[hand],world.rot[forearm],local.rot[hand]);
      }
      if(clear||draw)worldPose(local,parents,offsets,world,hand+1,hand+1+limb.joints.length);
      const {centre,q}=equip(world,limb,draw,pace);
      const axis=rotate(q,forward),edge=rotate(q,up);
      pose.set([...edge,0,...cross(axis,edge),0,...axis,0,...centre,1],blade);
      return centre.map((n,i)=>n+tipLength*axis[i]);
    });
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    const socket=tips[m.left>m.right?1:0],[x,y,z]=socket,c=Math.cos(a),s=Math.sin(a);
    const chest=world.pos[ids.Spine];
    const centre=[31.2*(s*chest[0]-c*chest[1]),31.2*(-.484*(c*chest[0]+s*chest[1])-.875*chest[2])];
    return {pose,tips,socket,draw,centre,leap:jump*.875*31.2/29,raise:m.raise,power:m.power,
      cuts:[m.right,m.left],cut:Math.max(m.left,m.right),
      tip:{x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6}};
  };
}
