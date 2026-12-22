import {oak,rose,gun,lantern,rope,mast,barrel} from "./shipyard.js";
import {skull} from "./pirate.js";
import {glow,wash} from "./scenery.js";
import {DM_CENTER,DM_X} from "./map.js";
import {shipRig} from "./flagship.js";

const tau=Math.PI*2;
const chest=new Image();
chest.src="img/harbor-treasure.png";
const land=["#603e76","#298059","#a03924","#83b6cd"];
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
function spire(c,x,y,size,color){
  c.save();c.translate(x,y);c.scale(size,size);
  glow(c,0,-38,76,color+"82");
  c.fillStyle=color;c.fill(new Path2D("M-21 -55L0 -93L21 -51L9 0H-10Z"));
  c.fillStyle="#fbffffc9";c.fill(new Path2D("M-21 -55L0 -93L-4 -46Z"));
  c.fillStyle="#42166783";c.fill(new Path2D("M-4 -46L21 -51L9 0H-10Z"));
  c.fillStyle="#f2ffff9e";c.fill(new Path2D("M-5 -46L0 -93L1 -48L-8 -3Z"));c.restore();
}
// Ruined shrines sit on solid terrain, never in the clearings themselves.
function shrine(c,i){
  c.fillStyle="#151223";c.beginPath();c.arc(0,-29,42,Math.PI,0);c.fillRect(-42,-29,84,38);c.fill();
  const color=["#c069ff","#28ffd5","#ff6f1a","#97eeff"][i];
  glow(c,0,-12,56,color+"ab");
  for(let j=0;j<9;j++){
    c.save();c.translate(0,-29);c.rotate((j-4)*Math.PI/9);
    c.fillStyle=wash(c,-65,-41,"#f2cd88","#776155","#493c49");
    c.fillRect(-9,-65,18,24);c.restore();
  }
  for(const d of [-1,1]){
    for(let j=0;j<3;j++){
      c.fillStyle=wash(c,j*15-36,j*15-20,"#c39d78","#504350");
      c.fillRect(54*d-13,j*15-36,26,14);
    }
    disc(c,d*54,-25,4,color);
  }
  disc(c,0,-82,8,color);glow(c,0,-82,20,color+"99");
}
function landmark(c,x,y,i,kind){
  c.save();c.translate(x,y);
  if(kind%4===1)shrine(c,i);
  else if(i===0){
    const tree=new Path2D("M0 10Q-15 -57 0 -105M-4 -41L-47 -72L-59 -106M-46 -72L-76 -78M-3 -58L32 -67L57 -110M27 -66L74 -58M-1 -85L-18 -118");
    c.lineCap="round";stroke(c,tree,17,"#21152f");stroke(c,tree,8,"#613856");
    for(const [u,v] of [[-60,-106],[0,-105],[57,-110],[-75,-78],[73,-57]]){
      disc(c,u,v,26,"#4f2275",17);disc(c,u-3,v-6,21,"#a84abe",12);glow(c,u,v,39,"#cc5fff52");
    }
    lantern(c,32,-35,true);
  }else if(i===1){
    for(let k=-1;k<=1;k++){c.save();c.rotate(k*.47);spire(c,0,0,k?.8:1.26,k?"#42fff1":"#d660ff");c.restore()}
  }else if(i===2){
    stone(c,0,-35,71,2);
    const crack=new Path2D("M-18 -61L-4 -43L-19 -19L15 -12L3 10");
    stroke(c,crack,12,"#f52b0b");stroke(c,crack,5,"#ffd345");glow(c,0,-34,96,"#ff581aa2");
  }else{
    for(let j=0;j<4;j++){
      c.save();c.translate(0,-26*j);c.scale(1-j*.16,1);
      c.fillStyle="#154355";c.fill(new Path2D("M-59 8L0 -64L59 8L0 1Z"));
      c.fillStyle="#dcfdff";c.fill(new Path2D("M-51 -2L0 -65L51 -2L26 -12L12 -7L0 -19L-24 -6Z"));c.restore();
    }
  }
  if(kind%3===0)frond(c,-35,13,i,.87);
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
  rose(c,x,y,122);
  for(const sign of [-1,1]){
    c.save();c.translate(x-150*d,y+sign*276);
    c.rotate(sign*Math.PI/2);gun(c,0,0,1);c.restore();
    lantern(c,x+150*d,y+sign*267);
    barrel(c,x-393*d,y+sign*180);
    rope(c,x-369*d,y+sign*275,190*d,16);
  }
  c.save();c.clip(bridge);
  for(let j=0;j<19;j++){
    const u=x+d*(324+36*j);
    c.fillStyle=wash(c,y-112,y+112,"#4e3025",j%2?"#a26a43":"#b27b45","#553529");
    c.fillRect(u,y-112,d*34,224);
    c.fillStyle="#ffdda84a";c.fillRect(u,y-112,d*3,224);
    for(const s of [-1,1]){
      disc(c,u+d*16,y+90*s,4,"#271b23");
      disc(c,u+d*15,y+89*s,2,"#f0d496");
    }
  }
  c.restore();
  for(const s of [-1,1]){
    const v=y+106*s;
    for(let j=0;j<=5;j++){
      const u=x+d*(326+j*130);
      if(j<5)rope(c,u,v,130*d,10*s);
      disc(c,u,v,16,"#472817");disc(c,u,v-4,12,"#ba8b52");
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
  const r=camp.kind==="boss"?216:126;
  for(let n=0;n<32;n++){
    c.rotate(tau/32);
    if(rand()<.16)continue;
    const p=new Path2D();p.arc(0,0,r,.01,.18);
    stroke(c,p,16,rock+"b3");stroke(c,p,11,"#efcc8d80");
    disc(c,r-14,12,n%4?2:4,"#ffe7a9");
    if(n%4===0){
      const gem=polygon([[r-8,0],[r+6,-10],[r+26,0],[r+6,10]]);
      c.fillStyle=rock;c.fill(gem);stroke(c,gem,3,"#f9ca80");
      disc(c,r+6,0,4,leaf[i]);
    }
  }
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
  stroke(c,island,195,"#f8cb8056");stroke(c,island,81,"#eccc87");
  for(let j=0;j<3500;j++){
    const x=rand()*w,y=rand()*h;
    disc(c,x,y,rand()*112,j%2?"#fff1c011":"#06163012",rand()*71);
  }
  // Low ground cover is painted before paths so all exits stay readable.
  for(let j=0;j<740;j++){
    const x=rand()*w,y=rand()*h,i=region(x,y);
    if(world.camps.some(({center:[u,v],size:[a,b]})=>Math.hypot((u-x)/a,(v-y)/b)<.56))continue;
    disc(c,x,y,97,"#081e2c29",70);
    for(let n=0;n<6;n++){
      const u=x+rand()*170-85,v=y+rand()*115-58;
      if(n===0)stone(c,u,v,24,i);
      else frond(c,u,v,i,.42+rand()*.83);
    }
  }
  const track=new Path2D();
  for(const route of world.routes){
    track.moveTo(...route[0]);
    for(let i=1;i<route.length;i++){
      const [x,y]=route[i],[a,b]=route[i-1];
      track.quadraticCurveTo((a+x)/2+rand()*74-37,(b+y)/2+rand()*74-37,x,y);
    }
  }
  for(const [width,tone] of [[273,"#2010223b"],[237,"#ffeab343"],[206,"#dcb37c"],[180,"#ffe0a15e"]])stroke(c,track,width,tone);
  for(const camp of world.camps){
    const [x,y]=camp.center,i=camp.biome,p=polygon(camp.boundary);
    const g=c.createRadialGradient(x,y,45,x,y,camp.size[0]*.63);
    g.addColorStop(0,sand[i]);g.addColorStop(.68,sand[i]+"ec");g.addColorStop(1,sand[i]+"36");
    stroke(c,p,116,sand[i]+"57");c.fillStyle=g;c.fill(p);
    c.save();c.clip(p);
    clearing(c,camp,rand);
    for(let j=0;j<90;j++){
      const u=x+(rand()-.5)*camp.size[0],v=y+(rand()-.5)*camp.size[1];
      disc(c,u,v,16+rand()*32,j%2?"#fff1c414":"#3325480a",13+rand()*15);
    }
    c.restore();
    c.save();c.translate(x,y);c.globalAlpha=.35;
    if(camp.kind==="small"||camp.kind==="medium"){
      c.strokeStyle="#45293988";c.lineWidth=7;
      c.beginPath();c.arc(0,0,85,0,tau);c.stroke();
      c.strokeStyle="#fff6c6";c.lineWidth=3;c.stroke();
      c.rotate(i*Math.PI/4);
      for(let j=0;j<4;j++){
        c.rotate(Math.PI/2);
        c.fillStyle="#593752";c.fill(polygon([[0,-108],[14,-41],[0,-21],[-14,-41]]));
      }
      skull(c,0,0,1.5);
    }
    if(camp.kind==="boss"){
      for(let j=0;j<15;j++){
        c.rotate(tau/15);c.fillStyle="#2e1729";c.fillRect(-53,-330,105,43);
        c.fillStyle="#ffe398";c.fillRect(-49,-326,98,6);
      }
    }
    if(camp.kind==="contested")rose(c,0,0,209);
    else if(camp.kind==="elite"){
      for(let j=-4;j<=4;j++)for(let k=-3;k<=3;k++){
        if(rand()<.38)continue;
        c.fillStyle="#43394755";c.fillRect(j*76-36,k*72-35,70,66);
      }
    }
    c.restore();
    for(let j=0;j<8;j++){
      const [a,b]=camp.boundary[j];
      if(j%2===0)frond(c,a,b,i,.84);
      else for(let n=0;n<3;n++)stone(c,a+rand()*46,b+rand()*38,12+rand()*15,i);
    }
  }
  for(let j=0;j<42000;j++){
    const x=rand()*w,y=rand()*h;
    disc(c,x,y,2+rand()*11,j%2?"#fff0c541":"#261b422c",2+rand()*4);
  }
  for(const ring of [floor[0],world.basin]){
    for(let j=0;j<ring.length;j++){
      const [x,y]=ring[j],[a,b]=ring[(j+1)%ring.length],n=Math.ceil(Math.hypot(x-a,y-b)/44);
      for(let k=0;k<n;k++){
        const u=x+(a-x)*k/n,v=y+(b-y)*k/n,i=region(u,v);
        stone(c,u,v,24+rand()*34,i);
        if(k%3===0)frond(c,u+24,v+16,i,1.3);
      }
    }
  }
  c.restore();

  for(const [j,[x,y,b,d]] of walls.entries()){
    if(world.bases.some(q=>q.chest[0]===x+b/2&&q.chest[1]===y+d/2))continue;
    const i=region(x,y);
    c.fillStyle="#11142482";c.beginPath();c.roundRect(x-4,y,b+9,d+13,22);c.fill();
    c.fillStyle="#392e3c";c.fillRect(x,y,b,d);
    for(let m=0;m<3;m++)for(let n=0;n<3;n++)stone(c,x+b*(m+.5)/3,y+d*(n+.5)/3,Math.max(b,d)*.22,i);
    landmark(c,x+b/2,y+d*.64,i,j);
    frond(c,x+b*.8,y+d*.85,i,1);
  }
  return image;
}

export function harborTerrain(c,g){
  const {layout}=g,t=g.calm?0:g.time;
  let terrain=cache.get(layout);
  if(!terrain){
    // Full-resolution timber and rigging near spawn, lower resolution inland.
    const docks=layout[3].map(([x,y],i)=>{
      const image=canvas(1600,920),ctx=image.getContext("2d");
      const left=x-(x<layout[4][0]?570:1030),top=y-460;
      ctx.translate(-left,-top);base(ctx,layout,i);
      return {image,left,top};
    });
    terrain={island:bake(layout),docks};cache.set(layout,terrain);
  }
  const [,,w,ports,[cx,cy],h,,world]=layout;
  c.drawImage(terrain.island,0,0,w,h);
  for(const {image,left,top} of terrain.docks)c.drawImage(image,left,top);
  if(g.arenaArt){
    c.save();c.translate(cx,cy);c.scale(.72,.72);c.translate(-DM_CENTER[0],-DM_CENTER[1]);
    c.drawImage(g.arenaArt,DM_X,0);shipRig(c,t,g.sky);c.restore();
  }
  ports.forEach(([x,y],i)=>{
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
  for(const camp of world.camps){
    const [x,y]=camp.center;
    if(g.player&&g.phaseName!=="ready"&&Math.hypot(x-g.player.x,y-g.player.y)>1600)continue;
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
