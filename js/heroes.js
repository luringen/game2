import {fleet} from "./fleet.js";
import {sfx} from "./audio.js";

export const xp=[0,55,120,195,295,430,610,830,1090,1390,1720,2080,2470,2890,3340];
const upgrades=["","Sidearm + Void Sniper","Rapid fire","Shell Shotgun + Machine gun",
  "Arc Cannon","Faster dash","Phantom Blade","Speed +8%","Shotgun Mastery",
  "+8 armor per kill","Longer hook","Speed +14%","Dash every 1.25s",
  "Hook every 5s","Machine Gun Mastery","Speed +20%"];
export function powerSound(level){
  const cue=[null,14,13,12,9,8,14,13,12,14,16,14,14,13,12][level];
  if(cue)sfx.cue(cue);
  if(level===10||level===15)sfx.chime([523,659,784,1047,1319]);
}
export const kits={};
for(const [key,color,gun,basic,e,desc,delay,art] of [
  ["wick","#41ff96","laser","Verdant Beam","Soul Hook","Catch, reel in and stun for one second.",8,"hook"],
  ["rook","#ffac53","shell","Black Powder","Blood Pact","Fire faster and steal life for five seconds.",13,"wall"],
  ["hex","#cf89ff","arc","Void Staff","Vortex","Pull enemies into a vortex for two seconds.",10,"vortex"],
  ["pearl","#ff71dc","blade","Stormblade","Mirror Veil","Hide for 3s. Your double fires with you. Recast to return.",11,"twin"],
  ["brine","#83eeff","arc","Glacier Staff","Permafrost","Slow and damage enemies for four seconds.",9,"mist"],
  ["dredge","#ff6935","pistol","Blasting Cannon","Short Fuse","Direct hits explode. Shoot the bomb or wait three seconds.",8,"bomb"]
])kits[key]={color,gun,basic,passive:"1–3",trait:"Gun • Shotgun • Arc Cannon",skills:[
  ["Knife","Lethal slash. At level 6, follow with three light blades.",100,0,1.5,"blade"],
  [e,desc,0,0,delay,art],
  ["Void Sniper","Fire a piercing round through walls.",150,0,1.55,"sniper"]]};
const stormSkills={
  titan:["hull","Grow 20% and reduce incoming damage by 35% for 6s."],
  rocket:["jet","Blaze across the deck at 235% speed for 1s."],
  flight:["wave","Unfold your wings. Invulnerable and 55% faster for 2s."],
  sonic:["vortex","Fire a long-range shockwave. Knock back and stun nearby foes for 0.65s."]
};
const forms={
  mark:["barrage","Mark a distant circle"],leap:["jet","Blink up to 220 and pulse on arrival"],
  cone:["wave","Sweep a short fan"],fork:["twin","Strike two flanks at midrange"],
  trail:["bounce","Send four bursts down a line"],trap:["anchor","Arm a 4s proximity trap"],
  veil:["mist","Hide for 1.65s and pulse at departure"],guard:["hull","Gain 12 armor and pulse around you"],
  recoil:["jet","Jump back and strike ahead"],pool:["vortex","Place a field for 2.1s"]
};
const effects={blast:"32 damage",slow:"17 damage and 1.15s slow",drain:"17 damage and heal 13 per hit",
  push:"17 damage and knockback",pull:"17 damage and pull inward"};
fleet.forEach(([name,gun,spell,hex,form,effect,cd],i)=>{
  const [icon,text]=stormSkills[form]||forms[form];
  kits[name.toLowerCase()]={...kits.wick,color:"#"+hex,basic:gun,hz:154+(i*137)%647,
    skills:[kits.wick.skills[0],[spell,stormSkills[form]?text:text+" · "+effects[effect]+".",stormSkills[form]?(form==="sonic"?16:0):effect==="blast"?32:17,0,cd,icon],kits.wick.skills[2]]};
});
export const gates=[[1],[1],[1]],portGates=gates;
export function upgrade(look,l){return upgrades[l]}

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
  for(const slot of ["1","2","3","q","e","r"]){
    const down=pressed(slot<="3"?"Digit"+slot:"Key"+slot.toUpperCase());
    const edge=down&&!f["held"+slot];
    f["held"+slot]=down;
    if(!edge)continue;
    if(slot==="e"&&interact){g.tryUse(f);continue}
    if(slot!=="r"||!h.cds[3])send(slot);
  }
  // Don't wait an extra snapshot for the last fraction of a reload.
  // The server still enforces the full interval, including rapid-fire buffs.
  const ready=h.cds[0]<=Math.max(0,g.time-g.battleAt);
  if(firing&&ready&&!f.cooldown){
    send("a");f.cooldown=h.cds[0] ? .018 : .065;
  }
}

export function heroEvent(g,m){
  const f=g.fighters.find(f=>f.id===m.id),k=kits[m.look]||kits[f?.look.key];
  const color=k?.color||"#ffb274";
  if(m.kind==="cast"&&f){
    if(m.slot!=="a"||!((f.saber&&g.time-f.swingAt<.56)||(f.spell==="r"&&g.time-f.swingAt<.28))){
      f.castAge=0;f.swingAt=g.time;f.spell=m.slot;f.saber=m.saber;
    }
    f.recoil=m.slot==="a"&&m.n!==2?4:6;
    if(m.slot==="r"){
      f.recoil=8;f.voidAt=g.time;
      if(f.isPlayer){g.shake=4;sfx.cue(26)}
    }
    const hz=k?.hz??{wick:260,rook:112,hex:417,pearl:656,brine:830,dredge:88}[m.look];
    if(Math.hypot(f.x-g.player.x,f.y-g.player.y)<900){
      if(k?.hz&&m.slot==="a"&&m.n>1)sfx.pulse(hz*(m.n===2?.62:1.32),.14,f.isPlayer?.08:.03);
      if(m.slot==="a"&&m.n===3){if(f.isPlayer)sfx.cue(25)}
      else if(m.slot==="a"&&m.n===2)sfx.shoot(f.isPlayer?.55:.18);
      else if(m.saber)sfx.playClip(sfx.voices.saber,0,f.isPlayer?.65:.25);
      else if(m.slot!=="r"||!f.isPlayer)sfx.pulse(hz*({a:1,q:1.25,e:1.6,r:.65}[m.slot]),m.slot==="a"?.09:.29,f.isPlayer?.11:.045);
    }
  }else if(m.kind==="sonic"){
    g.spark(m.x,m.y,color,25);
    if(Math.hypot(m.x-g.player.x,m.y-g.player.y)<600){sfx.pulse(78,.36,.19);g.shake=3}
  }else if(m.kind==="void")g.spark(m.x,m.y,"#da9cff",16);
  else if(m.kind==="pickup"){
    g.spark(m.x,m.y,"#62fff2",18);
    if(f?.isPlayer){
      powerSound(m.level);
      f.pickupLevel=m.level;
      g.floaters.push({x:m.x,y:m.y-18,vy:-46,text:"+"+m.xp+" XP",color:"#ffdf88",outline:"#231120",size:20,life:1,max:1});
    }
  }else if(m.kind==="reset"&&f){
    f.ascend=undefined;f.pickupLevel=null;f.grapple=null;f.dodgeT=0;f.cooldown=0;f.spell=null;f.saber=false;
    g.spark(m.x,m.y,"#ffca73",18);
  }
  else if(m.kind==="coin"&&f?.isPlayer)sfx.chime([988,1318]);
  else if(m.kind==="impact"){
    g.spark(m.x,m.y,color,5);
    if(m.n&&f?.isPlayer){g.hitUntil=g.time+.13;sfx.pulse(980,.08,.05)}
  }else g.spark(m.x,m.y,color,13);
  const list=g.heroFX??=[];
  if(list.length>=48)list.shift();
  list.push({...m,color,start:g.time});
}
