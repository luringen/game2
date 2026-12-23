import {loadKraken} from "./stern.js";
import {stud} from "./shipyard.js";
import {glow,wash} from "./scenery.js";
import {REFIT_TV} from "./map.js";
import {cabin,lobby2} from "./lobby-plan.js";

const {east}=cabin.range;

// These images are still sampled by the arena gate and cinema.
const lounge=new Image(), tree=new Image(), broadcastArt=new Image();
export async function loadSaloon(){
  const art=[[lounge,"grounded"],[tree,"festive-tree"],[broadcastArt,"dreadwake"]];
  await Promise.all([loadKraken(),...art.map(([image,file])=>{
    if(!image.src)image.src="img/"+file+".webp";
    return image.decode();
  })]);
}

export const treeBulbs=[[543,131],[437,339],[670,308],[374,412],[544,420],[300,535],
  [701,523],[523,529],[365,689],[800,682],[613,600],[257,826],[693,664],
  [879,817],[470,917],[264,960],[577,814],[721,875],[642,987],[522,709]];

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

export function saloonLife(c,scene){
  // The cutaway deck uses its own 3D emitters and has no Christmas tree.
  if(lobby2)return;
  const t=scene.calm?0:scene.time;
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
  c.globalAlpha=.81;
  for(const [x,y] of [[1154,297],[1398,297],[1204,108],[1733,686],[1907,598]]){
    glow(c,x,y,36+3*Math.cos(7*t+x),"#ffad373d");
  }
  // Beacon at the destination of the dashed route on the chart.
  glow(c,1857,660,8+3*Math.sin(t*2),"#8cfff9ce");
  c.restore();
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
