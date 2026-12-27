// Run from the repository root with node tools/test_forest.mjs.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {forestMesh,leaves} from "../js/forest-mesh.js";
import {RISE} from "../js/quay-geometry.js";
import {slateMap} from "../js/forest-materials.js";
import {casterCells} from "../js/pbr-light.js";

const raw=execFileSync("python",["-B","-c","import json,harbor;print(json.dumps(harbor.layout()))"],{encoding:"utf8"});
const layout=JSON.parse(raw),world=layout[7];
const mesh=forestMesh(layout),stride=13;
assert.deepEqual(layout,JSON.parse(raw),"Building scenery must not move any game object");
const {vertices,indices,lights,batches,shadowEnd,solidEnd,magic}=mesh;
assert.equal(vertices.length%stride,0);
assert(vertices.every(Number.isFinite));
assert(indices.every(i=>i<vertices.length/stride));
assert(0<solidEnd&&solidEnd<shadowEnd&&shadowEnd<indices.length);
assert(lights.length>0&&lights.length<=128);
assert(lights.every(l=>l.length===4&&l.every(Number.isFinite)&&l[2]>0));
assert.equal(magic.length+world.runes.length,8);
for(const [i,[x,y,w,d]] of world.cover.entries()){
  const b=batches[i];
  assert(Math.hypot(b.x-x,b.y-y)<.01&&b.w>=w/2&&b.h>=d/2,"Drift from cover footprint");
  let low=Infinity,high=-Infinity;
  for(let j=b.start;j<b.start+b.count;j++){
    const z=vertices[indices[j]*stride+2];
    low=Math.min(low,z);
    high=Math.max(high,z);
  }
  assert(low<=0&&high>world.scale*8,"Every wall must meet the walk plane and have visible height");
}
for(const {start,count} of batches){
  assert(count>0&&count%3===0&&start+count<=indices.length);
  assert(start>=shadowEnd||start+count<=solidEnd,"Crown shadow proxies must not appear in the visible pass");
}
const ground=batches.at(-1);
assert.equal(ground.count,6);
for(const i of indices.subarray(ground.start)){
  assert.equal(vertices[i*stride+2],0);
  assert.equal(vertices[i*stride+11],25);
}
const species=new Set(),patches=batches.filter(b=>b.start>=shadowEnd&&b.start<ground.start);
for(const patch of patches){
  for(let j=patch.start;j<patch.start+patch.count;j++){
    const offset=indices[j]*stride,id=vertices[offset+11]-30;
    assert(id>=0&&id<leaves.length,"Invalid foliage layer");
    species.add(id);
    const x=vertices[offset],y=vertices[offset+1]-RISE*vertices[offset+2];
    const sway=vertices[offset+12]===-1?4:0;
    assert(Math.abs(x-patch.x)<=patch.w+.01&&Math.abs(y-patch.y)+sway<=patch.h+.01,
      "Culling a patch must not hide a visible leaf");
  }
}
assert.equal(species.size,leaves.length);
const {roots}=mesh;
assert.equal(roots.width%4,0,"R8 texture rows must be aligned for upload");
assert.equal(roots.data.length,roots.width*roots.height);
assert(roots.data.some(v=>v>240)&&roots.data.some(v=>v===0));
assert(mesh.glimmers.length>0&&mesh.spores.length>0);
assert(patches.length<(ground.start-shadowEnd)/36,"Group nearby plants into shared draw calls");
const casters=casterCells(mesh);
assert(casters.cells.length>0);
assert(casters.indices.every(i=>{
  const kind=vertices[i*stride+11];
  return kind!==25&&kind<30;
}),"Floor and rectangular plant panels must never cast shadows");
const grain=slateMap();
assert.equal(grain.length,512*512*4);
assert(grain.some((value,i)=>i%4===0&&value>140));
assert(grain.some((value,i)=>i%4===1&&value<116));
console.log("Campaign terrain OK",world.cover.length,"walls,",lights.length,"lamps,",patches.length,"foliage patches,",indices.length/3,"triangles including shadows");
