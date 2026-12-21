import {sternKraken,loadKraken} from './stern.js';
import {cabinFinish,krakenScreen} from "./nocturne.js";
import {winterCabin,winterLife} from "./hearth.js";
import {metal,stud,barrel,mast,rope,oak,lantern} from "./shipyard.js";
import {canvasFold} from "./flagship.js";
import {glow,wash} from "./scenery.js";
import {HUB_MAPS,REFIT_TV,deckSofas} from "./map.js";
import {seat} from "./lounge.js";

const lounge=new Image(), gallery=new Image(), tree=new Image(), broadcastArt=new Image();
export async function loadSaloon(){
  const art=[[lounge,"grounded"],[gallery,"gallery"],[tree,"festive-tree"],[broadcastArt,"dreadwake"]];
  await Promise.all([loadKraken(),...art.map(([image,file])=>{
    if(!image.src)image.src="img/"+file+".webp";
    return image.decode();
  })]);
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

// The fixtures, brass and upholstery are baked once. Only the highlights pulse.
const treeLights=[[543,131],[437,339],[670,308],[374,412],[544,420],[300,535],
  [701,523],[523,529],[365,689],[800,682],[613,600],[257,826],[693,664],
  [879,817],[470,917],[264,960],[577,814],[721,875],[642,987],[522,709]]
  .map(([x,y])=>[2360+x*.238,124+y*.238]);

const strings=[];
for(const [a,b,y,sag] of [[1090,1425,26,38],[1425,1660,26,30],[1660,1980,26,42],
  [1980,2215,26,30],[2215,2560,26,38],[1090,1600,1238,16],
  [1600,2040,1238,16],[2040,2580,1238,16]]){
  const n=Math.round((b-a)/22);
  for(let i=1;i<n;i++){
    const u=i/n;
    strings.push([a+(b-a)*u,y+4*sag*u*(1-u)]);
  }
}

function ribs(c){
  // Overlapping oak strakes, caulk seams, nail heads and curved ship knees.
  for(const [x,y,w,rows] of [[1030,0,1580,8],[1030,1240,3290,3]]){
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
  for(const [x,y,d] of [[1078,279,1],[2598,279,-1],[1078,1245,1],[2598,1245,-1],
    [2625,1245,1],[4268,1245,-1],[2625,147,1],[4268,147,-1]]){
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
  glow(c,2488,320,238,"#ff9b276e");
  c.shadowColor="#06050aeb";c.shadowBlur=15;c.shadowOffsetY=12;
  c.drawImage(tree,2360,124,258,344);
  c.drawImage(tree,1072,1030,148,197);
  c.drawImage(tree,2434,1030,148,197);
  c.restore();

  for(const sofa of deckSofas){
    const cx=sofa.x+sofa.w/2,cy=sofa.y+sofa.h/2;
    glow(c,cx,cy,201,"#a383ea28");
    c.save();c.translate(cx,cy);c.rotate(-sofa.turn*Math.PI/2);
    const wide=sofa.places===3;
    seat(c,{x:-sofa.h/2,y:-sofa.w/2,w:sofa.h,h:sofa.w,places:sofa.places??1});
    if(wide){
      c.translate(cx<1820?77:-77,-48);
      const folds=c.createLinearGradient(-24,0,24,0);
      ["#230e37","#89548f","#4d2862","#6e4082","#301c56","#9368a5","#281138"].forEach((col,i)=>folds.addColorStop(i/6,col));
      c.fillStyle=folds;c.fillRect(-24,0,48,66);
      for(const d of [-17,-11,11,17]){
        c.fillStyle="#e0b16688";c.fillRect(d,0,2,66);c.fillRect(-24,d+35,48,2);
      }
      for(let i=-23;i<=23;i+=4)c.fillRect(i,66,2,5);
    }
    c.restore();
  }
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
  for(const [x,y,w,h] of [[1030,0,1580,281],[1030,1240,3290,100],[1030,0,60,1340],[4248,0,72,1340]]){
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
  c.fillStyle=wash(c,1140,1240,"#070b1200","#0a0613c4");c.fillRect(1030,1140,3290,100);
  for(const [x,y,length,angle] of [[1048,25,1550,0],[1048,266,1550,0],
    [1048,1252,3250,0],[1048,1325,3250,0],[1060,25,1300,Math.PI/2],
    [4285,145,1180,Math.PI/2],[2610,0,360,Math.PI/2],[2610,864,461,Math.PI/2]]){
    beam(c,x,y,length,angle);
  }
  winterCabin(c);
  // Worn brass inlay framing the practice floor, flush with the planks.
  c.save();
  c.strokeStyle="#dcac6559";c.lineWidth=2;
  for(const inset of [0,9]){
    c.beginPath();c.roundRect(2954+inset,264+inset,912-2*inset,895-2*inset,68);
    c.stroke();
  }
  for(const x of [2980,3840])for(const y of [291,1132]){
    c.save();c.translate(x,y);c.rotate(Math.PI/4);
    c.fillStyle="#ae8148";c.fillRect(-8,-8,16,16);stud(c,0,0);c.restore();
  }
  c.restore();
  for(const x of [1120,1460,2170,2570]){
    mast(c,x,254,true);
    c.save();c.translate(x,54);
    c.fillStyle=metal(c,-36,72);c.fillRect(-36,-9,72,22);
    stud(c,-24,2);stud(c,24,2);c.restore();
  }
  for(const x of [1185,2190]){
    const span=x===1185||x===2229?222:185;
    c.save();c.translate(x,18);c.scale(span/128,.74);canvasFold(c);c.restore();
  }

  for(const x of [2680,4206]){
    barrel(c,x,1222);barrel(c,x+(x===2680?55:-55),1223);
  }
  for(const x of [1144,2506]){
    mast(c,x,1222,true);
    rope(c,x-27,1081,54,9);
  }
  cabinFinish(c);
  cushions(c);
  garlands(c);
  cinema(c);
  c.save();c.translate(480,0);anchorGate(c);c.restore();
  plaque(c,2755,527,152,"\u2190  LOUNGE");
  plaque(c,2470,527,202,"PRACTICE RANGE  \u2192");
  plaque(c,2300,330,178,HUB_MAPS[0].label);
  c.restore();
}

export function saloonLife(c,scene){
  const t=scene.calm?0:scene.time,focus=scene.player?.x??1820;
  c.save();
  winterLife(c,t,focus,scene);
  c.globalCompositeOperation="screen";
  for(const list of [strings,treeLights])for(const [x,y] of list){
    if(Math.abs(x-focus)>1300)continue;
    const pulse=.5+.5*Math.sin(t*2.7+x*.13+y*.28);
    c.globalAlpha=.26+.5*pulse;
    glow(c,x,y,10+11*pulse,"#ffd468cd");
  }
  c.globalAlpha=1;
  glow(c,2488,157,76+9*Math.sin(t*2),"#ffcb526e");
  glow(c,2488,408,202+14*Math.sin(t*1.6),"#ffaf342d");
  c.translate(480,0);anchorLight(c,t);
  c.restore();
  if(!(scene.left>REFIT_TV.x+REFIT_TV.w || scene.top>REFIT_TV.y+REFIT_TV.h+60))tvLife(c,scene,t);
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

function tvLife(c,scene,t){
  const {x,y,w,h}=REFIT_TV;
  c.save();c.translate(x+w/2,y);
  glow(c,0,h,192+Math.sin(t*2)*9,"#45dfff22");
  if(scene.result?.rows){
    c.fillStyle="#041424";c.fillRect(12-w/2,13,w-24,h-26);
  }else{
    krakenScreen(c,w,t);
    c.textAlign="center";c.font="bold 25px Georgia";c.fillStyle="#ffde95";
    c.fillText("CAPTAIN’S LOUNGE",0,185);
    c.fillStyle="#a5f5ec";c.font="600 17px Fredoka,sans-serif";
    c.fillText(scene.waiting?"Waiting for "+scene.waiting+" at the portal":"Start Game  \u2192      \u2022      Practice Range  \u2192",0,223,w-65);
    c.fillStyle="#5cefe5";c.fillRect(-239,200,478,1);
    glow(c,0,h-8,20,"#43fff466");
  }
  c.restore();
}

// Sealed compartments outside the playable bulkheads. Render after the ocean
// but before clipping the actors and effects to the walkable room.
const ends=[];
function compartment(bow){
  const image=document.createElement("canvas");
  image.width=bow?800:568;image.height=1340;
  const c=image.getContext("2d");
  if(!bow){c.translate(image.width,0);c.scale(-1,1)}
  const hull=new Path2D(bow
    ?"M-8 21 C286 62 562 305 741 621 Q773 670 741 719 C562 1035 286 1278 -8 1319"
    :"M-8 21 Q400 54 476 320 Q568 670 476 1020 Q400 1286 -8 1319");
  c.lineCap="round";
  function trace(path,colors){
    for(const [w,color] of colors){
      c.strokeStyle=color;c.lineWidth=w;c.stroke(path);
    }
  }
  trace(hull,[[42,"#09131a"],[34,"#c18a48"],[30,"#3e201b"]]);
  c.save();c.clip(hull);
  oak(c,image.width,1340);
  c.fillStyle="#130c1a8c";c.fillRect(0,0,image.width,1340);
  for(const [x,length] of [[81,1340],[237,1340],[400,1340],[555,1340],[694,1340]]){
    beam(c,x,0,length,Math.PI/2);
    for(const d of [-1,1])beam(c,x,670,250,d*.8);
  }
  const shade=c.createLinearGradient(0,0,0,1340);
  shade.addColorStop(0,"#040612d9");shade.addColorStop(.5,"#0f102029");shade.addColorStop(1,"#050312cd");
  c.fillStyle=shade;c.fillRect(0,0,image.width,1340);
  trace(hull,[[170,"#08061277"],[132,"#39211b"],[123,"#b17b42"],[118,"#2b1b19"],
    [90,"#825136"],[80,"#492a22"],[57,"#120e16"],[42,"#bd8749"],[36,"#663523"],[12,"#39201b"]]);
  for(const d of [-1,1]){
    c.save();c.translate(0,670);c.scale(1,d);
    for(let i=0;i<3;i++){
      const path=new Path2D(bow?"M0 580 Q350 495 649 9":"M0 580 Q400 533 435 35");
      c.translate(-11,0);trace(path,[[6,"#291517"],[3,"#d4a967"]]);
    }
    for(let j=0;j<3;j++){
      c.save();c.translate(55+j*57,410-(j%2)*44);c.scale(1,d);barrel(c,0,0);c.restore();
      if(bow)rope(c,81,270+j*9,156,27);
    }
    c.restore();
  }
  if(bow){
    // Gilded anchor and twin chains fixed to the stem.
    beam(c,0,670,749,0);
    for(const d of [-1,1]){
      for(let j=0;j<27;j++){
        c.save();c.translate(45+j*23,670+d*(478-j*17));c.rotate(-d*.64);
        c.beginPath();c.ellipse(0,0,18,j%2?4:10,0,0,7);
        c.lineWidth=9;c.strokeStyle="#100e17";c.stroke();
        c.lineWidth=5;c.strokeStyle=metal(c,-18,36,true);c.stroke();c.restore();
      }
    }
    c.save();c.translate(307,670);c.rotate(-Math.PI/2);
    circle(c,171,"#16131d");circle(c,163,"#bd8942");circle(c,157,"#0d282c");
    for(let i=0;i<28;i++){c.rotate(Math.PI/14);stud(c,0,-147)}
    const anchor=new Path2D("M0 -63 V116 M-61 -46H61 M-108 34Q0 198 108 34 M-112 73L-108 34L-68 44 M112 73L108 34L68 44");
    anchor.moveTo(28,-91);anchor.arc(0,-91,28,0,Math.PI*2);
    trace(anchor,[[29,"#150f16"],[21,"#a3612d"],[13,"#efbf70"],[4,"#fff1b1"]]);c.restore();
  }else{
    const deep=c.createRadialGradient(221,670,90,221,670,610);
    deep.addColorStop(0,"#020913");deep.addColorStop(.59,"#0e1020ed");deep.addColorStop(1,"#0108177a");
    c.fillStyle=deep;c.fillRect(0,0,544,1340);
    glow(c,254,585,358,"#5d74c046");
  }
  for(const y of [195,490,850,1145]){
    lantern(c,59,y);glow(c,59,y,120,"#ff9b354c");
  }
  c.restore();
  return image;
}

export function drawCabinEnds(c,left,right,t){
  if(left<1030){
    const stern=ends[0]??=compartment(false);
    c.drawImage(stern,1030-stern.width,0);
    sternKraken(c,t);
  }
  if(right>4320)c.drawImage(ends[1]??=compartment(true),4320,0);
}
