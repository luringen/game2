import {inPractice} from "./map.js";
import {wraithPortrait,kingPortrait,roguePortrait,corsairPortrait,emberPortrait,wickPortrait,riftPortrait} from "./rift.js";
import {stormIcon,stormSlots} from "./storm-assets.js";
import {tempestForms,tempestForm,formCooldown} from "./tempest-forms.js";
import {stormRenderer} from "./graphics.js";
import {portHud} from "./harbor.js";
import {draftHud,phaseHud} from "./harbor-match.js";
import {trailHp,xpFill} from "./campaign-feedback.js";
import {campaign} from "./campaign-rules.js";
import {kits,xp,beamDuration,beamLive,gates as baseGates,portGates} from "./heroes.js";
import {portraitSources} from "./crew.js";
import {chapters} from "./voyage.js";
import {seaBeast} from "./pirate.js";
import {drawCharacter,compassSight,SPRITES,musicPanelY} from "./draw.js";
import {CHASE_HOOK_CD,WALL_TIME,WALL_CD} from "./power.js";

const mint="#55ffe1", gold="#ffda79", hot="#ff7952", dim="#83a6b6";
export const icons={
  shadebolt:"M2 21L11 7Q15 1 22 2Q23 10 17 13ZM9 13L18 6M2 15L5 10M10 22L15 19",
  phantom:"M1 18L11 4Q19 0 22 9Q22 14 17 16L5 22L9 16ZM11 11L16 6L18 11L13 14ZM3 10L7 5",
  repulse:"M2 12L8 6M2 12L8 18M22 12L16 6M22 12L16 18M12 3L15 12L12 21L9 12Z",
  double:"M2 16L4 7L9 3L14 7L16 16L9 21ZM6 12L8 13M12 12L10 13M13 3L18 5L22 15L17 20",
  ambush:"M2 22L10 10Q16 3 22 2Q20 9 14 14ZM3 13L11 21M2 8L9 2M16 21L22 15",
  flash:"M2 7L8 5L14 12L8 19L2 17L7 12ZM13 3L22 12L13 21",
  unbound:"M5 5L19 19M19 5L5 19",
  ruby:"M3 9H15Q20 9 22 12Q20 15 15 15H3ZM7 9V15M14 9V15M1 6H9M2 18H7",
  prison:"M2 7L7 3H17L22 7V17L17 21H7L2 17ZM2 7L7 11H17L22 7M7 11V21M17 11V21M12 14V18M12 3V7",
  feast:"M12 2C10 6 4 11 4 15a8 8 0 1 0 16 0C20 11 14 6 12 2ZM8 15h8M12 11v8",
  darkfall:"M2 19Q12 23 22 19M5 17L2 8L10 15L12 2L15 15L22 8L19 17Q12 20 5 17Z",
  singularity:"M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M2 14Q1 3 14 2Q9 3 7 9M22 10Q23 21 10 22Q15 21 17 15",
  shade:"M2 19Q3 5 12 2Q21 5 22 19L16 16L12 22L8 16ZM8 11l2 1m6-1-2 1",
  matter:"M2 16L15 3L22 2L21 9L8 22M4 20L14 10M13 6L18 6L18 11",
  scope:"M12 3A9 9 0 1 1 12 21A9 9 0 1 1 12 3M12 0V7M12 17V24M0 12H7M17 12H24M10 12L12 10L14 12L12 14Z",
  breath:"M2 12Q6 10 8 6Q10 3 19 2L15 6Q19 5 22 8L17 11Q21 12 22 17L16 16L19 22Q12 21 9 18Q6 14 2 12ZM6 12Q10 9 15 9L12 12L15 15Q10 15 6 12Z",
  twister:"M2 5Q13 1 22 5Q15 9 4 7M21 8Q18 13 6 11M18 12Q15 16 8 15M15 16Q12 20 9 18L13 22",
  eruption:"M2 19Q12 24 22 19M12 17C3 15 11 8 9 2Q19 7 12 17ZM4 14 2 10M19 14 22 9",
  flame:"M12 22C3 22 2 13 7 8Q7 12 10 12Q8 6 14 2Q13 7 17 10L18 7C23 15 19 22 12 22ZM11 21Q8 19 13 14Q17 19 13 21",
  lance:"M2 14L10 9 6 7Q18 6 22 12Q16 18 5 18L11 14ZM12 12H18",
  bounce:"M2 3V21M22 3V21M6 20L17 12 6 4M6 10V4H12",
  twin:"M3 21L19 5 22 2 21 8 8 18M4 14L10 20M21 21L5 5 2 2 3 8 16 18M20 14L14 20",
  barrage:"M2 3L12 13 9 16 6 13 3 16 1 13 5 9 1 5ZM22 3L12 13 15 16 18 13 21 16 23 13 19 9 23 5ZM9 20L12 17 15 20",
  anchor:"M15 5A3 3 0 1 1 9 5A3 3 0 1 1 15 5M12 8V22M6 10H18M2 13Q3 20 12 22Q21 20 22 13M2 13L6 15M22 13L18 15",
  hull:"M4 10V4L8 7 12 2 16 7 20 4V10M2 14L12 10 22 14 18 20 12 23 6 20ZM12 10V22M6 16L8 17M18 16L16 17",
  dread:"M2 4L9 8L12 4L15 8L22 4L19 14L12 21L5 14ZM7 11L10 13M17 11L14 13",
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
  bolt:"M2 14L17 2 12 10H22L7 22 12 14Z",
  blade:"M3 21l6-6m-4-3 7 7M8 13L20 2q2 8-9 14",
  hook:"M13 7a2.6 2.6 0 1 1 .1 0M13 7v9a5 5 0 1 1-10 0v-5l4 4M13 15l7-7v5",
  bomb:"M9 8l1-4 6 2-1 4M13 5l2-3h4M7 8l9 3 2 6-4 5-9-3-2-6zM7 14l7 2",
  wall:"M3 6l9-4 9 4q0 12-9 16Q3 18 3 6ZM8 9l4-2 4 2v5l-4 2-4-2Z",
  pistol:"M2 6h19v5H10l-2 8H3l2-8H2ZM14 11v4h-4",
  shell:"M2 12l5-3h15v3H10l-6 5H2ZM12 14h7",
  ak:"M2 8h14l2 2h4v3h-6l-2 5h-3l1-5H8l-3 4H3l2-5H2ZM9 6h5",
  arc:"M14 2 4 14h7l-1 8 10-13h-7Z",
  wrath:"M14 1L4 14H11L9 23L21 9H14ZM2 9L5 5M19 19L22 15",
  target:"M12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16M12 0v7m0 10v7M0 12h7m10 0h7M10 12h4",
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
const tempestPortrait=new Image();
tempestPortrait.src="img/tempest-face.png";
function portraitArt(r){
  if(r.look.key==="wraith"&&wraithPortrait.naturalWidth)return wraithPortrait;
  if(r.look.key==="rogue"&&roguePortrait.naturalWidth)return roguePortrait;
  if(r.look.key==="king"&&kingPortrait.naturalWidth)return kingPortrait;
  if(r.look.key==="corsair"&&corsairPortrait.naturalWidth)return corsairPortrait;
  if(r.look.key==="jarl"&&tempestPortrait.naturalWidth)return tempestPortrait;
  if(r.look.key==="ember"&&emberPortrait.naturalWidth)return emberPortrait;
  if(r.look.key==="wick"&&wickPortrait.width)return wickPortrait;
  if(r.look.key==="rift"&&riftPortrait.naturalWidth)return riftPortrait;
  // Refresh the cached preview when the asynchronous 3D model is ready.
  const key=r.look.key==="jarl"&&stormRenderer ? stormRenderer : r.look;
  if(!portraits.has(key)){
    const a=document.createElement("canvas"); a.width=a.height=192;
    const g=a.getContext("2d"); g.translate(96,145); g.scale(3.05,3.05);
    drawCharacter(g,{x:0,y:0,angle:Math.PI/2,look:r.look,unarmed:true},0);
    portraits.set(key,a);
  }
  return portraits.get(key);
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
  const f=h.player, n=f.dodgeCharges??1, d=f.dodgeCd||0;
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
  const scope=!!state?.scope,wrath=!!state?.wrath,rift=f.look.key==="rift",wraith=f.look.key==="wraith";
  const elapsed=Math.max(0,h.time-(f.heroAt??h.time));
  const max=scope?state.roundMax:state?.m1Max??(wraith||f.look.key==="jarl"?.6:rift?.425:.7);
  const cd=Math.max(0,((scope?state.roundCd:state?.cds[0])||0)-elapsed);
  const firestorm=Math.max(0,(state?.firestorm||0)-elapsed);
  add("primary","M1","Mouse1",cd,max,scope||firestorm>0);
  Object.assign(list.at(-1),{
    name:scope?k.skills[2][0]:k.basic,
    desc:scope?"70% of max HP · 1800 range · Click for each shot":rift?"Sweep 140 · 15 damage · Two-handed 4th swing, then reload":(wraith?k.slashHelp:
      f.look.key==="king"?"3 shots × 9 damage · 850 range":"Straight shot · 10 damage · 850 range")+" · "+max+"s",
    icon:scope?"scope":wraith?"blade":f.look.key==="king"?"ruby":f.look.key==="ember"?"flame":rift?"blade":"bolt",max,
    timer:cd?(Math.ceil(cd*10)/10).toFixed(1):""
  });
  if(f.look.key==="rogue")Object.assign(list.at(-1),{icon:"shadebolt",desc:"12 damage · 880 range · 0.42s",max:.42});
  if(firestorm)Object.assign(list.at(-1),{name:"Inferno Burst",icon:"lance",desc:"2 fireballs + 1 Inferno Lance · "+max+"s"});
  if(rift&&cd>0&&cd<=state?.m1Recovery)list.at(-1).recast="RELOAD";
  for(let i=0;i<3;i++){
    const [name,desc,base,step,delay,art]=k.skills[i];
    const rank=gates[i].filter(v=>v<=f.level).length;
    const thunder=i===1&&f.look.key==="jarl";
    const cd=(thunder?state?.thunder:state?.cds[i+1])||0, key="QER"[i];
    const max=delay||1;
    add(["blade","hand","bomb"][i],key,"Key"+key,cd,max,i===2&&!!state?.buff[0]);
    Object.assign(list.at(-1),{name,desc,rank,next:gates[i][rank],icon:art,damage:base+step*Math.max(0,rank-1),max});
    if(i===1&&state?.double){
      const left=Math.max(0,state.double[3]-elapsed);
      Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),fill:left/8,recast:"RETURN"});
    }
    if(i===2&&firestorm)Object.assign(list.at(-1),{on:true,cd:0,timer:firestorm.toFixed(1),fill:firestorm/7});
    if(i===2&&state?.darkfall){
      const left=Math.max(0,state.darkfall-elapsed);
      Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),fill:left/5});
    }
    if(i===0&&state?.shade){
      const left=Math.max(0,state.shade-elapsed);
      Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),fill:left/10});
    }
    if(i===2&&scope)Object.assign(list.at(-1),{on:true,cd:0,timer:String(state.rounds),fill:state.scope/6});
    if(i===2&&wrath){
      const left=Math.max(0,state.wrath-elapsed);
      Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),fill:left/beamDuration});
    }
    if(state?.recast===key.toLowerCase())Object.assign(list.at(-1),{on:true,timer:"↻",cd:0,fill:1,recast:"RECAST"});
    if(wraith){
      const left=Math.max(0,([0,state?.spin,state?.deathless][i]||0)-elapsed);
      const item=list.at(-1);
      Object.assign(item,{rank:1,passive:i===2});
      if(left)Object.assign(item,{on:true,cd:0,timer:left.toFixed(1),fill:left/(i===2?3:.4)});
      continue;
    }
    if(name==="Locked"||state?.skillsPaused&&!thunder&&!(i===0&&state.qReady)&&!(i===1&&state.eReady))Object.assign(list.at(-1),{locked:true,desc:"Temporarily disabled",timer:"—",fill:0});
    else if(!rank)Object.assign(list.at(-1),{timer:"L"+gates[i][0],fill:0,locked:true});
  }
  add("hook","M2","Mouse2",Math.max(0,(state?.sniper||0)-elapsed),state?.m2Max??2.8);
  if(wraith)Object.assign(list.at(-1),{name:k.secondary,desc:k.curseHelp,icon:"dread",max:12});
  else Object.assign(list.at(-1),{name:k.secondary,desc:(rift?"24 damage · 750 range":"39 damage · 1275 range")+(h.lounge?"":" · "+(state?.m2Max??2.8)+"s"),icon:f.look.key==="king"?"matter":f.look.key==="ember"?"lance":rift?"wave":"pierce"});
  if(firestorm)Object.assign(list.at(-1),{locked:true,timer:firestorm.toFixed(1),fill:firestorm/7,desc:"Locked during Firestorm"});
  if(f.look.key==="rogue")Object.assign(list.at(-1),{icon:"phantom",desc:"Charge for 0.26s · 32 damage · 1100 range · 2.8s"});
  const move=k.move||["Grappling Hook","Pull yourself to solid cover.",7.5,"hook"];
  add("wall","SHIFT","ShiftLeft",f.grappleCd,state?.hookMax??move[2],!!state?.flight||!!state?.diveLeft||!!(f.look.key==="ember"&&state?.storm)||!!f.grapple||!!state?.buff[2]);
  Object.assign(list.at(-1),{name:move[0],desc:move[1],icon:move[3],max:state?.hookMax??move[2]});
  if(state?.stepLeft){
    const left=Math.max(0,state.stepLeft-elapsed),wait=Math.max(0,state.hook-elapsed);
    Object.assign(list.at(-1),{on:true,cd:wait,timer:(wait||left).toFixed(1),
      recast:wait?"SHIFT":"TELEPORT",fill:wait?1-wait/.5:left/1.5});
  }
  if(state?.diveLeft){
    const left=Math.max(0,state.diveLeft-elapsed);
    Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),fill:left/.4});
  }
  add("dash","SPACE","Space",n?0:d,f.dodgeCdMax||10,f.dodgeT>0||f.leap?.cast.slot==="move");
  Object.assign(list.at(-1),{name:"Dash",desc:"Evade in your movement direction.",rank:1,max:state?.dashMax??10,bars:[0].map(i=>i<n?1:i===n?1-d/(f.dodgeCdMax||10):0)});
  if(rift){
    const dash=list.at(-1),shift=list.at(-2);
    const bars=[0,1].map(i=>i<n?1:i===n?1-d/move[2]:0);
    Object.assign(dash,{name:move[0],icon:move[3],desc:move[1],max:move[2],bars});
    Object.assign(shift,{bars,on:dash.on,cd:dash.cd,fill:dash.fill,timer:dash.timer,flash:dash.flash});
  }
  if(state?.disoriented)for(const item of list){
    item.locked=true;item.on=false;item.desc="Disoriented · Damage restores control";
  }
  if(state?.spin)for(const item of list)if(item.key==="M1"||item.key==="SHIFT"){
    Object.assign(item,{locked:true,desc:"Unavailable during Phantom Cyclone"});
  }
  if(wrath)for(const item of list)if(item.key!=="R"){
    Object.assign(item,{on:false,locked:true,desc:"Unavailable while channeling",timer:"—",fill:0});
  }
  if(scope)for(const item of list)if(["M2","SHIFT","SPACE"].includes(item.key)){
    Object.assign(item,{locked:true,desc:"Unavailable while scoped",timer:"—",fill:0});
  }
  return list;
}
let scene,sceneKey;
function crewArt(look){
  if(look.key==="rogue"||look.key==="wraith"||look.key==="king"||look.key==="corsair"||look.key==="ember"||look.key==="wick"||look.key==="rift"||look.key==="jarl")return;
  if(!look.name)return;
  if(sceneKey!==look.key){
    sceneKey=look.key;
    scene=new Image();
    scene.src="img/crew/"+look.name.toLowerCase()+".webp";
  }
  return scene.naturalWidth?scene:null;
}
function label(c,value,x,y,n,color="#fff6e2",width=500){
  c.font="bold "+n+"px Georgia, serif";c.fillStyle=color;
  c.fillText(value,x,y,width);
}
function gilt(c,y,h){
  const g=c.createLinearGradient(0,y,0,y+h);
  ["#fff2c0","#c68839","#ffdf92","#83552b","#ffdb83"].forEach((v,i)=>g.addColorStop(i/4,v));
  return g;
}
function plaque(c,key,x,y,w,h){
  if(SPRITES[key])c.drawImage(SPRITES[key],x,y,w,h);
  else panel(c,x,y,w,h,gold);
}
function meter(c,x,y,w,h,ratio,danger=false,trail=ratio){
  c.beginPath();c.roundRect(x,y,w,h,h/2);
  c.fillStyle="#030912";c.fill();c.strokeStyle=gilt(c,y,h);c.lineWidth=1.25;c.stroke();
  c.save();c.beginPath();c.roundRect(x+2,y+2,w-4,h-4,h/2);c.clip();
  const g=c.createLinearGradient(x,y,x+w,y+h);
  g.addColorStop(0,danger?"#d32e3a":"#00869a");g.addColorStop(1,danger?"#ff7662":"#02d5ae");
  if(trail>ratio){c.fillStyle="#ffe372";c.fillRect(x,y,w*Math.min(1,trail),h)}
  c.fillStyle=g;c.fillRect(x,y,w*Math.max(0,Math.min(1,ratio)),h);
  c.fillStyle="#ffffff55";c.fillRect(x+3,y+2,(w-6)*Math.min(1,Math.max(0,ratio)),1.6);c.restore();
}
function vitals(c,h,w,art){
  const f=h.player,s=f.hero;
  c.save();
  const scale=h.lounge?Math.min(1,w/1080):Math.min(.9,(w/2-384)/432);
  const narrow=w<650;
  c.translate(h.touch&&h.lounge?46:0,h.lounge?(narrow?40:0):w<1360?54:0);
  const size=narrow?Math.min(.66,(w-50)/432):Math.max(.66,scale);
  c.scale(size,size);
  if(SPRITES.portrait){
    // Preserve the round bezel while shortening its nameplate to fit the level.
    c.drawImage(SPRITES.portrait,0,0,178,156,5,0,134,111);
    c.drawImage(SPRITES.portrait,280,0,87,156,139,0,55,111);
  }else panel(c,15,32,175,46,gold);
  plaque(c,"xp",161,34,270,41);
  meter(c,181,43,231,23,f.hp/s.cap,f.hp/s.cap<.35,h.port?trailHp(f,f.hp,h.time)/s.cap:undefined);
  c.shadowColor="#020711";c.shadowBlur=4;
  label(c,"Lv "+(f.level||1),143,54,18,gold,48);
  label(c,f.hp+" / "+s.cap+(f.shield?"  +"+f.shield:""),297,55,17,"#fff6e2",221);
  c.beginPath();c.arc(65,55,33,0,Math.PI*2);c.clip();c.shadowBlur=0;
  if(f.look.key==="rogue"||f.look.key==="wraith"||f.look.key==="king"||f.look.key==="corsair"||f.look.key==="ember"||f.look.key==="wick"||f.look.key==="rift"||f.look.key==="jarl")c.drawImage(portraitArt(f),32,22,66,66);
  else if(art)c.drawImage(art,749,565,174,174,32,22,66,66);
  else c.drawImage(portraitArt(f),32,22,66,66);
  c.restore();
}
function lobbyTitle(c,w){
  c.save();c.translate(w/2,22);
  if(w<650)c.scale(.77,.77);
  c.shadowColor="#000";c.shadowBlur=5;
  label(c,"L  O  B  B  Y",0,0,19);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    for(const [x,y,length] of [[78,0,37],[0,24,112]]){
      const g=c.createLinearGradient(x,y,x+length,y);
      g.addColorStop(0,"#ffd587");g.addColorStop(1,"#ae733000");
      c.fillStyle=g;c.fillRect(x,y,length,1.5);
      c.save();c.translate(x,y+1);c.rotate(Math.PI/4);c.fillStyle=gold;c.fillRect(-3,-3,6,6);
      c.fillStyle="#7a471c";c.fillRect(-1.5,-1.5,3,3);c.restore();
    }
    c.restore();
  }
  c.restore();
}
// The action bar and the roster share the same glyphs. Bake small metal
// surrounds once instead of building gradients and bloom every frame.
const medallions=new Map();
export function skillArt(c,a,i,x,y,hero,col){
  if(hero==="rogue"&&!a.locked)col=i===1||i===4?"#51f8df":"#b58aff";
  if(hero==="wick"&&!a.locked)col=kits.wick.color;
  if(hero==="jarl"&&stormIcon(c,i===-1?(a.on?"r":"auto"):i===3?"m1":stormSlots[i],x,y,74))return;
  const key=a.icon||a.id;
  const stamp=key+col;
  let art=medallions.get(stamp);
  if(!art){
    art=document.createElement("canvas");
    art.width=152;art.height=144;
    const p=art.getContext("2d");
    p.scale(2,2);
    function bevel(inset,colors){
      const g=p.createLinearGradient(0,0,21,72);
      colors.forEach((v,j)=>g.addColorStop(j/(colors.length-1),v));
      p.fillStyle=g;p.beginPath();
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const X=38+u*(37-inset),Y=36+v*(35-inset);
        p.lineTo(X-(u===v?0:u*7),Y-(u===v?v*7:0));
        p.lineTo(X-(u===v?u*7:0),Y-(u===v?0:v*7));
      }
      p.closePath();p.fill();
    }
    bevel(0,["#381e13","#ffdb83","#40270e"]);
    bevel(1,["#fff6b8","#bb7832","#644226","#fed67b","#794013"]);
    bevel(3,["#090715","#142537","#050716"]);
    p.save();p.clip();
    const g=p.createRadialGradient(36,39,2,36,39,38);
    g.addColorStop(0,col);g.addColorStop(1,"transparent");
    p.globalAlpha=.44;p.fillStyle=g;p.fillRect(0,0,76,72);
    p.strokeStyle=col;p.lineWidth=.85;
    for(let n=0;n<10;n++){
      p.globalAlpha=.08+n*.022;
      p.beginPath();p.ellipse(38,36,30+n*1.6,16+n*2,-.68,n*.67,n*.67+1.6);p.stroke();
    }
    p.globalAlpha=1;p.shadowColor=col;p.shadowBlur=14;
    icon(p,key,38,36,45,col);
    p.shadowBlur=0;
    p.translate(15.5,13.5);
    p.scale(45/24,45/24);p.strokeStyle="#fffbe7";p.lineWidth=.52;p.stroke(paths[key]);p.restore();
    for(const dir of [-1,1]){
      p.translate(38,36+dir*31);p.rotate(Math.PI/4);p.fillStyle="#fcce72";p.fillRect(-2,-2,4,4);
      p.rotate(-Math.PI/4);p.translate(-38,-36-dir*31);
    }
    medallions.set(stamp,art);
  }
  c.drawImage(art,x-38,y-36,76,72);
}
function skillTile(c,a,i,x,y,h,col){
  const ready=i===2&&!a.passive&&!a.locked&&!a.cd&&!a.on;
  const pulse=h.calm?0:(1+Math.sin(h.time*3))*.5;
  c.save();
  if(a.on||a.flash||ready){
    c.shadowBlur=ready?5+9*pulse:12;
    c.shadowColor=ready?gold:mint;
  }
  if(a.locked)c.globalAlpha=.68;
  skillArt(c,a,i,x,y,h.player.look.key,col);
  c.shadowBlur=0;c.globalAlpha=1;
  if(a.cd>0&&!a.locked){
    c.save();c.beginPath();c.roundRect(x-34,y-31,68,62,10);c.clip();
    c.beginPath();c.moveTo(x,y);
    c.arc(x,y,48,-Math.PI/2,Math.PI*(1.5-2*Math.max(0,Math.min(1,a.fill))));
    c.fillStyle="#02091bb0";c.fill();c.restore();
  }
  if(a.on||ready||a.flash){
    c.globalCompositeOperation="lighter";
    c.globalAlpha=ready ? .16+.34*pulse:.56;
    if(SPRITES.border)c.drawImage(SPRITES.border,x-38,y-37,76,74);
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
    if(a.on)line(c,x-21,y-27,42,1,mint);
  }
  c.restore();
}
function formBar(c,f,time){
  const selected=tempestForm(f),left=formCooldown(f,time);
  for(const form of tempestForms){
    const x=(form.id-2)*146,on=form===selected;
    const tint=form.id===1?form.core:form.arc;
    c.save();c.translate(x,-137);
    if(on){
      c.fillStyle=form.halo+"46";c.fillRect(-68,-11,136,22);
      line(c,-68,9,136,1-left/2,tint);
    }
    c.fillStyle=on?tint:"#0c1527";c.strokeStyle=tint;c.lineWidth=1;
    c.beginPath();c.roundRect(-62,-9,20,18,4);c.fill();c.stroke();
    text(c,String(form.id),-52,0,14,on?"#081423":tint);
    const title=on&&left?form.name+" · "+left.toFixed(1)+"s":form.bonus;
    label(c,title,11,0,14,on?form.core:"#c1cce0",102);
    c.restore();
  }
}
function bar(c,h,w,height){
  const f=h.player,k=kits[f.look.key],level=f.level||1,s=f.hero;
  if(!k||!s)return;
  const art=crewArt(f.look);
  vitals(c,h,w,art);
  c.save();c.translate(w/2,height-8);
  const scale=Math.min(1,w/(h.touch?1060:670),height/575);c.scale(scale,scale);
  const practice=h.lounge&&inPractice(f.x,f.y);
  plaque(c,"panel",-245,practice?-128:-154,490,34);
  if(!practice){
    const thresholds=h.port?campaign.levels:xp;
    const ratio=h.port?xpFill(f,h.time):level>=15?1:(s.xp-xp[level-1])/(xp[level]-xp[level-1]);
    plaque(c,"panel",-245,-122,490,26);
    label(c,level>=15?"XP   MAX LEVEL":"XP   "+s.xp+" / "+thresholds[level],-182,-107,13,gold,108);
    plaque(c,"xp",-127,-118,363,18);
    line(c,-101,-111,312,ratio);
  }

  const list=abilities(h);
  for(const [index,a] of list.entries()){
    const i=index-1; // Q/E/R keep their original art indices.
    const x=(index-3)*82,y=-58,col=a.locked?dim:i<=1?k.color:i===2||i===3?gold:mint;
    const dark=f.look.key==="king"&&!a.locked&&i>=0&&i<=4;
    const tide=f.look.key==="king"&&(i===-1||i===3&&!a.locked);
    skillTile(c,a,i,x,y,h,tide?"#24efdb":dark?"#ccd0f6":col);
    if(a.timer){
      c.fillStyle="#020611ed";c.beginPath();c.roundRect(x+2,y+9,29,20,5);c.fill();
      label(c,a.timer,x+16,y+19,15,"#fff9e2",27);
    }
    if(a.bars)a.bars.forEach((v,j)=>line(c,x-24+j*25,y+25,22,v));
    label(c,a.recast||a.key,x,-11,15,a.on?mint:gold,75);
    if(Math.abs(h.crosshair?.x-w/2-x*scale)<34*scale&&Math.abs(h.crosshair.y-height+8-y*scale)<31*scale){
      panel(c,-219,-211,438,56,col);label(c,a.name,0,-194,16,col);text(c,a.desc,0,-172,13,"white",420);
    }
  }
  if(practice)c.translate(0,26);
  const primary=s.firestorm?"Inferno Burst":k.basic;
  if(s.diveLeft)label(c,"SHADOWSTEP",0,-137,14,"#d1daff",455);
  else if(s.stepLeft){
    const elapsed=Math.max(0,h.time-f.heroAt);
    const wait=Math.max(0,s.hook-elapsed),left=Math.max(0,s.stepLeft-elapsed);
    const hint=wait?"TELEPORT IN "+wait.toFixed(1)+"s":"SHIFT AGAIN TO TELEPORT  ·  "+left.toFixed(1)+"s";
    label(c,"IMMUNE  ·  "+hint,0,-137,14,"#d1daff",455);
  }
  else if(s.shade)label(c,"SHADOWFORM   ·   "+s.shade.toFixed(1)+"s",0,-137,14,"#d1daff",455);
  else if(s.blood)label(c,"BLOOD AURA   ·   20% REDUCTION   ·   "+s.blood.toFixed(1)+"s",0,-137,14,"#ff8b89",455);
  else if(s.bloodHits)label(c,"BLOOD AURA   ·   "+s.bloodHits+"/3 M1",0,-137,14,"#ff8b89",455);
  else if(f.look.key==="wraith"){
    const left=Math.max(0,s.deathless-(h.time-f.heroAt));
    const fury=s.fury||0;
    label(c,"FURY "+Math.floor(fury)+"/100",-182,-137,12,k.color,105);
    c.fillStyle="#488874";c.fillRect(-130,-143,152,12);
    c.fillStyle="#071e1c";c.fillRect(-129,-142,150,10);
    c.fillStyle="#23ea97";c.fillRect(-129,-142,1.5*fury,10);
    for(let i=1;i<10;i++){c.fillStyle="#00221f99";c.fillRect(-129+i*15,-142,1,10)}
    const info=left?"DEATHLESS "+left.toFixed(1)+"s · "+s.souls+" SOULS":
      s.slashes===2?"EMPOWERED SLASH":"SPECTRAL SLASH  "+(s.slashes||0)+"/3";
    label(c,info,129,-137,13,left||s.slashes===2?k.color:gold,204);
  }
  else if(s.scope)label(c,"MIDNIGHT SALVO   ·   M1 × "+s.rounds+"   ·   "+s.scope.toFixed(1)+"s",0,-137,14,mint,455);
  else if(s.wrath)label(c,(s.wrath>beamLive?"CHARGING":"THUNDER GOD’S WRATH")+"   ·   STEER WITH AIM",0,-137,14,mint,455);
  else if(f.look.key==="jarl")formBar(c,f,h.time);
  else label(c,"M1 "+primary+"    |    M2 "+k.secondary,0,-137,14,gold,455);
  c.restore();
}
function header(c,h,w){
  if(h.lounge){
    if(!inPractice(h.player.x,h.player.y))lobbyTitle(c,w);
    if(h.player.drain>0)label(c,"LIFESTEAL  "+Math.ceil(h.player.drain)+"s",w/2,65,14,mint);
    return;
  }
  const tiny=w<600, mid=w/2, tw=tiny?64:100, width=Math.min(158,(w-tw-14)/4);
  const seconds=Math.max(0,Math.ceil(h.remaining||0)), urgent=!h.port&&!h.lounge&&seconds<=10;
  const col=urgent||h.chase?hot:mint;
  if(urgent&&!h.calm){ c.shadowColor=hot; c.shadowBlur=13+8*Math.sin(h.time*10); }
  plaque(c,"clock",mid-tw/2-2,2,tw+4,49);c.shadowBlur=0;
  text(c,h.port?(h.port.stage?"PvP":"RAID"):h.overtime?"OT":Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"),mid,27,tiny?19:25,col);
  h.rows.slice(0,4).forEach((r,i)=>{
    const x=mid+(i%2?tw/2+3: -tw/2-width)-(i%2?-1:1)*Math.floor(i/2)*width;
    const color=r.team==="red"?hot:r.team==="blue"?"#68bdff":r.isPlayer?mint:r.monster?hot:"#f5faff";
    if(r.isPlayer){c.shadowColor=mint;c.shadowBlur=6}
    plaque(c,"score",x,4,width-3,44);c.shadowBlur=0;
    portrait(c,r,x+width*.16,tiny?19:25,Math.min(width*.216,tiny?23:33));
    if(h.mode==="dm"&&h.phase==="play"&&h.player.nemeses?.includes(r.id)){
      panel(c,x+3,39,width-9,15,"#fa5974","#681636");
      text(c,"NEMESIS",x+width/2,47,10,"#fff",width-13);
    }
    const showLevel=!tiny&&!h.chase&&(h.lounge||h.mode==="dm"||h.mode==="dm2"||h.mode==="deck"||h.mode==="pit");
    text(c,r.name,tiny?x+width/2:x+width*.56,tiny?36:showLevel?19:25,tiny?10:14,color,tiny?width-12:width*.52);
    if(showLevel)text(c,r.level===15?"MAX · 15":"LV "+r.level,x+width*.56,34,10,gold);
    text(c,r.monster?"☠":h.mode==="hill"||h.port?Math.floor(r.objective):h.mode==="ctf"?r.objective:r.frags,x+width-18,tiny?19:25,15,r.monster?hot:gold);
    if(r.team && !h.lounge){
      c.fillStyle=r.team==="blue"?"#429aff":hot;
      c.fillRect(x+8,43,width-19,3);
    }
    c.fillStyle=h.linked?mint:hot;c.beginPath();c.arc(x+5,11,3,0,7);c.fill();
    if(r.bounty&&!h.lounge&&!h.chase)text(c,"♛",x+27,10,16,gold);
  });
  if(!h.lounge&&h.mode==="dm"&&h.phase==="play"&&!h.chest&&!h.player.drain){
    const chapter=chapters[Math.min(3,Math.max(0,Math.floor((300-seconds)/75)))];
    panel(c,mid-84,56,168,22,chapter.light,"#071522e6");
    text(c,chapter.name,mid,67,13,chapter.light,158);
  }
  if(h.player.drain>0){
    const y=h.chest?98:59;
    panel(c,mid-78,y,156,25,"#54ff9c","#082924ee");
    text(c,"LIFESTEAL  "+Math.ceil(h.player.drain)+"s",mid,y+13,15,"#75ffb1");
  }
  if(h.chest){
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
export function arenaHud(c,h,w,height){
  c.save();c.textAlign="center";c.textBaseline="middle";
  if(h.port?.locked){
    if(h.port.phase==="draft")draftHud(c,h,w,height,portrait);
    else phaseHud(c,h,w,height);
    c.restore();return;
  }
  if(h.port&&h.chart&&!h.frozen&&h.phase!=="ready"){
    c.fillStyle="#030d1bd9";c.fillRect(0,0,w,height);
    portHud(c,h,w,height);
    c.restore();return;
  }
  if(["freeze","reveal","triumph"].includes(h.phase)){
    c.fillStyle="rgba(1,5,20,"+(h.phase==="freeze"?h.remaining*.16:.45)+")";c.fillRect(0,0,w,height);
  }
  if(h.phase==="ready")for(const row of h.rows)portraitArt(row);
  if(!h.frozen&&!h.chase)header(c,h,w);
  if(h.port&&!h.frozen){portHud(c,h,w,height);phaseHud(c,h,w,height)}
  if(h.prompt&&!h.touch&&!h.frozen){
    panel(c,w/2-80,55,160,29,mint);
    text(c,h.prompt,w/2,70,15,mint,146);
  }
  if(h.fight&&h.chase)text(c,"GO!",w/2,height*.32,34,gold);
  else if(h.port&&h.phase==="ready")text(c,"CAMPAIGN  ·  "+Math.ceil(h.remaining),w/2,26,19,gold);
  else if(h.frozen||h.fight)intro(c,h,w,height);
  if(!h.frozen){
    if(!h.chase)bar(c,h,w,height);
    if(!h.touch){
      const y=musicPanelY(w,height);
      const over=h.crosshair.x>=12 && h.crosshair.x<=134 && h.crosshair.y>=y && h.crosshair.y<=y+32;
      c.shadowColor=mint; c.shadowBlur=over?7:0;
      panel(c,12,y,122,32);
      icon(c,"music",29,y+16,20,h.musicMuted?dim:mint);
      if(h.musicMuted)text(c,"╱",29,y+16,22,hot);
      line(c,51,y+15,83,h.musicVolume);text(c,"●",51+83*h.musicVolume,y+16,14,mint);c.shadowBlur=0;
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
      text(c,h.port?"LEVEL":"COINS",156,-93,13,mint);
      h.rows.forEach((r,i)=>{
        const cy=-51+i*42;
        portrait(c,r,-174,cy,38);
        text(c,r.name,-80,cy-7,15,r.isPlayer?mint:"white",136);
        text(c,"LV "+r.level+"  •  "+(r.level>=15?"MAX":r.xp+" XP"),-80,cy+10,12,gold,134);
        text(c,h.port||["hill","ctf"].includes(h.mode)?Math.floor(r.objective):r.frags,27,cy,17,gold);
        text(c,r.deaths,88,cy,16);
        text(c,h.port?r.level:r.powerups,156,cy,17,mint);
      });
      c.restore();
    }
  }
  if(!h.touch&&!h.frozen&&h.crosshair)compassSight(c,h.crosshair,h.player.gold,h.hit,h.finisher);
  c.restore();
}
