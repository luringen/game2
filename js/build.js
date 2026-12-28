import {combat} from "./combat-rules.js";
import {campaign} from "./campaign-rules.js";

export const slots=["a","q","e","r","s"];
export function shiftLocked(f){
  return f.hero?.learning&&f.level<combat.shiftLevel;
}
const {control:cc,farm}=combat;
const controls={
  jarl:{q:["stun",cc.gale],e:["stun",cc.thunder]},
  rift:{q:["lift",cc.slam],e:["stun",cc.jump]},
  rogue:{q:["stun",cc.repulse]},king:{e:["stun after pull",cc.vortex]},
  wick:{q:["wall stun",cc.wallStun],e:["stun after pull",cc.hook]},ember:{q:["stun",cc.thunder],e:["stun",cc.breath]}
};
export function values(key,slot,rank,level=1,hero){
  const [power,delay,range]=combat.kits[key][slot],i=Math.max(0,rank-1);
  const parts=[],profile=combat.profiles[key];
  if(profile.fixedDamage){
    if(slot==="r"&&key==="rift")parts.push(power[i]+" inner / "+combat.shipbreaker.outerDamage+" outer damage");
    else if(slot==="r"&&key==="king")parts.push(power[i]+" damage per bullet × 3 × 3");
    else if(slot==="r")parts.push(power[i]/(key==="wick"?1:combat.beamInterval)+" damage/s");
    else if(slot==="a")parts.push(power[i]+" damage × 3 "+(key==="rift"?"cleaving swings":key==="king"?"shots":"homing bolts"));
    else parts.push(power[i]+" damage");
  }else if(slot==="s"){
    parts.push(combat.m2HealthPercent[i]+"% max HP in PvP before defenses");
  }else if(power[i]){
    const volley=slot==="a"&&!["rift","rogue"].includes(key);
    const pvp=power[i]*profile.player[slot]*(hero?.arena?combat.tempo.arena:1);
    parts.push(+pvp.toFixed(1)+" PvP "+(volley?"× 3 damage":"damage"));
  }
  let cd=delay[i];
  if(slot==="a"&&key==="jarl"&&hero?.tempestForm>1)cd=+(cd+combat.tempestDelay).toFixed(2);
  parts.push(cd+"s CD");
  if(power[i]&&!profile.fixedDamage&&(hero?.learning||hero?.practice)){
    const bonus=slot==="a"?farm.bonus[i]:0;
    const gain=1+bonus+(level-1)*campaign.damagePerLevel;
    const mob=power[i]*gain*(profile.monster[slot]??1);
    parts.push("Crew "+Math.round(mob)+" / boss "+Math.round(mob*profile.boss));
  }
  if(slot==="a"&&(hero?.learning||hero?.practice)){
    const [label,radius,limit]=farm[key];
    if(i>0)parts.push(limit?label+" ×"+Math.min(i,limit):"+"+radius*i+" reach");
  }
  return {damage:power[i],cd,range,text:parts.join(" · ")};
}

export function detail(a,key,slot,f){
  const rank=f.hero?.ranks?.[slot]??1,tiers=combat.gates[slot];
  const stats=values(key,slot,rank,f.level,f.hero);
  const cc=controls[key]?.[slot];
  const locked=rank===0;
  let desc=a.desc;
  if(slot==="a"){
    desc=combat.homing.includes(key)?"Lock onto the visible enemy closest to the cursor. Cover blocks bolts.":
      key==="rift"?"One press swings three times in a cone. Land three for 20% damage reduction for 3s.":
      key==="rogue"?`Fire one straight bolt after ${combat.boltWind}s.`:"Fire three straight shots along your aim.";
  }
  if(slot==="s")desc=key==="rogue"?`Charge for ${combat.phantomWind}s. Your double echoes ${Math.round(combat.echoPower*100)}%.`:
    key==="rift"?"Release a wide shockwave.":"Fire one high-speed precision shot.";
  const [start,finish,bonus,name]=combat.profiles[key].chain??[];
  const label=s=>s==="s"?"M2":s.toUpperCase();
  if(slot===start||slot===finish)desc+=" "+name+" · "+label(start)+" → "+label(finish)+" in "+combat.tempo.chainWindow+"s for +"+bonus+" before defenses.";
  if(slot==="s"&&key!=="rogue")desc+=" Windup "+combat.tempo.wind+"s.";
  if(cc)desc+=" "+cc[0]+" "+cc[1]+"s.";
  if(stats.range)desc+=" Range "+stats.range+".";
  const next=tiers[rank];
  const text=(locked?(f.hero.practice?"Learn with K":"Unlock at Lv "+next):"Rank "+rank)+" · "+stats.text+". "+desc;
  Object.assign(a,{rank,next,slot,desc:text,max:stats.cd,damage:stats.damage});
  if(locked){
    const available=f.hero.practice;
    Object.assign(a,{locked:true,on:false,timer:available?"+":"L"+next,fill:0});
  }
  else if(a.cd>0&&!a.on)a.fill=1-a.cd/stats.cd;
}
