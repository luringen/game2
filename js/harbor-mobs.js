import {dreadMark} from "./wraith.js";
import {dizzyStars} from "./dragon-breath.js";
import {paint,packed} from "./harbor-sprites.js";

const palettes=[
  ["#58d4c7","#a6ffff","Grave Admiral"],
  ["#a678ff","#ffdfff","Amethyst Sentinel"],
  ["#e8522d","#ffdf52","Cinder Lord"],
  ["#e3a334","#fff98c","Solar Guardian"]
];

export function inhabitant(c,[id,role,x,y,hp,max,a,wind,,slow,stun,air,i],t,g){
  const [mid,eye,name]=palettes[i],boss=role==="warden",gun=boss||role==="gunner";
  const species=g.layout[7].camps[Number(id.slice(4,-2))].species;
  if(g.phaseName==="ready"){
    const width=boss?1010:role==="crab"?323:418;
    paint(c,"guardians",species,x,y+width*.28,width,width*.92);
    return;
  }
  const size=boss?2.12:role==="captain"?1.24:role==="crab" ? .81 : 1;
  const frames=g.harborActors??=new Map();
  let f=frames.get(id);
  if(!f||g.time-f.at>.25)frames.set(id,f={x,y,at:g.time,hp,flash:0});
  const dt=g.time-f.at,k=1-Math.exp(-dt*38);
  f.x+=(x-f.x)*k;f.y+=(y-f.y)*k;f.at=g.time;
  f.flash=hp<f.hp ? .15 : Math.max(0,f.flash-dt);f.hp=hp;
  c.save();c.translate(f.x,f.y);
  c.fillStyle="#170e2466";c.beginPath();c.ellipse(2,15*size,27*size,10*size,0,0,Math.PI*2);c.fill();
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
  const sway=Math.sin(t*3+x*.007),rise=species>=8&&species<=11?7+4*sway:1.6*sway;
  c.translate(0,-62*Math.sin(Math.PI*air/.75)-rise);
  c.save();
  c.scale(size,size);
  if(f.flash)c.filter="brightness(1.7)";
  if(packed())paint(c,"guardians",species,0,20,105,98,Math.cos(a)<0);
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
    c.font="bold 14px Georgia";c.textAlign="center";c.lineWidth=3;c.strokeStyle="#100920";
    c.strokeText(stun?"✦ ✦ ✦":name,0,top-7);c.fillStyle="#fff0b8";c.fillText(stun?"✦ ✦ ✦":name,0,top-7);
  }
  c.restore();
}
