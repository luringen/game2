import {loadScenery} from "./harbor-sprites.js";
import {harborTerrain,polygon} from "./harbor-terrain.js";

export function buildPort(g){
  loadScenery();
  const [floor,walls,size,,,height]=g.layout;
  g.blocks=g.baseBlocks=walls.map(([x,y,w,h])=>({x,y,w,h}));
  g.bounds={w:size,h:height,minX:0,minY:0,maxX:size,maxY:height};
  g.room={width:size,height};
  g.shores=[g.layout[7].basin,...floor].map(poly=>{
    const xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]);
    return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),poly];
  });
}
export function dry(g,x,y){
  for(const [l,r,t,b,poly] of g.shores){
    if(x<l||x>r||y<t||y>b)continue;
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [u,v]=poly[i],[a,b]=poly[j];
      if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inside=!inside;
    }
    if(inside)return poly!==g.layout[7].basin;
  }
  return false;
}

const showCamps=new URLSearchParams(location.search).has("camps");
export function portArt(c,g,left,top,right,bottom){
  c.save();
  harborTerrain(c,g,(x,y,r)=>x+r>=left&&x-r<=right&&y+r>=top&&y-r<=bottom,left,top,right-left,bottom-top);
  if(showCamps){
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

const charts=new WeakMap();
function chart(layout){
  if(charts.has(layout))return charts.get(layout);
  const [floor,walls,w,ports,[cx,cy],h,,world]=layout;
  const canvas=document.createElement("canvas");
  canvas.width=w/6;canvas.height=h/6;
  const c=canvas.getContext("2d");
  c.scale(1/6,1/6);
  c.fillStyle="#082739";c.fillRect(0,0,w,h);
  c.save();c.clip(polygon(floor[0]));
  world.bases.forEach(({color},i)=>{
    c.fillStyle=color+"76";c.fillRect(i===1||i===2?cx:0,i>=2?cy:0,cx,cy);
  });
  c.strokeStyle="#edd594aa";c.lineWidth=46;c.lineJoin="round";
  for(const path of world.routes){
    c.beginPath();for(const [x,y] of path)c.lineTo(x,y);c.stroke();
  }
  c.restore();
  c.fillStyle="#082739";c.fill(polygon(world.basin));
  c.fillStyle="#8c5838";c.strokeStyle="#e9b56c";c.lineWidth=20;
  const deck=polygon([[3100,2750],[4950,2750],[5500,3300],[4950,3850],[3100,3850]]);
  c.fill(deck);c.stroke(deck);
  caption(c,"Deathmatch",cx,cy+74,205);
  floor.slice(1).forEach((shape,i)=>{
    c.fillStyle=i%2?"#debf84":world.bases[i>>1].color;c.fill(polygon(shape));
  });
  c.fillStyle="#14202d99";for(const wall of walls)c.fillRect(...wall);
  for(const camp of world.camps){
    const [x,y]=camp.center;
    c.fillStyle=camp.kind==="boss"?"#832d40":"#152233";
    c.beginPath();c.arc(x,y,105+camp.difficulty*14,0,Math.PI*2);c.fill();c.stroke();
    caption(c,String(camp.difficulty),x,y+65,187);
  }
  charts.set(layout,canvas);return canvas;
}

export function portHud(c,h,w,height){
  const [,,width,ports,,depth,,world]=h.layout;
  const big=h.chart,span=big?Math.min(w*.8,(height-160)*width/depth):204;
  const k=span/width,high=k*depth,x=big?(w-span)/2:w-span-20,y=big?(height-high)/2:18;
  c.save();c.translate(x,y);
  c.fillStyle="#071424ef";c.fillRect(-6,-6,span+12,high+36);
  c.strokeStyle="#cf9957";c.lineWidth=2;c.strokeRect(0,0,span,high);
  c.drawImage(chart(h.layout),0,0,span,high);
  const player=h.player,home=h.port.ships.find(s=>s.id===player.id);
  if(home){
    const [a,b]=ports[home.port];
    caption(c,"Home",a*k,b*k-12,big?17:11);
  }
  if(big)for(const camp of world.camps){
    const [a,b]=camp.center;
    caption(c,camp.name,a*k,b*k+33,13,"#fff4d8");
  }
  c.beginPath();c.arc(player.x*k,player.y*k,big?7:4,0,Math.PI*2);
  c.fillStyle="white";c.fill();c.strokeStyle="#071424";c.stroke();
  caption(c,big?"1 Small    2 Medium    3 Elite    4 Contested    5 Boss":"M  Chart     /     L  Lobby",span/2,high+20,big?15:13);
  if(!big){
    const camp=world.camps.find(({center:[a,b],size:[u,v]})=>Math.hypot((player.x-a)/u,(player.y-b)/v)<.52);
    if(camp)caption(c,camp.name+"  /  "+camp.kind,span/2,high+54,15);
  }
  c.restore();
}
