import assert from "node:assert/strict";
import {collectShadows} from "../js/shadow-fields.js";

const g={netId:3,time:1.04,battleAt:1,heroFX:[],battle:{zones:[
  [3,"blackVortex",100,200,210,.64],
  [5,"darkfall",480,88,128,.04],
  [5,"darkfall",990,61,128,.04],
  [3,"rift_e",600,600,130,.4],
  [3,"thunder",400,80,128,.8]
]}};
const fields=collectShadows(g);
assert.deepEqual(fields.map(m=>[m.well,m.x,m.y,m.r,m.enemy]),[
  [true,100,200,210,false],[false,480,88,128,true],[false,990,61,128,true]
]);
assert.ok(Math.abs(fields[0].charge-.4)<1e-6);
assert.equal(fields[1].charge,1);
assert.ok(fields.every(m=>m.age<0));
assert.equal(collectShadows(g,{camX:100,camY:200,halfW:60,halfH:60}).length,1);
// Suppress only the warning matching this eruption, even if a stale
// snapshot still contains all three zones.
g.heroFX=[{kind:"darkfall",start:1.02,id:5,x:480.12,y:88.03,r:128}];
const burst=collectShadows(g);
assert.equal(burst.length,3);
assert.equal(burst.at(-1).seed,fields[1].seed);
assert.ok(burst.at(-1).age>0&&burst[1].age<0);
g.heroFX.push({kind:"collapse",start:1.04,id:3,x:100,y:200,r:210});
g.battle.zones=[];
g.time=1.34;
assert.ok(Math.abs(collectShadows(g)[1].age-.30)<1e-6);
g.time=1.65;
assert.equal(collectShadows(g).length,0);
console.log("Black Vortex and Darkfall telegraphs, parallel bursts and cleanup OK");
