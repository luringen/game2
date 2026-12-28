import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {animateCrew} from "../js/lighting.js";
import {bindMantle} from "../js/void-mantle.js";

const {anchors,skeleton,parts}=JSON.parse(readFileSync(new URL("../img/shadowform.json",import.meta.url)));
const move=rigFor(anchors,profiles.shadowform,skeleton);
const index=Object.fromEntries(Object.keys(anchors).map((name,i)=>[name,16*i]));
function position(pose,name){
  const [x,y,z]=anchors[name],k=index[name];
  return [0,1,2].map(j=>x*pose[k+j]+y*pose[k+j+4]+z*pose[k+j+8]+pose[k+j+12]);
}

// Check the actual rig and its projection in aim space, including strafing
// and backpedalling. A planted ankle should cancel travel in both axes.
const tau=2*Math.PI;
let contacts=0,maxSlip=0;
for(const a of [0,Math.PI/2,-Math.PI/2,Math.PI*.25]){
  for(let heading=0;heading<8;heading++){
    const dx=Math.cos(heading*tau/8),dy=Math.sin(heading*tau/8);
    const f={angle:a,walkX:dx,walkY:dy,gait:1,runWeight:1};
    const roots=[];
    for(const side of ["Left","Right"]){
      let last;
      for(let i=0;i<=256;i++){
        const phase=i/256;
        f.stride=tau*phase;
        const {pose}=move(f,phase,a);
        const hip=position(pose,"Hips");
        assert.ok(Math.hypot(hip[0],hip[1])<1e-5,"in-place root");
        roots.push(hip[2]);
        assert.ok(position(pose,"LeftFoot")[0]-position(pose,"RightFoot")[0]>.12,"crossed feet");
        const foot=side+"Foot",[x,y,z]=position(pose,foot);
        const height=z-anchors[foot][2];
        assert.ok(height>-.0001&&height<.23,"foot height");
        if(height>1e-6){last=null;continue}
        const c=Math.cos(a),s=Math.sin(a);
        const here=[phase*3.18*dx+s*x-c*y,phase*3.18*dy-.484*(c*x+s*y)];
        if(last){
          maxSlip=Math.max(maxSlip,Math.hypot(here[0]-last[0],here[1]-last[1]));
          contacts++;
        }
        last=here;
      }
    }
    assert.ok(Math.max(...roots)-Math.min(...roots)<.031,"vertical bounce");
  }
}
assert.ok(contacts>400&&maxSlip<.0001,"planted foot drift "+maxSlip);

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
      const base=move(f,t,f.visualAim).pose.slice();
      for(const field of ["firedAt","vortexAt","undertowAt"]){
        const {pose,tip}=move({...f,[field]:t-.14},t,f.visualAim);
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
    assert.ok(!f.voidStep&&f.gait===0);
  }
}

// Check the uploaded skin, including both feet and the welded heel seam.
const v=Buffer.from(parts[0].vertices,"base64"),idx=Buffer.from(parts[0].indices,"base64");
const draw=bindMantle(v,idx);
assert.ok(draw.length<idx.length&&draw.length>idx.length*.998);
for(let i=0;i<v.length;i+=24){
  const x=v.readInt16LE(i)/16384,y=v.readInt16LE(i+2)/16384,z=v.readInt16LE(i+4)/16384;
  if(z<-.90&&y<-.032&&x<.37)assert.equal(v[i+9],0,"toe on coat");
  if(z<-.4&&y>.20)assert.equal(v[i+9],255,"coat on leg");
}
for(let i=0;i<draw.length;i+=6){
  const tri=[0,2,4].map(k=>24*draw.readUInt16LE(i+k));
  if(tri.every(j=>v.readInt16LE(j+4)<-.71*16384)){
    assert.ok(tri.every(j=>v[j+9]===v[tri[0]+9]),"heel bridge");
  }
}
console.log("Dreadbeard: 8 directions, 4 views, 3 frame rates,",contacts,"stance intervals. Max drift",maxSlip);
