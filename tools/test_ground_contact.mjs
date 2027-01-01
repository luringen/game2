// Measure the rendered sole, independently of IK's requested target. Use
// the packed GLB palette and a stationary camera, not the player ring.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {animateCrew} from "../js/lighting.js";
import {profiles,rigFor} from "../js/captain-motion.js";
import {beginReaverCast} from "../js/warlord.js";
import {rangerRig} from "../js/relic-motion.js";
import {monkRig} from "../js/monk-motion.js";
import {combat} from "../js/combat-rules.js";

const {anchors,skeleton}=JSON.parse(readFileSync(new URL("../img/monk.json",import.meta.url)));
const move=monkRig(anchors,skeleton),tau=2*Math.PI;
const names=Object.keys(anchors);
const actor=()=>({look:{key:"monk"},hero:{harbor:true},angle:0,x:0,y:0});
function marker(pose,name,[x,y,z]=anchors[name]){
  const i=names.indexOf(name)*16;
  return [0,1,2].map(j=>pose[i+j]*x+pose[i+4+j]*y+pose[i+8+j]*z+pose[i+12+j]);
}
const norm=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function sole(f,pose,side){
  const [x,y,z]=marker(pose,side+"ToeBase",[side==="Left"?.2375:-.2375,-.171,-.95]);
  const s=Math.sin(f.archonFacing),c=Math.cos(f.archonFacing),scale=f.stormStep.scale;
  return [f.x+scale*(s*x-c*y),f.y-.484*scale*(c*x+s*y),scale*(z+.95)];
}

for(const speed of [135,322.575])for(const punching of [false,true]){
  const slips=[];
  let height=0;
  for(const fps of [30,60,144])for(let dir=0;dir<8;dir++){
    const heading=dir*tau/8,f=actor(),contact=[];
    f.angle=punching?.83*Math.PI:heading;
    for(let i=0;i<fps*2;i++){
      const t=i/fps;
      if(punching){
        const n=Math.floor(t/combat.fangCombo.interval);
        f.monkCast={at:n*combat.fangCombo.interval,slot:"a",swing:n%2,duration:combat.fangCombo.wind};
      }
      f.frameX=f.x;f.frameY=f.y;
      f.x+=Math.cos(heading)*speed/fps;f.y+=Math.sin(heading)*speed/fps;
      animateCrew(f,1/fps,t);
      const {pose}=move(f,t,f.archonFacing);
      if(t<.5)continue;
      if(i===fps){
        // Extra passes for shadows and trails cannot advance the stance.
        const first=pose.slice();
        assert.deepEqual(move(f,t,f.archonFacing).pose,first);
      }
      for(const [k,side] of ["Left","Right"].entries()){
        const hip=side+"UpLeg",knee=side+"Leg",ankle=side+"Foot";
        for(const [a,b] of [[hip,knee],[knee,ankle]]){
          const length=norm(marker(pose,a),marker(pose,b));
          assert.ok(Math.abs(length-norm(anchors[a],anchors[b]))<1e-5,"stretched "+a);
        }
        // Centre of support measured from Walking and Run_03. The
        // foreshortened axis uses a shorter stance at the same cadence.
        const u=f.stride/tau-(speed<200?.49:.51)-.5*k;
        const window=(speed<200?.15:.1)/(1+.34*Math.abs(Math.sin(heading)));
        if(Math.abs(u-Math.round(u))>window){contact[k]=null;continue}
        const p=sole(f,pose,side);
        height=Math.max(height,Math.abs(p[2]));
        if(contact[k])slips.push(norm(p,contact[k]));
        else contact[k]=p;
      }
    }
  }
  const mean=slips.reduce((a,b)=>a+b,0)/slips.length;
  console.log({speed,punching,samples:slips.length,mean,max:Math.max(...slips),height});
  assert.ok(slips.length>500&&mean<.01&&height<.05&&Math.max(...slips)<.1,"unstable support");
}

// Cross the angle seam, reverse hard, stop and teleport. Anchors must
// stay with their own fighter and never affect movement or cast state.
const f=actor(),last=[];
for(let i=0;i<180;i++){
  const t=i/60,a=Math.floor(i/9)*3*tau/8;
  f.frameX=f.x;f.frameY=f.y;
  if(i<120){f.x+=Math.cos(a)*5.6;f.y+=Math.sin(a)*5.6}
  const {x,y}=f;
  animateCrew(f,1/60,t);
  const {pose}=move(f,t,f.archonFacing);
  assert.ok(pose.every(Number.isFinite));
  assert.equal(f.x,x);assert.equal(f.y,y);
  for(const [k,side] of ["Left","Right"].entries()){
    const p=sole(f,pose,side);
    if(last[k]){
      const delta=norm(last[k],p);
      assert.ok(delta<27,"pivot snapped "+delta);
      if(i>165)assert.ok(delta<.01,"sliding in guard");
    }
    last[k]=p;
  }
}
assert.ok(!f.stormStep.plants.some(Boolean));
f.frameX=f.x;f.frameY=f.y;f.x+=500;
animateCrew(f,1/60,3);
assert.equal(f.stormStep,null);

// Sample an actual point of the final skin palette, not the IK target.
// The wolf has a raised hock, so use a vertex on the underside of his paw.
const runners={
  rift:["moonclaw",0,0],jarl:["tempest",.50,.37],wick:["wick",.51,.39],
  siren:["siren",.49,.397],king:["shadowform",.49,.397],shadowgem:["shadowgem",.49,.39],
  rogue:["rogue",.53,.51],ember:["ember",.51,.47],amora:["amora",.59,.50]
};
for(const [key,[name,walk,run]] of Object.entries(runners)){
  const profile=profiles[name],file=profile?.asset??name;
  const rig=JSON.parse(readFileSync(new URL("../img/"+file+".json",import.meta.url)));
  const moveRig=key==="shadowgem"?rangerRig(rig.anchors,rig.skeleton):rigFor(rig.anchors,profile,rig.skeleton);
  const feet=["LeftToeBase","RightToeBase"].map(joint=>{
    const i=Object.keys(rig.anchors).indexOf(joint)*16;
    const [x,y]=rig.anchors[joint];
    const pad=key==="rift"?rig.skeleton.supports[joint].reduce((a,b)=>a[2]<b[2]?a:b):[x,y-.045,-.95];
    return {i,pad};
  });
  // A resting caster should breathe above the belt without shuffling.
  const still={...actor(),look:{key},hero:{harbor:true},frameX:0,frameY:0};
  let reference;
  for(let n=0;n<100;n++){
    const t=n/30;
    animateCrew(still,1/30,t);
    const {pose}=moveRig(still,t,still.archonFacing??still.visualAim);
    reference??=pose.slice();
    for(const {i} of feet)for(let j=i;j<i+15;j++)
      assert.ok(Math.abs(pose[j]-reference[j])<.0001,key+" wandered in idle");
  }
  let peak=0,pivot=0,sum=0,count=0;
  for(const fps of [30,60,144])for(const speed of [135,322.575]){
    for(let d=0;d<=8;d++){
      const cut=d===8;
      const f={...actor(),look:{key},hero:{harbor:fps!==144}},first=[],last=[];
      for(let frame=0;frame<fps*1.6;frame++){
        const t=frame/fps,heading=cut?Math.floor(t*6)*Math.PI:d*tau/8;
        f.frameX=f.x;f.frameY=f.y;
        f.x+=Math.cos(heading)*speed/fps;f.y+=Math.sin(heading)*speed/fps;
        if(frame%Math.round(.18*fps)===0){
          f.fireAngle=0;f.firedAt=t;f.gunSlot="a";f.launches=[{at:t,slot:"a",a:0,hand:0}];
          if(key==="rogue")f.veilCast={at:t,slot:"a",a:0,wind:.1,travel:0};
          if(key==="rift")beginReaverCast(f,{time:t,slot:"a",a:0,swing:0,claw:true,hammer:true,trail:[],duration:.15});
        }
        const {x,y}=f;
        animateCrew(f,1/fps,t);
        const a=f.archonFacing??f.visualAim,scale=f.stormStep.scale,s=Math.sin(a),c=Math.cos(a);
        const {pose}=moveRig(f,t,a);
        assert.equal(x,f.x);assert.equal(y,f.y);
        if(t<.5)continue;
        if(frame===fps&&d===2){
          const saved=pose.slice();
          assert.deepEqual(moveRig(f,t,a).pose,saved,key+" advanced on second draw");
        }
        for(const [k,{i,pad:[u,v,w]}] of feet.entries()){
          const [X,Y,Z]=[0,1,2].map(j=>pose[i+j]*u+pose[i+4+j]*v+pose[i+8+j]*w+pose[i+12+j]);
          const p=[x+scale*(s*X-c*Y),y-scale*.484*(c*X+s*Y),scale*(Z+.95)];
          if(cut){
            if(last[k]&&fps===60)pivot=Math.max(pivot,norm(p,last[k]));
            last[k]=p;
            continue;
          }
          const offset=f.stride/tau-(speed<200?walk:run)-k*.5;
          const support=(speed<200?.136:.09)/(1+.48*Math.abs(Math.sin(heading)));
          if(Math.abs(offset-Math.round(offset))>support){first[k]=null;continue}
          if(!first[k]){first[k]=p;continue}
          const drift=norm(first[k],p);
          peak=Math.max(peak,drift);sum+=drift;count++;
        }
      }
    }
  }
  console.log(key,"foot contacts",count,"mean",sum/count,"peak",peak,"pivot",pivot);
  assert.ok(count>300&&peak<.25&&sum/count<.02,key+" support drift");
  assert.ok(pivot<28,key+" jumped during reversal");
}
