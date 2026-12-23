import {dreadMark} from "./wraith.js";
import {dizzyStars} from "./dragon-breath.js";
import {paint,packed,castShadow} from "./harbor-sprites.js";

const palettes=[
  ["#ac73ed","#fae1ff"],["#31d49c","#a6ffe4"],
  ["#e85242","#ffcd7c"],["#439deb","#ace7ff"]
];
// Height in world units. The same crew appears in the tour and in combat.
const pirates={
  swabbie:["crews",0,82,.90],
  raider:["guardians",0,95,.99],
  gunner:["guardians",1,94,1],
  captain:["crews",2,112,.97],
  warden:["crews",1,148,.89]
};

export function inhabitant(c,[id,role,x,y,hp,max,a,wind,,slow,stun,air,i],t,g){
  if(g.port?.phase==="lift")return;
  const [mid,eye]=palettes[i],boss=role==="warden",gun=boss||role==="gunner";
  const [atlas,sprite,height,ratio]=pirates[role];
  const size=height/96;
  if(g.phaseName==="ready"&&g.port?.phase!=="gate"){
    const h=height*1.35;
    paint(c,atlas,sprite,x,y+h*.32,h*ratio,h,x>g.layout[4][0]);
    return;
  }
  const frames=g.harborActors??=new Map();
  let f=frames.get(id);
  if(!f||g.time-f.at>.25)frames.set(id,f={x,y,at:g.time,hp,flash:0});
  const dt=g.time-f.at,k=1-Math.exp(-dt*38);
  const stride=Math.min(1,Math.hypot(x-f.x,y-f.y)/6);
  f.x+=(x-f.x)*k;f.y+=(y-f.y)*k;f.at=g.time;
  f.flash=hp<f.hp ? .15 : Math.max(0,f.flash-dt);f.hp=hp;
  c.save();c.translate(f.x,f.y);
  castShadow(c,atlas,sprite,0,17*size,height*ratio,height,Math.cos(a)<0);
  c.save();c.translate(0,15*size);c.scale(32*size,11*size);
  const contact=c.createRadialGradient(0,0,0,0,0,1);
  contact.addColorStop(0,"#040619be");contact.addColorStop(1,"#04061900");
  c.fillStyle=contact;c.fillRect(-1,-1,2,2);c.restore();
  if(wind){
    c.save();c.rotate(a);
    c.strokeStyle="#ffdda5";c.fillStyle="#da202567";c.lineWidth=2;
    if(gun){
      for(const angle of boss?[-.48,-.24,0,.24,.48]:[0]){
        c.save();c.rotate(angle);c.fillRect(22,-9,468,18);c.fillRect(22,-3,468,6);c.restore();
      }
    }else{c.beginPath();c.moveTo(0,0);c.arc(0,0,78,-1,1);c.closePath();c.fill();c.stroke()}
    c.restore();
  }
  const beat=t*(gun?3:12)+x*.007;
  const rise=gun?4*Math.sin(beat):1.6*Math.sin(t*3+x*.007)+stride*3*Math.abs(Math.sin(beat));
  c.translate(0,-62*Math.sin(Math.PI*air/.75)-rise);
  c.save();
  c.imageSmoothingQuality="medium";
  c.rotate((wind?-.11:stride*.045*Math.sin(beat))*(Math.cos(a)<0?-1:1));
  if(f.flash)c.filter="brightness(1.7)";
  if(packed())paint(c,atlas,sprite,0,20*size,height*ratio,height,Math.cos(a)<0);
  else {c.fillStyle=mid;c.beginPath();c.arc(0,0,23,0,Math.PI*2);c.fill()}
  c.restore();
  const dizzy=g.battle.disoriented?.includes(id);
  const top=-size*82-(dizzy?28:0),width=boss?128:58;
  if(g.battle.cursed?.includes(id))dreadMark(c,0,top-16,t);
  if(dizzy)dizzyStars(c,0,top+20,t);
  c.fillStyle="#100f1c";c.fillRect(-width/2-2,top-2,width+4,9);
  c.fillStyle=slow?"#92efff":wind?"#ff7848":mid;c.fillRect(-width/2,top,width*hp/max,5);
  c.fillStyle=eye;c.fillRect(-width/2,top,width*hp/max,1);
  if(boss||stun){
    const name=stun?"✦ ✦ ✦":g.layout[7].camps[Number(id.slice(4,id.indexOf("-")))].name;
    c.font="bold 14px Georgia";c.textAlign="center";c.lineWidth=3;c.strokeStyle="#100920";
    c.strokeText(name,0,top-7);c.fillStyle="#fff0b8";c.fillText(name,0,top-7);
  }
  c.restore();
}
