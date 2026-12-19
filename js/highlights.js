import {drawCharacter,LOOKS,drawRoomLife} from "./draw.js";
import {glow,wash} from "./scenery.js";
import {drawCargo,skull} from "./pirate.js";
import {CARGO,DM_PAD} from "./map.js";

const gold="#ffda79",mint="#57ffdd",ink="#051428",tau=2*Math.PI;
const weapons={pistol:"Pistol",shell:"Shell Shotgun",ak:"Pulse Laser",arc:"Arc Cannon",
  sniper:"Void Sniper",knife:"Knife",blade:"Phantom Blade",golden:"Golden Gun",blast:"Suicide Bomber",
  grenade:"Grenade",orbit:"Crown fire",bubble:"Bubble",coconut:"Coconut",starfish:"Starfish"};
export const weaponName=id=>weapons[id]||"Direct hit";
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
function box(c,x,y,w,h,fill,stroke){
  c.beginPath();c.roundRect(x,y,w,h,5);c.fillStyle=fill;c.fill();
  c.strokeStyle=stroke;c.lineWidth=2;c.stroke();
}
function label(c,value,x,y,n,color,max){
  c.font="700 "+n+"px Fredoka,sans-serif";c.textAlign="center";c.textBaseline="middle";
  c.fillStyle=color;c.fillText(value,x,y,max);
}

export function treasureArt(c,chest,time){
  const {x,y,progress,owner}=chest;
  const col=owner==="contested"?"#ff7357":owner?mint:gold;
  c.save();c.translate(x,y);
  glow(c,0,0,138,col+"77");
  circle(c,0,0,85,"#0a1a3380");
  c.strokeStyle=col;c.lineWidth=2;c.setLineDash([14,7]);c.lineDashOffset=-time*15;
  c.beginPath();c.arc(0,0,85,0,tau);c.stroke();c.setLineDash([]);
  c.lineWidth=6;c.beginPath();c.arc(0,0,79,-tau/4,tau*(progress-.25));c.stroke();
  c.translate(0,Math.sin(time*3)*3);
  for(let i=0;i<12;i++){
    const u=(time*.48+i*.618)%1;
    c.globalAlpha=1-u;
    circle(c,Math.cos(i*17)*48,20-u*76,1+2*u,gold);
  }
  c.globalAlpha=1;
  box(c,-31,-4,62,27,wash(c,-4,23,"#e78637","#762236","#38172a"),ink);
  for(const x of [-21,16])box(c,x,-4,6,26,gold,"#9f5221");
  for(let i=0;i<9;i++)circle(c,-25+i*6,-4,4,i%2?gold:"#fff4ae");
  glow(c,0,-6,42,"#ffde40cf");
  box(c,-32,-25-progress*9,64,18,wash(c,-30,-7,"#ffda78","#a8392b","#481533"),ink);
  c.fillStyle=gold;c.fillRect(-32,-12-progress*9,64,4);
  circle(c,0,6,11,ink);skull(c,0,6,.48);
  c.restore();
}

// Shared clock keeps the impact sound and image on the same cut.
export function replayClock(reel,remaining){
  const progress=Math.max(0,Math.min(1,1-remaining/reel.duration));
  const cursor=progress*reel.plays.length;
  const index=Math.min(reel.plays.length-1,Math.floor(cursor));
  return {index,progress,t:2.25*(cursor-index)};
}

// Play back server poses, interpolating the shortest rotation through the aim wrap.
export function playOfGame(c,w,h,room,reel,remaining,calm){
  const {index,progress,t}=replayClock(reel,remaining);
  const clip=reel.plays[index];
  const {frames,players,weapon}=clip;
  const at=Math.min(1,t/1.53);
  const u=(calm?1:at)*(frames.length-1), i=Math.floor(u), f=u-i;
  const actors=frames[i].map(([x,y,a],j)=>{
    const [ex,ey,ea]=frames[Math.min(i+1,frames.length-1)][j];
    const delta=ea-a;
    return {x:x+(ex-x)*f,y:y+(ey-y)*f,angle:a+Math.atan2(Math.sin(delta),Math.cos(delta))*f,
      moving:!calm&&at<1&&Math.hypot(ex-x,ey-y)>1,look:LOOKS[players[j][1]]||LOOKS.ember,
      slots:[{kind:j?"pistol":weapon}],slot:0,knifeT:!j&&["knife","blade"].includes(weapon)&&at>.78 ? .19 : 0,
      level:weapon==="blade"?10:1,gold:!j&&weapon==="golden"};
  });
  const [a,b]=actors, impact=Math.max(0,(t-1.53)/.72);
  const zoom=Math.min(2.15,w/(Math.abs(b.x-a.x)+210),h*.63/(Math.abs(b.y-a.y)+180));
  c.save();c.fillStyle="#061b2b";c.fillRect(0,0,w,h);
  c.save();c.translate(w/2,h/2);
  const k=zoom*(calm?1:.8+.2*at);
  c.scale(k,k);c.translate(-(a.x+b.x)/2,-(a.y+b.y)/2);
  c.drawImage(room,0,0);
  c.save();c.translate(0,DM_PAD);drawRoomLife(c,calm?0:t*.42,false,true);c.restore();
  for(const box of CARGO)drawCargo(c,box,clip.cargo[box.cargo]);
  c.fillStyle="#020d27a3";c.fillRect(0,0,room.width,room.height);
  for(const actor of actors)glow(c,actor.x,actor.y,112,actor===a?"#39ffe575":"#ff624d87");
  // Trace the final projectile from the recorded firing point to impact.
  if(clip.origin&&!calm&&at<1){
    const [x,y]=clip.origin, end=frames.at(-1)[1];
    const distance=Math.hypot(end[0]-x,end[1]-y);
    const flight=Math.min(.95,Math.max(.22,distance/(weapon==="sniper"?1300:750)));
    const p=1-(1-at)/flight;
    if(p>0){
      const col=weapon==="sniper"?"#da9cff":weapon==="arc"?"#60edff":gold;
      c.save();c.translate(x,y);c.rotate(Math.atan2(end[1]-y,end[0]-x));
      const d=p*distance;
      c.shadowColor=col;c.shadowBlur=14;
      c.strokeStyle=col;c.lineWidth=5;c.lineCap="round";
      c.beginPath();c.moveTo(Math.max(0,d-58),0);c.lineTo(d,0);c.stroke();
      circle(c,d,0,4,"#fff");c.restore();
    }
  }
  drawCharacter(c,a,t*.4);
  c.save();c.globalAlpha=calm?1:Math.max(0,1-impact*3);
  drawCharacter(c,b,t*.4);c.restore();
  if(impact>0&&!calm){
    c.save();c.translate(b.x,b.y);c.globalAlpha=1-impact;
    glow(c,0,0,106,"#ffde7399");
    for(let n=0;n<24;n++){
      c.rotate(tau/24);
      c.fillStyle=n%2?gold:"#fff";c.fillRect(16+impact*(n%3*24+55),0,18,3);
    }
    c.restore();
  }
  c.restore();
  const bar=Math.min(76,h*.16);
  c.fillStyle="#020c1def";c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar);
  const segment=w/reel.plays.length;
  for(let n=0;n<reel.plays.length;n++){
    c.fillStyle="#286071";c.fillRect(n*segment,h-bar,segment-3,3);
    c.fillStyle=gold;c.fillRect(n*segment,h-bar,Math.min(segment-3,Math.max(0,w*progress-n*segment)),3);
  }
  const stat=reel.count>1?"   /   "+reel.count+" KILLS IN "+reel.span.toFixed(1)+"s":"";
  label(c,"PLAY OF THE GAME",w/2,bar*.32,Math.min(29,bar*.42),gold,w*.9);
  label(c,players[0][0]+stat,w/2,bar*.76,Math.min(20,bar*.31),mint,w*.92);
  label(c,weaponName(weapon)+"   /   "+players[1][0],w/2,h-bar/2,Math.min(21,bar*.39),t>=1.53?gold:mint,w*.9);
  c.restore();
}
