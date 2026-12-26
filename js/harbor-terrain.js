import {paint,packed,surface,castShadow,watchBanner} from "./harbor-sprites.js";
import {altar,current} from "./harbor-shrines.js";
import {nightAir,keyLight} from "./harbor-light.js";
import {drawReeds,festoon} from "./harbor-fringe.js";
import {lagoonKraken} from "./harbor-kraken.js";
import {falls,lagoonLight,spillways} from "./harbor-water.js";

const tau=Math.PI*2;
const scenes=new WeakMap();
export function actorLight(g,f){
  const s=scenes.get(g.layout);
  if(!s||g.port?.phase!=="islands"||!g.detail)return;
  return keyLight(s,f.x/s.S,f.y/s.S,g.calm?0:g.time);
}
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
function distanceSquared(x,y,[u,v,dx,dy,length]){
  const f=Math.max(0,Math.min(length,(x-u)*dx+(y-v)*dy));
  return (x-u-f*dx)**2+(y-v-f*dy)**2;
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
  const land=new Path2D();
  land.rect(-160,-160,width/S+320,height/S+320);land.addPath(banks);
  const bases=world.bases.map(({chest,side,approach},index)=>({chest:chart(chest),side,approach,index}));
  const camps=world.camps.map(({center,size})=>[...chart(center),...chart(size)]);
  const runes=world.runes.map(chart);
  const roads=world.routes.map(path=>path.map(chart));
  const lanes=roads.flatMap(pathEdges);
  const track=new Path2D(),debris=[],fringe=new Path2D(),lights=[],objects=[],foam=[];
  const place=(id,x,y,w,h,atlas="grove",flip=rand()>.5)=>objects.push([x,y,w,h,id,flip,atlas]);
  const salvage=(id,x,y,w,h,flip)=>place(id,x,y,w,h,"salvage",flip);
  const moon=(id,x,y,w,h,flip)=>place(id,x,y,w,h,"moongrove",flip);
  const isle=(id,x,y,w,h,flip)=>place(id,x,y,w,h,"cursed-isle",flip);
  const crag=(id,x,y,w,h,flip)=>place(id,x,y,w,h,"isle-crags",flip);
  const ropes=[],reeds=[],detail=random(5883);
  // Avoid a square root and general hypot normalisation for every
  // placement test. These are visual features, never navigation inputs.
  const inside=(x,y,w,h)=>(x/w)**2+(y/h)**2<1;
  const clear=(x,y,r)=>camps.some(([a,b,w,h])=>inside(x-a,y-b,w*.5+r,h*.5+r))
    ||bases.some(({chest:[a,b]})=>inside(a-x,b-y,106+r,68+r))
    ||runes.some(([a,b])=>inside(x-a,y-b,48+r,36+r));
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
  const inLane=(x,y,r)=>clear(x,y,r)||lanes.some(line=>distanceSquared(x,y,line)<(r+15)**2);
  const shore=random(944);
  for(const [x,y,dx,dy,d] of pathEdges([...lake,lake[0]])){
    for(let i=0;i<d;i+=4+rand()*6)foam.push([x+dx*i,y+dy*i,Math.atan2(dy,dx),rand()*6]);
    for(let i=0;i<d;i+=11+rand()*6){
      const offset=rand()*7-3,a=x+dx*i+dy*offset,b=y+dy*i-dx*offset,r=19+rand()*17;
      const style=shore(),span=r*(.6+rand()*.34);
      if(style<.28)isle(3,a,b+6,r*1.3,span*1.49);
      else if(style<.58)isle(5,a,b+5,r*1.31,span);
      else isle(4,a,b+7,r*1.24,span);
      if(rand()<.62)isle(7,a-6,b+7,r*.76,r*.48);
      if(rand()<.23)isle(8,a+9,b+10,14,14);
    }
  }
  // Leave the lip of the cascades visible. These objects are the shoreline
  // dressing only, never the colliders or the foreground creature.
  for(let i=objects.length-1;i>=0;i--){
    const [x,y]=objects[i];
    if(falls.some(([u,v,w])=>Math.abs(x-u)<w*.36&&Math.abs(y-v)<w*.58))objects.splice(i,1);
  }
  // Low stone clusters and moonlit canopies carry the boundary. Stay out
  // of the fighting circles and keep the ground on a single level.
  function tree(x,y,w){
    const tint=rand();
    if(rand()<.24)isle(2,x,y,w*.8,w*1.08);
    else isle(tint<.46?1:0,x,y,w,w*(.84+rand()*.16));
  }
  for(let y=-115;y<height/S+150;y+=37)for(let x=-145;x<width/S+150;x+=39){
    const u=x+rand()*29,v=y+rand()*29;
    if(pen.isPointInPath(woods,u,v)||inLane(u,v,8))continue;
    const size=87+rand()*62;
    if(detail()<.33)crag(detail()<.57?0:2,u,v+(v>1080?72:22),size*1.04,size*1.1);
    else tree(u,v+(v>1080?48:18),size);
  }
  // The footprint of each large ruin is an existing piece of solid cover.
  const monuments=[
    [539,483,3,68],[800,515,3,56],[446,708,3,72],[732,739,3,57],
    [658,112,3,57],[477,532,4,50],[308,1133,4,57],[937,1141,4,57],
    [601,458,6,36],[415,565,8,27],[822,646,8,28],[656,785,8,33],
    [532,737,6,38],[756,467,6,55]
  ];
  // Match landmarks to existing cover, never introduce new blockers.
  const outcrops=[
    [539,243,1,77],[844,370,0,82],[421,480,3,68],[1154,939,4,86],
    [750,949,4,82],[841,849,1,76],[731,239,5,67],[397,339,5,57],
    [1172,583,1,70],[101,633,4,70],[379,101,4,80],[819,1126,5,70],
    [965,533,3,58],[467,856,3,63],[693,425,0,73],[692,803,2,68]
  ];
  for(const [x,y,w] of world.cover){
    const u=x/S,v=y/S,r=w/S;
    const feature=monuments.find(([a,b])=>hypot(a-u,b-v)<4);
    const reef=outcrops.find(([a,b])=>hypot(a-u,b-v)<4);
    // Keep the rock's foot behind the prop at the same anchor, so it
    // cannot hide the lantern, arch or trunk when depth-sorted.
    isle(4,u,v+r*.24,r*2.65,r*1.6);
    if(feature){
      const [,,id,d]=feature;
      if(id===6)isle(8,u,v+r*.29,d,d*1.23);
      else if(id===3)isle(6,u,v+r*.35,d,d*1.04,u>627);
      else moon(id,u,v+r*.35,d,d*(id===8?1.32:1.04),u>627);
      if(id===8)lights.push([u,v+r*.35-d*.76,26,"#ffab469c"]);
    }else if(reef){
      const [,,id,span]=reef;
      crag(id,u,v+r*.51,span,span,u>627);
      if(id!==3)ropes.push([u,v-span*(id===1?.13:.22),span*.69]);
      // Narrow rock apron: overlap the bottom silhouette of the steep
      // cliff with rubble and roots at ground level, without new cover.
      if(id===0||id===2||id===1){
        const base=v+r*.51;
        isle(4,u-.17*span,base+span*.046,span*.42,span*.23,u>627);
        isle(7,u+.22*span,base+span*.042,span*.31,span*.16,u<627);
      }
    }else if(rand()<.76){
      // Keep the crown out of the trail immediately north of the trunk.
      const crown=inLane(u,v-r*2.7,3)?3.22:4.4;
      tree(u,v+r*.68,r*crown);
      isle(7,u-r*.63,v+r*.68,r*1.78,r*1.12);
    }else if(rand()<.52){
      moon(8,u,v+r*.42,r*1.58,r*2.08);
      lights.push([u,v-r*.83,24,"#ffad4893"]);
    }else{
      const flip=rand()<.5;
      salvage(6,u,v+r*.55,r*2.1,r*2.57,flip);
      lights.push([u+(flip?-.71:.71)*r,v-r*1.02,19,"#ffab3f65"]);
    }
    if(rand()<.35){
      isle(8,u+r*.7,v+r*.75,r*1.5,r*1.59);
      lights.push([u+r*.7,v-r*.05,22,"#18ffb078"]);
    }else if(rand()<.26){
      isle(7,u+r*.63,v+r*.83,r*1.22,r*.86);
    }else if(!feature&&rand()<.31){
      place(8,u-r*.64,v+r*.79,18,30,"corsairs");
      lights.push([u-r*.64,v+r*.79-24,15,"#ff982d62"]);
    }
  }
  // A second fringe just beyond the playable contour breaks up the
  // repetitive crowns and frames the clearings with exposed roots.
  for(const [x,y,dx,dy,d] of pathEdges([...outer,outer[0]])){
    for(let i=8;i<d;i+=52+rand()*55){
      const u=x+dx*i+dy*9,v=y+dy*i-dx*9;
      if(inLane(u,v,17))continue;
      const span=90+rand()*55;
      if(rand()<.48){
        const base=v+(v>1080?64:19);
        crag(detail()<.5?0:2,u,base,span,span*.97);
        if(!ropes.some(([a,b])=>hypot(a-u,b-base+span*.23)<118))
          ropes.push([u,base-span*.23,span*.76]);
      }else isle(rand()<.36?1:0,u,v+(v>1080?58:14),span,span*.92);
      if(v<180||u<110||u>1140)isle(7,u+8,v+25,34,24);
    }
  }
  for(const [x,y,w] of ropes)lights.push([x,y+w*.075,w*.33,"#459cfc4b","string"]);
  // Place the crew's gear along the rim, away from trail entrances and spawns.
  const hearths=[];
  for(const [index,[cx,cy,w,h]] of camps.entries()){
    const props=[[2,0,7,8],[1,2,7,0,8],[2,1,7,0,5,8]][index%3];
    const sites=[];
    for(let n=0;n<90&&sites.length<props.length;n++){
      const a=(cy<610?-1:1)*Math.PI*.5+n*2.4+index*.8;
      const x=cx+w*.52*cos(a),y=cy+h*.51*sin(a);
      if(lanes.some(seg=>distanceSquared(x,y,seg)<19**2)||sites.some(([u,v])=>hypot(x-u,y-v)<31)
        ||!pen.isPointInPath(woods,x,y)||clear(x,y,-4))continue;
      const id=props[sites.length],flip=x>cx;
      if(id===7&&hearths.some(([u,v])=>hypot(x-u,y-v)<110))continue;
      const [width,height]=({0:[25,25],1:[31,25],2:[37,46],5:[34,23],7:[27,26],8:[20,15]})[id];
      if(id===5)isle(4,x,y,width,height,flip);
      else salvage(id,x,y,width,height,flip);
      sites.push([x,y]);
      if(id===2)lights.push([x+(flip?6:-6),y-21,19,"#ffb14861"]);
      if(id===0)lights.push([x+(flip?-4:4),y-18,16,"#ffb1486a"]);
      if(id===7){
        hearths.push([x,y]);
        lights.push([x,y-11,27,"#ff862458","fire"]);
      }
    }
  }
  // Low rosettes at the edge of clearings leave the centre clear for combat.
  for(let n=0;n<3400;n++){
    const x=rand()*width/S,y=rand()*height/S;
    if(!pen.isPointInPath(woods,x,y)||pen.isPointInPath(banks,x,y)||inLane(x,y,5))continue;
    const r=rand()*19+9;
    if(detail()<.22||world.cover.some(([u,v,w])=>(u/S-x)**2+(v/S-y)**2<(w/S*.91)**2))continue;
    if(rand()<.11)isle(3,x,y,r*.8,r*.79);
    else if(rand()<.21)isle(4,x,y,r,r*.65);
    else isle(7,x,y,r,r*(.48+rand()*.25));
  }
  // Narrow banks of long grass at the edges of the fighting circles.
  for(const [index,[cx,cy,w,h]] of camps.entries()){
    for(let n=0;n<40;n++){
      const a=index*1.34+n*2.4,x=cx+(w*.5+14)*cos(a),y=cy+(h*.5+14)*sin(a);
      if(!pen.isPointInPath(woods,x,y)||pen.isPointInPath(banks,x,y)||inLane(x,y,6)
        ||world.cover.some(([u,v,r])=>hypot(u/S-x,v/S-y)<r/S+12)
        ||objects.some(([u,v,w])=>w>18&&hypot(u-x,v-y)<w*.41+10))continue;
      const span=48+detail()*25;
      reeds.push([x,y,span,span*.42,index%3]);
      break;
    }
  }
  for(const [x,y] of runes)for(const d of [-1,1]){
    place(8,x+d*65,y+7,17,30,"corsairs");
    lights.push([x+d*65,y-10,17,"#ffad4890"]);
  }
  // Lantern anchors on the two mirrored courts in tools/harbor_camps.py.
  for(const {chest:[x,y],side,approach} of bases){
    for(const [u,v] of [[-92,0],[-45,82],[80,-approach*47]]){
      lights.push([x+u*side,y+v*.63-16.5,20,"#ffab3d80"]);
    }
  }
  // Large background trees sit behind the smaller details at the forest edge.
  const layer=([,,w,,id,,atlas])=>w>85&&(atlas==="isle-crags"||atlas==="cursed-isle"&&id<=2)?1:0;
  objects.sort((a,b)=>layer(b)-layer(a)||a[1]-b[1]);
  // Only free-standing fronds belong in the animated foreground. Bake
  // partially hidden vegetation at its true depth behind trunks and arches.
  const ferns=new Set(),foliage=random(208);
  const tallest=objects.reduce((height,item)=>Math.max(height,item[3]),0);
  for(const [index,plant] of objects.entries()){
    const [x,y,w,,id,,atlas]=plant;
    if(atlas!=="cursed-isle"||id!==7||w>=39)continue;
    plant[2]*=.64+foliage()*.31;
    plant[3]*=.58+foliage()*.41;
    if(!pen.isPointInPath(woods,x,y)||pen.isPointInPath(banks,x,y)||clear(x,y,4))continue;
    let hidden=false;
    for(let i=index+1;i<objects.length;i++){
      const [u,v,width,height]=objects[i];
      if(v-y>tallest)break;
      if(v-y<height&&Math.abs(u-x)<(width+plant[2])*.5){
        hidden=true;
        break;
      }
    }
    if(!hidden)ferns.add(plant);
  }
  const scene={woods,banks,land,bases,camps,runes,objects,ferns,foam,debris,lights,ropes,reeds,
    center:chart(layout[4]),tiles:new Map(),S,width:width/S,height:height/S};
  // Keep the seeded scene if the first frame preceded the atlas download.
  // Only its surfaces and cached tiles depend on the arriving textures.
  scene.refresh=ctx=>{
    scene.ready=packed();
    scene.textures=[141,102,87,152,298].map((span,i)=>surface(ctx,i,span));
    scene.paths=trailSurface(scene.width,scene.height,track,fringe,camps,scene.textures[0],scene.textures[4]);
    scene.tiles.clear();scene.overview=scene.chart=scene.reflections=null;
    if(scene.ready)scene.refresh=null;
  };
  scene.refresh(c);
  return scene;
}

// Feather the footprint, not the artwork. One continuous mask keeps
// the grain sharp at path crossings and across the cached tile edges.
function trailSurface(w,h,track,fringe,camps,sand,pavers){
  const mask=canvas(w,h),pen=mask.getContext("2d");
  const rng=random(803);
  pen.lineCap=pen.lineJoin="round";
  stroke(pen,track,52,"#fff");
  pen.fillStyle="#fff";pen.fill(fringe);
  for(const [x,y,a,b] of camps)disc(pen,x,y,a*.51,"#fff",b*.52);
  // Patchy mulch under the worn edges. Disturb the alpha mask before
  // feathering so the grass texture continues through gaps in the path.
  pen.globalCompositeOperation="destination-out";
  for(let n=0;n<2800;n++){
    const r=1+rng()*9;
    disc(pen,rng()*w,rng()*h,r,"#00000048",r*.68);
  }
  pen.globalCompositeOperation="source-over";
  const surface=canvas(2*w,2*h),ink=surface.getContext("2d");
  ink.filter="blur(16px)";
  ink.drawImage(mask,0,0,2*w,2*h);
  ink.filter="none";ink.scale(2,2);
  ink.globalAlpha=.32;ink.fill(fringe);ink.globalAlpha=1;
  ink.globalCompositeOperation="source-in";
  ink.fillStyle=sand;ink.fillRect(0,0,w,h);
  // The stones share a world-space pattern. Erode the shoulders into soil
  // and break up the paving inside each fighting circle.
  pen.clearRect(0,0,w,h);
  stroke(pen,track,38,"#fff");pen.fill(fringe);
  for(const [x,y,a,b] of camps)disc(pen,x,y,a*.48,"#ffffffa8",b*.44);
  pen.globalCompositeOperation="destination-out";
  for(let n=0;n<4900;n++){
    const r=1+rng()*14;
    disc(pen,rng()*w,rng()*h,r,"#0000008d",r*.68);
  }
  const road=canvas(w*2,h*2),top=road.getContext("2d");
  top.filter="blur(4px)";top.drawImage(mask,0,0,2*w,2*h);
  top.filter="none";top.scale(2,2);
  top.globalCompositeOperation="source-in";
  top.filter="brightness(1.48) saturate(.38)";
  top.fillStyle=pavers;top.fillRect(0,0,w,h);
  ink.globalCompositeOperation="source-atop";ink.globalAlpha=.78;
  ink.drawImage(road,0,0,w,h);
  ink.fillStyle="#5287b982";ink.fillRect(0,0,w,h);
  // Long broken plates of blue slate just under the silt. Sharpen the
  // downhill lip and lose the other edges in the dirt.
  const tile=polygon([[-1,-.12],[-.65,-.67],[.42,-.8],[.9,-.35],[.62,.45],[-.32,.82]]);
  const stone=ink.createLinearGradient(-1,-.3,.85,.39);
  stone.addColorStop(0,"#36486700");stone.addColorStop(.51,"#233b5b51");stone.addColorStop(1,"#21395908");
  for(let i=0;i<910;i++){
    const span=5+rng()*21;
    ink.save();
    ink.translate(rng()*w,rng()*h);ink.rotate(rng()*1.7-.85);
    ink.scale(span,span*(.23+rng()*.47));
    ink.fillStyle=stone;ink.fill(tile);
    ink.beginPath();ink.moveTo(-1,-.12);ink.lineTo(-.32,.82);ink.lineTo(.62,.45);
    ink.lineTo(-.35,.72);ink.fillStyle="#1c355556";ink.fill();
    ink.restore();
  }
  for(let i=0;i<870;i++){
    const r=12+rng()*62;
    pool(ink,rng()*w,rng()*h,r,r*.79,i%3?"#233e623c":"#b3d5df45");
  }
  return surface;
}

function campArt(c,{chest:[x,y],side,approach}){
  pool(c,x,y+5,128,84,"#040e17fd");
  paint(c,approach===1?"watch-north":"watch-south",0,x,y+108,288,216,side<0);

  // Directional falloff from the three actual corner lanterns. Bake
  // broad pools into the paving and leave flames to the animated pass.
  c.save();c.globalCompositeOperation="source-atop";
  for(const [u,v] of [[-92,0],[-45,82],[80,-approach*47]]){
    pool(c,x+u*side,y+v*.63,37,23,"#ffa0543e");
    pool(c,x+u*side,y+v*.63+3,12,5,"#160d21cc");
  }
  c.restore();

  // The flag follows the outside arc.
  pool(c,x-side*79,y-34,12,6,"#080916cb");
  pool(c,x-side*36,y-52,14,7,"#080916cf");
  for(const [dx,dy,w] of [[-98,-11,28],[-70,44,22],[-86,34,25],[-25,-63,19]]){
    paint(c,"cursed-isle",7,x+dx*side,y+dy,w,w*.64,side<0);
  }
  if(approach<0){
    const foot=x+side*2;
    pool(c,foot,y-55,23,9,"#101021f2");
    paint(c,"moongrove",4,foot,y-52,39,47,side<0);
  }

  pool(c,x,y,55,36,"#f7a94c42");
  castShadow(c,"watch-vault",0,x,y+6,64,64,side<0);
  pool(c,x+1,y+6,36,17,"#100a19f8");
  pool(c,x,y+10,32,8,"#080913ed");
}

// Follow the confirmed bank total, so failed interactions never open a vault.
// The ship clips occupy cells 0–13 (1.3 s) and 14–23 (29/30 s) in the atlas.
function vaultFrame(g,base){
  if(!g||g.calm)return 0;
  const owner=g.port.ships.find(a=>a.port===base.index);
  const total=owner&&g.fighters.find(f=>f.id===owner.id)?.objective;
  if(total==null)return 0;
  if(base.owner===owner.id&&total>base.stored)base.deposit=g.time;
  base.stored=total;base.owner=owner.id;
  const age=g.time-(base.deposit??-Infinity);
  if(age<0||age>=1.3+29/30)return 0;
  if(age<1.3)return Math.round(age*10);
  return 14+Math.round((age-1.3)*9*30/29);
}

function terrain(c,s,visible){
  const {banks,woods,land,paths,objects,bases,camps,debris,textures:[,grass,rock]}=s;
  c.lineCap=c.lineJoin="round";
  c.save();
  c.clip(land,"evenodd");
  c.fillStyle=grass;c.fill(land,"evenodd");
  c.fillStyle="#14335369";c.fill(land,"evenodd");
  c.fillStyle="#132f502d";c.fill(woods);
  stroke(c,banks,11,rock);stroke(c,banks,23,"#041e2790");
  c.globalAlpha=.97;c.drawImage(paths,0,0,s.width,s.height);c.globalAlpha=1;
  // Repeat the fine surface grain at native tile resolution. The low
  // frequency colour of the underlying ground stays visible through it.
  c.globalAlpha=.44;c.globalCompositeOperation="soft-light";
  c.fillStyle=s.textures[0];c.fill(land,"evenodd");
  c.globalAlpha=1;c.globalCompositeOperation="source-over";
  for(const [x,y,r,pale] of debris){
    if(!visible(x,y,2))continue;
    c.save();c.translate(x,y);c.rotate(pale*5);
    disc(c,0,.24,r,"#160d2077",r*.56);
    disc(c,0,0,r,pale<.45?"#4a5861":"#839397",r*.5);
    disc(c,-r*.21,-r*.22,r*.5,"#b5dfed66",r*.16);
    c.restore();
  }
  c.fillStyle="#1329481c";c.fill(land,"evenodd");
  for(const [x,y,w,h] of camps)if(visible(x,y,w)){
    pool(c,x,y,w*.62,h*.73,"#c0e0ff37");
    pool(c,x-w*.25,y-h*.33,w*.4,h*.3,"#ffeab21a");
  }
  for(const [x,y,w,h,id,flip,atlas] of objects){
    if(w>23&&visible(x,y,w+h)&&!(atlas==="salvage"&&id===7)){
      c.globalAlpha=.64;castShadow(c,atlas,id,x,y,w,h,flip);c.globalAlpha=1;
    }
  }
  for(const [x,y,r,col,type] of s.lights){
    if(visible(x,y,r*2))pool(c,x,y+10,r*1.6,r*.81,type==="fire"?"#ff902479":col.slice(0,7)+"47");
  }
  spillways(c,visible);
  c.restore();
  for(const object of objects){
    const [x,y,w,h,id,flip,atlas]=object;
    if(!visible(x,y-h*.5,Math.max(w,h)*.6))continue;
    const stone=atlas==="cursed-isle"&&id>=3&&id<=5;
    const ridge=atlas==="isle-crags";
    pool(c,x+1,y-h*.11,w*.64,h*.31,ridge?"#050f1e7a":"#050f1eb0");
    if(stone||ridge||s.ferns.has(object)){
      pool(c,x+1,y-h*.05,w*.48,h*.13,"#02081cc7");
    }
    if(w>32)pool(c,x,y-h*.09,w*.51,h*.16,ridge?"#0812246b":"#081224ae");
    if(!s.ferns.has(object))paint(c,atlas,id,x,y+(stone?h*.09:ridge?h*.045:0),w,h,flip);
  }
  // Fall into blue-black at the treeline, leave the trails softly lit.
  c.save();
  c.clip(land,"evenodd");c.fillStyle="#091d3a1a";c.fill(land,"evenodd");
  for(const [w,col] of [[120,"#02101d22"],[68,"#0216272d"],[24,"#02142725"]])stroke(c,woods,w,col);
  const outer=new Path2D(woods);outer.rect(-160,-160,s.width+320,s.height+320);
  c.fillStyle="#0013292b";c.fill(outer,"evenodd");c.restore();
  for(const base of bases)if(visible(...base.chest,148))campArt(c,base);
  for(const [i,[x,y]] of s.runes.entries()){
    if(visible(x,y,83))altar(c,x,y,i%2,pool);
  }
}

function staticLand(c,s,l,t,r,b,wide,g){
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
  const detail=g.detail,span=detail>=2?160:192;
  const pixels=detail>=3?1120:960,density=pixels/span,margin=2/density;
  if(s.tileDetail!==detail){s.tiles.clear();s.tileDetail=detail}
  const {a,d,e,f}=c.getTransform();
  const snapX=x=>(Math.round(x*a+e)-e)/a,snapY=y=>(Math.round(y*d+f)-f)/d;
  for(let j=Math.floor(t/span);j*span<b;j++)for(let i=Math.floor(l/span);i*span<r;i++){
    if(i< -1||j< -1||i*span>s.width+160||j*span>s.height+160)continue;
    const key=i+":"+j,x=i*span,y=j*span;
    let tile=s.tiles.get(key);
    if(!tile){
      tile=canvas(pixels+4,pixels+4);
      const pen=tile.getContext("2d");
      pen.setTransform(density,0,0,density,2-x*density,2-y*density);
      pen.imageSmoothingQuality=detail>=2?"high":"low";
      terrain(pen,s,(a,b,r)=>a+r>x-margin&&a-r<x+span+margin&&b+r>y-margin&&b-r<y+span+margin);
      if(detail>=2)g.lightTerrain?.(pen);
      if(s.tiles.size>=24)s.tiles.delete(s.tiles.keys().next().value);
    }else s.tiles.delete(key);
    s.tiles.set(key,tile);
    // Clip on whole device pixels so that each pixel is painted exactly once,
    // even over the transparent shoreline. The texture itself moves continuously.
    const u=snapX(x),v=snapY(y);
    c.save();c.beginPath();c.rect(u,v,snapX(x+span)-u,snapY(y+span)-v);c.clip();
    c.drawImage(tile,x-margin,y-margin,span+2*margin,span+2*margin);c.restore();
  }
}


function lake(c,s,t,l,u,w,h,visible){
  const [cx,cy]=s.center;
  const azure=c.createRadialGradient(cx,cy,34,cx,cy,200);
  azure.addColorStop(0,"#032644");azure.addColorStop(.59,"#00697d");azure.addColorStop(.86,"#078b99");azure.addColorStop(1,"#054158");
  c.fillStyle="#071b26";c.fillRect(l,u,w,h);
  if(!visible(cx,cy,226))return;
  c.save();
  c.clip(s.banks);c.fillStyle=azure;c.fill(s.banks);
  c.fillStyle=s.textures[3];
  for(let i=0;i<2;i++){
    c.save();c.globalAlpha=i ? .19 :.84;
    c.globalCompositeOperation=i?"screen":"overlay";
    c.translate(i?4*cos(t*.27):sin(t*.42)*3,i?t*1.6:-t*1.2);
    c.scale(i?-1.35:1,.6);
    c.fillRect(-4000,-4000-t*3,8000,8000+t*6);
    c.restore();
  }
  lagoonLight(c,s,t,visible,pool);
  c.restore();
}

function effects(c,s,t,visible,g){
  const detail=g?.detail??2;
  c.save();
  c.clip(s.land,"evenodd");
  c.save();
  c.imageSmoothingQuality=detail>=2?"high":"medium";
  for(const [x,y,w,h,id,flip,atlas] of s.ferns){
    if(!visible(x,y,w))continue;
    const breeze=detail?.034*sin(x*.047+t*1.6)+.017*cos(t*2.7+y*.047):0;
    c.save();c.transform(1,0,breeze,1,x,y);
    paint(c,atlas,id,0,0,w,h,flip);
    c.restore();
  }
  c.restore();
  for(const [x,y,w,h,index] of s.reeds)if(visible(x,y,w))drawReeds(c,x,y,w,h,index,detail?t:0);
  for(const [x,y,w] of s.ropes)if(visible(x,y,w))festoon(c,x,y,w,detail?t:0);
  nightAir(c,t,visible,detail);
  c.globalCompositeOperation="lighter";
  for(const [x,y,r,col,type] of s.lights){
    if(!visible(x,y,r*1.95))continue;
    const flicker=sin(t*4.9+x)+.65*cos(t*7.2+y);
    c.globalAlpha=.54+.04*flicker;
    pool(c,x,y,r+flicker,r,col);
    if(col.startsWith("#ff")){
      pool(c,x,y+r*.65,r*1.82,r*.86,"#ff963841");
      pool(c,x,y,5,7+flicker,"#ffe487d4");
      c.globalAlpha=.93;
      if(type==="fire"){
        pool(c,x,y-2,4.2,6+flicker,"#fff598e6");
        for(let i=0;i<9;i++){
          const k=(i*.349+t*(.4+i*.04))%1;
          disc(c,x+3*sin(i+t*2)+k*5,y-k*24,.47*sin(k*Math.PI),"#ffe68f");
        }
      }
    }else if(type!=="string"){
      for(let i=0;i<4;i++){
        const f=(t*.21+x+i*.32)%1;
        disc(c,x+8*cos(y+i+t*.51),y-f*17,.57*sin(f*Math.PI),"#7dfefaca");
      }
    }
  }
  c.restore();
  for(const [i,[x,y]] of s.runes.entries()){
    if(visible(x,y,98))current(c,x,y,i%2,t,pool,detail);
  }
  for(const base of s.bases){
    const {chest:[x,y],side}=base,frame=vaultFrame(g,base);
    if(visible(x-side*58,y-68,65))watchBanner(c,base,t);
    if(!visible(x,y,48))continue;
    paint(c,"watch-vault",frame,x,y+18,64,64,side<0);
    const glow=Math.min(1,frame/10,(23-frame)/7);
    pool(c,x+side*3,y-2,10+19*glow,10+8*glow,"#36fff46c");
    for(let i=0;i<7;i++){
      const f=(i*.31+t*.26)%1;
      disc(c,x+18*sin(i*1.3+t*.35),y-6-f*31,.6*sin(f*Math.PI),"#ffda82");
    }
  }
}

function surf(c,s,t,visible){
  c.save();c.clip(s.banks);c.lineCap="round";
  const near=new Path2D(),far=new Path2D();
  for(const [x,y,a,phase] of s.foam){
    if(!visible(x,y,25))continue;
    const ux=cos(a),uy=sin(a);
    for(let i=0;i<4;i++){
      const f=sin(x*3+y*2+i*4.3+t*1.8),r=3+phase+i*1.4+f;
      const n=-5+i*3+f;
      const u=x+ux*n-uy*r,v=y+uy*n+ux*r;
      const p=i<2?near:far;
      p.moveTo(u-1.6*ux,v-1.6*uy);
      p.quadraticCurveTo(u-f*uy,v+f*ux,u+ux*(1.9+f),v+uy*(1.9+f));
    }
  }
  stroke(c,near,1.35,"#58f1ea4d");stroke(c,near,.29,"#eaffffaf");stroke(c,far,.18,"#b6fffbab");
  c.restore();
}
// The deck exists only during the PvP encounter and its teleport transition.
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

// Build the large chart on demand even when the match skips the intro.
// Only terrain goes into the cache, never live players or NPCs.
export function forestChart(layout){
  const s=scenes.get(layout);
  if(!s?.ready)return null;
  if(!s.chart){
    s.chart=canvas(s.width,s.height);
    const c=s.chart.getContext("2d"),all=()=>true;
    c.imageSmoothingQuality="medium";
    lake(c,s,0,0,0,s.width,s.height,all);
    lagoonKraken(c,s,0,pool);
    surf(c,s,0,all);
    terrain(c,s,all);
    effects(c,s,0,all);
  }
  return s.chart;
}

export function harborTerrain(c,g,left,top,w,h){
  let s=scenes.get(g.layout);
  if(!s){
    s=plan(c,g.layout);
    scenes.set(g.layout,s);
  }else if(!s.ready&&packed())s.refresh(c);
  const {S}=s,time=g.calm?0:g.time;
  const zoom=deckZoom(g),factor=zoom/g.layout[7].deckScale;
  const reveal=Math.min(1,(factor-1)*3);
  const [cx,cy]=g.layout[4],unit=S*factor;
  const l=(left-cx)/unit+cx/S,t=(top-cy)/unit+cy/S,r=l+w/unit,b=t+h/unit;
  const visible=(x,y,d)=>x+d>l&&x-d<r&&y+d>t&&y-d<b;
  const wide=r-l>570||b-t>420||g.port.phase==="tour";
  c.save();
  c.translate(cx*(1-factor),cy*(1-factor));c.scale(unit,unit);
  lake(c,s,time,l,t,r-l,b-t,visible);
  if(reveal<1&&visible(...s.center,190)){
    c.save();c.globalAlpha=1-reveal;
    lagoonKraken(c,s,time,pool);
    c.restore();
  }
  surf(c,s,time,visible);
  staticLand(c,s,l,t,r,b,wide,g);
  effects(c,s,time,visible,g);
  c.restore();
  if(reveal>0){
    c.save();c.globalAlpha=reveal;
    flagship(c,g,s,left,top,w,h,zoom);
    c.restore();
  }
}
