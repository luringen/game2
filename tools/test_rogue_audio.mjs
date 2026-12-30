import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {};
globalThis.Path2D=class {lineTo(){} closePath(){} addPath(){}};
const {heroEvent}=await import("../js/heroes.js");
const {sfx}=await import("../js/audio.js");
const heard=[];
sfx.playEffect=(name,volume,opts)=>{
  heard.push(name);
  if(opts?.interruptible)return ()=>heard.push("stop");
};
const player={id:1,isPlayer:true,look:{key:"rogue"}};
const g={fighters:[player,{...player,id:2,isPlayer:false}],time:1,sentStates:[]};
const send=(kind,slot,extra)=>heroEvent(g,{kind:"veil"+kind,id:1,slot,...extra});
send("Fire","a",{id:2});
send("Fire","a");
send("Copy","e");
send("Cast","s");
send("Hit","shadebolt");
send("Fire","s");
send("Fire","s",{echo:true});
g.time+=.25;
send("Hit","phantom");
send("Hit","phantom"); // Damage confirmation owns the tap, never the clone VFX.
send("Blink","e");
send("Hit","q",{hit:true});
send("Cast","r");
send("Hit","r",{hit:true});
send("Cast","s");
send("Cancel");
send("Blink","move");
sfx.dodge("rogue");
send("Cast","r");
send("Cancel");
assert.deepEqual(heard,["bolt","clone","phantom","bolt","swap",
  "repulse","ambush","stop","execute","flash","dash","ambush","stop"].map(k=>k==="stop"?k:"rogue-"+k));
console.log("Rogue casts, clone, late hits, interrupts and remote silence OK");
