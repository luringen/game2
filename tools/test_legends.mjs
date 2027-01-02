import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {captainAsset} from "../js/captains.js";
import {animateCrew} from "../js/lighting.js";
import {values} from "../js/build.js";
import {legends} from "../js/legends.js";
import {rangerRig} from "../js/relic-motion.js";
import {combat} from "../js/combat-rules.js";
import {movement} from "../js/movement.js";
import {arsenal} from "../js/skillbook.js";
import {packFrame} from "../js/satchel.js";

for(const rank of [1,2,3])assert.match(values("siren","r",rank).text,/36 damage × 3/);
for(const key of ["samurai","kalestra","aelthira","runeshell","lyra","magma","drake"]){
  assert.ok(!legends[key]&&!combat.variants[key]&&!combat.kits[key]&&!arsenal[key]);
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
        const {pose}=move(f,t,f.archonFacing??f.visualAim);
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
        assert.ok(cycles>1.65&&cycles<=1.85,"Run_03 cadence "+cycles);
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
  const source=readFileSync(new URL("../img/"+key+".json",import.meta.url),"utf8").trim();
  const {anchors,parts,skeleton}=JSON.parse(source);
  assert.ok(packFrame(key,anchors));
  const move=rangerRig(anchors,skeleton),kit=combat.kits[key];
  if(key==="runeshell"||key==="shadowgem")checkRun(key,move,anchors);
  assert.deepEqual(kit.s,combat.kits.jarl.s);
  for(const [i,slot] of ["q","e","r","move"].entries()){
    assert.equal(kit[slot][1][0],arsenal[key][i][2]);
  }
  const joints=Object.keys(anchors).length, mounts=new Set();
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
    }
  }
  if(key==="lyra"){
    assert.equal(joints,159);
    assert.deepEqual(Object.keys(skeleton.clips).sort(),["Attack_Light_01","CombatIdle","Idle","Run_F","Walk_F"]);
    assert.equal(parts.length,5);
    assert(parts.every(part=>part.skin8&&!part.name.includes("weapon")));
  }
  if(key==="shadowgem"){
    const images=[key+"-face.png",...parts.flatMap(p=>Object.values(p.maps))].sort();
    const hash=createHash("sha256").update(source);
    for(const file of images)hash.update(readFileSync(new URL("../img/"+file,import.meta.url)));
    const revision=hash.digest("hex").slice(0,12);
    for(const file of [key+".json",...images])assert.equal(captainAsset(key,file).searchParams.get("v"),revision);
    const head=16*Object.keys(anchors).indexOf("Head");
    const headZ=pose=>pose[head+14]+anchors.Head.reduce((sum,v,i)=>sum+pose[head+4*i+2]*v,0);
    const standing=headZ(move({},0,0).pose);
    for(let i=0;i<=60;i++){
      const {pose,draw}=move({fallen:true,fallPhase:i/60},i/60,0);
      assert.ok(pose.every(Number.isFinite));
      assert.equal(draw,0);
      if(i===60)assert.ok(headZ(pose)<standing-.8,"Corsair should fall to the ground");
    }
    assert.ok(skeleton.clips.Run_03&&!skeleton.clips.Running);
    assert.deepEqual(mounts,new Set([0,1]));
    assert.equal(parts[1].name,"shadowgem-weapon");
    const wings=JSON.parse(readFileSync(new URL("../img/netherwing.json",import.meta.url)));
    const vertices=Buffer.from(wings.vertices,"base64"),faces=Buffer.from(wings.indices,"base64");
    const spine=Object.keys(anchors).indexOf("Spine2");
    assert.ok(spine>=0&&faces.length>0&&faces.length%6===0&&vertices.length%24===0);
    for(let i=0;i<faces.length;i+=2)assert.ok(faces.readUInt16LE(i)*24<vertices.length);
    for(let i=0;i<vertices.length;i+=24){
      assert.equal(vertices[i+14],spine);
      assert.equal(vertices[i+18],255);
    }
    for(const file of Object.values(wings.maps))assert.ok(readFileSync(new URL("../img/"+file,import.meta.url)).length);
    assert.equal(combat.eclipseStep.hops,2);
    assert.equal(kit.move[2],movement.bot.dodge*movement.player.dodgeTime*1.2*2);
    for(let i=0;i<8;i++){
      const duration=.225,a=i*Math.PI/4;
      const f={rangerRoll:{at:0,a,duration,dash:true}};
      const idle=move({},0,a).pose.slice();
      let inversions=0,inverted=false;
      for(let j=0;j<=24;j++){
        const {pose,tuck}=move(f,duration*j/24,a);
        if(j===0||j===24)assert.equal(tuck,0);
        if(j===12)assert.equal(tuck,1);
        assert(pose.every(Number.isFinite));
        if(pose[10]<-.45&&!inverted)inversions++;
        inverted=pose[10]<-.45;
        if(!j)assert.deepEqual(pose,idle);
        assert(Math.hypot(pose[12],pose[13])<.15,"root motion doubled the roll");
      }
      assert.equal(inversions,1,"Space still rolls once");
      assert.deepEqual(move({legendSlot:"move",legendAt:0},.11,a).pose.slice(),move({},.11,a).pose.slice());
      assert.deepEqual(move(f,duration+.01,a).pose.slice(),move({},duration+.01,a).pose);
    }
  }
  // Alternate forward, back and both diagonals while the reticle stays fixed.
  const f={runWeight:1,stride:0,gait:0,voidStep:{x:0,y:0,length:3.18}};
  let delta=0,last;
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
  }
  assert.ok(delta<6,key+" weapon socket jumped between frames");
  console.log(key,"OK");
}
