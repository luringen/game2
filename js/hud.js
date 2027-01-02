import {legendary} from "./legendary.js";
import {detail,slots,shiftLocked} from "./build.js";
import {combat,stormMage,unlockLevel} from "./combat-rules.js";
import {inPractice} from "./map.js";
import {monkFace} from "./monk.js";
import {legendModels,amoraPortrait,sirenPortrait,kingPortrait,roguePortrait,suncoilPortrait,corsairPortrait,emberPortrait,wickPortrait,bloodfangFace} from "./rift.js";
import {stormIcon,stormSlots} from "./storm-assets.js";
import {captainAsset} from "./captains.js";
import {tempestForm,formCooldown} from "./tempest-forms.js";
import {stormRenderer} from "./graphics.js";
import {portHud} from "./harbor.js";
import {phaseHud} from "./harbor-match.js";
import {paintTint} from "./skill-tints.js";
import {sovereigns,sovereign,archerPortrait} from "./sovereign-colors.js";
import {vertical,cooldownSweep} from "./hud-paint.js";
import {captainHud,muster,plaque,cutCorners} from "./nautical-hud.js";
import {xpFill} from "./campaign-feedback.js";
import {potionArt,potionKey} from "./potion.js";
import {campaign} from "./campaign-rules.js";
import {kits,xp,beamDuration,gates as baseGates,portGates} from "./heroes.js";
import {portraitSources} from "./crew.js";
import {chapters} from "./voyage.js";
import {seaBeast} from "./pirate.js";
import {drawCharacter,compassSight,musicPanelY,dockScale,LOOKS} from "./draw.js";
import {mappedLabel,shotLabel} from "./controls.js";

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
  claw:"M2 16Q4 7 15 2Q7 9 2 16ZM4 21Q8 9 21 3Q10 13 4 21ZM10 22Q14 13 23 9Q16 16 10 22Z",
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
tempestPortrait.src=captainAsset("tempest","tempest-face.png");
const specialFaces=new Map();
const jewelPortraits=new Map(sovereigns.map(item=>{
  const image=new Image();image.src=item.face;
  return [item.id,image];
}));
const emeraldPortrait=new Image();
emeraldPortrait.src=archerPortrait("emerald");
const netherPortrait=new Image();
netherPortrait.src=archerPortrait("netherwing");
export function portraitArt(r){
  const look=legendary(r.skin);
  if(look&&look.hero===r.look.key){
    let face=specialFaces.get(r.skin);
    if(!face){
      face=new Image();face.src=look.face;specialFaces.set(r.skin,face);
    }
    if(face.naturalWidth)return face;
  }
  const jewel=jewelPortraits.get(r.skin);
  if(r.look.key==="shadowgem"&&jewel?.naturalWidth)return jewel;
  if(r.look.key==="shadowgem"&&r.skin==="emerald_sovereign"&&emeraldPortrait.naturalWidth)return emeraldPortrait;
  if(r.look.key==="shadowgem"&&r.skin==="netherwing"&&netherPortrait.naturalWidth)return netherPortrait;
  if(r.look.key==="monk"&&monkFace.naturalWidth)return monkFace;
  if(r.look.key==="rogue"&&r.skin==="suncoil"&&suncoilPortrait.naturalWidth)return suncoilPortrait;
  if(r.look.key==="rogue"&&roguePortrait.naturalWidth)return roguePortrait;
  if(legendModels[r.look.key]?.portrait.naturalWidth)return legendModels[r.look.key].portrait;
  if(r.look.key==="amora"&&amoraPortrait.naturalWidth)return amoraPortrait;
  if(r.look.key==="siren"&&sirenPortrait.naturalWidth)return sirenPortrait;
  if(r.look.key==="king"&&kingPortrait.naturalWidth)return kingPortrait;
  if(r.look.key==="corsair"&&corsairPortrait.naturalWidth)return corsairPortrait;
  if(r.look.key==="jarl"&&tempestPortrait.naturalWidth)return tempestPortrait;
  if(r.look.key==="ember"&&emberPortrait.naturalWidth)return emberPortrait;
  if(r.look.key==="wick"&&wickPortrait.width)return wickPortrait;
  if(r.look.key==="rift"){
    const face=bloodfangFace(r.skin);
    if(face.naturalWidth)return face;
  }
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
      timer:cd>0?(cd<1?(Math.ceil(cd*10)/10).toFixed(1):Math.ceil(cd)):""});
  }
  const k=kits[f.look.key];
  if(!k)return [];
  const state=f.hero;
  const scope=!!state?.scope,wrath=!!state?.wrath,rift=f.look.key==="rift";
  const elapsed=Math.max(0,h.time-(f.heroAt??h.time));
  const max=scope?state.roundMax:state?.m1Max??.7;
  const cd=Math.max(0,((scope?state.roundCd:state?.cds[0])||0)-elapsed);
  add("primary","M1","Mouse1",cd,max||1,scope);
  Object.assign(list.at(-1),{
    name:scope?k.skills[2][0]:k.basic,
    desc:scope?"70% of max HP · 1800 range · Click for each shot":("Straight shot · 10 damage · 850 range")+" · "+max+"s",
    icon:scope?"scope":f.look.key==="king"?"ruby":f.look.key==="ember"?"flame":"bolt",max,
    timer:cd?(Math.ceil(cd*10)/10).toFixed(1):""
  });
  if(f.look.key==="rogue")list.at(-1).icon="shadebolt";

  for(let i=0;i<3;i++){
    const [name,desc,base,step,delay,art]=k.skills[i];
    const rank=gates[i].filter(v=>v<=f.level).length;
    const thunder=i===1&&stormMage(f.look.key);
    const cd=Math.max(0,((thunder?state?.thunder:state?.cds[i+1])||0)-elapsed), key="QER"[i];
    const max=delay||1;
    add(["blade","hand","bomb"][i],key,"Key"+key,cd,max,i===2&&!!state?.buff[0]);
    Object.assign(list.at(-1),{name,desc,rank,next:gates[i][rank],icon:art,damage:base+step*Math.max(0,rank-1),max});
    if(i===1&&state?.canReturn){
      const free=!state.cds[2];
      const left=free?state.doubles.at(-1)[4]-elapsed:cd;
      if(left>0)Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),
        fill:left/(free?combat.phantom.cloneLife:combat.kits.rogue.e[1][(state.ranks?.e??1)-1]),recast:"RETURN"});
    }
    if(i===2&&state?.shade){
      const left=Math.max(0,state.shade-elapsed);
      Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),fill:left/combat.shade.duration});
    }
    if(i===2&&scope)Object.assign(list.at(-1),{on:true,cd:0,timer:String(state.rounds),fill:state.scope/6});
    if(i===2&&wrath){
      const left=Math.max(0,state.wrath-elapsed);
      Object.assign(list.at(-1),{on:true,cd:0,timer:left.toFixed(1),fill:left/beamDuration});
    }
    if(state?.recast===key.toLowerCase())Object.assign(list.at(-1),{on:true,timer:"↻",cd:0,fill:1,recast:"RECAST"});
    if(name==="Locked"||!state?.ranks&&state?.skillsPaused&&!thunder&&!(i===0&&state.qReady)&&!(i===1&&state.eReady))Object.assign(list.at(-1),{locked:true,desc:"Temporarily disabled",timer:"—",fill:0});
    else if(!rank)Object.assign(list.at(-1),{timer:"L"+gates[i][0],fill:0,locked:true});
  }
  add("hook",shotKeys(h),"Mouse2",Math.max(0,(state?.sniper||0)-elapsed),state?.m2Max??2);
  Object.assign(list.at(-1),{name:k.secondary,desc:"Precision shot"+(h.lounge?"":" · "+(state?.m2Max??2)+"s"),icon:f.look.key==="king"?"matter":f.look.key==="ember"?"lance":rift?"wave":"pierce"});

  if(f.look.key==="rogue")list.at(-1).icon="phantom";
  if(f.look.key==="monk")list.at(-1).icon="lotus";
  const move=k.move||["Grappling Hook",f.look.key==="wick"
    ?`Pull yourself to cover or hook the ground up to ${combat.groundHook} units ahead.`
    :"Pull yourself to solid cover.",combat.shiftCooldown,"hook"];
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
  if(rift)list.at(-1).on=f.leap?.cast.slot==="move";
  if(shiftLocked(f)){
    const level=unlockLevel(f.look.key,"move");
    Object.assign(list.at(-1),{locked:true,on:false,timer:"L"+level,
      fill:0,desc:"Unlock at Lv "+level+" · "+move[1]});
  }
  add("dash","SPACE","Space",n?0:d,f.dodgeCdMax||combat.tempo.dodge,f.dodgeT>0);
  Object.assign(list.at(-1),{name:"Dash",desc:"Evade in your movement direction. Recharge in "+combat.tempo.dodge+"s.",rank:1,max:state?.dashMax??combat.tempo.dodge});
  if(f.look.key==="monk")Object.assign(list.at(-1),{name:"Roll / Wall Flip",
    desc:"Roll in your movement direction. Dash into a wall to flip back and evade attacks until you land.",
    on:f.dodgeT>0||state?.monkAction==="flip"});
  if(combat.kits[f.look.key]&&!scope){
    for(const [i,slot] of slots.entries()){
      // Keep slot indices stable for the atlas, hotbar and touch controls.
      if(slot==="a"&&combat.profiles[f.look.key].primary===false){
        Object.assign(list[i],{locked:true,unbound:true,name:"Unbound",desc:"",fill:0});
        continue;
      }
      detail(list[i],f.look.key,slot,f);
    }
  }
  if(f.look.key==="monk"&&state?.monkAction==="s"){
    const duration=combat.monk.meditation;
    const left=Math.max(0,duration-state.monkAge-elapsed);
    if(left>0)Object.assign(list[4],{on:true,timer:left.toFixed(1),fill:left/duration,cd:0});
  }
  if(state?.disoriented)for(const item of list){
    item.locked=true;item.on=false;item.desc="Disoriented · Damage restores control";
  }
  if(wrath||state?.shade)for(const item of list)if(item.key!=="R"){
    Object.assign(item,{on:false,locked:true,desc:"Unavailable while channeling",timer:"—",fill:0});
  }
  if(scope)for(const item of list)if(["M2","SHIFT","SPACE"].includes(item.key)){
    Object.assign(item,{locked:true,desc:"Unavailable while scoped",timer:"—",fill:0});
  }
  if(!h.touch)for(const item of list){
    item.binding=item.action==="Mouse2"?shotKeys(h):mappedLabel(f.look.key,item.action,item.key);
  }
  return list;
}
function label(c,value,x,y,n,color="#fff6e2",width=500){
  c.font="bold "+n+"px Georgia, serif";c.fillStyle=color;
  c.fillText(value,x,y,width);
}
// The atlas has one row per captain, with Q, E, R, secondary and movement in order.
// Keep the vector art for other slots and while the sheet is loading.
const skillRows=["ember","rift","jarl","wick","king","rogue"];
const sheet=new Image();
sheet.src=new URL("../img/hud/abilities.png",import.meta.url);
const extraSheets=new Map();
for(const key of [...Object.keys(combat.variants),"siren","shadowgem","monk"]){
  const image=new Image();
  image.src=new URL(key==="monk"?"../img/monk-icons.png":"../img/hud/"+key+".png",import.meta.url);
  extraSheets.set(key,image);
}
const tints=new Map();
async function prepareTints(){
  if(!globalThis.Worker||!globalThis.OffscreenCanvas||!globalThis.createImageBitmap)return;
  let worker;
  try{
    const bow=extraSheets.get("shadowgem");
    const inputs=await Promise.all([createImageBitmap(sheet),createImageBitmap(bow)]);
    const images=await new Promise((resolve,reject)=>{
      worker=new Worker(new URL("./skill-tints.js?v=legend1",import.meta.url),{type:"module"});
      worker.onerror=worker.onmessageerror=reject;
      worker.onmessage=e=>resolve(e.data);
      worker.postMessage({sheet:inputs[0],bow:inputs[1],row:skillRows.indexOf("king"),
        tones:sovereigns.map(s=>s.rim)},inputs);
    });
    ["king","netherwing",...sovereigns.map(s=>s.id)].forEach((key,i)=>{
      if(tints.has(key))images[i].close();
      else tints.set(key,images[i]);
    });
  }catch{
    // Browsers without bitmap transfer use the identical painter on demand.
  }finally{worker?.terminate()}
}
export const skillSheetReady=Promise.allSettled([sheet,...extraSheets.values()].map(image=>image.decode())).then(prepareTints);
function tinted(image,key,row=-1){
  if(!tints.has(key)){
    const dye=legendary(key);
    tints.set(key,paintTint(document.createElement("canvas"),image,row,dye?.rim??sovereign(key)?.rim,!!dye));
  }
  return tints.get(key);
}
// Reuse the painted kick, mirrored and jade-lit, with a circular sweep.
let cyclone;
function cycloneIcon(image){
  if(cyclone)return cyclone;
  cyclone=document.createElement("canvas");
  cyclone.width=cyclone.height=384;
  const pen=cyclone.getContext("2d");
  pen.translate(192,192);
  pen.scale(-1,1);
  pen.rotate(.48);
  pen.filter="hue-rotate(-48deg)";
  pen.drawImage(image,1029,5,502,502,-260,-260,520,520);
  pen.filter="none";
  pen.globalCompositeOperation="lighter";
  for(const [w,color] of [[31,"#07f69042"],[14,"#17ffaa83"],[5,"#dcffe8"]]){
    pen.lineWidth=w;pen.strokeStyle=color;
    pen.beginPath();pen.arc(0,0,162,.15,4.35);pen.stroke();
  }
  return cyclone;
}
export function paintedSkill(c,hero,i,x,y,size,skin){
  const image=extraSheets.get(hero)??sheet;
  if(hero==="monk"&&i>=-1&&i<=4&&image.naturalWidth&&image.complete){
    if(skin==="eclipse_monk"){
      const kick=i===0,key=kick?"eclipse_kick":skin;
      if(!tints.has(key))tints.set(key,paintTint(document.createElement("canvas"),
        kick?cycloneIcon(image):image,-1,legendary(skin).rim));
      const atlas=tints.get(key),cell=[0,1,2,4,3,5][i+1];
      if(kick)c.drawImage(atlas,x,y,size,size);
      else c.drawImage(atlas,cell%3*160+2,Math.floor(cell/3)*160+2,156,156,x,y,size,size);
      return true;
    }
    if(i===0){
      c.drawImage(cycloneIcon(image),0,0,384,384,x,y,size,size);
      return true;
    }
    const tile=[0,1,2,4,3,5][i+1];
    c.drawImage(image,tile%3*512+5,Math.floor(tile/3)*512+5,502,502,x,y,size,size);
    return true;
  }
  const row=image===sheet?skillRows.indexOf(hero):0;
  if(row<0||i<0||i>=5||!image.naturalWidth||!image.complete)return false;
  if(hero==="shadowgem"||hero==="amora"){
    const atlas=hero==="shadowgem"&&(skin==="netherwing"||sovereign(skin))?tinted(image,skin):image;
    const w=(atlas.naturalWidth||atlas.width)/3,h=(atlas.naturalHeight||atlas.height)/2;
    c.drawImage(atlas,i%3*w+3,Math.floor(i/3)*h+3,w-6,h-6,x,y,size,size);
    return true;
  }
  if(legendary(skin)?.hero===hero){
    const atlas=tinted(image,skin,image===sheet?row:-1);
    const tile=atlas.width/5;
    c.drawImage(atlas,i*tile+2,2,tile-4,atlas.height-4,x,y,size,size);
    return true;
  }
  const w=image.naturalWidth/5,h=image.naturalHeight/(image===sheet?skillRows.length:1);
  // Inset the source by a couple of texels to avoid sampling adjacent spells.
  if(hero==="king"&&typeof document!=="undefined")c.drawImage(tinted(sheet,"king",row),i*w+2,2,w-4,h-4,x,y,size,size);
  else c.drawImage(image,i*w+2,row*h+2,w-4,h-4,x,y,size,size);
  return true;
}
const medallions=new Map();
export function skillArt(c,a,i,x,y,hero,col,skin){
  if(paintedSkill(c,hero,i,x-36,y-36,72,skin))return;
  if(hero==="rogue"&&!a.locked)col=i===1||i===4?"#51f8df":"#b58aff";
  if(hero==="wick"&&!a.locked)col=legendary(skin)?.accent??kits.wick.color;
  if(hero==="rift"&&a.id==="dash"&&!a.locked)col=kits.rift.color;
  if((hero==="jarl"||a.id==="dash"&&hero!=="rift")&&stormIcon(c,i===-1?(a.on?"r":"auto"):i===3?"m1":stormSlots[i],x,y,74))return;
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
function skillTile(c,a,i,x,y,hero,color,skin){
  const waiting=a.cd>0,lit=!a.locked&&(a.on||a.flash);
  c.save();c.translate(x,y);
  plaque(c,-49,-49,98,98,9);
  c.save();c.clip();
  if(!paintedSkill(c,hero,i,-47,-47,94,skin)){
    c.scale(1.3,1.3);skillArt(c,a,i,0,0,hero,color);c.scale(1/1.3,1/1.3);
  }
  if(a.locked||waiting){
    c.fillStyle=a.locked?"#03070bd0":"#04081566";c.fillRect(-48,-48,96,96);
    if(!a.locked)cooldownSweep(c,70,1-a.fill);
  }
  const time=a.locked&&!a.timer?"—":a.timer;
  if(time){
    const w=String(time).length>2?44:32;
    c.fillStyle="#020609e8";c.beginPath();c.roundRect(45-w,-46,w,27,6);c.fill();
    label(c,time,45-w/2,-31,23,a.on&&!waiting?mint:"white",w-4);
  }
  if(a.slot&&a.rank!=null){
    const count=combat.gates[a.slot].length;
    for(let i=0;i<count;i++){
      c.fillStyle=i<a.rank?"#ffe09c":"#2d363c";
      c.fillRect(-41+i*10,-41,7,5);
    }
  }
  if(a.recast&&!a.locked&&!waiting){
    c.fillStyle="#040609e6";c.fillRect(-47,16,94,23);
    label(c,a.recast,0,29,14,mint,86);
  }
  c.restore();
  if(lit){
    cutCorners(c,-48,-48,96,96,8);
    c.strokeStyle=a.flash?"#fff1a7":mint;c.lineWidth=3;c.stroke();
  }
  const key=a.binding??a.key,mouse=i===-1||i===3;
  const w=mouse?79:key.length>=5?90:60;
  keyBadge(c,key,0,mouse?46:57,w,mouse?45:37,mouse?29:25,
    a.locked||waiting?"#dccdaf":lit?mint:"#fff2cf");
  c.restore();
}
function skillTip(c,a,y){
  c.font="15px Georgia, serif";
  const lines=[];
  let current="";
  for(const word of a.desc.split(" ")){
    const next=current?current+" "+word:word;
    if(c.measureText(next).width>452){lines.push(current);current=word}
    else current=next;
  }
  lines.push(current);
  const height=38+lines.length*19,top=y-height;
  plaque(c,-240,top,480,height);
  c.fillStyle="white";
  lines.forEach((line,i)=>c.fillText(line,0,top+40+19*i));
  label(c,a.name,0,top+17,17,gold);
}
function shotKeys(h){
  if(h.player.look.key==="monk")return mappedLabel("monk","Mouse2","M2");
  return !h.touch&&combat.kits[h.player.look.key]?shotLabel(h.player.look.key):"M2";
}
// Keep the physical labels separate when both mouse buttons use the same
// shot. Each reads the same live cooldown, including rebound controls.
export function dockSkills(h){
  const list=abilities(h),hero=h.player.look.key;
  const primary=list[0],secondary=list[4];
  if(primary.unbound)list[0]={...secondary,icon:primary.icon};
  if((hero==="rift"||hero==="monk")&&h.player.hero?.fangReady&&!list[0].locked){
    const max=combat.fangCombo.period,elapsed=Math.max(0,h.time-(h.player.heroAt??h.time));
    const cd=Math.max(0,h.player.hero.fangCd-elapsed);
    const monk=hero==="monk";
    Object.assign(list[0],{id:"flurry",icon:monk?primary.icon:"claw",name:monk?"Jade Flurry":"Fang Flurry",on:true,cd,max,fill:1-cd/max,
      timer:"×3",damage:combat.fangCombo.damage,desc:monk?primary.desc:`Hold M1 or M2 for two quick slashes and a leaping strike every ${max}s. Shockwave fires automatically.`});
  }
  list[0].binding=mappedLabel(hero,"Mouse1","M1");
  secondary.binding=mappedLabel(hero,"Mouse2","M2");
  return list;
}

const badgePaint=vertical(["#ffebbc","#9c652a","#61401c","#eab15c"],[0,.33,.7,1]);
function keyBadge(c,key,x,y,w,height,size,ink){
  c.beginPath();c.roundRect(x-w/2,y-height/2,w,height,height*.47);
  c.fillStyle="#0d0a07f7";c.fill();
  c.lineWidth=5;c.strokeStyle="#070502";c.stroke();
  c.lineWidth=2;c.strokeStyle=badgePaint(c,y-height/2,height);c.stroke();
  label(c,key,x,y+1,size,ink,w-8);
}

function cooldownTiles(c,list,hero,color,skin){
  let x=51;
  for(const i of [1,2,3,5,6]){
    const a=list[i];
    if(a.locked||!a.cd)continue;
    c.save();c.translate(x,36);
    plaque(c,-27,-27,54,54,7);
    c.save();c.clip();c.scale(.69,.69);skillArt(c,a,i-1,0,0,hero,color,skin);c.restore();
    const seconds=Math.ceil(a.cd);
    keyBadge(c,Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"),0,22,44,27,16,"#fff4d8");
    c.restore();x+=65;
  }
}

function bar(c,h,w,height){
  const f=h.player,hero=f.look.key,k=kits[hero],level=f.level||1,s=f.hero;
  if(!k||!s)return;
  const showXp=!h.port?.stage&&!(h.lounge&&inPractice(f.x,f.y));
  if(showXp){
    const thresholds=h.port?campaign.levels:xp;
    const maxed=level>=(h.port?.carriedBank?campaign.maelstrom.maxLevel:thresholds.length);
    h.xpLabel=maxed?"MAX":(s.xp??0)+" / "+thresholds[level];
    h.xpRatio=maxed?1:h.port?xpFill(f,h.time):
      ((s.xp??0)-xp[level-1])/(xp[level]-xp[level-1]);
  }
  // Touch has its own aiming pad and actionable buttons in both corners.
  const dock=dockScale(w,height,h.uiScale);
  // Align the painted edge of the orb atlas, including its transparent padding.
  const bottom=height+7*dock;
  captainHud(c,h,w,height,portraitArt,h.touch?0:dock,bottom);
  if(h.touch)return;
  const list=dockSkills(h);
  c.save();c.scale(dock,dock);
  cooldownTiles(c,list,hero,k.color,f.skin);
  c.restore();

  c.save();c.translate(w,bottom);c.scale(dock,dock);
  // Follow the curve of the XP bezel and keep the curls on the tray visible.
  c.beginPath();
  c.moveTo(-575,-42);c.lineTo(-575,-76);c.quadraticCurveTo(-575,-105,-545,-105);
  c.lineTo(-388,-105);c.bezierCurveTo(-328,-105,-381,-165,-320,-166);
  c.lineTo(-221,-166);c.quadraticCurveTo(-206,-166,-204,-157);
  c.quadraticCurveTo(-224,-90,-201,-26);c.lineTo(-548,-26);
  c.quadraticCurveTo(-575,-26,-575,-42);
  c.fillStyle="#120e0bf7";c.fill();c.lineJoin="round";
  for(const [width,col] of [[9,"#080604"],[6,"#b58550"],[4,"#352315"],[1,"#ffdc96"]]){
    c.strokeStyle=col;c.lineWidth=width;c.stroke();
  }
  let hover;
  if(h.port&&!h.port.stage&&h.layout[7].model){
    const ready=h.port.ships.find(row=>row.id===f.id)?.potion;
    const x=-381,y=-138,icon=potionArt();
    c.save();c.translate(x,y);
    plaque(c,-25,-25,50,50,5);
    if(ready){c.shadowColor="#ff4038";c.shadowBlur=10}
    else c.globalAlpha=.32;
    if(icon)c.drawImage(icon,-23,-24,46,46);
    c.shadowBlur=0;c.globalAlpha=1;
    keyBadge(c,potionKey,0,23,31,18,14,ready?mint:gold);
    c.restore();
    if(h.crosshair&&Math.abs((h.crosshair.x-w)/dock-x)<26&&Math.abs((h.crosshair.y-bottom)/dock-y)<30)
      hover={name:"Healing Potion",desc:(ready?"Press "+potionKey+" to restore up to "+campaign.healingPotion.hp+" HP.":
        "Walk over a potion dropped by a monster to collect it.")+" You can carry one potion."};
  }
  const button=(i,x,y,s)=>{
    c.save();c.translate(x,y);c.scale(s,s);
    skillTile(c,list[i],i-1,0,0,hero,k.color,f.skin);
    c.restore();
    if(h.crosshair&&Math.abs((h.crosshair.x-w)/dock-x)<50*s&&
       Math.abs((h.crosshair.y-bottom)/dock-y-9*s)<59*s)hover=list[i];
  };
  button(0,-311,-138,.51);
  button(4,-250,-138,.51);
  for(const [column,i] of [1,2,3,5,6].entries())button(i,-531+column*70,-64,.64);
  if(hover){
    const size=Math.max(1,Math.min(1/dock,w/(490*dock)));
    c.translate(-Math.min(w/(2*dock),Math.max(414,248*size)),-185);
    c.scale(size,size);
    skillTip(c,hover,0);
  }else if(formCooldown(f,h.time)>0){
    plaque(c,-550,-197,176,24);label(c,tempestForm(f).bonus,-462,-184,14,mint);
  }
  c.restore();
}
// Prime the actual clipping, text shadows, cooldown overlays and XP glass.
// The sample is separate from all real players and their cooldown caches.
export function prepareHudPaint(c){
  const player={look:LOOKS.jarl,name:"Captain",level:1,hp:79,x:0,y:0,
    hero:{cap:100,xp:22,buff:[],cds:[.4,1,0,0]}};
  c.save();
  c.textAlign="center";c.textBaseline="middle";
  c.scale(1.35,1.35);
  bar(c,{player,lounge:true,rows:[],time:1,uiScale:1.75},1200,480);
  c.restore();
}

function header(c,h,w){
  if(h.lounge){
    if(h.player.drain>0)label(c,"LIFESTEAL  "+Math.ceil(h.player.drain)+"s",w/2,65,14,mint);
    return;
  }
  const mid=w/2,seconds=Math.max(0,Math.ceil(h.remaining||0));
  if(h.port?.phase!=="gate"){
    const p=h.port;
    const running=p&&(p.phase==="islands"||p.standalone);
    const sinceSync=running?Math.min(.25,Math.max(0,(performance.now()-p.received)/1000)):0;
    const time=p?Math.floor((p.elapsed||0)+(sinceSync||0)):seconds;
    const display=h.overtime?"OT":String(Math.floor(time/60)).padStart(2,"0")+":"+String(time%60).padStart(2,"0");
    plaque(c,mid-49,9,98,31);
    label(c,"◆",mid-37,25,9,mint);label(c,"◆",mid+37,25,9,mint);
    label(c,display,mid,25,18,!p&&seconds<=10?hot:gold);
  }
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
export function arenaHud(c,h,w,height){
  c.save();c.textAlign="center";c.textBaseline="middle";
  if(h.loading){muster(c,h,w,height,portraitArt);c.restore();return}
  if(h.port?.locked){
    phaseHud(c,h,w,height);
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
  const ui=h.uiScale??1;
  if(!h.frozen&&!h.chase){
    c.save();c.scale(ui,ui);header(c,h,w/ui);c.restore();
  }
  if(h.port&&!h.frozen){
    c.save();c.translate(w*(1-ui),0);c.scale(ui,ui);
    portHud(c,h,w,height);
    c.restore();phaseHud(c,h,w,height);
  }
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
      const y=musicPanelY(w,height,ui);
      const over=h.crosshair.x>=12 && h.crosshair.x<=134 && h.crosshair.y>=y && h.crosshair.y<=y+32;
      if(over){
        panel(c,12,y,122,32);
        icon(c,"music",29,y+16,20,h.musicMuted?dim:mint);
        if(h.musicMuted)text(c,"╱",29,y+16,22,hot);
        line(c,51,y+15,83,h.musicVolume);text(c,"●",51+83*h.musicVolume,y+16,14,mint);
      }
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
        text(c,"LV "+r.level+"  •  "+(r.level>=(h.port?.carriedBank?campaign.maelstrom.maxLevel:15)?"MAX":r.xp+" XP"),-80,cy+10,12,gold,134);
        text(c,h.port||["hill","ctf"].includes(h.mode)?Math.floor(r.objective):r.frags,27,cy,17,gold);
        text(c,r.deaths,88,cy,16);
        text(c,h.port?r.level:r.powerups,156,cy,17,mint);
      });
      c.restore();
    }
  }
  if(!h.nativeSight&&!h.touch&&!h.frozen&&h.crosshair)compassSight(c,h.crosshair,h.player.gold,h.hit,h.finisher);
  c.restore();
}
