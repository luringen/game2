import {dreadMark} from "./wraith.js";
import {dizzyStars} from "./dragon-breath.js";
import {paint,packed,castShadow} from "./harbor-sprites.js";
import {crewPose,newCrewActor} from "./harbor-motion.js";

const palettes=[
  ["#ac73ed","#fae1ff"],["#31d49c","#a6ffe4"],
  ["#e85242","#ffcd7c"],["#439deb","#ace7ff"]
];
// Target body height and rendered height within the padded 190 px cell.
const pirates={swabbie:[82,97],raider:[95,97],gunner:[94,103],captain:[112,108],warden:[148,114]};

function sprite(c,f,index,height){
  const span=height*190/pirates[f.role][1];
  // The foot pivot is 49 px above the bottom of the untrimmed cell.
  paint(c,f.role,index,0,height*.2+span*48/190,span,span,f.flip);
}

// Dead units disappear from the simulation immediately. Only retain a short,
// non-interactive visual tail for pirates seen before the lethal hit.
export function fallenCrew(c,g,units){
  const actors=g.harborActors;
  if(!actors?.size)return;
  if(g.port.stage||g.port.phase==="lift"){actors.clear();return}
  if(g.crewSnapshot!==units){
    g.crewSnapshot=units;
    const alive=new Set(units.map(u=>u[0]));
    for(const [id,f] of actors){
      if(!alive.has(id))f.fell??=g.time;
      else if(f.fell!=null||g.time-f.at>.35)actors.delete(id);
    }
  }
  for(const [id,f] of actors){
    if(f.fell==null)continue;
    const age=(g.time-f.fell)/.52;
    if(age>=1||g.calm){actors.delete(id);continue}
    c.save();c.translate(f.x,f.y);
    c.globalAlpha*=Math.min(1,(1-age)*2);
    sprite(c,f,f.view*48+40+Math.floor(age*8),pirates[f.role][0]);
    c.restore();
  }
}

function ghostWake(c,f,t,size){
  c.save();
  c.scale(size,size);
  const x=-Math.cos(f.angle)*Math.min(16,f.speed*.13);
  const light=c.createRadialGradient(0,0,0,0,0,34);
  light.addColorStop(0,"#27ffca72");light.addColorStop(1,"#08bfb600");
  c.fillStyle=light;c.fillRect(-34,-34,68,68);
  for(let i=0;i<5;i++){
    const u=(t*.77+i*.2+f.seed)%1;
    const offset=Math.sin(t*3+i*8)*14;
    c.globalAlpha=.48*Math.sin(u*Math.PI);
    c.strokeStyle=i%2?"#82ffed":"#0ffcd8";
    c.lineWidth=2.8*(1-u);
    c.beginPath();c.moveTo(offset*.5,4);
    c.quadraticCurveTo(x-offset,23*u,offset+x*u,4+20*u);
    c.stroke();
  }
  c.restore();
}

function attackLight(c,f,gun,size){
  const u=f.strike/.18;
  if(u>=1)return;
  c.save();
  c.translate(0,-14*size);
  c.rotate(f.angle);
  c.globalAlpha*=1-u;
  if(gun){
    const r=(21+u*24)*size;
    const flash=c.createRadialGradient(25,0,0,25,0,r);
    flash.addColorStop(0,"#ecfffa");flash.addColorStop(.24,"#43ffc8ae");flash.addColorStop(1,"#08bfc800");
    c.fillStyle=flash;c.fillRect(25-r,-r,2*r,2*r);
  }else{
    const arc=f.role==="captain"?"#da9cff":"#ffe0a2";
    const tip=-.35+u*1.35;
    c.scale(1,f.flip?-1:1);
    c.strokeStyle=arc;c.lineWidth=3.4*(1-u)+.6;
    c.beginPath();c.arc(0,0,74,Math.max(-1,tip-1.1),tip);c.stroke();
  }
  c.restore();
}

export function inhabitant(c,unit,t,g){
  if(g.port?.phase==="lift")return;
  const [id,role,,,hp,max,a,wind,caught,slow,stun,air,i]=unit;
  const [mid,eye]=palettes[i],boss=role==="warden",gun=boss||role==="gunner";
  const [height,pixels]=pirates[role];
  const size=height/96;
  const frames=g.harborActors??=new Map();
  let f=frames.get(id);
  if(!f||g.time-f.at>.35||f.role!==role)frames.set(id,f=newCrewActor(unit,g.time));
  const dizzy=g.battle.disoriented?.includes(id);
  const index=crewPose(f,unit,g.time,g.battleAt??g.time,g.calm,dizzy);
  const span=height*190/pixels;
  c.save();c.translate(f.x,f.y);
  if(g.phaseName==="ready"&&g.port?.phase!=="gate"){
    sprite(c,f,index,height*1.35);c.restore();return;
  }
  castShadow(c,role,index,0,8*size,span,span,f.flip);
  c.save();c.translate(0,15*size);c.scale(32*size,11*size);
  const contact=c.createRadialGradient(0,0,0,0,0,1);
  contact.addColorStop(0,"#040619be");contact.addColorStop(1,"#04061900");
  c.fillStyle=contact;c.fillRect(-1,-1,2,2);c.restore();
  if(wind&&!dizzy&&!stun&&!caught&&!air){
    c.save();c.rotate(a);
    c.strokeStyle="#ffdda5";c.fillStyle="#da202567";c.lineWidth=2;
    if(gun){
      for(const angle of boss?[-.48,-.24,0,.24,.48]:[0]){
        c.save();c.rotate(angle);c.fillRect(22,-9,468,18);c.fillRect(22,-3,468,6);c.restore();
      }
    }else{c.beginPath();c.moveTo(0,0);c.arc(0,0,78,-1,1);c.closePath();c.fill();c.stroke()}
    c.restore();
  }
  c.translate(0,-62*Math.sin(Math.PI*air/.75));
  if(gun&&!g.calm)ghostWake(c,f,t,size);
  c.save();
  c.imageSmoothingQuality="medium";
  if(g.time-f.hurt<.09)c.filter="brightness(1.55)";
  if(packed())sprite(c,f,index,height);
  else {c.fillStyle=mid;c.beginPath();c.arc(0,0,23,0,Math.PI*2);c.fill()}
  c.restore();
  if(!g.calm)attackLight(c,f,gun,size);
  const top=-size*90-(dizzy?28:0),width=boss?128:58;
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
