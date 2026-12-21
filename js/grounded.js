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

export function paintSaloon(c){
  c.save();
  c.drawImage(lounge,1030,0,1580,1000);
  // Compress only the target wall so the level pickups have a clear lane.
  c.drawImage(gallery,0,0,1536,205,2610,0,1710,145);
  c.drawImage(gallery,0,205,1536,819,2610,145,1710,855);
  // Flush slatted walkways join the decks without a step in the passage.
  {
    const x=2610;
    for(let i=-2;i<=2;i++){
      const left=x+i*12-6;
      c.fillStyle=wash(c,375,625,"#492a1c","#855438","#452d21","#775031","#39241a");
      c.fillRect(left,374,11,252);
      c.fillStyle="#c99353";
      for(const y of [388,612])c.fillRect(left+4,y,3,3);
    }
    // The posts leave a wide opening into the gallery.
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
  plaque(c,2755,415,152,"\u2190  LOUNGE");
  plaque(c,2470,415,202,"PRACTICE RANGE  \u2192");
  plaque(c,2410,319,134,"RIVALS");
  plaque(c,1820,330,178,HUB_MAPS[0].label);
  c.restore();
}

const flames=[
  [1670,178],[1970,178],[1494,489],[2145,489],[1494,831],[2145,831],
  [1260,610],[2310,728],[1530,180],[2415,203],
  ...[273,475,650,884,1059,1264].map(x=>[2610+x*1710/1536,98]),
  [2875,890],[4064,890],[4280,357],[4280,696],
];
const candles=[[1149,132],[1328,126],[1430,216],[1575,218],[2060,215],[2205,217],
  [1303,580],[2275,690],[2532,548],[2667,92],[2840,96],[4080,100],[4222,96]];

function hearth(c,t){
  c.save();
  c.translate(1247,260);
  glow(c,0,0,170+Math.sin(7*t)*13,"#ff86284c");
  for(let i=0;i<9;i++){
    const x=(i-4)*8, sway=5*Math.sin(6*t+i),h=39+15*Math.cos(i*4+t*8)-Math.abs(x)*.68;
    c.beginPath();c.moveTo(x-7,0);
    c.bezierCurveTo(x-13,-15,x+5,-18,x+sway,-h);
    c.quadraticCurveTo(x+18,-8,x+4,0);
    c.fillStyle=wash(c,-h,0,"#ff680000","#ff81219a","#fff59fda");c.fill();
    const p=(t*.57+i*.38)%1;
    c.globalAlpha=1-p;
    glow(c,x+sway,-15-55*p,3,"#ffe591ef");
    c.globalAlpha=1;
  }
  c.restore();
}
export function saloonLife(c,scene){
  const t=scene.calm?0:scene.time;
  c.save();
  c.globalCompositeOperation="screen";
  const focus=scene.player?.x??1820;
  if(focus<2410)hearth(c,t);
  for(const [x,y] of candles){
    if(Math.abs(x-focus)>1200)continue;
    const wave=Math.sin(t*5+x);
    glow(c,x,y,66+wave*8,"#16ffb33d");
    glow(c,x+wave,y-3,12+wave*3,"#acfff7ab");
  }
  for(const [x,y] of flames){
    if(Math.abs(x-focus)>1200)continue;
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
