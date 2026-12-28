import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rollStep} from "../js/relic-motion.js";
import {values} from "../js/build.js";
import {legends} from "../js/legends.js";
import {legendRig} from "../js/legend-motion.js";
import {combat} from "../js/combat-rules.js";
import {arsenal} from "../js/skillbook.js";
import {packFrame} from "../js/satchel.js";

for(const key of ["siren","aelthira"])assert.match(values(key,"r",1).text,/24 damage × 3/);
assert.equal(combat.kits.siren,combat.kits.aelthira);
for(const fps of [30,60,120]){
  const f={visualAim:1.55};
  rollStep(f,40,0,.2,69);
  for(let i=0;i<fps;i++)rollStep(f,180/fps,0,1/fps,69);
  assert.ok(Math.abs(f.shellRoll.spin[1]-Math.sin(220/(2*69*.747)))<1e-6);
  for(let i=0;i<fps;i++)rollStep(f,0,0,1/fps,69);
  assert.equal(f.shellRoll.tuck,0);
}
for(const key of Object.keys(legends)){
  const {anchors,parts,skeleton}=JSON.parse(readFileSync(new URL("../img/"+key+".json",import.meta.url)));
  assert.ok(packFrame(key,anchors));
  const move=legendRig(anchors,key,skeleton),kit=combat.kits[key];
  assert.deepEqual(kit.s,combat.kits.jarl.s);
  for(const [i,slot] of ["q","e","r","move"].entries()){
    assert.equal(kit[slot][1][0],arsenal[key][i][2]);
  }
  const joints=Object.keys(anchors).length, mounts=new Set(),soles=[];
  for(const part of parts){
    const v=Buffer.from(part.vertices,"base64"),ib=Buffer.from(part.indices,"base64");
    for(let i=0;i<ib.length;i+=2)assert.ok(ib.readUInt16LE(i)*24<v.length);
    for(let i=0;i<v.length;i+=24){
      assert.equal(v[i+18]+v[i+19]+v[i+20]+v[i+21],255);
      for(let j=14;j<=17;j++)assert.ok(v[i+j]<joints+(key==="shadowgem"?3:0));
      for(let j=14;j<=17;j++)if(v[i+j]>=joints&&v[i+j+4])mounts.add(v[i+j]-joints);
      if(v.readInt16LE(i+4)<-.8*16384&&[11,14].includes(v[i+14])&&v[i+18]>210){
        soles.push([v[i+14]*16,...[0,2,4].map(d=>v.readInt16LE(i+d)/16384)]);
      }
    }
  }
  if(key==="shadowgem")assert.deepEqual(mounts,new Set([0,1,2]));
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
    if(key==="runeshell")rollStep(f,4*f.gait*Math.cos(dir),4*f.gait*Math.sin(dir),1/60,69);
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
  // The colossus tucks his hand into the shell during the roll.
  assert.ok(delta<(key==="runeshell"?11:6),key+" weapon socket jumped between frames");
  if(key==="drake"||key==="samurai"){
    assert.ok(low>-.99&&high<-.87,key+" foot plane during stride");
  }
  console.log(key,"OK");
}
