import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {tideMeshes,tideLook} from "../js/tidebound.js";
import {tideclawRig} from "../js/tideclaw.js";
import {gillRig,muzzle} from "../js/gillblaster.js";
import {newCrewActor,crewPose} from "../js/harbor-motion.js";
const data=JSON.parse(readFileSync(new URL("../img/harbor/tidebound.json",import.meta.url)));
const meshes=tideMeshes(Uint8Array.from(Buffer.from(data.mesh,"base64")).buffer);
assert.equal(meshes.length,5);
for(const {vertices,triangles} of meshes){
  assert.ok(triangles.length/3<22000&&triangles.length/3>10000);
  assert.ok(triangles.every(i=>i<vertices.length/16));
  const inks=new Set();
  for(let i=10;i<vertices.length;i+=16)inks.add(vertices[i]);
  assert.ok(inks.has(4)&&inks.has(1)&&inks.size>=5);
}
const camps=new Set();
for(let i=0;i<12;i++){
  const id="isle"+i+"-0";
  const get=role=>tideLook(id,role);
  camps.add(get("swabbie").tint.join());
  assert.equal(get("swabbie").model,6);
  assert.equal(get("gunner").model,5);
  assert.equal(get("swabbie").fallback,2);
  assert.equal(get("gunner").fallback,0);
  const unit=[id,"swabbie",10,10,55,55,0,1,null,0,0,0,0,150,0];
  const f=newCrewActor(unit,0);
  crewPose(f,unit,0,0);
  assert.ok(f.swing<0);
  assert.equal(f.actionTime,-.15);
  unit[7]=unit[13]=0;
  crewPose(f,unit,.15,.15);
  assert.equal(f.swing,1);
  assert.equal(f.actionTime,0);
  unit.length=13; // No strike clock after the server ends the recovery.
  crewPose(f,unit,.56,.56);
  assert.equal(f.swing,0);
  assert.equal(f.actionTime,Infinity);
}
assert.equal(camps.size,12);

const tide=JSON.parse(readFileSync(new URL("../img/harbor/tideclaw.json",import.meta.url)));
const melee=tideclawRig(tide);
const fighter={role:"swabbie",step:0,run:0,seed:0,actionTime:Infinity};
const ankleNames=["LeftFoot","RightFoot"];
const anchor=(palette,name,xyz)=>{
  const j=Object.keys(tide.anchors).indexOf(name)*16;
  const [x,y,z]=xyz??tide.anchors[name];
  return [0,1,2].map(n=>palette[j+12+n]+palette[j+n]*x+palette[j+4+n]*y+palette[j+8+n]*z);
};
const rest=melee(fighter,0,false).slice();
// Check the four skin weights of actual sole vertices as well as the ankles.
// The bind-space ground is z = -.95, positions are packed in units of 1/16384.
const mesh=Buffer.from(tide.body.vertices,"base64"),soles=[];
for(let i=0;i<mesh.length;i+=24){
  const [x,y,z]=[0,2,4].map(n=>mesh.readInt16LE(i+n)/16384);
  if(z>-.94)continue;
  soles.push({x,y,z,bones:[0,1,2,3].map(n=>[mesh[i+14+n]*16,mesh[i+18+n]/255])});
}
function soleHeight(pose,side){
  let low=Infinity;
  for(const {x,y,z,bones} of soles){
    if(side*x<0)continue;
    let height=0;
    for(const [j,w] of bones)height+=w*(x*pose[j+2]+y*pose[j+6]+z*pose[j+10]+pose[j+14]);
    low=Math.min(low,height);
  }
  return low;
}
let breath=0;
for(let frame=0;frame<=220;frame++){
  const pose=melee(fighter,frame/tide.skeleton.fps,false);
  for(const side of [-1,1])assert.ok(Math.abs(soleHeight(pose,side)+.95)<.001);
  for(const name of ankleNames){
    const xyz=tide.anchors[name].slice();
    xyz[2]=-.95;
    const foot=anchor(pose,name,xyz);
    assert.ok(Math.abs(foot[2]+.95)<1e-5);
    assert.ok(Math.hypot(...foot.map((v,k)=>v-anchor(rest,name,xyz)[k]))<1e-5);
  }
  breath=Math.max(breath,Math.abs(anchor(pose,"Head")[2]-anchor(rest,"Head")[2]));
}
assert.ok(breath>.001);
for(const speed of [.36,1]){
  fighter.run=speed;
  const lift=[];
  for(let n=0;n<64;n++){
    fighter.step=n/64;
    const pose=melee(fighter,10+n/64,false);
    assert.ok(pose.every(Number.isFinite));
    for(const side of [-1,1])assert.ok(soleHeight(pose,side)>-.951);
    lift.push(anchor(pose,"LeftFoot")[2]-tide.anchors.LeftFoot[2]);
  }
  assert.ok(Math.min(...lift)>-1e-5&&Math.max(...lift)>.04);
}
fighter.run=0;
const reach=[-.25,0,.2].map(t=>{
  fighter.actionTime=t;
  return anchor(melee(fighter,11+t,false),"LeftForeArm")[1];
});
assert.ok(reach[1]<reach[0]&&reach[1]<reach[2]);
const held=fighter.tidePose.slice();
fighter.holdUntil=11.4;
fighter.actionTime=Infinity;
assert.deepEqual(melee(fighter,11.3,false),held);
console.log("Tideclaw Idle_10, foot plant, stride, elbow contact and hit stop OK");

const gizmo=JSON.parse(readFileSync(new URL("../img/harbor/gillblaster.json",import.meta.url)));
const count=gizmo.skeleton.parents.length;
assert.equal(count,33);
assert.equal(Object.keys(gizmo.skeleton.clips).length,7);
for(const path of Object.values(gizmo.body.maps)){
  assert.equal(readFileSync(new URL("../img/"+path,import.meta.url)).toString("ascii",8,12),"WEBP");
}
const vertices=Buffer.from(gizmo.body.vertices,"base64"),indices=Buffer.from(gizmo.body.indices,"base64");
assert.equal(vertices.length%24,0);
for(let i=0;i<vertices.length;i+=24){
  assert.ok(vertices.subarray(i+14,i+18).every(j=>j<count));
  assert.equal(vertices.subarray(i+18,i+22).reduce((a,b)=>a+b),255);
}
for(let i=0;i<indices.length;i+=2)assert.ok(indices.readUInt16LE(i)<vertices.length/24);

const pose=gillRig(gizmo);
// Both phase ranges should breathe without twisting away from the lane.
const chest=Object.keys(gizmo.anchors).indexOf("Spine2")*16;
for(const seed of [.2,.7]){
  const guard={role:"swabbie",seed,actionTime:Infinity,run:0,meshAngle:0};
  const yaw=Array.from({length:601},(_,i)=>{
    const p=pose(guard,i/30,false);
    return Math.atan2(p[chest+1],p[chest]);
  });
  const range=Math.max(...yaw)-Math.min(...yaw);
  assert.ok(range>.01&&range<.1);
}
const f={role:"gunner",step:.27,run:0,seed:.4,meshAngle:0,actionTime:0};
const shot=pose(f,0,false).slice();
assert.ok(shot.every(Number.isFinite));
const [x,y]=muzzle(f);
assert.ok(x>.3&&y>-.5&&y<-.05);
// The barrel should point straight forward in model space at release.
const hand=Object.keys(gizmo.anchors).indexOf("RightHand")*16;
for(let i=0;i<3;i++){
  const axis=[-.46,-.865,-.21].reduce((v,n,j)=>v+n*shot[hand+4*j+i],0);
  assert.ok(Math.abs(axis-[0,-1,0][i])<.005);
}
f.holdUntil=.1;
f.actionTime=.05;
assert.deepEqual(pose(f,.05,false),shot);
f.blocked=true;
pose(f,.15,false);
assert.equal(f.muzzle,null);
f.blocked=false;
f.actionTime=Infinity;
for(const role of ["swabbie","raider","gunner","captain"]){
  f.role=role;
  f.run=.38;
  const walk=pose(f,.2,false).slice();
  f.run=1;
  const run=pose(f,.2,false);
  assert.ok(run.every(Number.isFinite));
  assert.notDeepEqual(run,walk);
}
console.log("Tidebound crews, Gillblaster rig, strike timing and muzzle alignment OK");
