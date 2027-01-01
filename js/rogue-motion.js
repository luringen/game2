import {bootContacts} from "./ground-contact.js";
import {bodyLayers,blend,closeLoop,decode,matrix,multiply,rotate,sample,turn} from "./skin.js";

const tau=2*Math.PI;
const saturate=x=>Math.max(0,Math.min(1,x));
function ease(x){
  const u=saturate(x);
  return u*u*(3-2*u);
}

export function rogueRig(anchors,{parents,clips}){
  const bind=Object.values(anchors),count=bind.length;
  const id=Object.fromEntries(Object.keys(anchors).map((name,i)=>[name,i]));
  const offsets=bind.map((v,i)=>i?v.map((x,j)=>x-bind[parents[i]][j]):v);
  const buffer=()=>({root:[0,0,0],rot:bind.map(()=>[0,0,0,1])});
  const base=buffer(),layer=buffer(),pose=new Float32Array(count*16);
  const {root,rot}=base;
  const layers=bodyLayers(id,parents);
  const takes=Object.fromEntries(Object.entries(clips).map(([k,v])=>[k,decode(v,count)]));
  for(const name of ["Running","Walking"])takes[name]=closeLoop(takes[name]);
  const groundFeet=bootContacts(id,bind,parents,offsets,{walk:.53,run:.51,width:.135});
  const pos=bind.map(()=>[0,0,0]);
  // Use local rotations, keeping the complete chains for hands and accessories.
  function overlay(clip,frame,upper,lower,align=false){
    if(upper<=0&&lower<=0)return;
    sample(layer,clip,frame/(clip.length-1),1,false);
    layers.overlay(base,layer,upper,lower,align);
  }
  return (f,t,a)=>{
    for(const q of rot){q[0]=q[1]=q[2]=0;q[3]=1}
    const breath=Math.sin(t*2.7),g=ease(f.gait||0),run=f.runWeight||0;
    const phase=(f.stride||0)/tau;
    root[2]=.95+bind[0][2];
    turn(rot[id.Spine],-.12,.06+.019*breath,.015*breath);
    turn(rot[id.Neck],.12,-.05,0);
    for(const [side,sign] of [["Left",1],["Right",-1]]){
      turn(rot[id[side+"Arm"]],0,.09+.024*breath,sign*.15);
      turn(rot[id[side+"ForeArm"]],0,-.37-.04*breath,0);
    }
    // The stride advances through backpedals. Redirect the returning foot in pelvis space.
    if(g>0){
      sample(layer,takes.Walking,phase,1);
      sample(layer,takes.Running,phase-.12,run);
      root[2]+=(layer.root[2]-root[2])*g;
      for(let i=0;i<count;i++)blend(rot[i],layer.rot[i],g);
      const yaw=(f.legYaw||0)*g,lean=f.turnLean||0;
      overlay(lean>0?takes.Run_Turn_Right:takes.Run_Turn_Left,10+6*Math.abs(lean),.22*g*Math.abs(lean),0);
      turn(rot[0],yaw,0,0);
      turn(rot[id.Spine],-yaw*.64,0,.074*lean);
      turn(rot[id.Spine2],-yaw*.36,0,0);
    }
    const dash=f.dashLean||0;
    if(dash>0)overlay(takes.Standard_Forward_Charge_inplace,11+dash*6,dash*.83,dash*.48);
    const cue=f.veilCast,age=t-(cue?.at??-10),slot=cue?.slot;
    let power=0,flight=0,dissolve=f.fade||0;
    if(cue&&age>=0&&age<1){
      const rel=age-cue.wind,progress=cue.wind?saturate(age/cue.wind):1;
      const release=slot==="r"?rel-cue.travel:rel;
      const weight=(cue.wind?ease(age/Math.min(.075,cue.wind)):1)*(1-ease(release/(slot==="a"?.155:.255)));
      power=weight*(.4+.6*progress);
      if(slot==="a"||slot==="s"||slot==="e"){
        const heavy=slot==="s";
        // Right hand reaches full extension on frame 18. Keep the legs
        // live under a cast, including lateral movement and direction changes.
        const frame=slot==="e"?progress*6+Math.max(0,rel)*24:
          18-(heavy?18:6)*(1-progress)+Math.max(0,rel)*32;
        overlay(takes.mage_soell_cast_4,frame,weight,weight*.4*(1-g),true);
        const kick=weight*Math.sin(Math.PI*saturate(rel/.16));
        turn(rot[id.Spine2],.065*kick,-kick*(heavy?.33:.1),0);
      }else if(slot==="q"){
        const u=saturate(rel/cue.travel),tuck=Math.sin(Math.PI*u);
        overlay(takes.mage_soell_cast_4,10+8*progress,weight*(1-ease(rel/.14)),0);
        // No flip take in this export. The spin supplies the airborne tuck;
        // rotate the pelvis on the transverse axis instead of spinning in yaw.
        const air=ease(u*4)*(1-ease((u-.69)/.31));
        overlay(takes._360_Power_Spin_Jump,18+u*13,air,air);
        blend(rot[0],[0,0,0,1],air);
        turn(rot[0],0,-tau*ease(u),0);
        for(const side of ["Left","Right"]){
          turn(rot[id[side+"UpLeg"]],0,-.65*tuck,0);
          turn(rot[id[side+"Leg"]],0,.86*tuck,0);
        }
        // Anticipation and a bent landing hand back to locomotion without
        // resetting stride or dragging a forward run through the flip.
        const absorb=.48*(Math.sin(progress*Math.PI)*(1-ease(rel/.05))+
          Math.sin(Math.PI*saturate((rel-cue.travel+.055)/.19)));
        root[2]-=.12*absorb;
        for(const side of ["Left","Right"]){
          turn(rot[id[side+"UpLeg"]],0,-absorb,0);
          turn(rot[id[side+"Leg"]],0,1.66*absorb,0);
        }
        flight=tuck;
        root[2]+=(1.03-root[2])*air+.89*tuck;
        power=Math.max(power,tuck*.48);
      }else if(slot==="r"){
        const u=saturate(rel/cue.travel);
        flight=Math.sin(Math.PI*u);
        overlay(takes.Standard_Forward_Charge_inplace,7+12*u,weight,weight);
        overlay(takes.Charged_Slash,4+4*progress+7*u+Math.max(0,release)*38,weight,weight*(1-.55*flight));
        turn(rot[id.Spine],0,.27*flight,0);
        root[2]+=.6*flight;
        dissolve=Math.max(dissolve,(f.ambush?.19:.45)*flight);
      }
    }
    if(f.fallPhase)overlay(takes.Dead,(takes.Dead.length-1)*f.fallPhase,ease(f.fallPhase*5),ease(f.fallPhase*5));
    const s=Math.sin(a),c=Math.cos(a);
    pos[0][0]=bind[0][0];pos[0][1]=bind[0][1];pos[0][2]=root[2]-.95;
    for(let i=0;i<count;i++){
      const p=parents[i];
      if(p>=0){
        const d=rotate(rot[p],offsets[i]);
        for(let j=0;j<3;j++)pos[i][j]=pos[p][j]+d[j];
        multiply(rot[i],rot[p],rot[i]);
      }
    }
    const fullBody=slot==="q"||slot==="r";
    const planted=groundFeet(f,t,a,phase,f.fallPhase||f.airborne||f.grapple||f.dodgeT>0?0:
      g*(1-dash)*(fullBody?1-ease(power*4):1),run,{pos,rot});
    for(let i=0;i<count;i++)matrix(pose,16*i,rot[i],bind[i],pos[i]);
    let lift=0;
    if(flight<.16&&!f.fallPhase){
      for(const i of [id.LeftFoot,id.RightFoot,id.LeftToeBase,id.RightToeBase])
        lift=Math.max(lift,bind[i][2]-pos[i][2]);
      lift*=(1-ease(flight/.16))*(1-planted);
      if(lift)for(let i=0;i<count;i++)pose[i*16+14]+=lift;
    }
    const hand=slot==="e"?id.LeftHand:id.RightHand;
    const palm=rotate(rot[hand],[hand===id.LeftHand?.04:-.04,-.025,-.08]);
    const [x,y,z]=pos[hand].map((v,i)=>v+palm[i]);
    const tip={x:37.44*(s*x-c*y),y:-37.44*(.484*(c*x+s*y)+.875*(z+lift))-9.6};
    if(f.skin==="suncoil")tip.headroom=5+23*flight+20*(slot==="q"?power:0);
    return {pose,tip,power,dissolve,leap:0};
  };
}
