import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rigFor,profiles} from "../js/captain-motion.js";
import {animateCrew} from "../js/lighting.js";
import {beginReaverCast} from "../js/warlord.js";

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

for(const angle of [0,Math.PI/2]){
  const reach=Array.from({length:4},()=>[]),heights=[];
  for(let i=0;i<=96;i++){
    const {pose,contacts}=move({gait:1,runWeight:1,stride:i*Math.PI/48},i/96,angle);
    heights.push(clearance(pose));
    assert.equal(contacts.length,4);
    assert.ok(point(pose,"Head")[1]<point(pose,"Hips")[1]-.58,"head ahead of shoulders");
    for(const [j,key] of ["LeftHand","RightHand","LeftToeBase","RightToeBase"].entries()){
      reach[j].push(point(pose,key)[1]);
    }
    for(const sign of [-1,1]){
      const wrist=sign>0?"LeftHand":"RightHand";
      assert.ok(sign*(point(pose,wrist+"Middle1")[0]-point(pose,wrist)[0])>.1,"outward claw");
    }
  }
  for(const [j,path] of reach.entries()){
    const h=heights.map(row=>row[j]);
    assert.ok(Math.min(...h)<.025&&Math.max(...h)>.16,"lift and plant all four paws");
    assert.ok(Math.max(...path)-Math.min(...path)>.49,"full stride");
  }
}

for(const fps of [30,60,144]){
  for(let j=0;j<8;j++){
    const dir=j*Math.PI/4;
    const f={x:0,y:0,look:{key:"rift"},hero:{harbor:j%2===0},angle:dir};
    let high=-1,previous;
    for(let i=0;i<fps*3;i++){
      const t=i/fps,sign=t<2?1:t<2.5?-1:0;
      f.frameX=f.x;f.frameY=f.y;
      f.x+=sign*320*Math.cos(dir)/fps;f.y+=sign*320*Math.sin(dir)/fps;
      if(i===fps)beginReaverCast(f,{slot:"s",time:t,a:dir});
      const input=[f.x,f.y,f.angle];
      animateCrew(f,1/fps,t);
      const {pose}=move(f,t,f.visualAim);
      assert.ok(pose.every(Number.isFinite));
      assert.deepEqual([f.x,f.y,f.angle],input);
      const head=point(pose,"Head")[2];
      if(t>.85&&t<1)assert.ok(head<0,"low gallop");
      if(t>=1&&t<1.38)high=Math.max(high,head);
      if(previous!=null)assert.ok(Math.abs(head-previous)<.51,"snap at "+t);
      previous=head;
    }
    assert.ok(high>.46&&f.gait<.05,"rear up to attack and settle at rest");
  }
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
console.log("Moonclaw contact, attack transitions and all eight directions OK");
