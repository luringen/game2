import assert from "node:assert/strict";
import {prepareMatter,matterLight} from "../js/matter-vfx.js";

const shot=[31,8,"king","r",300,80,0,3,1500];
const source={launches:[{id:31,origin:{x:240,y:80},at:0}]};
const g={time:.12,room:{},battle:{shots:[shot,[32,8,"king","a"],[33,2,"jarl","r"]]},detail:3,
  fighters:[{id:8,...source}],heroFX:[{kind:"cast",id:8,firstShot:31,look:"king",slot:"r",a:0,start:0}]};
function update(t,camX=300){
  g.time=t;
  prepareMatter(g,{camX,camY:80,halfW:200,halfH:200},([id,owner,key,slot,x,y,a,r,speed])=>
    ({id,owner,key,slot,x,y,a,r,speed,source}));
  return g.matter.list;
}
const list=update(.12);
assert.deepEqual(list.map(s=>s.kind),[3,0]);
assert.equal(list[1].r,3);
assert.equal(list[1].tail,60);
assert.ok(matterLight(g,{x:298,y:80}).blue>100);
assert.equal(matterLight(g,{x:998,y:80}),null);
assert.equal(update(.13,1300).length,0);
g.calm=true;
update(.15);
assert.equal(g.matter.lights.length,0);
g.calm=false;
g.heroFX.push({matter:true,kind:"void",id:8,start:.25,x:381,y:89,a:.1});
assert.deepEqual(update(.26).map(s=>[s.kind,s.x,s.y]),[[1,381,89]]);
g.battle.shots=[];
assert.equal(update(.81).length,0);
g.heroFX=[];source.launches[0].at=1;
g.battle.shots=[shot];update(1.16);
g.battle.shots=[];
assert.deepEqual(update(1.22).map(s=>s.kind),[2]);
assert.equal(update(1.38).length,0);
g.battle.shots=[shot];update(1.44);
g.room={};g.battle.shots=[];
assert.equal(update(1.48).length,0);
console.log("Dark Matter cast, travel, radius, lights, impact, miss and room changes OK");
