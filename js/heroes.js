import {sfx} from "./audio.js";

export const xp=[0,60,130,210,300,400];
export const kits={};
for(const [key,color,gun,basic,e,desc,delay,art] of [
  ["wick","#41ff96","laser","Verdant Beam","Soul Hook","Catch, reel in and stun for one second.",8,"hook"],
  ["rook","#ffac53","shell","Black Powder","Blood Pact","Fire faster and steal life for five seconds.",13,"wall"],
  ["hex","#cf89ff","arc","Void Staff","Vortex","Pull enemies into a vortex for two seconds.",10,"vortex"],
  ["pearl","#ff71dc","blade","Stormblade","Mirror Veil","Hide for 3s. Your double fires with you. Recast to return.",11,"twin"],
  ["brine","#83eeff","arc","Glacier Staff","Permafrost","Slow and damage enemies for four seconds.",9,"mist"],
  ["dredge","#ff6935","pistol","Blasting Cannon","Short Fuse","Direct hits explode. Shoot the bomb or wait three seconds.",8,"bomb"]
])kits[key]={color,gun,basic,passive:"1–2",trait:"Gun • Shotgun • Q upgrades at 6",skills:[
  ["Knife","Lethal slash. At level 6, follow with three light blades.",100,0,1.5,"blade"],
  [e,desc,0,0,delay,art],
  ["Deadeye","Press R to fire instantly through walls.",100,0,4,"sniper"]]};
export const gates=[[1],[1],[1]],portGates=gates;
export function upgrade(look,l){return ["","Sidearm","Rapid fire","Shell Shotgun + Machine gun","Level 4","Faster dash","Q • Laser saber"][l]}

export function syncHero(g,f,p,phase){
  if(!p.hero?.cap)return;
  const prev=f.hero;
  f.hero=p.hero;f.maxHp=p.hero.cap;
  if(f.isPlayer){
    if(prev?.cds[3]>0&&!f.hero.cds[3])sfx.chime([520,781,1040]);
    f.dodgeCharges=(p.hero.harbor?1:2)-p.hero.dash.length;
    f.dodgeCd=p.hero.dash[0]||0;
    f.grappleCd=p.hero.hook;
  }
  if((phase==="play"||phase==="hub"&&prev)&&p.level>f.level){
    f.ascend=g.time;
    g.spark(f.x,f.y,kits[p.look].color,p.level===6?30:14);
    if(f.isPlayer)sfx.chime(p.level===6?[392,494,587,784,988,1175]:p.level===4?[440,660,880,1320]:[440,554,660]);
  }
  if(phase==="hub"&&f.isPlayer){
    if(p.level<f.level)f.ascend=undefined;
    f.level=p.level;f.hp=p.hp;f.root=p.root;f.stun=p.stun;
    if(p.root){f.x=p.x;f.y=p.y;f.grapple=null;f.dodgeT=0}
  }
}

export function controls(g,f,pressed,firing,touch,mouse,interact){
  const key=f.look.key,k=kits[key],h=f.hero;
  if(!h||!k)return;
  const cursor=g.screenToWorld(mouse.cssX,mouse.cssY);
  const d=touch?310:Math.hypot(cursor.x-f.x,cursor.y-f.y);
  const send=slot=>g.net.send({t:"cast",slot,a:f.angle,d:Math.round(d)});
  for(const slot of ["1","2","q","e","r"]){
    const down=pressed(slot<="2"?"Digit"+slot:"Key"+slot.toUpperCase());
    const edge=down&&!f["held"+slot];
    f["held"+slot]=down;
    if(!edge)continue;
    if(slot==="e"&&interact){g.tryUse(f);continue}
    if(slot!=="r"||!h.cds[3])send(slot);
  }
  // Don't wait an extra snapshot for the last fraction of a shell reload.
  // The server still enforces the full interval, including rapid-fire buffs.
  const shotgun=h.weapon===2;
  const ready=shotgun?h.cds[0]<=Math.max(0,g.time-g.battleAt):!h.cds[0];
  if(firing&&ready&&!f.cooldown){
    send("a");f.cooldown=shotgun&&h.cds[0]?.018:.085;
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
    if(f.isPlayer&&m.slot==="r"){g.shake=4;f.recoil=8;sfx.cue(26)}
    const hz={wick:260,rook:112,hex:417,pearl:656,brine:830,dredge:88}[m.look];
    if(Math.hypot(f.x-g.player.x,f.y-g.player.y)<900){
      if(m.slot==="a"&&m.n===2)sfx.shoot(f.isPlayer?.55:.18);
      else if(m.saber)sfx.playClip(sfx.voices.saber,0,f.isPlayer?.65:.25);
      else if(m.slot!=="r"||!f.isPlayer)sfx.pulse(hz*({a:1,q:1.25,e:1.6,r:.65}[m.slot]),m.slot==="a"?.09:.29,f.isPlayer?.11:.045);
    }
  }else if(m.kind==="beam")g.spark(m.x+Math.cos(m.a)*m.length,m.y+Math.sin(m.a)*m.length,color,10);
  else if(m.kind==="coin"&&f?.isPlayer)sfx.chime([988,1318]);
  else if(m.kind==="impact"){
    g.spark(m.x,m.y,color,5);
    if(m.n&&f?.isPlayer){g.hitUntil=g.time+.13;sfx.pulse(980,.08,.05)}
  }else g.spark(m.x,m.y,color,13);
  const list=g.heroFX??=[];
  if(list.length>=48)list.shift();
  list.push({...m,color,start:g.time});
}
