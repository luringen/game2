import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {animateCrew} from "../js/lighting.js";
import {closeLoop,decode,rotate,sample,worldPose} from "../js/skin.js";
const {anchors,skeleton,parts}=JSON.parse(readFileSync(new URL("../img/shadowform.json",import.meta.url)));
const move=rigFor(anchors,profiles.shadowform,skeleton);
const index=Object.fromEntries(Object.keys(anchors).map((name,i)=>[name,16*i]));
function position(pose,k,p){
 return p.map((_,j)=>pose[k+j]*p[0]+pose[k+4+j]*p[1]+pose[k+8+j]*p[2]+pose[k+12+j]);
}

// Without a ground solver, the run should reproduce the supplied Run_03
// leg rotations at every key, shifted into the locomotion contact clock.
const run=closeLoop(decode(skeleton.clips.Run_03,skeleton.parents.length));
assert.equal(run.length,25);
const frame=()=>({rot:skeleton.parents.map(()=>[0,0,0,1]),pos:[],root:[0,0,0]});
const local=frame(),world=frame();
for(let k=0;k<24;k++){
  sample(local,run,k/24,1);
  worldPose(local,skeleton.parents,skeleton.offsets,world);
  const stride=2*Math.PI*(.397+(k-15.5)/24);
  const {pose}=move({hero:{},gait:1,runWeight:1,stride},k/30,0);
  for(const name of ["LeftLeg","RightLeg"]){
    const j=index[name],forward=rotate(world.rot[j/16],[0,1,0]);
    assert.ok(forward.every((v,i)=>Math.abs(pose[j+4+i]-v)<1e-5),"Run_03 shin at frame "+k);
  }
}

// Compare the projected ball of each boot in consecutive support frames.
// Include the foreshortened direction and real animation state at every FPS.
let contacts=0,maxSlip=0;
for(const fps of [30,60,144]){
  for(let heading=0;heading<8;heading++){
    const dir=heading*Math.PI/4;
    const f={look:{key:"king"},hero:{harbor:true},x:0,y:0,angle:dir};
    const last=[];
    for(let i=0;i<fps*2.5;i++){
      const t=i/fps;
      f.frameX=f.x;f.frameY=f.y;
      f.x+=Math.cos(dir)*320/fps;f.y+=Math.sin(dir)*320/fps;
      animateCrew(f,1/fps,t);
      const a=f.archonFacing,c=Math.cos(a),s=Math.sin(a);
      const {pose}=move(f,t,a);
      if(t<.35)continue;
      for(let j=0;j<2;j++){
        const toe=j?"RightToeBase":"LeftToeBase";
        const u=f.stride/(2*Math.PI)-(.397+.50*j);
        if(Math.abs(u-Math.round(u))>.045){last[j]=null;continue}
        const [x,y,z]=position(pose,index[toe],[anchors[toe][0],anchors[toe][1]-.045,-.94]);
        const {scale}=f.stormStep;
        const here=[f.x+scale*(s*x-c*y),f.y-.484*scale*(c*x+s*y)];
        if(last[j]){
          const slip=Math.hypot(here[0]-last[j][0],here[1]-last[j][1]);
          maxSlip=Math.max(maxSlip,slip);
          contacts++;
        }
        last[j]=here;
      }
    }
  }
}
assert.ok(contacts>280&&maxSlip<.0001,"planted toe drift "+maxSlip);

// Verify that the spell layer follows the real hands while leaving the
// stride running. No change to world positions or input during reversals.
for(const fps of [30,60,144]){
  for(const harbor of [true,false]){
    const f={look:{key:"king"},hero:{harbor},angle:0,x:0,y:0};
    for(let i=0;i<fps*3;i++){
      const t=i/fps,dir=Math.floor(t*4)*Math.PI*3/4;
      const speed=t<.15||t>2.42?0:t<.48?175:t<2?320:410;
      f.frameX=f.x;f.frameY=f.y;
      f.x+=Math.cos(dir)*speed/fps;f.y+=Math.sin(dir)*speed/fps;
      f.angle=t<1?0:t<1.6?Math.PI:-Math.PI*.5;
      const input=[f.x,f.y,f.angle];
      animateCrew(f,1/fps,t);
      const base=move(f,t,f.archonFacing).pose.slice();
      for(const field of ["firedAt","vortexAt","undertowAt"]){
        const {pose,tip}=move({...f,[field]:t-.14},t,f.archonFacing);
        assert.ok(pose.every(Number.isFinite)&&tip.cast>.7);
        for(const foot of ["LeftFoot","RightFoot"]){
          const k=index[foot];
          assert.deepEqual(pose.subarray(k,k+16),base.subarray(k,k+16));
        }
      }
      assert.deepEqual([f.x,f.y,f.angle],input);
    }
    assert.ok(f.gait<.01);
    f.x+=500;f.respawn=1;
    animateCrew(f,1/fps,3);
    assert.ok(!f.stormStep&&f.gait===0);
  }
}

// The imported lantern is one rigid part. Test the actual ferrule vertex
// so the planted hand cannot drift away from a separately drawn prop.
const v=Buffer.from(parts[0].vertices,"base64"),weapon=Buffer.from(parts[1].vertices,"base64");
for(let i=0;i<v.length;i+=24)assert.equal(v[i+9],0,"staff tag on body");
let bottom=[0,0,Infinity],top=-Infinity;
for(let i=0;i<weapon.length;i+=24){
  assert.equal(weapon[i+9],64);
  assert.equal(weapon[i+14],Object.keys(anchors).length);
  assert.equal(weapon[i+18],255);
  const z=weapon.readInt16LE(i+4)/16384;
  if(z<bottom[2])bottom=[weapon.readInt16LE(i)/16384,weapon.readInt16LE(i+2)/16384,z];
  top=Math.max(top,z);
}
assert.ok(top-bottom[2]>1.8&&top-bottom[2]<1.95,"staff close to captain height");
const staff=16*Object.keys(anchors).length;
const resting=move({hero:{}},0,0).pose.slice();
const leftBoot=position(resting,index.LeftToeBase,anchors.LeftToeBase);
const rightBoot=position(resting,index.RightToeBase,anchors.RightToeBase);
assert.ok(Math.abs(leftBoot[0]+rightBoot[0])<.01&&Math.abs(leftBoot[1]-rightBoot[1])<.01,
  "resting boots centred and aligned across the aim axis");
const handAtRest=position(resting,index.LeftHand,anchors.LeftHand);
let reach=0;
for(let i=0;i<360;i++){
  const {pose}=move({hero:{}},i/60,0);
  const [x,y,z]=position(pose,staff,bottom);
  assert.ok(Math.hypot(x+.555,y+.21,z+.947)<.009,"staff planted by the right boot");
  const head=position(pose,index.Head,anchors.Head);
  const left=position(pose,index.LeftArm,anchors.LeftArm);
  const right=position(pose,index.RightArm,anchors.RightArm);
  assert.ok(Math.abs(head[0])<.015&&Math.abs(left[1]-right[1])<.03&&Math.abs(left[2]-right[2])<.025,
    "head stays centred and shoulders square during breathing");
  const hand=position(pose,index.LeftHand,anchors.LeftHand);
  reach=Math.max(reach,Math.hypot(...hand.map((v,j)=>v-handAtRest[j])));
}
assert.ok(reach>.035&&reach<.15,"free hand moves gently in the resting guard");
for(const field of ["firedAt","vortexAt","undertowAt","shadeAt"]){
  const f={[field]:0,hero:{}};
  for(let i=0;i<108;i++){
    const t=i/60;
    if(field==="shadeAt")f.hero.shade=Math.max(0,1.5-t);
    const a=2*t,{pose,tip}=move(f,t,a);
    const hand=position(pose,index.RightHand,skeleton.grip);
    const grip=position(pose,staff,skeleton.grip);
    const [x,y,z]=position(pose,staff,skeleton.focus);
    assert.ok(Math.hypot(...hand.map((x,j)=>x-grip[j]))<1e-5,"loose grip");
    assert.ok(position(pose,staff,bottom)[2]>-.955,"staff below ground");
    assert.ok(Math.abs(tip.x-37.44*(Math.sin(a)*x-Math.cos(a)*y))<1e-4);
    assert.ok(Math.abs(tip.y+37.44*(.484*(Math.cos(a)*x+Math.sin(a)*y)+.875*z)+9.6)<1e-4);
    assert.ok(Math.hypot(...position(pose,index.Hips,anchors.Hips).slice(0,2))<1e-5,"root drift");
  }
}
console.log("Dreadbeard: 8 directions, 4 actions, 3 frame rates,",contacts,"stance intervals. Max drift",maxSlip);
