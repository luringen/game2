import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {profiles,rigFor} from "../js/captain-motion.js";
import {skirtMesh} from "../js/amora-skirt.js";

const {anchors,skeleton}=JSON.parse(readFileSync(new URL("../img/amora.json",import.meta.url)));
const move=rigFor(anchors,profiles.amora,skeleton);
const {vertices:v,indices,drape}=skirtMesh(anchors);
assert.ok(indices.every(i=>i<v.length/8));
for(let i=0;i<v.length;i+=8){
  assert.ok(v[i+6]>0&&v[i+6]<1&&v[i+7]>0&&v[i+7]<1);
}

// Intersect a vertical line from the sole with the actual posed triangles.
function overFoot(x,y){
  let high=-Infinity;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*8,b=indices[i+1]*8,c=indices[i+2]*8;
    const dx=x-v[a],dy=y-v[a+1],bx=v[b]-v[a],by=v[b+1]-v[a+1];
    const cx=v[c]-v[a],cy=v[c+1]-v[a+1],det=bx*cy-cx*by;
    if(Math.abs(det)<1e-10)continue;
    const u=(dx*cy-dy*cx)/det,w=(dy*bx-dx*by)/det;
    if(u>=0&&w>=0&&u+w<=1)high=Math.max(high,v[a+2]*(1-u-w)+v[b+2]*u+v[c+2]*w);
  }
  return high;
}
const feet=["LeftFoot","RightFoot"].map(name=>16*Object.keys(anchors).indexOf(name));
for(const speed of [0,322,440,600,"roll"]){
  const rolling=speed==="roll",duration=.225;
  const samples=192,covered=[0,0],previous=v.slice();
  let farthest=0;
  for(let i=0;i<samples;i++){
    const t=i/samples*(rolling?duration:1),a=Math.PI/4;
    const f={gait:+!!speed,stepSpeed:rolling?640:speed,runWeight:1,stride:i*2*Math.PI/samples};
    if(rolling)f.rangerRoll={at:0,a,duration};
    const {pose,tuck}=move(f,t,a);
    drape(f,pose,t,a,tuck);
    for(let k=0;k<v.length;k+=8){
      assert.ok(v[k+2]>=-.95,"hem below deck");
      farthest=Math.max(farthest,v[k+1]);
      if(i&&!rolling)assert.ok(Math.abs(v[k+2]-previous[k+2])<.09,"hem jumps on support change");
    }
    previous.set(v);
    assert.ok(v.every(Number.isFinite));
    if(!speed||rolling)continue;
    for(const [j,k] of feet.entries()){
      const x=j?-.11:.11;
      const at=d=>pose[k+d]*x+pose[k+d+4]*.02-pose[k+d+8]*.95+pose[k+d+12];
      if(at(1)<.235)continue;
      const cloth=overFoot(at(0),at(1));
      if(!Number.isFinite(cloth)){
        // A fully extended foot can now trail beyond the shortened hem.
        assert.ok(at(1)>.55,"gap in the cloth near the thigh");
        continue;
      }
      assert.ok(cloth>at(2),"raised heel through skirt");
      covered[j]++;
    }
  }
  if(speed&&!rolling){
    assert.ok(covered.every(n=>n>=60),"each leg passes under the shortened skirt");
    assert.ok(farthest<(speed===322?.86:.91),"train extends too far behind hips");
  }
}
console.log("Amora skirt, heel clearance and roll OK");
