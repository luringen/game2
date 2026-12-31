import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {suncoilMesh,slots} from "../js/suncoil-mesh.js";
import {rogueRig} from "../js/rogue-motion.js";
import {syncVeil,veilEvent} from "../js/veil-state.js";

const {anchors,skeleton}=JSON.parse(readFileSync(new URL("../img/rogue.json",import.meta.url)));
const mesh=suncoilMesh();
assert.ok(slots.wyrm>=Object.keys(anchors).length);
assert.ok(slots.count<=130);
assert.ok(mesh.vertices.every(Number.isFinite));
assert.ok(mesh.indices.every(i=>i<mesh.vertices.length/11));
assert.equal(mesh.headCount+mesh.shardCount*(slots.count-slots.stone),mesh.indices.length);
const counts=new Uint32Array(slots.count);
for(let i=0;i<mesh.vertices.length;i+=11){
  const joint=mesh.vertices[i+9];
  assert.ok(joint>=slots.wyrm&&joint<slots.count);
  counts[joint]++;
}
for(const i of [slots.wyrm,slots.chin,slots.stone])assert.ok(counts[i]>0);
const rig=rogueRig(anchors,skeleton),g={time:1},f={skin:"suncoil",x:0,y:0};
const base=rig({},1,0).pose.slice();
assert.deepEqual(rig(f,1,0).pose,base);
for(const [slot,wind,travel] of [["a",.075,0],["s",0,0],["q",.09,.46],["r",.19,.235]]){
  veilEvent(g,f,{kind:"veilCast",slot,wind,travel,a:0});
  for(let i=0;i<60;i++){
    const pose=rig(f,1+i/60,Math.PI*i/10).pose;
    assert.ok(pose.every(Number.isFinite));
  }
  veilEvent(g,f,{kind:"veilCancel"});
  assert.equal(f.veilCast,null);
}
veilEvent(g,f,{kind:"veilCopy",clone:1,x:0,y:0,a:1});
veilEvent(g,f,{kind:"veilBlink",tx:88,ty:44,a:1});
assert.ok(g.veils.every(e=>e.solar));
assert.equal(g.veils.at(-1).ghost.skin,"suncoil");
syncVeil(g,f,{hp:0,hero:{veilStep:0}},{veilStep:0});
assert.equal(f.doubles,null);
assert.equal(f.sunBlink,null);
assert.deepEqual(rig({},1,0).pose,base);
console.log("Suncoil mesh, casts, cancellation, death and original pose OK");
