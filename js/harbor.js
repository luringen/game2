import {ModelMap} from "./model-map.js";
import {trial} from "./trial-layout.js";
import {mappedLabel} from "./controls.js";
import {CampaignField,drawCollisions,footprints} from "./harbor-collision.js";
import {frame,plaque} from "./nautical-hud.js";
import {loadScenery} from "./harbor-sprites.js";
import {harborTerrain,forestChart,polygon} from "./harbor-terrain.js";

export function buildPort(g){
  if(g.layout[7].model){
    (g.islandModel??=new ModelMap(g)).install(g.layout);
    g.model=g.port.stage?null:g.islandModel;
  }else if(!g.loading&&!g.port.standalone){
    loadScenery();g.prepareForest?.(g.layout);
  }
  g.harborActors=new Map();
  const [floor,walls,size,,,height]=g.layout;
  g.portCollision=g.layout[7].collision.map(data=>data&&new CampaignField(data));
  const terrain=g.layout[7].collision[0],gates=g.layout[7].gates;
  g.islandCollision=g.portCollision[0];
  g.gateCollision=!gates?.length?g.islandCollision:new CampaignField({...terrain,solids:[...terrain.solids,...gates.map(([a,b])=>["cliff",...a,...b])]});
  g.portCollision[0]=g.port.phase==="gate"?g.gateCollision:g.islandCollision;
  g.collisionOverlay=showCollisions?drawCollisions:null;
  g.portBlocks=[walls,[]].map(group=>group.map(([x,y,w,h])=>({x,y,w,h})));
  g.blocks=g.baseBlocks=g.portBlocks[g.port.stage];
  g.bounds={w:size,h:height,minX:0,minY:0,maxX:size,maxY:height};
  g.room=g.port.stage?trial:{width:size,height};
  g.shores=floor.map(poly=>{
    const xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]);
    return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),poly];
  });
}
export function dry(g,x,y){
  if(g.port.stage){
    return g.portCollision[1].contains(x,y);
  }
  let land=false;
  for(const [l,r,t,b,poly] of g.shores){
    if(x<l||x>r||y<t||y>b)continue;
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [u,v]=poly[i],[a,b]=poly[j];
      if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inside=!inside;
    }
    if(inside)land=true;
  }
  return land;
}

const showCollisions=new URLSearchParams(location.search).has("collisions");
const showCamps=new URLSearchParams(location.search).has("camps");
// ?camps shows the authoritative home positions, clear floor, solid
// footprints and the extra exclusion band for a player's centre.
export function campOverlay(c,layout,radius=20){
  const [floor,blocks,,,,,,world]=layout;
  c.save();
  c.lineJoin="round";
  c.fillStyle="#30c8af29";
  for(const area of floor)c.fill(polygon(area));
  const walls=footprints(world.collision[0]);
  c.lineWidth=2*radius;c.strokeStyle="#ff92604d";c.fillStyle="#230f20b5";
  for(const wall of walls){c.stroke(wall);c.fill(wall)}
  c.lineWidth=4;c.strokeStyle="#ffac85c9";
  for(const wall of walls)c.stroke(wall);
  c.strokeStyle="#ffdf4f";c.lineWidth=9;
  for(const index of world.arenaCover||[]){
    const [x,y,w,h]=blocks[index];
    c.beginPath();c.roundRect(x-100,y-100,w+200,h+200,88);c.stroke();
  }
  for(const camp of world.camps){
    for(const [i,[x,y]] of camp.spawns.entries()){
      const ranged=camp.mechanics[i]==="gunner";
      c.beginPath();c.arc(x,y,22,0,Math.PI*2);
      c.fillStyle=ranged?"#ffb526":"#ff314d";
      c.fill();c.strokeStyle="#fff6de";c.lineWidth=5;c.stroke();
    }
  }
  c.restore();
}

export function portArt(c,g,left,top,right,bottom){
  if(g.model)return g.model.terrain(c,left,top,right,bottom);
  c.save();
  if(g.port.stage){
    if(g.trialScene)g.trialScene.render(g,c,left,top,right-left,bottom-top);
    else{
      // Keep every footprint visible on reconnect, even before the atlas arrives.
      const field=g.layout[7].collision[1];
      c.fillStyle="#130911";c.fillRect(left,top,right-left,bottom-top);
      c.fillStyle="#422933";c.strokeStyle="#b97553";c.lineWidth=4;
      c.beginPath();
      for(const [x,y] of field.boundary)c.lineTo(x,y);
      c.closePath();c.fill();c.stroke();
      c.fillStyle="#170e16";
      for(const path of footprints(field)){c.fill(path);c.stroke(path)}
    }
  }else harborTerrain(c,g,left,top,right-left,bottom-top);
  if(showCamps&&!g.port.stage)campOverlay(c,g.layout,g.player?.r);
  c.restore();
}

function caption(c,text,x,y,size,color="#ffdc96"){
  c.font="bold "+size+"px Georgia";
  c.textAlign="center";c.lineWidth=4;c.strokeStyle="#051220";
  c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);
}

const charts=new WeakMap();
export function chart(layout){
  if(charts.has(layout))return charts.get(layout);
  const [floor,,,,,,,world]=layout,S=world.scale;
  const canvas=document.createElement("canvas");
  canvas.width=layout[2]/S;canvas.height=layout[5]/S;
  const c=canvas.getContext("2d");
  c.scale(1/S,1/S);
  c.fillStyle="#082739";c.fillRect(0,0,layout[2],layout[5]);
  c.lineWidth=7*S;c.lineJoin=c.lineCap="round";
  c.fillStyle="#304959";c.fill(polygon(floor[0]));
  if(world.model){
    c.fillStyle="#a5a5a5";c.fill(polygon(floor[0]));
    const {planes,stairs}=world.model;
    for(let i=planes.length-1;i>=0;i--){
      const [poly,,,h]=planes[i];
      c.fillStyle=stairs.includes(i)?"#eee":h>0?"#ccc":"#777";c.fill(polygon(poly));
    }
    c.fillStyle="#252525";
    for(const wall of footprints(world.collision[0]))c.fill(wall);
    charts.set(layout,canvas);return canvas;
  }
  c.strokeStyle="#a5cbce70";c.lineWidth=35*S;
  for(const path of world.routes){
    c.beginPath();for(const [x,y] of path)c.lineTo(x,y);c.stroke();
  }
  c.fillStyle="#b38855";
  for(const {center:[x,y],size:[w,d]} of world.bridges??[])c.fillRect(x-w/2,y-d/2,w,d);
  c.fillStyle="#101e30";
  for(const wall of footprints(world.collision[0]))c.fill(wall);
  c.save();c.translate(...world.objective);c.scale(S,S);c.rotate(Math.PI/4);
  c.fillStyle="#e4bc73";c.fillRect(-21,-21,42,42);
  c.fillStyle="#123b4e";c.fillRect(-12,-12,24,24);c.restore();
  c.fillStyle="#edd39a";
  for(const camp of world.camps)for(const {center:[x,y]} of camp.groups){
    c.beginPath();c.arc(x,y,12*S,0,Math.PI*2);c.fill();
  }
  charts.set(layout,canvas);return canvas;
}

export function portHud(c,h,w,height){
  if(h.phase==="ready"||h.port.stage)return;
  const [,,width,ports,,depth,,world]=h.layout;
  const big=h.chart,span=big?Math.min(w*.94,(height-118)*width/depth):Math.min(213,w*.215,height*.214);
  const k=span/width,high=k*depth,x=big?(w-span)/2:w-span-27,y=big?(height-high)/2:23;
  c.save();c.translate(x,y);
  if(big)frame(c,-6,-6,span+12,high+42,13);
  else{
    // Keep all four spawns inside the compass.
    frame(c,-6,-6,span+12,high+12,span*.21);
    c.save();c.beginPath();c.roundRect(0,0,span,high,span*.19);c.clip();
  }
  const preview=big&&!world.model&&!h.port.stage&&forestChart(h.layout);
  c.drawImage(preview||chart(h.layout),0,0,span,high);
  const collisions=big&&h.collisionOverlay;
  const debugging=big&&!collisions&&showCamps&&!h.port.stage;
  if(collisions){
    c.save();c.beginPath();c.rect(0,0,span,high);c.clip();c.scale(k,k);
    drawCollisions(c,world,0,true,null,h.port.phase==="gate");
    c.restore();
  }
  if(debugging){
    c.save();c.scale(k,k);campOverlay(c,h.layout,h.player?.r);c.restore();
  }
  if(!collisions)for(const [i,[u,v]] of world.runes.entries()){
    c.beginPath();c.arc(u*k,v*k,big?8:4,0,2*Math.PI);
    c.fillStyle="#081326";c.fill();
    c.strokeStyle=i%2?"#df91ff":"#37fff1";c.lineWidth=big?4:2;c.stroke();
    if(big)caption(c,"→  "+["North","East","South","West"][world.links[i]],u*k,v*k+26,Math.min(14,span/44),c.strokeStyle);
  }
  const player=h.player,home=h.port.ships.find(s=>s.id===player.id);
  if(home&&h.port.stage===0){
    const [a,b]=ports[home.port];
    if(big)caption(c,"Home",a*k,b*k-12,17);
    else{
      c.beginPath();c.arc(a*k,b*k,8,0,Math.PI*2);
      c.lineWidth=1.5;c.strokeStyle="#ffe1a3";c.stroke();
    }
  }
  if(!debugging&&!collisions){
    for(const camp of world.camps)for(const {center:[x,y]} of camp.groups){
      if(camp.goldBonus){
        const spent=h.port.camps?.some(([u,v])=>x===u&&y===v);
        c.save();c.translate(x*k,y*k);c.rotate(Math.PI/4);
        const r=big?6:2.6;
        c.fillStyle=spent?"#364951":"#ffbd30";c.strokeStyle=spent?"#6a7a78":"#fff2a1";
        c.lineWidth=big?1.7:1;
        c.fillRect(-r,-r,r*2,r*2);c.strokeRect(-r,-r,r*2,r*2);
        c.restore();continue;
      }
      if(!big)continue;
      c.fillStyle="#ffe4a3";c.strokeStyle="#181321";c.lineWidth=1.5;
      c.beginPath();c.arc(x*k,y*k,4,0,Math.PI*2);c.fill();c.stroke();
    }
  }
  if(!collisions)for(const [i,{chest,color}] of world.bases.entries()){
    const [u,v]=h.port.carriedBank?ports[i]:chest;
    const s=big?10:5;
    c.fillStyle=color;c.fillRect(u*k-s/2,v*k-s/2,s,s);
  }
  const [cx,cy]=h.layout[4];
  if(h.port.huntIn!=null){
    c.save();c.translate(cx*k,cy*k);c.rotate(Math.PI/4);
    c.fillStyle="#151218df";c.strokeStyle="#ffda71";c.lineWidth=2;
    const r=big?12:7;
    c.fillRect(-r,-r,r*2,r*2);c.strokeRect(-r,-r,r*2,r*2);
    c.restore();
    caption(c,String(Math.ceil(h.port.huntIn)),cx*k,cy*k,big?15:10,"#fff1c0");
  }
  if(h.port.hunt!=null){
    c.save();c.translate(cx*k,cy*k);c.scale(big?1.5:1,big?1.5:1);
    c.shadowBlur=12;c.shadowColor="#ffba26";
    c.globalAlpha=.72+.28*Math.cos(h.time*6);
    frame(c,-10,-9,20,17,5);c.fillStyle="#ffcb44";c.fillRect(-9,-2,18,3);c.fillRect(-2,-5,4,9);
    c.restore();
  }
  c.beginPath();c.arc(player.x*k,player.y*k,big?7:4,0,Math.PI*2);
  c.fillStyle="white";c.fill();c.strokeStyle="#071424";c.stroke();
  if(!big){
    c.restore();
    if(!h.touch){
      c.save();c.translate(span/2,high+34);const zoom=Math.min(1.12,span/184);
      c.scale(zoom,zoom);
      for(const [key,name,x,width] of [[mappedLabel(h.player?.look.key,"KeyM"),"MAP",-104,70],["L","PRACTICE RANGE",-29,134]]){
        plaque(c,x,-14,width,28,12);
        caption(c,key,x+16,1,Math.min(16,35/key.length),"#ffc46a");
        c.fillStyle="#a88759";c.fillRect(x+29,-9,1,18);
        caption(c,name,x+(width+25)/2,1,name==="MAP"?11:9,"#fff8e4");
      }
      c.restore();
    }
    for(const [letter,u,v] of [["N",.5,0],["E",1,.5],["S",.5,1],["W",0,.5]]){
      const a=u*(span+10)-5,b=v*(high+10)-5;
      frame(c,a-10,b-10,20,20);caption(c,letter,a,b,12,"#f7d58d");
    }
  }
  if(debugging||collisions){
    const key=collisions?[["Blocked","#ff5063"],["Walkable","#58ff98"],["Special","#ffe12d"]]:
      [["Melee","#ff314d"],["Ranged","#ffb526"],["Cover","#ffac85"],["Open floor","#72dec5"],["Kiting","#ffdf4f"]];
    key.forEach(([label,color],i)=>caption(c,label,(i+.5)*span/key.length,high+20,Math.min(15,span/36),color));
  }else if(big&&world.island==="model"){
    caption(c,"Model Map    ·    F6  Terrain    ·    F  Portal",span/2,high+20,Math.min(15,span/32));
  }else if(big){
    const bonus=world.camps.find(camp=>camp.goldBonus)?.goldBonus;
    const hint=bonus?"◆  Crown camps  +"+bonus+"% gold":"Walk through portals";
    const pack=world.camps[0].mechanics,melee=pack.filter(role=>role==="swabbie").length;
    caption(c,melee+" Melee + "+(pack.length-melee)+" Ranged     ·     "+hint,span/2,high+20,Math.min(15,span/32));
  }
  c.restore();
}
