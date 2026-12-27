import {paint,packed,surface,castShadow,watchBanner} from "./harbor-sprites.js";
import {altar,current} from "./harbor-shrines.js";
import {nightAir,keyLight} from "./harbor-light.js";
import {drawReeds,festoon} from "./harbor-fringe.js";
import {outerTide,waterfalls} from "./harbor-water.js";
import {compassCourt,courtMotes,parapet} from "./harbor-fort.js";
import {wildSpan,cutSpan} from "./paving.js";

const tau=Math.PI*2;
const scenes=new WeakMap();
export function actorLight(g,f){
  const s=scenes.get(g.layout);
  if(!s||g.port?.phase!=="islands"||!g.detail)return;
  return keyLight(s,f.x/s.S,f.y/s.S,g.calm?0:g.time,s.activeLights);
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
  if(typeof document==="undefined")return new OffscreenCanvas(w,h);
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
function plan(layout){
  const [floor,,width,,,height,,world]=layout,S=world.scale;
  const rand=random(1343),chart=p=>p.map(x=>x/S);
  const outer=floor[0].map(chart),woods=polygon(outer);
  const center=chart(world.objective),[cx,cy]=center;
  const bases=world.bases.map(({chest,court,side,approach},index)=>({
    chest:chart(chest),court:chart(court),side,approach,index
  }));
  const camps=world.camps.map(({center,size})=>[...chart(center),...chart(size)]);
  const runes=world.runes.map(chart);
  const track=new Path2D(),debris=[],fringe=new Path2D(),lights=[],objects=[],foam=[];
  const place=(id,x,y,w,h,atlas="cursed-isle",flip=rand()>.5)=>objects.push([x,y,w,h,id,flip,atlas]);
  const bush=(x,y,w,h)=>place(3+Math.abs(Math.floor(x*19+y*13))%4,x,y,w,h,"greenwake");
  const ropes=[],reeds=[],falls=[],walls=[];
  const lanes=[];
  for(const route of world.routes){
    const road=route.map(chart);
    lanes.push(...pathEdges(road));
    track.moveTo(...road[0]);
    for(let i=1;i<road.length;i++){
      const [x,y]=road[i],next=road[i+1];
      if(next)track.quadraticCurveTo(x,y,(x+next[0])*.5,(y+next[1])*.5);
      else track.lineTo(x,y);
    }
  }
  for(const [x,y,dx,dy,d] of lanes){
    for(let j=0;j<d;j+=2){
      const offset=(rand()-.5)*95;
      const u=x+dx*j-dy*offset,v=y+dy*j+dx*offset;
      if(hypot(u-cx,(v-cy)*1.3)<218)continue;
      if(rand()<.38)debris.push([u,v,rand()*.95+.31,rand()]);
      const r=rand()*6+.6;
      fringe.moveTo(u+r,v);fringe.ellipse(u,v,r,r*.75,0,0,tau);
    }
  }

  // A continuous rock shelf descends into water beyond the walkable coast.
  // Canopies are higher on the far bank so they never mask a playable exit.
  for(const [x,y,dx,dy,d] of pathEdges([...outer,outer[0]])){
    for(let k=0;k<d;k+=5)foam.push([x+dx*k,y+dy*k,Math.atan2(dy,dx),rand()*6]);
    for(let k=0;k<d;k+=14+rand()*7){
      const a=x+dx*k,b=y+dy*k;
      const u=a+dy*13,v=b-dx*9;
      const w=30+rand()*19;
      place(rand()<.68?4:5,u,v+(b>cy?15:16),w,w*.88);
      if(rand()<.73)bush(u+5,v+(b>cy?15:3),25,17);
      if(rand()<.47){
        const span=48+rand()*54;
        const id=rand()<.49?0:1;
        const tx=a+dy*30,ty=b-dx*30+(b>cy?span*.58:14);
        place(4,tx,ty+10,span*.89,span*.67,"cursed-isle",dx<0);
        if(Math.abs(tx-cx)>100&&Math.abs(ty-cy)>70&&
           (Math.abs(tx-cx)<418||Math.abs(ty-cy)<408))
          place(id,tx,ty,span,span*(id?.81:.72),"cedars");
      }
    }
  }
  for(const sx of [-1,1]){
    for(const sy of [-1,1]){
      const x=cx+sx*437,y=cy+sy*568;
      if(sy<0)falls.push([x+sx*29,y-2,72]);
      else{
        falls.push([cx+sx*373,y+37,87]);
        place(4,cx+sx*276,cy+636,103,92,"isle-crags",sx<0);
        ropes.push([cx+sx*244,cy+603,101]);
      }
      falls.push([cx+sx*589,cy+sy*355+18,61]);
    }
  }
  function beacon(x,y,blue=false){
    place(8,x,y,blue?23:13,blue?30:24,blue?"cursed-isle":"corsairs");
    lights.push([x,y-(blue?15:19),blue?29:27,blue?"#2fedffa5":"#ff9b429e"]);
  }
  for(const [a,b,r,d,kind] of world.cover){
    const x=a/S,y=b/S,w=r/S,h=d/S,side=Math.sign(x-cx),end=Math.sign(y-cy);
    const cliff=kind==="cliff",ruin=kind==="ruin"||kind==="base";
    if(ruin){
      walls.push([x,y,w,h,side<0]);
      const horiz=w>=h;
      const u=x+(horiz?w*.31*side:0),v=y+(horiz?0:h*.37*end);
      if(horiz){
        const n=Math.ceil(w/85),step=w/n;
        for(let i=0;i<n;i++){
          const a=x+step*(i+.5-n*.5),b=y+h*.5+4;
          lights.push([a+(step+8)*.41*side,b-Math.min(50,step*.6+6)*.44,18,"#ffab554f"]);
        }
      }else if(h>70){
        place(2,u,v+3,32,43,"salvage",side<0);
        lights.push([u+(side<0?5:-5),v-15,19,"#ffaa5594"]);
      }else if(Math.abs(x-cx)>160||Math.abs(y-cy)>150)beacon(u,v+5);
      if(w>78)place(5,x-w*.31*side,y+9,28,21);
      if(horiz&&w>50&&kind!=="base"){
        const ox=x-side*(w*.42);
        place(4,ox,y+h*.43,30,23);
        bush(ox+6,y+h*.77,22,14);
        reeds.push([ox,y+h*.69,27,12,1]);
      }
    }else{
      // Cliffs and wooded spurs are built from overlapping strata with a
      // solid toe. Keep the centre of each outcrop dark and its rim pale.
      const cols=Math.ceil(w/29),rows=Math.ceil(h/28);
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const u=x+w*((i+.5)/cols-.5),v=y+h*((j+1)/rows-.5);
        const size=w/cols+13+rand()*8;
        place(rand()<.6?4:5,u,v+2,size,size*(cliff?1.19:.86));
        if(cliff&&rand()<.58)place(3,u+1,v,size*.73,size*1.35);
      }
      if(kind==="grove"){
        const id=(x-cx)*(y-cy)>0?0:1;
        place(id,x,y+3,60,id?50:44,"cedars",side>0);
        place(7,x+side*(w*.5+4),y+5,13,12,"greenwake");
      }else if(cliff&&Math.abs(x-cx)>200){
        if(end<0)place(4,x,y+22,56,81,"moongrove",side>0);
        else place(5,x,y+3,55,69,"isle-crags",side<0);
      }else if(!cliff&&rand()<.78)bush(x+side*7,y+6,25,17);
    }
    const n=Math.ceil((w+h)/9);
    for(let i=0;i<n;i++){
      const u=x+(rand()-.5)*(w+8),v=y+(rand()-.5)*(h+5);
      if(ruin&&v<y+h*.29)continue;
      const size=10+rand()*17;
      bush(u,v+6,size,size*(.46+rand()*.3));
    }
    if(!ruin&&w>=30)reeds.push([x,y+h*.5+3,w*.83,12+rand()*6,1]);
  }
  const coverEnd=objects.length,coverReeds=reeds.length;
  // Keep the chart and fallback lanterns on the same end piers as the
  // 3D ruins, including when a passage opens behind a wall.
  const court=(world.arenaCover||[]).map(i=>chart(layout[1][i]));
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const x=cx+sx*58,y=cy+sy*159;
    beacon(x,y+12,true);
    const pier=court.find(([u,v])=>(u-cx)*sx>0&&(v-cy)*sy>0);
    if(pier){
      const [u,v,w,d]=pier;
      beacon(u+w/2+sx*(w/2-6),v+d);
    }else beacon(cx+sx*148,cy+sy*79+3);
    place(2,x+sx*40,y+9,44,55,"salvage",sx<0);
    lights.push([x+sx*34,y-12,31,"#ffa83d8c"]);
    place(6,cx+sx*404,cy+sy*410+25,32,41,"salvage",sx>0);
    lights.push([cx+sx*408,cy+sy*410+9,21,"#ffab626a"]);
    // Outlying spits mark the bends of the open paths, never the main lane.
    for(const [u,v] of [[43,360],[320,112],[401,286],[244,154],[76,207],[258,77],[343,391],[451,31]]){
      const fx=cx+sx*u,fy=cy+sy*v;
      if(lanes.some(seg=>distanceSquared(fx,fy,seg)<32**2))continue;
      reeds.push([fx,fy,43,15,2]);
      for(let j=0;j<6;j++)bush(fx-21+rand()*42,fy-13+rand()*16,14+rand()*10,11);
    }
  }

  // Hold a continuous lip along the shallow bank under the southern gate.
  for(let i=-6;i<=6;i++){
    const x=cx+i*16,y=cy+589-Math.abs(i)*3;
    place(5,x,y+15,37,29,"cursed-isle",i%2===0);
    bush(x+2,y,27,17);
  }
  for(const [x,y] of runes){
    for(const side of [-1,1]){
      place(4,x+side*46,y+6,27,19);
      bush(x+side*45,y+7,23,14);
    }
  }
  for(const {chest:[x,y],side,approach} of bases){
    const a=x-side*5,b=y+approach*35;
    place(0,a,b,28,29,"salvage",side>0);
    lights.push([a+side*6,b-21,36,"#ffa74daa"]);
    lights.push([x,y-6,29,"#ffbd546b"]);
  }
  // The relief pass has its own lamps, vegetation, gate and masonry.
  // The coast is volumetric too. Only bake the small off-lane decorations.
  const shore=objects.slice(coverEnd).filter(([x,y,,,,,atlas])=>
    atlas==="greenwake"&&(Math.abs(x-cx)>200||Math.abs(y-cy)>207)).sort((a,b)=>a[1]-b[1]);
  objects.sort((a,b)=>a[1]-b[1]);
  const ferns=new Set();
  for(const obj of objects){
    const [x,y,w,,id,,atlas]=obj;
    if(atlas==="greenwake"&&id>=3&&id<=6&&w<22&&rand()<.23&&
        !walls.some(([a,b,r,d])=>Math.abs(a-x)<r*.5&&Math.abs(b-y)<d*.5))ferns.add(obj);
  }
  const footings=world.cover.map(box=>chart(box.slice(0,4)));
  // A low fringe continues the stone silhouette into the walkable ground.
  // Bake these tufts into the terrain instead of animating every blade.
  const tussocks=[];
  for(const [x,y,w,h] of footings){
    for(let i=0;i<7;i++){
      const a=i*2.4+rand()*.5,u=x+(w*.55+rand()*12)*cos(a),v=y+(h*.55+rand()*10)*sin(a);
      if(hypot(u-cx,(v-cy)*1.3)<185||lanes.some(seg=>distanceSquared(u,v,seg)<25**2))continue;
      tussocks.push([u,v,6+rand()*8,3+rand()*4,i%2?0:2,rand()*3]);
    }
  }
  const scene={shore,coverReeds,tussocks,footings,woods,bases,camps,runes,objects,ferns,foam,debris,lights,ropes,reeds,walls,falls,track,
    center,tiles:new Map(),S,width:width/S,height:height/S};
  // Don't rebuild the worker's full-resolution trail masks on the main
  // thread. Only the large chart or the permanent 2D fallback needs them.
  scene.refresh=(ctx,preview=false)=>{
    scene.ready=packed();
    scene.preview=preview;
    if(preview){
      scene.textures=["#393a32","#11251c","#303831","#2e3934"];
      scene.paths=canvas(scene.width,scene.height);
      const ink=scene.paths.getContext("2d");
      ink.lineCap=ink.lineJoin="round";
      stroke(ink,track,105,"#1e2d20");stroke(ink,track,83,"#343331");
      for(const [x,y,w,h] of camps)disc(ink,x,y,w*.52,"#383731",h*.51);
      ink.globalCompositeOperation="source-atop";ink.globalAlpha=.54;
      ink.fillStyle=scene.textures[2];ink.fillRect(0,0,scene.width,scene.height);
    }else{
      scene.textures=[176,134,wildSpan[0],cutSpan[0]].map((span,i)=>surface(ctx,i,span));
      scene.paths=trailSurface(scene.width,scene.height,track,fringe,camps,scene.textures[0],scene.textures[2]);
      const ink=scene.paths.getContext("2d");
      ink.save();ink.setTransform(2,0,0,2,0,0);ink.globalCompositeOperation="source-over";ink.globalAlpha=1;
      ink.fillStyle=scene.textures[3];ink.fill(masonry(scene));ink.restore();
    }
    scene.tiles.clear();scene.overview=scene.chart=null;
  };
  return scene;
}

// Feather the footprint, not the artwork. One continuous mask keeps
// the grain sharp at path crossings and across the cached tile edges.
function trailSurface(w,h,track,fringe,camps,sand,pavers){
  const mask=canvas(w,h),pen=mask.getContext("2d");
  const rng=random(803);
  pen.lineCap=pen.lineJoin="round";
  stroke(pen,track,82,"#fff");
  pen.fillStyle="#fff";pen.fill(fringe);
  for(const [x,y,a,b] of camps)disc(pen,x,y,a*.51,"#fff",b*.52);
  // Patchy mulch under the worn edges. Disturb the alpha mask before
  // feathering so the grass texture continues through gaps in the path.
  pen.globalCompositeOperation="destination-out";
  for(let n=0;n<1180;n++){
    const r=3+rng()*16;
    disc(pen,rng()*w,rng()*h,r,"#00000048",r*.68);
  }
  pen.globalCompositeOperation="source-over";
  const surface=canvas(2*w,2*h),ink=surface.getContext("2d");
  ink.filter="blur(15px)";
  ink.drawImage(mask,0,0,2*w,2*h);
  ink.filter="none";ink.scale(2,2);
  ink.globalAlpha=.32;ink.fill(fringe);ink.globalAlpha=1;
  ink.globalCompositeOperation="source-in";
  ink.fillStyle=sand;ink.fillRect(0,0,w,h);
  ink.globalCompositeOperation="source-atop";
  ink.fillStyle="#1d291b98";ink.fillRect(0,0,w,h);
  // The stones share a world-space pattern. Erode the shoulders into soil
  // and break up the paving inside each fighting circle.
  pen.clearRect(0,0,w,h);
  stroke(pen,track,62,"#fff");pen.fill(fringe);
  for(const [x,y,a,b] of camps)disc(pen,x,y,a*.46,"#ffffffeb",b*.46);
  pen.globalCompositeOperation="destination-out";
  for(let n=0;n<940;n++){
    const r=3+rng()*17;
    disc(pen,rng()*w,rng()*h,r,"#00000050",r*.68);
  }
  const road=canvas(w*2,h*2),top=road.getContext("2d");
  top.filter="blur(7px)";top.drawImage(mask,0,0,2*w,2*h);
  top.filter="none";top.scale(2,2);
  top.globalCompositeOperation="source-in";
  top.filter="saturate(.31) contrast(1.17) brightness(.93)";
  top.fillStyle=pavers;top.fillRect(0,0,w,h);
  ink.globalCompositeOperation="source-atop";ink.globalAlpha=.98;
  ink.drawImage(road,0,0,w,h);
  // Large patches of cool shade and warm breaks in the canopy.
  ink.globalAlpha=.29;
  for(let i=0;i<435;i++){
    const r=23+rng()*91;
    pool(ink,rng()*w,rng()*h,r,r*.79,["#24493398","#99af9772","#ac825984","#252e3895"][i%4]);
  }
  for(const [x,y,a,b] of camps){
    for(let i=0;i<17;i++){
      const p=tau*(i+rng()*.52)/17,r=.42+rng()*.105;
      const u=x+a*Math.cos(p)*r,v=y+b*Math.sin(p)*r;
      const w=17+rng()*24;
      pool(ink,u,v,w,w*.77,i%3?"#274831bd":"#224c37a0");
    }
  }
  return surface;
}

function campArt(c,{chest:[x,y],side}){
  pool(c,x,y,40,33,"#ffab4a66");
  castShadow(c,"watch-vault",0,x,y+5,37,37,side<0);
  pool(c,x,y+6,21,9,"#050717fd");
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

function terrain(c,s,visible,relief=false){
  const {woods,paths,objects,bases,camps,debris,textures:[,grass]}=s;
  c.lineCap=c.lineJoin="round";
  c.save();
  c.clip(woods);
  c.fillStyle=grass;c.fill(woods);
  c.fillStyle="#0b2116a4";c.fill(woods);

  c.globalAlpha=.97;c.drawImage(paths,0,0,s.width,s.height);c.globalAlpha=1;
  if(!relief){
    c.globalAlpha=.27;c.globalCompositeOperation="soft-light";
    c.fillStyle=s.textures[0];c.fill(woods);
  }
  c.globalAlpha=1;c.globalCompositeOperation="source-over";
  for(const [x,y,r,pale] of debris){
    if(!visible(x,y,2))continue;
    c.save();c.translate(x,y);c.rotate(pale*5);
    disc(c,0,.24,r,"#160d2077",r*.56);
    disc(c,0,0,r,pale<.45?"#29361f":"#505445",r*.5);
    disc(c,-r*.21,-r*.22,r*.5,"#ffdf9266",r*.16);
    c.restore();
  }
  for(const [x,y,w,h] of camps)if(visible(x,y,w)){
    pool(c,x,y,w*.58,h*.64,"#dbb4730f");
  }
  for(const base of bases)if(visible(...base.court,128))campArt(c,base);
  if(!relief&&visible(...s.center,226))compassCourt(c,...s.center,s.textures[3],pool);
  // Establish wet, mossy shoulders at the feet of ruins and headlands.
  for(const [x,y,w,h] of s.footings){
    if(!visible(x,y,w+h+65))continue;
    pool(c,x,y,w*.69+30,h*.61+25,"#061512d7");
    pool(c,x-w*.33,y+h*.13,w*.53+32,h*.67+27,"#142c1dd8");
    pool(c,x+w*.35,y-h*.23,w*.51+27,h*.43+22,"#1f371db9");
  }
  if(relief){
    // Contact darkening follows the full footprint including long straight
    // runs. Vary the moss fringe, leaving the collision plane untouched.
    const rand=random(991);
    for(const [x,y,w,h] of s.footings){
      for(let j=0;j<(w+h)*.34;j++){
        const u=(rand()-.5)*w,v=(rand()-.5)*h;
        const side=rand()<w/(w+h),r=4+rand()*12;
        pool(c,x+(side?u:Math.sign(u)*w*.5),y+(side?Math.sign(v)*h*.5:v),
          r,r*.69,j%4?"#183322c2":"#46662696");
      }
      for(const size of [15,9,5,2,0]){
        c.beginPath();c.roundRect(x-w*.5-size,y-h*.5-size,w+2*size,h+2*size,5+size);
        c.fillStyle=size>5?"#07172c22":"#030f20a1";c.fill();
      }
    }
  }
  if(!relief)for(const [x,y,w,h] of s.walls){
    if(!visible(x,y,w+h+20))continue;
    pool(c,x+3,y+3,w*.68+18,h*.66+15,"#030e1bd9");
  }
  for(const [x,y,w,h,id,flip,atlas] of objects){
    if(w>23&&visible(x,y,w+h)&&!(atlas==="salvage"&&id===7)){
      c.globalAlpha=.64;castShadow(c,atlas,id,x,y,w,h,flip);c.globalAlpha=1;
    }
  }
  if(!relief)for(const [x,y,r,col,type] of s.lights){
    if(visible(x,y,r*2))pool(c,x,y+10,r*1.6,r*.81,type==="fire"?"#ff902479":col.slice(0,7)+"47");
  }
  c.restore();
  if(!relief)for(const args of s.walls){
    if(visible(args[0],args[1],args[2]+args[3]+30))parapet(c,...args,pool);
  }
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
  c.globalAlpha=relief?.36:.76;
  for(const tuft of s.tussocks){
    if(visible(tuft[0],tuft[1],tuft[2]+10))drawReeds(c,...tuft);
  }
  c.globalAlpha=1;
  // Fall into blue-black at the treeline, leave the trails softly lit.
  c.save();
  c.fillStyle=relief?"#08140f0a":"#06170e44";c.fill(woods);
  for(const w of [120,96,72,48,24])stroke(c,woods,w,"#02101d0d");
  c.restore();

  for(const [i,[x,y]] of s.runes.entries()){
    if(visible(x,y,83))altar(c,x,y,i%2,pool,!relief);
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
  const pixels=s.preview?480:detail>=3?1120:960,density=pixels/span,margin=2/density;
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
      pen.imageSmoothingQuality=detail>=2&&!s.preview?"high":"low";
      terrain(pen,s,(a,b,r)=>a+r>x-margin&&a-r<x+span+margin&&b+r>y-margin&&b-r<y+span+margin);
      if(detail>=2&&!s.preview)g.lightTerrain?.(pen);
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


function effects(c,s,t,visible,g,relief=false){
  const detail=g?.detail??2;
  c.save();
  c.clip(s.woods);
  if(visible(...s.center,90))courtMotes(c,...s.center,t,detail,relief);
  c.save();
  c.imageSmoothingQuality=detail>=2?"high":"medium";
  if(!relief)for(const [x,y,w,h,id,flip,atlas] of s.ferns){
    if(!visible(x,y,w))continue;
    const breeze=detail?.034*sin(x*.047+t*1.6)+.017*cos(t*2.7+y*.047):0;
    c.save();c.transform(1,0,breeze,1,x,y);
    paint(c,atlas,id,0,0,w,h,flip);
    c.restore();
  }
  c.restore();
  for(let i=relief?s.coverReeds:0;i<s.reeds.length;i++){
    const [x,y,w,h,index]=s.reeds[i];
    if(visible(x,y,w))drawReeds(c,x,y,w,h,index,detail?t:0);
  }
  for(const [x,y,w] of s.ropes)if(visible(x,y,w))festoon(c,x,y,w,detail?t:0);
  nightAir(c,t,visible,detail);
  c.globalCompositeOperation="lighter";
  if(relief&&detail>1)for(const [x,y,size] of s.glimmers){
    if(!visible(x,y,size))continue;
    const phase=t*.77+x*1.17;
    const u=x+size*.55*cos(phase*.24+y),v=y+size*.26*sin(phase*.48);
    c.globalAlpha=.88*(.5+.5*sin(phase))**2;
    if(c.globalAlpha<.06)continue;
    pool(c,u,v,3.8,3.8,"#ff910049");
    disc(c,u,v,.43,"#ffdf67");
  }
  if(relief&&detail)for(const [x,y,size] of s.spores){
    if(!visible(x,y,size*1.6))continue;
    c.globalAlpha=.72+.13*sin(t*1.7+x);
    pool(c,x,y,size*.92,size*.67,"#00efbe46");
    for(let i=0;i<3;i++){
      const age=(x*.19+i/3+t*.21)%1;
      disc(c,x+size*.43*cos(y+i*15+age),y-size*age,.46*sin(Math.PI*age),"#96ffde");
    }
  }
  if(relief)for(const [x,y,r,col,lift] of s.meshLights){
    if(!visible(x,y-lift,r*1.6))continue;
    const warm=col==="#ffab50",violet=col==="#ae79fe";
    c.globalAlpha=warm?.81+.055*sin(t*4.9+x)+.035*cos(t*7.2+y):.71+.1*sin(t*1.82+x*s.S*.015);
    pool(c,x,y-lift,r*.91,r*.83,warm?"#ff761546":violet?"#943cff42":"#10e7fb43");
    pool(c,x,y-lift,6,8,warm?"#ffb233a1":violet?"#cd93ff51":"#61ecee56");
    if(detail>1)for(let i=0;i<5;i++){
      const u=(t*.23+x*.75+i*.618)%1;
      disc(c,x+sin(t*.72+y+i)*u*9,y-lift-u*21,.4*sin(u*Math.PI),warm?"#ffe298":violet?"#dfbcff":"#77fff6");
    }
  }
  if(!relief)for(const [x,y,r,col,type] of s.lights){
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
    if(!relief&&visible(x+side*35,y-30,55))watchBanner(c,base,t);
    if(!visible(x,y,48))continue;
    if(relief)pool(c,x,y+4,20,8,"#100900e5");
    paint(c,"watch-vault",frame,x,y+11,37,37,side<0);
    const glow=Math.min(1,frame/10,(23-frame)/7);
    pool(c,x+side*3,y-2,10+19*glow,10+8*glow,"#36fff46c");
    for(let i=0;i<7;i++){
      const f=(i*.31+t*.26)%1;
      disc(c,x+11*sin(i*1.3+t*.35),y-6-f*31,.6*sin(f*Math.PI),"#ffda82");
    }
  }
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
    if(s.preview){
      const chart=s.chart;
      s.refresh(c);
      s.chart=chart;
    }
    c.imageSmoothingQuality="medium";
    outerTide(c,s,0,0,0,s.width,s.height,all,pool);
    terrain(c,s,all);
    waterfalls(c,s,0,all,pool);
    effects(c,s,0,all);
  }
  return s.chart;
}

// The same footprints drive the GPU material blend and the chart.
function masonry(s){
  const p=new Path2D(),[cx,cy]=s.center;
  for(const {court:[x,y]} of s.bases)p.roundRect(x-104,y-83,208,166,47);
  for(const [x,y] of s.runes)p.roundRect(x-67,y-47,134,96,44);
  for(const [x,y,w,h] of s.walls)p.roundRect(x-w/2-29,y-h/2-29,w+58,h+58,30);
  for(const sign of [-1,1])p.roundRect(cx-61,cy+sign*166-50,122,100,26);
  return p;
}

export function bakeForestGround(layout){
  const {ground,zones}=forestBase(plan(layout));
  return {floor:ground.transferToImageBitmap(),zones:zones.transferToImageBitmap()};
}

// RGB = dressed stone, paths, protected portal inlays. Only these broad
// weights are blurred. The shader samples the painted slabs at native scale.
function forestBase(s){
  const {width:w,height:h}=s;
  const zones=canvas(w,h),mask=zones.getContext("2d");
  const paths=canvas(w,h),ink=paths.getContext("2d"),built=masonry(s);
  ink.lineCap=ink.lineJoin="round";
  stroke(ink,s.track,89,"#0f0");
  for(const [x,y,a,b] of s.camps)disc(ink,x,y,a*.51,"#0f0",b*.51);
  mask.fillStyle="#000";mask.fillRect(0,0,w,h);
  mask.filter="blur(11px)";mask.drawImage(paths,0,0);
  mask.globalCompositeOperation="lighter";
  mask.filter="blur(10px)";mask.fillStyle="#f00";mask.fill(built);
  mask.filter="none";
  for(const [x,y] of s.runes)disc(mask,x,y-5.5,31,"#00f",19);

  // Keep the existing shore, verge shading, foliage and portal artwork
  // independent of the high-frequency albedo and tangent-space maps.
  ink.fillStyle="#fff";ink.fill(built);
  disc(ink,...s.center,207,"#fff",160);
  ink.globalCompositeOperation="source-in";
  ink.fillStyle="#414441";ink.fillRect(0,0,w,h);
  const shade=canvas(w,h),brush=shade.getContext("2d");
  brush.filter="blur(9px)";brush.drawImage(paths,0,0);
  const ground=canvas(w*2,h*2),pen=ground.getContext("2d");
  pen.scale(2,2);
  terrain(pen,{...s,paths:shade,textures:[null,surface(pen,1,134)],objects:s.shore,ferns:new Set()},()=>true,true);
  return {ground,zones};
}

export function harborTerrain(c,g,left,top,w,h){
  let s=scenes.get(g.layout);
  if(!s){
    s=plan(g.layout);
    scenes.set(g.layout,s);
  }
  const baking=g.port.phase==="islands"&&g.forestPending?.(g.layout);
  if(!s.paths)s.refresh(c,!packed()||baking);
  // Keep the initial tiles while the GPU textures are prepared. Rebuilding
  // the chart as soon as the sprite sheets arrive stalls the first walk.
  if(!s.ready&&packed())s.ready=true;
  const {S}=s,time=g.calm?0:g.time;
  const zoom=deckZoom(g),factor=zoom/g.layout[7].deckScale;
  const reveal=Math.min(1,(factor-1)*3);
  const [cx,cy]=g.layout[4],unit=S*factor;
  const l=(left-cx)/unit+cx/S,t=(top-cy)/unit+cy/S,r=l+w/unit,b=t+h/unit;
  const visible=(x,y,d)=>x+d>l&&x-d<r&&y+d>t&&y-d<b;
  const wide=r-l>570||b-t>420||g.port.phase==="tour";
  c.save();
  c.translate(cx*(1-factor),cy*(1-factor));c.scale(unit,unit);
  outerTide(c,s,time,l,t,r-l,b-t,visible,pool);
  const relief=s.ready&&g.port.phase==="islands"&&g.drawForest?.(c,g,s,l,t,r-l,b-t,forestBase);
  s.activeLights=relief?s.meshLights:s.lights;
  if(!relief){
    if(s.preview&&s.ready&&!baking)s.refresh(c);
    staticLand(c,s,l,t,r,b,wide,g);
  }
  waterfalls(c,s,time,visible,pool);
  effects(c,s,time,visible,g,relief);
  c.restore();
  if(reveal>0){
    c.save();c.globalAlpha=reveal;
    flagship(c,g,s,left,top,w,h,zoom);
    c.restore();
  }
}
