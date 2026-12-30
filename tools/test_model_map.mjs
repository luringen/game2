// Consume a real wire layout so prediction, targeting and geometry stay aligned.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {CampaignField} from "../js/harbor-collision.js";
import {elevation,unproject} from "../js/model-map.js";
import {terrainMesh} from "../js/model-mesh.js";
import {readFileSync} from "node:fs";
import {surface,assets,maxLights} from "../js/model-materials.js";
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
const network=routes().flatMap(([width,points])=>{
  const line=spline(points);
  assert.deepEqual(line[0],points[0]);
  assert.deepEqual(line.at(-1),points.at(-1));
  assert(line.every(p=>p.every(c=>Math.abs(c)+width*1.22+25<640)));
  return line;
});
const gate=buildQuay(false,{kind:"portal"});
assert(gate.vertices.every(Number.isFinite));
assert(gate.indices.length>0&&gate.indices.every(i=>i<gate.vertices.length/13));
assert(gate.vertices.some((v,i)=>i%13===11&&v===14),"missing lobby whirlpool");

const layouts=JSON.parse(execFileSync("python",["-B","-c",[
  "import harbor, json, model_terrain",
  "variants = [{}, *({k:v[i] for k,v in model_terrain.CONTROLS.items()} for i in [1,2])]",
  "print(json.dumps([harbor.layout(chart=harbor.model_chart(v)) for v in variants]))"
].join("\n")],{encoding:"utf8",windowsHide:true,cwd:new URL("../",import.meta.url)}));

for(const layout of layouts){
  const world=layout[7], {planes}=world.model;
  assert.equal(world.island,"model");
  assert.equal(world.camps.length,0);
  assert.equal(world.collision.length,1);
  assert(!("ship" in world));
  const field=new CampaignField(world.collision[0]);
  const {buffer,count,attributes,lamps}=terrainMesh(layout);
  assert.equal(attributes.length,buffer.length/8*3);
  assert(attributes.every(Number.isFinite));
  const areas=new Set();
  let beds=0,stones=0;
  // Some caps are fans with an odd number of triangles.
  for(let i=0;i<count;i+=3){
    const type=attributes[3*i+2];
    if(type!==surface.bed&&type!==surface.outcrop)continue;
    if(type===surface.bed){
      const x=buffer[8*i],y=buffer[8*i+1];
      areas.add((x>layout[2]/2?1:0)+(y>layout[2]/2?2:0));
      beds++;
    }else stones++;
    for(let j=i;j<i+3;j++)assert.equal(elevation(planes,buffer[j*8],buffer[j*8+1]),0);
  }
  assert.equal(areas.size,4);
  assert.equal(beds,16*2);
  assert(stones>0);
  const mid=layout[2]/2;
  for(const [x,y] of [...layout[3],...world.runes]){
    const u=(x-mid)/world.model.k,v=(y-mid)/world.model.sy;
    assert(network.some(([a,b])=>Math.hypot(u-a,v-b)<12),"missing portal or spawn path");
  }
  const types=new Set();
  for(let i=2;i<count*3;i+=3)types.add(attributes[i]);
  for(const [name,id] of Object.entries(surface))assert(types.has(id),name+" missing from terrain");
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
  assert.equal(stairs,6);
}
console.log("Model Map mesh, walkability and aiming passed at default and both slider limits.");
