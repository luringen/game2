import {dizzyStars} from "./dragon-breath.js";
import {paint,crewFallbackReady,castShadow} from "./harbor-sprites.js";
import {crewPose,newCrewActor} from "./harbor-motion.js";
import {tideLook,tideBatch,drawTide} from "./tidebound.js";
import {muzzle} from "./gillblaster.js";
import {actorLight} from "./harbor-terrain.js";
import {campaign} from "./campaign-rules.js";
import {stunBadge,stunLeft} from "./stun-badge.js";
import {healthPlate} from "./campaign-feedback.js";
import {lastHit} from "./harbor-light.js";
import {sfx} from "./audio.js";

const {effects}=campaign;
const palettes=[
  ["#ac73ed","#fae1ff"],["#31d49c","#a6ffe4"],
  ["#e85242","#ffcd7c"],["#439deb","#ace7ff"]
];
// Target body height and rendered height within the padded 190 px cell.
const pirates={swabbie:[94,103],raider:[95,97],gunner:[94,103],captain:[112,108],warden:[148,114]};

function sprite(c,f,index,height,flip=f.flip){
  if(f.tile)return drawTide(c,f,height);
  const span=height*190/pirates[f.role][1];
  // The foot pivot is 49 px above the bottom of the untrimmed cell.
  paint(c,f.role,index,0,height*.2+span*48/190,span,span,flip);
}

function transition(c,f,index,height,old,weight){
  if(weight>=.99||old==null)return sprite(c,f,index,height);
  if(weight<=.01)return sprite(c,f,old,height);
  const alpha=c.globalAlpha;
  // Source-over already attenuates the earlier pose. Hold its opaque
  // centre to avoid a dip in brightness on every half-step.
  c.globalAlpha=alpha*(1-weight**4);
  sprite(c,f,old,height);
  c.globalAlpha=alpha*(1-(1-weight)**2);
  sprite(c,f,index,height);
  c.globalAlpha=alpha;
}

// Short directional fragments, driven by confirmed damage and stable actor
// phases. Never spawn particles from a predicted overlap with a projectile.
function sparks(c,f,u,color){
  if(u>=1||u<0)return;
  c.save();
  c.globalCompositeOperation="lighter";
  c.globalAlpha*=(1-u)**1.4;
  c.translate(0,-26);
  const count=effects.sparks+(f.heavy?4:0);
  for(let i=0;i<count;i++){
    const spread=Math.sin(f.seed*8+2.4*i);
    const a=(f.hitAngle??0)+spread*1.12+(i%4?0:Math.PI);
    const r=(28+4*i)*(1-(1-u)**2);
    const dx=Math.cos(a),dy=Math.sin(a);
    const x=dx*r,y=dy*r*.8+27*u*u;
    c.strokeStyle=i%3?color:"#fff6c2";c.lineWidth=(i%2+1)*1.6;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*9,y+dy*8);c.stroke();
  }
  c.restore();
}

function paintGlow(c,radius,tint,tail){
  const light=c.createRadialGradient(0,0,1,0,0,radius);
  light.addColorStop(0,tint);light.addColorStop(1,"transparent");
  c.globalAlpha*=.38;c.fillStyle=light;
  c.fillRect(-radius,-radius,2*radius,2*radius);
  if(tail){
    const wake=c.createLinearGradient(-tail,0,0,0);
    wake.addColorStop(0,"transparent");wake.addColorStop(1,tint);
    c.fillStyle=wake;c.fillRect(-tail,-2,tail,4);
  }
}

// Bake the falloff at three samples per world unit. Rotation, position and
// additive blending still follow the live projectile, including the gale.
const glows=new Map();
export function shotGlow(c,{x,y,a,r,color:tint,source,speed}){
  const radius=Math.min(63,31+r),tail=source?0:Math.min(42,(speed??0)*.08);
  const key=tint+"/"+radius+"/"+tail;
  let glow=glows.get(key);
  if(!glow){
    const tile=document.createElement("canvas"),half=Math.ceil(Math.max(radius,tail))+1;
    tile.width=tile.height=6*half;
    const pen=tile.getContext("2d",{willReadFrequently:true});
    pen.setTransform(3,0,0,3,3*half,3*half);
    pen.globalCompositeOperation="lighter";
    paintGlow(pen,radius,tint,tail);
    if(glows.size>=16)glows.delete(glows.keys().next().value);
    glow={tile,half};
    glows.set(key,glow);
  }
  const {tile,half}=glow;
  c.save();
  c.translate(x,y);c.rotate(a);
  c.globalCompositeOperation="lighter";
  c.drawImage(tile,-half,-half,half*2,half*2);
  c.restore();
}

// Dead units disappear from the simulation immediately. Only retain a short,
// non-interactive visual tail for pirates seen before the lethal hit.
export function prepareCrew(c,g,units,visible){
  const actors=g.harborActors??=new Map();
  if(g.port.stage){actors.clear();return}
  if(g.crewSnapshot!==units){
    g.crewSnapshot=units;
    const alive=new Set(units.map(u=>u[0]));
    for(const [id,f] of actors){
      if(!alive.has(id))f.fell??=f.lethalAt??g.time;
      else if(f.fell!=null||g.time-f.at>.35)actors.delete(id);
    }
  }
  const batch=[];
  for(const u of visible){
    const [id,role]=u;
    let f=actors.get(id);
    if(!f||g.time-f.at>.35||f.role!==role){
      actors.set(id,f=newCrewActor(u,g.time));
      f.skin=tideLook(id,role,g.layout[7].camps);
    }
    const tier=g.layout[7].leaders?.[id];
    f.height=f.skin.clan?(role==="gunner"?101:121*.8):
      pirates[role][0]*(tier==="boss"?1.25:tier==="elite"?1.12:1);
    crewPose(f,u,g.time,g.battleAt??g.time,g.calm,g.battle.disoriented?.includes(id));
    f.air=u[11];
    f.light=actorLight(g,f);
    batch.push(f);
  }
  for(const f of actors.values())if(f.fell!=null)batch.push(f);
  tideBatch(batch,g);
  for(const [id,f] of actors){
    if(f.fell==null)continue;
    const age=Math.max(0,g.time-Math.max(f.fell,f.holdUntil??0))/effects.death;
    if(age>=1||g.calm){actors.delete(id);continue}
    c.save();g.model?.projectActor(c,f);c.translate(f.x,f.y);
    c.globalAlpha*=Math.min(1,(1-age)*2);
    if(f.tile){
      c.save();c.globalAlpha*=.5*(1-age);
      drawTide(c,f,f.height,true);
      c.restore();
    }
    const start=f.holdUntil>=f.fell?f.heldFrame:f.frame;
    c.save();
    // Keep the live sprite's sampling path across the lethal hit.
    c.imageSmoothingQuality="medium";
    if(g.time-f.hurt<effects.flash)c.filter="brightness(1.28)";
    if(f.tile)drawTide(c,f,f.height);
    else transition(c,f,f.view*48+40+Math.floor(age*8),f.height,start,age*8);
    c.restore();
    if(g.detail&&g.time-f.hurt<.5){
      c.translate(0,-29);
      lastHit(c,g.time-f.fell,f.hitAngle??f.angle);
    }
    c.restore();
  }
}

function ghostWake(c,f,t,size){
  c.save();
  c.scale(size,size);
  const x=-Math.cos(f.angle)*Math.min(16,f.speed*.13);
  const light=c.createRadialGradient(0,0,0,0,0,34);
  light.addColorStop(0,"#27ffca72");light.addColorStop(1,"#08bfb600");
  c.fillStyle=light;c.fillRect(-34,-34,68,68);
  for(let i=0;i<5;i++){
    const u=(t*.77+i*.2+f.seed)%1;
    const offset=Math.sin(t*3+i*8)*14;
    c.globalAlpha=.48*Math.sin(u*Math.PI);
    c.strokeStyle=i%2?"#82ffed":"#0ffcd8";
    c.lineWidth=2.8*(1-u);
    c.beginPath();c.moveTo(offset*.5,4);
    c.quadraticCurveTo(x-offset,23*u,offset+x*u,4+20*u);
    c.stroke();
  }
  c.restore();
}

// One arrow silhouette for both the nocked pose and the server projectile.
export function watchArrow(c,x,y,angle,length,clan){
  c.save();c.translate(x,y);c.rotate(angle);
  const tint=clan==="jade"?"#66ffbf":clan==="ember"?"#ff7848":clan==="amethyst"?"#df91ff":"#9de9ff";
  c.lineCap="round";
  c.beginPath();c.moveTo(-length,0);c.lineTo(-2,0);
  c.strokeStyle="#081224";c.lineWidth=3.4;c.stroke();
  c.strokeStyle="#fede96";c.lineWidth=1.5;c.stroke();
  c.beginPath();c.moveTo(4,0);c.lineTo(-8,-4);c.lineTo(-6,0);c.lineTo(-8,4);
  for(const d of [-1,1]){
    c.moveTo(-length,0);c.lineTo(-length-3,d*3);c.lineTo(5-length,d*3);c.lineTo(9-length,0);
  }
  c.fillStyle=tint;c.fill();
  c.restore();
}

export function attackLight(c,f,gun,size){
  const u=f.strike/.18;
  if(u>=1)return;
  c.save();
  const barrel=gun&&f.tile&&f.muzzle;
  if(barrel){
    const [x,y]=muzzle(f);
    c.translate(x*f.height,y*f.height);
  }else c.translate(0,-14*size);
  c.rotate(f.angle);
  if(barrel)c.translate(-25,0);
  c.globalAlpha*=1-u;
  c.globalCompositeOperation="lighter";
  if(gun){
    const r=(21+u*24)*size;
    const flash=c.createRadialGradient(25,0,0,25,0,r);
    flash.addColorStop(0,"#ecfffa");flash.addColorStop(.24,"#43ffc8ae");flash.addColorStop(1,"#08bfc800");
    c.fillStyle=flash;c.fillRect(25-r,-r,2*r,2*r);
    c.fillStyle="#cafff1";
    for(let i=-1;i<=1;i++){
      c.save();c.rotate(.27*i);
      c.beginPath();c.moveTo(24,-3);c.lineTo(24+(i?32:47)*size*(1-u),0);
      c.lineTo(24,3);c.fill();c.restore();
    }
  }else{
    const arc=f.role==="captain"?"#da9cff":"#ffe0a2";
    const tip=-.35+u*1.35;
    c.scale(1,f.flip?-1:1);
    const start=Math.max(-1,tip-1.1);
    const glint=c.createRadialGradient(0,0,45,0,0,76);
    glint.addColorStop(0,arc+"00");glint.addColorStop(.9,arc+"99");glint.addColorStop(1,"#fff9e4");
    c.beginPath();c.arc(0,0,76,start,tip);
    c.arc(0,0,48,tip,start,true);c.closePath();
    c.fillStyle=glint;c.fill();
    c.strokeStyle=arc;c.lineWidth=2.3*(1-u)+.6;
    c.beginPath();c.arc(0,0,76,start,tip);c.stroke();
  }
  c.restore();
}

export function inhabitant(c,unit,t,g){
  if(g.port?.stage)return;
  const [id,role,,,hp,max,a,wind,caught,slow,stun,air,i]=unit;
  const tier=g.layout[7].leaders?.[id],elite=tier==="elite";
  const [mid]=palettes[i],boss=tier==="boss"||role==="warden",gun=boss||role==="gunner";
  const f=g.harborActors.get(id);
  const height=f.height,pixels=pirates[role][1],size=height/96;
  const dizzy=g.battle.disoriented?.includes(id);
  const held=f.holdUntil>g.time&&f.heldFrame!=null;
  const index=held?f.heldFrame:f.frame;
  const span=height*190/pixels;
  c.save();c.translate(f.x,f.y);
  if(g.phaseName==="ready"&&g.port?.phase!=="gate"){
    sprite(c,f,index,height*1.35);c.restore();return;
  }
  if(f.strike>=.36)f.fired=false;
  if(f.strike<.18&&!f.fired&&g.player){
    f.fired=true;
    const distance=Math.hypot(f.x-g.player.x,f.y-g.player.y);
    if(distance<750)sfx.feedback(gun?"launch":"swing",.58*(1-distance/750));
  }
  const light=f.light;
  if(f.tile)drawTide(c,f,height,true);
  else castShadow(c,role,index,0,(light?19:8)*size,span,span,f.flip,light);
  c.save();c.translate(0,15*size);c.scale(32*size,11*size);
  const contact=c.createRadialGradient(0,0,0,0,0,1);
  contact.addColorStop(0,"#040619be");contact.addColorStop(1,"#04061900");
  c.fillStyle=contact;c.fillRect(-1,-1,2,2);c.restore();
  if(wind&&!dizzy&&!stun&&!caught&&!air){
    c.save();c.rotate(a);
    c.strokeStyle="#ffdda5";c.fillStyle="#da202567";c.lineWidth=2;
    if(boss){
      for(const angle of [-.48,-.24,0,.24,.48]){
        c.save();c.rotate(angle);c.fillRect(22,-9,campaign.attacks.salvo.range-22,18);c.fillRect(22,-3,campaign.attacks.salvo.range-22,6);c.restore();
      }
    }else if(gun){
      const charge=1-unit[13]/(1000*campaign.attacks.seeker.windup);
      c.strokeStyle="#59ffe9";c.fillStyle="#086469aa";
      c.beginPath();c.arc(32,0,6+charge*6,0,Math.PI*2);c.fill();c.stroke();
      c.beginPath();c.moveTo(48,-6);c.lineTo(59,0);c.lineTo(48,6);c.stroke();
    }else{
      const {reach,halfAngle}=campaign.attacks.cutlass;
      c.beginPath();c.moveTo(0,0);c.arc(0,0,reach,-halfAngle,halfAngle);c.closePath();c.fill();c.stroke();
    }
    c.restore();
  }
  c.translate(0,-62*Math.sin(Math.PI*air/.75));
  if(gun&&!g.calm&&(!f.tile||f.tile.model===1))ghostWake(c,f,t,size);
  c.save();
  c.imageSmoothingQuality="medium";
  const since=g.time-f.hurt;
  if(!g.calm&&since<effects.flash)c.filter=f.heavy?"brightness(1.39)":"brightness(1.22)";
  if(!g.calm&&since<.18&&f.hitAngle!=null){
    const u=since/.18;
    const push=effects.recoil*(f.heavy?1.6:1)*Math.sin(Math.PI*u)*(1-u);
    c.translate(push*Math.cos(f.hitAngle),push*Math.sin(f.hitAngle)*.65);
  }
  if(f.tile)drawTide(c,f,height);
  else if(crewFallbackReady(role)){
    if(f.lean&&!held)c.transform(1,0,-f.lean,1,height*.2*f.lean,0);
    if(held||!g.detail)sprite(c,f,index,height);
    else transition(c,f,f.drawFrame,height,f.prior,f.blend);
  }
  else {c.fillStyle=mid;c.beginPath();c.arc(0,0,23,0,Math.PI*2);c.fill()}
  if(f.skin.clan&&gun&&f.muzzle&&f.draw>0&&wind){
    const [x,y]=muzzle(f);
    const length=f.height*Math.hypot(Math.cos(f.meshAngle),.458*Math.sin(f.meshAngle))*.48;
    const lead=length*(.78-.6*f.draw);
    watchArrow(c,x*height+lead*Math.cos(a),y*height+lead*Math.sin(a),a,length,f.skin.clan);
  }
  c.restore();
  if(!air)g.forestCover?.(c,f,true);
  if(!g.calm)attackLight(c,f,gun,size);
  if(!g.calm&&g.detail)sparks(c,f,since/.23,f.critical?"#ff8b57":gun?"#60ffed":"#ffcf76");
  if(g.port?.locked){c.restore();return}
  const top=-size*90-(dizzy?28:0),width=boss?128:elite?78:58;
  if(dizzy)dizzyStars(c,0,top+20,t);
  const current=Math.min(hp,f.confirmedHp??hp);
  // Keep the overview legible. In combat or in range, show the normal plate.
  if(!g.model||current<max||wind||stun||dizzy||Math.hypot(f.x-g.player.x,f.y-g.player.y)<650)
    healthPlate(c,f,g.time,0,top,width,current,max,slow?"#92efff":wind?"#ffb260":null);
  if(stun)stunBadge(c,f,g.time,stunLeft(f,g.time,stun,g.battleAt),width/2+4,top+2,26);
  if(boss||elite||current<max&&!dizzy&&!g.battle.cursed?.includes(id)){
    const name=boss?g.layout[7].camps[Number(id.slice(4,id.indexOf("-")))].name:elite?"Elite":String(current);
    c.font="bold 14px Arial,sans-serif";c.textAlign="center";c.lineWidth=3;c.strokeStyle="#100920";
    c.strokeText(name,0,top-7);c.fillStyle=elite?"#edb7ff":boss?"#fff0b8":"#ffffff";c.fillText(name,0,top-7);
  }
  c.restore();
}
