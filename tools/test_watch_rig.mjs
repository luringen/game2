import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {tideLook} from "../js/tidebound.js";
import {watchRig} from "../js/watch-rig.js";

for(const [i,name] of ["lizard","jade","feline","frostguard"].entries()){
  const data=JSON.parse(readFileSync(new URL("../img/harbor/"+name+".json",import.meta.url)));
  const pose=watchRig(data),names=Object.keys(data.anchors),gear=16*names.length;
  const bow=i%2===0,clan=i<2?"jade":"frost";
  assert.equal(tideLook("isle4-2",bow?"gunner":"swabbie",{4:{clan}}).model,7+i);
  const f={seed:.35,step:.12,run:0,meshAngle:0};
  const frame=t=>{
    f.actionTime=t;
    const m=pose(f,0,false).slice();
    assert.equal(m.length,gear+32);
    assert.ok(m.every(Number.isFinite),name+" at "+t);
    return m;
  };
  const raised=frame(-.16),release=frame(-.01);
  if(bow){
    assert.ok(f.draw>.99);
    assert.ok(Math.abs(release[gear+29]-release[gear+13]-.55)<.001);
    const after=frame(.06);
    assert.equal(f.draw,0);
    assert.equal(after[gear+29],after[gear+13]);
  }else{
    assert.ok(raised[gear+10]>.7);
    assert.ok(frame(.04)[gear+10]<0);
    // Transform each wrist from bind space. Both grips must track the
    // shaft through the backswing, impact and recovery.
    for(const t of [-1,-.28,-.16,-.08,0,.04,.16,.28,.5]){
      const m=frame(t);
      for(const [hand,side] of [["LeftHand",1],["RightHand",-1]]){
        const offset=16*names.indexOf(hand),[x,y,z]=data.anchors[hand];
        const gap=[0,1,2].map(j=>{
          const k=offset+j;
          const wrist=m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12];
          return wrist-(m[gear+12+j]+side*.154*m[gear+8+j]);
        });
        assert.ok(Math.hypot(...gap)<.15,name+" "+hand+" at "+t+" distance "+Math.hypot(...gap));
      }
    }
  }
  f.run=1;f.blocked=true;
  const stunned=frame(.06);
  f.blocked=false;f.holdUntil=1;
  assert.deepEqual(frame(-.12),stunned);
}
console.log("Northern camp rigs, two-handed grips and arrow release OK");
