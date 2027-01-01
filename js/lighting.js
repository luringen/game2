import {legends} from "./legends.js";
import {combat} from "./combat-rules.js";
import {shadeLifetime,shadowGlide,profiles} from "./captain-motion.js";
import {reaverFacing} from "./warlord.js";
import {movement} from "./movement.js";
import {lastHit} from "./harbor-light.js";
const gaitConfig=movement.player;
const warlordTurn={aimRate:30,turnLimit:18};
const stormCastTurn={aimRate:51,turnLimit:34};
import {DM_X,DM_CENTER,DM_PLATFORMS,DM_LANDING,DM_BASTIONS,DM_PACKS,DM_W,DM_H} from "./map.js";
import {lantern} from "./shipyard.js";
import {templeLight} from "./temple.js";
import {deckSky} from "./voyage.js";
import {clipShip} from "./ship.js";
// Composited 2.5D lighting. Sprites are cached and shared by every room.
const blooms=new Map();
function pool(c,x,y,r,color,alpha){
  if(!(alpha>0))return;
  let sprite=blooms.get(color);
  if(!sprite){
    sprite=document.createElement("canvas");sprite.width=sprite.height=192;
    const b=sprite.getContext("2d"),grad=b.createRadialGradient(96,96,0,96,96,96);
    grad.addColorStop(0,color);grad.addColorStop(.38,color+"83");grad.addColorStop(1,color+"00");
    b.fillStyle=grad;b.fillRect(0,0,192,192);blooms.set(color,sprite);
  }
  c.globalAlpha=Math.min(1,alpha);c.drawImage(sprite,x-r,y-r,r*2,r*2);
}
const fire="#ff9e38",ice="#43ecff",blood="#ff2946";
const tone={sniper:"#ad80ff",arc:ice,fire,blade:"#a74aff",golden:"#ffd64a",ak:"#ffbb53"};
function combatLight(c,g,t,q,visible){
  for(const f of g.fighters){
    if(f.respawn>0)continue;
    const x=f.x,y=f.y;
    if(f.monster)pool(c,x,y,265,blood,.43+.09*Math.sin(t*5));
    if(f.wall||f.dodgeT||f.active||f.grapple)pool(c,x,y,104,f.gold?fire:f.look?.key==="wick"?"#1ff795":ice,.28);
    if(f.hitFlash)pool(c,x,y,95,blood,.35);
    if(f.recoil>0){
      const a=f.angle,kind=f.spell==="r"?"sniper":f.slots?.[f.slot]?.kind;
      const king=f.look?.key==="king";
      const muzzle=king?f.launches?.find(m=>m.id===f.shotId)?.origin:
        f.muzzle&&f.muzzle.at===f.firedAt?f.muzzle:null;
      if(king&&f.gunSlot==="r"){
        if(muzzle)pool(c,muzzle.x,muzzle.y,82,"#939dc9",f.recoil*.036);
        continue;
      }
      const light=f.skin==="emerald_sovereign"?"#00e5c3":king?"#30f2de":f.look?.key==="wick"?"#1ff795":f.look?.key==="jet"&&f.spell!=="e"?(kind==="arc"?"#51ffde":"#a6ff38"):tone[kind]||fire;
      pool(c,muzzle?.x??x+Math.cos(a)*53,muzzle?.y??y+Math.sin(a)*53,kind==="sniper"?165:102,light,g.calm?.1:f.recoil*.09);
    }
  }
  for(const b of g.blasts){
    const u=1-b.life/b.max;
    pool(c,b.x,b.y,1.8*b.r,fire,(g.calm?.24:1)*(1-u));
    if(q&&!g.calm){
      c.save();c.globalCompositeOperation="source-over";
      for(let j=0;j<q*4;j++){
        const a=j*2.4,r=b.r*(.28+u*.44);
        const x=b.x+Math.sin(a)*r,y=b.y+Math.cos(a)*r-36*u;
        pool(c,x,y,18+u*43,"#392338",.44*Math.sin(Math.PI*u));
        pool(c,x,y,9,fire,1-u);
      }
      c.restore();
    }
  }
  if(q)for(const m of g.effects||[]){
    const fade=1-(g.time-m.start)/.42;
    if(fade>0)pool(c,m.x,m.y,135,({boots:fire,heal:"#32ff98",pierce:"#ae65ff",golden:"#ffdc4c",blast:fire,ray:fire})[m.key]||ice,.42*fade);
  }
  if(q)for(const b of g.bullets)if(visible(b.x,b.y,55))pool(c,b.x,b.y,43,tone[b.weapon]||fire,.22);
}

// Broken highlights in the grain, baked once. Two scales slide at different
// speeds so light rolls over stationary planks without distorting the deck.
let sheen;
function grainLight(){
  if(sheen)return sheen;
  const tile=document.createElement("canvas");
  tile.width=640;tile.height=320;
  const b=tile.getContext("2d");
  let seed=79;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  b.lineCap="round";
  for(let i=0;i<100;i++){
    const y=rand()*320;
    const x=238+72*Math.sin(y*.038)+112*Math.sin(y*.017)+110*(rand()-.5);
    const length=16+rand()*133;
    b.beginPath();b.moveTo(x,y);b.quadraticCurveTo(x+length*.58,y-3,x+length,y);
    for(const [width,tone] of [[15,"#409be309"],[5,"#5bdde81f"],[1.4,"#bcfff864"]]){
      b.strokeStyle=tone;b.lineWidth=width;b.stroke();
    }
  }
  const fade=b.createRadialGradient(320,160,20,320,160,316);
  fade.addColorStop(0,"#000");fade.addColorStop(1,"#0000");
  b.globalCompositeOperation="destination-in";b.scale(1,.5);
  b.fillStyle=fade;b.fillRect(0,0,640,640);
  sheen=tile;
  return tile;
}

function deckReflections(c,t,detail,visible,sky){
  const {width,height,lip,stairs,gap}=DM_LANDING;
  const [cx,cy]=DM_CENTER;
  const tide=Math.sin(t*.78),strength=1-(sky?.strength||0);
  c.save();
  c.globalCompositeOperation="screen";
  for(const {cx:x,cy:y} of DM_PLATFORMS){
    if(!visible(x,y,480))continue;
    const phase=t*.94+x*.013+y*.021;
    const swell=Math.sin(phase);
    pool(c,x+92*swell,y+46*tide,456,"#384ce2",.15*strength);
    pool(c,x,y,35+6*swell,y<cy?"#62fff6":"#c379ff",.25);
    for(const d of [-1,1]){
      const fire=.21+.037*Math.sin(t*7+x+d)+.021*Math.sin(t*17+y);
      for(const s of [-1,1]){
        const u=x+s*(width-lip)/2,v=y+d*(height-lip)/2;
        pool(c,u,v,113,"#ff862b",fire*.7);
        pool(c,u,v-5,58+6*Math.sin(u+t*8),"#ff9b33",.20);
        c.fillStyle="#ffcf70";
        for(let j=0;j<4;j++){
          const f=(t*.57+j*.268+u*.013+v*.025)%1;
          c.globalAlpha=.87*Math.sin(f*Math.PI);
          c.fillRect(u+6*Math.sin(t*3+j*2),v-13-f*49,1.8,2.8);
        }
        c.globalAlpha=1;
      }
      c.save();c.translate(x+d*(width/2+57),y+d*25);c.scale(.54,1);
      pool(c,0,0,163,"#18d4cd",(.15+.06*swell)*strength);c.restore();
    }
  }
  for(const b of DM_BASTIONS){
    if(!visible(b.cx,b.cy,140))continue;
    const pulse=.5+.5*Math.sin(t*1.9+b.cx);
    pool(c,b.cx,b.cy,22+pulse*22,b.cy<cy?"#51edff":"#ae6efa",.33);
  }
  if(visible(cx,cy,620)){
    pool(c,cx,cy,570,"#522689",.25);
    for(const d of [-1,1]){
      const a=t*.22+(d===1?0:Math.PI);
      const x=cx+430*Math.cos(a),y=cy+430*Math.sin(a);
      pool(c,x,y,168,"#27ebd8",.17*strength);
      for(let j=0;j<16;j++){
        const angle=j*Math.PI/8,shine=Math.max(0,Math.cos(angle-a))**120;
        if(shine>.012)pool(c,cx+398*Math.cos(angle),cy+398*Math.sin(angle),42,"#7efdef",shine*.64);
      }
    }
  }
  c.beginPath();c.rect(DM_X,0,DM_W,DM_H);
  c.rect(cx-171,cy-171,342,342);
  for(const {x,y} of DM_PACKS.slice(0,4)){
    const w=x===cx?103:68,h=x===cx?68:103;
    c.rect(x-w,y-h,2*w,2*h);
  }
  for(const {cx:x,cy:y} of DM_PLATFORMS){
    c.rect(x-width/2,y-height/2,width,height);
    c.rect(x-gap/2,y-height/2-stairs,gap,stairs);
    c.rect(x-gap/2,y+height/2,gap,stairs);
  }
  c.clip("evenodd");
  for(let i=0;i<15;i++){
    const phase=i*4.85+t*.43;
    const x=202+(i%5)*602+136*Math.sin(phase);
    const y=498+Math.floor(i/5)*715+90*Math.cos(phase*.79)+55*Math.sin(i*17+t*.72);
    if(!visible(x,y,410))continue;
    c.save();c.translate(x,y);c.rotate(-.114);
    c.scale(1,.48+.1*Math.sin(t*.86+i));
    pool(c,0,0,395,"#138cbd",(.17+.07*Math.sin(phase))*strength);
    if(detail>0){
      c.globalAlpha=strength*(.32+.14*Math.sin(t*1.17+i));
      c.drawImage(grainLight(),-320,-160);
      if(detail>1){
        c.scale(-.78,-.8);c.globalAlpha*=.68;
        c.drawImage(sheen,-315+64*Math.sin(t*.83+i),-160+34*Math.cos(phase));
      }
    }
    c.restore();
  }
  c.restore();
}

export function lightDeck(c,g,left,top,w,h){
  if(g.room.temple)return templeLight(c,g,left,top,w,h);
  const origin=g.mode==="dm"&&g.place==="arena"?DM_X:0;
  const t=g.calm?0:g.time,q=g.detail,night=g.chase,mid=origin+g.room.width/2;
  const drift=Math.sin(t*.21);
  const visible=(x,y,r)=>x+r>left&&y+r>top&&x-r<left+w&&y-r<top+h;
  c.save();
  if(g.grounded){
    // Environmental lighting is already integrated in the ship pass.
    clipShip(c);
    c.globalCompositeOperation="screen";
    combatLight(c,g,t,q,visible);
    c.restore();
    return;
  }
  if(!g.port){c.beginPath();const start=origin+g.bank;c.rect(start,0,g.room.width-g.bank+origin-start,g.room.height);c.clip()}
  const phase=g.sky;
  const strength=phase?.strength??0;
  if(!g.port){
    const deck=g.mode==="dm";
    const sky=c.createLinearGradient(0,0,0,g.room.height);
    sky.addColorStop(0,deck?"#03071c63":night?"#12083073":phase?"#06202e42":"#ffe1a134");
    sky.addColorStop(.55,deck?"#0709211f":night?"#30123833":"#ffd89108");
    sky.addColorStop(1,deck?"#09051d62":night?"#050f3066":"#07204a41");
    c.fillStyle=sky;
    c.fillRect(left,top,w,h);
  }
  if(phase)deckSky(c,g,left,top,w,h,pool);
  if(g.mode==="dm")deckReflections(c,t,q,visible,phase);
  // Project down-sun silhouettes and contact shadows outside actual cover.
  if(!g.port)for(let b of g.blocks){
    if(!visible(b.x,b.y,Math.max(b.w,b.h)+44)||b.w>470||b.h>470)continue;
    c.save();
    if(b.local){c.translate(b.cx,b.cy);c.rotate(b.angle);b=b.local}
    const z=Math.min(28,Math.min(b.w,b.h)*.7);
    c.beginPath();c.rect(b.x-40,b.y-40,b.w+80,b.h+80);c.rect(b.x,b.y,b.w,b.h);c.clip("evenodd");
    c.fillStyle="#09082144";
    for(let i=1;i<=3;i++){
      c.globalAlpha=.88/i;
      c.fillRect(b.x-i*2,b.y-i*2,b.w+i*4,b.h+i*4);
    }
    c.globalAlpha=.74;
    c.translate(b.x+z*(.52+.22*drift),b.y+z*(.75+strength*((phase?.pulse??.5)-.5)*.35));c.fillRect(0,0,b.w,b.h);
    c.restore();
  }
  if(phase){
    c.globalAlpha=strength*(.38+phase.flash*.5);
    c.fillStyle=phase.light;
    for(let b of g.blocks){
      if(!visible(b.x,b.y,Math.max(b.w,b.h)+10))continue;
      const rotated=!!b.local;
      if(rotated){c.save();c.translate(b.cx,b.cy);c.rotate(b.angle);b=b.local}
      c.fillRect(b.x,b.y,b.w,2);
      c.fillRect(b.x,b.y,1.5,b.h);
      if(rotated)c.restore();
    }
    c.globalAlpha=1;
  }

  c.globalCompositeOperation="screen";
  combatLight(c,g,t,q,visible);
  if(g.mode==="hill"){
    const owner=g.fighters.find(f=>f.id===g.control);
    const color=g.control==="contested"?blood:owner?.look?.body||"#ffd166";
    pool(c,mid,672,420,color,.26+.08*Math.sin(4*t));
  }
  if(g.mode==="ctf"){
    for(const flag of g.flags){
      const p=g.fighters.find(f=>f.id===flag.carrier)||flag;
      pool(c,p.x,p.y,220,flag.team==="blue"?"#367aff":blood,.38);
    }
  }
  if(!g.port)for(const y of [62,g.room.height-62]){
    for(let x=origin+g.bank+128;x<origin+g.room.width-g.bank-60;x+=394){
      if(!visible(x,y,190))continue;
      pool(c,x,y,170,night?blood:fire,(1-strength)*(.38+.05*Math.sin(t*9+x)));
      if(phase){
        const flicker=strength*(.41+.09*Math.sin(t*9+x)+.06*Math.sin(t*17+x));
        for(const [color,weight] of [[phase.a.light,1-phase.k],[phase.b.light,phase.k]]){
          pool(c,x,y,205,color,weight*flicker);
          c.save();c.translate(x,y);c.scale(.28,1);
          pool(c,0,y<100?82:-82,158,color,weight*flicker*.52);c.restore();
        }
      }
      c.globalAlpha=1;c.globalCompositeOperation="source-over";
      lantern(c,x,y);
      if(q){
        c.save();c.translate(x,y);c.globalCompositeOperation="screen";
        c.scale(1,y<100?1:-1);
        for(let j=0;j<12;j++){
          c.globalAlpha=(1-j/12)*(.19+.08*Math.sin(t*5+j));
          c.fillStyle="#ffa247";c.fillRect(14*Math.sin(j*51)-16,21+j*8,16+18*Math.sin(j*8),1.6);
        }
        c.restore();
      }
      c.globalCompositeOperation="screen";pool(c,x,y,38,fire,.95);
    }
  }
  if(q>0){
    for(let i=0;i<4;i++){
      const x=mid+840*Math.cos(i*1.63+t*.12),y=g.room.height*(.5+.39*Math.sin(i*1.3+t*.18));
      pool(c,x,y,night?380:495,night?"#8899c7":"#ffcf83",night?.14:.096*(1-strength));
    }
  }
  c.restore();
}

// Follow the shortest arc at a bounded speed, then ease into the final sector.
// Integrating both parts analytically keeps even a 180 degree turn independent of FPS.
export function followAim(current,target,dt,tuning=gaitConfig){
  const gap=Math.atan2(Math.sin(target-current),Math.cos(target-current));
  const rate=tuning.aimRate,limit=tuning.turnLimit,tail=limit/rate;
  const linear=Math.min(dt,Math.max(0,(Math.abs(gap)-tail)/limit));
  const left=(Math.abs(gap)-linear*limit)*Math.exp(-rate*(dt-linear));
  return target-Math.sign(gap)*left;
}
export function animateCrew(f,dt,time,zoom=.8){
  const a=f.angle||0,dx=f.x-f.frameX,dy=f.y-f.frameY,d=Math.hypot(dx,dy);
  const lord=f.look?.key==="rift";
  const colossus=f.look?.key==="wick";
  const ranger=f.look?.key==="shadowgem",fortune=f.look?.key==="amora";
  const siren=f.look?.key==="siren";
  const reaper=f.look?.key==="king";
  const dread=reaper||siren||!!legends[f.look?.key];
  const mage=colossus||!!combat.variants[f.look?.key]||dread;
  const tempest=f.look?.key==="jarl",rogue=f.look?.key==="rogue",ember=f.look?.key==="ember";
  const monk=f.look?.key==="monk";
  const stormStride=tempest||ranger||colossus||fortune||siren||reaper||monk;
  // A short world-space history lets the vapour keep curving through turns.
  // Never connect a previous position to a respawn or Shadowstep destination.
  if(f.look?.key==="king"&&!f.hero?.diveLeft&&d<=160&&!f.respawn){
    const trail=f.shadeTrail??=[];
    while(trail.length&&time-trail[0].at>=shadeLifetime)trail.shift();
    const last=trail.at(-1),strength=shadowGlide(f,time);
    if(strength&&(!last||time-last.at>=1/24&&Math.hypot(f.x-last.x,f.y-last.y)>2))
      trail.push({x:f.x,y:f.y,at:time,strength});
  }else if(f.shadeTrail)f.shadeTrail=null;
  if(!Number.isFinite(d)||d>160||f.respawn>0){
    // Teleports and corrections invalidate foot contacts, not attacks.
    f.stormStep=f.voidStep=null;
    f.footX=f.footY=f.walkX=f.walkY=f.trailX=f.trailY=0;
    if(!f.respawn&&f.visualAim!=null)return;
    f.visualAim=a;
    f.viewIndex=a*4/Math.PI;
    f.land=f.brace=f.airborne=0;
    if(f.respawn){
      f.firedAt=f.castAge=f.galeAt=f.fallAt=f.beamAt=f.beamRelease=undefined;
      f.launches=f.castHand=f.palmsAt=f.surfAt=f.legendAt=undefined;
      f.monkCast=f.riftCast=f.veilCast=f.monkRoll=f.rangerRoll=f.poseAim=null;
      if(reaper)f.drawAt=f.lastPistol=f.matterAt=f.vortexAt=f.undertowAt=f.shadeAt=undefined;
      if(colossus){
        f.wickAim=f.glaive=null;
        f.hookAt=f.chainSeen=f.scatterAt=f.caughtAt=f.prisonAt=undefined;
      }
      if(ember)f.emberStart=f.cinderAt=f.breath=undefined;
    }
    if(stormStride){
      f.archonFacing=a;
      f.restFade=null;
      f.archonRest=0;
    }
    f.legYaw=f.stepSpeed=f.hipTrail=0;
    f.reverseStep=false;
    f.drive=f.bank=f.trailX=f.trailY=0;
    f.dashLean=f.blazeLean=0;
    f.gait=f.walkX=f.walkY=f.footX=f.footY=f.turnLean=f.lunge=f.runWeight=f.kick=0;
    return;
  }
  if(!(dt>0))return;
  const harbor=f.hero?.harbor,pose=harbor?movement.campaignPose:gaitConfig;
  const blend=-Math.expm1(-dt*(harbor?pose.weightRate:gaitConfig.gaitRate));
  const approach=(value,target)=>(value||0)+(target-(value||0))*blend;
  const previous=f.visualAim??a;
  // Hold the committed attack direction through impact.
  // Never mix two wrapped angles in the model renderer.
  const cast=lord&&f.riftCast;
  const hold=cast&&reaverFacing(cast,time);
  const volley=f.look?.key==="wick"&&f.wickAim;
  const tether=f.look?.key==="wick"&&f.grapple;
  const rifle=f.look?.key==="corsair"&&time-f.firedAt<.115&&f.volleyAim!=null;
  const shotWindow=ranger?.56:colossus?.46:reaper?.48:ember?.47:siren||fortune?.41:
    tempest&&f.gunSlot==="r"?.40:.245;
  const palm=f.fireAngle!=null&&(tempest||ember||mage)&&time-f.firedAt<shotWindow;
  const stormCast=(tempest||fortune)&&(time-f.galeAt<.56||time-f.fallAt<(tempest?1.54:1.34))||
    reaper&&(time-f.undertowAt<.57||time-f.vortexAt<.96||f.hero?.shade>0)||
    siren&&(time-f.galeAt<.54||time-f.fallAt<.64||time-f.beamAt<1.38||time-f.surfAt<combat.surf.duration);
  const exhale=ember&&time-f.breath?.start<.69;
  const spell=f.poseAim;
  const aimed=spell&&time<spell.until&&spell.key===f.look?.key&&spell.at>=(f.firedAt??-Infinity);
  // Convert rendered deck travel into the actor's foreshortened plane.
  // Follow the feet while running, then face the server-selected strike.
  const travel=lord&&d>dt*4?Math.atan2(dy/.484,dx):a;
  const focused=rogue&&f.veilCast&&time-f.veilCast.at<f.veilCast.wind+(f.veilCast.travel||0)+(f.veilCast.slot==="a"?.155:.255);
  const aim=focused?f.veilCast.a:
    f.hero?.shade?(f.hero.shadeAim??a):exhale?f.breath.a:f.hero?.wrath?(f.hero.beamAim??a):
    aimed?spell.a:palm?f.fireAngle:rifle?f.volleyAim:
    hold?Math.atan2(Math.sin(cast.a??a)/.484,Math.cos(cast.a??a)):volley&&time<volley.until?volley.a:
    tether?Math.atan2(tether.y-f.y,tether.x-f.x):travel;
  const turning=lord&&hold&&cast.slot!=="e"?stormCastTurn:lord?warlordTurn:harbor&&!hold&&!palm&&!volley&&!exhale?pose:gaitConfig;
  f.visualAim=followAim(previous,aim,dt,turning);
  const turn=f.visualAim-previous;
  const deltaAngle=Math.atan2(Math.sin(turn),Math.cos(turn));
  if(lord)f.visualAim=previous+deltaAngle;
  // A small dead band stops the stock flipping on vertical aim jitter.
  const horizontal=Math.cos(f.visualAim);
  if(!f.gripSide||Math.abs(horizontal)>.14)f.gripSide=horizontal<0?-1:1;
  // Keep the continuous angle through the 7/0 seam. Only quantise at draw time.
  // Hysteresis only affects the sprite frame, never aiming or firing.
  const view=f.visualAim*4/Math.PI;
  const gap=view-(f.viewIndex??view);
  const wrapped=gap-8*Math.round(gap/8);
  f.viewIndex=view-Math.max(-.012,Math.min(.012,wrapped));
  // The head leads the turn. Let the hips follow on a slower, bounded time constant.
  const drag=-Math.expm1(-dt*gaitConfig.hipRate);
  const trail=(f.hipTrail||0)*(1-drag)+deltaAngle*drag/(gaitConfig.hipRate*dt);
  f.hipTrail=Math.max(-.56,Math.min(.56,trail));
  const omega=deltaAngle/dt;
  f.turnLean=approach(f.turnLean,Math.max(-1,Math.min(1,omega*.065)));

  // One continuous distance clock for idle, walking, sprinting and changing direction.
  const speed=lord&&f.leap?.cast.slot==="e"?0:Math.min(gaitConfig.strideLimit,d/dt);
  const delta=(speed-(f.stepSpeed??0))*(-Math.expm1(-dt*(harbor?pose.stepRate:20)));
  f.stepSpeed=(f.stepSpeed??0)+delta;
  const gait=Math.min(1,f.stepSpeed/150);
  const flying=f.look?.key==="astra"&&f.hero?.storm>0;
  const air=flying||f.hero?.buff?.[1]>0;
  if(f.airborne&&!air)f.land=1;
  f.airborne=air;
  f.land=(f.land||0)*Math.exp(-dt*12);
  f.brace=approach(f.brace,f.wall?1:f.dodgeT>0?.8:f.hero?.cds?.[3]>2.6?.44:0);
  const x=d?dx/d:0,y=d?dy/d:0;
  f.gait=approach(f.gait,gait);
  f.runWeight=approach(f.runWeight,Math.max(0,Math.min(1,(f.stepSpeed-155)/165)));
  const scale=37.44*1.22*1.32*(zoom<1?1.15:1);
  if(stormStride||rogue||ember||lord){
    // Keep the travel axis and contact history alive across every attack,
    // both in practice and in matches. Never seed the feet from a cast.
    const step=f.stormStep??={axis:d>dt*4?Math.atan2(dy/.484,dx):a,plants:[],lastMove:-10,lead:0};
    if(d>dt*12){
      step.lastMove=time;
      // Use unfiltered travel to predict the next plant. The visual yaw
      // can trail it on a pivot, but the floor never follows the torso.
      step.travelX=x;step.travelY=y;
      step.axis=followAim(step.axis,Math.atan2(dy/.484,dx),dt,gaitConfig);
    }
    step.scale=scale*(ember?profiles.ember.bodyScale:lord?profiles.moonclaw.bodyScale:1);
  }
  if(stormStride){
    // Keep visualAim (reticle and effects) separate from the travelling rig.
    const action=monk&&f.monkCast;
    const tail=action?.slot==="e"?.21:action?.slot==="move"?.24:action?.slot==="flip"?.15:action?.swing!=null?.20:0;
    const strike=action&&time-action.at<(action.duration??.32)+tail;
    const step=f.stormStep;
    const archery=ranger&&(f.legendSlot!=="move"&&time-f.legendAt<.56||
      f.rangerRoll&&time-f.rangerRoll.at<f.rangerRoll.duration);
    const hook=colossus&&(tether||volley&&time<volley.until||time-f.prisonAt<1.08||
      time-f.hookAt<.59||time-f.scatterAt<.64||time-f.caughtAt<.43);
    const casting=aimed||palm||stormCast||f.hero?.wrath||archery||hook||strike;
    const surfing=siren&&f.surfAim!=null&&time-f.surfAt<combat.surf.duration&&f.surfStop==null;
    const target=(strike?(action.slot==="q"?a:action.a):surfing?f.surfAim:aim)??a;
    let heading=casting||time-step.lastMove>.1?Math.atan2(Math.sin(target)/.484,Math.cos(target)):step.axis;
    const response=casting?stormCastTurn:turning;
    if(monk){
      if(f.monkRoll&&(time-f.monkRoll.at>=combat.monk.rollTime||strike||f.stun))f.monkRoll=null;
      if(f.dodgeT>0&&!f.monkRoll&&!strike){
        const axis=f.isPlayer?Math.atan2(f.dodgeVy/.484,f.dodgeVx):d?Math.atan2(dy/.484,dx):heading;
        f.monkRoll={at:time-Math.max(0,movement.player.dodgeTime-f.dodgeT),axis};
      }
      if(f.monkRoll)heading=f.monkRoll.axis;
    }
    f.archonFacing=f.monkRoll&&monk?heading:followAim(f.archonFacing??heading,heading,dt,response);
    if(tempest){
      const gap=f.archonFacing-heading;
      // Let the shoulders lead a snap cast, then give the turn back to the
      // pelvis. The reticle and the server never use this visual correction.
      const lead=Math.max(-.84,Math.min(.84,Math.atan2(Math.sin(gap),Math.cos(gap))));
      const desired=response===stormCastTurn?lead:0;
      const k=-Math.expm1(-dt*(desired?66:34));
      step.lead=(step.lead||0)+(desired-(step.lead||0))*k;
    }
  }
  const facing=stormStride?f.archonFacing:f.visualAim;
  const c=Math.cos(facing),s=Math.sin(facing);
  // Meshy in-place cycles travel a different distance under each boot.
  // Use the same model-to-world scale as drawCharacter, including zoom.
  // Voidstorm's left toe travels .58 units over running frames 6..9
  // and .79 over walking frames 10..22.
  // Sentinel's Run_02 toes travel .72 and .75 units over the four
  // planted intervals on each side of the 21-interval loop.
  // The retargeted runners share Tempest's distance clock in all directions.
  const baseLength=fortune?scale*(1.72+2.25*f.runWeight):
    ember?scale*profiles.ember.bodyScale*(1.72+2.14*f.runWeight):
    rogue?scale*(1.8+2*f.runWeight):(stormStride||lord)?scale*(2.04+1.63*f.runWeight):
    dread?scale*(1.9+1.28*f.runWeight):
    mage?scale*(1.72+1.93*f.runWeight):pose.walkStride+(pose.runStride-pose.walkStride)*f.runWeight;
  // Shorten the Monk's running stride for both the cycle and foot planting.
  const length=monk?baseLength/(1+.44*f.runWeight):baseLength;
  if(f.stormStep)f.stormStep.length=length;
  // Projection affects facing only. Every stride uses actual map travel.
  const stepping=tempest||lord||rogue||ember||mage||monk;
  const limit=f.dodgeT>0?(stepping?525:0):700;
  let strideTravel=air||f.grapple||lord&&f.leap?0:Math.min(speed,limit)*dt;
  if(stepping){
    const direction=Math.atan2(y/.484,x),relative=facing-direction;
    // Change the clock's sign instead of jumping to another phase. Use
    // hysteresis about broadside so a small reticle motion can't flip legs.
    if(dread&&!stormStride){
      // The feet use a signed travel vector. Keep the cycle continuous
      // across broadside instead of reversing and swapping the knees.
      const step=f.voidStep??={x:0,y:0};
      // Keep the last direction while the gait fades out at a stop.
      const k=d?-Math.expm1(-dt*38):0;
      step.x+=(x-step.x)*k;step.y+=(y-step.y)*k;
      step.length=length/scale;
      f.legYaw=0;f.reverseStep=false;
    }else if(stormStride&&f.stormStep){
      // A single, forward-running phase drives both legs. Retarget the
      // foot paths in pelvis space instead of crossfading opposite knees.
      const step=f.stormStep,angle=facing-step.axis;
      f.legYaw=approach(f.legYaw,Math.asin(.78*Math.sin(angle)));
      f.reverseStep=0;
    }else if(rogue||ember||mage){
      if(d>dt*4&&Math.abs(Math.cos(relative))>.16)f.reverseStep=Math.cos(relative)<0;
      const sign=f.reverseStep?-1:1;
      const yaw=Math.atan2(sign*Math.sin(relative),sign*Math.cos(relative));
      f.legYaw=approach(f.legYaw,d>dt*4?Math.max(-1.48,Math.min(1.48,yaw)):0);
    }else{
      f.legYaw=approach(f.legYaw,d>dt*4?Math.asin(.9*Math.sin(relative)):0);
      f.reverseStep=approach(f.reverseStep,d>dt*4?Math.max(0,Math.min(1,-2*Math.cos(relative))):0);
    }
    if(fortune){
      // Blend Running into RunFast on the same foot phase. Limit
      // Heart Rush cadence without reducing movement speed.
      strideTravel=Math.min(strideTravel,length*dt*1.56);
    }
    if((rogue||ember||mage)&&f.reverseStep)strideTravel*=-1;
  }
  if(tempest){
    const busy=stormCast||palm||f.hero?.wrath||f.hero?.flight||f.dodgeT>0||d>dt*4||f.grapple||air;
    if(busy&&f.archonRest>=9)f.restFade={at:f.archonRest,weight:1};
    f.archonRest=busy?0:(f.archonRest||0)+dt;
    if(f.restFade){
      f.restFade.weight*=Math.exp(-dt*30);
      if(f.restFade.weight<.004)f.restFade=null;
    }
  }
  f.stride=((f.stride||0)+strideTravel*2*Math.PI/length)%(2*Math.PI);
  if(f.leap?.travel!=null)f.stride=(f.leap.stride+f.leap.travel*2*Math.PI/length)%(2*Math.PI);
  const direction=-Math.expm1(-dt*(harbor?pose.bodyRate:14));
  if(harbor||lord||monk){
    // Let the planted foot lead the heavier torso into a change of heading.
    const foot=-Math.expm1(-dt*(lord||monk?34:pose.footRate)),drive=Math.min(1,speed/150);
    f.footX=(f.footX||0)+(drive*x-(f.footX||0))*foot;
    f.footY=(f.footY||0)+(drive*y-(f.footY||0))*foot;
  }
  f.walkX=(f.walkX||0)+(x*Math.min(1,speed/150)-(f.walkX||0))*direction;
  f.walkY=(f.walkY||0)+(y*Math.min(1,speed/150)-(f.walkY||0))*direction;
  // A second velocity filter leaves a short, signed lean on acceleration,
  // braking and reversals. Keep this entirely out of the movement solver.
  const trailBlend=-Math.expm1(-dt*6.8);
  f.trailX=(f.trailX||0)+(f.walkX-(f.trailX||0))*trailBlend;
  f.trailY=(f.trailY||0)+(f.walkY-(f.trailY||0))*trailBlend;
  const tx=f.walkX-f.trailX,ty=f.walkY-f.trailY;
  f.drive=tx*c+ty*s;f.bank=tx*s-ty*c;
  f.forward=approach(f.forward,x*Math.cos(a)+y*Math.sin(a));
  f.strafe=approach(f.strafe,y*Math.cos(a)-x*Math.sin(a));
  f.lunge=approach(f.lunge,f.dodgeT>0?1:f.grapple ? .65 : 0);
  // Use actual travel relative to the rendered facing, including remote players.
  // A grapple shares the lunge animation but does not trigger a dash pose.
  const ahead=Math.max(0,tempest||reaper||monk?x*Math.cos(a)+y*Math.sin(a):x*c+y*s)*Math.min(1,speed/150);
  f.dashLean=approach(f.dashLean,f.dodgeT>0?ahead:0);
  if(f.look?.key==="ember")f.blazeLean=approach(f.blazeLean,f.hero?.storm>0?ahead:0);
  f.kick=approach(f.kick,Math.min(1,(f.recoil||0)/6));
  if(f.castAge!=null){
    f.castAge+=dt;
    if(f.castAge>.38)f.castAge=null;
  }
}
// Render the full one-shot independently of respawn and the shorter hit flash.
const deathClips=new Set(["jarl","ember","rift","rogue","king","siren"]);
const fallTime=1.24,fadeTime=.32;
export function floorFX(c,g,drawCharacter){
  const t=g.time;
  const marks=g.marks??=[];
  for(const f of g.fighters){
    if(f.respawn||f.monster||f.hero?.shade||f.look?.key==="jarl"||!(f.gait>=.5)||t<(f.printAt||0)||!g.detail)continue;
    f.printAt=t+.15;
    marks.push({x:f.x,y:f.y+12,at:t,type:"print",angle:f.angle+Math.atan2(f.strafe,f.forward)});
  }
  if(marks.length>90)marks.splice(0,marks.length-90);
  if(g.model)c=g.model.floorLayer(c,marks);
  c.save();let keep=0;
  for(const m of marks){
    const animated=m.type==="fall"&&!g.calm&&deathClips.has(m.look?.key);
    const age=t-m.at,k=age/(animated?fallTime+fadeTime:m.type==="print"?.54:m.type==="fall"?(g.port?.86:.46):3);
    if(k>=1)continue;
    marks[keep++]=m;
    c.save();c.translate(m.x,m.y);c.globalAlpha=.66*(1-k);
    if(m.type==="fall"){
      if(g.port&&!g.calm){
        c.globalAlpha=1;
        lastHit(c,age,m.angle,true);
        c.globalAlpha=Math.min(.91,2*(1-k));
      }
      if(drawCharacter&&animated){
        m.pose.fallPhase=Math.min(1,age/fallTime);
        const fade=Math.max(0,(age-fallTime)/fadeTime);
        c.globalAlpha=1-fade*fade*(3-2*fade);
        drawCharacter(c,m.pose,t,null,g.combatZoom);
      }else if(drawCharacter&&m.look&&!g.calm){
        const fall=g.port?Math.min(1,age/.37):k;
        c.save();c.translate(16*Math.cos(m.angle)*fall,15*fall*fall-24*Math.sin(Math.PI*fall));
        c.rotate((Math.cos(m.angle)<0?-1:1)*1.45*fall*(2-fall));c.scale(1-fall*.28,1-fall*.54);
        drawCharacter(c,m.pose,m.at,null,g.combatZoom);
        c.restore();
      }
      if(!g.port&&age<.46)for(let j=0;j<12;j++){
        const k=age/.46;
        c.globalAlpha=.66*(1-k);
        c.rotate(2.4);c.fillStyle=j%2?"#ffe298":"#85e8ff";c.fillRect(18+62*k,j%3*3,11*(1-k),3);
      }
    }else if(m.type==="print"){
      c.rotate(m.angle);c.fillStyle="#27183070";c.fillRect(-6,-3,10,5);
      c.fillStyle="#ffd69f85";c.fillRect(-6-k*17,-k*11,3,3);
    }else{
      c.fillStyle="#21111c";c.beginPath();c.arc(0,0,3.8,0,6.29);c.fill();
      c.fillStyle="#ffdda5";c.fillRect(-2,3,5,1);
    }
    c.restore();
  }
  marks.length=keep;c.restore();
}
export function finishFrame(c,g){
  const w=g.cssW,h=g.cssH;
  c.save();
  if(g.chase&&!g.calm&&g.detail){
    const t=g.time;
    for(let i=0;i<32;i++){
      const x=w*((i*.618+t*.29)%1),y=h*((i*.773+t*.89)%1);
      c.fillStyle="#a5ceff44";c.save();c.translate(x,y);c.rotate(-.43);
      c.fillRect(0,0,1.3,9+i%9);c.restore();
    }
  }
  const v=c.createRadialGradient(w/2,h/2,h*.33,w/2,h/2,Math.hypot(w,h)*.54);
  v.addColorStop(0,"#03132a00");v.addColorStop(1,g.chase?"#0c001674":"#05143049");
  c.fillStyle=v;c.fillRect(0,0,w,h);c.restore();
}
