import assert from "node:assert/strict";
globalThis.Image=globalThis.Audio=globalThis.DOMMatrix=class {};
globalThis.Path2D=class {lineTo(){} closePath(){} addPath(){}};
const {heroEvent,syncHero}=await import("../js/heroes.js");
const {reaverMotion}=await import("../js/warlord.js");
const {combat}=await import("../js/combat-rules.js");
const {collectAuras}=await import("../js/ghost-aura.js");
{
  const fighter={id:7,look:{key:"rift"}};
  const battle={fighters:[fighter],time:0,battle:{zones:[]}};
  const cast={kind:"riftCast",id:7,look:"rift",a:0};
  for(let swing=0;swing<combat.fangCombo.hits;swing++){
    const spin=swing===2;
    battle.time=swing*combat.fangCombo.interval;
    heroEvent(battle,{...cast,slot:"a",swing,duration:spin?combat.fangCombo.finishWind:combat.fangCombo.wind});
    const claw=fighter.riftCast;
    if(swing)assert.ok(claw.from?.layers.some(l=>l.claw),"no idle reset between strikes");
    if(swing===1){
      battle.time+=.05;
      heroEvent(battle,{...cast,slot:"s",overlay:true});
      assert.equal(fighter.riftWave.time,battle.time);
      assert.equal(fighter.riftCast,claw);
    }
    // The impact packet can land on either side of the predicted tick.
    battle.time=claw.time+claw.duration+(swing===1?-.02:.03);
    heroEvent(battle,{...cast,kind:"riftHit",slot:"a",swing,contacts:[[85,0]]});
    assert.equal(claw.contact,battle.time);
    const motion=reaverMotion(fighter,battle.time);
    assert.equal(motion.cut,1);
    assert.equal(motion.layers[0].swing,swing);
    assert.equal(motion.layers[0].slot,spin?"q":"a");
    assert.equal(claw.slot,"a");
    const [sweep]=collectAuras(battle);
    assert.equal(sweep.time,.18);
    assert.equal(sweep.side,spin?2:swing===1?1:-1);
  }
}
const {xpFill,bagDisplay,trailHp,battleText,healthFill}=await import("../js/campaign-feedback.js");
const {campaign}=await import("../js/campaign-rules.js");
const {sfx}=await import("../js/audio.js");
const heard=[];
sfx.feedback=kind=>heard.push(kind);
const player={id:1,isPlayer:true,look:{key:"wick"},x:8,y:4,level:1};
const rival={...player,id:2,isPlayer:false};
const monster={hp:40,frame:22};
const g={floaters:[],player,fighters:[player,rival],time:1,port:{revision:1},spark(){},
  harborActors:new Map([["crew",monster]])};
function snap(wallet,xp,level,f=player){
  syncHero(g,f,{look:"wick",level,hero:{harbor:true,cap:112,dash:[],wallet,xp}},"play");
  f.level=level;f.powerups=wallet;
}
snap(8,136,1); // Join a fight in progress.
snap(7,28,1,rival);snap(24,170,2,rival);
assert.deepEqual(heard,[]);
const reward={id:1,kind:"bounty",x:20,y:10,target:"crew",spawn:0,xp:10,gold:5};
heroEvent(g,reward);heroEvent(g,reward);
assert.equal(player.lootFlights.length,1);
assert.deepEqual(heard,[]); // One purse sound at collection, no second latch on death.
snap(13,191,2);snap(13,191,2);
assert.deepEqual(heard,["campCoins"]);
assert.equal(player.ascend,g.time); // Visual level-up, no extra sound.
assert.equal(xpFill(player,1),.8);
assert(Math.abs(xpFill(player,1.5)-21/(campaign.levels[2]-campaign.levels[1]))<1e-6);
assert.equal(bagDisplay(player,1).value,8);
assert(bagDisplay(player,1.1).pulse>0);
assert.equal(bagDisplay(player,1.5).value,13);
snap(0,191,2); // Bank, no new gold sound.
assert.deepEqual(bagDisplay(player,1.1),{value:0,pulse:0});
assert.equal(heard.length,1);
const event={kind:"impact",slot:"a",x:40,y:8,id:1,target:"crew",n:9,hp:31,a:0};
heroEvent(g,event);
g.time+=.06;
heroEvent(g,{...event,hp:22});
assert.equal(monster.confirmedHp,22);
assert(trailHp(monster,22,g.time)>22);
assert.equal(trailHp(monster,22,g.time+1),22);
assert.equal(monster.holdUntil,undefined);
heroEvent(g,{...event,heavy:true,crit:true,hp:4,n:18});
assert.equal(monster.heldFrame,22);
assert.equal(monster.holdUntil,g.time+campaign.effects.hitStop);
assert.deepEqual(heard.slice(-3),["mob","mob","mob"]);
assert.equal(trailHp(monster,4,g.time+.10),40);
assert.ok(Math.abs(trailHp(monster,4,g.time+.245)-22)<.2);
assert.equal(trailHp(monster,4,g.time+.38),4);
const out=[];
g.time+=.06;
battleText({save(){},restore(){},strokeText(){},fillText:text=>out.push(text),fillRect(){},
  beginPath(){},arc(){},fill(){},stroke(){},measureText(){return {width:23}}},g);
assert.deepEqual(out,["+10 XP","9","9","18!","+5","+17"]);
assert.equal(player.coinsWon.length,1);
snap(12,46,2);
assert.deepEqual(player.coinsWon.map(x=>x.n),[5,12]);
g.time+=1;
heroEvent(g,{...reward,spawn:1,gold:0});
heroEvent(g,reward);
assert.equal(player.lootFlights.length,1);
assert.equal(heard.filter(k=>k==="fallen").length,0);
const count=heard.length;
monster.holdUntil=undefined;
heroEvent(g,{...event,id:2,heavy:true});
heroEvent(g,{...reward,id:2,spawn:2});
assert.equal(heard.length,count);
assert.equal(monster.holdUntil,undefined);
g.calm=true;
snap(15,campaign.levels.at(-1),15);
assert.equal(xpFill(player,g.time),1);
assert.deepEqual(bagDisplay(player,g.time),{value:15,pulse:0});
heroEvent(g,{...event,heavy:true});
assert.equal(monster.holdUntil,undefined);
for(let i=0;i<100;i++)heroEvent(g,{...event,target:String(i)});
assert.equal(g.campaignText.length,36);
g.calm=false;
player.hp=40;
const heal={...reward,target:"boss",tier:"boss",heal:16};
heroEvent(g,heal);heroEvent(g,heal);
assert.equal(g.floaters.length,1);
assert.equal(player.vitality.gain,16);
assert.equal(player.vitality.orbs.length,1);
for(let i=0;i<8;i++)heroEvent(g,{...heal,target:"crew"+i,heal:1});
assert.equal(player.vitality.gain,24);
assert.equal(player.vitality.orbs.length,6);
assert.equal(player.hp,40);
syncHero(g,player,{look:"wick",hp:64,level:15,hero:{...player.hero}},"play");
player.hp=64;
assert.equal(healthFill(player,g.time),40);
assert.ok(healthFill(player,g.time+.12)>40&&healthFill(player,g.time+.12)<64);
assert.equal(healthFill(player,g.time+.25),64);
player.hp=20;
assert.equal(healthFill(player,g.time+.12),20);
const {phaseHud,portSync,harborView,liftPirate,harborKey}=await import("../js/harbor-match.js");
{
  const sent=[],ship={id:"me",potion:true};
  const match={port:{phase:"islands",ships:[ship],revision:4},layout:{7:{model:{}}},
    player:{id:"me",life:3},net:{send:m=>sent.push(m)}};
  for(const key of ["Digit2","Numpad2"])assert.equal(harborKey(match,key),false);
  for(const key of ["Digit1","Numpad1"]){
    assert.equal(harborKey(match,key),true);
    assert.deepEqual(sent.pop(),{t:"harbor",action:"potion",voyage:4,life:3});
  }
  ship.potion=false;
  harborKey(match,"Digit1");
  assert.equal(sent.length,0);
}
const notes=[],labels=[];
sfx.chime=chord=>notes.push(chord);
const gradient=()=>({addColorStop(){}});
const c={beginPath(){},roundRect(){},fill(){},stroke(){},strokeText(){},fillText(msg){labels.push(msg)},
  moveTo(){},lineTo(){},closePath(){},rotate(){},translate(){},scale(){},clip(){},rect(){},
  save(){},restore(){},fillRect(){},createLinearGradient:gradient,createRadialGradient:gradient};
g.layout={7:{rules:campaign.rift,runes:[],bases:[{chest:[1300,1500]}]}};
g.port={phase:"islands",ships:[{id:player.id,port:0}]};
function treasure(state){
  portSync(g,{phase:"islands",ships:g.port.ships,...state});
  phaseHud(c,g,1440,900);
}
treasure({});
assert.deepEqual(notes,[]);
treasure({huntIn:30});
assert.ok(labels.includes("TREASURE CHEST"));
assert.equal(labels.at(-1),"0:30");
treasure({huntIn:29.25});
treasure({huntIn:1});
assert.equal(labels.at(-1),"0:01");
treasure({hunt:0});
assert.ok(labels.some(label=>label.includes("TREASURE HUNT")));
g.port.ships[0].progress=.5;
treasure({hunt:6});
assert.ok(labels.includes("Unlocking treasure"));
assert.match(labels.at(-1),/^4\.0s$/);
g.port.ships[0].progress=0;
g.rows=[{id:player.id,name:"Captain"}];
treasure({taken:player.id,claimAge:.3});
assert.ok(labels.includes("TREASURE CLAIMED"));
assert.equal(labels.at(-1),"+1,000 GOLD");
assert.equal(notes.length,1);
treasure({huntIn:30});
assert.equal(notes.length,2);
const cue={id:player.id,look:"ember",x:25,y:18};
heroEvent(g,{...cue,kind:"prime"});
assert.match(g.floaters.at(-1).text,/Q/);
heroEvent(g,{...cue,kind:"finish"});
assert.equal(g.floaters.at(-1).text,"METEOR +5");
heroEvent(g,{...cue,kind:"evade"});
assert.equal(g.floaters.at(-1).text,"PERFECT DODGE");
g.port.revision=6;
heroEvent(g,{...cue,kind:"plunder",gold:330,voyage:5});
assert.equal(player.plunder,undefined);
heroEvent(g,{...cue,kind:"plunder",gold:330,voyage:6});
assert.equal(player.plunder.length,1);
assert.equal(player.plunder[0].gold,330);
player.objective=20;
syncHero(g,player,{look:"wick",hp:20,level:15,objective:33,hero:{...player.hero,wallet:2}},"play");
assert.equal(player.deposit.total,13);
assert.equal(player.deposit.coins.length,1);
g.port.ships[0].bankWait=1.6;
player.x=1300;player.y=1500;player.powerups=2;
g.layout[7].rules={...campaign.rift,bank:360};
phaseHud(c,g,1440,900);
assert.match(labels.at(-1),/interrupted.*1.6s/);
g.port.ships[0].bankWait=0;
phaseHud(c,g,1440,900);
assert.match(labels.at(-1),/Banking/);
assert.equal(campaign.packRespawn,60);
g.rows=[{id:player.id,name:"Tempest",look:{name:"Storm"}}];
g.input=new Set();
g.port.ships[0].alive=true;
const state=(phase,left,extra={})=>portSync(g,{phase,locked:true,ships:g.port.ships,
  duration:campaign.rift[phase],left,...extra});
state("dusk",campaign.rift.dusk/2);
const beforeStorm=labels.length;
phaseHud(new Proxy(c,{get:(target,key)=>target[key]??(()=>{})}),g,1440,900);
assert.equal(labels.length,beforeStorm,"The storm has no title card");
state("slam",campaign.rift.slam);
assert.notEqual(harborView(g,1).camY,player.y-40);
g.combatCamera={shake:0};
assert.equal(harborView(g,1).camY,player.y-40);
g.combatCamera.shake=100;g.calm=true;
assert.equal(harborView(g,1).camY,player.y-40);
let seals=0;
const canvas=new Proxy({createRadialGradient:gradient,createLinearGradient:gradient,
  arc(x,y,r){if(r===99)seals++}},{
  get:(target,key)=>target[key]??(()=>{})
});
state("lift",campaign.rift.lift);
liftPirate(canvas,g,player);
assert.equal(seals,1,"The pentagram is already visible at liftoff");
state("lift",0);
liftPirate(canvas,g,player);
assert.equal(player.trialLift,148);
state("stun",campaign.rift.stun/2);
liftPirate(canvas,g,player);
assert.equal(player.trialLift,148,"Stun must hold the pirate in the air");
assert.equal(seals,3,"The pentagram stays lit during suspension");
state("seal",campaign.rift.seal/2);
liftPirate(canvas,g,player);
assert.ok(player.trialLift>0&&player.trialLift<148);
state("seal",0);
liftPirate(canvas,g,player);
assert.equal(player.trialLift,0);
state("extract",0);
assert.equal(liftPirate(canvas,g,player),true);
assert.equal(player.trialLift,0);
state("muster",0,{stage:1});
assert.equal(liftPirate(canvas,g,player),false);
assert.equal(player.trialDepth,0);
state("hush",.9,{stage:1});
const beforeVoice=labels.length;
phaseHud(c,g,1440,900);
assert.equal(labels.length,beforeVoice,"No speech or countdown during the reveal");
state("ritual",campaign.rift.ritual,{stage:1});
phaseHud(c,g,1440,900);
assert.ok(labels.some(label=>label.includes("TRIAL")&&label.endsWith("3")));
state("ritual",.1,{stage:1});
phaseHud(c,g,1440,900);
assert.match(labels.at(-1),/mortals!/);
const amount={stage:1,champion:player.id,prizePaid:1000};
state("prize",1.5,amount);
phaseHud(c,g,1440,900);
assert.equal(labels.at(-1),"+1,000 GOLD");
const heardBeforePrize=heard.length;
syncHero(g,player,{look:"wick",hp:20,level:6,objective:1002,hero:{...player.hero,wallet:1002}},
  "play",{...g.port,carriedBank:true});
assert.equal(heard.length,heardBeforePrize);
assert.equal(player.bagGain,null);
state("recall",.05,{...amount,champion:rival.id,prizePaid:2000});
assert.equal(harborView(g,1).camX,player.x);
liftPirate(canvas,g,player);
assert.ok(player.trialDepth>.95);
state("return",0);
assert.equal(player.trialDepth,0);

// Audio follows the match phase, including delayed snapshots and reconnects.
const {loadVoices,riftSound}=await import("../js/rift-audio.js");
const cues=[],verdicts=[],tracks=[],thunder=[],ascents=[],gates=[];
const speech=new Float32Array(25000);
speech[9000]=1;speech[9670]=1;speech[11970]=1;speech[15040]=1;
const oldFetch=globalThis.fetch;
globalThis.fetch=async path=>({ok:true,arrayBuffer:async()=>path});
sfx.ctx={
  currentTime:0,decodeAudioData:async path=>path.includes("rift-descent")?
    Object.assign(new String(path),{numberOfChannels:1,sampleRate:1000,getChannelData:()=>speech}):path,
  createGain:()=>({connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}),
  createBufferSource:()=>({playbackRate:{},connect(){},
    start(when,offset,length){
      if(/rift-(welcome|prepare|herald)\.wav/.test(this.buffer))gates.push([this.buffer,offset,length,when,this]);
      if(this.buffer==="sfx/rift-events.wav"&&offset===7.56)thunder.push({length,src:this});
      if(this.buffer==="sfx/rift-events.wav"&&offset===13.85){
        assert.ok(offset+length<15.94);
        ascents.push(length/this.playbackRate.value);
      }
      if(this.buffer==="sfx/rift-battle.mp3")tracks.push({when,offset,src:this});
      if(this.buffer.startsWith("sfx/rift-descent.mp3"))cues.push({offset,length,src:this});
      if(this.buffer.startsWith("sfx/rift-verdict.mp3"))verdicts.push({offset,length,src:this});
    },
    stop(){this.stopped=true}})
};
sfx.master={};
sfx.thump=()=>{};
sfx.brush=()=>{};
sfx.music.pause=()=>{};
await loadVoices();
globalThis.fetch=oldFetch;
assert.equal(speech[9000],1);
assert.equal(speech[9670],0,"No impact sound");
assert.equal(speech[11470],1,"Domi Reversi starts 500ms earlier");
assert.equal(speech[11970],0);
assert.equal(speech[15040],1,"The extraction bell stays in sync");
const gate=left=>({phase:"gate",left});
riftSound(null,gate(20));
riftSound(gate(11.04),gate(10.96));
riftSound(gate(10.96),gate(9.98));
riftSound(gate(5.96),gate(4.99));
riftSound(gate(.01),{phase:"islands"});
assert.deepEqual(gates.map(g=>g[0]),["sfx/rift-prepare.wav?v=2","sfx/rift-welcome.wav","sfx/rift-herald.wav"]);
assert.equal(gates[0][1],0);
assert.equal(gates[0][2],10);
assert.equal(gates[0][3],10);
assert.equal(gates[2][1],17.8);
assert.equal(gates[2][4].playbackRate.value,.94);
riftSound(null,gate(3.54)); // Joining between "four" and "three".
assert.deepEqual(gates.at(-1).slice(1,3),[7,3]);
assert(Math.abs(gates.at(-1)[3]-.54)<.001);
riftSound(gate(3.54),null);
assert(gates.at(-1)[4].stopped);
riftSound(null,gate(8));
assert.deepEqual(gates.at(-1).slice(1,4),[5,5,3]);
riftSound(gate(8),null);
const rise={phase:"lift",left:campaign.rift.lift-.2},impact={phase:"slam",left:campaign.rift.slam-.2};
const sink={phase:"extract",left:2},emerge={phase:"muster",left:campaign.rift.muster},hush={phase:"hush",left:campaign.rift.hush};
const dusk={phase:"dusk",left:campaign.rift.dusk};
riftSound(null,dusk);
riftSound(dusk,rise);
assert.ok(thunder[0].length>5.9&&!thunder[0].src.stopped);
assert.ok(Math.abs(ascents[0]-2.35)<1e-6);
riftSound(rise,impact);
riftSound(impact,impact);
riftSound(impact,sink);
riftSound(sink,emerge);
assert.equal(tracks.length,0);
riftSound(emerge,hush);
assert.equal(tracks.length,1);
assert.ok(Math.abs(tracks[0].when-(hush.left-1.5))<1e-6);
assert.equal(tracks[0].offset,.4);
assert.equal(sfx.musicMuted,false);
assert.equal(cues.length,1);
assert.ok(Math.abs(cues[0].offset-.2)<1e-6);
assert.ok(Math.abs(cues[0].offset+cues[0].length-24.08)<1e-6);
assert.ok(!cues[0].src.stopped);
riftSound(hush,null);
assert.ok(cues[0].src.stopped);
assert.ok(tracks[0].src.stopped);
assert.equal(sfx.musicMuted,true);
riftSound(null,sink);
assert.ok(Math.abs(cues[1].length-(2+campaign.rift.muster+campaign.rift.hush))<1e-6);
riftSound(sink,null);
riftSound(null,hush);
assert.ok(Math.abs(cues[2].length-hush.left)<1e-6);
assert.equal(verdicts.length,0);
riftSound(hush,null);
riftSound(null,{...emerge,standalone:true,left:campaign.rift.standaloneMuster});
assert.equal(cues.length,3);
assert.equal(tracks.length,3);
assert.equal(tracks[2].when,0);
const ritual={phase:"ritual",left:campaign.rift.ritual};
riftSound(hush,ritual);
riftSound(ritual,{...ritual,left:1.55});
assert.equal(tracks.length,3);
assert.equal(verdicts.length,1);
assert.equal(verdicts[0].offset,0);
assert.equal(verdicts[0].length,2.4);
riftSound(ritual,null);
assert.ok(verdicts[0].src.stopped);
riftSound(null,{...ritual,standalone:true,left:1.4});
assert.ok(Math.abs(tracks.at(-1).offset-1.85)<1e-6);
assert.equal(verdicts.length,2);
assert.equal(verdicts[1].offset,1);
assert.equal(verdicts[1].length,1.4);
assert.equal(cues.length,3);
riftSound(ritual,null);

// Reconnect halfway between the ground impact and the start of Domi Reversi.
const grounded={phase:"slam",left:campaign.rift.slam-1.15};
riftSound(null,grounded);
assert.equal(cues.length,4);
assert.ok(Math.abs(cues[3].offset-10.82)<1e-6);
riftSound(grounded,sink);
assert.equal(cues.length,4);
riftSound(sink,null);

// One uninterrupted track, even while muted or in Sudden Death.
const battle={phase:"battle",left:55},last={phase:"last",left:30},sudden={phase:"sudden",left:12};
riftSound(null,battle);
const track=tracks.at(-1),trackCount=tracks.length;
assert.ok(Math.abs(track.offset-(.4+1.5+2.4+.55+5))<1e-6);
sfx.toggleMusic();
assert.equal(sfx.trialMusic.volume.gain.value,0);
sfx.setMusicVolume(.25);
assert.equal(sfx.trialMusic.volume.gain.value,0);
sfx.toggleMusic();
assert.equal(sfx.trialMusic.volume.gain.value,.25);
riftSound(battle,last);
riftSound(last,sudden);
assert.equal(tracks.length,trackCount);
assert.ok(!track.src.stopped);
riftSound(sudden,{phase:"prize",standalone:true});
assert.ok(track.src.stopped);
assert.equal(sfx.trialMusic,null);
riftSound(null,battle);
riftSound(battle,{phase:"prize"});
assert.ok(tracks.at(-1).src.stopped);
assert.equal(sfx.trialMusic,null);

console.log("Campaign hits, rewards, replay safety, HUD, treasure alert, combos and dodge cues OK");
