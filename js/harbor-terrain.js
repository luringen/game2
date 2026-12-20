import {oak,rose,barrel,gun,lantern,rope} from "./shipyard.js";
import {glow,wash,sand} from "./scenery.js";

// Geometry comes from the same polygons as movement. Cache only individual
// pieces of scenery, leaving open water, light, cloth and ships independent.
const tau=Math.PI*2,ink="#0a141c",brass="#d6a25f";
const flags=["#bd3145","#2873b9","#9741bd","#e89a1c"];
const colors=["#9a2c39","#205987","#6c3686","#bb721b"];
const anchors=[[627,97],[103,586],[1153,586],[627,1119]];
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
function tile(c,x,y,w,h,hue){
  const slab=new Path2D();slab.roundRect(x,y,w,h,Math.min(w,h)*.15);
  c.fillStyle=wash(c,y,y+h,"#b2ad8f",hue,"#39464b");c.fill(slab);
  trim(c,slab,[.75,"#16252c"]);
  c.fillStyle="#f5d89470";c.fillRect(x+2,y+1,w-4,.6);
  c.fillStyle="#18242f55";c.fillRect(x+1,y+h-2,w-2,1);
}
function masonry(c){
  c.fillStyle="#253033";c.fillRect(0,0,720,720);
  c.scale(3.6,3.6);
  for(let i=0;i<16;i++)for(let j=-1;j<10;j++){
    const x=j*20+(i%2)*10,y=i*12.5;
    const hue=["#54666b","#696d65","#586569","#6d706b","#536365"][(i*13+j*3+9)%5];
    tile(c,x,y,20,12.5,hue);
    for(let n=0;n<12;n++){
      c.fillStyle=n%2?"#18292640":"#eeebb922";
      c.fillRect(x+2+8*(1+Math.sin(j*23+n*9+i)),y+6+4*Math.sin(i+j+n*19),1,.6);
    }
  }
}
function pattern(c,img,k,angle=0,poly){
  const p=c.createPattern(img,"repeat");
  const m=new DOMMatrix();
  if(poly)m.translateSelf(Math.min(...poly.map(v=>v[0])),Math.min(...poly.map(v=>v[1])));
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
function edges(c,p,fill,stone=false){
  c.save();c.translate(0,10);
  trim(c,p,[17,"#00121a73"],[11,"#08222a"],[7,stone?"#354347":"#38271f"]);
  c.fillStyle=ink;c.fill(p);c.restore();
  trim(c,p,[10,ink],[7,stone?"#485153":"#70452e"],[4,stone?"#aaa888":brass],[2,ink]);
  c.fillStyle=fill;c.fill(p);
}
function palm(c,x,y,angle){
  c.save();c.translate(x,y);
  ellipse(c,6,6,20,9,"#30271e55");
  for(let i=0;i<14;i++){
    ellipse(c,i*.6,-i*2,5,3,i%2?"#533d2a":"#986034");
  }
  c.translate(8,-29);c.rotate(angle);
  for(let i=0;i<9;i++){
    c.rotate(tau/9);
    const l=32+9*Math.sin(i*8);
    c.fillStyle=wash(c,-9,8,"#a5c553","#388249","#053b36");
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.7,-17,l,6);
    for(let j=7;j>0;j--){
      c.lineTo(j*l/8,5+Math.sin(j*.4)*3);
      c.lineTo(j*l/8-1,2);
    }
    c.fill();
  }
  ellipse(c,0,0,5,4,"#9d692c");c.restore();
}
function island(c,p,points,beach){
  c.save();c.translate(0,6);trim(c,p,[26,"#4be6c344"],[20,"#0c3540"]);c.restore();
  trim(c,p,[14,"#704938"],[9,"#bf915a"],[5,"#f1d394"]);
  c.fillStyle=beach;c.fill(p);
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],[u,v]=points[(i+1)%points.length];
    const n=Math.ceil(Math.hypot(u-x,v-y)/12);
    for(let j=0;j<n;j++){
      const a=x+(u-x)*j/n,b=y+(v-y)*j/n;
      if(a>248&&a<1006)continue;
      tile(c,a-6,b-4,14,10+4*Math.sin(j),j%3?"#535761":"#7b8165");
      if(j%3===0)ellipse(c,a,b,5,2,"#718c37");
    }
  }
  palm(c,...points[0],.2);palm(c,...points[1],1.6);
}
function fort(c,p,stone,walls,k){
  edges(c,p,stone,true);
  c.save();c.clip(p);
  c.fillStyle=wash(c,381,796,"#071826b0","#11333435","#091d29a6");
  c.fillRect(370,372,515,440);
  glow(c,627,586,223,"#38ffcf33");
  rose(c,627,586,158);c.restore();
  for(const [X,Y,W,H] of walls){
    const x=X/k,y=Y/k,w=W/k,h=H/k;
    if(y<340||y>830)continue;
    c.fillStyle="#03111969";c.fillRect(x+3,y+3,w+4,h+5);
    c.fillStyle=wash(c,y-9,y+h,"#686857","#19252b");
    c.fillRect(x,y-9,w,h+9);
    const nx=Math.ceil(w/23),ny=Math.ceil(h/23);
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      tile(c,x+i*w/nx,y+j*h/ny-9,w/nx,h/ny,"#7f8075");
    }
  }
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
function makeScene(layout,hulls){
  const [floor,walls,size]=layout,k=size/1254;
  const points=floor.map(poly=>poly.map(([x,y])=>[x/k,y/k]));
  const paths=points.map(poly=>{
    const p=new Path2D();
    for(const [x,y] of poly)p.lineTo(x,y);
    p.closePath();return p;
  });
  const wood=patch(1152,864,c=>oak(c,1152,864));
  const stone=patch(720,720,masonry);
  const beach=patch(1152,1152,c=>{
    c.fillStyle="#a67950";c.fillRect(0,0,1152,1152);
    sand(c,{x:0,y:0,w:1152,h:1152});
  });
  // Floor order follows harbor.py: hulls, gangways, fort, piers, mirrored coasts.
  const pieces=[];
  function add(i,pad,paint){
    const xs=points[i].map(v=>v[0]),ys=points[i].map(v=>v[1]);
    const x=Math.min(...xs)-pad,y=Math.min(...ys)-pad;
    pieces.push(cache(paths[i],[x,y,Math.max(...xs)+pad-x,Math.max(...ys)+pad-y],k,paint));
  }
  for(const i of [20,21,25,26])add(i,78,(c,p)=>island(c,p,points[i],pattern(c,beach,k,0,points[i])));
  // Wood is laid across the direction of travel.
  const piers=[4,5,6,7,9,10,11,12,18,19,23,24,17,22,13,15,14,16];
  const angles={6:90,7:90,11:90,12:90,13:90,15:90,18:47,19:-43,23:-47,24:43};
  add(8,50,(c,p)=>fort(c,p,pattern(c,stone,3.6),walls,k));
  const ships=hulls.map((p,i)=>{
    const [x,y]=anchors[i],vertical=i===1||i===2;
    const w=vertical?89:235,h=vertical?230:98;
    return cache(p,[x-w,y-h,w*2,h*2],k,(c,path)=>
      ship(c,path,i,pattern(c,wood,k,vertical?90:0),k));
  });
  const miniature=patch(640,640,c=>{
    c.scale(640/1254,640/1254);
    for(let i=4;i<paths.length;i++){
      c.fillStyle=[20,21,25,26].includes(i)?"#c59f67":"#936649";c.fill(paths[i]);
    }
    c.fillStyle="#546869";c.fill(paths[8]);rose(c,627,586,144);
    for(let i=0;i<4;i++){c.fillStyle=flags[i];c.fill(hulls[i]);trim(c,hulls[i],[5,brass])}
    c.fillStyle=ink;
    for(const [x,y,w,h] of walls)c.fillRect(x/k,y/k,w/k,h/k);
  });
  return {pieces,ships,miniature,piers,angles,paths,wood,k};
}
// Posts are spaced along the outer edges only. Gangways stay clear.
const moorings=[
  [183,391,183,553],[183,619,183,785],[263,391,263,523],[263,647,263,778],
  [427,183,548,183],[427,242,550,242],[426,1009,550,1009],[436,932,550,932],
  [262,405,446,244],[262,750,450,933],[183,391,240,342],[183,792,237,840],
  [588,310,588,363],[589,811,589,869],[269,547,364,547],[269,623,364,623]
];
function rails(c,k,visible){
  for(const flip of [false,true])for(const [a,y,b,v] of moorings){
    const x=flip?1254-a:a,u=flip?1254-b:b;
    if(!visible(Math.min(x,u)-18,Math.min(y,v)-20,Math.abs(x-u)+36,Math.abs(y-v)+40))continue;
    const l=Math.hypot(u-x,v-y),n=Math.ceil(l/75);
    for(let i=0;i<=n;i++){
      const ax=x+(u-x)*i/n,ay=y+(v-y)*i/n;
      if(i<n){
        c.save();c.translate(ax,ay-7);c.rotate(Math.atan2(v-y,u-x));
        c.scale(1/k,1/k);rope(c,0,0,l*k/n,13);c.restore();
      }
      ellipse(c,ax+2,ay+3,9,5,"#0313208c");
      for(let j=0;j<13;j++)ellipse(c,ax,ay-j,6.5,4,j%7<2?brass:j>10?"#291c18":"#523729");
      ellipse(c,ax,ay-12,5,3,"#a16b3f");ellipse(c,ax,ay-12,3,2,"#60402a");
    }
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
function fire(c,x,y,t){
  for(let i=0;i<11;i++){
    const a=i*tau/11;tile(c,x+14*Math.cos(a)-4,y+9*Math.sin(a)-3,9,7,"#655649");
  }
  glow(c,x,y-5,57,"#ff7514b0");
  for(let i=0;i<10;i++){
    const a=i*13+t*8;
    ellipse(c,x+Math.sin(i*4)*7,y-7+Math.sin(a)*3,4,9+6*Math.cos(a),i<5?"#fb531b":"#ffbd23");
  }
  ellipse(c,x,y-5,5,8,"#fffaab");
}
export function harborTerrain(c,layout,hulls,lamps,fires,t,depart=-1,distance=0,mini=false){
  if(!scenes.has(layout))scenes.set(layout,makeScene(layout,hulls));
  const {pieces,ships,miniature,piers,angles,paths,wood,k}=scenes.get(layout);
  if(mini){c.drawImage(miniature,0,0,layout[2],layout[2]);return}
  c.save();
  const m=c.getTransform(),w=c.canvas.width,h=c.canvas.height;
  const visible=(x,y,a,b)=>x*m.a+m.e<w&&y*m.d+m.f<h&&(x+a)*m.a+m.e>0&&(y+b)*m.d+m.f>0;
  const draw=({image,x,y,w,h})=>c.drawImage(image,x,y,w,h);
  for(const piece of pieces.slice(0,4))if(visible(piece.x,piece.y,piece.w,piece.h))draw(piece);
  for(const i of piers){
    const p=paths[i];
    edges(c,p,pattern(c,wood,k,angles[i]||0));
    trim(c,p,[2,"#e8b15c66"]);
  }
  rails(c,k,visible);
  const courtyard=pieces[4];
  if(visible(courtyard.x,courtyard.y,courtyard.w,courtyard.h))draw(courtyard);
  for(let i=0;i<4;i++){
    const [x,y]=anchors[i],d=i===depart?distance:0;
    const dx=[0,-1,1,0][i]*d,dy=[-1,0,0,1][i]*d;
    if(!visible(x+dx-270,y+dy-270,540,540))continue;
    c.save();c.translate(dx,dy+Math.sin(t*1.6+i)*1.3);
    c.save();c.setLineDash([6,14,2,6]);c.lineDashOffset=-t*8;
    trim(c,hulls[i],[15+Math.sin(t*2)*4,"#83ffef47"]);c.restore();
    draw(ships[i]);
    // The landing overlaps the gunwale so the walkable exit stays visible.
    if(i!==depart){
      const [a,b,w,h]=[[607,134,40,39],[122,570,50,33],[1080,569,49,33],[607,1027,40,44]][i];
      const landing=new Path2D();landing.rect(a,b,w,h);
      c.fillStyle=pattern(c,wood,k,i===1||i===2?90:0);c.fill(landing);
      trim(c,landing,[1.6,"#d69d55"]);
      for(const u of [a+3,a+w-3])for(const v of [b+3,b+h-3])ellipse(c,u,v,1.3,1.3,brass);
    }
    flag(c,x+[117,-26,24,114][i],y+[-35,-125,-125,32][i],i,t);
    c.restore();
  }
  for(const [x,y] of lamps){
    if(!visible(x-60,y-60,120,120))continue;
    ellipse(c,x,y+5,9,6,"#0616249e");
    for(let i=5;i>=-3;i--)ellipse(c,x,y+i,7,4,i===4||i===-2?brass:"#37251e");
    glow(c,x,y,52+Math.sin(t*5+x)*4,"#ff9b277d");
    c.save();c.translate(x,y-7);c.scale(1/k,1/k);lantern(c,0,0);c.restore();
  }
  for(const [x,y] of fires)if(visible(x-60,y-60,120,120))fire(c,x,y,t);
  c.restore();
}
