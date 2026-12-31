import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ambushFlanks} from "../js/ambush.js";
import {veilEvent,syncVeil} from "../js/veil-state.js";
import {rogueRig} from "../js/rogue-motion.js";

const {anchors,skeleton}=JSON.parse(readFileSync(new URL("../img/rogue.json",import.meta.url)));
const move=rogueRig(anchors,skeleton);
for(const fps of [30,60,144]){
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,focus=[400,350];
    const game={time:2};
    const owner={};
    const cue={kind:"veilCast",slot:"r",wind:.19,travel:.235,a,focus};
    veilEvent(game,owner,cue);
    const landing=game.time+cue.wind+cue.travel;
    let previous=Infinity;
    for(let n=0;n/fps<.425;n++){
      const time=game.time+n/fps;
      const copies=ambushFlanks(owner,time);
      assert.equal(copies.length,2);
      const positions=copies.map(c=>[focus[0]-c.x,focus[1]-c.y]);
      const radius=Math.hypot(...positions[0]);
      assert.ok(radius<=previous+1e-8);
      previous=radius;
      const sides=positions.map(([x,y])=>x*Math.sin(a)-y*Math.cos(a));
      assert.ok(sides[0]*sides[1]<0);
      for(const [index,c] of copies.entries()){
        const [x,y]=positions[index];
        assert.ok(Math.abs(Math.cos(c.angle)*x+Math.sin(c.angle)*y-radius)<1e-7);
        assert.equal(c.veilCast.at,owner.veilCast.at);
      }
    }
    const pose=move(owner,landing,a).pose.slice();
    for(const c of ambushFlanks(owner,landing)){
      assert.deepEqual(move(c,landing,c.angle).pose,pose,"same landing pose");
      assert.ok(c.blur<1e-8);
    }
    assert.equal(ambushFlanks(owner,landing+.29),undefined);
    veilEvent(game,owner,{kind:"veilCancel"});
    assert.equal(ambushFlanks(owner,landing),undefined);
  }
}

// Mid-flight snapshots restore the same clocks without using an E double.
const game={time:6};
const remote={};
syncVeil(game,remote,{hp:10,hero:{veilStep:0,veil:{slot:"r",age:.32,a:0,wind:.19,travel:.235,focus:[350,20]}}});
assert.equal(ambushFlanks(remote,6)[0].veilCast.at,5.68);
assert.equal(remote.doubles,null);
Object.assign(remote.veilCast,{focusId:"victim",tx:310,ty:20});
const victim={id:"victim",x:356,y:49};
ambushFlanks(remote,6,[victim]);
assert.deepEqual(remote.veilCast.focus,[356,49]);
victim.x=1200;
ambushFlanks(remote,6.01,[victim]);
assert.deepEqual(remote.veilCast.focus,[356,49],"evading target cannot pull the flankers away");
veilEvent(game,remote,{kind:"veilHit",slot:"r",hit:true,x:354,y:33});
assert.deepEqual(remote.veilCast.focus,[354,33]);
assert.ok(ambushFlanks(remote,6)[0].blur<1e-8);
const player={isPlayer:true,doubles:[{id:7,angle:.5}]};
const snapshot={hp:10,hero:{veilStep:0,doubles:[[7,30,20,1.35,6],[9,60,10,.4,20]]}};
syncVeil(game,player,snapshot,{veilStep:0});
assert.equal(player.doubles[0].angle,.5,"local aim survives delayed snapshot");
syncVeil(game,remote,snapshot,{veilStep:0});
assert.equal(remote.doubles[0].angle,1.35);
veilEvent(game,remote,{kind:"veilCast",slot:"r",wind:.19,travel:.235,a:0,focus:[350,20],echoes:[[7,0],[9,.4]]});
const copies=ambushFlanks(remote,game.time);
assert.deepEqual(copies.map(c=>[c.x,c.y]),[[30,20],[60,10]]);
for(const d of remote.doubles){
  assert.equal(d.veilCast.at,remote.veilCast.at);
  assert.equal(d.veilCast.slot,"r");
}
veilEvent(game,remote,{kind:"veilFade",clone:7});
assert.deepEqual(remote.doubles.map(d=>d.id),[9]);
console.log("Ambush flanks, pose sync, cancellation, snapshots and clone aim OK");
