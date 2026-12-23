import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {packStatic} from "./pack-static.mjs";
import {packLayer,addProps,bindKit} from "../js/practice-materials.js";
import {teakFragment} from "../js/practice-shaders.js";

const config=JSON.parse(readFileSync("img/practice/materials.json","utf8"));
const tiles=Object.values(config.floorOnly).map(file=>{
  const png=readFileSync("img/practice/"+file);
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
bindKit(mock,{tiles});
assert.deepEqual(storage,[35907,32856,32856].map(f=>[12,f,2048,2048,1]));
assert.deepEqual(uploads,tiles);assert.equal(mips.length,3);
assert.doesNotMatch(teakFragment,/saloon\(|texture\w*\(timber/);
assert.match(teakFragment,/p\/vec2\(932\.,819\.\)/);
assert.match(teakFragment,/packedData\.g\),packedData\.b,packedData\.r/);

const {data,color}=packLayer({colorFactor:[1,.5,1]},{
  baseColor:[243,255,90],normal:[128,128,255],roughness:[72],metallic:[198],ao:[166]
},1);
assert.deepEqual([...color],[243,188,90,166]);
assert.deepEqual([...data],[128,128,72,198]);
assert.deepEqual([...packLayer({}, {metallicRoughness:[6,75,137]},1).data],[128,128,75,137]);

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
assert.throws(()=>addProps(input,[{model,at:[1100,300,0]}]),/outside/);
assert.equal(input.vertices.length,13);
doc.nodes[0].children.push(0);
assert.throws(()=>packStatic(glb()),/cycle/);
console.log("Practice PBR channels, sRGB, GLB hierarchy, mirrored winding, UVs and bounds OK");
