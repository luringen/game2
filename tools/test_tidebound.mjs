import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {tideMeshes,tideLook} from "../js/tidebound.js";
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
  assert.equal(get("raider").model,3);
  assert.equal(get("swabbie").model,2);
  assert.deepEqual(new Set([get("gunner").model,tideLook("isle"+i+"-2","gunner").model]),new Set([0,1]));
  const unit=[id,"swabbie",10,10,55,55,0,1,null,0,0,0,0,150,0];
  const f=newCrewActor(unit,0);
  crewPose(f,unit,0,0);
  assert.ok(f.swing<0);
  unit[7]=unit[13]=0;
  crewPose(f,unit,.15,.15);
  assert.equal(f.swing,1);
  unit.length=13; // No strike clock after the server ends the recovery.
  crewPose(f,unit,.56,.56);
  assert.equal(f.swing,0);
}
assert.equal(camps.size,12);
console.log("Tidebound: five indexed models, twelve liveries and synchronized strikes OK");
