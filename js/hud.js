import {weapon,cutlass} from "./arsenal.js";
import {portHud} from "./harbor.js";
import {kits,xp,gates as baseGates,portGates,upgrade} from "./heroes.js";
import {portraitSources} from "./crew.js";
import {chapters} from "./voyage.js";
import {rankLabel} from "./ranks.js";
import {seaBeast} from "./pirate.js";
import {cooldown} from "./winter.js";
import {drawCharacter} from "./draw.js";
import {rewards,KNIFE_CD,CHASE_HOOK_CD,WALL_TIME,WALL_CD} from "./power.js";

const mint="#55ffe1", gold="#ffda79", hot="#ff7952", dim="#83a6b6";
export const icons={
  bounce:"M2 3V21M22 3V21M6 20L17 12 6 4M6 10V4H12",
  twin:"M3 21L19 5 22 2 21 8 8 18M4 14L10 20M21 21L5 5 2 2 3 8 16 18M20 14L14 20",
  barrage:"M2 3L12 13 9 16 6 13 3 16 1 13 5 9 1 5ZM22 3L12 13 15 16 18 13 21 16 23 13 19 9 23 5ZM9 20L12 17 15 20",
  anchor:"M15 5A3 3 0 1 1 9 5A3 3 0 1 1 15 5M12 8V22M6 10H18M2 13Q3 20 12 22Q21 20 22 13M2 13L6 15M22 13L18 15",
  hull:"M4 10V4L8 7 12 2 16 7 20 4V10M2 14L12 10 22 14 18 20 12 23 6 20ZM12 10V22M6 16L8 17M18 16L16 17",
  curse:"M5 10Q2 2 12 2Q22 2 19 10L16 12V15H8V12ZM9 8L10 9M15 8L14 9M6 16Q-3 19 12 22Q27 19 18 16",
  vortex:"M3 21C24 24 27 3 13 4S1 22 13 18Q21 15 15 10Q10 7 9 13L12 14M2 9Q4 3 10 2",
  jet:"M2 15L22 4 11 19 12 13ZM3 21L8 17M15 21L21 13",
  mist:"M2 8H12C19 8 15 0 11 4M5 12H19C24 12 23 6 20 6M2 16H13C20 16 16 24 12 20",
  wave:"M1 19C8 19 5 3 16 3Q22 3 23 10C14 3 12 18 22 16Q20 22 12 21ZM8 18L11 13M3 9L5 7",
  devour:"M2 5Q12 0 22 5L19 17L15 21H9L5 17ZM4 5L8 13L10 4M14 4L16 13L20 5M8 20L11 16L13 20L16 16",
  vision:"M1 12Q12 -3 23 12Q12 27 1 12ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12Z",
  slam:"M5 3H19V12H5ZM9 12L12 17L15 12M2 13L6 18L1 20M22 13L18 18L23 20M7 22L12 20L17 22",
  hand:"M5 13V6Q7 3 8 6V12V3Q10 1 11 3V11V2Q13 0 14 2V12V5Q17 2 17 5V14L21 11Q23 11 22 14L15 22H8L2 13Z",
  heal:"M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z",
  boots:"M8 3h7v9l6 3v3H8ZM2 6h4M1 10h5M4 20l-2 3M8 20l-2 3",
  pierce:"M9 2v7m0 6v7m6-20v7m0 6v7M1 12h21l-5-5m5 5-5 5",
  golden:"M2 9h20v4H10l-2 7H3l2-7H2ZM13 6l3-4 3 4",
  blast:"M10 7l4-6 1 7 7-3-4 8 5 5-8-1-4 6-2-7-8 2 5-7-4-7Z",
  rewind:"M4 10a9 9 0 1 1 1 7M4 4v6h6M12 6v6l-4 3",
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
for(const image of portraitSources)image.addEventListener("load",()=>portraits.clear(),{once:true});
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
  const gates=h.port?portGates:baseGates;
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
      timer:cd>0?(cd<1||key==="Q"||key==="R"?(Math.ceil(cd*10)/10).toFixed(1):Math.ceil(cd)):""});
  }
  const k=kits[f.look.key];
  if(!k)return [];
  const state=f.hero;
  for(let i=0;i<3;i++){
    const [name,desc,base,step,delay,art]=k.skills[i];
    const rank=gates[i].filter(v=>v<=f.level).length;
    const cd=state?.cds[i+1]||0, key="QER"[i];
    const max=delay-Math.max(0,rank-1)*(i===2?3:.6);
    add(["blade","hand","bomb"][i],key,"Key"+key,cd,max,i===2&&!!state?.buff[0]);
    Object.assign(list.at(-1),{name,desc,rank,next:gates[i][rank],icon:art,damage:base+step*Math.max(0,rank-1),max});
    if(i===0&&state?.saber)Object.assign(list.at(-1),{name:"Laser Sword",desc:"Lethal slash, then three blades for 12 damage each."});
    const windowLeft=i===1?state?.buff[2]:i===2&&state?.steps?state.window:0;
    if(windowLeft)Object.assign(list.at(-1),{on:true,recast:i===1?"RETURN":state.steps+" LEFT",fill:windowLeft/(5)});
    if(!rank)Object.assign(list.at(-1),{timer:"L"+gates[i][0],fill:0,locked:true});
  }
  add("hook","M2","hook",f.grappleCd,state?.hookMax??7.5,!!f.grapple);
  Object.assign(list.at(-1),{name:"Grappling Hook",desc:h.port?"Cross water to the opposite pier.":"Pull yourself to solid cover.",rank:1,max:state?.hookMax??7.5});
  add("wall","SHIFT","shield",f.wallCd,WALL_CD,f.wall>0);
  Object.assign(list.at(-1),{name:"Shield",desc:h.port?"Block frontal shots.":"Block frontal shots. Mouse 1 lowers the shield.",rank:1,max:WALL_CD});
  add("dash","SPACE","Space",n?0:d,f.dodgeCdMax||2,f.dodgeT>0);
  Object.assign(list.at(-1),{name:"Dash",desc:"Evade in your movement direction.",rank:1,max:state?.dashMax??2,bars:(h.port?[0]:[0,1]).map(i=>i<n?1:i===n?1-d/(f.dodgeCdMax||2):0)});
  return list;
}
function bar(c,h,w,height){
  const f=h.player,k=kits[f.look.key],level=f.level||1,s=f.hero;
  if(!k||!s)return;
  c.save();
  c.translate(13,w<1270?60:12);
  panel(c,28,3,200,h.port?86:62,gold);
  portrait(c,f,34,32,74);
  text(c,f.name+"   ·   Lv "+level,145,20,14,gold,143);
  const hp=c.createLinearGradient(0,32,0,53);
  hp.addColorStop(0,"#85f590");hp.addColorStop(1,"#08754d");
  c.fillStyle="#44152a";c.fillRect(73,32,144,21);
  c.fillStyle=hp;c.fillRect(73,32,144*f.hp/s.cap,21);
  text(c,f.hp+" / "+s.cap+(f.shield?"  +"+f.shield:""),145,43,13);
  if(h.port)text(c,"Bag "+s.wallet+"   •   Ship "+(h.port.ships.find(a=>a.id===f.id)?.gold||0),129,74,14,gold);
  c.restore();
  c.save();c.translate(w/2,height-10);
  const scale=Math.min(1,w/690);c.scale(scale,scale);
  panel(c,-248,-104,496,104,gold);
  const ratio=level>=15?1:(s.xp-xp[level-1])/(xp[level]-xp[level-1]);
  c.fillStyle="#271738";c.fillRect(-240,-99,480,17);
  c.fillStyle=level>=15?"#b07824":"#a052f3";c.fillRect(-240,-99,480*ratio,17);
  c.fillStyle="#e1aeff";c.fillRect(-240,-99,480*ratio,3);
  for(let i=1;i<20;i++){c.fillStyle="#090d2588";c.fillRect(-240+i*24,-99,1,17)}
  text(c,level>=15?"MAX LEVEL   •   15 / 15   •   HOOK SPEED +25%":s.xp+" / "+xp[level]+" XP   •   Next  "+upgrade(f.look,level+1),0,-90,12);
  const list=abilities(h);
  for(const [i,a] of list.entries()){
    const x=-195+i*78,y=-48,col=a.locked?dim:i===1?k.color:i<3?gold:mint;
    const bg=c.createRadialGradient(x,y,1,x,y,39);
    bg.addColorStop(0,col+"80");bg.addColorStop(1,"#04101e");
    panel(c,x-31,y-29,62,58,col,bg);
    c.shadowBlur=7;c.shadowColor=col;
    if(i===0||i===2){
      c.save();c.translate(x,y);c.rotate(-.64);
      const n=i===0?41:62;c.scale(54/n,54/n);
      if(i===0&&s.saber){c.scale(.41,.41);c.translate(-59,-12);cutlass(c,.5,true)}
      else weapon(c,i===0?"knife":"sniper",-n/2,-1);
      c.restore();
    }else icon(c,a.icon||a.id,x,y,38,col);
    if(i===1){
      c.save();c.translate(x,y);c.rotate(.26);
      for(let n=0;n<12;n++){c.rotate(Math.PI/6);c.fillStyle=col;c.fillRect(0,-26,1,n%3?2:5)}
      c.restore();
    }c.shadowBlur=0;
    if(a.timer){
      c.beginPath();c.moveTo(x,y);c.arc(x,y,29,-Math.PI/2,Math.PI*(1.5-2*a.fill));c.fillStyle="#02091bd9";c.fill();
      text(c,a.timer,x,y,19);
    }
    text(c,a.recast||a.key,x,-10,12,col);
    if(Math.abs(h.crosshair?.x-w/2-x*scale)<32*scale&&Math.abs(h.crosshair.y-height+10-y*scale)<30*scale){
      panel(c,-219,-174,438,56,col);text(c,a.name,0,-157,16,col);text(c,a.desc,0,-135,13,"white",420);
    }
  }
  if(s.drain)text(c,"LIFESTEAL  "+s.drain.toFixed(1)+"s",0,-142,14,"#7aff96");
  panel(c,-248,-135,496,29,gold);
  const guns=f.look.key==="jet"
    ?[level>=3?"Rapid Stars":"Shuriken","Shotgun","Arc Cannon"]
    :[level>=3?"Machine gun":"Pistol","Shotgun","Arc Cannon"];
  guns.forEach((name,i)=>{
    const gate=[1,8,12][i],active=s.weapon===i+1;
    text(c,(i+1)+"  "+name+(level<gate?" · L"+gate:""),(i-1)*164,-120,14,active?gold:level<gate?dim:mint,154);
  });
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
    const showLevel=!tiny&&!h.chase&&(h.lounge||h.mode==="dm");
    text(c,r.name,tiny?x+width/2:x+width/2+3,tiny?36:showLevel?19:25,tiny?10:14,color,tiny?width-9:width-66);
    if(showLevel)text(c,r.level===15?"MAX · 15":"LV "+r.level,x+width/2+3,34,10,gold);
    text(c,r.monster?"☠":h.port||h.mode==="hill"?Math.floor(r.objective):h.mode==="ctf"?r.objective:r.frags,x+width-18,tiny?19:25,15,r.monster?hot:gold);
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
  if(h.port&&!h.frozen)portHud(c,h,w,height);
  if(h.prompt&&!h.touch&&!h.frozen){
    panel(c,w/2-80,55,160,29,mint);
    text(c,h.prompt,w/2,70,15,mint,146);
  }
  if(h.fight&&h.chase)text(c,"GO!",w/2,height*.32,34,gold);
  else if(h.port&&h.phase==="ready")text(c,"DEAD MAN’S HARBOR  ·  "+Math.ceil(h.remaining),w/2,26,19,gold);
  else if(h.frozen||h.fight)intro(c,h,w,height);
  if(!h.frozen){
    if(!h.chase)bar(c,h,w,height);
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
      text(c,h.port?"BANK":h.mode==="hill"?"HILL":h.mode==="ctf"?"CAPS":"FRAGS",27,-93,14,gold);
      text(c,"DEATHS",88,-93,14,dim);
      text(c,h.port?"CARRIED":"COINS",156,-93,13,mint);
      h.rows.forEach((r,i)=>{
        const cy=-51+i*42;
        portrait(c,r,-174,cy,38);
        text(c,r.name,-80,cy-7,15,r.isPlayer?mint:"white",136);
        text(c,"LV "+r.level+"  •  "+(r.level>=15?"MAX":r.xp+" XP"),-80,cy+10,12,gold,134);
        text(c,["hill","ctf","harbor"].includes(h.mode)?Math.floor(r.objective):r.frags,27,cy,17,gold);
        text(c,r.deaths,88,cy,16);
        text(c,r.powerups,156,cy,17,mint);
      });
      c.restore();
    }
  }
  if(!h.touch&&!h.frozen&&h.crosshair)compassSight(c,h.crosshair,h.player.gold);
  c.restore();
}
