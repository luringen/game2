import {combat} from "./combat-rules.js";
import {campaign} from "./campaign-rules.js";

export const slots=["a","q","e","r","s"];
const {control:cc,farm}=combat;
const controls={
  jarl:{q:["lift",cc.gale],e:["stun",cc.thunder]},
  rift:{q:["lift",cc.slam],e:["stun",cc.jump]},
  rogue:{q:["stun",cc.repulse]},king:{e:["stun after pull",cc.vortex],r:["stun",cc.thunder]},
  wick:{e:["stun",cc.hook]},ember:{q:["stun",cc.thunder],e:["disorient",cc.breath]}
};
const unit={
  wick:{q:"× 7 damage",r:"damage/s"},
  jarl:{r:"damage/tick"},ember:{r:"damage/tick"}
};

export function values(key,slot,rank,level=1,hero){
  const [power,delay,range]=combat.kits[key][slot],i=Math.max(0,rank-1);
  const parts=[];
  if(power[i]){
    const volley=slot==="a"&&!["rift","rogue"].includes(key);
    parts.push(power[i]+" "+(volley?"× 3 damage":unit[key]?.[slot]||"damage"));
  }
  if(key==="king"&&slot==="q")parts.push(combat.shade.interval[i]+"s per burst");
  let cd=delay[i];
  if(slot==="a"&&key==="jarl"&&hero?.tempestForm>1)cd=+(cd+combat.tempestDelay).toFixed(2);
  if(key==="king"&&hero?.shade){
    if(slot==="a")cd=combat.shade.interval[Math.max(0,(hero.ranks?.q??1)-1)];
    if(slot==="s")cd/=2;
  }
  parts.push(cd+"s CD");
  if(slot==="a"&&(hero?.learning||hero?.practice)){
    const [label,radius,limit]=farm[key];
    const gain=Math.round((farm.bonus[i]+(level-1)*campaign.damagePerLevel)*100);
    parts.push("PvE +"+gain+"%");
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
    desc=key==="rift"?"Three aimed swings. Land three for 20% damage reduction for 5s.":
      key==="rogue"?`Fire one straight bolt after ${combat.boltWind}s.`:"Fire three straight shots along your aim.";
  }
  if(slot==="s")desc=key==="rogue"?`Charge for ${combat.phantomWind}s. Your double echoes ${Math.round(combat.echoPower*100)}%.`:
    key==="rift"?"Release a wide shockwave.":"Fire one high-speed precision shot.";
  if(cc)desc+=" "+cc[0]+" "+cc[1]+"s.";
  if(stats.range)desc+=" Range "+stats.range+".";
  const next=tiers[rank];
  const text=(locked?(f.level>=next?"Learn with K":"Unlock at Lv "+next):"Rank "+rank)+" · "+stats.text+". "+desc;
  Object.assign(a,{rank,next,slot,desc:text,max:stats.cd,damage:stats.damage});
  if(locked){
    const available=f.hero.points>0&&f.level>=next;
    Object.assign(a,{locked:true,on:false,timer:available?"+":"L"+next,fill:0});
  }
  else if(a.cd>0&&!a.on)a.fill=1-a.cd/stats.cd;
}
