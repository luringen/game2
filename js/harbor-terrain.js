import {paint,packed,scatter,sandTile,environment,shoreArt,floorArt,objectArt} from "./harbor-sprites.js";
import {oak,rose,gun,lantern,rope,mast,barrel} from "./shipyard.js";
import {skull} from "./pirate.js";
import {glow,wash} from "./scenery.js";
import {DM_CENTER,DM_X} from "./map.js";
import {shipRig} from "./flagship.js";

const tau=Math.PI*2;
const chest=new Image();
chest.src="img/harbor-treasure.png";
const land=["#472958","#225643","#6f2931","#6a97b6"];
const sand=["#d69d85","#e5b866","#e99752","#cee5ea"];
const leaf=["#9c4ac9","#65c84a","#f14b33","#367893"];
const cache=new WeakMap();
function region(x,y){return y<3300?(x<4200?0:1):(x<4200?3:2)}
export function polygon(points){
  const p=new Path2D();
  for(const [x,y] of points)p.lineTo(x,y);
  p.closePath();return p;
}
function stroke(c,p,w,color){
  c.strokeStyle=color;c.lineWidth=w;c.stroke(p);
}
function disc(c,x,y,r,color,h=r){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,tau);c.fill();
}
function canvas(w,h){
  const el=document.createElement("canvas");
  el.width=w;el.height=h;return el;
}
function stone(c,x,y,r,i){
  c.save();c.translate(x,y);
  const base=["#443356","#385449","#472533","#39566c"][i];
  const cap=["#9878ae","#98ac72","#a95845","#e3fbff"][i];
  c.scale(r/40,r/40);
  disc(c,4,7,43,"#07192380",37);
  c.fillStyle=base;c.fill(new Path2D("M-40 8L-26 -21L11 -31L37 -9L41 17L9 36L-28 29Z"));
  c.fillStyle=wash(c,-30,20,cap,base);
  c.fill(new Path2D("M-40 8L-26 -21L11 -31L37 -9L17 10L0 23L-24 13Z"));
  c.fillStyle=cap;c.fill(new Path2D("M-40 8L-26 -21L11 -31L37 -9L8 -19L-18 -9Z"));
  c.restore();
}
function frond(c,x,y,i,s){
  c.save();c.translate(x,y);c.scale(s,s);
  disc(c,0,3,33,"#14122159",22);
  for(let j=0;j<8;j++){
    c.rotate(2.4);
    c.fillStyle=wash(c,-38,0,leaf[i],i===2?"#7e171d":"#153c38");
    c.fill(new Path2D("M0 0Q-16 -23 2 -41Q15 -16 0 0"));
    c.fillStyle="#ffffc636";c.fill(new Path2D("M0 0L2 -41L6 -16Z"));
  }
  for(const d of [-1,0,1])disc(c,6*d,3*d*d,4,i===1?"#ff82cc":"#ffcd75");
  c.restore();
}
function base(c,layout,i){
  const [floor,,,ports,,,,world]=layout;
  const {color}=world.bases[i],hull=polygon(floor[1+i*2]),bridge=polygon(floor[2+i*2]);
  const [x,y]=ports[i],d=x<4200?1:-1;
  c.save();c.lineJoin="round";
  stroke(c,hull,58,"#8effff49");stroke(c,hull,40,"#241c25");
  stroke(c,hull,28,"#d49847");stroke(c,hull,21,color);
  c.save();c.clip(hull);c.translate(x-550,y-320);oak(c,1100,640,true);c.restore();
  stroke(c,hull,10,"#462b25");
  stroke(c,hull,5,"#fbd686");
  stroke(c,hull,2,"#694525");
  if(!paint(c,"compass",x,y,248))rose(c,x,y,122);
  for(const sign of [-1,1]){
    for(let n=0;n<6;n++){
      const u=x+d*(n*104-345),v=y+sign*247;
      disc(c,u,v,8,"#40231a");disc(c,u,v-2,6,"#cb8543");disc(c,u-1,v-4,3,"#ffe5a0");
    }
  }
  for(const sign of [-1,1]){
    c.save();c.translate(x-150*d,y+sign*276);
    c.rotate(sign*Math.PI/2);gun(c,0,0,1);c.restore();
    lantern(c,x+150*d,y+sign*267);
    barrel(c,x-393*d,y+sign*180);
    rope(c,x-369*d,y+sign*275,190*d,16);
  }
  c.save();c.clip(bridge);
  c.fillStyle="#211728";c.fillRect(x-1000,y-110,2000,220);
  for(let j=0;j<19;j++){
    const u=x+d*(324+36*j);
    c.fillStyle=wash(c,y-112,y+112,"#4e3025",j%2?"#a26a43":"#b27b45","#553529");
    c.fillRect(u,y-112,d*34,224);
    c.fillStyle="#ffdda84a";c.fillRect(u,y-112,d*3,224);
    for(let n=0;n<7;n++){
      const start=u+d*(3+4*n);
      c.strokeStyle=n%2?"#ffe09c35":"#471a1b50";c.lineWidth=1.5;
      c.beginPath();c.moveTo(start,y-103);
      c.bezierCurveTo(start+6,y-49,start-7,y+Math.sin(j)*44,start+2,y+105);c.stroke();
    }
    for(const s of [-1,1]){
      disc(c,u+d*16,y+90*s,4,"#271b23");
      disc(c,u+d*15,y+89*s,2,"#f0d496");
    }
  }
  c.restore();
  for(const s of [-1,1]){
    const v=y+106*s;
    c.fillStyle=wash(c,v-9,v+9,"#351e17","#da9951","#67371f","#f1bd74","#301f22");
    c.fillRect(x+324*d,v-9,d*655,18);
    for(let j=0;j<=5;j++){
      const u=x+d*(326+j*130);
      if(j<5)rope(c,u,v,130*d,10*s);
      disc(c,u,v,18,"#221524");disc(c,u,v-4,16,"#c78c42");disc(c,u,v-4,12,"#653822");
      disc(c,u,v-5,8,"#ffdb85");disc(c,u,v-7,5,"#a6612e");
    }
    lantern(c,x+340*d,v);
  }
  mast(c,x-452*d,y,true);
  c.restore();
}
// Broken paving, compass inlay and scattered leaf litter. Bake once per island.
function clearing(c,camp,rand){
  const [x,y]=camp.center,i=camp.biome,[w,h]=camp.size;
  const rock=["#4b214e","#285e48","#6d261d","#306083"][i];
  c.save();c.translate(x,y);
  const shade=c.createRadialGradient(0,0,20,0,0,h*.53);
  shade.addColorStop(0,rock+"52");shade.addColorStop(.7,rock+"99");shade.addColorStop(1,rock+"00");
  c.fillStyle=shade;c.fillRect(-w/2,-h/2,w,h);
  for(let row=-13;row<=13;row++)for(let col=-10;col<=10;col++){
    const u=col*56+(row%2)*28,v=row*33;
    if(Math.hypot(u/w,v/h)>.46||rand()<.22)continue;
    const d=rand()*11;
    const slab=polygon([[u-26,v-10],[u-17,v-15],[u+24-d,v-15],[u+26,v+8],[u+18,v+14],[u-24+d,v+14]]);
    c.fillStyle=rand()<.45?rock+"27":"#ffe6b32b";c.fill(slab);
    stroke(c,slab,2,rock+"3d");
    stroke(c,new Path2D("M"+(u-16)+" "+(v-13)+"h"+(35-d)),2,"#fff4cf52");
  }
  const radius=Math.min(w,h)*(camp.kind==="boss" ? .38 : .34);
  const contact=c.createRadialGradient(0,6,radius*.85,0,6,radius*1.08);
  contact.addColorStop(0,"#160d28bb");contact.addColorStop(1,"#160d2800");
  disc(c,0,6,radius*1.08,contact);
  for(let n=0;n<102;n++){
    const a=rand()*tau,d=.2+rand()*.28;
    c.save();c.translate(Math.cos(a)*w*d,Math.sin(a)*h*d);c.rotate(a*5);
    c.fillStyle=n%3?rock+"66":"#ffe6a593";c.fill(new Path2D("M0 0 Q4 -8 16 1 Q8 6 0 0"));c.restore();
  }
  c.restore();
}

function campStandard(c,x,y,i,t){
  c.save();c.translate(x,y);
  disc(c,4,2,29,"#150c2566",8);
  c.fillStyle="#291626";c.fillRect(-5,-90,10,95);
  c.fillStyle="#deb56d";c.fillRect(-3,-90,3,95);
  const wave=Math.sin(t*2.7+x)*6;
  const cloth=new Path2D();
  cloth.moveTo(0,-84);cloth.bezierCurveTo(22,-96,35,-69+wave,65,-84+wave);
  cloth.lineTo(53,-60+wave);cloth.lineTo(64,-41+wave);
  cloth.bezierCurveTo(34,-26+wave,24,-53,0,-41);cloth.closePath();
  c.fillStyle=wash(c,-89,-34,leaf[i],land[i],"#1b1128");c.fill(cloth);stroke(c,cloth,2,"#f8c370");
  skull(c,26,-61+wave*.3,.94);
  disc(c,0,-91,7,"#ffcf6a");disc(c,-2,-94,3,"#fffbe0");
  c.restore();
}

function bake(layout){
  const [floor,walls,w,,center,h,,world]=layout;
  const image=canvas(w/2,h/2),c=image.getContext("2d");
  c.scale(.5,.5);c.lineJoin="round";c.lineCap="round";
  let seed=427;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const island=polygon(floor[0]);island.addPath(polygon(world.basin));
  stroke(c,island,115,"#43fbe925");stroke(c,island,61,"#afffff66");stroke(c,island,43,"#124751");stroke(c,island,26,"#685646");
  c.save();c.clip(island,"evenodd");
  const across=(i,j)=>{
    const g=c.createLinearGradient(3600,0,4800,0);
    g.addColorStop(0,land[i]);g.addColorStop(1,land[j]);return g;
  };
  c.fillStyle=across(0,1);c.fillRect(0,0,w,h);
  c.fillStyle=across(3,2);
  for(let y=3030;y<3600;y+=6){c.globalAlpha=(y-3030)/570;c.fillRect(0,y,w,6)}
  c.globalAlpha=1;c.fillRect(0,3600,w,h-3600);
  for(const [width,tone] of [[212,"#f8cb801a"],[172,"#ffdc8722"],[132,"#eaca8735"],[96,"#eccc87aa"]])stroke(c,island,width,tone);
  const grains=sandTile(c);
  c.save();c.globalCompositeOperation="soft-light";c.globalAlpha=.55;
  c.fillStyle=grains;c.fillRect(0,0,w,h);c.restore();
  // Keep the entire footprint of each cluster away from walking lanes.
  const routes=new Path2D();
  for(const path of world.routes){
    routes.moveTo(...path[0]);
    for(let k=1;k<path.length;k++)routes.lineTo(...path[k]);
  }
  c.lineWidth=480;
  for(let j=0;j<930;j++){
    const x=rand()*w,y=rand()*h,i=region(x,y);
    if(c.isPointInStroke(routes,x/2,y/2)||world.camps.some(({center:[u,v],size:[a,b]})=>Math.hypot((u-x)/a,(v-y)/b)<.56))continue;
    glow(c,x,y,145,"#10082299");
    for(let n=0;n<4;n++){
      const u=x+rand()*138-69,v=y+n*22-33;
      if(n===3)frond(c,u,v,i,.32+rand()*.32);
      else scatter(c,i,u,v,58+rand()*68,[0,1,3][Math.floor(rand()*3)]);
    }
  }
  const track=new Path2D(),gravel=[];
  for(const route of world.routes){
    track.moveTo(...route[0]);
    for(let i=1;i<route.length;i++){
      const [x,y]=route[i],[a,b]=route[i-1];
      const u=(a+x)/2+rand()*74-37,v=(b+y)/2+rand()*74-37;
      track.quadraticCurveTo(u,v,x,y);
      const length=Math.hypot(x-a,y-b);
      for(let j=0;j<length/19;j++){
        const f=rand(),k=1-f,d=(j%2?1:-1)*(98+rand()*38)/length;
        gravel.push([k*k*a+2*f*k*u+f*f*x-d*(y-b),k*k*b+2*f*k*v+f*f*y+d*(x-a)]);
      }
    }
  }
  for(const [width,tone] of [[308,"#2610281d"],[270,"#28152a36"],[248,"#d3925052"],[230,"#ffc78670"],[217,"#fdd796ba"],[208,grains]])stroke(c,track,width,tone);
  c.save();c.globalAlpha=.48;stroke(c,track,208,sandTile(c,true));c.restore();
  // Break up the sand lip with gravel, including around curved junctions.
  for(const [x,y] of gravel){
    const r=rand()*6+2;
    disc(c,x,y,r,"#29182755",r*.7);
    disc(c,x,y-2,r*.89,"#f0ca8e99",r*.52);
  }
  for(const camp of world.camps){
    const [x,y]=camp.center,i=camp.biome;
    c.save();c.translate(x,y);c.scale(...camp.size);
    const g=c.createRadialGradient(0,0,0,0,0,.68);
    g.addColorStop(0,sand[i]);g.addColorStop(.52,sand[i]+"f0");
    g.addColorStop(.78,sand[i]+"88");g.addColorStop(1,sand[i]+"00");
    disc(c,0,0,.68,g);c.restore();
    clearing(c,camp,rand);
    for(const [a,b] of camp.boundary){
      for(let n=0;n<3;n++)stone(c,a+rand()*40,b+rand()*30,6+rand()*9,i);
    }
  }
  for(let j=0;j<26000;j++){
    const x=rand()*w,y=rand()*h;
    disc(c,x,y,1+rand()*6,j%2?"#fff0c536":"#261b422c",1+rand()*3);
  }
  c.restore();
  // Ground-contact shadows stay fixed to the server's cover footprints.
  for(const [x,y,b,d] of walls){
    c.save();c.translate(x+b/2,y+d*.77);c.scale(b,d*.59);
    glow(c,0,0,.82,"#10081ac9");c.restore();
  }
  return image;
}

export function harborTerrain(c,g,visible,left,top,viewW,viewH){
  const {layout}=g,t=g.calm?0:g.time;
  let terrain=cache.get(layout);
  if(!terrain||terrain.packed!==packed()){
    // Full-resolution timber and rigging near spawn, lower resolution inland.
    const docks=layout[3].map(([x,y],i)=>{
      const image=canvas(1600,920),ctx=image.getContext("2d");
      const left=x-(x<layout[4][0]?570:1030),top=y-460;
      ctx.translate(-left,-top);base(ctx,layout,i);
      return {image,left,top};
    });
    terrain={island:bake(layout),docks,packed:packed(),...environment(layout)};cache.set(layout,terrain);
  }
  const [,,w,ports,[cx,cy],h,,world]=layout;
  if(!g.renderWorld?.(c,left,top,viewW,viewH,terrain.island))c.drawImage(terrain.island,0,0,w,h);
  floorArt(c,world.camps,visible,t);
  shoreArt(c,terrain.coast,visible,t);
  for(const {image,left,top} of terrain.docks){
    if(visible(left+800,top+460,840))c.drawImage(image,left,top);
  }
  if(g.arenaArt&&visible(cx,cy,1270)){
    c.save();c.translate(cx,cy);c.scale(.72,.72);c.translate(-DM_CENTER[0],-DM_CENTER[1]);
    c.drawImage(g.arenaArt,DM_X,0);
    paint(c,"captain-deck",...DM_CENTER,414);
    shipRig(c,t,g.sky);c.restore();
  }
  ports.forEach(([x,y],i)=>{
    if(!visible(x,y,660))return;
    const {color,chest:[a,b]}=world.bases[i];
    if(chest.naturalWidth)c.drawImage(chest,a-54,b-38,108,76);
    else{c.fillStyle="#e1ae51";c.fillRect(a-48,b-34,96,68)}
    const d=x<cx?1:-1;
    c.save();c.translate(x-452*d,y-107);c.scale(d,1);
    const wind=Math.sin(t*2+i)*13;
    c.fillStyle=color;c.strokeStyle="#fcd58a";c.lineWidth=3;
    c.beginPath();c.moveTo(0,-63);c.quadraticCurveTo(85,-88+wind,172,-58+wind);
    c.lineTo(142,-16);c.lineTo(161,33+wind);c.quadraticCurveTo(61,9+wind,0,26);c.closePath();c.fill();c.stroke();
    if(d<0)c.scale(-1,1);
    skull(c,d*69,-18,1.7);c.restore();
  });
  objectArt(c,terrain.objects,visible,t,g);
  for(const camp of world.camps){
    const [x,y]=camp.center;
    if(!visible(x,y,620))continue;
    const i=camp.biome;
    campStandard(c,...camp.boundary[1],i,t);
    if(camp.kind==="boss")campStandard(c,...camp.boundary[2],i,t);
    for(let j=0;j<24;j++){
      const a=j*2.4,phase=(t*.19+j*.37)%1;
      const u=x+Math.cos(a)*camp.size[0]*(.26+.16*Math.sin(j))+Math.sin(t+a)*12;
      const v=y+Math.sin(a)*camp.size[1]*.36+(i===3?1:-1)*phase*85;
      const r=3*Math.sin(phase*Math.PI);
      const tint=["#df88ff","#d5ff61","#ff9425","#d6fcff"][i];
      glow(c,u,v,3+5*r,tint+"7a");disc(c,u,v,r,"#fffbe4",i===2?r*2:r);
    }
  }
}
