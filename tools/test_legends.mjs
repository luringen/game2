import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {animateCrew} from "../js/lighting.js";
import {values} from "../js/build.js";
import {legends} from "../js/legends.js";
import {legendRig} from "../js/legend-motion.js";
import {combat} from "../js/combat-rules.js";
import {arsenal} from "../js/skillbook.js";
import {packFrame} from "../js/satchel.js";

assert.match(values("siren","r",1).text,/24 damage × 3/);
for(const key of ["samurai","kalestra","aelthira","runeshell","lyra"]){
  assert.ok(!legends[key]&&!combat.kits[key]&&!arsenal[key]);
}

function checkRun(key,move,anchors){
  const bone=key=>16*Object.keys(anchors).indexOf(key);
  const height=(pose,key)=>{
    const m=bone(key),[x,y,z]=anchors[key];
    return pose[m+2]*x+pose[m+6]*y+pose[m+10]*z+pose[m+14];
  };
  const phases=[];
  for(const fps of [30,60,120]){
    const ranger=key==="shadowgem";
    const f={look:{key},angle:0,x:0,y:0};
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      let left=false,right=false,cycles=0,plants=0;
      for(let j=0;j<fps;j++){
        const t=i+j/fps;
        f.frameX=f.x;f.frameY=f.y;
        f.x+=300*Math.cos(a)/fps;f.y+=300*Math.sin(a)/fps;
        if(j===0){f.legendSlot=i%2?"move":"r";f.legendAt=t}
        const previous=f.stride||0;
        animateCrew(f,1/fps,t);
        const delta=f.stride-previous;
        cycles+=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))/(2*Math.PI);
        const {pose}=move(f,t,f.visualAim);
        const l=Math.min(height(pose,"LeftToeBase"),height(pose,"LeftToe_End"));
        const r=Math.min(height(pose,"RightToeBase"),height(pose,"RightToe_End"));
        assert.ok(height(pose,"Neck")>.25&&height(pose,"Hips")<.16,key+" stays upright");
        if(ranger){
          // A heel can land first. Use the actual ankle and toe offsets and
          // permit brief flight between the two grounded halves of the cycle.
          const clearance=Math.min(...["LeftFoot","RightFoot","LeftToeBase","RightToeBase","LeftToe_End","RightToe_End"]
            .map(name=>height(pose,name)-anchors[name][2]));
          assert.ok(clearance>-.001&&clearance<.087,"Boot clearance");
          if(clearance<.024)plants++;
        }else assert.ok(Math.min(l,r)>-.951&&Math.min(l,r)<-.894,"Toe contact");
        if(l<r-.15)left=true;
        if(r<l-.15)right=true;
      }
      assert.ok(left&&right,"Both feet take a step");
      if(ranger){
        assert.ok(plants>=fps/4,"Boots touch down each stride");
        assert.ok(cycles>1&&cycles<=1.601,"Run_03 cadence "+cycles);
      }
      if(!i&&!ranger)phases.push(f.stride);
      if(i===1&&ranger)phases.push(cycles);
    }
    for(let j=0;j<fps;j++){
      f.frameX=f.x;f.frameY=f.y;
      animateCrew(f,1/fps,8+j/fps);
    }
    assert.ok(f.gait<.01);
  }
  assert.ok(Math.max(...phases)-Math.min(...phases)<1e-5,"Stride follows distance");
}
for(const key of Object.keys(legends)){
  const {anchors,parts,skeleton}=JSON.parse(readFileSync(new URL("../img/"+key+".json",import.meta.url)));
  assert.ok(packFrame(key,anchors));
  const move=legendRig(anchors,key,skeleton),kit=combat.kits[key];
  if(key==="runeshell"||key==="shadowgem")checkRun(key,move,anchors);
  assert.deepEqual(kit.s,combat.kits.jarl.s);
  for(const [i,slot] of ["q","e","r","move"].entries()){
    assert.equal(kit[slot][1][0],arsenal[key][i][2]);
  }
  const joints=Object.keys(anchors).length, mounts=new Set(),soles=[];
  for(const part of parts){
    const v=Buffer.from(part.vertices,"base64"),ib=Buffer.from(part.indices,"base64");
    const stride=part.skin8?32:24;
    for(let i=0;i<ib.length;i+=2)assert.ok(ib.readUInt16LE(i)*stride<v.length);
    for(let i=0;i<v.length;i+=stride){
      let sum=v[i+18]+v[i+19]+v[i+20]+v[i+21];
      if(part.skin8){
        for(let j=22;j<=25;j++)assert(v[i+j]<joints);
        sum+=v[i+26]+v[i+27]+v[i+28]+v[i+29];
      }
      assert.equal(sum,255);
      for(let j=14;j<=17;j++)assert.ok(v[i+j]<joints+(key==="shadowgem"?2:0));
      for(let j=14;j<=17;j++)if(v[i+j]>=joints&&v[i+j+4])mounts.add(v[i+j]-joints);
      if(v.readInt16LE(i+4)<-.8*16384&&[11,14].includes(v[i+14])&&v[i+18]>210){
        soles.push([v[i+14]*16,...[0,2,4].map(d=>v.readInt16LE(i+d)/16384)]);
      }
    }
  }
  if(key==="lyra"){
    assert.equal(joints,159);
    assert.deepEqual(Object.keys(skeleton.clips).sort(),["Attack_Light_01","CombatIdle","Idle","Run_F","Walk_F"]);
    assert.equal(parts.length,5);
    assert(parts.every(part=>part.skin8&&!part.name.includes("weapon")));
  }
  if(key==="shadowgem"){
    assert.ok(skeleton.clips.Run_03&&!skeleton.clips.Running);
    assert.deepEqual(mounts,new Set([0,1]));
    assert.equal(parts[1].name,"shadowgem-weapon");
    for(const dash of [false,true])for(let i=0;i<8;i++){
      const duration=dash?.225:.34,a=i*Math.PI/4;
      const f={rangerRoll:{at:0,a,duration,dash}};
      const idle=move({},0,a).pose.slice();
      let inverted=false;
      for(let j=0;j<=24;j++){
        const {pose}=move(f,duration*j/24,a);
        assert(pose.every(Number.isFinite));
        if(pose[10]<-.45)inverted=true;
        if(!j)assert.deepEqual(pose,idle);
        assert(Math.hypot(pose[12],pose[13])<.15,"root motion doubled the roll");
      }
      assert(inverted,"the clip must actually roll over");
      assert.deepEqual(move(f,duration+.01,a).pose.slice(),move({},duration+.01,a).pose);
    }
  }
  // Alternate forward, back and both diagonals while the reticle stays fixed.
  const f={runWeight:1,stride:0,gait:0,voidStep:{x:0,y:0,length:3.18}};
  let low=Infinity,high=-Infinity,delta=0,last;
  for(let i=0;i<600;i++){
    const a=1.57,dir=a+[0,4,1,5,2,6,3,7][Math.floor(i/75)]*Math.PI/4;
    const t=i/60;
    if(i%75===17){f.legendAt=t;f.legendSlot=["q","e","r","move"][Math.floor(i/75)%4]}
    if(i%75===49)f.firedAt=t;
    f.gait+=((i<10||i>=575?0:1)-f.gait)*.22;
    f.voidStep.x+=(Math.cos(dir)-f.voidStep.x)*.46;
    f.voidStep.y+=(Math.sin(dir)-f.voidStep.y)*.46;
    f.stride=(f.stride+.17*f.gait)%(2*Math.PI);
    const {pose,tip}=move(f,t,a);
    assert.ok(pose.every(Number.isFinite)&&Number.isFinite(tip.x+tip.y));
    if(last)delta=Math.max(delta,Math.hypot(last.x-tip.x,last.y-tip.y));
    last=tip;
    if(soles.length&&i%3===0){
      let z=Infinity;
      for(const [m,x,y,h] of soles)z=Math.min(z,pose[m+2]*x+pose[m+6]*y+pose[m+10]*h+pose[m+14]);
      low=Math.min(low,z);high=Math.max(high,z);
    }
  }
  assert.ok(delta<6,key+" weapon socket jumped between frames");
  if(key==="drake"){
    assert.ok(low>-.83&&high<-.54,"Varkos stays slightly above deck while moving and casting");
    const fly={gait:1,trailX:1,trailY:0};
    const idle=move({},.5,0).pose.slice();
    const {pose,glide,hover}=move(fly,.5,0);
    const flight=pose.slice();
    assert.ok(glide&&hover>.2);
    assert.deepEqual(move({...fly,stride:Math.PI},.5,0).pose,flight,"no ground step cycle");
    assert.equal(move({fallen:true},.5,0).hover,0);
    const joint=(p,name,d)=>{
      const i=Object.keys(anchors).indexOf(name)*16+d,[x,y,z]=anchors[name];
      return p[i]*x+p[i+4]*y+p[i+8]*z+p[i+12];
    };
    assert.ok(joint(flight,"Head",1)<joint(idle,"Head",1)-.10,"leans into flight");
    for(const p of [idle,flight])for(const side of ["Left","Right"]){
      assert.ok(joint(p,side+"Hand",2)<joint(p,side+"ForeArm",2)-.15,"wrists hang below elbows");
      const hand=Object.keys(anchors).indexOf(side+"Hand")*16;
      assert.ok(p[hand+2]*(side==="Left"?1:-1)<-.78,"claws point down at rest");
    }
  }else if(key==="samurai"){
    assert.ok(low>-.99&&high<-.87,key+" foot plane during stride");
  }
  console.log(key,"OK");
}
