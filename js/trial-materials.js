import {trial} from "./trial-layout.js";
import {packRelief,wrapVerge} from "./paving.js";

function sheet(w,h=w){
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d",{willReadFrequently:true});
  c.imageSmoothingQuality="high";
  return c;
}
async function load(file){
  const image=new Image();
  image.src="img/harbor/"+file;
  await image.decode();
  return image;
}

// Store contact and cast shadows in red. Green is lantern irradiance and
// blue is light from the seals. Static lights cost one texture fetch in play.
function lightMap(){
  const c=sheet(trial.width/trial.unit,trial.height/trial.unit);
  c.fillStyle="#f50000";c.fillRect(0,0,c.canvas.width,c.canvas.height);
  c.lineCap=c.lineJoin="round";
  function shadow(blur,offset,strength,spread){
    c.globalAlpha=strength;c.strokeStyle="#000";c.fillStyle="#000";
    c.filter="blur("+blur+"px)";
    c.save();c.translate(offset*.7,offset);
    c.beginPath();c.lineWidth=19+spread;
    for(const [x,y,,a,b] of trial.walls){c.moveTo(x,y);c.lineTo(a,b)}
    c.stroke();
    for(const [x,y,,r] of trial.pillars){
      c.beginPath();c.ellipse(x,y+offset*.47,r+spread*.55,r*.79+spread*.68,0,0,Math.PI*2);c.fill();
    }
    c.restore();
    c.beginPath();c.lineWidth=23+spread*1.6;
    for(const [x,y] of trial.boundary)c.lineTo(x,y);
    c.closePath();c.stroke();
  }
  shadow(18,16,.47,21);
  shadow(7,6,.63,7);
  shadow(2,1,.77,0);
  c.globalAlpha=1;c.filter="none";c.globalCompositeOperation="lighter";
  function pool(x,y,r,color){
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color);glow.addColorStop(.4,color+"76");glow.addColorStop(1,color+"00");
    c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
  }
  for(const [x,y] of trial.lamps)pool(x,y,158,"#00ff00");
  for(const [x,y] of trial.boundary){
    if(y>215&&y<730)pool(x,y,93,"#005900");
  }
  for(const [x,y] of trial.pillars)pool(x,y+16,78,"#0000ac");
  for(const [x,y,,u,v] of trial.walls)pool((x+u)/2,(y+v)/2+11,72,"#000086");
  for(const [x,y] of trial.spawns)pool(x,y,107,"#003100");
  return c.canvas;
}

// A soft distance field outside the walls modulates surf, not movement.
function shoreline(){
  const c=sheet(1024,768);
  c.fillStyle="#000";c.fillRect(0,0,1024,768);
  c.scale(.5,.5);c.translate(188,220);
  c.lineJoin="round";
  c.beginPath();
  for(const [x,y] of trial.boundary)c.lineTo(x,y+94);
  c.closePath();
  c.strokeStyle="#fff";c.fillStyle="#fff";
  c.filter="blur(22px)";c.lineWidth=118;c.stroke();c.fill();
  return c.canvas;
}

// Isolated painted inlays and cutouts only. No level screenshot is mapped
// across the floor or extruded walls. Leave a gutter around each mip chain.
function details(art,ring,shore,crystal,lord,foundry,brass){
  const c=sheet(2048,1536);
  function cell(i,image,rect,outline){
    const [x,y,w,h]=rect??[0,0,image.width,image.height];
    c.save();c.translate(512*(i%4)+8,512*(i>>2)+8);
    c.scale(496/w,496/h);c.translate(-x,-y);
    if(outline){
      c.beginPath();
      for(const [u,v] of outline)c.lineTo(u,v);
      c.closePath();c.clip();
    }
    c.drawImage(image,x,y,w,h,x,y,w,h);
    c.restore();
  }
  cell(0,ring);cell(1,shore);cell(2,crystal);cell(3,lord);
  cell(4,foundry,[791,628,278,601].map(n=>n*2048/1254));
  cell(5,art,[437,36,77,136],[[438,37],[475,56],[513,39],[504,75],[504,157],[494,134],[489,159],[480,137],[473,170],[465,137],[460,154],[454,134],[446,157],[448,69]]);
  cell(6,art,[774,764,127,140],[[780,780],[797,766],[792,796],[815,810],[835,795],[859,808],[886,766],[892,808],[877,830],[851,848],[868,873],[864,862],[857,885],[834,901],[808,875],[804,861],[818,871],[826,851],[786,825]]);
  cell(7,brass,[8,8,496,496]);
  c.drawImage(art,547,276,580,356,8,1032,1008,496);
  return c.canvas;
}

export async function trialMaterials(art){
  const [stone,rock,water,ring,shore,crystal,lord,foundry,brass]=await Promise.all([
    "tide-slate-sr.webp","Corsair_Slate-sr.webp","dockyard.webp","ember-ring.png",
    "ember-shore.png","ember-obsidian.png","abyssal-judge.png","Corsair_Foundry-sr.webp","rigging.webp"
  ].map(load));
  // Bake just the two needed Campaign surfaces, independent of island loading.
  const n=2048,ctx=sheet(n);
  ctx.drawImage(stone,0,0,n,n);
  const road=ctx.getImageData(0,0,n,n).data;
  wrapVerge(road,n);
  const relief=packRelief(road,n);
  wrapVerge(relief,n,4);
  const sea=sheet(1024);
  sea.drawImage(water,0,1024,1024,1024,0,0,1024,1024);
  const ripples=sea.getImageData(0,0,1024,1024).data;
  wrapVerge(ripples,1024);
  return {
    paving:{pixels:new Uint8Array(road.buffer),n,repeat:true},
    relief:{pixels:relief,n,linear:true,repeat:true},
    masonry:{image:rock,repeat:true},
    decor:{image:details(art,ring,shore,crystal,lord,foundry,brass)},
    irradiance:{image:lightMap(),linear:true},
    foam:{image:shoreline(),linear:true},
    tide:{pixels:new Uint8Array(ripples.buffer),n:1024,repeat:true}
  };
}
