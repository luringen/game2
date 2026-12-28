import {blend,closeLoop,decode,matrix,sample,turn,worldPose} from "./skin.js";

const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};

// The supplied FBX has animated local translations on the face, armour and
// twist bones. Keep those tracks alongside the captain rotation clips.
export function lyraRig(anchors,sk){
  const names=Object.keys(anchors),bind=Object.values(anchors),n=bind.length;
  const id=Object.fromEntries(names.map((name,i)=>[name,i]));
  const frame=()=>({rot:bind.map(()=>[0,0,0,1]),root:[0,0,0],pos:[]});
  const local=frame(),world=frame(),cast=frame(),pose=new Float32Array(16*n);
  function clip(key,loop=true){
    const keys=decode(sk.clips[key],n);
    const tracks=Object.entries(sk.translations[key]).map(([j,bytes])=>
      [+j,new Int16Array(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer)]);
    return {keys:loop?closeLoop(keys):keys,tracks,loop};
  }
  const idle=clip("Idle"),combat=clip("CombatIdle"),run=clip("Run_F"),walk=clip("Walk_F");
  const attack=clip("Attack_Light_01",false);
  const offsets=sk.offsets.map(v=>v.slice()),upperOffsets=sk.offsets.map(v=>v.slice());
  function mix(target,translations,take,phase,w){
    if(w<=0)return;
    const {keys,tracks,loop}=take;
    sample(target,keys,phase,w,loop);
    const t=(loop?phase-Math.floor(phase):Math.min(1,Math.max(0,phase)))*(keys.length-1);
    const i=Math.min(keys.length-2,Math.floor(t)),k=t-i;
    for(const [bone,values] of tracks){
      for(let j=0;j<3;j++){
        const a=i*3+j,b=translations[bone];
        const value=sk.offsets[bone][j]+(values[a]*(1-k)+values[a+3]*k)/16384;
        b[j]+=(value-b[j])*w;
      }
    }
  }
  const arms=new WeakMap();
  const feet=[id.LeftFoot,id.RightFoot,id.LeftToeBase,id.RightToeBase];
  return (f,t,a)=>{
    const gait=ease(f.gait||0),phase=(f.stride||0)/(2*Math.PI);
    const spell=t-(f.legendAt??-10),shot=t-(f.firedAt??-10);
    const age=f.legendSlot==="move"?shot:Math.min(spell,shot);
    const strike=ease(age/.21)*(1-ease((age-.34)/.31));
    const guard=ease(age/.08)*(1-ease((age-1.6)/.38));
    const rush=f.legendSlot==="move"&&spell>=0&&spell<.23;
    const fast=ease(f.runWeight||0);
    for(let i=0;i<n;i++)for(let j=0;j<3;j++){
      offsets[i][j]=upperOffsets[i][j]=sk.offsets[i][j];
    }
    mix(local,offsets,idle,t*.5,1);
    mix(local,offsets,combat,t*.75,guard);
    mix(local,offsets,walk,phase,gait);
    mix(local,offsets,run,phase,fast*gait);
    // Keep a light guard while moving. This keeps the arm from flipping
    // across the torso between the sprint and attack shoulder rotations.
    if(gait){
      mix(cast,upperOffsets,combat,t*.75,1);
      for(let i=id.LeftShoulder;i<id.LeftUpLeg;i++)blend(local.rot[i],cast.rot[i],gait*.28);
    }
    // Keep the planted feet and layer the real attack above the pelvis.
    if(strike){
      mix(cast,upperOffsets,attack,age/.68,1);
      for(let i=1;i<id.LeftUpLeg;i++){
        const weight=strike*(i<id.LeftShoulder?.62-.4*gait:1);
        blend(local.rot[i],cast.rot[i],weight);
        for(let j=0;j<3;j++)offsets[i][j]+=(upperOffsets[i][j]-offsets[i][j])*weight;
      }
    }
    // A second cast can cut a punch short. Bound angular speed at the
    // shoulder and elbow instead of snapping to frame one of the next take.
    const start=id.LeftShoulder,end=id.LeftUpLeg;
    let prev=arms.get(f);
    if(!prev||t<prev.at||t-prev.at>.16){
      prev={at:t,q:local.rot.slice(start,end).map(q=>q.slice())};
      arms.set(f,prev);
    }else{
      const dt=t-prev.at;
      prev.at=t;
      for(let i=start;i<end;i++){
        const q=local.rot[i],p=prev.q[i-start];
        const d=Math.min(1,Math.abs(q[0]*p[0]+q[1]*p[1]+q[2]*p[2]+q[3]*p[3]));
        const limit=Math.min(1,dt*3.8/Math.max(.00001,Math.acos(d)));
        blend(p,q,limit);
        for(let j=0;j<4;j++)q[j]=p[j];
      }
    }
    local.root[0]=local.root[1]=0;
    const pivot=(f.legYaw||0)*gait;
    turn(local.rot[0],pivot,0,0);
    turn(local.rot[id.Spine],-pivot*.85,0,0);
    worldPose(local,sk.parents,offsets,world);
    let floor=Infinity;
    for(const i of feet)floor=Math.min(floor,world.pos[i][2]-bind[i][2]);
    const correction=floor-gait*.063*Math.tanh(Math.max(floor,0)/.063);
    for(let i=0;i<n;i++){
      world.pos[i][2]-=correction;
      matrix(pose,i*16,world.rot[i],bind[i],world.pos[i]);
    }
    const [x,y,z]=world.pos[id.RightHand],s=Math.sin(a),c=Math.cos(a);
    const tip={x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*z)-9.6};
    return {pose,tip,power:rush?1:strike,leap:0,raise:0};
  };
}
