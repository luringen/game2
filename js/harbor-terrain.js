import {finishDeck} from "./tide.js";
import {drawTimber,deckFloor,deckCover,drawPennant} from "./draw.js";
import {drawCargo,skull} from "./pirate.js";
import {railSection,mast,standard,oak,platform,rose,barrel,gun,lantern,rope} from "./shipyard.js";
import {glow,wash} from "./scenery.js";

// Geometry comes from the same polygons as movement. Cache only individual
// pieces of scenery, leaving open water, light, cloth and ships independent.
const tau=Math.PI*2,ink="#0a141c",brass="#d6a25f";
const flags=["#bd3145","#2873b9","#9741bd","#e89a1c"];
const colors=["#9a2c39","#205987","#6c3686","#bb721b"];
const anchors=[[768,75],[94,487],[1442,487],[768,947]];
const scenes=new WeakMap();
function patch(w,h,paint){
  const el=document.createElement("canvas");
  el.width=Math.ceil(w);el.height=Math.ceil(h);
  paint(el.getContext("2d"));
  return el;
}
function ellipse(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
}
function trim(c,path,...layers){
  c.lineJoin="round";
  for(const [w,color] of layers){
    c.lineWidth=w;c.strokeStyle=color;c.stroke(path);
  }
}
function pattern(c,img,k,angle=0){
  const p=c.createPattern(img,"repeat");
  const m=new DOMMatrix();
  p.setTransform(m.rotate(angle).scale(1/k));
  return p;
}
function cache(path,bounds,k,paint){
  const [x,y,w,h]=bounds;
  const image=patch(w*k,h*k,c=>{
    c.scale(k,k);c.translate(-x,-y);
    paint(c,path);
  });
  return {x,y,w,h,image};
}
function ship(c,p,index,wood,k){
  const [x,y]=anchors[index];
  c.fillStyle="#071317";c.save();c.translate(0,9);c.fill(p);
  trim(c,p,[13,"#001e24a0"],[8,"#301c1c"],[3,brass]);c.restore();
  trim(c,p,[11,ink],[8,brass],[6,"#4e3025"]);
  c.fillStyle=wood;c.fill(p);
  c.save();c.clip(p);
  trim(c,p,[28,"#08142176"],[14,ink],[11,colors[index]],[5,"#391e1b"],[2,brass]);
  glow(c,x,y,170,"#ffab5540");c.restore();
  c.save();c.translate(x,y);
  if(index===1||index===2)c.rotate(Math.PI/2);
  if(index===1||index===3)c.rotate(Math.PI);
  rose(c,0,0,28);
  for(let i=-5;i<6;i++){
    const u=i*26;
    ellipse(c,u,-36,3.8,3,ink);ellipse(c,u,-37,2.4,2,brass);
    if(i===5)continue;
    c.save();c.translate(u,-36);c.scale(1/k,1/k);rope(c,0,0,26*k,17);c.restore();
  }
  for(const d of [-1,1]){
    c.save();c.translate(85*d,-5);
    c.fillStyle=ink;c.fillRect(-18,-16,36,32);
    for(let i=-15;i<=15;i+=5){
      c.fillStyle="#896341";c.fillRect(i,-15,2,31);c.fillRect(-16,i,32,1);
    }
    c.restore();
    c.save();c.scale(1/k,1/k);
    gun(c,d*113*k,31*k,d);barrel(c,134*d*k,-11*k);barrel(c,152*d*k,6*k);
    c.restore();
  }
  c.restore();
  for(const d of [-1,1]){
    const vertical=index===1||index===2;
    const ax=x+(vertical?(index===1?-31:28):d*62);
    const ay=y+(vertical?d*73:(index===0?-38:35));
    glow(c,ax,ay,58,"#ff941680");
    c.save();c.translate(ax,ay);c.scale(1/k,1/k);lantern(c,0,0);c.restore();
  }
}
function flag(c,x,y,i,t){
  c.save();c.translate(x,y);
  c.fillStyle="#36231b";c.fillRect(-2,-49,4,50);
  c.fillStyle=brass;c.fillRect(-1,-49,1,50);ellipse(c,0,-49,3,3,brass);
  for(let n=0;n<40;n++){
    const f=t*3-n*.14+i;
    c.fillStyle=flags[i];c.fillRect(n,-46+Math.sin(f)*3,1.3,23);
    c.fillStyle="rgba(20,8,31,"+(.2+.18*Math.cos(f))+")";
    c.fillRect(n,-46+Math.sin(f)*3,1.3,23);
  }
  rose(c,18,-34+Math.sin(t*3-2.5+i)*3,9);c.restore();
}
function makeScene(layout,hulls){
  const [floor,walls,size,,,height,platforms]=layout,k=size/1536;
  const paths=floor.map(poly=>{
    const p=new Path2D();
    for(const [x,y] of poly)p.lineTo(x/k,y/k);
    p.closePath();return p;
  });
  const deck=paths[8];
  const wood=patch(1728,1296,c=>oak(c,1728,1296));
  const ships=hulls.map((p,i)=>{
    const [x,y]=anchors[i],vertical=i===1||i===2;
    const w=vertical?85:198,h=vertical?188:78;
    return cache(p,[x-w,y-h,w*2,h*2],k,(c,path)=>
      ship(c,path,i,pattern(c,wood,k,vertical?90:0),k));
  });
  // Older running servers still send the original, wider rail positions.
  const rail=walls[walls.length-platforms.length*6];
  const wide=rail[3]>160;
  const stage=patch(wide?652:284,wide?911:340,c=>{
    if(wide){c.translate(38,225);c.scale(2.4,2.85)}
    else c.translate(20,90);
    platform(c,{x:0,y:0,w:wide?240:244,h:160},drawTimber);
  });
  const miniature=patch(768,512,c=>{
    c.scale(.5,.5);
    c.fillStyle="#59483b";c.fill(deck);trim(c,deck,[5,brass]);
    rose(c,768,480,155);
    for(let i=0;i<4;i++){
      c.fillStyle=flags[i];c.fill(hulls[i]);c.fill(paths[i+4]);
    }
    c.fillStyle="#120f12";
    for(const [x,y,w,h] of walls)c.fillRect(x/k,y/k,w/k,h/k);
  });
  // Paint the entire continuous deck once, just as buildRoomCanvas does.
  // Limit the backing surface to 4096 pixels on mobile GPUs.
  const scale=Math.min(1,4096/size);
  const surface=patch(size*scale,height*scale,c=>{
    c.scale(scale,scale);
    const outlinePath=new Path2D();
    outlinePath.addPath(deck,new DOMMatrix().scale(k));c.clip(outlinePath);
    deckFloor(c,size,height,[
      [2304,626,"THE QUARTERDECK","#f3bd72"],[793,963,"THE CARGO HOLD","#d39561"],
      [3820,966,"THE GUN DECK","#ff9752"],[2304,1740,"THE MAIN DECK","#7bd8c2"],
      [2304,2460,"THE BOW","#5adffc"],[3680,2180,"THE CURSED DECK","#b585ff"]
    ]);
    rose(c,2304,1440,164);
    for(const y of [875,2060])rose(c,2304,y,82);
    const outline=floor[8];
    outline.forEach(([x,y],i)=>{
      const [u,v]=outline[(i+1)%outline.length];
      c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));c.scale(1,-1);
      railSection(c,Math.hypot(u-x,v-y));c.restore();
    });
    for(const y of [340,2700])for(const x of [690,1084,1478,3130,3524,3918]){
      const d=x<size/2?1:-1;
      gun(c,x,y,d);barrel(c,x-d*80,y+9);
    }
    for(const x of [540,4068])for(const y of [500,2320]){
      mast(c,x,y);barrel(c,x-79,y+36);barrel(c,x-38,y+62);
    }
  });
  finishDeck(surface,"dm");
  const lightMask=new Path2D();
  lightMask.addPath(deck,new DOMMatrix().scale(k));
  return {lightMask,surface,paths,wood,ships,miniature,k,stage,wide,platforms};
}
function canopy(c,x,y,width,color,t){
  c.save();c.translate(x,y);
  const a=Math.sin(t*2+x)*2;
  for(let i=0;i<2;i++){
    c.save();c.translate(i*width/2,0);
    const w=width/2;
    const cloth=new Path2D();
    cloth.moveTo(0,0);cloth.quadraticCurveTo(w/2,12+a,w,0);
    cloth.quadraticCurveTo(w/2,42+a,0,0);
    c.fillStyle=wash(c,0,22,color,"#131c29");c.fill(cloth);
    trim(c,cloth,[1,"#e3b46d"]);
    ellipse(c,0,0,3,3,brass);c.restore();
  }
  ellipse(c,width,0,3,3,brass);c.restore();
}
export function harborTerrain(c,layout,hulls,lamps,t,depart=-1,distance=0,mini=false){
  if(!scenes.has(layout))scenes.set(layout,makeScene(layout,hulls));
  const {lightMask,surface,paths,wood,ships,miniature,k,stage,wide,platforms}=scenes.get(layout);
  if(mini){c.drawImage(miniature,0,0,layout[2],layout[5]);return}
  c.save();
  const m=c.getTransform(),w=c.canvas.width,h=c.canvas.height;
  const visible=(x,y,r=70)=> (x-r)*m.a+m.e<w&&(y-r)*m.d+m.f<h&&(x+r)*m.a+m.e>0&&(y+r)*m.d+m.f>0;
  c.save();c.scale(1/k,1/k);
  c.drawImage(surface,0,0,layout[2],layout[5]);
  for(const [x,y] of platforms)if(visible(x/k,y/k,210)){
    c.drawImage(stage,x-(wide?38:20),y-(wide?225:90));
    c.save();c.translate(x,y);if(wide)c.scale(2.4,2.85);
    for(const side of ["top","bottom"])drawPennant(c,{x:0,y:0,w:wide?240:244,h:160,kind:"deck"},t,false,side);
    c.restore();
  }
  const walls=layout[1];
  for(let i=0;i<walls.length-platforms.length*6;i++){
    const [x,y,w,h]=walls[i];
    if(!visible(x/k,y/k,120))continue;
    const b={x,y,w,h};
    if(w===h)drawCargo(c,b,90);
    else deckCover(c,b);
  }
  for(const x of [540,4068])for(const y of [500,2320]){
    if(visible(x/k,y/k,120))standard(c,x,y,t,skull);
  }
  c.restore();
  for(let i=0;i<4;i++){
    const [x,y]=anchors[i],d=i===depart?distance:Math.sin(t*1.6+i);
    if(!visible(x,y,350))continue;
    c.save();c.translate([0,-1,1,0][i]*d,[-1,0,0,1][i]*d);
    const piece=ships[i];c.drawImage(piece.image,piece.x,piece.y,piece.w,piece.h);
    const vertical=i===1||i===2;
    c.save();c.translate(x,y);c.rotate([0,-Math.PI/2,Math.PI/2,Math.PI][i]);
    canopy(c,-88,-42,176,flags[i],t);c.restore();
    flag(c,x+(vertical?0:-6),y+(vertical?-88:i===0?-12:32),i,t);
    c.restore();
    if(i!==depart){
      const p=paths[4+i];
      c.fillStyle=pattern(c,wood,k,vertical?90:0);c.fill(p);
      trim(c,p,[2,brass]);
    }
  }
  for(const [x,y] of lamps)if(visible(x,y)){
    glow(c,x,y,68+Math.sin(t*5+x)*5,"#ffad318f");
    c.save();c.translate(x,y-5);c.scale(1/k,1/k);lantern(c,0,0);c.restore();
  }
  c.restore();
  return lightMask;
}
