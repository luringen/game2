import {sfx} from "./audio.js";

export const xp=[0,60,130,210,300,400,510,630,760,900,1050,1210];
export const kits={
  wick:{color:"#ffab41",gun:"pistol",basic:"Flintlock",passive:"Hot Barrel",trait:"Hits increase fire rate for 2.2s.",rate:.30,
    skills:[
      ["Powder Shot","Explodes on impact or at maximum range.",21,4,6,"blast"],
      ["Quickdraw","Evade forward. Empower your next three shots.",4,2,10,"boots"],
      ["Deadeye Barrage","Move and aim two pistols during the barrage.",5,1,38,"barrage"]]},
  rook:{color:"#ff6a56",gun:"shell",basic:"Blunderbuss",passive:"Iron Hull",trait:"Taking hits builds up to four armor stacks.",rate:.74,
    skills:[
      ["Anchor Slam","Strike nearby enemies and slow them for 1.65s.",22,4,7,"anchor"],
      ["Boarding Charge","Ram enemies into cover to stun them.",13,3,11,"slam"],
      ["Dreadnought","Gain armor, bonus shielding and pellet damage.",2,1,45,"hull"]]},
  hex:{color:"#d593ff",gun:"arc",basic:"Soul Bolt",passive:"Curse",trait:"Three bolts or orb hits trigger bonus damage.",rate:.49,
    skills:[
      ["Phantom Orb","Pierce enemies on the way out and back.",13,3,7,"vision"],
      ["Cursed Waters","Slow enemies and deal damage every half second.",4,1,12,"curse"],
      ["Abyssal Vortex","Pull enemies in, then detonate after 1.65s.",31,6,43,"vortex"]]},
  pearl:{color:"#59ffeb",gun:"ak",basic:"Tidal Shard",passive:"Flow",trait:"Move to build Flow. At 50+, spells heal on hit.",rate:.34,
    skills:[
      ["Piercing Tide","A high-speed jet pierces all targets.",22,4,6,"jet"],
      ["Mistform","Move faster and slip through opponents.",0,0,11,"mist"],
      ["Ocean's Wrath","Send out a wide wave, knock enemies back and heal.",29,6,40,"wave"]]}
};
export const gates=[[1,3,7],[2,4,9],[5,10,12]];
export function upgrade(look,l){
  const k=kits[look.key],i=gates.findIndex(list=>list.includes(l));
  return i>=0?k.skills[i][0]+(l===12?" · Evolved":l===gates[i][0]?" · Unlocked":" +"):l===8?k.passive+" +":k.basic+" +";
}

export function syncHero(g,f,p,phase){
  if(!p.hero?.cap)return;
  const prev=f.hero;
  f.hero=p.hero;f.maxHp=p.hero.cap;
  if(f.isPlayer){
    if(prev?.cds[3]>0&&!f.hero.cds[3]&&p.level>=5)sfx.chime([520,781,1040]);
    f.dodgeCharges=2-p.hero.dash.length;
    f.dodgeCd=p.hero.dash[0]||0;
    f.grappleCd=p.hero.hook;
  }
  if(phase==="play"&&p.level>f.level){
    f.ascend=g.time;
    g.spark(f.x,f.y,kits[p.look].color,p.level===12?30:14);
    if(f.isPlayer)sfx.chime(p.level===12?[392,494,587,784,988,1175]:p.level===5?[440,660,880,1320]:[440,554,660]);
  }
  if(phase==="hub"&&f.isPlayer){
    f.level=p.level;f.hp=p.hp;f.root=p.root;f.stun=p.stun;
    if(p.root){f.x=p.x;f.y=p.y}
  }
}

export function controls(g,f,pressed,firing,touch,mouse,interact){
  const key=f.look.key,k=kits[key],h=f.hero;
  if(!h||!k)return;
  const cursor=g.screenToWorld(mouse.cssX,mouse.cssY);
  const d=touch?310:Math.hypot(cursor.x-f.x,cursor.y-f.y);
  for(const [i,slot] of ["a","q","e","r","dance"].entries()){
    const down=i===0?firing:pressed(["","KeyQ","KeyE","KeyR","KeyT"][i]);
    const edge=down&&!f["held"+slot];
    f["held"+slot]=!!down;
    if(i===2&&interact){if(edge)g.tryUse(f);continue}
    if(!(i===0?down:edge)||h.cds[i]>0||h.buff[0]>0||f.level<([1,1,2,5,1][i]))continue;
    if(i===0&&f.cooldown>0)continue;
    if(i===0){
      f.cooldown=k.rate/(1+(key==="wick"?h.stacks*(f.level>=8?.09:.065):0));
      f.recoil=key==="rook"?7:4;
    }
    g.net.send({t:"cast",slot,a:f.angle,d:Math.round(d)});
  }
}

export function heroEvent(g,m){
  const f=g.fighters.find(f=>f.id===m.id),k=kits[m.look]||kits[f?.look.key];
  const color=k?.color||"#ffb274";
  if(m.kind==="cast"&&f){
    f.castAge=0;f.spell=m.slot;
    f.recoil=m.slot==="a"?4:6;
    if(f.isPlayer&&m.slot==="r")g.shake=2.6;
    const hz={wick:260,rook:112,hex:417,pearl:656}[m.look];
    if(Math.hypot(f.x-g.player.x,f.y-g.player.y)<900){
      sfx.pulse(hz*({a:1,q:1.25,e:1.6,r:.65}[m.slot]),m.slot==="a"?.09:.29,f.isPlayer?.11:.045);
      if(m.slot==="r")sfx.chime([hz,hz*1.5,hz*2]);
    }
  }else if(m.kind==="coin"&&f?.isPlayer)sfx.chime([988,1318]);
  else if(m.kind==="impact"){
    g.spark(m.x,m.y,color,5);
    if(m.n&&f?.isPlayer){g.hitUntil=g.time+.13;sfx.pulse(980,.08,.05)}
  }else g.spark(m.x,m.y,color,13);
  const list=g.heroFX??=[];
  if(list.length>=48)list.shift();
  list.push({...m,color,start:g.time});
}
