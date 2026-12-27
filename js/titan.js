import {blend,closeLoop,worldPose,decode,matrix,multiply,rotate,sample,turn} from "./skin.js";
import {reaverMotion} from "./warlord.js";
import {cuts,hammerArc,sampleTrack} from "./titan-combo.js";
import {headCenter,headZ,headWidth,headDepth} from "./warhammer.js";

const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>clamp(v)**2*(3-2*clamp(v));
const mix=(x,y,w)=>x+(y-x)*w;
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const sub=(a,b)=>add(a,b,-1);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const normal=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d)};
const frame=n=>({root:[0,0,0],rot:Array.from({length:n},()=>[0,0,0,1])});
const forward=[0,-1,0],identity=[0,0,0,1],rad=Math.PI/180;

// Tip the head away from the pack lid. The shallower side pose leaves
// room under the health bar when the runner leans forward.
const packTilt=identity.slice(),profileTilt=identity.slice(),runTilt=identity.slice(),packRunTilt=identity.slice();
turn(packTilt,0,-.15,-.085);
turn(profileTilt,0,0,-.07);
// Steepen the shaft over the near shoulder while keeping the striking
// faces parallel to the back. The satchel's lower socket needs more lift.
turn(runTilt,-30*rad,11*rad,11*rad);
turn(packRunTilt,-31*rad,6*rad,18*rad);

const overhead=[[9,-70,38,-30,.36,-.25,32],[17,-58,81,-21,.39,.15,18],
  [24,-32,102,-14,.27,.39,0],[28,-15,73,-9,.41,.19,0],[33,0,-25,0,.52,-.30,0],[42,38,-17,30,.38,-.34,25]];
const tracks={
  Attack:overhead,
  Axe_Spin_Attack:[[1,-63,20,-38,.33,-.33,46],[9,-107,12,-86,.42,-.19,72],
    [16,-148,22,-142,.43,-.05,87],[22,-205,16,-216,.46,.02,91],[26,-285,3,-292,.53,-.11,90],
    [29,-360,-8,-356,.56,-.17,90],[35,-426,4,-402,.4,-.17,61],[39,-441,22,-399,.35,-.19,45]],
  // Load against the rear hip, raise the head during the knee tuck, then
  // drive it down with the first planted foot of the exported jump.
  Basic_Jump:[[39,-69,24,-22,.37,-.31,44],[47,-85,8,-45,.45,-.26,48],
    [51,-63,43,-35,.43,.01,21],[56,-42,85,-20,.32,.28,4],[61,-20,109,-10,.18,.39,0],
    [65,-8,94,-5,.23,.41,0],[68,-3,49,-2,.51,.21,0],[71.5,0,-29,0,.54,-.27,0],
    [76,1,-17,2,.48,-.23,0],[91,-5,-11,-4,.42,-.19,7],[108,-51,14,-28,.39,-.27,34]]
};

const grounded=l=>l.slot==="a"&&(l.hammer?l.cross:l.swing<3);

// Shape the whole body from the support side up. Running keeps its distance
// clock and its leg tracks. The waist takes up the difference in heading.
function fightingPose(local,m,ids,gait,other){
  if(!m.guard&&!m.layers.some(grounded))return;
  const ready=m.guard*(1-other);
  const values=[0,0,0,7*ready,0,0,.009*ready,.043*ready,0,0,0,0];
  let active=0;
  for(const l of m.layers){
    if(!grounded(l))continue;
    const k=sampleTrack(l.cross?hammerArc.body:cuts[l.swing].body,l.frame);
    const w=l.weight*(l.cross?1:ease(m.hold/.43));
    active+=w;
    for(let i=1;i<k.length;i++)values[i]+=w*k[i];
    values[3]-=w*7*ready;values[6]-=w*.009*ready;values[7]-=w*.043*ready;
  }
  const weight=clamp(ready+(1-ready)*active);
  if(!weight)return;
  const [,hips,chest,lean,bend,shift,forward,sink,right,left,reach,gaze]=values;
  const groundedWeight=1-gait;
  local.root[0]+=shift*groundedWeight;
  local.root[1]-=forward*groundedWeight;
  local.root[2]-=sink*(1-.82*gait);
  const swivel=hips*(1-.76*gait);
  turn(local.rot[0],swivel*rad,0,0);
  // Distribute twist through the spine, with a delayed shoulder roll.
  for(const [joint,amount] of [[ids.Spine,.34],[ids.Spine1,.39],[ids.Spine2,.27]]){
    turn(local.rot[joint],(chest-swivel)*rad*amount,lean*rad*amount,bend*rad*amount);
  }
  turn(local.rot[ids.Neck],(gaze-chest)*rad*.61,-lean*rad*.55,-bend*rad*.5);
  turn(local.rot[ids.Head],(gaze-chest)*rad*.39,-lean*rad*.22,-bend*rad*.32);
  for(const sign of [-1,1]){
    const clavicle=ids[sign<0?"RightShoulder":"LeftShoulder"];
    const emphasis=sign<0?right:left;
    turn(local.rot[clavicle],-sign*reach*rad,0,-sign*rad*(.45*emphasis+.14*reach));
  }
  if(groundedWeight>0)return {yaw:hips*rad,right:right*rad,left:left*rad,
    weight:ease(weight/.064)*groundedWeight*(1-other)};
}

// Two-bone leg IK around a fixed ball of the foot. A turning heel lifts
// from that point, so the shoe can pivot without translating the toe.
function plantFeet(world,feet,stance){
  const {pos,rot}=world;
  for(const leg of feet){
    const {thigh,knee,ankle,toe,sign,upperBind,lowerBind,sole,upper,lower}=leg;
    const lift=sign<0?stance.right:stance.left;
    const yaw=stance.yaw*(.32+Math.abs(lift)*2.1);
    const foot=identity.slice();
    turn(foot,yaw,lift,0);
    const target=sub(leg.plant,rotate(foot,sole));
    const ray=sub(target,pos[thigh]),dir=normal(ray);
    const length=Math.max(.001,Math.hypot(...ray));
    const d=Math.min(length,upper+lower-.0001);
    const x=(upper*upper-lower*lower+d*d)/(2*d);
    const pole=direction(yaw+sign*.29,0);
    const bend=normal(add(pole,dir,-dot(pole,dir)));
    const joint=add(add(pos[thigh],dir,x),bend,Math.sqrt(Math.max(0,upper*upper-x*x)));
    const up=identity.slice(),down=identity.slice();
    turn(up,yaw,0,0);turn(down,yaw,0,0);
    aim(up,upperBind,sub(joint,pos[thigh]));
    aim(down,lowerBind,sub(target,joint));
    for(const [i,q] of [[thigh,up],[knee,down],[ankle,foot],[toe,foot]])blend(rot[i],q,stance.weight);
    pos[knee]=add(pos[thigh],rotate(rot[thigh],upperBind));
    pos[ankle]=add(pos[knee],rotate(rot[knee],lowerBind));
    pos[toe]=add(pos[ankle],rotate(rot[ankle],sole));
  }
}

// Use a shortest-arc correction on the animated joint, preserving its twist.
function aim(q,from,to){
  const a=normal(rotate(q,from)),b=normal(to),w=1+dot(a,b);
  const delta=w<1e-7?[...normal(cross(a,Math.abs(a[0])<.9?[1,0,0]:forward)),0]:
    normal([...cross(a,b),w]);
  multiply(q,delta,q);
}

function fingers(names,side,sign){
  const joints=[];
  for(const [i,name] of names.entries()){
    if(!name.startsWith(side+"Hand")||name===side+"Hand")continue;
    const digit=Number(name.at(-1))-1,q=identity.slice();
    if(name.includes("Thumb")){
      turn(q,sign*[.23,-.16,-.18][digit],[.16,.27,.12][digit],sign*[-.04,-.41,-.22][digit]);
    }else{
      const bend=[1.10,.81,.29][digit]+(name.includes("Pinky")?.09:name.includes("Index")?-.05:0);
      turn(q,0,0,sign*bend);
    }
    joints.push({i,q});
  }
  return joints;
}

// Project the shared hammer into reach before solving both elbows.
function grip(world,limbs,centre,axis,front,slide){
  const {rot,pos}=world;
  for(const l of limbs){
    const hand=rot[l.hand],toward=sub(centre,pos[l.arm]);
    for(let i=0;i<4;i++)hand[i]=identity[i];
    aim(hand,forward,axis);
    const v=rotate(hand,l.palm);
    // Opposed fingers curl around the handle. Roll the wrist around it
    // towards the reach direction, keeping each thumb towards the head.
    const dest=add(toward,axis,-dot(toward,axis));
    const angle=Math.atan2(dot(axis,cross(v,dest)),dot(v,dest))*.5;
    multiply(hand,[...axis.map(n=>n*Math.sin(angle)),Math.cos(angle)],hand);
    l.delta=add(rotate(hand,l.palm),axis,l.sign*.18+slide);
    l.origin=add(pos[l.arm],l.delta);
  }
  for(let i=0;i<8;i++){
    let clear=true;
    for(const l of limbs){
      const offset=sub(centre,l.origin),length=Math.hypot(...offset);
      if(length>l.reach){
        centre=add(l.origin,offset,l.reach/length);
        clear=false;
      }
    }
    if(clear)break;
  }
  for(const l of limbs)solveElbow(world,l,centre,front);
  return centre;
}

function solveElbow({rot,pos},l,centre,front,blade=false,weight=1){
  const {arm,fore,hand,sign,upper,lower}=l;
  const ray=sub(centre,l.origin),dir=normal(ray),d=Math.hypot(...ray)||.001;
  const x=(upper*upper-lower*lower+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,upper*upper-x*x));
  const pole=blade?
    [-sign*front[1]*.36-front[0]*.78,sign*front[0]*.36-front[1]*.78,-.52]:
    add([sign*(-front[1])*.42,sign*front[0]*.42,-.45],sub(pos[fore],pos[arm]),.35);
  const bend=normal(add(pole,dir,-dot(pole,dir)));
  const elbow=add(add(pos[arm],dir,x),bend,height),wrist=sub(centre,l.delta);
  const upperQ=rot[l.shoulder].slice();
  aim(upperQ,l.upperBind,sub(elbow,pos[arm]));
  const lowerQ=upperQ.slice();
  aim(lowerQ,l.lowerBind,sub(wrist,elbow));
  if(weight===1){
    rot[arm]=upperQ;rot[fore]=lowerQ;
    pos[fore]=elbow;pos[hand]=wrist;
  }else{
    blend(rot[arm],upperQ,weight);
    blend(rot[fore],lowerQ,weight);
    pos[fore]=add(pos[arm],rotate(rot[arm],l.upperBind));
    pos[hand]=add(pos[fore],rotate(rot[fore],l.lowerBind));
  }
}

const bladeLength=.83;
const floorPitch=z=>Math.asin(Math.max(-1,Math.min(1,(-.925-z)/bladeLength)));

// Emberfang is packed about the centre of its leather wrap with +Z toward
// the tip. These offsets are measured in each curled fist's bind frame.
const swordSockets={
  RightHand:{palm:[.024,-.017,-.127],axis:forward,edge:[0,0,-1]},
  LeftHand:{palm:[-.024,-.017,-.126],axis:forward,edge:[0,0,-1]}
};

function handSocket({pos,rot},{hand,socket}){
  const q=rot[hand];
  return {handle:add(pos[hand],rotate(q,socket.palm)),
    axis:rotate(q,socket.axis),edge:rotate(q,socket.edge)};
}

// Independent belt sockets in the pelvis frame. The leather loops swivel
// with the pelvis but hang under gravity, including on an uphill knee.
const hipSockets={Hip_R:[-.318,-.038,.097],Hip_L:[.318,-.038,.097]};
function beltSocket({pos,rot},l,gait){
  const hip=rotate(rot[0],[1,0,0]),yaw=Math.atan2(hip[1],hip[0]);
  const handle=add(pos[0],rotate(rot[0],hipSockets[l.hip]));
  const q=identity.slice();
  const pitch=Math.max(1.98+.24*gait,Math.PI+floorPitch(handle[2]));
  turn(q,yaw-l.sign*(.066+.072*gait),pitch,l.sign*.22);
  return {handle,q,axis:rotate(q,forward),edge:rotate(q,l.socket.edge)};
}

// Drive bare knuckles from a compact guard. Keep the wrist in line with
// the forearm and let the existing hip and shoulder tracks power the hits.
function punch(world,l,hold,strokes){
  const {pos,rot}=world,{arm,hand,fore,sign}=l;
  const lateral=normal(sub(pos[l.leftArm],pos[l.rightArm]));
  const front=normal([lateral[1],-lateral[0],0]);
  const guard=add(add(pos[arm],front,.31),lateral,-sign*.06);
  guard[2]+=.04;
  let target=guard;
  for(const {hand:active,key,weight,slot,swing} of strokes){
    if(active*sign<0)continue;
    const spin=slot==="a"&&swing===3;
    const yaw=key[3]*rad*(swing===2?-sign:1);
    const dir=spin?lateral.map(v=>v*sign):direction(yaw,0);
    const reach=add(pos[arm],dir,spin?l.reach:key[4]);
    reach[2]+=spin?-.04:key[5]+.105;
    target=add(target,sub(reach,guard),weight);
  }
  l.origin=pos[arm];l.delta=[0,0,0];
  const ray=sub(target,l.origin);
  const end=add(l.origin,normal(ray),Math.min(l.reach,Math.hypot(...ray)));
  const w=ease(hold);
  solveElbow(world,l,end,front,true,w);
  blend(rot[hand],rot[fore],w);
}

// The fingers first reach a stationary grip. Once closed, the final wrist
// transform alone drives the sword until the reverse hand-off on the belt.
function swordArm(world,l,belt,hold,gait,impact,strokes,ready){
  const {pos,rot}=world,{sign,arm,hand,socket}=l;
  const shoulder=pos[arm],reachGrip=ease(hold/.4),lift=ease((hold-.4)/.6);
  const lateral=normal(sub(pos[l.leftArm],pos[l.rightArm]));
  const facing=normal([lateral[1],-lateral[0],0]);
  const chest=Math.atan2(facing[0],-facing[1]);
  // Forward guard. The blade exits beside the index finger and thumb
  // (local -Y). Offset the hands slightly so the guard reads in profile.
  const guard=add(add(shoulder,lateral,sign*(.15-.035*ready)),facing,mix(.26+.05*gait,.554+sign*.008+.008*gait,ready));
  guard[2]=shoulder[2]-.39+ready*(.124+sign*.012);
  const restYaw=chest*(1-.5*ready)+sign*(.25+.13*ready);
  const restPitch=mix(-.86,.82+sign*.044,ready),restRoll=sign*(.59-.26*ready);
  let front=facing,yaw=restYaw,pitch=restPitch,roll=restRoll,target=guard;
  // Evaluate both arms for *each* contributing take. During a chain the
  // outgoing wrist must finish its arc as the other starts to accelerate.
  for(const {key:tx,weight,hand:active,slot,swing} of strokes){
    if(active*sign<0){
      // Pull the guarding arm back as the other sword cuts across it.
      target=add(target,facing,-weight*.115);
      target[2]+=weight*.084;
      pitch+=weight*.21;
      yaw+=sign*.15*weight;
      continue;
    }
    const slash=slot==="a",spin=slash&&swing===3,double=slash&&swing===2;
    const reflect=double?-sign:1;
    const spread=sign*Math.PI*.5;
    const bearing=spin?chest+spread:tx[3]*rad*reflect+(slash?0:sign*.14);
    const reach=add(shoulder,direction(bearing,0),spin?.59:tx[4]);
    reach[2]+=spin?-.085:tx[5]-.21*impact+(double?sign*.083:0);
    const heading=spin?chest+spread:slash?tx[1]*rad*reflect:tx[1]*rad*.74+sign*.13;
    const delta=heading-restYaw;
    yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*weight;
    pitch+=((spin?-.09:tx[2]*rad+(double?sign*.14:0))-restPitch)*weight;
    roll+=((spin?sign*1.47:tx[6]*rad*reflect)-restRoll)*weight;
    target=add(target,sub(reach,guard),weight);
    if(!slash)front=direction(bearing,0);
  }
  const q=rot[hand],free=q.slice(),swing=pitch;
  // Raise the pommel slightly as the point clears the belt.
  target=belt.handle.map((v,i)=>mix(v,target[i],lift));
  target[2]+=.08*Math.sin(lift*Math.PI);
  for(let i=0;i<4;i++){
    q[0]=q[1]=q[2]=0;q[3]=1;
    turn(q,yaw,-pitch,roll);
    if(lift<1){
      // A third orientation routes the draw outside the thigh. Direct
      // shortest-arc interpolation can flip at 180° with a high guard.
      const clear=identity.slice();
      turn(clear,chest+sign*.52,.55,sign*.36);
      // Quadratic quaternion blending keeps the midpoint continuous.
      blend(q,clear,1-lift);
      blend(clear,belt.q,1-lift);
      blend(q,clear,1-lift);
    }
    l.delta=rotate(q,socket.palm);
    l.origin=add(shoulder,l.delta);
    const offset=sub(target,l.origin),length=Math.hypot(...offset);
    const reach=Math.max(Math.abs(l.upper-l.lower)+.01,Math.min(l.reach,length));
    const centre=add(l.origin,offset,reach/(length||1));
    const floor=floorPitch(centre[2]);
    const next=Math.max(floor,mix(swing,Math.max(-1.06,floor),impact));
    if(i===3||Math.abs(next-pitch)<.0003){
      solveElbow(world,l,centre,front,true,reachGrip);
      blend(q,free,1-reachGrip);
      break;
    }
    pitch=next;
  }
}

function direction(yaw,pitch){
  return [Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
}

function storeWeapon(pose,index,{handle,axis,edge}){
  pose.set([...edge,0,...cross(axis,edge),0,...axis,0,...handle,1],index*16);
}

// Opt-in overlay for the production camera (?ghoststepSockets=1). Sample
// both the skin matrix and the actual instanced weapon matrix independently.
export function showSwordSockets(c,pose,anchors,a){
  const names=Object.keys(anchors),s=Math.sin(a),d=Math.cos(a);
  function project(j,v){
    const i=16*j;
    const [x,y,z]=v.map((_,k)=>pose[i+12+k]+v[0]*pose[i+k]+v[1]*pose[i+4+k]+v[2]*pose[i+8+k]);
    return [31.2*(s*x-d*y),-8-31.2*(.484*(d*x+s*y)+.875*z)];
  }
  function line(a,b,color){
    c.strokeStyle=color;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  }
  function ring(p,r,color){
    c.strokeStyle=color;c.beginPath();c.arc(...p,r,0,Math.PI*2);c.stroke();
  }
  c.save();
  c.lineWidth=.55;
  for(const [i,name] of ["RightHand","LeftHand"].entries()){
    const bone=names.indexOf(name),weapon=names.length+1+i;
    const wrist=project(bone,anchors[name]);
    const belt=project(names.indexOf("Hips"),add(anchors.Hips,hipSockets[i?"Hip_L":"Hip_R"]));
    ring(belt,1.7,"#46ffff");
    const socket=project(bone,add(anchors[name],swordSockets[name].palm));
    const grip=project(weapon,[0,0,0]);
    line(wrist,socket,"white");ring(wrist,1.1,"white");
    for(const [k,color] of ["#ff485a","#54ff92","#4dbeff"].entries()){
      const axis=[0,0,0];axis[k]=.26;
      line(grip,project(weapon,axis),color);
    }
    ring(socket,2,"#f859fa");ring(grip,.8,"#ffdf40");
  }
  c.restore();
}

function layer(out,take,upper,weight,lower){
  out.root[2]=mix(out.root[2],take.root[2],weight*lower);
  // Maintain the authored torso heading even when the legs keep running.
  const chest=[],strike=[];
  if(lower<1){
    multiply(chest,out.rot[0],out.rot[1]);
    multiply(strike,take.rot[0],take.rot[1]);
    blend(chest,strike,weight);
  }
  for(let i=0;i<out.rot.length;i++)blend(out.rot[i],take.rot[i],weight*(upper[i]?1:lower));
  if(lower<1){
    const [x,y,z,w]=out.rot[0];
    multiply(out.rot[1],[-x,-y,-z,w],chest);
  }
}

export function titanRig(anchors,{parents,offsets,clips},dualBlades=false){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=names.length;
  const ids=Object.fromEntries(names.map((n,i)=>[n,i]));
  const upper=names.map((name,i)=>{
    while(parents[i]>0)i=parents[i];
    return i===ids.Spine;
  });
  const pose=new Float32Array(16*(count+3));
  const local=frame(count),take=frame(count),world={...frame(count),pos:[]};
  // Decode only active takes. Grounded cuts have their own keyed body tracks.
  const source={};
  for(const name of ["Walking","Run_03","Dead",...Object.keys(tracks)])source[name]=decode(clips[name],count);
  const feet=["Right","Left"].map((side,i)=>{
    const thigh=ids[side+"UpLeg"],knee=ids[side+"Leg"],ankle=ids[side+"Foot"],toe=ids[side+"ToeBase"];
    const upperBind=offsets[knee],lowerBind=offsets[ankle],sole=offsets[toe];
    // The exported upper-leg offsets differ slightly from the mesh's
    // bind anchors. Use the same FK origin as the in-game idle pose.
    const plant=[offsets[thigh],upperBind,lowerBind,sole].reduce((p,d)=>add(p,d),[bind[0][0],0,bind[0][2]]);
    return {thigh,knee,ankle,toe,sign:i?1:-1,upperBind,lowerBind,sole,plant,
      upper:Math.hypot(...upperBind),lower:Math.hypot(...lowerBind)};
  });
  const walk=closeLoop(source.Walking),run=closeLoop(source.Run_03);
  const limbs=["Right","Left"].map((side,i)=>{
    const sign=i?1:-1;
    const hand=ids[side+"Hand"],fore=parents[hand],arm=parents[fore];
    const upperBind=offsets[fore],lowerBind=offsets[hand];
    const upper=Math.hypot(...upperBind),lower=Math.hypot(...lowerBind);
    return {sign,hand,fore,arm,shoulder:parents[arm],upperBind,lowerBind,upper,lower,reach:upper+lower-.006,
      hip:i?"Hip_L":"Hip_R",socket:swordSockets[side+"Hand"],leftArm:ids.LeftArm,rightArm:ids.RightArm,
      joints:fingers(names,side,sign),palm:[-sign*.026,-.021,-.131]};
  });
  return (f,t,a)=>{
    const m=reaverMotion(f,t),phase=(f.stride||0)/(2*Math.PI);
    const dash=m.layers.find(l=>l.slot==="move")?.weight||0;
    const gait=Math.max(dash,ease(f.gait||0)),running=Math.max(dash,ease(f.runWeight||0));
    const breath=Math.sin(t*1.82),step=Math.sin(phase*Math.PI*2);
    // No idle take in this export. Begin in the Titan's own bind stance.
    if(gait<1){
      for(const q of local.rot)for(let i=0;i<4;i++)q[i]=identity[i];
      local.root=bind[0].slice();
      turn(local.rot[ids.Spine2],0,.022*breath,0);
      turn(local.rot[ids.Neck],0,-.013*breath,0);
    }
    sample(local,walk,phase,gait);
    // Run_03 plants the right boot two keys later in its 24-frame cycle.
    // Preserve the same distance clock and foot when blending out of walk.
    sample(local,run,phase+2/24,gait*running);
    if(f.reverseStep>0&&gait>0){
      sample(take,walk,1.08-phase,1);
      sample(take,run,1.08+2/24-phase,running);
      for(let i=ids.LeftUpLeg;i<count;i++)blend(local.rot[i],take.rot[i],gait*f.reverseStep);
    }
    const yaw=(f.legYaw||0)*gait;
    turn(local.rot[0],yaw,0,0);
    // Turn the shoulders briefly toward the belt during pickup, without
    // changing the hip or foot phase when strafing.
    const pickup=ease(m.hold/.4)*(1-ease((m.hold-.4)/.55));
    turn(local.rot[ids.Spine],-yaw*(1-pickup),0,0);
    local.root[1]=0;
    const carry=[0,-76+6*step*gait,36-11*gait+2*breath,5*gait*step,
      .405+.03*gait,-.307+.05*gait+.012*breath,42];
    const strokes=[];
    let spin=0,jump=0,hammer=0,blades=0,lead=0,impact=0;
    for(const l of m.layers){
      if(l.slot==="move")continue;
      if(l.hammer||l.slot==="e"||l.slot==="q")hammer+=l.weight;
      else{
        blades+=l.weight;
        if(l.slot==="r")impact+=l.weight*ease((l.frame-66)/5.5)*(1-ease((l.frame-72)/5));
        lead+=l.hand*l.weight;
      }
    }
    let other=0;
    for(const l of m.layers)if(l.slot!=="move"&&!grounded(l))other+=l.weight;
    let used=1-other;
    const attacking=clamp(hammer+blades),slide=.21*attacking;
    // Both samples reference the same neutral carry. Combine their
    // offsets once, otherwise a crossfade pulls the head back to idle.
    const neutral=carry.slice();
    local.root[0]*=clamp(used);
    const stance=fightingPose(local,m,ids,gait,other);
    for(const l of m.layers){
      if(l.slot==="move")continue;
      if(l.cross){
        const key=sampleTrack(hammerArc.weapon,l.frame);
        for(let i=1;i<carry.length;i++)carry[i]+=(key[i]-neutral[i])*l.weight;
        continue;
      }
      if(grounded(l)){
        strokes.push({...l,key:sampleTrack(cuts[l.swing].blade,l.frame)});
        continue;
      }
      used+=l.weight;
      const weight=l.weight/used,clip=source[l.name];
      sample(take,clip,l.frame/(clip.length-1),1,false);
      if(l.name==="Basic_Jump"){
        const lift=Math.max(0,take.root[2]-.03);
        jump+=lift*l.weight;
        take.root[2]-=lift;
      }
      layer(local,take,upper,weight,l.slot==="q"||l.slot==="e"||l.slot==="r"||l.name==="Axe_Spin_Attack"?1:1-.85*gait);
      const key=sampleTrack(tracks[l.name],l.frame);
      if(l.slot==="a"&&l.name==="Axe_Spin_Attack")spin+=l.weight*ease((l.frame-5)/8)*(1-ease((l.frame-31)/7));
      if(!l.hammer&&(l.slot==="a"||l.slot==="s"||l.slot==="r"))strokes.push({...l,key});
      for(let i=1;i<carry.length;i++){
        const delta=key[i]-carry[i];
        carry[i]+=weight*(i===1||i===3?delta-360*Math.round(delta/360):delta);
      }
    }
    const fall=ease((f.fallPhase||0)*6);
    if(fall){
      sample(local,source.Dead,f.fallPhase,fall,false);
      local.root[0]=local.root[1]=0;
    }
    // Let the fingers return the blades before taking the hammer on interrupt.
    const hold=f.unarmed?0:m.hold*(1-fall);
    const draw=f.unarmed?0:ease((hammer-blades)/.82)*(1-ease(hold/.4));
    const bladeDraw=f.unarmed||!dualBlades?0:clamp(blades-hammer);
    if(blades)lead/=blades;
    const gripWeight=Math.max(draw,ease(hold/.4))*(1-fall);
    if(gripWeight)for(const l of limbs)for(const {i,q} of l.joints)blend(local.rot[i],q,gripWeight);
    worldPose(local,parents,offsets,world);
    if(stance&&!fall)plantFeet(world,feet,stance);
    const {pos,rot}=world;
    // The pack grows outwards. Pin the shaft to the inner panel at every fill.
    const spine=ids.Spine2;
    const sling=f.pack?[0,.135,-.25]:[.21,.224,-.39];
    const pivot=add(pos[spine],rotate(rot[spine],sling));
    // Ease out the chest pitch and twist in right profile, where the head
    // otherwise swings across the face. Keep some motion from each stride.
    const c=Math.cos(a),sideRun=dualBlades?0:ease((c-.5)*2)*gait*(1-fall);
    const profileRun=running*ease((c-.87)/.13);
    // Keep the grip near the shoulder when there is no pack to anchor it.
    if(!f.pack)pivot[1]-=.17*sideRun*profileRun;
    const slingRot=rot[spine].slice();
    if(f.pack)multiply(slingRot,rot[spine],packTilt);
    if(sideRun){
      const target=profileTilt.slice();
      blend(target,f.pack?packRunTilt:runTilt,profileRun);
      blend(slingRot,target,.91*sideRun);
    }
    const backAxis=rotate(slingRot,[-.72,0,.694]);
    const backEdge=rotate(slingRot,[-.694,0,-.72]);
    const back=f.pack?add(pivot,backAxis,-.28):pivot;
    let axis=backAxis,edge=backEdge,handle=back;
    for(const l of limbs){
      if(!dualBlades){
        if(hold&&draw<1)punch(world,l,hold,strokes);
        continue;
      }
      l.belt=beltSocket(world,l,gait);
      if(hold&&draw<1)swordArm(world,l,l.belt,hold,gait,impact,strokes,m.guard);
    }
    if(draw>0&&draw<1)for(const {arm,fore,hand} of limbs){
      for(const j of [arm,fore,hand])take.rot[j]=rot[j].slice();
    }
    if(draw){
      const shoulders=add(pos[ids.LeftArm],sub(pos[ids.RightArm],pos[ids.LeftArm]),.5);
      const heading=carry[1]*rad,gripYaw=carry[3]*rad,roll=carry[6]*rad;
      const front=[Math.sin(gripYaw),-Math.cos(gripYaw),0];
      const side=[Math.cos(heading),Math.sin(heading),0];
      const desired=add(shoulders,front,carry[4]);
      // Lead with the outside of the shoulder so the pommel clears the ribs.
      const offset=.17*attacking*Math.cos(carry[2]*rad);
      desired[0]+=offset*front[1];desired[1]-=offset*front[0];
      desired[2]+=carry[5];
      // The final slam must meet the deck even if the body is crouched.
      // Pitch the head up at the grip, then re-solve both wrists together.
      let pitch=carry[2]*rad;
      for(let pass=0;pass<5;pass++){
        axis=direction(heading,pitch);
        edge=add(cross(axis,side).map(x=>-x*Math.cos(roll)),side,Math.sin(roll));
        handle=grip(world,limbs,add(desired,axis,slide),axis,front,slide);
        // The wider cheek may still touch the floor just past horizontal.
        // On the upswing the nearest corner is at the base of the head.
        const corner=axis[2]<0?headZ(1.12):headZ(.75);
        const bottom=handle[2]+corner*axis[2]-.34*headWidth*Math.abs(edge[2])
                     -.108*headDepth*Math.abs(Math.sin(roll));
        if(bottom>=-.947)break;
        pitch+=(-.944-bottom)/(headZ(1.08)+slide);
      }
      if(draw<1){
        // Swing clear of the right shoulder and keep the socket orthonormal.
        const arc=Math.sin(Math.PI*draw);
        handle=add(add(back,sub(handle,back),draw),[-.43,0,.27],arc);
        axis=normal(add(add(backAxis,sub(axis,backAxis),draw),[0,0,.52],arc));
        edge=add(backEdge,sub(edge,backEdge),draw);
        edge=normal(add(edge,axis,-dot(edge,axis)));
      }
    }
    storeWeapon(pose,count,{handle,axis,edge});
    let socket=add(handle,axis,headCenter);
    for(const [i,l] of limbs.entries()){
      if(draw>0&&draw<1){
        const {arm,fore,hand,upperBind,lowerBind}=l;
        for(const j of [arm,fore,hand])blend(rot[j],take.rot[j],1-draw);
        pos[fore]=add(pos[arm],rotate(rot[arm],upperBind));
        pos[hand]=add(pos[fore],rotate(rot[fore],lowerBind));
      }
      worldPose(local,parents,offsets,world,l.hand+1,l.hand+1+l.joints.length);
      if(!dualBlades){
        if(i===(lead>0?1:0)&&hold)socket=add(socket,sub(pos[l.hand],socket),ease(hold));
        continue;
      }
      const blade=hold<=.4?l.belt:handSocket(world,l);
      storeWeapon(pose,count+1+i,blade);
      if(bladeDraw&&i===(lead>0?1:0)){
        const tip=add(blade.handle,blade.axis,bladeLength);
        socket=add(socket,sub(tip,socket),bladeDraw);
      }
    }
    for(let i=0;i<count;i++)matrix(pose,16*i,rot[i],bind[i],pos[i]);
    const [x,y,z]=socket,s=Math.sin(a);
    const chest=pos[ids.Spine];
    const centre=[31.2*(s*chest[0]-c*chest[1]),31.2*(-.484*(c*chest[0]+s*chest[1])-.875*chest[2])];
    return {pose,socket,centre,draw,bladeDraw,hold,lead,spin,leap:jump*.875*31.2/29,raise:m.raise,power:m.power,cut:m.cut,
      tip:{x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6}};
  };
}
