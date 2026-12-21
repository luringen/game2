import {metal,stud,barrel,mast,rope} from "./shipyard.js";
import {canvasFold} from "./flagship.js";
import {glow,wash} from "./scenery.js";
import {HUB_MAPS,REFIT_GATE,REFIT_TV} from "./map.js";

const lounge = new Image(), gallery = new Image(), seats=new Image(), tree=new Image();
const broadcastArt=new Image();
export async function loadSaloon(refit=false){
  if(refit){
    if(!broadcastArt.src)broadcastArt.src="img/dreadwake.webp";
    if(!lounge.src)lounge.src="img/grounded.webp";
    await Promise.all([broadcastArt.decode(),lounge.decode()]);
    return;
  }
  if(!lounge.src)lounge.src="img/grounded.webp";
  if(!gallery.src)gallery.src="img/gallery.webp";
  if(!seats.src)seats.src="img/festive-seating.webp";
  if(!tree.src)tree.src="img/festive-tree.webp";
  await Promise.all([lounge,gallery,seats,tree].map(image=>image.decode()));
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
// The fixtures, brass and upholstery are baked once. Only the highlights pulse.
const treeLights=[[543,131],[437,339],[670,308],[374,412],[544,420],[300,535],
  [701,523],[523,529],[365,689],[800,682],[613,600],[257,826],[693,664],
  [879,817],[470,917],[264,960],[577,814],[721,875],[642,987],[522,709]]
  .map(([x,y])=>[1130+x*.35,216+y*.35]);

const strings=[];
for(const [a,b,y,sag] of [[1090,1425,26,38],[1425,1660,26,30],[1660,1980,26,42],
  [1980,2215,26,30],[2215,2560,26,38],[1090,1600,898,16],
  [1600,2040,898,16],[2040,2580,898,16]]){
  const n=Math.round((b-a)/22);
  for(let i=1;i<n;i++){
    const u=i/n;
    strings.push([a+(b-a)*u,y+4*sag*u*(1-u)]);
  }
}

function ribs(c){
  // Overlapping oak strakes, caulk seams, nail heads and curved ship knees.
  for(const [x,y,w,rows] of [[1030,0,1580,8],[1030,900,3290,3]]){
    for(let i=0;i<rows;i++){
      const v=y+35*i;
      c.fillStyle=wash(c,v,v+35,"#876442","#4d3528","#342622","#221c1b","#0e1114");
      c.fillRect(x,v,w,35);
      for(let j=0;j<7;j++){
        c.fillStyle=j%2?"#ffbb6812":"#090c1170";
        c.fillRect(x,v+3+j*4,w,.7);
      }
      for(let u=x+85+i%3*112;u<x+w-12;u+=360){
        c.fillStyle="#100e13";c.fillRect(u,v,2,35);
        for(const d of [-9,9])stud(c,u+d,v+16);
      }
    }
  }
  for(const [x,y,d] of [[1078,279,1],[2598,279,-1],[1078,905,1],[2598,905,-1],
    [2625,905,1],[4268,905,-1],[2625,147,1],[4268,147,-1]]){
    c.save();c.translate(x,y);c.scale(d,y>800?-1:1);
    const knee=new Path2D("M-12 -14 H133 V6 Q28 15 10 119 H-12Z");
    c.fillStyle=wash(c,-14,105,"#976438","#563124","#27191a","#906139");
    c.strokeStyle="#151519";c.lineWidth=6;c.stroke(knee);c.fill(knee);
    c.strokeStyle="#cf9957";c.lineWidth=2;c.stroke(new Path2D("M4 75 Q24 17 89 -3"));
    for(const [u,v] of [[1,-2],[24,12],[113,-4],[1,99]])stud(c,u,v);
    c.restore();
  }
}

function cushions(c){
  c.save();
  c.imageSmoothingQuality="high";
  for(const [x,y,w,h] of [[1320,786,178,92],[2282,690,230,174]]){
    c.save();c.translate(x,y);c.scale(w,h);
    circle(c,1,"#150f17b0");circle(c,.97,"#866533");circle(c,.95,"#321635");
    circle(c,.88,"#be9150");circle(c,.87,"#241629");
    for(let i=0;i<96;i++){
      c.rotate(Math.PI/48);c.fillStyle="#deb264aa";c.fillRect(.9,-.005,.03,.01);
    }
    for(let i=0;i<12;i++){
      c.rotate(Math.PI/6);c.fillStyle="#ad794e5c";
      c.fill(new Path2D("M.2 0 Q.44 -.2 .7 0 Q.44 .2 .2 0 M.28 0 Q.44 .12 .62 0 Q.44 -.12 .28 0"));
    }
    circle(c,.18,"#b58a51");circle(c,.16,"#34182e");
    c.restore();
    glow(c,x,y,350,"#f893383d");
  }
  glow(c,1320,510,388,"#ff9b276e");
  c.shadowColor="#06050aeb";c.shadowBlur=15;c.shadowOffsetY=12;
  c.drawImage(tree,1130,216,380,507);
  for(const [x,y] of [[1320,772],[2280,572]])
    c.drawImage(seats,0,0,1254,634,x-143,y-72,286,145);
  for(const [sx,x] of [[0,2074],[730,2358]])
    c.drawImage(seats,sx,638,524,616,x,686,132,155);
  c.restore();
}

function garlands(c){
  for(const [x,y] of [...strings,...treeLights]){
    glow(c,x,y,38,"#ffa72965");
    c.save();c.translate(x,y);circle(c,2.4,"#fff1a3");c.restore();
  }
}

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

function anchorGate(c){
  // Clip just the original anchor gate; none of the old room is visible.
  c.save();c.translate(1030,0);c.scale(1580/1536,1000/1024);
  c.clip(new Path2D("M653 309 L657 271 H666 V210 H661 Q673 143 730 120 Q768 82 806 120 Q862 141 874 210 H867 V271 H878 L882 309Z"));
  c.drawImage(lounge,0,0);c.restore();
}
function anchorLight(c,t){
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
  ribs(c);
  c.drawImage(gallery,0,0,1536,205,2610,0,1710,145);
  // Reinforced jambs between the firing targets.
  for(const u of [273,475,650,884,1059,1264]){
    const x=2610+u*1710/1536;
    c.save();c.translate(x,0);
    c.fillStyle=wash(c,0,145,"#1e1514","#58382a","#321e18");c.fillRect(-28,0,56,145);
    beam(c,0,14,114,Math.PI/2);
    for(let i=0;i<4;i++)rope(c,-22,54+i*6,44,5);
    for(const y of [15,123]){
      c.fillStyle=metal(c,-29,58);c.fillRect(-29,y-8,58,16);
      stud(c,-21,y);stud(c,21,y);
    }
    c.restore();
  }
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
    mast(c,x,882,true);
    rope(c,x-27,741,54,9);
  }
  cushions(c);
  garlands(c);
  anchorGate(c);
  plaque(c,2755,415,152,"\u2190  LOUNGE");
  plaque(c,2470,415,202,"PRACTICE RANGE  \u2192");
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
  for(const list of [strings,treeLights])for(const [x,y] of list){
    if(Math.abs(x-focus)>1300)continue;
    const pulse=.5+.5*Math.sin(t*2.7+x*.13+y*.28);
    c.globalAlpha=.4+.6*pulse;
    glow(c,x,y,10+11*pulse,"#ffd468cd");
  }
  c.globalAlpha=1;
  glow(c,1320,262,76+9*Math.sin(t*2),"#ffcb526e");
  glow(c,1320,634,202+14*Math.sin(t*1.6),"#ffaf342d");
  anchorLight(c,t);
  c.restore();
  if(scene.waiting)plaque(c,1820,384,395,"Waiting for "+scene.waiting+" at the portal");
}

// In the refitted stern the upper bunks give way to a gallery over the reef.
const cabinGlass=[
  [88,500,58,100],[236,314,63,79],[413,226,65,88],
  [607,168,67,91],[809,147,68,93]
];
function galleryWindow(c,[x,y,rx,ry],t){
  c.save();
  c.translate(x,y);
  c.scale(1,ry/rx);
  c.translate(-x,-y);
  if(t===undefined){
    frame(c,x,y,rx);
    c.fillStyle=metal(c,x-rx,rx*2);
    c.fillRect(x-rx-7,y+rx+5,rx*2+14,6);
  }else underwater(c,x,y,rx,t);
  c.restore();
}

function cinema(c){
  const {x,y,w,h}=REFIT_TV;
  c.save();c.translate(x,y);
  function panel(inset,r,fill){
    c.fillStyle=fill;c.beginPath();c.roundRect(inset,inset,w-2*inset,h-2*inset,r);c.fill();
  }
  c.shadowColor="#000c";c.shadowBlur=22;c.shadowOffsetY=14;
  panel(0,19,"#07111d");
  c.shadowColor="transparent";
  panel(2,17,wash(c,0,h,"#ffdf95","#593725","#a67c4c","#37221d"));
  panel(5,14,wash(c,0,h,"#425060","#080f19","#1a2636"));
  panel(10,9,"#02070f");
  c.save();c.beginPath();c.roundRect(13,13,w-26,h-26,7);c.clip();
  c.drawImage(broadcastArt,0,0,1672,350,13,13,w-26,153);
  c.fillStyle=wash(c,104,235,"#06192700","#05192c","#071020");
  c.fillRect(13,104,w-26,h-104);
  c.fillStyle="#bbfaff0f";
  c.fill(new Path2D("M90 0H204L60 266H-54Z M218 0H242L98 266H74Z"));
  c.restore();
  for(const d of [0,1]){
    for(let i=0;i<34;i++){
      c.fillStyle="#000b";c.fillRect(35+385*d+i*5,h-10,3,5);
    }
    for(const v of [10,h-10])stud(c,d?w-10:10,v);
  }
  c.fillStyle="#6ffff0";c.fillRect(w/2-9,h-9,18,2);
  c.restore();
}

const gateShift=REFIT_GATE.x-HUB_MAPS[0].x;
export function paintRefit(c){
  c.save();
  for(const pane of cabinGlass)galleryWindow(c,pane);
  for(const x of [326,511,708,916]){
    const y=44+346*((976-x)/953)**2;
    beam(c,x,y,135,Math.PI/2);
    rope(c,x-18,y+96,36,9);
  }
  for(const x of [1055,1250,2590,4284]){
    beam(c,x,40,248,Math.PI/2);
    for(const y of [62,234])rope(c,x-21,y,42,10);
  }
  beam(c,1050,49,1536,0);
  beam(c,2635,55,1620,0);
  for(const x of [2780,3100,3720,4040]){
    c.save();c.translate(x,42);c.scale(1.35,.8);canvasFold(c);c.restore();
  }
  for(const y of [360,630])beam(c,4275,y,256,Math.PI/2);
  c.save();c.translate(gateShift,0);anchorGate(c);
  plaque(c,1820,330,178,REFIT_GATE.label);c.restore();
  cinema(c);
  c.restore();
}

export function refitLife(c,scene){
  const t=scene.calm?0:scene.time;
  if(scene.player?.x<2000)for(const pane of cabinGlass)galleryWindow(c,pane,t);
  c.save();c.translate(gateShift,0);c.globalCompositeOperation="screen";
  anchorLight(c,t);c.restore();
  const {x,y,w,h}=REFIT_TV;
  c.save();c.translate(x+w/2,y);
  glow(c,0,h,192+Math.sin(t*2)*9,"#45dfff22");
  if(scene.result?.rows){
    c.fillStyle="#041424";c.fillRect(12-w/2,13,w-24,h-26);
  }else{
    c.textAlign="center";c.font="bold 25px Georgia";c.fillStyle="#ffde95";
    c.fillText("CAPTAIN’S LOUNGE",0,185);
    c.fillStyle="#a5f5ec";c.font="600 17px Fredoka,sans-serif";
    c.fillText(scene.waiting?"Waiting for "+scene.waiting+" at the portal":"←   Start Game        •        Practice Range   →",0,223,w-65);
    c.fillStyle="#5cefe5";c.fillRect(-239,200,478,1);
    glow(c,0,h-8,20,"#43fff466");
  }
  c.restore();
}
