import {deckOutline,WORLD_W,DM_EDGE,DM_H} from "./map.js";
import {gun,barrel,railSection,rope,lantern,mast,standard} from "./shipyard.js";
import {wash,glow} from "./scenery.js";

export const hullPath=new Path2D();
for(const [x,y] of deckOutline)hullPath.lineTo(x,y);
hullPath.closePath();
const center=WORLD_W/2;
const lamps=[];
const sides=deckOutline.map(([x,y],i)=>{
  const [u,v]=deckOutline[(i+1)%deckOutline.length];
  const length=Math.hypot(u-x,v-y),angle=Math.atan2(v-y,u-x);
  const count=Math.ceil(length/345);
  for(let j=0;j<count;j++){
    const t=(j+.5)/count;
    lamps.push([x+(u-x)*t+18*Math.sin(angle),y+(v-y)*t-18*Math.cos(angle)]);
  }
  return {x,y,length,angle};
});
function stroke(c,path,width,color){
  c.lineWidth=width;c.strokeStyle=color;c.stroke(path);
}
function pennant(c,x,d){
  c.save();c.translate(x,45);c.scale(d,1);
  // Folded oxblood canvas hung along the transom.
  for(let i=0;i<5;i++){
    const p=new Path2D();
    p.moveTo(0,-29);p.quadraticCurveTo(168,55-i*10,336,-29);
    p.lineTo(336,-36);p.quadraticCurveTo(168,34-i*10,0,-36);
    c.fillStyle=wash(c,-36,12,"#431326","#b73b36","#4c1823");c.fill(p);
    stroke(c,p,1.3,i?"#ef825a":"#ffcb71");
  }
  rope(c,0,-34,336,12);c.restore();
}
function wheel(c){
  c.save();c.translate(center,103);
  c.shadowBlur=14;c.shadowColor="#000";c.shadowOffsetY=9;
  for(const [r,w,col] of [[57,19,"#321a14"],[57,13,"#965328"],[63,2,"#f7ca78"],[51,2,"#eab15b"]]){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=w;c.stroke();
    c.shadowBlur=c.shadowOffsetY=0;
  }
  for(let i=0;i<10;i++){
    c.rotate(Math.PI/5);
    c.fillStyle="#301919";c.fillRect(-6,0,12,83);
    c.fillStyle="#b86e34";c.fillRect(-4,0,8,82);
    c.fillStyle="#ffcc72";c.fillRect(-4,0,2,82);
    for(const y of [28,54,76])c.fillRect(-7,y,14,5);
  }
  for(const [r,col] of [[22,"#41251a"],[18,"#ffd383"],[12,"#183743"],[6,"#a4ffef"]]){
    c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
  }
  c.restore();
}
function forecastle(c){
  c.save();c.clip(hullPath);
  // The curved stair lips point into the two platform lanes. All treads are open.
  for(const [base,d] of [[566,-1],[2350,1]]){
    c.save();c.translate(center,base);c.scale(1,d);
    c.fillStyle=wash(c,-65,600,"#00000000","#130c0c88","#a76c2220");
    c.fillRect(-1100,-65,2200,800);
    for(let i=0;i<5;i++){
      const y=i*12;
      const tread=new Path2D();
      tread.moveTo(-1100,y-54);
      for(const h of [-650,650]){
        tread.lineTo(h-220,y-54);
        tread.quadraticCurveTo(h,y+36,h+220,y-54);
      }
      tread.lineTo(1100,y-54);
      c.translate(0,12);
      stroke(c,tread,15,"#110f13");stroke(c,tread,10,"#805133");
      c.translate(0,-4);stroke(c,tread,2,i===0||i===4?"#f3bf72":"#bc8853");
      c.translate(0,-8);
    }
    c.restore();
  }
  c.translate(center,2690);
  c.globalAlpha=.68;
  const anchor=new Path2D("M0 -64V108 M-53 -37H53 M-108 30Q-99 86 0 109Q99 86 108 30 M-126 54L-108 30L-77 56 M126 54L108 30L77 56");
  anchor.moveTo(22,-86);anchor.arc(0,-86,22,0,Math.PI*2);
  stroke(c,anchor,16,"#152325");stroke(c,anchor,10,"#ad813c");stroke(c,anchor,3,"#ffe2a1");
  for(let i=0;i<64;i++){
    c.rotate(Math.PI/32);c.fillStyle="#daba79";c.fillRect(-1,138,2,i%4?5:13);
  }
  c.restore();
}
export function flagship(c,skull){
  c.save();c.lineJoin="round";
  forecastle(c);
  c.save();c.clip(hullPath);
  for(const [w,color] of [[175,"#04101b22"],[110,"#04101b35"],[54,"#08101771"],[13,"#916139"]])stroke(c,hullPath,w,color);
  c.restore();
  // Place fittings on the seaward side of the collision line.
  c.save();
  const outside=new Path2D();outside.rect(0,0,WORLD_W,DM_H);outside.addPath(hullPath);
  c.clip(outside,"evenodd");
  for(const [w,color] of [[94,"#040e16"],[84,"#68402d"],[77,"#271919"],[70,"#a98051"]])stroke(c,hullPath,w,color);
  c.restore();
  for(const {x,y,angle,length} of sides){
    c.save();c.translate(x,y);c.rotate(angle);c.translate(-3,-40);
    railSection(c,length+6);c.restore();
  }
  for(const [x,y] of lamps){glow(c,x,y,140,"#ff92185a");lantern(c,x,y)}
  for(const d of [-1,1]){
    pennant(c,center+d*125,d);
    const x=center+d*(center-DM_EDGE+14);
    for(const y of [644,1010,1270,1620,1880,2220])gun(c,x,y,d);
    for(const y of [830,1450,2060])mast(c,x,y);
    for(const y of [578,1190,1710,2270])barrel(c,x,y);
    // Quarter galleries and paired bow guns follow the rake of the rail.
    for(const [dx,y,a] of [[681,103,-1.23],[875,231,-.85],[837,2630,.75],[551,2868,.98]]){
      c.save();c.translate(center+d*dx,y);c.rotate(d*a);gun(c,0,0,d);c.restore();
    }
    c.save();c.translate(center+d*113,3081);c.rotate(-d*.374);
    rope(c,0,0,d*276,-29);rope(c,0,0,d*276,-13);c.restore();
  }
  // Gilded beakhead, entirely flush with the deck at the tip.
  c.save();c.translate(center,DM_H-66);
  const crest=new Path2D("M-161 34 Q-81 19 -44 -46 L0 -76 L44 -46 Q81 19 161 34 L0 60 Z");
  c.fillStyle=wash(c,-74,60,"#561319","#9c3327","#2c1517");c.fill(crest);
  stroke(c,crest,11,"#361c10");stroke(c,crest,5,"#f4bb50");
  for(const [r,color] of [[48,"#c68b38"],[43,"#1b1821"]]){
    c.fillStyle=color;c.beginPath();c.arc(0,-8,r,0,Math.PI*2);c.fill();
  }
  skull(c,0,-8,1.9);c.restore();
  wheel(c);c.restore();
}
export function shipLife(c,t,skull){
  for(const d of [-1,1]){
    const x=center+d*(center-DM_EDGE+14);
    for(const y of [830,1450,2060])standard(c,x,y,t,skull);
  }
  c.save();c.globalCompositeOperation="lighter";
  for(const [x,y] of lamps)glow(c,x,y,97+7*Math.sin(t*5+x),"#ff9b2448");
  c.restore();
}
export function wake(c,t){
  c.save();c.lineCap="round";
  for(const {x,y,length,angle} of sides){
    c.save();c.translate(x,y);c.rotate(angle);
    for(let i=0;i<3;i++){
      c.setLineDash([17+i*4,11,45,9+i*3]);c.lineDashOffset=-t*(30+i*7);
      c.beginPath();
      for(let a=0;a<length;a+=12)c.lineTo(a,-50-i*9+4*Math.sin(a*.05+t*2+i));
      c.lineWidth=4-i;c.strokeStyle=["#adfff642","#58ffff23","#9fffe520"][i];c.stroke();
    }
    c.restore();
  }
  c.restore();
}
