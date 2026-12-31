import {combat,unlockLevel} from "./combat-rules.js";
import {campaign} from "./campaign-rules.js";

export const slots=["a","q","e","r","s"];
export function shiftLocked(f){
  return f.hero?.learning&&f.level<unlockLevel(f.look.key,"move");
}
const {control:cc,farm}=combat;
const ultHits={siren:3,shadowgem:4};
const controls={
  jarl:{q:["lift & stun",cc.gale],e:["stun",cc.thunder]},
  rift:{q:["lift",cc.slam],e:["stun",cc.jump]},
  wick:{q:["wall stun",cc.wallStun],e:["stun after pull",cc.hook]},ember:{q:["stun",cc.thunder]}
};
export function values(key,slot,rank,level=1,hero){
  const [power,delay,range]=combat.kits[key][slot],i=Math.max(0,rank-1);
  const parts=[],profile=combat.profiles[key],hits=ultHits[combat.variants[key]??key];
  const damage=power[i],fixedUlt=profile.fixedUltimate&&slot==="r";
  const fixed=profile.fixedDamage||slot==="s"||fixedUlt;
  if(fixed){
    if(fixedUlt)parts.push(damage+" damage");
    else if(key==="monk"&&slot==="r")parts.push(combat.monk.spiritCount+" spirits · "+damage+" damage per punch · "+combat.monk.spiritDuration+"s");
    else if(key==="monk"&&slot==="q")parts.push("Heal "+combat.monk.heal*100+"% max HP");
    else if(key==="monk"&&slot==="s")parts.push(damage+" damage per pair × "+combat.monk.punches);
    else if(slot==="r"&&key==="rift")parts.push(power[i]+" inner / "+combat.shipbreaker.outerDamage+" outer damage");
    else if(slot==="r"&&key==="king")parts.push(power[i]+" damage per bullet × 3 × 3");
    else if(slot==="r"&&hits)parts.push(power[i]+" damage × "+hits);
    else if(slot==="r")parts.push(power[i]/(key==="wick"?1:combat.beamInterval)+" damage/s");
    else parts.push(power[i]+" damage");
  }else if(power[i]){
    const pvp=power[i]*profile.player[slot]*(hero?.arena?combat.tempo.arena:1);
    parts.push(+pvp.toFixed(1)+" PvP damage");
  }
  const cd=delay[i];
  parts.push(cd+"s CD");
  if(slot==="s"||slot==="a"&&key==="monk"){
    parts.push("Up to "+farm.rangedTargets+" PvE targets · "+farm.lastScale*100+"% damage on the third");
  }
  if(power[i]&&!fixed&&(hero?.learning||hero?.practice)){
    const steps=hero.maelstrom?Math.min(level-1,campaign.maelstrom.speedLevel-2):level-1;
    const gain=1+steps*campaign.damagePerLevel;
    const mob=power[i]*gain*(profile.monster[slot]??1);
    parts.push("Crew "+Math.round(mob)+" / boss "+Math.round(mob*profile.boss));
  }
  return {damage,cd,range,text:parts.join(" · ")};
}

export function detail(a,key,slot,f){
  const rank=f.hero?.ranks?.[slot]??1,tiers=combat.gates[slot];
  const stats=values(key,slot,rank,f.level,f.hero);
  const cc=controls[combat.variants[key]??key]?.[slot];
  const locked=rank===0;
  let desc=a.desc;
  if(key==="monk"&&slot==="a")desc=`Fire a jade wave. In melee combat, hold M1 for two punches and a spinning kick, dealing ${combat.fangCombo.damage} damage each. The wave fires when ready.`;
  if(slot==="s")desc=key==="monk"?`Punch rapidly for ${combat.monk.barrage}s and deflect incoming attacks back at their source. No target needed. Move and aim freely. Each direct hit stuns for ${combat.monk.punchStun}s.`:key==="rogue"?`Fire instantly. Each clone echoes ${Math.round(combat.echoPower*100)}%.`:
    key==="rift"?`Fire a shockwave. In melee combat, hold M1 or M2 for two quick slashes and a spinning strike, dealing ${combat.fangCombo.damage} damage each. Shockwave fires whenever ready.`:"Fire one high-speed precision shot.";
  const [start,finish,bonus,name]=combat.profiles[key].chain??[];
  const label=s=>s==="s"?"M2":s.toUpperCase();
  if(slot===start||slot===finish)desc+=" "+name+" · "+label(start)+" → "+label(finish)+" in "+combat.tempo.chainWindow+"s for +"+bonus+" before defenses.";
  if(cc)desc+=" "+cc[0]+" "+cc[1]+"s.";
  if(stats.range)desc+=" Range "+stats.range+".";
  const next=locked?unlockLevel(key,slot):tiers[rank];
  const text=(locked?(f.hero.practice?"Learn with K":"Unlock at Lv "+next):"Rank "+rank)+" · "+stats.text+". "+desc;
  Object.assign(a,{rank,next,slot,desc:text,max:stats.cd,damage:stats.damage});
  if(locked){
    const available=f.hero.practice;
    Object.assign(a,{locked:true,on:false,timer:available?"+":"L"+next,fill:0});
  }
  else if(a.cd>0&&!a.on)a.fill=1-a.cd/stats.cd;
}
