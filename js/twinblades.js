import {decode,matrix,multiply,rotate,sample,turn} from "./skin.js";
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

function blend(q,r,w){
  if(w<=0)return;
  const u=dot(q,r)+q[3]*r[3]<0?-w:w;
  for(let i=0;i<4;i++)q[i]=q[i]*(1-w)+r[i]*u;
  const inv=1/Math.hypot(...q);
  for(let i=0;i<4;i++)q[i]*=inv;
}

function sampleKey(out,clip,key){
  sample(out,clip,key/(clip.length-1),1,false);
}

// Apply the original bind-relative rotations in parent order. The same
// FK path is used to check raw Meshy keys against the GLB off-line.
export function worldPose(local,parents,offsets,out,first=0,end=parents.length){
  for(let i=first;i<end;i++){
    const parent=parents[i],q=out.rot[i];
    if(parent<0){
      out.pos[i]=local.root.slice();
      for(let j=0;j<4;j++)q[j]=local.rot[i][j];
    }else{
      multiply(q,out.rot[parent],local.rot[i]);
      out.pos[i]=add(out.pos[parent],rotate(out.rot[parent],offsets[i]));
    }
  }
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
      if(allow&&toe[2]<-.904&&heel[2]<-.762&&(!contact||toe[2]<world.pos[contact.toe][2]))contact=limb;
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

// Apply a minimal wrist correction in model space. The hilt is then
// rigid in hand space, including during spell blends and interrupted cuts.
function align(q,from,to){
  const axis=cross(from,to),w=1+dot(from,to);
  if(w>.00001)multiply(q,normal([...axis,w]),q);
}

// Give the strike a consistent starting wrist frame. A swinging empty
// hand can face directly away from the blade during the opposite stride.
function prepareGrip(local,limb,gait){
  const wrist=local.rot[limb.hand],parent=[0,0,0,1];
  limb.freeWrist=wrist.slice();
  for(const i of limb.chain)multiply(parent,parent,local.rot[i]);
  multiply(wrist,parent,wrist);
  const dir=rotate(wrist,forward);
  limb.ready=normal([limb.sign*.012+.105*dir[0]*gait,-.86,mix(-.51,-.27+.55*dir[2],gait)]);
  align(wrist,dir,limb.ready);
  multiply(wrist,[-parent[0],-parent[1],-parent[2],parent[3]],wrist);
}

// Meshy's Idle_15 raises a hand to the face. Keep the final quiet passage
// for breathing, reserving the full performance for prolonged inactivity.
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
      // Register both takes to the same deck contact. Crossfade at the
      // bottom, removing the second take's horizontal origin offset.
      sampleKey(take,source.idle_to_push_up,(u-.21)*30);
      const k=ease((u-2.67)/.23);
      if(k>0){
        take.root[0]-=.036;take.root[1]+=.182;
        sample(take,source.push_up_to_idle,(u-2.74)*30/92,k,false);
        take.root[0]+=.036;take.root[1]-=.182;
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
  return {position:[sign*.283,0,.029],rotation};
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

// Both sockets use the same local blade frame (-Y tip, +Z cutting edge).
// Hips carry the entire weapon until the attack starts, even during dashes.
function equip(world,limb,attack,draw,pace,q){
  const hip=world.rot[0],belt=add(world.pos[0],rotate(hip,limb.socket.position));
  const mount=limb.socket.rotation.slice();
  const prone=ease((.81-rotate(hip,up)[2])/.55);
  if(prone)turn(mount,0,0,-limb.sign*.33*prone);
  // Swing the blade back around the local pivot, keeping the hilt fixed.
  turn(mount,0,.09+.73*pace,0);
  multiply(mount,hip,mount);
  // The wide guard needs room when the pelvis lies flat in the push-up.
  // Hinge about the hilt, never displace either hip socket.
  if(world.pos[0][2]<-.38)turn(mount,0,.64*ease((-.38-world.pos[0][2])/.38),0);
  const low=belt[2]+rotate(mount,forward)[2];
  if(low<-.94){
    turn(mount,0,0,-limb.sign*Math.min(.16,(-.94-low)*4));
  }
  if(!draw)return {centre:belt,q:mount};
  const {hand,grip,sign}=limb,wrist=world.rot[hand];
  let dir=rotate(q,forward);
  if(attack<1){
    // Draw around the thigh, then follow the authored wrist through impact.
    const start=rotate(mount,forward),d=limb.ready,u=Math.min(1,attack/.67);
    const bend=Math.sin(Math.PI*u);
    const target=normal([mix(start[0],d[0],u)+sign*.86*bend,
      mix(start[1],d[1],u),mix(start[2],d[2],u)+.17*bend]);
    const v=clamp((attack-.07)/.59);
    const angle=Math.acos(Math.max(-1,Math.min(1,dot(target,dir))));
    const reach=angle<.001?target:normal(target.map((x,j)=>x*Math.sin((1-v)*angle)+dir[j]*Math.sin(v*angle)));
    align(q,dir,reach);
    dir=reach;
  }
  const height=mix(belt[2],world.pos[hand][2],draw);
  const floor=mix(-1,Math.min(0,(-.84-height)/.995),draw);
  if(dir[2]<floor){
    const k=Math.sqrt(1-floor*floor)/Math.max(.0001,Math.hypot(dir[0],dir[1]));
    align(q,dir,[dir[0]*k,dir[1]*k,floor]);
  }
  blend(wrist,q,draw);
  const palm=add(world.pos[hand],rotate(q,grip));
  if(draw===1)return {centre:palm,q};
  const arc=rotate(hip,[sign*.32*draw*(1-draw),0,0]);
  const centre=belt.map((x,i)=>mix(x,palm[i],draw)+arc[i]);
  // Match the blade axis first so wrist roll cannot swing the tip across
  // the body when the captured hand and belt face opposite directions.
  align(mount,rotate(mount,forward),rotate(q,forward));
  blend(mount,q,draw);
  return {centre,q:mount};
}

export function twinRig(anchors,{parents,offsets,clips}){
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
  const source=Object.fromEntries(Object.entries(clips).map(([k,data])=>[k,decode(data,count)]));
  const loops={};
  for(const [key,clip] of Object.entries(source)){
    if(!/^(Running|Walking|Run_|BackLeft_|run_fast_)/.test(key))continue;
    const loop=clip.slice(),end=clip.length-1;
    // Distribute the residual seam transform while preserving velocity.
    for(let n=end-2;n<=end;n++){
      const before=clip[n],root=before.root.slice(),rot=before.rot.slice();
      const u=ease((n-end+3)/3);
      for(let j=0;j<3;j++)root[j]+=u*(clip[0].root[j]-clip[end].root[j]);
      for(let j=0;j<rot.length;j+=4){
        const q=rot.subarray(j,j+4),start=clip[0].rot.subarray(j,j+4),last=clip[end].rot.subarray(j,j+4);
        const delta=[];
        multiply(delta,start,[-last[0],-last[1],-last[2],last[3]]);
        const fix=[0,0,0,1];
        blend(fix,delta,u);multiply(q,fix,q);
      }
      loop[n]={rot,root};
    }
    loops[key]=loop;
  }
  const limbs=["Right","Left"].map((side,i)=>{
    const sign=i?1:-1;
    const hand=ids[side+"Hand"],forearm=parents[hand],arm=parents[forearm],chain=[];
    for(let i=forearm;i>=0;i=parents[i])chain.unshift(i);
    let armEnd=hand+1;
    while(armEnd<count&&parents[armEnd]>=arm)armEnd++;
    return {sign,hand,arm,forearm,armEnd,chain,socket:side==="Left"?sockets.Hip_L:sockets.Hip_R,
      toe:ids[side+"ToeBase"],foot:ids[side+"Foot"],
      grip:[-sign*.054,-.032,-.061],blade:(count+i)*16};
  });
  const fingers=names.map((n,i)=>n.includes("Hand")&&!n.endsWith("Hand")?i:-1).filter(i=>i>0);
  // Closed grip taken from the export rather than curling open running
  // fingers mathematically. Each finger keeps its own Meshy rotation.
  const grip=frame(count);
  const panels=[ids.Bone_016,ids.Bone_018,ids.Bone_020,ids.Bone_022,ids.Bone_024];
  const capsules=new Float32Array(18);
  sampleKey(grip,source.BackLeft_run_inplace,12);
  return (f,t,a)=>{
    const m=reaverMotion(f,t),g=ease(f.gait||0),r=ease(f.runWeight||0);
    const phase=(f.stride||0)/tau,reverse=ease(f.backpedal||0);
    if(g<1){
      const clock=t+(String(f.id??"").charCodeAt(0)%11||0)*.47;
      const breath=Math.sin(clock*1.76);
      // Keep both boots anchored through the original upper-body breathing.
      sampleKey(local,source.Idle_15,181);
      sampleKey(take,source.Idle_15,181+23*breath);
      layer(local,take,mask,1,0,false);
      turn(local.rot[ids.Spine2],0,.016*breath,0);
      turn(local.rot[ids.Neck],0,-.17,0);
      turn(local.rot[ids.Head],0,-.077,0);
      local.root[1]=0;
    }
    // Phase 0 = right mid-stance, regardless of the authored first key.
    if(g*r<1){
      sample(local,loops.Walking,phase,g);
      sample(local,loops.Run_03,phase+2.6/24,g*r);
    }
    sample(local,loops.Run_02,phase+12.3/21,g*r*ease((r-.4)/.6));
    sample(local,loops.Running,phase+17/19,g*r*ease(f.sprint||0));
    sample(local,loops.BackLeft_run_inplace,phase+.5,g*reverse);
    local.root[1]=0;
    const free=flourish(f.warriorIdle,t,local,take,source,mask);
    let total=0,jump=0,dash=0;
    for(const l of m.layers){
      total+=l.weight;
      if(l.dash)dash+=l.weight;
    }
    const attack=f.unarmed?0:clamp(total-dash),draw=ease(attack/.49);
    if(draw)for(const limb of limbs)prepareGrip(local,limb,g);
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
    const clear=1-ease(draw/.83);
    const curl=f.unarmed?0:mix((.48+.50*pace)*(1-free),1,draw);
    if(curl)for(const i of fingers)blend(local.rot[i],grip.rot[i],curl);
    // Secondary motion only on unkeyed hair and coat helper chains.
    const lag=(f.hipTrail||0)*.22,flow=Math.max(g*(.5+.5*r),f.coatFlow||0,dash);
    for(const i of [ids.Bone_045,ids.Bone_049,ids.Bone_053])turn(local.rot[i],lag*.6,-.072*flow,0);
    // Five independent two-joint panels. Positive pitch sweeps the hem
    // towards +Y behind the runner. The central tail clears the high heel.
    worldPose(local,parents,offsets,world,0,panels[0]);
    const heel=Math.max(world.pos[ids.RightFoot][2],world.pos[ids.LeftFoot][2])-world.pos[0][2];
    const kick=ease((heel+.47)/.41)*(1-free);
    const swing=Math.sin(phase*tau-.75),flutter=.052*Math.sin(t*7.7+phase*tau);
    for(let i=0;i<panels.length;i++){
      const side=panels[i];
      const sign=i===4?0:i%2?1:-1;
      const lift=(i<2?.57:i<4?.97:1.10)+sign*swing*.086+flutter;
      const clearance=kick*(i<2?.16:i<4?.44:.68);
      turn(local.rot[side],lag,flow*lift+clearance,sign*flow*.1);
      turn(local.rot[side+1],lag*.55,flow*(.21+flutter),0);
    }
    worldPose(local,parents,offsets,world,panels[0]);
    const low=Math.min(...limbs.map(({toe,foot})=>Math.min(world.pos[toe][2]-.037,world.pos[foot][2]-.103)));
    const bias=Math.max(-.046,Math.min(.062,-.95-low))*(1-ease(jump/.1));
    for(const p of world.pos)p[2]+=bias;
    ground(f,t,a,world,limbs,!f.leap&&total<.15&&g>.85);
    const tips=limbs.map((limb,index)=>{
      const {arm,forearm,hand,blade,foot,toe}=limb;
      capsules.set(world.pos[parents[foot]],index*9);
      capsules.set(world.pos[foot],index*9+3);
      capsules.set(world.pos[toe],index*9+6);
      // Capture the strike before adjusting the free arm so the correction
      // cannot twist the sword or change the hand pose at contact.
      const strike=draw?world.rot[hand].slice():null;
      const wrist=draw?limb.freeWrist:local.rot[hand];
      if(draw&&draw<1)multiply(world.rot[hand],world.rot[forearm],wrist);
      if(clear){
        const rest=world.rot[hand].slice();
        clearGuard(world,limb,pace,clear,free);
        world.pos[forearm]=add(world.pos[arm],rotate(world.rot[arm],offsets[forearm]));
        world.pos[hand]=add(world.pos[forearm],rotate(world.rot[forearm],offsets[hand]));
        multiply(world.rot[hand],world.rot[forearm],wrist);
        blend(world.rot[hand],rest,clear*(1-pace)*(1-free));
      }
      const {centre,q}=equip(world,limb,attack,draw,pace,strike);
      // The gauntlet helpers are siblings of the hand after the fingers.
      if(draw||clear)worldPose(local,parents,offsets,world,hand+1,limb.armEnd);
      const axis=rotate(q,forward),edge=rotate(q,up);
      pose.set([...edge,0,...cross(axis,edge),0,...axis,0,...centre,1],blade);
      return centre.map((n,i)=>n+.995*axis[i]);
    });
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    const socket=tips[m.left>m.right?1:0],[x,y,z]=socket,c=Math.cos(a),s=Math.sin(a);
    const chest=world.pos[ids.Spine];
    const centre=[31.2*(s*chest[0]-c*chest[1]),31.2*(-.484*(c*chest[0]+s*chest[1])-.875*chest[2])];
    return {pose,tips,socket,draw,capsules,centre,leap:jump*.875*31.2/29,raise:m.raise,power:m.power,
      cuts:[m.right,m.left],cut:Math.max(m.left,m.right),
      tip:{x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6}};
  };
}
