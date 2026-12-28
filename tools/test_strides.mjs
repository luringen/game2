import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {animateCrew} from "../js/lighting.js";
import {profiles,rigFor} from "../js/captain-motion.js";
import {legendRig} from "../js/legend-motion.js";

const tau=2*Math.PI;
function actor(key,asset){
  const {anchors,skeleton}=JSON.parse(readFileSync(new URL("../img/"+asset+".json",import.meta.url)));
  const move=key==="shadowgem"?legendRig(anchors,key,skeleton):
    rigFor(anchors,profiles[key==="jarl"?"tempest":key==="king"?"shadowform":key],skeleton);
  const names=Object.keys(anchors);
  const point=(pose,name,v=anchors[name])=>{
    const i=16*names.indexOf(name);
    return v.map((_,j)=>pose[i+j]*v[0]+pose[i+j+4]*v[1]+pose[i+j+8]*v[2]+pose[i+j+12]);
  };
  return {key,anchors,move,point};
}

const amora=actor("amora","amora");
// Measure the lumbar curve against the hip-to-neck line in rig space.
// Keep the two shoes grounded in turn and check the loop boundary.
for(const runWeight of [0,.5,1]){
  let first;
  for(let i=0;i<=96;i++){
    const {pose}=amora.move({gait:1,runWeight,stride:tau*i/96},0,0);
    if(!i)first=pose.slice();
    if(i===96)assert.deepEqual(pose,first);
    const [hip,chest,neck]=["Hips","Spine2","Neck"].map(k=>amora.point(pose,k));
    const u=(chest[2]-hip[2])/(neck[2]-hip[2]);
    assert.ok(Math.abs(chest[1]-hip[1]*(1-u)-neck[1]*u)<.025,"Amora lower back");
    if(!runWeight){
      const soles=["Left","Right"].map((side,j)=>{
        const sign=j?-1:1;
        return .95+Math.min(amora.point(pose,side+"Foot",[sign*.108,-.009,-.949])[2],
          amora.point(pose,side+"ToeBase",[sign*.111,-.164,-.95])[2]);
      });
      assert.ok(Math.abs(Math.min(...soles))<.02,"Amora planted shoe");
      if(i===5)assert.ok(soles[1]<soles[0],"Amora right foot supports walk");
      if(i===53)assert.ok(soles[0]<soles[1],"Amora left foot supports walk");
    }
  }
}

// The roll is in-place in the renderer. Only the game moves the player.
for(let i=0;i<8;i++){
  const a=i*tau/8,duration=.225;
  const f={rangerRoll:{at:0,a,duration}};
  for(let j=0;j<=32;j++){
    const t=j*duration/32,{pose}=amora.move(f,t,a);
    assert.ok(pose.every(Number.isFinite));
    const [x,y,z]=amora.point(pose,"Hips");
    assert.ok(Math.hypot(x,y)<1e-5,"Amora roll root drift");
    if(j===16)assert.ok(amora.point(pose,"Head")[2]<z-.3,"Amora rolls over");
    if(j===0||j===32)assert.deepEqual(pose.slice(),amora.move({},t,a).pose);
  }
}

const runners=[actor("jarl","tempest"),actor("shadowgem","shadowgem"),actor("wick","juggernaut"),actor("siren","siren"),actor("king","shadowform"),amora];
for(const fps of [30,60,144]){
  const states=runners.map(({key})=>({look:{key},hero:{harbor:true},angle:0,x:0,y:0}));
  const contacts=runners.map(()=>new Set());
  for(let i=0;i<9*fps;i++){
    const t=i/fps,dir=Math.floor(t)*Math.PI/4,speed=t<8?322.575:0;
    for(const [j,{key,move,point}] of runners.entries()){
      const f=states[j];
      f.angle=dir;f.frameX=f.x;f.frameY=f.y;
      f.x+=Math.cos(dir)*speed/fps;f.y+=Math.sin(dir)*speed/fps;
      animateCrew(f,1/fps,t);
      if(key!=="amora")assert.equal(f.stride,states[0].stride,key+" matches Tempest's cadence");
      const {pose}=move(f,t,f.archonFacing);
      assert.ok(pose.every(Number.isFinite));
      if(t<1||t>=8||t%1<.3)continue;
      for(const [side,phase] of [["Left",key==="amora"?.50:.397],["Right",key==="amora"?0:.897]]){
        if(Math.abs(f.stride/tau-phase)>.035)continue;
        const other=side==="Left"?"Right":"Left";
        const planted=point(pose,side+"Foot"),free=point(pose,other+"Foot");
        assert.ok(planted[2]+.12<free[2],key+" "+side+" supports the stride");
        contacts[j].add(side);
      }
    }
  }
  for(const [j,f] of states.entries()){
    assert.equal(contacts[j].size,2);
    assert.ok(f.gait<.01,"settled after braking");
  }
}
console.log("Amora walk and Tempest stride timing OK");
