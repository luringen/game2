import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {packStatic} from "./pack-static.mjs";
import {packLayer,readLibrary,describe} from "../js/pbr-materials.js";
import {addProps,bindDeck,bindKit,mountProps,shipBatches} from "../js/ship-materials.js";
import {makeBattery} from "../js/ship-battery.js";
import {deckGuns,shipBounds,shipContact} from "../js/ship.js";
import {teakFragment,shipFragment,displayFragment,seaFragment} from "../js/ship-shaders.js";
import {buildQuay,RISE,shipRaster} from "../js/quay-geometry.js";
import {bloomGrid} from "../js/ship-bloom.js";

// Fractional and negative camera origins must not change the sampling phase
// or the 2x2 derivative group. No guard texel can change the visible span.
for(const [width,height] of [[960,540],[1366,768],[1920,1080],[2048,1213],[2880,1440]]){
  const w=1539.715,h=1001.946,dx=w/width,dy=h/height;
  for(let i=-40;i<=40;i++){
    const x=3145.73+i*dx/4,y=-.13-i*dy/4;
    const [u,v,s,t,n,m]=shipRaster(x,y,w,h,width,height);
    // Panning a fixed point across the frame must not change its phase
    // in the glow texture, even in odd-sized viewports or across zero.
    const left=Math.round(u/dx),top=Math.round(v/dy);
    const [ox,oy,gw,gh]=bloomGrid(left,top,n,m);
    assert(ox>=0&&oy>=0&&ox+n<=2*gw&&oy+m<=2*gh);
    assert(gw%32===0&&gh%32===0);
    for(let grid=2;grid<=64;grid*=2){
      assert((ox-left)%grid===0);
      assert((oy+top+m)%grid===0);
    }
    for(const [a,b,span,size,step,target] of [[u,x,s,n,dx,w],[v,y,t,m,dy,h]]){
      assert.ok(Math.abs((a/step+1)/2-Math.round((a/step+1)/2))<1e-8);
      assert.ok(a+.99*step<=b&&a+span-.99*step>=b+target);
      assert.ok(Math.abs(span/size-step)<1e-10);
    }
  }
}

const config=JSON.parse(readFileSync("img/ship-materials.json","utf8"));
const tiles=Object.values(config.deck).map(file=>{
  const png=readFileSync("img/"+file);
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[24],png[25]],[2048,2048,8,2]);
  return {close(){}};
});
const storage=[],uploads=[],mips=[];
const mock={
  getExtension(){return null},createTexture(){},bindTexture(){},activeTexture(){},texParameteri(){},
  SRGB8_ALPHA8:35907,RGBA8:32856,
  texStorage3D(target,...args){storage.push(args)},texSubImage3D(...args){uploads.push(args.at(-1))},
  generateMipmap(target){mips.push(target)}
};
bindDeck(mock,tiles);
assert.deepEqual(storage,[35907,32856,32856].map(f=>[12,f,2048,2048,1]));
assert.deepEqual(uploads,tiles);assert.equal(mips.length,3);
{
  const finishes=["night-oak-sr","mariner-sr","gilt-sr","wake"].map(name=>{
    const header=readFileSync("img/ship/"+name+".webp");
    assert.equal(header.toString("ascii",12,16),"VP8X");
    const width=header.readUIntLE(24,3)+1,height=header.readUIntLE(27,3)+1;
    assert.deepEqual([width,height],[2048,2048],name);
    return {width,height,close(){}};
  });
  const start=storage.length;
  const {prepareTeak}=bindKit(mock,{finishes,tiles,library:{layers:[],images:new Map()}});
  assert.deepEqual(storage.slice(start),[[12,35907,2048,2048,4],[1,35907,1,1,1],[1,32856,1,1,1]]);
  assert.deepEqual(uploads.slice(3),finishes);
  prepareTeak();prepareTeak();
  assert.deepEqual(storage.slice(start+3),storage.slice(0,3));
  assert.deepEqual(uploads.slice(7),tiles);
}
assert.doesNotMatch(teakFragment,/saloon\(|texture\w*\(timber/);
assert.match(teakFragment,/p\/vec2\(932\.,819\.\)/);
assert.match(teakFragment,/packedData\.g\),packedData\.b,packedData\.r/);

const {data,color}=packLayer({colorFactor:[1,.5,1]},{
  baseColor:[243,255,90],normal:[128,128,255],roughness:[72],metallic:[198],ao:[166]
},1);
assert.deepEqual([...color],[243,188,90,166]);
assert.deepEqual([...data],[128,128,72,198]);
assert.deepEqual([...packLayer({}, {metallicRoughness:[6,75,137]},1).data],[128,128,75,137]);
const native=packLayer({colorFactor:[1,1,1],normalScale:1,roughnessFactor:1,metallicFactor:1},
  {baseColor:[82,45,91,255],normal:[146,97,250,255],metallicRoughness:[255,70,181,255]},1);
assert.deepEqual([...native.color],[82,45,91,255]);
assert.deepEqual([...native.data],[146,97,70,181]);

const bin=Buffer.alloc(100);
[[0,0,0],[1,0,0],[0,1,0]].forEach((p,i)=>{
  [...p,0,0,1,p[0],p[1]].forEach((v,j)=>bin.writeFloatLE(v,32*i+4*j));
  bin[96+i]=i;
});
const doc={asset:{version:"2.0"},buffers:[{byteLength:100}],bufferViews:[
  {buffer:0,byteStride:32,byteLength:96},{buffer:0,byteOffset:96,byteLength:3}],
  accessors:[0,12,24].map((byteOffset,i)=>({bufferView:0,byteOffset,componentType:5126,count:3,type:i===2?"VEC2":"VEC3"}))
    .concat({bufferView:1,componentType:5121,count:3,type:"SCALAR"}),
  meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],
  materials:[{pbrMetallicRoughness:{metallicFactor:.75}}],scenes:[{nodes:[0]}],
  nodes:[{translation:[3,0,0],children:[1,2]},{mesh:0},{mesh:0,scale:[-2,2,1]}]};
function glb(){
  let str=JSON.stringify(doc);
  while(str.length%4)str+=" ";
  const buf=Buffer.alloc(28+str.length+bin.length);
  [0x46546c67,2,buf.length,str.length,0x4e4f534a].forEach((v,i)=>buf.writeUInt32LE(v,4*i));
  buf.write(str,20);buf.writeUInt32LE(bin.length,20+str.length);buf.writeUInt32LE(0x004e4942,24+str.length);bin.copy(buf,28+str.length);
  return buf;
}
const model={...packStatic(glb()),offset:2};
assert.equal(model.materials[0].metallicFactor,.75);
assert.deepEqual(model.bounds.map(v=>v.map(Math.abs)),[[1,0,0],[4,0,2]]);
const input={vertices:new Float32Array(13),indices:new Uint32Array(0)};
const result=addProps(input,[{model,at:[2900,300,0]}]);
assert.deepEqual([...result.indices],[1,2,3,4,6,5]);
assert.equal(result.vertices[13+11],34);
assert.throws(()=>addProps(input,[{model,at:[NaN,300,0]}]),/Invalid/);
assert.throws(()=>describe({projection:"unknown"}),/Invalid/);
const definitions=Object.fromEntries(Object.entries(config.materials).map(([name,{maps,...m}])=>[name,m]));
const {materials}=await readLibrary(null,definitions,[model],2048);
assert.equal(materials.get("glb2").params[1],.75);
assert.deepEqual(materials.get("glb2").tint,[1,1,1]);

// Each source triangle must occur exactly once, including imported props
// outside Practice Range. Batches must not silently lose a material.
const mesh=addProps(buildQuay(null,{kind:"hub"}),[{model,at:[1100,300,0]}]);
const {indices,batches,oceanStart}=shipBatches(mesh,RISE);
assert.equal(indices.length,mesh.indices.length);
const triangles=new Map();
for(let i=0;i<mesh.indices.length;i+=3){
  const key=mesh.indices.subarray(i,i+3).join();
  triangles.set(key,(triangles.get(key)??0)+1);
}
for(let i=0;i<indices.length;i+=3){
  const key=indices.subarray(i,i+3).join(),count=triangles.get(key);
  assert.ok(count);
  if(count===1)triangles.delete(key);
  else triangles.set(key,count-1);
}
assert.equal(triangles.size,0);
let end=0;
for(const b of batches){
  assert.ok(b.name==="deck"||materials.has(b.name),b.name);
  assert.ok(b.left<=b.right&&b.top<=b.bottom&&b.count%3===0);
  assert.equal(b.start,end);
  end+=b.count;
}
assert.equal(end,indices.length);
assert.equal(batches.at(-1).name,"sea");
assert.equal(oceanStart,batches.at(-1).start);
assert.equal(batches.filter(b=>b.name==="deck").length,1);
for(const role of ["rug","runner","bronze","lantern","beam","wall","rail","hull","screen","pillar","leather","glb2"]){
  assert.ok(batches.some(b=>b.name===role),role);
}
assert.match(displayFragment,/vec3 deepTide\(/);
assert.doesNotMatch(shipFragment,/deepTide\(/);
for(const shader of [teakFragment,shipFragment,seaFragment]){
  assert.match(shader,/vec3 direct\(Surface/);
  assert.match(shader,/finishPBR\(/);
}
console.log(new Set(batches.map(b=>b.name)).size,"materials including GLB,",batches.length,"batches,",mesh.lights.length,"lights");
assert.equal(input.vertices.length,13);
doc.nodes[0].children.push(0);
assert.throws(()=>packStatic(glb()),/cycle/);
console.log("Ship PBR channels, sRGB, GLB hierarchy, mirrored winding, UVs and bounds OK");

// Use the shipped geometry. The deck statue must not be replaced or included
// in the figurehead's material, and the guns must not enter the static batch.
const files=new Map(config.props.map(({file})=>[file,JSON.parse(readFileSync("img/"+file,"utf8"))]));
const {gun,props,vault}=mountProps(config.props,files);
const stem=props.find(p=>p.mount==="stem");
assert(!props.some(p=>p.mount==="guns"));
for(const {file} of config.props.filter(p=>p.mount==="guns"||p.mount==="stem")){
  const [m]=files.get(file).materials;
  assert.match(m.baseColor,/^data:image\/jpeg;base64,/);
  for(const image of [m.normal,m.metallicRoughness]){
    const header=Buffer.from(image.slice(22,62),"base64");
    assert.deepEqual([header.readUInt32BE(16),header.readUInt32BE(20)],[2048,2048]);
  }
}
assert(files.get(stem.file).materials[0].emission>0);
const bow=addProps({vertices:[],indices:[]},[stem]);
assert.equal(bow.indices.length,26634);
let reach=0,under=false;
for(let i=0;i<bow.vertices.length;i+=13){
  const [x,y,z,nx,ny,nz,u,v]=bow.vertices.subarray(i,i+8);
  assert(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-5&&u>=0&&u<=1&&v>=0&&v<=1);
  assert(z<0||shipContact(x,y,0),"above-deck carving stays outside the rail");
  if(z<-200)under=true;
  reach=Math.max(reach,x-shipBounds.maxX);
}
assert(under&&reach>300);
let uploadsOfMounts=0,placements;
const battery=makeBattery({
  getParameter(){},createVertexArray(){},createBuffer(){},bindVertexArray(){},bindBuffer(){},bufferData(){},
  enableVertexAttribArray(){},vertexAttribPointer(){},vertexAttribDivisor(i,d){assert.deepEqual([i,d],[5,1])},
  bufferSubData(target,offset,values,start,n){uploadsOfMounts++;placements=values.slice(start,n)},
  drawElementsInstanced(mode,n,type,start,count){assert.equal(n,12714);assert.equal(count,8)}
},gun,RISE);
assert.equal(battery.select(),8);
battery.draw();
assert.equal(battery.select(),8);
assert.equal(uploadsOfMounts,1);
assert.equal(battery.select(1500,0,3200,1300,true),0);
const wheels=new Set();
for(let i=0;i<gun.vertices.length;i+=13){
  const [x,y,z]=gun.vertices.subarray(i,i+3);
  assert(z>=0,"no wheel below the deck");
  if(z>.01)continue;
  wheels.add([Math.sign(x),Math.sign(y)].join());
  for(const [k,[cx,cy,sign]] of deckGuns.entries()){
    const [px,py,h,s]=placements.subarray(k*4,k*4+4);
    assert(s===sign&&h===0);
    assert(Math.abs(px+s*x-cx)<=36&&Math.abs(py+s*y-cy)<=57,"tyre within original collision box");
    assert(!shipContact(px+s*x,py+s*y,0));
  }
}
assert.equal(wheels.size,4);
console.log("Production ship mounts, 8 instanced guns, 32 wheel contacts and outboard figurehead OK");

const chest=props.find(p=>p.mount==="vault"),source=files.get(chest.file);
for(const [i,m] of source.materials.slice(0,3).entries()){
  for(const image of [m.baseColor,m.normal,m.metallicRoughness]){
    const header=Buffer.from(image.slice(22,62),"base64");
    assert.deepEqual([header.readUInt32BE(16),header.readUInt32BE(20)],[i?1024:2048,1024]);
  }
}
const {Vault_Open,Vault_Close}=source.track.clips;
assert.equal(Vault_Open.length,40);
assert.equal(Vault_Close.length,30);
assert(Math.abs(source.track.rest+19*Math.PI/180)<1e-5);
assert(Math.abs(Vault_Open.at(-1)[1]+82*Math.PI/180)<1e-5);
assert(vault(0,false).amount<1e-5);
vault(1,true);
const half=vault(1.7,true).amount;
assert(half>.6&&half<.8);
assert(Math.abs(vault(1.7,false).amount-half)<1e-5,"smooth reversal");
assert(vault(2.8,false).amount<1e-5);
vault(3,true);
assert(vault(4.4,true).amount>.99999);
vault(5,false);
assert(vault(6,false).amount<1e-5);
const parts=source.parts;
assert.equal(parts.filter(p=>p.hinged).length,6);
assert.equal(parts.filter(p=>p.node==="Optional_Loose_Deck_Coins").length,2);
const caseMesh=addProps({vertices:[],indices:[]},[chest]);
let vertex=0,feet=Infinity,coins=Infinity,lock=0;
for(const part of parts){
  const n=Buffer.from(part.vertices,"base64").length/32;
  for(let i=0;i<n;i++,vertex+=13){
    const [x,,z]=caseMesh.vertices.subarray(vertex,vertex+3);
    assert.equal(caseMesh.vertices[vertex+12]===-4,part.node==="Chest_Lid");
    if(part.node==="Optional_Loose_Deck_Coins"){
      assert(x>617);
      coins=Math.min(coins,z);
    }else if(part.node==="Chest_Body"){
      feet=Math.min(feet,z);
      if(part.material===6){assert(x>630);lock++}
    }
  }
}
assert(lock>0&&feet>0&&feet<.03&&coins>0&&coins<.03);
const sorted=shipBatches(addProps(buildQuay(null,{kind:"hub"}),[chest]),RISE);
assert(sorted.shadowEnd<sorted.oceanStart);
for(const b of sorted.batches){
  assert.equal(b.hinged,b.start>=sorted.shadowEnd&&b.start<sorted.oceanStart);
}
console.log("Captain’s Vault GLB, hinge clips, shadow split, lock orientation, feet and coins OK");
