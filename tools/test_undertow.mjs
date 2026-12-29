import assert from "node:assert/strict";
import {prepareUndertow,connectUndertow,grip} from "../js/undertow.js";
import {combat} from "../js/combat-rules.js";

const {step,interval,width}=combat.undertow;
const reach=combat.kits.king.q[2],duration=reach/step*interval;
const owner="dread",player={id:owner};
for(let i=0;i<8;i++){
  const dir=i*Math.PI/4,dx=Math.cos(dir),dy=Math.sin(dir);
  const g={netId:owner,room:{},player,fighters:[player],detail:2,
    battle:{zones:[]},matter:{lights:[]}};
  let distance=0;
  for(let n=0;n<90;n++){
    const t=n*.01;
    g.time=t;
    if(n%4===0){
      const travelled=Math.floor(t/interval)*step;
      g.battleAt=g.time;
      g.battle.zones=[[owner,"undertow",Math.round(dx*travelled),Math.round(dy*travelled),
        width/2,Number((duration-t).toFixed(2)),dir,n<36?32767:255,15]];
    }
    g.matter.lights.length=0;
    prepareUndertow(g);
    const [wave]=g.matter.waves;
    const next=dx*wave.x+dy*(wave.y+37)+wave.back;
    assert(next>=distance-1&&next<=reach+1);
    assert(Math.abs(next-t*step/interval)<step*.26);
    assert.equal(wave.mask,n<36?32767:255);
    assert.equal(g.matter.grips.length,0);
    distance=next;
    player.undertowHands={at:t,right:[13,-5],left:[-14,4]};
    connectUndertow(g);
    assert.equal(g.matter.grips.length,t<.21?1:0);
  }
  grip(g,owner,220,180);
  g.time+=.06;
  g.battle.zones=[];
  prepareUndertow(g);
  assert.equal(g.matter.grips[0].dir,dir);
  assert(g.matter.waves[0].fade<1);
  g.time+=.4;
  prepareUndertow(g);
  assert.equal(g.matter.crests.size+g.matter.grips.length+g.grips.length,0);
}
console.log("Undertow projection, eight headings, lane masks, hand sockets and afterglow OK");
