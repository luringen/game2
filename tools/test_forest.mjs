// Run from the repository root with node tools/test_forest.mjs.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {forestMesh} from "../js/forest-mesh.js";
import {leaves,stride as floats,cedar,fir,banner} from "../js/forest-groves.js";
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
let glass=0;
for(let i=0;i<vertices.length;i+=stride)if(vertices[i+11]===3){
  glass++;
  for(const uv of vertices.subarray(i+6,i+8))assert(uv>=-.01&&uv<=1.01,"Flame UV outside lantern");
}
assert(glass>=lights.length*24);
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
const {roots,glow,crystals,groves:{instances,cells:patches}}=mesh;
assert(instances.every(Number.isFinite));
const species=new Set();
let next=0,trees=0,flags=0;
const S=world.scale;
for(const patch of patches){
  assert.equal(patch.start,next);
  assert.equal((patch.end-patch.start)%floats,0);
  for(let i=patch.start;i<patch.end;i+=floats){
    const [x,y,z,kind,w,h]=instances.subarray(i,i+6);
    const id=kind-30;
    assert(id>=0&&id<leaves.length,"Invalid foliage layer");
    species.add(id);
    assert(x-w*.5>=patch.l&&x+w*.5<=patch.r&&y-RISE*z-h*1.1>=patch.t&&y-RISE*z<=patch.b,
      "Culling a patch must not hide a visible leaf");
    if(id===banner)flags++;
    if(id===cedar||id===fir){
      trees++;
      assert(h<w,"Keep the trees low and wide");
      for(const [a,b] of world.runes)assert(Math.hypot(a-x,b-y)>80*S,"Tree on portal");
      for(const {chest:[a,b]} of world.bases)assert(Math.hypot(a-x,b-y)>70*S,"Tree on vault");
      for(const [a,b,r,d,k] of world.cover)if(k==="base"||k==="ruin"||k==="cliff")
        assert(Math.abs(a-x)>r*.5||Math.abs(b-y)>d*.5,"Tree on masonry");
    }
  }
  next=patch.end;
}
assert.equal(next,instances.length);
assert(trees>=20&&flags>=12);
assert.equal(species.size,leaves.length);
assert.equal(glow.data.length,glow.width*glow.height*4);
assert(glow.data.every(Number.isFinite));
assert(crystals.some(c=>c[3]<0)&&crystals.some(c=>c[3]>0));
for(const [x,y] of crystals){
  const i=4*(Math.floor(x*S/96)*3+Math.floor(y*S/96)*glow.width);
  assert([i,i+4,i+8].some(k=>Math.hypot(glow.data[k]-x*S,glow.data[k+1]-y*S)<.01));
}
assert.equal(roots.width%4,0,"R8 texture rows must be aligned for upload");
assert.equal(roots.data.length,roots.width*roots.height);
assert(roots.data.some(v=>v>240)&&roots.data.some(v=>v===0));
assert(mesh.glimmers.length>0&&mesh.spores.length>0);
assert(patches.length<instances.length/floats,"Group nearby plants into shared draw calls");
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
console.log("Campaign terrain OK",world.cover.length,"walls,",lights.length,"lamps,",trees,"trees,",
  crystals.length,"crystal clusters,",flags,"flags,",instances.length/floats,"instances in",patches.length,"patches");
