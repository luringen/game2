import {glow,sand,wash} from "./scenery.js";
import {HUB_MAPS} from "./map.js";

const lounge = new Image();
export async function loadSaloon(){
  if(!lounge.src)lounge.src="img/grounded.webp";
  await lounge.decode();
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

export function paintSaloon(c){
  c.save();
  c.drawImage(lounge,1030,0,1580,1000);
  // Flush slatted walkways join the decks without a step in the passage.
  for(const x of [1030,2610]){
    for(let i=-2;i<=2;i++){
      const left=x+i*12-6;
      c.fillStyle=wash(c,375,625,"#492a1c","#855438","#452d21","#775031","#39241a");
      c.fillRect(left,374,11,252);
      c.fillStyle="#c99353";
      for(const y of [388,612])c.fillRect(left+4,y,3,3);
    }
  }
  // Timber thresholds meet the original cabin and practice deck.
  for(const x of [1030,2610]){
    const edge=c.createLinearGradient(x-15,0,x+15,0);
    ["#120f13","#a86b32","#59311e","#37201c","#bc8441","#150e10"].forEach((col,i)=>edge.addColorStop(i/5,col));
    for(const y of [0,626]){
      c.fillStyle=edge;c.fillRect(x-15,y,30,374);
      for(const dy of [22,302,355]){
        c.fillStyle=wash(c,y+dy-8,y+dy+8,"#ffe096","#764020","#dfaa5b");
        c.fillRect(x-19,y+dy-8,38,16);
        c.fillStyle="#44251d";c.beginPath();c.arc(x,y+dy,4,0,7);c.fill();
      }
    }
  }
  plaque(c,1150,415,176,"\u2190  CREW CABIN");
  plaque(c,2470,415,202,"PRACTICE RANGE  \u2192");
  plaque(c,2348,315,134,"RIVALS");
  plaque(c,1820,330,178,HUB_MAPS[0].label);
  c.restore();
}

const flames=[[1651,187],[1989,187],[1494,489],[2145,489],[1494,831],[2145,831],[1257,645],[2339,712]];
export function saloonLife(c,scene){
  const t=scene.calm?0:scene.time;
  c.save();
  c.globalCompositeOperation="screen";
  for(const [x,y] of flames){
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

// Sand and reef sit underneath the same hull mask as the classic cabin.
const coast=new Path2D("M-185 403 Q-74 104 285 112 Q510 121 691 -72 Q820 -191 1277 -112 Q1430 -88 1670 -159 Q2070 -275 2450 -52 L2880 500 Q2660 1210 2050 1104 Q1710 1052 1440 1174 Q1200 1260 904 1129 Q651 982 309 958 Q-231 921 -185 403Z");
let bank;
function bakeBank(){
  const a=document.createElement("canvas");
  a.width=3190;a.height=1540;
  const c=a.getContext("2d");
  c.translate(250,260);
  c.save();c.clip(coast);
  c.fillStyle=wash(c,-200,1200,"#97805e","#ffe3ae","#af8056");c.fillRect(-240,-240,3150,1510);
  sand(c,{x:-240,y:-240,w:3150,h:1510});
  c.strokeStyle="#6a715f88";c.lineWidth=58;c.stroke(coast);
  c.strokeStyle="#307f7977";c.lineWidth=19;c.stroke(coast);
  c.restore();
  for(const [x,y] of [[-66,414],[302,218],[610,94],[777,-44],[1502,-59],[2017,-87],[2270,-35],[1855,1041],[1320,1094],[1020,1051],[529,924],[131,777]]){
    glow(c,x,y,105,"#271b2499");
    for(let i=0;i<8;i++){
      const r=8+i*4,dx=x+Math.sin(i*8+x)*(85-i*7),dy=y+Math.cos(i*13+y)*(55-i*5);
      c.save();c.translate(dx,dy);c.scale(r,r*.8);c.rotate(Math.sin(dx)*.54);
      c.fillStyle=wash(c,-1,1,"#999c8c","#46595a","#192b39");
      c.fill(new Path2D("M-1 .15 L-.79 -.62 L-.12 -1 L.71 -.69 L1 .18 L.46 .8 L-.52 .88Z"));
      c.fillStyle="#b7c1af80";
      c.fill(new Path2D("M-1 .15 L-.79 -.62 L-.12 -1 L.71 -.69 L.15 -.45 L-.53 -.31Z"));
      c.fillStyle="#11233188";
      c.fill(new Path2D("M.71 -.69 L1 .18 L.46 .8 L-.52 .88 L.28 .47Z"));
      c.restore();
    }
  }
  c.shadowBlur=44;c.shadowColor="#25141a";c.fillStyle="#281816";c.fillRect(980,15,1950,970);
  return a;
}
export function drawShoal(c,t){
  c.save();
  c.lineWidth=86+12*Math.sin(t*1.6);c.strokeStyle="#35b3a244";c.stroke(coast);
  c.lineWidth=12+5*Math.sin(t*1.6);c.strokeStyle="#cefff4a8";c.stroke(coast);
  c.drawImage(bank??=bakeBank(),-250,-260);
  c.restore();
}
