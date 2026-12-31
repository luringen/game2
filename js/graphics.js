import {loadPlates} from "./captain-hud.js";
import {loadSpellFX} from "./spell-vfx.js";
import {BloodSystem} from "./blood.js";

// A single character pass is shared by all rooms, replays and portraits.
// It remains available even when the Deathmatch deck pass is inactive.
export let stormRenderer=null;
export let tempestReady;

export function graphics(game){
  const stats=document.querySelector("#frame-meter");
  const checkbox=document.querySelector("#show-fps");
  const query=new URLSearchParams(location.search);
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  const blood=document.querySelector("#blood-intensity");
  const level=["Off","Low","Medium","High"].indexOf(read("sea-blood"));
  game.blood=new BloodSystem(level<0?2:level);
  blood.selectedIndex=game.blood.level;
  blood.onchange=()=>{
    game.blood.setLevel(blood.selectedIndex);
    save("sea-blood",blood.value);
  };
  let world;
  function failed(error){
    console.warn("WebGL world unavailable",error);
    world?.dispose();
    world=null;
  }
  game.prepareWorld=()=>game.worldReady??=Promise.all([
    import("./quay-3d.js").then(m=>m.makeQuay()),loadSpellFX(),loadPlates(),
    import("./combat-paint.js").then(m=>m.prepareCombatPaint())
      .catch(error=>console.warn("Combat paint preparation skipped",error))
  ]).then(async ([renderer])=>{
    world=renderer;
    game.blood.pass=world.blood;
    await renderer.prepareShip(game.detail);
    return true;
  }).catch(error=>{failed(error);return false});
  game.lightTerrain=pen=>world?.lightTerrain?.(pen);
  let forest,compiled=false;
  game.forestPending=layout=>!compiled||game.drawForest?.pending(layout);
  game.prepareForest=layout=>{
    forest??=game.prepareWorld().then(async()=>{
      if(world)game.drawForest=await world.prepareForest();
    }).catch(error=>console.warn("Using chart terrain",error)).finally(()=>{compiled=true});
    if(layout)return forest.then(()=>game.drawForest?.plan(layout));
    return forest;
  };
  game.maskKraken=(ctx,f)=>world?.kraken?.(ctx,f);
  let trialReady;
  game.prepareTrial=()=>trialReady??=Promise.all([game.prepareWorld(),import("./trial-pass.js")])
    .then(([,m])=>world?world.prepareTrial(m.makeTrial):m.makeTrial(null))
    .then(scene=>{game.trialScene=scene})
    .catch(error=>{trialReady=null;throw error});
  let pitReady,pitDraw,preview;
  game.preparePit=()=>pitReady??=game.prepareWorld().then(async()=>{
    preview=new Image();
    preview.src="img/pit/preview.webp";
    if(world)pitDraw=await world.preparePit();
  }).catch(error=>{console.warn("Arena preview only",error);pitReady=null});
  game.drawPit=function(c,x,y,w,h){
    c.fillStyle="#091529";c.fillRect(x,y,w,h);
    if(pitDraw)pitDraw(this,c,x,y,w,h);
    else if(preview?.naturalWidth)c.drawImage(preview,0,0,this.room.width,this.room.height);
  };
  game.renderWorld=function(c,x,y,w,h,art=this.room,originX=0,originY=0){
    if(!world||!art||!Number.isFinite(w+h))return false;
    // The Harbor uses the live, full-size lounge pass over its own water.
    const kind=this.place==="hub"||this.port?"hub":this.mode;
    if(kind==="dm"&&!this.room.temple?.inlay)return false;
    const room={kind,x:originX,y:originY,art:kind==="dm"?this.room.temple.inlay:art,
      width:art.width,height:art.height,layout:this.layout};
    try{return world.render(this,c,x,y,w,h,room)}
    catch(error){failed(error);return false}
  };
  function modelFallback(error){
    stormRenderer=null;
    console.warn("Storm 3D unavailable, using illustrated crew",error);
  }
  checkbox.checked=query.has("fps")||read("deck-meter")==="on";
  let tempest;
  tempestReady=()=>tempest??=import("./captains.js").then(m=>m.makeCaptain("tempest",game)).then(render=>{
    stormRenderer=(ctx,f,t,sky,flash)=>{
      try{return render(ctx,f,t,sky,flash)}catch(error){modelFallback(error)}
    };
    return stormRenderer;
  }).catch(modelFallback);
  checkbox.onchange=()=>save("deck-meter",checkbox.checked?"on":"off");
  window.addEventListener("keydown",event=>{
    if(event.repeat||game.chatOpen||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.code==="F9"){
      event.preventDefault();checkbox.checked=!checkbox.checked;checkbox.onchange();
    }
  });
  let start=null,previous,frames=0,peak=0;
  return now=>{
    const show=checkbox.checked&&game.phase==="play"&&!game.victory&&!game.loading&&!game.menuOpen&&
      (game.phaseName==="hub"||!!game.model||game.place==="arena"&&["dm","deck","pit"].includes(game.mode));
    if(stats.hidden===show)stats.hidden=!show;
    if(!show||document.hidden){start=null;return}
    if(start===null||now-start>2000){
      previous=start=now;frames=peak=0;
      stats.textContent="FPS · F9 hide";
      return;
    }
    peak=Math.max(peak,now-previous);
    previous=now;frames++;
    if(now-start>=1000){
      stats.textContent=Math.round(1000*frames/(now-start))+" FPS · max "+peak.toFixed(1)+" ms · F9 hide";
      frames=peak=0;start=now;
    }
  };
}
