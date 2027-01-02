import {legendary} from "./legendary.js";
import {bowLight} from "./sovereign-colors.js";
import {potionArt} from "./potion.js";
import {sparkle} from "./treasure.js";
import {eclipseImpact} from "./eclipse-fang.js";
import {abyssHero,abyssBolt,abyssFields,abyssImpact,abyssEnds,abyssDodge} from "./abyss.js";
import {stormMage} from "./combat-rules.js";
import {elementArt} from "./elemental.js";
import {spectralPistols,infernoBeam} from "./combat-effects.js";
import {prepareUndertow,connectUndertow,fallbackUndertow} from "./undertow.js";
import {campaign} from "./campaign-rules.js";
import {prepareActorLight} from "./captain-light.js";
import {twisterLifetime} from "./firestorm.js";
import {breathDuration,dragonBreath,flameFunnel,cinderSeal,cinderHit} from "./dragon-breath.js";
import {soulPrison,brokenChain} from "./soul-prison.js";
import {monkGround} from "./monk.js";
import {riftAuras,fissure,hammerImpact,drawFangWaves,fangImpact,ghostWake,bloodWake,hellfire,rubyRound} from "./rift.js";
import {prepareVeil,drawVeil} from "./veil-art.js";
import {drawEffects,drawShadows} from "./spell-vfx.js";
import {collectElements} from "./elements.js";
import {releaseTime} from "./sovereign.js";
import {isMatter,prepareMatter,drawMatter,matterLight} from "./matter-vfx.js";
import {gale,chargeGround,thunderHit,shotWake,stormBeam,stormImpact} from "./storm-weather.js";
import {magicArt,missile} from "./arcana.js";
import {inhabitant,prepareCrew,shotGlow,watchArrow} from "./harbor-mobs.js";
import {sigil} from "./sigil.js";
import {animateCrew} from "./lighting.js";
import {roundArt,shotLight} from "./shot-art.js";
import {sfx} from "./audio.js";
import {shuriken,soulChain,field} from "./spell-art.js";
import {drawEnergy} from "./energy.js";
import {drawCharacter,drawBullet} from "./draw.js";
import {POWER_WAIT,drawCrystal} from "./power.js";

import {crew,pirateBody} from "./crew.js";
import {kits,beamLive} from "./heroes.js";
import {glow,wash} from "./scenery.js";
import {skull} from "./pirate.js";
const tau=Math.PI*2;
function oval(c,x,y,w,h,fill,edge){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=2;c.strokeStyle=edge;c.stroke()}
}
function line(c,color,w,...points){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.stroke();
}
function drainCoin(c,x,y,t){
  c.save();c.translate(x,y);
  oval(c,0,9,20,6,"#04161399");
  glow(c,0,0,60+5*Math.sin(t*7),"#13ff7277");
  c.translate(0,-8+4*Math.sin(t*4));
  for(let i=0;i<6;i++){
    const a=t*3+i*tau/6;
    oval(c,27*Math.cos(a),15*Math.sin(a)+5*Math.sin(3*a),2,2,"#a4ffad");
  }
  c.scale(.32+.68*Math.abs(Math.cos(t*2.7)),1);
  oval(c,0,0,18,19,wash(c,-18,18,"#ffffbd","#eab34e","#88551d"),"#fff3a1");
  oval(c,0,0,14,15,"#06482d","#48ff86");
  skull(c,0,0,.62);
  for(let i=0;i<12;i++)oval(c,16*Math.cos(i*tau/12),17*Math.sin(i*tau/12),1,1,"#432e11");
  c.restore();
}
function coin(c,x,y,t){
  c.save();c.translate(x,y+3*Math.sin(t*3+x));glow(c,0,0,34,"#ffbe396b");
  c.scale(.16+.84*Math.abs(Math.cos(t*2+y)),1);
  oval(c,0,0,12,13,wash(c,-12,12,"#ffffd3","#f3ac29","#984812"),"#ffdf80");
  oval(c,0,0,9,10,"#995815");skull(c,0,0,.39);
  c.fillStyle="white";c.fillRect(4,-9,3,2);c.restore();
}
function unit(c,[id,kind,x,y,hp,max,a,wind,caught,slow,stun,air=0],t,g,plates){

  if(kits[kind]){
    const look=crew[kind];
    const cache=g.trainingActors??=new Map();
    let f=cache.get(id);
    if(!f||f.look!==look||g.time-f.at>.3){
      f={id,x,y,look,angle:a,hero:{weapon:1,buff:[0,0,0,0]},level:1,at:g.time,stride:0,gait:0,walkX:0,walkY:0,recoil:0};
      cache.set(id,f);
    }
    // Smooth the last network position every frame and tie the gait to distance.
    const dt=Math.max(0,g.time-f.at),k=1-Math.exp(-dt*36);
    const dx=(x-f.x)*k,dy=(y-f.y)*k;
    f.frameX=f.x;f.frameY=f.y;
    f.x+=dx;f.y+=dy;f.at=g.time;
    f.angle+=Math.atan2(Math.sin(a-f.angle),Math.cos(a-f.angle))*k;
    animateCrew(f,dt);
    f.hitFlash=hp<f.hp?1:Math.max(0,(f.hitFlash||0)-dt*6);f.hp=hp;
    f.brine=slow;f.stun=stun;f.heroAt=g.battleAt;f.air=air;
    f.hero.disoriented=g.battle.disoriented?.includes(id);
    if(caught)g.wickLinks.push([caught,f.x,f.y]);
    f.name=look.name;f.maxHp=max;
    f.loungeShadow=g.place==="hub";
    prepareActorLight(g,f);
    f.matterLight=matterLight(g,f);
    f.restingDummy=g.place==="hub"&&!caught&&!slow&&!stun&&!air&&!f.hero.disoriented&&Math.hypot(dx,dy)<.001;
    drawCharacter(c,f,g.time,g.sky,g.combatZoom,plates);
    return;
  }
}

function tidalWall(c,x,y,r,a,mask,count,t,left,friendly){
  c.save();c.translate(x,y);c.rotate(a);
  c.globalAlpha*=Math.min(1,left*10);
  const water=c.createLinearGradient(-68,0,9,0);
  water.addColorStop(0,"#0235a000");
  water.addColorStop(.55,"#005fca90");
  water.addColorStop(.83,"#04dce9dc");
  water.addColorStop(1,"#eaffff");
  const stride=2*r/count;
  const crest=v=>5*Math.sin(.096*v+t*10)+3*Math.cos(.22*v-t*13);
  // Only draw uninterrupted spans of the wave that still survive cover.
  for(let i=0;i<count;){
    if(!(mask&(1<<i))){i++;continue}
    const start=i*stride-r;
    while(i<count&&(mask&(1<<i)))i++;
    const end=i*stride-r;
    c.beginPath();c.moveTo(-68,start);
    for(let v=start;v<=end;v+=2)c.lineTo(crest(v),v);
    c.lineTo(-68,end);c.closePath();c.fillStyle=water;c.fill();
    c.save();c.clip();
    for(let j=1;j<=4;j++){
      c.beginPath();
      for(let v=start;v<=end;v+=2)c.lineTo(crest(v+j*3)-j*j*3,v);
      c.strokeStyle=j===1?"#edffff":"#95faff77";c.lineWidth=j===1?4:1.5;c.stroke();
    }
    // Curled sheets folding back into the wake.
    for(let v=start+8;v<end;v+=19){
      const x=crest(v),length=28+13*Math.sin(t*7+v);
      c.beginPath();c.moveTo(x,v-8);
      c.bezierCurveTo(x-3,v+5,-length,v-12,-length-12,v+7);
      c.quadraticCurveTo(-length,v-5,x,v+9);
      c.fillStyle="#62fff963";c.fill();
      c.beginPath();c.arc(-length,v+4,5,3,6.6);
      c.strokeStyle="#bfffffa3";c.lineWidth=1.3;c.stroke();
    }
    c.restore();
    for(let v=start+6;v<end;v+=12){
      const u=(t*2+v*.31+120)%1;
      const edge=crest(v);
      oval(c,edge-u*42,v+3*Math.sin(u*6),3*(1-u),1.5*(1-u),"#baffffbb");
      if(v+12<end)line(c,"#d4ffffb0",1.3,edge-11,v-3,edge-6,v,edge-11,v+3);
    }
    for(let v=start;v<end;v+=3){
      const phase=(t*2.7+v*1.713+300)%1;
      c.fillStyle=friendly?"#caffff":"#ffc69b";
      c.beginPath();c.arc(crest(v)+Math.sin(v*7)*phase*22,v,2.7*(1-phase),0,7);c.fill();
    }
  }
  c.restore();
}
function zone(c,[owner,slot,x,y,r,left,a,mask,count],me,t,elapsed,calm,p){
  if(slot==="cinderfall")return cinderSeal(c,x,y,r,Math.min(1,Math.max(0,1-left+elapsed)),t,p);
  if(slot==="thunder"){
    const charge=Math.max(0,Math.min(1,1-left+elapsed));
    const color=owner===me?"#61ecff":"#ff795e";
    c.save();c.translate(x,y);
    chargeGround(c,r,charge,color,t,calm);
    c.restore();return;
  }
  if(slot==="wave")return tidalWall(c,x,y,r,a,mask,count,t,left,owner===me);
  if(slot==="ice"||slot==="r")return field(c,x,y,r,left,slot==="ice",owner===me,t);
  c.save();c.translate(x,y);
  oval(c,0,0,r,r,"#ffa45221",owner===me?"#80ffdf":"#ff8b67");
  const hue=owner===me?"#80ffdf":"#ff8b67";
  c.strokeStyle=hue;c.lineWidth=1.25;c.globalAlpha*=.72;
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);c.beginPath();
    c.moveTo(r-8,-4);c.lineTo(r-2,0);c.lineTo(r-8,4);c.stroke();
    c.beginPath();c.arc(0,0,r-6,.1,.68);c.stroke();
  }
  c.restore();c.save();c.translate(x,y);
  if(slot==="slam")line(c,"#ffe2ac",7,0,-43,0,32,-27,8,0,32,27,8);
  c.restore();
}
// Shared by the projectile renderer and the optional V2 light pass.
function positionShot([id,owner,key,slot,x,y,a,r,speed],g){
  let muzzle;
  const special=(slot==="shell"||slot==="arc")&&shotLight(key);
  const color=slot==="shockwave"?"#ff1938":slot==="seeker"?"#42ffe3":key==="king"?(slot==="r"?"#24efdb":"#187d78"):special||kits[key]?.color||"#ff6748";
  const travel=Math.min(.052,Math.max(0,g.time-(g.battleAt??g.time)))*speed;
  x+=travel*Math.cos(a);y+=travel*Math.sin(a);
  // Only bridge the first snapshot. Never change server hit detection or
  // drag an older round along with a moving shooter.
  const source=g.fighters.find(f=>f.id===owner);
  if(source&&key==="rogue"){
    const event=g.veils?.find(e=>e.shot===id);
    if(event?.origin){
      const k=Math.max(0,1-(g.time-event.at)/.09)**2;
      x+=(event.origin.x-x)*k;y+=(event.origin.y-y)*k;
    }
  }else if(source&&stormMage(key)&&(slot==="a"||slot==="r"||slot==="gale")){
    const launch=source.launches?.find(m=>m.id===id);
    const age=g.time-launch?.at;
    if(age<releaseTime[slot]+.055&&!launch.origin)return;
    if(launch?.origin&&g.time-launch.releasedAt<.12){
      const blend=(1-(g.time-launch.releasedAt)/.12)**2;
      x+=blend*(launch.origin.x-x);
      y+=blend*(launch.origin.y-y);
    }
  }else if(source&&key==="wick"){
    const launch=source.launches?.find(m=>id>=m.id&&id<m.id+m.count);
    const age=g.time-launch?.at;
    if(age<.045)return;
    if(age<.195&&launch.origin){
      const u=(age-.045)/.15;
      const blend=(1-u)**2;
      x+=(launch.origin.x-x)*blend;
      y+=(launch.origin.y-y)*blend;
    }
  }else if(source&&key==="king"){
    const launch=source.launches?.find(m=>m.id===id);
    const origin=launch?.origin,age=g.time-launch?.at;
    if(!origin&&age<.045)return;
    if(slot==="r"&&origin&&age<.16){
      const blend=Math.max(0,1-(age-.033)/.127)**2;
      x+=(origin.x-x)*blend;y+=(origin.y-y)*blend;
    }else if(origin&&age<.31){
      const along=(x-origin.x)*Math.cos(a)+(y-origin.y)*Math.sin(a);
      if(along<0)return;
      const blend=Math.max(0,1-along/112)**2;
      x+=blend*(origin.x+along*Math.cos(a)-x);
      y+=blend*(origin.y+along*Math.sin(a)-y);
    }
  }else if(source&&g.time-source.firedAt<.16){
    // Older rooms don't announce projectile IDs. Restrict their visual
    // correction to the launch corridor during the first snapshot.
    const legacy=source.shotId==null&&g.time-source.firedAt<.075&&
      Math.hypot(x-source.fireX,y-source.fireY)<120&&Math.cos(a-source.fireAngle)>.97;
    const current=legacy||id>=source.shotId&&id<source.shotId+source.pellets;
    const m=current?source.muzzle:source.previousShot;
    if(current&&(!m||m.at!==source.firedAt)&&g.time-source.firedAt<.045)return;
    if(m&&(legacy||id>=m.id&&id<m.id+m.count)&&g.time-m.at<.15){
      const along=(x-m.x)*Math.cos(a)+(y-m.y)*Math.sin(a);
      if(along<0)return;
      if(along<65){
        const u=along/65;
        x+=(1-u)*(m.x+along*Math.cos(a)-x);
        y+=(1-u)*(m.y+along*Math.sin(a)-y);
        muzzle=m;
      }
    }
  }
  return {x,y,id,owner,key,slot,a,r,speed,special,color:source?.skin==="suncoil"?"#ffb637":legendary(source?.skin)?.accent??bowLight(source?.skin)??color,source,muzzle};
}

export function prepareBattle(g,view){
  prepareMatter(g,view,positionShot);
  if(!g.battle){g.elements=null;return}
  prepareUndertow(g,view);
  g.elements=collectElements(g,view,positionShot,beamLive,breathDuration);
  g.matter.lights.push(...g.elements.lights);
  if(g.detail>0&&!g.calm)for(const m of g.legendSpells||[]){
    const age=g.time-m.start,delay=m.delay??0;
    if(age<0||age>delay+.24||m.actor?.respawn||g.port?.locked||!onDeck(view,m.x,m.y,260))continue;
    const power=age<delay?.13+.32*age/delay:.72*(1-(age-delay)/.24)**2;
    g.matter.lights.push({x:m.x,y:m.y,color:m.look==="siren"?legendary(m.actor?.skin)?.accent??"#38edd9":bowLight(m.actor?.skin)??"#b464ff",
      power,radius:m.slot==="r"?183:112,weapon:"element",vx:Math.cos(m.a),vy:Math.sin(m.a)});
  }
  prepareVeil(g,view,positionShot);
}

export function visibleShots(g){
  const lights=g.matter?.lights.slice()||[];
  if(!g.calm&&g.detail>0)for(const data of g.battle?.shots||[]){
    if(isMatter(data))continue;
    const s=positionShot(data,g);
    if(!s||s.slot==="e"&&s.key==="wick")continue;
    const bolt=s.key==="jarl"&&s.slot==="r";
    lights.push({x:s.x,y:s.y,vx:Math.cos(s.a),vy:Math.sin(s.a),
      color:bolt?"#62caff":s.slot==="buck"?legendary(s.source?.skin)?.accent??"#1ff795":s.color,
      weapon:bolt?"element":s.slot==="r"?"sniper":s.slot});
  }
  return lights;
}

function shot(c,data,g,t){
  const s=positionShot(data,g);
  if(!s)return;
  const {x,y,id,owner,key,slot,a,r,speed,special,color,source,muzzle}=s;
  const p=legendary(source?.skin)?.palette;
  if(g.port?.phase==="islands"&&g.detail&&!g.calm)shotGlow(c,s);
  if(abyssHero(key))return abyssBolt(c,s,t,g.calm,g.detail);
  if(elementArt[key])return elementArt[key].shot(c,s,t,g.calm);
  if(slot==="seeker"){
    const clan=g.harborActors?.get(owner)?.skin?.clan;
    if(clan)return watchArrow(c,x,y,a,40,clan);
    c.save();c.translate(x,y);c.rotate(a);
    const bend=g.calm?0:Math.sin(t*18+id)*4;
    for(const d of [-1,1]){
      c.strokeStyle=color;c.lineWidth=1.6;
      c.beginPath();c.moveTo(2,d*r*.68);
      c.bezierCurveTo(-15,d*13+bend,-19,-d*3,-32,bend);c.stroke();
    }
    oval(c,0,0,r,r*.79,"#065173",color);
    oval(c,0,0,r*.66,r*.44,"#eafffb");
    c.restore();return;
  }
  // Secondary filaments follow the real shot, clipped by travel from
  // the muzzle. Keep the leading edge and the impact radius unchanged.
  if(!g.calm&&source&&(slot==="a"||slot==="r"||slot==="round")&&
      (key==="wick"||key==="ember"||key==="corsair"||key==="king"&&slot==="a")){
    const tail=Math.min(slot==="a"?48:74,Math.hypot(x-source.x,y-source.y)*.72);
    c.save();c.translate(x,y);c.rotate(a);
    c.globalCompositeOperation="lighter";c.lineWidth=1.25;
    c.strokeStyle=p?p[2]:key==="ember"?"#ff912a":key==="wick"?"#21f496":color;
    for(const d of [-1,1]){
      const wave=Math.sin(t*21+id+d*.86);
      c.globalAlpha=.48;
      c.beginPath();c.moveTo(-2,d*3);
      c.bezierCurveTo(-tail*.35,(12+wave*4)*d,-tail*.52,0,-tail*.86,d*(6+wave*5));c.stroke();
      for(let j=0;j<3;j++){
        const u=(t*4+.34*j+.12*id+.07*d)%1;
        c.globalAlpha=.68*(1-u);c.fillStyle=c.strokeStyle;
        c.fillRect(-u*tail,d*(6+u*5+wave*2),3.7*(1-u),1.6);
      }
    }
    c.restore();
  }
  if(key==="jarl"&&slot==="gale"){
    return gale(c,x,y,r,t+id,a,g.calm);
  }
  if(slot==="salvo"){
    c.save();c.translate(x,y-54);c.rotate(a);
    glow(c,0,0,28,"#bb77ffbe");line(c,"#6b1dbd99",13,-94,0,6,0);
    line(c,"#cb92ff",6,-63,0,6,0);line(c,"#f8f2ff",3,-32,0,8,0);
    c.restore();return;
  }
  if(key==="king")return rubyRound(c,x,y,a,t,id);
  if(key==="corsair"){
    const salvo=slot==="round",heavy=salvo||slot==="r";
    c.save();c.translate(x,y);c.rotate(a);
    const tail=salvo?145:heavy?88:47,wing=salvo?12:heavy?9:6;
    const wake=c.createLinearGradient(-tail,0,9,0);
    wake.addColorStop(0,"#30127800");wake.addColorStop(.58,"#4055f984");
    wake.addColorStop(.92,"#4feaff");wake.addColorStop(1,"white");
    c.fillStyle=wake;
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(10,0);c.lineTo(-14,sign*wing);
      c.quadraticCurveTo(-tail*.55,sign*wing*.4,-tail,sign*wing*.85);
      c.lineTo(-tail*.62,0);c.fill();
      if(salvo)line(c,"#ffcf83cf",1.6,-85,sign*10,-43,sign*12,-20,sign*7);
    }
    glow(c,0,0,wing*3,"#38dfffac");
    line(c,"#edffff",heavy?4:2,-tail*.58,0,7,0);
    if(heavy)line(c,"#ffe5ab",2,-8,-wing,8,0,-8,wing,-19,0,-8,-wing);
    c.restore();return;
  }
  if(key==="ember"){
    c.save();c.translate(x,y);c.rotate(a);
    const heavy=slot==="r";
    c.scale(heavy?2.5:1,heavy?2.5:1);
    glow(c,0,0,30,(p?p[2]+"cc":"#ff4500cc"));
    for(let i=0;i<3;i++){
      const radius=10-i*3,tail=37-i*10+4*Math.sin(32*t+id+i);
      c.fillStyle=[(p?p[1]:"#e83108"),(p?p[2]:"#ff920e"),(p?p[3]:"#fffab3")][i];
      c.beginPath();c.arc(0,0,radius,-Math.PI/2,Math.PI/2);
      c.quadraticCurveTo(-14,radius,-tail,Math.sin(t*25+i)*4);
      c.quadraticCurveTo(-12,-radius,0,-radius);c.fill();
    }
    for(const dir of [-1,1]){
      const u=(t*4+.17*id+dir*.21+1)%1;
      c.fillStyle=(p?p[2]:"#ffbf48");c.fillRect(-u*41,dir*(7+u*5),4-3*u,2);
    }
    c.restore();return;
  }
  if(slot==="buck"){
    line(c,(p?p[2]+"aa":"#00e67caa"),6,x-19*Math.cos(a),y-19*Math.sin(a),x,y);
    line(c,(p?p[3]:"#a9ffd8"),3,x-8*Math.cos(a),y-8*Math.sin(a),x,y);
    return;
  }
  if(muzzle)line(c,color+"94",2,muzzle.x,muzzle.y,x,y);
  if(key==="wick"&&slot==="e"&&source){
    source.chainSeen=g.time;
    return soulChain(c,source.glaive?.at===g.time?source.glaive:source,x,y,t,false,p);
  }
  if(key==="jarl"&&(slot==="a"||slot==="r")){
    const origin=source?.launches?.find(m=>m.id===id)?.origin||source;
    const distance=origin?Math.hypot(x-origin.x,y-origin.y):235;
    if(slot==="r")return shotWake(c,x,y,a,t+id,true,distance,g.calm);
    c.save();c.translate(x,y);c.scale(.5,.5);
    shotWake(c,0,0,a,t+id,false,distance,g.calm);
    c.restore();return;
  }
  c.save();c.translate(x,y);c.rotate(a);
  if(key==="wick"){
    const heavy=slot==="r",size=heavy?1.32:.89;
    c.scale(size,size);
    glow(c,0,0,24,(p?p[2]+"aa":"#02fa85aa"));
    line(c,(p?p[1]+"ac":"#00d572ac"),8,-31,0,2,0);
    line(c,(p?p[2]:"#42ffaf"),2,-26,0,8,0);
    c.beginPath();c.moveTo(-15,-9);c.quadraticCurveTo(6,-7,11,0);
    c.quadraticCurveTo(6,7,-15,9);c.quadraticCurveTo(4,0,-15,-9);
    c.fillStyle=(p?p[3]:"#e6fff1");c.fill();
    c.strokeStyle=(p?p[2]:"#19ff8a");c.lineWidth=1.6;c.stroke();
    c.restore();return;
  }
  if(missile(c,slot,color,t,r)){c.restore();return}
  if(special){
    roundArt(c,key,slot==="arc",t,id);
    c.restore();return;
  }
  if(key==="jet"&&slot==="a"){
    line(c,"#4fff167a",6,-46,0,0,0);
    shuriken(c,t+id,.86);c.restore();return;
  }
  const skin=crew[key]?.fleet;
  if(skin!=null){
    const length=slot==="shell"?16:32+skin%7*3;
    line(c,color+"76",4,-length,0,0,0);
    c.save();c.rotate(t*(4+skin%6));
    for(let k=0;k<3+skin%4;k++){
      c.rotate(tau/(3+skin%4));line(c,color,2,0,0,r+2,0,r,3);
    }
    c.restore();
  }
  if(slot==="sonic"){
    glow(c,0,0,40,"#f351ffbc");
    for(let i=0;i<4;i++)oval(c,-i*10,0,5,16-i*2,"#fc94ff33",i?"#ea73ff":"#fff");
    c.restore();return;
  }
  if(slot==="shell"){
    drawBullet(c,{x:0,y:0,vx:speed,vy:0,weapon:slot,r,color,life:t});
    c.restore();return;
  }
  if(slot==="blade"){
    c.scale(.55,.55);
    drawEnergy(c,{weapon:"blade",x:0,y:0,vx:1,vy:0,life:1});
    c.restore();return;
  }
  glow(c,0,0,Math.min(86,r*4),color+"76");
  if(slot==="r"){
    drawBullet(c,{x:0,y:0,vx:speed,vy:0,weapon:"sniper",color:crew[key]?.body||color,life:t,r});
  }else if(slot==="arc"){
    drawEnergy(c,{x:0,y:0,vx:speed,vy:0,weapon:"arc",life:t});
  }else if(key==="brine"){
    c.rotate(t*6);for(let i=0;i<6;i++){c.rotate(tau/6);line(c,color,3,0,0,13,0,9,4)}
  }else if(key==="dredge"){
    oval(c,0,0,10,10,"#281b24",color);line(c,"#ffd450",3,-7,0,-18,4,-28,-2);
  }else if(key==="pearl"){
    line(c,"#978aff99",5,-56,0,0,0);
    line(c,"#bdfaff",3,-7,-6,-7,6);
    line(c,"#fff6ff",3,-6,-3,16,0,-6,3,-6,-3);
  }else{
    const length=key==="rook"?26:key==="pearl"?86:50;
    const tail=c.createLinearGradient(-length,0,0,0);
    tail.addColorStop(0,color+"00");tail.addColorStop(1,color);
    c.fillStyle=tail;c.beginPath();c.moveTo(-length,0);c.lineTo(0,r*.72);c.lineTo(0,-r*.72);c.fill();
    oval(c,0,0,r,r*.75,key==="hex"?"#511475":"#fff7cf",owner===g.netId?color:"#ff8657");
    if(key==="hex"){c.rotate(t*7);skull(c,0,0,r*.037)}

  }
  c.restore();
}
// Compose hand effects after actors to use this frame's projected sockets.
export function weaponArt(c,g){
  const t=g.calm?0:g.time;
  if(g.battle&&g.matter?.waves){
    connectUndertow(g);
    drawEffects(c,g.matter.grips,g);
  }
  for(const f of g.fighters){
    if(f.respawn||f.hero?.hidden&&!f.isPlayer)continue;
    if(f.stormImpactAt!=null)stormImpact(c,f.x,f.y,g.time-f.stormImpactAt,g.calm);
    if(f.hero?.shade)spectralPistols(c,f,g.time,g.calm);
    if(f.hero?.wrath&&f.look.key!=="ember"&&!elementArt[f.look.key]){
      const left=f.hero.wrath-Math.min(.08,Math.max(0,g.time-f.heroAt));
      stormBeam(c,f,g.time,beamLive-left,g.calm,true);
    }
    if(f.look.key!=="wick")continue;
    const tip=f.glaive?.at===g.time?f.glaive:null;
    const p=legendary(f.skin)?.palette;
    if(f.grapple)soulChain(c,tip||f,f.grapple.x,f.grapple.y,t,false,p);
    if(!tip)continue;
    for(const launch of f.launches||[]){
      const age=g.time-launch.at;
      if(age<0||age>.245)continue;
      const q=launch.slot==="q",heavy=launch.slot==="r";
      const u=Math.max(0,(age-.045)/.2);
      const flash=Math.min(1,age/.045)*(1-u)**2;
      const size=heavy?1.32:q?1.14:.84;
      c.save();c.translate(tip.x,tip.y);c.rotate(launch.a);c.scale(size,size);
      c.globalCompositeOperation="lighter";
      c.globalAlpha*=flash*(g.calm?.35:.85);
      glow(c,0,0,47,(p?p[2]+"cc":"#00ef7ecc"));
      c.fillStyle=(p?p[3]:"#bcffd7");c.beginPath();
      c.moveTo(-10,0);c.lineTo(-2,-4);c.lineTo(1,-13);c.lineTo(4,-3);
      c.lineTo(24,0);c.lineTo(4,3);c.lineTo(1,13);c.lineTo(-2,4);c.fill();
      if(!g.calm){
        const radius=7+u*34;
        c.strokeStyle=(p?p[2]:"#1aff97");c.lineWidth=2;
        c.beginPath();c.ellipse(6,0,radius*.35,radius,0,0,tau);c.stroke();
        for(let i=0;i<7;i++){
          const a=(i-3)*(q?.19:.115),d=(16+u*52)*(i%2?.59:1);
          line(c,(p?p[3]:"#6effbb"),1.7,d*Math.cos(a),d*Math.sin(a),(d+8)*Math.cos(a),(d+8)*Math.sin(a));
        }
      }
      c.restore();
    }
  }
  for(const [caster,x,y] of g.wickLinks||[]){
    const f=g.fighters.find(q=>q.id===caster);
    if(!f)continue;
    f.chainSeen=g.time;
    soulChain(c,f.glaive?.at===g.time?f.glaive:f,x,y,t,true,legendary(f.skin)?.palette);
  }
  const scatter=g.elements&&drawEffects(c,g.elements.volleys,g);
  for(const s of g.battle?.shots||[])if(s[2]==="wick"&&!(scatter&&s[3]==="buck"))shot(c,s,g,t);
}

function onDeck(view,x,y,pad){
  return !view||Math.abs(x-view.camX)<=view.halfW+pad&&Math.abs(y-view.camY)<=view.halfH+pad;
}

// A double wave at the feet, a rising fan of light, then a short title
// above the nameplate. Keep the centre clear for the character silhouette.
function levelRise(c,f,age,calm,maxLevel){
  const fade=Math.min(1,(2.1-age)*2.5),local=f.isPlayer;
  c.save();c.translate(f.x,f.y);
  if(!calm&&age<1.65){
    c.globalCompositeOperation="lighter";
    const strength=(local?1:.54)*Math.min(1,(1.65-age)*1.5);
    c.globalAlpha=strength;
    glow(c,0,0,100,"#ff9b2b87");
    if(local){
      // An aqua crest lifts through the gold burst, clearing the centre
      // and the health plate before the level number settles.
      for(let j=0;j<3;j++){
        const u=(age-j*.095)/.67;
        if(u<=0||u>=1)continue;
        const radius=40+70*u,y=9-94*(1-(1-u)**2);
        c.globalAlpha=Math.sin(Math.PI*u)*(1-.18*j);
        for(const sign of [-1,1]){
          const x=sign*radius;
          line(c,"#18d4cd",5,x-sign*12,y+27,x,y,x+sign*20,y+13);
          line(c,"#fff9b7",2,x-sign*12,y+27,x,y,x+sign*20,y+13);
          sparkle(c,x,y,7);
        }
      }
      c.globalAlpha=Math.max(0,1-age*3);
      glow(c,0,-13,149,"#ffde88aa");
    }
    for(const delay of [0,.19]){
      const u=(age-delay)/.88;
      if(u<0||u>=1)continue;
      c.globalAlpha=(1-u)*strength;c.lineWidth=3.5-u*2;
      const r=28+105*(1-(1-u)**3);
      oval(c,0,4,r,r*.44,"#0000","#ffcd52");
      oval(c,0,4,r-7,(r-7)*.44,"#0000","#ffecb2");
    }
    const beam=c.createLinearGradient(0,0,0,-210);
    beam.addColorStop(0,"#ffaf2b8a");beam.addColorStop(.4,"#ffe98244");beam.addColorStop(1,"#ffdd5100");
    c.fillStyle=beam;
    for(let i=0;i<14;i++){
      const a=i*2.4+age*2,x=Math.cos(a)*49;
      c.globalAlpha=strength*(.33+.65*Math.abs(x)/49);
      c.beginPath();c.moveTo(x-6,5);c.lineTo(x*1.55-9,-208);
      c.lineTo(x*1.55+9,-208);c.lineTo(x+5,5);c.fill();
    }
    for(let i=0;i<32;i++){
      const u=(age-(i%8)*.076)/1.07;
      if(u<=0||u>=1)continue;
      const a=i*2.4+u*3.1,r=36+34*u;
      const x=r*Math.cos(a),y=r*.4*Math.sin(a)-u*(138+54*Math.sin(i));
      const size=2+5*Math.sin(Math.PI*u)**2;
      c.globalAlpha=strength*Math.sin(Math.PI*u);
      line(c,"#ffb83b",2,x,y,x,y+size*2);
      line(c,"#fff9cf",1.7,x-size*.62,y,x+size*.62,y);
      line(c,"#fff9cf",1.7,x,y-size,x,y+size);
    }
    c.globalCompositeOperation="source-over";
  }
  if(local){
    c.globalAlpha=fade;
    c.translate(0,calm?-226:-215-18*Math.min(1,age*2.8));
    const pop=calm?1:1+.16*Math.sin(Math.min(1,age/.37)*Math.PI);
    c.scale(pop,pop);
    const title=f.level===maxLevel?"MAX LEVEL":"LEVEL UP";
    const band=c.createLinearGradient(-156,0,156,0);
    for(const [k,col] of [[0,"#03121c00"],[.22,"#03202bf5"],[.78,"#03202bf5"],[1,"#03121c00"]])band.addColorStop(k,col);
    c.fillStyle=band;c.fillRect(-156,-20,312,40);
    const gold=c.createLinearGradient(0,-14,0,14);
    gold.addColorStop(0,"#fffad9");gold.addColorStop(.48,"#ffec9b");gold.addColorStop(1,"#e99729");
    c.font="bold 24px Georgia,serif";c.textAlign="center";c.textBaseline="middle";
    c.lineWidth=4;c.strokeStyle="#251106";c.strokeText(title,-23,1,145);
    c.fillStyle=gold;c.fillText(title,-23,1,145);
    c.save();c.translate(80,0);c.rotate(Math.PI/4);
    c.fillStyle="#23130c";c.fillRect(-22,-22,44,44);
    c.fillStyle=gold;c.fillRect(-20,-20,40,40);
    c.fillStyle="#033941";c.fillRect(-17,-17,34,34);c.restore();
    c.font="bold 27px Georgia,serif";c.fillStyle="#fff6ca";c.fillText(f.level,80,1,33);
    for(const d of [-1,1]){
      line(c,"#ebbc6a",1.3,-123,19*d,50,19*d);
      sparkle(c,-122,19*d,4);
      if(!calm)sparkle(c,80+25*d,0,5+3*Math.sin(age*7));
    }
  }
  c.restore();
}

export function battleArt(c,g,view,plates=null){
  (g.wickLinks??=[]).length=0;
  const b=g.battle;if(!b)return;
  if(g.matter?.at!==g.time)prepareBattle(g,view);
  const t=g.calm?0:g.time;
  for(const f of g.fighters){
    if(f.look.key==="rift"&&!f.respawn&&onDeck(view,f.x,f.y,290))bloodWake(c,f,g.time,g.calm);
    if(f.dodgeT>0&&!g.calm&&!f.respawn&&abyssHero(f.look.key)&&onDeck(view,f.x,f.y,150))abyssDodge(c,f,g.time);
  }
  magicArt(c,g,t);
  abyssFields(c,g,view,onDeck);
  abyssEnds(c,g,view,onDeck);
  for(const f of g.fighters){
    if(f.look.key==="rift"&&!g.calm&&!f.respawn)ghostWake(c,f,g.time);
    const blaze=f.look.key==="ember";
    const p=blaze&&legendary(f.skin)?.palette;
    if(f.look.key!=="ember"&&f.look.key!=="jet"&&!f.embers?.length)continue;
    const trail=f.embers??=[];
    while(trail.length&&g.time-trail[0].born>.67)trail.shift();
    const last=trail.at(-1);
    if((f.look.key==="ember"||f.look.key==="jet")&&!f.respawn&&f.hero?.storm>0&&(!last||g.time-last.born>.025))
      trail.push({x:f.x,y:f.y+(blaze?30:18),born:g.time});
    c.save();
    let previous;
    for(const {x,y,born} of trail){
      const size=Math.max(0,1-(g.time-born)/.67);
      c.globalAlpha=size*.8;
      if(f.look.key==="rift"){
        if(!g.calm&&size>0&&f.skin!=="eclipse_fang")hellfire(c,x,y,size,t,born);
        continue;
      }
      if(blaze){
        glow(c,x,y,27*size,(p?p[2]+"af":"#ff4800af"));
        const sway=Math.sin(t*16+born*30)*6;
        for(let i=0;i<3;i++){
          const w=(13-i*4)*size,h=(30-7*i+sway)*size;
          c.fillStyle=[(p?p[1]:"#ef3209"),(p?p[2]:"#ff9205"),(p?p[3]:"#fff48a")][i];
          c.beginPath();c.moveTo(x-w,y);
          c.quadraticCurveTo(x-w*.7,y-h*.52,x+sway,y-h);
          c.bezierCurveTo(x+w*.4,y-h*.35,x+w*2,y+5,x,y+3);
          c.fill();
        }
        c.fillStyle=p?p[3]:"#ffd859";c.fillRect(x+12*Math.sin(born*80),y-44*(1-size),2,3);
        continue;
      }
      if(previous&&Math.hypot(previous.x-x,previous.y-y)<50){
        for(const d of [-1,1]){
          line(c,"#32ff7477",8*size,previous.x+d*6,previous.y,x+d*6,y);
          line(c,"#bcff8f",2*size,previous.x+d*6,previous.y,x+d*6,y);
        }
      }
      previous={x,y};
      glow(c,x,y,21*size,"#32ff696b");
      const bolt=10*Math.sin(x*5+t*32);
      line(c,"#aaffaf",size,x,y,x+bolt,y-6,x+bolt*.4,y-10);
      for(const d of [-1,1]){
        const h=size*(17+7*Math.sin(t*23+x*d));
        line(c,"#48ff55",6*size,x+d*6,y,x+d*8,y-h*.6,x+d*4,y-h);
        line(c,"#caff88",3*size,x+d*6,y,x+d*8,y-h*.6);
      }
    }
    c.restore();
  }
  let nearest=360;
  for(const [x,y,remaining] of b.xpWait||[]){
    const left=Math.max(0,remaining-Math.max(0,g.time-(g.battleAt??g.time)));
    c.save();c.translate(x,y);
    if(left<1){
      glow(c,0,0,47,"#6afaff67");
      for(let i=0;i<9;i++){
        c.rotate(tau/9);oval(c,0,16+left*21,1.2,2.4,"#adffff");
      }
    }
    oval(c,0,0,15,15,"#08182fc9");
    c.beginPath();c.arc(0,0,15,-Math.PI/2,-Math.PI/2+tau*(1-left/POWER_WAIT));
    c.strokeStyle="#68ffed";c.lineWidth=2;c.stroke();
    c.fillStyle="#fff4b7";c.font="bold 15px Georgia";c.textAlign="center";c.fillText(Math.ceil(left),0,5);
    c.restore();
  }
  for(const [x,y,type,expires] of b.coins){
    // Use the time left in the last snapshot even if the next one is delayed.
    if(type===3&&expires<=Math.max(0,g.time-(g.battleAt??g.time)))continue;
    if(type===2){
      drainCoin(c,x,y,t);
      if(g.player&&g.player.respawn<=0)nearest=Math.min(nearest,Math.hypot(g.player.x-x,g.player.y-y));
      continue;
    }
    if(!type){drawCrystal(c,{x,y,xp:true,kind:expires?"drop":"map",expires},t,g.player?.level||1);continue}
    if(g.port){
      if(g.port.locked||!onDeck(view,x,y,100))continue;
      const island=!g.port.stage,pot=island?(g.trialScene?.islandPot??potionArt()):g.trialScene?.pot;
      c.save();c.translate(x,y);
      oval(c,0,5,39,14,"#120516ba");
      glow(c,0,-12,71,island?"#fa183b70":"#09fa7b73");
      c.strokeStyle=type===3?"#ffdc90":island?"#ff7261":"#6efba8";c.lineWidth=2;
      c.beginPath();c.ellipse(0,3,33,12,0,0,tau);c.stroke();
      const bob=g.calm?0:4*Math.sin(2.6*t+x);
      if(pot)c.drawImage(pot,-42,-78+bob,84,84);
      else{
        oval(c,0,-24+bob,22,22,island?"#c0152a":"#147142");
        line(c,"#fff8df",7,-13,-24+bob,13,-24+bob);
        line(c,"#fff8df",7,0,-37+bob,0,-11+bob);
      }
      c.restore();continue;
    }
    if(g.v2||g.mode==="deck"){
      c.save();c.translate(x,y);glow(c,0,0,40,"#3dff9659");
      c.fillStyle="#0d4436d9";c.strokeStyle="#88fbbb";c.lineWidth=1.6;
      c.beginPath();c.ellipse(0,3,20,14,0,0,2*Math.PI);c.fill();c.stroke();
      c.translate(0,-2+1.6*Math.sin(t*3+x));glow(c,0,0,19,"#38ff94ad");
      line(c,"#a3ffbb",5,-9,0,9,0);line(c,"#a3ffbb",5,0,-8,0,8);
      c.restore();continue;
    }
    glow(c,x,y,50,"#4affa566");c.save();c.translate(x,y+3*Math.sin(t*3));
    c.fillStyle="#125f4d";c.strokeStyle="#ffe5ae";c.lineWidth=2;
    c.beginPath();c.roundRect(-18,-14,36,28,6);c.fill();c.stroke();
    line(c,"#aaffd1",6,-10,0,10,0);line(c,"#aaffd1",6,0,-10,0,10);c.restore();
  }
  if(nearest<360&&g.time>=(g.nextCoinHum??0)){
    g.nextCoinHum=g.time+.48;
    sfx.coinHum(1-nearest/360);
  }
  for(const [x,y,ox,oy,left] of b.barrels||[]){
    const u=Math.max(0,Math.min(1,left/.28));
    c.save();c.translate(x+(ox-x)*u,y+(oy-y)*u-180*u*(1-u));
    glow(c,0,0,40,"#ff672970");c.fillStyle="#8d3122";c.fillRect(-15,-18,30,35);
    for(const dy of [-16,12])line(c,"#ffbf68",4,-16,dy,16,dy);
    oval(c,0,-18,15,5,"#663121","#ffb65c");skull(c,0,0,.62);
    line(c,"#ffd48a",3,0,-18,4,-27,9,-25);glow(c,9,-25,9,"#ffcb61");c.restore();
  }
  for(const [x,y,left] of b.shadows||[]){
    c.save();c.translate(x,y);c.globalAlpha=.55;
    c.strokeStyle="#b9cbff";c.lineWidth=4;c.beginPath();c.arc(0,0,29,-Math.PI/2,Math.PI*left-Math.PI/2);c.stroke();
    c.scale(1.45,1.45);pirateBody(c,crew.pearl,0,0,0,0,null,t*.5);c.restore();
  }
  for(const f of g.fighters){
    if(!f.hero?.scope||f.respawn)continue;
    const mine=f.isPlayer,ready=f.hero.roundCd<=0;
    c.save();c.translate(f.x,f.y);c.rotate(f.angle);
    const tone=mine?"#61f7ff":"#ff8b67";
    const beam=c.createLinearGradient(64,0,1800,0);
    beam.addColorStop(0,tone+"24");beam.addColorStop(.15,tone+"96");beam.addColorStop(1,tone+"28");
    c.globalAlpha=ready?.9:.46;
    c.setLineDash([17,7,3,7]);c.lineDashOffset=-t*38;
    line(c,beam,1.8,66,0,1800,0);
    c.setLineDash([]);
    for(let i=0;i<f.hero.rounds;i++){
      const d=76+15*i;
      line(c,tone,2.4,d,-6,d+6,0,d,6);
    }
    c.restore();
  }
  const fields=drawEffects(c,g.elements.fields,g);
  for(const z of b.zones){
    if(z[1]==="twister"){
      if(!fields&&onDeck(view,z[2],z[3],270))flameFunnel(c,z[2],z[3],z[4],twisterLifetime-z[5],g.calm,legendary(g.fighters.find(f=>f.id===z[0])?.skin)?.palette);
      continue;
    }
    if(z[1]==="blackVortex"||z[1]==="darkfall")continue;
    const fx=z[1]==="thunder"&&elementArt[g.fighters.find(f=>f.id===z[0])?.look.key];
    if(fx){
      const dt=Math.min(.1,Math.max(0,g.time-(g.battleAt??g.time)));
      if(onDeck(view,z[2],z[3],z[4]+50))fx.ground(c,z[2],z[3],z[4],Math.min(-.001,dt-z[5]),t,z[0]!==g.netId,g.calm);
      continue;
    }
    if((z[1]==="thunder"||z[1]==="cinderfall")&&(fields||!onDeck(view,z[2],z[3],z[4]+50)))continue;
    if(z[1]==="prison"){
      if(view&&(Math.abs(z[2]-view.camX)>view.halfW+z[4]+50||Math.abs(z[3]-view.camY)>view.halfH+z[6]+145))continue;
      const owner=g.fighters.find(f=>f.id===z[0]);
      const enemy=g.place!=="hub"&&z[0]!==g.netId&&!(owner?.team&&owner.team===g.player?.team);
      soulPrison(c,z,enemy,Math.min(.1,Math.max(0,g.time-(g.battleAt??g.time))),t,g.calm,legendary(owner?.skin)?.palette);
      continue;
    }
    if(z[1]==="undertow"||z[1].startsWith("rift_"))continue;
    if(z[1]!=="sigil"){zone(c,z,g.netId,t,Math.min(.1,Math.max(0,g.time-(g.battleAt??g.time))),g.calm,
      z[1]==="cinderfall"?legendary(g.fighters.find(f=>f.id===z[0])?.skin)?.palette:null);continue}
    const [id,,x,y,,left,key,a,delay]=z;
    const age=Math.max(0,g.time-(g.battleAt??g.time));
    sigil(c,key,x,y,a,id===g.netId?legendary(g.player?.skin)?.accent??kits[key].color:"#ff826c",Math.min(1,1-(left-age)/delay));
  }
  drawShadows(c,g);
  if(!drawEffects(c,g.matter.waves,g))fallbackUndertow(c,g.matter.waves);
  riftAuras(c,g,view);
  monkGround(c,g,view);
  // Ground fractures and loose chain links go beneath practice actors too.
  for(const m of g.heroFX||[]){
    const age=g.time-m.start;
    if(age<0||age>=.59)continue;
    const fx=m.kind==="thunder"&&elementArt[g.fighters.find(f=>f.id===m.id)?.look.key];
    if(fx){
      if(onDeck(view,m.x,m.y,350))fx.ground(c,m.x,m.y,m.r||128,age,t,false,g.calm);
      continue;
    }
    if(!fields&&m.kind==="thunder"&&onDeck(view,m.x,m.y,560))thunderHit(c,m,age,g.calm);
    else if(!fields&&m.kind==="cinderfall"&&onDeck(view,m.x,m.y,250))cinderHit(c,m,age,g.calm,legendary(g.fighters.find(f=>f.id===m.id)?.skin)?.palette);
    else if(m.kind==="riftHit")fissure(c,m,age,g.calm);
    else if(m.kind==="chainBreak")brokenChain(c,m.x,m.y,age,legendary(g.fighters.find(f=>f.id===m.id)?.skin)?.palette);
  }
  // Run the long discharge under bodies and nameplates. Only the two
  // short hand-to-focus connections need the post-character pass.
  const rays=drawEffects(c,g.elements.rays,g);
  for(const f of g.fighters){
    if(!fields&&f.breath&&f.look.key==="ember"){
      const age=g.time-f.breath.start;
      if(age>=breathDuration)f.breath=null;
      else if(!view||(Math.abs(f.breath.x-view.camX)<view.halfW+360&&Math.abs(f.breath.y-view.camY)<view.halfH+360)){
        dragonBreath(c,f.breath,age,g.calm,legendary(f.skin)?.palette);
      }
    }
    if(!f.hero?.wrath||f.respawn||!onDeck(view,f.x,f.y,f.hero.beamLength+90))continue;
    const left=f.hero.wrath-Math.min(.08,Math.max(0,g.time-f.heroAt));
    if(f.look.key==="ember")infernoBeam(c,f,g.time,beamLive-left,g.calm);
    else if(elementArt[f.look.key])elementArt[f.look.key].beam(c,f,t,beamLive-left,g.calm);
    else if(!rays||left>beamLive)stormBeam(c,f,g.time,beamLive-left,g.calm,false);
  }
  // Keep the tall funnel behind training actors and nameplates, just as in PvP.
  const lances=drawEffects(c,g.elements.lances,g);
  for(const s of b.shots){
    if((elementArt[s[2]]&&!abyssHero(s[2])||s[2]==="jarl"&&!(lances&&s[3]==="r"))&&onDeck(view,s[4],s[5],270))shot(c,s,g,t);
  }
  const visiblePirates=[];
  for(const u of b.units){
    if(u.length>12){
      if(u[8])g.wickLinks.push([u[8],u[2],u[3]]);
      if(onDeck(view,u[2],u[3],u[7]?500:250))visiblePirates.push(u);
    }else if(!view||u[8]||(Math.abs(u[2]-view.camX)<view.halfW+180&&Math.abs(u[3]-view.camY)<view.halfH+180)){
      // Preserve chains that cross the camera. Skip offscreen practice rigs.
      unit(c,u,t,g,plates);
    }
  }
  // Sort just the visible pirates by their feet, never the network snapshot.
  visiblePirates.sort((a,b)=>a[3]-b[3]);
  if(g.model){
    g.model.drawMonsters=base=>{
      prepareCrew(base,g,b.units,visiblePirates);
      for(const u of visiblePirates){
        const f=g.harborActors.get(u[0]);
        base.save();g.model.projectActor(base,f);
        inhabitant(base,u,t,g);base.restore();
      }
    };
  }else{
    if(g.port)prepareCrew(c,g,b.units,visiblePirates);
    for(const u of visiblePirates)inhabitant(c,u,t,g);
  }
  const veil=drawVeil(c,g,view);
  const fangs=g.fangWaves??=[];
  fangs.length=0;
  for(const s of b.shots){
    if(s[2]==="rift"&&s[3]==="shockwave"||s[2]==="monk"&&s[3]==="jadePalm"){
      if(onDeck(view,s[4],s[5],290)){
        const wave=positionShot(s,g);
        if(wave)fangs.push(wave);
      }
    }else if(!(lances&&s[2]==="ember"&&s[3]==="r")&&!(veil&&s[2]==="rogue")&&s[2]!=="wick"&&!stormMage(s[2])&&!isMatter(s))shot(c,s,g,t);
  }
  if(fangs.length)drawFangWaves(c,fangs,g,t);
  drawMatter(c,g);
  c.save();c.textAlign="center";c.font="bold 16px sans-serif";
  const maxLevel=g.port?.carriedBank?campaign.maelstrom.maxLevel:15;
  for(const f of g.fighters){
    if(f.hero?.caught)g.wickLinks.push([f.hero.caught,f.x,f.y]);
    const age=g.time-f.ascend;
    if(age>=0&&age<2.1&&!f.down&&!(f.respawn>0)){
      levelRise(c,f,age,g.calm,maxLevel);
    }else if(g.time-f.spawnAt>=0&&g.time-f.spawnAt<1.6){
      const age=g.time-f.spawnAt,max=f.level===maxLevel;
      c.save();c.translate(f.x,f.y);c.globalAlpha=1-age/1.6;
      const col=max?"#ffdb68":"#70ffe6";
      for(let j=0;j<(max?18:9);j++){
        const x=38*Math.sin(j*11),y=-((age*120+j*8)%90);
        line(c,col,2,x,y,x,y-14);
      }
      oval(c,0,10,28+age*64,13+age*31,"#0000",col);
      c.restore();
    }
  }
  for(const m of g.heroFX||[]){
    const age=g.time-m.start;
    if(age<0||age>=.59)continue;
    if(m.matter||m.slot==="undertow"||m.kind==="cast"&&m.look==="king"&&(m.slot==="r"||m.slot==="q"))continue;
    if(m.kind==="riftHit"&&m.slot==="a"&&!g.fighters.some(f=>f.id===m.id&&f.skin==="eclipse_fang"))hammerImpact(c,m,age,g.calm);
    if(m.kind==="chainBreak"||m.kind==="riftHit"||m.kind==="thunder"||m.kind==="darkfall"||m.kind==="collapse"||m.kind==="cinderfall")continue;
    const u=age/.42;if(u>=1)continue;
    const f=g.fighters.find(f=>f.id===m.id);
    if(abyssHero(f?.look.key)&&(m.kind==="impact"||m.kind==="void")){
      if(m.kind==="impact")abyssImpact(c,f.look.key,m,age,g.calm,g.detail,f.skin);
      continue;
    }
    if(m.kind==="impact"&&m.slot==="shockwave"&&f?.look.key==="rift"){
      const a=m.a??Math.atan2(m.y-f.y,m.x-f.x);
      fangImpact(c,m.x,m.y,a,age,g.calm);
      if(f.skin==="eclipse_fang")eclipseImpact(c,m,age,g.calm);
      continue;
    }
    if(m.kind==="impact"&&f?.skin==="eclipse_fang"){
      eclipseImpact(c,m,age,g.calm);continue;
    }
    if(elementArt[f?.look.key]&&(m.kind==="impact"||m.kind==="void")){
      elementArt[f.look.key].hit(c,m.x,m.y,age,g.calm);continue;
    }
    if(fields&&m.kind==="void"&&f?.look.key==="jarl")continue;
    if(m.kind==="impact"&&f?.look.key==="jarl")stormImpact(c,m.x,m.y,age,g.calm);
    c.save();c.translate(m.x,m.y);c.globalAlpha=1-u;
    if(m.kind==="sigil"){sigil(c,m.look,0,0,m.a,m.color,u,true)}
    else if(m.kind==="rewind"){
      const age=g.time-m.start,fade=Math.max(0,1-age/.26);
      const dx=m.tx-m.x,dy=m.ty-m.y;
      const travel=Math.atan2(dy,dx);
      if(fade){
        c.globalAlpha=fade*.6;
        drawCharacter(c,{x:0,y:0,angle:m.a,look:crew.tick,unarmed:true,moving:true,stride:m.n},m.start,null,g.combatZoom);
        c.globalCompositeOperation="lighter";
        c.globalAlpha=fade*.78;
        for(let i=0;i<18;i++){
          const u=(i*.618+age*2)%1,spread=16*Math.sin(i*17+age*42);
          const x=dx*u-spread*Math.sin(travel),y=dy*u+spread*Math.cos(travel);
          line(c,"#41ffdf",1.3,x,y,x+dx*.022+4*Math.sin(i),y+dy*.022,x+dx*.053,y+dy*.053);
          oval(c,x,y,1.6,1.6,"#d1ffff");
        }
        c.strokeStyle="#42ffec";c.lineWidth=1.2;
        c.beginPath();c.arc(0,0,24+age*29,-age*16,5-age*16);c.stroke();
        for(let i=0;i<12;i++){
          const a=i*tau/12-age*4;
          line(c,"#9afffa",1,20*Math.cos(a),20*Math.sin(a),24*Math.cos(a),24*Math.sin(a));
        }
        if(age<.095){
          const k=1-age/.095;
          for(let j=1;j<=7;j++){
            c.save();c.translate(dx*j/8,dy*j/8);
            c.globalAlpha=k*.13;c.scale(1.54,1.54);
            pirateBody(c,crew.tick,0,0,0,t,null,m.a);
            c.restore();
          }
          c.globalAlpha=k*.8;
          for(let i=-2;i<=2;i++){
            const x=i*7*Math.sin(travel),y=-i*7*Math.cos(travel);
            line(c,i?"#59ffe2":"#fff7cd",i?1.4:3,x,y,x+dx,y+dy);
          }
          glow(c,dx,dy,40,"#42ffdaa6");
        }
      }
    }else if(m.kind==="splinters"){
      for(let j=0;j<13;j++){
        c.save();c.rotate(j*2.4);c.translate((22+j%5*10)*Math.sqrt(u),0);
        c.rotate(j+u*5);c.fillStyle=j%2?"#a55b2a":"#edb974";
        c.fillRect(-6,-1,8+j%5,2+j%2);c.fillStyle="#653825";c.fillRect(-6,1,9,1);
        c.restore();
      }
    }else if(m.kind==="drain"&&f)drainCoin(c,(f.x-m.x)*u,(f.y-m.y)*u-28*Math.sin(u*Math.PI),t);
    else if(m.kind==="coin"&&g.port&&f){
      c.translate((f.x-m.x)*u,(f.y-m.y)*u-84*u);
      glow(c,0,0,55,"#09fa7b8c");
      if(!g.port.stage&&m.gain){
        c.font="bold 23px Georgia";c.textAlign="center";
        c.lineWidth=4;c.strokeStyle="#071812";c.fillStyle="#ceffcf";
        c.strokeText("+"+m.gain,0,0);c.fillText("+"+m.gain,0,0);
      }else{
        line(c,"#ceffcf",7,-13,0,13,0);line(c,"#ceffcf",7,0,-13,0,13);
      }
    }
    else if((m.kind==="pickup"||m.kind==="coin")&&f)coin(c,(f.x-m.x)*u,(f.y-m.y)*u-28*Math.sin(u*Math.PI),t);
    else if(m.kind==="sonic"){
      for(let j=0;j<3;j++){
        const radius=m.r*Math.min(1,Math.sqrt(u)*(1-j*.16));
        oval(c,0,0,radius,radius,"#f759ff13",j?"#ff8bff":"white");
      }
    }
    else if(m.kind==="cast"){
      if(m.slot!=="a")glow(c,0,0,84,m.color+"a0");
      if(m.slot==="e"&&m.look!=="hex"&&m.look!=="riptide"){
        c.rotate(m.a);
        for(const d of [-1,1])line(c,m.color,4,0,d*20,48,d*30,82,d*8);
      }
    }else if(m.kind!=="impact"){
      const r=(m.r||43)*Math.sqrt(u);
      glow(c,0,0,r+1,m.color+"88");
      for(let j=0;j<10;j++){c.rotate(tau/10);line(c,m.color,3,r*.4,0,r,5,r*.86,9)}
    }
    c.restore();
  }
  c.restore();
}
