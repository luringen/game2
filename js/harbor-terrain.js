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
      const a=x+dx*i+dy*2,b=y+dy*i-dx*2,r=23+rand()*16;
      if(inLane(a,b,1))continue;
      place(2,a,b+9,r,r*.54);
      if(rand()<.4)place(4,a+9,b+10,11,9);
    }
  }
  // Low stone clusters and moonlit canopies carry the boundary. Stay out
  // of the fighting circles and keep the ground on a single level.
  function tree(x,y,w){
    const tint=rand();
    place(tint<.25?2:tint<.65?0:1,x,y,w,w*(.78+rand()*.16),"canopy");
  }
  for(let y=-115;y<height/S+150;y+=37)for(let x=-145;x<width/S+150;x+=39){
    const u=x+rand()*29,v=y+rand()*29;
    if(pen.isPointInPath(woods,u,v)||inLane(u,v,8))continue;
    tree(u,v+(v>1080?48:18),70+rand()*59);
  }
  for(const [x,y,w] of world.cover){
    const u=x/S,v=y/S,r=w/S;
    place(2,u,v+r*.54,r*2.35,r*1.14);
    if(rand()<.9){
      // Keep the crown out of the trail immediately north of the trunk.
      const crown=inLane(u,v-r*2.7,3)?3.22:4.05;
      tree(u,v+r*.68,r*crown);
      place(2,u-r*.5,v+r*.62,r*1.35,r*.78);
    }
    if(rand()<.51){
      place(4,u+r*.64,v+r*.58,r*1.42,r*1.21);
      lights.push([u+r*.64,v+r*.12,12,"#09dfff4e"]);
    }else if(rand()<.5){
      place(8,u-r*.64,v+r*.38,18,30,"corsairs");
      lights.push([u-r*.64,v+r*.38-18,15,"#ff982d84"]);
    }
  }
  // Small ground cover only in the gaps. All large obstacles come from
  // the server's footprints, never from randomly scattered cliff sprites.
  for(let n=0;n<1250;n++){
    const x=rand()*width/S,y=rand()*height/S;
    if(!pen.isPointInPath(woods,x,y)||pen.isPointInPath(banks,x,y)||inLane(x,y,5))continue;
    const r=rand()*12+7;
    place(rand()<.18?4:2,x,y,r,r*.47);
  }
  for(const [x,y] of runes)for(const d of [-1,1]){
    place(8,x+d*65,y+7,17,30,"corsairs");
    lights.push([x+d*65,y-10,17,"#ffad4890"]);
  }
  objects.sort((a,b)=>a[1]-b[1]);
  const textures=[51,63,87,152].map((span,i)=>surface(c,i,span));
  const paths=trailSurface(width/S,height/S,track,fringe,camps,textures[0]);
  return {woods,banks,bases,camps,runes,paths,objects,foam,debris,textures,lights,
    center:chart(layout[4]),tiles:new Map(),ready:packed(),S,width:width/S,height:height/S};
}

// Feather the footprint, not the artwork. One continuous mask keeps
// the grain sharp at path crossings and across the cached tile edges.
function trailSurface(w,h,track,fringe,camps,sand){
  const mask=canvas(w,h),pen=mask.getContext("2d");
  pen.lineCap=pen.lineJoin="round";
  stroke(pen,track,26,"#fff");
  pen.fillStyle="#fff";pen.fill(fringe);
  for(const [x,y,a,b] of camps)disc(pen,x,y,a*.47,"#fff",b*.45);
  const surface=canvas(2*w,2*h),ink=surface.getContext("2d");
  ink.filter="blur(15px)";
  ink.drawImage(mask,0,0,2*w,2*h);
  ink.filter="none";ink.scale(2,2);
  ink.globalCompositeOperation="source-in";
  ink.fillStyle=sand;ink.fillRect(0,0,w,h);
  return surface;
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
  const {banks,woods,paths,objects,bases,camps,debris,textures:[,grass,rock]}=s;
  c.lineCap=c.lineJoin="round";
  c.save();
  const land=new Path2D();
  land.rect(-160,-160,s.width+320,s.height+320);land.addPath(banks);
  c.clip(land,"evenodd");
  c.fillStyle=grass;c.fill(land,"evenodd");
  c.fillStyle="#06314a87";c.fill(land,"evenodd");
  c.fillStyle="#03212835";c.fill(woods);
  stroke(c,banks,11,rock);stroke(c,banks,23,"#041e2790");
  c.globalAlpha=.52;c.drawImage(paths,0,0,s.width,s.height);c.globalAlpha=1;
  for(const [x,y,r,pale] of debris){
    if(!visible(x,y,2))continue;
    disc(c,x,y+.23,r,"#291b2066",r*.69);
    disc(c,x,y,r,pale<.45?"#716f57":"#a69877",r*.65);
  }
  c.fillStyle="#05162a72";c.fill(land,"evenodd");
  for(const [x,y,w,h] of camps)if(visible(x,y,w))pool(c,x,y,w*.55,h*.61,"#c3f59f38");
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
  c.fillStyle="#00142260";c.fill(outer,"evenodd");c.restore();
  for(const [i,base] of bases.entries())if(visible(...base.chest,148))campArt(c,{...base,index:i});
  for(const [i,[x,y]] of s.runes.entries()){
    if(!visible(x,y,76))continue;
    pool(c,x,y+3,63,38,"#09181deb");
    c.save();if(i%2)c.filter="hue-rotate(111deg) saturate(1.3)";
    paint(c,"grove",8,x,y+40,128,90);
    c.restore();
    if(i%2){
      // The side beacons carry the spiral sigil instead of the north/south triangle.
      disc(c,x,y-6,32,"#281b3d",19);
      const spiral=new Path2D();
      for(const sign of [-1,1])for(let n=0;n<=50;n++){
        const a=n*.103,r=2+n*.42;
        const u=x+sign*r*cos(a),v=y-6+sign*r*.69*sin(a);
        if(n===0)spiral.moveTo(u,v);else spiral.lineTo(u,v);
      }
      stroke(c,spiral,8,"#a452fc");stroke(c,spiral,4,"#fff2ff");
    }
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
  const span=192,pixels=960,density=pixels/span,margin=2/density;
  for(let j=Math.floor(t/span);j*span<b;j++)for(let i=Math.floor(l/span);i*span<r;i++){
    if(i< -1||j< -1||i*span>s.width+160||j*span>s.height+160)continue;
    const key=i+":"+j,x=i*span,y=j*span;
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


function lake(c,s,t,l,u,w,h,visible){
  const [cx,cy]=s.center;
  const azure=c.createRadialGradient(cx,cy,34,cx,cy,200);
  azure.addColorStop(0,"#012a36");azure.addColorStop(.59,"#004d51");azure.addColorStop(1,"#07635d");
  c.fillStyle="#071b26";c.fillRect(l,u,w,h);
  if(!visible(cx,cy,226))return;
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
  for(const [x,y,d] of [[475,597,13],[541,710,20],[736,697,17],[786,560,12],[582,496,14]]){
    pool(c,x,y,d,d*.49,"#0edecabb");
    paint(c,"reef",1,x,y,d,d*.68,x>cx);
  }
  c.restore();
}

function effects(c,s,t,visible){
  for(const [x,y,r,col] of s.lights){
    if(!visible(x,y,r))continue;
    pool(c,x,y,r+sin(t*3+x),r,col);
    if(col.startsWith("#ff")){
      disc(c,x,y,1.3,"#ffeab1",2+.4*sin(t*4+y));
      pool(c,x,y,7,9,"#ffcc6a98");
    }
  }
  for(const [i,[x,y]] of s.runes.entries()){
    if(!visible(x,y,65))continue;
    const r=42+sin(t*2+i)*6;
    pool(c,x,y-6,r,r*.79,i%2?"#c54fffb7":"#08ffefa6");
    for(let n=0;n<11;n++){
      const progress=(t*.33+n*.368)%1;
      disc(c,x+26*sin(n*3.35+t*.22),y-6-progress*36,.89*sin(progress*Math.PI),i%2?"#ebbeff":"#72fdf8");
    }
  }
  for(const {chest:[x,y],side} of s.bases){
    if(!visible(x,y,150))continue;
    pool(c,x,y-6,43,33,"#ffbc4329");
    const u=x+side*44,v=y-40;
    paint(c,"corsairs",8,u,v,14,24);
    pool(c,u,v-14,18+sin(t*3+y),16,"#ffb54a95");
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
// The shore and ship zoom together. The chart and the PvP deck have
// independent collision layers even where their numerical coordinates overlap.
function deckZoom(g){
  const p=g.port,base=g.layout[7].deckScale;
  if(p.phase!=="lift"&&p.phase!=="return")return p.stage?1:base;
  const k=Math.max(0,Math.min(1,1-(p.left-(performance.now()-p.received)/1000)/p.duration));
  const focus=p.phase==="lift"?Math.max(0,(k-.35)/.65):1-k;
  return base+(1-base)*focus*focus*(3-2*focus);
}

function flagship(c,g,s,l,t,w,h,scale){
  const [ox,oy]=g.layout[7].ship,[cx,cy]=g.layout[4];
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
    c.fillStyle="#57352a";for(const [a,b,u,v] of g.layout[7].deckWalls){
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
  const zoom=deckZoom(g),factor=zoom/g.layout[7].deckScale;
  const [cx,cy]=g.layout[4],unit=S*factor;
  const l=(left-cx)/unit+cx/S,t=(top-cy)/unit+cy/S,r=l+w/unit,b=t+h/unit;
  const visible=(x,y,d)=>x+d>l&&x-d<r&&y+d>t&&y-d<b;
  const wide=r-l>570||b-t>420||g.port.phase==="tour";
  c.save();
  c.translate(cx*(1-factor),cy*(1-factor));c.scale(unit,unit);
  lake(c,s,time,l,t,r-l,b-t,visible);
  surf(c,s,time,visible);
  staticLand(c,s,l,t,r,b,wide);
  effects(c,s,time,visible);
  c.restore();
  flagship(c,g,s,left,top,w,h,zoom);

}
