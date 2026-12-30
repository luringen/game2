import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {tideLook} from "../js/tidebound.js";
import {watchRig} from "../js/watch-rig.js";

for(const [i,name] of ["lizard","jade","feline","frostguard"].entries()){
  const data=JSON.parse(readFileSync(new URL("../img/harbor/"+name+".json",import.meta.url)));
  const pose=watchRig(data),names=Object.keys(data.anchors),gear=16*names.length;
  const bow=i%2===0,clan=i<2?"jade":"frost";
  assert.equal(tideLook("isle4-2",bow?"gunner":"swabbie",{4:{clan}}).model,7+i);
  const south=i<2?"ember":"amethyst";
  assert.equal(tideLook("isle10-2",bow?"gunner":"swabbie",{10:{clan:south}}).model,7+i);
  const f={seed:.35,step:.12,run:0,meshAngle:0};
  const frame=t=>{
    f.actionTime=t;
    const m=pose(f,0,false).slice();
    assert.equal(m.length,gear+(bow?32:0));
    assert.ok(m.every(Number.isFinite),name+" at "+t);
    return m;
  };
  // Sample an entire slow glance cycle. Resting guards must neither
  // swivel over their shoulders nor snap when the four-second take loops.
  const head=16*names.indexOf("Head");
  f.actionTime=Infinity;
  const angles=[];
  for(let tick=0;tick<=560;tick++){
    const m=pose(f,tick/40,false);
    const yaw=Math.atan2(m[head+4],m[head+5]);
    assert.ok(Math.abs(yaw)<.45);
    if(tick)assert.ok(Math.abs(yaw-angles.at(-1))<.021);
    angles.push(yaw);
  }
  assert.ok(Math.max(...angles)-Math.min(...angles)>.15);
  const calm=pose(f,0,true).slice();
  assert.deepEqual(pose(f,2,true),calm);
  const raised=frame(-.16),release=frame(-.01);
  if(bow){
    assert.ok(f.draw>.99);
    assert.ok(Math.abs(release[gear+29]-release[gear+13]-.55)<.001);
    const after=frame(.06);
    assert.equal(f.draw,0);
    assert.equal(after[gear+29],after[gear+13]);
  }else{
    // The left hand swings across the chest before the right uppercut
    // reaches forward (-Y) and up (+Z) at the damage event.
    const wrist=(m,hand)=>{
      const offset=16*names.indexOf(hand),[x,y,z]=data.anchors[hand];
      return [0,1,2].map(j=>{
        const k=offset+j;
        return m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12];
      });
    };
    const idle=frame(Infinity),impact=frame(0);
    assert.ok(wrist(raised,"LeftHand")[0]<wrist(idle,"LeftHand")[0]-.4);
    const rest=wrist(idle,"RightHand"),hit=wrist(impact,"RightHand");
    assert.ok(hit[1]<rest[1]-.3&&hit[2]>rest[2]+.15);
    assert.deepEqual(frame(.36),idle);
  }
  f.run=1;f.blocked=true;
  const stunned=frame(.06);
  f.blocked=false;f.holdUntil=1;
  assert.deepEqual(frame(-.12),stunned);
}
console.log("Watch rigs, unarmed punch combinations and arrow release OK");
