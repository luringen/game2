import {campaign} from "./campaign-rules.js";
import {sfx} from "./audio.js";

const {effects,levels}=campaign;
const clamp=u=>Math.max(0,Math.min(1,u));
const out=u=>1-(1-clamp(u))**3;
const mix=(from,to,u)=>from+(to-from)*u;

// Animate in fractional levels so the bar finishes and rolls over even
// when several pirates fall in the same server update.
function progress(xp){
  let i=0;
  while(i+1<levels.length&&xp>=levels[i+1])i++;
  return i===levels.length-1?i:i+(xp-levels[i])/(levels[i+1]-levels[i]);
}
function position(f,now){
  const bar=f.experience;
  return bar?mix(bar.from,bar.to,out((now-bar.at)/effects.xpFill)):progress(f.hero.xp);
}
export function xpFill(f,now){
  const value=position(f,now);
  return value>=levels.length-1?1:value%1;
}
export function bagDisplay(f,now){
  const b=f.bagGain;
  if(!b||f.powerups!==b.to)return {value:f.powerups,pulse:0};
  const u=clamp((now-b.at)/effects.bagPulse);
  return {value:Math.round(mix(b.from,b.to,out(u*1.6))),pulse:Math.sin(Math.PI*u)};
}

export function campaignProgress(g,f,p){
  const prev=f.hero,h=p.hero;
  if(!prev?.harbor){f.experience=f.bagGain=null;return}
  if(h.wallet>prev.wallet){
    f.bagGain=g.calm?null:{at:g.time,from:prev.wallet,to:h.wallet};
    sfx.feedback("gold");
  }else if(h.wallet<prev.wallet)f.bagGain=null;
  if(h.xp!==prev.xp){
    f.experience=g.calm||h.xp<prev.xp?null:{at:g.time,from:position(f,g.time),to:progress(h.xp)};
  }
  if(p.level>f.level)sfx.feedback("level");
}

// The solid bar uses confirmed HP. Only the pale trail lags.
export function trailHp(f,hp,now){
  const age=now-f.damageAt;
  return age<effects.healthTrail?Math.max(hp,mix(f.damageFrom,hp,clamp(age/effects.healthTrail)**2)):hp;
}
export function trailDamage(f,hp,now){
  if(hp>=f.hp||!hp){f.damageAt=-Infinity;return}
  f.damageFrom=trailHp(f,f.hp,now);
  f.damageAt=now;
}

// One running damage total per rapid burst, one two-line receipt per
// nearby group of drops. Never merge across a critical hit.
function caption(g,m,kind,life){
  const pool=g.campaignText??=Array.from({length:36},()=>({end:-1}));
  const loot=kind==="loot",now=g.time;
  for(const entry of pool){
    if(entry.kind!==kind||entry.end<=now)continue;
    if(loot?Math.hypot(entry.originX-m.x,entry.originY-m.y)<166
           :entry.target===m.target&&now-entry.at<.23){
      entry.at=now;entry.end=now+life;
      return entry;
    }
  }
  const index=g.nextCaption??0;
  g.nextCaption=(index+1)%pool.length;
  const side=m.x<g.player.x?-1:1;
  let x=m.x,y=m.y-(loot?145:61);
  // Leave the player's nameplate, level and health visible in melee.
  const pad=loot?138:103;
  if(Math.abs(x-g.player.x)<pad&&Math.abs(y-g.player.y+135)<102)x=g.player.x+side*pad;
  for(let i=0;i<5;i++){
    const overlap=pool.some(other=>other.end>now&&Math.abs(other.x-x)<(loot||other.kind==="loot"?88:34)
      &&Math.abs(other.y-y)<(loot||other.kind==="loot"?64:29));
    if(!overlap)break;
    if(loot)y-=65;
    else x+=side*36;
  }
  return Object.assign(pool[index],{kind,life,target:m.target,x,y,originX:m.x,originY:m.y,
    start:now,at:now,end:now+life,n:0,heavy:false,gold:0,gems:0,xp:0,second:""});
}

export function battleText(c,g){
  const f=g.player,age=g.time-f?.ascend;
  if(!g.campaignText&&!(age<1.6))return;
  c.save();
  c.textAlign="center";c.lineJoin="round";c.strokeStyle="#100a1a";c.lineWidth=4;
  for(const item of g.campaignText||[]){
    if(item.end<=g.time)continue;
    const rise=g.calm?0:out((g.time-item.start)/item.life)*(item.kind==="loot"?43:32);
    const scale=g.calm?1:1+.14*Math.sin(Math.PI*clamp((g.time-item.at)/.15));
    const x=item.x,y=item.y-rise;
    c.globalAlpha=clamp((item.end-g.time)*4.5);
    c.font="bold "+Math.round(scale*item.size)+"px Georgia, serif";
    c.fillStyle=item.color;
    c.strokeText(item.text,x,y);c.fillText(item.text,x,y);
    if(item.second){
      c.fillStyle="#7dffec";c.font="bold 16px Georgia, serif";
      c.strokeText(item.second,x,y+21);c.fillText(item.second,x,y+21);
    }
  }
  if(age>=0&&age<1.6){
    const title="LEVEL UP · "+f.level+(f.level===levels.length?" · MAX":"");
    const y=f.y-187-(g.calm?0:out(age/1.6)*31);
    c.globalAlpha=clamp((1.6-age)*1.6);
    c.fillStyle="#ffdf84";c.font="bold 19px Georgia, serif";
    c.strokeText(title,f.x,y);c.fillText(title,f.x,y);
  }
  c.restore();
}

export function bounty(g,f,m){
  // Replay protection uses the server's monster ID and life number.
  if(m.target!=null&&m.spawn!=null){
    const paid=f.receipts??=new Map();
    if((paid.get(m.target)??-1)>=m.spawn)return;
    paid.set(m.target,m.spawn);
  }
  if(m.gold||m.gems||m.bonus){
    const flights=f.lootFlights??=[];
    flights.push({x:m.x,y:m.y,at:g.time,gold:m.gold,gems:m.gems,bonus:m.bonus,revision:g.port.revision});
    if(flights.length>24)flights.shift();
  }
  if(!f.isPlayer)return;
  if(m.gold||m.gems||m.xp){
    const entry=caption(g,m,"loot",.95);
    entry.gold+=m.gold||0;entry.gems+=m.gems||0;entry.xp+=m.xp||0;
    const gold=[entry.gold&&"+"+entry.gold+" Gold",entry.gems&&"+"+entry.gems+" ♦"].filter(Boolean).join("  ");
    const xp=entry.xp?"+"+entry.xp+" XP":"";
    entry.text=gold||xp;entry.second=gold?xp:"";
    entry.color=gold?"#ffda6f":"#7dffec";entry.size=19;
  }
  sfx.feedback("fallen");
}

export function campaignImpact(g,f,m){
  const actor=g.harborActors?.get(m.target);
  if(actor){
    trailDamage(actor,m.hp,g.time);
    actor.confirmedHp=m.hp;
    actor.hurt=g.time;
    actor.hitAngle=m.a;
    actor.heavy=m.heavy||m.lethal;
    actor.critical=m.crit;
    if(f?.isPlayer&&actor.heavy&&!g.calm){
      actor.holdUntil=g.time+effects.hitStop;
      actor.heldFrame=actor.frame;
    }
  }
  if(!f?.isPlayer)return;
  const entry=caption(g,m,m.crit?"critical":"damage",.55);
  entry.n+=m.n;entry.heavy||=m.heavy;
  entry.text=entry.n+(m.crit?"!":"");
  entry.color=m.crit?"#ff9857":entry.heavy?"#ffe072":"#fff7d6";
  entry.size=m.crit?27:entry.heavy?23:18;
  if(m.crit)sfx.feedback("critical");
  else if(m.heavy)sfx.feedback("heavy");
  else if(!m.lethal)sfx.feedback(m.slot==="a"?"hit":"spell");
}
