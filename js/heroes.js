import {legendary} from "./legendary.js";
import {beginLegend} from "./legend-effects.js";
import {grip} from "./undertow.js";
import {campaign} from "./campaign-rules.js";
import {combat,stormMage} from "./combat-rules.js";
import {syncVeil,veilEvent} from "./veil-state.js";
import {hall} from "./grand-hall.js";
import {beginReaverCast} from "./warlord.js";
import {arsenal} from "./skillbook.js";
import {spells} from "./spells.js";
import {crew} from "./crew.js";
import {fleet} from "./fleet.js";
import {sfx} from "./audio.js";
import {nearbyCast} from "./nearby-audio.js";
import {bounty,plunder,campaignProgress,campaignImpact,hitNumber} from "./campaign-feedback.js";

export const xp=[0,55,120,185,255,325,400,480,565,655,750,850,1030,1270,1580];
export const kits={};
for(const [key,color] of [
  ["wick","#1ff795"],["rook","#ff596a"],["riptide","#41ecff"],
  ["hex","#cf89ff"],["pearl","#b5caff"],["brine","#83eeff"],["dredge","#ff6935"],
  ...fleet.map(([name,,,hex])=>[name.toLowerCase(),"#"+hex])
]){
  const [name,desc,n,delay,art]=spells[key];
  const base=[[name,desc,n,0,delay,art],key==="wick"
    ?["Soul Hook","Stun and reel in over 0.55s. Refund on a Campaign takedown within 2s.",0,0,0,"hook"]
    :["Short Fuse","Place a barrel. Shoot it or wait for the explosion.",54,0,8,"bomb"]];
  const skills=arsenal[key].slice(0,3).map((s,i)=>s?[s[0],s[1],0,0,s[2],s[3]]:base[i]);
  kits[key]={color,gun:"pistol",basic:"Pistol",skills,move:arsenal[key][3],hz:180+Object.keys(kits).length*38};
}
Object.assign(kits.wick,{basic:"Soul Bolt",secondary:"Crescent Lance"});
Object.assign(kits.jarl,{basic:"Unbound",secondary:"Thunderpiercer"});
kits.wick.skills[0]=["Soul Scatter","Cleave and repel enemies in a fan. Slam them into cover to stun.",0,0,0,"wave"];
const [salvo,scopeHelp,scopeCd,scopeIcon]=arsenal.corsair[2];
for(const [key,color,secondary,hz] of [
  ["amora","#ff5792","Cupid’s Kiss",625],
  ["shadowgem","#bc79ff","Astral Arrow",390],
  ["siren","#3ce6ff","Tide Lance",255]
]){
  kits[key]={color,gun:"pistol",basic:"Unbound",secondary,hz,move:arsenal[key][3],
    skills:arsenal[key].slice(0,3).map(([name,desc,cd,art])=>[name,desc,0,0,cd,art])};
}
kits.rogue={color:"#a476ff",gun:"pistol",basic:"Shadow Bolt",secondary:"Phantom Shot",hz:206,
  move:arsenal.rogue[3],skills:arsenal.rogue.slice(0,3).map(([name,desc,cd,art])=>[name,desc,0,0,cd,art])};
kits.king={color:"#8c78b4",gun:"pistol",basic:"Ruby Shot",secondary:"Dark Matter",hz:165,
  move:arsenal.king[3],skills:arsenal.king.slice(0,3).map(([name,desc,cd,art])=>[name,desc,0,0,cd,art])};
kits.corsair={color:"#70ebff",gun:"pistol",basic:"Azure Shot",secondary:"Piercing Tide",hz:235,
  skills:[["Locked","Unavailable",0,0,1,"curse"],["Locked","Unavailable",0,0,1,"curse"],
    [salvo,scopeHelp,0,0,scopeCd,scopeIcon]]};
kits.ember={color:"#ff631a",gun:"pistol",basic:"Fireball",secondary:"Inferno Lance",hz:148,
  move:arsenal.ember[3],skills:arsenal.ember.slice(0,3).map(([name,desc,cd,art])=>[name,desc,0,0,cd,art])};
kits.monk={color:"#22e59a",gun:"pistol",basic:"Jade Palm",secondary:"Tranquility",hz:262,
  move:arsenal.monk[3],skills:arsenal.monk.slice(0,3).map(([name,desc,cd,art])=>[name,desc,0,0,cd,art])};
kits.rift={color:crew.rift.body,gun:"axe",basic:"Unbound",secondary:"Shockwave",hz:122,
  move:arsenal.rift[3],skills:arsenal.rift.slice(0,3).map(([name,desc,cd,art])=>[name,desc,0,0,cd,art])};
// The guide, quick bar and practice panel start from the same rank-one values.
for(const [key,kit] of Object.entries(combat.kits)){
  for(const [i,slot] of ["q","e","r"].entries()){
    const entry=kits[key].skills[i];
    entry[2]=kit[slot][0][0];
    entry[4]=kit[slot][1][0];
  }
}
export const gates=[[1],[1],[1]],portGates=gates;

// Secondary attacks use the server's "r" cast tag. The ultimate has its own events.
const ghostCasts={s:"shockwave",q:"upheaval",e:"groundbreaker",r:"shipbreaker"};
// Both mouse buttons use "r" on the wire. Replays can still send "a".
const shotClips={king:"dreadbeard-shot",siren:"siren-tide-lance",shadowgem:"shadowgem-arrow",amora:"amora-kiss"};
function heroShot(look){
  sfx.playEffect(shotClips[look],.84,{rate:.968+Math.random()*.064});
}
function primarySound(f,look,untilHit=.14){
  if(shotClips[look])heroShot(look);
  else if(look==="ember"){
    sfx.fireball(f.fireballAlt);
    f.fireballAlt=!f.fireballAlt;
  }else if(look==="rift"){
    const step=f.riftCast.swing;
    // The strongest transient is at 230 ms in the first two takes and 210 ms in the last.
    const offset=Math.max(0,(step===2?.21:.23)-untilHit);
    sfx.playEffect("swing-"+(step+1),step===2?.94:.76,{offset,fadeAt:step===2?.39:.18});
  }else sfx.pulse(kits.wick.hz,.09,.11);
}
const tempestCasts={a:"thunderpiercer",r:"thunderpiercer",q:"storm-spiral"};
function gatherSound(look,offset){
  if(look==="amora")sfx.playEffect("amora-heartfall",.78,{offset});
  else sfx.playEffect("gather",1,{offset});
}
export const beamDuration=2.8,beamLive=2.4;

export function syncHero(g,f,p,phase,port=g.port){
  if(!p.hero?.cap)return;
  if(p.look==="monk")syncMonk(g,f,p);
  else if(f.monkFlight)f.monkFlight=null;
  const prev=f.hero;
  if(p.look==="siren"&&f.surfAt!=null&&f.surfStop==null&&!p.hero.legendTravel&&
     (prev?.legendTravel||p.stun||!p.hp||p.hero.legendStep!==prev?.legendStep)){
    f.surfStop=g.time;
  }
  if(p.look==="rift"){
    if(!p.hp||p.stun)f.riftCast=f.riftWave=null;
    if(!p.hp)f.ghostInk=null;
  }
  if(p.look==="rogue")syncVeil(g,f,p,prev);
  if(phase==="play"&&p.hero.harbor&&(port?.carriedBank||(!port?.stage&&!port?.locked)))campaignProgress(g,f,p,port);
  if(f.stopRush&&!p.hero.flight&&(prev?.flight||!p.hp)){
    if(prev?.flight>.13||!p.hp)f.stopRush();
    f.stopRush=null;
  }
  if(stormMage(p.look)&&p.hero.thunder>prev?.thunder){
    // Join the wind-up at the same point as the ground indicator, even on a late snapshot.
    const zone=g.battle?.zones?.find(z=>z[0]===p.id&&z[1]==="thunder");
    const offset=zone?Math.max(0,1-zone[5]):0;
    f.fallAt=g.time-offset;
    if(zone&&f.isPlayer)gatherSound(p.look,offset);
  }
  if(p.look==="ember"){
    const seal=g.battle?.zones?.findLast(z=>z[0]===p.id&&z[1]==="cinderfall");
    if(seal&&seal[5]>(f.cinderLeft||0)){
      const age=Math.max(0,1-seal[5]);
      f.cinderAt=g.time-age;
      if(f.isPlayer)sfx.playEffect("cinderfall-descent",.8,{offset:age});
    }
    f.cinderLeft=seal?.[5]||0;
  }
  if(p.hero.disoriented){
    f.leap=f.riftCast=f.riftWave=f.grapple=f.vector=null;
    f.dashIntent=f.hookIntent=f.dodgeT=0;
  }
  if(p.hero.wrath){
    const start=g.time-(beamDuration-p.hero.wrath);
    // Keep the release key stable when the next packet is a few ms late.
    if(!prev?.wrath||f.beamAt==null||Math.abs(start-f.beamAt)>.095)f.beamAt=start;
    else f.beamAt+=.12*(start-f.beamAt);
  }
  if(p.hero.wrath&&!prev?.wrath){
    const beam=p.look==="amora"?"amora-soulmates":p.look==="ember"?"inferna-beam":"storm-beam";
    if(f.isPlayer)f.stopBeam=sfx.playEffect(beam,1,{
      offset:Math.max(0,beamDuration-p.hero.wrath),interruptible:true
    });
    else if(prev&&p.hero.wrath>beamDuration-.35)nearbyCast(g,f,{kind:"beam",look:p.look});
  }else if(!p.hero.wrath&&prev?.wrath){
    if(prev.wrath>.12||!p.hp)f.stopBeam?.();
    f.stopBeam=null;
    f.beamRelease=g.time;
  }
  if(prev&&prev.weapon!==p.hero.weapon)f.swapAt=g.time;
  if(p.look==="king"){
    // Keep the 3s hold in server time even after a slow frame or late join.
    if(p.hero.pistolAge!=null){
      f.lastPistol=g.time-p.hero.pistolAge;
      f.drawAt??=f.lastPistol;
    }else if(prev?.pistolAge!=null){
      f.lastPistol=f.drawAt=undefined;
    }
    const h=p.hero;
    if(h.diveLeft){
      if(f.isPlayer&&h.surfacing&&!prev?.surfacing&&g.camera){
        f.riseView={x:g.camera.x,y:g.camera.y,start:g.time};
        if(g.sentStates)g.sentStates.length=0;
      }
      f.x=f.tx=p.x;f.y=f.ty=p.y;f.dashIntent=f.hookIntent=f.dodgeT=0;
      f.segment=f.grapple=f.seat=f.vector=null;
      if(f.isPlayer){
        if(h.diveLeft&&!prev?.diveLeft)sfx.kingCast("sink");
        if(h.surfacing&&!prev?.surfacing)sfx.kingCast("rise");
      }
    }else f.riseView=null;
    if(h.shade&&!prev?.shade){
      f.shadeAt=g.time-(combat.shade.duration-h.shade);
      f.matterAt=g.time;
      if(f.isPlayer)sfx.kingCast("shade");
    }
  }
  else f.riseView=null;
  if(p.hero.scope||p.hero.wrath||p.hero.shade){
    if(p.hero.scope&&!prev?.scope)f.scopeAt=g.time;
    if(f.isPlayer){
      f.x=f.tx=p.x;f.y=f.ty=p.y;f.dashIntent=f.hookIntent=0;
      f.grapple=null;f.dodgeT=0;f.seat=null;
    }
  }else if(prev?.scope){
    f.loweredAt=g.time;
  }
  f.hero=p.hero;f.maxHp=p.hero.cap;f.heroAt=g.time;
  // Only a fresh, visible Space dash. Restored cooldowns must stay quiet.
  if(!f.isPlayer&&phase==="play"&&p.hp>0&&p.dodge&&prev?.dash?.length===0&&
      p.hero.dash?.[0]>p.hero.dashMax-.25)
    nearbyCast(g,f,{kind:"dodge",x:p.x,y:p.y});
  if(f.isPlayer){
    f.dodgeCdMax=p.hero.dashMax;
    f.dodgeCharges=1-p.hero.dash.length;
    f.dodgeCd=p.hero.dash[0]||0;
    f.grappleCd=p.hero.hook;
  }
  if((phase==="play"&&!port?.stage&&!port?.locked||phase==="hub"&&prev)&&p.level>f.level){
    f.ascend=g.time;
    if(!g.calm)g.spark(f.x,f.y,"#ffcf5a",p.level===(port?.carriedBank?campaign.maelstrom.maxLevel:15)?38:18);
  }
  if(phase==="hub"&&f.isPlayer){
    if(p.level<f.level)f.ascend=undefined;
    f.level=p.level;f.hp=p.hp;f.shield=p.shield||0;f.root=p.root;f.stun=p.stun;
    if(p.root){f.x=p.x;f.y=p.y;f.grapple=null;f.dodgeT=0}
  }
}

export function controls(g,f,pressed,firing,touch,mouse,interact){
  if(g.port?.phase==="gate"||g.port?.locked)return;
  const swing=f.riftCast;
  if(swing?.soundPending&&g.time-swing.time>=swing.duration-.14){
    swing.soundPending=false;
    const remaining=swing.duration-(g.time-swing.time);
    if(!f.stun&&!f.down&&remaining>0)primarySound(f,"rift",remaining);
  }
  const key=f.look.key,k=kits[key],h=f.hero;
  if(!h||!k||h.wrath||h.shade||h.disoriented)return;
  const cursor=g.screenToWorld(mouse.cssX,mouse.cssY);
  const d=touch?310:Math.hypot(cursor.x-f.x,cursor.y-f.y);
  if(key==="rogue"&&f.doubles)for(const echo of f.doubles){
    const cast=echo.veilCast;
    if(!cast||g.time>=cast.at+cast.wind+cast.travel){
      const x=touch?f.x+d*Math.cos(f.angle):cursor.x;
      const y=touch?f.y+d*Math.sin(f.angle):cursor.y;
      echo.angle=Math.atan2(y-echo.y,x-echo.x);
    }
  }
  const send=(slot,a=f.angle,range=d,drag=a)=>{
    if(h.ranks?.[slot==="thunder"?"e":slot]===0)return;
    if(g.stateAcc>=.033){g.stateAcc=.05;g.sendState(0)}
    const msg={t:"cast",slot,a,d:Math.round(range),drag};
    if(combat.homing.includes(key)&&slot==="a"){
      const lo=g.screenToWorld(0,0),hi=g.screenToWorld(g.cssW,g.cssH);
      const aim={x:f.x+Math.cos(a)*range,y:f.y+Math.sin(a)*range};
      msg.fireView=[lo.x,lo.y,hi.x,hi.y,aim.x,aim.y,g.pitchScale];
    }
    if(slot==="s"&&key!=="monk"&&!touch){
      // Capture the queued click in world space, even between movement packets.
      msg.aimX=f.x+Math.cos(a)*range;
      msg.aimY=f.y+Math.sin(a)*range;
    }
    g.net.send(msg);
  };
  if(h.diveLeft)return;
  if(key==="monk"){
    const r=pressed("KeyR");
    if(r&&!f.heldr&&!h.skillsPaused)send("r",f.angle,0);
    f.heldr=r;
    if(h.monkAction==="q"){
      f.heldq=pressed("KeyQ");
      return;
    }
    if(h.monkAction==="s"&&(mouse.secondaryTap||touch?.taps.has("Mouse2"))){
      send("cancel");
      return;
    }
  }
  if(stormMage(key)){
    for(let i=1;i<=3;i++){
      const down=!!(pressed("Digit"+i)||pressed("Numpad"+i));
      if(down&&!f["heldForm"+i]&&i!==h.tempestForm)send("form"+i);
      f["heldForm"+i]=down;
    }
  }
  // Monk has an independent primary. Keep the tap's world-space aim, but
  // track the live cursor on reload. Melee chains already run on the server.
  const sharedShot=!!combat.kits[key]&&key!=="monk";
  const tap=mouse.shotTap||(touch?.firing&&!f.wasFiring);
  f.wasFiring=!!firing;
  const elapsed=Math.max(0,g.time-(f.heroAt??g.time));
  const ready=(h.cds[0]||0)<=elapsed;
  const clicked=!!(mouse.secondaryTap||touch?.taps.has("Mouse2")||(sharedShot&&mouse.shotTap));
  const held=!touch&&(sharedShot&&(mouse.down||mouse.right)||key==="monk"&&mouse.right&&!h.monkAction);
  const repeat=held&&!clicked&&!h.scope&&!f.stun&&!f.down&&!f.vector&&
    !(key==="rift"&&h.fangReady)&&h.ranks?.s!==0&&
    (h.sniper??0)<=elapsed&&(h.recovery??0)<=elapsed&&g.time>=(f.shotRetry??0)&&
    !["q","e","r"].some(slot=>pressed("Key"+slot.toUpperCase())&&!f["held"+slot])&&
    !(key==="rogue"&&(f.queuedVeil||f.veilCast&&g.time-f.veilCast.at<f.veilCast.wind+f.veilCast.travel));
  const secondary=clicked||repeat;
  // Both mouse buttons use the same authoritative projectile. The variant
  // is a local visual preference and never changes the cast packet.
  if(secondary&&(key==="siren"||key==="shadowgem"))f.nextHeavy=!!(mouse.secondaryTap||mouse.right);
  const shotPoint=touch?null:repeat?cursor:(mouse.secondaryTap?mouse.secondaryPoint:mouse.targetPoint)??cursor;
  // Allow the authoritative cooldown to arrive before retrying a refused shot.
  if(secondary)f.shotRetry=g.time+.18;
  let prioritise=secondary||(stormMage(key)||key==="ember"||key==="king")&&pressed("KeyR")&&!f.heldr&&!h.cds[3];
  if(key==="rogue"){
    let action=secondary?"s":null;
    for(const slot of ["q","e","r"]){
      const down=pressed("Key"+slot.toUpperCase());
      if(!secondary&&down&&!f["held"+slot]){
        if(slot==="e"&&interact&&!h.canReturn)g.tryUse(f);
        else action=slot;
      }
      f["held"+slot]=down;
    }
    const point=action==="s"?shotPoint:cursor;
    if(action)f.queuedVeil={slot:action,until:g.time+.33,point:touch?null:point};
    if(f.queuedVeil&&f.queuedVeil.until<g.time)f.queuedVeil=null;
    const cast=f.veilCast;
    const busy=cast&&g.time-cast.at<cast.wind+cast.travel&&cast.slot!=="e"&&!(secondary&&cast.slot==="a");
    prioritise=busy||!!f.queuedVeil;
    if(f.queuedVeil&&!busy){
      const {slot,point}=f.queuedVeil;
      if(point)send(slot,Math.atan2(point.y-f.y,point.x-f.x),Math.hypot(point.y-f.y,point.x-f.x));
      else send(slot);
      f.queuedVeil=null;
      f.primaryRetry=g.time+.085;
    }
  }
  if(!sharedShot&&!prioritise&&(!h.monkAction||h.monkAction==="s")&&(tap||(firing&&!h.fangReady&&!h.scope&&ready&&!(h.recovery>g.time-f.heroAt)&&g.time>=(f.primaryRetry??0)))){
    const point=touch?null:tap?mouse.targetPoint:cursor;
    const angle=point?Math.atan2(point.y-f.y,point.x-f.x):f.angle;
    const range=point?Math.hypot(point.y-f.y,point.x-f.x):d;
    send(h.scope?"round":"a",angle,range);
    f.primaryRetry=g.time+.11;
  }
  if(h.scope||key==="rogue"){f.vector=null;return}
  if(secondary&&key==="monk"){
    // Tranquility needs no target.
    send("s",f.angle,0);
  }else if(secondary){
    const point=shotPoint;
    send("s",point?Math.atan2(point.y-f.y,point.x-f.x):f.angle,
      point?Math.hypot(point.y-f.y,point.x-f.x):d);
  }
  if(f.vector&&(h.skillsPaused||f.vector.key!==key))f.vector=null;
  if(f.vector){
    const v=f.vector;
    if(!g.input.keys.has("Key"+v.slot.toUpperCase())){
      const dx=cursor.x-v.x,dy=cursor.y-v.y;
      const a=Math.atan2(v.y-f.y,v.x-f.x);
      send(v.slot,a,Math.hypot(v.x-f.x,v.y-f.y),Math.hypot(dx,dy)>9?Math.atan2(dy,dx):a);
      f.vector=null;
    }
  }
  for(const slot of ["q","e","r"]){
    const code="Key"+slot.toUpperCase(),down=pressed(code);
    const edge=down&&!f["held"+slot];
    f["held"+slot]=down;
    if(!edge)continue;
    if(slot==="e"&&interact){g.tryUse(f);continue}
    if((slot==="r"&&key==="wick")||(slot==="e"&&key==="king")||(slot==="q"&&key==="ember")){
      send(slot,touch?f.angle:Math.atan2(cursor.y-f.y,cursor.x-f.x));
      continue;
    }
    if(slot==="e"&&stormMage(key)){
      send("thunder",touch?f.angle:Math.atan2(cursor.y-f.y,cursor.x-f.x));
      continue;
    }
    if(k.skills["qer".indexOf(slot)][0]==="Locked")continue;
    if(h.skillsPaused&&!(slot==="q"&&h.qReady)&&!(slot==="e"&&h.eReady))continue;
    if(!touch&&g.input.keys.has(code)&&((slot==="r"&&key==="hex")||(slot==="q"&&key==="pearl"))){
      f.vector={slot,key,x:cursor.x,y:cursor.y};
    }else if(key==="monk"&&slot==="q")send(slot,f.angle,0);
    else send(slot);
  }
}

// Follow server events, never snapshot restores or predicted inputs.
function rogueSound(f,m){
  // An older projectile may land in the middle of the next charge.
  if(m.kind==="veilCancel"||m.kind==="veilFire"||(m.kind==="veilHit"&&m.slot==="r")||m.kind==="veilBlink"){
    f.stopVeilCharge?.();
    f.stopVeilCharge=null;
  }
  switch(m.kind){
    case "veilCast":
      if(m.slot==="r"){
        f.stopVeilCharge=sfx.playEffect("rogue-ambush",.48,{interruptible:true});
      }
      break;
    case "veilFire":
      // Separate the double from the attack without stacking both transients.
      if(m.echo)sfx.playEffect("rogue-bolt",.25,{delay:.055,rate:1.13});
      else if(m.slot==="a")sfx.playEffect("rogue-bolt",.52);
      else sfx.playEffect("rogue-phantom",.78,{rate:.97+Math.random()*.06});
      break;
    case "veilCopy":sfx.playEffect("rogue-clone",.56);break;
    case "veilBlink":sfx.playEffect(m.slot==="e"?"rogue-swap":"rogue-flash",.6);break;
    case "veilHit":
      if(m.slot==="q")sfx.playEffect("rogue-repulse",m.hit?.72:.45);
      else if(m.slot==="r")sfx.playEffect(m.hit?"rogue-execute":"rogue-flash",m.hit?.83:.4);
      break;
  }
}

function combatCue(g,f,m){
  if(!f)return;
  if(!f.isPlayer)return;
  const chain=combat.profiles[m.look]?.chain;
  const trigger=m.look==="ember"?"Q":chain?.[1]==="s"?"M2":chain?.[1]?.toUpperCase();
  const cues={
    prime:["◆  "+trigger,"#f9d79c"],finish:[m.look==="ember"?"METEOR +5":chain?.[3],"#ffd275"],
    interrupt:["INTERRUPTED","#ffad86"],evade:["PERFECT DODGE","#71fff2"]
  };
  const [text,color]=cues[m.kind];
  const local=m.kind==="evade"||m.kind==="interrupt";
  const x=local?f.x:m.x,y=local?f.y:m.y;
  g.floaters.push({x,y:y-72,vy:-32,text,life:.87,max:.87,color,size:16});
  if(m.kind==="prime")return;
  if(m.kind==="finish")sfx.feedback("critical");
  else if(m.kind==="evade")sfx.chime([790,1185]);
  else sfx.thump(175,80,.11,.08);
  if(!g.calm)g.spark(x,y,color,9);
}

import {syncMonk,monkEvent} from "./monk.js";
// Directed, non-channelled actions retain the release direction even
// while the player strafes or the next pointer sample changes. Tracking
// channels and mobility use their own authoritative headings.
const poseWindows={
  shadowgem:{q:.56,e:.56,r:.56},siren:{q:.64,e:.54,r:1.38},
  wick:{q:.64,e:.59,prison:1.08},jarl:{q:.52},amora:{q:.56}
};
export function heroEvent(g,m){
  const f=g.fighters.find(f=>f.id===m.id),k=kits[m.look]||kits[f?.look.key];
  if(f&&!f.isPlayer)nearbyCast(g,f,m);
  if(f&&Number.isFinite(m.a)&&(m.kind==="cast"||m.kind==="legend"||m.kind==="prison")){
    const key=f.look.key;
    const duration=poseWindows[key]?.[m.kind==="prison"?"prison":m.slot];
    if(duration)f.poseAim={key,a:m.a,at:g.time,until:g.time+duration};
  }
  if(m.kind?.startsWith("monk"))return monkEvent(g,f,m,sfx);
  if(m.kind==="legend")return beginLegend(g,f,m);
  if(["prime","finish","interrupt","evade"].includes(m.kind))return combatCue(g,f,m);
  if(m.kind?.startsWith("veil")){
    if(f?.isPlayer)rogueSound(f,m);
    return veilEvent(g,f,m);
  }
  if(m.kind==="rebirth"){
    if(!g.calm)g.spark(m.x,m.y,"#a2ffe4",14);
    if(f?.isPlayer)sfx.feedback("rebirth");
    return;
  }
  if(m.kind==="fork"){
    if(!g.calm&&g.port){
      const arcs=g.farmArcs??=[];
      arcs.push({...m,color:k?.color||"#65ffee",at:g.time,revision:g.port.revision});
      if(arcs.length>12)arcs.shift();
    }
    return;
  }
  if(m.kind==="plunder"){
    if(f&&g.port?.revision===m.voyage)plunder(g,f,m);
    return;
  }
  if(m.kind==="bounty"){
    if(f&&g.port)bounty(g,f,m);
    return;
  }
  const dark=f?.look.key==="king"&&(m.kind==="void"||m.kind==="darkfall"||m.slot==="r");
  const beard=(m.look??f?.look.key)==="king";
  const color=beard&&m.slot==="a"?"#187d78":beard&&m.slot==="r"&&!["darkfall","void"].includes(m.kind)?"#24efdb":dark?"#6e66ac":legendary(f?.skin)?.accent??k?.color??"#ffb274";
  if(m.kind==="trainingKill"){
    const look=crew[m.look];
    const victim={...g.trainingActors?.get(m.target),id:m.target,look,name:look.name,x:m.x,y:m.y,angle:m.a};
    g.fallFX(victim);
    // The lethal impact follows trainingKill in the same server tick.
    if(g.blood?.level)g.blood.fallen=g.trainingActors?.get(m.target);
    g.trainingActors?.delete(m.target);
    return;
  }
  if(m.look==="king"&&(m.kind==="darkCharge"||m.kind==="gather")){
    if(f){
      if(m.kind==="gather"&&m.slot==="q")f.undertowAt=g.time;
      else if(m.kind==="gather")f.vortexAt=g.time;
      else f.matterAt=g.time;
    }
    if(f?.isPlayer)sfx.kingCast(m.kind);
    return;
  }
  if(m.kind==="gather"&&f){
    f.fallAt=g.time;
    if(f.isPlayer)gatherSound(f.look.key,0);
    return;
  }
  if(m.kind==="broadside"){
    if(f?.isPlayer){sfx.kingCast("matter");sfx.thump(115,38,.22,.21)}
    return;
  }
  if(m.kind==="breath"){
    if(f){
      f.breath={...m,start:g.time};
      if(f.isPlayer)sfx.playEffect("dragon-breath");
    }
    return;
  }
  if(m.kind==="prison"){
    if(f){
      f.prisonAt=g.time;
      f.wickAim={a:m.a,until:g.time+.38};
      if(f.isPlayer)sfx.playEffect("soul-prison");
    }
    return;
  }
  if(m.kind==="launch"&&m.look==="rift"){
    g.spark(m.x,m.y,crew.rift.accent,12);
    return;
  }
  if(m.kind==="blink"&&f){
    g.spark(m.fromX??f.x,m.fromY??f.y,"#a289ff",12);
    f.x=f.tx=m.x;f.y=f.ty=m.y;f.segment=f.grapple=f.seat=null;f.dodgeT=0;
    if(f.isPlayer)sfx.brush(.27,1750,80,.23);
    g.spark(m.x,m.y,"#c0afff",18);return;
  }
  if(m.kind==="land"&&f){
    f.x=f.tx=m.x;f.y=f.ty=m.y;f.grapple=null;f.dodgeT=0;
    g.spark(m.x,m.y,"#59f7eb",9);return;
  }
  if(m.kind==="riftCast"||m.kind==="riftHit"){
    const local=f?.isPlayer;
    if(m.kind==="riftCast"){
      if(f&&m.slot==="s")f.riftWave={time:g.time,a:m.a};
      if(f&&!m.overlay){
        beginReaverCast(f,{slot:m.slot,hammer:m.slot==="a",claw:m.slot==="a",a:m.a,time:g.time,duration:m.duration,swing:m.swing??0,hand:m.hand});
        if(m.slot==="a"&&!g.calm&&f.skin!=="eclipse_fang")f.riftCast.trail=[];
        if((m.slot==="e"||m.slot==="move")&&m.duration>0){
          if(m.slot==="e"){
            f.riftCast.distance=Math.hypot(m.tx-m.x,m.ty-m.y);
            if(!g.calm)f.riftCast.trail=[];
          }
          f.leap={fromX:f.x,fromY:f.y,x:f.x,y:f.y,tx:m.tx,ty:m.ty,
            duration:m.duration,start:performance.now(),cast:f.riftCast};
        }
      }
      if(local){
        if(m.slot==="a"){
          if(m.duration<=.15)primarySound(f,"rift",m.duration);
          else f.riftCast.soundPending=true;
        }
        else if(m.slot==="move")sfx.playEffect("veil-step");
        else if(ghostCasts[m.slot])sfx.playEffect(ghostCasts[m.slot]);
      }
    }else{
      const big=m.slot==="r";
      if(local&&!g.calm&&m.slot!=="a")g.shake=big?5:2;
      if(f&&(m.slot==="e"||m.slot==="move")){
        f.x=f.tx=m.x;f.y=f.ty=m.y;
        f.segment=null;
        if(f.leap){
          f.leap.tx=m.x;f.leap.ty=m.y;f.leap.landed=true;
          if(m.slot==="e")f.leap.cast.contact=g.time;
        }
      }
      if(m.slot==="a"){
        if(!m.contacts?.length)return;
        const cast=f?.riftCast;
        if(cast?.hammer&&cast.swing===m.swing){
          cast.a=m.a;
          // Correct tick rounding without rewinding a swing on a late packet.
          if(Math.abs(g.time-cast.time-cast.duration)<.055)cast.contact=g.time;
        }
        if(local){
          sfx.impact(m.swing===2?.8:.48);
          if(m.swing===2)sfx.thump(131,36,.19,.16);
        }
      }
      const list=g.heroFX??=[];
      if(list.length>=48)list.shift();
      list.push({...m,start:g.time});
    }
    return;
  }
  if(m.kind==="scope"&&f){
    f.scopeAt=g.time;
    if(f.isPlayer)sfx.brush(.3,340,1430,.09);
    return;
  }
  if(m.kind==="cast"&&f){
    if(m.slot==="r"&&(m.look==="siren"||m.look==="shadowgem")){
      f.abyssShot=m.firstShot;f.heavyVisual=f.isPlayer?f.nextHeavy:!f.heavyVisual;
    }
    if(m.look==="ember"&&(m.slot==="a"||m.slot==="r")){
      // Three Fireballs arrive 75 ms apart. Hold the casting arm up
      // between confirmed rounds, while keeping each release independent.
      if(m.slot==="a")f.emberHand=m.hand||0;
      if(m.slot!=="a"||m.roundIndex===0||f.emberStart==null||
         (m.roundIndex==null&&!(g.time-f.firedAt<.16)))f.emberStart=g.time;
    }
    if(m.look==="king"){
      if(m.slot==="a"){
        if(f.lastPistol==null||g.time-f.lastPistol>3)f.drawAt=g.time;
        f.lastPistol=g.time;
      }else if(m.slot==="q")f.undertowAt=g.time;
      else f.matterAt=g.time;
      const launches=f.launches??=[];
      if(launches.length>=6)launches.shift();
      launches.push({id:m.firstShot,slot:m.slot,at:g.time});
    }
    if(m.look==="corsair"){
      f.volleyAim=m.a;
      f.scopedShot=!!m.scoped;
      if(m.scoped&&f.isPlayer){
        sfx.brush(.22,1900,90,.15);
        sfx.pulse(74,.28,.19);
      }
    }
    if(m.look==="wick"){
      const at=g.time;
      f.wickAim={a:m.a,until:at+(m.slot==="e"?.41:.23)};
      if(m.slot==="q")f.scatterAt=at;
      if(m.slot==="e")f.hookAt=f.chainSeen=at;
      // Concurrent casts must keep their own origin even if Q and M1
      // arrive on the same simulation tick.
      const launches=f.launches??=[];
      if(launches.length>=5)launches.shift();
      launches.push({id:m.firstShot,count:m.pellets,a:m.a,slot:m.slot,at});
    }
    if(stormMage(m.look)&&["a","r","q"].includes(m.slot)){
      // Preserve alternating hands when playing back old Storm Bolt highlights.
      if(m.slot==="a")f.castHand=f.castHand===0?1:0;
      if(m.slot==="q")f.galeAt=g.time;
      const launches=f.launches??=[];
      // A late packet can contain two rounds. Keep the visual wind-ups
      // distinct by at least one simulation tick, bounded to this burst.
      const last=m.slot==="a"&&launches.findLast(shot=>shot.slot==="a");
      const at=last?Math.min(g.time+.1,Math.max(g.time,last.at+.05)):g.time;
      if(launches.length>=8)launches.shift();
      const hand=m.slot==="a"?f.castHand:m.look==="amora"?Number(m.slot==="q"):null;
      launches.push({id:m.firstShot,hand,at,a:m.a,
        slot:m.slot==="q"?"gale":m.slot});
    }
    if(stormMage(m.look)&&m.slot==="e")f.fallAt=g.time;
    if(m.claws){
      f.clawAt=g.time;f.clawSide=-(f.clawSide||1);f.clawAim=m.a;f.castAge=0;f.spell="claw";
      if(f.isPlayer)sfx.brush(.16,1450,270,.2);
      return;
    }
    if(m.slot!=="a"||f.spell!=="r"||g.time-f.swingAt>=.28){
      f.castAge=0;f.swingAt=g.time;f.spell=m.slot;
    }
    if(m.slot==="a"||m.slot==="r"){
      f.previousShot=f.muzzle;
      f.shotId=m.firstShot;f.pellets=m.pellets;
      f.fireX=m.x;f.fireY=m.y;
      f.firedAt=g.time;
      f.fireAngle=m.a;
      f.gunSlot=m.slot;
    }
    f.recoil=m.slot==="a"&&m.n!==2?4:6;
    if(m.slot==="r"){
      f.recoil=8;f.voidAt=g.time;
      if(f.isPlayer){
        g.shake=4;
        if(m.look==="wick")sfx.playEffect("crescent-lance");
        else if(!["ember","siren","shadowgem","king"].includes(m.look)&&!stormMage(m.look))sfx.cue(26);
      }
    }
    if(m.look==="tick"&&m.slot==="mobility")return;
    const hz=k?.hz??{wick:260,rook:112,hex:417,riptide:310,pearl:656,brine:830,dredge:88}[m.look];
    if(f.isPlayer){
      if(m.look==="jarl"&&tempestCasts[m.slot]){
        sfx.playEffect(tempestCasts[m.slot]);
      }else if(m.slot==="a"){
        if(m.finisher)sfx.infernoLance();
        else primarySound(f,m.look);
      }else if(m.slot==="r"&&shotClips[m.look]){
        heroShot(m.look);
      }else if(m.look==="king"){
        sfx.kingCast("matter");
      }else if(m.look==="amora"){
        if(m.slot==="q")sfx.playEffect("amora-spiral",.86);
        if(m.slot==="mobility")sfx.playEffect("amora-rush",.8);
      }else if(m.look==="jarl"&&m.slot==="mobility"){
        f.stopRush?.();
        f.stopRush=sfx.playEffect("stormflight",1,{interruptible:true});
      }else if(m.look==="ember"&&m.slot==="r"){
        sfx.infernoLance();
      }else if(m.look==="wick"&&m.slot==="e"){
        sfx.playEffect("hook-cast");
      }else if(m.look==="wick"&&m.slot==="q"){
        sfx.shotgun();
      }
      else if(m.slot!=="r")sfx.pulse(hz*({q:1.25,e:1.6,ultimate:.55,mobility:1.15}[m.slot]),.29,.11);
    }
  }else if(m.kind==="sigil"){
    if(f?.isPlayer){
      sfx.brush(.14,780,180,.052);
      sfx.pulse(k?.hz||213,.18,.045);
    }
  }else if(m.kind==="catch"||m.kind==="reel"){
    if(f&&m.kind==="catch"){
      f.caughtAt=g.time;
      if(f.isPlayer&&f.look.key==="wick")sfx.playEffect("hook-catch");
    }
    g.spark(m.x,m.y,color,m.kind==="catch"?10:21);
  }else if(m.kind==="hallGate"&&f&&g.mode==="dm2"){
    f.x=f.tx=f.frameX=m.tx;f.y=f.ty=f.frameY=m.ty;
    f.segment=f.grapple=null;f.dodgeT=0;
    f.gateReady=g.time+hall.gateCooldown;
    if(f.isPlayer){g.camera=null;g.sentStates.length=0}
    for(const [x,y] of [[m.x,m.y],[m.tx,m.ty]]){
      if(Math.hypot(x-g.player.x,y-g.player.y)>850)continue;
      g.spark(x,y,"#6ffff1",18);
      sfx.brush(.28,380,1450,.075);sfx.pulse(240,.28,.09);
    }
  }else if(m.kind==="rewind"){
    if(f){
      f.x=f.tx=m.tx;f.y=f.ty=m.ty;f.grapple=null;f.dodgeT=0;
      f.rewindAt=g.time;
    }
    const distance=Math.hypot(m.x-g.player.x,m.y-g.player.y);
    if(distance<820)sfx.rewind(m.n,f?.isPlayer?1:.5*(1-distance/820));
  }else if(m.kind==="cinderfall"){
    if(f?.isPlayer)sfx.playEffect("cinderfall-impact",.94);
  }else if(m.kind==="collapse"){
    if(f?.isPlayer)sfx.kingCast("collapse");
  }else if(m.kind==="darkfall"){
    // Two simultaneous eruptions share one bass hit.
    if(f?.isPlayer&&!(g.time-f.lastDarkfall<.12)){
      f.lastDarkfall=g.time;
      sfx.kingCast("fall");
    }
  }else if(m.kind==="thunder"){
    if(f?.isPlayer&&f.look.key==="amora"){
      sfx.playEffect("amora-bloom",.88);
    }else if(f?.isPlayer)sfx.playEffect("thunderfall");
    if(Math.hypot(m.x-g.player.x,m.y-g.player.y)<860){
      g.spark(m.x,m.y,f?.look.key==="amora"?"#ff8dac":"#8afaff",14);
    }
  }else if(m.kind==="sonic"){
    g.spark(m.x,m.y,color,25);
    if(f?.isPlayer){sfx.pulse(78,.36,.19);g.shake=3}
  }else if(m.kind==="void"){
    if(f?.look.key==="king")m={...m,matter:true,a:f.fireAngle||0};
    else g.spark(m.x,m.y,f?.look.key==="wick"||combat.variants[f?.look.key]||f?.look.key==="siren"?color:f?.look.key==="jet"?"#caff75":"#da9cff",16);
  }
  else if(m.kind==="pickup"){
    g.spark(m.x,m.y,"#62fff2",18);
    if(f?.isPlayer){
      if(m.level<=f.level)sfx.powerup();
      g.floaters.push({x:m.x,y:m.y-18,vy:-46,text:"+"+m.xp+" XP",color:"#ffdf88",outline:"#231120",size:20,life:1,max:1});
    }
  }
  else if(m.kind==="drain"){
    g.spark(m.x,m.y,"#35ff84",20);
    if(f?.isPlayer)sfx.chime([392,587,784]);
  }
  else if(m.kind==="coin"&&(m.stored||f?.isPlayer)){
    // The pickup event reaches everyone before the next snapshot. Remove
    // just one bottle, even when two monsters dropped loot in the same spot.
    if(m.stored&&g.battle?.coins){
      const coins=g.battle.coins;
      const i=coins.findIndex(([x,y,type])=>type===3&&x===m.x&&y===m.y);
      if(i>=0)coins.splice(i,1);
    }
    if(f?.isPlayer&&(m.stored||m.gain>0&&!m.drank))sfx.playEffect("health-potion",.8);
  }
  else if(m.kind==="impact"){
    g.blood?.impact(g,f,m);
    if(m.slot==="r"&&(f?.look.key==="siren"||f?.look.key==="shadowgem"))m.strong=f.heavyVisual;
    if(m.slot==="undertow"&&m.n>0)grip(g,m.id,m.x,m.y,m.a);
    if(g.port&&m.target!=null)campaignImpact(g,f,m);
    else if(m.slot!=="undertow"&&!(f?.look.key==="king"&&["r","darkfall","e"].includes(m.slot)))
      g.spark(m.x,m.y,f?.look.key==="jet"?"#bbff58":color,5);
    if(m.n&&f?.isPlayer){
      // Monk's primary has its own monkHit cue, shared across all contacts.
      if(m.slot!=="monk_a"&&m.slot!=="jadePalm")sfx.confirmHit(m.n,m.heavy||m.crit);
      if(!g.port||m.target==null)hitNumber(g,m);
      g.hitUntil=g.time+.13;g.finisher=!!m.lethal;
    }
  }else g.spark(m.x,m.y,color,13);
  const list=g.heroFX??=[];
  if(list.length>=48)list.shift();
  list.push({...m,color,start:g.time});
}
