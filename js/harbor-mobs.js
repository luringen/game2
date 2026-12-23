import {dreadMark} from "./wraith.js";
import {dizzyStars} from "./dragon-breath.js";
// Painted at double density once per species and coast. Animate in world units.
const palettes=[
  ["#f1bcff","#a159d7","#341a54","#79ffed","Grave Admiral"],
  ["#d9ff87","#179766","#083943","#ffdc4c","Jade Sovereign"],
  ["#ffb642","#db4026","#4a1626","#fff582","Cinder Lord"],
  ["#dafaff","#408ecc","#162951","#8affff","Frost King"]
];
const cache=new Map();
function portrait(role,i){
  const key=role+i;
  if(cache.has(key))return cache.get(key);
  const image=document.createElement("canvas");
  image.width=224;image.height=224;
  const c=image.getContext("2d");
  c.scale(2,2);c.translate(56,64);c.lineJoin="round";
  const [light,mid,dark,eye]=palettes[i],ink="#100e20";
  function glaze(top,...colors){
    const g=c.createLinearGradient(-7,top,5,top+32);
    colors.forEach((v,n)=>g.addColorStop(n/(colors.length-1),v));return g;
  }
  const enamel=glaze(-19,light,mid,dark),gold=glaze(-33,"#fff4bf","#edaf4e","#72381d","#ffdf82");
  function paint(d,col,edge=ink,w=1.6){
    const p=new Path2D(d);c.fillStyle=col;c.fill(p);
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}
  }
  function dot(x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function pair(fn){for(const sign of [-1,1]){c.save();c.scale(sign,1);fn();c.restore()}}
  const crab=role==="crab",boss=role==="warden",officer=boss||role==="captain";
  if(crab){
    pair(()=>{
      for(let j=0;j<3;j++){
        c.translate(-3,6);paint("M12 -5 Q35 -12 32 10 L26 0 15 4Z",enamel);
      }
      paint("M11 3 Q34 0 26 -18 L32 -13 38 -26 Q53 -3 25 7 L16 9Z",enamel);
      paint("M31 0 Q42 -7 40 -17 L44 -10 40 -2Z",light,null);
    });
    paint("M-22 0 L-26 -13 -15 -10 Q0 -25 15 -10 L26 -13 22 0 Q15 23 -15 12Z",enamel);
    paint("M-12 6 Q0 12 12 6 Q0 20 -12 6",gold);
    paint("M-7 -11 L0 -26 7 -11 0 -4Z",eye);
    pair(()=>{dot(10,-2,6,ink);dot(9,-3,3,eye);dot(8,-4,1.3,"white")});
  }else{
    pair(()=>{
      paint("M0 -7 L21 -3 30 24 16 17 14 29 2 14Z",enamel);
      paint("M3 9 L14 9 14 17 Q26 20 19 24 H5Z",glaze(8,"#905947","#200e1a"));
      paint("M5 10 L16 9 16 13 5 15Z",gold);
    });
    paint("M-17 -5 L16 -5 12 16 -14 16Z",dark);
    paint("M-16 -5 L-9 -9 14 12 11 15Z","#9d5531");
    paint("M-15 7 L15 5 15 12 -15 14Z","#402331");
    paint("M-5 6 L5 5 6 13 -4 14Z",gold);dot(0,10,2,ink);
    pair(()=>{
      paint("M9 -5 Q25 -14 27 3 L22 3 21 9 10 2Z",enamel);
      paint("M12 -5 Q21 -11 25 -2 L19 -3 14 0Z",gold);
      dot(21,-3,1,"#fff6b8");
    });
    paint("M-16 -17 Q-13 -36 1 -31 Q20 -30 16 -12 L13 -5 9 -4 7 2 -7 2 -10 -4 -14 -5Z",glaze(-28,"#fffed4","#eacd98","#94654f"));
    pair(()=>{
      paint("M3 -12 L13 -16 Q14 -5 6 -7Z",ink);
      dot(8,-11,2.4,eye);dot(8,-12,1,"white");
      paint("M3 -2 L4 2 3 2Z",ink,null);
    });
    paint("M0 -9 L3 -5 -3 -5Z",ink,null);
    if(officer){
      pair(()=>paint("M13 -24 Q24 -51 39 -44 Q29 -38 32 -31 L24 -33 17 -17Z",enamel));
      paint("M-30 -30 Q-14 -22 -10 -38 Q0 -47 10 -38 Q14 -22 30 -30 L18 -16 Q0 -22 -18 -16Z",dark,"#fbc86b",2);
      if(boss)paint("M-15 -41 L-8 -36 0 -54 8 -36 15 -41 11 -29 -11 -29Z",gold);
      paint("M-6 -29 L0 -38 6 -29 0 -22Z",eye,"#e99e42");
    }else{
      paint("M-19 -15 Q-17 -39 7 -32 L19 -27 30 -31 26 -21 19 -23 23 -12 13 -19 Q0 -24 -19 -15Z",glaze(-34,light,mid,dark));
      paint("M-18 -16 Q-4 -25 16 -21 L17 -17 Q0 -21 -18 -13Z",gold);
      if(role==="gunner")paint("M-16 -17 L-2 -12 Q-9 -2 -14 -10Z",ink);
    }
  }
  cache.set(key,image);return image;
}

export function inhabitant(c,[id,role,x,y,hp,max,a,wind,,slow,stun,air,i],t,g){
  if(g.player&&Math.hypot(g.player.x-x,g.player.y-y)>1750)return;
  const [,mid,,eye,name]=palettes[i],boss=role==="warden",gun=boss||role==="gunner";
  const size=boss?1.43:role==="captain"?1.13:role==="crab" ? .8 : .94;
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
  c.translate(0,-62*Math.sin(Math.PI*air/.75)+Math.sin(t*5+Number(id.slice(4,-2)))*2);
  c.save();c.scale(size,size);
  if(f.flash)c.filter="brightness(1.7)";
  c.drawImage(portrait(role,i),-56,-64,112,112);
  if(role!=="crab"){
    c.translate(0,7);c.rotate(a);c.translate(wind?-3:0,0);
    if(!gun){
      const blade=new Path2D("M12 -3 H23 Q35 0 46 -9 Q43 6 23 5 H12Z");
      c.fillStyle="#c8e8ed";c.fill(blade);c.strokeStyle="#29122e";c.lineWidth=2;c.stroke(blade);
      c.fillStyle="#ffc96b";c.fillRect(20,-8,4,16);
    }else{
    c.fillStyle="#1a1021";c.fillRect(12,-5,25,11);
    c.fillStyle="#817280";c.fillRect(14,-4,22,5);
    c.fillStyle="#ffcd69";c.fillRect(34,-6,4,12);
    c.fillStyle=wind?"#fff0ad":eye;c.fillRect(36,-2,3,4);
    }
  }
  c.restore();
  const dizzy=g.battle.disoriented?.includes(id);
  const top=-(boss?88:size*48)-(dizzy?28:0),width=boss?112:52;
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
