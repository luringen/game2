import {blend,closeLoop,worldPose,decode,matrix,multiply,rotate,sample,turn} from "./skin.js";
import {reaverMotion} from "./warlord.js";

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

// Weapon channels in the original Titan take's frame numbers. Heading,
// elevation, grip bearing, reach, height relative to shoulders, face roll.
// Unwrapped headings carry the hammer all the way around during both spins.
const sweeps=[
  [[9,28,40,4,.34,-.16,60],[17,63,22,32,.43,.01,84],[21.8,0,3,-8,.55,-.15,87],[25,-81,-11,-64,.44,-.21,74]],
  [[37,-110,28,-61,.37,-.07,70],[42,-65,10,-32,.46,-.08,80],[46.25,0,-6,9,.55,-.17,90],[50,99,2,91,.38,-.16,90]],
  [[60,102,-24,67,.4,-.23,63],[64,64,-15,33,.48,-.21,70],[66.7,0,8,-3,.55,-.09,53],[72,-87,47,-65,.39,.01,56]]
];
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

function weaponKey(layer){
  const keys=tracks[layer.name]||sweeps[layer.swing];
  let i=1;
  while(i<keys.length-1&&layer.frame>keys[i][0])i++;
  const a=keys[i-1],b=keys[i],p=keys[i-2]||a,q=keys[i+1]||b;
  const span=b[0]-a[0],u=clamp((layer.frame-a[0])/span);
  // Cubic interpolation maintains velocity through contact.
  return a.map((v,k)=>mix(v,b[k],ease(u))+span*u*(1-u)*(
    (1-u)*(b[k]-p[k])/(b[0]-p[0])-u*(q[k]-v)/(q[0]-a[0])));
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

// Project each handle into reach before solving elbows. A single blade
// sits at the palm centre. Both hands share one shaft for the hammer.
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
    l.delta=add(rotate(hand,l.palm),axis,limbs.length===1?0:l.sign*.18+slide);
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
  for(const l of limbs){
    const {arm,fore,hand,sign,upper,lower}=l;
    const ray=sub(centre,l.origin),dir=normal(ray),d=Math.hypot(...ray)||.001;
    const x=(upper*upper-lower*lower+d*d)/(2*d);
    const height=Math.sqrt(Math.max(0,upper*upper-x*x));
    const pole=add([sign*(-front[1])*.42,sign*front[0]*.42,-.45],sub(pos[fore],pos[arm]),.35);
    const bend=normal(add(pole,dir,-dot(pole,dir)));
    const elbow=add(add(pos[arm],dir,x),bend,height),wrist=sub(centre,l.delta);
    for(let i=0;i<4;i++)rot[arm][i]=rot[l.shoulder][i];
    aim(rot[arm],l.upperBind,sub(elbow,pos[arm]));
    for(let i=0;i<4;i++)rot[fore][i]=rot[arm][i];
    aim(rot[fore],l.lowerBind,sub(wrist,elbow));
    pos[fore]=elbow;pos[hand]=wrist;
  }
  return centre;
}

const bladeLength=.83;
const floorPitch=z=>Math.asin(Math.max(-1,Math.min(1,(-.925-z)/bladeLength)));

// Both belt loops point down and forward in pelvis space. The transverse
// edge faces the direction of travel, keeping the guard clear of the thigh.
function emberfang(world,l,carry,draw,lead,gait,travel,impact){
  const {pos,rot}=world,{sign,arm}=l;
  const hip=rotate(rot[0],[1,0,0]);
  let yaw=Math.atan2(hip[1],hip[0]);
  const sway=travel-yaw;
  yaw+=Math.atan2(Math.sin(sway),Math.cos(sway))*gait*.85;
  const knee=gait*ease((dot(sub(pos[l.knee],pos[0]),direction(yaw,0))-.05)/.21);
  // Let the loop follow the rising knee without fanning the tips sideways.
  let handle=add(pos[0],rotate(rot[0],[sign*.285,-.13,.025]));
  let pitch=-1.12-.09*gait+.52*knee,roll=sign>0?Math.PI-.28:.28;
  if(draw){
    // On M1 the other hand stays in a low guard, tucked to its own
    // side and counterbalancing the turn instead of copying the cut.
    const guard=Math.max(0,-lead*sign);
    const bearing=mix(carry[3]*rad*.72+sign*.14,sign*.59,guard);
    const front=[Math.sin(bearing),-Math.cos(bearing),0];
    const target=add(pos[arm],front,carry[4]);
    target[2]+=carry[5]-.21*impact;
    const brace=add(pos[arm],[sign*.19,-.12,-.39]);
    for(let i=0;i<3;i++)target[i]=mix(target[i],brace[i],guard);
    const heading=mix(carry[1]*rad*.74+sign*.13,sign*.17,guard);
    const swing=mix(carry[2]*rad,-1.03,guard);
    let elevation=swing;
    // Drive both points into the same landing beat as Shipbreaker's damage.
    // Re-solve the wrists as the hands reach the limit of their travel.
    let palm;
    for(let i=0;i<3;i++){
      const cut=direction(heading,elevation);
      palm=grip(world,[l],target,cut,front,0);
      const floor=floorPitch(palm[2]);
      const next=Math.max(floor,mix(swing,Math.max(-1.06,floor),impact));
      if(Math.abs(elevation-next)<.001)break;
      elevation=next;
    }
    const arc=Math.sin(Math.PI*draw);
    handle=add(add(handle,sub(palm,handle),draw),[sign*.22,-.08,.08],arc);
    yaw=mix(yaw,heading,draw);
    pitch=mix(pitch,elevation,draw);
    roll=mix(roll,carry[6]*rad,draw*(1-guard));
  }
  pitch=Math.max(pitch,floorPitch(handle[2]));
  const axis=direction(yaw,pitch),side=[Math.cos(yaw),Math.sin(yaw),0];
  const edge=add(side.map(x=>x*Math.sin(roll)),cross(side,axis),Math.cos(roll));
  return {handle,axis,edge};
}

function direction(yaw,pitch){
  return [Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
}

function storeWeapon(pose,index,{handle,axis,edge}){
  pose.set([...edge,0,...cross(axis,edge),0,...axis,0,...handle,1],index*16);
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

export function titanRig(anchors,{parents,offsets,clips}){
  const names=Object.keys(anchors),bind=Object.values(anchors),count=names.length;
  const ids=Object.fromEntries(names.map((n,i)=>[n,i]));
  const upper=names.map((name,i)=>{
    while(parents[i]>0)i=parents[i];
    return i===ids.Spine;
  });
  const opposite=names.map(n=>ids[n.replace(/^(Left|Right)/,side=>side==="Left"?"Right":"Left")]);
  const pose=new Float32Array(16*(count+3));
  const local=frame(count),take=frame(count),world={...frame(count),pos:[]};
  const source=Object.fromEntries(Object.entries(clips).map(([k,data])=>[k,decode(data,count)]));
  const walk=closeLoop(source.Walking),run=closeLoop(source.Run_03);
  const limbs=["Right","Left"].map((side,i)=>{
    const sign=i?1:-1;
    const hand=ids[side+"Hand"],fore=parents[hand],arm=parents[fore];
    const upperBind=offsets[fore],lowerBind=offsets[hand];
    const upper=Math.hypot(...upperBind),lower=Math.hypot(...lowerBind);
    return {sign,hand,fore,arm,knee:ids[side+"Leg"],shoulder:parents[arm],upperBind,lowerBind,upper,lower,reach:upper+lower-.006,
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
    turn(local.rot[ids.Spine],-yaw,0,0);
    local.root[1]=0;
    const carry=[0,-76+6*step*gait,36-11*gait+2*breath,5*gait*step,
      .405+.03*gait,-.307+.05*gait+.012*breath,42];
    let jump=0,hammer=0,blades=0,lead=0,impact=0;
    for(const l of m.layers){
      if(l.slot==="move")continue;
      if(l.slot==="e"||l.slot==="q")hammer+=l.weight;
      else{
        blades+=l.weight;
        if(l.slot==="r")impact+=l.weight*ease((l.frame-66)/5.5)*(1-ease((l.frame-72)/5));
        lead+=l.hand*l.weight;
      }
    }
    let used=1-hammer-blades;
    const attacking=clamp(1-used),slide=.21*attacking;
    local.root[0]*=clamp(used);
    for(const l of m.layers){
      if(l.slot==="move")continue;
      used+=l.weight;
      const weight=l.weight/used,clip=source[l.name];
      sample(take,clip,l.frame/(clip.length-1),1,false);
      if(l.mirror){
        // Reflect the sampled local rotations across X and exchange paired
        // limbs. The running legs are mixed in afterwards, never mirrored.
        for(let i=0;i<count;i++){
          const j=opposite[i],q=take.rot[i];
          q[1]=-q[1];q[2]=-q[2];
          if(i<j)[take.rot[i],take.rot[j]]=[take.rot[j],q];
        }
      }
      if(l.name==="Basic_Jump"){
        const lift=Math.max(0,take.root[2]-.03);
        jump+=lift*l.weight;
        take.root[2]-=lift;
      }
      layer(local,take,upper,weight,l.slot==="q"||l.slot==="e"||l.slot==="r"?1:1-.85*gait);
      const key=weaponKey(l);
      if(l.mirror){key[1]*=-1;key[3]*=-1}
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
    // Release one grip before taking the other, including interrupted casts.
    const draw=f.unarmed?0:ease((hammer-blades)/.82);
    const bladeDraw=f.unarmed?0:ease((blades-hammer)/.82);
    const held=draw+bladeDraw;
    if(blades)lead/=blades;
    if(held)for(const l of limbs)for(const {i,q} of l.joints)blend(local.rot[i],q,held);
    worldPose(local,parents,offsets,world);
    const {pos,rot}=world;
    // Rigid diagonal sling in chest space. Leave the running arms untouched.
    const spine=ids.Spine2;
    const back=add(pos[spine],rotate(rot[spine],[.21,.224,-.39]));
    const backAxis=rotate(rot[spine],[-.72,0,.694]);
    const backEdge=rotate(rot[spine],[-.694,0,-.72]);
    let axis=backAxis,edge=backEdge,handle=back;
    if(held>0&&held<1)for(const {arm,fore,hand} of limbs){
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
      for(let pass=0;pass<3;pass++){
        axis=direction(heading,pitch);
        edge=add(cross(axis,side).map(x=>-x*Math.cos(roll)),side,Math.sin(roll));
        handle=grip(world,limbs,add(desired,axis,slide),axis,front,slide);
        const bottom=handle[2]+1.12*axis[2]-.34*Math.abs(edge[2])-.108*Math.abs(Math.sin(roll));
        if(bottom>=-.947||pitch>=0)break;
        pitch+=(-.944-bottom)/(1.08+slide);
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
    let socket=add(handle,axis,.95);
    for(const [i,l] of limbs.entries()){
      const blade=emberfang(world,l,carry,bladeDraw,lead,gait*(1-attacking),yaw,impact);
      storeWeapon(pose,count+1+i,blade);
      if(bladeDraw&&i===(lead>0?1:0)){
        const tip=add(blade.handle,blade.axis,bladeLength);
        socket=add(socket,sub(tip,socket),bladeDraw);
      }
      if(!held)continue;
      if(held<1){
        const {arm,fore,hand,upperBind,lowerBind}=l;
        for(const j of [arm,fore,hand])blend(rot[j],take.rot[j],1-held);
        pos[fore]=add(pos[arm],rotate(rot[arm],upperBind));
        pos[hand]=add(pos[fore],rotate(rot[fore],lowerBind));
      }
      worldPose(local,parents,offsets,world,l.hand+1,l.hand+1+l.joints.length);
    }
    for(let i=0;i<count;i++)matrix(pose,16*i,rot[i],bind[i],pos[i]);
    const [x,y,z]=socket,c=Math.cos(a),s=Math.sin(a);
    const chest=pos[ids.Spine];
    const centre=[31.2*(s*chest[0]-c*chest[1]),31.2*(-.484*(c*chest[0]+s*chest[1])-.875*chest[2])];
    return {pose,socket,centre,draw,bladeDraw,lead,leap:jump*.875*31.2/29,raise:m.raise,power:m.power,cut:m.cut,
      tip:{x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6}};
  };
}
