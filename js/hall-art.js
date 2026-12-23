import {hall} from "./grand-hall.js";
import {flagshipFloor} from "./draw.js";
import {seat,rug} from "./lounge.js";
import {winterView,moonlight,hearth,firelight,relicTable,relicLight} from "./hearth.js";
import {tree,treeBulbs,cinema,anchorGate,anchorLight} from "./grounded.js";
import {embroidery,krakenScreen,fireCast} from "./nocturne.js";
import {sternKraken} from "./stern.js";
import {glow,wash} from "./scenery.js";
import {lantern,stud,metal} from "./shipyard.js";
import {WALL} from "./map.js";

const {width:W,height:H}=hall, X=W/2,Y=H/2;
const margin=160,loft=340,night="#010208";
const screens=[[515,H-30],[W-515,H-30],[515,-169],[W-515,-169]];
const fires=[X-542,X+542];
export function hallFire(c,f,g,shadow){
  if(f.y<565)fireCast(c,f,g.calm?0:g.time,shadow,false,fires[Number(f.x>X)],0);
}
const lights=[];
for(const [x,y,w,h] of hall.trees){
  for(const [u,v] of treeBulbs)lights.push([x-14+u*.172,y+h-248+v*.172]);
}
for(const y of [-200,H-75]){
  for(let i=0;i<10;i++)for(let j=1;j<=16;j++){
    const u=j/17;
    lights.push([(i+u)*W/10,y+116*u*(1-u)]);
  }
}
function frame(c,x,y,w,h,r,fill,edge){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  c.strokeStyle=edge;c.lineWidth=2;c.stroke();
}
const arches=[[X,-35],[X,H+41],[21,Y],[W-21,Y]];
const panes=[986,W-986];
// Bake the soft halos once instead of allocating gradients per mote per frame.
let motes;
function moteSprites(){
  return ["#40c8ffe0","#ebb568cf"].map(color=>{
    const sprite=document.createElement("canvas");
    sprite.width=sprite.height=32;
    glow(sprite.getContext("2d"),16,16,16,color);
    return sprite;
  });
}
function arch(c,i,paint){
  const [x,y]=arches[i];
  c.save();c.translate(x,y);if(i>=2)c.scale(.77,.85);
  c.translate(-1820,-227);paint(c);c.restore();
}

// Padded velvet partitions with carved caps, brass ribs and inset gems.
function partition(c,[x,y,w,h]){
  c.save();c.translate(x+w/2,y+h/2);
  if(h>w)c.rotate(Math.PI/2);
  const a=Math.max(w,h)/2,b=Math.min(w,h)/2;
  c.shadowColor="#01020de8";c.shadowBlur=19;c.shadowOffsetY=12;
  frame(c,-a,-b,a*2,b*2,9,"#120e20","#0a0614");
  c.shadowColor="transparent";
  frame(c,3-a,3-b,2*a-6,2*b-6,8,wash(c,-b,b,"#ac7941","#53332c","#190f21","#4a2832","#1d1223"),"#b18556");
  frame(c,10-a,10-b,2*a-20,2*b-20,6,wash(c,-b,b,"#0a111c","#374162","#222039","#111323"),"#0b0917");
  for(let k=0;k<2;k++){
    const d=k?1:-1;
    frame(c,d*(a-22)-15,1-b,30,b*2-2,6,metal(c,d*(a-22)-15,30),"#180d14");
    for(const s of [-1,1]){
      stud(c,d*(a-22),s*(b-14));
      c.fillStyle="#cea468";c.fillRect(37-a,s*(b-14),2*a-74,1.4);
    }
    for(let i=58;i<a-42;i+=32){
      c.save();c.translate(d*i,0);c.rotate(Math.PI/4);
      frame(c,-7,-7,14,14,1,"#122837","#866046");c.restore();
    }
  }
  c.rotate(Math.PI/4);
  frame(c,-16,-16,32,32,4,"#352032","#c89155");
  frame(c,-9,-9,18,18,2,"#008c92","#a8fff7");
  glow(c,0,0,49,"#1dcecb69");c.restore();
}

function fracture(c){
  c.save();c.translate(X,Y);
  const profile=new Path2D();
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30,r=1+.09*Math.sin(i*37)+.07*Math.cos(i*21);
    profile.lineTo(Math.cos(a)*153*r,Math.sin(a)*123*r);
  }
  profile.closePath();
  c.shadowBlur=32;c.shadowColor="#01020c";c.fillStyle="#030711";c.fill(profile);
  c.shadowBlur=0;
  // Expose the ends of the same angled floorboards under the torn carpet.
  c.rotate(-.114);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    for(let i=-4;i<=4;i++){
      const n=i*15+d*7,y=i*32;
      const end=Math.sqrt(1-(i/4.35)**2)*(137+14*Math.sin(n));
      const outer=end+49+18*Math.cos(3*n);
      c.save();c.translate(end,y);c.rotate(.12*Math.sin(n));
      const l=outer-end,tip=9+22*Math.sin(n*5)**2;
      const wood=new Path2D("M0 -16L"+l+" -14L"+(l-11)+" 15L-7 16L1 7L-"+tip+" 3L6 -3L-18 -9L10 -10Z");
      c.strokeStyle="#100b19";c.lineWidth=4;c.stroke(wood);
      c.fillStyle=wash(c,-16,16,"#916245","#684136","#39242a","#171323");c.fill(wood);
      c.strokeStyle="#ce905999";c.lineWidth=1.5;
      c.stroke(new Path2D("M-12 -8L16 -9L29 -12 M-9 3L8 2L27 5 M4 10L17 11"));
      if(i%2===0)stud(c,20,0);
      c.restore();
    }
    for(const k of [-1,1]){
      c.save();c.scale(1,k);c.translate(0,128);
      c.fillStyle=wash(c,-15,28,"#140e18","#5c392c","#8a6246","#1b0c1a");
      const plank=new Path2D("M-4 -5L18 1L41 -10L35 2L71 -6L93 12L55 18L15 25L-4 18Z");
      c.fill(plank);c.strokeStyle="#251621";c.stroke(plank);
      c.strokeStyle="#0a0614";c.lineWidth=4;
      c.stroke(new Path2D("M54 11L87 31L105 29L131 59 M98 36L113 53L111 72"));
      c.restore();
    }
    c.restore();
  }
  c.restore();
}
function gateway(c,g,i,t){
  const [x,y,label]=hall.gates[i];
  arch(c,i,ctx=>anchorLight(ctx,t));
  const inside=g.player&&Math.hypot(g.player.x-x,g.player.y-y)<=hall.gateRadius;
  const wait=Math.ceil((g.player?.gateReady||0)-g.time);
  c.save();c.translate(x,y);
  c.globalCompositeOperation="screen";
  glow(c,0,0,inside?127:91,inside?"#0ffff671":"#15cde041");
  for(let j=0;j<3;j++){
    const a=t*.9+j*2.094;
    c.strokeStyle=inside?"#adfff8":"#55dace99";c.lineWidth=2;
    c.beginPath();c.ellipse(0,0,49,32,0,a,a+1.64);c.stroke();
  }
  c.globalCompositeOperation="source-over";
  c.translate(i===2?65:i===3?-65:0,i===0?63:i===1?-96:57);
  frame(c,-62,-15,124,30,8,"#061227ed",inside?"#72fff4":"#956938");
  c.fillStyle=inside?"#aafffb":"#ffdf95";c.font="bold 15px Georgia";c.textAlign="center";
  c.fillText(wait>0?wait+" s":"G  ·  "+label,0,5);
  c.restore();
}

function walls(c){
  for(const y of [-loft,H-WALL]){
    c.fillStyle=wash(c,y,y+loft+WALL,night,"#142237","#0e1e32","#231e2b",night);
    c.fillRect(0,y,W,loft+WALL);
    for(let x=0;x<W;x+=103){
      frame(c,x+3,y+22,97,loft,8,"#09122388","#82623f55");
      frame(c,x+11,y+34,81,loft-30,18,"#06393944","#94735336");
    }
    const base=y<0?WALL-17:H-WALL;
    c.fillStyle=wash(c,base,base+17,"#92623c","#2e1822","#0b0c1a");
    c.fillRect(0,base,W,17);
    for(let x=80;x<W;x+=140)stud(c,x,base+6);
    for(const x of [126,848,1487,2221,2860,W-126]){
      const v=y<0?-221:H-48;
      c.fillStyle=metal(c,x-30,60,true);c.fillRect(x-30,v,60,264);
      for(const b of [v+8,v+209]){
        frame(c,x-36,b,72,23,5,"#39262b","#ad8452");stud(c,x-25,b+11);stud(c,x+25,b+11);
      }
      lantern(c,x,v+135,x>X);
    }
  }
  for(const d of [1,-1]){
    c.save();c.translate(d===1?0:W,0);c.scale(d,1);
    c.fillStyle=metal(c,-68,116,true);c.fillRect(-68,-252,116,H+504);
    c.fillStyle="#040c22aa";c.fillRect(-68,-252,116,H+504);
    for(let i=0;i<10;i++){
      const y=i*H/10;
      frame(c,-54,y+4,91,H/10-8,8,"#091829","#765339");
      frame(c,-48,y+11,79,H/10-22,8,"#0e2931","#342837");
      lantern(c,20,y+H/20,i%3!==1);
      glow(c,42,y+H/20,155,i%3!==1?"#16c7b33b":"#ff8b353d");
    }
    c.fillStyle=metal(c,29,19);c.fillRect(29,0,19,H);
    for(let i=0;i<20;i++)stud(c,38,62+i*H/20);
    const fade=c.createLinearGradient(-105,0,187,0);
    fade.addColorStop(0,night);fade.addColorStop(.43,"#02051b35");fade.addColorStop(1,"#04061900");
    c.fillStyle=fade;c.fillRect(-90,-loft,277,H+2*loft);
    c.restore();
  }
  for(const x of [X-275,X+275]){
    for(const y of [-150,H-19]){
      c.save();c.translate(x,y);c.scale(.69,1);
      frame(c,-123,0,246,152,8,"#100e20","#aa7444");
      for(let j=0;j<3;j++){
        for(let i=0;i<20;i++){
          const h=21+(i*13+j*23)%18,u=i*11-109,v=44+45*j;
          c.fillStyle=["#382948","#255166","#774033","#183648","#643247"][(i*3+j)%5];
          c.fillRect(u,v-h,10,h);c.fillStyle="#c99c5c";
          c.fillRect(u+1,v-h+4,8,2);c.fillRect(u+1,v-5,8,1);
        }
        frame(c,-117,44+j*45,234,7,2,"#342024","#835437");
      }
      lantern(c,0,61,true);c.restore();
    }
  }
  for(const [x,y] of screens)cinema(c,{x:x-310,y,w:620,h:160},true);
  for(const x of fires){c.save();c.translate(x-1284,-314);hearth(c);c.restore()}
  for(const x of panes){
    winterView(c,x-109,-154,218,162);
    winterView(c,x-109,H-11,218,162);
  }
  for(const i of arches.keys())arch(c,i,anchorGate);
  for(const [x,y] of lights){
    glow(c,x,y,32,"#ffac447c");
    c.fillStyle="#ffe5a7";c.beginPath();c.arc(x,y,2.6,0,7);c.fill();
  }
  for(const [y,end] of [[-282,-149],[H+265,H+134]]){
    c.fillStyle=night;c.fillRect(-margin,y,W+2*margin,y<0?-loft-y:H+loft-y);
    c.fillStyle=wash(c,y,end,night,"#03051200");c.fillRect(-margin,y,W+2*margin,end-y);
  }
}

export function buildHall(){
  const canvas=document.createElement("canvas");
  canvas.width=W+2*margin;canvas.height=H+2*loft;
  // Bake the thousands of short wood-grain paths on the CPU once. Avoid a
  // large deferred GPU command queue on the first frame of the match.
  const c=canvas.getContext("2d",{willReadFrequently:true,alpha:false});
  c.fillStyle=night;c.fillRect(0,0,canvas.width,canvas.height);
  c.translate(margin,loft);
  c.save();c.beginPath();c.rect(0,0,W,H);c.clip();
  flagshipFloor(c,W,H);
  c.fillStyle="#05112b99";c.fillRect(0,0,W,H);
  // Narrow passages get flush inlay, keeping every carpet border visible.
  for(const x of [1155,W-1155]){
    c.save();c.translate(x,Y);c.rotate(Math.PI/4);
    for(const n of [41,35,15]){
      c.strokeStyle="#cba36689";c.lineWidth=2;c.strokeRect(-n,-n,n*2,n*2);
    }
    c.restore();
  }
  for(const y of [Y-841,Y+841]){
    c.save();c.translate(X,y);c.rotate(Math.PI/2);rug(c,0,0,342,196);c.restore();
  }
  rug(c,X,Y,1210,950);
  c.save();c.translate(X,Y);c.scale(1.3,1.3);embroidery(c,0,0);c.restore();
  for(const [x,y,w,h] of hall.tables){
    rug(c,x+w/2,Y,730,634);
    c.save();c.translate(x+w/2,Y);c.scale(.75,.75);embroidery(c,0,0);c.restore();
    relicTable(c,[x,y,w,h]);
  }
  for(const [x,y,w,h] of hall.sofas){
    const u=x+w/2,v=y+h/2;
    const horizontal=w>h;
    glow(c,u,v,195,"#805fbc42");
    c.save();c.translate(u,v);c.rotate(horizontal?(v<Y?0:Math.PI):(u<X?-Math.PI/2:Math.PI/2));
    const length=Math.max(w,h);
    seat(c,{x:-length/2,y:-51,w:length,h:102,places:3});c.restore();
  }
  for(const [x,y] of hall.heals){
    glow(c,x,y,128,"#00786550");
    for(const r of [65,71]){
      c.beginPath();c.arc(x,y,r,0,7);c.strokeStyle="#c7a36199";c.lineWidth=2;c.stroke();
    }
    for(const d of [-1,1]){stud(c,x+d*68,y);stud(c,x,y+d*68)}
  }
  fracture(c);
  for(const wall of hall.walls)partition(c,wall);
  // Reuse a single half-resolution light shaft for the four frosted windows.
  const beam=document.createElement("canvas");
  beam.width=385;beam.height=380;
  const light=beam.getContext("2d",{willReadFrequently:true});
  light.scale(.5,.5);moonlight(light,[[28,0,-.56,820]]);
  c.globalCompositeOperation="screen";
  for(const x of panes)for(const y of [0,H]){
    c.save();c.translate(x,y);c.scale(x<X?1:-1,y===0?1:-1);
    c.drawImage(beam,-130,0,770,760);c.restore();
  }
  c.restore();
  walls(c);
  for(const [x,y,w,h] of hall.trees){
    glow(c,x+w/2,y,185,"#ff9b275c");
    c.drawImage(tree,x-14,y+h-248,186,248);
    for(const [u,v] of treeBulbs)glow(c,x-14+u*.172,y+h-248+v*.172,29,"#ffaa46ad");
  }
  c.fillStyle=wash(c,-230,H+260,"#070b2285","#0509225c","#08082035","#06092762","#04061ca1");
  c.fillRect(0,-230,W,H+490);
  for(const d of [-1,1]){
    c.save();c.translate(d===1?W:0,0);c.scale(d,1);
    const edge=c.createLinearGradient(0,0,85,0);
    edge.addColorStop(0,"#03051200");edge.addColorStop(1,night);
    c.fillStyle=edge;c.fillRect(0,-loft,margin,H+loft*2);c.restore();
  }
  return canvas;
}

function breach(c,t){
  c.save();c.translate(X,Y);
  glow(c,0,0,206,"#00ac9970");
  c.save();c.scale(1,.86);
  glow(c,0,0,119,"#020416ff");glow(c,0,0,88,"#020416ff");
  c.restore();
  for(let i=0;i<9;i++){
    const a=t*(.35+i*.035)+i*2.39;
    c.beginPath();c.ellipse(0,0,101-i*3,85-i*3,0,a,a+1.6);
    c.strokeStyle=i%2?"#74e6d07a":"#258e9666";c.lineWidth=2;c.stroke();
  }
  // Turn the long paired tentacles across the opening, with the head upright.
  for(let i=0;i<33;i++){
    const a=2.4*i+t*.35,p=(t*.57+i*.17)%1;
    c.globalAlpha=Math.sin(p*Math.PI);
    glow(c,Math.cos(a)*(92+p*19),Math.sin(a)*74-p*21,3+i%5,"#68ffe6b0");
  }
  c.globalAlpha=1;
  c.save();c.translate(0,-12+4*Math.sin(t*1.34));c.scale(.313,.313);c.rotate(Math.PI/2);c.translate(-776,-638);
  sternKraken(c,t,true);c.restore();
  c.restore();
}

export function drawHall(c,g,left,top,w,h){
  const t=g.calm?0:g.time;
  const visible=(x,y,r)=>x+r>left&&y+r>top&&x-r<left+w&&y-r<top+h;
  c.save();c.fillStyle=night;c.fillRect(left-3,top-3,w+6,h+6);
  if(!g.renderWorld?.(c,left,top,w,h,g.room,-margin,-loft))c.drawImage(g.room,-margin,-loft);
  if(visible(X,Y,200))breach(c,t);
  for(const x of fires)if(visible(x,0,300)){
    c.save();c.translate(x-1284,-314);firelight(c,t,g.detail);c.restore();
  }
  for(const [x,y] of screens)if(visible(x,y,370)){
    c.save();c.translate(x,y);glow(c,0,160,245,"#29c8ff24");krakenScreen(c,620,t);c.restore();
  }
  for(const [i,[x,y]] of hall.gates.entries())if(visible(x,y,300))gateway(c,g,i,t);
  for(const [x,y] of hall.tables)if(visible(x+136,Y,294)){
    c.save();c.translate(x-1684,y-638);relicLight(c,t);c.restore();
  }
  c.globalCompositeOperation="screen";
  for(const [x,y] of lights)if(visible(x,y,30)){
    glow(c,x,y,15+8*Math.sin(t*2+x*.15),"#ffd38683");
  }
  for(const [x,y,b,d] of hall.walls)if(visible(x+b/2,y+d/2,125)){
    glow(c,x+b/2,y+d/2,62+15*Math.sin(t*1.6+x),"#26dce448");
  }
  for(const x of panes)for(const y of [0,H]){
    if(visible(x,y,380))glow(c,x,y,305,"#83cfff37");
  }
  motes??=moteSprites();
  for(let i=0;i<(g.detail?410:175);i++){
    const x=58+(i*831+i*i*47)%(W-116)+25*Math.sin(i+t*.45), y=H-47-(i*491+i*i*23+t*(9+i%9))%(H-94);
    if(!visible(x,y,6))continue;
    c.globalAlpha=.49+.38*Math.sin(i+t*1.3);
    if(i%3===0)c.drawImage(motes[i%2],x-12,y-12,24,24);
    c.fillStyle=i%3?"#edcf92":"#79e5dd";c.beginPath();c.arc(x,y,1+i%3*.38,0,7);c.fill();
  }
  c.restore();
}
