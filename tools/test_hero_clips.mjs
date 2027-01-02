import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {sovereigns,sovereign,bowLight} from "../js/sovereign-colors.js";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {};
globalThis.Path2D=class {lineTo(){} closePath(){} addPath(){}};
const {heroEvent,syncHero}=await import("../js/heroes.js");
const {sfx,Sfx}=await import("../js/audio.js");

// Exercise the real playback path before mocking the event calls below.
const sampler=new Sfx(),heard=[];
sampler.ctx={
  currentTime:1,
  createGain(){return {gain:{value:1},connect(){}}},
  createBufferSource(){return {connect(){},start(t){heard.push([this.buffer.id,t])}}}
};
for(const [name,count] of [
  ["dreadbeard-shot",2],["siren-tide-lance",3],["rogue-phantom",2],
  ["shadowgem-arrow",3],["shadowgem-meteor",3],["amora-kiss",2]
]){
  for(let id=1;id<=count;id++){
    const key=name+(id===1?"":"-"+id);
    const wav=readFileSync(new URL("../sfx/"+key.replace("-","/")+".wav",import.meta.url));
    assert.equal(wav.toString("ascii",8,12),"WAVE");
    sampler.buffers[key]={id,duration:1};
  }
  heard.length=0;
  for(let i=0;i<=count;i++)sampler.playEffect(name,1,{delay:i/4});
  assert.deepEqual(heard,Array.from({length:count+1},(_,i)=>[i%count+1,1+i/4]));
}
for(const missing of ["shadowgem-arrow-2","shadowgem-arrow"]){
  delete sampler.buffers[missing];
  const before=heard.length;
  sampler.playEffect("shadowgem-arrow");
  assert.deepEqual(heard.slice(before),[[3,1]]);
}

// Stingers use the full take at the authored pitch, even for the longer
// fifth kill. A follow-up should release the previous bass tail.
const kills=new Sfx();
kills.ctx={
  currentTime:0,state:"running",
  createGain(){return {context:this,connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},
    cancelAndHoldAtTime(){},setTargetAtTime(){}}}},
  createBufferSource(){return {playbackRate:{},connect(){},start(t){this.at=t},stop(t){this.end=t}}}
};
let previous;
for(let i=1;i<=5;i++){
  const file=readFileSync(new URL("../sfx/feedback/takedown-"+i+".wav",import.meta.url));
  assert.equal(file.readUInt16LE(22),2);
  const duration=file.readUInt32LE(40)/file.readUInt32LE(28);
  assert.ok(Math.abs(duration-(i===5?6.583:2.743))<.01);
  kills.buffers["takedown-"+i]={duration};
  kills.ctx.currentTime+=.25;
  assert(kills.feedback("kill"+i));
  assert.equal(kills.feedbackVoices.size,1);
  if(previous)assert(previous.end<=kills.ctx.currentTime+.04);
  const [{node}]=kills.feedbackVoices;
  assert.equal(node.playbackRate.value,1);
  assert.ok(Math.abs(node.end-node.at-duration)<.001);
  previous=node;
}

const calls=[];
sfx.playEffect=(name,volume,{delay=0,rate=1,offset=0,interruptible=false}={})=>{
  const file=name==="portal"?"portal.mp3":name==="slipstream"?"tempest/slipstream.wav":
    name==="veil-step"?"ghoststep/veil-step.wav":name.replace("-","/")+".wav";
  const clip=readFileSync(new URL("../sfx/"+file,import.meta.url));
  if(name==="portal")assert.ok(clip.length>0);
  else assert.equal(clip.toString("ascii",8,12),"WAVE");
  calls.push({name,delay,rate,offset});
  if(interruptible)return ()=>calls.push({name:"stop"});
};
const player={id:1,isPlayer:true,look:{key:"shadowgem"},level:1,x:0,y:0};
const g={player,fighters:[player,{...player,id:2,isPlayer:false}],time:1,spark(){}};
const potion={kind:"coin",x:0,y:0,gain:35};
const pickup={...g,battle:{coins:[[0,0,1,0],[0,0,3,7],[0,0,3,6],[1,1,3,7]]}};
heroEvent(pickup,{...potion,id:2,gain:0,stored:true});
assert.deepEqual(pickup.battle.coins,[[0,0,1,0],[0,0,3,6],[1,1,3,7]]);
assert.equal(calls.length,0);
heroEvent(pickup,{...potion,id:1,gain:0,stored:true});
assert.deepEqual(pickup.battle.coins,[[0,0,1,0],[1,1,3,7]]);
assert.deepEqual(calls.map(c=>c.name),["health-potion"]);
calls.length=0;
heroEvent(g,{...potion,id:2});
heroEvent(g,{...potion,id:1,gain:0});
assert.equal(calls.length,0);
heroEvent(g,{...potion,id:1,gain:1});
assert.deepEqual(calls.map(c=>c.name),["health-potion"]);
calls.length=0;
const legend=(slot,delay,count=1,gap=0,id=1)=>heroEvent(g,{kind:"legend",look:"shadowgem",id,slot,delay,count,gap,x:0,y:0,a:0});
legend("r",.42,4,.34,2);
assert.equal(calls.length,0);
legend("r",.42,4,.34);
assert.deepEqual(calls.map(c=>Math.round(c.delay*1000)),[0,420,760,1100,1440]);
assert.equal(calls.at(-1).name,"shadowgem-meteor");
assert.ok(calls.at(-1).rate<calls[1].rate);
calls.length=0;
const blink=(id,hop)=>heroEvent(g,{kind:"legend",look:"shadowgem",id,slot:"move",
  shape:"blink",hop,x:hop*347,y:0,tx:(hop+1)*347,ty:0,reach:347,a:0});
blink(2,0);
assert.equal(calls.length,0);
blink(1,0);
assert.equal(calls.length,1,"only the confirmed hop plays");
assert.equal(player.rangerRoll,undefined);
g.time+=.18;
blink(1,1);
assert.deepEqual(calls.map(c=>[c.name,c.delay]),[["portal",0],["portal",0]]);
assert(calls[0].rate>calls[1].rate);
assert.equal(g.legendSpells.at(-1).tx,694);
assert.equal(player.x,0,"sound must not teleport the archer");
calls.length=0;
assert.equal(sovereigns.length,4);
assert.equal(sovereign("netherwing"),undefined);
assert.equal(sovereign("lime_sovereign"),undefined);
for(const skin of sovereigns){
  assert.equal(bowLight(skin.id),skin.accent);
  const portrait=readFileSync(new URL("../"+skin.face,import.meta.url));
  assert.equal(portrait.toString("ascii",8,12),"WEBP");
  player.skin=g.fighters[1].skin=skin.id;
  blink(2,0);
  assert.equal(calls.length,0);
  blink(1,0);blink(1,1);
  assert.deepEqual(calls.map(c=>c.name),["portal","portal"]);
  calls.length=0;
}
player.skin=g.fighters[1].skin="";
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
console.log("Shadowgem timing, double blink, remote silence and Amora beam interruption OK");
