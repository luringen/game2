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

export function healthFill(f,now){
  const h=f.restored;
  return h&&f.hp===h.to?mix(h.from,h.to,out((now-h.at)/.25)):f.hp;
}

export function campaignProgress(g,f,p,port=g.port){
  const prev=f.hero,h=p.hero;
  if(!prev?.harbor){f.restored=f.vitality=f.experience=f.bagGain=f.coinsWon=null;f.bountyGold=0;return}
  if(p.hp!==f.hp)f.restored=!g.calm&&p.hp>f.hp&&f.hp>0?
    {at:g.time,from:healthFill(f,g.time),to:p.hp}:null;
  // Drive the chest stream only from gold already secured by the server.
  // Aggregate consecutive snapshots, including gem-only deposits.
  const paid=p.objective-f.objective;
  if(paid>0&&!g.port?.carriedBank&&g.port?.phase==="islands"){
    let b=f.deposit;
    if(!b||g.time-b.at>.28||b.revision!==g.port.revision){
      b=f.deposit={revision:g.port.revision,start:g.time,total:0,coins:[],sound:-1};
    }
    b.at=g.time;
    b.total+=paid;
    if(!g.calm){
      const count=Math.min(6,Math.ceil(paid/18));
      for(let i=0;i<count;i++)b.coins.push({at:g.time+i*.028,seed:b.total+i*37});
      if(b.coins.length>24)b.coins.splice(0,b.coins.length-24);
    }
  }
  if(port?.locked&&port.champion===f.id){
    // The ritual owns this continuous stream, including its sound and total.
    f.bagGain=null;
  }else if(h.wallet>prev.wallet){
    // Crew bounties arrive before the next snapshot. Only display the balance
    // that was not already accounted for by a bounty event.
    const other=h.wallet-prev.wallet-(f.bountyGold||0);
    if(other>0)coins(f,other,g.time);
    if(f.isPlayer){
      f.bagGain=g.calm?null:{at:g.time,from:prev.wallet,to:h.wallet};
      if(!f.plunder?.some(b=>g.time-b.at<.15))sfx.feedback("gold");
    }
  }else if(h.wallet<prev.wallet){
    f.bagGain=null;
    if(g.port?.carriedBank&&f.isPlayer){
      f.goldLoss={at:g.time,value:prev.wallet-h.wallet};
      sfx.feedback("fallen");
    }
  }
  f.bountyGold=0;
  if(h.xp!==prev.xp){
    f.experience=g.calm||h.xp<prev.xp?null:{at:g.time,from:position(f,g.time),to:progress(h.xp)};
  }
}

// Only the yellow loss strip lags. Hold the old edge briefly, then pull it
// in with zero velocity at both ends. Restart a burst from the visible edge.
export function trailHp(f,hp,now){
  const age=now-f.damageAt;
  if(!(age<effects.healthTrail))return hp;
  const u=clamp((age/effects.healthTrail-.29)/.71);
  return Math.max(hp,mix(f.damageFrom,hp,u*u*(3-2*u)));
}
export function trailDamage(f,hp,now){
  if(hp>=f.hp||!hp){f.damageAt=-Infinity;return}
  f.damageFrom=trailHp(f,f.confirmedHp??f.hp,now);
  f.damageAt=now;
}

// Shared fill for the compact crew plate and the captain's level / XP plate.
export function healthPlate(c,f,now,x,y,width,hp,max,edge){
  const hero=!!f.hero,bar=hero?10:5,badge=hero?20:0;
  const left=x-width/2,px=left+badge+2,w=width-badge-4;
  const live=w*clamp(hp/max),lost=w*clamp(trailHp(f,hp,now)/max);
  c.save();
  c.fillStyle="#040710e0";c.fillRect(left-1,y-3,width+2,hero?22:10);
  c.fillStyle=hero?"#83766b":"#413840";c.fillRect(left,y-2,width,hero?19:9);
  c.fillStyle="#100f18";c.fillRect(left+1,y-1,width-2,hero?17:7);
  c.fillStyle="#36171b";c.fillRect(px,y,w,bar);
  if(lost>live){c.fillStyle="#ffe372";c.fillRect(px,y,lost,bar)}
  const red=c.createLinearGradient(0,y,0,y+bar);
  red.addColorStop(0,"#ff9983");red.addColorStop(.24,"#eb5546");red.addColorStop(1,"#a61f23");
  c.fillStyle=red;c.fillRect(px,y,live,bar);
  if(edge){c.fillStyle=edge;c.fillRect(px,y,live,1.3)}
  if(hero){
    c.fillStyle="#240d15b8";
    for(let i=1;i<17;i++)c.fillRect(px+Math.round(w*i/17),y,1,i%4?6:9);
    c.fillStyle="#132c42";c.fillRect(px,y+12,w,3);
    c.fillStyle="#47bdff";c.fillRect(px,y+12,w*xpFill(f,now),3);
    c.fillStyle="#c8aa77";c.fillRect(left-1,y-4,21,23);
    c.fillStyle="#100c11";c.fillRect(left,y-3,19,21);
    c.fillStyle="#451a19";c.fillRect(left+2,y-1,15,17);
    c.textAlign="center";c.textBaseline="middle";
    c.fillStyle="#fff8e7";c.font="bold 12px Arial,sans-serif";
    c.fillText(String(f.level||1),left+9.5,y+8);
  }
  c.restore();
}

function coins(f,n,at){
  const queue=f.coinsWon??=[];
  while(queue.length&&at-queue[0].at>=1)queue.shift();
  // Keep the full sum visible even if a single cast clears a camp.
  if(queue.length>=3)queue.at(-1).n+=n;
  else queue.push({n,at});
  queue.at(-1).at=at;
}

function earnings(c,g,f){
  const q=f.coinsWon;
  if(!q?.length)return;
  while(q.length&&g.time-q[0].at>=1)q.shift();
  c.save();
  c.textBaseline="middle";c.font="900 22px Arial,sans-serif";c.lineWidth=4.2;
  let base=(f.plateBottom??f.y-118)+15;
  for(let i=0;i<q.length;i++){
    const {at,n}=q[i],u=g.time-at;
    const y=Math.max(base,f.y-43-(g.calm?0:out(u)*29)-21*(q.length-1-i)),x=f.x-8;
    base=y+21;
    c.globalAlpha=clamp((1-u)*4.7);
    const label="+"+n;
    c.fillStyle="#ffdb42";c.strokeStyle="#251303";
    c.strokeText(label,x,y);c.fillText(label,x,y);
    const cx=x+c.measureText(label).width*.5+10;
    c.lineWidth=2.5;
    c.beginPath();c.arc(cx,y,6.6,0,Math.PI*2);c.stroke();c.fill();
    c.fillStyle="#cd790a";c.beginPath();c.arc(cx,y,4.5,0,Math.PI*2);c.fill();
    c.fillStyle="#fff6ad";c.fillRect(cx-3,y-4,4,2.4);
    c.lineWidth=4.2;
  }
  c.restore();
}

// Combine nearby drops only. Each confirmed hit gets its own number.
function caption(g,m,kind,life){
  const pool=g.campaignText??=Array.from({length:36},()=>({end:-1}));
  const loot=kind==="loot",now=g.time;
  if(loot)for(const entry of pool){
    if(entry.kind!==kind||entry.end<=now)continue;
    if(Math.hypot(entry.originX-m.x,entry.originY-m.y)<166){
      entry.at=now;entry.end=now+life;
      return entry;
    }
  }
  const index=g.nextCaption??0;
  g.nextCaption=(index+1)%pool.length;
  const side=m.x<g.player.x?-1:1;
  let x=m.x+(loot?0:side*42),y=m.y-(loot?148:49);
  // Leave the player's nameplate, level and health visible in melee.
  const pad=loot?138:103;
  if(Math.abs(x-g.player.x)<pad&&Math.abs(y-g.player.y+135)<102)x=g.player.x+side*pad;
  for(let i=0;i<5;i++){
    const overlap=pool.some(other=>other.end>now&&Math.abs(other.x-x)<(loot||other.kind==="loot"?88:34)
      &&Math.abs(other.y-y)<(loot||other.kind==="loot"?64:29))||
      !loot&&g.harborActors&&nearPlate(g,x,y);
    if(!overlap)break;
    if(loot)y-=65;
    else {x=m.x+side*(42+38*((i+1)%3));y=m.y-49-32*Math.floor((i+1)/3)}
  }
  return Object.assign(pool[index],{kind,life,target:m.target,x,y,originX:m.x,originY:m.y,
    start:now,at:now,end:now+life,n:0,heavy:false,gems:0,xp:0,second:""});
}

function nearPlate(g,x,y){
  for(const f of g.harborActors.values()){
    if(f.fell!=null||Math.abs(x-f.x)>(f.role==="warden"?80:49))continue;
    const top=f.y-(f.role==="warden"?139:94);
    if(y>=top-35&&y<=top+47)return true;
  }
  return false;
}

function recovery(c,g,f){
  c.save();
  c.globalCompositeOperation="lighter";
  for(const a of g.farmArcs||[]){
    // Trace the redirected round behind its live position. Short hops can
    // finish between snapshots, so animate their trail from the impact event.
    const age=g.time-a.at,travel=Math.max(.065,a.duration??.17);
    if(age<0||age>=travel+.1||g.port?.revision!==a.revision)continue;
    const shot=g.battle?.shots?.find(s=>s[0]===a.shot);
    const t=clamp(age/travel),fade=1-clamp((age-travel)/.1);
    const x=shot?.[4]??mix(a.x,a.tx,t),y=shot?.[5]??mix(a.y,a.ty,t);
    c.globalAlpha=.68*fade;c.strokeStyle=a.color;c.lineWidth=2.6*fade;
    c.beginPath();c.moveTo(a.x,a.y-18);
    c.quadraticCurveTo((a.x+x)/2,(a.y+y)/2-18-22*t,x,y-18);c.stroke();
    if(age<.12){
      c.globalAlpha=1-age/.12;
      c.beginPath();c.arc(a.x,a.y-18,5+age*107,0,Math.PI*2);c.stroke();
    }
  }
  const v=f?.vitality;
  if(!v||g.port?.revision!==v.revision||!f.hp||g.time-v.at>1){c.restore();return}
  const age=g.time-v.at;
  if(!g.calm){
    for(const orb of v.orbs){
      const t=(g.time-orb.at)/.48;
      if(t<0||t>1)continue;
      for(let i=4;i>=0;i--){
        const u=Math.max(0,t-i*.042),arc=Math.sin(u*Math.PI);
        const x=mix(orb.x,f.x,u*u)+orb.curve*arc,y=mix(orb.y-17,f.y-26,u*u)-64*arc;
        c.globalAlpha=(1-i*.19)*clamp((1-t)*7);
        if(!i){
          const bloom=c.createRadialGradient(x,y,0,x,y,orb.size*4);
          bloom.addColorStop(0,"#50ffac");bloom.addColorStop(.33,"#14f18585");bloom.addColorStop(1,"#08ee6700");
          c.fillStyle=bloom;c.fillRect(x-48,y-48,96,96);
        }
        c.beginPath();c.arc(x,y,orb.size*(1-i*.18),0,2*Math.PI);
        c.fillStyle=i?"#0eb162":"#edffcf";c.fill();
      }
    }
    const u=clamp((age-.3)/.55);
    c.globalAlpha=Math.sin(u*Math.PI)*.68;
    c.strokeStyle="#4effac";c.lineWidth=4-3*u;
    c.beginPath();c.ellipse(f.x,f.y+12,26+43*u,10+19*u,0,0,Math.PI*2);c.stroke();
  }
  c.restore();
  if(v.gain){
    c.save();c.globalAlpha=clamp((1-age)*4);c.font="bold 17px Arial,sans-serif";
    c.fillStyle="#80ffba";c.strokeStyle="#04281a";c.lineWidth=4;c.textAlign="center";
    const text="+"+v.gain+" HP",y=f.y-56-(g.calm?0:age*34);
    c.strokeText(text,f.x+60,y);c.fillText(text,f.x+60,y);c.restore();
  }
}

export function battleText(c,g,legacyLabels=true){
  const f=g.player;
  if(g.port)recovery(c,g,f);
  c.save();
  c.textAlign="center";c.lineJoin="round";c.strokeStyle="#100a1a";c.lineWidth=4;
  for(const item of g.campaignText||[]){
    if(item.end<=g.time)continue;
    const rise=g.calm?0:out((g.time-item.start)/item.life)*(item.kind==="loot"?43:24);
    const scale=g.calm?1:1+.14*Math.sin(Math.PI*clamp((g.time-item.at)/.15));
    const x=item.x,y=item.y-rise;
    c.globalAlpha=clamp((item.end-g.time)*4.5);
    c.font="bold "+Math.round(scale*item.size)+"px Arial,sans-serif";
    c.fillStyle=item.color;
    c.strokeText(item.text,x,y);c.fillText(item.text,x,y);
    if(item.second){
      c.fillStyle="#7dffec";c.font="bold 19px Arial,sans-serif";
      c.strokeText(item.second,x,y+21);c.fillText(item.second,x,y+21);
    }
  }
  if(g.port&&legacyLabels){
    for(const hero of g.fighters)if(!hero.hero?.hidden||hero.isPlayer)earnings(c,g,hero);
  }
  c.restore();
}

export function plunder(g,f,m){
  const flights=f.plunder??=[];
  if(flights.length>=4)flights.shift();
  flights.push({x:m.x,y:m.y-38,at:g.time,gold:m.gold,revision:m.voyage,stage:g.port?.stage});
  f.bountyGold=(f.bountyGold||0)+m.gold;
  if(f.isPlayer)sfx.feedback("fallen");
}

export function bounty(g,f,m){
  // Replay protection uses the server's monster ID and life number.
  if(m.target!=null&&m.spawn!=null){
    const paid=f.receipts??=new Map();
    if((paid.get(m.target)??-1)>=m.spawn)return;
    paid.set(m.target,m.spawn);
  }
  // The interpolation clock can be one tick behind the confirmed hit.
  const actor=g.harborActors?.get(m.target);
  const origin=actor?.lethalAt!=null&&Number.isFinite(actor.x)&&Number.isFinite(actor.y)?actor:m;
  if(m.gold||m.gems||m.bonus){
    const flights=f.lootFlights??=[];
    flights.push({x:origin.x,y:origin.y,at:g.time,gold:m.gold,gems:m.gems,bonus:m.bonus,revision:g.port.revision});
    if(flights.length>24)flights.shift();
  }
  if(m.gold>0){
    coins(f,m.gold,g.time);
    f.bountyGold=(f.bountyGold||0)+m.gold;
  }
  if(!f.isPlayer)return;
  if(m.tier==="boss"){
    sfx.feedback("critical");
    g.floaters.push({x:m.x,y:m.y-92,vy:-24,text:"ADMIRAL DEFEATED",life:1.2,max:1.2,color:"#ffcf75",size:18});
  }
  if(m.heal!=null){
    const revision=g.port.revision;
    if(!f.vitality||f.vitality.revision!==revision||g.time-f.vitality.at>.32)
      f.vitality={orbs:[],gain:0,revision};
    const v=f.vitality;
    v.at=g.time;v.gain+=m.heal;
    if(!g.calm){
      v.orbs.push({x:origin.x,y:origin.y,at:g.time,size:m.tier==="boss"?10:m.tier?8:6,
        curve:v.orbs.length%2?-36:36});
      if(v.orbs.length>6)v.orbs.shift();
    }
    if(m.heal)sfx.feedback("mend",m.tier?1.28:.85);
  }
  if(m.gems||m.xp){
    const entry=caption(g,origin,"loot",1.08);
    entry.gems+=m.gems||0;entry.xp+=m.xp||0;
    const xp=entry.xp?"+"+entry.xp+" XP":"";
    entry.text=entry.gems?"+"+entry.gems+" ♦":xp;entry.second=entry.gems?xp:"";
    entry.color=entry.gems?"#8bd3ff":"#7dffec";entry.size=19;
  }
  sfx.feedback("fallen");
}

export function hitNumber(g,m){
  if(!(m.n>0)||!g.player)return;
  const entry=caption(g,m,m.crit?"critical":"damage",.68);
  entry.n=m.n;entry.heavy=m.heavy;
  entry.text=String(m.n)+(m.crit?"!":"");
  entry.color=m.incoming?"#ff9679":m.crit?"#ff9857":m.heavy?"#ffe072":"#fff7d6";
  entry.size=m.crit?28:m.heavy?25:21;
}

export function campaignImpact(g,f,m){
  const actor=g.harborActors?.get(m.target);
  if(actor){
    trailDamage(actor,m.hp,g.time);
    actor.confirmedHp=m.hp;
    actor.hurt=g.time;
    if(m.lethal)actor.lethalAt=g.time;
    actor.hitAngle=m.a;
    actor.heavy=m.heavy||m.lethal;
    actor.critical=m.crit;
    if(f?.isPlayer&&actor.heavy&&!g.calm){
      if(m.heavy&&m.lethal)g.shake=Math.max(g.shake||0,1.8);
      actor.holdUntil=g.time+effects.hitStop;
      actor.heldFrame=actor.frame;
    }
  }
  if(!f?.isPlayer)return;
  hitNumber(g,m);
  if(m.crit)sfx.feedback("critical");
  else if(m.heavy)sfx.feedback("heavy");
  else if(!m.lethal){
    // Phantom already has a short weapon impact. Avoid layering the generic wind burst.
    if(f.look?.key==="rogue")sfx.feedback("hit",.45);
    else sfx.feedback(m.slot==="a"?"hit":"spell");
  }
}
