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

// The atlas, paths, hitboxes and minimap use the same chart coordinates.
// Only the unplayable forest fringe is filled densely. Keep combat lanes clear.
function plan(c,layout){
  const [floor,,width,,,height,,world]=layout,S=world.scale;
  const rand=random(1343),chart=p=>p.map(x=>x/S);
  const [outer,lake]=floor.map(p=>p.map(chart));
  const banks=polygon(lake),woods=polygon(outer);
  const bases=world.bases.map(b=>({...b,chest:chart(b.chest),walls:b.walls.map(chart)}));
  const camps=world.camps.map(({center,size})=>[...chart(center),...chart(size)]);
  const runes=world.runes.map(chart);
  const roads=world.routes.map(path=>path.map(chart));
  const lanes=roads.flatMap(pathEdges);
  const track=new Path2D(),debris=[],fringe=new Path2D(),lights=[],objects=[],foam=[];
  const place=(id,x,y,w,h,atlas="grove")=>objects.push([x,y,w,h,id,rand()>.5,atlas]);
  const clear=(x,y,r)=>camps.some(([a,b,w,h])=>hypot((x-a)/(w*.5+r),(y-b)/(h*.5+r))<1)
    ||bases.some(({chest:[a,b]})=>hypot((a-x)/(106+r),(b-y)/(68+r))<1)
    ||runes.some(([a,b])=>hypot((x-a)/(48+r),(y-b)/(36+r))<1);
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
      for(let j=0;j<d;j+=3){
        const f=rand(),side=(j%2?1:-1)*(8+rand()*7)+2*bend*f*(1-f);
        const u=x+dx*d*f-dy*side,v=y+dy*d*f+dx*side;
        if(clear(u,v,-4))continue;
        const r=.8+rand()*3.4;
        fringe.moveTo(u+r,v);fringe.ellipse(u,v,r,r*.75,0,0,tau);
        debris.push([u,v,rand()*.78+.32,rand()]);
      }
    }
  }
  const pen=canvas(1,1).getContext("2d");
  const inLane=(x,y,r)=>clear(x,y,r)||lanes.some(line=>distance(x,y,line)<r+15);
  for(const [x,y,dx,dy,d] of pathEdges([...lake,lake[0]])){
    for(let i=0;i<d;i+=11)foam.push([x+dx*i,y+dy*i,Math.atan2(dy,dx)]);
    for(let i=0;i<d;i+=24){
      const a=x+dx*i+dy*9,b=y+dy*i-dx*9,r=34+rand()*24;
      if(inLane(a,b,1))continue;
      place(rand()<.4?5:2,a,b+12,r,r*.77);
      if(rand()<.4)place(4,a+9,b+10,11,9);
    }
  }
  // Draw foliage in the depths behind the walkable perimeter.
  for(let y=-30;y<height/S+110;y+=32)for(let x=-15;x<width/S+40;x+=34){
    const u=x+rand()*29,v=y+rand()*29;
    if(pen.isPointInPath(woods,u,v)||inLane(u,v,8))continue;
    const r=62+rand()*54;
    // Let the canopy fade back behind the southern patrols and low trail.
    const edge=v>900&&u>289&&u<1150;
    place(rand()<.19?1:0,u,v+(edge?41:9),r,r*(edge?.69:.91));
  }
  for(const [x,y,w] of world.cover){
    const u=x/S,v=y/S,r=w/S;
    for(const side of [-1,1]){
      const a=u+side*r*.54;
      place(rand()<.35?5:2,a,v+r*.35,r*1.72,r*1.04);
      place(0,a,v-r*.16,r*1.59,r*1.78);
    }
    const kind=rand();
    place(kind<.32?1:kind<.46?3:kind<.65?2:0,u,v+r*.52,r*2.35,r*2.21);
    if(rand()<.43){
      place(4,u+r*.64,v+r*.52,r*.75,r*.63);
      lights.push([u+r*.64,v+r*.24,11,"#09dfff65"]);
    }
  }
  for(let n=0;n<5800;n++){
    const x=rand()*width/S,y=rand()*height/S;
    if(!pen.isPointInPath(woods,x,y)||pen.isPointInPath(banks,x,y)||inLane(x,y,1))continue;
    const r=rand()*22+13;
    if(!inLane(x,y,11)&&rand()<.61)place(rand()<.68?0:1,x,y+9,r*1.79,r*1.68);
    else if(rand()<.14)place(4,x,y,11,9);
    else place(rand()<.76?2:5,x,y,r*.68,r*.34);
  }
  for(const [x,y] of [[169,434],[445,620],[600,194],[789,710],[810,319],[1281,225],[1341,472],[652,93]]){
    place(3,x-19,y+3,56,47);
    place(8,x,y,13,22,"corsairs");lights.push([x,y-14,16,"#ffaf3d9d"]);
  }
  objects.sort((a,b)=>a[1]-b[1]);
  const textures=[63,89,87,152].map((span,i)=>surface(c,i,span));
  return {woods,banks,bases,camps,runes,track,objects,foam,debris,textures,fringe,lights,
    tiles:new Map(),ready:packed(),S,width:width/S,height:height/S};
}

function campArt(c,base){
  const {chest:[x,y],walls,side}=base;
  pool(c,x,y+4,131,84,"#040e17fd");
  paint(c,"courtyard",0,x,y+80,243,156);
  const front=dy=>dy>y+18;
  for(const layer of [false,true]){
    for(const [u,v,w] of walls){
      if(front(v)!==layer)continue;
      const pillar=w<32;
      pool(c,u+3,v+1,w*.86,12,"#120e18d6");
      paint(c,pillar?"grove":"forest",pillar?6:8,u,v+7,pillar?32:w+14,pillar?47:35,side<0);
    }
    if(!layer){
      const flag=x-side*54;
      c.save();
      c.translate(flag,y-26);c.transform(side,-.32,0,1,0,0);
      paint(c,"forest",6,0,0,61,72);
      c.beginPath();c.rect(-18,-56,36,47);c.clip();
      c.filter="hue-rotate("+[0,-148,65,-68][base.index]+"deg) saturate(1.35)";
      paint(c,"forest",6,0,0,61,72);
      c.restore();
      pool(c,x+1,y+6,37,18,"#100a19f8");
      c.save();c.filter="saturate(1.43) brightness(1.15)";
      paint(c,"grove",7,x,y+14,53,44,side<0);c.restore();
    }
  }
}

function terrain(c,s,visible){
  const {banks,woods,track,fringe,objects,bases,camps,debris,textures:[sand,grass,rock]}=s;
  c.lineCap=c.lineJoin="round";
  c.save();
  const land=new Path2D();
  land.rect(-160,-160,s.width+320,s.height+320);land.addPath(banks);
  c.clip(land,"evenodd");
  c.fillStyle=grass;c.fill(land,"evenodd");
  c.fillStyle="#14372365";c.fill(land,"evenodd");
  c.fillStyle="#81942542";c.fill(woods);
  stroke(c,banks,29,rock);stroke(c,banks,44,"#041e27ab");
  c.save();
  for(const [w,color,alpha] of [[52,"#526207",.16],[41,"#a3a132",.23],[33,sand,.13],[26,sand,.18],[20,sand,.3],[15,"#be9254",.15]]){
    c.globalAlpha=alpha;stroke(c,track,w,color);
  }
  c.globalAlpha=.23;c.fillStyle=sand;c.fill(fringe);c.restore();
  for(const [x,y,w,h] of camps)if(visible(x,y,w)){
    pool(c,x,y,w*.8,h*.82,"#c1ae4eaf");
    for(const [r,a] of [[.62,.08],[.57,.14],[.5,.19],[.44,.2]]){
      c.globalAlpha=a;disc(c,x,y,w*r,sand,h*r);
    }
    c.globalAlpha=1;
  }
  for(const [x,y,r,pale] of debris){
    if(!visible(x,y,2))continue;
    disc(c,x,y+.23,r,"#291b2066",r*.69);
    disc(c,x,y,r,pale<.45?"#736c3a":"#baaa62",r*.65);
  }
  c.fillStyle="#16251f53";c.fill(land,"evenodd");
  for(const [x,y,w,h] of camps)if(visible(x,y,w))pool(c,x,y,w*.55,h*.61,"#d4b64347");
  c.restore();
  for(const [x,y,w,h,id,flip,atlas] of objects){
    if(!visible(x,y-h*.5,Math.max(w,h)*.6))continue;
    pool(c,x+1,y-h*.08,w*.65,h*.31,"#060f17cf");
    paint(c,atlas,id,x,y,w,h,flip);
  }
  // Fall into blue-black at the treeline, leave the trails softly lit.
  c.save();
  c.clip(land,"evenodd");c.fillStyle="#0014282f";c.fill(land,"evenodd");
  for(const [w,col] of [[120,"#02101d26"],[68,"#02162742"],[24,"#02142756"]])stroke(c,woods,w,col);
  const outer=new Path2D(woods);outer.rect(-160,-160,s.width+320,s.height+320);
  c.fillStyle="#00142280";c.fill(outer,"evenodd");c.restore();
  for(const [i,base] of bases.entries())if(visible(...base.chest,148))campArt(c,{...base,index:i});
  for(const [i,[x,y]] of s.runes.entries()){
    if(!visible(x,y,76))continue;
    pool(c,x,y+3,63,38,"#09181deb");
    c.save();if(i%2)c.filter="hue-rotate(-145deg) saturate(.62)";
    paint(c,"grove",8,x,y+28,95,62);
    c.restore();
    if(i%2===0)for(const d of [-1,1])paint(c,"grove",6,x+d*45,y-12,31,44,d>0);
  }
}

function staticLand(c,s,l,t,r,b,wide){
  if(wide){
    if(!s.overview){
      s.overview=canvas(2*s.width,2*s.height);
      const ink=s.overview.getContext("2d");ink.scale(2,2);
      terrain(ink,s,()=>true);
    }
    c.drawImage(s.overview,0,0,s.width,s.height);
    return;
  }
  // Cache only nearby high-density tiles. A two-pixel gutter on each
  // side prevents texture bleed under subpixel camera motion.
  const span=108,pixels=1080,density=pixels/span,margin=2/density;
  for(let j=Math.floor(t/span);j*span<b;j++)for(let i=Math.floor(l/span);i*span<r;i++){
    if(i<0||j<0||i*span>s.width||j*span>s.height)continue;
    const key=j*Math.ceil(s.width/span)+i,x=i*span,y=j*span;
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


const falls=[[464,469,49],[657,361,57],[864,381,47],[964,444,47],[574,673,47]];
function lake(c,s,t,l,u,w,h,visible){
  const azure=c.createRadialGradient(724,516,34,724,516,315);
  azure.addColorStop(0,"#012a36");azure.addColorStop(.59,"#004d51");azure.addColorStop(1,"#07635d");
  c.fillStyle="#071b26";c.fillRect(l,u,w,h);
  if(!visible(724,516,352))return;
  c.save();
  c.clip(s.banks);c.fillStyle=azure;c.fill(s.banks);
  c.fillStyle=s.textures[3];
  for(let i=0;i<2;i++){
    c.save();c.globalAlpha=i ? .14 :.71;
    c.globalCompositeOperation=i?"screen":"overlay";
    c.translate(i?4*cos(t*.27):sin(t*.42)*3,i?t*1.6:-t*1.2);
    c.scale(i?-1.35:1,.6);
    c.fillRect(-4000,-4000-t*3,8000,8000+t*6);
    c.restore();
  }
  stroke(c,s.banks,49,"#0fe2cc26");stroke(c,s.banks,14,"#7effe82d");
  for(const [x,y,d] of [[523,563,32],[644,651,28],[902,604,27],[944,511,14],[758,353,17]]){
    pool(c,x,y,d,d*.49,"#0edecabb");
    paint(c,"reef",1,x,y,d,d*.68,x>724);
  }
  c.restore();
}

function effects(c,s,t,visible){
  for(const [x,y,r,col] of s.lights){
    if(visible(x,y,r))pool(c,x,y,r+sin(t*3+x),r,col);
  }
  for(const [i,[x,y]] of s.runes.entries()){
    if(!visible(x,y,65))continue;
    const r=42+sin(t*2+i)*6;
    pool(c,x,y-6,r,r*.79,i%2?"#ff8b0fb7":"#08ffefa6");
    for(let n=0;n<11;n++){
      const progress=(t*.33+n*.368)%1;
      disc(c,x+26*sin(n*3.35+t*.22),y-6-progress*36,.89*sin(progress*Math.PI),i%2?"#ffda78":"#72fdf8");
    }
  }
  for(const {chest:[x,y],side} of s.bases){
    if(!visible(x,y,150))continue;
    pool(c,x,y-6,43,33,"#ffbc4329");
    const u=x+side*44,v=y-40;
    paint(c,"corsairs",8,u,v,14,24);
    pool(c,u,v-14,24+sin(t*3+y),21,"#ffb54abf");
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
      const n=-5+i*3+f,side=1;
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
    paint(c,"corsairs",6,x,y,r,r*.79,x>724);
    const dir=x>724?-1:1;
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

function flagship(c,g,s,l,t,w,h){
  const [ox,oy]=g.layout[7].ship;
  // At a distance the flagship fits the chart. Zoom into the original deck
  // during the summons, before gameplay resumes at the standard world scale.
  const [cx,cy]=g.layout[4],p=g.port;
  const k=p.duration?Math.min(1,1-(p.left-(performance.now()-p.received)/1000)/p.duration):0;
  let focus=p.stage?1:0;
  if(p.phase==="lift")focus=k;
  if(p.phase==="return")focus=1-k;
  const scale=s.S/16+(1-s.S/16)*focus*focus*(3-2*focus);
  const x=(l-cx)/scale+cx-ox,y=(t-cy)/scale+cy-oy;
  w/=scale;h/=scale;
  if(x>6530||x+w< -240||y>2410||y+h< -1630)return;
  c.save();
  c.translate(cx,cy);c.scale(scale,scale);c.translate(ox-cx,oy-cy);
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
  const {S}=s,time=g.calm?0:g.time;
  const l=left/S,t=top/S,r=l+w/S,b=t+h/S;
  const visible=(x,y,d)=>x+d>l&&x-d<r&&y+d>t&&y-d<b;
  const wide=w/S>290||h/S>200;
  c.save();
  c.scale(S,S);
  lake(c,s,time,l,t,r-l,b-t,visible);
  surf(c,s,time,visible);
  staticLand(c,s,l,t,r,b,wide);
  waterfalls(c,time,visible);
  effects(c,s,time,visible);
  c.restore();
  flagship(c,g,s,left,top,w,h);

}
