// Run in a fresh process so the browser's pre-mesh lobby selection is exercised.
import assert from "node:assert/strict";
globalThis.location={search:"?lobby=2"};
const {buildQuay,RISE}=await import("../js/quay-geometry.js");
const {cabin}=await import("../js/lobby-plan.js");
const {deckGuns,shipContact}=await import("../js/ship.js");
const {deckSeats,freeSeat,hubBlocks,inPractice,nearbyMap,overGate}=await import("../js/map.js");

const mesh=buildQuay(null,{kind:"hub"});
const blocks=hubBlocks();
const blocked=(x,y)=>shipContact(x,y,20)||blocks.some(b=>{
  if(b.base)return Math.hypot(x-b.base.x,y-b.base.y)<20+b.base.r;
  return Math.hypot(Math.max(0,b.x-x,x-b.x-b.w),Math.max(0,b.y-y,y-b.y-b.h))<20;
});

assert(mesh.vertices.every(Number.isFinite));
assert(mesh.indices.every(i=>i<mesh.vertices.length/13));
assert(mesh.lights.length>0&&mesh.lights.length<=128);
const portal=nearbyMap({x:2300,y:529});
assert(portal&&!blocked(2300,529));
let portalVertices=0;
for(let i=0;i<mesh.vertices.length;i+=13){
  const [x,y,z]=mesh.vertices.subarray(i,i+3);
  if(mesh.vertices[i+11]===14){
    assert(overGate({x,y:y-z*RISE},portal));
    portalVertices++;
  }
  if(x>2660&&x<2990&&y>-320&&y<1600)assert(z<=4,"raised geometry in centre lane");
}
assert(portalVertices>0);

assert.equal(deckSeats.length,9);
for(const [i,s] of deckSeats.entries()){
  const x=s.x+(i<3?90:i<6?-90:0),y=s.y-(i<6?0:80);
  assert(!blocked(x,y),"unreachable seat "+i);
  assert.equal(freeSeat({x,y},[]),i);
  assert(blocked(s.x,s.y));
}
assert.equal(deckGuns.length,2);
for(const [x,y] of deckGuns)assert(blocked(x,y));
for(const [x,y,w,h] of cabin.freight)assert(blocked(x+w/2,y+h/2));
assert.equal(cabin.practiceBots.length,6);
for(const [x,y] of cabin.practiceBots)assert(inPractice(x,y)&&!blocked(x,y));
for(let y=-330;y<=1630;y+=10)assert(!blocked(2825,y));
for(let x=2380;x<4550;x+=10)assert(!blocked(x,738));
for(const x of [1470,2160,3330,3946]){
  for(let y=1000;y<=1300;y+=10)assert(!blocked(x,y));
}
console.log("Lobby 2 mesh, portal, seats, cover, bots and passages OK");
