// Run from the repository root with node tools/test_quay.mjs.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildQuay,RISE} from "../js/quay-geometry.js";
import {DM_PLATFORMS,DM_LANDING,hullContact} from "../js/map.js";

const wick=JSON.parse(readFileSync("img/wick.json","utf8"));
const {vertices,indices,lights,statueStart,statueEnd,oceanStart}=buildQuay(wick);
const stride=13;
assert.equal(vertices.length%stride,0);
assert(vertices.every(Number.isFinite));
assert(indices.every(i=>i<vertices.length/stride));
assert(lights.length>0&&lights.length<=128);
assert(0<statueStart&&statueStart<statueEnd&&statueEnd<oceanStart&&oceanStart<indices.length);
for(const i of [statueStart,statueEnd,oceanStart,indices.length])assert.equal(i%3,0);
const surfaces=new Set();
for(let i=statueStart;i<statueEnd;i++)surfaces.add(vertices[indices[i]*stride+11]);
assert(surfaces.has(7)&&surfaces.has(8),"Wick body and weapon must both be present");
for(let i=oceanStart;i<indices.length;i++){
  const p=indices[i]*stride;
  if(vertices[p+12]>=3)continue; // breakable cargo
  assert(vertices[p+2]<0&&vertices[p+11]===6);
}

// Check the triangle mesh against the game's unmodified hull contact test.
const floor=[];
for(let i=0;i<statueStart;i+=3){
  if(vertices[indices[i]*stride+11]!==5)continue;
  const triangle=[];
  for(let j=0;j<3;j++){
    const p=indices[i+j]*stride;
    assert.equal(vertices[p+2],0);
    triangle.push([vertices[p],vertices[p+1]]);
  }
  floor.push(triangle);
}
function inside(x,y,tri){
  const areas=tri.map(([a,b],i)=>{
    const [c,d]=tri[(i+1)%3];return (x-a)*(d-b)-(y-b)*(c-a);
  });
  return Math.min(...areas)>=0||Math.max(...areas)<=0;
}
for(let y=149;y<2390;y+=17)for(let x=-218;x<3120;x+=19){
  assert.equal(floor.some(t=>inside(x,y,t)),!hullContact(x,y,0),`floor at ${x},${y}`);
}

// The centre of the raised stone cap must project onto the server pickup.
const {width,height}=DM_LANDING;
for(const {cx,cy} of DM_PLATFORMS)for(const dx of [-width/2,width/2])for(const dy of [-height/2,height/2]){
  let found=false;
  for(let i=0;i<vertices.length;i+=stride){
    const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
    if(z>0&&Math.abs(x-cx-dx)<.01&&Math.abs(y-z*RISE-cy-dy)<.01){found=true;break}
  }
  assert(found,"XP platform registration");
}
// The other game modes use the same height convention and keep their art
// registered over their original world rectangle, even with a negative origin.
for(const [kind,x,y,width,height] of [
  ["hub",0,0,4320,1340],["dm2",-160,-340,4028,3174],
  ["ctf",0,0,2800,1344],["hill",0,0,2800,1344],["monster",0,0,2440,1344],
  ["harbor",0,0,5200,4400]
]){
  const layout=[];
  layout[0]=[[[24,24],[38,16],[42,37]]];
  layout[3]=[[480,390]];
  layout[7]={basin:[[36,84],[76,85],[57,46]]};
  const mesh=buildQuay(null,{kind,x,y,width,height,layout});
  assert(mesh.vertices.every(Number.isFinite),kind);
  assert(mesh.indices.every(i=>i<mesh.vertices.length/stride),kind);
  assert(mesh.lights.length<=128);
  assert.equal(mesh.statueStart,mesh.statueEnd);
  assert.equal(mesh.oceanStart===mesh.indices.length,kind==="dm2");
  for(let i=0;i<mesh.vertices.length;i+=stride){
    if(mesh.vertices[i+11]!==10)continue;
    const px=mesh.vertices[i],py=mesh.vertices[i+1]-RISE*mesh.vertices[i+2];
    assert(Math.abs(px-x-mesh.vertices[i+6]*width)<.001,kind);
    assert(Math.abs(py-y-mesh.vertices[i+7]*height)<.001,kind);
  }
}
console.log("Quay mesh, lights, arena hull, Wick, sea depth, XP and room registration OK");
