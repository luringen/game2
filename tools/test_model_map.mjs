// Consume a real wire layout so prediction, targeting and geometry stay aligned.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {CampaignField,inside} from "../js/harbor-collision.js";
import {elevation,unproject} from "../js/model-map.js";
import {editorEntry,localEditorLink,zoneBounds,zoneCorners} from "../js/model-zones.js";
import {terrainMesh,coverOutline} from "../js/model-mesh.js";
import {reachSync} from "../js/maelstrom.js";
import {readFileSync} from "node:fs";
import {surface,assets,portalAssets,maxLights,wallLayers,materialPath} from "../js/model-materials.js";
import {walls,retained} from "../js/model-wall-atlas.js";
import {routes,spline} from "./model_routes.cjs";
import {portalFrames,portalLayers,gatePart} from "../js/model-portal.js";
import {buildQuay} from "../js/quay-geometry.js";
import {panRaster} from "../js/world-raster.js";
import {compressColor} from "../js/coast-bc7.js";

// A raised wall must occlude the feet behind it, not someone in front.
const slab={poly:[[0,100],[100,150],[100,170],[0,120]],rear:100,front:170,z:10,h:80};
assert(inside(50,90,coverOutline(slab,90)));
assert.equal(coverOutline(slab,171),null);
const side=coverOutline(slab,145);
assert(!inside(5,90,side));
assert(inside(90,90,side));

{
  const a={x:180,y:80},b={x:100,y:140};
  assert.deepEqual(zoneBounds(a,b,0,5000),[200,160,360,280]);
  const bounds=zoneBounds(a,b,20,5000);
  assert.deepEqual(bounds,[360,160,200,280,40]);
  assert.deepEqual(zoneCorners(bounds,5000),[[186,88],[106,148],[94,132],[174,72]]);
  assert.deepEqual(zoneCorners(zoneBounds(a,a,20,5000),5000),[]);
  assert.deepEqual(zoneCorners(zoneBounds(a,{x:180,y:160},20,5000),5000),
    [[190,80],[190,160],[170,160],[170,80]]);
}

for(const host of ["127.0.0.1","localhost"]){
  const shared=new URL("http://"+host+":8736/");
  const editor=new URL(localEditorLink(shared));
  assert.equal(editorEntry(editor),true);
  assert.equal(editorEntry(new URL("http://"+host+":8734/")),false);
  assert.equal(localEditorLink(editor),null);
}
for(const origin of ["https://dreadwake.cloud","https://www.dreadwake.cloud","http://127.0.0.1:8736"]){
  const url=new URL("/#model-editor",origin);
  assert.equal(editorEntry(url),false);
  if(url.protocol==="https:")assert.equal(localEditorLink(url),null);
}

{
  const view=panRaster(null,-5.1,1.9,800,400,1600,800);
  assert.equal(panRaster(view,1,7,800,400,1600,800),view);
  for(const [x,y,w,h,W,H] of [[4,7,800,400,1600,800],[-15,0,800,400,1600,800],
      [500,1000,800,400,1600,800],[0,0,400,200,1600,800],[0,0,800,400,800,400]]){
    const next=panRaster(view,x,y,w,h,W,H);
    assert.notEqual(next,view);
    const [left,top,width,height]=next;
    assert.ok(left+w/W<=x&&top+h/H<=y&&left+width-w/W>=x+w&&top+height-h/H>=y+h);
  }
}

{
  // Model Map inherits bank and camp events, but not the 13-second storm.
  const prev={phase:"islands",elapsed:5,camps:[],carriedBank:true};
  const next={...prev,elapsed:6};
  const g={layout:{7:{model:{}}},player:{x:0,y:0},time:6};
  const events=[];
  const fx={brush:()=>events.push("brush"),thump:()=>events.push("thump")};
  reachSync(g,prev,next,fx);
  assert.deepEqual(events,[]);
  reachSync(g,next,{...next,camps:[[0,0]]},fx);
  assert.deepEqual(events,["brush","thump"]);
  events.length=0;
  g.layout[7]={scale:1,objective:[0,0]};
  reachSync(g,prev,next,fx);
  assert.deepEqual(events,["brush","brush","brush","thump"]);
}

assert(assets.length<=16&&new Set(assets).size===assets.length);
for(const first of [0,255]){
  // Check mode 6 anchor reversal, both alpha endpoints and the coverage
  // of a half-transparent checkerboard down to the one-texel mip.
  const {data,levels,write}=compressColor(4,1,true);
  const rgba=new Uint8ClampedArray(64);
  for(let i=0;i<16;i++)rgba.set([30,82,97,i%2?255-first:first],i*4);
  write(rgba,0);
  const endpoints=at=>{
    const bits=new DataView(data.buffer).getBigUint64(at,true);
    return [Number((bits>>49n)&127n)*2+(data[at+7]>>7),
            Number((bits>>56n)&127n)*2+(data[at+8]&1)];
  };
  assert.deepEqual(endpoints(0),[first,255-first]);
  for(const mip of levels.slice(1))assert.deepEqual(endpoints(mip.start),[128,128]);
}

assert.deepEqual(wallLayers,["blocks","crowns","carving","mineral","lantern"]);
for(const name of [...assets,...portalAssets,...wallLayers]){
  const filename=materialPath(name);
  const size=2048;
  const file=readFileSync(new URL("../img/model-map/"+filename,import.meta.url));
  if(filename.endsWith(".png")){
    assert.equal(file.toString("ascii",1,4),"PNG");
    assert.equal(file.readUInt32BE(16),size,filename);
    assert.equal(file.readUInt32BE(20),size,filename);
    assert.equal(file[24],8,"8-bit samples in "+filename);
    assert.equal(file[25],6,"Four independent RGBA channels in "+filename);
    continue;
  }
  assert.equal(file.toString("ascii",8,16),"WEBPVP8X");
  assert.equal(file.readUIntLE(24,3)+1,size,name+" width");
  assert.equal(file.readUIntLE(27,3)+1,size,name+" height");
  assert.equal(!!(file[20]&16),["lumen","cooper","reefs","biomes","leaves","orrery","crest","haven",...portalAssets].includes(name),name+" alpha");
}
// The baker and shader must agree on every crop, including the folded
// snow and maple corners. Leave space for mip filtering.
assert.equal(new Set(Object.values(surface)).size,Object.keys(surface).length);
const packed=new Set();
const details=new Map([
  [surface.quayCliff,0],[surface.lava,2],[surface.basaltVein,3],[surface.iceTeeth,1],
  [surface.mapleRim,2],[surface.mapleShelf,2],[surface.mapleShoal,2],
  [surface.lilacRim,3],[surface.lilacShelf,3],[surface.lilacShoal,3],
  [surface.iceRim,1],[surface.iceSpur,1],[surface.iceShelf,1],[surface.iceShoal,1],
  [surface.bluefern,0],[surface.snowberry,1],[surface.maple,2],
  [surface.wisp,3],[surface.plume,3],[surface.bud,3],
  [surface.spring,0],[surface.fernBank,0],[surface.lilyBank,0],[surface.flatBank,0],[surface.geode,3],
  [surface.anchorWreck,2],[surface.dragon,3],[surface.bloomLedge,3],
  [surface.mooring,1],[surface.snowLedge,1]
]);
for(const [atlas,cells] of Object.entries(walls)){
  assert(assets.includes(atlas));
  const original=retained[atlas];
  assert.notEqual(original,undefined,"missing retention rule for "+atlas);
  const occupied=original===null?[]:[original];
  for(const [name,[art,[sx,sy,sw,sh],rect]] of Object.entries(cells)){
    const png=readFileSync(new URL("../art/model-map/"+art+".png",import.meta.url));
    assert(sx>=0&&sy>=0&&sx+sw<=png.readUInt32BE(16)&&sy+sh<=png.readUInt32BE(20),name+" crop");
    const [x,y,w,h]=rect;
    assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=2048&&y+h<=2048,name+" atlas bounds");
    for(const [u,v,p,q] of occupied){
      assert(x+w+8<=u||u+p+8<=x||y+h+8<=v||v+q+8<=y,name+" atlas bleed");
    }
    occupied.push(rect);
    assert(Number.isInteger(surface[name])&&!packed.has(surface[name]),name);
    packed.add(surface[name]);
  }
}
const paths=routes().map(([width,points])=>{
  const line=spline(points);
  assert.deepEqual(line[0],points[0]);
  assert.deepEqual(line.at(-1),points.at(-1));
  assert(line.every(p=>p.every(c=>Math.abs(c)+width*1.22+25<640)));
  return line;
});
const network=paths.flat();
const gate=buildQuay(false,{kind:"portal"});
assert(gate.vertices.every(Number.isFinite));
assert(gate.indices.length>0&&gate.indices.every(i=>i<gate.vertices.length/13));
assert(gate.vertices.some((v,i)=>i%13===11&&v===14),"missing lobby whirlpool");

const layouts=JSON.parse(execFileSync("python",["-B","-c",[
  "import harbor, json, model_terrain",
  "variants = [{}, *({k:v[i] for k,v in model_terrain.CONTROLS.items()} for i in [1,2]), dict(width=135,run=75), dict(lower=105)]",
  "def survey(c):",
  "    wire = harbor.layout(chart=c)",
  "    wire[7]['survey'] = [c.nav.walk(c.size*x/60,c.size*y/60) for x in range(60) for y in range(60)]",
  "    return wire",
  "print(json.dumps([survey(harbor.model_chart(v)) for v in variants]))"
].join("\n")],{encoding:"utf8",windowsHide:true,cwd:new URL("../",import.meta.url)}));

for(const layout of layouts){
  const world=layout[7], {planes}=world.model;
  assert.equal(world.island,"model");
  assert.deepEqual(world.camps.map(c=>c.spawns.length),[5,5,5,5,...Array(8).fill(10),3,3,3,3]);
  const stairs=world.model.stairs.map(i=>planes[i]);
  assert.equal(world.collision.length,1);
  assert(!("ship" in world));
  const field=new CampaignField(world.collision[0]);
  const {buffer,count,mistStart,attributes,lamps,obstacles}=terrainMesh(layout);
  const covered=(x,y)=>obstacles.some(({outline})=>inside(x,y,outline));
  const {wall,scale}=world.model.settings;
  for(const [edge,outside,a,b] of world.model.arena.wings){
    const back=Math.min(a,b),front=Math.max(a,b);
    const x=(edge+outside)/2;
    const top=back-wall*scale/100*1.23;
    for(const y of [top+1,back-24]){
      assert(covered(x,y),"F6 misses the top of a stair wing");
      assert(!field.walk(x,y),"walkable masonry under a brazier");
      assert(field.walk(layout[2]/2,y),"stair approach blocked");
      assert(field.sweep(layout[2]/2,y,x-layout[2]/2,0),"side entrance through a stair wing");
    }
    assert(covered(x,front-1),"F6 misses the foot of a stair wing");
    assert(!covered(layout[2]/2,(back+front)/2),"F6 covers the stair opening");
  }
  for(const [x,y,w,h,z] of world.model.posts){
    assert(covered(x,y-z-h+1)&&covered(x,y-z),"F6 misses part of a pier");
  }
  for(const [x,y,u,v,,h,z] of world.model.rails){
    assert(covered((x+u)/2,(y+v)/2-z-h*.9),"F6 misses an elevated rail");
  }
  for(const [i,open] of world.survey.entries()){
    const x=layout[2]*Math.floor(i/60)/60,y=layout[2]*(i%60)/60;
    assert.equal(field.walk(x,y),open,"client/server disagreement at "+[x,y]);
  }
  assert.equal(attributes.length,buffer.length/8*3);
  assert(attributes.every(Number.isFinite));
  const areas=new Set();
  let beds=0,stones=0;
  // Some caps are fans with an odd number of triangles.
  for(let i=0;i<count;i+=3){
    const type=attributes[3*i+2];
    if(type!==surface.bed&&type!==surface.outcrop)continue;
    if(type===surface.bed){
      assert.equal(buffer[8*i+5],1,"ground cover must face up in every mirrored district");
      const x=buffer[8*i],y=buffer[8*i+1];
      areas.add((x>layout[2]/2?1:0)+(y>layout[2]/2?2:0));
      beds++;
    }else stones++;
    for(let j=i;j<i+3;j++)assert.equal(elevation(planes,buffer[j*8],buffer[j*8+1]),0);
  }
  assert.equal(areas.size,4);
  assert.equal(beds,4*(5*2+2)); // one L-shaped patch in each district
  assert(stones>0);
  const mid=layout[2]/2;
  for(const [x,y] of [...layout[3],...world.runes]){
    const u=(x-mid)/world.model.k,v=(y-mid)/world.model.sy;
    assert(network.some(([a,b])=>Math.hypot(u-a,v-b)<12),"missing portal or spawn path");
  }
  // A road must run on open ground and finish at another path,
  // a portal or a stair. Check the actual server collision polygons.
  const chartPoint=([x,y])=>[(x-mid)/world.model.k,(y-mid)/world.model.sy];
  const gates=world.runes.map(chartPoint);
  for(const [x,y] of [gates[0],gates[2]]){
    const road=paths.find(line=>Math.hypot(line[0][0]-x,line[0][1]-y)<2);
    assert(road?.every(([u])=>Math.abs(u-x)<.01),"portal road must stay on the arena axis");
    const landing=planes[world.model.arena.entries[y<0?"north":"south"]];
    assert(landing,"missing stair facing the portal");
    if(layout===layouts[0]){
      const end=chartPoint(landing[0][1]);
      assert(network.some(([x,y])=>Math.abs(x)<.01&&Math.abs(y-end[1])<.01));
      const free=(landing[0][2][0]-landing[0][1][0])-5.2*world.model.k;
      assert(Math.abs(free/(layout[3][1][0]-layout[3][0][0])-.125)<.00001);
    }
  }
  for(const [ring,a,b] of stairs){
    // The projected footpath can end partway up a longer F6 ramp.
    const corners=ring.map(chartPoint);
    for(const [i,j] of [[0,3],[1,2],[0,2]]){
      const [x,y]=corners[i],[u,v]=corners[j];
      gates.push([(x+u)/2,(y+v)/2]);
    }
  }
  for(const [i,path] of paths.entries()){
    for(const [x,y] of path)
      assert(field.walk(mid+x*world.model.k,mid+y*world.model.sy),"road blocked at "+[x,y]);
    if(path[0].every((v,k)=>v===path.at(-1)[k]))continue;
    for(const [x,y] of [path[0],path.at(-1)]){
      const meets=([u,v])=>Math.hypot(u-x,v-y)<10;
      const junction=paths.some((other,j)=>i!==j&&other.some(meets));
      assert(junction||gates.some(([u,v])=>Math.hypot(u-x,v-y)<21),"dead end at "+[x,y]);
    }
  }
  const {settings,k,sy}=world.model;
  const coping=[],caps=[],supports=[],sconces=[],types=new Map();
  const crowns=new Set([surface.pitCap,surface.emberCap,surface.violetCap,surface.iceCap]);
  const gateFaces=[];
  const decks=planes.filter(([,a,b,c])=>!a&&!b&&c<0);
  assert.equal(decks.length,2);
  for(const sign of [-1,1]){
    const at=(x,y)=>[mid+sign*(642-x)*k,mid+(y-606.5)*sy];
    assert(field.walk(...at(350,248)),"stair shelf still blocks movement");
    for(const top of [350,680]){
      for(const row of [16,61,71,86,96,106,121,135,183]){
        const a=at(145,top+row),b=at(241,top+row);
        for(const [p,q] of [[a,b],[b,a]]){
          const to=field.slide(...p,q[0]-p[0],0);
          const clear=Math.hypot(to[0]-q[0],to[1]-q[1])<.001;
          assert.equal(clear,row<86||row>106,"side camp entrance at "+[sign,top,row]);
        }
      }
      assert(field.walk(...at(202,top+196)),"retired end post still blocking");
      assert(!field.walk(...at(193,top+196)),"missing basalt end cap collision");
    }
    for(const [old,wall] of [[518,546],[708,680]]){
      assert(field.walk(...at(145,old)),"former camp wall still blocks movement");
      assert(!field.walk(...at(145,wall)),"missing wall near side portal");
      assert(!field.walk(...at(84,(old+wall)/2)),"gap in the seaward wall");
    }
  }
  for(let i=0;i<count;i++){
    const [x,y,z]=buffer.subarray(i*8,i*8+3),kind=attributes[3*i+2];
    types.set(kind,(types.get(kind)??0)+1);
    if(kind===surface.pitRail)coping.push([x,y,z]);
    if(crowns.has(kind))caps.push([x,y,z]);
    if(kind===surface.tidePost&&Math.abs(x-mid)<110*k){
      gateFaces.push([x,y,attributes[3*i]]);
    }
    if(kind===surface.icicle)assert(x>mid+440*k&&y<mid,"ice must stay on the outer frost coast");
    if(kind===surface.emberPost)assert(x<mid&&y>mid);
    if(kind===surface.violetPost)assert(x>mid&&y>mid);
    if(kind===surface.icePost)assert(x>mid&&y<mid);
    if(kind===surface.grey)supports.push([x,y,z]);
    if(kind===surface.stairLamp)sconces.push([x,y]);
    if(kind===surface.chimney){
      // Check the silhouette in the same overhead projection as the inlay.
      const col=Math.abs(x-mid)/k,row=Math.abs(y-z-mid)/sy;
      assert(Math.abs(col-343)>25||row>200,"vent in the grass beside the arena");
      if(row>200)assert(Math.hypot(col-412,row-440)>73,"vent overlaps court trim");
    }
    if(details.has(kind)){
      if((kind>=surface.mapleRim&&kind<=surface.iceShoal)||kind===surface.basaltVein){
        const zone=details.get(kind);
        assert(Math.abs(y-mid)>305*sy||Math.abs(x-mid)>471*k,"coast extends into play");
        assert(zone===2?x<mid+23*k:x>mid-23*k,"wrong coast");
        assert(zone===1?y<mid+48*sy:y>mid-64*sy,"wrong coast "+kind);
      }else assert.equal((x>mid?1:0)+(y>mid?2:0),details.get(kind),"detail quadrant "+kind);
      if(kind===surface.lava||kind===surface.basaltVein||
         (kind>=surface.mapleRim&&kind<=surface.lilacShoal)){
        for(const [ring,,,deckZ] of decks){
          assert(z<deckZ||!inside(x,y-z+deckZ,ring),"coastal shelf over timber deck");
        }
      }
      // Keep the new cascades outside the two timber walkways.
      if(kind===surface.geode)assert((x-mid)/k>600,"grotto covers the eastern path");
      if(kind===surface.spring)assert((mid-x)/k>595,"spring covers the western path");
      // Even at maximum stair width neither wreck may overlap a stair.
      if(kind===surface.dragon||kind===surface.anchorWreck){
        assert(Math.abs(x-mid)/k>412+37*settings.width/100,"clear stair approach");
      }
      continue;
    }
  }
  // The front triangles of upright plants encode a whole rectangle.
  // At equal projected Y the depth gap is twice the difference in Y.
  const foliage=new Set([surface.fern,surface.flowers,surface.tuft,surface.sedge,surface.bracken,
    surface.maple,surface.snowberry,surface.elder,surface.aster,surface.cluster,surface.bluefern,
    surface.thicket,surface.palm,surface.emberFern,surface.plume,surface.bud,surface.wisp]);
  const plants=[];
  for(let i=0;i<count;i+=3){
    const type=attributes[3*i+2];
    if(!foliage.has(type)||attributes[3*i+4]!==0)continue;
    const x=buffer[8*i],y=buffer[8*i+1],top=y-buffer[8*i+2];
    const end=buffer[8*i+8],foot=y-buffer[8*i+18];
    if(y!==buffer[8*i+17])continue; // Sloped coastal strips
    const l=Math.min(x,end),r=Math.max(x,end);
    for(const p of plants){
      if(l<p.r&&r>p.l&&top<p.foot&&foot>p.top)
        assert(Math.abs(y-p.y)>.2,"overlapping foliage depth at "+[x,y,type,p.type]);
    }
    plants.push({l,r,y,top,foot,type});
  }
  assert(plants.length>300,"missing garden cutouts");
  // The relief faces into each flat gate. The matching spot on the
  // opposite side must have the same atlas U after reflection.
  assert.equal(gateFaces.length,4*6);
  for(const [x,y,u] of gateFaces){
    assert(gateFaces.some(([a,b,t])=>Math.abs(a+x-2*mid)<.002&&b===y&&u===t),"unpaired relief");
  }
  // Two lights per stair. Removing the portal sprites must also remove
  // their warm spill on the road and leave the cyan gate lights intact.
  for(const [u,v] of world.runes){
    assert(lamps.some(([x,y,,f])=>x===u&&y===v&&f<0),"missing portal light");
    assert(!lamps.some(([x,y,,f])=>f>0&&Math.hypot(u-x,v-y)<40*k),"orphan portal lamp");
  }
  const street=lamps.filter(([x,y,,f])=>f>0&&Math.abs(y-mid)<530*sy&&Math.abs(x-mid)<510*k);
  assert.equal(street.length,8,"stray wall lamp");
  // Both lamps must extend into the opening at the street end of each
  // outer stair, even when the stair width and run change.
  for(const [poly,,slope,c] of stairs){
    if(!slope)continue;
    const cx=(poly[0][0]+poly[2][0])/2;
    for(const [edge,row] of poly){
      if(Math.abs(slope*row+c)>.01)continue;
      const inward=Math.sign(cx-edge);
      assert.equal(street.filter(([x,y])=>Math.abs(y-row)<12*k&&
        (x-edge)*inward>0&&(x-edge)*inward<9*k).length,1,"missing stair light");
      assert(sconces.some(([x,y])=>y>row&&y<row+12*k&&
        (x-edge)*inward>k&&(x-edge)*inward<13*k),"hidden stair lantern at "+[edge,row]);
    }
  }
  // Check GPU positions against the actual collision span, including
  // both edges of each diagonal. Posts have a separate, higher crown.
  for(const [x,y,u,v,w,h,z] of world.model.rails){
    if(z!==0)continue;
    const length=Math.hypot(u-x,v-y),dx=(u-x)/length,dy=(v-y)/length;
    assert(!field.walk((x+u)/2,(y+v)/2),"walkable inside wall");
    const sides=new Set();
    for(const [a,b,c] of coping){
      if(Math.abs(c-(z+h))>.002)continue;
      const along=(a-x)*dx+(b-y)*dy,across=(b-y)*dx-(a-x)*dy;
      if(along<-.002||along>length+.002||Math.abs(Math.abs(across)-w/2)>.002)continue;
      sides.add(Math.sign(across));
    }
    assert.equal(sides.size,2,"uneven or missing coping at "+[x,y,u,v]);
  }
  for(const [x,y,w,h,z] of world.model.posts){
    if(z!==0)continue;
    assert(!field.walk(x,y),"missing pier collision");
    const col=Math.round(Math.abs(x-mid)/k),row=Math.round((y-mid)/sy+606.5);
    const hidden=col===470&&[589,661].includes(row)||col===0&&Math.abs(y-world.runes[2][1]-36*sy)<.002;
    const top=points=>points.some(([a,b,c])=>Math.abs(c-(z+h))<.002&&Math.hypot(a-x,b-y)<w*.72);
    assert(hidden?top(supports)&&!top(caps):top(caps),"incorrect pier cap at "+[col,row]);
  }
  for(const [column,row] of [[57,400],[1218,837]]){
    assert(field.walk(mid+(column-642)*k,mid+(row-606.5)*sy),"walkway beside spring");
  }
  for(const [column,row] of [[145,921],[1139,317]]){
    for(let offset=-30;offset<=30;offset+=5){
      assert(field.walk(mid+(column+offset-642)*k,mid+(row-606.5)*sy),"open passage");
    }
  }
  for(const [name,id] of Object.entries(surface)){
    // The old amethyst panel remains in the atlas only.
    if(id!==surface.gemWall&&id!==surface.pitAnchor)assert(types.has(id),name+" missing from terrain");
  }
  assert(!types.has(surface.pitAnchor),"obsolete objective pillars");
  assert.equal(types.get(surface.chimney),10*6,"court, coast and stair vents");
  assert.equal(types.get(surface.garland),2*6,"one compass drape per northern base");
  assert.equal(types.get(surface.flame),12*6,"four vents and eight diamond court corners");
  const flames=lamps.filter(l=>l[3]<-1);
  assert.equal(flames.length,12,"one local light per district flame");
  for(const {court:[x,y]} of world.bases){
    const corners=flames.filter(([u,v,z])=>z>wall*scale/100&&Math.abs(u-x)<120*k&&Math.abs(v-y)<80*sy);
    assert.equal(corners.length,2,"two corner flames per base");
    assert(corners.some(([u])=>u<x)&&corners.some(([u])=>u>x));
    for(const [u,v] of corners){
      assert(world.model.posts.some(([a,b,w,,z])=>!z&&a===u&&Math.abs(b-v)<w/2));
    }
  }
  assert.equal(types.get(surface.brazier),4*6,"two bowls at each staircase");
  assert.equal(types.get(surface.fireRelief),4*6,"a carved panel below each bowl");
  assert(count-mistStart>=types.get(surface.chimney),"at least one plume per vent");
  assert.equal(count-mistStart,types.get(surface.smoke)+types.get(surface.brazier));
  for(let i=mistStart;i<count;i++)assert([surface.brazier,surface.smoke].includes(attributes[i*3+2]));
  assert.equal(world.model.rings.length,4);
  for(const [x,y] of world.model.rings){
    assert(field.walk(x,y)&&elevation(planes,x,y)===0,"monster ring off arena");
    assert(Math.hypot((x-mid)*.76/k,(y-mid)*1.185/sy)>111+25,"overlapping inlays");
  }
  assert(lamps.length<=maxLights&&lamps.flat().every(Number.isFinite));
  const frames=portalFrames(layout);
  const layers=portalLayers(layout);
  assert(layers.every(Number.isFinite));
  const panels=frames.map(()=>[]);
  for(let i=0;i<layers.length;i+=36){
    const x=(layers[i]+layers[i+12])/2,y=(layers[i+1]+layers[i+13])/2;
    const distance=frames.map(([a,b])=>Math.hypot(a-x,b-y));
    const index=distance.indexOf(Math.min(...distance));
    panels[index].push(layers[i+5]);
    if(layers[i+5]===gatePart.pool){
      assert(distance[index]<.002,"portal inlay must be centred on its rune");
      const [,,dx,dy]=frames[index];
      assert((layers[i+6]-layers[i])*dx+(layers[i+7]-layers[i+1])*dy>0,"pool faces outwards");
    }
  }
  const {arch,pool,water,side,back}=gatePart;
  assert.deepEqual(panels[0],[arch]);
  for(const i of [1,2,3])assert.deepEqual(panels[i],[pool,water,i===2?back:side]);
  assert.equal(frames.length,4);
  for(const [i,[x,y,u,v]] of frames.entries()){
    assert.deepEqual([x,y],world.runes[i]);
    assert.equal(Math.hypot(u,v),1);
    assert(u*(layout[2]/2-x)+v*(layout[2]/2-y)>0,"portal faces outwards");
    assert(field.walk(x+u*50,y+v*50));
  }
  assert(buffer.every(Number.isFinite));
  assert(count>0 && count%3===0 && buffer.length>count*8 && buffer.length%24===0);
  assert.equal(stairs.length,6);
  for(const [[p,q,r,s],a,b,c] of stairs){
    for(let i=1;i<20;i++){
      const sample=k=>((p[k]+s[k])*(20-i)+(q[k]+r[k])*i)/40;
      const x=sample(0),y=sample(1),z=elevation(planes,x,y);
      assert(field.walk(x,y));
      assert(Math.abs(z-a*x-b*y-c)<.01);
      assert(Math.abs(unproject(planes,x,y-z)-y)<.01);
    }
  }
}
console.log("Model Map mesh, walkability and aiming passed at default, both slider limits and mixed elevations.");
