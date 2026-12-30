// Consume a real wire layout so prediction, targeting and geometry stay aligned.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {CampaignField} from "../js/harbor-collision.js";
import {elevation,unproject} from "../js/model-map.js";
import {terrainMesh} from "../js/model-mesh.js";
import {readFileSync} from "node:fs";
import {surface,assets,maxLights} from "../js/model-materials.js";
import {walls,retained} from "../js/model-wall-atlas.js";
import {routes,spline} from "./model_routes.cjs";
import {portalFrames} from "../js/model-portal.js";
import {buildQuay} from "../js/quay-geometry.js";
import {compressColor} from "../js/coast-bc7.js";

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

for(const name of assets){
  const filename=name==="routes"?"routes.png":name==="reliefMap"?"relief.webp":name+".webp";
  const file=readFileSync(new URL("../img/model-map/"+filename,import.meta.url));
  if(name==="routes"){
    assert.equal(file.toString("ascii",1,4),"PNG");
    assert.equal(file.readUInt32BE(16),4096);
    assert.equal(file.readUInt32BE(20),4096);
    assert.equal(file[25],6,"RGBA lane field");
    continue;
  }
  assert.equal(file.toString("ascii",8,16),"WEBPVP8X");
  assert.equal(file.readUIntLE(24,3)+1,4096,name+" width");
  assert.equal(file.readUIntLE(27,3)+1,4096,name+" height");
  assert.equal(!!(file[20]&16),["lumen","cooper","reefs","biomes","leaves","orrery","crest","haven"].includes(name),name+" alpha");
}
// The baker and shader must agree on every crop, including the folded
// snow and maple corners. Leave space for mip filtering.
assert.equal(new Set(Object.values(surface)).size,Object.keys(surface).length);
const districts=new Map();
const details=new Map([
  [surface.quayCliff,0],[surface.quayNet,0],[surface.quayMoss,0],[surface.quayWave,0],
  [surface.mapleRim,2],[surface.mapleShelf,2],[surface.mapleShoal,2],
  [surface.lilacRim,3],[surface.lilacShelf,3],[surface.lilacShoal,3],
  [surface.iceRim,1],[surface.iceSpur,1],[surface.iceShelf,1],[surface.iceShoal,1],
  [surface.wisp,3],[surface.plume,3],[surface.bud,3],[surface.helm,3],
  [surface.spring,0],[surface.fernBank,0],[surface.lilyBank,0],[surface.flatBank,0],[surface.geode,3],
  [surface.cleats,0],[surface.hawser,0],[surface.fishnet,0],[surface.coil,0],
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
    assert(Number.isInteger(surface[name])&&!districts.has(surface[name]),name);
    if(name.startsWith("frost"))assert.equal(art,"frostbasalt");
    if(["nightcourt","marble","reefs"].includes(art))continue;
    if(details.has(surface[name])||surface[name]===surface.shard)continue;
    districts.set(surface[name],art.startsWith("gem")?3:art==="mapleface"||atlas==="lumen"?2:atlas==="cooper"||art==="harborbank"?0:1);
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
  "variants = [{}, *({k:v[i] for k,v in model_terrain.CONTROLS.items()} for i in [1,2]), dict(depth=205,run=75)]",
  "print(json.dumps([harbor.layout(chart=harbor.model_chart(v)) for v in variants]))"
].join("\n")],{encoding:"utf8",windowsHide:true,cwd:new URL("../",import.meta.url)}));

for(const layout of layouts){
  const world=layout[7], {planes}=world.model;
  assert.equal(world.island,"model");
  assert.equal(world.camps.length,0);
  assert.equal(world.collision.length,1);
  assert(!("ship" in world));
  const field=new CampaignField(world.collision[0]);
  const {buffer,count,archStart,attributes,lamps}=terrainMesh(layout);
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
    const landing=planes.find(([[p,,,s],a,b])=>b&&(p[0]+s[0])/2===mid&&(p[1]-mid)*y>0);
    assert(landing,"missing stair facing the portal");
    if(layout===layouts[0])assert(Math.abs(chartPoint(landing[0][0])[1]-road.at(-1)[1])<.01);
  }
  for(const [ring,a,b] of planes){
    if(!a&&!b)continue;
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
  // Every district's walls must reach the high post caps without
  // spilling into another district or across a landing.
  const peaks=new Map(),{settings,k,sy}=world.model;
  const capZ=Math.fround(settings.wall*settings.scale/100*1.38);
  const campFaces=new Set();
  for(const sign of [-1,1]){
    const at=(x,y)=>[mid+sign*(642-x)*k,mid+(y-606.5)*sy];
    assert(field.walk(...at(350,248)),"stair shelf still blocks movement");
    for(const [old,wall] of [[518,546],[708,680]]){
      assert(field.walk(...at(145,old)),"former camp wall still blocks movement");
      assert(!field.walk(...at(145,wall)),"missing wall near side portal");
      assert(!field.walk(...at(84,(old+wall)/2)),"gap in the seaward wall");
    }
  }
  for(let i=0;i<count;i++){
    const [x,y,z]=buffer.subarray(i*8,i*8+3),kind=attributes[3*i+2];
    if(details.has(kind)){
      if(kind>=surface.mapleRim&&kind<=surface.iceShoal){
        const zone=details.get(kind);
        assert(Math.abs(y-mid)>305*sy||Math.abs(x-mid)>471*k,"coast extends into play");
        assert(zone===2?x<mid+23*k:x>mid-23*k,"wrong coast");
        assert(zone===1?y<mid+48*sy:y>mid-64*sy,"wrong coast "+kind);
      }else assert.equal((x>mid?1:0)+(y>mid?2:0),details.get(kind),"detail quadrant");
      // Keep the new cascades outside the two timber walkways.
      if(kind===surface.geode)assert((x-mid)/k>600,"grotto covers the eastern path");
      if(kind===surface.spring)assert((mid-x)/k>595,"spring covers the western path");
      // Even at maximum stair width neither wreck may overlap a stair.
      if(kind===surface.dragon||kind===surface.anchorWreck){
        assert(Math.abs(x-mid)/k>412+37*settings.width/100,"clear stair approach");
      }
      continue;
    }
    if(kind===surface.shard)assert(z>capZ,"floating shard intersects the cap");
    if(kind>=surface.frostLantern&&kind<=surface.frostReturn)assert(z>=0&&z<=capZ,"frost wall height");
    if(kind===surface.quayPanel||kind===surface.quayPost)
      assert(z===0||z===capZ,"uneven slate cap");
    if(!districts.has(kind))continue;
    assert.equal((x>mid?1:0)+(y>mid?2:0),districts.get(kind));
    peaks.set(kind,Math.max(peaks.get(kind)??0,z));
    const col=642-Math.abs(x-mid)/k,row=(y-mid)/sy+606.5;
    if(col<220&&z===capZ&&(Math.abs(row-546)<14||Math.abs(row-680)<14))campFaces.add(kind);
    if(Math.abs(row-194)<20)assert(Math.abs(col-227)>=20*settings.width/100-1.1);
    if(Math.abs(row-1026)<18)assert(Math.abs(col-230)>=37*settings.width/100-.01);
  }
  for(const name of ["quayPanel","frostCorner","emberWall","gemCourt"])
    assert(campFaces.has(surface[name]),"missing portal-facing camp wall "+name);
  // Check the actual GPU positions. Closed solids share every edge
  // twice in opposite directions, including at the three-way mitre.
  const edges=new Map(),vertices=new Set(),sides=[];
  const caps=new Set(),folds=[];
  const cornerUV=i=>[...buffer.subarray(i*8,i*8+3),...attributes.subarray(i*3,i*3+2)].join();
  let faces=0,diagonal=false,front=false,cheek=false;
  for(let i=0;i<count;i+=3){
    const type=attributes[3*i+2];
    const paintedFace=type>=surface.gemIslet&&type<=surface.gemSteps;
    if(!paintedFace&&(type<surface.gemPier||type>surface.gemWall))continue;
    const points=[i,i+1,i+2].map(j=>Array.from(buffer.subarray(j*8,j*8+3)));
    faces++;
    for(const [j,p] of points.entries()){
      const q=points[(j+1)%3];
      assert(p[2]===0||p[2]===capZ,"amethyst wall has a sloped or stepped cap");
      vertices.add(p.join());
      const key=p+"|"+q;
      assert(!edges.has(key),"duplicate face edge");
      edges.set(key,[p,q]);
      // UV seams can run along a mitre, never across a painted bevel.
      if((paintedFace||type===surface.gemVault||type===surface.gemLode||type===surface.gemFacet)&&p[2]===capZ&&q[2]===capZ){
        const a=cornerUV(i+j),b=cornerUV(i+(j+1)%3);
        if(buffer[i*8+5]===1)caps.add(a+"|"+b);
        else folds.push(b+"|"+a);
      }
    }
    if(points.every(p=>p[2]===capZ)){
      assert.equal(buffer[i*8+5],1,"inverted top");
      for(const [x,y] of points){
        const row=(y-mid)/sy+606.5;
        if(row>1090)front=true;
        if(Math.abs(row-1026)<16&&Math.abs((x-mid)/k-412)<68)cheek=true;
      }
    }
    if(points.some(p=>p[2]!==points[0][2])){
      assert(buffer[i*8+5]===0,"non-vertical face");
      const rim=points.filter(p=>p[2]===capZ);
      if(rim.length===2)sides.push(rim);
      if(Math.abs(buffer[i*8+3])>.1&&Math.abs(buffer[i*8+4])>.1)diagonal=true;
    }
  }
  assert(front&&diagonal&&cheek);
  assert.equal(folds.length,7);
  for(const fold of folds)assert(caps.has(fold),"discontinuous amethyst bevel");
  // Measure perpendicular to the actual edge, including the diagonal.
  // A free end is one thickness long. Every other edge must have a
  // parallel opposing face at exactly that distance along its length.
  const width=21*k,nearWidth=d=>Math.abs(Math.abs(d)-width)<.002;
  for(const [[x,y],[u,v]] of sides){
    const len=Math.hypot(u-x,v-y);
    if(nearWidth(len))continue;
    const dx=(u-x)/len,dy=(v-y)/len;
    const across=([a,b])=>(b-y)*dx-(a-x)*dy;
    const along=([a,b])=>(a-x)*dx+(b-y)*dy;
    assert(sides.some(([a,b])=>nearWidth(across(a))&&nearWidth(across(b))&&
      across(a)*across(b)>0&&Math.min(len,along(a))>Math.max(0,along(b))+.01),
      "inconsistent wall width");
  }
  for(const [p,q] of edges.values())assert(edges.has(q+"|"+p),"open mitre or exposed edge");
  assert.equal(vertices.size-edges.size/2+faces,8,"four closed amethyst walls");
  // Only the two overhanging spans fade at their respective passages.
  assert.equal(count-archStart,12);
  for(let i=archStart;i<count;i++){
    assert.equal(attributes[i*3+2],i<archStart+6?surface.redRun:surface.frostReturn);
    assert.equal(buffer[i*8+2],capZ);
  }
  for(const [column,row] of [[57,400],[1218,837]]){
    assert(field.walk(mid+(column-642)*k,mid+(row-606.5)*sy),"walkway beside spring");
  }
  for(const [column,row] of [[145,921],[1139,317]]){
    for(let offset=-30;offset<=30;offset+=5){
      assert(field.walk(mid+(column+offset-642)*k,mid+(row-606.5)*sy),"open passage");
    }
  }
  for(const id of districts.keys()){
    assert(Math.abs(peaks.get(id)-settings.wall*settings.scale/100*1.38)<.01,"wall height "+id);
  }
  const types=new Set();
  for(let i=2;i<count*3;i+=3)types.add(attributes[i]);
  for(const [name,id] of Object.entries(surface))assert(types.has(id),name+" missing from terrain");
  for(const [kind,n] of [[surface.pitSeal,4],[surface.pitFrieze,4],[surface.pitAnchor,2]]){
    let vertices=0;
    for(let i=0;i<count;i++)if(attributes[i*3+2]===kind)vertices++;
    assert.equal(vertices,n*6,"arena panels "+kind);
  }
  assert(lamps.length<=maxLights&&lamps.flat().every(Number.isFinite));
  const frames=portalFrames(layout);
  assert.equal(frames.length,4);
  for(const [i,[x,y,u,v]] of frames.entries()){
    assert.deepEqual([x,y],world.runes[i]);
    assert.equal(Math.hypot(u,v),1);
    assert(u*(layout[2]/2-x)+v*(layout[2]/2-y)>0,"portal faces outwards");
    assert(field.walk(x+u*50,y+v*50));
  }
  assert(buffer.every(Number.isFinite));
  assert(count>0 && count%3===0 && buffer.length>count*8 && buffer.length%24===0);
  let stairs=0;
  for(const [[p,q,r,s],a,b,c] of planes){
    if(!a&&!b)continue;
    stairs++;
    for(let i=1;i<20;i++){
      const sample=k=>((p[k]+s[k])*(20-i)+(q[k]+r[k])*i)/40;
      const x=sample(0),y=sample(1),z=elevation(planes,x,y);
      assert(field.walk(x,y));
      assert(Math.abs(z-a*x-b*y-c)<.01);
      assert(Math.abs(unproject(planes,x,y-z)-y)<.01);
    }
  }
  assert.equal(stairs,8);
}
console.log("Model Map mesh, walkability and aiming passed at default and both slider limits.");
