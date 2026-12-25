import assert from "node:assert/strict";
import {collectAuras} from "../js/ghost-aura.js";

const owner={id:1,look:{key:"rift"},riftCast:{slot:"a",a:.3,time:0},x:50,y:80};
const g={time:.18,battleAt:.15,netId:1,battle:{zones:[]},fighters:[owner]};
assert.equal(collectAuras(g)[0].slot,"a");
assert.equal(collectAuras(g)[0].a,.3);
assert.equal(collectAuras(g)[0].side,-1);
owner.riftCast.swing=1;
assert.equal(collectAuras(g)[0].side,1);
owner.riftCast.swing=2;
assert.equal(collectAuras(g)[0].side,2);
owner.riftCast.swing=3;
owner.riftCast.duration=.34;
assert.equal(collectAuras(g).length,0);
g.time=.34;
assert.equal(collectAuras(g)[0].time,.18);
g.calm=true;
assert.equal(collectAuras(g).length,0);
g.calm=false;
g.time=1;g.battleAt=1;
for(const [slot,r,left] of [["q",160,.35],["e",130,.5],["r",280,.65]]){
  g.battle.zones=[[1,"rift_"+slot,410,675,r,left/2]];
  const field=collectAuras(g)[0];
  assert.deepEqual([field.slot,field.r,field.x,field.y,field.charge],[slot,r,410,675,.5]);
  assert.equal(collectAuras(g,{camX:1300,camY:675,halfW:200,halfH:100}).length,0);
  g.heroFX=[{kind:"riftHit",id:1,slot,x:401,y:659,r,start:1}];
  const impact=collectAuras(g);
  assert.equal(impact.length,1);
  assert.equal(impact[0].release,0);
  assert.equal(impact[0].x,401);
  g.heroFX=[];
}
g.battle.zones=[[1,"rift_move",50,80,40,.27],[1,"rift_a",50,80,140,.18]];
assert.deepEqual(collectAuras(g),[]);
console.log("Ghoststep swing, three aura radii, impact timing and offscreen culling OK");
