import {DM_CENTER,DM_H,DM_TIMBER,DM_PLATFORMS,DM_LANDING} from "./map.js";
import {railLights} from "./flagship.js";

// Shared world-space sources for the wood shader and the illustrated crew.
const amber="#ffb951",moon="#75dcff";
const fixtures=railLights.map(([u,v])=>[v,DM_H-u,270,amber]);
for(const b of DM_TIMBER)fixtures.push([b.y+b.h/2,DM_H-b.x-b.w/2,290,amber]);
for(const {cx,cy} of DM_PLATFORMS){
  for(const d of [-1,1]){
    const {width,height,lip}=DM_LANDING;
    for(const s of [-1,1])fixtures.push([cx+s*(width-lip)/2,cy+d*(height-lip)/2,158,amber]);
    fixtures.push([cx+d*(width/2+57),cy,220,moon]);
  }
}
export function shotColor(b){
  if(b.weapon==="sniper")return "#ba76ff";
  return /^#[a-f0-9]{6}$/i.test(b.color)?b.color:"#ffac4a";
}

// A local light changes only the visible side of the silhouette. No mutation
// of simulation state or sprite atlases, even for consecutive identical heroes.
export function crewLighting(g,f){
  if(!g.v2||!g.sky||!g.detail)return g.sky;
  let power=.24,dx=DM_CENTER[0]-f.x,dy=-840,color=moon;
  function consider(x,y,r,tint,intensity){
    const u=x-f.x,v=y-f.y;
    if(Math.abs(u)>r||Math.abs(v)>r)return;
    const strength=intensity*(1-Math.hypot(u,v)/r);
    if(strength>power){power=strength;dx=u;dy=v;color=tint}
  }
  for(const [x,y,r,tint] of fixtures)consider(x,y,r,tint,.83);
  if(!g.calm){
    for(const m of g.heroFX||[]){
      const age=g.time-m.start;
      if(age>=0&&age<.32&&(m.kind==="thunder"||m.kind==="bolt"))
        consider(m.x,m.y,m.r*2,m.kind==="bolt"?"#ffd38d":"#76eaff",1.65*(1-age/.32)**2);
    }
    for(const b of g.shotLights)consider(b.x,b.y,b.radius??(b.weapon==="sniper"?195:132),shotColor(b),b.power??.97);
  }
  const length=Math.hypot(dx,dy)||1;
  return {...g.sky,edge:{x:dx/length,y:dy/length,power,color}};
}

let mask;
export function edgeLight(c,image,frame,edge,mirror=false){
  if(!edge)return;
  if(!mask){
    const tile=document.createElement("canvas");
    tile.width=tile.height=96;
    mask=tile.getContext("2d");
  }
  const dx=mirror?-edge.x:edge.x,dy=edge.y;
  mask.globalCompositeOperation="copy";
  mask.drawImage(image,...frame,0,0,96,96);
  mask.globalCompositeOperation="source-in";
  const tint=mask.createLinearGradient(48,48,48+dx*43,48+dy*43);
  tint.addColorStop(0,edge.color+"00");tint.addColorStop(1,edge.color);
  mask.fillStyle=tint;mask.fillRect(0,0,96,96);
  mask.globalCompositeOperation="destination-out";
  mask.globalAlpha=.79;
  mask.drawImage(image,...frame,-dx*4,-dy*4,96,96);
  mask.globalAlpha=1;
  c.save();c.globalCompositeOperation="screen";c.globalAlpha*=edge.power;
  c.drawImage(mask.canvas,-20,-40,40,40);c.restore();
}
