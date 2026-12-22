import {hall} from "./grand-hall.js";
import {flagshipFloor} from "./draw.js";
import {seat,rug} from "./lounge.js";
import {hearth,firelight,relicTable,relicLight} from "./hearth.js";
import {tree,treeBulbs,cinema,anchorGate,anchorLight} from "./grounded.js";
import {embroidery,krakenScreen,fireCast} from "./nocturne.js";
import {sternKraken} from "./stern.js";
import {glow,wash} from "./scenery.js";
import {lantern,stud,metal} from "./shipyard.js";
import {WALL} from "./map.js";

const {width:W,height:H}=hall, X=W/2,Y=H/2;
const margin=160,loft=340,night="#030512";
const screens=[[X,-169],[X,H-42],[515,-169],[W-515,-169]];
const fires=[X-542,X+542],gates=[514,W-514];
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
    const fade=c.createLinearGradient(-90,0,187,0);
    fade.addColorStop(0,night);fade.addColorStop(.47,"#02051ba9");fade.addColorStop(1,"#04061900");
    c.fillStyle=fade;c.fillRect(-90,-loft,277,H+2*loft);
    c.restore();
  }
  for(const [x,y] of screens)cinema(c,{x:x-310,y,w:620,h:160},true);
  for(const x of fires){c.save();c.translate(x-1284,-314);hearth(c);c.restore()}
  for(const x of gates){c.save();c.translate(x-1820,H-149);anchorGate(c);c.restore()}
  for(const [x,y] of lights){
    glow(c,x,y,32,"#ffac447c");
    c.fillStyle="#ffe5a7";c.beginPath();c.arc(x,y,2.6,0,7);c.fill();
  }
  for(const [y,end] of [[-loft,-168],[H+loft,H+80]]){
    c.fillStyle=wash(c,y,end,night,"#03051200");c.fillRect(-margin,y,W+2*margin,end-y);
  }
}

export function buildHall(){
  const canvas=document.createElement("canvas");
  canvas.width=W+2*margin;canvas.height=H+2*loft;
  const c=canvas.getContext("2d");
  c.fillStyle=night;c.fillRect(0,0,canvas.width,canvas.height);
  c.translate(margin,loft);
  c.save();c.beginPath();c.rect(0,0,W,H);c.clip();
  flagshipFloor(c,W,H);
  c.fillStyle="#05112b99";c.fillRect(0,0,W,H);
  for(const x of [X-864,X+864])rug(c,x,Y,812,165);
  for(const y of [Y-692,Y+692]){
    c.save();c.translate(X,y);c.rotate(Math.PI/2);rug(c,0,0,680,196);c.restore();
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
    if(Math.abs(u-X)>800)rug(c,u,v,242,431);
    glow(c,u,v,195,"#805fbc42");
    c.save();c.translate(u,v);c.rotate(u<X?-Math.PI/2:Math.PI/2);
    seat(c,{x:-h/2,y:-w/2,w:h,h:w,places:3});c.restore();
  }
  for(const [x,y] of hall.heals){
    glow(c,x,y,128,"#00786550");
    for(const r of [65,71]){
      c.beginPath();c.arc(x,y,r,0,7);c.strokeStyle="#c7a36199";c.lineWidth=2;c.stroke();
    }
    for(const d of [-1,1]){stud(c,x+d*68,y);stud(c,x,y+d*68)}
  }
  for(const [i,tone] of ["#0a111f","#996e36","#23192b","#cb9856","#06202b"].entries()){
    const k=4*i;frame(c,X-130+k,Y-114+k,260-2*k,228-2*k,26,tone,"#110d19");
  }
  for(const d of [-1,1])for(const e of [-1,1])stud(c,X+d*114,Y+e*98);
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
  for(let i=0;i<80;i++){
    c.rotate(Math.PI/40);
    c.fillStyle=i%5?"#cab27288":"#ffe095";
    c.fillRect(-1,103,2,i%5?4:9);
  }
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
  c.save();c.translate(0,-12+4*Math.sin(t*1.34));c.scale(.25,.25);c.rotate(Math.PI/2);c.translate(-776,-638);
  sternKraken(c,t,true);c.restore();
  c.restore();
}

export function drawHall(c,g,left,top,w,h){
  const t=g.calm?0:g.time;
  const visible=(x,y,r)=>x+r>left&&y+r>top&&x-r<left+w&&y-r<top+h;
  c.save();c.fillStyle=night;c.fillRect(left-3,top-3,w+6,h+6);
  c.drawImage(g.room,-margin,-loft);
  if(visible(X,Y,200))breach(c,t);
  for(const x of fires)if(visible(x,0,300)){
    c.save();c.translate(x-1284,-314);firelight(c,t,g.detail);c.restore();
  }
  for(const [x,y] of screens)if(visible(x,y,370)){
    c.save();c.translate(x,y);glow(c,0,160,245,"#29c8ff24");krakenScreen(c,620,t);c.restore();
  }
  for(const x of gates)if(visible(x,H,240)){
    c.save();c.translate(x-1820,H-149);anchorLight(c,t);c.restore();
  }
  for(const [x,y] of hall.tables)if(visible(x+136,Y,294)){
    c.save();c.translate(x-1684,y-638);relicLight(c,t);c.restore();
  }
  c.globalCompositeOperation="screen";
  for(const [x,y] of lights)if(visible(x,y,30)){
    glow(c,x,y,15+8*Math.sin(t*2+x*.15),"#ffd38683");
  }
  for(let i=0;i<(g.detail?215:100);i++){
    const x=58+(i*831)%(W-116)+12*Math.sin(i+t*.45), y=47+(i*491+t*9)%(H-94);
    if(!visible(x,y,6))continue;
    c.globalAlpha=.35+.26*Math.sin(i+t*1.3);
    c.fillStyle=i%3?"#edcf92":"#79e5dd";c.beginPath();c.arc(x,y,1+i%3*.38,0,7);c.fill();
  }
  c.restore();
}
