// The combat event handlers share browser art and sound modules at import.
import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {};
globalThis.Path2D=class {lineTo(){} closePath(){} addPath(){}};
const {heroEvent,syncHero,controls,kits}=await import("../js/heroes.js");
const {tempestForm,formCooldown}=await import("../js/tempest-forms.js");
const {sfx}=await import("../js/audio.js");

const heard=[];
for(const effect of ["cue","pulse","brush","thump","hook","shotgun","fireball","infernoLance","playEffect","kingCast","chime","powerup"]){
  sfx[effect]=clip=>{
    heard.push([effect,clip]);
    return ()=>heard.push(["stop",clip]);
  };
}
const player={id:1,isPlayer:true,look:{key:"jarl"},x:0,y:0};
const remote={id:2,x:1,y:0,isPlayer:false};
const g={player,fighters:[player,remote],time:1,spark(){},battle:{zones:[[2,"thunder",0,0,128,.98]]}};
// Level gains and kills are visual only.
{
  const actor={id:3,isPlayer:true,look:{key:"wick"},x:0,y:0,level:1};
  const match={...g,player:actor,fighters:[actor],floaters:[],fallFX(){}};
  for(let level=2;level<=15;level++){
    heroEvent(match,{id:3,kind:"pickup",x:0,y:0,xp:55,level});
    syncHero(match,actor,{id:3,look:"wick",level,hero:{cap:112,dash:[]}},"play");
    actor.level=level;
  }
  assert.equal(actor.ascend,match.time);
  assert.equal(match.floaters.length,14);
  heroEvent(match,{id:3,kind:"trainingKill",target:42,look:"jarl",x:0,y:0});
  assert.deepEqual(heard,[]);
  heard.length=0;
}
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
// Shift starts one cue on acceptance and cancels its tail on interruption.
{
  const actor={id:6,isPlayer:true,look:{key:"jarl"},x:0,y:0};
  const match={...g,player:actor,fighters:[actor]};
  const packet=flight=>syncHero(match,actor,{id:6,look:"jarl",hp:116,
    hero:{cap:116,flight,dash:[]}},"play");
  heroEvent(match,{id:6,kind:"cast",slot:"mobility",look:"jarl",x:0,y:0,a:0});
  packet(1.98);packet(1.6);packet(0);packet(0);
  assert.deepEqual(heard,[["playEffect","stormflight"],["stop","stormflight"]]);
  heard.length=0;
}
assert.equal(remote.recoil,6); // Remote motion and FX still run.
assert.equal(remote.fallAt,.98);
// A practice cast has no rising cooldown to trigger Thunderfall's wind-up.
for(const id of [remote.id,player.id,player.id])heroEvent(g,{kind:"gather",look:"jarl",id});
assert.equal(remote.fallAt,g.time);
assert.deepEqual(heard,[["playEffect","gather"],["playEffect","gather"]]);
heard.length=0;
for(const [i,slot] of ["a","a","r","a"].entries()){
  heroEvent(g,{id:1,kind:"cast",slot,look:"jarl",x:0,y:0,a:0,firstShot:i+1});
  assert.equal(player.castHand,[0,1,1,0][i]);
  assert.equal(player.launches.at(-1).hand,[0,1,null,0][i]);
  assert.equal(player.launches.at(-1).id,i+1);
}
const rounds=player.launches.filter(m=>m.slot==="a");
assert.deepEqual(rounds.map(m=>m.hand),[0,1,0]);
assert.deepEqual(rounds.map(m=>m.at),[1,1.05,1.1]);
assert.deepEqual(heard,Array(4).fill(["playEffect","thunderpiercer"]));
heard.length=0;
heroEvent(g,{id:1,kind:"cast",slot:"q",look:"jarl",x:0,y:0,a:0});
heroEvent(g,{id:1,kind:"thunder",look:"jarl",x:0,y:0});
assert.deepEqual(heard,[["playEffect","storm-spiral"],["playEffect","thunderfall"]]);
heard.length=0;
// Exercise all three server event types. Check duration and level as well
// as pitch, including the first accepted shot of each character.
{
  const pulse=sfx.pulse;
  sfx.pulse=(...args)=>heard.push(["pulse",...args]);
  const shots={jarl:"thunderpiercer",king:"dreadbeard-shot",siren:"siren-tide-lance",shadowgem:"shadowgem-arrow",amora:"amora-kiss"};
  for(const look of Object.keys(kits)){
    const f={id:5,isPlayer:true,look:{key:look}};
    const kind=look==="rift"?"riftCast":"cast";
    const match={...g,fighters:[f]};
    heroEvent(match,{id:5,kind,look,slot:"a",n:1,a:0,duration:kind==="riftCast"?.15:undefined});
    const expected=shots[look]?["playEffect",shots[look]]:look==="ember"?["fireball",undefined]:look==="rift"?["playEffect","swing-1"]:["pulse",kits.wick.hz,.09,.11];
    assert.deepEqual(heard,[expected],look);
    heard.length=0;
    if(shots[look]){
      heroEvent(match,{id:5,kind,look,slot:"r",n:1,a:0});
      assert.deepEqual(heard,[expected],look+" shared mouse shot");
      heard.length=0;
    }
  }
  sfx.pulse=pulse;
}
const update=wrath=>syncHero(g,player,{id:1,look:"jarl",x:10,y:12,hp:116,
  hero:{cap:116,wrath,dash:[],cds:[0],thunder:0}},"play");
update(2.78);
update(2.73);
assert.deepEqual([player.x,player.y],[10,12]);
controls(g,player,()=>true,true,null,{shotTap:true},false);
update(0);
assert.deepEqual(heard,[["playEffect","storm-beam"],["stop","storm-beam"]]);
console.log("Tempest hands, local-only sounds, steering lock and interruption OK");

// Only accepted local casts make sound. Neither a damage tick nor an
// additional player crossing the perimeter should replay the cast.
heard.length=0;
const impact=sfx.impact;
sfx.impact=()=>heard.push(["impact","contact"]);
for(const f of [remote,player]){
  f.look={key:"rift"};
  const swings=[];
  for(const slot of ["a","a","a","s","q","e","r","move"]){
    const swing=slot==="a"?swings.length:0,duration=slot==="a"?[.15,.10,.35][swing]:.18;
    const cast={slot,id:f.id,look:"rift",x:0,y:0,a:0,swing,duration};
    heroEvent(g,{...cast,kind:"riftCast"});
    if(slot==="a"&&f.isPlayer){
      assert.equal(f.riftCast.duration,duration);
      const match={...g,time:g.time+duration-.05,screenToWorld:()=>({x:0,y:0})};
      controls(match,f,()=>false,false,null,{},false);
    }
    heroEvent(g,{...cast,kind:"riftHit",contacts:[[0,0]]});
    swings.push(f.riftCast.swing);
  }
  assert.deepEqual(swings,[0,1,2,0,0,0,0,0]);
  f.look={key:"wick"};
  for(const kind of ["prison","chainBreak","impact"])heroEvent(g,{kind,id:f.id,look:"wick",x:1,y:2,a:0});
  if(!f.isPlayer)assert.deepEqual(heard,[]);
}
sfx.dodge("jarl");
sfx.dodge("ember");
sfx.impact=impact;
assert.deepEqual(heard.map(([,clip])=>clip),["swing-1","contact","swing-2","contact","swing-3","contact",131,"shockwave",
  "upheaval","groundbreaker","shipbreaker","veil-step","soul-prison","slipstream",34]);
const sent=[];
g.net={send:msg=>sent.push(msg)};
g.screenToWorld=()=>({x:player.x-300,y:player.y+400});
{
  const f={look:{key:"jarl"},hero:{cds:[0],tempestForm:1},x:0,y:0};
  const press=key=>controls(g,f,code=>key===code,false,null,{},false);
  assert.equal(tempestForm(f).name,"White");
  press("Digit1");press("Digit2");press("Digit2");press(null);
  assert.equal(tempestForm(f).id,1); // No local buff before the server agrees.
  syncHero(g,f,{look:"jarl",hero:{cap:116,cds:[0],tempestForm:2,formCd:2}},"play");
  assert.equal(tempestForm(f).name,"Blue");
  assert.equal(formCooldown(f,g.time+.5),1.5);
  assert.equal(formCooldown(f,g.time+2.1),0);
  press("Numpad3");press(null);press("Digit1");
  f.look={key:"wick"};
  press("Digit3");
  assert.deepEqual(sent.map(m=>m.slot),["form2","form3","form1"]);
  assert.equal(tempestForm({replayForm:3}).name,"Gold");
  sent.length=0;
}
player.hero={cds:[0,0,0,0]};
for(let i=0;i<2;i++)controls(g,player,key=>key==="KeyR",false,null,{},false);
assert.equal(sent.length,1);
assert.equal(sent[0].slot,"r");
assert.equal(sent[0].d,500);
assert.equal(sent[0].a,Math.atan2(400,-300));
console.log("Wick aim and Ghoststep cast audio OK");
heard.length=0;
for(const f of [remote,player]){
  for(const slot of ["r","e"])heroEvent(g,{kind:"cast",id:f.id,look:"wick",slot,a:0,x:0,y:0});
  assert.deepEqual(heard,f.isPlayer?[["playEffect","crescent-lance"],["playEffect","hook-cast"]]:[]);
  for(const kind of ["catch","reel"])heroEvent(g,{kind,id:f.id,look:"wick",x:0,y:0});
}
assert.deepEqual(heard.map(([,clip])=>clip),["crescent-lance","hook-cast","hook-catch"]);
heard.length=0;

heard.length=sent.length=0;
player.look={key:"ember"};
player.hero={cds:[0,0,0,0],skillsPaused:true,eReady:true};
g.input={keys:new Set(["KeyE"])};
player.angle=Math.PI;
for(let i=0;i<2;i++)controls(g,player,key=>key==="KeyE",false,null,{},false);
assert.deepEqual(sent.map(m=>[m.slot,m.a]),[["e",Math.PI]]);
for(const id of [remote.id,player.id]){
  heroEvent(g,{kind:"breath",id,look:"ember",x:100,y:100,a:Math.PI,r:350});
}
assert.equal(remote.breath.start,g.time);
assert.deepEqual(heard,[["playEffect","dragon-breath"]]);
player.grapple={x:320,y:100};
syncHero(g,player,{id:player.id,look:"ember",hp:101,hero:{
  ...player.hero,cap:116,dash:[],disoriented:true
}},"play");
assert.equal(player.grapple,null);
controls(g,player,()=>true,true,null,{shotTap:true,secondaryTap:true},false);
assert.equal(sent.length,1);
player.hero.disoriented=false;
controls(g,player,()=>false,true,null,{shotTap:true},false);
assert.equal(sent.at(-1).slot,"s");
controls(g,player,()=>false,false,null,{secondaryTap:true},false);
assert.equal(sent.at(-1).slot,"s");
console.log("Dragon's Breath cast, local sound and Disorient input lock OK");
heard.length=sent.length=0;
player.hero.skillsPaused=false;
const savedProjection=g.screenToWorld;
Object.assign(g,{cssW:800,cssH:600,pitchScale:.8,screenToWorld:(x,y)=>({x:x+100,y:y/.8})});
controls(g,player,key=>key==="KeyR",true,null,{shotTap:true,cssX:310,cssY:240},false);
assert.deepEqual(sent.map(s=>s.slot),["s","r"]);
assert.equal(sent[0].fireView,undefined);
g.screenToWorld=savedProjection;
for(const f of [remote,player])syncHero(g,f,{id:f.id,x:f.x,y:f.y,look:"ember",hp:118,hero:{
  ...f.hero,wrath:2.8,cap:118,dash:[]
}},"play");
assert.deepEqual(heard.map(a=>a[1]),["inferna-beam"]);
sent.length=0;
controls(g,player,()=>false,false,null,{secondaryTap:true},false);
assert.equal(sent.length,0);
delete player.hero.wrath;
controls(g,player,()=>false,false,null,{secondaryTap:true},false);
assert.equal(sent.at(-1).slot,"s");
console.log("Inferna beam activation, secondary lock and local sound OK");

heard.length=sent.length=0;
player.look={key:"king"};
player.hero={cds:[0,0,0,0],cap:116,dash:[]};
controls(g,player,key=>key==="KeyQ",false,null,{},false);
assert.equal(sent.at(-1).slot,"q");
controls(g,player,key=>key==="KeyE",false,null,{},false);
assert.equal(sent.at(-1).slot,"e");
assert.equal(sent.at(-1).a,Math.atan2(400,-300));
assert.equal(sent.at(-1).d,500);
controls(g,player,key=>key==="KeyR",false,null,{},false);
player.hero.diveLeft=.35;
controls(g,player,()=>true,true,null,{shotTap:true},false);
player.hero.diveLeft=0;
player.hero.shade=1;
controls(g,player,()=>false,true,null,{shotTap:true,secondaryTap:true},false);
assert.deepEqual(sent.map(m=>m.slot),["q","e","r"]);
player.hero.shade=0;
player.launches=[];
heroEvent(g,{id:player.id,kind:"cast",look:"king",slot:"a",a:0,firstShot:85});
assert.equal(player.lastPistol,g.time);
assert.deepEqual(player.launches.map(m=>m.id),[85]);
assert.deepEqual(heard,[["playEffect","dreadbeard-shot"]]);
heard.length=0;
remote.look={key:"king"};
for(const f of [remote,player]){
  syncHero(g,f,{id:f.id,x:f.x,y:f.y,look:"king",hp:118,hero:{
    shade:1.24,shadeAim:0,cap:118,dash:[]
  }},"play");
  for(let i=0;i<3;i++)heroEvent(g,{id:f.id,kind:"broadside",look:"king",x:20,y:10,a:0});
}
assert.equal(player.shadeAt,g.time);
assert.deepEqual(heard.filter(([action])=>action==="kingCast").map(([,clip])=>clip),["shade","matter","matter","matter"]);
const {submersion}=await import("../js/dark-matter.js");
const dive={heroAt:0,hero:{diveLeft:.4}};
assert.equal(submersion(dive,0),0);
assert.ok(Math.abs(submersion(dive,.1)-.5)<.00001);
assert.equal(submersion(dive,.25),1);
dive.hero.surfacing=true;
assert.ok(Math.abs(submersion(dive,.3)-.5)<.00001);
assert.equal(submersion(dive,.4),0);
console.log("Dreadbeard aimed vortex, triple volley audio and Shadowstep OK");
