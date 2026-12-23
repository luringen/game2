// The portal swaps layouts in one process, without a page reload.
import assert from "node:assert/strict";
import {buildQuay} from "../js/quay-geometry.js";
import {matchDeck} from "../js/lobby-plan.js";
import {shipContact} from "../js/ship.js";
import {deckSeats,hubBlocks,shotBlocks,boundsFor} from "../js/map.js";

const mesh=buildQuay(null,{kind:"deck"});
const blocks=shotBlocks("deck");
const blocked=(x,y)=>shipContact(x,y,20)||blocks.some(b=>{
  if(b.base)return Math.hypot(x-b.base.x,y-b.base.y)<20+b.base.r;
  return Math.hypot(Math.max(0,b.x-x,x-b.x-b.w),Math.max(0,b.y-y,y-b.y-b.h))<20;
});

assert(mesh.vertices.every(Number.isFinite));
assert(mesh.indices.every(i=>i<mesh.vertices.length/13));
assert(mesh.lights.length>0&&mesh.lights.length<=128);
assert.deepEqual(boundsFor("arena","deck"),boundsFor("hub",""));
for(let i=0;i<mesh.vertices.length;i+=13){
  const [x,y,z]=mesh.vertices.subarray(i,i+3);
  assert.notEqual(mesh.vertices[i+11],13,"unexpected leather seat");
  if(x>2660&&x<2990&&y>-320&&y<1600)assert(z<=4,"raised geometry in centre lane");
}
assert.equal(matchDeck.battery.length,2);
for(const [x,y] of matchDeck.battery)assert(blocked(x,y));
for(const [x,y,w,h] of matchDeck.freight)assert(blocked(x+w/2,y+h/2));
assert.equal(matchDeck.heals.length,6);
for(const [x,y] of [...matchDeck.spawns,...matchDeck.heals])assert(!blocked(x,y));
for(const [x,y] of [[1346,760],[2294,760],[3638,1034]])assert(!blocked(x,y),"old sofa");
assert.equal(deckSeats.length,12);
assert(hubBlocks().some(b=>b.x===1439&&b.y===650),"lobby seating must remain");
for(let y=-330;y<=1630;y+=10)assert(!blocked(2825,y));
for(let x=2380;x<4550;x+=10)assert(!blocked(x,738));
for(const x of [1470,2160,3330,3946]){
  for(let y=1000;y<=1300;y+=10)assert(!blocked(x,y));
}
console.log("Deathmatch ship, spawns, healing, cover, open passages and lobby seating OK");
