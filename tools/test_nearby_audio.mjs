import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {addEventListener(){} async decode(){}};
globalThis.fetch=async()=>({ok:true,json:async()=>({})});
globalThis.location={search:""};
globalThis.Path2D=class {lineTo(){} moveTo(){} arc(){} rect(){} bezierCurveTo(){} quadraticCurveTo(){} closePath(){} addPath(){}};
const {Game}=await import("../js/game.js");
const {heroEvent,syncHero}=await import("../js/heroes.js");
const {sfx}=await import("../js/audio.js");
const {nearbyCast}=await import("../js/nearby-audio.js");
const {campaignProgress}=await import("../js/campaign-feedback.js");
const me={id:1,isPlayer:true,look:{key:"jarl"},hero:{},x:0,y:0,hp:118,maxHp:118};
const enemy={...me,id:2,isPlayer:false,x:190};
const rival={...enemy,id:3,x:-180,look:{key:"siren"}};
const game={player:me,netId:1,fighters:[me,enemy,rival],time:5,phaseName:"play",place:"arena",
  floaters:[],spark(){},noteDeath(){},port:{phase:"islands"}};
const hits=[],casts=[];
sfx.feedback=(kind,v=1)=>hits.push([kind,v]);
const hurt=(dealt,extra={})=>Game.prototype.onHurt.call(game,{attacker:1,id:2,source:"sniper",
  dealt,hp:enemy.hp-dealt,...extra});
for(const n of [5,40]){
  heroEvent(game,{kind:"impact",id:1,n,x:0,y:5,target:"crew",heavy:n>=25});
  hurt(n);
  assert.deepEqual(hits.at(-1),["mob",n>=25?1.13:1]);
  assert.deepEqual(hits.at(-2),hits.at(-1));
}
hurt(0,{soaked:20});
hurt(10,{attacker:3});
assert.equal(hits.length,4);
hurt(enemy.hp,{streak:3});
assert.deepEqual(hits.slice(-2),[["mob",1.13],["kill3",1]]);
for(const streak of [1,2,3,4,5,6]){
  enemy.hp=40;
  hurt(40,{streak});
  assert.equal(hits.at(-1)[0],"kill"+Math.min(streak,5));
}
enemy.hp=118;

// Neither the local death nor the accompanying loss of carried gold plays a cue.
const deadGame={...game,fallFX(){},clearKit(){},noteDeath:Game.prototype.noteDeath,
  port:{phase:"islands",carriedBank:true}};
const before=hits.length;
for(const attacker of [null,2]){
  const self={...me,hero:{harbor:true,wallet:5000},hp:40,deaths:0};
  deadGame.fighters=[self,enemy];
  Game.prototype.onHurt.call(deadGame,{id:1,attacker,hp:0,dealt:40,source:attacker?"sniper":"creep"});
  campaignProgress(deadGame,self,{hp:0,hero:{wallet:4500}});
  assert(self.down);
  assert.equal(self.goldLoss.value,500);
}
assert.equal(hits.length,before);

sfx.ctx={state:"running",currentTime:1};
for(const k of ["thunderpiercer","siren-r","storm-beam","rogue-phantom","dreadbeard-shot"])sfx.buffers[k]={};
sfx.playEffect=(name,volume,opts)=>casts.push({name,volume,...opts});
const fire=(x,a=Math.PI)=>heroEvent(game,{kind:"cast",id:2,look:"jarl",slot:"r",x,y:0,a});
const ult=()=>heroEvent(game,{kind:"legend",id:3,look:"siren",slot:"r",x:-160,y:0,delay:.46,count:3,gap:.32});
game.place="hub";fire(120);game.place="arena";
game.port.locked=true;ult();game.port.locked=false;
enemy.hero.hidden=1;fire(120);enemy.hero.hidden=0;
fire(300,0);fire(970);
heroEvent(game,{kind:"veilFire",slot:"s",id:2,echo:true,look:"rogue",x:30,y:0,a:0});
assert.equal(casts.length,0);
fire(190);fire(190);
assert.equal(casts.length,1);
assert.equal(casts[0].name,"thunderpiercer");
assert(casts[0].pan>0);
assert(casts[0].volume>.55);
sfx.ctx.currentTime+=.16;
ult();ult();fire(190);
assert.equal(casts.length,2);
assert.equal(casts[1].name,"siren-r");
assert(casts[1].pan<0);
sfx.ctx.currentTime+=1;
fire(422);
assert(casts[2].volume>0&&casts[2].volume<casts[0].volume);
sfx.ctx.currentTime+=1;
const beam=wrath=>syncHero(game,enemy,{id:2,look:"jarl",hp:118,hero:{cap:118,wrath}},"play");
beam(2.8);beam(2.7);beam(2.6);
assert.equal(casts.filter(c=>c.name==="storm-beam").length,1);
for(const interval of [.22,.18,.56]){
  sfx.ctx.currentTime+=interval;
  heroEvent(game,{kind:"broadside",id:3,look:"king",x:40,y:20});
}
assert.equal(casts.filter(c=>c.name==="dreadbeard-shot").length,1);
// The impact point can be in earshot even when the caster is offscreen.
sfx.ctx.currentTime+=1;
sfx.buffers.thunderfall={};
nearbyCast(game,{...enemy,x:1450},{kind:"thunder",x:-80,y:0});
assert.equal(casts.at(-1).name,"thunderfall");
assert(casts.at(-1).pan<0);
const n=casts.length;
for(let i=0;i<80;i++){
  sfx.ctx.currentTime+=.02;
  fire(180);
  ult();
  nearbyCast(game,enemy,{kind:"thunder",x:-80,y:0});
}
assert(casts.length-n<=8);
const dodge=(dash,dodge=1)=>syncHero(game,enemy,{id:2,x:-140,y:0,hp:118,look:"jarl",dodge,
  hero:{cap:118,dash,dashMax:4}},"play");
sfx.ctx.currentTime+=1;
const start=casts.length;
dodge([3.95]); // Reconnect mid-dash.
dodge([],0);
dodge([3.91]);
dodge([3.85]);
assert.equal(casts.length,start+1);
assert.equal(casts.at(-1).name,"slipstream");
assert(casts.at(-1).pan<0);
sfx.ctx.currentTime+=1;
nearbyCast(game,{...enemy,look:{key:"rogue"}},{kind:"dodge",x:130,y:0});
assert.equal(casts.at(-1).name,"rogue-dash");
assert(casts.at(-1).pan>0);
fire(190);
assert.equal(casts.at(-1).name,"thunderpiercer");
console.log("Shared hit sound, directional proximity, hidden players, overlapping casts and volley limits OK");
