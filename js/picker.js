import {abilities,skillArt} from "./hud.js";
import {kits} from "./heroes.js";
import {stormRenderer} from "./graphics.js";
import {tempestForms} from "./tempest-forms.js";
import {drawWraith,drawKing,drawEmber,drawWick,drawRift} from "./rift.js";

const renderers={rift:drawRift,wick:drawWick,ember:drawEmber,king:drawKing,wraith:drawWraith};
const faces={rift:"ghoststep",jarl:"tempest"};

export function createShowcase(picker,lobby,calm){
  const grid=picker.querySelector("nav"),featured=grid.querySelector('[data-pirate="wraith"]');
  const icons=picker.querySelector("#details"),canvas=picker.querySelector("canvas");
  const ctx=canvas.getContext("2d");
  const portraits={};
  for(const button of grid.querySelectorAll("button")){
    const key=button.dataset.pirate;
    const portrait=portraits[key]=new Image();
    portrait.src="img/"+(faces[key]||key)+"-face.png";
    if(key==="jarl")portrait.style.filter=tempestForms[0].portrait;
    portrait.alt="";portrait.draggable=false;
    const label=document.createElement("span");
    label.textContent=button.textContent;
    button.replaceChildren(portrait,label);
    button.style.setProperty("--gem",kits[key].color);
  }
  // Fill the 30 berths above the featured captain.
  for(let i=grid.children.length-1;i<30;i++){
    const lock=document.createElement("div");
    lock.className="sealed";lock.title="Locked";lock.setAttribute("aria-hidden","true");
    grid.insertBefore(lock,featured);
  }
  let f,frame=0,last=-100;
  function paint(now){
    if(now-last<1000/40){frame=requestAnimationFrame(paint);return}
    last=now;
    const t=calm.checked?0:now/1000;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();ctx.translate(570,475);
    const scale=f.look.key==="wraith"?8.6:6.2;
    ctx.scale(scale,scale);
    const renderer=renderers[f.look.key];
    if(renderer)renderer(ctx,f,t,0);
    else if(stormRenderer)stormRenderer(ctx,f,t,null,0);
    else if(portraits.jarl.naturalWidth)ctx.drawImage(portraits.jarl,-36,-48,72,72);
    ctx.restore();
    frame=requestAnimationFrame(paint);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(f&&!picker.hidden&&!lobby.classList.contains("hidden")&&!document.hidden){
      frame=requestAnimationFrame(paint);
      if(f.look.key==="jarl")paintIcons(f.look);
    }
  }
  const observer=new MutationObserver(sync);
  observer.observe(lobby,{attributes:true,attributeFilter:["class"]});
  observer.observe(picker,{attributes:true,attributeFilter:["hidden"]});
  document.addEventListener("visibilitychange",sync);
  function paintIcons(look){
    icons.replaceChildren();
    const moves=abilities({player:f,calm:true,time:0});
    for(const [index,a] of moves.entries()){
      if(a.name==="Locked"||a.name==="Unbound")continue;
      const slot=document.createElement("span"),glyph=document.createElement("canvas");
      glyph.width=152;glyph.height=144;
      const pen=glyph.getContext("2d");
      pen.scale(2,2);
      skillArt(pen,a,index-1,38,36,look.key,index<3?kits[look.key].color:index<5?"#ffda79":"#55ffe1");
      slot.title=a.key+" · "+a.name;
      slot.append(glyph,a.key);icons.append(slot);
    }
  }
  return {select(look){
    f={look,level:1,x:0,y:0,walkX:0,walkY:0,stride:0,gait:0,runWeight:0,
       firedAt:-20,grappleCd:0,angle:1.26};
    picker.querySelector("h1").textContent=look.name;
    picker.querySelector("#play").setAttribute("aria-label","Lock In · "+look.name);
    picker.style.setProperty("--aura",kits[look.key].color);
    paintIcons(look);
    sync();
  }};
}
