import {deckOutline,WORLD_W,DM_EDGE,DM_W,DM_X,outerX,DM_SCREEN_X} from "./map.js";
import {gun,metal,stud,railSection,rope,lantern,mast} from "./shipyard.js";
import {wash,glow} from "./scenery.js";

const localHull=new Path2D();
for(const [x,y] of deckOutline)localHull.lineTo(x,y);
localHull.closePath();
export const hullPath=new Path2D();
hullPath.addPath(localHull,new DOMMatrix([0,-1,1,0,0,WORLD_W]));
export function shipAxes(c){
  c.transform(0,-1,1,0,0,WORLD_W);
}
const center=WORLD_W/2;
const lamps=[];
export {lamps as railLights};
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
const gold="#e9be72",ink="#041515";
function disk(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
}
export function kraken(c,x,y){
  c.save();c.translate(x,y);c.rotate(Math.PI/2);
  const brass=wash(c,-108,108,"#553719","#f6d692","#ab6c31","#ffe4a0","#866332");
  // Gold thread on the rug itself, without a separate medallion or bevel.
  glow(c,0,0,135,"#ffb76612");
  c.lineCap="round";
  const arms=["M15 -15 C58 0 52 -57 72 -38 C85 -22 60 -22 65 -34",
    "M18 -6 C44 29 73 -15 82 7 C87 24 65 24 71 12",
    "M12 -3 C10 40 77 17 61 48 C55 60 33 47 49 40",
    "M4 -2 C-6 28 41 59 22 73 C6 83 1 61 15 62"];
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    for(const a of arms){
      const p=new Path2D(a);stroke(c,p,13,ink);stroke(c,p,8,brass);stroke(c,p,2,"#ffe7aa");
    }
    c.restore();
  }
  c.fillStyle=brass;c.fill(new Path2D("M0 -77 C-56 -76 -24 -34 -27 -14 Q0 16 27 -14 C24 -34 56 -76 0 -77"));
  for(const d of [-1,1]){disk(c,d*15,-18,6,ink);disk(c,d*15,-18,3,"#ffd47d")}
  c.restore();
}

// Small local canvases keep costly rope, brass, carving and cloth work off the frame loop.
const cache=new Map();
function sprite(key,w,h,paint){
  if(!cache.has(key)){
    const a=document.createElement("canvas");a.width=w;a.height=h;paint(a.getContext("2d"));cache.set(key,a);
  }
  return cache.get(key);
}
function line(c,x,y,u,v){
  c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));rope(c,0,0,Math.hypot(u-x,v-y),0);c.restore();
}
function yard(c){
  c.translate(600,280);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    line(c,16,-242,520,-191);
    for(const x of [442,515])line(c,x,-185,x+58,0);
    for(let i=1;i<9;i++)line(c,442+i*6,-185+i*20,516+i*6,-185+i*20);
    c.fillStyle=wash(c,-205,-172,"#140e11","#bc905f","#583724","#1a1516");
    c.fillRect(0,-205,527,33);
    for(const x of [40,168,296,424,515]){
      c.fillStyle=metal(c,x-11,22);c.fillRect(x-11,-211,22,44);
      stud(c,x,-190);
    }
    line(c,87,-173,87,-101);lantern(c,87,-89);
    c.restore();
  }
  c.scale(1.33,1.35);mast(c,0,0,true);
  for(const y of [-177,-115,-56,-19]){
    c.fillStyle=metal(c,-37,74);c.fillRect(-37,y,74,14);
    for(const x of [-27,-8,9,27])stud(c,x,y+7);
  }
}
export function canvasFold(c){
  c.translate(9,8);
  for(let i=0;i<6;i++){
    const p=new Path2D();p.moveTo(0,0);p.lineTo(128,0);
    p.quadraticCurveTo(89-i*9,162-i*22,0,0);
    c.fillStyle=wash(c,0,82-i*11,"#130824","#44205f","#8751a3","#38124f","#160b26");
    c.fill(p);stroke(c,p,1.7,i?"#d8b8ff88":gold);
  }
  for(const x of [0,128])for(let i=-1;i<=1;i++)line(c,x+i*4,0,x+i*4,19);
}
function ensign(c){
  const cloth=new Path2D("M0 0 H235 L231 97 L211 145 L228 127 L234 238 L199 212 L214 269 L162 251 L136 285 L112 257 L53 282 L72 245 L25 272 L39 221 L0 250Z");
  c.clip(cloth);c.fillStyle=metal(c,0,235,true);
  c.fillRect(0,0,235,290);c.fillStyle="#001819d9";c.fillRect(0,0,235,290);
  stroke(c,cloth,8,"#ab8b4e");
  for(let i=0;i<5;i++){
    const x=i*48;
    c.fillStyle=wash(c,0,281,"#00000000","#043b2f80","#11242514");
    const fold=new Path2D();fold.moveTo(x,0);fold.bezierCurveTo(x+52,105,x-36,173,x+5,285);
    fold.lineTo(x+29,285);fold.bezierCurveTo(x-15,182,x+65,62,x,0);
    c.fill(fold);stroke(c,fold,2,"#86cfbd33");
  }
  c.translate(117,134);c.rotate(-Math.PI/2);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    c.fillStyle="#e1cf9f";c.fill(new Path2D("M-65 74 Q33 13 83 -7 Q60 15 -61 83Z"));
    stroke(c,new Path2D("M-46 79L-64 56 M-55 68L-79 84"),7,gold);c.restore();
  }
  face(c);
}
function face(c){
  c.fillStyle=wash(c,-65,38,"#ffefbf","#bb8842","#fff4bd","#976329");
  const head=new Path2D("M-33 10 C-85 -85 85 -85 33 10 L21 16 L18 37 H-18 L-21 16Z");
  stroke(c,head,7,ink);c.fill(head);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    c.fillStyle=ink;c.fill(new Path2D("M4 -11 Q20 -19 32 -23 Q38 -4 23 4 Q5 8 4 -11"));
    c.fillStyle="#64402b";c.fill(new Path2D("M37 -4 L20 12 L20 22 L41 3Z M4 -17 L29 -31 L7 -24Z"));
    glow(c,17,-7,14,"#ffab4384");disk(c,17,-7,3,"#ffcf69");
    c.restore();
    for(let i=1;i<=2;i++){c.fillStyle=ink;c.fillRect(i*d*7,23,2,15)}
  }
  c.fillStyle=ink;c.fill(new Path2D("M0 2L-6 15H6Z"));
}
function prow(c){
  c.translate(300,16);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    line(c,10,264,180,-12);
    for(let j=0;j<10;j++){
      c.save();c.translate(20,j*7);c.rotate(j*.104-.25);c.scale(1-j*.051,1);
      const feather=new Path2D("M0 0 Q98 35 218 -6 Q161 68 0 36Z");
      stroke(c,feather,7,ink);c.fillStyle=wash(c,0,48,"#633f21","#ffd885","#815022","#332117");c.fill(feather);
      stroke(c,new Path2D("M12 19 Q120 39 194 9"),2,gold);
      for(let k=0;k<8;k++){
        const x=52+k*14;
        stroke(c,new Path2D("M"+x+" 26 l14 -9"),2,"#462b1f8a");
      }c.restore();
    }
    c.restore();
  }
  c.fillStyle=metal(c,-22,44);c.fill(new Path2D("M-22 60H22L11 275L0 315L-11 275Z"));
  for(let i=0;i<5;i++){c.fillStyle=metal(c,-22,44,true);c.fillRect(-22+i*2,131+i*33,44-i*4,11)}
  c.translate(0,68);c.scale(1.45,1.45);c.rotate(Math.PI/2);face(c);
}
export function hookWall(c,{cx,cy,angle,local}){
  const {x,y,w,h}=local;
  c.save();c.translate(cx,cy);c.rotate(angle);c.translate(x,y);
  c.shadowBlur=8;c.shadowOffsetY=5;c.shadowColor="#0d061ddd";
  c.fillStyle=wash(c,0,h,"#ad794c","#5b3826","#3b231d","#21141a","#100c10");
  c.beginPath();c.roundRect(0,0,w,h,4);c.fill();
  c.shadowColor="transparent";c.lineWidth=2;c.strokeStyle=ink;c.stroke();
  for(let i=0;i<8;i++){
    c.fillStyle=i%2?"#f6ce8f48":"#13081099";c.fillRect(6+i*18,3+i*2,44,1);
  }
  for(const u of [10,w-10]){
    c.fillStyle=metal(c,u-8,16,true);c.fillRect(u-8,0,16,h);
    for(const z of [-6,5]){c.fillStyle=gold;c.fillRect(u+z,1,1,h-2)}
    for(const v of [5,h-5])stud(c,u,v);
  }
  for(const u of [w/4,3*w/4]){
    disk(c,u,h/2,10,ink);disk(c,u,h/2,8,metal(c,u-8,16));disk(c,u,h/2,5,ink);
  }
  c.fillStyle=metal(c,w/2-6,12,true);c.fillRect(w/2-6,0,12,h);stud(c,w/2,h/2);
  c.restore();
}
export function flagship(c,displays=false){
  c.save();c.lineJoin="round";


  c.save();c.clip(localHull);
  for(const [w,color] of [[175,"#04101b22"],[110,"#04101b35"],[54,"#08101771"],[13,"#916139"]])stroke(c,localHull,w,color);
  c.restore();
  // Place fittings on the seaward side of the collision line.
  c.save();
  const outside=new Path2D();outside.rect(0,DM_X,WORLD_W,DM_W);outside.addPath(localHull);
  c.clip(outside,"evenodd");
  for(const [w,color] of [[94,"#040e16"],[84,"#68402d"],[77,"#271919"],[70,"#a98051"]])stroke(c,localHull,w,color);
  c.restore();
  for(const {x,y,angle,length} of sides){
    c.save();c.translate(x,y);c.rotate(angle);c.translate(-3,-40);
    railSection(c,length+6);c.restore();
  }
  if(displays){
    // Blue steel and rubbed brass replace the flat ochre outer strake.
    c.save();c.clip(outside,"evenodd");
    for(const [w,color] of [[81,"#b28148"],[77,"#151425"],[70,"#37414a"],[64,"#0f1b29"],
      [54,"#172337"],[29,"#72503d"],[22,"#d1a569"],[19,"#141420"]])stroke(c,localHull,w,color);
    for(const {x,y,angle,length} of sides){
      c.save();c.translate(x,y);c.rotate(angle);
      const n=Math.ceil(length/92);
      for(let j=0;j<n;j++){
        const a=(j+.5)*length/n;
        c.fillStyle=metal(c,a-9,18);c.fillRect(a-9,10,18,31);
        c.fillStyle="#101023";c.fillRect(a-6,13,12,24);
        stud(c,a,25);
      }
      c.restore();
    }
    c.restore();
  }
  for(const [x,y] of lamps){
    c.save();c.clip(localHull);c.translate(x,y);
    for(let i=-6;i<=6;i++){
      c.save();c.translate(0,i*10);c.scale(1,.035);
      glow(c,0,0,144-12*Math.abs(i),"#ffd48c30");c.restore();
    }
    c.restore();glow(c,x,y,165,"#ff99254a");lantern(c,x,y);
  }
  for(const d of [-1,1]){
    const x=center+d*(center-DM_EDGE+14);
    // Keep the entire barrel and both wheels clear of the display frames.
    for(const y of displays?[436,1080,1240,1560,1720,2408]:[610,945,1200,1640,1900,2180].map(outerX)){
      c.save();c.translate(x,y);c.scale(1.16,1.16);gun(c,0,0,d);
      for(const z of [-17,17]){disk(c,0,z,9,metal(c,-9,18));stud(c,0,z)}
      c.restore();
    }
    // Quarter galleries and paired bow guns follow the rake of the rail.
    for(const [dx,y,a] of [[689,-74,-.93],[889,179,-.43],[860,2740,.84],[572,2905,1.16]]){
      c.save();c.translate(center+d*dx,y);c.rotate(d*a);gun(c,0,0,d);c.restore();
    }
    c.save();c.translate(center+d*140,DM_X+DM_W-40);c.rotate(-d*.23);
    rope(c,0,0,d*276,-29);rope(c,0,0,d*276,-13);c.restore();
  }
  // Paired pennants are wrapped around the rail, outside the traversable deck.
  for(const d of [-1,1])for(const y of displays?DM_SCREEN_X:[730,1960].map(outerX)){
    c.save();c.translate(center+d*(center-DM_EDGE+14),y);c.rotate(Math.PI/2);
    const cloth=new Path2D("M-62 -103 Q0 -88 62 -103 L51 -71 V71 L62 103 Q0 88 -62 103 L-51 71 V-71Z");
    c.fillStyle=wash(c,-103,103,"#794996","#39114d","#190e27","#43185a","#784895");
    c.fill(cloth);stroke(c,cloth,3,gold);
    for(const z of [-64,64]){
      c.save();c.translate(0,z);c.scale(.37,.37);face(c);c.restore();
    }
    c.fillStyle=wash(c,-31,31,"#351512","#ba8143","#513121","#210f0e");c.fillRect(-76,-31,152,62);
    for(const a of [-74,-40,32,66]){c.fillStyle=metal(c,a,10);c.fillRect(a,-34,10,68)}
    c.restore();
  }
  for(const [x,y] of deckOutline){
    disk(c,x,y,17,ink);disk(c,x,y,14,metal(c,x-14,28));disk(c,x,y,8,"#244344");stud(c,x,y);
  }
  c.restore();
}
export function shipRig(c,t,sky,world){
  const view=world&&{left:WORLD_W-world.bottom,right:WORLD_W-world.top,top:world.left,bottom:world.right};
  const wind=1+(sky?.wind||0)/200;
  c.save();
  shipAxes(c);
  if(!view||view.top<DM_X+70){
    const flag=sprite("ensign",235,290,ensign);
    c.save();c.translate(center,DM_X+25);c.rotate(Math.PI);
    for(let i=0;i<290;i+=5){
      const offset=15*(i/290)*Math.sin(i*.031-t*3*wind);
      c.drawImage(flag,0,i,235,5,-117+offset,i,235,5.6);
    }
    c.fillStyle=wash(c,-9,10,ink,gold,"#503720");c.fillRect(-142,-9,284,19);
    for(const x of [-132,132])disk(c,x,0,13,gold);
    c.restore();
  }
  if(!view||view.bottom>DM_X+DM_W-100)c.drawImage(sprite("prow",600,340,prow),center-300,DM_X+DM_W-70);
  for(const d of [-1,1]){
    const x=center+d*(center-DM_EDGE+15);
    if(view&&(view.top>2020||view.bottom<780||(d<0?view.left>x+90:view.right<x-90)))continue;
    c.save();c.translate(x,1400);c.rotate(d*Math.PI/2);
    const sway=Math.sin(t*1.6*wind)*.014;
    c.transform(1,0,sway,1,0,0);
    for(const v of [-1,1]){
      c.save();c.scale(v,1);rope(c,0,-12,525,6+3*Math.sin(t*2));c.restore();
    }
    c.drawImage(sprite("yard",1200,365,yard),-600,-280);
    const fold=sprite("fold",147,100,canvasFold);
    for(const v of [-1,1])for(let i=0;i<3;i++){
      const swell=Math.sin(t*2.7*wind+i*.9+v);
      c.save();c.scale(v,1);c.translate(31+128*i,-184);
      c.transform(1,0,.05*swell,1+.07*swell,0,0);
      c.drawImage(fold,0,0);c.restore();
    }
    c.restore();
  }
  c.restore();
}
// Follow the existing compass engraving and gold eyes, below fighters and HUD.
function compassLight(c,t,sky,scene){
  c.save();c.translate(center,1400);c.rotate(Math.PI/2);
  const energy=sky?.light||"#edbd7e";
  const pulse=.5+.5*Math.sin(t*1.6);
  const near=scene.player?Math.max(0,1-Math.hypot(scene.player.x-1400,scene.player.y-center)/370):0;
  c.globalCompositeOperation="screen";
  for(const d of [-1,1]){
    c.globalAlpha=.48+.34*pulse+.18*near;
    glow(c,d*15,-18,18,"#22eaca");
    disk(c,d*15,-18,3,"#bdfff4");
    const a=t*.22+(d===1?0:Math.PI);
    for(let i=0;i<8;i++){
      c.globalAlpha=(.28+.18*near+.1*pulse)*(1-i/8);
      c.strokeStyle=energy;c.lineWidth=2;
      c.beginPath();c.arc(0,0,430,a-(i+1)*.056,a-i*.056);c.stroke();
    }
    const x=430*Math.cos(a),y=430*Math.sin(a);
    glow(c,x,y,38,energy);
  }
  for(const x of [-150,150])for(const y of [-150,150]){
    const fire=.78+.12*Math.sin(t*7+x)+.09*Math.sin(t*11+y);
    c.globalAlpha=fire*.39;
    c.save();c.translate(x,y+21);c.scale(.66,1);
    glow(c,0,0,132,"#ff8b29");c.restore();
    for(let i=0;i<5;i++){
      const age=(i*.2+t*.42+.5+x*.001)%1;
      c.globalAlpha=.82*Math.sin(age*Math.PI);
      const u=x+age*18*Math.sin(t*2+i+x),v=y-16-age*75;
      disk(c,u,v,1.6,"#ffe5a0");
    }
  }
  c.restore();
}
export function shipLife(c,t,sky,scene){
  const visible=(x,y,r)=>!scene||(y+r>scene.left&&y-r<scene.right&&WORLD_W-x+r>scene.top&&WORLD_W-x-r<scene.bottom);
  if(scene&&visible(center,1400,520))compassLight(c,t,sky,scene);
  const light=sky?.light||"#ffb04e";
  c.save();
  for(const d of [-1,1]){
    c.save();c.translate(center+d*(center-DM_EDGE),1400);c.rotate(d*Math.PI/2);
    c.scale(1,.32+.04*Math.sin(t*1.7));glow(c,0,0,340,"#000912af");c.restore();
  }
  c.globalCompositeOperation="lighter";
  glow(c,center,1400,151+8*Math.sin(t*2),light+"0b");
  for(const [x,y] of lamps){
    if(!visible(x,y,150))continue;
    const pulse=Math.sin(t*4+x);
    glow(c,x,y,119+13*pulse,light+"15");
    c.fillStyle=light+"91";
    for(let i=0;i<3;i++){
      const age=(t*.31+x*.1+i/3)%1;
      c.fillRect(x+12*Math.sin(age*6+y+i),y-16-46*age,2,3*(1-age));
    }
  }
  for(let i=0;i<14;i++){
    if(!visible(418+i%4*512,330+i*173,390))continue;
    c.save();c.translate(418+i%4*512+54*Math.sin(t*.32+i),330+i*173);
    c.rotate(.23*Math.sin(i+t*.17));c.scale(1,.23);
    glow(c,0,0,334,light+"0b");c.restore();
  }
  c.restore();
}
export function wake(c,t){
  c.save();shipAxes(c);c.lineCap="round";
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
