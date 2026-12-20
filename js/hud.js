import {front,atlas} from "./crew.js";
import {chapters} from "./voyage.js";
import {rankLabel} from "./ranks.js";
import {seaBeast} from "./pirate.js";
import {cooldown} from "./winter.js";
import {drawCharacter} from "./draw.js";
import {rewards,KNIFE_CD,CHASE_HOOK_CD,WALL_TIME,WALL_CD} from "./power.js";

const mint="#55ffe1", gold="#ffda79", hot="#ff7952", dim="#83a6b6";
export const icons={
  devour:"M2 5Q12 0 22 5L19 17L15 21H9L5 17ZM4 5L8 13L10 4M14 4L16 13L20 5M8 20L11 16L13 20L16 16",
  vision:"M1 12Q12 -3 23 12Q12 27 1 12ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12Z",
  slam:"M5 3H19V12H5ZM9 12L12 17L15 12M2 13L6 18L1 20M22 13L18 18L23 20M7 22L12 20L17 22",
  hand:"M5 13V6Q7 3 8 6V12V3Q10 1 11 3V11V2Q13 0 14 2V12V5Q17 2 17 5V14L21 11Q23 11 22 14L15 22H8L2 13Z",
  heal:"M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z",
  boots:"M8 3h7v9l6 3v3H8ZM2 6h4M1 10h5M4 20l-2 3M8 20l-2 3",
  pierce:"M9 2v7m0 6v7m6-20v7m0 6v7M1 12h21l-5-5m5 5-5 5",
  golden:"M2 9h20v4H10l-2 7H3l2-7H2ZM13 6l3-4 3 4",
  blast:"M10 7l4-6 1 7 7-3-4 8 5 5-8-1-4 6-2-7-8 2 5-7-4-7Z",
  dash:"M2 12h10M7 5l7 7-7 7M14 5l7 7-7 7",
  blade:"M3 21l6-6m-4-3 7 7M8 13L20 2q2 8-9 14",
  hook:"M13 7a2.6 2.6 0 1 1 .1 0M13 7v9a5 5 0 1 1-10 0v-5l4 4M13 15l7-7v5",
  bomb:"M9 8l1-4 6 2-1 4M13 5l2-3h4M7 8l9 3 2 6-4 5-9-3-2-6zM7 14l7 2",
  wall:"M3 6l9-4 9 4q0 12-9 16Q3 18 3 6ZM8 9l4-2 4 2v5l-4 2-4-2Z",
  pistol:"M2 6h19v5H10l-2 8H3l2-8H2ZM14 11v4h-4",
  shell:"M2 12l5-3h15v3H10l-6 5H2ZM12 14h7",
  ak:"M2 8h14l2 2h4v3h-6l-2 5h-3l1-5H8l-3 4H3l2-5H2ZM9 6h5",
  arc:"M14 2 4 14h7l-1 8 10-13h-7Z",
  sniper:"M1 9h12v3H7l-2 4H2ZM13 10h10m-3-2v4M7 6h6m-3 0v3",
  music:"M4 10h4l5-5v14l-5-5H4ZM16 9q3 3 0 6M19 6q6 6 0 12",
};
const paths={}, portraits=new Map(), cooldowns=new WeakMap();
function icon(c,key,x,y,size,color){
  c.save(); c.translate(x-size/2,y-size/2); c.scale(size/24,size/24);
  c.lineWidth=2; c.strokeStyle=color; c.lineCap=c.lineJoin="round";
  c.stroke(paths[key]??=new Path2D(icons[key]||icons.pistol)); c.restore();
}
for(const image of [front.image,atlas])image.addEventListener("load",()=>portraits.clear(),{once:true});
function portraitArt(r){
  if(!portraits.has(r.look)){
    const a=document.createElement("canvas"); a.width=a.height=192;
    const g=a.getContext("2d"); g.translate(96,145); g.scale(3.05,3.05);
    drawCharacter(g,{x:0,y:0,angle:Math.PI/2,look:r.look,unarmed:true},0);
    portraits.set(r.look,a);
  }
  return portraits.get(r.look);
}
function portrait(c,r,x,y,size){
  if(!r)return;
  c.save();
  c.beginPath();c.arc(x,y,size*.45,0,Math.PI*2);
  c.fillStyle="#101e2b";c.fill();c.strokeStyle=gold;c.lineWidth=2;c.stroke();
  c.clip();c.drawImage(portraitArt(r),x-size/2,y-size/2,size,size);c.restore();
}
function panel(c,x,y,w,h,edge="#356071",bg="#051521ed"){
  const trim=h>=34&&w>=40;
  c.beginPath(); c.roundRect(x,y,w,h,trim?5:Math.min(10,h/4)); c.fillStyle=bg;c.fill();
  if(trim){
    c.strokeStyle="#010a11";c.lineWidth=5;c.stroke();
    const rim=c.createLinearGradient(0,y,0,y+h);
    ["#fff1b7","#9c723e","#503421","#c6964d","#ffdf89"].forEach((v,i)=>rim.addColorStop(i/4,v));
    c.strokeStyle=rim;c.lineWidth=2.6;c.stroke();
    c.beginPath();c.roundRect(x+2,y+2,w-4,h-4,4);
    c.fillStyle=rim;
    for(const a of [x+4,x+w-5])for(const b of [y+4,y+h-5])c.fillRect(a,b,2,2);
  }
  c.lineWidth=1.3;c.strokeStyle=edge;c.stroke();
  if(w>30&&h>18){
    const gloss=c.createLinearGradient(0,y,0,y+h);
    gloss.addColorStop(0,"#a4fcff21");gloss.addColorStop(.52,"#06192d00");gloss.addColorStop(1,"#01091940");
    c.fillStyle=gloss;c.fill();
    c.fillStyle="#f1c57b9c";c.fillRect(x+8,y,Math.min(w*.17,30),1.5);
  }
}
function text(c,s,x,y,n,color="white",max=999){
  c.fillStyle=color;c.font="700 "+n+"px Fredoka, sans-serif";c.fillText(s,x,y,max);
}
function line(c,x,y,w,f,color=mint){
  c.fillStyle="#334b5c";c.fillRect(x,y,w,3);
  c.fillStyle=color;c.fillRect(x,y,w*Math.max(0,Math.min(1,f)),3);
}
export function abilities(h){
  const f=h.player, n=f.dodgeCharges??2, d=f.dodgeCd||0;
  if(h.chase&&f.eaten)return [];
  let cache=cooldowns.get(f);
  if(!cache)cooldowns.set(f,cache={});
  const list=[];
  function add(id,key,action,cd=0,max=1,on=false){
    const state=cache[id]??={};
    if((state.cd>0 && !cd) || (id==="dash" && n>state.n)) state.until=h.time+.35;
    state.cd=cd; state.n=n;
    list.push({id,key,action,cd,on,fill:1-cd/max,flash:h.time<state.until&&!h.calm,
      timer:cd>0?(cd<1?cd.toFixed(1):Math.ceil(cd)):""});
  }
  if(h.chase&&f.monster){
    add("dash","SPACE","Space",f.boostCd,2.6,f.boost>0);
    add("blade","M1","Devour",f.slam?0:f.root,2,f.bite>0);
    add("bomb","M2","Slam",f.slam_at,6,f.slam>0);
    add("hook","E","KeyE",f.scan_at,11,f.vision>0);
    list.forEach((a,i)=>a.icon=["dash","devour","slam","vision"][i]);
    return list;
  }
  add("dash","SPACE","Space",n?0:d,f.dodgeCdMax,f.dodgeT>0);
  list[0].bars=[0,1].map(i=>i<n?1:i===n?1-d/f.dodgeCdMax:0);
  if(!h.chase)add("blade","Q","KeyQ",f.knifeCd,KNIFE_CD,f.knifeT>0);
  add("hook","RMB","hook",f.grappleCd,f.grappleMax||(h.chase?CHASE_HOOK_CD:f.level>=13?5:7.5),!!f.grapple);
  if(!h.chase&&f.special)
    add(f.special,h.interacting?"V":"E",h.lounge?"KeyV":"KeyE",f.specialCd,h.lounge?1:cooldown[f.special],!!(f.active||f.gold));
  if(!h.chase){
    add("bomb","CTRL","ControlLeft",f.bombCd,10);
    add("wall",f.wall?"M4":"SHIFT","shield",f.wallCd,WALL_CD,f.wall>0);
    if(f.wall)Object.assign(list.at(-1),{fill:f.wall/WALL_TIME,timer:f.wall.toFixed(1)});
  }
  return list;
}
function bar(c,h,w,height){
  const f=h.player, list=abilities(h), slots=h.chase?[]:h.slots;
  const total=list.length*57+slots.length*47+(slots.length?18:0);
  const scale=Math.min(1,(w-(w>=700?154:12))/total,height/410);
  c.save(); c.translate(Math.max(w/2-total*scale/2,Math.min(146,w-total*scale-6)),height-9);c.scale(scale,scale);
  panel(c,-6,-73,total+8,78,"#534029","#041218ed");
  if(slots.length){
    const current=slots.find(s=>s.key===h.slot+1);
    const boosts=[];
    if(current?.kind==="pistol" && f.level>=2)boosts.push("»");
    if(current?.kind==="shell" && f.level>=6)boosts.push("»");
    if(current?.kind==="ak" && f.level>=14)boosts.push("»");
    if(f.level>=10)boosts.push(f.level>=15?"✦✦✦":"✦✦");
    if(f.level>=11)boosts.push("+20%");
    if(boosts.length){
      const size=boosts.join(" ").length*8+12;
      panel(c,0,-109,size,19,dim);
      text(c,boosts.join(" "),size/2,-99,12,gold);
    }
    panel(c,0,-87,Math.max(138,slots.length*47),22,f.unlocked?gold:dim);
    text(c,"LV "+f.level+"  ·  "+(f.gold?"Golden Gun · 1":f.unlocked?rewards[f.level]:current?.name||""),Math.max(69,slots.length*23.5),-76,13,f.unlocked?gold:mint,Math.max(130,slots.length*47-6));
    for(const s of slots){
      const active=s===current, color=active?gold:dim;
      panel(c,0,-59,43,59,color,active?"#332816ef":"#061622e6");
      icon(c,s.kind,21,-40,active?32+6*(f.unlocked||0):26,color);
      text(c,s.label+"  "+(s.detail||"∞"),21,-16,13,color,39);
      if(active)line(c,5,-6,33,1-f.cooldown/(f.reloadTime||1),gold);
      c.translate(47,0);
    }
    c.translate(18,0);
  }
  for(const a of list){
    const big=["dash","blade","hook"].includes(a.id),top=big?-67:-59;
    const gem=({blade:"#b1d5ff",bomb:"#ff9953",heal:"#60ffa3",golden:gold,boots:"#ff9147",pierce:"#db98ff",wall:"#6dc5ff",blast:"#ff7854"})[a.id]||mint;
    const col=a.flash?gold:a.on?"white":a.cd||f.wall?dim:gem;
    c.shadowColor=col;c.shadowBlur=a.on&&!h.calm?10+6*Math.sin(h.time*13):a.flash?16:0;
    panel(c,0,top,51,-top,col,a.on?"#057e84":"#051421f2");c.shadowBlur=0;
    const haze=c.createRadialGradient(25,top+22,0,25,top+22,24);
    haze.addColorStop(0,gem+(a.timer?"19":"69"));haze.addColorStop(1,gem+"00");
    c.fillStyle=haze;c.fillRect(2,top+2,47,44);
    if(!a.timer){
      c.fillStyle=gem+"99";
      for(let j=0;j<7;j++)c.fillRect(7+(j*17)%37,top+6+(j*31)%28,1.4,1.4);
    }
    icon(c,a.icon||a.id,25,top+21,big?29:23,a.timer?"#335067":col);
    if(a.timer){
      c.beginPath();c.moveTo(25,top+21);c.arc(25,top+21,18,Math.PI*(2*a.fill-.5),1.5*Math.PI);
      c.fillStyle="#010813b3";c.fill();
      c.beginPath();c.arc(25,top+21,17,-Math.PI/2,Math.PI*(2*a.fill-.5));
      c.strokeStyle=mint;c.lineWidth=2;c.stroke();
      text(c,a.timer,25,top+21,18);
    }
    text(c,a.key,25,-16,11,col);
    if(a.bars)a.bars.forEach((v,i)=>line(c,4+i*23,-7,20,v));
    else line(c,5,-7,41,a.fill,col);
    c.translate(57,0);
  }
  c.restore();
}
function header(c,h,w){
  const tiny=w<600, mid=w/2, tw=tiny?64:100, width=Math.min(158,(w-tw-14)/4);
  const seconds=Math.max(0,Math.ceil(h.remaining||0)), urgent=!h.lounge&&seconds<=10;
  const col=urgent||h.chase?hot:mint;
  if(urgent&&!h.calm){ c.shadowColor=hot; c.shadowBlur=13+8*Math.sin(h.time*10); }
  panel(c,mid-tw/2,5,tw,43,col,urgent?"#481523ee":"#041624f5");c.shadowBlur=0;
  text(c,h.lounge?"LOBBY":h.overtime?"OT":Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"),mid,27,tiny?19:25,col);
  h.rows.slice(0,4).forEach((r,i)=>{
    const x=mid+(i%2?tw/2+3: -tw/2-width)-(i%2?-1:1)*Math.floor(i/2)*width;
    const color=r.team==="red"?hot:r.team==="blue"?"#68bdff":r.isPlayer?mint:r.monster?hot:"#f5faff";
    panel(c,x,7,width-3,37,r.isPlayer?mint:"#34536a",r.isPlayer?"#063d44ee":"#071625e8");
    portrait(c,r,x+16,tiny?19:25,tiny?26:36);
    if(h.mode==="dm"&&h.phase==="play"&&h.player.nemeses?.includes(r.id)){
      panel(c,x+3,39,width-9,15,"#fa5974","#681636");
      text(c,"NEMESIS",x+width/2,47,10,"#fff",width-13);
    }
    text(c,r.name,tiny?x+width/2:x+width/2+3,tiny?36:25,tiny?10:14,color,tiny?width-9:width-66);
    text(c,r.monster?"☠":h.mode==="hill"?Math.floor(r.objective):h.mode==="ctf"?r.objective:r.frags,x+width-18,tiny?19:25,15,r.monster?hot:gold);
    if(r.team && !h.lounge){
      c.fillStyle=r.team==="blue"?"#429aff":hot;
      c.fillRect(x+8,43,width-19,3);
    }
    c.fillStyle=h.linked?mint:hot;c.beginPath();c.arc(x+5,11,3,0,7);c.fill();
    if(r.bounty&&!h.lounge&&!h.chase)text(c,"♛",x+27,10,16,gold);
  });
  if(!h.lounge&&h.mode==="dm"&&h.phase==="play"&&!h.duelTitle&&!h.chest&&!h.player.drain){
    const chapter=chapters[Math.min(3,Math.max(0,Math.floor((300-seconds)/75)))];
    panel(c,mid-84,56,168,22,chapter.light,"#071522e6");
    text(c,chapter.name,mid,67,13,chapter.light,158);
  }
  if(h.player.drain>0&&!h.duelTitle){
    const y=h.chest?98:59;
    panel(c,mid-78,y,156,25,"#54ff9c","#082924ee");
    text(c,"LIFESTEAL  "+Math.ceil(h.player.drain)+"s",mid,y+13,15,"#75ffb1");
  }
  if(!h.lounge&&h.mode==="dm"&&h.phase==="play"&&h.duelTitle){
    const span=Math.min(244,w*.6);
    panel(c,mid-span/2,59,span,27,gold,"#09172af2");
    text(c,h.duelTitle,mid,73,16,gold,span-16);
  }
  if(h.chest&&!h.duelTitle){
    const t=h.chest,dx=t.x-h.player.x,dy=t.y-h.player.y;
    const hint=t.owner==="contested"?"CONTESTED":t.owner===h.player.id?"STAY IN THE RING":
      Math.abs(dx)>Math.abs(dy)?(dx<0?"WEST":"EAST"):(dy<0?"NORTH":"SOUTH");
    const span=Math.min(264,w*.62);
    panel(c,mid-span/2,58,span,31,gold);
    text(c,"GOLD CHEST   /   "+hint+"   /   "+Math.ceil(t.left)+"s",mid,72,13,gold,span-12);
    line(c,mid-span/2+6,84,span-12,t.progress,mint);
  }
  if(!h.lounge&&h.mode==="ctf"){
    const half=Math.min(178,w*.47);
    panel(c,mid-half,52,half*2,32,mint);
    h.flags.forEach(flag=>{
      const side=flag.team==="blue"?-1:1;
      const status=flag.carrier===h.player.id?"YOURS":flag.state==="carried"?"TAKEN":flag.state==="home"?"HOME":"DROP "+Math.ceil(flag.left);
      text(c,flag.team.toUpperCase()+"  "+h.ctf[flag.team]+" / 3  ·  "+status,mid+side*half/2,68,14,side<0?"#68bdff":"#ff6375",half-8);
    });
    if(h.flagMessage){
      panel(c,mid-113,87,226,24,gold);
      text(c,h.flagMessage,mid,99,13,gold);
    }else if(h.flags.some(flag=>flag.carrier===h.player.id)){
      const team=h.player.team;
      const base=h.flags.find(flag=>flag.team===team);
      const home=team==="blue"?"← BLUE":"RED →";
      panel(c,mid-113,87,226,24,gold);
      text(c,base?.state==="home"?"RETURN TO BASE   "+home:"RECOVER YOUR FLAG FIRST",mid,99,13,gold);
    }
  }
  if(!h.lounge&&h.mode==="hill"){
    const owner=h.rows.find(r=>r.id===h.control);
    const col=h.control==="contested"?hot:owner?.color||gold, half=Math.min(w*.47,185);
    panel(c,mid-half,52,half*2,36,col);
    text(c,(h.overtime?"OVERTIME  ":"YOU  ")+(h.player.objective||0).toFixed(2)+" pts",mid-half*.54,68,14,gold,half*.86);
    text(c,owner?owner.name+"  "+owner.objective.toFixed(2)+" pts":h.control?"CONTESTED · PAUSED":"TAKE THE HILL",mid+half*.45,68,14,"#fff",half);
    line(c,mid-half+8,80,half*2-16,(h.player.objective||0)/45,h.control==="contested"?hot:mint);
    if(h.rush){
      const label="CROWN RUSH   ·   "+Math.ceil(h.rush)+"s   ·   2× CENTER";
      const size=Math.min(246,w*.58);
      panel(c,mid-size/2,91,size,24,gold);
      text(c,label,mid,103,13,gold,size-10);
    }
    if(h.point&&h.control===h.player.id)text(c,"+1",mid,h.rush?127:101,17,mint);
  }
}
function intro(c,h,w,height){
  const mid=w/2,y=height/2, n=(h.phase==="ready"||h.phase==="versus"&&h.mode==="monster")?(h.remaining>1.98?3:h.remaining>1.04?2:1):Math.max(1,Math.ceil(h.remaining));
  c.save();c.translate(mid,y);
  const k=Math.min(1,w/690,height/510);c.scale(k,k);
  if(h.phase==="outro"){
    panel(c,-186,-height*.23-38,372,76,mint);
    text(c,"MATCH OVER",0,-height*.23-12,24,mint);
    text(c,"Results coming up",0,-height*.23+16,18);
  }else if(h.mode==="ctf"&&h.phase==="ready"&&h.player.team){
    const blue=h.player.team==="blue",accent=blue?"#74ccff":"#ff7685";
    const team=blue?"BLUE":"RED",enemy=blue?"RED":"BLUE";
    panel(c,-294,-115,588,230,accent,blue?"#082853f7":"#490e24f7");
    text(c,"YOU ARE ON", -64,-83,17,"#fff4cd");
    text(c,team+" CREW",-64,-42,43,accent);
    const crew=h.rows.filter(r=>r.team===h.player.team);
    crew.forEach((r,i)=>{
      const x=-64+(i-(crew.length-1)/2)*190;
      portrait(c,r,x-67,16,46);
      text(c,r.isPlayer?"YOU":r.name,x+24,16,18,r.isPlayer?gold:"white",122);
    });
    text(c,"STEAL THE "+enemy+" FLAG",-64,79,20,"#fff4cd");
    panel(c,151,-67,116,134,accent);
    text(c,n,209,0,74,accent);
  }else if(h.phase==="reveal"){
    const chosen=h.rows.find(r=>r.id===h.selected);
    panel(c,-192,-63,384,126,gold);
    text(c,"THE MONSTER IS",0,-35,22,gold);
    if(chosen){
      portrait(c,chosen,-124,17,78);
      text(c,chosen.name,32,17,31,chosen.isPlayer?mint:"white",238);
    }
  }else if(h.phase==="triumph"){
    // The final impact is rendered in world space.
  }else if(h.phase==="versus"){
    const m=h.rows.find(r=>r.monster), others=h.rows.filter(r=>!r.monster);
    const bg=c.createLinearGradient(-340,0,340,0);
    bg.addColorStop(0,"#751e25f7");bg.addColorStop(.5,"#080f20fa");bg.addColorStop(1,"#07434aef");
    panel(c,-335,-135,670,270,hot,bg);
    text(c,h.mode==="monster"?"MONSTER MODE · SURVIVE THE HUNT":"MONSTER FINALE – ONE LAST CHANCE!",0,-103,26,gold);
    seaBeast(c,{x:-184,y:-6,angle:Math.PI/2,r:25,bite:n===1?.18:0},h.time,false,h.calm);
    portrait(c,m,-294,69,46);
    text(c,m?.name||"",-176,75,22,hot,180);
    text(c,h.mode==="monster"&&h.remaining<=3?n:"VS",0,0,75+(h.calm?0:6*Math.sin(h.time*6)),gold);
    others.forEach((r,i)=>{portrait(c,r,105,-56+i*56,58);text(c,r.name,221,-56+i*56,19,r.isPlayer?mint:"white",164);});

  }else{
    panel(c,-192,-63,384,126,mint);
    if(h.phase==="freeze"){
      const r=h.rows[Math.floor(Math.max(0,5-h.remaining)*9)%Math.max(1,h.rows.length)];
      text(c,"WHO WILL HUNT?",0,-35,23,hot);
      portrait(c,r,-124,17,78);text(c,r?.name||"",32,17,31,"white",238);
    }else text(c,h.fight?"GO!":n,0,0,h.fight?60:84+(h.calm?0:20*(h.remaining%1)),h.fight?gold:mint);
  }
  c.restore();
}
// Open compass rose: stationary center, brass bezel and a red north needle.
function compassSight(c,{x,y},golden){
  c.save();
  c.translate(x,y);
  c.lineJoin="round";
  c.lineCap="round";
  const edge="#081423";
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);c.fillStyle="#10192a";c.fillRect(8,8,4,4);
    c.fillStyle=golden?"#ffe567":"#73ffed";c.fillRect(9,9,2,2);
  }
  for(let i=0;i<4;i++){
    c.beginPath();c.arc(0,0,12.5,.29,Math.PI/2-.29);
    c.strokeStyle=edge;c.lineWidth=3.8;c.stroke();
    c.strokeStyle=golden?"#fff6b3":"#ffce70";c.lineWidth=1.65;c.stroke();
    c.beginPath();c.moveTo(0,-5);c.lineTo(-2.6,-13);
    c.lineTo(0,i===0?-19:-16);c.lineTo(2.6,-13);c.closePath();
    c.strokeStyle=edge;c.lineWidth=2.8;c.stroke();
    c.fillStyle=i===0?"#ff6748":golden?"#ffcf49":"#fffaf0";c.fill();
    c.beginPath();c.moveTo(0,-6);c.lineTo(0,-13);c.lineTo(2.4,-13);c.closePath();
    c.fillStyle=i===0?"#ffeac4":"#cf933c";c.fill();
    c.rotate(Math.PI/2);
  }
  c.beginPath();c.arc(0,0,1.55,0,Math.PI*2);
  c.strokeStyle=edge;c.lineWidth=2.4;c.stroke();
  c.fillStyle=golden?"#ffe45e":"#59fff2";c.fill();
  c.restore();
}

export function arenaHud(c,h,w,height){
  c.save();c.textAlign="center";c.textBaseline="middle";
  if(["freeze","reveal","triumph"].includes(h.phase)){
    c.fillStyle="rgba(1,5,20,"+(h.phase==="freeze"?h.remaining*.16:.45)+")";c.fillRect(0,0,w,height);
  }
  if(h.phase==="ready")for(const row of h.rows)portraitArt(row);
  if(!h.frozen&&!h.chase)header(c,h,w);
  if(h.prompt&&!h.touch&&!h.frozen){
    panel(c,w/2-80,55,160,29,mint);
    text(c,h.prompt,w/2,70,15,mint,146);
  }
  if(h.fight&&h.chase)text(c,"GO!",w/2,height*.32,34,gold);
  else if(h.frozen||h.fight)intro(c,h,w,height);
  if(!h.frozen){
    if(!h.touch&&!(h.chase&&h.player.eaten))bar(c,h,w,height);
    if(!h.touch){
      const y=height-(w<700?140:43);
      const over=h.crosshair.x>=12 && h.crosshair.x<=134 && h.crosshair.y>=y && h.crosshair.y<=y+32;
      c.shadowColor=mint; c.shadowBlur=over?7:0;
      panel(c,12,y,122,32);
      icon(c,"music",29,y+16,20,h.musicMuted?dim:mint);
      if(h.musicMuted)text(c,"╱",29,y+16,22,hot);
      line(c,51,y+15,83,h.musicVolume);text(c,"●",51+83*h.musicVolume,y+16,14,mint);c.shadowBlur=0;
    }
    if(h.card&&!h.board&&!h.lounge&&h.phase==="play"){
      const {killer,source}=h.card;
      const rank=killer.rating==null?(killer.name.endsWith("[BOT]")?"BOT":"GUEST"):rankLabel(killer.rating);
      const width=Math.min(w*.88,306),x=(w-width)/2,y=height-(h.touch?63:146);
      c.save();c.globalAlpha=Math.min(1,(h.card.until-h.time)*4);
      panel(c,x,y,width,54,hot,"#061524f5");
      portrait(c,killer,x+27,y+26,45);
      text(c,"SLAIN BY  /  "+rank,x+width/2+20,y+15,12,hot,width-64);
      text(c,killer.name+"   ·   "+source,x+width/2+20,y+35,16,"#fff",width-64);
      c.restore();
    }
    if(h.board&&!h.chase){
      const x=w/2,y=height/2;
      c.save();
      c.translate(x,y);
      const scale=Math.min(1,(w-16)/404,(height-16)/232);
      c.scale(scale,scale);
      panel(c,-202,-116,404,232,mint);
      text(c,"PLAYER",-90,-93,14,mint);
      text(c,h.mode==="hill"?"HILL":h.mode==="ctf"?"CAPS":"FRAGS",27,-93,14,gold);
      text(c,"DEATHS",88,-93,14,dim);
      text(c,"POWERUPS",156,-93,13,mint);
      h.rows.forEach((r,i)=>{
        const cy=-51+i*42;
        portrait(c,r,-174,cy,38);
        text(c,r.name,-80,cy,15,r.isPlayer?mint:"white",136);
        text(c,["hill","ctf"].includes(h.mode)?Math.floor(r.objective):r.frags,27,cy,17,gold);
        text(c,r.deaths,88,cy,16);
        text(c,r.powerups,156,cy,17,mint);
      });
      c.restore();
    }
  }
  if(!h.touch&&!h.frozen&&h.crosshair)compassSight(c,h.crosshair,h.player.gold);
  c.restore();
}
