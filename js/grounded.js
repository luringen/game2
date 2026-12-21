import {metal,stud,lantern,barrel,mast,rope} from "./shipyard.js";
import {canvasFold} from "./flagship.js";
import {glow,wash} from "./scenery.js";
import {HUB_MAPS} from "./map.js";

const lounge = new Image(), gallery = new Image();
export async function loadSaloon(){
  if(!lounge.src)lounge.src="img/grounded.webp";
  if(!gallery.src)gallery.src="img/gallery.webp";
  await Promise.all([lounge.decode(),gallery.decode()]);
}

function plaque(c,x,y,width,text){
  c.save();
  c.translate(x,y);
  c.beginPath();c.roundRect(-width/2,-17,width,34,8);
  c.fillStyle=wash(c,-17,17,"#502b2b","#21131a","#311a19");c.fill();
  c.lineWidth=2;c.strokeStyle="#bf8945";c.stroke();
  for(const d of [-1,1]){
    c.fillStyle="#ebb657";c.beginPath();c.arc(d*(width/2-9),0,2,0,Math.PI*2);c.fill();
  }
  c.fillStyle="#ffdf97";c.font="bold 16px Georgia";c.textAlign="center";
  c.fillText(text,0,6);
  c.restore();
}

const ports=[
  [1310,163,76],[1540,163,76],[2100,163,76],[2330,163,76],
  [2764,76,51],[4162,76,51],
  ...[1230,1510,1820,2130,2410,2890,3240,3590,4020].map(x=>[x,950,36])
];
const lights=[[1688,477],[1952,477],[1688,755],[1952,755],
  ...[1140,1425,1660,1980,2215,2500].map(x=>[x,225]),
  ...[1135,1370,1665,1975,2270,2540,2770,3065,3410,3770,4130].map(x=>[x,884])];
const galleryLights=[273,475,650,884,1059,1264].map(x=>[2610+x*1710/1536,98]);

function circle(c,r,fill){
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
}

function frame(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r/76,r/76);
  c.shadowColor="#020912";c.shadowBlur=15;c.shadowOffsetY=9;
  circle(c,98,"#090e15");c.shadowColor="transparent";
  circle(c,95,metal(c,-94,188,true));
  circle(c,91,wash(c,-90,90,"#fed593","#9e642c","#53301f","#bf8549"));
  for(let i=0;i<16;i++){c.rotate(Math.PI/8);stud(c,84,0)}
  circle(c,79,"#0a1a21");circle(c,76,wash(c,-76,76,"#13878a","#094861","#011521"));
  c.save();c.beginPath();c.arc(0,0,76,0,7);c.clip();
  // Submerged shafts and distant kelp, fixed behind the moving shoals.
  for(let i=-2;i<=2;i++){
    c.translate(i*17,0);
    c.fillStyle=wash(c,-74,65,"#a4fff742","#1ab5b400");
    c.fill(new Path2D("M20 -80 L36 -80 L-32 75 L-72 75Z"));
    c.translate(-i*17,0);
  }
  for(let i=-7;i<=7;i++){
    c.save();c.translate(i*11,78);
    c.scale(1,.32+Math.cos(i+x)*.24+Math.abs(i)*.08);
    c.fillStyle=i%2?"#062a34":"#063e43";
    c.fill(new Path2D("M0 0 Q-16 -23 2 -45 Q14 -57 0 -81 Q27 -66 12 -39 Q-1 -22 8 0Z"));
    c.restore();
  }
  c.restore();c.restore();
}

function beam(c,x,y,length,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  c.fillStyle=wash(c,-15,15,"#150f13","#a98258","#62402b","#2f1917","#130e11");
  c.fillRect(0,-15,length,30);
  const n=Math.ceil(length/137);
  for(let i=0;i<=n;i++){
    const u=i*length/n;
    c.fillStyle=metal(c,u-10,20);c.fillRect(u-10,-18,20,36);
    stud(c,u,-9);stud(c,u,9);
  }
  c.restore();
}

export function paintSaloon(c){
  c.save();
  // Recessed planking and heavy internal ribs, with the original gun rack above the range.
  for(const [x,y,w,h] of [[1030,0,1580,281],[1030,900,3290,100],[1030,0,60,1000],[4248,0,72,1000]]){
    c.fillStyle="#130f1799";c.fillRect(x,y,w,h);
    for(let i=0;i<w;i+=46){
      c.fillStyle=metal(c,x+i,46,true);c.globalAlpha=.13;
      c.fillRect(x+i,y,Math.min(w-i,44),h);c.globalAlpha=1;
    }
  }
  c.drawImage(gallery,0,0,1536,205,2610,0,1710,145);
  c.fillStyle=wash(c,281,383,"#05050bc4","#03080a00");c.fillRect(1030,281,1580,102);
  c.fillStyle=wash(c,800,900,"#070b1200","#0a0613c4");c.fillRect(1030,800,3290,100);
  for(const [x,y,length,angle] of [[1048,25,1550,0],[1048,266,1550,0],
    [1048,912,3250,0],[1048,985,3250,0],[1060,25,960,Math.PI/2],
    [4285,145,840,Math.PI/2],[2610,0,360,Math.PI/2],[2610,635,350,Math.PI/2]]){
    beam(c,x,y,length,angle);
  }
  for(const x of [1155,1425,1660,1980,2215,2485]){
    mast(c,x,254,true);
    c.save();c.translate(x,54);
    c.fillStyle=metal(c,-36,72);c.fillRect(-36,-9,72,22);
    stud(c,-24,2);stud(c,24,2);c.restore();
  }
  for(const x of [1185,1447,1998,2229]){
    const span=x===1185||x===2229?222:185;
    c.save();c.translate(x,18);c.scale(span/128,.74);canvasFold(c);c.restore();
  }
  for(const p of ports)frame(c,...p);
  for(const x of [1105,2540,2680,4206]){
    barrel(c,x,882);barrel(c,x+(x===1105||x===2680?55:-55),883);
  }
  for(const x of [1144,2506]){
    mast(c,x,882);
    rope(c,x-27,741,54,9);
  }
  for(const [x,y] of lights){
    glow(c,x,y,135,"#ff9b343f");lantern(c,x,y);
  }
  // Clip just the original anchor gate; none of the old room is visible.
  c.save();c.translate(1030,0);c.scale(1580/1536,1000/1024);
  c.clip(new Path2D("M653 309 L657 271 H666 V210 H661 Q673 143 730 120 Q768 82 806 120 Q862 141 874 210 H867 V271 H878 L882 309Z"));
  c.drawImage(lounge,0,0);c.restore();
  plaque(c,2755,415,152,"\u2190  LOUNGE");
  plaque(c,2470,415,202,"PRACTICE RANGE  \u2192");
  plaque(c,2410,319,134,"RIVALS");
  plaque(c,1820,330,178,HUB_MAPS[0].label);
  c.restore();
}

function underwater(c,x,y,r,t){
  c.save();c.translate(x,y);c.scale(r/76,r/76);
  c.beginPath();c.arc(0,0,76,0,7);c.clip();
  const clock=t+x*.043;
  for(let i=0;i<5;i++){
    c.save();
    const u=(clock*21+i*37)%300-160;
    c.translate(u,Math.sin(clock*.76+i*4)*13+12*i-30);
    c.scale(.72+.2*Math.cos(x+i),.8);
    c.fillStyle="#021727bd";c.beginPath();c.ellipse(0,0,14,6,0,0,7);c.fill();
    c.scale(1,.8+.24*Math.sin(t*9+i));
    c.fill(new Path2D("M-9 0 L-21 -7 L-19 0 L-21 7Z"));c.restore();
  }
  for(let j=0;j<11;j++){
    const h=(clock*24+j*37)%160;
    c.beginPath();c.arc(Math.sin(x+j*12)*58+Math.sin(h*.12)*3,80-h,1+j%4,0,7);
    c.strokeStyle="#96fff986";c.lineWidth=1;c.stroke();
  }
  c.strokeStyle="#caffff66";c.lineWidth=3;c.beginPath();c.arc(0,0,69,3.55,4.52);c.stroke();
  c.restore();
  c.save();c.translate(x,y);c.scale(1,.55);
  glow(c,0,0,r*2.35,"#36edd931");c.restore();
  if(y<270){
    c.save();c.translate(x,y+r);c.scale(1,1.9);
    glow(c,0,49,r*1.65,"#29dcca24");c.restore();
  }
}

export function saloonLife(c,scene){
  const t=scene.calm?0:scene.time,focus=scene.player?.x??1820;
  c.save();
  for(const p of ports)if(Math.abs(p[0]-focus)<1300)underwater(c,...p,t);
  c.globalCompositeOperation="screen";
  for(const list of [lights,galleryLights])for(const [x,y] of list){
    if(Math.abs(x-focus)>1300)continue;
    const pulse=Math.sin(t*7+x)*6+Math.sin(t*11+y)*4;
    glow(c,x,y,102+pulse,"#ffa83d42");
    glow(c,x,y-4,17+pulse*.5,"#ffdd8abc");
  }
  glow(c,1820,227,144+Math.sin(t*2)*14,"#17e8e736");
  for(let i=0;i<3;i++){
    c.beginPath();
    const a=t*1.6+i*2.094;
    c.arc(1820,227,47+Math.sin(t*3+i)*5,a,a+1.24);
    c.strokeStyle="#96fff794";c.lineWidth=2;c.stroke();
  }
  for(let i=0;i<20;i++){
    const p=(t*.42+i*.153)%1;
    c.globalAlpha=Math.sin(p*Math.PI);
    glow(c,1820+Math.sin(i*42+p*3)*68,296-p*131,5,"#a4ffffef");
  }
  c.restore();
  if(scene.waiting)plaque(c,1820,384,395,"Waiting for "+scene.waiting+" at the portal");
}
