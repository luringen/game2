import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {tideMeshes,tideLook} from "../js/tidebound.js";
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
  assert.equal(get("warden").model,4);
  for(const role of ["swabbie","raider","gunner","captain"])assert.equal(get(role).model,5);
  assert.equal(get("raider").fallback,3);
  assert.equal(get("swabbie").fallback,2);
  assert.deepEqual(new Set([get("gunner").fallback,tideLook("isle"+i+"-2","gunner").fallback]),new Set([0,1]));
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
