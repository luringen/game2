import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {closeLoop,decode,sample,worldPose} from "../js/skin.js";
import {updateLeap} from "../js/helm.js";
import {animateCrew} from "../js/lighting.js";
import {beginReaverCast} from "../js/warlord.js";
import {combat} from "../js/combat-rules.js";

const {anchors,skeleton,parts}=JSON.parse(readFileSync(new URL("../img/moonclaw.json",import.meta.url)));
const move=rigFor(anchors,profiles.moonclaw,skeleton);
const names=Object.keys(anchors);
const point=(pose,name)=>{
  const k=16*names.indexOf(name),[x,y,z]=anchors[name];
  return [0,1,2].map(j=>x*pose[k+j]+y*pose[k+j+4]+z*pose[k+j+8]+pose[k+j+12]);
};

// Measure the actual weighted mesh independently of the IK support points.
const v=Buffer.from(parts[0].vertices,"base64"),skin=[];
for(let i=0;i<v.length;i+=24){
  const pos=[0,2,4].map(j=>v.readInt16LE(i+j)/16384);
  const bones=[...v.subarray(i+14,i+18)],weights=[...v.subarray(i+18,i+22)];
  const name=names[bones[weights.indexOf(Math.max(...weights))]];
  if(!/Hand|Foot|Toe/.test(name))continue;
  const paw=(name.startsWith("Left")?0:1)+(name.includes("Hand")?0:2);
  skin.push({pos,paw,bones:bones.map(j=>16*j),weights:weights.map(w=>w/255)});
}
function clearance(pose){
  const mins=[Infinity,Infinity,Infinity,Infinity];
  for(const {pos,paw,bones,weights} of skin){
    let h=.95;
    for(let i=0;i<4;i++){
      const k=bones[i];
      h+=weights[i]*(pos[0]*pose[k+2]+pos[1]*pose[k+6]+pos[2]*pose[k+10]+pose[k+14]);
    }
    mins[paw]=Math.min(mins[paw],h);
  }
  assert.ok(Math.min(...mins.slice(0,2))>=0,"claws below ground "+mins);
  assert.ok(Math.min(...mins.slice(2))>-.005,"rear feet below ground "+mins);
  return mins;
}

const tau=2*Math.PI;
// Measure the projected blade itself. A clip frame number alone cannot
// tell which arm actually reaches the target when the legs are moving.
const {wind,finishWind,interval,hits}=combat.fangCombo;
for(const gait of [0,.5,1])for(let phase=0;phase<8;phase++){
  const f={gait,skin:"eclipse_fang",runWeight:1};
  for(let swing=0;swing<hits;swing++){
    const time=swing*interval,duration=swing===2?finishWind:wind,contact=time+duration+(swing===1?-.02:.03);
    beginReaverCast(f,{slot:"a",claw:true,hammer:true,time,duration,swing,contact});
    const hand=swing===1?1:0;
    f.stride=phase*tau/8;
    const {pose,tip}=move(f,contact,0);
    clearance(pose);
    if(swing===2){
      const apex=move(f,contact-.41*duration,0).leap;
      assert.ok(apex>.08&&move(f,contact,0).leap<.02,"jump lands on the third beat");
      continue;
    }
    const forward=tip.claws[hand].x;
    assert.ok(forward>42&&forward>tip.claws[1-hand].x+25,"leading claw at impact");
    assert.ok(pose[16*names.indexOf("Head")+5]>.9,"look toward the target");
    // Measure the loaded elbow and shoulder relative to the moving hips.
    // A wrist-only sweep can put the claw on target without a real punch.
    const side=hand?"Right":"Left";
    const armState=p=>{
      const shoulder=point(p,side+"Arm"),wrist=point(p,side+"Hand");
      const chest=16*names.indexOf("Spine2");
      return {
        extension:Math.hypot(...shoulder.map((v,i)=>v-wrist[i])),
        depth:point(p,"Hips")[1]-shoulder[1],
        yaw:Math.atan2(p[chest+1],p[chest])
      };
    };
    const impact=armState(pose),load=armState(move(f,contact-.09,0).pose);
    assert.ok(impact.extension>.58&&impact.extension-load.extension>.20,side+" elbow extends");
    assert.ok(impact.depth-load.depth>.35,side+" shoulder drives forward");
    assert.ok((hand?-1:1)*(load.yaw-impact.yaw)>.65,side+" chest rotates into punch");
    const across=dt=>move(f,contact+dt,Math.PI/2).tip.claws[hand].x*(hand?-1:1);
    assert.ok(across(-.09)>18&&Math.abs(across(0))<5&&across(.11)<-18,"one sweep across the aim axis");
  }
}
// A held attack starts the next slash on the jump's contact tick.
for(const gait of [0,1]){
  const actor={gait,runWeight:1};
  for(let i=0;i<144;i++){
    const t=i/120;
    actor.stride=t*11;
    const before=move(actor,t,.7).pose.slice();
    if(i%36===0){
      beginReaverCast(actor,{slot:"a",claw:true,hammer:true,time:t,swing:(i/36)%3});
      assert.deepEqual(move(actor,t,.7).pose,before,"preserve the outgoing pose");
    }
    const {pose,leap}=move(actor,t,.7);
    assert.ok(pose.every(Number.isFinite)&&leap>=0);
    clearance(pose);
  }
}
const sprint=closeLoop(decode(skeleton.clips.RunFast,names.length));
assert.equal(sprint.length,15);
// Measure running wrists relative to the hips, independent of foot locking.
const frame=()=>({rot:names.map(()=>[0,0,0,1]),pos:[],root:[0,0,0]});
const local=frame(),world=frame();
const wrists=["LeftHand","RightHand"].map(name=>({name,original:[],running:[]}));
for(let i=0;i<14;i++){
  const phase=(i-1.65)/14;
  sample(local,sprint,i/14,1);
  worldPose(local,skeleton.parents,skeleton.offsets,world);
  const {pose}=move({gait:1,runWeight:1,stride:phase*tau},0,0);
  const hip=point(pose,"Hips");
  for(const {name,original,running} of wrists){
    original.push(world.pos[names.indexOf(name)][1]-world.pos[0][1]);
    running.push(point(pose,name)[1]-hip[1]);
  }
}
const spanOf=values=>Math.max(...values)-Math.min(...values);
for(const {name,original,running} of wrists){
  const ratio=spanOf(running)/spanOf(original);
  assert.ok(Math.abs(1-ratio)<.05,name+" should use the original RunFast swing");
}
for(let j=0;j<8;j++){
  const dir=j*tau/8,a=Math.atan2(Math.sin(dir)/.484,Math.cos(dir));
  const span=3.67/profiles.moonclaw.bodyScale/Math.hypot(Math.cos(a),.484*Math.sin(a));
  const head=[],toe=[],arm=[];
  for(let i=-48;i<=48;i++){
    const phase=i/96;
    const {pose,contacts}=move({gait:1,runWeight:1,stride:phase*tau},phase,a);
    assert.equal(contacts.length,4);
    const heights=clearance(pose);
    assert.ok(Math.min(...heights.slice(0,2))>.18,"both fists above the ground");
    const muzzle=point(pose,"Head"),hip=point(pose,"Hips");
    assert.ok(muzzle[2]>hip[2]+.30&&muzzle[2]<hip[2]+.44&&muzzle[1]<hip[1]-.59,"Sprint 3 lean");
    head.push(muzzle[2]);
    toe.push(point(pose,"LeftToeBase")[1]);
    arm.push(point(pose,"LeftHand")[1]);
    for(const [side,k] of [["Left",0],["Right",1]]){
      const offset=phase+k*.5-Math.round(phase+k*.5);
      if(Math.abs(offset)*span<.30){
        const pad=point(pose,side+"ToeBase");
        assert.ok(heights[k+2]<.01,"toe contact "+heights);
        assert.ok(Math.abs(pad[1]-.044-offset*span)<.003,"boot sliding");
      }
      if(Math.abs(offset)>.43)assert.ok(heights[k+2]>.14,"folded knee");
    }
  }
  assert.ok(Math.max(...head)-Math.min(...head)<.12,"Sprint 3 head travel");
  assert.ok(Math.max(...toe)-Math.min(...toe)>1.21,"extended stride");
  assert.ok(arm[24]>arm[72]+.53&&toe[24]<toe[72],"opposing arm drive");
}

for(const fps of [30,60,144]){
  for(let j=0;j<8;j++){
    const dir=j*tau/8;
    const f={x:0,y:0,look:{key:"rift"},hero:{harbor:j%2===0},angle:dir};
    let previous;
    for(let i=0;i<fps*3;i++){
      const t=i/fps,sign=t<2?1:t<2.5?-1:0;
      f.frameX=f.x;f.frameY=f.y;
      f.x+=sign*320*Math.cos(dir)/fps;f.y+=sign*320*Math.sin(dir)/fps;
      if(i===fps)beginReaverCast(f,{slot:"s",time:t,a:dir+Math.PI/2});
      const input=[f.x,f.y,f.angle],stride=f.stride||0;
      animateCrew(f,1/fps,t);
      if(t>.75&&t<2){
        const delta=(f.stride-stride+tau)%tau;
        const rate=delta*fps/tau*(sprint.length-1)/skeleton.fps;
        assert.ok(rate>.72&&rate<.79,"grounded cadence below the exported sprint rate");
      }
      const {pose}=move(f,t,f.visualAim);
      assert.ok(pose.every(Number.isFinite));
      assert.deepEqual([f.x,f.y,f.angle],input);
      const head=point(pose,"Head")[2];
      if(previous!=null)assert.ok(Math.abs(head-previous)<.38,"snap at "+t);
      previous=head;
    }
    assert.ok(f.gait<.05,"settle to idle");

    let lastPeak=0;
    for(const distance of [300,375,450,675]){
      const tx=distance*Math.cos(dir),ty=distance*Math.sin(dir);
      const cast={time:0,slot:"e",a:dir,duration:.5,distance,trail:[]};
      const leap={fromX:0,fromY:0,tx,ty,start:0,duration:.5,cast};
      const actor={x:0,y:0,frameX:0,frameY:0,angle:dir+Math.PI,look:{key:"rift"},riftCast:cast,leap};
      let peak=0;
      for(let i=0;i<=fps/2;i++){
        const t=i/fps,u=2*t;
        if(i===fps/2){leap.landed=true;cast.contact=t}
        updateLeap(actor,t,t*1000);
        actor.frameX=actor.x;actor.frameY=actor.y;
        actor.x=leap.x;actor.y=leap.y;
        animateCrew(actor,1/fps,t);
        const {pose,leap:lift,tip}=move(actor,t,actor.visualAim);
        assert.ok(pose.every(Number.isFinite));
        assert.ok(Math.hypot(actor.x-u*tx,actor.y-u*ty)<1e-6);
        peak=Math.max(peak,lift);
        const head=point(pose,"Head"),hip=point(pose,"Hips");
        if(u>.44&&u<.65){
          assert.ok(Math.abs(head[2]-hip[2])<.33&&head[1]<hip[1]-.58);
          assert.ok(Math.cos(actor.visualAim-Math.atan2(Math.sin(dir)/.484,Math.cos(dir)))>.99);
          assert.ok(point(pose,"RightHand")[1]<head[1]&&point(pose,"LeftToeBase")[1]>hip[1]+.55);
          assert.equal(tip.claws.length,2);
        }
        if(u===1){
          const h=clearance(pose);
          assert.equal(lift,0);
          assert.ok(hip[2]<-.24&&h[2]<.015&&h[3]<.015,"low, grounded landing");
          assert.ok(point(pose,"LeftToeBase")[0]>.4,"wide landing");
        }
      }
      assert.ok(peak>lastPeak&&peak<.45,"low arc scales with approved distance");
      lastPeak=peak;
      assert.equal(actor.leap,null);
      const before=move(actor,.62,dir).pose.slice();
      beginReaverCast(actor,{time:.62,slot:"s",a:dir});
      assert.deepEqual(move(actor,.62,dir).pose,before,"continuous attack after landing");
    }
  }
}

// A standing Hellrush still drives the legs when the input stride is zero.
{
  const actor={riftCast:{time:0,slot:"move",duration:.27},gait:0,stride:0};
  const toe=time=>point(move(actor,time,0).pose,"LeftToeBase");
  assert.ok(Math.abs(toe(.08)[1]-toe(.17)[1])>.18);
}
// A short leap uses the Shipbreaker pose clock, with E's own duration.
for(const distance of [0,95,299.99]){
  for(const time of [.08,.17,.29,.41]){
    const pose=slot=>move({riftCast:{time:0,slot,duration:.5,distance}},time,0).pose.slice();
    assert.deepEqual(pose("e"),pose("r"));
  }
}
// Simulate confirmations one tick either side of the projected landing.
// Impact follows the packet, while interpolation still owns horizontal travel.
for(const hit of [.46,.55]){
  const cast={time:0,slot:"e",a:0,duration:.5,distance:350,trail:[]};
  const leap={fromX:0,fromY:0,tx:350,ty:0,start:0,duration:.5,cast};
  const actor={x:0,y:0,riftCast:cast,leap};
  updateLeap(actor,hit-.012,hit*1000-12);
  assert.ok(move(actor,hit-.012,0).leap>0);
  cast.contact=hit;
  leap.landed=true;
  updateLeap(actor,hit,hit*1000);
  const contact=move(actor,hit,0);
  assert.ok(contact.tip.claws.every(p=>Number.isFinite(p.x+p.y)));
  assert.equal(contact.leap,0);
  const h=point(contact.pose,"Hips")[2];
  assert.ok(point(move(actor,hit+.022,0).pose,"Hips")[2]<h-.015,"absorb landing");
  if(actor.leap)updateLeap(actor,hit+.06,(hit+.06)*1000);
  assert.equal(leap.x,350);
  assert.ok(point(move(actor,hit+.175,0).pose,"Head")[2]>.5);
}

for(const slot of ["s","q","e","r","move"]){
  const f={gait:1,runWeight:1};
  beginReaverCast(f,{slot,time:0,a:0});
  for(let i=0;i<90;i++){
    f.stride=i*.14;
    const {pose}=move(f,i/60,0);
    clearance(pose);
  }
}
console.log("Bloodfang biped, contact, airborne attack and 8-way recovery OK");
