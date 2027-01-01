// Measure the rendered sole, independently of IK's requested target. Use
// the packed GLB palette and a stationary camera, not the player ring.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {animateCrew} from "../js/lighting.js";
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
    if(punching)f.monkCast={at:0,slot:"q",duration:combat.monk.barrage,mobile:true};
    for(let i=0;i<fps*2;i++){
      const t=i/fps;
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
