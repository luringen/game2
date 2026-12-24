import {decode,matrix,multiply,rotate,sample,turn} from "./skin.js";
import {reaverMotion} from "./warlord.js";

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
export function worldPose(local,parents,offsets,out){
  for(let i=0;i<parents.length;i++){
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
function guard(local,limb,idle){
  const {hand,sign,chain}=limb;
  const parent=[0,0,0,1];
  for(const i of chain)multiply(parent,parent,local.rot[i]);
  const q=local.rot[hand];
  multiply(q,parent,q);
  const dir=rotate(q,forward);
  // Calibrate the unarmed take before the attack blend. Both blades lead
  // forward and low, retaining some of the weight of the arm swing.
  const x=sign*.012+.105*dir[0]*(1-idle);
  align(q,dir,normal([x,-.86,mix(-.27+.55*dir[2],-.51,idle)]));
  multiply(q,[-parent[0],-parent[1],-parent[2],parent[3]],q);
}

function equip(world,limb){
  const {hand,grip}=limb,q=world.rot[hand];
  const dir=rotate(q,forward);
  const floor=Math.min(0,(-.84-world.pos[hand][2])/.995);
  if(dir[2]<floor){
    const k=Math.sqrt(1-floor*floor)/Math.max(.0001,Math.hypot(dir[0],dir[1]));
    align(q,dir,[dir[0]*k,dir[1]*k,floor]);
  }
  return add(world.pos[hand],rotate(q,grip));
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
    if(key.includes("Attack")||key==="Basic_Jump")continue;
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
    const hand=ids[side+"Hand"],chain=[];
    for(let i=parents[hand];i>=0;i=parents[i])chain.unshift(i);
    return {sign,hand,chain,toe:ids[side+"ToeBase"],foot:ids[side+"Foot"],
      grip:[-sign*.054,-.032,-.061],blade:(count+i)*16};
  });
  const fingers=names.map((n,i)=>n.includes("Hand")&&!n.endsWith("Hand")?i:-1).filter(i=>i>0);
  // Closed grip taken from the export rather than curling open running
  // fingers mathematically. Each finger keeps its own Meshy rotation.
  const grip=frame(count);
  sampleKey(grip,source.BackLeft_run_inplace,12);
  return (f,t,a)=>{
    const m=reaverMotion(f,t),g=ease(f.gait||0),r=ease(f.runWeight||0);
    const phase=(f.stride||0)/tau,reverse=ease(f.backpedal||0);
    // No named idle in this export. The settled guard after the spin
    // provides a two-foot stance with motion in the chest and wrists.
    if(g<1){
      const clock=t+(String(f.id??"").charCodeAt(0)%11||0)*.47;
      sampleKey(local,source.Axe_Spin_Attack,55);
      sampleKey(take,source.Axe_Spin_Attack,53+1.85*Math.sin(clock*2.35));
      layer(local,take,mask,1,0,false);
      local.root[0]=0;local.root[1]=0;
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
    for(const limb of limbs)guard(local,limb,1-g);
    let total=0,jump=0,dash=0;
    for(const l of m.layers)total+=l.weight;
    // Normalise interrupted layers so A -> B never drops through idle.
    let used=1-total;
    for(const l of m.layers){
      const {name,weight,mirror}=l;
      if(l.dash){
        sample(take,loops.run_fast_6_inplace,l.frame/24+.84,1);
        sample(take,loops[name],l.frame/24+.8,.6);
        for(const limb of limbs)guard(take,limb,0);
        dash+=weight;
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
    if(!f.unarmed)for(const i of fingers)blend(local.rot[i],grip.rot[i],1);
    // Secondary motion only on unkeyed hair and coat helper chains.
    const lag=(f.hipTrail||0)*.22,flow=.11*g+.08*dash+.038*(f.drive||0);
    for(const i of [ids.Bone_045,ids.Bone_049,ids.Bone_053])turn(local.rot[i],lag*.6,-flow*.6,0);
    for(const i of [ids.Bone_016,ids.Bone_018,ids.Bone_020,ids.Bone_022,ids.Bone_024])
      turn(local.rot[i],lag,-flow,0);
    worldPose(local,parents,offsets,world);
    const low=Math.min(...limbs.map(({toe,foot})=>Math.min(world.pos[toe][2]-.037,world.pos[foot][2]-.103)));
    const bias=Math.max(-.046,Math.min(.062,-.95-low))*(1-ease(jump/.1));
    for(const p of world.pos)p[2]+=bias;
    ground(f,t,a,world,limbs,!f.leap&&total<.15&&g>.85);
    const tips=limbs.map(limb=>{
      const {hand,blade}=limb;
      const centre=equip(world,limb);
      // Propagate corrected hand rotation into every authored finger.
      for(let i=hand+1;i<count&&parents[i]>=hand;i++){
        const p=parents[i];
        multiply(world.rot[i],world.rot[p],local.rot[i]);
        world.pos[i]=add(world.pos[p],rotate(world.rot[p],offsets[i]));
      }
      const q=world.rot[hand],axis=rotate(q,forward),edge=rotate(q,up);
      pose.set([...edge,0,...cross(axis,edge),0,...axis,0,...centre,1],blade);
      return centre.map((n,i)=>n+.995*axis[i]);
    });
    for(let i=0;i<count;i++)matrix(pose,16*i,world.rot[i],bind[i],world.pos[i]);
    const socket=tips[m.left>m.right?1:0],[x,y,z]=socket,c=Math.cos(a),s=Math.sin(a);
    return {pose,tips,socket,leap:jump*.875*31.2/29,raise:m.raise,power:m.power,
      cuts:[m.right,m.left],cut:Math.max(m.left,m.right),
      tip:{x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6}};
  };
}
