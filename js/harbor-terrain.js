import {paint,packed,surface} from "./harbor-sprites.js";

const tau=Math.PI*2;
const scenes=new WeakMap();
const {sin,cos,hypot}=Math;
export function polygon(points){
  const p=new Path2D();
  for(const [x,y] of points)p.lineTo(x,y);
  p.closePath();
  return p;
}
function stroke(c,p,w,color){
  c.strokeStyle=color;c.lineWidth=w;c.stroke(p);
}
function disc(c,x,y,r,color,h=r){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,tau);c.fill();
}
function pool(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const grad=c.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+"00");
  c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
}
function canvas(w,h){
  const el=document.createElement("canvas");
  el.width=w;el.height=h;return el;
}
function distance(x,y,[u,v,dx,dy,length]){
  const f=Math.max(0,Math.min(length,(x-u)*dx+(y-v)*dy));
  return hypot(x-u-f*dx,y-v-f*dy);
}
function segment([x,y],[u,v]){
  const d=hypot(u-x,v-y);
  return [x,y,(u-x)/d,(v-y)/d,d];
}
function pathEdges(path){
  return path.slice(1).map((b,j)=>segment(path[j],b));
}
function random(seed){
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}

// All art is registered to the server's scaled chart, including the bridge
// axes and the roots of cover. Scatter is fixed across tiles and cameras.
function plan(c,layout){
  const [floor,,,,,,,world]=layout,S=world.scale;
  const rand=random(1343);
  const chart=p=>p.map(x=>x/S);
  const islands=floor.slice(0,4).map(p=>p.map(chart));
  const ports=layout[3].map(chart);
  const camps=world.camps.map(({center,size,biome,kind})=>[...chart(center),...chart(size),biome,kind]);
  const landmarks=world.landmarks.map(chart);
  const bridges=world.bridges.map(([a,b,w])=>[chart(a),chart(b),w/S]);
  const roads=world.routes.map(path=>path.map(chart));
  const shoreline=islands.map(p=>polygon(p));
  const crossings=bridges.map(([a,b])=>segment(a,b));
  const lanes=roads.flatMap(pathEdges).concat(crossings);
  const edges=islands.flatMap(p=>pathEdges([...p,p[0]]));
  const track=new Path2D(),debris=[],fringe=new Path2D();
  const clearing=(x,y)=>camps.some(([a,b,w,h])=>hypot((a-x)/w,(b-y)/h)<.48)
    ||ports.some(([a,b])=>hypot((a-x)/70,(b-10-y)/41)<1);
  for(const route of roads){
    track.moveTo(...route[0]);
    const path=pathEdges(route);
    for(const [index,[x,y,dx,dy,d]] of path.entries()){
      const start=index===0?0:Math.min(d*.21,14);
      const end=index===path.length-1?d:d-Math.min(d*.21,14);
      const bend=(rand()-.5)*Math.min(d*.35,17);
      if(start)track.quadraticCurveTo(x,y,x+dx*start,y+dy*start);
      const mid=(start+end)/2;
      track.quadraticCurveTo(x+dx*mid-dy*bend,y+dy*mid+dx*bend,x+end*dx,y+end*dy);
      for(let j=0;j<d;j+=2){
        const f=rand(),side=(j%4?1:-1)*(6+rand()*3)+2*bend*f*(1-f);
        const u=x+dx*d*f-dy*side,v=y+dy*d*f+dx*side;
        if(clearing(u,v))continue;
        const r=.8+rand()*2.2;
        fringe.moveTo(u+r,v);fringe.ellipse(u,v,r,r*.75,0,0,tau);
        debris.push([u,v,rand()*.65+.12,rand()]);
      }
    }
  }
  const inLane=(x,y,r)=>lanes.some(line=>distance(x,y,line)<r+10)
    ||camps.some(([a,b,w,h])=>hypot((x-a)/(w*.5+r),(y-b)/(h*.5+r))<1)
    ||ports.some(([a,b])=>hypot(x-a,y-b)<r+53);
  const objects=[],foam=[];
  const junctions=new Map();
  for(const [a,b] of bridges)for(const p of [a,b]){
    const key=p.join(",");
    const joint=junctions.get(key)??{point:p,n:0};
    joint.n++;junctions.set(key,joint);
  }
  const place=(id,x,y,w,h,layer=0)=>objects.push([x,y,w,h,id,rand()>.5,layer]);
  for(const [x,y,dx,dy,d] of edges){
    const steps=Math.ceil(d/12);
    for(let j=0;j<steps;j++){
      const n=(j+.5)*d/steps,u=x+dx*n,v=y+dy*n;
      if(crossings.some(line=>distance(u,v,line)<12))continue;
      foam.push([u,v,Math.atan2(dy,dx)]);
      if(inLane(u,v,1))continue;
      const r=27+rand()*26;
      if(rand()<.64)objects.push([u,v+12+rand()*8,r,r*(.51+.35*rand()),0,rand()>.5,2]);
      else place(rand()<.26?4:5,u+rand()*8-4,v+7+rand()*8,r,r*(.48+.38*rand()),-1);
      if(rand()<.39)objects.push([u+rand()*25-12,v+15+rand()*9,r*.43,r*.36,1,rand()>.5,2]);
    }
  }
  // Interior ledges and tree lines follow the bays and open up at intersections.
  const pen=canvas(1,1).getContext("2d");
  for(let n=0;n<9300;n++){
    const x=rand()*1672,y=rand()*941;
    const i=shoreline.findIndex(shape=>pen.isPointInPath(shape,x,y));
    if(i<0||inLane(x,y,2)||landmarks.some(([a,b,w,h])=>hypot((a-x)/w,(b-h*.4-y)/h)<.43))continue;
    const r=11+rand()*17;
    const tree=[0,1,3,2][i],kind=rand();
    const tight=inLane(x,y,10);
    if(kind<.29||tight&&kind<.68)place(12+tree,x,y,r*.79,r*.55);
    else if(kind<.55){
      place(i===2&&rand()<.22?7:rand()<.57?5:4,x,y,r*1.35,r*.95);
    }else{
      const k=tight ? .78:1.17;
      place(tree,x,y,r*k*1.32,r*k*1.4);
      if(!tight)place(rand()>.58?12+tree:tree,x+7,y+6,r*.92,r*.92);
    }
  }
  for(const [x,y,w,i] of world.cover){
    const u=x/S,v=y/S,r=w/S;
    const tree=[0,1,3,2][i];
    for(const side of [-1,1]){
      const a=u+side*r*.68,b=v+r*.1;
      place([5,4,7,6][i],a,b,r*1.52,r*1.22);
      place(tree,a,b-r*.37,r*1.47,r*1.48);
    }
    place(rand()<.26?[8,9,11,10][i]:tree,u,v+r*.42,r*2.15,r*2.08);
    place(12+tree,u+r*.6,v+r*.52,r,r*.6);
  }
  for(let i=0;i<4;i++){
    const [x,y,w,h]=landmarks[i];
    objects.push([x,y,w,h,[0,1,3,2][i],false,1]);
  }
  for(const [x,y,w,h,i,kind] of camps){
    for(let j=0;j<30;j++){
      const angle=rand()*tau,u=x+.56*w*cos(angle),v=y+.56*h*sin(angle);
      if(lanes.some(l=>distance(u,v,l)<12)||ports.some(([a,b])=>hypot(u-a,v-b)<52))continue;
      const r=9+rand()*14;
      place(rand()<.52?5:[12,13,15,14][i],u,v,r,r*.81);
      if(rand()<.25)place([0,1,3,2][i],u,v-1,r*1.13,r*1.3);
    }
    if(kind==="boss"){
      for(const sign of [-1,1])place([8,9,11,10][i],x+w*.48*sign,y-h*.09,29,30);
    }
  }
  objects.push([590,225,84,48,4,false,2]);
  for(const [x,y,w] of [[499,213,32],[888,110,24],[1125,177,28],[435,497,27],[295,805,23],[987,727,22]]){
    objects.push([x,y,w,w*1.04,6,false,2]);
  }
  objects.sort((a,b)=>a[1]-b[1]);
  const textures=[37,53,66,117].map((span,i)=>surface(c,i,span));
  return {islands,ports,camps,landmarks,bridges,shoreline,track,objects,foam,debris,textures,fringe,junctions,
    tiles:new Map(),ready:packed(),S};
}

function paving(c,x,y,w,h,texture){
  c.save();
  // Feather the sand into the undergrowth with the same world-space grain.
  pool(c,x,y,w*.69,h*.69,"#e2af77d5");
  for(const [r,a] of [[.58,.2],[.54,.32],[.509,.55],[.48,.67],[.454,.93]]){
    c.globalAlpha=a;disc(c,x,y,w*r,texture,h*r);
  }
  c.restore();
}

function mooring(c){
  pool(c,-5,9,83,25,"#16091dbc");
  paint(c,"stonework",1,-6,25,135,62);
  disc(c,0,0,13.8,"#3e2f26a6",9.2);
  disc(c,0,0,13.4,"#837058",8.8);
  disc(c,0,0,12.4,"#352c2a",8);
  paint(c,"compass",0,0,9.3,29,18.6);
}

function terrain(c,scene,visible){
  const {shoreline,track,fringe,objects,ports,camps,debris,textures:[sand,grass,rock]}=scene;
  c.lineCap=c.lineJoin="round";
  for(const [i,p] of shoreline.entries()){
    stroke(c,p,25,"#54e6cf38");stroke(c,p,13,"#95f8dc6b");
    stroke(c,p,7,"#defef6bc");stroke(c,p,4,"#123847");
    c.save();c.translate(0,7);c.fillStyle="#132739";c.fill(p);c.restore();
    c.save();c.clip(p);
    c.fillStyle=i===2?rock:grass;
    c.fill(p);
    c.fillStyle=["#0a1a2c6e","#26193861","#42213351","#18362636"][i];c.fill(p);
    stroke(c,p,31,"#171c2f59");stroke(c,p,15,rock);
    for(const [w,color,alpha] of [[23,"#341c25",.22],[20,sand,.21],[17,sand,.42],[14.5,sand,.58],[12.5,sand,1]]){
      c.globalAlpha=alpha;stroke(c,track,w,color);
    }
    c.globalAlpha=.52;c.fillStyle=sand;c.fill(fringe);c.globalAlpha=1;
    for(const [x,y,w,h] of camps)if(visible(x,y,w))paving(c,x,y,w,h,sand);
    for(const [x,y] of ports)if(visible(x,y,95))paving(c,x,y-9,154,87,sand);
    for(const [x,y,r,pale] of debris){
      if(!visible(x,y,2))continue;
      disc(c,x,y+.23,r,"#291b2066",r*.69);
      disc(c,x,y,r,pale<.45?"#a8825c":"#e6bb85",r*.65);
      disc(c,x-r*.21,y-r*.28,r*.55,"#ffe7b78a",r*.22);
    }
    c.restore();
  }
  for(const [x,y,w,h,id,flip,layer] of objects){
    if(!visible(x,y-h*.5,Math.max(w,h)*.6))continue;
    if(layer===0||layer===1)pool(c,x+1,y-h*.08,w*.66,h*.29,"#0d0e1bc9");
    paint(c,layer===1?"landmarks":layer===2?"reef":"wilds",id,x,y,w,h,flip);
  }
  for(const [x,y] of ports)if(visible(x,y,80)){
    c.save();c.translate(x,y);if(x>836)c.scale(-1,1);
    mooring(c);c.restore();
  }
}

function staticLand(c,s,l,t,r,b,wide){
  if(wide){
    if(!s.overview){
      s.overview=canvas(3344,1882);
      const ink=s.overview.getContext("2d");ink.scale(2,2);
      terrain(ink,s,()=>true);
    }
    c.drawImage(s.overview,0,0,1672,941);
    return;
  }
  // Cache only nearby high-density tiles. A two-pixel gutter on each
  // side prevents texture bleed under subpixel camera motion.
  const span=80,pixels=960,density=pixels/span,margin=2/density;
  for(let j=Math.floor(t/span);j*span<b;j++)for(let i=Math.floor(l/span);i*span<r;i++){
    if(i<0||j<0||i>20||j>11)continue;
    const key=j*21+i,x=i*span,y=j*span;
    let tile=s.tiles.get(key);
    if(!tile){
      tile=canvas(pixels+4,pixels+4);
      const pen=tile.getContext("2d");
      pen.setTransform(density,0,0,density,2-x*density,2-y*density);
      terrain(pen,s,(a,b,r)=>a+r>x-margin&&a-r<x+span+margin&&b+r>y-margin&&b-r<y+span+margin);
      if(s.tiles.size>=24)s.tiles.delete(s.tiles.keys().next().value);
    }else s.tiles.delete(key);
    s.tiles.set(key,tile);
    c.drawImage(tile,2,2,pixels,pixels,x,y,span,span);
  }
}


// Carved arches below the walk plane. The abutments and the deck share the
// server segment endpoints, including the junctions over deep water.
function bridge(c,scene,a,b,w){
  const [x,y,dx,dy,d]=segment(a,b),r=w/2;
  c.save();
  c.translate(x,y);
  c.transform(dx,dy,-dy,dx,0,0);
  c.lineJoin="round";
  const length=Math.ceil(d/4),scale=d/length;
  const rand=random(1+Math.round(x+y));

  const shade=c.createLinearGradient(0,-r,0,r);
  shade.addColorStop(0,"#26162b95");shade.addColorStop(.24,"#46252011");
  shade.addColorStop(.65,"#fff2c213");shade.addColorStop(1,"#402030ae");
  if(Math.abs(dx)>.7&&packed()){
    // The span is sheared along its axis, but the columns stay upright.
    // Pavers are centred at 34% of the image height. Keep them on the
    // actual walking line, including on the steeper diagonal spans.
    c.restore();c.save();
    const [u,v]=dx>0?a:b;
    c.translate(u,v);c.transform(Math.abs(dx),dx>0?dy:-dy,0,1,0,0);
    const count=Math.max(1,Math.round(d/118)),span=d/count;
    const height=2.33*w/Math.abs(dx);
    pool(c,d/2,height*.43,d*.74,height*.34,"#002032b8");
    for(let i=0;i<count;i++){
      paint(c,"stonework",0,(i+.5)*span,height*.66,span+4,height);
    }
    c.restore();return;
  }
  c.fillStyle="#3a2a27";c.fillRect(-2,-r,d+4,w);
  c.fillStyle=scene.textures[0];c.fillRect(-1,-r,d+2,w);
  for(let i=0;i<length;i++){
    const u=i*scale;
    c.fillStyle=rand()<.4?"#72636b4d":"#a8b8ce55";
    c.fillRect(u,-r,scale,w);
    c.fillStyle="#523d32";c.fillRect(u,-r,.28,w);
    c.fillStyle="#fff7d4";c.fillRect(u+.3,-r,.18,w);
    c.fillStyle="#37232265";c.fillRect(u+1,rand()*8-4,scale-1,.16);
  }
  c.fillStyle=shade;c.fillRect(0,-r,d,w);
  for(const sign of [-1,1]){
    const v=(r-.6)*sign;
    for(const [offset,width,col] of [[.5,2.4,"#332335"],[0,1.8,"#9f693f"],[-.6,.6,"#ffe4a3"]]){
      c.fillStyle=col;c.fillRect(0,v+offset-width/2,d,width);
    }
    const n=Math.ceil(d/15);
    for(let j=0;j<=n;j++){
      const u=j*d/n;
      c.fillStyle="#382535";c.fillRect(u-1.42,v-1.25,2.84,2.65);
      c.fillStyle="#c3834d";c.fillRect(u-1.1,v-1.44,2.2,2);
      c.fillStyle="#ffdda5";c.fillRect(u-1.13,v-1.44,2.26,.5);
    }
  }
  c.restore();
}

const falls=[[696,66,54],[772,173,56],[757,271,49],[667,315,38],[899,315,33],
  [480,436,35],[356,447,52],[53,376,45],[1247,438,53],[1449,394,35],[1574,387,48],
  [374,589,48],[418,622,42],[667,632,39],[781,665,49],[891,772,42],[772,814,44],
  [488,903,58],[1270,889,44],[1054,526,51],[985,574,32],[689,884,38]];
const cataracts=[[811,70,83],[862,184,81],[807,231,51],[805,660,66],[867,803,73],
  [491,903,72],[1204,424,54],[352,469,57],[931,128,45]];
const skerries=[[34,177,49],[195,47,52],[527,36,37],[851,66,61],[1110,39,42],
  [1450,52,48],[1622,186,34],[78,431,72],[1623,463,69],[1578,470,37],
  [689,523,41],[636,408,21],[913,337,32],[1100,389,29],[824,774,65],[815,908,57],
  [700,916,46],[962,913,41],[1155,905,31],[535,915,33],[67,906,42],[432,908,31]];
const tentacles=[[659,364,71],[567,424,59],[645,527,57],[997,534,51]];

function ocean(c,s,t,l,u,w,h,visible){
  const azure=c.createRadialGradient(832,430,10,832,430,800);
  azure.addColorStop(0,"#00485b");azure.addColorStop(.28,"#035369");azure.addColorStop(.68,"#054367");
  azure.addColorStop(1,"#06304d");
  c.fillStyle=azure;c.fillRect(l,u,w,h);
  c.save();
  c.fillStyle=s.textures[3];
  for(let i=0;i<2;i++){
    c.save();c.globalAlpha=i ? .18 :.81;
    c.globalCompositeOperation=i?"screen":"overlay";
    c.translate(i?4*cos(t*.27):sin(t*.42)*3,i?t*1.6:-t*1.2);
    c.scale(i?-1.35:1,.6);
    c.fillRect(-4000,-4000-t*3,8000,8000+t*6);
    c.restore();
  }
  c.restore();
  for(const [x,y,d] of skerries){
    if(!visible(x,y,d))continue;
    pool(c,x,y,d,d*.49,"#0edecabb");
    if(x%3===0)paint(c,"corsairs",7,x,y,d,d*.81,x%2===1);
    else paint(c,"reef",1,x,y,d*.77,d*.69,x%2===1);
  }
  for(const [x,y,d] of tentacles){
    if(!visible(x,y,d))continue;
    const wave=sin(t*1.3+x);
    pool(c,x,y,d*.8,d*.21,"#26f2ecbe");
    paint(c,"corsairs",5,x,y+1.6*wave,d,d*.82,x>800);
  }
  for(const [x,y,d] of cataracts){
    if(!visible(x,y,d))continue;
    pool(c,x,y,d*1.17,d*.49,"#5bfdfb91");
    const sign=x>836?-1:1;
    paint(c,"reef",0,x-sign*d*.48,y-3,d*.93,d*.61,sign>0);
    paint(c,"reef",1,x+sign*d*.39,y-4,d*.49,d*.63,sign<0);
    paint(c,"reef",2,x,y,d,d*.77,x%2===1);
    for(let i=0;i<32;i++){
      const p=(t*1.4+i*.739)%1;
      const u=x+d*((x%2===1 ? .036:-.036)+.131*sin(i*7)+sin(i*13+t*3)*.016);
      disc(c,u,y-d*(.5-p*.29),.53,"#a4faff74",.26+sin(p*Math.PI)*2);
    }
  }
}

function surf(c,s,t,visible){
  c.save();c.lineCap="round";
  const near=new Path2D(),far=new Path2D();
  for(const [x,y,a] of s.foam){
    if(!visible(x,y,25))continue;
    const ux=cos(a),uy=sin(a);
    for(let i=0;i<4;i++){
      const f=sin(x*3+y*2+i*4.3+t*1.8),r=12+i*2.48+f;
      const n=-5+i*3+f,side=x>836?1:-1;
      const u=x+ux*n-uy*r*side,v=y+uy*n+ux*r*side+5;
      const p=i<2?near:far;
      p.moveTo(u-1.6*ux,v-1.6*uy);
      p.quadraticCurveTo(u-f*uy,v+f*ux,u+ux*(1.9+f),v+uy*(1.9+f));
    }
  }
  stroke(c,near,1.35,"#58f1ea4d");stroke(c,near,.29,"#eaffffaf");stroke(c,far,.18,"#b6fffbab");
  c.restore();
}
function waterfalls(c,t,visible){
  c.save();
  for(const [x,y,r] of falls){
    if(!visible(x,y,r))continue;
    paint(c,"corsairs",6,x,y,r,r*.79,x>836);
    const dir=x>836?-1:1;
    const streaks=new Path2D();
    for(let i=0;i<24;i++){
      const f=(t*1.18+i*.423+x)%1;
      const u=x+dir*r*(.139+sin(i*4)*.104+f*.036);
      const v=y-r*(.55-.42*f);
      streaks.moveTo(u,v);streaks.lineTo(u+dir*.53,v+r*.066);
      disc(c,x+dir*r*(.16+.2*cos(i*7)),y-1-r*.094*sin(f*Math.PI),.3+f*.73,"#e3ffffce");
    }
    stroke(c,streaks,.46,"#ecffff99");pool(c,x+dir*r*.15,y-2,r*.46,r*.14,"#d4ffffc7");
  }
  c.restore();
}

function effects(c,s,world,t,visible){
  for(const [i,base] of world.bases.entries()){
    const [x,y]=base.boat.map(n=>n/s.S),[a,b]=base.chest.map(n=>n/s.S);
    if(!visible(x,y,125))continue;
    pool(c,x+2,y,38,12,"#100e1eff");
    paint(c,"corsairs",i,x,y+9+sin(t+i)*.3,75,72,x>836);
    pool(c,a+1,b+3,19,9,"#1b1020e8");
    paint(c,"corsairs",4,a,b+7,31,26,x>836);
    pool(c,a,b-5,14+2*sin(t*3),9,"#ffcf4248");
    for(const sign of [-1,1]){
      const u=x+(x>836?1:-1)*20,v=y-10+sign*16;
      paint(c,"reef",7,u,v,13,22,x<836);
      pool(c,u,v-18,9+sin(t*5+x),10,"#ffc02e87");
    }
  }
  for(const [i,[x,y,w,h]] of s.landmarks.entries()){
    if(!visible(x,y,w))continue;
    const pulse=.5+.5*sin(t*2+i);
    pool(c,x,y-h*(i===2 ? .76 :.25),w*.2,h*.2,["#1be6ff64","#ad67ff64","#ff4a007a","#ffd41755"][i]);
    if(i===2)for(let j=0;j<20;j++){
      const p=(j*.618+t*.12)%1;
      pool(c,x+sin(j*3)*16+p*26,y-h*.78-89*p,(10+24*p),(11+17*p),"#3e2e3b46");
    }
    for(let n=0;n<22;n++){
      const p=(n*.729+t*.23)%1;
      const u=x+w*.138*sin(n*6.7+p),v=y-h*((i===2 ? .73 :.12)+p*.34);
      disc(c,u,v,(pulse+.7)*.56*sin(p*Math.PI),["#74fafa","#f6d5ff","#ffca27","#fff78c"][i]);
    }
  }
}
function spans(c,s,t,visible){
  const sections=s.bridges;
  for(const [a,b,w] of sections){
    const [x,y,dx,dy,d]=segment(a,b);
    if(visible(x+dx*d/2,y+dy*d/2,d*.6+20))bridge(c,s,a,b,w);
  }
  for(const {point:[x,y],n} of s.junctions.values()){
    if(n===1||!visible(x,y,25))continue;
    const w=n>2?15:11;
    c.save();c.translate(x,y);
    pool(c,0,7,w*1.68,16,"#132133ba");
    paint(c,"stonework",1,0,20,w*2.38,32);
    paint(c,"compass",0,0,6,16,12);c.restore();
  }
  for(const [a,b,w] of sections){
    const [x,y,dx,dy,d]=segment(a,b);
    if(!visible(x+dx*d/2,y+dy*d/2,d*.6+25))continue;
    for(const sign of [-1,1])for(const offset of [d*.18,d*.82]){
      const slope=Math.abs(dx)>.7;
      const u=x+dx*offset-(slope?0:dy*sign*w*.5),v=y+dy*offset+(slope?sign*w*.48/Math.abs(dx):dx*sign*w*.5);
      paint(c,"corsairs",8,u,v+2,7.8,13);
      pool(c,u,v-8,6+sin(u+t*4),7,"#ffbc3499");
    }
  }
}

function flagship(c,g,s,l,t,w,h){
  const [ox,oy]=g.layout[7].ship;
  const x=l-ox,y=t-oy;
  if(x>6530||x+w< -240||y>2410||y+h< -1630)return;
  c.save();
  c.translate(ox,oy);
  const hull=polygon(g.layout[7].deck.map(([u,v])=>[u-ox,v-oy]));
  c.save();c.translate(0,200);
  stroke(c,hull,150,"#47fff433");stroke(c,hull,62,"#a9fff35a");
  stroke(c,hull,28,"#d4ffffc0");c.restore();
  if(!g.renderWorld?.(c,x,y,w,h)){
    c.fillStyle=s.textures[0];c.fill(hull);stroke(c,hull,42,"#5a331d");
    c.fillStyle="#57352a";for(const [a,b,u,v] of g.layout[1]){
      if(a>=ox&&a<ox+5550&&b>=oy-420&&b<oy+1750)c.fillRect(a-ox,b-oy,u,v);
    }
  }
  c.restore();
}

export function harborTerrain(c,g,left,top,w,h){
  let s=scenes.get(g.layout);
  if(!s||s.ready!==packed()){
    s=plan(c,g.layout);
    scenes.set(g.layout,s);
  }
  const {S}=s,world=g.layout[7],time=g.calm?0:g.time;
  const l=left/S,t=top/S,r=l+w/S,b=t+h/S;
  const visible=(x,y,d)=>x+d>l&&x-d<r&&y+d>t&&y-d<b;
  const wide=w/S>290||h/S>200;
  c.save();
  c.scale(S,S);
  ocean(c,s,time,l,t,r-l,b-t,visible);
  surf(c,s,time,visible);
  staticLand(c,s,l,t,r,b,wide);
  waterfalls(c,time,visible);
  effects(c,s,world,time,visible);
  spans(c,s,time,visible);
  c.restore();
  flagship(c,g,s,left,top,w,h);

}
