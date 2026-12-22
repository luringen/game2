import {hall} from "./grand-hall.js";
import {arsenal} from "./skillbook.js";
import {spells} from "./spells.js";
import {crew} from "./crew.js";
import {fleet} from "./fleet.js";
import {sfx} from "./audio.js";

export const xp=[0,55,120,185,255,325,400,480,565,655,750,850,1030,1270,1580];
export function powerSound(level){
  const cue=[null,14,13,12,9,null,14,13,12,14,16,14,14,13,12][level];
  if(cue)sfx.cue(cue);
  if(level===10||level===15)sfx.chime([523,659,784,1047,1319]);
}
export const kits={};
for(const [key,color] of [
  ["wick","#50ecff"],["rook","#ff596a"],["riptide","#41ecff"],
  ["hex","#cf89ff"],["pearl","#b5caff"],["brine","#83eeff"],["dredge","#ff6935"],
  ...fleet.map(([name,,,hex])=>[name.toLowerCase(),"#"+hex])
]){
  const [name,desc,n,delay,art]=spells[key];
  const base=[[name,desc,n,0,delay,art],key==="wick"
    ?["Soul Hook","Catch and reel in a target, then stun for 1s.",8,0,8,"hook"]
    :["Short Fuse","Place a barrel. Shoot it or wait for the explosion.",54,0,8,"bomb"]];
  const skills=arsenal[key].slice(0,3).map((s,i)=>s?[s[0],s[1],0,0,s[2],s[3]]:base[i]);
  if(key==="jarl")skills[1]=["Thunderfall","After 1s, deal 44 damage and stun for 0.8s.",44,0,5,"arc"];
  kits[key]={color,gun:"pistol",basic:"Pistol",skills,move:arsenal[key][3],hz:180+Object.keys(kits).length*38};
}
Object.assign(kits.wick,{basic:"Soul Bolt",secondary:"Crescent Lance"});
Object.assign(kits.jarl,{basic:"Storm Bolt",secondary:"Thunderpiercer"});
kits.wick.skills[0]=["Soul Scatter","Fire 7 pellets for 7 damage each. Pull enemies close for maximum damage.",49,0,7,"wave"];
kits.wick.skills[2]=["Locked","Unavailable",0,0,1,"curse"];
const [salvo,scopeHelp,scopeCd,scopeIcon]=arsenal.corsair[2];
kits.corsair={color:"#70ebff",gun:"pistol",basic:"Azure Shot",secondary:"Piercing Tide",hz:235,
  skills:[["Locked","Unavailable",0,0,1,"curse"],["Locked","Unavailable",0,0,1,"curse"],
    [salvo,scopeHelp,0,0,scopeCd,scopeIcon]]};
kits.ember={color:"#ff631a",gun:"pistol",basic:"Fireball",secondary:"Inferno Lance",hz:148,
  move:arsenal.ember[3],skills:Array.from({length:3},()=>["Locked","Unavailable",0,0,1,"curse"])};
kits.rift={color:"#ff6467",gun:"axe",basic:"Heavy Swing",secondary:"Shockwave",hz:122,
  move:arsenal.rift[3],skills:arsenal.rift.slice(0,3).map(([name,desc,cd,art],i)=>[name,desc,[19,28,52][i],0,cd,art])};
export const gates=[[1],[1],[1]],portGates=gates;

// Secondary attacks use the server's "r" cast tag. The ultimate has its own events.
const tempestCasts={r:"thunderpiercer",q:"storm-spiral",mobility:"stormflight"};
function tempestSound(g,f,clip,x,y,offset=0){
  if(!g.player)return;
  const distance=Math.hypot(x-g.player.x,y-g.player.y);
  const volume=f?.isPlayer?1:.42*Math.max(0,1-(distance/900)**2);
  if(volume>0)sfx.playEffect(clip,volume,{offset});
}


export function syncHero(g,f,p,phase){
  if(!p.hero?.cap)return;
  const prev=f.hero;
  // Targeted lightning uses zone snapshots instead of projectile cast events.
  if(prev&&p.look==="jarl"){
    if(p.hero.thunder>prev.thunder){
      f.fallAt=g.time;
      // Join the wind-up at the same point as the ground indicator, even on a late snapshot.
      const zone=g.battle?.zones?.find(z=>z[0]===p.id&&z[1]==="thunder");
      if(zone)tempestSound(g,f,"gather",zone[2],zone[3],Math.max(0,1-zone[5]));
    }
    if(prev.bolts>p.hero.bolts&&prev.wrath>.1)f.boltAt=g.time;
  }
  if(prev&&prev.weapon!==p.hero.weapon)f.swapAt=g.time;
  if(p.hero.scope){
    if(!prev?.scope)f.scopeAt=g.time;
    if(f.isPlayer){
      f.x=f.tx=p.x;f.y=f.ty=p.y;f.dashIntent=f.hookIntent=0;
      f.grapple=null;f.dodgeT=0;f.seat=null;
    }
  }else if(prev?.scope){
    f.loweredAt=g.time;
  }
  f.hero=p.hero;f.maxHp=p.hero.cap;f.heroAt=g.time;
  if(f.isPlayer){
    f.dodgeCdMax=p.hero.dashMax;
    f.dodgeCharges=1-p.hero.dash.length;
    f.dodgeCd=p.hero.dash[0]||0;
    f.grappleCd=p.hero.hook;
  }
  if((phase==="play"||phase==="hub"&&prev)&&p.level>f.level){
    f.ascend=g.time;
    g.spark(f.x,f.y,kits[p.look].color,p.level===15?38:18);
    if(f.isPlayer&&f.pickupLevel!==p.level)powerSound(p.level);
    f.pickupLevel=null;
  }
  if(phase==="hub"&&f.isPlayer){
    if(p.level<f.level)f.ascend=undefined;
    f.level=p.level;f.hp=p.hp;f.shield=p.shield||0;f.root=p.root;f.stun=p.stun;
    if(p.root){f.x=p.x;f.y=p.y;f.grapple=null;f.dodgeT=0}
  }
}

export function controls(g,f,pressed,firing,touch,mouse,interact){
  const key=f.look.key,k=kits[key],h=f.hero;
  if(!h||!k)return;
  const cursor=g.screenToWorld(mouse.cssX,mouse.cssY);
  const d=touch?310:Math.hypot(cursor.x-f.x,cursor.y-f.y);
  const send=(slot,a=f.angle,range=d,drag=a)=>{
    if(g.stateAcc>=.033){g.stateAcc=.05;g.sendState(0)}
    g.net.send({t:"cast",slot,a,d:Math.round(range),drag});
  };
  // Tap at the original aim point. Held swings use live aim and the
  // authoritative cooldown, with a retry interval for rejected inputs.
  const tap=mouse.shotTap||(touch?.firing&&!f.wasFiring);
  f.wasFiring=!!firing;
  const ready=(h.cds[0]||0)<=g.time-(f.heroAt??g.time);
  if(tap||(firing&&!h.wrath&&!h.scope&&ready&&g.time>=(f.primaryRetry??0))){
    const point=touch?null:tap?mouse.targetPoint:cursor;
    const angle=point?Math.atan2(point.y-f.y,point.x-f.x):f.angle;
    const range=point?Math.hypot(point.y-f.y,point.x-f.x):d;
    send(h.scope?"round":h.wrath?"bolt":"a",angle,range);
    f.primaryRetry=g.time+.11;
  }
  if(h.scope)return;
  if(mouse.secondaryTap||touch?.taps.has("Mouse2")){
    const point=touch?null:mouse.secondaryPoint;
    send("s",point?Math.atan2(point.y-f.y,point.x-f.x):f.angle);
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
    if(slot==="e"&&key==="jarl"){
      send("thunder",touch?f.angle:Math.atan2(cursor.y-f.y,cursor.x-f.x));
      continue;
    }
    if(k.skills["qer".indexOf(slot)][0]==="Locked")continue;
    if(h.skillsPaused&&!(slot==="q"&&h.qReady)&&!(slot==="e"&&h.eReady))continue;
    if(!touch&&g.input.keys.has(code)&&((slot==="r"&&key==="hex")||(slot==="q"&&key==="pearl"))){
      f.vector={slot,key,x:cursor.x,y:cursor.y};
    }else send(slot);
  }
}

export function heroEvent(g,m){
  const f=g.fighters.find(f=>f.id===m.id),k=kits[m.look]||kits[f?.look.key];
  const color=k?.color||"#ffb274";
  if(m.kind==="trainingKill"){
    const look=crew[m.look];
    const victim={...g.trainingActors?.get(m.target),id:m.target,look,name:look.name,x:m.x,y:m.y,angle:m.a};
    g.fallFX(victim);
    g.trainingActors?.delete(m.target);
    if(f?.isPlayer){
      sfx.frag(m.streak,m.combo);
    }
    return;
  }
  if(m.kind==="launch"&&m.look==="rift"){
    g.spark(m.x,m.y,"#ff8b38",12);
    return;
  }
  if(m.kind==="land"&&f){
    f.x=f.tx=m.x;f.y=f.ty=m.y;f.grapple=null;f.dodgeT=0;
    g.spark(m.x,m.y,"#59f7eb",9);return;
  }
  if(m.kind==="riftCast"||m.kind==="riftHit"){
    const local=f?.isPlayer;
    const gain=local?1:Math.max(0,1-Math.hypot(m.x-g.player.x,m.y-g.player.y)/820)*.48;
    if(m.kind==="riftCast"){
      if(f){
        // Preserve only the previous strike for its short follow-through.
        f.previousStrike=f.riftCast;
        f.riftCast={slot:m.slot,a:m.a,time:g.time,duration:m.duration};
        if((m.slot==="e"||m.slot==="move")&&m.duration>0){
          f.leap={fromX:f.x,fromY:f.y,x:f.x,y:f.y,tx:m.tx,ty:m.ty,
            duration:m.duration,start:performance.now(),cast:f.riftCast};
        }
      }
      if(gain)sfx.brush(m.slot==="r"?.58:.19,230,1100,.065*gain);
    }else{
      const big=m.slot==="r";
      if(local&&!g.calm&&m.slot!=="a")g.shake=big?5:2;
      if(f&&(m.slot==="e"||m.slot==="move")){
        f.x=f.tx=m.x;f.y=f.ty=m.y;
        f.segment=null;
        if(f.leap){
          f.leap.tx=m.x;f.leap.ty=m.y;f.leap.landed=true;
        }
      }
      if(m.slot==="a"||m.slot==="move")return;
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
    if(m.look==="corsair"){
      f.volleyAim=m.a;
      f.scopedShot=!!m.scoped;
      if(m.scoped&&Math.hypot(f.x-g.player.x,f.y-g.player.y)<1200){
        sfx.brush(.22,1900,90,f.isPlayer?.15:.07);
        sfx.pulse(74,.28,f.isPlayer?.19:.09);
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
    if(m.look==="jarl"&&m.slot==="q")f.galeAt=g.time;
    if(m.look==="jarl"&&m.slot==="e")f.fallAt=g.time;
    if(m.claws){
      f.clawAt=g.time;f.clawSide=-(f.clawSide||1);f.clawAim=m.a;f.castAge=0;f.spell="claw";
      if(Math.hypot(f.x-g.player.x,f.y-g.player.y)<680)sfx.brush(.16,1450,270,f.isPlayer?.2:.07);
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
        if(m.look!=="ember"&&m.look!=="jarl")sfx.cue(26);
      }
    }
    if(m.look==="tick"&&m.slot==="mobility")return;
    const hz=k?.hz??{wick:260,rook:112,hex:417,riptide:310,pearl:656,brine:830,dredge:88}[m.look];
    const audible=Math.hypot(f.x-g.player.x,f.y-g.player.y)<900;
    if(audible){
      if(m.look==="jarl"&&m.slot==="a"){
        f.boltVoice=(f.boltVoice||0)%3+1;
        tempestSound(g,f,"storm-bolt-"+f.boltVoice,f.x,f.y);
      }else if(m.look==="jarl"&&tempestCasts[m.slot]){
        tempestSound(g,f,tempestCasts[m.slot],f.x,f.y);
      }else if(m.look==="ember"&&m.slot==="a"){
        sfx.fireball(f.fireballAlt,f.isPlayer?1:.32);
        f.fireballAlt=!f.fireballAlt;
      }else if(m.look==="ember"&&m.slot==="r"){
        sfx.infernoLance(f.isPlayer?1:.32);
      }else if(m.look==="wick"&&m.slot==="e"){
        sfx.hook(.58,f.isPlayer?1:.4);
      }else if(m.look==="wick"&&m.slot==="q"){
        sfx.shotgun(f.isPlayer?1:.32);
      }
      else if(m.slot==="a"&&m.n===2)sfx.shotgun(f.isPlayer?1:.32);
      else if(m.slot!=="r"||!f.isPlayer)sfx.pulse(hz*({a:1,q:1.25,e:1.6,r:.65,ultimate:.55,mobility:1.15}[m.slot]),m.slot==="a"?.09:.29,f.isPlayer?.11:.045);
    }
  }else if(m.kind==="sigil"){
    if(Math.hypot(m.x-g.player.x,m.y-g.player.y)<750){
      sfx.brush(.14,780,180,.052);
      sfx.pulse(k?.hz||213,.18,.045);
    }
  }else if(m.kind==="catch"||m.kind==="reel"){
    if(f&&m.kind==="catch")f.caughtAt=g.time;
    g.spark(m.x,m.y,"#64eaff",m.kind==="catch"?10:21);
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
  }else if(m.kind==="wrath"){
    if(f)f.wrathStrike=0;
    tempestSound(g,f,"wrath",m.x,m.y);
    if(Math.hypot(m.x-g.player.x,m.y-g.player.y)<900){
      g.spark(m.x,m.y,"#ffdf86",22);
    }
  }else if(m.kind==="thunder"||m.kind==="bolt"){
    // These are zone releases, independent of how many targets were hit.
    let clip="thunderfall";
    if(m.kind==="bolt"){
      const strike=(f?.wrathStrike||0)%3+1;
      if(f)f.wrathStrike=strike;
      clip="strike-"+strike;
    }
    tempestSound(g,f,clip,m.x,m.y);
    if(Math.hypot(m.x-g.player.x,m.y-g.player.y)<860){
      g.spark(m.x,m.y,"#8afaff",14);
    }
  }else if(m.kind==="sonic"){
    g.spark(m.x,m.y,color,25);
    if(Math.hypot(m.x-g.player.x,m.y-g.player.y)<600){sfx.pulse(78,.36,.19);g.shake=3}
  }else if(m.kind==="void")g.spark(m.x,m.y,f?.look.key==="jet"?"#caff75":"#da9cff",16);
  else if(m.kind==="pickup"){
    g.spark(m.x,m.y,"#62fff2",18);
    if(f?.isPlayer){
      sfx.powerup();
      f.pickupLevel=m.level;
      g.floaters.push({x:m.x,y:m.y-18,vy:-46,text:"+"+m.xp+" XP",color:"#ffdf88",outline:"#231120",size:20,life:1,max:1});
    }
  }else if(m.kind==="trap"&&m.step===2&&f){
    f.ascend=undefined;f.pickupLevel=null;f.grapple=null;f.dodgeT=0;
    f.vx=f.vy=0;
    g.fallFX({...f,x:m.x,y:m.y});
    g.spark(m.x,m.y+105,"#7ffff0",18);
    if(f.isPlayer)sfx.pulse(78,.28,.15);
  }
  else if(m.kind==="drain"){
    g.spark(m.x,m.y,"#35ff84",20);
    if(f?.isPlayer)sfx.chime([392,587,784]);
  }
  else if(m.kind==="coin"&&f?.isPlayer)sfx.chime([988,1318]);
  else if(m.kind==="impact"){
    g.spark(m.x,m.y,f?.look.key==="jet"?"#bbff58":color,5);
    if(m.n&&f?.isPlayer){
      g.hitUntil=g.time+.13;g.finisher=!!m.lethal;
    }
  }else g.spark(m.x,m.y,color,13);
  const list=g.heroFX??=[];
  if(list.length>=48)list.shift();
  list.push({...m,color,start:g.time});
}
