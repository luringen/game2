import {duels} from "./duels.js";
import {duelEvent} from "./duel-art.js";
import {surfEvent} from "./riptide.js";
import {jetSound} from "./jet.js";
import {crew} from "./crew.js";
import {fleet} from "./fleet.js";
import {sfx} from "./audio.js";

export const xp=[0,55,120,185,255,325,400,480,565,655,750,850,1030,1270,1580];
const upgrades=["","Pistol","Rapid Pistol","Machine Gun","Speed +8%","Speed +13%",
  "Rapid Machine Gun","Speed +16%","Shotgun","Faster Dash","Rapid Shotgun",
  "Laser Sword (Q)","Arc Cannon","Speed +20%","+8 armor per kill","Hook speed +25%"];
export function powerSound(level){
  const cue=[null,14,13,12,9,8,14,13,12,14,16,14,14,13,12][level];
  if(cue)sfx.cue(cue);
  if(level===10||level===15)sfx.chime([523,659,784,1047,1319]);
}
export const kits={};
for(const [key,color,gun,basic,e,desc,delay,art] of [
  ["wick","#41ff96","laser","Verdant Beam","Soul Hook","Catch, pull halfway, then reel in and stun for 1s.",8,"hook"],
  ["rook","#ff596a","shell","Black Powder","Blood Pact","Fire faster and steal life for five seconds.",13,"wall"],
  ["hex","#cf89ff","arc","Void Staff","Vortex","Pull enemies into a vortex for two seconds.",10,"vortex"],
  ["pearl","#b5caff","blade","Moonstaff","Mirror Veil","Hide for 3s. Your double fires with you. Recast to return.",11,"twin"],
  ["brine","#83eeff","arc","Glacier Staff","Blizzard","Slow and damage enemies for four seconds.",9,"mist"],
  ["dredge","#ff6935","pistol","Blasting Cannon","Short Fuse","Direct hits explode. Shoot the bomb or wait three seconds.",8,"bomb"]
])kits[key]={color,gun,basic,passive:"1–3",trait:"Gun • Shotgun • Arc Cannon",skills:[
  ["Knife","Lethal slash. At level 11, follow with three light blades.",100,0,1,"blade"],
  [e,desc,0,0,delay,art],
  ["Void Sniper","Fire a piercing round through walls.",150,0,1.55,"sniper"]]};

kits.riptide={
  color:"#44edff",gun:"pistol",basic:"Reef Fang",passive:"Saltbite",
  trait:"Hit with a different ability within 3s for +8 damage.",
  primary:["Reef Fang","Aim a single shark tooth. 23 damage per click.",23,0,1.5,"jet"],
  secondary:["Undertow","Pull after 1.6s for 9. Tap again after 0.32s to collapse early.",9,0,7,"vortex"],
  skills:[
    ["Breakwater","Guard 0.48s, then slash for 16. Block a shot for 32 + knockback.",16,0,6,"hull"],
    ["Tidal Wall","Lift for 0.75s and mark for Saltbite. Cover splits the wave.",6,0,10,"wave"],
    ["Deadwater Maw","After 1.05s, bite the marked area for 46. Dash out or find cover.",46,0,19,"devour"]
  ]
};

const stormSkills={
  rewind:["rewind","Retrace your last 3 seconds in four blinks. Restore your position and HP from that moment."],
  titan:["hull","Grow 20% and reduce incoming damage by 35% for 6s."],
  rocket:["jet","Blaze across the deck at 235% speed for 1s."],
  flight:["wave","Unfold your wings. Invulnerable and 55% faster for 2s."],
  claws:["blade","Claws only for 10s. Immune to knives and laser swords."]
};
fleet.forEach(([name,gun,spell,hex,form,effect,cd],i)=>{
  const [icon,text]=stormSkills[form];
  kits[name.toLowerCase()]={...kits.wick,color:"#"+hex,basic:gun,hz:154+((50+i)*137)%647,
    skills:[kits.wick.skills[0],[spell,text,form==="claws"?20:0,0,cd,icon],kits.wick.skills[2]]};
});
for(const [key,d] of Object.entries(duels)){
  kits[key]={...kits[key],...d,basic:d.a[0],primary:d.a,secondary:d.m,skills:[d.q,d.e,d.r]};
}
export const gates=[[1],[1],[1]],portGates=gates;
export function upgrade(look,l){return kits[look.key]?.primary?(l===14?"Armor on kill":l===15?"Faster hook":kits[look.key].passive):upgrades[l]}

export function syncHero(g,f,p,phase){
  if(!p.hero?.cap)return;
  const prev=f.hero;
  if(prev&&prev.weapon!==p.hero.weapon)f.swapAt=g.time;
  f.hero=p.hero;f.maxHp=p.hero.cap;
  if(f.isPlayer){
    f.dodgeCdMax=p.hero.dashMax;
    f.dodgeCharges=(p.hero.harbor?1:2)-p.hero.dash.length;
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
  const send=slot=>g.net.send({t:"cast",slot,a:f.angle,d:Math.round(d)});
  const customKit=!!k.primary;
  if(customKit){
    if(mouse.pullTap||touch?.taps.has("pull"))send("m");
    if(mouse.shotTap||touch?.firing&&!f.heldFang)send("a");
    f.heldFang=!!touch?.firing;
  }
  for(const slot of customKit?["q","e","r"]:["1","2","3","q","e","r"]){
    const down=pressed(slot<="3"?"Digit"+slot:"Key"+slot.toUpperCase());
    const edge=down&&!f["held"+slot];
    f["held"+slot]=down;
    if(!edge||key==="echo"&&h.storm>0)continue;
    if(slot==="e"&&interact){g.tryUse(f);continue}
    if(customKit||slot!=="r"||!h.cds[3])send(slot);
  }
  // Don't wait an extra snapshot for the last fraction of a reload.
  // The server still enforces the full interval, including rapid-fire buffs.
  const ready=h.cds[0]<=Math.max(0,g.time-g.battleAt);
  if(!customKit&&firing&&ready&&!f.cooldown){
    send("a");f.cooldown=h.cds[0] ? .018 : .065;
  }
}

export function heroEvent(g,m){
  const f=g.fighters.find(f=>f.id===m.id),k=kits[m.look]||kits[f?.look.key];
  const color=k?.color||"#ffb274";
  if(m.kind==="duel")return duelEvent(g,m,f);
  if(m.kind==="surf"){
    surfEvent(g,m,f);
    return;
  }
  if(m.kind==="trainingKill"){
    const look=crew[m.look];
    const victim={...g.trainingActors?.get(m.target),id:m.target,look,name:look.name,x:m.x,y:m.y,angle:m.a};
    g.fallFX(victim);
    g.trainingActors?.delete(m.target);
    if(f?.isPlayer){
      sfx.frag(m.streak,m.combo);
      g.celebrate({name:f.name,isPlayer:true,streak:m.streak},victim,false,m.combo);
    }
    return;
  }
  if(m.kind==="land"&&f){
    f.x=f.tx=m.x;f.y=f.ty=m.y;f.grapple=null;f.dodgeT=0;
    g.spark(m.x,m.y,"#59f7eb",9);return;
  }
  if(m.kind==="cast"&&f){
    if(m.claws){
      f.clawAt=g.time;f.clawSide=-(f.clawSide||1);f.clawAim=m.a;f.castAge=0;f.spell="claw";
      if(Math.hypot(f.x-g.player.x,f.y-g.player.y)<680)sfx.brush(.16,1450,270,f.isPlayer?.2:.07);
      return;
    }
    if(m.slot!=="a"||!((f.saber&&g.time-f.swingAt<.56)||(f.spell==="r"&&g.time-f.swingAt<.28))){
      f.castAge=0;f.swingAt=g.time;f.spell=m.slot;f.saber=m.saber;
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
      if(f.isPlayer){g.shake=4;sfx.cue(26)}
    }
    if(m.look==="tick"&&m.slot==="e")return;
    const hz=k?.hz??{wick:260,rook:112,hex:417,riptide:310,pearl:656,brine:830,dredge:88}[m.look];
    const audible=Math.hypot(f.x-g.player.x,f.y-g.player.y)<900;
    if(m.look==="jet"&&m.slot==="a"&&m.n===3){
      if(audible)jetSound(m,f);
      return;
    }
    if(audible){
      if(m.look==="wick"&&m.slot==="e")sfx.hook(.58,f.isPlayer?1:.4);
      else if(m.slot==="a"&&m.n===3){
        if(k?.hz)sfx.pulse(hz*1.32,.14,f.isPlayer?.08:.03);
        if(f.isPlayer)sfx.cue(25);
      }else if(m.slot==="a"&&m.n===2)sfx.shotgun(f.isPlayer?1:.32);
      else if(m.saber)sfx.playClip(sfx.voices.saber,0,f.isPlayer?.65:.25);
      else if(m.slot!=="r"||!f.isPlayer)sfx.pulse(hz*({a:1,q:1.25,e:1.6,r:.65}[m.slot]),m.slot==="a"?.09:.29,f.isPlayer?.11:.045);
    }
  }else if(m.kind==="catch"||m.kind==="reel"){
    g.spark(m.x,m.y,"#58ff92",m.kind==="catch"?10:21);
    if(f?.isPlayer)sfx.impact(m.kind==="catch"?1.3:.85);
  }else if(m.kind==="rewind"){
    if(f){
      f.x=f.tx=m.tx;f.y=f.ty=m.ty;f.grapple=null;f.dodgeT=0;
      f.rewindAt=g.time;
    }
    const distance=Math.hypot(m.x-g.player.x,m.y-g.player.y);
    if(distance<820)sfx.rewind(m.n,f?.isPlayer?1:.5*(1-distance/820));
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
      if(!m.lethal&&g.time>=(g.confirmAt||0)){
        sfx.impact();
        g.confirmAt=g.time+.09;
      }
    }
  }else g.spark(m.x,m.y,color,13);
  const list=g.heroFX??=[];
  if(list.length>=48)list.shift();
  list.push({...m,color,start:g.time});
}
