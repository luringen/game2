import {glow} from "./scenery.js";

// World order runs clockwise, unlike the two source sheets.
const coasts=["veilwood","jade","ember","frost"];
const species=[
  ["mushrooms","tree","arch","geode"],
  ["emerald","palm","arch","coral"],
  ["lava","coral","arch","obsidian"],
  ["crystal","pines","arch","rocks"]
];
const colors=["#dc79ff","#3dffdb","#ff7129","#94e5ff"];
const library=new Map();
let ready=false,loading=false;
export function loadScenery(){
  if(loading)return;
  loading=true;
  const keys=["compass","captain-deck","sand-lane","sand-turn"];
  coasts.forEach((name,i)=>{
    for(const part of ["ring","shore",...species[i]])keys.push(name+"-"+part);
  });
  Promise.all(keys.map(async key=>{
    const img=new Image();
    img.src="img/harbor/"+key+".png";
    try{await img.decode();library.set(key,img)}
    catch{console.warn("Missing Harbor sprite",key)}
  })).then(()=>{ready=true});
}
export function packed(){return ready}

export function paint(c,key,x,y,width,anchor=.5){
  const img=library.get(key);
  if(!img)return false;
  const h=width*img.height/img.width;
  c.drawImage(img,x-width/2,y-h*anchor,width,h);
  return true;
}

// Mirror the inner sand, leaving the cut stone borders off branching paths.
export function sandTile(c,turn=false){
  const tile=document.createElement("canvas");
  tile.width=512;tile.height=176;
  const ctx=tile.getContext("2d");
  const img=library.get(turn?"sand-turn":"sand-lane");
  if(!img)return "#dcb37c";
  for(const a of [-1,1])for(const b of [-1,1]){
    ctx.setTransform(a,0,0,b,256,88);
    if(turn)ctx.drawImage(img,36,164,201,60,0,0,256,88);
    else ctx.drawImage(img,32,36,256,67,0,0,256,88);
  }
  const pattern=c.createPattern(tile,"repeat");
  pattern.setTransform(new DOMMatrix().rotate(turn?-34:21).scale(turn?1.64:1.27));
  return pattern;
}
function region(x,y){return y<3300?(x<4200?0:1):(x<4200?3:2)}
function gangway(x,y){
  return Math.min(x,8400-x)<1680&&Math.abs(Math.min(y,6600-y)-560)<156;
}
export function scatter(c,i,x,y,w,j){
  paint(c,coasts[i]+"-"+species[i][j],x,y,w);
}
export function environment(layout){
  const [floor,walls,,,,,,world]=layout,objects=[],coast=[];
  const add=(i,j,x,y,w,solid)=>{
    const part=species[i][j];
    objects.push({key:coasts[i]+"-"+part,x,y,w,solid,i,wind:j===1,lit:j===0||j===3||j===2&&i===2});
  };
  const counts=[0,0,0,0];
  for(const [x,y,w,h] of walls){
    const u=x+w/2,v=y+h/2;
    if(world.bases.some(q=>q.chest[0]===u&&q.chest[1]===v))continue;
    const i=region(u,v),j=[1,0,3,2,1,3,0,2,3,1,0,2][counts[i]++%12];
    add(i,j,u,y+h+5,Math.min(212,Math.max(w*1.12,h*1.1)),true);
  }
  // Low accents along the clearing rims, outside the actual firing lanes.
  const lanes=world.routes.flatMap(route=>route.slice(1).map(([a,b],n)=>[...route[n],a,b]));
  for(const camp of world.camps){
    const i=camp.biome;
    camp.boundary.forEach(([x,y],j)=>{
      if(gangway(x,y)||j===1||j===2||lanes.some(([u,v,a,b])=>{
        const dx=a-u,dy=b-v;
        const k=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)));
        return Math.hypot(x-u-k*dx,y-v-k*dy)<145;
      }))return;
      add(i,j%3===0?0:3,x,y+21,72+j%4*10,false);
    });
  }
  for(const ring of [floor[0],world.basin]){
    for(let j=0;j<ring.length;j++){
      const [x,y]=ring[j],[a,b]=ring[(j+1)%ring.length],dx=a-x,dy=b-y;
      const length=Math.hypot(dx,dy),n=Math.ceil(length/207);
      const sign=ring===world.basin?-1:1;
      for(let m=0;m<n;m++){
        const f=(m+.5)/n,u=x+f*dx,v=y+f*dy;
        if(gangway(u,v))continue;
        coast.push({x:u,y:v,angle:Math.atan2(dy,dx),w:length/n+32,sign,key:coasts[region(u,v)]+"-shore"});
      }
    }
  }
  return {objects:objects.sort((a,b)=>a.y-b.y),coast};
}

export function shoreArt(c,coast,visible,t){
  for(const {x,y,angle,w,sign,key} of coast){
    if(!visible(x,y,180))continue;
    c.save();c.translate(x,y);c.rotate(angle);
    const wave=Math.sin(t*1.7+x*.03);
    c.scale(1,sign);
    c.strokeStyle="#74ffff39";c.lineWidth=17;
    c.beginPath();c.moveTo(-w/2,-24);c.quadraticCurveTo(0,-37+wave*6,w/2,-24);c.stroke();
    c.strokeStyle="#e0fffaaa";c.lineWidth=2.4;
    for(let n=0;n<11;n++){
      const u=(n/11-.5)*w+6*Math.cos(t+x+n);
      const v=-32+5*Math.sin(n*2+y+t*1.9);
      c.beginPath();c.moveTo(u,v);c.quadraticCurveTo(u+7,v-5,u+16,v+2);c.stroke();
      c.fillStyle="#afffff77";c.fillRect(u,v-8-wave*6,3+n%3,2);
    }
    const reflect=w*.31;
    c.save();c.globalAlpha=.2;c.translate(wave*3,-reflect*.77);c.scale(1,-.64);
    paint(c,key,0,0,w);c.restore();
    c.scale(1,sign);
    // Keep snow caps facing up along both banks.
    if(Math.cos(angle)<0)c.rotate(Math.PI);
    paint(c,key,0,0,w);
    c.restore();
  }
}

export function floorArt(c,camps,visible,t){
  for(const {center:[x,y],biome:i,size:[w,h],kind} of camps){
    const width=Math.min(w,h)*(kind==="boss" ? .76 : .68);
    if(!visible(x,y,width/2+20))continue;
    c.save();c.translate(x,y);
    paint(c,coasts[i]+"-ring",0,0,width);
    glow(c,0,0,49+6*Math.sin(t*2+x),colors[i]+"60");
    c.restore();
  }
}

export function objectArt(c,objects,visible,t,g){
  for(const {key,x,y,w,solid,i,wind,lit} of objects){
    if(!visible(x,y,w+28))continue;
    const sway=Math.sin(t*1.3+x*.07)+.35*Math.sin(t*2.7+y);
    c.save();c.translate(x,y);
    c.fillStyle="#100f2675";c.beginPath();c.ellipse(4+sway*2,-w*.09,w*.47,w*.13,0,0,Math.PI*2);c.fill();
    if(wind)c.transform(1,0,sway*.031,1,0,0);
    // Tall silhouettes fade at a player's feet. Actors and shots render afterwards.
    if(solid&&g.fighters.some(f=>Math.abs(f.x-x)<w*.52&&f.y<y&&f.y>y-w*1.1))c.globalAlpha=.61;
    paint(c,key,0,0,w,1);
    if(lit){
      const k=.5+.24*Math.sin(t*1.9+x);
      c.globalCompositeOperation="lighter";
      c.globalAlpha*=k;
      glow(c,0,-w*.53,w*.37,colors[i]+"a5");
      for(let n=0;n<3;n++){
        const u=(t*.33+n/3+x*.03)%1;
        c.fillStyle="#fffcda";c.fillRect(Math.cos(n*4+y+u)*w*.26,-w*(.55+u*.48),2,3);
      }
    }
    c.restore();
  }
}
