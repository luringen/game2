import {loadScenery,packed} from "./harbor-sprites.js";
import {harborTerrain,polygon} from "./harbor-terrain.js";

export function buildPort(g){
  loadScenery();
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
    if(inside)land=!land; // The second land contour cuts out the central lake.
  }
  return land;
}

const showCamps=new URLSearchParams(location.search).has("camps");
export function portArt(c,g,left,top,right,bottom){
  c.save();
  harborTerrain(c,g,left,top,right-left,bottom-top);
  // Capture just the environment, before actors and HUD. The chart never
  // reveals live enemy positions outside the regular gameplay camera.
  if(packed()&&g.port.phase==="draft"&&!previews.has(g.layout)){
    const map=document.createElement("canvas"),m=c.getTransform();
    map.width=g.layout[2]/g.layout[7].scale;map.height=g.layout[5]/g.layout[7].scale;
    map.getContext("2d").drawImage(c.canvas,m.e,m.f,m.a*g.layout[2],m.d*g.layout[5],0,0,map.width,map.height);
    previews.set(g.layout,map);
  }
  if(showCamps&&!g.port.stage){
    c.lineWidth=4;
    for(const camp of g.layout[7].camps){
      const shape=polygon(camp.boundary);
      c.fillStyle="#2ceebb28";c.strokeStyle="#afffef";c.fill(shape);c.stroke(shape);
      c.strokeStyle="#fece74";
      for(const [x,y] of camp.spawns){
        c.beginPath();c.arc(x,y,20,0,Math.PI*2);c.stroke();
      }
      caption(c,camp.id,camp.center[0],camp.center[1]-50,24);
    }
  }
  c.restore();
}

function caption(c,text,x,y,size,color="#ffdc96"){
  c.font="bold "+size+"px Georgia";
  c.textAlign="center";c.lineWidth=4;c.strokeStyle="#051220";
  c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);
}

const charts=new WeakMap(),previews=new WeakMap();
function chart(layout){
  if(charts.has(layout))return charts.get(layout);
  const [floor,,,,,,,world]=layout,S=world.scale;
  const canvas=document.createElement("canvas");
  canvas.width=layout[2]/S;canvas.height=layout[5]/S;
  const c=canvas.getContext("2d");
  c.scale(1/S,1/S);
  c.fillStyle="#082739";c.fillRect(0,0,layout[2],layout[5]);
  c.lineWidth=7*S;c.lineJoin=c.lineCap="round";
  c.fillStyle="#40573d";c.fill(polygon(floor[0]));
  c.fillStyle="#036369";c.fill(polygon(floor[1]));
  c.save();
  c.translate(...layout[4]);c.scale(world.deckScale,world.deckScale);c.translate(-layout[4][0],-layout[4][1]);
  c.fillStyle="#905133";c.fill(polygon(world.deck));c.restore();
  c.strokeStyle="#ffe2b460";
  for(const path of world.routes){
    c.beginPath();for(const [x,y] of path)c.lineTo(x,y);c.stroke();
  }
  for(const {center:[x,y],kind} of world.camps){
    const boss=kind==="boss";
    c.fillStyle=boss?"#f56145":"#f2cd88";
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
  const preview=big&&previews.get(h.layout);
  c.drawImage(preview||chart(h.layout),0,0,span,high);
  const player=h.player,home=h.port.ships.find(s=>s.id===player.id);
  if(home&&h.port.stage===0){
    const [a,b]=ports[home.port];
    caption(c,"Home",a*k,b*k-12,big?17:11);
  }
  if(big)for(const camp of world.camps){
    const [a,b]=camp.center;
    caption(c,camp.difficulty+" · "+camp.name,a*k,b*k+11,Math.min(14,span/96),"#fff4d8");
  }
  for(const {chest:[u,v],color} of world.bases){
    const s=big?10:5;
    c.fillStyle=color;c.fillRect(u*k-s/2,v*k-s/2,s,s);
  }
  const [cx,cy]=h.layout[4],factor=h.port.stage?world.deckScale:1;
  c.beginPath();c.arc((cx+(player.x-cx)*factor)*k,(cy+(player.y-cy)*factor)*k,big?7:4,0,Math.PI*2);
  c.fillStyle="white";c.fill();c.strokeStyle="#071424";c.stroke();
  caption(c,big?"1 Small    2 Medium    3 Elite    4 Contested    5 Boss":"M  Chart     /     L  Lobby",span/2,high+20,big?15:13);
  if(!big&&!h.port.stage){
    const camp=world.camps.find(({center:[a,b],size:[u,v]})=>Math.hypot((player.x-a)/u,(player.y-b)/v)<.52);
    if(camp)caption(c,camp.name+"  /  "+camp.kind,span/2,high+54,15);
  }
  c.restore();
}
