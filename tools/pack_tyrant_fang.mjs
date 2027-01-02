// node tools/pack_tyrant_fang.mjs Emerald_Tyrants_Fang.glb (meshoptimizer 1.3, sharp)
import {readFileSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {MeshoptSimplifier}=require("meshoptimizer/simplifier");
const sharp=require("sharp");
await MeshoptSimplifier.ready;

const glb=readFileSync(process.argv[2]),end=20+glb.readUInt32LE(12);
const doc=JSON.parse(glb.toString("utf8",20,end)),part=doc.meshes[0].primitives[0];
function view(i){
  const v=doc.bufferViews[i],start=end+8+(v.byteOffset||0);
  if(v.byteStride||v.buffer)throw Error("Unexpected Tyrant's Fang layout");
  return glb.subarray(start,start+v.byteLength);
}
function read(i,width,Type=Float32Array){
  const a=doc.accessors[i],data=view(a.bufferView);
  if(a.componentType!==(Type===Float32Array?5126:5125))throw Error("Unexpected Tyrant's Fang component");
  return new Type(data.buffer,data.byteOffset+(a.byteOffset||0),a.count*width);
}
const pos=read(part.attributes.POSITION,3),norm=read(part.attributes.NORMAL,3);
const uv=read(part.attributes.TEXCOORD_0,2),tri=read(part.indices,1,Uint32Array);
const attrs=new Float32Array(pos.length/3*5);
for(let i=0;i<pos.length/3;i++){
  attrs.set(norm.subarray(3*i,3*i+3),5*i);
  attrs.set(uv.subarray(2*i,2*i+2),5*i+3);
}
const [lod,error]=MeshoptSimplifier.simplifyWithAttributes(tri,pos,3,attrs,5,
  [.018,.018,.018,.12,.12],null,15000*3,.025,["Prune","Permissive"]);
const {anchors}=JSON.parse(readFileSync("img/monk.json"));
const joint=Object.keys(anchors).indexOf("Spine1");
if(joint<0||lod.length>65535)throw Error("Check Monk rig or triangle budget");

// A single rigid transform keeps the blade straight through twists and rolls.
// The grip points along -X in the GLB. Place it above the left shoulder.
const angle=.75,s=Math.sin(angle),c=Math.cos(angle),scale=1.02;
function rotate(x,y,z){return [c*y-s*x,-z,-c*x-s*y]}
const mount=[.026,anchors.Spine1[1]+.267,anchors.Spine1[2]-.088];
const remap=new Map(),vertices=Buffer.alloc(lod.length*24),indices=Buffer.alloc(lod.length*2);
lod.forEach((v,i)=>{
  if(!remap.has(v)){
    const o=remap.size*24;
    remap.set(v,remap.size);
    const p=rotate(pos[3*v],pos[3*v+1],pos[3*v+2]);
    const n=rotate(norm[3*v],norm[3*v+1],norm[3*v+2]);
    for(let j=0;j<3;j++){
      vertices.writeInt16LE(Math.round((mount[j]+scale*p[j])*16384),o+2*j);
      vertices.writeInt8(Math.round(n[j]*127),o+6+j);
    }
    vertices.writeUInt16LE(Math.round(65535*uv[2*v]),o+10);
    vertices.writeUInt16LE(Math.round(65535*uv[2*v+1]),o+12);
    vertices[o+14]=joint;
    vertices[o+18]=255;
  }
  indices.writeUInt16LE(remap.get(v),i*2);
});

const name="tyrant-fang",maps={};
const mat=doc.materials[part.material],pbr=mat.pbrMetallicRoughness;
for(const [key,texture] of Object.entries({color:pbr.baseColorTexture,normal:mat.normalTexture,metal:pbr.metallicRoughnessTexture})){
  const src=doc.images[doc.textures[texture.index].source];
  const image=sharp(view(src.bufferView));
  const size=await image.metadata();
  if(size.width!==2048||size.height!==2048)throw Error("Expected the original 2K atlas");
  if(key!=="color")image.resize(1024,1024);
  maps[key]=name+"-"+key+".webp";
  await image.webp({quality:key==="color"?94:90,smartSubsample:true,effort:5}).toFile("img/"+maps[key]);
}
writeFileSync("img/"+name+".json",JSON.stringify({name,maps,
  vertices:vertices.toString("base64",0,remap.size*24),indices:indices.toString("base64")}));
console.log({triangles:lod.length/3,vertices:remap.size,error});
