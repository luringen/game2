import {loadKraken} from './stern.js';
import {cabinFinish,krakenScreen} from "./nocturne.js";
import {winterCabin,winterLife} from "./hearth.js";
import {metal,stud,barrel,mast,rope,oak,lantern} from "./shipyard.js";
import {canvasFold} from "./flagship.js";
import {glow,wash} from "./scenery.js";
import {HUB_MAPS,REFIT_TV,deckSofas} from "./map.js";
import {seat} from "./lounge.js";
import {cabin} from "./cabin.js";

const {north,east,south}=cabin.range;

const carving=new Image(), lounge=new Image(), gallery=new Image(), tree=new Image(), broadcastArt=new Image();
export async function loadSaloon(){
  const art=[[carving,"transom"],[lounge,"grounded"],[gallery,"gallery"],[tree,"festive-tree"],[broadcastArt,"dreadwake"]];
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
export const treeBulbs=[[543,131],[437,339],[670,308],[374,412],[544,420],[300,535],
  [701,523],[523,529],[365,689],[800,682],[613,600],[257,826],[693,664],
  [879,817],[470,917],[264,960],[577,814],[721,875],[642,987],[522,709]];
const treeLights=treeBulbs.map(([x,y])=>[2360+x*.238,124+y*.238]);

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
    [2625,1245,1],[4268,1245,-1],[2625,north[3],1],[4268,north[3],-1]]){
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
    c.save();c.translate(cx,cy);c.rotate(sofa.turn===0?Math.PI:-sofa.turn*Math.PI/2);
    seat(c,{x:-sofa.h/2,y:-sofa.w/2,w:sofa.h,h:sofa.w,places:sofa.places??1});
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
  c.drawImage(gallery,0,0,1536,205,...north);
  // Reinforced jambs between the firing targets.
  for(const u of [273,475,650,884,1059,1264]){
    const x=2610+u*1710/1536;
    c.save();c.translate(x,0);c.scale(1,north[3]/145);
    c.fillStyle=wash(c,0,145,"#1e1514","#58382a","#321e18");c.fillRect(-28,0,56,145);
    beam(c,0,14,114,Math.PI/2);
    for(let i=0;i<4;i++)rope(c,-22,54+i*6,44,5);
    for(const y of [15,123]){
      c.fillStyle=metal(c,-29,58);c.fillRect(-29,y-8,58,16);
      stud(c,-21,y);stud(c,21,y);
    }
    c.restore();
  }
  c.fillStyle=wash(c,281,383,"#05050bc4","#03080a00");c.fillRect(1030,281,3290,102);
  c.fillStyle=wash(c,1140,1240,"#070b1200","#0a0613c4");c.fillRect(1030,1140,3290,100);
  for(const [x,y,length,angle] of [[1048,25,1550,0],[1048,266,1550,0],
    [1048,1252,3250,0],[1048,1325,3250,0],[1060,25,1300,Math.PI/2],
    [east[0]+east[2]/2,north[3],south[1]+85-north[3],Math.PI/2],[2610,0,360,Math.PI/2],[2610,864,461,Math.PI/2]]){
    beam(c,x,y,length,angle);
  }
  winterCabin(c);
  c.save();
  c.strokeStyle="#dcac6559";c.lineWidth=1.5;
  for(const s of [-1,1])for(const d of [-1,1]){
    const x=3410+s*454,y=d<0?north[3]+78:south[1]-72;
    for(const k of [0,7]){
      c.beginPath();c.moveTo(x-s*167,y-d*k);c.lineTo(x-s*k,y-d*k);
      c.lineTo(x-s*k,y-d*115);c.stroke();
    }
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

  barrel(c,2680,1222);barrel(c,2735,1223);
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

// Transparent, emissive accents over the opaque WebGL room. Coordinates
// are the projected positions of the lanterns and candle clusters.
function loungeLife(c,scene){
  const t=scene.calm?0:scene.time;
  if(scene.left<2200&&scene.top<320){
    c.save();c.translate(1820,0);
    if(scene.result?.rows){
      c.fillStyle="#041424";c.fillRect(-298,62,596,240);
    }else{
      c.save();c.translate(0,108);c.scale(.98,.65);
      krakenScreen(c,592,t);c.restore();
      c.textAlign="center";c.font="bold 25px Georgia";
      c.fillStyle="#ffe1a0";c.fillText("CAPTAIN’S LOUNGE",0,239);
      c.fillStyle="#68cecb";c.fillRect(-236,248,472,1);
      c.fillStyle="#95fffa";c.font="bold 16px Fredoka,sans-serif";
      c.fillText(scene.waiting?"Waiting for "+scene.waiting+" at the portal":"Start Game  \u2192       \u2022       Practice Range  \u2192",0,278,530);
    }
    c.restore();
  }
  if(scene.top<300){
    c.save();
    c.globalCompositeOperation="lighter";
    for(const x of [1059,1472,2164,2591,3120,3700,east[0]+east[2]/2]){
      if(x+49<scene.left||x-49>scene.right)continue;
      c.globalAlpha=.84+.056*Math.sin(5.5*t+x);
      glow(c,x,157,49,"#ff7b1642");
      glow(c,x,157,16,"#ffbc4777");
    }
    for(const x of [2855,3990])for(const s of [-1,1]){
      if(x+124<scene.left||x-124>scene.right)continue;
      c.globalAlpha=.76+.13*Math.sin(6.7*t+x+s);
      glow(c,x+s*92,185,29,"#ff8b1f8f");
      glow(c,x+s*92,185,9,"#ffdb908e");
    }
    c.restore();
  }
  if(scene.left>2750)return;
  c.save();
  c.globalCompositeOperation="lighter";
  if(scene.top<540){
    for(let i=0;i<32;i++){
      const p=(t*.35+i*.134)%1,a=t*.86+i*12+p*1.93;
      const r=71-p*44;
      const x=2300+Math.cos(a)*r,y=213+Math.sin(a)*r;
      c.globalAlpha=.74*Math.sin(p*Math.PI);
      glow(c,x,y,4.7,"#46ffffdb");c.fillStyle="#a5fffc";c.fillRect(x-1,y-1,2.1,2.1);
    }
    for(let i=0;i<30;i++){
      const p=(t*(.33+.13*Math.cos(i))+i*.21)%1;
      const x=1278+Math.cos(i*19)*56+9*Math.sin(6*p+i),y=305-p*91;
      c.globalAlpha=.79*Math.sin(p*Math.PI);
      if(i%3)glow(c,x,y,2+i%4,"#ff8627ee");
      else glow(c,x,y,13+17*p,"#a477581c");
    }
    c.globalAlpha=.8;
    for(const x of [1472,2162])glow(c,x,281,34+5*Math.sin(2.35*t+x),x>2000?"#a527fda3":"#15cde9a3");
    glow(c,2493,107,34+3*Math.sin(t*2),"#ff9b27c9");
    glow(c,2493,107,12,"#fff9a6fd");
    for(let j=0;j<4;j++){
      c.save();c.translate(2493,107);c.rotate(j*Math.PI/4);
      c.scale(1,.044);glow(c,0,0,40-13*(j%2),"#fff5baf5");c.restore();
    }
    for(const [x,y] of [[1154,303],[1398,303],[1197,115],[1211,108],[1907,596],[1733,684]]){
      const f=.7+.12*Math.sin(6.7*t+x)+.15*Math.sin(8.81*t+y);
      c.globalAlpha=f;glow(c,x,y,23,"#ff8b1f72");
      glow(c,x,y,7,"#ffdb905a");
    }
    c.globalAlpha=.6+.1*Math.sin(t*6.6);
    glow(c,1278,289,84,"#ff701f69");
    glow(c,2300,287,68+7*Math.sin(t*2),"#21dbd575");
    for(let i=0;i<4;i++){
      c.save();c.translate(2300,286+i*2.7);c.scale(1,.08);
      glow(c,8*Math.sin(t*3+i),0,58,"#59ffeb70");c.restore();
    }
    for(let i=0;i<115;i++){
      const a=i/115*14*Math.PI,z=41+218*i/115+6*Math.cos(a);
      const r=106-.312*z;
      c.globalAlpha=.67+.29*Math.sin(t*3.7+i);
      glow(c,2493+Math.cos(a)*r,335+Math.sin(a)*r-.86*z,11,"#ff991f94");
    }
  }
  c.globalAlpha=.84;
  for(const y of [484,708,932,1156]){
    glow(c,1102,y,30,"#06c7cb64");
  }
  c.globalAlpha=.81;
  for(const [x,y] of [[1154,297],[1398,297],[1204,108],[1733,686],[1907,598]]){
    glow(c,x,y,36+3*Math.cos(7*t+x),"#ffad373d");
  }
  for(const s of [-1,1])glow(c,1820+s*8,664,9+2*Math.sin(t*2),"#3cfff399");
  c.restore();
}

export function saloonLife(c,scene){
  if(scene.lounge3D)return loungeLife(c,scene);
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

export {tree,anchorGate,anchorLight};
export function cinema(c,{x,y,w,h}=REFIT_TV,full=false){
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
  if(full)c.drawImage(broadcastArt,0,0,1672,350,13,13,w-26,h-26);
  else c.drawImage(broadcastArt,0,0,1672,350,13,13,w-26,153);
  c.fillStyle=wash(c,104,235,"#06192700","#05192c","#071020");
  if(!full)c.fillRect(13,104,w-26,h-104);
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

// Only the stern remains curved. The practice room ends at the square east rail.
let stern;
function sternCompartment(){
  const image=document.createElement("canvas");
  image.width=568;image.height=1340;
  const c=image.getContext("2d");
  c.translate(image.width,0);c.scale(-1,1);
  const hull=new Path2D("M-8 21 Q400 54 476 320 Q568 670 476 1020 Q400 1286 -8 1319");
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
      const path=new Path2D("M0 580 Q400 533 435 35");
      c.translate(-11,0);trace(path,[[6,"#291517"],[3,"#d4a967"]]);
    }
    for(let j=0;j<3;j++){
      c.save();c.translate(55+j*57,410-(j%2)*44);c.scale(1,d);barrel(c,0,0);c.restore();
    }
    c.restore();
  }
  const deep=c.createRadialGradient(221,670,90,221,670,610);
  deep.addColorStop(0,"#020913");deep.addColorStop(.59,"#0e1020ed");deep.addColorStop(1,"#0108177a");
  c.fillStyle=deep;c.fillRect(0,0,544,1340);
  glow(c,254,585,358,"#5d74c046");
  for(const y of [195,490,850,1145]){
    lantern(c,59,y);glow(c,59,y,120,"#ff9b354c");
  }
  c.restore();
  return image;
}

// Leave the cutaway square at the two practice corners.
const waterline=new Path2D(
  "M1030 1 H4320 V1339 H1030 Q614 1306 534 1025 "+
  "Q440 670 534 315 Q614 34 1030 1Z"
);
export function drawCabinEnds(c,left,right,t){
  c.save();
  c.lineJoin="miter";
  function rim(width,color){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(waterline);
  }
  // Submerged keel, shifting teal fringe and broken foam along the planks.
  for(const [width,col] of [[214,"#01071b18"],[166,"#000c1c32"],[128,"#020d1e65"],[98,"#01647667"],[80,"#1ac7c673"]])rim(width,col);
  for(const [width,col] of [[67,"#06121c"],[60,"#28363a"],[53,"#100e17"],[47,"#45262a"],[40,"#94613a"],[36,"#24191c"],[24,"#684127"],[20,"#211722"],[12,"#bc8853"]])rim(width,col);
  for(const d of [-1,1]){
    c.save();c.translate(0,d===1?1340:0);c.scale(1,d);
    for(let x=1048;x<4310;x+=132){
      if(x<left-100||x>right+100)continue;
      c.fillStyle="#10151c";c.fillRect(x-9,0,18,30);
      c.fillStyle=metal(c,x-7,14);c.fillRect(x-7,0,14,27);
      stud(c,x,16);
      if((x-1048)%396===0){
        c.save();c.translate(x,39);c.scale(1,1.35);
        glow(c,0,0,66,"#ffaf5538");c.restore();
      }
    }
    const start=Math.max(1030,Math.floor(left/8)*8-24),end=Math.min(4320,right+24);
    for(let layer=0;layer<3;layer++){
      const swell=x=>Math.sin(x*.027+t*1.52+d)+.52*Math.cos(x*.054-t*2+layer)+.3*Math.sin(x*.13+t);
      c.beginPath();
      for(let x=start;x<end;x+=4){
        const y=40+layer*11+(4+3*layer)*swell(x)+1.15*Math.sin(x*.27+t+layer);
        if(Math.sin(x*.019-t+layer*7)+.4*Math.cos(x*.123+t)<layer*.38-.8)c.moveTo(x,y);
        else c.lineTo(x,y);
      }
      c.lineWidth=7-layer*2;c.strokeStyle=["#3fffea42","#31cdd536","#56dce22d"][layer];c.stroke();
      c.lineWidth=1.6;c.strokeStyle=["#baffea91","#88edf657","#83fff838"][layer];c.stroke();
    }
    for(let i=0;i<273;i++){
      const x=1030+i*12+6*Math.sin(i+t);
      if(x<left-40||x>right+40)continue;
      const a=i*5.7+t*1.65;
      const y=46+6*Math.sin(a)+6*Math.cos(.29*i+t)+i%7*3;
      c.fillStyle=i%3?"#8afff6":"#edffff";
      c.globalAlpha=.31+.28*Math.cos(a);
      c.beginPath();c.ellipse(x,y,1+i%6,.7+i%3*.43,.17*Math.cos(a),0,Math.PI*2);c.fill();
    }
    c.restore();
  }
  c.restore();
}

export function drawSternFallback(c){
  stern??=sternCompartment();
  c.drawImage(stern,1030-stern.width,0);
  c.save();
  c.translate(786,670);
  c.rotate(Math.PI/2);
  c.drawImage(carving,-420,-194,840,388);
  c.restore();
}
