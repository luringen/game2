// The combat event handlers share browser art and sound modules at import.
import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {};
globalThis.Path2D=class {lineTo(){} closePath(){} addPath(){}};
const {heroEvent,syncHero,controls,powerSound}=await import("../js/heroes.js");
const {sfx}=await import("../js/audio.js");

const heard=[];
for(const effect of ["cue","pulse","brush","hook","shotgun","fireball","infernoLance","playEffect"]){
  sfx[effect]=clip=>{
    heard.push([effect,clip]);
    return ()=>heard.push(["stop",clip]);
  };
}
powerSound(4);
const player={id:1,isPlayer:true,look:{key:"jarl"},x:0,y:0};
const remote={id:2,x:1,y:0,isPlayer:false};
const g={player,fighters:[player,remote],time:1,spark(){},battle:{zones:[[2,"thunder",0,0,128,.98]]}};
for(const look of ["ember","wick","rift","jarl","corsair"]){
  remote.look={key:look};
  for(const slot of ["a","r","q","e","mobility"]){
    heroEvent(g,{id:2,kind:"cast",slot,look,x:1,y:0,a:0,scoped:slot==="r"});
  }
}
for(const kind of ["riftCast","thunder","sigil","sonic"]){
  heroEvent(g,{id:2,kind,look:"jarl",x:1,y:0,a:0});
}
remote.hero={thunder:0};
syncHero(g,remote,{id:2,look:"jarl",hero:{cap:116,thunder:5,wrath:2.8}},"play");
assert.deepEqual(heard,[]);
assert.equal(remote.recoil,6); // Remote motion and FX still run.
assert.equal(remote.fallAt,.98);
for(const [i,slot] of ["a","a","r","a"].entries()){
  heroEvent(g,{id:1,kind:"cast",slot,look:"jarl",x:0,y:0,a:0,firstShot:i+1});
  assert.equal(player.castHand,i%2);
  assert.equal(player.launches.at(-1).id,i+1);
}
assert.deepEqual(heard.map(([,clip])=>clip),["storm-bolt-1","storm-bolt-2","thunderpiercer","storm-bolt-3"]);
heard.length=0;
const update=wrath=>syncHero(g,player,{id:1,look:"jarl",x:10,y:12,hp:116,
  hero:{cap:116,wrath,dash:[],thunder:0}},"play");
update(2.78);
update(2.73);
assert.deepEqual([player.x,player.y],[10,12]);
controls(g,player,()=>true,true,null,{shotTap:true},false);
update(0);
assert.deepEqual(heard,[["playEffect","storm-beam"],["stop","storm-beam"]]);
console.log("Tempest hands, local-only sounds, steering lock and interruption OK");
