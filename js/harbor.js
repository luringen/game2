import {loadScenery} from "./harbor-sprites.js";
import {harborTerrain,forestChart,polygon} from "./harbor-terrain.js";

export function buildPort(g){
  loadScenery();
  g.prepareForest?.(g.layout);
  g.harborActors=new Map();
  const [floor,walls,size,,,height]=g.layout;
  g.portBlocks=[walls,g.layout[7].deckWalls].map(group=>group.map(([x,y,w,h])=>({x,y,w,h})));
  g.blocks=g.baseBlocks=g.portBlocks[g.port.stage];
  g.bounds={w:size,h:height,minX:0,minY:0,maxX:size,maxY:height};
  g.room={width:size,height};
  g.shores=[g.layout[7].deck,...floor].map(poly=>{
    const xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]);
    return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),poly];
  });
}
export function dry(g,x,y){
  const deck=g.port.stage===1;
  let land=false;
  for(let n=deck?0:1;n<(deck?1:g.shores.length);n++){
    const [l,r,t,b,poly]=g.shores[n];
    if(x<l||x>r||y<t||y>b)continue;
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [u,v]=poly[i],[a,b]=poly[j];
      if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inside=!inside;
    }
    if(inside)land=true;
  }
  if(land&&!deck&&g.player?.hero?.storm>0){
    for(const [a,b,w,h] of g.layout[7].cliffs)if(x>=a&&x<=a+w&&y>=b&&y<=b+h)return false;
  }
  return land;
}

const showCamps=new URLSearchParams(location.search).has("camps");
// ?camps shows the authoritative home positions, clear floor, solid
// footprints and the extra exclusion band for a player's centre.
export function campOverlay(c,layout,radius=20){
  const [floor,blocks,,,,,,world]=layout;
  c.save();
  c.lineJoin="round";
  c.fillStyle="#30c8af29";
  for(const area of floor)c.fill(polygon(area));
  const walls=new Path2D();
  for(const box of blocks)walls.rect(...box);
  c.lineWidth=2*radius;c.strokeStyle="#ff92604d";c.stroke(walls);
  c.fillStyle="#230f20b5";c.fill(walls);
  c.lineWidth=4;c.strokeStyle="#ffac85c9";c.stroke(walls);
  c.strokeStyle="#ffdf4f";c.lineWidth=9;
  for(const index of world.arenaCover||[]){
    const [x,y,w,h]=blocks[index];
    c.beginPath();c.roundRect(x-100,y-100,w+200,h+200,88);c.stroke();
  }
  for(const camp of world.camps){
    for(const [i,[x,y]] of camp.spawns.entries()){
      const large=["warden","captain"].includes(camp.mechanics[i]);
      c.beginPath();c.arc(x,y,large?32:22,0,Math.PI*2);
      c.fillStyle=large?"#ffb526":"#ff314d";
      c.fill();c.strokeStyle="#fff6de";c.lineWidth=5;c.stroke();
    }
  }
  c.restore();
}

export function portArt(c,g,left,top,right,bottom){
  c.save();
  harborTerrain(c,g,left,top,right-left,bottom-top);
  if(showCamps&&!g.port.stage)campOverlay(c,g.layout,g.player?.r);
  c.restore();
}

function caption(c,text,x,y,size,color="#ffdc96"){
  c.font="bold "+size+"px Georgia";
  c.textAlign="center";c.lineWidth=4;c.strokeStyle="#051220";
  c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);
}

const charts=new WeakMap();
function chart(layout){
  if(charts.has(layout))return charts.get(layout);
  const [floor,,,,,,,world]=layout,S=world.scale;
  const canvas=document.createElement("canvas");
  canvas.width=layout[2]/S;canvas.height=layout[5]/S;
  const c=canvas.getContext("2d");
  c.scale(1/S,1/S);
  c.fillStyle="#082739";c.fillRect(0,0,layout[2],layout[5]);
  c.lineWidth=7*S;c.lineJoin=c.lineCap="round";
  c.fillStyle="#304959";c.fill(polygon(floor[0]));
  c.strokeStyle="#a5cbce70";c.lineWidth=35*S;
  for(const path of world.routes){
    c.beginPath();for(const [x,y] of path)c.lineTo(x,y);c.stroke();
  }
  c.fillStyle="#101e30";
  for(const wall of layout[1])c.fillRect(...wall);
  c.save();c.translate(...world.objective);c.scale(S,S);c.rotate(Math.PI/4);
  c.fillStyle="#e4bc73";c.fillRect(-21,-21,42,42);
  c.fillStyle="#123b4e";c.fillRect(-12,-12,24,24);c.restore();
  for(const {center:[x,y],kind} of world.camps){
    const boss=kind==="boss";
    c.fillStyle=boss?"#f9945e":"#edd39a";
    c.beginPath();c.arc(x,y,(boss?27:13)*S,0,Math.PI*2);c.fill();
  }
  charts.set(layout,canvas);return canvas;
}

export function portHud(c,h,w,height){
  if(h.phase==="ready")return;
  if(!h.chart&&h.port.phase==="battle"){
    const remaining=Math.ceil(h.port.left);
    const time=Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0");
    caption(c,"Respawns end in  "+time,w/2,65,15,remaining<=10?"#7ffff6":"#ffe1a3");
  }
  const [,,width,ports,,depth,,world]=h.layout;
  const big=h.chart,span=big?Math.min(w*.94,(height-118)*width/depth):Math.min(218,w*.3);
  const k=span/width,high=k*depth,x=big?(w-span)/2:w-span-20,y=big?(height-high)/2:18;
  c.save();c.translate(x,y);
  c.fillStyle="#071424ef";c.fillRect(-6,-6,span+12,high+36);
  c.strokeStyle="#cf9957";c.lineWidth=2;c.strokeRect(0,0,span,high);
  const preview=big&&!h.port.stage&&forestChart(h.layout);
  c.drawImage(preview||chart(h.layout),0,0,span,high);
  const debugging=big&&showCamps&&!h.port.stage;
  if(debugging){
    c.save();c.scale(k,k);campOverlay(c,h.layout,h.player?.r);c.restore();
  }
  if(h.port.stage){
    c.save();c.scale(k,k);c.translate(...h.layout[4]);
    c.scale(world.deckScale,world.deckScale);c.translate(-h.layout[4][0],-h.layout[4][1]);
    c.fillStyle="#905133";c.fill(polygon(world.deck));
    c.restore();
  }else for(const [i,[u,v]] of world.runes.entries()){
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
  if(big&&!h.port.stage&&!debugging)for(const camp of world.camps){
    const [a,b]=camp.center;
    caption(c,camp.difficulty+" · "+camp.name,a*k,b*k+11,Math.min(14,span/61),"#fff4d8");
  }
  for(const {chest:[u,v],color} of world.bases){
    const s=big?10:5;
    c.fillStyle=color;c.fillRect(u*k-s/2,v*k-s/2,s,s);
  }
  const [cx,cy]=h.layout[4],factor=h.port.stage?world.deckScale:1;
  c.beginPath();c.arc((cx+(player.x-cx)*factor)*k,(cy+(player.y-cy)*factor)*k,big?7:4,0,Math.PI*2);
  c.fillStyle="white";c.fill();c.strokeStyle="#071424";c.stroke();
  if(debugging){
    const key=[["Crew","#ff314d"],["Leaders","#ffb526"],["Cover","#ffac85"],["Open floor","#72dec5"],["Kiting","#ffdf4f"]];
    key.forEach(([label,color],i)=>caption(c,label,(i+.5)*span/key.length,high+20,Math.min(15,span/36),color));
  }else caption(c,big?"1 Crew     3 Elite     5 Boss      ·      Walk through portals":"M  Chart     /     L  Lobby",span/2,high+20,big?Math.min(15,span/30):Math.min(13,span/12));
  if(!big&&!h.port.stage){
    const camp=world.camps.find(({center:[a,b],size:[u,v]})=>Math.hypot((player.x-a)/u,(player.y-b)/v)<.52);
    if(camp)caption(c,camp.name+"  /  "+camp.kind,span/2,high+54,15);
  }
  c.restore();
}
