import {combat} from "./combat-rules.js";
import {campaign} from "./campaign-rules.js";

export const slots=["a","q","e","r","s"];
export function shiftLocked(f){
  return f.hero?.learning&&f.level<combat.shiftLevel;
}
const {control:cc,farm}=combat;
const ultHits={samurai:3,kalestra:5,aelthira:3,drake:6,runeshell:4,shadowgem:4};
const controls={
  jarl:{q:["lift & stun",cc.gale],e:["stun",cc.thunder]},
  rift:{q:["lift",cc.slam],e:["stun",cc.jump]},
  wick:{q:["wall stun",cc.wallStun],e:["stun after pull",cc.hook]},ember:{q:["stun",cc.thunder]}
};
export function values(key,slot,rank,level=1,hero){
  const [power,delay,range]=combat.kits[key][slot],i=Math.max(0,rank-1);
  const parts=[],profile=combat.profiles[key],hits=ultHits[combat.variants[key]??key];
  if(profile.fixedDamage||slot==="s"){
    if(slot==="r"&&key==="rift")parts.push(power[i]+" inner / "+combat.shipbreaker.outerDamage+" outer damage");
    else if(slot==="r"&&key==="king")parts.push(power[i]+" damage per bullet × 3 × 3");
    else if(slot==="r"&&hits)parts.push(power[i]+" damage × "+hits);
    else if(slot==="r")parts.push(power[i]/(key==="wick"?1:combat.beamInterval)+" damage/s");
    else if(slot==="a"&&key==="rift")parts.push(power[i]+" damage per swing");
    else parts.push(power[i]+" damage");
  }else if(power[i]){
    const pvp=power[i]*profile.player[slot]*(hero?.arena?combat.tempo.arena:1);
    parts.push(+pvp.toFixed(1)+" PvP damage");
  }
  const cd=delay[i];
  parts.push(slot==="a"&&key==="rift"?"Automatic · No reload":cd+"s CD");
  if(slot==="s")parts.push("Up to "+farm.rangedTargets+" PvE targets for full damage");
  if(power[i]&&slot!=="s"&&!profile.fixedDamage&&(hero?.learning||hero?.practice)){
    const gain=1+(level-1)*campaign.damagePerLevel;
    const mob=power[i]*gain*(profile.monster[slot]??1);
    parts.push("Crew "+Math.round(mob)+" / boss "+Math.round(mob*profile.boss));
  }
  if(slot==="a"&&key==="rift"&&i>0&&(hero?.learning||hero?.practice))parts.push("+"+farm.hammerReach*i+" reach");
  return {damage:power[i],cd,range,text:parts.join(" · ")};
}

export function detail(a,key,slot,f){
  const rank=f.hero?.ranks?.[slot]??1,tiers=combat.gates[slot];
  const stats=values(key,slot,rank,f.level,f.hero);
  const cc=controls[combat.variants[key]??key]?.[slot];
  const locked=rank===0;
  let desc=a.desc;
  if(slot==="a")desc="Automatically cleave toward the nearest enemy in reach. Land three for 20% damage reduction for 3s.";
  if(slot==="s")desc=key==="rogue"?`Fire instantly. Your double echoes ${Math.round(combat.echoPower*100)}%.`:
    key==="rift"?"Fire a high-speed shockwave.":"Fire one high-speed precision shot.";
  const [start,finish,bonus,name]=combat.profiles[key].chain??[];
  const label=s=>s==="s"?"M2":s.toUpperCase();
  if(slot===start||slot===finish)desc+=" "+name+" · "+label(start)+" → "+label(finish)+" in "+combat.tempo.chainWindow+"s for +"+bonus+" before defenses.";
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
