import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {addEventListener(){} async decode(){}};
globalThis.fetch=async()=>({ok:true,json:async()=>({})});
globalThis.location={search:""};
globalThis.Path2D=class {lineTo(){} moveTo(){} arc(){} rect(){} bezierCurveTo(){} quadraticCurveTo(){} closePath(){} addPath(){}};
const {Game}=await import("../js/game.js");
const {sfx}=await import("../js/audio.js");
const {syncHero,heroEvent}=await import("../js/heroes.js");
const clips=[],feedback=[],sent=[];
sfx.playEffect=(...args)=>clips.push(args);
sfx.feedback=(...args)=>feedback.push(args);
const field={blocked:()=>false,walk:()=>true,contains:()=>true};
const g=Object.assign(Object.create(Game.prototype),{
  place:"arena",port:{stage:1,revision:1,carriedBank:true},portCollision:[null,field],time:1,
  net:{send:m=>sent.push(m)},spark(){},moveEntity(f,dx,dy){f.x+=dx;f.y+=dy}
});
const wick={isPlayer:true,id:1,x:0,y:0,angle:0,look:{key:"wick"},
  hero:{learning:true,hookRange:780,hookSpeed:1120,hookMax:7},level:4};
g.fireGrapple({...wick,level:3});
assert.equal(sent.length,0);
for(let i=0;i<8;i++){
  const f={...wick,angle:i*Math.PI/4};
  g.fireGrapple(f);
  assert.equal(sent.at(-1).slot,"hook");
  assert.equal(f.grappleCd,7);
  assert.ok(Math.abs(Math.hypot(f.grapple.x,f.grapple.y)-600)<1e-6);
  for(let n=0;n<45&&f.grapple;n++)g.pullGrapple(f,.016);
  assert.equal(f.grapple,null);
  assert.ok(Math.abs(Math.atan2(f.y,f.x)-Math.atan2(Math.sin(f.angle),Math.cos(f.angle)))<1e-6);
  assert.ok(Math.abs(Math.hypot(f.x,f.y)-575)<4);
}
assert.equal(clips.length,16);
assert.deepEqual(clips.slice(0,2).map(([name])=>name),["hook-cast","hook-catch"]);
assert.equal(g.rayBlock(0,0,0,780),null);
field.blocked=x=>x>=700;
assert.equal(g.rayBlock(0,0,0,780,600).x,704); // Wall beyond the fallback.
field.contains=x=>x<350;
field.walk=x=>x<=320;
assert.deepEqual(g.rayBlock(0,0,0,780,600),{x:320,y:0,solid:true});
field.contains=field.walk=x=>x<350||x>=500;
assert.deepEqual(g.rayBlock(0,0,0,780,600),{x:504,y:0}); // Existing crossing.

clips.length=0;
sfx.dodge();
const f=g.player={...wick,look:{key:"ember"}};
g.fighters=[f];
g.battle={zones:[[1,"cinderfall",0,0,120,.82]]};
const p={id:1,look:"ember",x:0,y:0,hp:118,hero:{harbor:true,cap:118,dash:[],wallet:0,xp:0}};
syncHero(g,f,p,"play");
syncHero(g,f,p,"play");
heroEvent(g,{kind:"cinderfall",id:1,look:"ember",x:0,y:0});
assert.deepEqual(clips.map(([name])=>name),[34,"cinderfall-descent","cinderfall-impact"]);
assert.ok(Math.abs(clips[1][2].offset-.18)<1e-6);
heroEvent(g,{kind:"rebirth",id:1});
heroEvent(g,{kind:"plunder",id:1,x:0,y:0,gold:330,voyage:1});
g.time+=.28; // A late wallet update must not double the plunder cue.
syncHero(g,f,{...p,hero:{...p.hero,wallet:330}},"play");
assert.deepEqual(feedback,[["rebirth"],["plunder",1,.46]]);
console.log("Soulkeeper pulls, Space, meteor sync, respawn and delayed loot audio OK");
