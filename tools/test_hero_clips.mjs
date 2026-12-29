import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {};
globalThis.Path2D=class {lineTo(){} closePath(){} addPath(){}};
const {heroEvent,syncHero}=await import("../js/heroes.js");
const {sfx}=await import("../js/audio.js");

const calls=[];
sfx.playEffect=(name,volume,{delay=0,rate=1,offset=0,interruptible=false}={})=>{
  const file=name.replace("-","/");
  const wav=readFileSync(new URL("../sfx/"+file+".wav",import.meta.url));
  assert.equal(wav.toString("ascii",8,12),"WAVE");
  calls.push({name,delay,rate,offset});
  if(interruptible)return ()=>calls.push({name:"stop"});
};
const player={id:1,isPlayer:true,look:{key:"shadowgem"},level:1,x:0,y:0};
const g={player,fighters:[player,{...player,id:2,isPlayer:false}],time:1,spark(){}};
const legend=(slot,delay,count=1,gap=0,id=1)=>heroEvent(g,{kind:"legend",look:"shadowgem",id,slot,delay,count,gap});
legend("r",.42,4,.34,2);
assert.equal(calls.length,0);
legend("r",.42,4,.34);
assert.deepEqual(calls.map(c=>Math.round(c.delay*1000)),[0,420,760,1100,1440]);
assert.equal(calls.at(-1).name,"shadowgem-meteor");
assert.ok(calls.at(-1).rate<calls[1].rate);
calls.length=0;
legend("move",.34);
// A roll stopped by a wall has no blink event.
assert.deepEqual(calls.map(c=>c.name),["shadowgem-roll"]);
heroEvent(g,{kind:"blink",id:1,x:25,y:0});
assert.equal(calls.at(-1).name,"shadowgem-blink");
calls.length=0;
legend("e",.32);
assert.deepEqual(calls.map(c=>c.delay),[0,.32]);

calls.length=0;
player.look={key:"amora"};
const beam=wrath=>syncHero(g,player,{id:1,look:"amora",hp:118,x:0,y:0,hero:{cap:118,wrath,dash:[]}},"play");
beam(2.5);
beam(2.3);
beam(0);
assert.deepEqual(calls.map(c=>c.name),["amora-soulmates","stop"]);
assert.equal(Math.round(calls[0].offset*1000),300);
console.log("Shadowgem timing, confirmed blink, remote silence and Amora beam interruption OK");
